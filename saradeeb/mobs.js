'use strict';
/* سراديب: عقل الوحوش والزعماء (يشتغل عند الهوست بس).
   كل هجمة تنبني من البدائيات الأربع (arc / circle / line / proj) + hazard + summon، وكلها تطلع عن طريق
   واجهة الهوست hx اللي يعطيها sim.js:

     hx.sim, hx.rnd(), hx.targets [{slot,x,y}], hx.rush, hx.hold, hx.n, hx.active
     hx.attack(m, shape, x, y, windup, dmg, a, b, c, d) → t1     shape: 0 arc(dir,range,half) · 1 circle(r)
                                                                  · 2 line(dir,len,w,dur) · 3 دائرة غير مؤذية (r)
     hx.shoot(m, kind, x, y, t0, r, life, dmg, speed, off, angles[])
     hx.hazard(kind, x, y, r, t0, t1, dmg, tick)
     hx.spawn(type, x, y, {summon}) → m | null       hx.kill(m, slot)       hx.damage(m, dmg)
     hx.field(slot) → Uint16Array      hx.fx(obj)

   الحقول اللي يملكها هذا الملف على الوحش: cd, tgt, tgtT, think, direct, gx, gy, los, losT, t1, act, lane,
   blinkCd, bt[], gcd, ringT, stream, rain, enr, tele, strafe. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const W = SRD.World, D = SRD.Data;
const HR = 5, TS = 16, UNREACH = 0xFFFF;

function setSt(m, st) { m.st = st; m.stT = 0; }
function spd(m) {
  let s = m.speed;
  if (m.slowT > 0) s *= m.boss ? 0.9 : 0.7;
  if (m.hasteT > 0) s *= m.hasteMul || 1.35;
  if (m.enr) s *= m.enr.speed;
  return s;
}

/* ---------------------------------------------------------------- الهدف */
function target(hx, m, dt) {
  const ts = hx.targets, n = ts.length;
  if (!n) return null;
  m.tgtT -= dt;
  let cur = null;
  for (let i = 0; i < n; i++) if (ts[i].slot === m.tgt) { cur = ts[i]; break; }
  if (cur && m.tgtT > 0) return cur;
  m.tgtT = 0.6 + (m.id % 5) * 0.08;
  let best = null, bd = 1e12;
  for (let i = 0; i < n; i++) {
    const dx = ts[i].x - m.x, dy = ts[i].y - m.y, q = dx * dx + dy * dy;
    if (q < bd) { bd = q; best = ts[i]; }
  }
  if (cur && cur !== best) {
    const dx = cur.x - m.x, dy = cur.y - m.y;
    if (bd > (dx * dx + dy * dy) * 0.64) best = cur; /* لا تبدّل إلا إذا الثاني أقرب بوضوح */
  }
  m.tgt = best.slot;
  return best;
}

/* ---------------------------------------------------------------- الحركة */
function pathStep(hx, m, t) {
  const map = hx.sim.map, f = hx.field(t.slot), w = map.w, h = map.h;
  const tx = Math.floor(m.x / TS), ty = Math.floor(m.y / TS);
  if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) { m.gx = t.x; m.gy = t.y; return; }
  let best = f[ty * w + tx], bx = tx, by = ty;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const v = f[(ty + dy) * w + tx + dx];
    if (v >= best) continue;
    if (dx && dy && (f[ty * w + tx + dx] === UNREACH || f[(ty + dy) * w + tx] === UNREACH)) continue;
    best = v; bx = tx + dx; by = ty + dy;
  }
  if (best === UNREACH) { m.gx = t.x; m.gy = t.y; return; }
  m.gx = bx * TS + 8; m.gy = by * TS + 8;
}
function steer(hx, m, t, dt, speed) {
  const map = hx.sim.map;
  let dx = t.x - m.x, dy = t.y - m.y;
  /* الطيّار يطير مباشرة إلا إذا قدامه جدار، وقتها يمشي على حقل المسافات مثل الباقين */
  m.think -= dt;
  if (m.think <= 0) {
    m.think = 0.14 + (m.id % 4) * 0.01;
    m.direct = m.fly ? W.rayT(map, m.x, m.y, t.x, t.y, 2) > 1 : W.walkLos(map, m.x, m.y, t.x, t.y);
    if (!m.direct) pathStep(hx, m, t);
  }
  if (!m.direct) {
    dx = m.gx - m.x; dy = m.gy - m.y;
    if (dx * dx + dy * dy < 9) { pathStep(hx, m, t); dx = m.gx - m.x; dy = m.gy - m.y; }
  }
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.01) return;
  const k = speed * dt / d;
  W.moveCircle(map, m, dx * k, dy * k, m.cr, m.fly);
}
function moveDir(hx, m, ang, dist) {
  W.moveCircle(hx.sim.map, m, Math.cos(ang) * dist, Math.sin(ang) * dist, m.cr, m.fly);
}
/* أطول مسار مستقيم فاضي للاندفاع */
function laneLen(map, x, y, dir, len, r, fly) {
  const c = Math.cos(dir), s = Math.sin(dir), mode = fly ? 2 : 1;
  let l = 0;
  for (let k = 4; k <= len; k += 4) {
    if (!W.free(map, x + c * k, y + s * k, r * 0.8, mode)) break;
    l = k;
  }
  return l;
}
function seesShot(hx, m, t, dt) {
  m.losT -= dt;
  if (m.losT <= 0) { m.losT = 0.2; m.los = W.los(hx.sim.map, m.x, m.y, t.x, t.y); }
  return m.los;
}

/* ---------------------------------------------------------------- بدء الهجمات */
function windTo(m, t1, act) { setSt(m, 'wind'); m.t1 = t1; m.act = act; m.kx = 0; m.ky = 0; }
function faceTo(m, x) { if (Math.abs(x - m.x) > 0.5) m.face = x < m.x ? -1 : 1; }

function atkArc(hx, m, t, a, dmg) {
  const dir = Math.atan2(t.y - m.y, t.x - m.x);
  faceTo(m, t.x);
  windTo(m, hx.attack(m, 0, m.x, m.y, a.windup, dmg, dir, a.range, a.half), 'hit');
}
function atkCircle(hx, m, a, dmg) {
  windTo(m, hx.attack(m, 1, m.x, m.y, a.windup, dmg, a.r), 'hit');
}
function atkLine(hx, m, t, a, dmg, maxLen) {
  const dir = Math.atan2(t.y - m.y, t.x - m.x);
  const len = laneLen(hx.sim.map, m.x, m.y, dir, maxLen, m.cr, m.fly);
  if (len < 16) return false;
  faceTo(m, t.x);
  const t1 = hx.attack(m, 2, m.x, m.y, a.windup, dmg, dir, len, a.w, a.dur);
  windTo(m, t1, 'line');
  m.lane = { x: m.x, y: m.y, c: Math.cos(dir), s: Math.sin(dir), len, dur: a.dur, t1 };
  return true;
}
function atkProj(hx, m, t, a, dmg) {
  const dir = Math.atan2(t.y - m.y, t.x - m.x), n = a.n || 1, angles = [];
  for (let i = 0; i < n; i++) angles.push(dir + (i - (n - 1) / 2) * (a.spread || 0));
  const dx = t.x - m.x, dy = t.y - m.y;
  faceTo(m, t.x);
  /* خط التصويب: تحذير بدون ضرر، والمقذوف نفسه ينطلق عند t1 */
  const t1 = hx.attack(m, 2, m.x, m.y, a.windup, 0, dir, Math.min(a.range || 200, Math.sqrt(dx * dx + dy * dy) + 24), 3, 0);
  hx.shoot(m, a.proj, m.x, m.y, t1, a.r, a.life, dmg, a.speed, m.r, angles);
  windTo(m, t1, 'hit');
}
function startAttack(hx, m, t, a, dmg) {
  if (a.kind === 'arc') atkArc(hx, m, t, a, dmg);
  else if (a.kind === 'circle') atkCircle(hx, m, a, dmg);
  else if (a.kind === 'line') return atkLine(hx, m, t, a, dmg, a.len);
  else atkProj(hx, m, t, a, dmg);
  return true;
}

/* لحظة الضربة عند الهوست: الأبطال يفحصون نفسهم، وهنا بس اللي يخص الوحوش */
function strike(hx, m) {
  const a = m.d.attack, act = m.act;
  m.cd = (a ? a.cd : 1) * (m.enr ? m.enr.cd : 1);
  if (act === 'line') { setSt(m, 'atk'); return; }
  if (act === 'boom') {
    const ms = hx.sim.monsters, r = a.r;
    for (let i = ms.length - 1; i >= 0; i--) {
      const o = ms[i];
      if (o === m || o.st === 'spawn' || o.boss) continue;
      const dx = o.x - m.x, dy = o.y - m.y, rr = r + o.r;
      if (dx * dx + dy * dy <= rr * rr) hx.damage(o, a.mobDmg * m.dmgMul);
    }
    hx.fx({ type: 'explode', x: m.x, y: m.y, r });
    hx.kill(m, -1);
    return;
  }
  if (act === 'heal') {
    const ms = hx.sim.monsters;
    for (let i = 0; i < ms.length; i++) {
      const o = ms[i];
      if (o === m || o.boss || o.d.ai === 'none' || o.st === 'spawn') continue;
      const dx = o.x - m.x, dy = o.y - m.y;
      if (dx * dx + dy * dy > a.r * a.r) continue;
      o.hp = Math.min(o.maxHp, o.hp + a.heal * o.maxHp);
      o.hasteT = a.hasteDur; o.hasteMul = a.haste;
    }
  } else if (act === 'tele' && m.tele) {
    m.x = m.tele.x; m.y = m.tele.y; m.px = m.x; m.py = m.y; m.tele = null; m.think = 0;
  }
  setSt(m, 'atk');
}

/* ---------------------------------------------------------------- أنواع العقول */
const AI = {
  melee(hx, m, dt, t, can) {
    const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= a.trig && m.cd <= 0 && can) { startAttack(hx, m, t, a, m.dmg); return; }
    if (d > m.r + HR + 1) steer(hx, m, t, dt, spd(m));
    faceTo(m, t.x);
  },
  ranged(hx, m, dt, t, can) {
    const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    const rush = hx.rush, kmin = rush ? 0 : a.keepMin, kmax = rush ? 32 : a.keepMax;
    const los = seesShot(hx, m, t, dt);
    faceTo(m, t.x);
    if (a.blink) {
      m.blinkCd -= dt;
      if (!rush && d < a.blink && m.blinkCd <= 0) { blink(hx, m, t, a); return; }
    }
    if (m.cd <= 0 && los && d <= a.range && can) { startAttack(hx, m, t, a, m.dmg); return; }
    const s = spd(m);
    /* بدون خط رمي يقرّب لين يشوف الهدف، حتى لو صار أقرب من مسافته المفضلة (وإلا يعلق يروح ويجي ورا الجدار) */
    if (!los) steer(hx, m, t, dt, s);
    else if (d < kmin) moveDir(hx, m, Math.atan2(-dy, -dx) + m.strafe * 0.5, s * dt);
    else if (d > kmax) steer(hx, m, t, dt, s);
    else moveDir(hx, m, Math.atan2(dy, dx) + m.strafe * 1.57, s * 0.4 * dt);
  },
  bat(hx, m, dt, t, can) {
    const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    faceTo(m, t.x);
    if (d <= a.trig && m.cd <= 0 && can && atkLine(hx, m, t, a, m.dmg, Math.min(a.len, d + 34))) return;
    const T = hx.sim.T;
    if (W.rayT(hx.sim.map, m.x, m.y, t.x, t.y, 2) <= 1) { steer(hx, m, t, dt, spd(m)); return; }   /* وراه جدار: يلف حوله */
    let ang = Math.atan2(dy, dx) + Math.sin(T * 2.7 + m.id * 1.7) * 0.9;
    if (m.cd > 0 && d < 46) ang += m.strafe * 2.0; /* يحوم بعد الانقضاض */
    moveDir(hx, m, ang, spd(m) * dt);
  },
  charge(hx, m, dt, t, can) {
    const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    faceTo(m, t.x);
    if (m.cd <= 0 && d <= a.trig && can && W.walkLos(hx.sim.map, m.x, m.y, t.x, t.y) && atkLine(hx, m, t, a, m.dmg, a.len)) return;
    if (d > m.r + HR + (m.cd > 0 ? 26 : 8)) steer(hx, m, t, dt, spd(m));
    else if (m.cd > 0 && d < 30) moveDir(hx, m, Math.atan2(-dy, -dx) + m.strafe, spd(m) * 0.6 * dt);
  },
  bomber(hx, m, dt, t, can) {
    const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    faceTo(m, t.x);
    if (d <= a.trig && can) { windTo(m, hx.attack(m, 1, m.x, m.y, a.windup, m.dmg, a.r), 'boom'); return; }
    steer(hx, m, t, dt, spd(m));
  },
  shaman(hx, m, dt, t, can) {
    const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
    const rush = hx.rush, kmin = rush ? 0 : a.keepMin, kmax = rush ? 30 : a.keepMax;
    faceTo(m, t.x);
    if (m.cd <= 0 && can && !rush) {
      /* يسوي الطقس بس إذا فيه وحش ينفعه */
      const ms = hx.sim.monsters;
      let any = false;
      for (let i = 0; i < ms.length && !any; i++) {
        const o = ms[i];
        if (o === m || o.boss || o.d.ai === 'none') continue;
        const ox = o.x - m.x, oy = o.y - m.y;
        if (ox * ox + oy * oy < a.r * a.r) any = true;
      }
      if (any) { windTo(m, hx.attack(m, 3, m.x, m.y, a.windup, 0, a.r), 'heal'); return; }
      m.cd = 0.5;
    }
    const s = spd(m);
    if (d < kmin) moveDir(hx, m, Math.atan2(-dy, -dx) + m.strafe * 0.6, s * dt);
    /* آخر الموجة يطلع للاعب لين ينشاف، ما يتخبى ورا زاوية */
    else if (d > kmax || (rush && !seesShot(hx, m, t, dt))) steer(hx, m, t, dt, s);
  },
  boss(hx, m, dt, t, can) { boss(hx, m, dt, t, can); },
  none() {}
};

function blink(hx, m, t, a) {
  const map = hx.sim.map;
  for (let k = 0; k < 10; k++) {
    const ang = hx.rnd() * 6.283, dist = 62 + hx.rnd() * (a.blinkMax - 68);
    const x = t.x + Math.cos(ang) * dist, y = t.y + Math.sin(ang) * dist;
    if (!W.free(map, x, y, m.r + 1, m.fly ? 2 : 1) || !W.los(map, x, y, t.x, t.y)) continue;
    m.x = x; m.y = y; m.px = x; m.py = y; m.blinkCd = a.blinkCd; m.cd = Math.max(m.cd, 0.6);
    return;
  }
  m.blinkCd = 0.5;
}

/* ---------------------------------------------------------------- الزعماء (محرك واحد، والسكربت بيانات) */
function spotNear(hx, cx, cy, dMin, dMax, r, needLos) {
  const map = hx.sim.map;
  for (let k = 0; k < 14; k++) {
    const ang = hx.rnd() * 6.283, dist = dMin + hx.rnd() * (dMax - dMin);
    const x = cx + Math.cos(ang) * dist, y = cy + Math.sin(ang) * dist;
    if (!W.free(map, x, y, r, 1)) continue;
    if (needLos && !W.los(map, x, y, cx, cy)) continue;
    return { x, y };
  }
  return null;
}
function summon(hx, m, mv) {
  const ms = hx.sim.monsters;
  if (mv.max) {
    let alive = 0;
    for (let i = 0; i < ms.length; i++) if (ms[i].summon) alive++;
    if (alive >= mv.max) return false;
  }
  let made = 0;
  const one = type => {
    const p = spotNear(hx, m.x, m.y, m.r + 20, m.r + 46, 7, false);
    if (p && hx.spawn(type, p.x, p.y, { summon: true })) made++;
  };
  const cnt = mv.count + mv.perN * hx.n;
  for (let i = 0; i < cnt; i++) one(mv.type);
  if (mv.also) for (let i = 0; i < Math.ceil(hx.n / 2); i++) one(mv.also);
  return made > 0;
}
function doOnce(hx, m, o) {
  if (o.k === 'summon') summon(hx, m, o);
  else if (o.k === 'enrage') m.enr = o;
  hx.fx({ type: 'bossphase', x: m.x, y: m.y, id: m.type });
}
function doMove(hx, m, mv, t) {
  const T = hx.sim.T, dmg = Math.round((mv.dmg || 0) * m.dmgMul);
  const dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
  switch (mv.k) {
    case 'charge':
      if (d < mv.min || !W.walkLos(hx.sim.map, m.x, m.y, t.x, t.y)) return false;
      return atkLine(hx, m, t, mv, dmg, mv.len);
    case 'ring': {
      if (T - m.ringT < 4.5) return false;
      const angles = [], a0 = hx.rnd() * 6.283, n = mv.n;
      const skip = new Uint8Array(n);
      for (let g = 0; g < (mv.gaps || 0); g++) {
        const s = (hx.rnd() * n) | 0;
        for (let k = 0; k < mv.gapW; k++) skip[(s + k) % n] = 1;
      }
      for (let i = 0; i < n; i++) if (!skip[i]) angles.push(a0 + i / n * 6.283);
      const t1 = hx.attack(m, 1, m.x, m.y, mv.windup, 0, 28);
      hx.shoot(m, mv.proj, m.x, m.y, t1, mv.r, mv.life, dmg, mv.speed, 28, angles);
      /* حلقات زيادة ورا الأولى، كل وحدة ملفوفة نص خانة عشان فتحاتها تختلف */
      for (let k = 1; k < (mv.waves || 1); k++) hx.shoot(m, mv.proj, m.x, m.y, t1 + mv.gap * k, mv.r, mv.life, dmg, mv.speed, 28, angles.map(a => a + k * 3.1416 / n));
      m.ringT = T;
      windTo(m, t1, 'cast');
      return true;
    }
    case 'spokes': {                 /* خطوط حول الزعيم، واحد منها مصوّب على البطل: خط تحذير ثم مقذوف سريع */
      const angles = [], a0 = Math.atan2(dy, dx), n = mv.n;
      let t1 = 0;
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * 6.283;
        angles.push(a);
        t1 = hx.attack(m, 2, m.x, m.y, mv.windup, 0, a, laneLen(hx.sim.map, m.x, m.y, a, mv.speed * mv.life, 2, true), 3, 0);
      }
      hx.shoot(m, mv.proj, m.x, m.y, t1, mv.r, mv.life, dmg, mv.speed, m.r, angles);
      windTo(m, t1, 'cast');
      return true;
    }
    case 'slams': {
      const ts = hx.targets;
      for (let i = 0; i < ts.length; i++) hx.attack(m, 1, ts[i].x, ts[i].y, mv.windup, dmg, mv.r);
      for (let i = 0; i < (mv.extra || 0); i++) {
        const h = ts[(hx.rnd() * ts.length) | 0], ang = hx.rnd() * 6.283, dist = 34 + hx.rnd() * 30;
        hx.attack(m, 1, h.x + Math.cos(ang) * dist, h.y + Math.sin(ang) * dist, mv.windup + 0.15, dmg, mv.r);
      }
      return true;
    }
    case 'stream': {
      const t1 = hx.attack(m, 1, m.x, m.y, mv.windup, 0, 28);
      m.stream = { mv, next: t1, end: t1 + mv.dur, ang: hx.rnd() * 6.283, dmg };
      return true;
    }
    case 'summon':
      return summon(hx, m, mv);
    case 'tele': {
      const ts = hx.targets, h = ts[(hx.rnd() * ts.length) | 0];
      const p = spotNear(hx, h.x, h.y, mv.min, mv.max, m.cr + 2, true);
      if (!p) return false;
      m.tele = p;
      windTo(m, hx.attack(m, 3, p.x, p.y, 0.5, 0, m.r + 8), 'tele');
      return true;
    }
    case 'pools': {
      const ts = hx.targets;
      for (let i = 0; i < ts.length; i++) {
        const t1 = hx.attack(m, 1, ts[i].x, ts[i].y, mv.windup, 0, mv.r);
        hx.hazard(mv.haz || 'fire', ts[i].x, ts[i].y, mv.r, t1, t1 + mv.dur, dmg, mv.tick);
      }
      for (let i = 0; i < (mv.extra || 0); i++) {          /* برك زيادة حول بطل عشوائي تسكّر عليه الطريق */
        const h = ts[(hx.rnd() * ts.length) | 0], ang = hx.rnd() * 6.283, dist = 40 + hx.rnd() * 34;
        const x = h.x + Math.cos(ang) * dist, y = h.y + Math.sin(ang) * dist;
        const t1 = hx.attack(m, 1, x, y, mv.windup + 0.2, 0, mv.r);
        hx.hazard(mv.haz || 'fire', x, y, mv.r, t1, t1 + mv.dur, dmg, mv.tick);
      }
      return true;
    }
    case 'meteors':                  /* وابل نيازك (الزعيم الأعظم): كل شوي نيزك على مكان كل بطل، وواحد جنب بطل عشوائي */
      m.rain = { mv, left: mv.n + (m.flags & 8192 ? mv.more : 0), next: T, dmg: Math.round(m.d.dmg * mv.dmgK * m.dmgMul) };
      return true;
    case 'triple':
      if (d > (mv.range || 240) || !W.los(hx.sim.map, m.x, m.y, t.x, t.y)) return false;
      atkProj(hx, m, t, mv, dmg);
      return true;
  }
  return false;
}
function boss(hx, m, dt, t, can) {
  const sc = m.d.script, T = hx.sim.T, moves = m.great ? (sc.gmoves || (sc.gmoves = sc.moves.concat([D.rules.greatMove]))) : sc.moves;
  for (let i = 0; i < sc.once.length; i++) {
    const o = sc.once[i], bit = 2 << i;
    if (!(m.flags & bit) && m.hp <= m.maxHp * o.at) { m.flags |= bit; doOnce(hx, m, o); }
  }
  if (!m.bt) { m.bt = moves.map(mv => T + (mv.first || mv.cd)); m.gcd = 0; }
  if (m.rain) {
    const s = m.rain, mv = s.mv, ts = hx.targets;
    if (s.left <= 0 || !ts.length) m.rain = null;
    else if (T >= s.next) {
      for (let i = 0; i < ts.length; i++) hx.attack(m, 1, ts[i].x, ts[i].y, mv.windup, s.dmg, mv.r);
      const h = ts[(hx.rnd() * ts.length) | 0], ang = hx.rnd() * 6.283, dist = 26 + hx.rnd() * 22;
      hx.attack(m, 1, h.x + Math.cos(ang) * dist, h.y + Math.sin(ang) * dist, mv.windup + 0.15, s.dmg, mv.r);
      s.left--; s.next = T + mv.step;
    }
  }
  if (m.stream) {
    const s = m.stream;
    if (T >= s.end) m.stream = null;
    else if (T >= s.next) {
      const mv = s.mv, angles = [];
      for (let k = 0; k < mv.arms; k++) angles.push(s.ang + k / mv.arms * 6.283);
      hx.shoot(m, mv.proj, m.x, m.y, T + 0.1, mv.r, mv.life, s.dmg, mv.speed, 28, angles);
      s.ang += mv.rot; s.next = T + mv.every;
    }
  }
  if (m.st !== 'walk') return;
  const cdMul = m.enr ? m.enr.cd : 1;
  if (can && T >= m.gcd) {
    for (let i = 0; i < moves.length; i++) {
      if (T < m.bt[i]) continue;
      const mv = moves[i];
      if (doMove(hx, m, mv, t)) { m.bt[i] = T + mv.cd * cdMul; m.gcd = T + 0.6; break; }
      m.bt[i] = T + 0.7;
    }
    if (m.st !== 'walk') return;
  }
  const a = m.d.attack, dx = t.x - m.x, dy = t.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
  faceTo(m, t.x);
  if (d <= a.trig && m.cd <= 0 && can) { startAttack(hx, m, t, a, m.dmg); return; }
  if (d > m.r + HR + 2) steer(hx, m, t, dt, spd(m));
}

/* ---------------------------------------------------------------- الواجهة */
/* تجهيز حقول العقل لوحش جديد أو وحش استلمه هوست جديد (keep = خل الأعلام) */
function init(hx, m) {
  m.cd = 0.4 + hx.rnd() * 0.5; m.tgt = -1; m.tgtT = 0; m.think = 0; m.direct = true; m.gx = m.x; m.gy = m.y;
  m.los = false; m.losT = 0; m.t1 = 0; m.act = ''; m.lane = null; m.blinkCd = 1.5; m.bt = null; m.gcd = 0;
  m.ringT = -99; m.stream = null; m.rain = null; m.enr = null; m.tele = null; m.strafe = (m.id & 1) ? 1 : -1;
  m.kx = 0; m.ky = 0;
  const sc = m.d.script;
  if (sc) for (let i = 0; i < sc.once.length; i++) if ((m.flags & (2 << i)) && sc.once[i].k === 'enrage') m.enr = sc.once[i];
  if (m.boss && (m.flags & 8192)) m.enr = D.rules.greatEnr;          /* الزعيم الأعظم بحياته الثانية */
}
/* إلغاء تجهيز ضربة (بعد توقف الهوست أو استلام هوست جديد) */
function cancel(m, rest) {
  if (m.st === 'wind' || m.st === 'atk') setSt(m, 'walk');
  m.lane = null; m.tele = null; m.stream = null; m.rain = null; m.act = '';
  if (m.cd < rest) m.cd = rest;
  if (m.bt) for (let i = 0; i < m.bt.length; i++) m.bt[i] += rest;
}
function update(hx, m, dt) {
  const T = hx.sim.T;
  m.stT += dt;
  if (m.cd > 0) m.cd -= dt;
  if (m.slowT > 0) m.slowT -= dt;
  if (m.hasteT > 0) m.hasteT -= dt;
  if (m.st === 'spawn') { if (m.stT >= m.spawnDur) setSt(m, 'walk'); return; }
  const ai = m.d.ai;
  if (ai === 'none') return;
  if (m.st === 'wind') { if (T >= m.t1) strike(hx, m); return; }
  if (m.st === 'atk') {
    const L = m.lane;
    if (L) {
      const f = Math.min(1, (T - L.t1) / L.dur);
      W.moveCircle(hx.sim.map, m, L.x + L.c * L.len * f - m.x, L.y + L.s * L.len * f - m.y, m.cr, m.fly);
      if (f >= 1) { m.lane = null; setSt(m, 'walk'); }
    } else if (m.stT >= 0.25) setSt(m, 'walk');
    if (ai !== 'boss' || m.st !== 'walk') return;
  }
  /* الدفعة (knockback) */
  if (m.kx || m.ky) {
    W.moveCircle(hx.sim.map, m, m.kx * dt, m.ky * dt, m.cr, m.fly);
    m.kx *= 0.82; m.ky *= 0.82;
    if (m.kx * m.kx + m.ky * m.ky < 16) { m.kx = 0; m.ky = 0; }
  }
  const t = target(hx, m, dt);
  if (!t) return;
  AI[ai](hx, m, dt, t, T >= hx.hold);
}

SRD.Mobs = { init, update, cancel, setSt };
})();
