'use strict';
/* شعاع: ساحة اللعب.
   الكاميرا بالخلفية، وفوقها لوحة رسم فيها: إطارات حول الناس وأسماؤهم ودمهم، النيشان، السلاح، والشعاع والشرار.
   نفس الساحة للأونلاين (ضد ناس حقيقيين) وللتدريب (درونات وهمية). */
(() => {
const SH = (globalThis.SH = globalThis.SH || {});
const Vn = SH.Vision, Sfx = SH.Sfx;
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const WEAPONS = {
  rifle: { name: 'رشّاش', ico: '⚡', mag: 24, rate: 150, dmg: 9, headX: 2, limbX: 0.7, reload: 2000, auto: true, tol: 0.016, zooms: [1, 1.8], col: '#2de2e6', snd: 'rifle', desc: 'سريع وطلقاته كثيرة. اضغط وخلك ضاغط' },
  sniper: { name: 'قنّاص', ico: '🎯', mag: 5, rate: 1100, dmg: 40, headX: 2.5, limbX: 0.7, reload: 2800, auto: false, tol: 0.009, zooms: [1, 2.2, 3.5], col: '#ffd23f', snd: 'sniper', desc: 'بطيء، بس طلقة الراس تطيّح على طول. فيه منظار' },
  shotgun: { name: 'شوزن', ico: '💥', mag: 6, rate: 750, dmg: 46, headX: 1.4, limbX: 0.8, reload: 2400, auto: false, tol: 0.065, zooms: [1], col: '#ff7b3d', snd: 'shotgun', desc: 'قوي من قريب وضعيف من بعيد، ونيشانه واسع' }
};
const ABIL = {
  rocket: { name: 'صاروخ', ico: '🚀', cd: 30000, desc: 'ضربة قوية على اللي بالنيشان' },
  flash: { name: 'فلاش', ico: '✨', cd: 25000, desc: 'يعمي اللي بالنيشان ٣ ثواني' },
  shield: { name: 'درع', ico: '🛡️', cd: 35000, desc: 'ما يجيك شي ٥ ثواني' }
};
const TEAMS = { a: { name: 'الصقور', ico: '🦅', col: '#22d3ee' }, b: { name: 'الذيابة', ico: '🐺', col: '#ff3d7f' } };
const FFA_COLS = ['#22d3ee', '#ff3d7f', '#ffd23f', '#7cff6b', '#b26bff', '#ff8a3d', '#5aa9ff', '#ff6bd6', '#3dffc5', '#ffffff', '#c0a56b', '#9aa4ff'];
const ENEMY = '#ff3d5a', FRIEND = '#5cff8d', UNKNOWN = '#ffd23f';

/* ------------------------------------------------------------ الكاميرا */
const Cam = {
  video: null, stream: null, facing: '', err: '',
  ready() { const v = Cam.video; return !!(Cam.stream && v && v.videoWidth && v.readyState >= 2); },
  async start(facing) {
    facing = facing || 'environment';
    if (Cam.stream && Cam.facing === facing && Cam.stream.getVideoTracks().some(t => t.readyState === 'live')) return true;
    Cam.stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { Cam.err = 'nocam'; return false; }
    try {
      Cam.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    } catch (e) {
      Cam.err = e && e.name === 'NotAllowedError' ? 'denied' : 'nocam';
      Cam.stream = null; return false;
    }
    Cam.facing = facing; Cam.err = ''; Cam.lastCt = -1; Cam.moves = false; Cam.lastMove = performance.now();
    const v = Cam.video || (Cam.video = $('#cam'));
    v.srcObject = Cam.stream;
    v.classList.toggle('mirror', facing === 'user');
    try { await v.play(); } catch (e) {}
    const t0 = Date.now();
    while (!v.videoWidth && Date.now() - t0 < 4000) await new Promise(r => setTimeout(r, 60));
    return true;
  },
  stop() {
    if (Cam.stream) for (const t of Cam.stream.getTracks()) try { t.stop(); } catch (e) {}
    Cam.stream = null; Cam.facing = '';
    if (Cam.video) { Cam.video.srcObject = null; }
  },
  /* حارس الكاميرا: الآيفون أحياناً يوقف الفيديو (مكالمة، طلعة من الصفحة، إذن). نرجّعه لحاله */
  check(t) {
    const v = Cam.video; if (!Cam.stream || !v || Cam.restarting || document.visibilityState !== 'visible') return;
    const tr = Cam.stream.getVideoTracks()[0];
    const ct = v.currentTime;
    if (ct !== Cam.lastCt) { if (Cam.lastCt !== undefined && Cam.lastCt !== -1) Cam.moves = true; Cam.lastCt = ct; Cam.lastMove = t; }
    const dead = !tr || tr.readyState !== 'live';
    const stuck = Cam.moves && t - Cam.lastMove > 3000 && (Cam.revives || 0) < 3;
    if (dead || stuck) {
      Cam.restarting = true; if (stuck) Cam.revives = (Cam.revives || 0) + 1;
      const f = Cam.facing || 'environment'; Cam.stop();
      Cam.start(f).catch(() => {}).then(() => { Cam.restarting = false; Cam.lastMove = performance.now(); });
      return;
    }
    if (v.paused) v.play().catch(() => {});
  },
  /* الجزء الظاهر من الفيديو على شاشة W×H (مثل object-fit: cover) مع التقريب */
  crop(W, H, zoom) {
    const v = Cam.video, vw = v.videoWidth || W, vh = v.videoHeight || H;
    const s = Math.max(W / vw, H / vh) * (zoom || 1);
    const sw = W / s, sh = H / s;
    return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh, s };
  }
};

/* ------------------------------------------------------------ الحالة */
const G = {
  kind: '', running: false, raf: 0, last: 0, W: 0, H: 0, dpr: 1, F: 600, zoom: 1, zi: 0,
  tracker: new Vn.Tracker(), tracks: [], lastDet: 0, detEvery: 50, lastId: 0, aim: null, drone: null,
  view: 'full', miss: 0, detC: null, dctxC: null,
  learn: new Map(), dbg: false, dprCap: 2, drawMs: 0, slowN: 0, lastTune: 0, lastCamCheck: 0, hintAt: 0,
  det: null, dctx: null, cv: null, ctx: null,
  fx: { beams: [], parts: [], texts: [], rings: [], rockets: [] },
  P: null, firing: false, pressed: false, recoil: 0, marker: 0, markerHead: false, hurtA: 0, shake: 0,
  room: null, rules: null, round: -1, ended: false, feed: [], msgT: 0, lastStateSent: 0, cdSaid: -1,
  onExit: null, onEnd: null, hudCache: {}
};

function newPlayer(w) {
  const W = WEAPONS[w] || WEAPONS.rifle;
  return {
    w: WEAPONS[w] ? w : 'rifle', hp: 100, al: true, k: 0, d: 0, hs: 0, shots: 0, hits: 0, dmg: 0,
    mag: W.mag, reloadEnd: 0, reloadStart: 0, nextShot: 0, shieldUntil: 0, blindUntil: 0, protUntil: 0, deadUntil: 0,
    lastHurt: 0, killer: '', cd: { rocket: 0, flash: 0, shield: 0 }
  };
}
const wpn = () => WEAPONS[G.P.w];
const now = () => performance.now();

/* ------------------------------------------------------------ اللاعبين */
const me = () => (G.room ? G.room.me : null);
const teams = () => !!(G.rules && G.rules.mode === 'teams');
function colorOf(p) {
  if (!p) return UNKNOWN;
  if (teams()) return TEAMS[p.t === 'b' ? 'b' : 'a'].col;
  const list = G.room ? G.room.list() : [];
  const i = list.findIndex(x => x.id === p.id);
  return FFA_COLS[(i < 0 ? 0 : i) % FFA_COLS.length];
}
function isFriend(p) { return !!(p && teams() && me() && p.t === me().t); }
function candidates() {
  if (!G.room) return [];
  const out = [];
  /* أنا مستحيل أكون قدام كاميرتي، فما أدخل بالمقارنة */
  for (const p of G.room.players.values()) if (p.on && !p.me) out.push({ id: p.id, sig: p.sig, learn: G.learn.get(p.id) || null });
  return out;
}
/* الهوست يقدر يقفل «التحقق من اللبس» من الغرفة: وقتها أي شخص ينحسب للأقرب له */
const idOpts = () => ({ loose: !!(G.rules && G.rules.strict === 0) });
const nameOf = id => { if (!G.room) return '؟'; const p = G.room.player(id); return p ? p.name : '؟'; };

/* ------------------------------------------------------------ البداية والنهاية */
function setup() {
  if (G.cv) return;
  Cam.video = $('#cam');
  G.cv = $('#fx'); G.ctx = G.cv.getContext('2d');
  G.det = document.createElement('canvas'); G.dctx = G.det.getContext('2d', { willReadFrequently: true });
  G.detC = document.createElement('canvas'); G.detC.width = G.detC.height = 448; G.dctxC = G.detC.getContext('2d', { willReadFrequently: true });
  const fireDown = e => { e.preventDefault(); Sfx.unlock(); G.firing = true; G.pressed = true; };
  const fireUp = e => { if (e) e.preventDefault(); G.firing = false; };
  for (const b of document.querySelectorAll('.fire')) {
    b.addEventListener('pointerdown', fireDown);
    b.addEventListener('pointerup', fireUp); b.addEventListener('pointercancel', fireUp); b.addEventListener('pointerleave', fireUp);
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  $('#btnReload').addEventListener('click', () => startReload(true));
  $('#btnZoom').addEventListener('click', cycleZoom);
  for (const k of Object.keys(ABIL)) $('#ab-' + k).addEventListener('click', () => useAbility(k));
  $('#btnExit').addEventListener('click', () => { if (G.onExit) G.onExit(); });
  $('#hTop').addEventListener('click', () => toggleBoard());
  /* ضغطة على العين تطلّع أرقام السرعة ونسبة تطابق اللبس (للتشخيص) */
  $('#hPeople').addEventListener('click', () => { G.dbg = !G.dbg; Sfx.play('tap'); });
  $('#board').addEventListener('click', () => toggleBoard(false));
  /* السحب للف بالتدريب لما ما فيه حساس */
  let drag = null;
  G.cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointermove', e => { if (!drag) return; SH.Orient.drag(e.clientX - drag.x, e.clientY - drag.y, G.F); drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('keydown', e => {
    if (!G.running) return;
    if (e.code === 'Space') { G.firing = true; if (!e.repeat) G.pressed = true; e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') startReload(true);
    else if (e.key === 'z' || e.key === 'Z') cycleZoom();
    else if (e.key === '1') useAbility('rocket'); else if (e.key === '2') useAbility('flash'); else if (e.key === '3') useAbility('shield');
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space') G.firing = false; });
}

/* kind: 'online' أو 'train'. o: {room, rules, weapon} */
async function begin(kind, o) {
  setup();
  o = o || {};
  G.kind = kind; G.room = o.room || null; G.rules = o.rules || null;
  G.P = newPlayer(o.weapon || 'rifle');
  G.P.protUntil = now() + 3000;
  G.fx = { beams: [], parts: [], texts: [], rings: [], rockets: [] };
  G.feed = []; G.ended = false; G.zi = 0; G.zoom = 1; G.cdSaid = -1; G.hudCache = {}; G.aim = null; G.drone = null;
  G.tracker.clear(); G.tracks = []; G.learn.clear(); G.hintAt = 0; G.view = 'full'; G.miss = 0;
  /* كم شخص نتابع: الخصوم + واحد احتياط (لين ٤). بالتدريب واحد يكفي */
  Vn.want(kind === 'online' ? clamp(candidates().length + 1, 2, 4) : 1);
  document.body.dataset.kind = kind;
  $('#feed').innerHTML = ''; $('#board').hidden = true; $('#dead').hidden = true;
  applyZoom();
  buildAbilities();
  if (kind === 'train') SH.Train.start();
  if (G.room) { G.room.getState = getState; G.room.sendState(); }
  G.running = true; G.last = now();
  cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(frame);
  resize();
}
function stop() {
  G.running = false; cancelAnimationFrame(G.raf); G.firing = false;
  if (G.kind === 'train') SH.Train.stop();
  if (G.room) G.room.getState = null;
}

function getState() {
  const P = G.P; if (!P) return {};
  const t = now();
  return { hp: Math.max(0, Math.round(P.hp)), al: P.al ? 1 : 0, k: P.k, d: P.d, hs: P.hs, sh: Math.max(0, Math.round(P.shieldUntil - t)), pr: t < P.protUntil ? 1 : 0, w: P.w, r: G.round };
}
function sendState() { if (G.room) { G.room.sendState(); G.lastStateSent = now(); } }

/* ------------------------------------------------------------ المقاس */
function resize() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(G.dprCap, devicePixelRatio || 1);
  if (W === G.W && H === G.H && dpr === G.dpr) return;
  G.W = W; G.H = H; G.dpr = dpr;
  G.cv.width = Math.round(W * dpr); G.cv.height = Math.round(H * dpr);
  G.cv.style.width = W + 'px'; G.cv.style.height = H + 'px';
  const L = 448; if (W >= H) { G.det.width = L; G.det.height = Math.round((L * H) / W); } else { G.det.height = L; G.det.width = Math.round((L * W) / H); }
  focal();
}
function focal() { G.F = (Math.max(G.W, G.H) / 2) / Math.tan((33 * Math.PI) / 180) * G.zoom; }
function applyZoom() {
  const zs = WEAPONS[G.P ? G.P.w : 'rifle'].zooms;
  G.zi = Math.min(G.zi, zs.length - 1); G.zoom = zs[G.zi];
  if (Cam.video) Cam.video.style.transform = (Cam.facing === 'user' ? 'scaleX(-1) ' : '') + 'scale(' + G.zoom + ')';
  document.body.classList.toggle('scoped', G.zoom > 1 && G.P && G.P.w === 'sniper');
  const b = $('#btnZoom'); if (b) { b.hidden = zs.length < 2; b.textContent = G.zoom > 1 ? '×' + G.zoom : '🔍'; }
  G.tracker.clear(); G.tracks = []; G.view = 'full'; G.miss = 0;
  focal();
}
function cycleZoom() { const zs = wpn().zooms; if (zs.length < 2) return; G.zi = (G.zi + 1) % zs.length; Sfx.play('tap'); applyZoom(); }

/* ------------------------------------------------------------ الحلقة */
function frame() {
  if (!G.running) return;
  G.raf = requestAnimationFrame(frame);
  const t = now(), dt = Math.min(0.05, (t - G.last) / 1000); G.last = t;
  resize();
  if (t - G.lastCamCheck > 700) { G.lastCamCheck = t; Cam.check(t); }
  try { detectStep(t); } catch (e) { console.error(e); }
  logic(t, dt);
  const d0 = now();
  draw(t, dt);
  hud(t);
  /* لو الرسم نفسه ثقيل على الجهاز، ننزّل دقة لوحة المؤثرات (الكاميرا تبقى بدقتها) */
  const dm = now() - d0;
  G.drawMs = G.drawMs ? G.drawMs * 0.9 + dm * 0.1 : dm;
  if (G.drawMs > 14) { if (++G.slowN > 90 && G.dprCap > 1) { G.dprCap = Math.max(1, G.dprCap - 0.5); G.slowN = 0; G.drawMs = 0; } } else G.slowN = 0;
}

/* «نظرة» العين: نموذج التعرّف يصغّر الصورة لمربع صغير، فالشخص البعيد يضيع فيه.
   • full: الشاشة كلها. تشوف القريبين (لين ٥ أمتار تقريباً) وبأي مكان بالشاشة.
   • center: مربع النص بس (حول النيشان) وبتفاصيل أكثر. تشوف أبعد بمرتين تقريباً.
   لما ما فيه أحد نبدّل بينهم، ولما نلقى أحد نثبت على النظرة اللي تناسب حجمه. */
function roiOf(view) {
  if (view !== 'center') return { x: 0, y: 0, w: 1, h: 1 };
  const side = Math.min(G.W, G.H);
  return { x: (G.W - side) / 2 / G.W, y: (G.H - side) / 2 / G.H, w: side / G.W, h: side / G.H };
}
function pickView(geoms) {
  const long = Math.max(G.W, G.H), side = Math.min(G.W, G.H);
  if (!geoms.length) {
    if (++G.miss >= (G.view === 'full' ? 3 : 5)) { G.view = G.view === 'full' ? 'center' : 'full'; G.miss = 0; }
    return;
  }
  G.miss = 0;
  let big = 0; for (const g of geoms) big = Math.max(big, g.box.y1 - g.box.y0);
  if (G.view === 'full') {
    const r = roiOf('center'), inMid = g => g.cx > r.x * G.W && g.cx < (r.x + r.w) * G.W && g.cy > r.y * G.H && g.cy < (r.y + r.h) * G.H;
    if (big / long < 0.3 && geoms.every(inMid)) G.view = 'center';          /* كلهم صغار وبالنص: نقرّب النظرة */
  } else if (big / side > 0.8) G.view = 'full';                               /* قرّب مرة: نرجع للشاشة كلها */
}
function detectStep(t) {
  if (Vn.state !== 'ready' || !Cam.ready()) { if (G.tracks.length) { G.tracks = []; G.tracker.clear(); } return; }
  if (t - G.lastDet < G.detEvery) return;
  G.lastDet = t;
  const c = Cam.crop(G.W, G.H, G.zoom), roi = roiOf(G.view), mid = G.view === 'center';
  const d = mid ? G.detC : G.det, dc = mid ? G.dctxC : G.dctx;
  dc.drawImage(Cam.video, c.sx + roi.x * c.sw, c.sy + roi.y * c.sh, roi.w * c.sw, roi.h * c.sh, 0, 0, d.width, d.height);
  const poses = Vn.detect(d);
  G.detEvery = Vn.gap();
  if (t - G.lastTune > 1000) { G.lastTune = t; Vn.tune(); }
  const geoms = [];
  for (const lm of poses) {
    /* النقاط نسبةً لصورة الفحص. نحوّلها لمكانها بالشاشة للرسم والإصابة، ونحتفظ بالأصل لقراءة لون اللبس */
    const onScreen = mid ? lm.map(p => ({ x: roi.x + p.x * roi.w, y: roi.y + p.y * roi.h, v: p.v })) : lm;
    const g = Vn.geom(onScreen, G.W, G.H);
    if (g) { g.lm = lm; g.src = d; g.sctx = dc; geoms.push(g); }
  }
  G.tracks = G.tracker.update(geoms, t, Math.max(250, G.detEvery * 2.2));
  pickView(geoms);
  /* الشخص الجديد نتعرف عليه على طول، والباقين كل شوي */
  if (G.kind === 'online' && G.tracks.length && (t - G.lastId > 280 || G.tracks.some(x => !x.stale && !x.sig))) { G.lastId = t; identify(); }
}
function identify() {
  const cands = candidates();
  if (!cands.length) return;
  let img = null;
  const o = idOpts();
  for (const tr of G.tracks) {
    if (tr.stale || !tr.g.src) continue;
    if (!img) img = tr.g.sctx.getImageData(0, 0, tr.g.src.width, tr.g.src.height);
    const gd = Vn.geom(tr.g.lm, tr.g.src.width, tr.g.src.height);
    const s = Vn.signature(img, gd);
    if (!s) { Vn.pickIdent(tr, cands, o); continue; }
    Vn.vote(tr, s.h, cands, o);
    /* متأكدين منه بنسبة عالية وما فيه أحد ثاني قريب منه: نحدّث صورته عندنا */
    if (tr.ident && tr.score >= Vn.LEARN_AT && (cands.length === 1 || tr.conf >= 0.15)) {
      const c = cands.find(x => x.id === tr.ident);
      if (c && (c.sig || c.learn)) G.learn.set(tr.ident, Vn.learn(c.learn, c.sig, s.h));
    }
  }
}

/* أي شخص تحت النيشان؟ */
function pickPerson(tol) {
  const cx = G.W / 2, cy = G.H / 2;
  let best = null;
  const rank = { head: 3, body: 2, limb: 1 };
  for (const tr of G.tracks) {
    if (tr.stale && now() - tr.seen > 160) continue;
    const z = Vn.hit(tr.g, cx, cy, tol);
    if (!z) continue;
    const score = rank[z] * 1000 + tr.g.th;            /* الأقرب للكاميرا يغطي اللي وراه */
    if (!best || score > best.score) best = { tr, zone: z, score, x: cx, y: cy };
  }
  return best;
}
function tolPx() { return wpn().tol * Math.min(G.W, G.H) + 4; }

function phase() {
  if (G.kind === 'train') return SH.Train.over ? 'end' : 'play';
  const g = G.room && G.room.game; if (!g) return 'lobby';
  if (g.ph === 'cd') return G.room.hostNow() >= g.t0 ? 'play' : 'cd';
  return g.ph;
}
function timeLeft() {
  const g = G.room && G.room.game; if (!g || !g.t0) return 0;
  return Math.max(0, g.t0 + g.dur - G.room.hostNow());
}

function logic(t, dt) {
  const P = G.P, ph = phase();
  G.recoil = Math.max(0, G.recoil - dt * 6);
  G.marker = Math.max(0, G.marker - dt * 3.5);
  G.hurtA = Math.max(0, G.hurtA - dt * 1.6);
  G.shake = Math.max(0, G.shake - dt * 3);

  /* التنشين الحالي */
  const tol = tolPx();
  G.aim = pickPerson(tol);
  G.drone = G.kind === 'train' ? SH.Train.pick(G.W, G.H, G.F, G.W / 2, G.H / 2, tol) : null;

  if (P.reloadEnd && t >= P.reloadEnd) { P.reloadEnd = 0; P.mag = wpn().mag; Sfx.play('reloaded'); }
  if (G.firing && ph === 'play' && P.al) {
    if (wpn().auto || G.pressed) shoot(t);
  }
  G.pressed = false;

  if (G.kind === 'train') {
    SH.Orient.update(dt);
    SH.Train.update(dt, trainFx);
    P.hp = SH.Train.hp;
    if (SH.Train.over && !G.ended) { G.ended = true; P.al = false; Sfx.play('lose'); setTimeout(() => { if (G.onEnd) G.onEnd(trainResult()); }, 1400); }
    return;
  }

  /* أونلاين */
  if (ph === 'cd') {
    const s = Math.ceil((G.room.game.t0 - G.room.hostNow()) / 1000);
    if (s !== G.cdSaid && s <= 3 && s > 0) { G.cdSaid = s; Sfx.play('beep'); }
  } else if (ph === 'play' && G.cdSaid !== 0) { G.cdSaid = 0; Sfx.play('go'); P.protUntil = t + 2000; }

  if (!P.al && t >= P.deadUntil && ph === 'play') respawn(t);
  if (P.al && G.rules && G.rules.regen && t - P.lastHurt > 6000 && P.hp < 100) { P.hp = Math.min(100, P.hp + dt * 7); }
  if (t - G.lastStateSent > 1200) sendState();

  if (ph === 'play' && timeLeft() <= 0 && !G.ended) {
    G.ended = true;
    if (G.room.isHost) G.room.setGame(Object.assign({}, G.room.game, { ph: 'end', res: results() }));
  }
  if (ph === 'end' && !G.ended) G.ended = true;
}

/* ------------------------------------------------------------ الإطلاق */
function startReload(manual) {
  const P = G.P, W = wpn();
  if (P.reloadEnd || P.mag >= W.mag || !P.al) return;
  P.reloadStart = now(); P.reloadEnd = P.reloadStart + W.reload; Sfx.play('reload');
  if (manual) G.firing = false;
}
function shoot(t) {
  const P = G.P, W = wpn();
  if (t < P.nextShot || P.reloadEnd) return;
  if (P.mag <= 0) { Sfx.play('empty'); startReload(); P.nextShot = t + 300; return; }
  P.mag--; P.nextShot = t + W.rate; P.shots++;
  if (G.kind === 'train') SH.Train.shots++;
  Sfx.play(W.snd); G.recoil = 1; G.shake = W.dmg > 30 ? 0.6 : 0.25;
  const gun = muzzle(), cx = G.W / 2, cy = G.H / 2;
  if (P.mag === 0) setTimeout(() => startReload(), 250);

  /* التدريب: الدرون قبل الناس */
  if (G.kind === 'train' && G.drone) {
    const h = G.drone, crit = h.crit;
    const dmg = Math.round(W.dmg * (crit ? W.headX : 1) * (P.w === 'shotgun' ? clamp(h.r / 40, 0.35, 1) : 1));
    beam(gun, { x: cx, y: cy }, W.col);
    const killed = SH.Train.damage(h.d, dmg);
    P.hits++; SH.Train.hits++;
    hitFx(cx, cy, dmg, crit, killed ? h.d.K.col : W.col);
    if (killed) { boomFx(h.p.x, h.p.y, h.d.K.col, h.r); Sfx.play('pop'); floatText('+' + Math.round(h.d.K.pts * Math.max(1, SH.Train.combo - 0.5)), h.p.x, h.p.y - h.r - 10, '#fff', 22); }
    return;
  }
  const a = G.aim;
  if (!a) { beam(gun, { x: cx, y: cy }, W.col, true); return; }
  beam(gun, { x: cx, y: cy }, W.col);
  const dmg = damageFor(W, a);
  if (G.kind === 'train') { hitFx(cx, cy, dmg, a.zone === 'head', W.col); floatText('إصابة تدريب', cx, cy - 46, '#fff', 14); return; }
  const p = G.room.player(a.tr.ident);
  if (!p || p.me) {
    hitFx(cx, cy, 0, false, UNKNOWN); floatText('مو لاعب معنا', cx, cy - 40, UNKNOWN, 15);
    if (t - G.hintAt > 20000) { G.hintAt = t; toast('لبسه ما يطابق أحد من اللاعبين. لو هو صاحبك، خله يعيد تسجيل لبسه 👕'); }
    return;
  }
  if (isFriend(p)) { Sfx.play('friend'); floatText('هذا من ربعك!', cx, cy - 40, FRIEND, 16); return; }
  G.room.emit('hit', { to: p.id, d: dmg, z: a.zone, w: P.w });
  P.hits++; P.dmg += dmg;
  hitFx(cx, cy, dmg, a.zone === 'head', colorOf(p));
}
function damageFor(W, a) {
  let d = W.dmg * (a.zone === 'head' ? W.headX : a.zone === 'limb' ? W.limbX : 1);
  if (W === WEAPONS.shotgun) {
    /* الشوزن: كل ما كبر الشخص بالشاشة (يعني قريب) زادت الضربة */
    const frac = a.tr.g.th / G.H / G.zoom;
    d *= 0.3 + 0.7 * clamp((frac - 0.07) / 0.2, 0, 1);
  }
  return Math.max(1, Math.round(d));
}

/* ------------------------------------------------------------ القدرات */
function buildAbilities() {
  for (const k of Object.keys(ABIL)) { const b = $('#ab-' + k); b.querySelector('i').textContent = ABIL[k].ico; b.title = ABIL[k].name + ': ' + ABIL[k].desc; }
}
function useAbility(k) {
  const P = G.P, t = now(), A = ABIL[k];
  if (!P || !P.al || phase() !== 'play' || t < P.cd[k]) { Sfx.play('empty'); return; }
  const cx = G.W / 2, cy = G.H / 2, gun = muzzle();
  if (k === 'shield') {
    P.cd[k] = t + A.cd; P.shieldUntil = t + 5000; Sfx.play('shield'); toast('🛡️ الدرع شغّال ٥ ثواني'); sendState(); return;
  }
  const target = G.kind === 'train' ? G.drone || (G.aim ? { person: G.aim } : null) : G.aim;
  if (!target) { toast('وجّه النيشان على أحد أول'); Sfx.play('empty'); return; }
  if (G.kind === 'online') {
    const p = G.room.player(target.tr.ident);
    if (!p || p.me) { toast('ما عرفت مين هذا'); return; }
    if (isFriend(p)) { toast('هذا من ربعك!'); Sfx.play('friend'); return; }
    P.cd[k] = t + A.cd;
    if (k === 'rocket') {
      rocketFx(gun, { x: cx, y: cy }, () => { G.room.emit('hit', { to: p.id, d: 65, z: 'body', w: 'rocket' }); P.hits++; P.dmg += 65; hitFx(cx, cy, 65, false, '#ff7b3d'); });
    } else {
      G.room.emit('flash', { to: p.id }); Sfx.play('flash'); flashFx(cx, cy);
    }
    return;
  }
  /* التدريب */
  P.cd[k] = t + A.cd;
  if (k === 'rocket') {
    const d = target.d;
    rocketFx(gun, { x: cx, y: cy }, () => {
      if (d) {
        const T = SH.Train, dir = T.dir(d);
        for (const o of T.drones.slice()) {
          const od = T.dir(o), cos = dir[0] * od[0] + dir[1] * od[1] + dir[2] * od[2];
          if (o === d || cos > Math.cos((22 * Math.PI) / 180)) {
            const p = SH.Orient.project(od, G.W, G.H, G.F);
            if (T.damage(o, o === d ? 110 : 55)) { boomFx(p.x, p.y, o.K.col, 30); }
          }
        }
      }
      hitFx(cx, cy, 110, false, '#ff7b3d');
    });
  } else {
    Sfx.play('flash'); flashFx(cx, cy);
    const T = SH.Train; T.stunUntil = T.t + 3;
    for (const o of T.drones) { const p = SH.Orient.project(T.dir(o), G.W, G.H, G.F); o.stun = p.z > 0.3 && Math.abs(p.x - G.W / 2) < G.W * 0.7 && Math.abs(p.y - G.H / 2) < G.H * 0.7; if (o.stun) o.charge = 0; }
  }
}

/* ------------------------------------------------------------ اللي يوصلني من الغرفة */
function onEvent(ev) {
  if (!G.running || G.kind !== 'online') return;
  const P = G.P, t = now(), myId = me().id;
  if (ev.k === 'hit' && ev.to === myId) takeHit(ev, t);
  else if (ev.k === 'flash' && ev.to === myId) {
    if (!P.al || phase() !== 'play') return;
    if (t < P.shieldUntil || t < P.protUntil) { Sfx.play('shieldHit'); return; }
    P.blindUntil = t + 3000; Sfx.play('blind'); Sfx.buzz(200); toast('✨ ' + nameOf(ev.f) + ' عماك!');
  } else if (ev.k === 'kill') {
    addFeed(ev.by, ev.f, ev.w, ev.z);
    if (ev.by === myId) {
      P.k++; if (ev.z === 'head') P.hs++;
      Sfx.play('kill'); Sfx.buzz([30, 40, 30]);
      banner((ev.z === 'head' ? '🎯 راس! ' : '💥 ') + 'طيّحت ' + nameOf(ev.f));
      sendState();
    }
  }
}
function takeHit(ev, t) {
  const P = G.P;
  if (!P.al || phase() !== 'play') return;
  if (t < P.protUntil) return;
  if (t < P.shieldUntil) { Sfx.play('shieldHit'); G.fx.rings.push({ x: G.W / 2, y: G.H / 2, r: 40, a: 1, col: '#7cf', grow: 900 }); return; }
  const d = clamp(+ev.d || 0, 0, 200);
  P.hp -= d; P.lastHurt = t; G.hurtA = Math.min(1, G.hurtA + 0.35 + d / 120); G.shake = Math.max(G.shake, 0.5);
  Sfx.play('hurt'); Sfx.buzz(ev.z === 'head' ? [60, 30, 60] : 50);
  toast((ev.z === 'head' ? '🎯 ' : '') + nameOf(ev.f) + ' صابك' + (ev.w === 'rocket' ? ' بصاروخ' : '') + ' (-' + d + ')');
  if (P.hp <= 0) die(ev, t);
  sendState();
}
function die(ev, t) {
  const P = G.P;
  P.hp = 0; P.al = false; P.d++; P.killer = ev.f;
  P.deadUntil = t + ((G.rules && G.rules.respawn) || 10) * 1000;
  P.reloadEnd = 0; G.firing = false;
  G.room.emit('kill', { by: ev.f, z: ev.z, w: ev.w });
  addFeed(ev.f, me().id, ev.w, ev.z);
  Sfx.play('die'); Sfx.buzz([200, 80, 300]);
  $('#deadBy').textContent = nameOf(ev.f) + (ev.z === 'head' ? ' صادك بالراس 🎯' : ' طيّحك');
  $('#dead').hidden = false;
}
function respawn(t) {
  const P = G.P;
  P.al = true; P.hp = 100; P.mag = wpn().mag; P.reloadEnd = 0; P.protUntil = t + 3000; P.blindUntil = 0;
  $('#dead').hidden = true;
  Sfx.play('spawn'); toast('رجعت! معك ٣ ثواني حماية');
  sendState();
}
function addFeed(by, victim, w, z) {
  const ico = w === 'rocket' ? '🚀' : (WEAPONS[w] || WEAPONS.rifle).ico;
  const pk = id => { const p = G.room.player(id); return '<b style="color:' + colorOf(p) + '">' + esc(p ? p.name : '؟') + '</b>'; };
  const el = document.createElement('div');
  el.innerHTML = pk(by) + ' <span>' + ico + (z === 'head' ? '🎯' : '') + '</span> ' + pk(victim);
  const f = $('#feed'); f.prepend(el);
  while (f.children.length > 4) f.lastChild.remove();
  setTimeout(() => el.classList.add('out'), 5000); setTimeout(() => el.remove(), 5600);
}

/* النتيجة من حالة الكل */
function results(room) {
  room = room || G.room;
  const out = [];
  if (!room) return out;
  for (const p of room.list()) {
    const st = p.me ? (G.P && G.room === room ? getState() : {}) : p.st || {};
    if (!p.me && !p.on && !st.k && !st.d) continue;
    out.push({ id: p.id, n: p.name, t: p.t, k: st.k | 0, d: st.d | 0, hs: st.hs | 0, w: st.w || p.w });
  }
  return out;
}
function trainResult() { const T = SH.Train; return { score: T.score, wave: T.wave, kills: T.kills, acc: T.shots ? Math.round((T.hits / T.shots) * 100) : 0 }; }

/* ------------------------------------------------------------ المؤثرات */
function muzzle() { const g = gunGeo(); return { x: g.bx + Math.sin(g.ang) * g.L * g.s, y: g.by - Math.cos(g.ang) * g.L * g.s - 8 * g.s }; }
function beam(a, b, col, miss) {
  if (miss) { const dx = b.x - a.x, dy = b.y - a.y; b = { x: a.x + dx * 1.6, y: a.y + dy * 1.6 }; }
  G.fx.beams.push({ a, b, col, t: 0, life: miss ? 0.12 : 0.16, w: wpn().name === 'قنّاص' ? 5 : 3 });
  for (let i = 0; i < 6; i++) G.fx.parts.push({ x: a.x, y: a.y, vx: rnd(-80, 80), vy: rnd(-160, -40), life: rnd(0.12, 0.25), t: 0, col, s: rnd(1.5, 3) });
}
function hitFx(x, y, dmg, head, col) {
  G.marker = 1; G.markerHead = head;
  Sfx.play(head ? 'head' : 'hit');
  for (let i = 0; i < (head ? 26 : 16); i++) { const a = rnd(0, 6.28), v = rnd(80, 340); G.fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.25, 0.55), t: 0, col, s: rnd(1.5, 3.5) }); }
  G.fx.rings.push({ x, y, r: 6, a: 1, col, grow: 260 });
  if (dmg) floatText((head ? '🎯 ' : '') + '-' + dmg, x + rnd(-14, 14), y - 30, head ? '#ffd23f' : '#fff', head ? 24 : 19);
}
function boomFx(x, y, col, r) {
  for (let i = 0; i < 40; i++) { const a = rnd(0, 6.28), v = rnd(60, 420); G.fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.8), t: 0, col: i % 3 ? col : '#fff', s: rnd(2, 4.5) }); }
  G.fx.rings.push({ x, y, r: r || 20, a: 1, col, grow: 420 });
}
function flashFx(x, y) { G.fx.rings.push({ x, y, r: 10, a: 1, col: '#fff', grow: 1400 }); for (let i = 0; i < 30; i++) { const a = rnd(0, 6.28), v = rnd(100, 600); G.fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.2, 0.5), t: 0, col: '#fff', s: rnd(2, 4) }); } }
function rocketFx(a, b, done) { Sfx.play('rocket'); G.fx.rockets.push({ a, b, t: 0, life: 0.45, done }); }
function floatText(txt, x, y, col, size) { G.fx.texts.push({ txt, x, y, col, size: size || 18, t: 0, life: 0.9 }); }

/* أكشن الدرونات بالتدريب */
const trainFx = {
  droneShot(d) {
    const T = SH.Train, P = G.P, t = now();
    const p = SH.Orient.project(T.dir(d), G.W, G.H, G.F);
    const from = p.z > 0 ? { x: p.x, y: p.y } : { x: G.W / 2 + Math.sign(p.ax || 1) * G.W, y: G.H * 0.3 };
    G.fx.beams.push({ a: from, b: { x: G.W / 2 + rnd(-40, 40), y: G.H * 0.95 }, col: '#ff3d5a', t: 0, life: 0.3, w: 6 });
    Sfx.play('zap');
    if (t < P.shieldUntil) { Sfx.play('shieldHit'); G.fx.rings.push({ x: G.W / 2, y: G.H / 2, r: 40, a: 1, col: '#7cf', grow: 900 }); return; }
    T.hurt(d.K.dmg + T.wave);
    G.hurtA = Math.min(1, G.hurtA + 0.5); G.shake = 0.6; Sfx.play('hurt'); Sfx.buzz(60);
  }
};

/* ------------------------------------------------------------ الرسم */
function draw(t, dt) {
  const c = G.ctx, W = G.W, H = G.H, P = G.P;
  c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const sh = G.shake * 6;
  if (sh) c.translate(rnd(-sh, sh), rnd(-sh, sh));
  if (G.kind === 'train' && !Cam.ready()) drawSky(c, W, H);

  for (const tr of G.tracks) drawTrack(c, tr, t);
  if (G.kind === 'train') drawDrones(c, W, H, t);
  drawFx(c, dt);
  drawCrosshair(c, W, H, t);
  drawGun(c, W, H, t);
  if (G.kind === 'train') drawEdges(c, W, H, t);
}

function drawSky(c, W, H) {
  const O = SH.Orient, T = SH.Train;
  c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(45,226,230,.35)';
  for (let yaw = 0; yaw < 360; yaw += 15) for (let pit = -60; pit <= 75; pit += 15) {
    const p = O.project(T.dirOf((yaw * Math.PI) / 180, (pit * Math.PI) / 180), W, H, G.F);
    if (p.z > 0.2 && p.x > -10 && p.x < W + 10 && p.y > -10 && p.y < H + 10) { const s = pit === 0 ? 2.2 : 1.3; c.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
  }
  /* الأفق */
  c.strokeStyle = 'rgba(45,226,230,.5)'; c.lineWidth = 1.5; c.beginPath(); let first = true;
  for (let yaw = -180; yaw <= 180; yaw += 3) {
    const p = O.project(T.dirOf(O.heading() + (yaw * Math.PI) / 180, 0), W, H, G.F);
    if (p.z <= 0.2) { first = true; continue; }
    if (first) { c.moveTo(p.x, p.y); first = false; } else c.lineTo(p.x, p.y);
  }
  c.stroke();
}

function drawTrack(c, tr, t) {
  const g = tr.g;
  if (!tr.sm) tr.sm = Object.assign({}, g.box);
  const k = 0.45; for (const key of ['x0', 'y0', 'x1', 'y1']) tr.sm[key] += (g.box[key] - tr.sm[key]) * k;
  const b = tr.sm, aimed = G.aim && G.aim.tr === tr;
  let col = '#ffffff', label = '', sub = '', p = null, hpv = -1;
  if (G.kind === 'online') {
    p = tr.ident ? G.room.player(tr.ident) : null;
    if (p) {
      col = isFriend(p) ? FRIEND : colorOf(p);
      label = p.name + (tr.conf < 0.06 && candidates().length > 1 ? '؟' : '') + (G.dbg && tr.votes.size ? ' ' + Math.round(tr.score * 100) + '%' : '');
      const st = p.st; if (st) { hpv = st.al ? st.hp : 0; if (!st.al) sub = '💀'; else if (st.sh > 0) sub = '🛡️'; else if (st.pr) sub = '✨'; }
    } else { col = UNKNOWN; label = 'مو لاعب؟' + (G.dbg && tr.votes.size ? ' ' + Math.round(tr.score * 100) + '%' : ''); }
  } else { col = '#2de2e6'; label = 'هدف'; }
  const a = tr.stale ? 0.35 : 1;
  c.globalAlpha = a;
  /* زوايا الإطار */
  const L = Math.min(26, (b.x1 - b.x0) * 0.25, (b.y1 - b.y0) * 0.2);
  /* الأحمر للخصم المعروف بس. اللي ما عرفناه يبقى أصفر حتى لو النيشان عليه */
  const aimCol = G.kind !== 'online' ? ENEMY : !p ? UNKNOWN : isFriend(p) ? FRIEND : ENEMY;
  c.strokeStyle = aimed ? aimCol : col; c.lineWidth = aimed ? 3.5 : 2.5; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(b.x0, b.y0 + L); c.lineTo(b.x0, b.y0); c.lineTo(b.x0 + L, b.y0);
  c.moveTo(b.x1 - L, b.y0); c.lineTo(b.x1, b.y0); c.lineTo(b.x1, b.y0 + L);
  c.moveTo(b.x1, b.y1 - L); c.lineTo(b.x1, b.y1); c.lineTo(b.x1 - L, b.y1);
  c.moveTo(b.x0 + L, b.y1); c.lineTo(b.x0, b.y1); c.lineTo(b.x0, b.y1 - L);
  c.stroke();
  /* حلقة الراس لما تنشّن عليه */
  if (aimed) {
    c.strokeStyle = G.aim.zone === 'head' ? '#ffd23f' : 'rgba(255,255,255,.5)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(g.head.x, g.head.y, g.head.r, 0, 6.283); c.stroke();
  }
  /* البطاقة فوق الراس */
  const tx = (b.x0 + b.x1) / 2, ty = Math.max(30, b.y0 - 12);
  c.font = '800 14px Tajawal, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const txt = (sub ? sub + ' ' : '') + label, tw = Math.max(54, c.measureText(txt).width + 18);
  c.fillStyle = 'rgba(5,8,16,.72)'; rr(c, tx - tw / 2, ty - 22, tw, hpv >= 0 ? 28 : 22, 7); c.fill();
  c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#fff'; c.fillText(txt, tx, ty - 11);
  if (hpv >= 0) {
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(tx - tw / 2 + 6, ty + 0.5, tw - 12, 3);
    c.fillStyle = hpv > 50 ? '#5cff8d' : hpv > 25 ? '#ffd23f' : '#ff3d5a'; c.fillRect(tx - tw / 2 + 6, ty + 0.5, (tw - 12) * clamp(hpv / 100, 0, 1), 3);
  }
  c.globalAlpha = 1;
}

function drawDrones(c, W, H, t) {
  const T = SH.Train, O = SH.Orient;
  const list = T.drones.map(d => ({ d, p: O.project(T.dir(d), W, H, G.F) })).filter(o => o.p.z > 0.1).sort((a, b) => b.d.dist - a.d.dist);
  for (const { d, p } of list) {
    const r = (G.F * d.K.size) / d.dist, x = p.x, y = p.y + Math.sin(d.ph * 2) * r * 0.08, col = d.K.col;
    if (x < -r * 3 || x > W + r * 3 || y < -r * 3 || y > H + r * 3) continue;
    const aimed = G.drone && G.drone.d === d;
    c.save(); c.translate(x, y);
    /* هالة */
    const gl = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.2);
    gl.addColorStop(0, d.charge > 0 ? 'rgba(255,61,90,.55)' : hexA(col, 0.35)); gl.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(0, 0, r * 2.2, 0, 6.283); c.fill();
    /* المراوح */
    c.strokeStyle = hexA(col, 0.9); c.lineWidth = Math.max(1.5, r * 0.08);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4, ax = Math.cos(a) * r * 1.25, ay = Math.sin(a) * r * 0.75;
      c.beginPath(); c.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.35); c.lineTo(ax, ay); c.stroke();
      c.save(); c.translate(ax, ay); c.scale(1, 0.3); c.rotate(t / 40 + i);
      c.beginPath(); c.ellipse(0, 0, r * 0.45, r * 0.12, 0, 0, 6.283); c.fillStyle = hexA(col, 0.5); c.fill(); c.restore();
    }
    /* الجسم */
    c.fillStyle = d.flash > 0 ? '#ffffff' : '#0c1220';
    c.beginPath(); c.ellipse(0, 0, r * 0.78, r * 0.52, 0, 0, 6.283); c.fill();
    c.strokeStyle = col; c.lineWidth = Math.max(2, r * 0.09); c.stroke();
    /* العين: هي المكان الحساس */
    const eye = d.charge > 0 ? '#ff3d5a' : col;
    c.fillStyle = eye; c.beginPath(); c.arc(0, r * 0.05, r * 0.3, 0, 6.283); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(-r * 0.08, -r * 0.03, r * 0.09, 0, 6.283); c.fill();
    /* الشحن */
    if (d.charge > 0) {
      const k = d.charge / 1.4;
      c.strokeStyle = '#ff3d5a'; c.lineWidth = 3;
      c.beginPath(); c.arc(0, 0, r * (2.2 - 1.2 * k), 0, 6.283); c.stroke();
      c.beginPath(); c.arc(0, 0, r * 1.05, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); c.stroke();
    }
    if (d.stun && T.t < T.stunUntil) { c.font = Math.round(r * 0.7) + 'px system-ui'; c.textAlign = 'center'; c.fillText('💫', 0, -r * 1.1); }
    /* الدم */
    if (d.hp < d.max) {
      c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(-r, r * 0.9, r * 2, 4);
      c.fillStyle = col; c.fillRect(-r, r * 0.9, (r * 2 * d.hp) / d.max, 4);
    }
    if (aimed) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath(); c.arc(0, 0, r * 1.5, 0, 6.283); c.stroke(); c.setLineDash([]); }
    c.restore();
  }
}
function drawEdges(c, W, H, t) {
  const T = SH.Train, O = SH.Orient, pad = 26;
  for (const d of T.drones) {
    const p = O.project(T.dir(d), W, H, G.F);
    if (p.z > 0.1 && p.x > 0 && p.x < W && p.y > 0 && p.y < H) continue;
    let ang = Math.atan2(-p.ay, p.ax);
    if (p.z <= 0.1 && Math.abs(p.ax) < 1e-3 && Math.abs(p.ay) < 1e-3) ang = 0;
    const cx = W / 2, cy = H / 2, dx = Math.cos(ang), dy = Math.sin(ang);
    const s = Math.min((W / 2 - pad) / Math.abs(dx || 1e-6), (H / 2 - pad) / Math.abs(dy || 1e-6));
    const x = cx + dx * s, y = cy + dy * s;
    const warn = d.charge > 0;
    c.save(); c.translate(x, y); c.rotate(ang);
    c.globalAlpha = warn ? 0.6 + 0.4 * Math.sin(t / 60) : 0.85;
    c.fillStyle = warn ? '#ff3d5a' : d.K.col;
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-4, 0); c.lineTo(-8, 10); c.closePath(); c.fill();
    c.restore(); c.globalAlpha = 1;
  }
}

function drawFx(c, dt) {
  const F = G.fx;
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  F.beams = F.beams.filter(b => (b.t += dt) < b.life);
  for (const b of F.beams) {
    const k = 1 - b.t / b.life;
    c.strokeStyle = hexA(b.col, 0.35 * k); c.lineWidth = b.w * 4 * k + 2; c.beginPath(); c.moveTo(b.a.x, b.a.y); c.lineTo(b.b.x, b.b.y); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,' + (0.9 * k) + ')'; c.lineWidth = b.w * k + 0.5; c.beginPath(); c.moveTo(b.a.x, b.a.y); c.lineTo(b.b.x, b.b.y); c.stroke();
  }
  F.parts = F.parts.filter(p => (p.t += dt) < p.life);
  for (const p of F.parts) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy = p.vy * 0.94 + 200 * dt;
    const k = 1 - p.t / p.life; c.fillStyle = hexA(p.col, k); c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  }
  F.rings = F.rings.filter(r => (r.a -= dt * 2.2) > 0);
  for (const r of F.rings) { r.r += r.grow * dt; c.strokeStyle = hexA(r.col, r.a); c.lineWidth = 3 * r.a + 1; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 6.283); c.stroke(); }
  for (const r of F.rockets) {
    r.t += dt; const k = Math.min(1, r.t / r.life), x = r.a.x + (r.b.x - r.a.x) * k, y = r.a.y + (r.b.y - r.a.y) * k - Math.sin(k * Math.PI) * 40;
    for (let i = 0; i < 3; i++) F.parts.push({ x, y, vx: rnd(-40, 40), vy: rnd(-40, 40), life: 0.35, t: 0, col: i ? '#ff7b3d' : '#ffd23f', s: rnd(3, 6) });
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 6 - 3 * k, 0, 6.283); c.fill();
    if (k >= 1 && !r.fired) { r.fired = true; boomFx(r.b.x, r.b.y, '#ff7b3d', 30); Sfx.play('boom'); G.shake = 0.8; r.done && r.done(); }
  }
  F.rockets = F.rockets.filter(r => !r.fired);
  c.restore();
  F.texts = F.texts.filter(s => (s.t += dt) < s.life);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const s of F.texts) {
    const k = s.t / s.life;
    c.globalAlpha = 1 - k * k; c.font = '800 ' + s.size + 'px Tajawal, system-ui, sans-serif';
    c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(s.txt, s.x, s.y - k * 40); c.fillStyle = s.col; c.fillText(s.txt, s.x, s.y - k * 40);
  }
  c.globalAlpha = 1;
}

function drawCrosshair(c, W, H, t) {
  const P = G.P, cx = W / 2, cy = H / 2, w = P.w;
  let col = '#ffffff';
  if (G.kind === 'train' && G.drone) col = ENEMY;
  else if (G.aim) {
    if (G.kind === 'online') { const p = G.room.player(G.aim.tr.ident); col = !p || p.me ? UNKNOWN : isFriend(p) ? FRIEND : ENEMY; }
    else col = ENEMY;
  }
  const scoped = w === 'sniper' && G.zoom > 1;
  if (scoped) {
    const R = Math.min(W, H) * 0.46;
    c.fillStyle = 'rgba(0,0,0,.82)'; c.beginPath(); c.rect(0, 0, W, H); c.arc(cx, cy, R, 0, 6.283, true); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R, 0, 6.283); c.stroke();
    c.strokeStyle = hexA(col, 0.9); c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx - 8, cy); c.moveTo(cx + 8, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy - 8); c.moveTo(cx, cy + 8); c.lineTo(cx, cy + R); c.stroke();
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(cx - 5, cy + i * R / 6); c.lineTo(cx + 5, cy + i * R / 6); c.stroke(); }
  }
  c.save(); c.translate(cx, cy);
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.2; c.lineCap = 'round';
  const spread = 10 + G.recoil * 8;
  /* نرسم الشكل مرتين: حد غامق تحته ثم اللون، عشان يبان على السما والجدران الفاتحة (بدل الظل، لأنه ثقيل على سفاري) */
  const twice = path => { c.beginPath(); path(); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 4.6; c.stroke(); c.strokeStyle = col; c.lineWidth = 2.2; c.stroke(); };
  const dot = r => { c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.arc(0, 0, r + 1.2, 0, 6.283); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.fill(); };
  if (w === 'shotgun') {
    const R = tolPx();
    c.globalAlpha = 0.9;
    twice(() => { c.arc(0, 0, R, 0, 6.283); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; c.moveTo(Math.cos(a) * (R - 6), Math.sin(a) * (R - 6)); c.lineTo(Math.cos(a) * (R + 6), Math.sin(a) * (R + 6)); } });
    dot(2.5);
  } else if (!scoped) {
    const L = w === 'sniper' ? 14 : 9;
    twice(() => {
      c.moveTo(-spread - L, 0); c.lineTo(-spread, 0); c.moveTo(spread, 0); c.lineTo(spread + L, 0);
      c.moveTo(0, -spread - L); c.lineTo(0, -spread); c.moveTo(0, spread); c.lineTo(0, spread + L);
    });
    dot(2);
    if (w === 'sniper') { c.globalAlpha = 0.6; c.strokeStyle = col; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, 26, 0, 6.283); c.stroke(); }
  } else dot(2.2);
  /* علامة الإصابة */
  if (G.marker > 0) {
    c.globalAlpha = G.marker; c.strokeStyle = G.markerHead ? '#ffd23f' : '#fff'; c.lineWidth = 3;
    const a = 9, b = 19 + (1 - G.marker) * 6;
    c.beginPath(); c.moveTo(-a, -a); c.lineTo(-b, -b); c.moveTo(a, -a); c.lineTo(b, -b); c.moveTo(-a, a); c.lineTo(-b, b); c.moveTo(a, a); c.lineTo(b, b); c.stroke();
  }
  c.restore(); c.globalAlpha = 1;
}

/* السلاح: مسدس ليزر من منظورك، تحت يمين ومصوّب على النيشان، ويرتد مع كل طلقة */
function gunGeo() {
  const W = G.W, H = G.H, land = W > H * 1.2, s = Math.min(W, H) / (land ? 560 : 420), bx = W * (land ? 0.6 : 0.66), by = H + 26 * s;
  const ang = Math.atan2(W / 2 - bx, by - H / 2);
  const L = (G.P && G.P.w === 'sniper' ? 200 : G.P && G.P.w === 'shotgun' ? 150 : 172);
  return { s, bx, by, ang, L };
}
function drawGun(c, W, H, t) {
  const P = G.P, Wp = wpn();
  if (P.w === 'sniper' && G.zoom > 1) return;
  const { s, bx, by, ang, L } = gunGeo(), rec = G.recoil;
  c.save(); c.translate(bx, by + rec * 16 * s); c.rotate(ang + rec * 0.04); c.scale(s, s);
  const top = -L * 0.74;
  /* الجسم */
  const gr = c.createLinearGradient(-60, 0, 60, 0);
  gr.addColorStop(0, '#0e1422'); gr.addColorStop(0.45, '#33405e'); gr.addColorStop(0.55, '#2a3550'); gr.addColorStop(1, '#0b101b');
  c.fillStyle = gr;
  c.beginPath(); c.moveTo(-62, 10); c.lineTo(62, 10); c.lineTo(34, top); c.lineTo(-34, top); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(160,200,255,.18)'; c.lineWidth = 2; c.stroke();
  /* الماسورة */
  const bw = P.w === 'shotgun' ? 24 : 16;
  c.fillStyle = '#1a2133';
  c.beginPath(); c.moveTo(-bw - 4, top); c.lineTo(bw + 4, top); c.lineTo(bw, -L); c.lineTo(-bw, -L); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(160,200,255,.15)'; c.stroke();
  /* الشريط العلوي */
  c.fillStyle = 'rgba(200,220,255,.14)';
  c.beginPath(); c.moveTo(-7, 10); c.lineTo(7, 10); c.lineTo(4, top); c.lineTo(-4, top); c.closePath(); c.fill();
  /* المنظار للقنّاص */
  if (P.w === 'sniper') {
    c.fillStyle = '#0a0e18'; c.fillRect(-15, top * 0.75, 30, top * 0.42);
    c.strokeStyle = Wp.col; c.globalAlpha = 0.7; c.lineWidth = 2; c.strokeRect(-15, top * 0.75, 30, top * 0.42); c.globalAlpha = 1;
    c.fillStyle = hexA(Wp.col, 0.6); c.beginPath(); c.ellipse(0, top * 1.17, 13, 5, 0, 0, 6.283); c.fill();
  }
  /* خطوط الطاقة على الجنبين: تفضى مع الطلقات */
  const k = P.reloadEnd ? clamp((now() - P.reloadStart) / (P.reloadEnd - P.reloadStart), 0, 1) : P.mag / Wp.mag;
  c.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x0 = side * 48, y0 = -6, x1 = side * 27, y1 = top + 14;
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 7; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = hexA(Wp.col, 0.28); c.lineWidth = 10;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); c.stroke();
    c.strokeStyle = Wp.col; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); c.stroke();
    
  }
  /* الفوهة */
  const holes = P.w === 'shotgun' ? [-10, 10] : [0];
  for (const hx of holes) {
    c.fillStyle = '#04060b'; c.beginPath(); c.ellipse(hx, -L, P.w === 'shotgun' ? 9 : 11, 4, 0, 0, 6.283); c.fill();
    c.strokeStyle = Wp.col; c.globalAlpha = 0.55 + rec * 0.45; c.lineWidth = 2.5; c.stroke(); c.globalAlpha = 1;
  }
  if (rec > 0.55) {
    c.globalCompositeOperation = 'lighter';
    const fl = c.createRadialGradient(0, -L - 8, 0, 0, -L - 8, 46 * rec);
    fl.addColorStop(0, 'rgba(255,255,255,.95)'); fl.addColorStop(0.35, hexA(Wp.col, 0.8)); fl.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = fl; c.beginPath(); c.arc(0, -L - 8, 46 * rec, 0, 6.283); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  c.restore(); c.globalAlpha = 1;
}

/* ------------------------------------------------------------ الواجهة */
function hud(t) {
  const P = G.P, Wp = wpn(), C = G.hudCache, ph = phase();
  const set = (id, v, prop) => { const key = id + (prop || ''); if (C[key] === v) return; C[key] = v; const el = $(id); if (el) { if (prop) el.style[prop] = v; else el.textContent = v; } };
  const hp = Math.max(0, Math.round(P.hp));
  set('#hHpTxt', String(hp));
  set('#hHpBar', hp + '%', 'width');
  set('#hHpBar', hp > 50 ? '#5cff8d' : hp > 25 ? '#ffd23f' : '#ff3d5a', 'background');
  document.body.classList.toggle('lowhp', P.al && hp <= 25);
  set('#hAmmo', P.reloadEnd ? '…' : P.mag + '/' + Wp.mag);
  set('#hWpn', Wp.ico + ' ' + Wp.name);
  const rl = P.reloadEnd ? clamp((t - P.reloadStart) / (P.reloadEnd - P.reloadStart), 0, 1) : 0;
  set('#btnReload', P.reloadEnd ? 'conic-gradient(#2de2e6 ' + Math.round(rl * 360) + 'deg, rgba(255,255,255,.12) 0)' : '', 'background');
  for (const k of Object.keys(ABIL)) {
    const left = Math.max(0, P.cd[k] - t), A = ABIL[k];
    const el = $('#ab-' + k);
    const v = left ? Math.ceil(left / 1000) : 0;
    if (C['ab' + k] !== v) { C['ab' + k] = v; el.classList.toggle('cool', !!left); el.querySelector('b').textContent = left ? v : ''; if (!left && t > 2000 && P.cd[k]) Sfx.play('ready'); }
    el.style.setProperty('--p', left ? Math.round((1 - left / A.cd) * 360) + 'deg' : '360deg');
  }
  $('#hurt').style.opacity = G.hurtA.toFixed(2);
  const bl = Math.max(0, P.blindUntil - t);
  $('#blind').style.opacity = bl ? Math.min(1, bl / 1200).toFixed(2) : '0';
  set('#hShield', t < P.shieldUntil ? '🛡️ ' + Math.ceil((P.shieldUntil - t) / 1000) : t < P.protUntil ? '✨ محمي' : '');
  const seen = G.tracks.filter(x => !x.stale).length;
  set('#hPeople', (Vn.state === 'ready' ? (seen ? '👁️ ' + seen : '👁️ —') : Vn.state === 'failed' ? '👁️ ✖' : '👁️ …') + (G.dbg ? ' · ' + Vn.info() + (G.view === 'center' ? ' · نص' : '') + ' · رسم ' + Math.round(G.drawMs) + 'ms' + (G.dprCap < 2 ? ' · دقة ' + G.dprCap : '') : ''));

  if (G.kind === 'train') {
    const T = SH.Train;
    set('#hTimer', 'موجة ' + Math.max(1, T.wave));
    set('#hScore', String(T.score) + (T.combo > 1 ? '  ×' + T.combo.toFixed(1) : ''));
    set('#hKD', '🛸 ' + T.kills);
    set('#center', T.bannerT > 0 ? T.banner : '');
  } else {
    const g = G.room.game || {};
    if (ph === 'cd') set('#center', String(Math.max(1, Math.ceil((g.t0 - G.room.hostNow()) / 1000))));
    else if (ph === 'play' && G.room.hostNow() - g.t0 < 1200) set('#center', 'يلا!');
    else if (ph === 'end') set('#center', 'انتهى الوقت!');
    else set('#center', G.msgT > t ? C.msg || '' : '');
    const left = ph === 'cd' ? g.dur : timeLeft(), s = Math.ceil(left / 1000);
    set('#hTimer', Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
    document.body.classList.toggle('hurry', ph === 'play' && s <= 30);
    if (teams()) {
      const sc = { a: 0, b: 0 };
      for (const p of G.room.list()) { const st = p.me ? getState() : p.st || {}; sc[p.t === 'b' ? 'b' : 'a'] += st.k | 0; }
      set('#hScore', TEAMS.a.ico + ' ' + sc.a + '  :  ' + sc.b + ' ' + TEAMS.b.ico);
    } else {
      const list = results().sort((a, b) => b.k - a.k || a.d - b.d);
      const rank = list.findIndex(x => x.id === me().id) + 1;
      set('#hScore', '#' + rank + ' من ' + list.length);
    }
    set('#hKD', '💥 ' + P.k + '  💀 ' + P.d);
    if (!P.al) set('#deadT', String(Math.max(0, Math.ceil((P.deadUntil - t) / 1000))));
  }
  if (!$('#board').hidden && (!C.boardT || t - C.boardT > 500)) { C.boardT = t; renderBoard(); }
}
let toastTimer = 0;
function toast(s) {
  const el = $('#toast'); el.textContent = s; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
}
function banner(s) { G.hudCache.msg = s; G.hudCache['#center'] = null; G.msgT = now() + 1800; }
function toggleBoard(on) {
  const b = $('#board'); b.hidden = on === undefined ? !b.hidden : !on;
  if (!b.hidden) renderBoard();
}
function renderBoard() {
  const b = $('#board');
  if (G.kind === 'train') {
    const T = SH.Train;
    b.innerHTML = '<div class="bd"><h3>التدريب</h3><p>الموجة ' + T.wave + ' · النقاط ' + T.score + ' · درونات ' + T.kills + ' · الدقة ' + (T.shots ? Math.round((T.hits / T.shots) * 100) : 0) + '%</p><small>اضغط بأي مكان للرجوع</small></div>';
    return;
  }
  b.innerHTML = '<div class="bd">' + boardHtml(results()) + '<small>اضغط بأي مكان للرجوع</small></div>';
}
function boardHtml(res) {
  const rows = res.slice().sort((a, b) => b.k - a.k || a.d - b.d || b.hs - a.hs);
  const tm = teams();
  const row = r => {
    const p = G.room ? G.room.player(r.id) : null;
    const col = tm ? TEAMS[r.t === 'b' ? 'b' : 'a'].col : colorOf(p || r);
    return '<tr' + (G.room && r.id === G.room.me.id ? ' class="me"' : '') + '><td><i style="background:' + col + '"></i>' + esc(r.n) + '</td><td>' + r.k + '</td><td>' + r.d + '</td><td>' + r.hs + '</td></tr>';
  };
  const head = '<tr><th></th><th>💥</th><th>💀</th><th>🎯</th></tr>';
  if (!tm) return '<table>' + head + rows.map(row).join('') + '</table>';
  let h = '';
  for (const k of ['a', 'b']) {
    const list = rows.filter(r => (r.t === 'b' ? 'b' : 'a') === k), sum = list.reduce((s, r) => s + r.k, 0);
    h += '<h4 style="color:' + TEAMS[k].col + '">' + TEAMS[k].ico + ' ' + TEAMS[k].name + ' · ' + sum + '</h4><table>' + head + list.map(row).join('') + '</table>';
  }
  return h;
}

/* ------------------------------------------------------------ أدوات */
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function hexA(hex, a) {
  if (hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
}

SH.Game = { G, Cam, begin, stop, onEvent, results, boardHtml, WEAPONS, ABIL, TEAMS, FFA_COLS, colorOf, toast, sendState, phase, setRound: n => { G.round = n; } };
})();
