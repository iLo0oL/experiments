'use strict';
/* سراديب: الغرف فوق ناقل رسائل (MQTT).
   إعلانات الغرف العامة، «العب الحين»، مصافحة الدخول، الخانات، اختيار الهوست وتبديله، الساعة المشتركة.
   ما فيه مؤقتات داخلية: كل المهل تنحسب في tick() من now(). يشتغل في Node بدون تغيير. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const V = 'srd1';

function create(o) {
const bus = o.bus, now = o.now, wall = o.wall, rand = o.rand || Math.random, ver = o.ver || '', clock = o.clock || (() => 0);
const me = { pid: o.me.pid, name: o.me.name || '', hero: o.me.hero || 'knight', tt: o.me.tt | 0, sk: o.me.sk | 0 };   /* tt = رقم اللقب (0 = بدون) */
const sess = {
  state: 'idle', visit: 0, code: '', pub: false, slot: -1, hostSlot: -1, isHost: false, epoch: 0, roster: [],
  onstate: null, onroster: null, onhost: null, onmsg: null
};
let members = [];            /* [{slot,cid,pid,name,hero,conn,seen,discAt}] */
let cid = '', prevCid = '', gen = 0, conn = false, connecting = false, brokerIndex = null;
let lastTick = now(), lastProbe = -1e9, lastEcho = -1e9, echoRef = 0, linkAlive = false;
let lastPub = -1e9, lastR = -1e9, lastAd = -1e9, adDirty = false, ad = { wave: 0, phase: 'lobby' };
let lastHostD = 0, maxEpoch = 0, electAt = 0, electFirst = -1, deadHost = -1, hostHold = 0;
let mode = '', maxWave = 10, searchUntil = 0, tried = new Set(), refused = new Map(), ads = new Map(), watching = false;
let joinCode = '', joinUntil = 0, lastJ = -1e9, needJ = false, lastM = -1e9, quickCand = false, hoTo = -1;
let reStart = 0, reAt = 0, reTries = 0;
let roomSubs = [], xSubs = new Set();
const clk = { samples: [], off: 0, have: false, step: true };

const rid = n => { let s = ''; while (s.length < n) s += Math.floor(rand() * 36).toString(36); return s; };
const fire = (name, a, b, c) => { const f = sess[name]; if (f) f(a, b, c); };
function setState(s, why) { if (sess.state === s && !why) return; sess.state = s; fire('onstate', s, why); }
function fail(why) { closeBus(); resetRoom(); setState('failed', why); }
function closeBus() { gen++; conn = false; connecting = false; linkAlive = false; bus.close(); }
function resetRoom() {
  sess.code = ''; sess.slot = -1; sess.hostSlot = -1; sess.isHost = false; sess.epoch = 0; sess.roster = []; sess.pub = false;
  members = []; roomSubs = []; xSubs = new Set(); electAt = 0; needJ = false; maxEpoch = 0; watching = false; hoTo = -1;
  ad = { wave: 0, phase: 'lobby' }; adDirty = false;
  clk.samples = []; clk.have = false; clk.step = true;
}
function publicRoster() {
  sess.roster = members.map(m => ({ slot: m.slot, cid: m.cid, pid: m.pid, name: m.name, hero: m.hero, tt: m.tt | 0, sk: m.sk | 0, conn: m.conn })).sort((a, b) => a.slot - b.slot);
  return sess.roster;
}
const member = slot => members.find(m => m.slot === slot);
const connCount = () => members.reduce((n, m) => n + (m.conn ? 1 : 0), 0);

/* ---------------------------------------------------------------- الاتصال */
function open(idx, ok, bad) {
  const my = ++gen;
  conn = false; connecting = true; linkAlive = false;
  if (cid) prevCid = cid;
  cid = 's' + rid(11);
  bus.connect({ brokerIndex: idx, clientId: cid, will: { topic: V + '/C/' + cid + '/x', msg: 'x' } }).then(r => {
    if (my !== gen) return;
    conn = true; connecting = false; brokerIndex = r.brokerIndex;
    const t = now();
    lastEcho = -1e9; echoRef = t; lastProbe = -1e9; lastTick = t;
    bus.sub([V + '/C/' + cid + '/+']);
    ok(r);
  }, () => { if (my !== gen) return; connecting = false; bad(); });
}
bus.onstatus = s => {
  if (s !== 'lost' || !conn) return;
  conn = false; linkAlive = false;
  if (sess.state === 'in') startReconnect();
  else if (sess.state !== 'reconnecting' && sess.state !== 'idle' && sess.state !== 'failed') fail('offline');
};
function startReconnect() {
  const t = now();
  gen++; conn = false; connecting = false; linkAlive = false;
  reStart = t; reAt = t; reTries = 0; electAt = 0;
  setState('reconnecting');
}
function reconnectTick(t) {
  if (connecting || t < reAt) return;
  if (t - reStart > 30) { fail('offline'); return; }
  open(brokerIndex, () => {
    const tt = now();
    subRoom(true);
    if (watching) bus.sub([V + '/L/+']);
    lastHostD = tt; lastPub = -1e9; hostHold = tt + 1.5; needJ = false;
    const m = member(sess.slot);
    if (m) m.cid = cid;
    for (const q of members) q.seen = tt;
    setState('in');
    env('m', { name: me.name, hero: me.hero, tt: me.tt, sk: me.sk, cid, pid: me.pid });
    if (sess.isHost) { adDirty = true; publicRoster(); }
  }, () => { reAt = now() + Math.min(5, 0.5 * Math.pow(2, reTries++)); });
}

/* ---------------------------------------------------------------- الاشتراكات والنشر */
function subRoom(force) {
  const R = V + '/R/' + sess.code + '/', want = [R + 'j'];
  for (let s = 0; s < 4; s++) if (s !== sess.slot) want.push(R + 's' + s);
  if (force) { roomSubs = []; xSubs = new Set(); }
  const add = want.filter(t => !roomSubs.includes(t)), del = roomSubs.filter(t => !want.includes(t));
  if (del.length) bus.unsub(del);
  if (add.length) bus.sub(add);
  roomSubs = want;
  subX();
}
function subX() {
  const want = new Set();
  for (const m of members) if (m.slot !== sess.slot && m.cid) want.add(V + '/C/' + m.cid + '/x');
  const add = [], del = [];
  for (const t of want) if (!xSubs.has(t)) add.push(t);
  for (const t of xSubs) if (!want.has(t)) del.push(t);
  if (del.length) bus.unsub(del);
  if (add.length) bus.sub(add);
  xSubs = want;
}
function env(kind, data) {
  if (!conn || sess.slot < 0) return;
  bus.pub(V + '/R/' + sess.code + '/s' + sess.slot, JSON.stringify([kind, Math.round(sess.hostNow() * 1000) / 1000, sess.epoch, data]));
  lastPub = now();
}
function pubRoster() {
  lastR = now();
  env('r', { roster: publicRoster(), host: sess.slot, pub: sess.pub ? 1 : 0 });
}
function pubAd() {
  lastAd = now(); adDirty = false;
  bus.pub(V + '/L/' + sess.code, JSON.stringify({ c: sess.code, n: connCount(), w: ad.wave, ph: ad.phase, ts: wall(), e: sess.epoch, v: ver }), true);
}
function rosterChanged() { publicRoster(); subX(); fire('onroster', sess.roster); adDirty = true; }

/* ---------------------------------------------------------------- دخول الغرف */
function enterRoom(w) {
  const first = sess.slot !== w.slot || sess.state !== 'in';
  sess.slot = w.slot; sess.epoch = w.epoch; sess.hostSlot = w.host; sess.isHost = false; sess.pub = !!w.pub;
  maxEpoch = Math.max(maxEpoch, w.epoch);
  const t = now();
  members = (w.roster || []).map(r => ({ slot: r.slot, cid: r.cid, pid: r.pid, name: r.name, hero: r.hero, tt: r.tt | 0, sk: r.sk | 0, conn: r.conn !== false, seen: t, discAt: 0 }));
  needJ = false; electAt = 0; lastHostD = t; watching = false;
  clk.samples = []; clk.have = false; clk.step = true;
  publicRoster(); subRoom(true);
  if (mode === 'quick') bus.unsub([V + '/L/+']);
  if (first) sess.visit++;
  fire('onroster', sess.roster);
  fire('onhost', { slot: sess.hostSlot, me: false, prev: -1 });
  setState('in', first ? 'enter' : undefined);
}
function createRoom(pub) {
  const t = now();
  sess.code = String((brokerIndex | 0) + 1) + String(Math.floor(rand() * 10000)).padStart(4, '0');
  sess.pub = !!pub; sess.slot = 0; sess.epoch = 1; maxEpoch = 1; sess.hostSlot = 0; sess.isHost = true;
  members = [{ slot: 0, cid, pid: me.pid, name: me.name, hero: me.hero, tt: me.tt, sk: me.sk, conn: true, seen: t, discAt: 0 }];
  electAt = 0; needJ = false; hostHold = 0; lastR = -1e9; adDirty = !!pub; watching = !!pub && mode === 'quick';
  publicRoster(); subRoom(true);
  sess.visit++;
  fire('onroster', sess.roster);
  fire('onhost', { slot: 0, me: true, prev: -1 });
  setState('in', 'enter');
}
function sendJ() {
  lastJ = now();
  bus.pub(V + '/R/' + joinCode + '/j', JSON.stringify({ cid, pid: me.pid, name: me.name, hero: me.hero, tt: me.tt, sk: me.sk, v: ver, prev: prevCid }));
}
function tryJoin(code, secs, cand) {
  joinCode = String(code); joinUntil = now() + secs; quickCand = !!cand;
  lastJ = now() - 0.6;      /* أول دقّة بعد أقل من نص ثانية: لو الغرفة مفتوحة عندي بصفحة ثانية، تلحق تطلع قبل، فآخذ نفس خانتي بدل خانة جديدة */
  sess.code = joinCode;
  setState('joining');
}
/* غرفة ردّت علينا بالرفض: نسخة ثانية (للأبد) أو مليانة (نص دقيقة)، ما نرجع ندق عليها */
function isRefused(c) { const u = refused.get(String(c)); return u !== undefined && now() < u; }
function nextCandidate() {
  const w = wall();
  let best = null;
  for (const a of ads.values()) {
    if (tried.has(a.c) || !(a.n < 4) || a.w > maxWave || Math.abs(w - a.ts) > 40000 || a.v !== ver || isRefused(a.c)) continue;
    if (String(a.c)[0] !== String((brokerIndex | 0) + 1)) continue;
    if (!best || a.ts > best.ts) best = a;
  }
  if (best) { tried.add(best.c); tryJoin(best.c, 3, true); }
  else { sess.code = ''; createRoom(true); }
}
function leaveRoomQuiet() {
  if (conn && sess.slot >= 0) {
    bus.pub(V + '/C/' + cid + '/x', 'bye');
    if (roomSubs.length) bus.unsub(roomSubs);
    if (xSubs.size) bus.unsub(Array.from(xSubs));
  }
  const keep = { mode, maxWave };
  resetRoom();
  mode = keep.mode; maxWave = keep.maxWave;
}

/* ---------------------------------------------------------------- الهوست */
function onJoinReq(d) {
  if (!sess.isHost || !linkAlive || now() < hostHold || !d || !d.cid) return;
  const reply = w => bus.pub(V + '/C/' + d.cid + '/w', JSON.stringify(Object.assign({ c: sess.code }, w)));
  if (d.v !== ver) { reply({ ok: 0, why: 'ver' }); return; }
  if (d.pid === me.pid && d.cid !== cid && d.cid !== prevCid) { reply({ ok: 0, why: 'self' }); return; }      /* صاحب الغرفة فتحها بصفحة ثانية من نفس المتصفح: ما ياخذ خانة ثانية بغرفته */
  const t = now();
  let m = members.find(q => q.cid === d.cid);
  if (!m) {
    m = members.find(q => q.pid === d.pid && q.slot !== sess.slot && (!q.conn || (d.prev && q.cid === d.prev)));
    if (m) { m.cid = d.cid; }
    else {
      let s = -1;
      for (let i = 0; i < 4 && s < 0; i++) if (!member(i)) s = i;
      if (s < 0) {      /* ما فيه خانة فاضية: ناخذ أقدم خانة مفصولة */
        const old = members.filter(q => !q.conn && (q.left || t - q.discAt >= 10)).sort((a, b) => a.discAt - b.discAt)[0];
        if (!old) { reply({ ok: 0, why: 'full' }); return; }
        s = old.slot; members = members.filter(q => q !== old);
      }
      m = { slot: s, cid: d.cid, pid: d.pid, name: '', hero: 'knight', conn: true, seen: t, discAt: 0 };
      members.push(m);
    }
  }
  m.name = String(d.name || '').slice(0, 14); m.hero = d.hero || m.hero; m.tt = d.tt | 0; m.sk = d.sk | 0; m.conn = true; m.seen = t; m.discAt = 0; m.byeAt = 0; m.left = false; m.joinT = t;
  rosterChanged();
  reply({ ok: 1, slot: m.slot, roster: sess.roster, epoch: sess.epoch, host: sess.slot, pub: sess.pub ? 1 : 0 });
  pubRoster();
}
function hostTick(t) {
  if (!linkAlive || t < hostHold) return;
  let ch = false;
  for (const m of members) {
    if (m.slot === sess.slot) { m.seen = t; continue; }
    if (m.conn && t - m.seen > 6) { m.conn = false; m.discAt = t; ch = true; }
  }
  const before = members.length;
  members = members.filter(m => m.conn || t - m.discAt <= 60);
  if (members.length !== before) ch = true;
  if (ch) rosterChanged();
  if (ch || t - lastR >= 2) pubRoster();
  if (sess.pub && (adDirty || t - lastAd >= 8)) pubAd();
  if (watching && (connCount() > 1 || ad.wave > 2)) { watching = false; bus.unsub([V + '/L/+']); }
}
function claimHost(keepOld) {
  const t = now(), prev = sess.hostSlot;
  sess.epoch = maxEpoch = Math.max(maxEpoch, sess.epoch) + 1;
  sess.isHost = true; sess.hostSlot = sess.slot; electAt = 0; hostHold = 0; hoTo = -1;
  const old = member(prev);
  if (old && !keepOld && prev !== sess.slot) { old.conn = false; old.discAt = t; }
  for (const m of members) m.seen = t;
  const mine = member(sess.slot);
  if (mine) { mine.cid = cid; mine.conn = true; }
  rosterChanged(); pubRoster();
  fire('onhost', { slot: sess.slot, me: true, prev });
}
function startElection(t, first) {
  if (electAt || sess.isHost) return;
  electAt = t; deadHost = sess.hostSlot; electFirst = first === undefined ? -1 : first;
}
function electTick(t) {
  if (!electAt || !linkAlive) return;
  const order = members.filter(m => m.conn && m.slot !== deadHost && m.slot !== electFirst).map(m => m.slot).sort((a, b) => a - b);
  if (electFirst >= 0) order.unshift(electFirst);
  let rank = order.indexOf(sess.slot);
  if (rank < 0) rank = order.length;
  /* اللي ما وصلته حالة العالم بعد (توه داخل) يستلم آخر واحد، وإلا تبدأ اللعبة من أول عند الكل */
  if (sess.canHost === false) rank += Math.max(2, order.length);
  if (t >= electAt + rank * 3) claimHost(electFirst >= 0);
}

/* ---------------------------------------------------------------- الساعة */
function clockSample(stamp) {
  if (!(stamp > 0)) return;
  const t = now();
  clk.samples.push([t, stamp - t]);
  while (clk.samples.length > 1 && t - clk.samples[0][0] > 5) clk.samples.shift();
  let mx = -1e18;
  for (const s of clk.samples) if (s[1] > mx) mx = s[1];
  clk.target = mx;
  if (!clk.have || clk.step) { clk.off = mx; clk.have = true; clk.step = false; }
}
function clockTick(dt) {
  if (!clk.have) return;
  const d = clk.target - clk.off;
  if (Math.abs(d) > 0.1) clk.off = clk.target;
  else clk.off += Math.max(-0.05 * dt, Math.min(0.05 * dt, d));
}

/* ---------------------------------------------------------------- الاستقبال */
bus.onmsg = (topic, msg, retained) => {
  const p = topic.split('/');
  if (p[0] !== V) return;
  const t = now();
  if (p[1] === 'C') {
    if (p[2] === cid) {
      if (p[3] === 'p') { lastEcho = t; echoRef = t; }
      else if (p[3] === 'w') onWelcome(parse(msg));
      return;
    }
    if (p[3] === 'x') onGoodbye(p[2], msg === 'bye');
    return;
  }
  if (p[1] === 'L') {
    if (!msg) { ads.delete(p[2]); return; }
    const a = parse(msg);
    if (!a || !a.c) return;
    ads.set(String(a.c), a);
    if (sess.state === 'searching' && wall() - a.ts > 600000) bus.pub(V + '/L/' + a.c, '', true);   /* إعلان ميت من زمان */
    if (watching && sess.state === 'in' && sess.isHost && connCount() <= 1 && ad.wave <= 2 && String(a.c) !== sess.code &&
        (a.n >= 2 || String(a.c) < sess.code) && a.n < 4 && a.w <= maxWave && Math.abs(wall() - a.ts) < 20000 &&
        a.v === ver && !isRefused(a.c)) {
      /* أنا لحالي بغرفة عامة: أروح للغرفة اللي فيها ناس، وإذا الثنتين فاضية فصاحب الكود الأكبر يروح للثاني */
      bus.pub(V + '/L/' + sess.code, '', true);
      leaveRoomQuiet(); tried = new Set([String(a.c)]);
      tryJoin(String(a.c), 3, true);
    }
    return;
  }
  if (p[1] !== 'R' || p[2] !== sess.code || retained) return;
  if (p[3] === 'j') { if (sess.state === 'in') onJoinReq(parse(msg)); return; }
  if (sess.state !== 'in' || p[3][0] !== 's') return;
  const from = +p[3].slice(1), e = parse(msg);
  if (!Array.isArray(e) || from === sess.slot || !(from >= 0 && from <= 3)) return;
  const kind = e[0], stamp = +e[1] || 0, ep = e[2] | 0, data = e[3];
  if (!(ep >= 0 && ep < 1e9)) return;
  if (ep > maxEpoch) maxEpoch = ep;
  const m = member(from);
  if (sess.isHost) {
    if (ep > sess.epoch) {                       /* فيه هوست أحدث: أتنحّى فوراً */
      const prev = sess.hostSlot;
      sess.isHost = false; sess.hostSlot = -1; lastHostD = t; electAt = 0;
      clk.samples = []; clk.have = false; clk.step = true;
      fire('onhost', { slot: -1, me: false, prev });
    } else if (m) {
      m.seen = t;
      /* رسالة متأخرة وصلت بعد «مع السلامة» ما ترجّعه متصل */
      if (!m.conn && !(t - (m.byeAt || -1e9) < 3)) { m.conn = true; m.discAt = 0; rosterChanged(); pubRoster(); }
    }
  }
  if (kind === 'r') {
    if (!data || !Array.isArray(data.roster)) return;
    if (ep < sess.epoch || (ep === sess.epoch && sess.hostSlot >= 0 && from > sess.hostSlot)) return;
    const prev = sess.hostSlot, wasHost = sess.isHost, hostCh = prev !== from || ep !== sess.epoch;
    sess.epoch = ep; sess.hostSlot = from; sess.isHost = false; electAt = 0; hoTo = -1;
    if (hostCh) { clk.samples = []; clk.step = true; lastHostD = t; }
    clockSample(stamp);
    const js = JSON.stringify(sess.roster);
    members = data.roster.map(r => ({ slot: r.slot, cid: r.cid, pid: r.pid, name: r.name, hero: r.hero, tt: r.tt | 0, sk: r.sk | 0, conn: r.conn !== false, seen: t, discAt: 0 }));
    sess.pub = !!data.pub;
    publicRoster(); subX();
    if (JSON.stringify(sess.roster) !== js) fire('onroster', sess.roster);
    if (prev !== from || wasHost) fire('onhost', { slot: from, me: false, prev });
    const mine = member(sess.slot);
    if (!mine || mine.pid !== me.pid) needJ = true;
    else if (mine.cid !== cid && t - lastM > 1) { lastM = t; env('m', { name: me.name, hero: me.hero, tt: me.tt, sk: me.sk, cid, pid: me.pid }); }
    else needJ = false;
    return;
  }
  if (kind === 'd') {
    const fromHost = from === sess.hostSlot && ep === sess.epoch && !sess.isHost;
    if (fromHost) { lastHostD = t; clockSample(stamp); }
    fire('onmsg', from, data, fromHost);
    return;
  }
  if (kind === 'm') {
    if (!sess.isHost || !m || !data) return;
    if (data.pid && data.pid !== m.pid) return;
    let ch = false;
    if (data.name !== undefined && data.name !== m.name) { m.name = String(data.name).slice(0, 14); ch = true; }
    if (data.hero && data.hero !== m.hero) { m.hero = data.hero; ch = true; }
    if (data.tt !== undefined && (data.tt | 0) !== (m.tt | 0)) { m.tt = data.tt | 0; ch = true; }
    if (data.sk !== undefined && (data.sk | 0) !== (m.sk | 0)) { m.sk = data.sk | 0; ch = true; }
    if (data.cid && data.cid !== m.cid) {         /* رقم اتصال جديد = رجع فعلاً، مو رسالة متأخرة بعد «مع السلامة» */
      m.cid = data.cid; m.byeAt = 0; m.left = false; ch = true;
      if (!m.conn) { m.conn = true; m.discAt = 0; }
    }
    if (ch) { rosterChanged(); pubRoster(); }
    return;
  }
  if (kind === 'h') {
    if (from !== sess.hostSlot || sess.isHost || !data) return;
    if (data.to === sess.slot && sess.canHost !== false) { deadHost = from; claimHost(true); }
    else { electAt = 0; startElection(t, data.to); }
  }
};
function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
function onWelcome(w) {
  if (!w || typeof w !== 'object') return;
  if (w.c && String(w.c) !== String(sess.code)) return;   /* ترحيب متأخر من غرفة جربتها قبل */
  if (sess.state !== 'joining' && !(sess.state === 'in' && needJ)) return;
  if (!w.ok) {
    /* كنت بالغرفة وطلعت منها (انقطاع طويل) وخانتي راحت لغيري: أطلع، ما أظل أرسل على خانة مو لي */
    if (sess.state !== 'joining') { fail(w.why === 'ver' ? 'ver' : 'full'); return; }
    if (quickCand) { refused.set(String(sess.code), w.why === 'ver' ? Infinity : now() + 30); setState('searching'); searchUntil = now(); }
    else fail(w.why === 'ver' ? 'ver' : w.why === 'self' ? 'self' : 'full');
    return;
  }
  enterRoom(w);
}
function onGoodbye(c, left) {
  if (sess.state !== 'in') return;
  const m = members.find(q => q.cid === c);
  if (!m || m.slot === sess.slot) return;
  const t = now();
  if (sess.isHost) { m.byeAt = t; m.left = !!left; if (m.conn) { m.conn = false; m.discAt = t; rosterChanged(); pubRoster(); } }
  else if (m.slot === sess.hostSlot) startElection(t);
}

/* ---------------------------------------------------------------- الواجهة العامة */
sess.quick = q => {
  sess.leave(true);
  mode = 'quick'; maxWave = q && q.maxWave ? q.maxWave : 10; tried = new Set(); refused = new Map(); ads = new Map();
  setState('connecting');
  open(null, () => { bus.sub([V + '/L/+']); searchUntil = now() + 1.2; setState('searching'); }, () => fail('offline'));
};
sess.host = h => {
  sess.leave(true);
  mode = 'host';
  setState('connecting');
  open(null, () => createRoom(!!(h && h.pub)), () => fail('offline'));
};
sess.join = code => {
  sess.leave(true);
  mode = 'join';
  const c = String(code || '').replace(/\D/g, '');
  if (c.length !== 5) { setState('failed', 'notfound'); return; }
  setState('connecting');
  open(Math.max(0, (+c[0] || 1) - 1), () => tryJoin(c, 20, false), () => fail('offline'));
};
sess.leave = quiet => {
  if (conn && sess.slot >= 0 && (sess.state === 'in')) {
    if (sess.isHost) {
      if (sess.pub) bus.pub(V + '/L/' + sess.code, '', true);
      const to = members.filter(m => m.conn && m.slot !== sess.slot).map(m => m.slot).sort((a, b) => a - b)[0];
      if (to !== undefined) env('h', { to });
    }
    bus.pub(V + '/C/' + cid + '/x', 'bye');
  }
  if (sess.state !== 'idle' || conn || connecting) closeBus();
  resetRoom(); mode = '';
  if (sess.state !== 'idle') { sess.state = 'idle'; if (!quiet) fire('onstate', 'idle'); }
};
sess.send = pkt => { if (sess.state === 'in' && conn) env('d', pkt); };
sess.setMe = m => {
  if (m.name !== undefined) me.name = String(m.name);
  if (m.hero) me.hero = m.hero;
  if (m.tt !== undefined) me.tt = m.tt | 0;
  if (m.sk !== undefined) me.sk = m.sk | 0;
  if (sess.state !== 'in') return;
  if (sess.isHost) { const q = member(sess.slot); if (q) { q.name = me.name; q.hero = me.hero; q.tt = me.tt; q.sk = me.sk; rosterChanged(); pubRoster(); } }
  else env('m', { name: me.name, hero: me.hero, tt: me.tt, sk: me.sk, pid: me.pid });
};
sess.setAd = a => {
  if (a.wave === ad.wave && a.phase === ad.phase) return;
  ad = { wave: a.wave | 0, phase: a.phase || '' }; adDirty = true;
};
sess.handover = () => {
  if (sess.state !== 'in' || !sess.isHost || !conn) return false;
  /* اللي توه داخل ما وصلته حالة العالم: ما نسلّمه (لو استلم تبدأ الجولة من أول) */
  const t = now();
  const to = members.filter(m => m.conn && m.slot !== sess.slot && t - (m.joinT || -1e9) > 3).map(m => m.slot).sort((a, b) => a - b)[0];
  if (to === undefined) return false;
  env('h', { to }); hoTo = to;
  const prev = sess.slot;
  /* ما فيه هوست لين يعلن المستلم نفسه؛ وإذا ما استلم خلال 4 ث أرجع أنا (رسائله العادية ما تنحسب بيانات هوست) */
  sess.isHost = false; sess.hostSlot = -1; lastHostD = t; electAt = 0;
  clk.samples = []; clk.have = false; clk.step = true;
  fire('onhost', { slot: -1, me: false, prev });
  return true;
};
sess.hostNow = () => sess.isHost ? clock() : (clk.have ? now() + clk.off : 0);
sess.hostAge = () => sess.isHost || sess.state !== 'in' ? 0 : Math.max(0, now() - lastHostD);
sess.linkAlive = () => linkAlive;
sess.tick = () => {
  const t = now(), gap = t - lastTick;
  lastTick = t;
  if (sess.state === 'idle' || sess.state === 'failed') return;
  if (sess.state === 'reconnecting') { reconnectTick(t); return; }
  if (!conn) return;
  if (gap > 1) { lastEcho = -1e9; echoRef = t; linkAlive = false; }          /* الجهاز كان واقف: ما نثق بالخط لين يرجع الصدى */
  if (t - lastProbe >= 1) { lastProbe = t; bus.pub(V + '/C/' + cid + '/p', '1'); }
  const alive = t - lastEcho < 2.5;
  if (alive && !linkAlive) { lastHostD = t; for (const m of members) m.seen = t; if (electAt) electAt = t; }
  linkAlive = alive;
  if (t - echoRef > 4) {                        /* الخط ميت بصمت */
    if (sess.state === 'in') { bus.close(); startReconnect(); } else fail('offline');
    return;
  }
  clockTick(Math.min(1, gap));
  if (sess.state === 'searching') { if (t >= searchUntil) nextCandidate(); return; }
  if (sess.state === 'joining') {
    if (t >= joinUntil) {
      if (quickCand) { bus.pub(V + '/L/' + joinCode, '', true); ads.delete(joinCode); setState('searching'); searchUntil = t; }
      else fail('notfound');
      return;
    }
    if (t - lastJ >= 1) sendJ();
    return;
  }
  if (sess.state !== 'in') return;
  if (sess.isHost) hostTick(t);
  else {
    if (linkAlive && !electAt && t - lastHostD > 4) startElection(t, sess.hostSlot === -1 && hoTo >= 0 ? sess.slot : undefined);
    electTick(t);
    if (needJ && t - lastJ >= 1) { joinCode = sess.code; sendJ(); }
  }
  if (t - lastPub > 1.2) env('k', 0);
};
return sess;
}

SRD.Session = { create, V };
})();
