'use strict';
/* سراديب: الواجهة — الشاشات، شريط اللعب، الدكان، الأوراق، وكل الإدخال (لمس، كيبورد، ماوس، يد تحكم).
   • كل الأزرار تبلّغ main.js عن طريق onAction(action, payload) وبس؛ ما فيه منطق لعب هنا.
   • SRD.UI.input يتحدّث كل ما انقرأ (getter)، فـ main.js يقراه مرة كل فريم.
   • كل الدوال تتحمل حقول ناقصة وأي ترتيب نداء، وتشتغل حتى لو data.js / art.js / audio.js مو موجودة.

   SRD.UI = { init, profile, screen, connecting, lobby, hud, shop, banner, toast, paused, over, board, input }
*/
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const doc = document, root = doc.documentElement;
const $ = id => doc.getElementById(id);
const now = () => performance.now();
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d || 0);

/* ------------------------------------------------------------------ بيانات احتياطية لو data.js ما حمّل */
const HERO_FB = {
  knight: { name: 'الفارس', blurb: 'سيف ودرع، يدخل وسط المعمعة وما يهاب', sp: { name: 'هجمة', desc: 'اندفاع يخترق الوحوش' }, bars: { hp: 5, dmg: 4, range: 1 } },
  archer: { name: 'الرامي', blurb: 'سهامه سريعة ويصيد من بعيد', sp: { name: 'وابل', desc: 'مروحة سهام تخترق' }, bars: { hp: 2, dmg: 3, range: 5 } },
  mage: { name: 'الساحر', blurb: 'كرات نار تنفجر على الزحمة', sp: { name: 'نيزك', desc: 'نيزك ينزل وين ما تأشّر' }, bars: { hp: 1, dmg: 5, range: 4 } },
  healer: { name: 'الحكيم', blurb: 'يعالج الربع وشعاعه يلحق الوحوش', sp: { name: 'واحة', desc: 'هالة تعالجك أنت وربعك' }, bars: { hp: 3, dmg: 2, range: 4 } }
};
const EMOTE_FB = ['تعال!', 'شكراً', 'يلا', 'انتبه'];
const RARITY = { common: 'عادي', rare: 'نادر', epic: 'أسطوري' };
const SHEETS = ['shHow', 'shBoard', 'shConfirm', 'shPause', 'shDiff', 'shGear', 'shCloud', 'shIos', 'shQuest'];
const OPTS = [['sfx', 'الأصوات'], ['shake', 'اهتزاز الشاشة'], ['vibe', 'اهتزاز الجوال'], ['autoAim', 'تصويب تلقائي'], ['autoFire', 'ضرب تلقائي'], ['stickFix', 'دائرة التحريك بالزاوية'], ['full', 'ملء الشاشة']];
const T = {
  lbWait: 'استنى صاحب الغرفة يبدأ', raceBusy: 'فيه سباق شغّال، استنى يخلص', rcWin: 'فزت بالسباق!', rcTie: 'تعادل!', noName: 'لاعب', rcPlace: 'مركزك بالسباق: ', rcMine: 'خلصت جولتك', rcHd: 'السباق',
  rcPlay: 'يلعب', rcOut: 'طلع', backRoom: 'ارجع للغرفة', again: 'مرة ثانية',
  mate: 'رفيق آلي', mateDesc: 'يقاتل معك ويقوّمك لو طحت', mateOff: 'بدون',
  skins: 'الأشكال', gearSkins: 'أشكال {name}', gearHero: 'بطل مقفول', ptsYou: 'نقاطك', skBase: 'الأصلي', skOn: 'لابسه', skHave: 'عندك',
  gearOpen: 'افتح {name}', gearShort: 'ناقصك {n}', gearHint: 'من الموجة الثانية وفوق، كل موجة توصلها تعطيك نقطة، و«صعب» و«جحيم» يعطون أكثر.', locked: 'مقفول',
  ovPts: 'نقاط الجولة:', ovPtsAll: 'معك', stPts: 'نقاطك',
  full: 'ملء الشاشة', how: 'كيف؟', qDone: 'خلصت', wtOn: 'تتفرج على', hhLbl: 'بينكم: ', rvW: 'فزت ', rvL: 'فاز ', rvT: 'تعادل ', rvNone: 'ما سابقت أحد للحين. سوّ غرفة مع صاحبك واضغط «سباق».', wtShop: 'بالدكان الحين:', wtWait: 'نجيب لك صورة',
  coMove: 'اسحب بإبهامك على يسار الشاشة عشان تمشي', coMoveFix: 'حرّك الدائرة اللي تحت يسار عشان تمشي', coMoveK: 'امشِ بـ WASD أو الأسهم',
  coAim: 'اسحب بإبهامك على يمين الشاشة عشان تصوّب وتضرب', coAimAuto: 'بطلك يضرب لحاله. اسحب يمين الشاشة لو تبي تصوّب بنفسك', coAimK: 'صوّب بالماوس واضغط عشان تضرب', coAimAutoK: 'بطلك يضرب لحاله. صوّب بالماوس لو تبي تختار',
  coSp: 'قدرتك الخاصة جاهزة: اضغط الزر الذهبي', coSpK: 'قدرتك الخاصة جاهزة: اضغط المسافة',
  coBoss: 'كل خمس موجات يجي زعيم، وبعده تنزل طابق أعمق', coRed: 'العلامة الحمراء على الأرض يعني ضربة جاية. اطلع منها!',
  clOk: 'تقدمك محفوظ، وأجهزتك كلها عليها نفس التقدم', clBusy: 'نزامن تقدمك…', clOffline: 'ما قدرنا نوصل السيرفر. تقدمك باقي على جهازك، وبنحاول بعدين',
  clGone: 'هالرمز ما عاد موجود. افصل الجهاز واحفظ برمز جديد', clBad: 'الرمز عشر خانات، تأكد منه', clCopied: 'نسخنا الرمز',
  badCode: 'اكتب رقم الغرفة، خمس أرقام', poor: 'ذهبك ما يكفي', copied: 'نسخنا الرقم', copyFail: 'ما قدرنا ننسخ، اكتبه بيدك',
  slotWait: 'ننتظر لاعب…', you: 'أنت', lag: 'الاتصال بطيء شوي', recon: 'النت ضعيف، نحاول نرجّعك…',
  down: 'طاح', gone: 'انقطع', afk: 'غايب', dnCoop: 'خلّ أحد يوقف جنبك يقوّمك', dnRev: 'ربعك يقوّمك، اصبر…', dnSolo: 'لحظة…',
  bdLoad: 'نجيب الأسماء…', bdErr: 'ما قدرنا نجيب القائمة، جرّب بعدين', bdEmpty: 'محد لعب هالأسبوع، كن الأول!',
  leaveCoop: 'تطلع من الغرفة؟', leaveSolo: 'تطلع من الجولة؟', cfYes: 'إيه، اطلع', cfNo: 'لا، كمّل', on: 'شغّال', off: 'طافي', wave: 'الموجة',
  ready: 'جاهز', readyOn: 'جاهز ✓', sold: 'اشتريت',
  shopTitle: 'الدكان', free: 'ببلاش', evTake: 'اقبل', evDone: 'تم',
  diff: 'الصعوبة: ', dfBest: 'أحسن رقم: ', over: 'خلصت الجولة', stDiff: 'أعلى موجة · ',
  daily: 'تحدي اليوم', dlDesc: 'نفس السرداب للكل', dlStreak: '{n} أيام ورا بعض', dlBest: 'رقمك اليوم: ', dlNew: 'جديد', today: 'اليوم',
  bdEmptyD: 'محد لعب تحدي اليوم، كن الأول!', stStreak: 'أيام تحدي ورا بعض',
  tlOn: 'مختار', tlPick: 'اختر', bkNone: '؟؟؟', bkHint: 'ما قابلته للحين',
  stRuns: 'جولات لعبتها', stKills: 'وحوش قتلتها', stGold: 'ذهب جمعته', stNone: 'ما لعبت فيه', saved: 'نزّلنا الصورة عندك',
  shareRes: 'وصلت الموجة {n} في سراديب! تقدر تعدّيني؟'
};
const data = () => SRD.Data || {};
const heroIds = () => { const d = data(); return d.heroIds && d.heroIds.length ? d.heroIds : Object.keys(HERO_FB); };
const heroOf = id => { const d = data(); return (d.heroes && d.heroes[id]) || HERO_FB[id] || HERO_FB.knight; };
const heroId = id => (heroIds().indexOf(id) >= 0 ? id : heroIds()[0]);
/* التقدم الدائم: البطل المقفول (lock = سعره) والأشكال (0 = الأصلي) */
const heroLocked = id => !!(heroOf(id).lock && !(st.prof.own || {})['h:' + id]);
const skinsOf = id => { const d = data(); return (d.skins && d.skins[id]) || []; };
const skinHas = (id, n) => n === 0 || !!(skinsOf(id)[n - 1] && (st.prof.own || {})['s:' + id + ':' + n]);
const skinNow = id => { const n = num((st.prof.skin || {})[id]) | 0; return n > 0 && skinHas(id, n) ? n : 0; };
const say = (k, fb) => { const d = data(); return (d.str && d.str[k]) || fb; };

/* ------------------------------------------------------------------ الحالة */
const st = {
  cb: null, screen: 'menu', prof: { name: '', hero: 'knight', opts: {}, best: null, stats: null, rejoin: null }, over: null, homeKey: '',
  hud: {}, shop: {}, lobby: {}, coop: false, shopOpen: false, shopMax: 25, shopSec: -1,
  pauseOpen: false, sheetMode: 'pause', bdKind: 'solo', bdDiff: 0, dfMode: 'solo', usedL: false, usedR: false, pulsed: false, tick: 0, slot: 0,
  bannerT: 0, unlocked: false
};
const E = {};   // عناصر الصفحة بالـ id
const act = (a, p) => { if (st.cb) st.cb(a, p); };
const sfx = n => { const a = SRD.Audio; if (a && a.sfx) { try { a.sfx(n); } catch (e) { /* ساكت */ } } };

/* كتابة للصفحة بس لما القيمة تتغير (hud ينادى كل فريم) */
if (SRD.L) { SRD.L.deep(T); SRD.L.deep(OPTS); }          /* النسخة الإنجليزية */
function tx(el, v) { v = String(v == null ? '' : v); if (el && el._t !== v) { el._t = v; el.textContent = v; } }
function hid(el, on) { on = !!on; if (el && el.hidden !== on) el.hidden = on; }
function cls(el, c, on) { on = !!on; const k = '_c' + c; if (el && el[k] !== on) { el[k] = on; el.classList.toggle(c, on); } }
function sty(el, k, v) { const m = el._s || (el._s = {}); if (m[k] !== v) { m[k] = v; el.style.setProperty(k, v); } }
function mk(tag, c, text) { const e = doc.createElement(tag); if (c) e.className = c; if (text != null) e.textContent = text; return e; }
/* اسم لاعب: يبقى مثل ما كتبه صاحبه (النسخة الإنجليزية ما تترجمه لو صادف كلمة من اللعبة) */
function keep(e) { e.setAttribute('data-keep', ''); return e; }
function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
function mmss(s) { s = Math.max(0, Math.round(num(s))); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

/* ------------------------------------------------------------------ رسم البكسل على كانفس صغير */
const FB_ICONS = {
  ui_coin: ['..kkkk..', '.kyyyak.', 'kyywyaak', 'kyyyyaOk', 'kyyyaaOk', 'kyaaaOOk', '.kaaOOk.', '..kkkk..'],
  ui_skull: ['.kkkkkk.', 'kwwwwwwk', 'kwkwwkwk', 'kwkwwkwk', 'kwwwwwwk', '.kwkkwk.', '.kwwwwk.', '..kkkk..'],
  ui_potion: ['..kkkk..', '..kllk..', '..kllk..', '.kkrrkk.', 'krrrrrrk', 'kriirrRk', 'krrrrRRk', '.kkkkkk.'],
  ui_gem: ['..kkkk..', '.kccclk.', 'kcwccbbk', 'kcccbbBk', '.kcbbBk.', '..kbBk..', '...kk...', '........'],
  ui_crown: ['y..yy..y', 'ya.yy.ay', 'yayyyyay', 'aaaaaaaa', 'OOOOOOOO']
};
function artReady() {
  const a = SRD.Art; if (!a || !a.def) return null;
  if (!artReady.done) { artReady.done = true; for (const k in FB_ICONS) if (!a.has(k)) a.def(k, { w: 8, h: FB_ICONS[k].length, frames: [FB_ICONS[k]] }); }
  return a;
}
/* يرسم إطار واحد بحجمه الأصلي؛ pad=1 يترك مكان للحدود */
function spr(cv, name, frame, o, pad) {
  const a = artReady(), s = a && a.get(name);
  if (!s) return false;
  pad = pad ? 1 : 0;
  const w = s.w + pad * 2, h = s.h + pad * 2;
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  const g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
  a.draw(g, name, frame, pad + s.ax, pad + s.ay, o);
  return true;
}
/* يكبّر الكانفس بعدد صحيح عشان يملأ صندوقه */
function fit(cv, bw, bh) {
  if (!cv.width || !cv.height) return;
  const k = Math.max(1, Math.min(Math.floor(bw / cv.width) || 1, Math.floor(bh / cv.height) || 1));
  const w = cv.width * k + 'px', h = cv.height * k + 'px';
  if (cv.style.width !== w) cv.style.width = w;
  if (cv.style.height !== h) cv.style.height = h;
}
function icon(cv, name, fb, box) {
  const a = artReady(); if (!a) return;
  const n = a.has(name) ? name : a.has(fb) ? fb : a.has('ui_gem') ? 'ui_gem' : null;
  if (!n || !spr(cv, n, 0)) return;
  fit(cv, box, box);
}
function mkIcon(name, fb, box) { const cv = mk('canvas', 'ic'); icon(cv, name, fb, box); return cv; }

/* شخصيات الأبطال: كل كانفس يحمل _h = {hero, slot, walk, down} ويتحرك مع النبضة */
const OUT = { outline: '#181425' };
function heroCv(cv, hero, slot, walk, down, skin) {
  cv = cv || mk('canvas');
  cv._h = { hero: heroId(hero), slot: num(slot) & 3, walk: !!walk, down: !!down, skin: num(skin) | 0 };
  drawHero(cv); return cv;
}
function drawHero(cv) {
  const h = cv._h; if (!h) return;
  const a = artReady(), pose = h.down ? '_down' : h.walk ? '_walk' : '_idle';
  const name = h.skin > 0 && a && a.has(h.hero + '_s' + h.skin + pose) ? h.hero + '_s' + h.skin + pose : h.hero + pose;
  const f = h.down ? 0 : h.walk ? st.tick : st.tick >> 2;
  if (!spr(cv, name, f, { slot: h.slot, outline: OUT.outline }, true)) return;
  const b = cv.parentElement;
  if (b && b.clientHeight) fit(cv, b.clientWidth || 999, b.clientHeight);
  else if (!cv.style.width) fit(cv, 999, 60);
}
function animate() {
  if (doc.hidden) return;
  st.tick++;
  const list = E.ui.querySelectorAll('.sb canvas');
  for (const cv of list) if (cv._h && cv.offsetParent !== null && (cv._h.walk || !(st.tick & 3))) drawHero(cv);
}
function refit() { for (const cv of E.ui.querySelectorAll('.sb canvas')) drawHero(cv); }

/* صور ورقة «كيف ألعب» (٤٠×٣٢ بكسل) */
function drawTips() {
  const a = artReady(); if (!a) return;
  const put = (g, n, f, x, y, o) => { if (a.has(n)) a.draw(g, n, f, x, y, o); };
  for (const cv of E.ui.querySelectorAll('canvas[data-tip]')) {
    const g = cv.getContext('2d'), i = +cv.dataset.tip; g.clearRect(0, 0, 40, 32);
    g.fillStyle = '#3a3558'; for (let y = 0; y < 32; y += 8) for (let x = (y & 8) ? 0 : 8; x < 40; x += 16) g.fillRect(x, y, 8, 8);
    if (i === 0) {
      put(g, 'knight_walk', 1, 11, 27, { slot: 0, outline: OUT.outline });
      g.fillStyle = '#fee761'; for (let k = 0; k < 4; k++) g.fillRect(19 + k * 3, 18 - k, 2, 2);
      put(g, 'scarab_walk', 0, 32, 18, { flip: true, outline: OUT.outline });
    } else if (i === 1) {
      g.fillStyle = '#a22633'; g.fillRect(16, 16, 20, 12); g.fillRect(13, 19, 26, 6);
      g.fillStyle = '#e43b44'; g.fillRect(18, 18, 16, 8); g.fillRect(15, 20, 22, 4);
      put(g, 'skel_wind', 0, 28, 20, { flip: true, outline: OUT.outline });
      put(g, 'archer_walk', 2, 8, 28, { slot: 2, flip: true, outline: OUT.outline });
    } else if (i === 2) {
      put(g, 'mage_down', 0, 14, 27, { slot: 1, outline: OUT.outline });
      put(g, 'healer_idle', 0, 28, 28, { slot: 2, flip: true, outline: OUT.outline });
      g.fillStyle = '#63c74d'; g.fillRect(6, 9, 18, 3); g.fillStyle = '#181425'; g.fillRect(17, 9, 7, 3);
      g.fillStyle = '#63c74d'; g.fillRect(13, 3, 2, 5); g.fillRect(11, 5, 6, 1);
    } else {
      const c = a.has('ic_coin') ? 'ic_coin' : 'ui_coin', p = a.has('ic_dmg') ? 'ic_dmg' : 'ui_gem', sc = a.get(c), sp = a.get(p);
      g.fillStyle = '#181425'; g.fillRect(3, 6, 20, 20); g.fillStyle = '#0099db'; g.fillRect(3, 6, 20, 2);
      a.draw(g, p, 0, 13, 16 + (sp.h >> 1) + 1, null);
      a.draw(g, c, 0, 32, 16 + (sc.h >> 1) + 1, null);
      g.fillStyle = '#fee761'; g.fillRect(25, 15, 2, 2);
    }
  }
}

/* ------------------------------------------------------------------ اختيار البطل (القائمة، الغرفة، نهاية الجولة) */
const BARS = [['hp', 'hp', 'صحة'], ['dm', 'dmg', 'ضرر'], ['rg', 'range', 'مدى']];
function buildPicker(box, mini) {
  box.textContent = '';
  for (const id of heroIds()) {
    const h = heroOf(id), b = mk('button', 'hcard');
    b.type = 'button'; b.dataset.hero = id; b.dataset.snd = 'none'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', h.name);
    const sb = mk('span', 'sb'); sb.appendChild(heroCv(null, id, 0, false)); b.appendChild(sb);
    b.appendChild(mk('span', 'hn', h.name));
    if (h.lock) { const lk = mk('span', 'lk'); lk.appendChild(mkIcon('ic_pts', 'ui_gem', 16)); lk.appendChild(mk('b', 'num', Math.round(num(h.lock)))); b.appendChild(lk); }
    box.appendChild(b);
  }
}
function mySlot() { return st.slot & 3; }
function setSlot(v) { if (v != null && isFinite(v)) st.slot = v & 3; }
function syncPickers() {
  const cur = heroId(st.prof.hero), slot = st.screen === 'menu' ? 0 : mySlot();
  for (const box of [E.pickMenu, E.pickLobby, E.pickOver]) for (const b of box.children) {
    const id = b.dataset.hero, on = id === cur, lock = heroLocked(id), sk = lock ? 0 : skinNow(id);
    b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
    cls(b, 'lock', lock); b.setAttribute('aria-label', heroOf(id).name + (lock ? ' (' + T.locked + ')' : ''));
    const cv = b.querySelector('canvas'), h = cv && cv._h;
    if (h && (h.walk !== on || h.slot !== slot || h.skin !== sk)) { h.walk = on; h.slot = slot; h.skin = sk; drawHero(cv); }
  }
  const h = heroOf(cur), p = E.heroInfo; p.textContent = '';
  if (skinsOf(cur).length) { const c = mk('button', 'hsk', T.skins); c.type = 'button'; c.dataset.snd = 'none'; p.appendChild(c); }
  p.appendChild(mk('b', '', h.name)); p.appendChild(doc.createTextNode(' ' + (h.blurb || '')));
  if (h.sp && h.sp.name) p.appendChild(mk('small', '', 'قدرته «' + h.sp.name + '»' + (h.sp.desc ? ': ' + h.sp.desc : '')));
  { const hb = mk('span', 'hb');        /* أشرطة البطل المختار (كانت داخل كل كرت، ومع خمس أبطال ما عاد لها مكان) */
    for (const [c, k, label] of BARS) {
      const row = mk('span', c); row.appendChild(mk('b', '', label));
      const v = num(h.bars && h.bars[k], 3);
      for (let i = 1; i <= 5; i++) row.appendChild(mk('i', i <= v ? 'on' : ''));
      hb.appendChild(row);
    }
    p.appendChild(hb); }
  if (E.cnSpr._h) { E.cnSpr._h.hero = cur; E.cnSpr._h.skin = skinNow(cur); drawHero(E.cnSpr); }
  if (!st.hud.spName) tx(E.spName, h.sp && h.sp.name);
}
function pickHero(id) {
  id = heroId(id);
  if (heroLocked(id)) { sfx('ui_click'); openGear('hero', id); return; }
  if (id === heroId(st.prof.hero)) { sfx('ui_click'); if (st.screen === 'menu' && skinsOf(id).length) openGear('skins', id); return; }
  st.prof.hero = id; sfx('ui_click'); syncPickers(); act('hero', { id });
}

/* ------------------------------------------------------------------ فتح بطل أو شكل بالنقاط
   st.gear = {mode: 'hero'|'skins', hero, view}. كرت الشكل اللي عندك ينلبس بضغطة، واللي ما عندك يطلع له زر الفتح تحت */
function openGear(mode, hero) { st.gear = { mode, hero, view: mode === 'skins' ? skinNow(hero) : 0 }; renderGear(); hid(E.shGear, false); }
function renderGear() {
  const gr = st.gear; if (!gr) return;
  if (gr.mode === 'hero' && !heroLocked(gr.hero)) { hid(E.shGear, true); return; }
  const h = heroOf(gr.hero), pts = Math.round(num(st.prof.pts)), list = E.grList;
  tx(E.grTitle, gr.mode === 'hero' ? T.gearHero : T.gearSkins.replace('{name}', h.name));
  E.grPts.textContent = T.ptsYou + ' '; E.grPts.appendChild(mkIcon('ic_pts', 'ui_gem', 20)); E.grPts.appendChild(mk('b', 'num', pts));
  list.textContent = ''; cls(list, 'one', gr.mode === 'hero');
  let cost = 0, label = '';
  if (gr.mode === 'hero') {
    const box = mk('div', 'ghero'), sb = mk('span', 'sb'); sb.appendChild(heroCv(null, gr.hero, 0, true)); box.appendChild(sb);
    const gi = mk('span', 'gi'); gi.appendChild(mk('b', '', h.name)); gi.appendChild(mk('span', '', h.blurb || ''));
    if (h.sp && h.sp.name) gi.appendChild(mk('small', '', 'قدرته «' + h.sp.name + '»' + (h.sp.desc ? ': ' + h.sp.desc : '')));
    box.appendChild(gi); list.appendChild(box);
    cost = Math.round(num(h.lock)); label = T.gearOpen.replace('{name}', h.name);
  } else {
    const cur = skinNow(gr.hero), sks = skinsOf(gr.hero);
    for (let n = 0; n <= sks.length; n++) {
      const sk = n ? sks[n - 1] : null, has = skinHas(gr.hero, n);
      const b = mk('button', 'gcard' + (n === cur ? ' sel' : '') + (n === gr.view ? ' view' : '')); b.type = 'button'; b.dataset.n = n; b.dataset.snd = 'none';
      const sb = mk('span', 'sb'); sb.appendChild(heroCv(null, gr.hero, 0, n === gr.view, false, n)); b.appendChild(sb);
      b.appendChild(mk('span', 'hn', sk ? sk.name : T.skBase));
      const gs = mk('span', 'gs');
      if (n === cur) gs.textContent = T.skOn; else if (has) gs.textContent = T.skHave;
      else { gs.classList.add('pr'); gs.appendChild(mkIcon('ic_pts', 'ui_gem', 16)); gs.appendChild(mk('b', 'num', Math.round(num(sk.cost)))); }
      b.appendChild(gs); list.appendChild(b);
    }
    if (gr.view > 0 && sks[gr.view - 1] && !skinHas(gr.hero, gr.view)) { cost = Math.round(num(sks[gr.view - 1].cost)); label = T.gearOpen.replace('{name}', '«' + sks[gr.view - 1].name + '»'); }
  }
  const buy = E.bGearBuy, short = cost - pts;
  hid(buy, !cost);
  if (cost) {
    cls(buy, 'off', short > 0); buy.setAttribute('aria-disabled', short > 0 ? 'true' : 'false');
    buy.textContent = (short > 0 ? T.gearShort.replace('{n}', short) : label) + ' ';
    if (short <= 0) buy.appendChild(mk('b', 'num', cost));
    buy.appendChild(mkIcon('ic_pts', 'ui_gem', 20));
  }
  tx(E.grHint, T.gearHint);
}
function gearPick(n) {
  const gr = st.gear; if (!gr || gr.mode !== 'skins') return;
  sfx('ui_click'); gr.view = n;
  if (skinHas(gr.hero, n) && skinNow(gr.hero) !== n) { st.prof.skin = Object.assign({}, st.prof.skin, { [gr.hero]: n }); act('skin', { hero: gr.hero, n }); }
  renderGear(); syncPickers();
}
function gearBuy() {
  const gr = st.gear; if (!gr) return;
  if (E.bGearBuy.classList.contains('off')) { sfx('ui_error'); return; }
  act('unlock', gr.mode === 'hero' ? { hero: gr.hero } : { hero: gr.hero, skin: gr.view });
}

/* ------------------------------------------------------------------ الملف الشخصي والقائمة */
function profile(p) {
  p = p || {};
  const pr = st.prof;
  if (typeof p.name === 'string') pr.name = p.name;
  if (p.hero) pr.hero = p.hero;
  if (p.opts) pr.opts = Object.assign({}, p.opts);
  if ('best' in p) pr.best = p.best;
  if ('stats' in p) pr.stats = p.stats;
  if ('diff' in p) pr.diff = diffIx(p.diff);
  if ('rejoin' in p) pr.rejoin = p.rejoin;
  if ('resume' in p) pr.resume = p.resume;
  if ('quests' in p) { pr.quests = p.quests || []; drawQuests(); }
  if ('daily' in p) pr.daily = p.daily || {};
  if ('book' in p) pr.book = p.book;
  if ('titles' in p) pr.titles = p.titles;
  if ('rivals' in p) pr.rivals = p.rivals;
  if ('title' in p) pr.title = p.title;
  if ('pts' in p) pr.pts = num(p.pts);
  if ('own' in p) pr.own = p.own || {};
  if ('skin' in p) pr.skin = p.skin || {};
  if ('mate' in p) pr.mate = p.mate || '';
  if ('cloud' in p) pr.cloud = p.cloud || {};
  if (E.shCloud && !E.shCloud.hidden) renderCloud();
  if (E.shGear && !E.shGear.hidden) renderGear();
  if (E.shBoard && !E.shBoard.hidden && st.bdKind === 'me') myStats();
  if (doc.activeElement !== E.inName && E.inName.value !== pr.name) E.inName.value = pr.name;
  const bw = pr.best && num(pr.best.wave);
  hid(E.mBest, !bw);
  if (bw && E.mBest._v !== bw) { E.mBest._v = bw; E.mBest.textContent = 'أحسن رقم لك: الموجة '; const b = mk('b', 'num', bw); E.mBest.appendChild(b); }
  const rj = pr.rejoin; hid(E.bRejoin, !rj);
  if (rj) {
    let c = E.bRejoin.querySelector('.num');
    if (!c) { c = mk('span', 'num'); c.style.fontSize = '22px'; E.bRejoin.appendChild(c); }
    tx(c, rj.code == null ? '' : rj.code);
  }
  const rs = rj ? null : pr.resume; hid(E.bSoloBack, !rs); cls(E.qRow, 'two', !!rs);          /* جولة فردية محفوظة (لو فيه غرفة يرجع لها، زر الغرفة أولى) */
  if (rs) {
    let c = E.bSoloBack.querySelector('.num');
    if (!c) { c = mk('span', 'num'); c.style.fontSize = '22px'; E.bSoloBack.appendChild(c); }
    tx(c, T.wave + ' ' + num(rs.wave));
  }
  cls(E.bSolo, 'new', !(pr.daily && num(pr.daily.tries) > 0));      /* علامة «تحدي اليوم» لين يلعبه */
  syncPickers(); syncOpts();
}
function commitName() {
  const v = E.inName.value.replace(/\s+/g, ' ').trim().slice(0, 12);
  if (E.inName.value !== v && doc.activeElement !== E.inName) E.inName.value = v;
  if (v !== st.prof.name) { st.prof.name = v; act('name', { name: v }); }
}
/* الأرقام العربية والفارسية تتحول لاتينية */
function digits(s) {
  return String(s || '').replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6F0)).replace(/\D/g, '').slice(0, 5);
}
function submitJoin() {
  const code = digits(E.inCode.value); E.inCode.value = code;
  if (code.length !== 5) { sfx('ui_error'); shake(E.fJoin); toast(T.badCode, 'bad'); try { E.inCode.focus(); } catch (e) { /* */ } return; }
  sfx('ui_click'); commitName(); E.inCode.blur(); act('join', { code });
}

/* ------------------------------------------------------------------ الشاشات */
const SCREENS = { menu: 'scMenu', connecting: 'scConn', lobby: 'scLobby', over: 'scOver' };
function screen(name) {
  if (!SCREENS[name] && name !== 'game') name = 'menu';
  const prev = st.screen, g = name === 'game';
  st.screen = name; E.ui.dataset.screen = name;
  for (const k in SCREENS) hid(E[SCREENS[k]], k !== name);
  hid(E.pad, !g); hid(E.hud, !g); hid(E.spBtn, !g);
  if (name !== prev) {
    releaseAll(); closeEmote();
    for (const id of SHEETS) hid(E[id], true);
    st.pauseOpen = false;
    const a = doc.activeElement; if (a && a !== doc.body && a.blur) a.blur();
    if (name === 'menu' || name === 'over' || name === 'lobby') { const s = E[SCREENS[name]]; if (s) s.scrollTop = 0; }
  }
  if (!g && prev === 'game') st.shop = {};   // دكان الجولة اللي راحت ما يرجع يفتح
  if (!g) { st.watch = false; cls(E.ui, 'watch', false); hid(E.watchBar, true); }
  if (!g) { hid(E.shop, true); st.shopOpen = false; hid(E.downed, true); hid(E.banner, true); hid(E.ghostL, true); hid(E.ghostR, true); }
  else { hud(st.hud); if (st.shop && st.shop.open) shop(st.shop); }
  syncPickers(); refit(); placeTop(); syncHome();
}
function connecting(c) {
  c = c || {};
  if (c.text != null) tx(E.cnText, c.text);
}

/* ------------------------------------------------------------------ غرفة الأصحاب */
function lobby(l) {
  l = l || {}; st.lobby = l;
  const roster = (Array.isArray(l.roster) ? l.roster : []).filter(r => r && typeof r === 'object'), me = l.mySlot == null ? -1 : num(l.mySlot);
  st.coop = true;
  tx(E.lbCode, l.code == null || l.code === '' ? '-----' : l.code);
  let sig = me + '|' + (l.isHost ? 1 : 0);
  for (const r of roster) sig += '|' + [r.slot, r.name, r.hero, r.conn === false ? 0 : 1, r.host ? 1 : 0, num(r.tt), num(r.sk)].join(',');
  if (E.lbSlots._sig !== sig) {
    E.lbSlots._sig = sig; E.lbSlots.textContent = '';
    const hostSlot = l.hostSlot != null ? l.hostSlot : (roster.find(r => r && r.host) || {}).slot;
    for (let s = 0; s < 4; s++) {
      const r = roster.find(x => x && num(x.slot, -1) === s), li = mk('li', 'slot s' + s);
      if (!r) { li.classList.add('empty'); li.appendChild(mk('span', 'sn', T.slotWait)); E.lbSlots.appendChild(li); continue; }
      if (r.conn === false) li.classList.add('off');
      const sb = mk('span', 'sb'); sb.appendChild(heroCv(null, r.hero, s, s === me, false, r.sk)); li.appendChild(sb);
      const si = mk('span', 'si'); si.appendChild(keep(mk('span', 'sn', r.name || T.noName))); const tn = r.conn !== false && data().titleName ? data().titleName(r.tt) : '';      /* اللي له لقب: لقبه بدل اسم البطل (البطل باين من صورته) */
      const sm = mk('small', tn ? 'tt' : '', r.conn === false ? T.gone : tn || heroOf(heroId(r.hero)).name);
      si.appendChild(sm); li.appendChild(si);
      if (s === me) li.appendChild(mk('span', 'you', T.you));
      if (hostSlot === s || (hostSlot == null && l.isHost && s === me)) { const c = mkIcon('ic_crown', 'ui_crown', 24); c.classList.add('crown'); li.appendChild(c); }
      E.lbSlots.appendChild(li);
    }
    refit();
  }
  setSlot(l.mySlot);
  { const go = !!l.isHost && !l.busy;          /* سباق شغّال وأنا مو فيه: الكل يستنى */
    hid(E.lbGo, !go); E.bStart.disabled = !l.canStart; hid(E.bRace, !!l.pub); E.bRace.disabled = !l.canRace;
    hid(E.lbWait, go); tx(E.lbWait, l.busy ? T.raceBusy : T.lbWait); }
  hid(E.bDiff, !!l.pub); E.bDiff.disabled = !l.isHost; tx(E.bDiff, T.diff + diffs()[diffIx(l.diff)].name);
  if (!l.isHost && st.dfMode === 'lobby') hid(E.shDiff, true);
  syncPickers();
}

/* ------------------------------------------------------------------ نهاية الجولة */
function floorName(depth, name) {
  if (name) return name;
  const th = data().themes, d = num(depth);
  return d > 0 && th && th.length ? th[(d - 1) % th.length].name : d > 0 ? 'الطابق ' + d : '-';
}
function over(o) {
  o = o || {}; st.over = o;
  const rc = o.race && Array.isArray(o.race.rows) ? o.race : null;
  { const di = diffIx(o.diff); tx(E.ovTitle, rc ? (!rc.done ? T.rcMine : rc.tie ? T.rcTie : num(rc.place) === 1 ? T.rcWin : T.rcPlace + Math.round(num(rc.place))) : o.daily ? T.daily : T.over + (di > 0 ? ' · ' + diffs()[di].name : '')); }
  tx(E.ovWave, num(o.wave)); tx(E.ovFloor, floorName(o.depth, o.floorName)); tx(E.ovKills, num(o.kills)); tx(E.ovGold, num(o.gold)); tx(E.ovTime, mmss(o.time));
  hid(E.ovNew, !o.isBest);
  const best = num(o.best && typeof o.best === 'object' ? o.best.wave : o.best);
  hid(E.ovBest, !best || o.isBest || !!rc);           /* بالسباق الجدول أهم من «أحسن رقم» */
  if (best) { E.ovBest.textContent = o.daily ? 'أحسن رقم لك اليوم: الموجة ' : 'أحسن رقم لك: الموجة '; E.ovBest.appendChild(mk('b', 'num', best)); }
  hid(E.ovRank, !o.rank && !o.note);
  if (!o.rank && o.note) E.ovRank.textContent = o.note;
  if (o.rank) { E.ovRank.textContent = o.daily ? 'ترتيبك اليوم: ' : 'ترتيبك هالأسبوع: '; E.ovRank.appendChild(mk('b', 'num', '#' + o.rank)); }
  { const pts = Math.round(num(o.pts)); hid(E.ovPts, !(pts > 0));
    if (pts > 0) { E.ovPts.textContent = T.ovPts + ' '; E.ovPts.appendChild(mk('b', 'num', '+' + pts)); E.ovPts.appendChild(doc.createTextNode(' · ' + T.ovPtsAll + ' ')); E.ovPts.appendChild(mk('b', 'num', Math.round(num(o.ptsAll)))); } }
  const mates = Array.isArray(o.mates) ? o.mates : [], ul = E.ovMates; ul.textContent = '';
  hid(ul, mates.length < 2 && !rc);
  if (rc) {             /* ترتيب السباق: الموجة ثم الوحوش، واللي لسا يلعب مكتوب جنبه */
    const hd = mk('li', 'hd'); hd.appendChild(mk('span', '', T.rcHd));
    for (const t of ['الموجة', 'وحوش', '']) hd.appendChild(mk('b', '', t));
    ul.appendChild(hd);
    /* الرقم = المركز الفعلي: اللي تساووا بالموجة والوحوش لهم نفس الرقم */
    const rank = m => 1 + rc.rows.filter(q => q && (num(q.wave) > num(m.wave) || (num(q.wave) === num(m.wave) && num(q.kills) > num(m.kills)))).length;
    rc.rows.forEach(m => {
      if (!m) return;
      const li = mk('li', 's' + (num(m.slot) & 3) + (m.me ? ' me' : ''));
      const c = mk('span', 'rn'), pn = keep(mk('span', 'pn', m.name || T.noName)); pn.dir = 'auto';
      c.appendChild(mk('i', '', rank(m) + '. ')); c.appendChild(pn); li.appendChild(c);
      li.appendChild(mk('b', '', Math.round(num(m.wave)))); li.appendChild(mk('b', '', Math.round(num(m.kills))));
      li.appendChild(mk('b', 'st', m.out ? T.rcOut : m.over ? '' : T.rcPlay));
      if (m.h2h) li.appendChild(mk('small', 'hh', T.hhLbl + h2hText(m.h2h)));          /* سجلي مع هالخصم بعد هالسباق */
      ul.appendChild(li);
    });
  } else if (mates.length >= 2) {
    const hd = mk('li', 'hd'); hd.appendChild(mk('span', '', 'الربع'));
    for (const t of ['وحوش', 'قوّم', 'عالج']) hd.appendChild(mk('b', '', t));
    ul.appendChild(hd);
    setSlot(o.mySlot); const me = mySlot();
    for (const m of mates) {
      if (!m) continue;
      const li = mk('li', 's' + (num(m.slot) & 3) + (num(m.slot) === me ? ' me' : ''));
      li.appendChild(keep(mk('span', '', (m.name || T.noName) + ' · ' + heroOf(heroId(m.hero)).name)));
      for (const k of ['kills', 'revives', 'healed']) li.appendChild(mk('b', '', Math.round(num(m[k]))));
      ul.appendChild(li);
    }
  }
  hid(E.bAgain, !o.canRestart); tx(E.bAgain, rc ? T.backRoom : T.again);
  hid(E.bWatch, !o.canWatch); hid(E.bShareRes, !!o.canWatch);          /* لسا فيه أحد يلعب: «تفرّج» مكان «شارك» لين تطلع النتيجة */
  syncPickers();
}

/* صورة النتيجة: كرت مربع فيه الموجة والبطل، يتشارك كملف أو ينزل على الجهاز */
function resultCard(o) {
  const W = 1080, cv = mk('canvas'); cv.width = cv.height = W;
  const g = cv.getContext('2d'), px = 'SrdPx, Handjet, Tajawal, sans-serif', tx2 = 'Tajawal, sans-serif';
  g.fillStyle = '#181425'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#211d33';
  for (let r = 0; r * 60 < W; r++) for (let x = (r & 1 ? -60 : 0); x < W; x += 120) g.fillRect(x + 3, r * 60 + 3, 114, 54);
  g.fillStyle = '#feae34'; g.fillRect(0, 0, W, 16); g.fillRect(0, W - 16, W, 16); g.fillRect(0, 0, 16, W); g.fillRect(W - 16, 0, 16, W);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const en = !!(SRD.L && SRD.L.en); try { g.direction = en ? 'ltr' : 'rtl'; } catch (e) { /* قديم */ }
  const text = (s, y, font, col, sh) => { if (en) s = SRD.L.t(String(s)); s = String(s).replace(/[\u2068\u2069]/g, ''); g.font = font; if (sh) { g.fillStyle = sh; g.fillText(s, W / 2, y + 10); } g.fillStyle = col; g.fillText(s, W / 2, y); };
  text('سراديب', 200, '900 190px ' + px, '#feae34', '#b86f50');
  text('وصلت الموجة', 300, '700 56px ' + tx2, '#c0cbdc');
  text(String(Math.round(num(o.wave))), 560, '900 300px ' + px, '#fee761', '#f77622');
  const hero = heroId(st.prof.hero), hc = heroCv(null, hero, mySlot(), false, false, skinNow(hero));
  if (hc.width && hc.height) {
    const k = Math.floor(250 / hc.height) || 1; g.imageSmoothingEnabled = false;
    g.drawImage(hc, Math.round(W / 2 - hc.width * k / 2), 610, hc.width * k, hc.height * k);
  }
  text('\u2068' + String(st.prof.name || T.noName).replace(/[\u2066-\u2069]/g, '') + '\u2069 · ' + heroOf(hero).name, 930, '800 64px ' + tx2, '#ffffff');
  text((o.daily ? T.daily + '  ·  ' : diffIx(o.diff) > 0 ? diffs()[diffIx(o.diff)].name + '  ·  ' : '') + floorName(o.depth, o.floorName) + '  ·  ' + Math.round(num(o.kills)) + ' وحش  ·  ' + mmss(o.time), 1000, '700 44px ' + tx2, '#c0cbdc');
  g.direction = 'ltr'; text(location.host + location.pathname.replace(/\/(index\.html)?$/, ''), 1048, '700 30px ' + tx2, '#8b9bb4');
  return cv;
}
function shareResult() {
  const o = st.over; if (!o) return;
  let cv; try { cv = resultCard(o); } catch (e) { return; }
  const msg = T.shareRes.replace('{n}', Math.round(num(o.wave))) + ' ' + location.origin + location.pathname;
  cv.toBlob(b => {
    if (!b) return;
    try {
      const f = typeof File === 'function' ? new File([b], 'saradeeb.png', { type: 'image/png' }) : null;
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], text: msg }).catch(() => {}); return; }
    } catch (e) { /* ننزلها بدل المشاركة */ }
    const a = mk('a'), u = URL.createObjectURL(b); a.href = u; a.download = 'saradeeb.png'; doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 8000); toast(T.saved, 'good');
  }, 'image/png');
}

/* ------------------------------------------------------------------ الصعوبة */
function diffs() { const d = data().diffs; return Array.isArray(d) && d.length ? d : [{ name: 'عادي', desc: '' }]; }
function diffIx(v) { return clamp(Math.round(num(v)), 0, diffs().length - 1); }
function bestBy(i) { const b = st.prof.best && st.prof.best.byDiff; return Math.round(num(b && b[i])); }
/* mode: 'solo' يبدأ لعب لحالك، 'lobby' صاحب الغرفة يغيّر صعوبة غرفته */
function openDiff(mode) {
  st.dfMode = mode;
  const cur = diffIx(mode === 'lobby' ? (st.lobby && st.lobby.diff) : st.prof.diff);
  E.dfList.textContent = '';
  if (mode !== 'lobby') {         /* تحدي اليوم: أول خيار لما تلعب لحالك */
    const dl = st.prof.daily || {}, b = mk('button', 'btn df dd'); b.type = 'button';
    b.appendChild(mk('b', '', T.daily)); b.appendChild(mk('small', '', num(dl.streak) > 1 ? T.dlStreak.replace('{n}', Math.round(num(dl.streak))) : T.dlDesc));
    const t = mk('i', '', num(dl.best) ? T.dlBest : T.dlNew); if (num(dl.best)) t.appendChild(mk('span', 'num', Math.round(num(dl.best)))); b.appendChild(t);
    b.addEventListener('click', () => { sfx('ui_click'); hid(E.shDiff, true); autoFull(); act('daily'); });
    E.dfList.appendChild(b);
  }
  diffs().forEach((d, i) => {
    const b = mk('button', 'btn df d' + i); b.type = 'button'; b.setAttribute('aria-pressed', i === cur ? 'true' : 'false');
    b.appendChild(mk('b', '', d.name)); b.appendChild(mk('small', '', d.desc || ''));
    const bw = bestBy(i); if (bw) { const t = mk('i', '', T.dfBest); t.appendChild(mk('span', 'num', bw)); b.appendChild(t); }
    b.addEventListener('click', () => {
      sfx('ui_click'); hid(E.shDiff, true);
      if (st.dfMode === 'lobby') act('diff', { diff: i }); else { st.prof.diff = i; autoFull(); act('solo', { diff: i }); }
    });
    E.dfList.appendChild(b);
  });
  if (mode !== 'lobby') {         /* الرفيق الآلي: ضغطة تبدّل بطله (بدون ← بطل ← بطل…) */
    const b = mk('button', 'btn df mt'); b.type = 'button'; b.id = 'bMate'; b.dataset.snd = 'none';
    const draw = () => {
      const cur = st.prof.mate && !heroLocked(st.prof.mate) ? st.prof.mate : '';
      b.textContent = ''; cls(b, 'on', !!cur);
      b.appendChild(mk('b', '', T.mate)); b.appendChild(mk('small', '', T.mateDesc)); b.appendChild(mk('i', '', cur ? heroOf(cur).name : T.mateOff));
    };
    b.addEventListener('click', () => {
      const list = [''].concat(heroIds().filter(h => !heroLocked(h))), cur = st.prof.mate || '';
      st.prof.mate = list[(Math.max(0, list.indexOf(cur)) + 1) % list.length];
      sfx('ui_click'); act('mate', { hero: st.prof.mate }); draw();
    });
    draw(); E.dfList.appendChild(b);
  }
  hid(E.shDiff, false);
}
function buildBoardDiffs() {
  E.bdDiffs.textContent = '';
  diffs().forEach((d, i) => {
    const b = mk('button', '', d.name); b.type = 'button'; b.setAttribute('role', 'tab');
    b.addEventListener('click', () => { sfx('ui_click'); st.bdDiff = i; openBoard(st.bdKind === 'team' ? 'team' : 'solo'); });
    E.bdDiffs.appendChild(b);
  });
  { const b = mk('button', '', T.today); b.type = 'button'; b.setAttribute('role', 'tab');      /* قائمة تحدي اليوم (لحالك بس) */
    b.addEventListener('click', () => { sfx('ui_click'); st.bdDiff = 'd'; openBoard('solo'); }); E.bdDiffs.appendChild(b); }
}
function syncBoardDiffs(show) {
  hid(E.bdDiffs, !show);
  const nd = diffs().length;
  Array.from(E.bdDiffs.children).forEach((b, i) => { b.setAttribute('aria-selected', (i < nd ? i === st.bdDiff : st.bdDiff === 'd') ? 'true' : 'false'); if (i >= nd) hid(b, st.bdKind === 'team'); });
}

/* ------------------------------------------------------------------ أبطال الأسبوع */
function board(b) {
  b = b || {};
  if (st.bdKind === 'me' && b.kind !== 'me') return;   /* رد السيرفر وصل بعد ما فتح تبويب «أنت» */
  if (b.diff != null && (b.diff === 'd' ? 'd' : diffIx(b.diff)) !== st.bdDiff) return;   /* رد صعوبة ثانية */
  if (b.kind === 'solo' || b.kind === 'team') st.bdKind = b.kind;
  syncBoardDiffs(true);
  E.tabSolo.setAttribute('aria-selected', st.bdKind === 'solo' ? 'true' : 'false');
  E.tabTeam.setAttribute('aria-selected', st.bdKind === 'team' ? 'true' : 'false');
  E.tabMe.setAttribute('aria-selected', 'false'); cls(E.bdRows, 'plain', false); cls(E.bdRows, 'st', false); hid(E.bdMe, true);
  const rows = Array.isArray(b.rows) ? b.rows : [], state = b.state || (rows.length ? 'ok' : 'loading');
  const ok = state === 'ok' && rows.length > 0;
  hid(E.bdRows, !ok); hid(E.bdState, ok);
  tx(E.bdState, state === 'loading' ? T.bdLoad : state === 'error' ? T.bdErr : st.bdDiff === 'd' ? T.bdEmptyD : T.bdEmpty);
  E.bdRows.textContent = '';
  if (ok) for (const r of rows) {
    if (!r) continue;
    const li = mk('li', r.me ? 'me' : ''); li.appendChild(keep(mk('span', '', r.name || T.noName)));
    const w = mk('b', '', T.wave + ' '); w.appendChild(mk('span', 'num', num(r.wave))); li.appendChild(w);
    E.bdRows.appendChild(li);
  }
}
function myStats() {
  const p = st.prof, by = (p.best && p.best.byHero) || {}, s = p.stats || {};
  st.bdKind = 'me';
  E.tabSolo.setAttribute('aria-selected', 'false'); E.tabTeam.setAttribute('aria-selected', 'false'); E.tabMe.setAttribute('aria-selected', 'true');
  const view = st.meView === 'titles' || st.meView === 'book' || st.meView === 'races' ? st.meView : 'stats', keep = E.bdRows._view === view ? E.bdRows.scrollTop : 0;
  hid(E.bdRows, false); hid(E.bdState, true); cls(E.bdRows, 'plain', true); cls(E.bdRows, 'st', view === 'stats'); E.bdRows.textContent = ''; syncBoardDiffs(false);
  hid(E.bdMe, false); E.bdRows._view = view;
  Array.from(E.bdMe.children).forEach(b => b.setAttribute('aria-selected', b.dataset.view === view ? 'true' : 'false'));
  if (view !== 'stats') { (view === 'titles' ? myTitles : view === 'book' ? myBook : myRaces)(); E.bdRows.scrollTop = keep; return; }
  const row = (label, val, isNum) => { const li = mk('li'); li.appendChild(mk('span', '', label)); li.appendChild(mk('b', isNum ? 'num' : '', val)); E.bdRows.appendChild(li); return li; };
  for (const id of heroIds()) {
    const w = Math.round(num(by[id])), li = row(heroOf(id).name, w ? '' : heroLocked(id) ? T.locked : T.stNone, false);
    if (w) { li.lastChild.textContent = T.wave + ' '; li.lastChild.appendChild(mk('span', 'num', w)); } else li.classList.add('none');
  }
  diffs().forEach((d, i) => { const w = i ? bestBy(i) : 0; if (w) { const li = row(T.stDiff + d.name, T.wave + ' ', false); li.lastChild.appendChild(mk('span', 'num', w)); } });
  { const dl = p.daily || {}; if (num(dl.streak) > 0) row(T.stStreak, Math.round(num(dl.streak)), true); }
  row(T.stRuns, Math.round(num(s.runs)), true); row(T.stKills, Math.round(num(s.kills)), true); row(T.stGold, Math.round(num(s.gold)), true); row(T.stPts, Math.round(num(p.pts)), true);
}
/* ألقابك: المفتوح تضغطه تختاره (وضغطة ثانية تشيله)، والمقفول يبيّن كم باقي لك */
function myTitles() {
  const list = Array.isArray(st.prof.titles) ? st.prof.titles : [], cur = st.prof.title || '';
  for (const t of list) {
    if (!t) continue;
    const sel = t.open && t.id === cur, li = mk('li', 'tl' + (t.open ? ' open' : '') + (sel ? ' sel' : ''));
    const sp = mk('span'); sp.appendChild(mk('strong', '', t.name)); sp.appendChild(mk('small', '', t.desc)); li.appendChild(sp);
    li.appendChild(mk('b', t.open ? '' : 'num', t.open ? (sel ? T.tlOn : T.tlPick) : num(t.have) + '/' + num(t.need)));
    if (t.open) { li.dataset.id = t.id; li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-pressed', sel ? 'true' : 'false'); }
    E.bdRows.appendChild(li);
  }
}
/* كتاب الوحوش: اللي قابلته يبيّن بصورته ونصيحته وكم قتلت منه، والباقي علامة استفهام */
const h2hText = h => T.rvW + Math.round(num(h.w)) + ' · ' + T.rvL + Math.round(num(h.l)) + (num(h.t) ? ' · ' + T.rvT + Math.round(num(h.t)) : '');
/* سباقاتك: سجلك مع كل واحد سابقته، الأحدث أول */
function myRaces() {
  const list = Array.isArray(st.prof.rivals) ? st.prof.rivals : [];
  if (!list.length) { const li = mk('li', 'rv none'); li.appendChild(mk('span', '', T.rvNone)); E.bdRows.appendChild(li); return; }
  for (const r of list) {
    if (!r) continue;
    const li = mk('li', 'rv'), n = keep(mk('span', '', r.name || T.noName)); n.dir = 'auto';
    li.appendChild(n); li.appendChild(mk('b', '', h2hText(r))); E.bdRows.appendChild(li);
  }
}
const BK = 36;
function myBook() {
  const d = data(), book = st.prof.book || {}, ids = d.bookIds || [];
  for (const id of ids) {
    const m = d.monsters[id], known = id in book, li = mk('li', 'bk' + (known ? '' : ' none'));
    const box = mk('i', 'bi');
    if (known) {      /* الصغير يتكبّر مضاعفات صحيحة، والزعيم الكبير يتصغّر عشان يدخل المربع */
      const cv = mkIcon((m.sprite || id) + '_walk', 'ui_gem', BK);
      if (cv.width && cv.height) { let k = Math.min(BK / cv.width, BK / cv.height); if (k >= 1) k = Math.floor(k); cv.style.width = Math.round(cv.width * k) + 'px'; cv.style.height = Math.round(cv.height * k) + 'px'; }
      box.appendChild(cv);
    } else box.textContent = '؟';
    li.appendChild(box);
    const sp = mk('span'); sp.appendChild(mk('strong', '', known ? m.name : T.bkNone)); sp.appendChild(mk('small', '', known ? (d.tips[id] || '') : T.bkHint)); li.appendChild(sp);
    if (known) li.appendChild(mk('b', 'num', Math.round(num(book[id]))));
    E.bdRows.appendChild(li);
  }
}
function openBoard(kind) {
  if (kind === 'me') { hid(E.shBoard, false); myStats(); return; }
  st.bdKind = kind === 'team' ? 'team' : 'solo';
  if (st.bdKind === 'team' && st.bdDiff === 'd') st.bdDiff = 0;
  board({ kind: st.bdKind, rows: [], state: 'loading' }); hid(E.shBoard, false); act('board', { kind: st.bdKind, diff: st.bdDiff });
}

/* ------------------------------------------------------------------ الإعدادات والاستراحة والتأكيد */
const touchy = () => { try { return navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
const fsEl = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;
const fsOk = () => { const r = doc.documentElement; return !!(r.requestFullscreen || r.webkitRequestFullscreen) && doc.fullscreenEnabled !== false; };
const OPT_OK = { vibe: () => typeof navigator.vibrate === 'function' && touchy(), stickFix: touchy, full: fsOk };
/* سفاري الآيفون ما يسمح بملء الشاشة للمواقع: نشرح للاعب كيف يضيف اللعبة للشاشة الرئيسية (وهناك تفتح بدون شريط المتصفح) */
const iosWeb = () => { try { const n = navigator; return (/iPhone|iPod|iPad/.test(n.userAgent) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1)) && !fsOk() && n.standalone !== true && !matchMedia('(display-mode: standalone)').matches && !matchMedia('(display-mode: fullscreen)').matches; } catch (e) { return false; } };
/* مهام اليوم: الزر يقول كم خلصت، والنافذة فيها الثلاث بتقدمها وجائزتها */
function drawQuests() {
  const rows = st.prof.quests || []; let done = 0;
  for (const q of rows) if (q.done) done++;
  tx(E.qcN, done + '/' + rows.length); cls(E.bQuest, 'done', rows.length > 0 && done === rows.length); hid(E.bQuest, !rows.length);
  if (E.shQuest.hidden) return;
  E.qsList.textContent = '';
  for (const q of rows) {
    const li = mk('li', q.done ? 'done' : ''), bar = mk('i', 'qb'), fill = mk('i');
    fill.style.width = Math.round(clamp(num(q.have) / Math.max(1, num(q.need, 1)), 0, 1) * 100) + '%'; bar.appendChild(fill);
    li.appendChild(mk('span', 'qt', q.text)); li.appendChild(mk('b', 'qr', '+' + num(q.r))); li.appendChild(bar); li.appendChild(mk('b', 'qn', q.done ? T.qDone : num(q.have) + '/' + num(q.need)));
    E.qsList.appendChild(li);
  }
}
function quests() { hid(E.shQuest, false); drawQuests(); E.shQuest.scrollTop = 0; }
function openIos() { hid(E.shIos, false); act('tip', { k: 'ios' }); }
/* مرة وحدة، ولما اللاعب على القائمة وما فيه شي ثاني مفتوح */
function iosTip() { if (!iosWeb() || st.screen !== 'menu') return false; for (const id of SHEETS) if (!E[id].hidden) return false; openIos(); return true; }
/* لازم تنادى من داخل ضغطة المستخدم نفسها، المتصفح يرفضها غير كذا */
function setFull(on) {
  try {
    const r = doc.documentElement; let p = null;
    if (on && !fsEl()) p = r.requestFullscreen ? r.requestFullscreen({ navigationUI: 'hide' }) : r.webkitRequestFullscreen();
    else if (!on && fsEl()) p = doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* المتصفح ما يسمح */ }
}
function autoFull() { if (st.prof.opts && st.prof.opts.full && fsOk()) setFull(true); }
function syncOpts() {
  const o = st.prof.opts || {};
  for (const b of E.optList.children) {
    if (!b.dataset.k) continue;
    const on = !!o[b.dataset.k];
    b.setAttribute('aria-checked', on ? 'true' : 'false'); tx(b.lastChild, on ? T.on : T.off);
  }
}
function buildOpts() {
  E.optList.textContent = '';
  for (const [k, label] of OPTS) {
    if (OPT_OK[k] && !OPT_OK[k]()) continue;
    const b = mk('button', 'opt'); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'switch');
    b.appendChild(mk('span', '', label)); b.appendChild(mk('b', '', T.off)); E.optList.appendChild(b);
  }
  if (iosWeb()) { const b = mk('button', 'opt go'); b.type = 'button'; b.dataset.go = 'ios'; b.appendChild(mk('span', '', T.full)); b.appendChild(mk('b', '', T.how)); E.optList.appendChild(b); }
}
function sheetPause(mode, on) {
  if (on) {
    st.sheetMode = mode; const p = mode === 'pause';
    tx(E.psTitle, p ? 'استراحة' : 'الإعدادات'); hid(E.psNote, !(p && inRoom()));
    hid(E.bResume, !p); hid(E.bLeave, !p); hid(E.bSetClose, p); hid(E.bCloud, p || !SRD.Cloud);
    tx(E.bLeave, inRoom() ? 'اطلع من الغرفة' : 'اطلع من الجولة');
    syncOpts();
  }
  hid(E.shPause, !on);
  st.pauseOpen = on && mode === 'pause';
  if (on) { releaseAll(); closeEmote(); }
}
function paused(on) {
  on = !!on;
  if (on && st.screen !== 'game') return;
  if (!on && (E.shPause.hidden || st.sheetMode !== 'pause')) { st.pauseOpen = false; return; }
  if (!on) hid(E.shConfirm, true);
  sheetPause('pause', on);
}
function askPause() { if (st.screen !== 'game' || st.pauseOpen || st.watch) return; paused(true); act('pause'); }
function askResume() { if (!st.pauseOpen) return; paused(false); act('resume'); }
const inRoom = () => st.coop && !(st.hud && st.hud.solo);           /* مع الرفيق الآلي فيه «ربع» بس ما فيه غرفة، واللعبة توقف */
function confirmLeave() { st.cfFn = null; tx(E.cfYes, T.cfYes); tx(E.cfNo, T.cfNo); tx(E.cfText, inRoom() ? T.leaveCoop : T.leaveSolo); hid(E.shConfirm, false); }
/* سؤال عام بنفس نافذة التأكيد */
function ask(text, yes, no, fn) { st.cfFn = fn; tx(E.cfYes, yes); tx(E.cfNo, no); tx(E.cfText, text); hid(E.shConfirm, false); }
function closeEmote() { if (E.emoteMenu && !E.emoteMenu.hidden) { hid(E.emoteMenu, true); E.bEmote.setAttribute('aria-expanded', 'false'); E.bEmote.classList.remove('on'); } }
function sendEmote(i) { closeEmote(); act('emote', { i }); }
function onEsc() {
  if (!E.shConfirm.hidden) { hid(E.shConfirm, true); sfx('ui_back'); return; }
  if (!E.shIos.hidden) { hid(E.shIos, true); sfx('ui_back'); return; }
  if (!E.shQuest.hidden) { hid(E.shQuest, true); sfx('ui_back'); return; }
  if (!E.shCloud.hidden) { hid(E.shCloud, true); sfx('ui_back'); return; }
  if (!E.shGear.hidden) { hid(E.shGear, true); sfx('ui_back'); return; }
  if (!E.shDiff.hidden) { hid(E.shDiff, true); sfx('ui_back'); return; }
  if (!E.shHow.hidden || !E.shBoard.hidden) { hid(E.shHow, true); hid(E.shBoard, true); sfx('ui_back'); return; }
  if (!E.shPause.hidden) { sfx('ui_back'); if (st.pauseOpen) askResume(); else sheetPause('settings', false); return; }
  if (!E.emoteMenu.hidden) { closeEmote(); return; }
  if (st.screen === 'game' && st.watch) { sfx('ui_back'); act('watchOff'); return; }
  if (st.screen === 'game') { sfx('ui_click'); askPause(); }
}

/* ------------------------------------------------------------------ شريط اللعب */
/* البانر والتوست ينزلون تحت شريط اللعب مهما طال (زعيم، ربع، شارة النت) */
function placeTop() {
  if (st.screen !== 'game') { E.toasts.style.top = ''; return; }
  const W = innerWidth, bot = el => (el.hidden ? 0 : el.getBoundingClientRect().bottom);
  const core = Math.max(bot(E.bar), bot(E.bossBar), bot(E.netBadge)), mr = E.mates.children.length ? E.mates.getBoundingClientRect() : null;
  /* قائمة الربع على الجنب: اللي بالنص ما يحتاج ينزل تحتها إلا لو يغطيها */
  const under = w => Math.round(mr && mr.width && mr.left < (W + w) / 2 && mr.right > (W - w) / 2 ? Math.max(core, mr.bottom) : core);
  /* فوق تحت الشريط على طول: نص الشاشة للبطل والوحوش، ما نغطيه */
  const bt = under(W >= 700 ? W * 0.6 : W) + 8;
  E.banner.style.top = bt + 'px';
  const tt = (E.banner.hidden ? under(Math.min(W * 0.92, innerHeight <= 520 ? 620 : 430)) : bt + E.banner.offsetHeight) + 8;
  /* سطر الشرح مكان التنبيهات والتنبيهات تحته. ووقت لافتة الموجة ينخفي، عشان ما ينزل على البطل بالشاشات القصيرة */
  const ban = !E.banner.hidden;
  E.coach.style.visibility = ban ? 'hidden' : '';
  if (!ban) E.coach.style.top = tt + 'px';
  E.toasts.style.top = tt + (E.coach.hidden || ban ? 0 : E.coach.offsetHeight + 6) + 'px';
}
function hud(h) {
  h = h || {}; st.hud = h;
  setSlot(h.slot != null ? h.slot : h.mySlot);
  const maxHp = Math.max(1, num(h.maxHp, 1)), hp = clamp(num(h.hp), 0, maxHp), wave = Math.max(1, num(h.wave, 1)), phase = h.phase || '';
  const mates = Array.isArray(h.mates) ? h.mates : [];
  if (h.mates) st.coop = mates.length > 0;
  sty(E.hpFill, 'width', Math.round(hp / maxHp * 100) + '%');
  tx(E.hpTxt, Math.ceil(hp) + '/' + Math.round(maxHp));
  cls(E.hpBox, 'low', !h.down && hp / maxHp < 0.3);
  tx(E.hGold, Math.floor(num(h.gold)));
  tx(E.hWave, T.wave + ' ' + wave);
  const left = h.left == null ? -1 : num(h.left, -1);
  hid(E.hLeft, !(phase === 'wave' && left >= 0)); tx(E.hLeftN, Math.max(0, left));
  /* خمس نقاط: وين وصلنا من الطريق للزعيم */
  const bossIn = h.bossIn == null ? (5 - wave % 5) % 5 : clamp(num(h.bossIn), 0, 4), cur = 4 - bossIn;
  if (E.hPips._v !== cur) {
    E.hPips._v = cur; E.hPips.textContent = '';
    for (let i = 0; i < 5; i++) E.hPips.appendChild(mk('i', (i === 4 ? 'boss ' : '') + (i < cur ? 'done' : i === cur ? 'cur' : '')));
  }
  hid(E.hPips, false);
  tx(E.hFloor, h.floorName || (h.depth ? floorName(h.depth) : ''));
  const play = st.screen === 'game';
  /* الزعيم */
  const boss = h.boss && typeof h.boss === 'object' ? h.boss : null;
  hid(E.bossBar, !boss); cls(E.ui, 'hasboss', !!boss);
  if (boss) { cls(E.bossBar, 'great', !!boss.great); cls(E.bossBar, 'shield', !!boss.shield); cls(E.bossBar, 'life2', !!boss.life2); tx(E.bossName, boss.name || ''); sty(E.bossFill, 'width', Math.round(clamp(num(boss.hp) / Math.max(1, num(boss.maxHp, 1)), 0, 1) * 100) + '%'); }
  /* الاتصال */
  const net = h.net === 'lag' || h.net === 'reconnecting' ? h.net : '';
  hid(E.netBadge, !net); if (net) tx(E.netBadge, net === 'lag' ? say('lag', T.lag) : say('reconnecting', T.recon));
  /* الربع */
  let sig = '';
  for (const m of mates) sig += (m ? num(m.slot) : 'x') + ',';
  if (E.mates._sig !== sig) {
    E.mates._sig = sig; E.mates.textContent = '';
    for (const m of mates) {
      const li = mk('li', 's' + (m ? num(m.slot) & 3 : 0));
      li.appendChild(keep(mk('span', 'mn'))); const mb = mk('span', 'mb'); mb.appendChild(mk('i')); li.appendChild(mb); li.appendChild(mk('span', 'ms'));
      E.mates.appendChild(li);
    }
  }
  for (let i = 0; i < mates.length; i++) {
    const m = mates[i] || {}, li = E.mates.children[i]; if (!li) break;
    const off = m.conn === false;
    tx(li.children[0], m.name || T.noName);
    sty(li.children[1].firstChild, 'width', Math.round(clamp(num(m.hp) / Math.max(1, num(m.maxHp, 1)), 0, 1) * 100) + '%');
    tx(li.children[2], off ? T.gone : m.tag ? m.tag : m.down ? T.down : m.afk ? T.afk : '');
    cls(li, 'down', !!m.down && !off); cls(li, 'off', off || !!m.afk);
  }
  /* زر القدرة */
  const cd = clamp(num(h.spCd), 0, 1), rdy = cd <= 0 && !h.down;
  sty(E.spBtn, '--cd', String(Math.round(cd * 100) / 100)); cls(E.spBtn, 'rdy', rdy);
  tx(E.spName, h.spName || (heroOf(heroId(st.prof.hero)).sp || {}).name || '');
  const co = play && h.coach && !st.shopOpen && !st.pauseOpen && !h.down ? h.coach : null, coId = co ? co.id : '';
  cls(E.spBtn, 'pulse', coId === 'sp' && rdy);
  /* طحت */
  hid(E.downed, !(play && h.down && !st.shopOpen));
  if (h.down) {
    const rp = clamp(num(h.reviveP), 0, 1);
    const team = st.coop && !h.race;        /* بالسباق كل واحد لحاله: ما أحد يقوّمك */
    tx(E.dnText, rp > 0 ? T.dnRev : team ? T.dnCoop : T.dnSolo);
    hid(E.dnBar, !team && rp <= 0); sty(E.dnFill, 'width', Math.round(rp * 100) + '%');
  }
  const lay = (boss ? 1 : 0) + net + mates.length + (play ? 1 : 0);
  if (st.lay !== lay) { st.lay = lay; placeTop(); }
  /* تفرّج بالسباق */
  { const wt = play && h.watch ? h.watch : null; st.watch = !!wt; cls(E.ui, 'watch', !!wt); hid(E.watchBar, !wt);
    if (wt) { tx(E.wtLbl, !wt.ready ? T.wtWait : wt.shop ? T.wtShop : T.wtOn); tx(E.wtName, wt.name || T.noName); hid(E.bWatchNext, !wt.more); } }
  /* شرح أول مرة: سطر التلميح، ومعه مكان الإبهام على اللمس */
  const tch = mode === 'touch' || (mode === '' && touchy());
  if (coId !== 'move') st.usedL = false;
  if (coId !== 'aim') st.usedR = false;
  hid(E.ghostL, !(coId === 'move' && tch && !st.usedL && !fixOn())); hid(E.ghostR, !(coId === 'aim' && tch && !st.usedR));
  let coKey = '';
  if (co) {
    const auto = !!(st.prof.opts && st.prof.opts.autoFire);
    coKey = coId === 'move' ? (tch ? (fixOn() ? 'coMoveFix' : 'coMove') : 'coMoveK') : coId === 'aim' ? (tch ? (auto ? 'coAimAuto' : 'coAim') : auto ? 'coAimAutoK' : 'coAimK') : coId === 'sp' ? (tch ? 'coSp' : 'coSpK') : coId === 'boss' ? 'coBoss' : 'coRed';
    tx(E.coN, co.n + '/' + co.of); tx(E.coText, T[coKey]);
  }
  hid(E.coach, !co);
  if (st.coKey !== coKey) { st.coKey = coKey; placeTop(); }
  syncHome();
}

/* ------------------------------------------------------------------ الدكان */
function shop(s) {
  s = s || {}; st.shop = s;
  const open = !!s.open && st.screen === 'game', was = st.shopOpen;
  st.shopOpen = open; hid(E.shop, !open);
  if (!open) { if (was) { E.shCards._sig = null; hud(st.hud); } return; }
  if (!was) { st.shopMax = 0; st.shopSec = -1; releaseAll(); closeEmote(); hid(E.downed, true); hid(E.ghostL, true); hid(E.ghostR, true); hid(E.coach, true); E.shop.scrollTop = 0; const a = doc.activeElement; if (a && a.blur && a !== doc.body) a.blur(); }
  const gold = Math.floor(num(s.gold));
  tx(E.shGold, gold);
  /* المؤقت */
  const tl = s.timeLeft == null ? null : Math.max(0, num(s.timeLeft));
  hid(E.shTimer, tl === null);
  if (tl !== null) {
    st.shopMax = Math.max(st.shopMax, tl, 8);
    const sec = Math.ceil(tl);
    sty(E.shTimeFill, 'width', Math.round(clamp(tl / st.shopMax, 0, 1) * 100) + '%'); tx(E.shTime, sec);
    cls(E.shTimer, 'hurry', tl <= 8);
    if (sec !== st.shopSec) { if (st.shopSec > sec && sec <= 5 && sec > 0 && !s.ready) sfx('countdown'); st.shopSec = sec; }
  }
  const hint = s.hint === true ? say('shopHint', 'اختر تطويرة وبعدين اضغط جاهز') : s.hint;
  hid(E.shHint, !hint); if (hint) tx(E.shHint, hint);
  /* حدث الدكان */
  const ev = s.event && typeof s.event === 'object' ? s.event : null;
  hid(E.shEvent, !ev); cls(E.shop, 'hasev', !!ev); tx(E.shTitle, ev && ev.name ? ev.name : T.shopTitle);
  if (ev) {
    tx(E.evDesc, ev.desc || '');
    const ask = !!ev.ask; hid(E.bEvent, !ask); cls(E.shEvent, 'done', ask && !!ev.done);
    if (ask) { E.bEvent.disabled = !!ev.done; tx(E.bEvent, ev.done ? T.evDone : T.evTake); cls(E.bEvent, 'gold', !ev.done); }
  }
  /* الكروت: ما نعيد بناءها إلا لو تغيرت، عشان الضغطة ما تضيع */
  const cards = Array.isArray(s.cards) ? s.cards : [];
  let sig = '';
  for (const c of cards) sig += c ? [c.id, c.rarity, c.price, c.sold ? 1 : 0, c.afford === false ? 0 : 1, c.name, c.desc, c.icon, c.free ? 1 : 0, c.tag ? c.tag.text : ''].join('~') + '|' : '|';
  if (E.shCards._sig !== sig) {
    E.shCards._sig = sig; E.shCards.textContent = '';
    cards.forEach((c, i) => {
      if (!c) return;
      const r = RARITY[c.rarity] ? c.rarity : 'common', up = (data().upgrades || {})[c.id] || {};
      const b = mk('button', 'card r-' + r + (c.sold ? ' sold' : c.afford === false ? ' poor' : ''));
      b.type = 'button'; b.dataset.i = i; b.dataset.snd = 'none';
      const ic = mk('span', 'cic'); ic.appendChild(mkIcon(c.icon || up.icon || 'ic_' + c.id, 'ui_gem', 0)); b.appendChild(ic);
      const t = mk('span', 'ctx'), n = mk('span', 'cn', c.name || up.name || c.id || ''); n.appendChild(doc.createTextNode(' ')); n.appendChild(mk('em', '', RARITY[r]));
      t.appendChild(n); t.appendChild(mk('span', 'cds', c.desc || ''));
      if (c.tag && c.tag.text) t.appendChild(mk('span', 'ctag' + (c.tag.done ? ' on' : ''), c.tag.text));
      b.appendChild(t);
      const p = mk('span', 'cp' + (c.free ? ' free' : ''));
      if (c.free) p.appendChild(mk('b', '', T.free)); else { p.appendChild(mkIcon('ic_coin', 'ui_coin', 32)); p.appendChild(mk('b', 'num', Math.round(num(c.price)))); }
      b.appendChild(p);
      b.appendChild(mk('span', 'stamp', T.sold));
      E.shCards.appendChild(b);
    });
    fitCardIcons();
  }
  const pp = Math.round(num(s.potionPrice, 20)), rp = Math.round(num(s.rerollPrice, 10));
  tx(E.shPotion, pp); tx(E.shReroll, rp);
  cls(E.bPotion, 'poor', pp > gold); cls(E.bReroll, 'poor', rp > gold);
  const ready = !!s.ready, total = num(s.total);
  tx(E.bReady, ready ? T.readyOn : T.ready); cls(E.bReady, 'green', ready); cls(E.bReady, 'gold', !ready);
  E.bReady.setAttribute('aria-pressed', ready ? 'true' : 'false');
  hid(E.shCount, total < 2);
  if (total >= 2) {
    const v = num(s.readyCount) + '/' + total;
    if (E.shCount._v !== v) { E.shCount._v = v; E.shCount.textContent = ''; E.shCount.appendChild(mk('b', 'num', v)); E.shCount.appendChild(doc.createTextNode('جاهزين')); }
  }
}
function fitCardIcons() {
  for (const cv of E.shCards.querySelectorAll('.cic canvas')) { const b = cv.parentElement.clientWidth || 48; fit(cv, b, b); }
}
function clickCard(b) {
  const i = +b.dataset.i, c = (st.shop.cards || [])[i];
  if (!c || c.sold) return;
  if (c.afford === false) { sfx('ui_error'); shake(b); toast(say('needGold', T.poor), 'bad'); return; }
  act('buy', { i });
}
function clickPrice(btn, price, action, snd) {
  if (Math.round(num(price)) > Math.floor(num(st.shop.gold))) { sfx('ui_error'); shake(btn); toast(say('needGold', T.poor), 'bad'); return; }
  if (snd) sfx(snd);
  act(action);
}

/* ------------------------------------------------------------------ البانر والتوست */
function banner(title, sub, kind) {
  clearTimeout(st.bannerT);
  if (!title && !sub) { hid(E.banner, true); placeTop(); return; }
  E.bnTitle.textContent = title || ''; E.bnSub.textContent = sub || ''; hid(E.bnSub, !sub);
  E.banner.className = /^[a-z]+$/.test(kind || '') ? kind : '';
  E.banner.hidden = true; void E.banner.offsetWidth; E.banner.hidden = false;
  placeTop();
  st.bannerT = setTimeout(() => { hid(E.banner, true); placeTop(); }, kind === 'boss' ? 3200 : 2600);
}
const KIND = { bad: 'bad', error: 'bad', err: 'bad', warn: 'bad', good: 'good', ok: 'good', success: 'good' };
function toast(text, kind, drop) {
  /* drop: نص تنبيه قديم ينشال مع ظهور هذا (مثل «النت ضعيف» لما يجي «رجعنا!») */
  if (drop) for (const c of Array.from(E.toasts.children)) if (c._text === String(drop)) { clearTimeout(c._t2); c.remove(); }
  if (!text) return;
  text = String(text);
  let el = null;
  for (const c of E.toasts.children) if (c._text === text) el = c;
  if (!el) {
    el = mk('div', 'toast' + (KIND[kind] ? ' ' + KIND[kind] : ''), text); el._text = text;
    E.toasts.appendChild(el);
    while (E.toasts.children.length > (st.screen === 'game' && innerHeight < 560 ? 2 : 3)) E.toasts.firstChild.remove();
  }
  clearTimeout(el._t2);
  el._t2 = setTimeout(() => el.remove(), 2800);
}

/* ------------------------------------------------------------------ الإدخال
   لمس: كل إصبع له pointerId وعصاه. النص اليسار = حركة، النص اليمين = تصويب وضرب، وزر القدرة ما يستجيب إلا للمسة تبدأ عليه.
   كمبيوتر: WASD / الأسهم (event.code)، الماوس يصوّب (ptr)، يسار أو J ضرب، يمين أو مسافة أو K قدرة.
   يد تحكم: العصا اليسار حركة، اليمين تصويب وضرب، RT أو A قدرة، Start استراحة. */
const inp = { mx: 0, my: 0, aimX: 0, aimY: 0, aimLen: 0, ptr: null, fire: false, special: false, touch: false };
const keys = new Set();
const mouse = { l: false, r: false, x: -1, y: -1 }, ptrOut = { x: 0, y: 0 };
const SR = 52, SR_MIN = 26, EDGE = 4, DEAD_M = 0.16, DEAD_A = 0.24, LATCH = 120;
const mkStick = () => ({ id: null, ox: 0, oy: 0, dx: 0, dy: 0, len: 0, ax: 0, ay: 0, el: null });
const stL = mkStick(), stR = mkStick(), tmp = { mx: 0, my: 0, ax: 0, ay: 0, al: 0, fire: false, sp: false };
const GAMEKEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyJ', 'KeyK', 'Space']);
let mode = '';               // 'touch' | 'mouse' | 'key' (كيبورد بدون ماوس) | 'pad'
let spId = null, spUntil = 0, spPend = false, fireUntil = 0, firePend = false, padStart = false, padOk = true;

function setMode(m) {
  if (mode === m) return;
  mode = m; inp.touch = m === 'touch';
  root.classList.toggle('touch', inp.touch);
  if (E.pad) E.pad.style.cursor = inp.touch ? '' : 'crosshair';
  if (m !== 'touch') { dropStick(stL); dropStick(stR); }
  if (m !== 'mouse') mouse.l = mouse.r = false;
  if (E.ui && st.screen === 'game') hud(st.hud);
}
function gesture() {
  if (st.unlocked) return;
  st.unlocked = true;
  const a = SRD.Audio; if (a && a.unlock) { try { a.unlock(); } catch (e) { /* ساكت */ } }
}
function spTap() { spUntil = now() + LATCH; spPend = true; st.pulsed = true; }
function fireTap() { fireUntil = now() + 80; firePend = true; }
function showStick(s) {
  const el = s.el; if (!el) return;
  el.style.transform = 'translate(' + Math.round(s.ox) + 'px,' + Math.round(s.oy) + 'px)';
  el.lastElementChild.style.transform = 'translate(' + Math.round(s.dx * SR) + 'px,' + Math.round(s.dy * SR) + 'px)';
  if (el.hidden) el.hidden = false;
}
function dropStick(s) { s.id = null; s.dx = s.dy = s.len = s.ax = s.ay = 0; if (s === stL && wantHome()) { syncHome(true); return; } if (s.el && !s.el.hidden) s.el.hidden = true; if (s === stL) st.homeKey = ''; }
/* خيار «دائرة التحريك بالزاوية»: القاعدة ظاهرة دايم تحت يسار، وأي لمسة بالنص اليسار تحركها */
const fixOn = () => !!(st.prof.opts && st.prof.opts.stickFix);
const wantHome = () => fixOn() && mode === 'touch' && st.screen === 'game' && !st.shopOpen && !st.pauseOpen;
const homeXY = () => ({ x: Math.max(96, Math.round(innerWidth * 0.14)), y: innerHeight - Math.max(96, Math.round(innerHeight * 0.24)) });
function syncHome(force) {
  if (stL.id !== null || !stL.el) return;
  const key = wantHome() ? innerWidth + 'x' + innerHeight : '';
  if (key === st.homeKey && !force) return;
  st.homeKey = key;
  if (key) { const h = homeXY(); stL.ox = h.x; stL.oy = h.y; stL.dx = stL.dy = stL.len = 0; showStick(stL); }
  else if (!stL.el.hidden) stL.el.hidden = true;
}
function moveStick(s, x, y) {
  /* القاعدة ثابتة مكان أول ضغطة وما تلحق الإصبع: الرأس يوقف عند حد الدائرة، والاتجاه يكمل لو الإصبع أبعد منها.
     لو الضغطة قريبة من حافة الشاشة يقصر المدى ناحية الحافة، عشان توصل السرعة الكاملة قبل ما يطلع الإصبع من الشاشة. */
  const dx = x - s.ox, dy = y - s.oy, d = Math.hypot(dx, dy);
  if (d < 0.5) { s.dx = s.dy = s.len = 0; showStick(s); return; }
  const ux = dx / d, uy = dy / d;
  const ex = ux < 0 ? s.ox / -ux : ux > 0 ? (innerWidth - s.ox) / ux : Infinity;
  const ey = uy < 0 ? s.oy / -uy : uy > 0 ? (innerHeight - s.oy) / uy : Infinity;
  const k = Math.min(1, d / clamp(Math.min(ex, ey) - EDGE, SR_MIN, SR));
  s.dx = ux * k; s.dy = uy * k; s.len = k;
  showStick(s);
}
function releaseAll() {
  keys.clear(); mouse.l = mouse.r = false; dropStick(stL); dropStick(stR);
  spId = null; spPend = firePend = false; spUntil = fireUntil = 0;
  if (E.spBtn) E.spBtn.classList.remove('dn');
}
function padDown(e) {
  closeEmote();
  if (e.pointerType === 'mouse') {
    setMode('mouse'); mouse.x = e.clientX; mouse.y = e.clientY;
    if (e.button === 0) { mouse.l = true; fireTap(); } else if (e.button === 2) { mouse.r = true; spTap(); }
    try { E.pad.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    e.preventDefault(); return;
  }
  setMode('touch');
  const s = e.clientX < innerWidth / 2 ? stL : stR;
  if (s.id !== null) { e.preventDefault(); return; }
  const home = s === stL && fixOn() ? homeXY() : null;
  s.id = e.pointerId; s.ox = home ? home.x : e.clientX; s.oy = home ? home.y : e.clientY; s.dx = s.dy = s.len = s.ax = s.ay = 0;
  if (s === stL) { st.usedL = true; hid(E.ghostL, true); } else { st.usedR = true; hid(E.ghostR, true); fireTap(); }
  try { E.pad.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  if (home) moveStick(s, e.clientX, e.clientY); else showStick(s);
  e.preventDefault();
}
function ptrMove(e) {
  if (e.pointerType === 'mouse') {
    if (e.clientX !== mouse.x || e.clientY !== mouse.y) { mouse.x = e.clientX; mouse.y = e.clientY; setMode('mouse'); }
    /* زر ثاني ينضغط أو ينفك والأول ماسك يجي كـ pointermove */
    const b = e.buttons;
    if (!(b & 1)) mouse.l = false; else if (mouse.r && !mouse.l) { mouse.l = true; fireTap(); }
    if (!(b & 2)) mouse.r = false; else if (mouse.l && !mouse.r) { mouse.r = true; spTap(); }
    return;
  }
  const s = stL.id === e.pointerId ? stL : stR.id === e.pointerId ? stR : null;
  if (s) moveStick(s, e.clientX, e.clientY);
}
function ptrUp(e) {
  if (e.pointerType === 'mouse') { if (!(e.buttons & 1) || e.type === 'pointercancel') mouse.l = false; if (!(e.buttons & 2) || e.type === 'pointercancel') mouse.r = false; }
  if (stL.id === e.pointerId) dropStick(stL);
  if (stR.id === e.pointerId) dropStick(stR);
  if (spId === e.pointerId) { spId = null; E.spBtn.classList.remove('dn'); }
}
function spDown(e) {
  if (e.pointerType === 'mouse') { if (e.button !== 0) return; setMode('mouse'); } else setMode('touch');
  closeEmote();
  spId = e.pointerId; spTap(); cls(E.spBtn, 'pulse', false); E.spBtn.classList.add('dn');
  try { E.spBtn.setPointerCapture(e.pointerId); } catch (err) { /* */ }
  e.preventDefault();
}
function keyDown(e) {
  gesture();
  const t = e.target, typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
  if (e.code === 'Escape') { if (typing) t.blur(); else onEsc(); e.preventDefault(); return; }
  if (typing) { if (e.code === 'Enter' && t === E.inName) t.blur(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || st.screen !== 'game') return;
  if (GAMEKEYS.has(e.code)) {
    if (mode !== 'mouse') setMode('key');
    if (!e.repeat) { keys.add(e.code); if (e.code === 'Space' || e.code === 'KeyK') spTap(); else if (e.code === 'KeyJ') fireTap(); }
    if (playing() || !(t && t.tagName === 'BUTTON')) e.preventDefault();
  } else if (!e.repeat && /^Digit[1-4]$/.test(e.code) && playing()) { sfx('ui_click'); sendEmote(+e.code.slice(5) - 1); }
}
function keyUp(e) {
  keys.delete(e.code);
  const t = e.target;
  if (st.screen === 'game' && GAMEKEYS.has(e.code) && (playing() || !(t && t.tagName === 'BUTTON'))) e.preventDefault();
}
function padPoll(o) {
  if (!padOk || !navigator.getGamepads) return;
  let gps, start = false;
  try { gps = navigator.getGamepads(); } catch (e) { padOk = false; return; }
  if (!gps) return;
  for (let i = 0; i < gps.length; i++) {
    const gp = gps[i]; if (!gp || !gp.connected) continue;
    const a = gp.axes || [], b = gp.buttons || [], bt = n => !!b[n] && (b[n].pressed || b[n].value > 0.35);
    let lx = num(a[0]), ly = num(a[1]);
    const rx = num(a[2]), ry = num(a[3]);
    if (bt(14)) lx = -1; if (bt(15)) lx = 1; if (bt(12)) ly = -1; if (bt(13)) ly = 1;
    const ll = Math.hypot(lx, ly), rl = Math.hypot(rx, ry), sp = bt(7) || bt(0), fr = bt(2) || bt(5);
    if (bt(9)) start = true;
    if (ll > 0.28 || rl > 0.3 || sp || fr || bt(9)) setMode('pad');
    if (mode !== 'pad') continue;
    if (ll > 0.28) { const k = Math.min(1, (ll - 0.2) / 0.75) / ll; o.mx = lx * k; o.my = ly * k; }
    if (rl > 0.3) { o.ax = rx / rl; o.ay = ry / rl; o.al = Math.min(1, rl); o.fire = true; }
    if (fr) o.fire = true;
    if (sp) { o.sp = true; st.pulsed = true; }
    break;
  }
  if (start && !padStart) { if (st.pauseOpen) askResume(); else askPause(); }
  padStart = start;
}
function playing() { return st.screen === 'game' && !st.shopOpen && !st.pauseOpen && E.shConfirm.hidden; }
function poll() {
  const t = now(), o = tmp;
  o.mx = o.my = o.ax = o.ay = o.al = 0; o.fire = o.sp = false;
  if (!E.ui) return inp;
  padPoll(o);
  if (!playing()) { o.mx = o.my = o.ax = o.ay = o.al = 0; o.fire = o.sp = false; }
  else {
    if (stL.id !== null && stL.len > DEAD_M) { const k = Math.min(1, (stL.len - DEAD_M) / (1 - DEAD_M)) / stL.len; o.mx = stL.dx * k; o.my = stL.dy * k; }
    if (stR.id !== null) {
      o.fire = true;
      if (stR.len > DEAD_A) { stR.ax = stR.dx / stR.len; stR.ay = stR.dy / stR.len; }
      if (stR.ax || stR.ay) { o.ax = stR.ax; o.ay = stR.ay; o.al = Math.min(1, stR.len); }
    }
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); o.mx = kx / l; o.my = ky / l; }
    if (mouse.l || keys.has('KeyJ') || firePend || t < fireUntil) o.fire = true;
    if (mouse.r || keys.has('Space') || keys.has('KeyK') || spId !== null || spPend || t < spUntil) o.sp = true;
  }
  spPend = firePend = false;
  inp.mx = o.mx; inp.my = o.my; inp.aimX = o.ax; inp.aimY = o.ay; inp.aimLen = o.al; inp.fire = o.fire; inp.special = o.sp;
  inp.touch = mode === 'touch';
  if (mode === 'mouse') { ptrOut.x = mouse.x; ptrOut.y = mouse.y; inp.ptr = ptrOut; } else inp.ptr = null;
  return inp;
}

/* ------------------------------------------------------------------ التوصيل */
/* ------------------------------------------------------------------ انقل تقدمك (رمز يربط أجهزتك) */
function renderCloud(opening) {
  const c = st.prof.cloud || {}, on = !!c.code, busy = c.state === 'busy';
  hid(E.clOff, on); hid(E.clOn, !on);
  E.bCloudNew.disabled = E.bCloudLink.disabled = busy;
  if (on) {
    E.inCloud.value = '';
    tx(E.clCode, SRD.Cloud.showCode(c.code));
    const bad = c.state === 'offline' || c.state === 'rate' || c.state === 'gone';
    tx(E.clState, c.state === 'ok' ? T.clOk : c.state === 'gone' ? T.clGone : bad ? T.clOffline : T.clBusy);
    E.clState.className = 'note' + (c.state === 'ok' ? ' good' : bad ? ' bad' : '');
  } else if (opening && c.old && !E.inCloud.value) E.inCloud.value = SRD.Cloud.showCode(c.old);
}
function openCloud() { renderCloud(true); hid(E.shCloud, false); if ((st.prof.cloud || {}).code) act('cloudSync'); }
function submitCloud() {
  const code = SRD.Cloud.cleanCode(E.inCloud.value);
  if (!SRD.Cloud.CODE_RE.test(code)) { sfx('ui_error'); shake(E.fCloud); toast(T.clBad, 'bad'); try { E.inCloud.focus(); } catch (e) { /* */ } return; }
  sfx('ui_click'); E.inCloud.blur(); act('cloudLink', { code });
}
function copyCode() { copyText(String(st.lobby.code == null ? '' : st.lobby.code), T.copied); }
function copyText(code, done) {
  if (!code) return;
  const ok = () => toast(done, 'good'), bad = () => toast(T.copyFail, 'bad');
  const old = () => {
    try {
      const ta = mk('textarea'); ta.value = code; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; doc.body.appendChild(ta);
      ta.select(); const r = doc.execCommand('copy'); ta.remove(); if (r) ok(); else bad();
    } catch (e) { bad(); }
  };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, old); else old(); } catch (e) { old(); }
}
function isField(t) { return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); }
let ready = false;
function setup() {
  if (ready || !$('ui')) return;
  ready = true;
  for (const el of doc.querySelectorAll('[id]')) E[el.id] = el;
  stL.el = E.stickL; stR.el = E.stickR;
  const on = (id, fn) => E[id].addEventListener('click', fn);
  const play = a => () => { commitName(); autoFull(); act(a); };

  buildPicker(E.pickMenu, false); buildPicker(E.pickLobby, true); buildPicker(E.pickOver, true); buildOpts(); buildBoardDiffs();
  heroCv(E.cnSpr, st.prof.hero, 0, true);
  (data().emotes || EMOTE_FB).slice(0, 4).forEach((t, i) => {
    const b = mk('button', 'btn'); b.type = 'button'; b.dataset.i = i; b.setAttribute('role', 'menuitem');
    const a = artReady(); if (a && a.has('emote_' + i)) b.appendChild(mkIcon('emote_' + i, '', 32));
    b.appendChild(mk('span', '', t)); E.emoteMenu.appendChild(b);
  });
  for (const cv of E.ui.querySelectorAll('canvas.ic[data-ic]')) icon(cv, cv.dataset.ic, cv.dataset.fb, +cv.dataset.box || 32);
  drawTips();

  /* القائمة */
  on('bQuick', play('quick')); on('bHost', play('host')); on('bSolo', () => { commitName(); openDiff('solo'); }); on('bRejoin', play('rejoin')); on('bSoloBack', play('soloBack'));
  E.fJoin.addEventListener('submit', e => { e.preventDefault(); submitJoin(); });
  E.inCode.addEventListener('input', () => { const v = digits(E.inCode.value); if (v !== E.inCode.value) E.inCode.value = v; });
  E.inName.addEventListener('change', commitName); E.inName.addEventListener('blur', commitName);
  on('bHow', () => hid(E.shHow, false)); on('bHowClose', () => hid(E.shHow, true)); on('bTut', () => { hid(E.shHow, true); act('tutAgain'); });
  on('bSet', () => sheetPause('settings', true)); on('bSetClose', () => sheetPause('settings', false));
  on('bBoard', () => openBoard(st.bdKind === 'me' ? 'solo' : st.bdKind)); on('bBoardClose', () => hid(E.shBoard, true));
  on('tabSolo', () => openBoard('solo')); on('tabTeam', () => openBoard('team')); on('tabMe', () => openBoard('me'));
  E.bdMe.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.meView = b.dataset.view; myStats(); } });
  const pickTitle = e => { const li = e.target.closest('li.tl.open'); if (li && (e.type === 'click' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act('title', { id: li.dataset.id }); } };
  E.bdRows.addEventListener('click', pickTitle); E.bdRows.addEventListener('keydown', pickTitle);
  for (const box of [E.pickMenu, E.pickLobby, E.pickOver]) box.addEventListener('click', e => { const b = e.target.closest('.hcard'); if (b) pickHero(b.dataset.hero); });
  E.heroInfo.addEventListener('click', e => { if (e.target.closest('.hsk')) { sfx('ui_click'); openGear('skins', heroId(st.prof.hero)); } });
  E.grList.addEventListener('click', e => { const b = e.target.closest('.gcard'); if (b) gearPick(+b.dataset.n | 0); });
  on('bGearBuy', gearBuy); on('bGearClose', () => hid(E.shGear, true));
  on('bQuest', () => act('quests')); on('bQuestClose', () => hid(E.shQuest, true));
  on('bIosClose', () => hid(E.shIos, true)); on('bIosCloud', () => { hid(E.shIos, true); openCloud(); });
  on('bCloud', openCloud); on('bCloudClose', () => hid(E.shCloud, true)); on('bCloudNew', () => act('cloudNew')); on('bCloudOff', () => act('cloudOff'));
  on('bCloudCopy', () => { sfx('ui_click'); copyText(SRD.Cloud.showCode((st.prof.cloud || {}).code), T.clCopied); });
  E.fCloud.addEventListener('submit', e => { e.preventDefault(); submitCloud(); });
  /* الاتصال والغرفة والنهاية */
  on('bCancel', () => act('leave')); on('bStart', () => { autoFull(); act('start'); });
  { const en = !!(SRD.L && SRD.L.en); E.bLang.textContent = en ? 'العربية' : 'English'; E.bLang.lang = en ? 'ar' : 'en'; E.bLang.dir = en ? 'rtl' : 'ltr';
    on('bLang', () => { commitName(); if (SRD.L) SRD.L.set(en ? 'ar' : 'en'); }); } on('bRace', () => { autoFull(); act('race'); }); on('bDiff', () => openDiff('lobby')); on('bDiffClose', () => hid(E.shDiff, true)); on('bLobLeave', () => act('leave'));
  on('bCopy', copyCode); on('bShare', () => act('share'));
  on('bAgain', () => { autoFull(); act('again'); }); on('bMenu', () => act('leave')); on('bShareRes', shareResult); on('bWatch', () => act('watch')); on('bWatchNext', () => act('watchNext')); on('bWatchOff', () => act('watchOff'));
  /* داخل اللعبة */
  on('bPause', askPause); on('bResume', askResume); on('bLeave', confirmLeave);
  on('cfYes', () => { const f = st.cfFn; st.cfFn = null; hid(E.shConfirm, true); if (f) { f(); return; } sheetPause('pause', false); act('leave'); });
  on('cfNo', () => hid(E.shConfirm, true));
  on('bEmote', () => { const open = E.emoteMenu.hidden; hid(E.emoteMenu, !open); E.bEmote.setAttribute('aria-expanded', open ? 'true' : 'false'); E.bEmote.classList.toggle('on', open); });
  E.emoteMenu.addEventListener('click', e => { const b = e.target.closest('button'); if (b) sendEmote(+b.dataset.i); });
  E.optList.addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b) return;
    if (b.dataset.go === 'ios') { openIos(); return; }
    const k = b.dataset.k, o = st.prof.opts || (st.prof.opts = {}), v = !o[k];
    o[k] = v; syncOpts(); if (k === 'full') setFull(v); if (k === 'stickFix') syncHome(true); act('opt', { k, v });
  });
  E.shCards.addEventListener('click', e => { const b = e.target.closest('.card'); if (b) clickCard(b); });
  on('bPotion', () => clickPrice(E.bPotion, num(st.shop.potionPrice, 20), 'potion'));
  on('bReroll', () => clickPrice(E.bReroll, num(st.shop.rerollPrice, 10), 'reroll', 'reroll'));
  on('bReady', () => act('ready', { on: !st.shop.ready }));
  on('bEvent', () => { const e = st.shop && st.shop.event; if (e && e.ask && !e.done) act('event'); });
  for (const id of SHEETS) E[id].addEventListener('click', e => { if (e.target === E[id]) onEsc(); });
  /* صوت الأزرار */
  E.ui.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'); if (!b) return;
    const s = b.dataset.snd; if (s !== 'none') sfx(s === 'back' ? 'ui_back' : 'ui_click');
    if (st.screen === 'game' && doc.activeElement === b) b.blur();
  });

  /* الإدخال */
  E.pad.addEventListener('pointerdown', padDown);
  E.spBtn.addEventListener('pointerdown', spDown);
  addEventListener('pointerdown', gesture, true);
  addEventListener('pointermove', ptrMove); addEventListener('pointerup', ptrUp); addEventListener('pointercancel', ptrUp);
  addEventListener('keydown', keyDown); addEventListener('keyup', keyUp);
  addEventListener('blur', releaseAll); addEventListener('pagehide', releaseAll);
  doc.addEventListener('visibilitychange', () => { releaseAll(); st.unlocked = false; });
  addEventListener('resize', () => { refit(); fitCardIcons(); placeTop(); });
  /* الصفحة ما تتحرك ولا تتكبر ولا تطلع قوائم وقت اللعب */
  doc.addEventListener('contextmenu', e => { if (!isField(e.target)) e.preventDefault(); });
  doc.addEventListener('selectstart', e => { if (!isField(e.target)) e.preventDefault(); });
  doc.addEventListener('dragstart', e => e.preventDefault());
  doc.addEventListener('dblclick', e => e.preventDefault());
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(t, e => e.preventDefault());
  doc.addEventListener('touchmove', e => {
    if (!e.cancelable) return;
    const t = e.target, scroll = t && t.closest && t.closest('.screen,.sheet,#shop');
    if (e.touches.length > 1 || !scroll || st.screen === 'game' && !scroll.matches('.sheet,#shop')) e.preventDefault();
  }, { passive: false });
  doc.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

  let coarse = false;
  try { coarse = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches); } catch (e) { /* */ }
  setMode(coarse ? 'touch' : 'key');
  setInterval(animate, 170);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(refit, () => {});
  syncPickers(); syncOpts();
}
function init(o) {
  st.cb = o && typeof o.onAction === 'function' ? o.onAction : null;
  setup();
}
/* كل دالة تتأكد إن الصفحة جاهزة أول */
const safe = fn => function () { setup(); if (ready) return fn.apply(null, arguments); };

SRD.UI = {
  init, profile: safe(profile), screen: safe(screen), connecting: safe(connecting), lobby: safe(lobby), hud: safe(hud), shop: safe(shop),
  banner: safe(banner), toast: safe(toast), paused: safe(paused), over: safe(over), board: safe(board), iosTip: safe(iosTip), ask: safe(ask), quests: safe(quests),
  get input() { return poll(); }
};
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', setup); else setup();
})();
