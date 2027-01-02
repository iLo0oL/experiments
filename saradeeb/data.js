'use strict';
/* سراديب: جداول المحتوى. كل الأرقام هنا، والمحاكاة (sim.js / mobs.js) تقراها بس.
   النصوص اللي يشوفها اللاعب عربي بلهجة سعودية وقصيرة. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});

const VER = 'srd1-8';

/* ------------------------------------------------------------------ الأبطال */
const heroIds = ['knight', 'archer', 'mage', 'healer', 'brave'];
const heroes = {
  knight: {
    name: 'الفارس', blurb: 'سيف ودرع، يدخل وسط المعمعة وما يهاب', sprite: 'knight', hp: 140, speed: 72,
    atk: { kind: 'arc', dmg: 30, cd: 0.42, range: 32, arc: 110, kb: 80 },
    sp: { name: 'هجمة', desc: 'اندفاع يخترق الوحوش وما ينضرب وهو يندفع', cd: 4.5, dist: 80, dmg: 45, dur: 0.18, w: 11 },
    armor: 0.7, /* ضرر arc/circle × 0.7 */
    bars: { hp: 5, dmg: 4, range: 1 }
  },
  archer: {
    name: 'الرامي', blurb: 'سهامه سريعة ويصيد من بعيد', sprite: 'archer', hp: 90, speed: 72,
    atk: { kind: 'proj', proj: 'arrow', dmg: 16, speed: 250, cd: 0.34, range: 190, r: 3 },
    sp: { name: 'وابل', desc: 'مروحة من 7 سهام تخترق', cd: 7, count: 7, dmg: 14, pierce: 1, spread: 0.84 },
    bars: { hp: 2, dmg: 3, range: 5 }
  },
  mage: {
    name: 'الساحر', blurb: 'كرات نار تنفجر على الزحمة', sprite: 'mage', hp: 80, speed: 72,
    atk: { kind: 'proj', proj: 'fireball', dmg: 24, speed: 170, cd: 0.62, range: 170, r: 4, splash: 22, splashMul: 0.6 },
    sp: { name: 'نيزك', desc: 'نيزك ينزل وين ما تأشّر ويمسح اللي تحته', cd: 9, delay: 0.6, r: 42, dmg: 95, range: 140 },
    bars: { hp: 1, dmg: 5, range: 4 }
  },
  healer: {
    name: 'الحكيم', blurb: 'يعالج الربع وشعاعه يلحق الوحوش', sprite: 'healer', hp: 100, speed: 72,
    atk: { kind: 'proj', proj: 'bolt', dmg: 12, speed: 210, cd: 0.30, range: 180, r: 3, homing: 2.4 },
    sp: { name: 'واحة', desc: 'هالة تعالجك أنت وربعك وتحرق الوحوش', cd: 12, dur: 5, r: 46, heal: 6, selfHeal: 3, dmg: 6, tick: 0.5, revive: 1.2 },
    bars: { hp: 3, dmg: 2, range: 4 }
  },
  /* البطل الخامس: مقفول لين تفتحه بالنقاط (lock = سعره) */
  brave: {
    name: 'الباسل', blurb: 'فاس ثقيل وضربة عريضة تمسح اللي قدامه', sprite: 'brave', hp: 120, speed: 72,
    atk: { kind: 'arc', dmg: 40, cd: 0.6, range: 36, arc: 150, kb: 110 },
    sp: { name: 'دوّامة', desc: 'يلف بفاسه ويضرب كل اللي حوله ويدفهم', cd: 6, r: 46, dmg: 75 },
    armor: 0.85, lock: 250,
    bars: { hp: 4, dmg: 5, range: 1 }
  }
};
/* أشكال الأبطال: تبديل ألوان بس (ما تقوّي البطل). رقم الشكل بالرسائل = موقعه + 1، و0 = الشكل الأصلي */
const skins = {
  knight: [
    { name: 'ذهبي', cost: 120, map: { l: 'y', g: 'a', s: 'O', d: 'U', n: 'D' } },
    { name: 'ليلي', cost: 300, map: { l: 's', g: 'd', s: 'n', w: 'l', d: 'n', n: 'k', a: 'p' } }
  ],
  archer: [
    { name: 'ذهبي', cost: 120, map: { u: 'a', U: 'O', E: 'y', f: 'a', l: 'w' } },
    { name: 'ليلي', cost: 300, map: { u: 'd', U: 'n', E: 'P', f: 'D', l: 'g', x: 's' } }
  ],
  mage: [
    { name: 'ذهبي', cost: 120, map: { 2: 'a', u: 'y', U: 'a', o: 'w' } },
    { name: 'ليلي', cost: 300, map: { 2: 'n', u: 'd', U: 'n', y: 'p', a: 'P', o: 'p' } }
  ],
  healer: [
    { name: 'ذهبي', cost: 120, map: { w: 'y', l: 'a', u: 'O' } },
    { name: 'ليلي', cost: 300, map: { w: 's', l: 'd', u: 'n', U: 'n', a: 'p', y: 'p', e: 'c' } }
  ],
  brave: [
    { name: 'ذهبي', cost: 120, map: { g: 'y', s: 'a', u: 'a', U: 'O', l: 'y' } },
    { name: 'ليلي', cost: 300, map: { g: 'd', s: 'n', u: 'n', x: 'g', o: 'l', O: 'g', l: 's' } }
  ]
};

/* ------------------------------------------------------------------ الوحوش
   attack.kind واحد من البدائيات الأربع: arc | circle | line | proj.
   trig = المسافة اللي يبدأ عندها التجهيز، cd = الراحة بين الهجمات. */
const monsters = {
  scarab: { name: 'خنفس', sprite: 'scarab', r: 5, hp: 18, speed: 64, dmg: 6, gold: 1, cost: 1, minWave: 1, ai: 'melee',
    attack: { kind: 'arc', windup: 0.4, range: 17, half: 0.95, trig: 13, cd: 0.9 } },
  skel: { name: 'هيكل', sprite: 'skel', r: 6, hp: 42, speed: 44, dmg: 10, gold: 2.5, cost: 2.5, minWave: 2, ai: 'melee',
    attack: { kind: 'arc', windup: 0.45, range: 22, half: 0.9, trig: 17, cd: 1.1 } },
  bonebow: { name: 'رامي العظام', sprite: 'bonebow', r: 6, hp: 30, speed: 40, dmg: 9, gold: 3, cost: 3, minWave: 3, ai: 'ranged',
    attack: { kind: 'proj', windup: 0.5, proj: 'bone', speed: 120, r: 3, life: 1.8, range: 150, keepMin: 60, keepMax: 90, cd: 2.2 } },
  bat: { name: 'خفّاش', sprite: 'bat', r: 5, hp: 14, speed: 82, dmg: 5, gold: 1.5, cost: 1.5, minWave: 4, ai: 'bat', fly: true,
    attack: { kind: 'line', windup: 0.45, len: 80, w: 10, dur: 0.3, trig: 55, cd: 1.6 } },
  mummy: { name: 'مومياء', sprite: 'mummy', r: 8, hp: 115, speed: 26, dmg: 18, gold: 6, cost: 6, minWave: 7, ai: 'melee',
    attack: { kind: 'circle', windup: 0.7, r: 26, trig: 17, cd: 1.5 } },
  scorp: { name: 'عقرب', sprite: 'scorp', r: 7, hp: 55, speed: 48, dmg: 13, gold: 4, cost: 4, minWave: 6, ai: 'charge',
    attack: { kind: 'line', windup: 0.6, len: 140, w: 13, dur: 0.35, trig: 105, cd: 2.6 } },
  wisp: { name: 'شعلة جنّي', sprite: 'wisp', r: 5, hp: 34, speed: 36, dmg: 9, gold: 4, cost: 4, minWave: 9, ai: 'ranged', fly: true,
    attack: { kind: 'proj', windup: 0.6, proj: 'curse', speed: 100, r: 3, life: 1.9, range: 130, keepMin: 55, keepMax: 95, cd: 2.8,
      n: 3, spread: 0.32, blink: 40, blinkCd: 4, blinkMax: 100 } },
  bomber: { name: 'أبو فتيل', sprite: 'bomber', r: 5, hp: 24, speed: 74, dmg: 28, gold: 3, cost: 3, minWave: 8, ai: 'bomber',
    attack: { kind: 'circle', windup: 1.0, r: 30, trig: 19, cd: 9, mobDmg: 40 } },
  blob: { name: 'كثيب', sprite: 'blob', r: 8, hp: 60, speed: 30, dmg: 9, gold: 5, cost: 5, minWave: 11, ai: 'melee',
    split: { type: 'blobling', n: 2 },
    attack: { kind: 'arc', windup: 0.5, range: 23, half: 1.1, trig: 18, cd: 1.2 } },
  blobling: { name: 'كثيّب', sprite: 'blobling', r: 5, hp: 18, speed: 48, dmg: 5, gold: 0, cost: 0, minWave: 99, ai: 'melee',
    attack: { kind: 'arc', windup: 0.4, range: 16, half: 1.0, trig: 12, cd: 0.9 } },
  shaman: { name: 'كاهن', sprite: 'shaman', r: 6, hp: 46, speed: 34, dmg: 0, gold: 6, cost: 6, minWave: 12, ai: 'shaman',
    attack: { kind: 'circle', windup: 0.8, r: 50, keepMin: 60, keepMax: 100, cd: 4, heal: 0.25, haste: 1.35, hasteDur: 3 } },
  pot: { name: 'جرّة', sprite: 'pot', r: 6, hp: 1, speed: 0, dmg: 0, gold: 0, cost: 0, minWave: 99, ai: 'none' },
  /* وحوش الأعماق: تبدأ من الطابق الخامس (الموجة 21) */
  spider: { name: 'عنكبوت', sprite: 'spider', r: 6, hp: 48, speed: 62, dmg: 12, gold: 4, cost: 4, minWave: 21, ai: 'charge',
    attack: { kind: 'line', windup: 0.45, len: 90, w: 11, dur: 0.28, trig: 70, cd: 2.0 } },
  shade: { name: 'طيف', sprite: 'shade', r: 5, hp: 40, speed: 40, dmg: 10, gold: 5, cost: 5, minWave: 26, ai: 'ranged', fly: true,
    attack: { kind: 'proj', windup: 0.7, proj: 'curse', speed: 80, r: 3, life: 2.4, range: 140, keepMin: 60, keepMax: 100, cd: 3.2,
      n: 5, spread: 0.42, blink: 50, blinkCd: 5, blinkMax: 110 } },
  guard: { name: 'حارس الكنز', sprite: 'guard', r: 8, hp: 210, speed: 30, dmg: 22, gold: 9, cost: 9, minWave: 31, ai: 'melee',
    attack: { kind: 'arc', windup: 0.65, range: 30, half: 1.25, trig: 21, cd: 1.6 } },

  /* الزعماء: attack = ضربة الجسم القريبة، script.moves = حركات بتوقيت، script.once = عتبات صحة تنحفظ كبتات في flags */
  scorpking: { name: 'ملك العقارب', sprite: 'scorpking', r: 13, hp: 900, speed: 38, dmg: 20, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true,
    attack: { kind: 'arc', windup: 0.6, range: 42, half: 1.05, trig: 34, cd: 1.5 },
    script: {
      moves: [
        { k: 'charge', cd: 7, first: 4, windup: 0.8, len: 180, w: 22, dur: 0.45, dmg: 24, min: 45 },
        { k: 'ring', cd: 8, first: 6, windup: 0.7, n: 12, speed: 88, dmg: 12, proj: 'poison', r: 4, life: 3.4 }
      ],
      once: [
        { at: 0.6, k: 'summon', type: 'scarab', count: 3, perN: 2 },
        { at: 0.3, k: 'summon', type: 'scarab', count: 4, perN: 2 }
      ]
    } },
  pharaoh: { name: 'الفرعون', gname: 'الفرعون الأعظم', sprite: 'pharaoh', r: 12, hp: 1800, speed: 30, dmg: 22, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true,
    attack: { kind: 'arc', windup: 0.6, range: 40, half: 1.0, trig: 32, cd: 1.8 },
    script: {
      moves: [
        { k: 'slams', cd: 3.6, first: 2.5, windup: 0.9, r: 26, dmg: 22 },
        { k: 'stream', cd: 11, first: 6, windup: 0.7, dur: 3.6, every: 0.32, arms: 4, rot: 0.24, speed: 84, dmg: 10, proj: 'curse', r: 4, life: 3.6 },
        { k: 'summon', cd: 15, first: 9, type: 'skel', count: 1, perN: 1, max: 6 }
      ],
      once: [{ at: 0.3, k: 'enrage', speed: 1.4, cd: 0.7 }]
    } },
  ifrit: { name: 'العفريت', sprite: 'ifrit', r: 12, hp: 2800, speed: 44, dmg: 24, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true,
    attack: { kind: 'arc', windup: 0.55, range: 40, half: 1.1, trig: 32, cd: 1.6 },
    script: {
      moves: [
        { k: 'tele', cd: 6.5, first: 4, min: 70, max: 120 },
        { k: 'ring', cd: 6.5, first: 5, windup: 0.7, n: 14, speed: 98, dmg: 14, proj: 'fire', r: 4, life: 3.2 },
        { k: 'pools', cd: 5.5, first: 3, windup: 0.9, r: 24, dur: 6, dmg: 7, tick: 0.5 },
        { k: 'triple', cd: 2.8, first: 2, windup: 0.5, n: 3, spread: 0.21, speed: 128, dmg: 15, proj: 'fire', r: 4, life: 2.4, range: 220 }
      ],
      once: [{ at: 0.35, k: 'enrage', speed: 1.25, cd: 0.75 }]
    } },
  golem: { name: 'حارس السراديب', gname: 'حارس السراديب الأعظم', sprite: 'golem', r: 15, hp: 4200, speed: 26, dmg: 28, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true,
    attack: { kind: 'circle', windup: 0.7, r: 36, trig: 26, cd: 2.0 },
    script: {
      moves: [
        { k: 'ring', cd: 5.5, first: 4, windup: 0.8, n: 20, gaps: 2, gapW: 3, speed: 70, dmg: 16, proj: 'rock', r: 4, life: 4.2 },
        { k: 'slams', cd: 4.2, first: 2.5, windup: 0.9, r: 22, dmg: 24, extra: 2 },
        { k: 'charge', cd: 8.5, first: 7, windup: 1.0, len: 200, w: 30, dur: 0.5, dmg: 30, min: 50 }
      ],
      once: [
        { at: 0.7, k: 'summon', type: 'skel', count: 2, perN: 1, also: 'scorp' },
        { at: 0.4, k: 'summon', type: 'mummy', count: 1, perN: 1, also: 'bomber' }
      ]
    } },
  /* زعماء الأعماق (الموجات 25 إلى 40). tier: 1 = قوتهم الأساسية محسوبة على الدورة الثانية، شوف setupMon */
  spiderq: { name: 'ملكة العناكب', sprite: 'spiderq', r: 14, hp: 6000, speed: 42, dmg: 30, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true, tier: 1,
    attack: { kind: 'arc', windup: 0.55, range: 42, half: 1.05, trig: 34, cd: 1.5 },
    script: {
      moves: [
        { k: 'charge', cd: 6, first: 4, windup: 0.7, len: 190, w: 22, dur: 0.4, dmg: 36, min: 45 },
        { k: 'pools', cd: 6.5, first: 3, windup: 0.9, r: 26, dur: 7, dmg: 9, tick: 0.5, haz: 'poison', extra: 2 },
        { k: 'triple', cd: 3.2, first: 2.5, windup: 0.5, n: 5, spread: 0.2, speed: 120, dmg: 20, proj: 'poison', r: 4, life: 2.4, range: 220 },
        { k: 'summon', cd: 13, first: 8, type: 'spider', count: 1, perN: 1, max: 6 }
      ],
      once: [
        { at: 0.5, k: 'summon', type: 'spider', count: 3, perN: 1 },
        { at: 0.25, k: 'enrage', speed: 1.3, cd: 0.75 }
      ]
    } },
  frost: { name: 'مارد الثلج', gname: 'مارد الثلج الأعظم', sprite: 'frost', r: 14, hp: 11000, speed: 30, dmg: 34, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true, tier: 1,
    attack: { kind: 'circle', windup: 0.7, r: 38, trig: 27, cd: 2.0 },
    script: {
      moves: [
        { k: 'ring', cd: 6, first: 4, windup: 0.8, n: 16, waves: 2, gap: 0.55, speed: 80, dmg: 22, proj: 'ice', r: 4, life: 3.8 },
        { k: 'slams', cd: 4, first: 2.5, windup: 0.9, r: 22, dmg: 34, extra: 4 },
        { k: 'spokes', cd: 7.5, first: 6, windup: 0.9, n: 6, speed: 170, dmg: 26, proj: 'ice', r: 4, life: 1.6 },
        { k: 'charge', cd: 9, first: 8, windup: 1.0, len: 190, w: 30, dur: 0.5, dmg: 44, min: 50 }
      ],
      once: [
        { at: 0.6, k: 'summon', type: 'wisp', count: 1, perN: 1 },
        { at: 0.3, k: 'enrage', speed: 1.3, cd: 0.7 }
      ]
    } },
  mimic: { name: 'الصندوق الحيّ', sprite: 'mimic', r: 14, hp: 16500, speed: 34, dmg: 38, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true, tier: 1,
    attack: { kind: 'arc', windup: 0.5, range: 44, half: 1.2, trig: 34, cd: 1.4 },
    script: {
      moves: [
        { k: 'charge', cd: 4.5, first: 3, windup: 0.6, len: 150, w: 28, dur: 0.35, dmg: 46, min: 40 },
        { k: 'stream', cd: 10, first: 5, windup: 0.7, dur: 3.2, every: 0.26, arms: 5, rot: 0.2, speed: 92, dmg: 18, proj: 'coin', r: 4, life: 3.4 },
        { k: 'tele', cd: 8, first: 7, min: 60, max: 110 },
        { k: 'summon', cd: 16, first: 10, type: 'guard', count: 0, perN: 1, max: 3 }
      ],
      once: [
        { at: 0.65, k: 'summon', type: 'bomber', count: 2, perN: 1 },
        { at: 0.35, k: 'enrage', speed: 1.35, cd: 0.7 }
      ]
    } },
  voideye: { name: 'عين الهاوية', gname: 'عين الهاوية العظمى', sprite: 'voideye', r: 14, hp: 25000, speed: 36, dmg: 44, gold: 0, cost: 0, minWave: 99, ai: 'boss', boss: true, tier: 1, fly: true,
    attack: { kind: 'circle', windup: 0.6, r: 40, trig: 26, cd: 1.8 },
    script: {
      moves: [
        { k: 'tele', cd: 7, first: 5, min: 70, max: 130 },
        { k: 'stream', cd: 9, first: 4, windup: 0.7, dur: 4, every: 0.28, arms: 6, rot: 0.17, speed: 90, dmg: 20, proj: 'curse', r: 4, life: 3.6 },
        { k: 'spokes', cd: 5.5, first: 3, windup: 0.8, n: 8, speed: 180, dmg: 28, proj: 'fire', r: 4, life: 1.6 },
        { k: 'pools', cd: 6, first: 6, windup: 0.9, r: 24, dur: 6, dmg: 11, tick: 0.5, extra: 1 },
        { k: 'ring', cd: 7, first: 8, windup: 0.7, n: 18, gaps: 2, gapW: 3, waves: 2, gap: 0.6, speed: 84, dmg: 24, proj: 'curse', r: 4, life: 3.6 }
      ],
      once: [
        { at: 0.7, k: 'summon', type: 'shade', count: 1, perN: 1 },
        { at: 0.45, k: 'summon', type: 'wisp', count: 1, perN: 1, also: 'shade' },
        { at: 0.25, k: 'enrage', speed: 1.3, cd: 0.7 }
      ]
    } }
};
/* الترتيب = ترتيب الظهور: زعيم كل خمس موجات، وبعد الثامن ترجع الدورة من الأول */
const bossIds = ['scorpking', 'pharaoh', 'ifrit', 'golem', 'spiderq', 'frost', 'mimic', 'voideye'];
/* ترتيب ثابت للأنواع: رقم النوع في الرسائل = موقعه هنا. لا تغيّر الترتيب بدون تغيير VER */
const monsterIds = ['scarab', 'skel', 'bonebow', 'bat', 'mummy', 'scorp', 'wisp', 'bomber', 'blob', 'blobling', 'shaman', 'pot',
  'scorpking', 'pharaoh', 'ifrit', 'golem', 'spider', 'shade', 'guard', 'spiderq', 'frost', 'mimic', 'voideye'];
const projKinds = ['arrow', 'fireball', 'bolt', 'bone', 'poison', 'fire', 'rock', 'curse', 'ice', 'coin'];
const hazardKinds = ['fire', 'poison', 'oasis'];
const dropKinds = ['coin', 'gem', 'heart'];

/* ------------------------------------------------------------------ التطويرات */
const upgradeIds = ['dmg', 'haste', 'heart', 'swift', 'crit', 'leech', 'multi', 'pierce', 'thorns', 'cdr', 'luck', 'regen',
  'chain', 'burn', 'frost', 'boom', 'soul', 'falcon'];
const PRICE = { common: 25, rare: 55, epic: 110 };
const up = (name, val, desc, extra) => Object.assign({ name, icon: '', base: PRICE, val, desc }, extra || {});
const upgrades = {
  dmg: up('قوة الضربة', { common: 12, rare: 20, epic: 32 }, v => `ضربتك أقوى ${v}%`),
  haste: up('يد سريعة', { common: 10, rare: 16, epic: 26 }, v => `تضرب أسرع ${v}%`, { cap: 100 }),
  heart: up('قلب أكبر', { common: 20, rare: 35, epic: 60 }, v => `صحتك القصوى ⁦+${v}⁩ وتتعالج بقدرها`),
  swift: up('خفّة', { common: 6, rare: 10, epic: 16 }, v => `تمشي أسرع ${v}%`, { cap: 60 }),
  crit: up('ضربة قاضية', { common: 6, rare: 10, epic: 16 }, v => `فرصة ${v}% إن ضربتك تصير دبل`, { cap: 60 }),
  leech: up('مصّاص', { common: 3, rare: 5, epic: 8 }, v => `ترجّع ${v}% من ضربتك صحة`),
  multi: up('سهم زايد', { rare: 1, epic: 2 }, (v, hero) => hero === 'knight'
    ? `سيفك أوسع ${v * 25}° وكل ضربة تتكرر ب${v > 1 ? 'ضرر كامل' : 'نص الضرر'}`
    : hero === 'mage' ? (v > 1 ? 'كرتين نار زايدة بنص الضرر' : 'كرة نار زايدة بنص الضرر')
    : hero === 'healer' ? (v > 1 ? 'شعاعين زايدين بنص الضرر' : 'شعاع زايد بنص الضرر')
    : (v > 1 ? 'سهمين زايدين بنص الضرر' : 'سهم زايد بنص الضرر'), { cap: 3 }),
  pierce: up('اختراق', { common: 1, rare: 2, epic: 3 }, (v, hero) => hero === 'knight' ? `سيفك أطول ⁦+${v * 5}⁩`
    : hero === 'mage' ? `انفجار كرتك أوسع ${v * 30}%`
    : hero === 'healer' ? (v > 1 ? `شعاعك يلحق ${v} وحوش زيادة` : 'شعاعك يلحق وحش ثاني بعد الأول')
    : (v > 1 ? `سهمك يخترق ${v} وحوش زيادة` : 'سهمك يخترق وحش زيادة')),
  thorns: up('درع الشوك', { common: 3, rare: 5, epic: 8 }, v => `اللي يضربك من قريب ياخذ ${v}× ضربتك`),
  cdr: up('قدرة أسرع', { common: 8, rare: 13, epic: 20 }, v => `قدرتك الخاصة ترجع أسرع ${v}%`, { cap: 40 }),
  luck: up('حظ', { common: 10, rare: 16, epic: 25 }, v => `ذهبك ⁦+${v}%⁩ وتلقط من أبعد`, { cap: 60 }),
  regen: up('تجدّد', { common: 0.6, rare: 1, epic: 1.6 }, v => `صحتك تزيد ${v} كل ثانية`),
  chain: up('صاعقة', { common: 12, rare: 20, epic: 30 }, v => `فرصة ${v}% إن ضربتك تنط على وحشين جنبه`, { cap: 100 }),
  burn: up('نار', { common: 40, rare: 65, epic: 100 }, v => `ضربتك تحرق الوحش ${v}% زيادة على ثانيتين`),
  frost: up('صقيع', { common: 30, rare: 50, epic: 80 }, v => `فرصة ${v}% تبطّي الوحش ثانية ونص`, { cap: 100 }),
  boom: up('انفجار', { common: 40, rare: 70, epic: 110 }, v => `اللي تقتله ينفجر على اللي حوله بـ ${v}% من ضربتك`),
  soul: up('روح ثانية', { epic: 1 }, () => 'مرة كل موجة: إذا طحت تقوم بنص صحتك', { once: true }),
  falcon: up('صقر', { rare: 1 }, () => 'صقر يطير معك وينقضّ على أقرب وحش لحاله', { once: true, base: { rare: 90 } })
};
for (const id of upgradeIds) {
  const u = upgrades[id], f = u.desc;
  u.icon = 'ic_' + id;
  /* desc(rarity, hero?) — البطل اختياري؛ إذا ما انعطى ناخذ Data.ctxHero (المحاكاة تحطه ببطل اللاعب المحلي) */
  u.desc = (rarity, hero) => {
    const v = u.val[rarity] !== undefined ? u.val[rarity] : u.val[Object.keys(u.val)[0]];
    return f(v, hero || SRD.Data.ctxHero || 'archer');
  };
}

const themes = [
  { id: 'ruins', name: 'أطلال الرمل' }, { id: 'tomb', name: 'المقبرة' },
  { id: 'lava', name: 'مغارة النار' }, { id: 'crystal', name: 'كهف البلّور' },
  { id: 'swamp', name: 'المستنقع' }, { id: 'ice', name: 'مغارة الثلج' },
  { id: 'vault', name: 'بيت الكنز' }, { id: 'abyss', name: 'قلب الظلام' }
];
const emotes = ['تعال!', 'شكراً', 'يلا', 'انتبه'];

/* ------------------------------------------------------------------ القواعد (أرقام اللعب العامة) */
const rules = {
  INTERP: 0.30, HERO_R: 5, MAX_ACTIVE: 40,
  ptsDiff: [1, 1.5, 2],         /* نقاط الجولة = الموجة × هذا (حسب الصعوبة) */
  ptsFrom: 2,                   /* الجولة اللي تنتهي قبل هالموجة ما تعطي نقاط (عشان ما أحد يجمع بالدخول والطلوع) */
  intro: 2.5, clear: 1.5, descend: 1.5, shop: 25, shopCap: 8, overHold: 1.0,
  budget: (w, n) => (10 + 6 * w + 0.4 * w * w) * (0.55 + 0.45 * n),
  window: w => Math.max(18, Math.min(45, 15 + 1.5 * w)),
  groupEvery: 2.5, spawnTele: 0.7, spawnFar: 110,
  hpWave: 0.085, dmgWave: 0.04, spdWave: 0.012, spdMax: 0.3, hpPerN: 0.2, lateFrom: 20, late: 0.18,
  bossHpPow: 0.9, bossCycleHp: 5, bossCycleDmg: 0.6,
  /* الزعيم الأعظم: زعيم كل عشر موجات. أكبر وأقوى من اللي قبله، وله ثلاث قدرات:
     درع مرتين (ما ينضرب لين يموتون حراسه، أو تخلص المهلة)، وابل نيازك يلحق الأبطال، وحياة ثانية يقوم فيها أسرع وأقوى */
  greatEvery: 10, greatHp: 1.25, greatDmg: 1.15, greatSize: 1.25, greatR: 1.2, greatPile: 2,
  greatShield: [0.7, 0.35], greatShieldMax: 14, greatGuards: n => 2 + n, greatGuard: w => (w >= 30 ? 'guard' : w >= 20 ? 'mummy' : 'skel'),
  greatLife: 0.45, greatLifeDmg: 1.2, greatHold: 1.5, greatEnr: { speed: 1.25, cd: 0.75 },
  greatMove: { k: 'meteors', cd: 11, first: 6, windup: 0.85, n: 5, more: 2, step: 0.55, r: 20, dmgK: 0.8 },
  eliteFrom: 6, eliteHp: 2.6, eliteDmg: 1.3, eliteGold: 2, eliteCost: 2.2,
  champFrom: 3, champHp: 4, champDmg: 1.35, champPile: 0.4,
  falconCd: 1.3, falconDps: 0.3, falconR: 130, falconDive: 0.36,
  eventFrom: 2, eventChance: 0.4, bloodGold: 0.8, bloodHp: 0.15, bloodMax: 0.45, rage: 1.4,
  income: w => 30 + 8 * w, bossPile: 2, heart: 20, heartChance: 0.045, potHeart: 0.1, potGold: d => 2 + d,
  catchUp: w => (w - 1) * (30 + 4 * w),
  rarity: { common: 62, rare: 28, epic: 10 },
  priceStep: 0.12, potion: 20, potionStep: 10, potionHeal: 0.5, reroll: 10, rerollStep: 5,
  invuln: 0.35, reviveR: 22, reviveT: 2.5, reviveHp: 0.4, reviveProtect: 1.5, clearHp: 0.5, soulHp: 0.5,
  crawl: 20, afk: 20, spikes: 8, pickR: 15, joinProtect: 20, leechCap: 0.05
};

/* ------------------------------------------------------------------ التركيبات: تطويرين مع بعض لهم أثر زايد */
const combos = [
  { id: 'storm', a: 'swift', b: 'haste', name: 'إعصار', desc: 'تمشي وتضرب أسرع 10% زيادة' },
  { id: 'steam', a: 'burn', b: 'frost', name: 'صدمة حرارية', desc: 'الوحش المبطّأ ياخذ منك ضرر زيادة 30%' },
  { id: 'thirst', a: 'crit', b: 'leech', name: 'عطش', desc: 'ضربتك القاضية ترجّع لك صحة دبل' },
  { id: 'roots', a: 'heart', b: 'regen', name: 'جذور', desc: 'تجدّد صحتك يتضاعف' },
  { id: 'tempest', a: 'chain', b: 'boom', name: 'عاصفة', desc: 'انفجارك أوسع والصاعقة تنط على 3 وحوش' },
  { id: 'revenge', a: 'thorns', b: 'dmg', name: 'انتقام', desc: 'درع الشوك يرجّع الضربة دبل' }
];
/* ------------------------------------------------------------------ أحداث الدكان: w = الوزن، ask = يحتاج موافقة اللاعب */
const events = {
  chest: { name: 'صندوق كنز', desc: 'أول تطوير تاخذه من هالدكان ببلاش', w: 35 },
  oasis: { name: 'واحة', desc: 'ارتحت، وصحتك رجعت كاملة', w: 20 },
  blood: { name: 'عهد الدم', desc: 'خذ {g} ذهب الحين، وصحتك القصوى تنقص {hp}', w: 22, ask: true },
  rage: { name: 'غضب الجنّي', desc: 'الموجة الجاية ضربتك أقوى 40%، بس اللي يضربك يوجعك 40% زيادة', w: 23, ask: true }
};

/* ------------------------------------------------------------------ مستويات الصعوبة
   «عادي» كل أرقامه ١ عشان يبقى نفس اللعب القديم بالضبط. الرقم بالرسائل = الموقع هنا. */
const diffs = [
  { id: 'normal', name: 'عادي', desc: 'اللعب المعتاد', hp: 1, dmg: 1, spd: 1, budget: 1, elite: 0, eliteFrom: 6, board: '' },
  { id: 'hard', name: 'صعب', desc: 'وحوش أكثر وأقوى', hp: 1.3, dmg: 1.3, spd: 1.06, budget: 1.2, elite: 0.06, eliteFrom: 4, board: '-h' },
  { id: 'hell', name: 'جحيم', desc: 'للي يبي يتعذب', hp: 1.65, dmg: 1.65, spd: 1.12, budget: 1.4, elite: 0.12, eliteFrom: 2, board: '-x' }
];
/* مهام اليوم: ثلاث كل يوم، وحدة من كل مجموعة، ونفسها عند كل اللاعبين. r = نقاط الجائزة.
   kills أي وحش | type نوع معيّن | wave وصّل موجة (ومعه بطل أو صعوبة أو تحدي اليوم) | boss زعيم | champ نخبة | run قتلى بجولة وحدة */
const quests = [
  [{ id: 'k150', kind: 'kills', need: 150, r: 10 }, { id: 't-skel', kind: 'type', mt: 'skel', need: 50, r: 10 }, { id: 't-bat', kind: 'type', mt: 'bat', need: 40, r: 10 }, { id: 'k300', kind: 'kills', need: 300, r: 20 },
    { id: 't-scarab', kind: 'type', mt: 'scarab', need: 60, r: 10 }, { id: 't-bonebow', kind: 'type', mt: 'bonebow', need: 30, r: 10 }, { id: 't-scorp', kind: 'type', mt: 'scorp', need: 25, r: 15 }, { id: 't-mummy', kind: 'type', mt: 'mummy', need: 15, r: 15 }],
  [{ id: 'w8', kind: 'wave', need: 8, r: 10 }, { id: 'h-archer', kind: 'wave', hero: 'archer', need: 8, r: 15 }, { id: 'w12', kind: 'wave', need: 12, r: 15 }, { id: 'h-mage', kind: 'wave', hero: 'mage', need: 8, r: 15 },
    { id: 'x6', kind: 'wave', diff: 1, need: 6, r: 15 }, { id: 'h-knight', kind: 'wave', hero: 'knight', need: 8, r: 15 }, { id: 'w16', kind: 'wave', need: 16, r: 25 }, { id: 'h-healer', kind: 'wave', hero: 'healer', need: 8, r: 15 }],
  [{ id: 'b1', kind: 'boss', need: 1, r: 10 }, { id: 'c3', kind: 'champ', need: 3, r: 15 }, { id: 'd5', kind: 'wave', daily: true, need: 5, r: 10 }, { id: 'r100', kind: 'run', need: 100, r: 15 }, { id: 'b2', kind: 'boss', need: 2, r: 20 }]
];
const QSTEP = [3, 5, 2];          /* كل مجموعة تلف على مهامها كلها قبل ما تعيد، ويومين ورا بعض ما يتشابهون */
const questsFor = day => { const n = Math.floor(Date.UTC(+String(day).slice(0, 4), +String(day).slice(4, 6) - 1, +String(day).slice(6, 8)) / 864e5) || 0; return quests.map((g, i) => g[(n * QSTEP[i] + i) % g.length]); };
/* النخبة: وحش واحد بكل موجة (غير موجات الزعماء) له صفة. رقم الصفة بالرسائل = موقعها هنا + 1 */
const champs = [
  { id: 'fast', name: 'نخبة سريعة', spd: 1.45, hp: 1, dmg: 1, size: 1.35 },
  { id: 'huge', name: 'نخبة ضخمة', spd: 0.9, hp: 1.7, dmg: 1, size: 1.7 },
  { id: 'fierce', name: 'نخبة شرسة', spd: 1.1, hp: 1, dmg: 1.5, size: 1.35 }
];

/* ------------------------------------------------------------------ كتاب الوحوش: الترتيب + نصيحة لكل وحش */
const bookIds = monsterIds.filter(id => id !== 'pot');
const tips = {
  scarab: 'ضعيف بس يجي جماعات، لا تخليه يحاوطك',
  skel: 'ضربته قوس قدامه، لفّ عليه من الجنب',
  bonebow: 'يرمي من بعيد، تحرك بالعرض واقرب منه',
  bat: 'ينقضّ بخط مستقيم، تحرك أول ما يوقف يجهّز',
  mummy: 'بطيئة وضربتها دائرة حولها، اضرب وابعد',
  scorp: 'يندفع بخط طويل، اطلع من طريقه أول ما يلمع',
  wisp: 'يرمي ثلاث لعنات وينتقل، الحقه بعد ما ينتقل',
  bomber: 'يركض لك وينفجر، اقتله من بعيد أو ابعد لما يوقف',
  blob: 'إذا مات ينقسم لاثنين صغار، خلك جاهز لهم',
  blobling: 'صغير وسريع، ضربة أو ضربتين تكفيه',
  shaman: 'يعالج الوحوش ويسرّعها، اقتله أول واحد',
  scorpking: 'اطلع من خط اندفاعه، ومرّ بين كرات السم',
  pharaoh: 'ابعد عن الدوائر اللي تطلع تحتك، واقتل هياكله بسرعة',
  ifrit: 'لا توقف على برك النار، وهو ينتقل قبل ما يرمي',
  golem: 'حلقة الصخور فيها فتحتين، اطلع منها',
  spider: 'ينطّ عليك بخط قصير، تحرك بالعرض أول ما يوقف',
  shade: 'يرمي خمس لعنات بطيئة، مرّ بينها واقرب منه',
  guard: 'صحته كثيرة وضربته قوس عريض، اضربه من وراه',
  spiderq: 'لا توقف على برك السم، واقتل عناكبها قبل ما تكثر',
  frost: 'حلقتين ورا بعض، اطلع من الأولى واستعد للثانية',
  mimic: 'ينطّ عليك كثير، خلك تتحرك ولا توقف بخط مستقيم قدامه',
  voideye: 'ينتقل ويرمي خطوط نار من حوله، وقف بين خطين'
};

/* ------------------------------------------------------------------ الألقاب: كل لقب ينفتح بإنجاز.
   get(p) = رقمك الحالي من ملف اللاعب، need = المطلوب. رقم اللقب بالرسائل = موقعه هنا + 1 (0 = بدون): لا تغيّر الترتيب. */
const keys = o => { let n = 0; for (const k in o || {}) n++; return n; };
const titles = [
  { id: 'rookie', name: 'مبتدئ السراديب', desc: 'خلّص أول جولة لك', need: 1, get: p => p.stats.runs },
  { id: 'hunter', name: 'صيّاد', desc: 'اقتل 500 وحش', need: 500, get: p => p.stats.kills },
  { id: 'butcher', name: 'جزّار', desc: 'اقتل 5000 وحش', need: 5000, get: p => p.stats.kills },
  { id: 'bossk', name: 'قاتل الزعماء', desc: 'اقتل 10 زعماء', need: 10, get: p => p.ach.boss },
  { id: 'champk', name: 'قنّاص النخبة', desc: 'اقتل 25 وحش نخبة', need: 25, get: p => p.ach.champ },
  { id: 'deep', name: 'نازل للأعماق', desc: 'وصّل الموجة 20', need: 20, get: p => p.best.wave },
  { id: 'legend', name: 'أسطورة السراديب', desc: 'وصّل الموجة 30', need: 30, get: p => p.best.wave },
  { id: 'brave', name: 'ما يهاب', desc: 'وصّل الموجة 10 على «صعب»', need: 10, get: p => p.best.byDiff[1] },
  { id: 'hellking', name: 'ملك الجحيم', desc: 'وصّل الموجة 10 على «جحيم»', need: 10, get: p => p.best.byDiff[2] },
  { id: 'trader', name: 'تاجر', desc: 'اجمع 10000 ذهب', need: 10000, get: p => p.stats.gold },
  { id: 'buddy', name: 'خويّ', desc: 'قوّم ربعك 10 مرات', need: 10, get: p => p.ach.revives },
  { id: 'alch', name: 'كيميائي', desc: 'كمّل التركيبات الست كلها', need: 6, get: p => keys(p.ach.combos) },
  { id: 'falconer', name: 'صقّار', desc: 'اشترِ الصقر من الدكان', need: 1, get: p => p.ach.falcon },
  { id: 'scholar', name: 'عالِم وحوش', desc: 'قابل كل الوحوش والزعماء', need: bookIds.length, get: p => bookIds.filter(id => id in p.book).length },
  { id: 'allround', name: 'متعدد المواهب', desc: 'وصّل الموجة 10 بكل بطل', need: heroIds.filter(h => !heroes[h].lock).length, get: p => heroIds.filter(h => !heroes[h].lock && (p.best.byHero[h] | 0) >= 10).length },     /* الأبطال الأربعة الأساسيين، المقفول ما يدخل */
  { id: 'daily7', name: 'مداوم', desc: 'العب تحدي اليوم 7 أيام ورا بعض', need: 7, get: p => p.daily.top },
  { id: 'abyss', name: 'قاهر الظلام', desc: 'اقتل عين الهاوية', need: 1, get: p => p.book.voideye }
];
const titleNo = id => titles.findIndex(t => t.id === id) + 1;      /* اسم اللقب → رقمه بالرسائل */
const titleName = n => { const t = titles[(n | 0) - 1]; return t ? t.name : ''; };

/* ------------------------------------------------------------------ جمل البانر والتوست (main.js) */
const str = {
  wave: 'الموجة {n}', waveSub: 'استعد!', boss: 'زعيم!', bossSub: '{name}',
  clear: 'خلّصتوا الموجة {n}', clearSolo: 'خلّصت الموجة {n}', shop: 'السوق', shopSub: 'اشترِ وتجهّز',
  shopHint: 'اختر تطويرة وبعدين اضغط جاهز',
  qKills: 'اقتل {n} وحش', qType: 'اقتل {n} {name}', qWave: 'وصّل الموجة {n}', qHero: 'وصّل الموجة {n} وأنت {name}', qDiff: 'وصّل الموجة {n} على «{name}»', qDaily: 'وصّل الموجة {n} بتحدي اليوم',
  qBoss: 'اقتل زعيم', qBosses: 'اقتل {n} زعماء', qChamp: 'اقتل {n} وحوش نخبة', qRun: 'اقتل {n} وحش بجولة وحدة', questDone: 'خلصت مهمة: {text}. خذ {n} نقطة', coBuy: 'اضغط على تطويرة عشان تشتريها', coReady: 'تمام! اضغط «جاهز» للموجة الجاية', tutNext: 'الشرح بيطلع معك بجولتك الجاية', shopWait: 'ننتظر الباقين…',
  descend: 'ننزل تحت…', floor: 'الطابق {n}', over: 'طاحوا الكل', overSolo: 'طحت!',
  down: 'طحت! استنى أحد يقوّمك', downSolo: 'طحت!', revived: 'قمت! كمّل', soul: 'روح ثانية! قمت من جديد',
  mateDown: '{name} طاح، قوّمه!', mateUp: '{name} قام',
  joined: '{name} دخل معكم', left: '{name} طلع', back: '{name} رجع',
  hostMe: 'صرت أنت صاحب الغرفة', hostOther: '{name} صار صاحب الغرفة',
  reconnecting: 'النت ضعيف، نحاول نرجّعك…', reconnected: 'رجعنا!', lag: 'الاتصال بطيء شوي',
  cloudMade: 'انحفظ تقدمك، وهذا رمزك', cloudLinked: 'انربط الجهاز، وتقدمك صار واحد', cloudOffDone: 'انفصل هذا الجهاز، وتقدمه باقي عليه',
  cloudBadCode: 'الرمز عشر خانات، تأكد منه', cloudNoCode: 'ما لقينا هالرمز، تأكد منه', cloudOffline: 'ما قدرنا نوصل السيرفر، جرّب بعد شوي', cloudRate: 'جرّبت كثير، استنى شوي وارجع',
  tabMoved: 'الغرفة انفتحت بصفحة ثانية، فطلعت من هنا', tabHeld: 'الغرفة مفتوحة عندك بصفحة ثانية، ارجع لها',
  offlineSolo: 'ما فيه نت، خلّنا نلعب لحالك', notfound: 'ما لقينا الغرفة', full: 'الغرفة مليانة',
  ver: 'حدّث الصفحة، فيه نسخة جديدة', timeout: 'ما قدرنا نتصل، جرّب مرة ثانية',
  afk: 'وينك؟ حرّك عشان تكمّل', afkKick: 'طلّعناك عشانك مو موجود', catchUp: 'عطيناك {n} ذهب تلحق فيها الربع',
  restored: 'رجّعنا لك تطويراتك', soloBusy: 'جولتك مفتوحة بصفحة ثانية', soloNew: 'عندك جولة محفوظة واقفة على الموجة {n}. لو بدأت جديدة تروح المحفوظة.', soloNewYes: 'ابدأ جديدة', soloNewNo: 'لا، رجّعني', seen: 'وحش جديد: {name}', bossPhase: '{name} عصّب!', great: 'زعيم أعظم!', greatShield: 'درع! اقتلوا الحراس عشان ينكسر', greatBreak: 'انكسر الدرع! اضربوه', greatRise: 'قام من جديد!', bossDead: 'طاح {name}!',
  champ: '{kind}: {name}! اقتلوها وخذوا جائزتها', champSolo: '{kind}: {name}! اقتلها وخذ جائزتها', champDead: 'طاحت النخبة! خذ الجائزة',
  diffSet: 'الصعوبة: {name}', combo: 'تركيبة! {name}: {desc}',
  comboDone: 'تكمّل تركيبة «{name}»', comboPair: 'تتركب مع «{name}»', eventTook: 'تم',
  daily: 'تحدي اليوم: نفس السرداب لكل اللاعبين. ورّنا كم توصل!', dailyBest: 'أحسن رقم لك اليوم!', streak: 'سلسلتك: {n} أيام ورا بعض',
  title: 'لقب جديد: «{name}»', titles: 'انفتحت لك {n} ألقاب جديدة', titleHint: 'اختر لقبك من «أبطال الأسبوع» ثم «أنت»',
  joinedT: '{name} «{title}» دخل معكم',
  specialReady: '{name} جاهزة', needGold: 'ذهبك ما يكفي', mateName: 'رفيق',
  raceGo: 'سباق! كل واحد بسردابه، واللي يوصل أبعد يفوز', raceNeed: 'السباق يبغى لاعبين على الأقل', raceWin: 'فزت بالسباق!', raceEnd: 'خلص السباق', raceTie: 'تعادل!',
  raceWait: 'نستنى الباقين يخلصون…', watchFail: 'ما وصلتنا صورة {name}', raceTag: 'موجة {n}', raceTagOut: 'طاح بـ {n}', unranked: 'جولة الرفيق ما تدخل الترتيب', needPts: 'نقاطك ما تكفي', gotSkin: 'انفتح الشكل «{name}»', gotHero: 'انفتح {name}!', lobbyWait: 'ننتظر صاحب الغرفة يبدأ', best: 'رقم جديد!',
  copied: 'انسخ الكود', shareText: 'تعال العب معي سراديب! الكود {code}'
};
/* Data.say('wave', {n: 3}) → 'الموجة 3' */
function say(key, vars) {
  let s = str[key];
  if (s === undefined) return key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

SRD.Data = {
  VER, heroIds, heroes, skins, monsters, monsterIds, bossIds, projKinds, hazardKinds, dropKinds,
  upgradeIds, upgrades, themes, emotes, rules, diffs, champs, combos, events, bookIds, tips, titles, titleNo, titleName, quests, questsFor, str, say, ctxHero: null
};
if (SRD.L) SRD.L.deep(SRD.Data);          /* النسخة الإنجليزية: الأسماء والأوصاف تتبدل مكانها */
})();
