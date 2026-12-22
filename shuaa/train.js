'use strict';
/* شعاع: التدريب لحالك.
   درونات وهمية تحوم حولك بالـ360 درجة. حساس الجوال (الجيروسكوب) يعرف وين توجّه الكاميرا،
   فالدرون يثبت مكانه بالغرفة وأنت تلف عليه. بالكمبيوتر تسحب الشاشة بدل الحساس.
   الدرون يشحن شعاعه ويضربك، فاقضِ عليه قبل لا يطلق. */
(() => {
const SH = (globalThis.SH = globalThis.SH || {});
const D2R = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dirOf = (yaw, pitch) => [Math.cos(pitch) * Math.sin(yaw), Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch)];
const rnd = (a, b) => a + Math.random() * (b - a);

/* ------------------------------------------------------------ اتجاه الجوال */
const O = {
  mode: 'drag', yaw: 0, pitch: 0, tgt: null, f: [0, 1, 0], r: [1, 0, 0], u: [0, 0, 1], got: 0, listening: false,
  async enable() {
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') { const s = await D.requestPermission(); if (s !== 'granted') return false; }
    } catch (e) { return false; }
    if (!O.listening) { window.addEventListener('deviceorientation', O.onDev, true); O.listening = true; }
    return true;
  },
  onDev(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    const a = e.alpha * D2R, b = e.beta * D2R, g = e.gamma * D2R;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    const R = [
      [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg],
      [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg],
      [-cb * sg, sb, cb * cg]
    ];
    const th = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * D2R;
    const mul = v => [R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]];
    O.tgt = { f: mul([0, 0, -1]), r: mul([Math.cos(th), -Math.sin(th), 0]), u: mul([Math.sin(th), Math.cos(th), 0]) };
    O.got++;
    if (O.got > 2) O.mode = 'sensor';
  },
  drag(dx, dy, F) {
    if (O.mode !== 'drag') return;
    O.yaw -= dx / F; O.pitch = clamp(O.pitch + dy / F, -1.2, 1.2);
  },
  update(dt) {
    if (O.mode === 'sensor' && O.tgt) {
      const k = 1 - Math.exp(-dt * 30);
      const mix = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      let f = norm(mix(O.f, O.tgt.f)), r = mix(O.r, O.tgt.r);
      r = norm([r[0] - f[0] * dot(r, f), r[1] - f[1] * dot(r, f), r[2] - f[2] * dot(r, f)]);
      O.f = f; O.r = r; O.u = cross(r, f);
    } else {
      O.f = dirOf(O.yaw, O.pitch); O.r = [Math.cos(O.yaw), -Math.sin(O.yaw), 0]; O.u = cross(O.r, O.f);
    }
  },
  heading() { return Math.atan2(O.f[0], O.f[1]); },
  elevation() { return Math.asin(clamp(O.f[2], -1, 1)); },
  /* من اتجاه بالعالم لنقطة بالشاشة */
  project(d, W, H, F) {
    const z = dot(d, O.f); const x = dot(d, O.r), y = dot(d, O.u);
    return { x: W / 2 + (F * x) / Math.max(z, 1e-3), y: H / 2 - (F * y) / Math.max(z, 1e-3), z, ax: x, ay: y };
  }
};

/* ------------------------------------------------------------ الدرونات */
const KINDS = {
  scout: { hp: 40, size: 0.46, speed: 14, col: '#2de2e6', pts: 100, dmg: 10, name: 'كشّاف' },
  dart: { hp: 18, size: 0.32, speed: 34, col: '#ffd23f', pts: 150, dmg: 7, name: 'سهم' },
  tank: { hp: 130, size: 0.72, speed: 7, col: '#b26bff', pts: 300, dmg: 20, name: 'دبّابة' }
};
const T = {
  on: false, wave: 0, score: 0, combo: 1, comboT: 0, drones: [], hp: 100, kills: 0, shots: 0, hits: 0, over: false,
  waveT: 0, banner: '', bannerT: 0, stunUntil: 0, nextId: 1, t: 0,
  start() {
    Object.assign(T, { on: true, wave: 0, score: 0, combo: 1, comboT: 0, drones: [], hp: 100, kills: 0, shots: 0, hits: 0, over: false, waveT: 1.2, t: 0, stunUntil: 0 });
    O.update(0);
  },
  stop() { T.on = false; T.drones = []; },
  spawnWave() {
    T.wave++;
    const n = 2 + T.wave, h = O.heading();
    const spread = T.wave === 1 ? 50 : T.wave === 2 ? 110 : 180;
    for (let i = 0; i < n; i++) {
      const kind = T.wave >= 3 && i % 4 === 3 ? 'tank' : T.wave >= 2 && i % 3 === 1 ? 'dart' : 'scout';
      const K = KINDS[kind];
      T.drones.push({
        id: T.nextId++, kind, K, hp: K.hp * (1 + T.wave * 0.06), max: K.hp * (1 + T.wave * 0.06),
        yaw: h + rnd(-spread, spread) * D2R, pitch: rnd(-6, 28) * D2R, dist: rnd(7, 13),
        vy: (Math.random() < 0.5 ? -1 : 1) * K.speed * rnd(0.6, 1.2) * (1 + T.wave * 0.05) * D2R,
        ph: rnd(0, 6.28), atk: rnd(4.5, 8) - Math.min(2.5, T.wave * 0.25) + i * 0.6, charge: 0, flash: 0, born: T.t, dead: false
      });
    }
    T.banner = 'الموجة ' + T.wave; T.bannerT = 2;
    SH.Sfx.play('drone');
  },
  update(dt, fx) {
    if (!T.on || T.over) return;
    T.t += dt;
    if (T.comboT > 0) { T.comboT -= dt; if (T.comboT <= 0) T.combo = 1; }
    if (T.bannerT > 0) T.bannerT -= dt;
    if (!T.drones.length) {
      T.waveT -= dt;
      if (T.waveT <= 0) { if (T.wave > 0) T.hp = Math.min(100, T.hp + 30); T.spawnWave(); }
      return;
    }
    const stunned = T.t < T.stunUntil;
    for (const d of T.drones) {
      d.flash = Math.max(0, d.flash - dt * 4);
      if (stunned && d.stun) continue;
      d.yaw += d.vy * dt;
      d.ph += dt * 1.3;
      d.pitch = clamp(d.pitch + Math.sin(d.ph) * 0.12 * dt, -10 * D2R, 40 * D2R);
      if (Math.random() < dt * 0.25) d.vy *= -1;
      d.dist = Math.max(5, d.dist - dt * 0.15);
      if (d.charge > 0) {
        d.charge += dt;
        if (d.charge >= 1.4) { d.charge = 0; d.atk = rnd(4.5, 7.5) - Math.min(2.5, T.wave * 0.25); fx.droneShot(d); }
      } else {
        d.atk -= dt;
        if (d.atk <= 0) { d.charge = 0.001; SH.Sfx.play('charge'); }
      }
    }
  },
  dir(d) { return dirOf(d.yaw, d.pitch); },
  /* الطلقة: يرجّع الدرون اللي انصاب ووين */
  pick(W, H, F, x, y, tol) {
    let best = null, bd = Infinity;
    for (const d of T.drones) {
      const p = O.project(T.dir(d), W, H, F);
      if (p.z <= 0.1) continue;
      const r = (F * d.K.size) / d.dist;
      const dd = Math.hypot(p.x - x, p.y - y);
      if (dd <= r + tol && dd < bd) { bd = dd; best = { d, p, r, crit: dd <= r * 0.42 }; }
    }
    return best;
  },
  damage(d, n) {
    if (d.dead) return false;
    d.hp -= n; d.flash = 1;
    if (d.hp <= 0) {
      d.dead = true; T.kills++;
      T.score += Math.round(d.K.pts * T.combo);
      T.combo = Math.min(5, T.combo + 0.5); T.comboT = 4;
      T.drones = T.drones.filter(x => x !== d);
      if (!T.drones.length) { T.waveT = 2.5; T.banner = 'نظّفت الموجة ' + T.wave + '!'; T.bannerT = 2; }
      return true;
    }
    return false;
  },
  hurt(n) {
    T.hp = Math.max(0, T.hp - n);
    if (T.hp <= 0) T.over = true;
  }
};

SH.Orient = O;
SH.Train = T;
SH.Train.KINDS = KINDS;
SH.Train.dirOf = dirOf;
})();
