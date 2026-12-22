'use strict';
/* شعاع: عين اللعبة.
   • تحمّل نموذج «هيكل الجسم» من MediaPipe (من الإنترنت أول مرة، وبعدها من ذاكرة الجوال).
   • تحوّل نقاط الجسم لأشكال على الشاشة: دائرة الراس، مضلّع الصدر، وأنابيب الأيدي والرجول.
   • «بصمة اللبس»: توزيع ألوان الصدر، عشان نعرف مين الشخص اللي بالنيشان.
   • متتبّع بسيط يربط الشخص من فريم للي بعده ويجمّع التصويت على هويته. */
(() => {
const SH = (globalThis.SH = globalThis.SH || {});

const MP_VER = '1.5.0';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VER;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/* ------------------------------------------------------------ التحميل */
const PREF = 'shuaa.eye';
const pref = () => { try { const p = JSON.parse(localStorage.getItem(PREF)); return p && Date.now() - p.t < 14 * 864e5 ? p : null; } catch (e) { return null; } };
const WARM = 4;              /* أول كم فحص فيهم تجهيز (تسخين)، ما نحسبهم بالسرعة */
const V = {
  state: 'idle', error: '', delegate: '', pose: null, lastTs: 0, ms: 0, n: 0, poses: 2, cap: 4, busy: false, failRow: 0, rebuilt: false,
  trial: { stage: 0, first: null, done: false },
  load() {
    if (V._p) return V._p;
    V.state = 'loading';
    V._p = (async () => {
      V._mod = await import(CDN + '/vision_bundle.mjs');
      V._files = await V._mod.FilesetResolver.forVisionTasks(CDN + '/wasm');
      const r = await fetch(MODEL);
      if (!r.ok) throw new Error('model ' + r.status);
      V._model = new Uint8Array(await r.arrayBuffer());
      const p = pref();
      if (p) V.trial.done = true;                    /* جرّبنا هالجهاز قبل: نبدأ باللي طلع أسرع */
      const first = p && p.d === 'CPU' ? 'CPU' : 'GPU';
      try { await make(first); } catch (e) { V.trial.done = true; await make(first === 'GPU' ? 'CPU' : 'GPU'); }
      V.state = 'ready';
      return V;
    })().catch(e => { V.state = 'failed'; V.error = String((e && e.message) || e); V._p = null; throw e; });
    return V._p;
  },
  /* يرجّع قائمة أجسام، كل جسم 33 نقطة {x,y,v} نسبةً لحجم الصورة */
  detect(src) {
    if (!V.pose) return [];
    let ts = performance.now();
    if (ts <= V.lastTs) ts = V.lastTs + 0.01;
    V.lastTs = ts;
    const t0 = performance.now();
    let r;
    try { r = V.pose.detectForVideo(src, ts); }
    catch (e) {
      /* مثلاً سفاري سحب كرت الرسم لما طلعت من الصفحة: نجهّز العين من جديد، ولو تكررت نروح للطريقة الثانية */
      if (++V.failRow >= 4 && !V.busy) { V.failRow = 0; swap(V.rebuilt ? 'CPU' : V.delegate); V.rebuilt = true; }
      return [];
    }
    V.failRow = 0;
    const dt = performance.now() - t0;
    V.last = dt; V.n++;
    if (V.n > WARM) V.ms = V.ms ? V.ms * 0.8 + dt * 0.2 : dt;
    const out = [];
    for (const lm of (r && r.landmarks) || []) out.push(lm.map(p => ({ x: p.x, y: p.y, v: p.visibility === undefined ? 1 : p.visibility })));
    return out;
  },
  /* كم نريّح بين فحص وفحص: الفحص يوقف الشاشة وهو شغّال، فما نخليه ياخذ أكثر من ثلث الوقت تقريباً */
  gap() { const m = V.ms || V.last || 40; return clamp(m * 2.6, 45, 320); },
  /* كم شخص نتابع بنفس الوقت (كل ما زاد ثقل). ما نتعدى السقف اللي نزّلناه لو الجهاز بطيء */
  want(n) {
    n = clamp(n | 0, 1, V.cap);
    if (V.state !== 'ready' || V.busy || n === V.poses || !V.pose) { if (V.state !== 'ready') V.poses = n; return; }
    V.busy = true; V.poses = n;
    Promise.resolve(V.pose.setOptions({ numPoses: n })).catch(() => {}).then(() => { V.busy = false; V.n = 0; V.ms = 0; });
  },
  /* تنادى كل ثانية تقريباً وقت اللعب: تختار أسرع طريقة للجهاز، ولو بقى بطيء تقلل عدد المتابَعين */
  tune() {
    if (V.state !== 'ready' || V.busy || V.n < WARM + 12) return;
    const T = V.trial, other = V.delegate === 'GPU' ? 'CPU' : 'GPU';
    if (!T.done) {
      if (T.stage === 0) {
        if (V.ms > 70) { T.first = { d: V.delegate, ms: V.ms }; T.stage = 1; swap(other); return; }
        T.done = true; savePref();
      } else if (T.stage === 1) {
        if (V.ms > T.first.ms * 0.9) { T.stage = 2; swap(T.first.d); return; }          /* الأولى كانت أحسن: نرجع لها */
        T.done = true; savePref();
      } else { T.done = true; savePref(); }
      return;
    }
    if (V.ms > 60 && V.poses > 1) { V.cap = V.poses - 1; V.want(V.cap); }
  },
  info() { return V.state !== 'ready' ? V.state : V.delegate + ' ' + Math.round(V.ms || V.last || 0) + 'ms ×' + V.poses; }
};
function savePref() { try { localStorage.setItem(PREF, JSON.stringify({ d: V.delegate, ms: Math.round(V.ms), t: Date.now() })); } catch (e) {} }
function build(d) {
  const o = {
    baseOptions: { modelAssetBuffer: V._model, delegate: d },
    runningMode: 'VIDEO', numPoses: V.poses,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
  };
  /* لوحة رسم عادية بدل OffscreenCanvas: أضمن على سفاري (الآيفون) */
  if (d === 'GPU') o.canvas = document.createElement('canvas');
  return V._mod.PoseLandmarker.createFromOptions(V._files, o);
}
async function make(d) {
  const old = V.pose, oldD = V.delegate;
  /* نقفل القديمة أول عشان ما تجتمع نسختين بالذاكرة: الآيفون يقفل الصفحة لو الذاكرة زادت */
  if (old) { V.pose = null; try { old.close(); } catch (e) {} }
  try { V.pose = await build(d); V.delegate = d; }
  catch (e) {
    if (old && oldD !== d) { V.pose = await build(oldD); V.delegate = oldD; }     /* ما ضبطت: نرجع للي كانت شغالة */
    throw e;
  }
  finally { V.n = 0; V.ms = 0; }
}
function swap(d) {
  V.busy = true;
  make(d).catch(() => { V.trial.done = true; }).then(() => { V.busy = false; });
}

/* ------------------------------------------------------------ الأشكال */
const LIMBS = [[11, 13, 0.5], [13, 15, 0.42], [12, 14, 0.5], [14, 16, 0.42], [23, 25, 0.7], [25, 27, 0.55], [24, 26, 0.7], [26, 28, 0.55]];

/* lm نسبية، W×H حجم المكان اللي نرسم عليه. يرجّع null لو الجسم ناقص مرة */
function geom(lm, W, H) {
  const P = i => ({ x: lm[i].x * W, y: lm[i].y * H, v: lm[i].v });
  const ls = P(11), rs = P(12);
  /* لازم الكتوف واضحة ومعها شي ثاني من الجسم (راس أو ورك)، وإلا غالباً مو إنسان */
  if (Math.max(ls.v, rs.v) < 0.5 || Math.min(ls.v, rs.v) < 0.2) return null;
  const core = (ls.v + rs.v + Math.max(lm[23].v, lm[24].v) + Math.max(lm[0].v, lm[7].v, lm[8].v)) / 4;
  if (core < 0.45) return null;
  const sw = Math.max(dist(ls, rs), 4);
  const sm = mid(ls, rs);
  /* اتجاه «تحت» عمودي على خط الكتوف */
  let dx = -(rs.y - ls.y), dy = rs.x - ls.x; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  if (dy < 0) { dx = -dx; dy = -dy; }
  let lh = P(23), rh = P(24);
  const hipsOk = lh.v > 0.3 && rh.v > 0.3 && dist(mid(lh, rh), sm) > sw * 0.6;
  if (!hipsOk) { lh = { x: ls.x + dx * sw * 1.3, y: ls.y + dy * sw * 1.3, v: 0 }; rh = { x: rs.x + dx * sw * 1.3, y: rs.y + dy * sw * 1.3, v: 0 }; }
  const hm = mid(lh, rh), th = Math.max(dist(sm, hm), sw * 0.8);

  /* الراس: متوسط الخشم والعيون والإذنين الظاهرة */
  let hx = 0, hy = 0, hn = 0;
  for (const i of [0, 2, 5, 7, 8]) { const p = P(i); if (p.v > 0.3) { hx += p.x; hy += p.y; hn++; } }
  const ears = P(7).v > 0.25 && P(8).v > 0.25 ? dist(P(7), P(8)) : 0;
  const hr = Math.max(ears * 0.62, sw * 0.27, th * 0.21, 5);
  let head;
  if (hn) head = { x: hx / hn, y: hy / hn - hr * 0.18, r: hr };
  else head = { x: sm.x - dx * th * 0.42, y: sm.y - dy * th * 0.42, r: hr };   /* الراس مو باين: نقدّره فوق الكتوف */

  /* الصدر: الكتوف والورك، موسّع شوي */
  const c = { x: (ls.x + rs.x + lh.x + rh.x) / 4, y: (ls.y + rs.y + lh.y + rh.y) / 4 };
  const grow = p => ({ x: c.x + (p.x - c.x) * 1.14, y: c.y + (p.y - c.y) * 1.08 });
  const torso = [grow(ls), grow(rs), grow(rh), grow(lh)];

  const limbs = [];
  for (const [a, b, k] of LIMBS) {
    const A = P(a), B = P(b);
    if (A.v > 0.35 && B.v > 0.35) limbs.push({ a: A, b: B, r: hr * k });
  }

  let x0 = head.x - hr, x1 = head.x + hr, y0 = head.y - hr * 1.15, y1 = head.y + hr;
  const grab = p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); };
  for (const p of torso) grab(p);
  for (const l of limbs) { grab(l.a); grab(l.b); }
  x0 = Math.max(x0, 0); y0 = Math.max(y0, 0); x1 = Math.min(x1, W); y1 = Math.min(y1, H);
  if (x1 - x0 < 6 || y1 - y0 < 6) return null;
  return { head, torso, limbs, box: { x0, y0, x1, y1 }, cx: c.x, cy: c.y, sw, th, hipsOk };
}

function inPoly(pt, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y || 1e-9) + a.x) ins = !ins;
  }
  return ins;
}
function segDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
  const t = l2 ? clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}
/* وين صابت الطلقة؟ 'head' | 'body' | 'limb' | null. tol = سماحية النيشان بالبكسل */
function hit(g, x, y, tol) {
  if (!g) return null;
  const p = { x, y };
  if (dist(p, g.head) <= g.head.r + tol) return 'head';
  if (inPoly(p, g.torso)) return 'body';
  for (let i = 0, j = 3; i < 4; j = i++) if (segDist(p, g.torso[i], g.torso[j]) <= tol) return 'body';
  for (const l of g.limbs) if (segDist(p, l.a, l.b) <= l.r + tol) return 'limb';
  return null;
}
/* أقرب نقطة بالجسم للنيشان (للمساعدة بالتصويب والرسم) */
function aimDist(g, x, y) {
  if (!g) return Infinity;
  const p = { x, y };
  let d = Math.max(0, dist(p, g.head) - g.head.r);
  if (inPoly(p, g.torso)) return 0;
  for (let i = 0, j = 3; i < 4; j = i++) d = Math.min(d, segDist(p, g.torso[i], g.torso[j]));
  for (const l of g.limbs) d = Math.min(d, Math.max(0, segDist(p, l.a, l.b) - l.r));
  return d;
}

/* ------------------------------------------------------------ بصمة اللبس
   28 خانة: 12 لون × (غامق/فاتح) + 4 رماديات (أسود، رمادي غامق، رمادي فاتح، أبيض).
   التوزيع ناعم بين الخانات المتجاورة عشان تغيّر الإضاءة البسيط ما يقلب النتيجة. */
const NB = 28, GRAYS = [0.08, 0.32, 0.6, 0.88];
function binSample(hist, r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, d = mx - mn, s = mx ? d / mx : 0;
  const cw = clamp((s - 0.17) / 0.15, 0, 1) * clamp((v - 0.13) / 0.12, 0, 1);
  let top = -1, topW = 0;
  if (cw > 0) {
    let h;
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 2 + 12) % 12;                        /* 12 خانة، كل وحدة 30 درجة */
    const h0 = Math.floor(h) % 12, f = h - Math.floor(h), h1 = (h0 + 1) % 12;
    const bw = clamp((v - 0.4) / 0.28, 0, 1);
    const w = [[h0 * 2, cw * (1 - f) * (1 - bw)], [h0 * 2 + 1, cw * (1 - f) * bw], [h1 * 2, cw * f * (1 - bw)], [h1 * 2 + 1, cw * f * bw]];
    for (const [i, x] of w) { hist[i] += x; if (x > topW) { topW = x; top = i; } }
  }
  if (cw < 1) {
    const a = 1 - cw;
    let k = 0; while (k < 3 && v > GRAYS[k + 1]) k++;
    if (v <= GRAYS[0]) { hist[24] += a; if (a > topW) top = 24; }
    else if (k >= 3) { hist[27] += a; if (a > topW) top = 27; }
    else {
      const f = clamp((v - GRAYS[k]) / (GRAYS[k + 1] - GRAYS[k]), 0, 1);
      hist[24 + k] += a * (1 - f); hist[25 + k] += a * f;
      if (a * Math.max(f, 1 - f) > topW) top = f > 0.5 ? 25 + k : 24 + k;
    }
  }
  return top;
}
/* img: ImageData بنفس حجم W×H اللي انحسب عليه g */
function signature(img, g) {
  if (!g) return null;
  const W = img.width, H = img.height, data = img.data;
  const [A, B, C, D] = g.torso;                      /* كتف، كتف، ورك، ورك */
  const hist = new Float32Array(NB), px = [];
  const N = 16;
  for (let j = 0; j < N; j++) {
    const v = 0.14 + (0.86 - 0.14) * (j / (N - 1));
    for (let i = 0; i < N; i++) {
      const u = 0.2 + 0.6 * (i / (N - 1));
      const p = lerp(lerp(A, B, u), lerp(D, C, u), v);
      const x = Math.round(p.x), y = Math.round(p.y);
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const o = (y * W + x) * 4, r = data[o], gg = data[o + 1], b = data[o + 2];
      px.push([r, gg, b, binSample(hist, r, gg, b)]);
    }
  }
  if (px.length < 40) return null;
  let tot = 0; for (let i = 0; i < NB; i++) tot += hist[i];
  for (let i = 0; i < NB; i++) hist[i] /= tot || 1;
  return { h: hist, sw: swatch(hist, px), n: px.length };
}
function swatch(hist, px) {
  let best = 0; for (let i = 1; i < NB; i++) if (hist[i] > hist[best]) best = i;
  let r = 0, g = 0, b = 0, n = 0;
  for (const p of px) if (p[3] === best) { r += p[0]; g += p[1]; b += p[2]; n++; }
  if (!n) for (const p of px) { r += p[0]; g += p[1]; b += p[2]; n++; }
  const hx = x => Math.round(x / n).toString(16).padStart(2, '0');
  return '#' + hx(r) + hx(g) + hx(b);
}
/* المقارنة على مستويين:
   • «خشن» (16 خانة): لون الصبغة بدون درجة الإضاءة + ٤ رماديات، مع تسامح للخانة المجاورة.
     هذا اللي يخلي القميص الأحمر يبقى أحمر بالشمس وبالظل.
   • «دقيق» (28 خانة): يفرّق الغامق من الفاتح لما الإضاءة متقاربة. */
const HUE_N = 0.15, W_COARSE = 0.7;
/* الرماديات (أسود، رمادي غامق، فاتح، أبيض): الثوب الأبيض بالظل يبان رمادي فاتح، فنعطي الجار وزن أكبر */
const GRAY_K = (() => { const w = [0.55, 0.28, 0.12, 0.05], K = []; for (let k = 0; k < 4; k++) { let t = 0; const r = []; for (let j = 0; j < 4; j++) { r[j] = w[Math.abs(k - j)]; t += r[j]; } K.push(r.map(x => x / t)); } return K; })();
function coarse(a) {
  if (a._c) return a._c;
  const hue = new Float32Array(12), out = new Float32Array(16);
  for (let h = 0; h < 12; h++) hue[h] = a[2 * h] + a[2 * h + 1];
  for (let h = 0; h < 12; h++) out[h] = (1 - 2 * HUE_N) * hue[h] + HUE_N * (hue[(h + 11) % 12] + hue[(h + 1) % 12]);
  for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) out[12 + j] += a[24 + k] * GRAY_K[k][j];
  try { a._c = out; } catch (e) {}
  return out;
}
function similarityOld(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let s = 0; for (let i = 0; i < a.length; i++) s += Math.min(a[i], b[i]);
  return s;
}
function similarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  const ca = coarse(a), cb = coarse(b);
  let c = 0; for (let i = 0; i < 16; i++) c += Math.min(ca[i], cb[i]);
  return W_COARSE * c + (1 - W_COARSE) * similarityOld(a, b);
}
function average(list) {
  const out = new Float32Array(NB); let n = 0;
  for (const h of list) { if (!h) continue; for (let i = 0; i < NB; i++) out[i] += h[i]; n++; }
  if (!n) return null;
  let t = 0; for (let i = 0; i < NB; i++) t += out[i];
  for (let i = 0; i < NB; i++) out[i] /= t || 1;
  return out;
}
/* للإرسال بالشبكة: أرقام قصيرة */
const pack = h => (h ? Array.from(h, x => Math.round(x * 1000)) : null);
const unpack = a => (Array.isArray(a) && a.length === NB ? Float32Array.from(a, x => (+x || 0) / 1000) : null);

/* ------------------------------------------------------------ المتتبّع */
class Tracker {
  constructor() { this.tracks = []; this.next = 1; }
  update(geoms, now, keep) {
    const free = this.tracks.slice(), out = [];
    for (const g of geoms) {
      let best = null, bd = Infinity;
      for (const t of free) {
        const d = Math.hypot(t.g.cx - g.cx, t.g.cy - g.cy);
        if (d < Math.max(g.th * 1.1, 50) && d < bd) { bd = d; best = t; }
      }
      if (best) { free.splice(free.indexOf(best), 1); best.g = g; best.seen = now; out.push(best); }
      else out.push({ id: this.next++, g, seen: now, born: now, votes: new Map(), ident: null, conf: 0, sigAt: 0, sm: null });
    }
    /* اللي اختفى توه نخليه شوي عشان الرسم ما يرمش */
    for (const t of free) if (now - t.seen < (keep || 250)) { t.stale = true; out.push(t); }
    for (const t of out) if (t.seen === now) t.stale = false;
    this.tracks = out;
    return out;
  }
  clear() { this.tracks = []; }
}
/* حد التعرّف: لازم لبس الشخص يطابق البصمة المسجّلة بهالنسبة عشان نقول «هذا فلان».
   ID_ON للدخول و ID_OFF للخروج، عشان الاسم ما يرمش لو النسبة تتأرجح حول الحد. */
const ID_ON = 0.46, ID_OFF = 0.36, LEARN_AT = 0.62;
/* cands: [{id, sig, learn}]. sig = البصمة المسجّلة، learn = اللي تعلمناه من كاميرتنا بهالجولة.
   opts.loose = الهوست قفل «التحقق من اللبس»: ناخذ الأقرب حتى لو تحت الحد. */
function vote(track, sig, cands, opts) {
  if (!sig) return;
  track.sig = sig;
  for (const c of cands) {
    if (!c.sig && !c.learn) continue;
    const s = Math.max(c.sig ? similarity(sig, c.sig) : 0, c.learn ? similarity(sig, c.learn) : 0);
    const old = track.votes.get(c.id);
    track.votes.set(c.id, old === undefined ? s : old * 0.6 + s * 0.4);
  }
  pickIdent(track, cands, opts);
}
function pickIdent(track, cands, opts) {
  const loose = !!(opts && opts.loose);
  let best = null, bs = -1, second = -1;
  for (const c of cands) {
    if (!track.votes.has(c.id)) continue;
    const s = track.votes.get(c.id);
    if (s > bs) { second = bs; bs = s; best = c.id; } else if (s > second) second = s;
  }
  let ident = null;
  if (best !== null && (loose || bs >= (track.ident === best ? ID_OFF : ID_ON))) ident = best;
  if (ident === null) {
    /* اللي ما سجّل لبسه ما نقدر نتحقق منه، فأي شخص ما عرفناه ينحسب له */
    const wild = cands.find(c => !c.sig && !c.learn);
    if (wild) ident = wild.id;
    else if (loose && best === null && cands.length === 1) ident = cands[0].id;
  }
  track.ident = ident; track.score = Math.max(0, bs);
  track.conf = ident !== null && ident === best ? Math.max(0, bs - Math.max(second, 0)) : 0;
}
/* لما نتأكد من شخص بنسبة عالية، نحدّث صورته عندنا شوي شوي: يساعد لما الإضاءة تتغير بالتدريج */
function learn(prev, base, sig) {
  const from = prev || base; if (!from) return Float32Array.from(sig);
  const out = new Float32Array(NB);
  for (let i = 0; i < NB; i++) out[i] = from[i] * 0.9 + sig[i] * 0.1;
  return out;
}

V.geom = geom; V.hit = hit; V.aimDist = aimDist;
V.signature = signature; V.similarity = similarity; V.similarityOld = similarityOld; V.average = average; V.pack = pack; V.unpack = unpack;
V.Tracker = Tracker; V.vote = vote; V.pickIdent = pickIdent; V.learn = learn; V.ID_ON = ID_ON; V.LEARN_AT = LEARN_AT; V.CDN = CDN; V.MODEL = MODEL;
SH.Vision = V;
})();
