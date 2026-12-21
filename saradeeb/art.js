'use strict';
/* سراديب: محرك رسم البكسل.
   • كل الرسومات مكتوبة بالكود كشبكات حروف، وكل حرف لون من لوحة ألوان وحدة (٣٢ لون) عشان اللعبة كلها تطلع بنفس الروح.
   • الحرفين 1 و 2 هم لون اللاعب (فاتح وغامق) ويتغيرون حسب خانته بالغرفة.
   • الملفات art-chars.js و art-world.js تسجّل الرسومات بـ Art.def، وباقي اللعبة ترسمها بـ Art.draw.

   Art.def(name, {w, h, ax, ay, frames})
     frames: array of frames. A frame is either an array of h strings or one template string with h lines.
             Every line has exactly w characters: a palette key, or '.' for transparent.
     ax, ay: anchor inside the sprite (default: bottom-centre for h>w/2 things → ax=w/2, ay=h).
   Art.draw(ctx, name, frame, x, y, opts)   // x,y = where the anchor lands (rounded to whole pixels)
     opts: {flip, slot (0..3), flash (all white), outline:'#hex', alpha, rot (radians, around anchor), scale}
   Art.get(name) → {w,h,n,ax,ay} | null     Art.has(name)     Art.names()
   Art.canvas(name, frame, {slot, scale, flip, outline}) → a new <canvas> (for DOM: icons, portraits)
   Art.url(name, frame, opts) → cached data URL of the same
*/
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const PAL = {
  k: '#181425', n: '#262b44', d: '#3a4466', s: '#5a6988', g: '#8b9bb4', l: '#c0cbdc', w: '#ffffff',
  r: '#e43b44', R: '#a22633', h: '#ff0044', o: '#f77622', O: '#be4a2f', a: '#feae34', y: '#fee761',
  e: '#63c74d', E: '#3e8948', f: '#265c42', t: '#193c3e', b: '#0099db', B: '#124e89', c: '#2ce8f5',
  p: '#b55088', P: '#68386c', i: '#f6757a', m: '#d77643', u: '#b86f50', U: '#733e39', D: '#3e2731',
  x: '#ead4aa', z: '#e4a672', S: '#e8b796', q: '#c28569'
};
/* لون كل خانة: أزرق، أحمر، أخضر، أصفر */
const SLOT = [['#0099db', '#124e89'], ['#e43b44', '#a22633'], ['#63c74d', '#265c42'], ['#feae34', '#be4a2f']];
const SLOT_NAME = ['الأزرق', 'الأحمر', 'الأخضر', 'الأصفر'];

const defs = new Map(), strips = new Map(), urls = new Map(), warned = new Set();
const errors = [];
const PAD = 1; // every cell has a 1px empty border so outlines fit

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function hex(s) { const v = parseInt(s.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }

function def(name, o) {
  const w = o.w | 0, h = o.h | 0;
  if (!(w > 0 && h > 0) || !Array.isArray(o.frames) || !o.frames.length) { errors.push(name + ': bad definition'); return; }
  const frames = o.frames.map((f, fi) => {
    let rows = typeof f === 'string' ? f.split('\n').map(r => r.trim()).filter(r => r.length) : f.slice();
    if (rows.length !== h) errors.push(`${name} frame ${fi}: ${rows.length} rows, expected ${h}`);
    rows = rows.slice(0, h); while (rows.length < h) rows.push('.'.repeat(w));
    return rows.map((r, ri) => {
      if (r.length !== w) errors.push(`${name} frame ${fi} row ${ri}: ${r.length} chars, expected ${w}`);
      for (const ch of r) if (ch !== '.' && ch !== '1' && ch !== '2' && !PAL[ch]) { errors.push(`${name} frame ${fi} row ${ri}: unknown colour '${ch}'`); break; }
      return r.length >= w ? r.slice(0, w) : r + '.'.repeat(w - r.length);
    });
  });
  defs.set(name, { w, h, n: frames.length, ax: o.ax == null ? w >> 1 : o.ax, ay: o.ay == null ? h : o.ay, frames });
  for (const k of [...strips.keys()]) if (k.startsWith(name + '|')) strips.delete(k);
  for (const k of [...urls.keys()]) if (k.startsWith(name + '|')) urls.delete(k);
}

/* شريط فيه كل إطارات الرسمة جنب بعض، ونسخة لكل شكل (لون الخانة، وميض، حدود، مقلوب) */
function strip(name, slot, flash, outline, flip) {
  const key = `${name}|${slot}|${flash ? 1 : 0}|${outline || ''}|${flip ? 1 : 0}`;
  let c = strips.get(key); if (c) return c;
  const s = defs.get(name), cw = s.w + PAD * 2, ch = s.h + PAD * 2;
  c = mk(cw * s.n, ch);
  const g = c.getContext('2d'), img = g.createImageData(c.width, c.height), px = img.data;
  const sc = SLOT[slot == null ? 0 : slot & 3], c1 = hex(sc[0]), c2 = hex(sc[1]), oc = outline ? hex(outline) : null;
  const rgb = {}; for (const k in PAL) rgb[k] = hex(PAL[k]);
  const put = (x, y, col) => { const i = (y * c.width + x) * 4; px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255; };
  const W = [255, 255, 255];
  for (let f = 0; f < s.n; f++) {
    const rows = s.frames[f], ox = f * cw + PAD;
    const at = (x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && rows[y][flip ? s.w - 1 - x : x] !== '.';
    for (let y = -1; y <= s.h; y++) for (let x = -1; x <= s.w; x++) {
      if (at(x, y)) {
        const k = rows[y][flip ? s.w - 1 - x : x];
        put(ox + x, PAD + y, flash ? W : k === '1' ? c1 : k === '2' ? c2 : rgb[k] || [255, 0, 255]);
      } else if (oc && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) put(ox + x, PAD + y, oc);
    }
  }
  g.putImageData(img, 0, 0);
  strips.set(key, c); return c;
}

/* رسمة جديدة من رسمة موجودة بتبديل الألوان (map: حرف → حرف)، للطوابق والوحوش اللي تتشارك نفس الشكل */
function derive(name, src, map) {
  const s = defs.get(src); if (!s) { errors.push(name + ': no source ' + src); return; }
  def(name, { w: s.w, h: s.h, ax: s.ax, ay: s.ay, frames: s.frames.map(rows => rows.map(r => r.replace(/./g, ch => map[ch] || ch))) });
}
/* إطار كامل من نصه اليسار: كل سطر ينعكس على اليمين (للرسمات المتناظرة اللي تواجه اللاعب) */
function mirror(half) {
  const rows = typeof half === 'string' ? half.split('\n').map(r => r.trim()).filter(r => r.length) : half;
  return rows.map(r => r + r.split('').reverse().join(''));
}

function missing(ctx, name, x, y) {
  if (!warned.has(name)) { warned.add(name); console.warn('Art: missing sprite ' + name); }
  ctx.fillStyle = '#ff00ff'; ctx.fillRect(Math.round(x) - 4, Math.round(y) - 8, 8, 8);
}

function draw(ctx, name, frame, x, y, o) {
  const s = defs.get(name); if (!s) { missing(ctx, name, x, y); return; }
  o = o || EMPTY;
  const f = ((frame | 0) % s.n + s.n) % s.n, cw = s.w + PAD * 2, ch = s.h + PAD * 2;
  const img = strip(name, o.slot == null ? 0 : o.slot, o.flash, o.outline, o.flip);
  const ax = (o.flip ? s.w - s.ax : s.ax) + PAD, ay = s.ay + PAD;
  const a = o.alpha; if (a != null && a < 1) ctx.globalAlpha = a < 0 ? 0 : a;
  if (o.rot || (o.scale && o.scale !== 1)) {
    const k = o.scale || 1;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (o.rot) ctx.rotate(o.rot); if (k !== 1) ctx.scale(k, k);
    ctx.drawImage(img, f * cw, 0, cw, ch, -ax, -ay, cw, ch); ctx.restore();
  } else ctx.drawImage(img, f * cw, 0, cw, ch, Math.round(x) - ax, Math.round(y) - ay, cw, ch);
  if (a != null && a < 1) ctx.globalAlpha = 1;
}
const EMPTY = {};

function canvas(name, frame, o) {
  o = o || EMPTY;
  const s = defs.get(name), k = Math.max(1, o.scale | 0 || 1);
  if (!s) { const c = mk(8 * k, 8 * k); const g = c.getContext('2d'); g.fillStyle = '#ff00ff'; g.fillRect(0, 0, c.width, c.height); return c; }
  const f = ((frame | 0) % s.n + s.n) % s.n, cw = s.w + PAD * 2, ch = s.h + PAD * 2, pad = o.outline ? 0 : PAD;
  const img = strip(name, o.slot == null ? 0 : o.slot, o.flash, o.outline, o.flip);
  const c = mk((cw - pad * 2) * k, (ch - pad * 2) * k), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, f * cw + pad, pad, cw - pad * 2, ch - pad * 2, 0, 0, c.width, c.height);
  return c;
}
function url(name, frame, o) {
  o = o || EMPTY;
  const key = `${name}|${frame | 0}|${o.slot == null ? 0 : o.slot}|${o.scale || 1}|${o.flip ? 1 : 0}|${o.outline || ''}|${o.flash ? 1 : 0}`;
  let u = urls.get(key); if (!u) { u = canvas(name, frame, o).toDataURL(); urls.set(key, u); }
  return u;
}

SRD.Art = {
  PAL, SLOT, SLOT_NAME, errors, def, derive, mirror, draw, canvas, url,
  get: n => { const s = defs.get(n); return s ? { w: s.w, h: s.h, n: s.n, ax: s.ax, ay: s.ay } : null; },
  has: n => defs.has(n), names: () => [...defs.keys()]
};
})();
