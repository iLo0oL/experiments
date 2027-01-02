'use strict';
/* سراديب: المحاكاة والنسخ بين اللاعبين.
   • كل جهاز مسؤول عن بطله (حركة، ضربات، ضرر عليه، ذهب، تطويرات).
   • الهوست مسؤول عن العالم (وحوش، موجات، غنائم). solo = هوست بدون شبكة.
   • الضيف يعرض كل شي من الهوست على خط زمني متأخر Tr = T − INTERP.
   يشتغل في Node بدون تغيير: لا وقت حقيقي ولا متصفح. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const W = SRD.World, D = SRD.Data, R = D.rules, Mobs = SRD.Mobs;
const DT = 1 / 60, HR = R.HERO_R, TS = 16, INTERP = R.INTERP;
const PH = ['lobby', 'intro', 'wave', 'clear', 'shop', 'descend', 'over'];
const ST = ['spawn', 'walk', 'wind', 'atk'];
const MID = D.monsterIds, PK = D.projKinds, HK = D.hazardKinds, DK = D.dropKinds;
const START_OFF = [[-10, 0], [10, 0], [0, -10], [0, 10]];
const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283185307; while (d < -Math.PI) d += 6.283185307; return d; };

/* تشكيلة الموجة: ثابتة من (seed, wave, n) عشان الهوست الجديد يكمل من نفس الطابور */
const CHAMP_NO = { bomber: 1, blob: 1, blobling: 1, pot: 1 };
function buildWave(seed, w, n, diff) {
  if (w > 0 && w % 5 === 0) return [[MID.indexOf(D.bossIds[((w / 5 - 1) | 0) % D.bossIds.length]), 0, 0]];
  const df = D.diffs[diff | 0] || D.diffs[0];
  const rnd = W.rng(W.mix(seed, w, n)), out = [], types = [];
  let budget = R.budget(w, n) * df.budget;
  for (const id of MID) { const d = D.monsters[id]; if (d.cost > 0 && !d.boss && d.minWave <= w) types.push(d); }
  const wt = types.map(d => (0.5 + rnd()) * (d.minWave === w ? 2.2 : 1) * (d.minWave >= w - 2 ? 1.3 : 1));
  const eliteP = w >= df.eliteFrom ? Math.min(0.3 + df.elite, 0.05 + 0.012 * Math.max(0, w - R.eliteFrom) + df.elite) : 0;
  for (let guard = 0; budget >= 1 && guard < 500; guard++) {
    let tot = 0;
    for (let i = 0; i < types.length; i++) if (types[i].cost <= budget) tot += wt[i];
    if (tot <= 0) break;
    let r = rnd() * tot, k = -1;
    for (let i = 0; i < types.length; i++) { if (types[i].cost > budget) continue; k = i; r -= wt[i]; if (r <= 0) break; }
    const d = types[k], el = eliteP > 0 && rnd() < eliteP && d.cost * R.eliteCost <= budget ? 1 : 0;
    budget -= d.cost * (el ? R.eliteCost : 1);
    out.push([MID.indexOf(d.sprite), el, 0]);
  }
  /* النخبة: نرقّي وحش واحد من نص الطابور. عشوائيتها لحالها عشان ما تغيّر تشكيلة الموجة */
  if (w >= R.champFrom) {
    const cr = W.rng(W.mix(seed, w, 0xC4A)), ok = [];
    const a = Math.floor(out.length * 0.35), b = Math.max(a + 1, Math.ceil(out.length * 0.7));
    for (let i = a; i < b && i < out.length; i++) if (!CHAMP_NO[MID[out[i][0]]]) ok.push(i);
    if (ok.length) { const e = out[ok[Math.floor(cr() * ok.length)]]; e[1] = 0; e[2] = 1 + Math.floor(cr() * D.champs.length); }
  }
  return out;
}

function create(o) {
o = o || {};
const rand = o.rand || Math.random;
const sim = {
  role: o.role || 'solo', mySlot: (o.mySlot | 0) & 3, seed: (o.seed >>> 0) || 1, run: 1, T: 0, Tr: 0, lt: 0,
  ready: false, phase: 'lobby', phaseEnd: 0, phaseLeft: 0, wave: 0, depth: 1, bossIn: 5, n: 1, q: 0, nextId: 1,
  left: 0, teamGold: 0, boss: null, map: null, pub: false, daily: !!o.daily, race: !!o.race, diff: Math.max(0, Math.min(D.diffs.length - 1, o.diff | 0)),
  players: [null, null, null, null], me: null,
  monsters: [], projs: [], drops: [], hazards: [], telegraphs: [], fx: [],
  shop: { open: false, cards: [], rerollPrice: R.reroll, potionPrice: R.potion, ready: false, event: null, free: false },
  netOut: null
};
const input = { mx: 0, my: 0, aim: null, aimDist: null, aimAuto: true, fire: false, autoFire: false, special: false };
let hrnd = W.rng(W.mix(sim.seed, 0x51D, 1));          /* عشوائية عقل الوحوش (هوست بس) */
let outEv = [];                                       /* أحداث الإرسال الجاي */
const claims = new Map();                             /* ضرباتي على الوحوش: id → [id, dmg, flags] */
let picks = [];
let flushT = 0, pktN = 0, fullDue = true, lastFull = -9, frozen = false;
let my = newMy();
const H = { queue: [], nextGroup: 0, overT: 0, goldScale: 1, goldCarry: 0, hold: 0, fields: [null, null, null, null], fieldTile: [-1, -1, -1, -1] };
const G = { mons: new Map(), drops: new Map(), hq: [], evq: [], hdr: null, needFull: true, lastSnapT: 0 };
let seenGold = -1, goldFrac = 0;
const seenTypes = new Set();
let hostile = [], hz = [], sweeps = [];
let pendingImport = null, rosterInit = false, noEvent = false;

function newMy() {
  return { ups: {}, bought: 0, potions: 0, rerolls: 0, atkCd: 0, invT: 0, dash: null, tgt: 0, tgtT: 0, idleT: 0,
    leech: 0, soul: 0, soulWave: -1, burns: [], goldTotal: 0, oTick: 0, hTick: 0, resT: 0, time: 0, priv: 0, placed: false,
    pactHp: 0, rageWave: -1, falCd: 0, falHit: 0 };
}

/* ================================================================ الخريطة والأبطال */
function setMap(seed, depth) {
  sim.seed = seed >>> 0; sim.depth = depth;
  sim.map = W.generate(sim.seed, depth);
  H.fields = [null, null, null, null]; H.fieldTile = [-1, -1, -1, -1];
  sim.telegraphs.length = 0; hostile.length = 0; hz.length = 0; sweeps.length = 0; sim.projs.length = 0; sim.hazards.length = 0;
}
function place(h) {
  const s = sim.map ? sim.map.start : { x: 352, y: 256 }, of = START_OFF[h.slot & 3];
  h.x = h.px = s.x + of[0]; h.y = h.py = s.y + of[1];
}
function mkHero(slot, name, heroId, conn) {
  const id = D.heroes[heroId] ? heroId : 'knight', hd = D.heroes[id];
  const h = { slot, name: name || '', hero: id, me: slot === sim.mySlot, conn: conn !== false, afk: false, afkT: 0,
    x: 0, y: 0, px: 0, py: 0, aim: 0, face: 1, anim: 'idle', animT: 0, hp: hd.hp, maxHp: hd.hp, down: false, reviveP: 0,
    protect: 0, flashT: 0, spT: 0, ready: false, emote: null, oasisT: 0, stats: { spCd: hd.sp.cd }, gold: 0, kills: 0,
    revives: 0, healed: 0, shopping: false, buf: [], lastP: -9, atkT: 0, seen: false, skin: 0 };
  place(h);
  return h;
}
function up(id) { const u = D.upgrades[id], v = my.ups[id] || 0; return u.cap ? Math.min(u.cap, v) : v; }
const COMBO = {}; for (const c of D.combos) COMBO[c.id] = c;
function combo(id) { const c = COMBO[id]; return !!c && (my.ups[c.a] || 0) > 0 && (my.ups[c.b] || 0) > 0; }
function recalc() {
  const h = sim.me, hd = D.heroes[h.hero], st = h.stats;
  st.dmg = (1 + up('dmg') / 100) * (my.rageWave === sim.wave ? R.rage : 1);
  st.cd = hd.atk.cd / (1 + up('haste') / 100);
  st.speed = hd.speed * (1 + up('swift') / 100);
  if (combo('storm')) { st.cd /= 1.1; st.speed *= 1.1; }
  st.crit = up('crit') / 100;
  st.spCd = hd.sp.cd * (1 - up('cdr') / 100);
  st.pick = R.pickR * (1 + up('luck') / 50);
  const mh = Math.max(20, hd.hp + (my.ups.heart || 0) - my.pactHp);
  if (mh !== h.maxHp) { if (mh > h.maxHp) h.hp = Math.min(mh, h.hp + mh - h.maxHp); h.maxHp = mh; if (h.hp > mh) h.hp = mh; }
  h.falcon = !!my.ups.falcon;
  if (!o.aux) D.ctxHero = h.hero;       /* محاكاة الرفيق الآلي ما تغيّر وصف كروت اللاعب */
}
function resetRun() {
  const h = sim.me;
  my = newMy();
  h.gold = 0; h.kills = 0; h.revives = 0; h.healed = 0; h.down = false; h.reviveP = 0; h.protect = 0; h.spT = 0; h.oasisT = 0;
  h.maxHp = D.heroes[h.hero].hp; h.hp = h.maxHp; h.ready = false; h.afk = false;
  recalc(); h.hp = h.maxHp;
  sim.shop.open = false; sim.shop.ready = false;
  goldFrac = 0;
}
function playersConn() { let n = 0; for (const h of sim.players) if (h && h.conn) n++; return n; }
/* البشر بس: الرفيق الآلي ما يحط وقت على الدكان */
function humansConn() { let n = 0; for (const h of sim.players) if (h && h.conn && !h.bot) n++; return n; }
function hasBot() { for (const p of sim.players) if (p && p.bot) return true; return false; }
/* الغايب ما ينحسب (الوحوش تتركه والدكان ما ينتظره)، إلا بالسباق ومع الرفيق الآلي: هناك ما فيه لاعب غيره يكمّل، فيبقى محسوب */
function counted(h) { return !!h && h.conn && (!h.afk || sim.race || (h.me && hasBot())) && (h.me || h.bot || sim.lt - h.lastP < 1.5); }      /* الرفيق الآلي على نفس الجهاز، دايم موجود */
function countPlayers() { let n = 0; for (const h of sim.players) if (counted(h)) n++; return Math.max(1, n); }
function findMon(id) { const a = sim.monsters; for (let i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function hittable(m) { return m.st !== 'spawn' && !m.dead; }
function seen(type) {
  if (seenTypes.has(type) || type === 'pot' || type === 'blobling') return;
  seenTypes.add(type); sim.fx.push({ type: 'seen', mtype: type });
}

/* ================================================================ ضرر وعلاج بطلي */
function hurt(dmg, kind, mid) {
  const h = sim.me;
  if (!h || h.down || h.protect > 0 || my.invT > 0 || my.dash || !(dmg > 0)) return false;
  if (sim.phase !== 'wave') return false;   /* الدكان يجمّد الحركة: ما ينضرب أحد بين الموجات */
  const hd = D.heroes[h.hero];
  if ((kind === 0 || kind === 1) && hd.armor) dmg *= hd.armor;
  if (my.rageWave === sim.wave) dmg *= R.rage;
  dmg = Math.max(1, Math.round(dmg));
  h.hp -= dmg; my.invT = R.invuln; h.flashT = 0.15;
  sim.fx.push({ type: 'hurt', x: h.x, y: h.y, slot: h.slot, dmg });
  if ((kind === 0 || kind === 1) && mid && up('thorns')) {
    const m = findMon(mid);
    if (m && hittable(m)) { const d = claim(m, hd.atk.dmg * h.stats.dmg * up('thorns') * (combo('revenge') ? 2 : 1), 0); sim.fx.push({ type: 'hit', x: m.x, y: m.y, dmg: d, crit: false, mine: true }); }
  }
  if (h.hp <= 0) goDown();
  return true;
}
function goDown() {
  const h = sim.me; h.hp = 0;
  const soulUp = my.ups.soul && my.soulWave !== sim.wave;
  const lone = my.soul > 0 && playersConn() <= 1;      /* شحنة الطابق للّي يلعب لحاله بس */
  if (lone || soulUp) {
    if (lone) my.soul--; else my.soulWave = sim.wave;
    h.hp = Math.max(1, Math.round(h.maxHp * R.soulHp)); h.protect = R.reviveProtect;
    sim.fx.push({ type: 'revive', slot: h.slot, x: h.x, y: h.y, soul: true });
    return;
  }
  h.down = true; h.reviveP = 0; my.resT = 0; my.dash = null; h.oasisT = 0;
  sim.fx.push({ type: 'down', slot: h.slot, x: h.x, y: h.y });
  doEmote(0);
}
function getUp(frac, by) {
  const h = sim.me;
  h.down = false; h.reviveP = 0; h.hp = Math.max(1, Math.round(h.maxHp * frac)); h.protect = R.reviveProtect;
  sim.fx.push({ type: 'revive', slot: h.slot, x: h.x, y: h.y });
  if (by >= 0) outEv.push([6, by]);
}
function heal(v, quiet) {
  const h = sim.me;
  if (h.down || h.hp >= h.maxHp) return 0;
  const a = Math.min(h.maxHp - h.hp, v); h.hp += a;
  if (!quiet && a >= 1) sim.fx.push({ type: 'heal', x: h.x, y: h.y, v: Math.round(a) });
  return a;
}
function doEmote(i) {
  const h = sim.me; i &= 3;
  h.emote = { i, until: sim.lt + 2.5 };
  sim.fx.push({ type: 'emote', slot: h.slot, i, x: h.x, y: h.y });
  outEv.push([4, i]);
}

/* ================================================================ ضرباتي على الوحوش */
function claim(m, dmg, flags) {
  if (m.shield || sim.lt < (m.holdL || 0)) { if (sim.lt - (m.blockT || -9) > 0.3) { m.blockT = sim.lt; sim.fx.push({ type: 'block', x: m.x, y: m.y }); } return 0; }      /* درع الزعيم الأعظم */
  dmg = Math.max(1, Math.round(dmg));
  if (sim.role === 'guest') {
    let c = claims.get(m.id);
    if (!c) { c = [m.id, 0, 0]; claims.set(m.id, c); }
    c[1] += dmg; c[2] |= flags;
    m.hp -= dmg; m.flashT = 0.1; m.hitT = sim.lt;
    if (m.hp <= 0 && !m.pred) m.pred = sim.lt;
  } else hostHit(m, dmg, flags, sim.mySlot);
  return dmg;
}
/* ضربة مباشرة: كريت، صقيع، نار، صاعقة، مصّ */
function strike(m, base, o) {
  const h = sim.me, st = h.stats, direct = !o || o.direct !== false;
  if (m.type === 'pot') { claim(m, 1, 0); return; }
  let dmg = base * st.dmg, flags = 0, crit = false;
  if (m.slowT > 0 && combo('steam')) dmg *= 1.3;
  if (st.crit > 0 && rand() < st.crit) { dmg *= 2; crit = true; flags |= 1; }
  if (o && o.kb) flags |= 8;
  if (direct && up('frost') && rand() * 100 < up('frost')) flags |= 4;
  const x = m.x, y = m.y, id = m.id;
  dmg = claim(m, dmg, flags);
  sim.fx.push({ type: 'hit', x, y, dmg, crit, mine: true });
  if (!direct) return;
  if (up('leech')) { const a = Math.min(my.leech, dmg * up('leech') / 100 * (crit && combo('thirst') ? 2 : 1)); if (a > 0) { my.leech -= a; heal(a, true); } }
  if (up('burn')) my.burns.push({ id, dmg: dmg * up('burn') / 400, n: 4, next: sim.lt + 0.5 });
  if (up('chain') && rand() * 100 < up('chain')) {
    const near = [];
    for (const q of sim.monsters) {
      if (q.id === id || !hittable(q) || q.type === 'pot' || q.pred) continue;
      const d = hyp(q.x - x, q.y - y);
      if (d < 60) near.push([d, q]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (let i = 0, hops = combo('tempest') ? 3 : 2; i < hops && i < near.length; i++) {
      const q = near[i][1], d2 = claim(q, dmg * 0.5, 0);
      sim.fx.push({ type: 'hit', x: q.x, y: q.y, dmg: d2, crit: false, mine: true, chain: [x, y] });
    }
  }
}
/* موت وحش (يشتغل عند الكل): مؤثرات + حساب قتلاتي + انفجار التطويرة */
function onDeath(m, slot) {
  if (m.type === 'pot') sim.fx.push({ type: 'potbreak', x: m.x, y: m.y, v: m.v | 0 });
  else sim.fx.push({ type: 'kill', x: m.x, y: m.y, mtype: m.type, boss: !!m.boss, champ: !!m.champ, great: !!m.great, mine: slot === sim.mySlot });
  if (slot !== sim.mySlot || m.type === 'pot') return;
  const h = sim.me; h.kills++;
  if (up('boom')) {
    const dmg = D.heroes[h.hero].atk.dmg * h.stats.dmg * up('boom') / 100, x = m.x, y = m.y, br = combo('tempest') ? 39 : 26;
    sim.fx.push({ type: 'explode', x, y, r: br });
    for (const q of sim.monsters.slice()) {
      if (q === m || !hittable(q) || q.type === 'pot' || q.pred) continue;
      if (hyp(q.x - x, q.y - y) <= br + q.r) { const d = claim(q, dmg, 0); sim.fx.push({ type: 'hit', x: q.x, y: q.y, dmg: d, crit: false, mine: true }); }
    }
  }
}

/* ================================================================ التصويب والهجوم */
function atkRange() { const h = sim.me, a = D.heroes[h.hero].atk; return a.range + (a.kind === 'arc' ? up('pierce') * 5 : 0); }
function findTarget() {
  const h = sim.me, a = D.heroes[h.hero].atk, range = atkRange() * 1.1;
  let best = null, bs = 1e9, pot = null, ps = 1e9;
  for (const m of sim.monsters) {
    if (!hittable(m) || m.pred) continue;
    const d = hyp(m.x - h.x, m.y - h.y) - m.r;
    if (d > range) continue;
    if (!W.los(sim.map, h.x, h.y, m.x, m.y)) continue;
    if (m.type === 'pot') { if (d < ps) { ps = d; pot = m; } continue; }
    let s = d;
    if (m.shield) s += 300;          /* الزعيم بدرعه آخر واحد نصوّب عليه */
    if (m.type === 'shaman' || (m.type === 'bomber' && m.st === 'wind')) s -= 60;
    if (m.id === my.tgt) s -= 8;
    if (s < bs) { bs = s; best = m; }
  }
  return best || (a.kind === 'arc' && ps > 24 ? null : pot);
}
function curTarget(dt) {
  my.tgtT -= dt;
  let m = my.tgt ? findMon(my.tgt) : null;
  if (m && (!hittable(m) || m.pred)) m = null;
  if (!m || my.tgtT <= 0) {
    m = findTarget(); my.tgt = m ? m.id : 0; my.tgtT = 0.4;
  }
  return m;
}
function leadAim(m) {
  const h = sim.me, a = D.heroes[h.hero].atk;
  let tx = m.x, ty = m.y;
  if (a.speed) {
    const t = Math.min(0.8, hyp(m.x - h.x, m.y - h.y) / a.speed);
    tx += (m.x - m.px) / DT * t; ty += (m.y - m.py) / DT * t;
  }
  return Math.atan2(ty - h.y, tx - h.x);
}
function addProj(kind, x, y, ang, p) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const q = Object.assign({ x, y, px: x, py: y, vx: c * p.speed, vy: s * p.speed, r: 3, kind, slot: sim.mySlot, mine: true,
    ghost: false, hostile: false, dmg: 0, left: 100, pierce: 0, hit: null, splash: 0, splashMul: 0, homing: 0 }, p);
  sim.projs.push(q);
  return q;
}
function volley(kind, aim, n, step, mk) {
  const h = sim.me;
  for (let i = 0; i < n; i++) {
    const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    addProj(kind, h.x + Math.cos(aim) * 6, h.y + Math.sin(aim) * 6, aim + k * step, mk(i));
  }
}
function attack(aim) {
  const h = sim.me, hd = D.heroes[h.hero], a = hd.atk, st = h.stats;
  my.atkCd = st.cd; h.atkT = 0.2; h.aim = aim;
  if (Math.abs(Math.cos(aim)) > 0.15) h.face = Math.cos(aim) < 0 ? -1 : 1;
  if (a.kind === 'arc') {
    const range = atkRange(), half = (a.arc + up('multi') * 25) * Math.PI / 360;
    const mul = 1 + 0.5 * up('multi');
    for (const m of sim.monsters.slice()) {
      if (!hittable(m) || m.pred) continue;
      const dx = m.x - h.x, dy = m.y - h.y, d = hyp(dx, dy);
      if (d > range + m.r) continue;
      if (d > m.r + 7 && Math.abs(angDiff(Math.atan2(dy, dx), aim)) > half + 0.15) continue;
      strike(m, a.dmg * mul, { kb: true });
    }
    sim.fx.push({ type: 'swing', x: h.x, y: h.y, aim, slot: h.slot });
    outEv.push([2, r3(aim)]);
    return;
  }
  const n = 1 + up('multi'), pierce = up('pierce');
  volley(a.proj, aim, n, 0.14, i => ({
    speed: a.speed, r: a.r, dmg: a.dmg * (i ? 0.5 : 1), left: a.range,
    pierce: h.hero === 'archer' || h.hero === 'healer' ? pierce : 0,
    splash: a.splash ? a.splash * (1 + pierce * 0.3) : 0, splashMul: a.splashMul || 0, homing: a.homing || 0
  }));
  sim.fx.push({ type: 'shoot', x: h.x, y: h.y, hero: h.hero, slot: h.slot });
  outEv.push([1, PK.indexOf(a.proj), r1(h.x), r1(h.y), r3(aim), n, 0.14, a.speed, a.range]);
}
function meteorSpot(aim) {
  const h = sim.me, sp = D.heroes.mage.sp;
  if (input.aim !== null && input.aimDist !== null) {
    const d = Math.max(20, Math.min(sp.range, input.aimDist));
    return { x: h.x + Math.cos(aim) * d, y: h.y + Math.sin(aim) * d };
  }
  let best = null, bc = 0;
  for (const m of sim.monsters) {
    if (!hittable(m) || m.type === 'pot' || m.pred || hyp(m.x - h.x, m.y - h.y) > sp.range) continue;
    let c = m.boss ? 4 : 1;
    for (const q of sim.monsters) if (q !== m && hittable(q) && q.type !== 'pot' && hyp(q.x - m.x, q.y - m.y) < sp.r) c++;
    if (c > bc) { bc = c; best = m; }
  }
  if (best) return { x: best.x + (best.x - best.px) / DT * sp.delay * 0.8, y: best.y + (best.y - best.py) / DT * sp.delay * 0.8 };
  return { x: h.x + Math.cos(aim) * 60, y: h.y + Math.sin(aim) * 60 };
}
function special(aim) {
  const h = sim.me, hd = D.heroes[h.hero], sp = hd.sp;
  h.spT = h.stats.spCd; h.atkT = 0.25;
  sim.fx.push({ type: 'special', x: h.x, y: h.y, hero: h.hero, slot: h.slot });
  if (h.hero === 'knight') {
    const mv = hyp(input.mx, input.my), dir = mv > 0.2 ? Math.atan2(input.my, input.mx) : aim;
    my.dash = { c: Math.cos(dir), s: Math.sin(dir), left: sp.dist, speed: sp.dist / sp.dur, hit: new Set() };
    outEv.push([3]);
  } else if (h.hero === 'archer') {
    const pierce = sp.pierce + up('pierce'), step = sp.spread / (sp.count - 1), a = hd.atk;
    volley(a.proj, aim, sp.count, step, () => ({ speed: a.speed, r: a.r, dmg: sp.dmg, left: a.range, pierce }));
    outEv.push([1, PK.indexOf(a.proj), r1(h.x), r1(h.y), r3(aim), sp.count, r3(step), a.speed, a.range], [3]);
  } else if (h.hero === 'mage') {
    const p = meteorSpot(aim);
    sim.telegraphs.push({ shape: 'circle', x: p.x, y: p.y, r: sp.r, t0: sim.lt, t1: sim.lt + sp.delay, hostile: false, now: sim.lt, local: true, meteor: true, mine: true });
    outEv.push([3, r1(p.x), r1(p.y), sp.r, sp.delay]);
  } else if (h.hero === 'brave') {          /* دوّامة: ضربة لكل اللي حوله مع دفعة. الباقين يشوفونها من حدث القدرة */
    for (const m of sim.monsters.slice()) if (hittable(m) && !m.pred && hyp(m.x - h.x, m.y - h.y) <= sp.r + m.r) strike(m, sp.dmg, { kb: true });
    outEv.push([3]);
  } else {
    h.oasisT = sp.dur; my.oTick = 0;
    outEv.push([3]);
  }
}
function meteorHit(t) {
  sim.fx.push({ type: 'explode', x: t.x, y: t.y, r: t.r, meteor: true });
  if (!t.mine) return;
  const sp = D.heroes.mage.sp;
  for (const m of sim.monsters.slice()) if (hittable(m) && !m.pred && hyp(m.x - t.x, m.y - t.y) <= t.r + m.r) strike(m, sp.dmg);
}

/* ================================================================ خطوة بطلي */
function heroStep(dt) {
  const h = sim.me, map = sim.map, hd = D.heroes[h.hero], st = h.stats, sp = hd.sp;
  h.px = h.x; h.py = h.y;
  if (my.invT > 0) my.invT -= dt;
  if (h.protect > 0) h.protect = Math.max(0, h.protect - dt);
  if (h.flashT > 0) h.flashT -= dt;
  if (h.spT > 0) h.spT = Math.max(0, h.spT - dt);
  if (my.atkCd > 0) my.atkCd -= dt;
  if (h.atkT > 0) h.atkT -= dt;
  if (h.emote && sim.lt >= h.emote.until) h.emote = null;
  my.leech = Math.min(h.maxHp * R.leechCap, my.leech + h.maxHp * R.leechCap * dt);
  const mv = hyp(input.mx, input.my), frozenUi = sim.shop.open;
  h.shopping = !!my.priv;
  if (sim.phase !== 'over' && sim.phase !== 'lobby') my.time += dt;
  /* غياب */
  if (mv > 0.15 || input.fire || input.special || o.aux) my.idleT = 0;
  else if (sim.phase === 'wave' && !h.down) my.idleT += dt;
  h.afk = my.idleT > R.afk; h.afkT = h.afk ? my.idleT - R.afk : 0;
  /* حركة */
  if (my.dash) {
    const d = my.dash, step = Math.min(d.left, d.speed * dt);
    W.moveCircle(map, h, d.c * step, d.s * step, HR, false);
    d.left -= step;
    for (const m of sim.monsters.slice()) {
      if (!hittable(m) || m.pred || d.hit.has(m.id)) continue;
      if (hyp(m.x - h.x, m.y - h.y) <= sp.w + m.r) { d.hit.add(m.id); strike(m, sp.dmg, { kb: true }); }
    }
    if (d.left <= 0.01) { my.dash = null; my.invT = Math.max(my.invT, 0.12); }
  } else if (!frozenUi && mv > 0.05) {
    const k = (h.down ? R.crawl : st.speed) * dt / Math.max(1, mv);
    W.moveCircle(map, h, input.mx * k, input.my * k, HR, false);
  }
  if (!h.down && !my.dash) {
    for (const m of sim.monsters) {       /* دفعة ناعمة: الوحوش ما تحبس البطل */
      if (m.type === 'pot' || m.st === 'spawn') continue;
      const dx = h.x - m.x, dy = h.y - m.y, d = hyp(dx, dy), min = m.r + HR - 2;
      if (d < min && d > 0.01) W.moveCircle(map, h, dx / d * (min - d) * 0.35, dy / d * (min - d) * 0.35, HR, false);
    }
  }
  /* تصويب وهجوم */
  if (!h.down && !frozenUi && !h.afk && !my.dash) {
    const manual = input.aim !== null;
    const tgt = (!manual || (input.autoFire && !input.fire) || (input.special && h.hero === 'mage')) ? curTarget(dt) : null;
    let aim = manual ? input.aim : (tgt && (input.aimAuto || input.autoFire) ? leadAim(tgt) : (mv > 0.15 ? Math.atan2(input.my, input.mx) : h.aim));
    let fire = input.fire;
    if (!fire && input.autoFire && tgt) { fire = true; if (!manual || input.aimAuto) aim = leadAim(tgt); }
    if (h.atkT <= 0 || fire) { h.aim = aim; if (Math.abs(Math.cos(aim)) > 0.15) h.face = Math.cos(aim) < 0 ? -1 : 1; }
    if (fire && my.atkCd <= 0) attack(aim);
    if (input.special && h.spT <= 0) special(aim);
  }
  /* تأثيرات دورية */
  if (!h.down) {
    if (up('regen') && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + up('regen') * (combo('roots') ? 2 : 1) * dt);
    for (let i = my.burns.length - 1; i >= 0; i--) {
      const b = my.burns[i];
      if (sim.lt < b.next) continue;
      const m = findMon(b.id);
      if (!m || !hittable(m) || m.pred) { my.burns.splice(i, 1); continue; }
      claim(m, b.dmg, 0); b.next += 0.5;
      if (--b.n <= 0) my.burns.splice(i, 1);
    }
  }
  if (h.oasisT > 0) {
    h.oasisT = Math.max(0, h.oasisT - dt); my.oTick -= dt;
    if (my.oTick <= 0) {
      my.oTick += sp.tick;
      const a = heal(sp.selfHeal); if (a > 0) h.healed += a;
      for (const m of sim.monsters.slice()) if (hittable(m) && !m.pred && m.type !== 'pot' && hyp(m.x - h.x, m.y - h.y) <= sp.r + m.r) strike(m, sp.dmg, { direct: false });
    }
  }
  /* واحة زميل + إنعاش */
  let near = -1, oasis = -1;
  const osp = D.heroes.healer.sp;
  for (const p of sim.players) {
    if (!p || p.me || !p.conn || p.down || sim.lt - p.lastP > 1) continue;
    const d = hyp(p.x - h.x, p.y - h.y);
    if (p.oasisT > 0 && d <= osp.r) { oasis = p.slot; near = p.slot; }
    else if (d <= R.reviveR && near < 0) near = p.slot;
  }
  if (oasis >= 0 && !h.down) {
    my.hTick -= dt;
    if (my.hTick <= 0) { my.hTick = osp.tick; const a = heal(osp.heal); if (a >= 1) outEv.push([5, oasis, Math.round(a)]); }
  }
  if (h.down) {
    if (near >= 0) {
      h.reviveP += dt / (oasis >= 0 ? osp.revive : R.reviveT); my.resT = 0;
      if (h.reviveP >= 1) getUp(R.reviveHp, near);
    } else { my.resT += dt; if (my.resT > 2) h.reviveP = Math.max(0, h.reviveP - dt * 0.5); }
  }
  /* الشوك */
  if (!h.down && !frozen && W.spikesAt(map, h.x, h.y) && W.spikesUp(map, Math.floor(h.x / TS), Math.floor(h.y / TS), sim.Tr)) hurt(R.spikes, 5, 0);
  /* اللقط */
  if (!h.down) {
    const pr = st.pick;
    for (let i = sim.drops.length - 1; i >= 0; i--) {
      const d = sim.drops[i];
      if (hyp(d.x - h.x, d.y - h.y) > pr) continue;
      if (d.kind === 'heart') { if (h.hp >= h.maxHp) continue; heal(d.v, true); sim.fx.push({ type: 'heart', x: d.x, y: d.y }); }
      else sim.fx.push({ type: 'coin', x: d.x, y: d.y, v: d.v });
      if (sim.role === 'guest') { d.gone = true; picks.push(d.id); sim.drops.splice(i, 1); } else hostPick(d.id, sim.mySlot);
    }
  }
  /* الصقر: يدور حولي، وكل شوي ينقضّ على أقرب وحش. الضربة تنحسب بنص الانقضاضة */
  if (h.falD > 0) {
    h.falD = Math.max(0, h.falD - dt);
    if (my.falHit && h.falD <= R.falconDive / 2) {
      const m = findMon(my.falHit); my.falHit = 0;
      if (m && hittable(m) && !m.pred) strike(m, hd.atk.dmg / hd.atk.cd * R.falconDps * R.falconCd, { direct: false });
    }
  }
  if (h.falcon && !h.down && !frozen) {
    my.falCd -= dt;
    if (my.falCd <= 0) {
      let best = null, bd = R.falconR;
      for (const m of sim.monsters) {
        if (!hittable(m) || m.pred || m.type === 'pot') continue;
        const d = hyp(m.x - h.x, m.y - h.y) - m.r;
        if (d < bd) { bd = d; best = m; }
      }
      if (best) { my.falCd = R.falconCd; my.falHit = best.id; h.falD = R.falconDive; h.falX = best.x; h.falY = best.y; }
      else my.falCd = 0.25;
    }
  }
  if (my.priv && sim.lt >= my.priv) closeShop();
  const an = h.down ? 'down' : h.atkT > 0 ? 'atk' : (hyp(h.x - h.px, h.y - h.py) > 0.2 ? 'walk' : 'idle');
  if (an !== h.anim) { h.anim = an; h.animT = 0; } else h.animT += dt;
}

/* مقذوفاتي + الأشباح */
function projStep(dt) {
  const map = sim.map;
  for (let i = sim.projs.length - 1; i >= 0; i--) {
    const p = sim.projs[i];
    if (p.hostile) continue;
    p.px = p.x; p.py = p.y;
    if (p.homing && p.mine) {
      let best = null, bd = 90;
      const va = Math.atan2(p.vy, p.vx);
      for (const m of sim.monsters) {
        if (!hittable(m) || m.pred || m.type === 'pot' || (p.hit && p.hit.includes(m.id))) continue;
        const d = hyp(m.x - p.x, m.y - p.y);
        if (d < bd && Math.abs(angDiff(Math.atan2(m.y - p.y, m.x - p.x), va)) < 1.3) { bd = d; best = m; }
      }
      if (best) {
        const want = Math.atan2(best.y - p.y, best.x - p.x), d = angDiff(want, va), lim = p.homing * dt;
        const na = va + Math.max(-lim, Math.min(lim, d)), s = hyp(p.vx, p.vy);
        p.vx = Math.cos(na) * s; p.vy = Math.sin(na) * s;
      }
    }
    const step = hyp(p.vx, p.vy) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.left -= step;
    let dead = p.left <= 0;
    if (W.blocksShot(map, Math.floor(p.x / TS), Math.floor(p.y / TS))) { dead = true; if (p.mine && p.splash) splash(p, null); }
    if (!dead) {
      for (const m of sim.monsters) {
        if (!hittable(m) || m.pred || (p.hit && p.hit.includes(m.id))) continue;
        if (hyp(m.x - p.x, m.y - p.y) > m.r + p.r) continue;
        if (p.ghost) { dead = true; break; }
        strike(m, p.dmg);
        if (p.splash) splash(p, m);
        if (p.pierce > 0 && !p.splash) { p.pierce--; (p.hit || (p.hit = [])).push(m.id); } else dead = true;
        break;
      }
    }
    if (dead) sim.projs.splice(i, 1);
  }
}
function splash(p, first) {
  sim.fx.push({ type: 'explode', x: p.x, y: p.y, r: p.splash, small: true });
  for (const q of sim.monsters.slice()) {
    if (q === first || !hittable(q) || q.pred) continue;
    if (hyp(q.x - p.x, q.y - p.y) <= p.splash + q.r) strike(q, p.dmg * p.splashMul, { direct: false });
  }
}

/* ================================================================ ضربات الوحوش (عند الكل، على الخط Tr) */
function addTele(mid, shape, x, y, t0, t1, dmg, a, b, c, d) {
  const t = { shape: shape === 0 ? 'arc' : shape === 2 ? 'line' : 'circle', kind: shape, x, y, t0, t1, hostile: shape !== 3, now: sim.Tr, mid, dmg: dmg || 0, done: false };
  if (shape === 0) { t.dir = a; t.range = b; t.half = c; }
  else if (shape === 2) { t.dir = a; t.len = b; t.w = c; t.dur = d || 0; }
  else t.r = a;
  sim.telegraphs.push(t);
  return t;
}
function addHostile(ki, x, y, t0, r, life, dmg, speed, off, angles) {
  const map = sim.map, kind = PK[ki] || 'bone';
  for (let i = 0; i < angles.length; i++) {
    const c = Math.cos(angles[i]), s = Math.sin(angles[i]), ox = x + c * off, oy = y + s * off;
    let lf = life;
    const hit = W.rayHit(map, ox, oy, ox + c * speed * life, oy + s * speed * life);
    if (hit) lf = Math.max(0, hyp(hit.x - ox, hit.y - oy) / speed);
    hostile.push({ ox, oy, c, s, speed, t0, life: lf, r, dmg, obj: { x: ox, y: oy, px: ox, py: oy, vx: c * speed, vy: s * speed, r, kind, slot: -1, mine: false, ghost: false, hostile: true }, on: false });
  }
}
function addHazard(ki, x, y, r, t0, t1, dmg, tick) {
  hz.push({ x, y, r, kind: HK[ki] || 'fire', slot: -1, t0, t1, dmg, tick: tick || 0.5, next: 0 });
}
function teleStep() {
  const Tr = sim.Tr, h = sim.me, alive = h && !h.down;
  for (let i = sim.telegraphs.length - 1; i >= 0; i--) {
    const t = sim.telegraphs[i];
    if (t.local) {
      t.now = sim.lt;
      if (t.now >= t.t1) { sim.telegraphs.splice(i, 1); if (t.meteor) meteorHit(t); }
      continue;
    }
    t.now = Tr;
    if (Tr < t.t1) continue;
    sim.telegraphs.splice(i, 1);
    if (frozen || Tr > t.t1 + 0.5 || !(t.dmg > 0)) continue;
    if (t.shape === 'line') { if (t.dur > 0) sweeps.push(t); continue; }
    if (t.shape === 'circle') {
      sim.fx.push({ type: 'explode', x: t.x, y: t.y, r: t.r, slam: true });
      if (alive && hyp(h.x - t.x, h.y - t.y) <= t.r + 1) hurt(t.dmg, 1, t.mid);
    } else if (alive) {
      const dx = h.x - t.x, dy = h.y - t.y, d = hyp(dx, dy);
      if (d <= t.range + HR && (d < 6 || Math.abs(angDiff(Math.atan2(dy, dx), t.dir)) <= t.half + 0.1)) hurt(t.dmg, 0, t.mid);
    }
  }
  for (let i = sweeps.length - 1; i >= 0; i--) {
    const t = sweeps[i], f = (Tr - t.t1) / t.dur;
    if (f >= 1 || f < 0 || frozen) { sweeps.splice(i, 1); continue; }
    if (t.done || !alive) continue;
    const cx = t.x + Math.cos(t.dir) * t.len * f, cy = t.y + Math.sin(t.dir) * t.len * f;
    if (hyp(h.x - cx, h.y - cy) <= t.w / 2 + HR) { t.done = true; hurt(t.dmg, 2, t.mid); }
  }
  /* مقذوفات الوحوش: مسار ثابت من t0، كل جهاز يفحص بطله بس */
  for (let i = hostile.length - 1; i >= 0; i--) {
    const p = hostile[i], e = Tr - p.t0, o = p.obj;
    if (e < 0) continue;
    if (e >= p.life) { hostile.splice(i, 1); if (p.on) { const k = sim.projs.indexOf(o); if (k >= 0) sim.projs.splice(k, 1); } continue; }
    o.px = o.x; o.py = o.y;
    o.x = p.ox + p.c * p.speed * e; o.y = p.oy + p.s * p.speed * e;
    if (!p.on) { p.on = true; o.px = o.x; o.py = o.y; sim.projs.push(o); }
    if (frozen || !alive || my.dash || h.protect > 0) continue;
    if (hyp(h.x - o.x, h.y - o.y) <= p.r + HR - 1) {
      hurt(p.dmg, 3, 0);
      hostile.splice(i, 1);
      const k = sim.projs.indexOf(o); if (k >= 0) sim.projs.splice(k, 1);
    }
  }
  /* المناطق: نار/سم من الهوست + واحات الأبطال */
  const out = sim.hazards; out.length = 0;
  for (let i = hz.length - 1; i >= 0; i--) {
    const z = hz[i];
    if (Tr > z.t1) { hz.splice(i, 1); continue; }
    if (Tr < z.t0) continue;
    out.push(z);
    if (frozen) { z.next = Tr + z.tick; continue; }
    if (alive && Tr >= z.next && hyp(h.x - z.x, h.y - z.y) <= z.r) { z.next = Tr + z.tick; hurt(z.dmg, 4, 0); }
  }
  const osp = D.heroes.healer.sp;
  for (const p of sim.players) if (p && p.oasisT > 0) out.push({ x: p.x, y: p.y, r: osp.r, kind: 'oasis', slot: p.slot, t0: 0, t1: sim.Tr + p.oasisT });
}

/* ================================================================ الهوست: الوحوش */
function setupMon(m) {
  const d = D.monsters[m.type] || D.monsters.scarab;
  m.d = d; m.r = d.r; m.cr = Math.min(d.r, 7); m.fly = !!d.fly; m.boss = !!d.boss;
  m.elite = !!(m.flags & 1); m.summon = !!(m.flags & 32);
  const df = D.diffs[sim.diff] || D.diffs[0];
  const ch = (m.flags & 64) && !m.boss ? D.champs[(m.flags >> 7) & 3] || D.champs[0] : null;
  m.champ = ch ? 1 + ((m.flags >> 7) & 3) : 0; m.size = ch ? ch.size : 1;
  if (ch && ch.size > 1.5) { m.r = Math.round(d.r * 1.3); m.cr = Math.min(m.r, 8); }
  /* الزعيم الأعظم: 512 أعظم · 1024 درعه شغّال · 2048 و4096 الدرع الأول والثاني صاروا · 8192 قام بحياته الثانية. و16384 على حارس الدرع */
  m.great = m.boss && !!(m.flags & 512); m.shield = m.great && !!(m.flags & 1024); m.life2 = m.great && !!(m.flags & 8192); m.guard = !m.boss && !!(m.flags & 16384);
  if (m.great) { m.size = R.greatSize; m.r = Math.round(d.r * R.greatR); }
  const w = Math.max(1, sim.wave), wl = Math.min(w, R.lateFrom), late = w > R.lateFrom ? 1 + R.late * (w - R.lateFrom) : 1;
  if (m.boss) {
    /* كل لفة على الزعماء الثمانية تساوي دورتين من الحساب القديم. زعماء الأعماق (tier 1) أرقامهم الأساسية أصلاً بقوة الدورة الثانية */
    const lap = Math.max(0, Math.floor((w / 5 - 1) / D.bossIds.length)), tier = d.tier | 0, cyc = lap * 2 + tier;
    m.dmgMul = (1 + R.bossCycleDmg * cyc) / (1 + R.bossCycleDmg * tier) * df.dmg;
    m.hpMul = Math.pow(sim.n, R.bossHpPow) * (1 + R.bossCycleHp * cyc) / (1 + R.bossCycleHp * tier) * df.hp;
    if (m.great) { m.hpMul *= R.greatHp; m.dmgMul *= R.greatDmg * (m.life2 ? R.greatLifeDmg : 1); }
  } else if (d.ai === 'none') { m.dmgMul = 1; m.hpMul = 1; }
  else {
    m.dmgMul = (1 + R.dmgWave * (wl - 1)) * late * (m.elite ? R.eliteDmg : 1) * df.dmg * (ch ? R.champDmg * ch.dmg : 1);
    m.hpMul = (1 + R.hpWave * (wl - 1)) * (1 + R.hpPerN * (sim.n - 1)) * late * (m.elite ? R.eliteHp : 1) * df.hp * (ch ? R.champHp * ch.hp : 1);
  }
  m.speed = d.speed * (m.boss || d.ai === 'none' ? 1 : (1 + Math.min(R.spdMax, R.spdWave * (w - 1))) * df.spd * (ch ? ch.spd : 1));
  m.dmg = Math.round(d.dmg * m.dmgMul);
}
function addMonster(type, x, y, o) {
  const m = { id: sim.nextId++, type, x, y, px: x, py: y, hp: 1, maxHp: 1, st: 'spawn', stT: 0, face: 1, flashT: 0, v: 0,
    flags: 0, slowT: 0, hasteT: 0, hasteMul: 1, spawnDur: R.spawnTele, dead: false, born: sim.T, kx: 0, ky: 0 };
  if (o && o.elite) m.flags |= 1;
  if (o && o.summon) m.flags |= 32;
  if (o && o.great) m.flags |= 512;
  if (o && o.guard) m.flags |= 16384;
  if (o && o.champ > 0) m.flags |= 64 | (((o.champ - 1) & 3) << 7);
  setupMon(m);
  if (m.champ) sim.fx.push({ type: 'champ', mtype: m.type, kind: m.champ - 1 });
  m.maxHp = m.hp = Math.max(1, Math.round(m.d.hp * m.hpMul));
  if (type === 'pot') { m.st = 'walk'; m.v = m.id & 1; m.spawnDur = 0; }
  else {
    if (o && o.quick) m.spawnDur = 0.3;
    sim.telegraphs.push({ shape: 'spawn', kind: 9, x, y, r: m.r + 3, t0: sim.T, t1: sim.T + m.spawnDur, hostile: true, now: sim.T, mid: m.id, dmg: 0 });
    sim.fx.push({ type: 'spawn', x, y });
    seen(type);
  }
  Mobs.init(hx, m);
  sim.monsters.push(m);
  if (m.boss) sim.boss = m;
  return m;
}
function countActive() { let n = 0; for (const m of sim.monsters) if (m.type !== 'pot') n++; return n; }
function addDrop(kind, x, y, v) {
  const p = { x, y };
  W.moveCircle(sim.map, p, 0, 0, 4, false);
  const d = { id: sim.nextId++, x: r1(p.x), y: r1(p.y), kind, v, t0: r3(sim.T) };
  sim.drops.push(d);
  outEv.push([24, d.id, DK.indexOf(kind), d.x, d.y, v, d.t0]);
}
function dropGold(x, y, v) {
  v = Math.floor(v); if (v < 1) return;
  addDrop(v >= 10 ? 'gem' : 'coin', x + (hrnd() - 0.5) * 10, y + (hrnd() - 0.5) * 10, v);
}
/* ---- الزعيم الأعظم */
function bossEv(m, k) { sim.fx.push({ type: 'bossphase', id: m.type, x: m.x, y: m.y, k }); outEv.push([26, MID.indexOf(m.type), k]); }
function greatShield(m) {          /* عتبة صحة ← درع وحراس */
  const th = R.greatShield, i = !(m.flags & 2048) && m.hp <= m.maxHp * th[0] ? 0 : !(m.flags & 4096) && m.hp <= m.maxHp * th[1] ? 1 : -1;
  if (i < 0) return;
  m.flags |= 1024 | 2048 | (i ? 4096 : 0); setupMon(m);
  m.shieldEnd = sim.T + R.greatShieldMax;
  const type = R.greatGuard(sim.wave), n = R.greatGuards(sim.n), a0 = hrnd() * 6.283;
  for (let k = 0; k < n; k++) {
    let x = m.x, y = m.y;
    for (let t = 0; t < 6; t++) {
      const a = a0 + k / n * 6.283 + t * 0.5, ds = m.r + 26 + t * 6, nx = m.x + Math.cos(a) * ds, ny = m.y + Math.sin(a) * ds;
      if (W.free(sim.map, nx, ny, 8, 1)) { x = nx; y = ny; break; }
    }
    addMonster(type, x, y, { summon: true, guard: true, quick: true });
  }
  bossEv(m, 1);
}
function greatTick(m) {            /* الدرع ينكسر لما يموتون الحراس، أو بعد مهلة عشان ما تعلق الجولة */
  if (!(m.shieldEnd > 0)) m.shieldEnd = sim.T + 6;
  if (sim.T < m.shieldEnd && sim.monsters.some(q => q.guard && !q.dead)) return;
  m.flags &= ~1024; setupMon(m); bossEv(m, 3);
}
function greatRise(m) {            /* الحياة الثانية: يقوم بجزء من صحته، أسرع وضربته أقوى، ومعه موجة صدمة حوله */
  m.flags = (m.flags | 8192 | 2048 | 4096) & ~1024; setupMon(m);
  m.hp = Math.max(1, Math.round(m.maxHp * R.greatLife)); m.holdT = sim.T + R.greatHold; m.holdL = sim.lt + R.greatHold;
  Mobs.cancel(m, 0); Mobs.init(hx, m);
  for (const q of sim.monsters.slice()) if (q.guard) kill(q, -1, true);
  hx.attack(m, 1, m.x, m.y, 1.0, m.dmg, m.r + 44);
  bossEv(m, 2);
}
function hostHit(m, dmg, flags, slot) {
  if (m.dead) return;
  if (m.shield || sim.T < (m.holdT || 0)) return;          /* بدرعه، أو لحظة قيامه */
  m.hp -= dmg; m.flashT = 0.1;
  if (flags & 4) m.slowT = 1.5;
  if ((flags & 8) && !m.boss && m.d.ai !== 'none' && m.st !== 'atk' && m.st !== 'spawn') {
    const p = sim.players[slot];
    if (p) { const dx = m.x - p.x, dy = m.y - p.y, d = hyp(dx, dy) || 1; m.kx = dx / d * 80; m.ky = dy / d * 80; }
  }
  if (m.hp <= 0) { if (m.great && !m.life2) greatRise(m); else kill(m, slot); }
  else if (m.great && !m.life2) greatShield(m);
}
function kill(m, slot, quiet) {
  if (m.dead) return;
  m.dead = true;
  const i = sim.monsters.indexOf(m);
  if (i >= 0) sim.monsters.splice(i, 1);
  outEv.push([23, m.id, slot, r3(sim.T)]);
  if (m === sim.boss) sim.boss = null;
  if (!quiet) {
    if (m.type === 'pot') { dropGold(m.x, m.y, R.potGold(sim.depth)); if (hrnd() < R.potHeart) addDrop('heart', m.x, m.y, R.heart); }
    else if (m.boss) {
      const pile = R.bossPile * R.income(sim.wave) * (m.great ? R.greatPile : 1);
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; addDrop('gem', m.x + Math.cos(a) * 16, m.y + Math.sin(a) * 16, Math.ceil(pile / 8)); }
      addDrop('heart', m.x, m.y, R.heart);
      for (const q of sim.monsters.slice()) if (q.type !== 'pot') kill(q, -1, true);
    } else {
      if (!m.summon) { H.goldCarry += m.d.gold * (m.elite ? R.eliteGold : 1) * H.goldScale; const v = Math.floor(H.goldCarry); H.goldCarry -= v; dropGold(m.x, m.y, v); }
      if (m.champ) {
        const pile = R.champPile * R.income(sim.wave);
        for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + 0.6; addDrop('gem', m.x + Math.cos(a) * 11, m.y + Math.sin(a) * 11, Math.ceil(pile / 4)); }
        addDrop('heart', m.x, m.y, R.heart);
      } else if (hrnd() < R.heartChance) addDrop('heart', m.x, m.y, R.heart);
      if (m.d.split) for (let k = 0; k < m.d.split.n; k++) addMonster(m.d.split.type, m.x + (k ? 6 : -6), m.y, { quick: true, summon: true, elite: m.elite });
    }
  }
  onDeath(m, slot);
}
function hostPick(id, slot) {
  const a = sim.drops;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== id) continue;
    if (a[i].kind !== 'heart') sim.teamGold += a[i].v;
    a.splice(i, 1);
    outEv.push([25, id, slot]);
    return;
  }
}
const hx = {
  sim, rnd: () => hrnd(), targets: [], rush: false, hold: 0, n: 1, active: 0,
  attack(m, shape, x, y, windup, dmg, a, b, c, d) {
    const t0 = r3(sim.T), t1 = r3(sim.T + windup);
    x = r1(x); y = r1(y); dmg = Math.round(dmg || 0);
    const ev = [20, m.id, shape, x, y, t0, t1, dmg];
    if (a !== undefined) { a = r3(a); ev.push(a); }
    if (b !== undefined) { b = r3(b); ev.push(b); }
    if (c !== undefined) { c = r3(c); ev.push(c); }
    if (d !== undefined) { d = r3(d); ev.push(d); }
    outEv.push(ev);
    addTele(m.id, shape, x, y, t0, t1, dmg, a, b, c, d);
    return t1;
  },
  shoot(m, kind, x, y, t0, r, life, dmg, speed, off, angles) {
    const ki = PK.indexOf(kind), an = angles.map(r3);
    x = r1(x); y = r1(y); t0 = r3(t0); dmg = Math.round(dmg);
    outEv.push([21, ki, x, y, t0, r, life, dmg, speed, off].concat(an));
    addHostile(ki, x, y, t0, r, life, dmg, speed, off, an);
  },
  hazard(kind, x, y, r, t0, t1, dmg, tick) {
    const ki = HK.indexOf(kind);
    x = r1(x); y = r1(y); t0 = r3(t0); t1 = r3(t1); dmg = Math.round(dmg);
    outEv.push([22, ki, x, y, r, t0, t1, dmg, tick]);
    addHazard(ki, x, y, r, t0, t1, dmg, tick);
  },
  spawn(type, x, y, o) { return countActive() >= R.MAX_ACTIVE + 10 ? null : addMonster(type, x, y, o); },
  kill(m, slot) { kill(m, slot); },
  damage(m, dmg) { hostHit(m, dmg, 0, -1); },
  field(slot) {
    const p = sim.players[slot] || sim.me, tile = Math.floor(p.y / TS) * 64 + Math.floor(p.x / TS);
    if (H.fieldTile[slot] !== tile || !H.fields[slot]) {
      H.fields[slot] = H.fields[slot] ? W.field(sim.map, p.x, p.y, H.fields[slot]) : W.field(sim.map, p.x, p.y);
      H.fieldTile[slot] = tile;
    }
    return H.fields[slot];
  },
  fx(f) {
    if (f.type === 'explode') return;            /* انفجار الدائرة يطلع من التلغراف عند الكل */
    sim.fx.push(f);
    if (f.type === 'bossphase') outEv.push([26, MID.indexOf(f.id)]);
  }
};

/* ================================================================ الهوست: الموجات والمراحل */
function prepWave() {
  H.queue = buildWave(sim.seed, sim.wave, sim.n, sim.diff);
  let g = 0;
  for (const e of H.queue) g += D.monsters[MID[e[0]]].gold * (e[1] ? R.eliteGold : 1);
  H.goldScale = g > 0 ? R.income(sim.wave) / g : 0;
}
function spawnPots() { for (const p of sim.map.pots) addMonster('pot', p.x, p.y); }
function enter(ph, dur) {
  const prev = sim.phase;
  sim.phase = ph; sim.phaseEnd = dur ? sim.T + dur : 0;
  onPhase(ph, prev, false);
}
function startIntro() {
  sim.wave++; sim.n = countPlayers(); sim.q = 0;
  prepWave(); H.goldCarry = 0; H.nextGroup = sim.T + R.intro + 0.1; H.overT = 0;
  sim.left = H.queue.length;
  enter('intro', R.intro);
}
function begin() { if (sim.phase === 'lobby') startIntro(); }
function doRestart() {
  sim.run++;
  for (const m of sim.monsters) m.dead = true;
  sim.monsters.length = 0; sim.drops.length = 0; sim.boss = null;
  setMap(W.mix(sim.seed, sim.run, 0xA11CE), 1);
  sim.wave = 0; sim.teamGold = 0; seenGold = 0;
  spawnPots();
  resetRun(); place(sim.me); floorStart();
  fullDue = true;
  startIntro();
}
function floorStart() { my.soul = playersConn() <= 1 ? 1 : 0; }
function pickSpawn(far) {
  const sp = sim.map.spawns;
  let best = sp[0], bd = -1;
  const ok = [];
  for (const s of sp) {
    let md = 1e9;
    for (const h of sim.players) if (h && h.conn && !h.down) md = Math.min(md, hyp(h.x - s.x, h.y - s.y));
    if (md >= R.spawnFar) ok.push(s);
    if (md > bd) { bd = md; best = s; }
  }
  return far || !ok.length ? best : ok[(hrnd() * ok.length) | 0];
}
function spawnTick() {
  if (sim.q >= H.queue.length) return;
  const active = countActive();
  if (active === 0 && H.nextGroup > sim.T + 0.5) H.nextGroup = sim.T + 0.5;
  if (sim.T < H.nextGroup || active >= R.MAX_ACTIVE) return;
  const total = H.queue.length, per = Math.max(1, Math.ceil(total / (R.window(sim.wave) / R.groupEvery)));
  let k = Math.min(per, total - sim.q, R.MAX_ACTIVE - active);
  const bossWave = sim.wave % 5 === 0, sp = pickSpawn(bossWave);
  while (k-- > 0) {
    const e = H.queue[sim.q++], type = MID[e[0]], d = D.monsters[type];
    let x = sp.x, y = sp.y;
    for (let t = 0; t < 8; t++) {
      const nx = sp.x + (hrnd() - 0.5) * 36, ny = sp.y + (hrnd() - 0.5) * 36;
      if (W.free(sim.map, nx, ny, Math.min(d.r, 7) + 1, d.fly ? 2 : 1)) { x = nx; y = ny; break; }
    }
    const m = addMonster(type, x, y, { elite: e[1], champ: e[2] | 0, great: !!d.boss && sim.wave % R.greatEvery === 0 });
    if (m.boss) { m.spawnDur = 1.2; }
  }
  H.nextGroup = sim.T + R.groupEvery;
}
function endShop() {
  if (sim.wave % 5 === 0) {
    for (const m of sim.monsters) m.dead = true;
    sim.monsters.length = 0; sim.drops.length = 0;
    setMap(W.mix(sim.seed, sim.depth + 1, 0xD0C), sim.depth + 1);
    spawnPots(); place(sim.me); floorStart(); fullDue = true;
    enter('descend', R.descend);
  } else startIntro();
}
function hostPhase(dt) {
  const T = sim.T;
  switch (sim.phase) {
    case 'intro': if (T >= sim.phaseEnd) enter('wave', 0); break;
    case 'wave': {
      spawnTick();
      sim.left = H.queue.length - sim.q + countActive();
      if (sim.left === 0) {
        let g = 0;
        for (const d of sim.drops) if (d.kind !== 'heart') g += d.v;      /* الذهب اللي على الأرض يطير للفريق (onPhase يشيله ويطلع المؤثر) */
        sim.teamGold += g;
        enter('clear', R.clear);
        break;
      }
      let cnt = 0, upN = 0;
      for (const h of sim.players) if (counted(h)) { cnt++; if (!h.down) upN++; }
      if (cnt > 0 && upN === 0) { H.overT += dt; if (H.overT >= R.overHold) enter('over', 0); } else H.overT = 0;
      break;
    }
    case 'clear': if (T >= sim.phaseEnd) enter('shop', humansConn() > 1 || sim.race ? R.shop : 0); break;
    case 'shop': {
      let total = 0, rdy = 0;
      for (const h of sim.players) if (counted(h)) { total++; if (h.ready) rdy++; }
      if (total > 0 && rdy === total) { endShop(); break; }
      if (!sim.phaseEnd && (humansConn() > 1 || sim.race)) sim.phaseEnd = T + R.shop;      /* بالسباق الدكان بوقت حتى لو لحالك */
      if (sim.phaseEnd) {
        if (rdy * 2 >= total && rdy > 0 && sim.phaseEnd - T > R.shopCap) sim.phaseEnd = T + R.shopCap;
        if (T >= sim.phaseEnd) endShop();
      }
      break;
    }
    case 'descend': if (T >= sim.phaseEnd) startIntro(); break;
  }
}
function hostStep(dt) {
  sim.T += dt; sim.Tr = sim.T;
  const ts = hx.targets; ts.length = 0;
  for (const h of sim.players) if (counted(h) && !h.down && !h.shopping) ts.push(h);
  const active = countActive();
  hx.rush = sim.q >= H.queue.length && active <= 3; hx.hold = H.hold; hx.n = sim.n; hx.active = active;
  const list = sim.monsters.slice();
  for (const m of list) {
    if (m.dead) continue;
    m.px = m.x; m.py = m.y;
    if (m.flashT > 0) m.flashT -= dt;
    Mobs.update(hx, m, dt);
    if (m.shield) greatTick(m);
  }
  /* تباعد بسيط عشان ما يتكدسون فوق بعض */
  const a = sim.monsters;
  for (let i = 0; i < a.length; i++) {
    const p = a[i];
    if (p.type === 'pot' || p.st === 'spawn' || p.st === 'atk') continue;
    for (let j = i + 1; j < a.length; j++) {
      const q = a[j];
      if (q.type === 'pot' || q.st === 'spawn' || q.st === 'atk' || p.fly !== q.fly) continue;
      const dx = q.x - p.x, dy = q.y - p.y, min = (p.r + q.r) * 0.85, d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 0.0001) continue;
      const d = Math.sqrt(d2), push = (min - d) * 0.25, ux = dx / d, uy = dy / d;
      const wp = p.boss ? 0 : q.boss ? 2 : 1, wq = q.boss ? 0 : p.boss ? 2 : 1;
      if (wp) W.moveCircle(sim.map, p, -ux * push * wp, -uy * push * wp, p.cr, p.fly);
      if (wq) W.moveCircle(sim.map, q, ux * push * wq, uy * push * wq, q.cr, q.fly);
    }
  }
  hostPhase(dt);
}

/* ================================================================ تغيّر المرحلة (عند الكل) */
function onPhase(ph, prev, quiet) {
  const h = sim.me;
  sim.bossIn = sim.wave ? (5 - sim.wave % 5) % 5 : 5;
  if (prev === 'shop' && ph !== 'shop') closeShop();
  if (ph === 'intro') { recalc(); if (!quiet) sim.fx.push({ type: 'wave', n: sim.wave, boss: sim.wave % 5 === 0 }); }
  else if (ph === 'clear') {
    if (!quiet) sim.fx.push({ type: 'clear', n: sim.wave });
    if (h.down) getUp(R.clearHp, -1);
    let g = 0;
    for (let i = sim.drops.length - 1; i >= 0; i--) if (sim.drops[i].kind !== 'heart') { g += sim.drops[i].v; sim.drops[i].gone = true; sim.drops.splice(i, 1); }
    for (const d of G.drops.values()) if (d.kind !== 'heart') d.gone = true;
    if (g > 0) sim.fx.push({ type: 'coin', x: h.x, y: h.y, v: g });
  } else if (ph === 'shop') { openShop(false); if (!quiet) sim.fx.push({ type: 'shop' }); }
  else if (ph === 'descend') { if (!quiet) sim.fx.push({ type: 'descend', depth: sim.depth }); }
  else if (ph === 'over') { if (!quiet) sim.fx.push({ type: 'over' }); }
}
function creditGold() {
  if (seenGold < 0) { seenGold = sim.teamGold; return; }
  const d = sim.teamGold - seenGold;
  seenGold = sim.teamGold;
  if (d <= 0) return;
  goldFrac += d * (1 + up('luck') / 100);
  const v = Math.floor(goldFrac);
  goldFrac -= v; sim.me.gold += v; my.goldTotal += v;
}

/* ================================================================ السوق (خاص بكل لاعب) */
function rollCards() {
  const h = sim.me;
  const can = id => {
    const u = D.upgrades[id];
    if (u.once && my.ups[id]) return false;
    if (u.cap && (my.ups[id] || 0) >= u.cap) return false;
    return !u.heroes || u.heroes.includes(h.hero);
  };
  const rarOf = rr => (rr < R.rarity.common ? 'common' : rr < R.rarity.common + R.rarity.rare ? 'rare' : 'epic');
  const card = (id, rar) => ({ id, rarity: rar, price: Math.round(D.upgrades[id].base[rar] * (1 + R.priceStep * my.bought)), sold: false });
  const cards = [];
  if (sim.daily || sim.race) {
    /* تحدي اليوم والسباق: الكروت من البذرة (نفس الموجة ونفس عدد التبديلات = نفس الكروت لكل اللاعبين).
       كل خانة لها بذرتها وتسحب من القائمة الكاملة، فاللي ما يقدر ياخذ تطويرة (عنده، أو وصل حدّها) تتغير عليه خانتها بس، مو كل الدكاكين اللي بعدها. */
    const all = D.upgradeIds;
    for (let slot = 0; slot < 3; slot++) {
      const rnd = W.rng(W.mix(sim.seed, sim.wave, 0x5B0B + my.rerolls * 4 + slot));
      for (let guard = 0; guard < 40; guard++) {
        const id = all[(rnd() * all.length) | 0], rar = rarOf(rnd() * 100);
        if (!can(id) || D.upgrades[id].val[rar] === undefined || cards.some(c => c.id === id)) continue;
        cards.push(card(id, rar)); break;
      }
    }
    return cards;
  }
  const pool = D.upgradeIds.filter(can);
  for (let guard = 0; cards.length < 3 && pool.length && guard < 40; guard++) {
    const k = (rand() * pool.length) | 0, id = pool[k], rar = rarOf(rand() * 100);
    if (D.upgrades[id].val[rar] === undefined) continue;
    pool.splice(k, 1);
    cards.push(card(id, rar));
  }
  return cards;
}
function openShop(priv) {
  const sh = sim.shop, h = sim.me;
  if (sh.open && my.priv && !priv) { my.priv = 0; h.protect = Math.min(h.protect, R.reviveProtect); sh.ready = false; h.ready = false; return; }
  sh.open = true; sh.ready = false; h.ready = false; my.rerolls = 0;
  sh.rerollPrice = R.reroll; sh.potionPrice = R.potion + R.potionStep * my.potions;
  sh.cards = rollCards();
  my.priv = priv ? sim.lt + R.joinProtect : 0;
  if (priv) h.protect = R.joinProtect;
  sh.event = null; sh.free = false;
  if (!priv && !noEvent) rollEvent();
}
/* حدث الدكان: نوعه ثابت من (الخريطة، الموجة) فكل الربع يشوفون نفس الحدث، وكل واحد يقرر لنفسه */
function rollEvent() {
  const sh = sim.shop, h = sim.me;
  if (sim.wave < R.eventFrom) return;
  const er = W.rng(W.mix(sim.seed, sim.wave, 0xE7E + sim.run));
  if (er() >= R.eventChance) return;
  let tot = 0; for (const k in D.events) tot += D.events[k].w;
  let r = er() * tot, kind = 'chest';
  for (const k in D.events) { r -= D.events[k].w; if (r <= 0) { kind = k; break; } }
  const base = D.heroes[h.hero].hp, cost = Math.round(base * R.bloodHp);
  if (kind === 'oasis' && h.hp >= h.maxHp) kind = 'chest';
  if (kind === 'blood' && my.pactHp + cost > base * R.bloodMax) kind = 'chest';
  const ev = { kind, done: false, g: 0, hp: 0 };
  if (kind === 'chest') sh.free = true;
  else if (kind === 'oasis') { if (!h.down) h.hp = h.maxHp; ev.done = true; }
  else if (kind === 'blood') { ev.g = Math.round(R.bloodGold * R.income(sim.wave)); ev.hp = cost; }
  sh.event = ev;
  sim.fx.push({ type: 'event', kind });
}
function takeEvent() {
  const sh = sim.shop, h = sim.me, ev = sh.event;
  if (!sh.open || !ev || ev.done || !D.events[ev.kind].ask) return false;
  if (ev.kind === 'blood') { h.gold += ev.g; my.goldTotal += ev.g; my.pactHp += ev.hp; recalc(); }
  else if (ev.kind === 'rage') my.rageWave = sim.wave + 1;
  ev.done = true; my.idleT = 0;
  sim.fx.push({ type: 'event', kind: ev.kind, taken: true });
  return true;
}
function closeShop() {
  const h = sim.me;
  sim.shop.open = false; sim.shop.ready = false; h.ready = false;
  if (my.priv) { my.priv = 0; h.protect = Math.min(h.protect, R.reviveProtect); }
}
function buy(i) {
  const sh = sim.shop, h = sim.me, c = sh.cards[i];
  const price = sh.free ? 0 : c ? c.price : 0;
  if (!sh.open || !c || c.sold || h.gold < price) return false;
  const u = D.upgrades[c.id], had = D.combos.filter(k => combo(k.id)).map(k => k.id);
  h.gold -= price; c.sold = true; my.idleT = 0;
  if (sh.free) sh.free = false; else my.bought++;          /* الكرت المجاني ما يغلّي الباقي */
  my.ups[c.id] = (my.ups[c.id] || 0) + u.val[c.rarity];
  recalc();
  for (const k of D.combos) if (combo(k.id) && !had.includes(k.id)) sim.fx.push({ type: 'combo', id: k.id });
  for (const o of sh.cards) if (!o.sold) o.price = Math.round(D.upgrades[o.id].base[o.rarity] * (1 + R.priceStep * my.bought));
  sim.fx.push({ type: 'buy', id: c.id });
  return true;
}
function buyPotion() {
  const sh = sim.shop, h = sim.me;
  if (!sh.open || h.gold < sh.potionPrice || h.hp >= h.maxHp) return false;
  h.gold -= sh.potionPrice; my.potions++; my.idleT = 0;
  sh.potionPrice = R.potion + R.potionStep * my.potions;
  if (h.down) getUp(R.potionHeal, -1); else heal(h.maxHp * R.potionHeal);
  sim.fx.push({ type: 'buy', id: 'potion' });
  return true;
}
function reroll() {
  const sh = sim.shop, h = sim.me;
  if (!sh.open || h.gold < sh.rerollPrice) return false;
  h.gold -= sh.rerollPrice; my.rerolls++; my.idleT = 0;
  sh.rerollPrice = R.reroll + R.rerollStep * my.rerolls;
  sh.cards = rollCards();
  return true;
}
function setReady(on) {
  const sh = sim.shop;
  if (!sh.open) return;
  sh.ready = !!on; sim.me.ready = !!on; if (on) my.idleT = 0;
  if (on && my.priv) closeShop();
}

/* ================================================================ الأبطال الثانيين (عرض) */
function onState(h, p) {
  h.buf.push({ t: sim.lt, x: p[0], y: p[1], aim: p[2] / 100 });
  if (h.buf.length > 8) h.buf.shift();
  const f = p[5], wasDown = h.down;
  h.hp = p[3]; h.maxHp = p[4];
  h.down = !!(f & 1); h.afk = !!(f & 2); h.ready = !!(f & 4); h.protect = f & 8 ? 1 : 0; h.oasisT = f & 16 ? 1 : 0; h.falcon = !!(f & 32); h.shopping = !!(f & 64);
  h.kills = p[6] | 0; h.revives = p[7] | 0; h.healed = p[8] | 0; h.reviveP = (p[9] || 0) / 100;
  if (!h.seen) { h.seen = true; h.x = h.px = p[0]; h.y = h.py = p[1]; h.aim = p[2] / 100; }
  else if (h.down !== wasDown) sim.fx.push({ type: h.down ? 'down' : 'revive', slot: h.slot, x: h.x, y: h.y });
  h.lastP = sim.lt;
}
function remoteStep(dt) {
  const t = sim.lt - 0.15;
  for (const h of sim.players) {
    if (!h || h.me) continue;
    h.px = h.x; h.py = h.y;
    const b = h.buf;
    if (b.length) {
      let i = b.length - 1;
      while (i > 0 && b[i].t > t) i--;
      const a = b[i], c = b[i + 1];
      if (c && c.t > a.t && t > a.t) {
        const f = Math.min(1, (t - a.t) / (c.t - a.t));
        h.x = a.x + (c.x - a.x) * f; h.y = a.y + (c.y - a.y) * f; h.aim = a.aim + angDiff(c.aim, a.aim) * f;
      } else { h.x += (a.x - h.x) * 0.3; h.y += (a.y - h.y) * 0.3; h.aim = a.aim; }
    }
    if (Math.abs(Math.cos(h.aim)) > 0.15) h.face = Math.cos(h.aim) < 0 ? -1 : 1;
    if (h.atkT > 0) h.atkT -= dt;
    if (h.flashT > 0) h.flashT -= dt;
    if (h.emote && sim.lt >= h.emote.until) h.emote = null;
    const an = h.down ? 'down' : h.atkT > 0 ? 'atk' : (hyp(h.x - h.px, h.y - h.py) > 0.15 ? 'walk' : 'idle');
    if (an !== h.anim) { h.anim = an; h.animT = 0; } else h.animT += dt;
  }
}

/* ================================================================ النسخ: الهوست يرسل */
function snapshot(full) {
  let rb = 0;
  for (const h of sim.players) if (h && h.ready) rb |= 1 << h.slot;
  const s = { t: r3(sim.T), r: sim.run, sd: sim.seed, d: sim.depth, w: sim.wave, ph: PH.indexOf(sim.phase), pe: r3(sim.phaseEnd),
    n: sim.n, q: sim.q, ni: sim.nextId, l: sim.left, g: sim.teamGold, rb, df: sim.diff, m: [] };
  for (const m of sim.monsters) {
    if (m.type === 'pot' && !full) continue;
    const stf = ST.indexOf(m.st) | (m.face < 0 ? 4 : 0) | (m.slowT > 0 ? 8 : 0) | (m.hasteT > 0 ? 16 : 0);
    const row = [m.id, Math.round(m.x), Math.round(m.y), Math.max(1, Math.ceil(m.hp)), stf];
    if (full || m.boss || m.born >= lastFull) row.push(MID.indexOf(m.type), Math.ceil(m.maxHp), m.flags);
    s.m.push(row);
  }
  if (full) {
    s.f = 1;
    s.dr = sim.drops.map(d => [d.id, DK.indexOf(d.kind), d.x, d.y, d.v, d.t0]);
    s.hz = hz.map(z => [HK.indexOf(z.kind), z.x, z.y, z.r, z.t0, z.t1, z.dmg, z.tick]);
    lastFull = sim.T; fullDue = false;
  }
  return s;
}
function heroState() {
  const h = sim.me;
  const f = (h.down ? 1 : 0) | (h.afk ? 2 : 0) | (h.ready ? 4 : 0) | (h.protect > 0 ? 8 : 0) | (h.oasisT > 0 ? 16 : 0) | (h.falcon ? 32 : 0) | (h.shopping ? 64 : 0);
  const p = [r1(h.x), r1(h.y), Math.round(h.aim * 100), Math.max(0, Math.ceil(h.hp)), h.maxHp, f, h.kills, h.revives, Math.round(h.healed)];
  if (h.down) p.push(Math.round(h.reviveP * 100));
  return p;
}
let helloT = -9;
function flush(dt) {
  if (sim.role === 'solo') { outEv.length = 0; claims.clear(); picks.length = 0; return; }
  flushT -= dt;
  if (flushT > 0) return;
  const host = sim.role === 'host';
  flushT += host ? 1 / 12 : 0.1;
  if (flushT < -0.2) flushT = 0;
  const pkt = { p: heroState() }, e = outEv;
  outEv = [];
  if (claims.size) { e.push([10].concat(Array.from(claims.values()))); claims.clear(); }
  if (picks.length) { e.push([11].concat(picks)); picks = []; }
  if (!host && (!sim.ready || G.needFull) && sim.lt - helloT > 0.5) { helloT = sim.lt; e.push([14]); }
  if (e.length) pkt.e = e;
  if (host) { pktN++; if (fullDue || (pktN & 1) === 0) pkt.s = snapshot(fullDue || sim.T - lastFull >= 2); }
  sim.netOut = pkt;
}

/* ================================================================ النسخ: الضيف يستقبل */
function mkGuestMon(row) {
  const m = { id: row[0], type: MID[row[5]] || 'scarab', x: row[1], y: row[2], px: row[1], py: row[2], hp: row[3], hpNet: row[3],
    maxHp: row[6], st: ST[row[4] & 3], stT: 0, face: 1, flashT: 0, v: row[0] & 1, flags: row[7] | 0, slowT: 0, hasteT: 0, hasteMul: 1,
    spawnDur: R.spawnTele, dead: false, born: 0, kx: 0, ky: 0, buf: [], goneAt: 0, vis: false, pred: 0, hitT: -9 };
  setupMon(m);
  if (m.champ && m.hp >= m.maxHp) sim.fx.push({ type: 'champ', mtype: m.type, kind: m.champ - 1 });
  return m;
}
function resetGuest() {
  G.mons.clear(); G.drops.clear(); G.hq.length = 0; G.evq.length = 0; G.needFull = true; G.lastSnapT = 0;
  sim.monsters.length = 0; sim.drops.length = 0; sim.boss = null;
  for (let i = sim.telegraphs.length - 1; i >= 0; i--) if (!sim.telegraphs[i].local) sim.telegraphs.splice(i, 1);
  for (let i = sim.projs.length - 1; i >= 0; i--) if (sim.projs[i].hostile) sim.projs.splice(i, 1);
  hostile.length = 0; sweeps.length = 0;
}
function placeNearMate() {
  const h = sim.me;
  place(h);
  for (const p of sim.players) {
    if (!p || p.me || !p.seen || p.down || !p.conn) continue;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283 + h.slot, x = p.x + Math.cos(a) * 14, y = p.y + Math.sin(a) * 14;
      if (W.free(sim.map, x, y, HR, 1)) { h.x = h.px = x; h.y = h.py = y; return; }
    }
  }
}
function applyImport(o) {
  const h = sim.me;
  const ups = {}, src = o.ups && typeof o.ups === 'object' ? o.ups : {};
  for (const id of D.upgradeIds) { const v = +src[id]; if (v > 0 && isFinite(v)) ups[id] = Math.min(v, 9999); }
  const nn = v => Math.max(0, v | 0);
  my.ups = ups; my.bought = nn(o.bought); my.potions = nn(o.potions); my.goldTotal = nn(o.goldTotal);
  my.pactHp = Math.min(nn(o.pact), Math.round(D.heroes[h.hero].hp * R.bloodMax)); my.rageWave = o.rage > 0 ? o.rage | 0 : -1;
  h.gold = nn(o.gold); h.kills = nn(o.kills); h.revives = nn(o.revives); h.healed = nn(o.healed);
  recalc();
  if (o.hpFrac === 0) { h.hp = 0; h.down = true; h.reviveP = 0; my.resT = 0; }
  else h.hp = Math.max(1, Math.round(h.maxHp * (o.hpFrac > 0 ? Math.min(1, o.hpFrac) : 0.5)));      /* طلع وهو طايح: يرجع طايح، ما يقوم ببلاش */
  sim.fx.push({ type: 'restored' });
}
function applyHeader(s, first) {
  const ph = PH[s.ph] || 'lobby', prev = sim.phase, runCh = first || s.r !== sim.run;
  const mapCh = runCh || s.sd !== sim.seed || s.d !== sim.depth || !sim.map;
  const df = Math.max(0, Math.min(D.diffs.length - 1, s.df | 0));
  if (df !== sim.diff) { sim.diff = df; for (const m of sim.monsters) setupMon(m); }
  sim.wave = s.w; sim.n = s.n; sim.q = s.q; sim.nextId = s.ni; sim.left = s.l; sim.phaseEnd = s.pe;
  if (runCh) { sim.run = s.r; if (!first) resetRun(); seenGold = -1; }
  if (mapCh) { setMap(s.sd, s.d); if (!first) { place(sim.me); floorStart(); } }
  sim.teamGold = s.g; creditGold();
  if (first) {
    sim.ready = true; sim.phase = ph;
    const imp = pendingImport, h = sim.me;
    pendingImport = null;
    placeNearMate(); h.protect = Math.max(h.protect, 3);
    if (imp && imp.run === s.r && imp.hero === h.hero) applyImport(imp);
    else if (s.w >= 2) {
      const g = R.catchUp(s.w);
      h.gold += g; my.goldTotal += g; sim.fx.push({ type: 'catchup', v: g });
      if (ph === 'intro' || ph === 'wave' || ph === 'clear') openShop(true);
    }
    onPhase(ph, 'lobby', true);
    return;
  }
  if (ph !== prev || runCh) { sim.phase = ph; onPhase(ph, prev, false); }
}
function onSnap(s) {
  if (s.t <= G.lastSnapT) { if (G.lastSnapT - s.t < 1) return; resetGuest(); }
  if (!sim.ready && !s.f) return;
  G.lastSnapT = s.t; G.hdr = s;
  if (!sim.ready) { sim.T = Math.max(sim.T, s.t); sim.Tr = sim.T - INTERP; applyHeader(s, true); }
  else G.hq.push(s);
  if (s.f) G.needFull = false;
  const got = new Set();
  for (const row of s.m) {
    let m = G.mons.get(row[0]);
    if (!m) {
      if (row.length < 8) { G.needFull = true; continue; }
      m = mkGuestMon(row); G.mons.set(m.id, m);
    }
    got.add(m.id);
    const b = m.buf;
    if (b.length && b[b.length - 1].t >= s.t) b.length = 0;
    b.push({ t: s.t, x: row[1], y: row[2], st: row[4] & 3, face: row[4] & 4 ? -1 : 1 });
    if (b.length > 8) b.shift();
    m.hpNet = row[3]; m.goneAt = 0; m.slowT = row[4] & 8 ? 1 : 0;
    if (row.length >= 8) {
      m.maxHp = row[6];
      if (m.flags !== row[7]) {
        const was = m.flags; m.flags = row[7] | 0; setupMon(m);
        /* الزعيم الأعظم قام بحياته الثانية: صحته رجعت فوق، فناخذ رقم الهوست على طول وما نتوقع ضربات لين تخلص لحظة قيامه */
        if ((m.flags & 8192) && !(was & 8192)) { m.hp = row[3]; m.hitT = -9; m.pred = 0; m.holdL = sim.lt + R.greatHold; }
      }
    }
  }
  for (const m of G.mons.values()) if (!got.has(m.id) && !m.goneAt && (s.f || m.type !== 'pot')) m.goneAt = s.t;
  if (s.f) {
    const ids = new Set();
    for (const d of s.dr || []) { ids.add(d[0]); if (!G.drops.has(d[0])) G.drops.set(d[0], { id: d[0], kind: DK[d[1]] || 'coin', x: d[2], y: d[3], v: d[4], t0: d[5], gone: false }); }
    for (const d of G.drops.values()) if (!ids.has(d.id) && d.t0 < s.t - 0.5) G.drops.delete(d.id);
    if (!hz.length && s.hz) for (const z of s.hz) addHazard(z[0], z[1], z[2], z[3], z[4], z[5], z[6], z[7]);
  }
}
function worldEvent(ev) {
  switch (ev[0]) {
    case 20: {
      const Tr = sim.Tr, t0 = ev[5], t1 = ev[6];
      if (Tr > t1 + 0.5) break;
      addTele(ev[1], ev[2], ev[3], ev[4], t0, Math.max(t1, Tr + Math.min(t1 - t0, 0.3)), ev[7], ev[8], ev[9], ev[10], ev[11]);
      break;
    }
    case 21: addHostile(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9], ev.slice(10)); break;
    case 22: addHazard(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8]); break;
    case 23: {
      const m = G.mons.get(ev[1]);
      if (m) { G.mons.delete(m.id); m.dead = true; if (m.vis || m.buf.length) onDeath(m, ev[2]); }
      break;
    }
    case 24: if (!G.drops.has(ev[1])) G.drops.set(ev[1], { id: ev[1], kind: DK[ev[2]] || 'coin', x: ev[3], y: ev[4], v: ev[5], t0: ev[6], gone: false }); break;
    case 25: G.drops.delete(ev[1]); break;
    case 26: sim.fx.push({ type: 'bossphase', id: MID[ev[1]], x: sim.boss ? sim.boss.x : 0, y: sim.boss ? sim.boss.y : 0, k: ev[2] | 0 }); break;
  }
}
function guestStep(dt) {
  sim.T += dt; sim.Tr = sim.T - INTERP;
  const Tr = sim.Tr;
  while (G.hq.length && G.hq[0].t <= Tr) applyHeader(G.hq.shift(), false);
  while (G.evq.length && G.evq[0][0] <= Tr) worldEvent(G.evq.shift()[1]);
  const out = sim.monsters;
  out.length = 0; sim.boss = null;
  for (const m of G.mons.values()) {
    if (m.goneAt && Tr >= m.goneAt) { G.mons.delete(m.id); continue; }
    const b = m.buf;
    if (!b.length || Tr < b[0].t) continue;
    let i = b.length - 1;
    while (i > 0 && b[i].t > Tr) i--;
    const a = b[i], c = b[i + 1];
    m.px = m.x; m.py = m.y;
    if (c) { const f = (Tr - a.t) / (c.t - a.t); m.x = a.x + (c.x - a.x) * f; m.y = a.y + (c.y - a.y) * f; }
    else { m.x = a.x; m.y = a.y; }
    if (!m.vis) {
      m.vis = true; m.px = m.x; m.py = m.y;
      if (m.type !== 'pot') {
        seen(m.type);
        if (a.st === 0) { sim.telegraphs.push({ shape: 'spawn', kind: 9, x: m.x, y: m.y, r: m.r + 3, t0: Tr, t1: Tr + m.spawnDur, hostile: true, now: Tr, mid: m.id, dmg: 0 }); sim.fx.push({ type: 'spawn', x: m.x, y: m.y }); }
      }
    }
    const st = ST[a.st];
    if (st !== m.st) { m.st = st; m.stT = 0; } else m.stT += dt;
    m.face = a.face;
    while (b.length > 2 && b[1].t <= Tr) b.shift();
    if (m.flashT > 0) m.flashT -= dt;
    if (m.pred) {
      if (sim.lt - m.pred < 1.2) continue;       /* توقعت موته: أخفيه لين يأكد الهوست */
      m.pred = 0; m.hp = m.hpNet;
    } else if (sim.lt - m.hitT < 0.6) m.hp = Math.min(m.hp, m.hpNet);
    else { if (m.hpNet < m.hp - 0.5) m.flashT = 0.1; m.hp = m.hpNet; }
    out.push(m);
    if (m.boss) sim.boss = m;
  }
  for (const t of sweeps) {                      /* الاندفاع: موقع الوحش من مسار الضربة بالضبط */
    const m = G.mons.get(t.mid);
    if (!m || !m.vis) continue;
    const f = Math.max(0, Math.min(1, (Tr - t.t1) / t.dur));
    m.x = t.x + Math.cos(t.dir) * t.len * f; m.y = t.y + Math.sin(t.dir) * t.len * f;
    if (m.st !== 'atk') { m.st = 'atk'; m.stT = 0; }
  }
  const dr = sim.drops;
  dr.length = 0;
  for (const d of G.drops.values()) if (!d.gone && Tr >= d.t0) dr.push(d);
}
function onEvent(from, ev, fromHost, h) {
  const host = sim.role !== 'guest';
  switch (ev[0]) {
    case 1: {
      if (!h || !sim.map) break;
      const kind = PK[ev[1]] || 'arrow', n = Math.min(9, ev[5] | 0), step = +ev[6] || 0, speed = +ev[7] || 200, range = +ev[8] || 150;
      for (let i = 0; i < n; i++) {
        const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2), a = ev[4] + k * step;
        sim.projs.push({ x: ev[2], y: ev[3], px: ev[2], py: ev[3], vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 3, kind, slot: from,
          mine: false, ghost: true, hostile: false, dmg: 0, left: range, pierce: 0, hit: null, splash: 0, splashMul: 0, homing: 0 });
      }
      h.atkT = 0.2; sim.fx.push({ type: 'shoot', x: ev[2], y: ev[3], hero: h.hero, slot: from });
      break;
    }
    case 2: if (h) { h.atkT = 0.2; sim.fx.push({ type: 'swing', x: h.x, y: h.y, aim: ev[1], slot: from }); } break;
    case 3:
      if (!h) break;
      h.atkT = 0.25; sim.fx.push({ type: 'special', x: h.x, y: h.y, hero: h.hero, slot: from });
      if (ev.length >= 5) sim.telegraphs.push({ shape: 'circle', x: ev[1], y: ev[2], r: ev[3], t0: sim.lt, t1: sim.lt + ev[4], hostile: false, now: sim.lt, local: true, meteor: true, mine: false });
      break;
    case 4: if (h) { h.emote = { i: ev[1] & 3, until: sim.lt + 2.5 }; sim.fx.push({ type: 'emote', slot: from, i: ev[1] & 3, x: h.x, y: h.y }); } break;
    case 5: if (ev[1] === sim.mySlot) sim.me.healed += +ev[2] || 0; break;
    case 6: if (ev[1] === sim.mySlot) sim.me.revives++; break;
    case 10: if (host) for (let i = 1; i < ev.length; i++) { const c = ev[i], m = findMon(c[0]); if (m) hostHit(m, +c[1] || 0, c[2] | 0, from); } break;
    case 11: if (host) for (let i = 1; i < ev.length; i++) hostPick(ev[i], from); break;
    case 12: if (host && sim.pub) begin(); break;
    case 13: if (host && sim.phase === 'over') doRestart(); break;
    case 14: if (host) fullDue = true; break;
    default:
      if (ev[0] >= 20 && fromHost && !host && sim.ready) { if (ev[0] === 23) G.evq.push([ev[3], ev]); else worldEvent(ev); }
  }
}

/* ================================================================ تبديل الدور */
function promote() {
  if (!sim.ready || !sim.map) {
    setMap(sim.seed, 1); spawnPots(); sim.ready = true; seenGold = 0; place(sim.me); fullDue = true;
    if (sim.pub) begin();
    return;
  }
  while (G.hq.length) applyHeader(G.hq.shift(), false);
  sim.Tr = sim.T;
  const list = [];
  for (const g of G.mons.values()) {
    if (g.goneAt || !g.buf.length) continue;
    const b = g.buf[g.buf.length - 1];
    g.x = g.px = b.x; g.y = g.py = b.y; g.hp = g.hpNet; g.pred = 0; g.dead = false; g.born = 0;
    g.st = b.st === 0 ? 'spawn' : 'walk'; g.stT = 0; g.spawnDur = R.spawnTele;
    setupMon(g); Mobs.init(hx, g);
    list.push(g);
  }
  sim.monsters.length = 0; sim.boss = null;
  for (const m of list) { sim.monsters.push(m); if (m.boss) sim.boss = m; }
  sim.drops.length = 0;
  for (const d of G.drops.values()) if (!d.gone) sim.drops.push(d);
  prepWave(); H.goldCarry = 0; H.nextGroup = sim.T + 1; H.hold = sim.T + 0.5; H.overT = 0;
  for (let i = sim.telegraphs.length - 1; i >= 0; i--) if (!sim.telegraphs[i].local) sim.telegraphs.splice(i, 1);
  for (let i = sim.projs.length - 1; i >= 0; i--) if (sim.projs[i].hostile) sim.projs.splice(i, 1);
  hostile.length = 0; sweeps.length = 0;
  for (const c of claims.values()) { const m = findMon(c[0]); if (m) hostHit(m, c[1], c[2], sim.mySlot); }
  claims.clear();
  for (const id of picks) hostPick(id, sim.mySlot);
  picks = [];
  G.mons.clear(); G.drops.clear(); G.hq.length = 0; G.evq.length = 0;
  hrnd = W.rng(W.mix(sim.seed, sim.nextId, sim.mySlot + 7));
  fullDue = true; lastFull = -9; pktN = 0;
}
function setRole(role) {
  if (role === sim.role) return;
  const prev = sim.role;
  sim.role = role;
  if (role === 'guest') { H.queue = []; resetGuest(); G.hdr = null; }
  else if (prev === 'guest') promote();
}
function setRoster(ro) {
  const got = [0, 0, 0, 0];
  for (const r of ro || []) {
    const s = r.slot;
    if (!(s >= 0 && s <= 3)) continue;
    got[s] = 1;
    let h = sim.players[s];
    const conn = r.conn !== false;
    /* الخانة صارت للاعب ثاني (القديم طلع وما رجع): نبدأ له بطل جديد ببطله هو */
    if (h && !h.me && r.pid && h.pid && r.pid !== h.pid) { sim.fx.push({ type: 'leave', slot: s, name: h.name }); h = sim.players[s] = null; }
    if (!h) {
      h = sim.players[s] = mkHero(s, r.name, r.hero, conn); h.pid = r.pid; h.skin = r.sk | 0; h.bot = !!r.bot;
      if (rosterInit) sim.fx.push({ type: 'join', slot: s, name: h.name });
      continue;
    }
    if (!h.pid) h.pid = r.pid;
    h.name = r.name || h.name; h.skin = r.sk | 0; h.bot = !!r.bot;
    if (!h.me && conn && !h.conn) sim.fx.push({ type: 'back', slot: s, name: h.name });
    h.conn = h.me ? true : conn;
    if (r.hero !== h.hero && D.heroes[r.hero] && (sim.phase === 'lobby' || sim.phase === 'over')) {
      h.hero = r.hero;
      if (h.me) { recalc(); if (sim.phase === 'lobby') h.hp = h.maxHp; }
    }
  }
  for (let s = 0; s < 4; s++) {
    const h = sim.players[s];
    if (h && !got[s] && !h.me) { sim.fx.push({ type: 'leave', slot: s, name: h.name }); sim.players[s] = null; }
  }
  rosterInit = true;
}

/* ================================================================ الخطوة */
function step(dt) {
  sim.lt += dt;
  if (sim.role === 'guest') {
    if (!sim.ready) { sim.T += dt; remoteStep(dt); flush(dt); return; }
    guestStep(dt);
  } else hostStep(dt);
  sim.phaseLeft = sim.phaseEnd ? Math.max(0, sim.phaseEnd - sim.Tr) : 0;
  remoteStep(dt);
  heroStep(dt);
  projStep(dt);
  teleStep();
  if (sim.role !== 'guest') creditGold();
  frozen = false;
  flush(dt);
}

sim.setInput = i => {
  input.mx = +i.mx || 0; input.my = +i.my || 0;
  input.aim = typeof i.aim === 'number' && isFinite(i.aim) ? i.aim : null;
  input.aimDist = typeof i.aimDist === 'number' ? i.aimDist : null;
  input.aimAuto = !!i.aimAuto; input.fire = !!i.fire; input.autoFire = !!i.autoFire; input.special = !!i.special;
};
sim.step = step;
sim.skip = gap => {
  if (sim.role === 'guest' || !(gap > 0)) return;
  sim.T += gap; sim.Tr = sim.T; frozen = true;
  if (gap > 0.5) {
    for (const m of sim.monsters) Mobs.cancel(m, 0.5);
    H.hold = sim.T + 0.5; H.nextGroup = Math.max(H.nextGroup, sim.T + 0.5);
    for (let i = sim.telegraphs.length - 1; i >= 0; i--) if (!sim.telegraphs[i].local && sim.telegraphs[i].shape !== 'spawn') sim.telegraphs.splice(i, 1);
    sweeps.length = 0;
  }
};
sim.setClock = t => {
  if (sim.role !== 'guest' || !(t > 0)) return;
  const d = t - sim.T;
  if (Math.abs(d) > 0.25) { sim.T = t; if (d > 0.4) frozen = true; } else sim.T += d * 0.15;
};
sim.setRole = setRole;
sim.wantFull = () => { fullDue = true; };          /* متفرج بالسباق يبي الصورة كاملة */
sim.setRoster = setRoster;
sim.setRoom = r => { sim.pub = !!(r && r.pub); if (sim.pub && sim.role !== 'guest') begin(); };
sim.setDiff = d => { d = Math.max(0, Math.min(D.diffs.length - 1, d | 0)); if (sim.role === 'guest' || sim.phase !== 'lobby' || sim.pub || d === sim.diff) return false; sim.diff = d; fullDue = true; return true; };
sim.requestStart = () => { if (sim.role === 'guest') outEv.push([12]); else begin(); };
sim.requestRestart = () => { if (sim.role === 'guest') outEv.push([13]); else if (sim.phase === 'over') doRestart(); };
sim.emote = doEmote;
sim.buy = buy; sim.buyPotion = buyPotion; sim.reroll = reroll; sim.setReady = setReady; sim.takeEvent = takeEvent;
sim.combos = () => D.combos.filter(k => combo(k.id)).map(k => k.id);
sim.onNet = (from, pkt, fromHost) => {
  if (!pkt || typeof pkt !== 'object' || from === sim.mySlot || !(from >= 0 && from <= 3)) return;
  /* القناة عامة: أي رسالة خربانة أو مزوّرة نتجاهلها وما نخليها تطيّح اللعبة */
  try {
    const h = sim.players[from];
    if (Array.isArray(pkt.p) && h) onState(h, pkt.p);
    if (Array.isArray(pkt.e)) for (const ev of pkt.e) if (Array.isArray(ev)) onEvent(from, ev, fromHost, h);
    const sn = pkt.s;
    if (sn && typeof sn === 'object' && fromHost && sim.role === 'guest' && isFinite(sn.t) && Array.isArray(sn.m)) onSnap(sn);
  } catch (e) { if (typeof console !== 'undefined') console.warn('srd net', e); }
};
sim.summary = () => {
  const h = sim.me;
  return { wave: sim.wave, depth: sim.depth, diff: sim.diff, daily: sim.daily, race: sim.race, kills: h.kills, gold: my.goldTotal, time: Math.round(my.time), hero: h.hero,
    healed: Math.round(h.healed), revives: h.revives,
    team: sim.players.filter(Boolean).map(p => ({ slot: p.slot, name: p.name, hero: p.hero, kills: p.kills, revives: p.revives, healed: Math.round(p.healed) })) };
};
sim.exportMe = () => {
  const h = sim.me;
  return { run: sim.run, wave: sim.wave, hero: h.hero, ups: Object.assign({}, my.ups), bought: my.bought, potions: my.potions,
    gold: h.gold, goldTotal: my.goldTotal, kills: h.kills, revives: h.revives, healed: Math.round(h.healed), hpFrac: r3(h.hp / h.maxHp),
    pact: my.pactHp, rage: my.rageWave };
};
sim.importMe = o => { if (o && typeof o === 'object') pendingImport = o; };
/* ---- «كمّل جولتك» (لحالك أو مع الرفيق الآلي): نقطة حفظ عند أول الموجة وبالدكان، والرجوع منها.
   at:'wave' = نبدأ الموجة wave من أولها. at:'shop' = الموجة wave خلصت ونفتح دكانها (بنفس كروته لو كان مفتوح). */
sim.exportRun = () => {
  const ph = sim.phase;
  if (sim.role === 'guest' || sim.daily || sim.race || ph === 'lobby' || ph === 'over') return null;
  const me = sim.exportMe(); me.time = Math.round(my.time); me.soul = my.soul; me.soulWave = my.soulWave;
  const o = { seed: sim.seed, depth: sim.depth, run: sim.run, diff: sim.diff, at: ph === 'clear' || ph === 'shop' ? 'shop' : 'wave', wave: sim.wave + (ph === 'descend' ? 1 : 0), me, pots: [] };
  for (const m of sim.monsters) if (m.type === 'pot' && !m.dead) o.pots.push([Math.round(m.x), Math.round(m.y)]);
  const sh = sim.shop;
  if (ph === 'shop' && sh.open) o.shop = { cards: sh.cards.map(c => ({ id: c.id, rarity: c.rarity, price: c.price, sold: !!c.sold })), rr: my.rerolls, free: !!sh.free,
    ev: sh.event ? { kind: sh.event.kind, done: !!sh.event.done, g: sh.event.g | 0, hp: sh.event.hp | 0 } : null };
  return o;
};
sim.resume = o => {
  if (sim.role === 'guest' || sim.phase !== 'lobby' || sim.daily || sim.race || !o || typeof o !== 'object' || !o.me || typeof o.me !== 'object') return false;
  const wave = o.wave | 0, depth = o.depth | 0;
  if (!(wave >= 1 && wave < 100000 && depth >= 1 && depth < 100000) || !isFinite(o.seed)) return false;
  for (const m of sim.monsters) m.dead = true;
  sim.monsters.length = 0; sim.drops.length = 0; sim.boss = null;
  setMap(o.seed >>> 0, depth);
  if (Array.isArray(o.pots)) for (const p of o.pots.slice(0, 80)) if (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])) addMonster('pot', +p[0], +p[1]);
  sim.run = Math.max(1, o.run | 0); sim.teamGold = 0; seenGold = 0;
  resetRun(); place(sim.me); floorStart();
  applyImport(o.me);
  if (o.me.time > 0) my.time = Math.min(1e7, +o.me.time);
  if (isFinite(o.me.soul)) my.soul = Math.max(0, Math.min(my.soul, o.me.soul | 0));          /* شحنة الطابق اللي انصرفت ما ترجع */
  if (isFinite(o.me.soulWave)) my.soulWave = o.me.soulWave | 0;
  fullDue = true;
  if (o.at !== 'shop') { sim.wave = wave - 1; startIntro(); return true; }
  sim.wave = wave; sim.n = countPlayers(); sim.q = 0; sim.left = 0; H.queue = []; H.overT = 0;
  const s = o.shop && typeof o.shop === 'object' && Array.isArray(o.shop.cards) ? o.shop : null;
  noEvent = !!s; enter('shop', 0); noEvent = false;          /* الدكان كان مفتوح: نرجّع حدثه وكروته مثل ما هي، ما نسحب من جديد */
  if (s) {
    const sh = sim.shop, cards = [];
    for (const c of s.cards.slice(0, 3)) { const u = c && D.upgrades[c.id]; if (u && u.val[c.rarity] !== undefined && u.base[c.rarity] !== undefined) cards.push({ id: c.id, rarity: c.rarity, price: Math.max(0, c.price | 0), sold: !!c.sold }); }
    sh.cards = cards; my.rerolls = Math.max(0, s.rr | 0); sh.rerollPrice = R.reroll + R.rerollStep * my.rerolls;
    const e = s.ev; sh.event = e && D.events[e.kind] ? { kind: e.kind, done: !!e.done, g: Math.max(0, e.g | 0), hp: Math.max(0, e.hp | 0) } : null;
    sh.free = !!s.free && !!sh.event && sh.event.kind === 'chest';
  }
  return true;
};
sim.upgrades = () => Object.assign({}, my.ups);
sim._dbg = { H, G, my: () => my, hostile, hz, give: g => { sim.me.gold += g; }, kill, addMonster, strike, recalc, buildWave, setMap, hostHit };

sim.me = sim.players[sim.mySlot] = mkHero(sim.mySlot, o.name || '', o.hero || 'knight', true);
recalc();
if (sim.role !== 'guest') { setMap(sim.seed, 1); spawnPots(); place(sim.me); floorStart(); sim.ready = true; seenGold = 0; }
return sim;
}

SRD.Sim = { create, DT, buildWave, PH };
})();
