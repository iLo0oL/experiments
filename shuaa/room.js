'use strict';
/* شعاع: الغرفة.
   كل غرفة لها مواضيع تحت shu1/R/<الرمز>/ :
     p<id>  بطاقة اللاعب (محفوظة): الاسم والفريق والسلاح وبصمة اللبس
     s<id>  حالته كل ثانية ونص: الدم، حي ولا طايح، القتلات والطيحات
     e      الأحداث: إصابة، قتل، فلاش...
     g      حالة الجولة (محفوظة، ينشرها الهوست): لوبي، عد تنازلي، لعب، نهاية
     x      وصية: لو انقطع أحد فجأة السيرفر يبلّغ الباقين
   الهوست هو اللي سوّى الغرفة، ولو طلع يمسكها أقدم واحد موجود.
   كل لاعب هو الحَكَم على دمه هو: الطلقة توصله، وهو يقرر إذا طاح ويعلن مين قتله. */
(() => {
const SH = (globalThis.SH = globalThis.SH || {});
const V = 'shu1';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const OFFLINE_MS = 9000;

const rid = (n, a) => { a = a || 'abcdefghijkmnopqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };
const parseCode = c => { c = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[1-9][A-Z0-9]{4}$/.test(c) ? c : ''; };

function create(o) {
  const bus = SH.Net.createBus(o && o.brokers);
  const me = Object.assign({ id: rid(8), name: 'لاعب', t: 'a', w: 'rifle', sig: null, sw: '', j: 0 }, (o && o.me) || {});
  const R = {
    status: 'idle', code: '', me, players: new Map(), game: null, isHost: false,
    onstatus: null, onplayers: null, ongame: null, onevent: null, getState: null
  };
  let base = '', timer = 0, lastState = 0, offs = [], off = 0, offHost = '', reTry = 0, reUntil = 0, cid = '';
  const fire = (n, a, b) => { const f = R[n]; if (f) try { f(a, b); } catch (e) { console.error(e); } };
  const setStatus = (s, why) => { R.status = s; fire('onstatus', s, why); };

  R.hostNow = () => Date.now() + (R.isHost ? 0 : off);
  R.list = () => {
    const out = [Object.assign({}, me, { me: true, on: true, st: R.getState ? R.getState() : null })];
    for (const p of R.players.values()) if (p.on || p.seen) out.push(p);
    return out.sort((a, b) => a.j - b.j || (a.id < b.id ? -1 : 1));
  };
  R.online = () => R.list().filter(p => p.on);
  R.player = id => (id === me.id ? Object.assign({}, me, { me: true, on: true }) : R.players.get(id) || null);

  function profile() {
    return JSON.stringify({ id: me.id, n: me.name, t: me.t, w: me.w, sig: me.sig, sw: me.sw, j: me.j, now: Date.now() });
  }
  R.setProfile = patch => { Object.assign(me, patch || {}); if (bus.ok && base) bus.pub(base + 'p' + me.id, profile(), true); fire('onplayers', R.list()); };
  R.sendState = () => {
    if (!bus.ok || !base) return;
    const st = R.getState ? R.getState() : {};
    lastState = Date.now();
    bus.pub(base + 's' + me.id, JSON.stringify(Object.assign({ now: Date.now() }, st)));
  };
  R.emit = (k, data) => {
    if (!bus.ok || !base) return;
    bus.pub(base + 'e', JSON.stringify(Object.assign({ k, f: me.id, now: Date.now() }, data || {})));
  };
  R.setGame = g => {
    R.game = Object.assign({}, g, { h: me.id, now: Date.now() });
    if (bus.ok && base) bus.pub(base + 'g', JSON.stringify(R.game), true);
    fire('ongame', R.game);
  };

  let joinedAt = 0;
  function hostId() {
    const g = R.game;
    if (g && g.h) {
      if (g.h === me.id) return me.id;
      const p = R.players.get(g.h);
      /* أول ما ندخل نعطي الهوست وقت يبان قبل ما نحكم إنه طالع */
      if ((p && p.on) || R.status !== 'in' || Date.now() - joinedAt < OFFLINE_MS + 1500) return g.h;
    }
    const on = R.online();
    return on.length ? on[0].id : me.id;
  }
  function checkHost() {
    const h = hostId();
    const was = R.isHost;
    R.isHost = h === me.id;
    if (R.isHost && R.game && R.game.h !== me.id) R.setGame(R.game);     /* الهوست طلع: نمسك الغرفة */
    if (h !== offHost) { offHost = h; offs = []; off = 0; }
    if (was !== R.isHost) fire('onplayers', R.list());
  }

  function onmsg(topic, msg, retained) {
    if (!base || topic.indexOf(base) !== 0) return;
    const key = topic.slice(base.length);
    if (key === 'x') { const p = R.players.get(msg); if (p) { p.on = false; p.seen = Date.now() - OFFLINE_MS; fire('onplayers', R.list()); checkHost(); } return; }
    if (!msg) {
      if (key[0] === 'p') { const id = key.slice(1); if (R.players.delete(id)) { fire('onplayers', R.list()); checkHost(); } }
      return;
    }
    let d; try { d = JSON.parse(msg); } catch (e) { return; }
    if (!d || typeof d !== 'object') return;
    const t = Date.now();
    const touch = (id, live) => {
      let p = R.players.get(id);
      if (!p) { p = { id, name: '؟', t: 'a', w: 'rifle', sig: null, sw: '', j: t, on: false, seen: 0, st: null }; R.players.set(id, p); }
      if (live) { const was = p.on; p.on = true; p.seen = t; if (!was) setTimeout(() => { fire('onplayers', R.list()); checkHost(); }, 0); }
      return p;
    };
    if (!retained && typeof d.now === 'number') {
      const from = key === 'e' || key === 'g' ? d.f || d.h : key.slice(1);
      if (from && from === offHost && from !== me.id) {
        offs.push(d.now - t); if (offs.length > 12) offs.shift();
        off = Math.max.apply(null, offs);
      }
    }
    if (key === 'g') {
      R.game = d;
      if (!retained && d.h && d.h !== me.id) touch(d.h, true);
      checkHost();
      fire('ongame', d);
    } else if (key[0] === 'p') {
      const id = key.slice(1); if (id === me.id) return;
      const p = touch(id, !retained);
      p.name = String(d.n || '؟').slice(0, 16); p.t = d.t === 'b' ? 'b' : 'a'; p.w = String(d.w || 'rifle');
      p.sig = SH.Vision.unpack(d.sig); p.sw = /^#[0-9a-f]{6}$/i.test(d.sw || '') ? d.sw : ''; p.j = +d.j || t;
      fire('onplayers', R.list());
    } else if (key[0] === 's') {
      const id = key.slice(1); if (id === me.id) return;
      const p = touch(id, true);
      p.st = d;
      fire('onplayers', R.list());
    } else if (key === 'e') {
      if (d.f === me.id) return;
      touch(d.f, true);
      fire('onevent', d);
    }
  }
  bus.onmsg = onmsg;
  bus.onstatus = s => { if (s === 'lost' && (R.status === 'in')) { reUntil = Date.now() + 60000; reTry = 0; setStatus('reconnecting'); } };

  async function connect(index) {
    cid = 'h' + rid(12);
    return bus.connect({ index, clientId: cid, topics: [base + '+'], will: { topic: base + 'x', msg: me.id } });
  }
  function tick() {
    const t = Date.now();
    if (R.status === 'reconnecting') {
      if (t > reUntil) { stop(); setStatus('failed', 'offline'); return; }
      if (t >= reTry) {
        reTry = t + 3000;
        const idx = +R.code[0] - 1;
        connect(idx).then(() => { setStatus('in'); R.setProfile(); R.sendState(); if (R.isHost && R.game) R.setGame(R.game); }, () => {});
      }
      return;
    }
    if (R.status !== 'in') return;
    if (t - lastState > 1500) R.sendState();
    let ch = false;
    for (const p of R.players.values()) {
      if (p.on && t - p.seen > OFFLINE_MS) { p.on = false; ch = true; }
      if (!p.on && p.seen && t - p.seen > 90000) { R.players.delete(p.id); ch = true; }
    }
    if (ch) { fire('onplayers', R.list()); }
    checkHost();
  }
  function start() { clearInterval(timer); timer = setInterval(tick, 500); }
  function stop() { clearInterval(timer); timer = 0; bus.close(); }

  R.host = async opts => {
    setStatus('connecting');
    const tmp = rid(4, ALPHA);
    /* نجرب السيرفرات بالترتيب، والرمز ياخذ رقم السيرفر اللي رد */
    for (let i = 0; i < bus.brokers.length; i++) {
      R.code = String(i + 1) + tmp; base = V + '/R/' + R.code + '/';
      try { await connect(i); } catch (e) { if (String(e.message) === 'superseded') throw e; continue; }
      R.players.clear(); me.j = Date.now(); joinedAt = Date.now(); R.isHost = true; offHost = me.id;
      R.setGame(Object.assign({ ph: 'lobby', n: 0 }, opts || {}));
      R.setProfile();
      R.sendState();
      start(); setStatus('in');
      return R.code;
    }
    base = ''; R.code = ''; setStatus('failed', 'offline');
    throw new Error('offline');
  };
  R.join = async code => {
    code = parseCode(code);
    if (!code) { setStatus('failed', 'badcode'); throw new Error('badcode'); }
    setStatus('connecting');
    R.code = code; base = V + '/R/' + code + '/'; R.game = null; R.players.clear(); R.isHost = false; offHost = '';
    const idx = +code[0] - 1;
    if (idx >= bus.brokers.length) { setStatus('failed', 'badcode'); throw new Error('badcode'); }
    try { await connect(idx); } catch (e) { base = ''; setStatus('failed', 'offline'); throw new Error('offline'); }
    /* الحالة المحفوظة توصل على طول. ننتظر شوي، ولو ما فيه جولة فالغرفة مو موجودة */
    const t0 = Date.now();
    while (!R.game && Date.now() - t0 < 5000) await new Promise(r => setTimeout(r, 150));
    if (!R.game) { stop(); base = ''; setStatus('failed', 'noroom'); throw new Error('noroom'); }
    await new Promise(r => setTimeout(r, 600));                 /* نخلي بطاقات اللاعبين توصل عشان نختار الفريق */
    me.j = Date.now(); joinedAt = Date.now();
    offHost = R.game.h || '';
    start(); setStatus('in');
    R.setProfile(); R.sendState();
    return code;
  };
  R.leave = () => {
    if (bus.ok && base) {
      bus.pub(base + 'p' + me.id, '', true);
      if (R.isHost) {
        const next = R.online().find(p => !p.me);
        if (next && R.game) bus.pub(base + 'g', JSON.stringify(Object.assign({}, R.game, { h: next.id, now: Date.now() })), true);
        else bus.pub(base + 'g', '', true);
      }
    }
    stop(); base = ''; R.code = ''; R.players.clear(); R.game = null; R.isHost = false;
    setStatus('idle');
  };
  R.brokerName = () => (bus.index >= 0 ? bus.brokers[bus.index].replace(/^wss?:\/\//, '').split(/[:/]/)[0] : '');
  return R;
}

SH.Room = { create, parseCode };
})();
