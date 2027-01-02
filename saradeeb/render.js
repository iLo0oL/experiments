'use strict';
/* سراديب: الرسّام.
   • يرسم العالم على لوحة صغيرة (بكسل منطقي) ثم يكبّرها بعدد صحيح بدون تنعيم، فالبكسلات تطلع حادّة.
   • الترتيب من تحت لفوق: الأرضية المخبوزة ← علامات الأرض (مخاطر وتحذيرات) ← الجدران ← الغنائم والظلال
     ← الشخصيات مرتبة بالـ y ← المقذوفات والجسيمات ← الجو (إضاءة وتعتيم) ← الأسماء والأسهم بالدقة الكاملة.
   • ما فيه تخصيص ذاكرة بالحلقات الساخنة: كل القوائم مسبقة الحجز.

   Render.init(canvas) · Render.resize() · Render.draw(sim, alpha, {shake, paused}) · Render.fx(list)
   Render.worldToScreen(x, y) / Render.screenToWorld(x, y)  → {x, y} بإحداثيات CSS (نفس clientX/clientY)
   Render.view() → {scale, dpr, bw, bh, camX, camY}  (للتشخيص)
*/
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const Art = SRD.Art, World = SRD.World, Data = SRD.Data || {};
const TS = 16, TAU = Math.PI * 2;
const T = (World && World.T) || { FLOOR: 0, WALL: 1, PILLAR: 2, PIT: 3, LAVA: 4, SPIKES: 5 };
const SLOTC = (Art && Art.SLOT) || [['#0099db', '#124e89'], ['#e43b44', '#a22633'], ['#63c74d', '#265c42'], ['#feae34', '#be4a2f']];
const INK = '#181425', BG = '#0b0a12';
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const num = (v, d) => (typeof v === 'number' && v === v ? v : d);
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

/* ---------------------------------------------------------------- الحالة */
let cv = null, cx = null, buf = null, bx = null;
let dpr = 1, scale = 2, baseScale = 2, bw = 0, bh = 0, rectL = 0, rectT = 0, portrait = false;
let camXi = 0, camYi = 0, camInit = false, offX = 0, offY = 0, lastHX = 0, lastHY = 0;
let vx0 = 0, vy0 = 0, vx1 = 0, vy1 = 0;               // المستطيل الظاهر بإحداثيات العالم
let lastNow = 0, clock = 0, mySlot = 0, cw0 = -1, ch0 = -1, frameNo = 0;
let shakeMag = 0, flashA = 0, flashCol = '#ffffff', hurtA = 0, vigKey = '', nBroken = 0;

/* معلومات الرسمات (Art.get يسوي كائن جديد كل مرة، فنخزّنها) */
const meta = new Map();
function info(name) { let g = meta.get(name); if (g === undefined) { g = (Art && Art.get(name)) || null; meta.set(name, g); } return g; }
/* أسماء مركّبة (بادئة + لاحقة) بدون ما نسوي نص جديد كل إطار */
const nmc = new Map();
function nm(a, b) { let m = nmc.get(a); if (!m) { m = new Map(); nmc.set(a, m); } let v = m.get(b); if (v === undefined) { v = a + '_' + b; m.set(b, v); } return v; }
const CHAMP_COL = '#e43bff';
const O = { flip: false, slot: 0, flash: false, outline: null, alpha: 1, rot: 0, scale: 1 };
function ro() { O.flip = false; O.slot = 0; O.flash = false; O.outline = null; O.alpha = 1; O.rot = 0; O.scale = 1; return O; }
/* رسمة مركزها (x,y) مهما كان مرساها، مع دوران وتكبير */
function drawC(g, name, frame, x, y, rot, k, a, ol) {
  const s = info(name); if (!s) return;
  const o = ro(); o.rot = rot || 0; o.scale = k || 1; o.alpha = a == null ? 1 : a; o.outline = ol || null;
  const dx = (s.ax - s.w / 2) * o.scale, dy = (s.ay - s.h / 2) * o.scale, c = Math.cos(o.rot), sn = Math.sin(o.rot);
  Art.draw(g, name, frame, x + dx * c - dy * sn, y + dx * sn + dy * c, o);
}

/* ---------------------------------------------------------------- القياس */
function init(canvas) {
  cv = canvas || null; cx = cv && cv.getContext ? cv.getContext('2d', { alpha: false }) : null;
  buf = null; bakedMap = null; camInit = false; lastNow = 0;
  if (cv && typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { nameGen++; });
  resize();
}
function resize() {
  if (!cv) return;
  dpr = clamp(num(globalThis.devicePixelRatio, 1), 1, 4);
  const r = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
  rectL = r.left || 0; rectT = r.top || 0; cw0 = cv.clientWidth | 0; ch0 = cv.clientHeight | 0;
  const w = Math.max(1, Math.round((r.width || 0) * dpr)), h = Math.max(1, Math.round((r.height || 0) * dpr));
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  portrait = h > w;
  baseScale = Math.max(1, Math.round(Math.min(w, h) / 230));
  setScale(baseScale, true);
}
function setScale(s, force) {
  s = Math.max(1, s | 0);
  const w = Math.ceil(cv.width / s), h = Math.ceil(cv.height / s);
  if (!force && buf && s === scale && w === bw && h === bh) return;
  scale = s; bw = w; bh = h;
  if (!buf) { buf = mk(bw, bh); bx = buf.getContext('2d', { alpha: false }); }
  if (buf.width !== bw) buf.width = bw;
  if (buf.height !== bh) buf.height = bh;
  bx.imageSmoothingEnabled = false;
  vigKey = '';
}

/* ---------------------------------------------------------------- خبز الخريطة */
let bakedMap = null, ground = [null, null], gctx = [null, null], walls = null, wctx = null, theme = 'ruins', mapW = 0, mapH = 0;
let spikeT = new Int32Array(0), nSpike = 0, pilT = new Int32Array(0), nPil = 0;
let glowSpr = null, lightSpr = null, warmSpr = null, redSpr = null;
function radial(size, stops) {
  const c = mk(size, size), g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (let i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]);
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
}
function sprites() {
  if (lightSpr) return;
  lightSpr = radial(64, [0, 'rgba(255,255,255,1)', 0.45, 'rgba(255,255,255,0.75)', 1, 'rgba(255,255,255,0)']);
  warmSpr = radial(64, [0, 'rgba(255,170,70,0.55)', 0.5, 'rgba(255,120,40,0.18)', 1, 'rgba(255,90,20,0)']);
  glowSpr = radial(48, [0, 'rgba(255,90,20,0.10)', 1, 'rgba(255,60,0,0)']);
  redSpr = radial(24, [0, 'rgba(255,40,60,0.75)', 0.5, 'rgba(255,0,50,0.3)', 1, 'rgba(255,0,40,0)']);
}
/* بلاطة: أسفل منتصف الرسمة على أسفل منتصف المربع (العمود ١٦×٢٤ يطلع فوق مربعه) */
function tile(g, name, frame, tx, ty) {
  const s = info(name); if (!s) return;
  Art.draw(g, name, frame, tx * TS + 8 - (s.w >> 1) + s.ax, ty * TS + TS - s.h + s.ay, ro());
}
function bake(map) {
  bakedMap = map; theme = map.theme || 'ruins';
  const W = map.w | 0, H = map.h | 0, t = map.t, deco = map.deco || new Uint8Array(W * H);
  mapW = W * TS; mapH = H * TS; camInit = false; sprites();
  for (let f = 0; f < 2; f++) {
    if (!ground[f] || ground[f].width !== mapW || ground[f].height !== mapH) { ground[f] = mk(mapW, mapH); gctx[f] = ground[f].getContext('2d', { alpha: false }); }
    gctx[f].globalCompositeOperation = 'source-over'; gctx[f].fillStyle = INK; gctx[f].fillRect(0, 0, mapW, mapH);
  }
  if (!walls || walls.width !== mapW || walls.height !== mapH) { walls = mk(mapW, mapH); wctx = walls.getContext('2d'); }
  wctx.clearRect(0, 0, mapW, mapH);
  if (spikeT.length < W * H) { spikeT = new Int32Array(W * H); pilT = new Int32Array(W * H); }
  nSpike = 0; nPil = 0; nBroken = 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.WALL : t[y * W + x]);
  const pit = v => v === T.PIT || v === T.LAVA;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, v = t[i], d = deco[i], X = x * TS, Y = y * TS;
    if (v === T.WALL) { tile(wctx, theme + (at(x, y + 1) !== T.WALL ? '_wall_face' : '_wall_top'), d & 1, x, y); continue; }
    for (let f = 0; f < 2; f++) {
      const g = gctx[f];
      if (pit(v)) {
        tile(g, theme + (pit(at(x, y - 1)) ? '_pit_in' : '_pit_edge'), f, x, y);
        g.fillStyle = 'rgba(0,0,0,0.4)';
        if (!pit(at(x - 1, y))) g.fillRect(X, Y, 1, TS);
        if (!pit(at(x + 1, y))) g.fillRect(X + TS - 1, Y, 1, TS);
        if (!pit(at(x, y + 1))) g.fillRect(X, Y + TS - 1, TS, 1);
        continue;
      }
      tile(g, theme + '_floor', v !== T.FLOOR || d < 160 ? 0 : 1 + d % 3, x, y);
      if (v === T.FLOOR && d >= 236) tile(g, theme + '_deco', (d >> 2) & 3, x, y);
      /* ظل خفيف تحت الجدران وجنبها يعطي عمق */
      if (at(x, y - 1) === T.WALL) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(X, Y, TS, 2); g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(X, Y + 2, TS, 2); }
      g.fillStyle = 'rgba(0,0,0,0.16)';
      if (at(x - 1, y) === T.WALL) g.fillRect(X, Y, 2, TS);
      if (at(x + 1, y) === T.WALL) g.fillRect(X + TS - 2, Y, 2, TS);
    }
    if (v === T.SPIKES) spikeT[nSpike++] = i;
    else if (v === T.PILLAR) pilT[nPil++] = i;
  }
  /* وهج أحمر حول الحمم، ينبض مع إطار الحركة */
  for (let f = 0; f < 2; f++) {
    const g = gctx[f]; g.globalCompositeOperation = 'lighter'; g.globalAlpha = f ? 1 : 0.75;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (t[y * W + x] === T.LAVA) g.drawImage(glowSpr, x * TS + 8 - 24, y * TS + 8 - 24);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
}

/* ---------------------------------------------------------------- الكاميرا */
function camera(sim, alpha, dt) {
  const me = sim.me || (sim.players && sim.players[sim.mySlot]) || null, map = sim.map;
  let hx, hy, lx = 0, ly = 0;
  if (me && num(me.x, null) !== null) {
    hx = lerp(num(me.px, me.x), me.x, alpha); hy = lerp(num(me.py, me.y), me.y, alpha);
    if (!me.down && typeof me.aim === 'number') { lx = Math.cos(me.aim) * 12; ly = Math.sin(me.aim) * 10; }
  } else if (map.start) { hx = map.start.x; hy = map.start.y; } else { hx = mapW / 2; hy = mapH / 2; }
  if (!camInit || Math.abs(hx - lastHX) > 90 || Math.abs(hy - lastHY) > 90) { offX = lx; offY = ly; camInit = true; }
  else {
    /* الكاميرا تلحق البطل مع تأخير بسيط، والإزاحة هي اللي تتنعّم (مو الموقع) عشان البطل ما يرجف على الشاشة */
    offX -= (hx - lastHX) * 0.3; offY -= (hy - lastHY) * 0.3;
    const k = 1 - Math.exp(-dt * 5);
    offX += (lx - offX) * k; offY += (ly - offY) * k;
  }
  lastHX = hx; lastHY = hy;
  let gx = Math.round(hx) + Math.round(offX) - (bw >> 1), gy = Math.round(hy) + Math.round(offY) - Math.round(bh * (portrait ? 0.42 : 0.5));
  gx = bw >= mapW ? (mapW - bw) >> 1 : clamp(gx, 0, mapW - bw);
  /* بالطول: نسمح للكاميرا تطلع برا الخريطة شوي من تحت وفوق عشان البطل ما ينزل تحت الأصابع */
  let y0 = 0, y1 = mapH - bh;
  if (portrait) { y0 = -Math.round(bh * 0.1); y1 = mapH - Math.round(bh * 0.66); }
  gy = y1 <= y0 ? (y0 + y1) >> 1 : clamp(gy, y0, y1);
  camXi = gx; camYi = gy;
}
const vis = (x, y, m) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;

/* ---------------------------------------------------------------- علامات الأرض: مخاطر وتحذيرات */
const COL = [               // [لون الخط، لون التعبئة]
  ['#ff3b30', 'rgb(255,50,30)'],     // 0 ضربة عدو
  ['#ffffff', 'rgb(255,240,200)'],   // 1 وميض آخر لحظة
  ['#2ce8f5', 'rgb(44,200,245)'],    // 2 نيزك الساحر
  ['#63c74d', 'rgb(90,210,80)'],     // 3 علاج
  ['#feae34', 'rgb(255,170,50)'],    // 4 تحذير بدون ضرر
  ['#ff5a1f', 'rgb(255,70,10)'],     // 5 نار
  ['#c05cd0', 'rgb(140,50,170)'],    // 6 سم
  ['#8ff0a0', 'rgb(80,230,150)']     // 7 واحة الحكيم
];
const rings = new Map();
/* دائرة بكسل حادّة (خط ملوّن وحوله خط غامق) مخزّنة لكل نصف قطر */
function ringC(r, ci) {
  r = clamp(r | 0, 2, 140); const key = r * 16 + ci; let c = rings.get(key); if (c) return c;
  if (rings.size > 300) rings.clear();
  const R = r + 2; c = mk(R * 2 + 1, R * 2 + 1); const g = c.getContext('2d');
  const plot = (rad, col) => {
    g.fillStyle = col; let x = rad, y = 0, e = 1 - rad;
    while (x >= y) {
      g.fillRect(R + x, R + y, 1, 1); g.fillRect(R - x, R + y, 1, 1); g.fillRect(R + x, R - y, 1, 1); g.fillRect(R - x, R - y, 1, 1);
      g.fillRect(R + y, R + x, 1, 1); g.fillRect(R - y, R + x, 1, 1); g.fillRect(R + y, R - x, 1, 1); g.fillRect(R - y, R - x, 1, 1);
      y++; if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; }
    }
  };
  plot(r + 1, 'rgba(24,20,37,0.6)'); plot(r, COL[ci][0]);
  rings.set(key, c); return c;
}
function ring(g, x, y, r, ci, a) {
  const c = ringC(Math.round(r), ci), R = (c.width - 1) >> 1;
  if (a < 1) g.globalAlpha = a < 0 ? 0 : a;
  g.drawImage(c, Math.round(x) - R, Math.round(y) - R);
  if (a < 1) g.globalAlpha = 1;
}
function disc(g, x, y, r, ci, a) { if (!(r > 0) || !(a > 0)) return; g.globalAlpha = a; g.fillStyle = COL[ci][1]; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1; }
function sector(g, x, y, R, d, h) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, d - h, d + h); g.closePath(); }
const hsh = i => { let v = Math.imul((i | 0) + 1, 0x9E3779B1); v ^= v >>> 15; v = Math.imul(v, 0x85EBCA6B); v ^= v >>> 13; return (v >>> 0) / 4294967296; };

function drawHazard(g, z, tr) {
  const x = z.x, y = z.y, r = num(z.r, 12);
  if (!vis(x, y, r + 6)) return;
  const ci = z.kind === 'oasis' ? 7 : z.kind === 'poison' ? 6 : 5;
  let a = 1;
  if (z.slot < 0 && z.t1 > z.t0) a = clamp((z.t1 - tr) / 0.6, 0, 1) * clamp((tr - z.t0) / 0.2, 0.3, 1);
  if (a <= 0) return;
  disc(g, x, y, r, ci, a * (ci === 7 ? 0.15 : 0.36 + 0.08 * Math.sin(tr * 6 + x)));
  ring(g, x, y, r, ci, a);
  const n = Math.min(18, 4 + ((r * r / 45) | 0)), sd = ((z.x * 3 + z.y * 7) | 0) & 1023;
  for (let i = 0; i < n; i++) {
    const h1 = hsh(i * 3 + sd), h2 = hsh(i * 7 + sd + 99), ph = (tr * (0.8 + h2 * 0.7) + h1 * 7) % 1;
    const ang = h1 * TAU, d = Math.sqrt(h2) * (r - 2), px = Math.round(x + Math.cos(ang) * d), py = Math.round(y + Math.sin(ang) * d - ph * 6);
    g.globalAlpha = a * (1 - ph * ph);
    if (ci === 7) { g.fillStyle = i & 1 ? '#c8ffd0' : '#63c74d'; g.fillRect(px - 1, py, 3, 1); g.fillRect(px, py - 1, 1, 3); }
    else if (ci === 5) { g.fillStyle = i % 3 === 0 ? '#fee761' : i & 1 ? '#f77622' : '#e43b44'; g.fillRect(px, py, ph < 0.5 ? 2 : 1, ph < 0.5 ? 2 : 1); }
    else { g.fillStyle = i & 1 ? '#63c74d' : '#d9a0f0'; g.fillRect(px, py, 2, 2); if (ph < 0.6) { g.fillStyle = INK; g.fillRect(px, py + 1, 1, 1); } }
  }
  g.globalAlpha = 1;
}

function drawTele(g, t) {
  const now = t.now, t0 = t.t0, t1 = t.t1;
  if (!(now >= t0 && now <= t1)) return;
  const p = t1 > t0 ? (now - t0) / (t1 - t0) : 1, x = t.x, y = t.y;
  if (t.shape === 'spawn') {
    const s = info('portal'); if (!s || !vis(x, y, 24)) return;
    drawC(g, 'portal', Math.floor(now * 8) % s.n, x, y + 2, 0, 1, clamp(p * 6, 0, 1) * clamp((1 - p) * 5, 0, 1));
    return;
  }
  const friendly = t.hostile === false, warn = !friendly && !(t.dmg > 0);
  const ci = friendly ? (t.meteor ? 2 : 3) : warn ? 4 : 0;
  const hot = ci === 0 && p > 0.7 && (Math.floor(now * 14) & 1) ? 1 : ci;      // يومض أبيض قبل الضربة
  const base = ci === 0 ? 0.2 : 0.11, grow = ci === 0 ? 0.36 : 0.2;
  if (t.shape === 'circle') {
    const r = num(t.r, 10); if (!vis(x, y, r + 4)) return;
    disc(g, x, y, r, ci, base); disc(g, x, y, r * p, ci, grow);
    ring(g, x, y, r, hot, 1);
    if (t.meteor) { g.fillStyle = COL[2][0]; g.fillRect(Math.round(x) - 3, Math.round(y), 7, 1); g.fillRect(Math.round(x), Math.round(y) - 3, 1, 7); }
  } else if (t.shape === 'arc') {
    const R = num(t.range, 20), d = num(t.dir, 0), h = Math.min(Math.PI, num(t.half, 0.5)); if (!vis(x, y, R + 4)) return;
    g.fillStyle = COL[ci][1]; g.globalAlpha = base; sector(g, x, y, R, d, h); g.fill();
    g.globalAlpha = grow; sector(g, x, y, R * p, d, h); g.fill();
    g.globalAlpha = 1; g.lineWidth = 1; g.strokeStyle = 'rgba(24,20,37,0.55)'; sector(g, x, y, R + 1, d, h); g.stroke();
    g.strokeStyle = COL[hot][0]; sector(g, x, y, R, d, h); g.stroke();
  } else if (t.shape === 'line') {
    const L = num(t.len, 40), w = num(t.w, 2), d = num(t.dir, 0); if (!vis(x, y, L + 8)) return;
    g.save(); g.translate(x, y); g.rotate(d);
    if (warn && !(t.dur > 0)) {                 /* خط تصويب رفيع قبل رمية */
      g.globalAlpha = 0.55 + 0.45 * p; g.fillStyle = COL[0][0];
      for (let s = 5; s < L; s += 6) g.fillRect(s, -0.75, 4, 1.5);
    } else {
      g.fillStyle = COL[ci][1]; g.globalAlpha = base; g.fillRect(0, -w / 2, L, w);
      g.globalAlpha = grow; g.fillRect(0, -w / 2, L * p, w);
      g.globalAlpha = 1; g.lineWidth = 1; g.strokeStyle = 'rgba(24,20,37,0.55)'; g.strokeRect(-1, -w / 2 - 1, L + 2, w + 2);
      g.strokeStyle = COL[hot][0]; g.strokeRect(0, -w / 2, L, w);
    }
    g.restore(); g.globalAlpha = 1;
  }
}

function drawSpikes(g, map, tr) {
  if (!nSpike || !World) return;
  const W = map.w, name = nm(theme, 'spikes');
  for (let k = 0; k < nSpike; k++) {
    const i = spikeT[k], tx = i % W, ty = (i / W) | 0;
    if (!vis(tx * TS + 8, ty * TS + 8, 12)) continue;
    const up = World.spikesUp(map, tx, ty, tr);
    tile(g, name, up ? 1 : 0, tx, ty);
    if (!up && World.spikesUp(map, tx, ty, tr + 0.4)) { g.fillStyle = 'rgba(255,50,30,0.3)'; g.fillRect(tx * TS + 1, ty * TS + 1, 14, 14); }
  }
}
function drawTorches(g, map) {
  const ts = map.torches, s = info('torch'); if (!ts || !s) return;
  for (let i = 0; i < ts.length; i++) { const t = ts[i]; if (vis(t.x, t.y, 16)) drawC(g, 'torch', Math.floor(clock * 9 + i * 1.7) % s.n, t.x, t.y, 0, 1, 1); }
}
/* الجرار المكسورة تبقى ٣ ثواني */
const broken = []; for (let i = 0; i < 24; i++) broken.push({ x: 0, y: 0, t: 0 });
function drawBroken(g, dt) {
  for (let i = 0; i < nBroken; i++) {
    const b = broken[i]; b.t -= dt;
    if (b.t <= 0) { const l = broken[--nBroken]; broken[nBroken] = b; broken[i--] = l; continue; }
    if (vis(b.x, b.y, 16)) drawC(g, 'pot_broken', 0, b.x, b.y + 1, 0, 1, clamp(b.t * 2, 0, 1));
  }
}
function drawDrops(g, ds) {
  if (!ds) return;
  for (let i = 0; i < ds.length; i++) {
    const d = ds[i]; if (!d || !vis(d.x, d.y, 12)) continue;
    const name = d.kind === 'gem' ? 'gem' : d.kind === 'heart' ? 'heart' : 'coin', s = info(name); if (!s) continue;
    const id = d.id | 0, bob = Math.round(Math.sin(clock * 5 + id * 1.3) * 1.5);
    drawC(g, 'fx_shadow', 0, d.x, d.y + 4, 0, 0.6, 0.4);
    drawC(g, name, Math.floor(clock * (d.kind === 'heart' ? 3 : 9) + id) % s.n, d.x, d.y - 2 + bob, 0, 1, 1);
  }
}
/* ---------------------------------------------------------------- الشخصيات (مرتبة بالـ y) */
const MAXA = 200, acts = []; for (let i = 0; i < MAXA; i++) acts.push({ k: 0, o: null, x: 0, yy: 0, y: 0, h: 16 });
let nAct = 0;
function addAct(k, o, x, y, sy) { if (nAct >= MAXA) return; const a = acts[nAct++]; a.k = k; a.o = o; a.x = x; a.yy = y; a.y = sy; a.h = 16; }
function sortActs() { for (let i = 1; i < nAct; i++) { const a = acts[i]; let j = i - 1; while (j >= 0 && acts[j].y > a.y) { acts[j + 1] = acts[j]; j--; } acts[j + 1] = a; } }
/* أسفل منتصف الرسمة على (x,y) مهما كان مرساها */
function drawB(g, name, frame, x, y, o) { const s = info(name); if (!s) return; Art.draw(g, name, frame, x - (s.w >> 1) + s.ax, y - s.h + s.ay, o); }

function shadows(g) {
  const s = info('fx_shadow'); if (!s) return;
  for (let i = 0; i < nAct; i++) {
    const a = acts[i]; if (a.k === 0) continue;
    const o = a.o, r = a.k === 2 ? 5 : num(o.r, 6);
    let k = r * 2.6 / s.w; if (k > 0.75 && k < 1.3) k = 1;
    let al = o.fly ? 0.3 : 0.5; if (a.k === 1 && o.st === 'spawn') al *= clamp(num(o.stT, 0) / (o.spawnDur || 0.6), 0, 1);
    drawC(g, 'fx_shadow', 0, a.x, a.yy + r, 0, k, al);
  }
}
function drawMonster(g, a, tr) {
  const m = a.o, d = Data.monsters && Data.monsters[m.type], r = num(m.r, 6);
  let x = a.x, name, frame = 0, s;
  if (m.type === 'pot') { name = 'pot'; frame = m.v | 0; s = info(name); }
  else {
    const base = (d && d.sprite) || m.type, st = m.st === 'spawn' || !m.st ? 'walk' : m.st;
    name = nm(base, st); s = info(name);
    if (!s) { name = nm(base, 'walk'); s = info(name); }
    if (s) frame = st === 'walk' ? Math.floor(tr * (m.boss ? 5 : 7) + (m.id | 0) * 0.37) % s.n : Math.min(s.n - 1, Math.floor(num(m.stT, 0) * 6));
    if (st === 'wind') x += Math.floor(num(m.stT, 0) * 28) & 1;          // رجفة التحضير للضربة
  }
  let al = 1, lift = 0;
  if (m.st === 'spawn') al = clamp(num(m.stT, 0) / (m.spawnDur || 0.6), 0.05, 1);
  if (m.fly) lift = 4 + Math.round(Math.sin(tr * 6 + (m.id | 0)) * 1.5);
  const big = m.champ ? num(m.size, 1.35) : m.great ? num(m.size, 1.25) : 1;
  if (m.elite || m.champ || m.great) { const au = info('fx_aura'); if (au) drawC(g, 'fx_aura', Math.floor(tr * 6) % au.n, x, a.yy + r - 3, 0, m.champ || m.great ? 2 : r > 8 ? 2 : 1, al); }
  const o = ro(); o.flip = m.face < 0; o.flash = m.flashT > (m.boss ? 0.06 : 0.035); o.alpha = al;
  if (m.champ) o.outline = CHAMP_COL; else if (m.life2) o.outline = '#ff4d5a'; else if (m.great) o.outline = '#ffd23e'; else if (m.guard) o.outline = '#2ce8f5'; else if (m.elite) o.outline = '#feae34';
  if (s && big !== 1) {            /* النخبة أكبر: نكبّر حول نقطة الأرض عشان الرجلين تبقى مكانها */
    g.save(); g.translate(Math.round(x), Math.round(a.yy + r - lift)); g.scale(big, big);
    drawB(g, name, frame, 0, 0, o); g.restore();
  } else if (s) drawB(g, name, frame, x, a.yy + r - lift, o); else Art.draw(g, name, 0, x, a.yy + r, o);
  a.h = Math.round((s ? s.h : 16) * big) + lift;
  if (m.shield) {            /* درع الزعيم الأعظم: فقاعة حوله */
    const hh = Math.round((s ? s.h : 16) * big), rr = Math.max(Math.round(r * big), hh >> 1) + 5 + Math.round(Math.sin(tr * 5) * 1.5), cx = Math.round(x), cy = Math.round(a.yy + r - lift - hh / 2);
    g.globalAlpha = 0.16; g.fillStyle = '#2ce8f5'; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill();
    g.globalAlpha = 0.55 + 0.35 * Math.sin(tr * 9); g.lineWidth = 2; g.strokeStyle = '#2ce8f5'; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke();
    g.globalAlpha = 1; g.lineWidth = 1;
  }
}
/* اسم رسمة الشكل (knight_s1 ...) مع رجوع للأصلي إذا الشكل مو موجود */
const skinNames = new Map();
function skinBase(base, n) {
  if (!n) return base;
  const k = base + n; let v = skinNames.get(k);
  if (v === undefined) { v = info(base + '_s' + n + '_idle') ? base + '_s' + n : base; skinNames.set(k, v); }
  return v;
}
function drawHero(g, a) {
  const h = a.o, d = Data.heroes && Data.heroes[h.hero], base = skinBase((d && d.sprite) || h.hero || 'knight', h.skin | 0);
  const an = h.down ? 'down' : (h.anim || 'idle'), t = num(h.animT, 0), x = a.x, y = a.yy;
  let name = nm(base, an), s = info(name);
  if (!s) { name = nm(base, 'idle'); s = info(name); }
  const frame = !s ? 0 : an === 'atk' ? Math.min(s.n - 1, Math.floor(t * 12)) : Math.floor(t * (an === 'walk' ? 9 : 2.5)) % s.n;
  let al = 1;
  if (h.conn === false) al = 0.5;
  if (h.shopping) al = 0.35;
  if (h.protect > 0 && !h.down && (Math.floor(clock * 12) & 1)) al *= 0.4;
  if (h.down) {                                   /* حلقة الإنعاش على الأرض */
    const N = 44, p = clamp(num(h.reviveP, 0), 0, 1), X = Math.round(x), Y = Math.round(y) + 3;
    g.fillStyle = 'rgba(24,20,37,0.7)';
    for (let i = 0; i < N; i++) { const an2 = i / N * TAU - Math.PI / 2; g.fillRect(X + Math.round(Math.cos(an2) * 13), Y + Math.round(Math.sin(an2) * 8), 1, 1); }
    g.fillStyle = (Math.floor(clock * 6) & 1) && p > 0 ? '#ffffff' : '#63c74d';
    for (let i = 0; i < N * p; i++) { const an2 = i / N * TAU - Math.PI / 2; g.fillRect(X + Math.round(Math.cos(an2) * 13), Y + Math.round(Math.sin(an2) * 8) - 1, 2, 2); }
  }
  const o = ro(); o.slot = h.slot & 3; o.flip = h.face < 0; o.flash = h.flashT > 0 && !h.down; o.alpha = al;
  if (h.me) o.outline = '#ffffff';
  if (s) drawB(g, name, frame, x, y + 5, o); else Art.draw(g, name, 0, x, y + 5, o);
  a.h = s ? s.h : 18;
}
/* الصقر المرافق: يدور فوق صاحبه، وصقري أنا ينقضّ على هدفه ويرجع */
function falcons(g) {
  if (!info('falcon')) return;
  const dive = (Data.rules && Data.rules.falconDive) || 0.36;
  for (let i = 0; i < nAct; i++) {
    const a = acts[i], h = a.o; if (a.k !== 2 || !h.falcon || h.conn === false || h.shopping) continue;
    const an = clock * 2.4 + (h.slot & 3) * 1.6;
    let x = a.x + Math.cos(an) * 17, y = a.yy - 6 + Math.sin(an) * 5, flip = Math.sin(an) > 0, low = 0;
    const d = num(h.falD, 0);
    if (d > 0) {
      const p = Math.sin(clamp(1 - d / dive, 0, 1) * Math.PI), tx = num(h.falX, x), ty = num(h.falY, y) - 6;
      flip = tx < a.x; x = lerp(x, tx, p); y = lerp(y, ty, p); low = p;
    }
    drawC(g, 'fx_shadow', 0, x, lerp(a.yy + 7, y + 9, low), 0, 0.5, 0.28);
    const o = ro(); o.flip = flip; o.outline = INK;
    Art.draw(g, 'falcon', d > 0 ? 1 : Math.floor(clock * 7) & 1, x, y, o);
  }
}
/* أشرطة الصحة والإيموجي فوق الكل عشان ما تتغطى */
function bars(g) {
  for (let i = 0; i < nAct; i++) {
    const a = acts[i], o = a.o;
    if (a.k === 1) {
      if (o.boss || o.type === 'pot' || !(o.hp > 0) || (!o.champ && !(o.hp < o.maxHp))) continue;
      const r = num(o.r, 6), w = o.champ ? 24 : clamp(Math.round(r * 2), 8, 18), x0 = Math.round(a.x - w / 2), y0 = Math.round(a.yy + r - a.h - 3);
      g.fillStyle = INK; g.fillRect(x0 - 1, y0 - 1, w + 2, o.champ ? 4 : 3);
      g.fillStyle = o.champ ? CHAMP_COL : o.elite ? '#feae34' : '#ff5a4d'; g.fillRect(x0, y0, Math.max(1, Math.round(w * Math.min(1, o.hp / o.maxHp))), o.champ ? 2 : 1);
    } else if (a.k === 2) {
      const X = Math.round(a.x), Y = Math.round(a.yy);
      if (!o.me && !o.down && o.maxHp > 0) {
        const f = clamp(o.hp / o.maxHp, 0, 1);
        g.fillStyle = INK; g.fillRect(X - 6, Y + 7, 12, 3);
        g.fillStyle = f < 0.3 ? '#ff5a4d' : '#63c74d'; g.fillRect(X - 5, Y + 8, Math.max(1, Math.round(10 * f)), 1);
      }
      const e = o.emote;
      if (e && typeof e.i === 'number') drawB(g, nm('emote', e.i & 3), 0, X, Y + 5 - a.h - 8 + Math.round(Math.sin(clock * 8) * 1), ro());
      else if (o.afk && !o.down) glyph(g, 12, X + 4, Y + 5 - a.h - 7 - (Math.floor(clock * 2) & 1), 0, 1);
    }
  }
}
function drawProjs(g, ps, alpha) {
  if (!ps) return;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]; if (!p || !p.hostile) continue;
    const x = lerp(num(p.px, p.x), p.x, alpha), y = lerp(num(p.py, p.y), p.y, alpha); if (!vis(x, y, 16)) continue;
    const R = num(p.r, 3) * 2 + 7; g.drawImage(redSpr, Math.round(x) - R, Math.round(y) - R, R * 2, R * 2);
  }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i]; if (!p) continue;
    const x = lerp(num(p.px, p.x), p.x, alpha), y = lerp(num(p.py, p.y), p.y, alpha); if (!vis(x, y, 16)) continue;
    const name = nm('p', p.kind), s = info(name);
    if (!s) { g.fillStyle = p.hostile ? '#ff0044' : '#ffffff'; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); continue; }
    drawC(g, name, Math.floor(clock * 12 + i) % s.n, x, y, Math.atan2(num(p.vy, 0), num(p.vx, 1)), 1, p.ghost ? 0.8 : 1, p.hostile ? '#ff0044' : null);
  }
}
/* ---------------------------------------------------------------- خط أرقام بكسل ٣×٥ */
const GL = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111',
  '111001010010010', '111101111101111', '111101111001111', '000010111010000' /* + */, '010010010000010' /* ! */, '111001010100111' /* Z */];
const FCOL = ['#ffffff', '#fee761', '#ff5a5a', '#7be05a', '#feae34'];      // ضربتي، حرجة، ضرر عليّ، علاج، ذهب
let fonts = null;
function mkFonts() {
  fonts = FCOL.map(col => {
    const c = mk(GL.length * 5, 7), g = c.getContext('2d');
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < GL.length; i++) for (let k = 0; k < 15; k++) if (GL[i][k] === '1') {
      const x = i * 5 + 1 + k % 3, y = 1 + ((k / 3) | 0);
      if (!pass) { g.fillStyle = INK; g.fillRect(x - 1, y - 1, 3, 3); } else { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
    return c;
  });
}
function glyph(g, gi, x, y, ci, k) { if (!fonts) mkFonts(); g.drawImage(fonts[ci], gi * 5, 0, 5, 7, x - k, y - k, 5 * k, 7 * k); }
const dg = new Uint8Array(9);
function drawNum(g, v, x, y, ci, k, plus) {
  v = Math.min(9999999, Math.max(0, v | 0)); let n = 0;
  do { dg[n++] = v % 10; v = (v / 10) | 0; } while (v > 0 && n < 7);
  if (plus) dg[n++] = 10;
  let X = Math.round(x - n * 2 * k); const Y = Math.round(y);
  for (let i = n - 1; i >= 0; i--) { glyph(g, dg[i], X, Y, ci, k); X += 4 * k; }
}

/* ---------------------------------------------------------------- الجسيمات (حوض ثابت، الجديد يكتب فوق الأقدم) */
const MAXP = 320, parts = []; for (let i = 0; i < MAXP; i++) parts.push({ k: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, a: 0, b: 1, c: 0, s: null });
let pi = 0;
const rnd = () => Math.random() * 2 - 1;
function P(k, x, y, life) { const p = parts[pi]; pi = (pi + 1) % MAXP; p.k = k; p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.t = 0; p.life = life; p.a = 0; p.b = 1; p.c = 0; p.s = null; return p; }
function burst(x, y, n, col, spd, life, grav, size) {
  for (let i = 0; i < n; i++) {
    const p = P(2, x, y, life * (0.6 + Math.random() * 0.6)), a = Math.random() * TAU, v = spd * (0.35 + Math.random() * 0.65);
    p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - (grav > 0 ? spd * 0.4 : 0); p.a = grav || 0; p.b = size || 1; p.s = col;
  }
}
function sprFx(name, x, y, life, rot, k) { if (!info(name)) return null; const p = P(1, x, y, life); p.s = name; p.a = rot || 0; p.b = k || 1; return p; }
function numFx(v, x, y, ci, k, plus) { v = Math.round(v); if (!(v > 0)) return; const p = P(3, x + rnd() * 4, y, k > 1 ? 0.9 : 0.7); p.c = v; p.a = ci; p.b = k; p.vx = plus ? 1 : 0; }
function ringFx(x, y, r0, r1, ci, life) { const p = P(4, x, y, life); p.a = r0; p.b = Math.min(r1, 120); p.c = ci; }
function addShake(m) { if (m > shakeMag) shakeMag = Math.min(6, m); }

function particles(g, dt) {
  for (let i = 0; i < MAXP; i++) {
    const p = parts[i]; if (!p.k) continue;
    p.t += dt; if (p.t >= p.life) { p.k = 0; continue; }
    const u = p.t / p.life;
    if (p.k === 2) {
      p.vy += p.a * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (u > 0.65 && ((i + ((clock * 30) | 0)) & 1)) continue;
      g.fillStyle = p.s; g.fillRect(p.x | 0, p.y | 0, p.b, p.b);
    } else if (p.k === 1) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      const s = info(p.s); if (s && vis(p.x, p.y, 70)) drawC(g, p.s, Math.min(s.n - 1, (u * s.n) | 0), p.x, p.y, p.a, p.b, 1);
    } else if (p.k === 3) {
      const e = 1 - (1 - u) * (1 - u);
      if (u > 0.8) g.globalAlpha = (1 - u) * 5;
      drawNum(g, p.c, p.x, p.y - 14 * e, p.a, p.b, p.vx > 0);
      g.globalAlpha = 1;
    } else if (p.k === 4) ring(g, p.x, p.y, Math.round(lerp(p.a, p.b, 1 - (1 - u) * (1 - u))) & ~1, p.c, 1 - u * u);
    else if (p.k === 5) {                           /* برق متسلسل */
      const dx = p.vx - p.x, dy = p.vy - p.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, seg = clamp((L / 9) | 0, 2, 9);
      g.strokeStyle = u < 0.5 ? '#ffffff' : '#2ce8f5'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y);
      for (let j = 1; j < seg; j++) { const f = j / seg, o = (hsh(j * 13 + ((p.t * 40) | 0) + i) - 0.5) * 9; g.lineTo(p.x + dx * f + nx * o, p.y + dy * f + ny * o); }
      g.lineTo(p.vx, p.vy); g.stroke();
    }
  }
}

function fx(list) {
  if (!list || !list.length) return;
  for (let i = 0; i < list.length; i++) {
    const f = list[i]; if (!f) continue;
    const x = num(f.x, 0), y = num(f.y, 0);
    switch (f.type) {
      case 'hit':
        sprFx('fx_spark', x, y - 2, 0.16, Math.random() * TAU, f.crit ? 2 : 1);
        burst(x, y - 2, f.crit ? 6 : 2, f.crit ? '#fee761' : '#ffffff', 70, 0.25, 0, 1);
        if (f.mine) numFx(f.dmg, x, y - 12, f.crit ? 1 : 0, f.crit ? 2 : 1);
        if (f.chain) { const p = P(5, num(f.chain[0], x), num(f.chain[1], y), 0.18); p.vx = x; p.vy = y; }
        break;
      case 'kill':
        if (f.boss) {
          for (let k = 0; k < 7; k++) sprFx('fx_boom', x + rnd() * 26, y + rnd() * 22, 0.35 + k * 0.12, 0, 1 + (k & 1));
          ringFx(x, y, 6, 70, 1, 0.7); ringFx(x, y, 4, 46, 4, 0.5); burst(x, y, 36, '#fee761', 150, 0.9, 220, 2); addShake(6); flashA = 0.35; flashCol = '#ffffff';
        } else { sprFx('fx_puff', x, y - 3, 0.3, 0, 1); burst(x, y - 3, 5, '#c0cbdc', 55, 0.35, 140, 1); }
        break;
      case 'swing': { const a = num(f.aim, 0); sprFx('fx_slash', x + Math.cos(a) * 15, y + Math.sin(a) * 15, 0.15, a, 1); break; }
      case 'special':
        if (f.hero === 'brave') {                 /* الدوّامة: حلقة بحجم الضربة وقوس يلف */
          const R = num(Data.heroes && Data.heroes.brave && Data.heroes.brave.sp.r, 46);
          ringFx(x, y, 8, R, f.slot === mySlot ? 1 : 2, 0.28); ringFx(x, y, 4, R * 0.6, 5, 0.22);
          for (let k = 0; k < 4; k++) sprFx('fx_slash', x + Math.cos(k * 1.571) * 20, y + Math.sin(k * 1.571) * 20, 0.2, k * 1.571 + 1.2, 1);
          burst(x, y, 12, SLOTC[f.slot & 3][0], 110, 0.4, 0, 1); if (f.slot === mySlot) addShake(1.6);
          break;
        }
        ringFx(x, y, 4, 24, f.slot === mySlot ? 1 : 2, 0.3); burst(x, y, 8, SLOTC[f.slot & 3][0], 80, 0.4, 0, 1); break;
      case 'hurt':
        burst(x, y - 4, 5, '#ff4d5a', 70, 0.35, 160, 1);
        if (f.slot === mySlot) { numFx(f.dmg, x, y - 16, 2, 1); addShake(clamp(1.5 + num(f.dmg, 0) / 12, 1.5, 4)); hurtA = 0.32; }
        break;
      case 'down': ringFx(x, y, 4, 28, 0, 0.5); burst(x, y, 14, '#ff4d5a', 90, 0.6, 160, 2); if (f.slot === mySlot) { addShake(5); hurtA = 0.5; } break;
      case 'revive':
        ringFx(x, y, 4, 26, 3, 0.5); if (f.soul) ringFx(x, y, 8, 44, 1, 0.7);
        sprFx('fx_heal', x, y - 8, 0.5, 0, 1); burst(x, y, 10, '#8ff0a0', 60, 0.6, -70, 1);
        break;
      case 'coin': burst(x, y - 2, 3, '#fee761', 40, 0.35, -40, 1); if (f.v >= 5) numFx(f.v, x, y - 10, 4, 1, true); break;
      case 'heart': sprFx('fx_heal', x, y - 6, 0.4, 0, 1); burst(x, y - 2, 4, '#f6757a', 40, 0.4, -50, 1); break;
      case 'heal': { const p = sprFx('fx_heal', x, y - 8, 0.45, 0, 1); if (p) p.vy = -14; numFx(f.v, x, y - 14, 3, 1, true); break; }
      case 'spawn': burst(x, y, 6, '#c05cd0', 30, 0.5, -30, 1); break;
      case 'explode': {
        const r = num(f.r, 16), s = info('fx_boom');
        if (s) sprFx('fx_boom', x, y, f.meteor ? 0.45 : 0.33, 0, clamp(Math.round(r * 4.4 / s.w) / 2, 0.5, 6));
        ringFx(x, y, r * 0.4, r, f.meteor ? 2 : 5, 0.3);
        burst(x, y, f.small ? 4 : 10, '#feae34', r * 4, 0.4, 100, f.small ? 1 : 2);
        if (!f.small && vis(x, y, 20)) addShake(f.meteor ? 2.5 : f.slam ? clamp(r / 12, 1, 4.5) : 1.2);
        break;
      }
      case 'potbreak':
        if (nBroken < broken.length) { const b = broken[nBroken++]; b.x = x; b.y = y; b.t = 3; }
        sprFx('fx_puff', x, y - 3, 0.25, 0, 1); burst(x, y - 2, 6, '#b86f50', 60, 0.4, 220, 2);
        break;
      case 'wave': flashA = f.boss ? 0.5 : 0.28; flashCol = f.boss ? '#ff3040' : '#ffffff'; break;
      case 'clear': flashA = 0.16; flashCol = '#fee761'; break;
      case 'block': ringFx(x, y, 8, 24, 2, 0.25); break;
      case 'bossphase': if (f.k === 1 || f.k === 3) { ringFx(x, y, 8, 64, 2, 0.6); burst(x, y, 18, '#2ce8f5', 130, 0.6, 0, 2); addShake(3); break; }
        ringFx(x, y, 10, 80, 0, 0.7); ringFx(x, y, 4, 54, 1, 0.5); burst(x, y, 22, '#ff4d5a', 150, 0.7, 0, 2); addShake(5); break;
      default: break;
    }
  }
}
/* ---------------------------------------------------------------- الجو: تعتيم الأطراف، ظلام المقبرة وبقع النور */
const ATM = { ruins: ['36,18,44', 0.3, null], tomb: ['4,2,14', 0.4, 'rgba(6,4,20,0.42)'], lava: ['64,6,0', 0.4, null], crystal: ['6,12,64', 0.36, null],
  swamp: ['2,26,14', 0.4, 'rgba(2,12,8,0.3)'], ice: ['30,60,110', 0.26, null], vault: ['56,26,0', 0.36, null], abyss: ['18,0,30', 0.46, 'rgba(10,0,18,0.46)'] };
let vig = null, vigW = 0, vigH = 0, vigTheme = '', dark = null, dk = null;
function light(c, x, y, R) { c.drawImage(lightSpr, x - vx0 - R, y - vy0 - R, R * 2, R * 2); }
function atmosphere(g, sim, alpha) {
  const A = ATM[theme] || ATM.ruins, ts = sim.map.torches, pl = sim.players;
  if (!vig || vigW !== bw || vigH !== bh || vigTheme !== theme || vigKey !== 'ok') {
    vigW = bw; vigH = bh; vigTheme = theme; vigKey = 'ok';
    if (!vig) vig = mk(bw, bh); vig.width = bw; vig.height = bh;
    const v = vig.getContext('2d'), cy = bh * (portrait ? 0.42 : 0.5), gr = v.createRadialGradient(bw / 2, cy, Math.min(bw, bh) * 0.32, bw / 2, cy, Math.hypot(bw, bh) * 0.62);
    gr.addColorStop(0, 'rgba(' + A[0] + ',0)'); gr.addColorStop(1, 'rgba(' + A[0] + ',' + A[1] + ')');
    v.fillStyle = gr; v.fillRect(0, 0, bw, bh);
  }
  if (A[2]) {
    if (!dark) { dark = mk(bw, bh); dk = dark.getContext('2d'); }
    if (dark.width !== bw) dark.width = bw;
    if (dark.height !== bh) dark.height = bh;
    dk.globalCompositeOperation = 'copy'; dk.fillStyle = A[2]; dk.fillRect(0, 0, bw, bh);
    dk.globalCompositeOperation = 'destination-out';
    if (ts) for (let i = 0; i < ts.length; i++) { const t = ts[i]; if (vis(t.x, t.y, 60)) light(dk, t.x, t.y + 6, 50 + Math.sin(clock * 9 + i * 2.1) * 3); }
    if (pl) for (let i = 0; i < pl.length; i++) { const h = pl[i]; if (h && vis(h.x, h.y, 80)) light(dk, lerp(num(h.px, h.x), h.x, alpha), lerp(num(h.py, h.y), h.y, alpha), h.me ? 72 : 56); }
    g.drawImage(dark, 0, 0);
  }
  if (ts) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i]; if (!vis(t.x, t.y, 30)) continue;
      g.globalAlpha = (A[2] ? 0.6 : 0.34) * (0.8 + 0.2 * Math.sin(clock * 11 + i * 2.3));
      g.drawImage(warmSpr, t.x - vx0 - 28, t.y - vy0 - 24, 56, 56);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  g.drawImage(vig, 0, 0);
}
/* ---------------------------------------------------------------- فوق التكبير: الأسماء والأسهم (بدقة الشاشة) */
let nameGen = 0;
const tags = new WeakMap();
function tagFor(h, px) {
  let t = tags.get(h);
  if (t && t.name === h.name && t.px === px && t.slot === h.slot && t.gen === nameGen) return t.c;
  const name = String(h.name == null ? '' : h.name).slice(0, 16); if (!name) return null;
  const font = 'bold ' + px + 'px "Tajawal", sans-serif', pad = Math.ceil(px / 3);
  const c = mk(8, 8); let g = c.getContext('2d'); g.font = font;
  c.width = Math.ceil(g.measureText(name).width) + pad * 2; c.height = Math.ceil(px * 1.6);
  g = c.getContext('2d'); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = Math.max(2, px / 3.2); g.strokeStyle = INK; g.strokeText(name, c.width / 2, c.height / 2);
  g.fillStyle = h.me ? '#ffffff' : ['#9fe0ff', '#ffb0b0', '#bff5a8', '#ffe08a'][h.slot & 3]; g.fillText(name, c.width / 2, c.height / 2);
  tags.set(h, { name: h.name, px, slot: h.slot, gen: nameGen, c });
  return c;
}
function arrow(wx, wy, col, kind) {                 // kind: 0 عادي، 1 جمجمة (طايح)، 2 صغير (خطر)
  const W = cv.width, H = cv.height, m = 18 * dpr, top = 54 * dpr, c0x = W / 2, c0y = H * (portrait ? 0.42 : 0.5);
  const dx = (wx - vx0) * scale - c0x, dy = (wy - vy0) * scale - c0y;
  let f = 1;
  if (dx > 0) f = Math.min(f, (W - m - c0x) / dx); else if (dx < 0) f = Math.min(f, (m - c0x) / dx);
  if (dy > 0) f = Math.min(f, (H - m - c0y) / dy); else if (dy < 0) f = Math.min(f, (top - c0y) / dy);
  let x = Math.round(c0x + dx * f), y = Math.round(c0y + dy * f); const a = Math.atan2(dy, dx), gap = 17 * dpr;
  /* الأسهم المتراكبة تنزاح على طول الحافة */
  for (let i = 0; i < nArw; i++) if (Math.abs(x - arwX[i]) < gap && Math.abs(y - arwY[i]) < gap) { if (Math.abs(dx) * H > Math.abs(dy) * W) y = arwY[i] + gap; else x = arwX[i] + gap; }
  if (nArw < arwX.length) { arwX[nArw] = x; arwY[nArw++] = y; }
  const s = (kind === 2 ? 6 : 8) * dpr * (kind === 2 ? 0.85 + 0.15 * Math.sin(clock * 14) : 1);
  cx.save(); cx.translate(x, y); cx.rotate(a);
  cx.beginPath(); cx.moveTo(s, 0); cx.lineTo(-s * 0.7, -s * 0.8); cx.lineTo(-s * 0.25, 0); cx.lineTo(-s * 0.7, s * 0.8); cx.closePath();
  cx.lineJoin = 'round'; cx.lineWidth = 2.5 * dpr; cx.strokeStyle = INK; cx.stroke(); cx.fillStyle = col; cx.fill();
  cx.restore();
  if (kind === 1) drawC(cx, 'ic_skull', 0, x - Math.cos(a) * s * 2.4, y - Math.sin(a) * s * 2.4, 0, Math.max(1, Math.round(dpr * 1.5)), 1);
}
const angd = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
function aimsAt(t, me) {
  if (!t || t.hostile === false || t.shape === 'spawn' || !(t.now >= t.t0 && t.now <= t.t1)) return false;
  const dx = me.x - t.x, dy = me.y - t.y, d = Math.hypot(dx, dy);
  if (t.shape === 'circle') return d <= num(t.r, 0) + 14;
  const da = Math.abs(angd(Math.atan2(dy, dx), num(t.dir, 0)));
  if (t.shape === 'arc') return d <= num(t.range, 0) + 14 && (d < 8 || da <= num(t.half, 0) + 0.25);
  return da < 1.5 && d * Math.cos(da) <= num(t.len, 0) + 14 && d * Math.sin(da) <= num(t.w, 2) / 2 + 12;
}
const marked = new Int32Array(24), arwX = new Float32Array(24), arwY = new Float32Array(24); let nMarked = 0, nArw = 0;
function mark(id) { for (let i = 0; i < nMarked; i++) if (marked[i] === id) return false; if (nMarked >= marked.length) return false; marked[nMarked++] = id; return true; }
function overlay(sim) {
  const px = clamp(Math.round(10.5 * dpr), 9, 44), pl = sim.players, ms = sim.monsters, me = sim.me;
  cx.globalAlpha = 1;
  for (let i = 0; i < nAct; i++) {                 /* الأسماء فوق الأبطال الظاهرين */
    const a = acts[i]; if (a.k !== 2) continue;
    const h = a.o; if (h.emote && typeof h.emote.i === 'number') continue;
    const c = tagFor(h, px); if (!c) continue;
    if (h.conn === false || h.shopping) cx.globalAlpha = 0.55;
    cx.drawImage(c, Math.round((a.x - vx0) * scale - c.width / 2), Math.round((a.yy + 5 - a.h - 1 - vy0) * scale - c.height));
    cx.globalAlpha = 1;
  }
  if (!me) return;
  nMarked = 0; nArw = 0;
  if (pl) for (let i = 0; i < pl.length; i++) { const h = pl[i]; if (h && !h.me && !h.shopping && !vis(h.x, h.y, -2)) arrow(h.x, h.y, SLOTC[h.slot & 3][0], h.down ? 1 : 0); }
  if (!ms) return;
  const tA = sim.telegraphs, ps = sim.projs;
  if (!me.down) {
    if (tA) for (let i = 0; i < tA.length; i++) {
      const t = tA[i]; if (!aimsAt(t, me)) continue;
      for (let j = 0; j < ms.length; j++) { const m = ms[j]; if (m && m.id === t.mid) { if (!vis(m.x, m.y, -2) && mark(m.id)) arrow(m.x, m.y, '#ff3b30', 2); break; } }
    }
    if (ps) for (let i = 0, n = 0; i < ps.length && n < 6; i++) {
      const p = ps[i]; if (!p || !p.hostile || vis(p.x, p.y, 0)) continue;
      const dx = me.x - p.x, dy = me.y - p.y, d = Math.hypot(dx, dy), v = Math.hypot(p.vx, p.vy);
      if (d < 420 && v > 1 && (dx * p.vx + dy * p.vy) / (d * v) > 0.96) { arrow(p.x, p.y, '#ff3b30', 2); n++; }
    }
  }
  if (sim.phase === 'wave' && sim.left > 0 && sim.left <= 3) for (let j = 0; j < ms.length; j++) {
    const m = ms[j]; if (m && m.type !== 'pot' && !vis(m.x, m.y, -2) && mark(m.id)) arrow(m.x, m.y, '#fee761', 0);
  }
}

/* ---------------------------------------------------------------- الإطار */
function draw(sim, alpha, opt) {
  if (!cx || !cv || !sim) return;
  /* لو تغيّر مقاس اللوحة بدون ما أحد ينادي resize (مثلاً كانت مخفية وقت init) نصلّح حالنا */
  if ((frameNo++ & 15) === 0 && ((cv.clientWidth | 0) !== cw0 || (cv.clientHeight | 0) !== ch0 || clamp(num(globalThis.devicePixelRatio, 1), 1, 4) !== dpr)) resize();
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let dt = lastNow ? (now - lastNow) / 1000 : 0; lastNow = now;
  if (!(dt > 0)) dt = 0; else if (dt > 0.1) dt = 0.1;
  if (opt && opt.paused) dt = 0;
  clock += dt;
  if (cv.width < 2 || cv.height < 2) return;
  const map = sim.map;
  if (!map || !map.t || !Art) { cx.fillStyle = BG; cx.fillRect(0, 0, cv.width, cv.height); return; }
  alpha = alpha >= 0 && alpha <= 1 ? alpha : 1;
  mySlot = sim.mySlot | 0;
  const out = sim.bossIn === 0 && (sim.phase === 'intro' || sim.phase === 'wave') && baseScale >= 3;
  setScale(out ? baseScale - 1 : baseScale, !buf);
  if (map !== bakedMap) bake(map);
  camera(sim, alpha, dt);
  const tr = num(sim.Tr, num(sim.T, 0)), g = bx;
  let sx = 0, sy = 0;
  if (shakeMag > 0.4 && !(opt && opt.shake === false)) { sx = Math.round((Math.random() * 2 - 1) * shakeMag); sy = Math.round((Math.random() * 2 - 1) * shakeMag); }
  shakeMag *= Math.exp(-dt * 9); if (shakeMag < 0.4) shakeMag = 0;
  vx0 = camXi + sx; vy0 = camYi + sy; vx1 = vx0 + bw; vy1 = vy0 + bh;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = BG; g.fillRect(0, 0, bw, bh);
  g.translate(-vx0, -vy0);
  /* الجزء الظاهر من الخريطة المخبوزة */
  const cx0 = Math.max(0, vx0), cy0 = Math.max(0, vy0), cw = Math.min(mapW, vx1) - cx0, ch = Math.min(mapH, vy1) - cy0;
  if (cw > 0 && ch > 0) g.drawImage(ground[Math.floor(tr * 2.5) & 1], cx0, cy0, cw, ch, cx0, cy0, cw, ch);
  const W = map.w | 0, tA = sim.telegraphs, hz = sim.hazards, ms = sim.monsters, pl = sim.players;
  drawSpikes(g, map, tr);
  if (hz) for (let i = 0; i < hz.length; i++) if (hz[i]) drawHazard(g, hz[i], tr);
  if (tA) for (let i = 0; i < tA.length; i++) if (tA[i]) drawTele(g, tA[i]);
  if (cw > 0 && ch > 0) g.drawImage(walls, cx0, cy0, cw, ch, cx0, cy0, cw, ch);
  drawTorches(g, map);
  if (sim.phase === 'descend') { const st = map.start; drawC(g, 'stairs', 0, st ? st.x : mapW / 2, st ? st.y : mapH / 2, 0, 1, 1); }
  drawBroken(g, dt);
  drawDrops(g, sim.drops);
  nAct = 0;
  for (let k = 0; k < nPil; k++) { const i = pilT[k], tx = i % W, ty = (i / W) | 0; if (vis(tx * TS + 8, ty * TS + 4, 20)) addAct(0, null, tx, ty, (ty + 1) * TS); }
  if (ms) for (let i = 0; i < ms.length; i++) {
    const m = ms[i]; if (!m) continue;
    const x = lerp(num(m.px, m.x), m.x, alpha), y = lerp(num(m.py, m.y), m.y, alpha);
    if (x === x && vis(x, y, 44)) addAct(1, m, x, y, y + num(m.r, 6));
  }
  if (pl) for (let i = 0; i < pl.length; i++) {
    const h = pl[i]; if (!h) continue;
    const x = lerp(num(h.px, h.x), h.x, alpha), y = lerp(num(h.py, h.y), h.y, alpha);
    if (x === x && vis(x, y, 30)) addAct(2, h, x, y, y + (h.down ? 1 : 5));
  }
  shadows(g); sortActs();
  for (let i = 0; i < nAct; i++) { const a = acts[i]; if (a.k === 1) drawMonster(g, a, tr); else if (a.k === 2) drawHero(g, a); else tile(g, nm(theme, 'pillar'), 0, a.x, a.yy); }
  falcons(g);
  bars(g);
  drawProjs(g, sim.projs, alpha);
  /* نيزك الساحر يطيح على علامته */
  if (tA) for (let i = 0; i < tA.length; i++) {
    const t = tA[i]; if (!t || !t.meteor || !(t.now >= t.t0 && t.now <= t.t1)) continue;
    const q = 1 - (t.now - t.t0) / ((t.t1 - t.t0) || 1);
    drawC(g, 'fx_meteor', 0, t.x, t.y - q * q * 210 - 6, 0, 1, 1);
  }
  particles(g, dt);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  atmosphere(g, sim, alpha);
  if (hurtA > 0.01) {                               /* وميض أحمر على الأطراف لما أنضرب */
    g.fillStyle = '#ff1030'; g.globalAlpha = hurtA * 0.35; g.fillRect(0, 0, bw, bh);
    g.globalAlpha = hurtA; g.fillRect(0, 0, bw, 3); g.fillRect(0, bh - 3, bw, 3); g.fillRect(0, 3, 3, bh - 6); g.fillRect(bw - 3, 3, 3, bh - 6);
    hurtA -= dt * 1.1;
  }
  if (flashA > 0.01) { g.globalAlpha = flashA; g.fillStyle = flashCol; g.fillRect(0, 0, bw, bh); flashA -= dt * 1.3; }
  if (sim.phase === 'descend') { const a = clamp(num(sim.phaseLeft, 0) / 1.5, 0, 1); if (a > 0) { g.globalAlpha = a; g.fillStyle = '#000000'; g.fillRect(0, 0, bw, bh); } }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  cx.imageSmoothingEnabled = false;
  cx.drawImage(buf, 0, 0, bw, bh, 0, 0, bw * scale, bh * scale);
  overlay(sim);
}


function worldToScreen(x, y) { const k = scale / dpr; return { x: rectL + (x - camXi) * k, y: rectT + (y - camYi) * k }; }
function screenToWorld(x, y) { const k = dpr / scale; return { x: (x - rectL) * k + camXi, y: (y - rectT) * k + camYi }; }

SRD.Render = { init, resize, draw, fx, worldToScreen, screenToWorld, view: () => ({ scale, dpr, bw, bh, camX: camXi, camY: camYi, portrait }) };
})();
