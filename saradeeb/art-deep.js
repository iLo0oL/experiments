'use strict';
/* سراديب: رسومات الأعماق (الطوابق 5 إلى 8): طوابق بألوان جديدة من نفس أشكال الطوابق الأولى، وزعماء ووحوش جدد. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const A = SRD.Art, def = A.def, derive = A.derive, mirror = A.mirror;

/* ------------------------------------------------------------------ الطوابق: [الاسم، المصدر، تبديل الألوان] */
const TILES = ['floor', 'wall_top', 'wall_face', 'pillar', 'pit_edge', 'pit_in', 'spikes', 'deco'];
const THEMES = [
  ['swamp', 'lava', { D: 't', U: 'f', o: 'e', a: 'y', O: 'E', u: 'E', R: 'f', y: 'w' }],
  ['ice', 'tomb', { d: 's', n: 'd', s: 'g', g: 'l', a: 'c', O: 'b', y: 'w' }],
  ['vault', 'crystal', { t: 'D', P: 'U', n: 'k', p: 'a', b: 'a', B: 'O', c: 'y', d: 'U', i: 'y' }],
  ['abyss', 'ruins', { z: 'n', u: 'P', U: 'D', D: 'k', q: 'd', m: 'P', S: 'P', x: 'p' }]
];
for (const [name, src, map] of THEMES) for (const t of TILES) derive(name + '_' + t, src + '_' + t, map);
/* ------------------------------------------------------------------ مرسام صغير: أشكال بثلاث درجات لون وحدّ غامق، والناتج شبكة حروف مثل باقي الرسومات */
function pad(w, h) {
  const g = []; for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; };
  const tone = c => (typeof c === 'string' ? [c, c, c] : c);
  return {
    w, h, put,
    get: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? g[y][x] : '.'),
    rect(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) put(x + i, y + j, c); },
    /* بيضاوي: الضوء من فوق يسار. half = 1 النص الفوقاني بس، -1 التحتاني بس */
    ell(cx, cy, rx, ry, c, half) {
      const t = tone(c);
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if ((half === 1 && y > cy) || (half === -1 && y < cy)) continue;
        const nx = (x - cx) / rx, ny = (y - cy) / ry; if (nx * nx + ny * ny > 1) continue;
        const sh = -(nx * 0.5 + ny * 0.8);
        put(x, y, sh > 0.4 ? t[0] : sh < -0.36 ? t[2] : t[1]);
      }
    },
    line(x0, y0, x1, y1, c, th) {
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2 + 1; th = th || 1;
      for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
        for (let j = 0; j < th; j++) for (let k = 0; k < th; k++) put(x - (th - 1) / 2 + k, y - (th - 1) / 2 + j, c);
      }
    },
    tri(ax, ay, bx, by, cx, cy, c) {
      const x0 = Math.floor(Math.min(ax, bx, cx)), x1 = Math.ceil(Math.max(ax, bx, cx)), y0 = Math.floor(Math.min(ay, by, cy)), y1 = Math.ceil(Math.max(ay, by, cy));
      const e = (px, py, qx, qy, x, y) => (qx - px) * (y - py) - (qy - py) * (x - px);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const a = e(ax, ay, bx, by, x, y), b = e(bx, by, cx, cy, x, y), d = e(cx, cy, ax, ay, x, y);
        if ((a >= -0.5 && b >= -0.5 && d >= -0.5) || (a <= 0.5 && b <= 0.5 && d <= 0.5)) put(x, y, c);
      }
    },
    outline(c) {
      const o = g.map(r => r.slice());
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (o[y][x] !== '.') continue;
        if ((x > 0 && o[y][x - 1] !== '.') || (x < w - 1 && o[y][x + 1] !== '.') || (y > 0 && o[y - 1][x] !== '.') || (y < h - 1 && o[y + 1][x] !== '.')) g[y][x] = c;
      }
    },
    rows: () => g.map(r => r.join(''))
  };
}
const SIDES = [-1, 1];
function reg(name, w, h, ax, fn) {
  def(name + '_walk', { w, h, ax, frames: [0, 1, 2, 3].map(i => fn(i, 'walk')) });
  def(name + '_wind', { w, h, ax, frames: [fn(0, 'wind'), fn(1, 'wind')] });
  def(name + '_atk', { w, h, ax, frames: [fn(0, 'atk'), fn(1, 'atk')] });
}

/* ------------------------------------------------------------------ ملكة العناكب (المستنقع): عنكبوت شاحب بعلامة حمراء */
const SP_BODY = ['x', 'z', 'q'];
function spiderq(ph, pose) {
  const p = pad(48, 36), cx = 23.5, walk = pose === 'walk';
  const up = pose === 'wind' ? -2 : pose === 'atk' ? 2 : (ph & 1 ? 1 : 0);
  for (const s of SIDES) for (let i = 3; i >= 0; i--) {
    const lift = walk && ((ph + i + (s > 0 ? 2 : 0)) & 3) < 1 ? 2 : 0;
    const rear = pose === 'wind' && i >= 2;                    /* الرجلين البرّانية مرفوعة للتهديد */
    const hx = cx + s * 7, hy = 23 + up;
    const kx = cx + s * (10.5 + i * 3.4), ky = (rear ? 9 - (i - 2) * 3 : 22 - i * 3.2) + up * 0.5 - lift;
    const fx = cx + s * (rear ? 18 + (i - 2) * 4 : 12 + i * 3.9), fy = rear ? 1 + (3 - i) * 2 : 35 - i * 2.6 - lift;
    p.line(hx, hy, kx, ky, 'q', 2); p.line(hx, hy - 1, kx, ky - 1, 'z', 1);
    p.line(kx, ky, fx, fy, i & 1 ? 'q' : 'U', 1);
    p.rect(Math.round(kx - 1), Math.round(ky - 1), 2, 2, 'x'); p.put(fx, fy, 'D');
  }
  p.ell(cx, 13 + up, 11, 9.5, SP_BODY);
  p.tri(cx - 2.5, 8 + up, cx + 2.5, 8 + up, cx, 12.5 + up, 'r'); p.tri(cx - 2.5, 17 + up, cx + 2.5, 17 + up, cx, 12.5 + up, 'R');
  p.put(cx - 6, 9 + up, 'w'); p.put(cx - 5, 8 + up, 'w'); p.put(cx + 7, 17 + up, 'U'); p.put(cx + 5, 19 + up, 'U');
  p.ell(cx, 25.5 + up, 7, 5.5, SP_BODY);
  for (const s of SIDES) {
    p.put(cx + s * 1.5, 24 + up, 'h'); p.put(cx + s * 1.5, 25 + up, 'R');
    p.put(cx + s * 4, 25 + up, 'r'); p.put(cx + s * 3, 27 + up, 'r'); p.put(cx + s * 5.5, 27 + up, 'R');
    const fl = pose === 'atk' ? 5 + ph : 3;
    p.line(cx + s * 2.5, 30 + up, cx + s * 1.5, 30 + up + fl, 'w', 1); p.put(cx + s * 2.5, 30 + up, 'l');
    if (pose !== 'walk') p.put(cx + s * 1.5, 31 + up + fl, 'e');
  }
  p.outline('k');
  return p.rows();
}
reg('spiderq', 48, 36, 24, spiderq);

/* ------------------------------------------------------------------ مارد الثلج (مغارة الثلج): وحش فرو أبيض بقرون ومخالب جليد */
const FUR = ['w', 'l', 'g'];
function frost(ph, pose) {
  const p = pad(46, 44), cx = 22.5, walk = pose === 'walk';
  const up = pose === 'atk' ? 3 : walk && (ph & 1) ? 1 : 0;
  for (const s of SIDES) {                                         /* الرجلين */
    const st = walk && ((ph + (s > 0 ? 2 : 0)) & 3) < 2 ? -1 : 0;
    p.ell(cx + s * 6.5, 37 + st, 5.5, 5.5, FUR); p.rect(Math.round(cx + s * 6.5 - 5), 41 + st, 10, 2, 'g');
    for (let k = -1; k <= 1; k++) p.put(cx + s * 6.5 + k * 3, 42 + st, 's');
  }
  for (const s of SIDES) {                                         /* اليدين والمخالب */
    let ax = cx + s * 16, ay = 25 + up, ry = 9, clawY = 1;
    if (pose === 'wind') { ax = cx + s * 15.5; ay = 9 - ph; clawY = -1; }
    else if (pose === 'atk') { ax = cx + s * 12.5; ay = 30 + ph; ry = 7.5; }
    else ay += ((ph + (s > 0 ? 0 : 2)) & 3) < 2 ? 0 : 1;
    p.ell(ax, ay, 5, ry, FUR);
    const hy = ay + clawY * (ry + 1);
    p.ell(ax, hy - clawY * 2, 5.5, 4, FUR);
    for (let k = -1; k <= 1; k++) { p.line(ax + k * 3.5, hy, ax + k * 3.5 + s * 0.5, hy + clawY * 4, 'c', 1); p.put(ax + k * 3.5, hy, 'b'); p.put(ax + k * 3.5 + s * 0.5, hy + clawY * 4, 'w'); }
  }
  p.ell(cx, 24 + up, 12.5, 12.5, FUR);                               /* الجسم */
  for (let k = 0; k < 5; k++) { p.put(cx - 6 + k * 3, 31 + up + (k & 1), 'g'); p.put(cx - 5 + k * 3, 21 + up + (k & 1), 'l'); p.put(cx - 7 + k * 3.5, 26 + up - (k & 1), 'g'); }
  for (const s of SIDES) { p.tri(cx + s * 4.5, 7 + up, cx + s * 8.5, 9 + up, cx + s * 11, 0.5 + up, 'c'); p.line(cx + s * 8, 8 + up, cx + s * 10.5, 1.5 + up, 'b', 1); p.put(cx + s * 11, 0.5 + up, 'w'); }
  p.ell(cx, 11 + up, 8, 7, FUR);                                     /* الراس */
  p.ell(cx, 12 + up, 5.2, 4.2, ['d', 'n', 'n']);
  const glow = pose === 'wind' ? 'w' : 'c';
  for (const s of SIDES) { p.rect(Math.round(cx + s * 2.5 - 0.5), 11 + up, 2, 1, glow); p.put(cx + s * 2.5 + s * 0.5, 10 + up, pose === 'walk' ? 'n' : 'b'); }
  const mo = pose === 'walk' ? 0 : 1;
  p.rect(Math.round(cx - 2), 14 + up, 5, 1 + mo, 'k'); p.put(cx - 1.5, 14 + up, 'w'); p.put(cx + 1.5, 14 + up, 'w');
  if (mo) { p.put(cx - 0.5, 15 + up, 'l'); p.put(cx + 0.5, 15 + up, 'l'); }
  p.outline('k');
  return p.rows();
}
reg('frost', 46, 44, 23, frost);

/* ------------------------------------------------------------------ الصندوق الحيّ (بيت الكنز): صندوق كنز بأسنان */
function mimic(ph, pose) {
  const p = pad(44, 40), cx = 21.5, walk = pose === 'walk';
  const hop = walk && ph === 1 ? -3 : walk && ph === 2 ? -1 : 0;
  const open = pose === 'wind' ? 12 + ph : pose === 'atk' ? (ph ? 0 : 3) : [3, 6, 4, 1][ph];
  const by = 25 + hop + (pose === 'atk' && ph ? 1 : 0), ly = by - open;         /* by: أعلى القاعدة، ly: أسفل الغطا */
  for (const s of SIDES) { const fy = walk && ph === 1 ? 37 : 38; p.rect(Math.round(cx + s * 10 - 2), fy - 1 + (hop < -2 ? -1 : 0), 5, 3, 'D'); p.rect(Math.round(cx + s * 10 - 2), fy - 1 + (hop < -2 ? -1 : 0), 5, 1, 'U'); }
  if (open > 0) {                                                  /* جوف الفم */
    p.rect(6, ly, 32, open + 1, 'D'); p.rect(8, ly + 1, 28, Math.max(1, open - 1), 'k');
    if (open >= 3) {
      const ey = ly + Math.min(4, open >> 1) + (open > 8 ? 1 : 0);
      for (const s of SIDES) { p.rect(Math.round(cx + s * 6 - 1), ey, 3, 2, pose === 'wind' ? 'w' : 'y'); p.put(cx + s * 6, ey + 1, 'a'); p.put(cx + s * 6 - s * 1.5, ey - 1, 'a'); }
    }
    if (open >= 5) { p.ell(cx, by - 1, 6, Math.min(3.5, open / 3), ['i', 'r', 'R']); p.line(cx, by - 3, cx, by, 'R', 1); }
  }
  p.rect(5, by, 34, 11, 'U'); p.rect(5, by, 34, 2, 'u'); p.rect(5, by + 9, 34, 2, 'D');   /* القاعدة */
  for (let x = 8; x < 38; x += 7) p.rect(x, by + 2, 1, 7, 'D');
  for (const bx of [5, 36]) { p.rect(bx, by, 3, 11, 'a'); p.rect(bx, by, 1, 11, 'y'); p.rect(bx + 2, by, 1, 11, 'O'); }
  p.rect(Math.round(cx - 2.5), by, 6, 7, 'a'); p.rect(Math.round(cx - 2.5), by, 6, 1, 'y'); p.rect(Math.round(cx - 0.5), by + 2, 2, 3, 'k'); p.put(cx - 2.5, by + 6, 'O'); p.put(cx + 2.5, by + 6, 'O');
  const lh = 9;                                                    /* الغطا: قوس فوق مستطيل */
  p.ell(cx, ly - 4, 17, lh, ['u', 'U', 'D'], 1); p.rect(5, ly - 4, 34, 4, 'U'); p.rect(5, ly - 1, 34, 1, 'D');
  for (let x = 10; x < 36; x += 7) p.line(x, ly - 10, x, ly - 2, 'D', 1);
  for (const bx of [5, 36]) { p.rect(bx, ly - 6, 3, 6, 'a'); p.rect(bx, ly - 6, 1, 6, 'y'); }
  p.rect(Math.round(cx - 2.5), ly - 12, 6, 12, 'a'); p.rect(Math.round(cx - 2.5), ly - 12, 2, 12, 'y'); p.rect(Math.round(cx + 2.5), ly - 11, 1, 11, 'O');
  for (let x = 9; x < 36; x += 4) {                                 /* الأسنان */
    if (open >= 2) { p.put(x, ly, 'w'); p.put(x + 1, ly, 'w'); p.put(x, ly + 1, open >= 4 ? 'w' : 'l'); if (open >= 6) p.put(x, ly + 2, 'l'); }
    if (open >= 3) { p.put(x + 2, by - 1, 'w'); p.put(x + 3, by - 1, 'w'); if (open >= 5) p.put(x + 2, by - 2, 'l'); }
    if (open < 2) { p.put(x, by, 'w'); p.put(x + 2, by, 'l'); }
  }
  if (pose === 'atk' && ph) for (const s of SIDES) { p.put(cx + s * 19, by - 6, 'y'); p.put(cx + s * 21, by - 2, 'a'); p.put(cx + s * 17, by - 10, 'a'); }
  p.outline('k');
  return p.rows();
}
reg('mimic', 44, 40, 22, mimic);

/* ------------------------------------------------------------------ عين الهاوية (قلب الظلام): عين طايرة بمجسّات */
function voideye(ph, pose) {
  const p = pad(44, 48), cx = 21.5, walk = pose === 'walk';
  const up = walk ? [0, -1, 0, 1][ph] : pose === 'wind' ? -2 : 1, cy = 18 + up;
  for (let i = -2; i <= 2; i++) {                                    /* المجسّات */
    const len = 16 - Math.abs(i) * 2 + (pose === 'wind' ? -4 : 0);
    let px = cx + i * 5.5, py = cy + 11;
    for (let k = 0; k < len; k++) {
      const sway = Math.sin(ph * 1.57 + i * 1.3 + k * 0.45) * (0.4 + k * 0.14) + (pose === 'atk' ? i * k * 0.07 : 0);
      const x = px + sway, y = py + k;
      p.put(x, y, 'R'); p.put(x + 1, y, k < len - 3 ? 'r' : 'R'); if (k < len - 5) p.put(x - 1, y, 'D');
      if (k % 4 === 1) p.put(x + 1, y, 'i');
    }
  }
  for (const [dx, hh] of [[0, 7], [-8, 5], [8, 5], [-14, 3], [14, 3]]) p.tri(cx + dx - 2.5, cy - 12 + Math.abs(dx) * 0.35, cx + dx + 2.5, cy - 12 + Math.abs(dx) * 0.35, cx + dx * 1.15, cy - 13 - hh + Math.abs(dx) * 0.35, 'D');
  p.ell(cx, cy, 15.5, 14.5, ['i', 'r', 'R']);
  p.ell(cx, cy + 0.5, 11.5, 10.5, ['w', 'l', 'g']);
  for (const s of SIDES) { p.put(cx + s * 9, cy + 3, 'i'); p.put(cx + s * 8, cy + 4, 'i'); p.put(cx + s * 9.5, cy - 2, 'i'); p.put(cx + s * 7, cy + 6, 'r'); }
  const iris = pose === 'atk' ? ['w', 'y', 'a'] : pose === 'wind' ? ['y', 'a', 'o'] : ['y', 'a', 'o'];
  const ir = pose === 'atk' ? 7 : 6;
  p.ell(cx, cy + 0.5, ir, ir, iris);
  p.ell(cx, cy + 0.5, ir - 1.6, ir - 1.6, pose === 'atk' ? ['y', 'y', 'a'] : ['a', 'o', 'O']);
  if (pose === 'atk') p.ell(cx, cy + 0.5, 3.4 + ph * 0.6, 3.4 + ph * 0.6, 'k');
  else p.ell(cx, cy + 0.5, pose === 'wind' ? 0.9 : 1.6, pose === 'wind' ? 5 : 4.4, 'k');
  p.put(cx - 3, cy - 3, 'w'); p.put(cx - 4, cy - 2, 'w'); p.put(cx - 3, cy - 2, 'w');
  if (pose === 'wind') for (const s of SIDES) { p.put(cx + s * 3, cy + 0.5, 'w'); p.put(cx + s * 4, cy - 1 + ph, 'w'); }
  p.outline('k');
  return p.rows();
}
reg('voideye', 44, 48, 22, voideye);

/* ------------------------------------------------------------------ وحوش الأعماق */
function spider(ph, pose) {
  const p = pad(18, 13), cx = 8.5, up = pose === 'wind' ? -1 : 0;
  for (const s of SIDES) for (let i = 0; i < 3; i++) {
    const lift = pose === 'walk' && ((ph + i + (s > 0 ? 1 : 0)) & 1) ? 1 : 0, rear = pose === 'wind' && i === 2;
    const kx = cx + s * (4 + i * 1.6), ky = (rear ? 1 : 4 - i) + up - lift, fx = cx + s * (5 + i * 1.7), fy = rear ? 0 : 11 - lift;
    p.line(cx + s * 2, 7 + up, kx, ky, 'q', 1); p.line(kx, ky, fx, fy, 'U', 1);
  }
  p.ell(cx, 5 + up, 4, 3.4, SP_BODY); p.put(cx, 4 + up, 'r'); p.put(cx, 5 + up, 'R');
  p.ell(cx, 8.6 + up, 2.6, 2, SP_BODY);
  for (const s of SIDES) { p.put(cx + s * 1, 8 + up, 'h'); p.put(cx + s * 1, 10 + up + (pose === 'atk' ? 1 : 0), 'w'); }
  p.outline('k');
  return p.rows();
}
def('spider_walk', { w: 18, h: 13, ax: 9, frames: [0, 1, 2, 3].map(i => spider(i, 'walk')) });
def('spider_wind', { w: 18, h: 13, ax: 9, frames: [spider(0, 'wind')] });
def('spider_atk', { w: 18, h: 13, ax: 9, frames: [spider(0, 'atk')] });
/* الطيف: نفس شكل شعلة الجنّي بألوان الهاوية. حارس الكنز: نفس شكل المومياء ذهبي */
for (const st of ['walk', 'wind', 'atk']) {
  derive('shade_' + st, 'wisp_' + st, { c: 'p', B: 'D', b: 'P', w: 'i', n: 'k' });
  derive('guard_' + st, 'mummy_' + st, { x: 'a', q: 'O', e: 'c' });
}
/* مقذوفات جديدة: شظية جليد وعملة ذهب */
derive('p_ice', 'p_curse', { p: 'c', P: 'b', i: 'w' });
derive('p_coin', 'p_rock', { s: 'a', g: 'y', d: 'O', l: 'w' });
/* ------------------------------------------------------------------ الباسل (البطل الخامس): خوذة بقرون، لحية حمراء، فاس بيدين */
const BR = `
................
...k.......k....
...kxk...kxk....
....kxkkkxk.kkk.
....kgggggkkUlwk
...kgggggsskUllk
...k1111122kUlgk
...kSSnSSnSkUkk.
...kSoooooSkUk..
..kkOoooooOkUk..
.kSSkOoooOkSUSk.
.kSqkuOooOukUkk.
.kSSk11OO11kUk..
..kkku2222ukUk..
....kUUkkUUkkk..
....kddk.kddk...
....kddk.kddk...
.....kk...kk....`.trim().split('\n');
const BLANK = '................';
/* تنفّس: الجسم ينزل بكسل والرجلين تقصر */
const BR2 = [BLANK, BLANK].concat(BR.slice(1, 14), [BR[14], BR[16], BR[17]]);
const legs = (base, l) => base.slice(0, 14).concat(l);
const STEP_A = ['....kUUkkUUkkk..', '...kddk..kddk...', '..kddk....kddk..', '..kkk......kkk..'];
const STEP_B = ['....kUUkkUUkkk..', '....kddkkddk....', '.....kddddk.....', '......kkkk......'];
def('brave_idle', { w: 16, h: 18, ax: 7, frames: [BR, BR2] });
def('brave_walk', { w: 16, h: 18, ax: 7, frames: [legs(BR, STEP_A), BR2, legs(BR, STEP_B), BR2] });
def('brave_atk', { w: 16, h: 18, ax: 7, frames: [`
............kkk.
...k.......kUlwk
...kxk...kxkUllk
....kxkkkxk.Ukk.
....kgggggkkUk..
...kgggggsskSk..
...k1111122kSk..
...kSSnSSnSkSk..
...kSoooooSkk...
..kkOoooooOk....
.kSSkOoooOk.....
.kSqkuOooOuk....
.kSSk11OO11k....
..kkku2222uk....
....kUUkkUUk....
....kddk.kddk...
....kddk.kddk...
.....kk...kk....`, `
................
...k.......k....
...kxk...kxk....
....kxkkkxk.....
....kgggggk.....
...kgggggssk....
...k1111122k....
...kSSnSSnSk.kk.
...kSoooooSkklwk
..kkOoooooOkUllk
.kSSkOoooOkSSUlk
.kSqkuOooOukkklk
.kSSk11OO11k.kk.
..kkku2222uk....
....kUUkkUUk....
...kddk..kddk...
..kddk....kddk..
..kkk......kkk..`] });
def('ic_pts', { w: 16, h: 16, frames: [`
................
.......kk.......
......kyyk......
......kyyk......
.....kywyak.....
.kkkkkywyakkkkk.
.kyyyyywyyyaaak.
..kyywyyyyyaak..
...kyyyyyyaak...
....kyyyyyak....
....kyyyyaak....
...kyyyaayaOk...
...kyyakkaaOk...
..kyakk..kkaOk..
..kkk......kkk..
................`] });
def('brave_down', { w: 16, h: 12, frames: [`
................
..........k..k..
.........kxkkxk.
........kkgggggk
...kkkkkkgggggsk
..kSSuuuk111122k
..kSquuOkSnSSnSk
.kkSSuuOooooooSk
kddkk1OOoooooOk.
kddkU2kkkOOOkk..
.kkkkUUUUkkk....
....kkkkk.......`] });

/* ------------------------------------------------------------------ أشكال الأبطال: نفس الرسمة بألوان ثانية (الأسماء: knight_s1_idle ...) */
const SK = (SRD.Data && SRD.Data.skins) || {};
for (const hero in SK) SK[hero].forEach((sk, i) => { for (const st of ['idle', 'walk', 'atk', 'down']) derive(hero + '_s' + (i + 1) + '_' + st, hero + '_' + st, sk.map); });
})();
