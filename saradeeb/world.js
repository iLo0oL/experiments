'use strict';
/* سراديب: الخريطة.
   توليد الخريطة من (seed, depth) بشكل ثابت على كل الأجهزة، تصادم الدوائر مع البلاط،
   خط النظر، وحقول المسافات (BFS) اللي تمشي عليها الوحوش.

   map = { w:44, h:32, seed, depth, theme, t:Uint8Array, deco:Uint8Array,
           spawns:[{x,y}], start:{x,y}, pots:[{x,y}], torches:[{x,y}] }      (كل المواقع بالبكسل)
   لا شي هنا يلمس الوقت أو المتصفح: نفس الملف يشتغل في Node.
*/
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});

const MW = 44, MH = 32, TS = 16;
const T = { FLOOR: 0, WALL: 1, PILLAR: 2, PIT: 3, LAVA: 4, SPIKES: 5 };
const THEMES = ['ruins', 'tomb', 'lava', 'crystal', 'swamp', 'ice', 'vault', 'abyss'];
const UNREACH = 0xFFFF;
/* جداول الحجب: المشي، الطيران، الرمي */
const WALK = new Uint8Array([0, 1, 1, 1, 1, 0]);
const FLY = new Uint8Array([0, 1, 0, 0, 0, 0]);
const SHOT = new Uint8Array([0, 1, 1, 0, 0, 0]);
const TBL = [SHOT, WALK, FLY];

/* mulberry32 */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* خلط أعداد صحيحة إلى uint32 (للبذور المشتقة) */
function mix(a, b, c) {
  let h = (a >>> 0) ^ 0x9E3779B9;
  h = Math.imul(h ^ (b >>> 0), 0x85EBCA6B); h ^= h >>> 13;
  h = Math.imul(h ^ ((c || 0) >>> 0), 0xC2B2AE35); h ^= h >>> 16;
  h = Math.imul(h, 0x27D4EB2F); h ^= h >>> 15;
  return h >>> 0;
}

function solid(map, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
  return WALK[map.t[ty * map.w + tx]] === 1;
}
function blocksShot(map, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
  return SHOT[map.t[ty * map.w + tx]] === 1;
}
function tileAt(map, x, y) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return T.WALL;
  return map.t[ty * map.w + tx];
}

/* دفع الدائرة خارج البلاط الصلب (أقرب نقطة على المربع) */
function resolve(map, e, r, tbl) {
  const w = map.w, h = map.h, t = map.t;
  for (let pass = 0; pass < 3; pass++) {
    const x0 = Math.floor((e.x - r) / TS), x1 = Math.floor((e.x + r) / TS);
    const y0 = Math.floor((e.y - r) / TS), y1 = Math.floor((e.y + r) / TS);
    let hit = false;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tx >= 0 && ty >= 0 && tx < w && ty < h && tbl[t[ty * w + tx]] === 0) continue;
        const lx = tx * TS, ly = ty * TS;
        const cx = e.x < lx ? lx : e.x > lx + TS ? lx + TS : e.x;
        const cy = e.y < ly ? ly : e.y > ly + TS ? ly + TS : e.y;
        const dx = e.x - cx, dy = e.y - cy, q = dx * dx + dy * dy;
        if (q >= r * r) continue;
        hit = true;
        if (q > 1e-8) {
          const d = Math.sqrt(q), k = (r - d) / d;
          e.x += dx * k; e.y += dy * k;
        } else {
          /* المركز داخل البلاطة: اطلع من أقرب حافة */
          const l = e.x - lx, rr = lx + TS - e.x, u = e.y - ly, dn = ly + TS - e.y;
          const m = Math.min(l, rr, u, dn);
          if (m === l) e.x = lx - r; else if (m === rr) e.x = lx + TS + r;
          else if (m === u) e.y = ly - r; else e.y = ly + TS + r;
        }
      }
    }
    if (!hit) break;
  }
}
/* حركة منزلقة: تعدّل ent.x / ent.y في مكانها. fly يتجاهل الحفر والحمم والأعمدة */
function moveCircle(map, ent, dx, dy, r, fly) {
  const tbl = fly ? FLY : WALK;
  const d2 = dx * dx + dy * dy;
  let n = 1;
  if (d2 > 25) n = Math.ceil(Math.sqrt(d2) / 5);
  const sx = dx / n, sy = dy / n;
  for (let i = 0; i < n; i++) { ent.x += sx; ent.y += sy; resolve(map, ent, r, tbl); }
  /* حماية أخيرة: ما نطلع برا الخريطة أبداً */
  const lo = TS + r, hx = (map.w - 1) * TS - r, hy = (map.h - 1) * TS - r;
  if (!(ent.x >= lo)) ent.x = lo; else if (ent.x > hx) ent.x = hx;
  if (!(ent.y >= lo)) ent.y = lo; else if (ent.y > hy) ent.y = hy;
}
/* هل الدائرة فاضية من البلاط الصلب؟ mode: 1 مشي، 2 طيران */
function free(map, x, y, r, mode) {
  const tbl = mode === 2 ? FLY : WALK;
  const w = map.w, h = map.h, t = map.t;
  const x0 = Math.floor((x - r) / TS), x1 = Math.floor((x + r) / TS);
  const y0 = Math.floor((y - r) / TS), y1 = Math.floor((y + r) / TS);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx >= 0 && ty >= 0 && tx < w && ty < h && tbl[t[ty * w + tx]] === 0) continue;
    const lx = tx * TS, ly = ty * TS;
    const cx = x < lx ? lx : x > lx + TS ? lx + TS : x;
    const cy = y < ly ? ly : y > ly + TS ? ly + TS : y;
    const dx = x - cx, dy = y - cy;
    if (dx * dx + dy * dy < r * r) return false;
  }
  return true;
}

/* شعاع على الشبكة (DDA). يرجّع نسبة المسافة [0,1] عند أول بلاطة حاجبة، أو 2 إذا ما فيه.
   mode: 0 رمي/نظر (جدار وعمود)، 1 مشي (كل الصلب)، 2 طيران (جدار بس) */
function rayT(map, x0, y0, x1, y1, mode) {
  const tbl = TBL[mode | 0], w = map.w, h = map.h, t = map.t;
  let tx = Math.floor(x0 / TS), ty = Math.floor(y0 / TS);
  const ex = Math.floor(x1 / TS), ey = Math.floor(y1 / TS);
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return 0;
  if (tbl[t[ty * w + tx]] === 1) return 0;
  const dx = x1 - x0, dy = y1 - y0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const idx = dx !== 0 ? Math.abs(1 / dx) : Infinity, idy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  let mx = dx !== 0 ? (dx > 0 ? (tx + 1) * TS - x0 : x0 - tx * TS) * idx : Infinity;
  let my = dy !== 0 ? (dy > 0 ? (ty + 1) * TS - y0 : y0 - ty * TS) * idy : Infinity;
  const sdx = TS * idx, sdy = TS * idy;
  for (let guard = 0; guard < 96; guard++) {
    if (tx === ex && ty === ey) return 2;
    let f;
    if (mx < my) { f = mx; mx += sdx; tx += sx; } else { f = my; my += sdy; ty += sy; }
    if (f > 1) return 2;
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return f;
    if (tbl[t[ty * w + tx]] === 1) return f;
  }
  return 2;
}
function los(map, x0, y0, x1, y1) { return rayT(map, x0, y0, x1, y1, 0) > 1; }
function walkLos(map, x0, y0, x1, y1) { return rayT(map, x0, y0, x1, y1, 1) > 1; }
function rayHit(map, x0, y0, x1, y1) {
  const f = rayT(map, x0, y0, x1, y1, 0);
  if (f > 1) return null;
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f };
}

/* حقل مسافات المشي (بالبلاطات) من نقطة. 0xFFFF = ما ينوصل. out اختياري لإعادة الاستخدام */
const _q = new Int32Array(MW * MH);
function field(map, x, y, out) {
  const w = map.w, h = map.h, t = map.t;
  const f = out || new Uint16Array(w * h);
  f.fill(UNREACH);
  let sx = Math.floor(x / TS), sy = Math.floor(y / TS);
  if (sx < 0) sx = 0; else if (sx >= w) sx = w - 1;
  if (sy < 0) sy = 0; else if (sy >= h) sy = h - 1;
  if (WALK[t[sy * w + sx]] === 1) {
    /* النقطة فوق شي صلب: دوّر أقرب بلاطة مشي */
    let best = -1, bd = 1e9;
    for (let r = 1; r <= 3 && best < 0; r++) {
      for (let yy = sy - r; yy <= sy + r; yy++) for (let xx = sx - r; xx <= sx + r; xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h || WALK[t[yy * w + xx]] === 1) continue;
        const d = (xx - sx) * (xx - sx) + (yy - sy) * (yy - sy);
        if (d < bd) { bd = d; best = yy * w + xx; }
      }
    }
    if (best < 0) return f;
    sx = best % w; sy = (best / w) | 0;
  }
  let head = 0, tail = 0;
  _q[tail++] = sy * w + sx; f[sy * w + sx] = 0;
  while (head < tail) {
    const i = _q[head++], d = f[i] + 1, cx = i % w;
    if (cx > 0 && f[i - 1] === UNREACH && WALK[t[i - 1]] === 0) { f[i - 1] = d; _q[tail++] = i - 1; }
    if (cx < w - 1 && f[i + 1] === UNREACH && WALK[t[i + 1]] === 0) { f[i + 1] = d; _q[tail++] = i + 1; }
    if (i >= w && f[i - w] === UNREACH && WALK[t[i - w]] === 0) { f[i - w] = d; _q[tail++] = i - w; }
    if (i < w * (h - 1) && f[i + w] === UNREACH && WALK[t[i + w]] === 0) { f[i + w] = d; _q[tail++] = i + w; }
  }
  return f;
}

function spikesAt(map, x, y) { return tileAt(map, x, y) === T.SPIKES; }
/* الشوك: ثانيتين نازل وثانية طالع، وكل مربع ٣×٣ له إزاحة وحدة عشان يطلعون مع بعض */
function spikesUp(map, tx, ty, clock) {
  const off = (((tx / 3) | 0) * 5 + ((ty / 3) | 0) * 3 + (map.seed & 7)) % 6 * 0.5;
  let p = (clock + off) % 3;
  if (p < 0) p += 3;
  return p >= 2;
}

/* ---------------------------------------------------------------- التوليد */
/* أشكال العوائق: قوائم [dx,dy] */
function rect(w, h) { const o = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o.push([x, y]); return o; }
function blob(r, w, h) {
  /* بقعة شبه دائرية داخل w×h (للحفر والحمم) */
  const o = [], cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / (w / 2), dy = (y - cy) / (h / 2);
    if (dx * dx + dy * dy <= 1.15 + r() * 0.25) o.push([x, y]);
  }
  return o.length ? o : [[0, 0]];
}
const STAMPS = {
  pillar: r => [[[0, 0]], [[0, 0]], [[0, 0], [2, 0]], [[0, 0], [0, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [1, 1]],
    [[0, 0], [2, 1]], rect(2, 2), [[0, 0], [3, 0]], [[0, 0], [0, 3]]][(r() * 10) | 0],
  stub: r => [rect(3, 1), rect(1, 3), rect(4, 1), rect(1, 4), [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]],
    [[0, 0], [0, 1], [0, 2], [1, 2]], [[1, 0], [1, 1], [1, 2], [0, 0]], rect(2, 2), [[0, 0], [1, 0], [3, 0], [4, 0]],
    [[0, 0], [0, 1], [0, 3], [0, 4]]][(r() * 11) | 0],
  pit: r => blob(r, 2 + ((r() * 3) | 0), 2 + ((r() * 2) | 0)),
  pool: r => blob(r, 3 + ((r() * 3) | 0), 2 + ((r() * 3) | 0)),
  spikes: r => [rect(2, 2), rect(3, 1), rect(1, 3), rect(3, 2), rect(2, 3), rect(2, 1), rect(1, 2)][(r() * 7) | 0]
};
/* عدد كل نوع حسب الطابع: [أدنى، أقصى] */
const RECIPE = {
  ruins:   { pillar: [8, 11], stub: [4, 6], pit: [1, 3], spikes: [2, 4], torch: 7 },
  tomb:    { pillar: [4, 6], stub: [8, 11], pit: [1, 2], spikes: [3, 5], torch: 4 },
  lava:    { pillar: [4, 6], stub: [3, 5], pool: [5, 7], spikes: [1, 3], torch: 8 },
  crystal: { pillar: [10, 14], stub: [2, 3], pit: [2, 4], spikes: [3, 5], torch: 9 },
  swamp:   { pillar: [5, 7], stub: [4, 6], pool: [6, 8], spikes: [2, 3], torch: 6 },
  ice:     { pillar: [6, 9], stub: [5, 7], pit: [3, 5], spikes: [4, 6], torch: 6 },
  vault:   { pillar: [9, 12], stub: [6, 8], pit: [1, 2], spikes: [5, 7], torch: 9 },
  abyss:   { pillar: [5, 7], stub: [3, 5], pit: [5, 7], spikes: [3, 5], torch: 5 }
};
const STAMP_TILE = { pillar: T.PILLAR, stub: T.WALL, pit: T.PIT, pool: T.LAVA, spikes: T.SPIKES };

function generate(seed, depth) {
  seed = seed >>> 0; depth = Math.max(1, depth | 0);
  const theme = THEMES[(depth - 1) % THEMES.length];
  const r = rng(mix(seed, depth, 0x51ED));
  const w = MW, h = MH, t = new Uint8Array(w * h), deco = new Uint8Array(w * h);
  const at = (x, y) => t[y * w + x];
  const set = (x, y, v) => { t[y * w + x] = v; };
  const ri = (a, b) => a + ((r() * (b - a + 1)) | 0);

  /* الإطار + زوايا مقصوصة + نتوءات خفيفة عشان الساحة ما تطلع صندوق */
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x === 0 || y === 0 || x === w - 1 || y === h - 1) set(x, y, T.WALL);
  const cuts = [ri(2, 4), ri(2, 4), ri(2, 4), ri(2, 4)];
  for (let c = 0; c < 4; c++) {
    const k = cuts[c];
    for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) {
      const x = c & 1 ? w - 2 - i : 1 + i, y = c & 2 ? h - 2 - j : 1 + j;
      set(x, y, T.WALL);
    }
  }
  for (let i = 0; i < 10; i++) {
    const side = ri(0, 3), len = ri(2, 4);
    if (side < 2) { const x0 = ri(7, w - 8 - len), y = side ? h - 2 : 1; for (let k = 0; k < len; k++) set(x0 + k, y, T.WALL); }
    else { const y0 = ri(7, h - 8 - len), x = side === 2 ? 1 : w - 2; for (let k = 0; k < len; k++) set(x, y0 + k, T.WALL); }
  }

  /* منطقة البداية الفاضية بالنص */
  const scx = w / 2, scy = h / 2;
  const nearStart = (x, y, rad) => { const dx = x + 0.5 - scx, dy = y + 0.5 - scy; return dx * dx + dy * dy < rad * rad; };

  /* حط العوائق: كل ختم لازم يبعد بلاطتين عن أي عائق ثاني (الشوك بلاطة وحدة) */
  const occ = new Uint8Array(w * h); // 1 = عائق أو شوك
  for (let i = 0; i < w * h; i++) if (t[i] !== T.FLOOR) occ[i] = 1;
  const place = (kind, tries) => {
    const shape = STAMPS[kind](r), tile = STAMP_TILE[kind], gap = kind === 'spikes' ? 1 : 2;
    let bw = 0, bh = 0;
    for (const c of shape) { if (c[0] + 1 > bw) bw = c[0] + 1; if (c[1] + 1 > bh) bh = c[1] + 1; }
    for (let k = 0; k < tries; k++) {
      const x0 = ri(4, w - 4 - bw), y0 = ri(4, h - 4 - bh);
      let ok = true;
      for (let y = y0 - gap; y < y0 + bh + gap && ok; y++) for (let x = x0 - gap; x < x0 + bw + gap; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (occ[y * w + x] || nearStart(x, y, kind === 'spikes' ? 3.2 : 4.6)) { ok = false; break; }
      }
      if (!ok) continue;
      for (const c of shape) { set(x0 + c[0], y0 + c[1], tile); occ[(y0 + c[1]) * w + x0 + c[0]] = 1; }
      return true;
    }
    return false;
  };
  const rec = RECIPE[theme];
  for (const kind of ['pool', 'pit', 'stub', 'pillar', 'spikes']) {
    if (!rec[kind]) continue;
    const n = ri(rec[kind][0], rec[kind][1]);
    for (let i = 0; i < n; i++) place(kind, 40);
  }

  /* ضمان الاتصال: كل بلاطة مشي ما توصلها من البداية تتسكّر */
  const start = { x: scx * TS, y: scy * TS };
  const tmp = { w, h, t, seed };
  const f0 = field(tmp, start.x, start.y);
  for (let i = 0; i < w * h; i++) if (WALK[t[i]] === 0 && f0[i] === UNREACH) t[i] = T.WALL;

  /* نقاط ظهور الوحوش: قطاعات حول المركز، أقرب بلاطة فاضية للحافة في كل قطاع */
  const spawns = [];
  const open3 = (x, y) => { for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (xx < 1 || yy < 1 || xx >= w - 1 || yy >= h - 1 || at(xx, yy) !== T.FLOOR) return false; return true; };
  const nSp = ri(8, 10), a0 = r() * Math.PI * 2;
  for (let i = 0; i < nSp; i++) {
    const a = a0 + i / nSp * Math.PI * 2 + (r() - 0.5) * 0.3, ca = Math.cos(a), sa = Math.sin(a);
    /* امشِ من الحافة للداخل على هذا الاتجاه */
    let found = null;
    const maxL = Math.max(w, h);
    for (let l = maxL; l > 7 && !found; l -= 0.5) {
      const x = Math.floor(scx + ca * l), y = Math.floor(scy + sa * l);
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
      if (!open3(x, y) || f0[y * w + x] === UNREACH) continue;
      let far = true;
      for (const s of spawns) if (Math.abs(s.x - (x + 0.5) * TS) + Math.abs(s.y - (y + 0.5) * TS) < 4 * TS) { far = false; break; }
      if (far) found = { x: (x + 0.5) * TS, y: (y + 0.5) * TS };
    }
    if (found) spawns.push(found);
  }
  /* احتياط: لازم ٦ على الأقل */
  for (let k = 0; spawns.length < 6 && k < 4000; k++) {
    const x = ri(2, w - 3), y = ri(2, h - 3);
    if (nearStart(x, y, 9) || !open3(x, y) || f0[y * w + x] === UNREACH) continue;
    let far = true;
    for (const s of spawns) if (Math.abs(s.x - (x + 0.5) * TS) + Math.abs(s.y - (y + 0.5) * TS) < 4 * TS) { far = false; break; }
    if (far) spawns.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS });
  }

  /* الجرار: جنب جدار أو عمود، بعيد عن البداية ونقاط الظهور */
  const pots = [], nPots = ri(8, 14);
  const nextTo = (x, y) => SHOT[at(x - 1, y)] || SHOT[at(x + 1, y)] || SHOT[at(x, y - 1)] || SHOT[at(x, y + 1)];
  const potOk = (x, y, needWall) => {
    if (at(x, y) !== T.FLOOR || f0[y * w + x] === UNREACH || nearStart(x, y, 5)) return false;
    if (needWall && !nextTo(x, y)) return false;
    const px = (x + 0.5) * TS, py = (y + 0.5) * TS;
    for (const s of spawns) if (Math.abs(s.x - px) < 2.5 * TS && Math.abs(s.y - py) < 2.5 * TS) return false;
    for (const p of pots) if (Math.abs(p.x - px) < 3 * TS && Math.abs(p.y - py) < 3 * TS) return false;
    return true;
  };
  for (let k = 0; pots.length < nPots && k < 3000; k++) {
    const x = ri(1, w - 2), y = ri(1, h - 2);
    if (potOk(x, y, k < 2400)) pots.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS });
  }

  /* المشاعل: على جدار تحته أرض */
  const torches = [];
  const every = rec.torch;
  let cnt = ri(0, every - 1);
  for (let y = 0; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (at(x, y) !== T.WALL || WALK[at(x, y + 1)] === 1 && at(x, y + 1) !== T.PIT && at(x, y + 1) !== T.LAVA) continue;
    if (at(x, y + 1) === T.WALL) continue;
    if (++cnt >= every) { cnt = ri(0, 2); torches.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS }); }
  }

  const rd = rng(mix(seed, depth, 0xDEC0));
  for (let i = 0; i < w * h; i++) deco[i] = (rd() * 256) | 0;

  return { w, h, seed, depth, theme, t, deco, spawns, start, pots, torches };
}

SRD.World = {
  W: MW, H: MH, TS, T, THEMES, UNREACH,
  rng, mix, generate, solid, blocksShot, tileAt, moveCircle, free,
  los, walkLos, rayT, rayHit, field, spikesAt, spikesUp
};
})();
