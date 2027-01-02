'use strict';
/* سراديب: الربط. يشغّل الحلقة الرئيسية ويوصل الغرف ⇄ المحاكاة ⇄ الرسم والواجهة والصوت،
   ويحفظ ملف اللاعب، ويرسل أعمق موجة لقائمة أبطال الأسبوع. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const { Data: D, Sim, Session, Net, UI, Mate } = SRD;
const Audio = SRD.Audio || { fx() {}, music() {}, set() {}, sfx() {}, unlock() {} };
const Render = SRD.Render || { init() {}, resize() {}, draw() {}, fx() {}, worldToScreen: (x, y) => ({ x, y }), screenToWorld: (x, y) => ({ x, y }) };
const DT = Sim.DT, KEY = 'saradeeb.v1';
const say = D.say, now = () => performance.now() / 1000;
const qs = new URLSearchParams(location.search);
/* ‎?api= للتجربة المحلية بس (ما يقبل غير هالجهاز) */
const SERVER = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(qs.get('api') || '') ? qs.get('api') : 'https://experiments-production-0455.up.railway.app';

/* ------------------------------------------------------------------ ملف اللاعب */
const touchDev = (() => { try { return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches; } catch (e) { return false; } })();
const rid = n => { let s = ''; while (s.length < n) s += Math.floor(Math.random() * 36).toString(36); return s; };
function loadProfile() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* أول مرة */ }
  if (!p || typeof p !== 'object') p = {};
  return fixProfile(p);
}
/* يكمّل الناقص ويصلح اللي ما يصلح (ملف قديم، أو نسخة جاية من جهاز ثاني) */
function fixProfile(p) {
  if (!/^[a-z0-9]{6,24}$/.test(p.pid || '')) p.pid = rid(12);
  if (p.acct && !/^[a-z0-9]{6,24}$/.test(p.acct)) delete p.acct;      /* مربوط برمز: رقمه بقوائم الأبطال واحد على كل أجهزته */
  if (p.sync && (typeof p.sync !== 'object' || !/^[A-HJ-NP-Z2-9]{10}$/.test(p.sync.code || ''))) delete p.sync;
  if (typeof p.name !== 'string' || !p.name.trim()) p.name = (SRD.L ? SRD.L.t('بطل') : 'بطل') + Math.floor(10 + Math.random() * 90);
  if (!D.heroes[p.hero]) p.hero = 'knight';
  /* التقدم الدائم: نقاط تتجمع من كل جولة + اللي انفتح فيها (h:بطل، s:بطل:رقم الشكل) + الشكل المختار لكل بطل */
  if (!p.own || typeof p.own !== 'object') p.own = {};
  if (!p.skin || typeof p.skin !== 'object') p.skin = {};
  if (D.heroes[p.hero].lock && !p.own['h:' + p.hero]) p.hero = 'knight';
  p.opts = Object.assign({ sfx: true, shake: true, vibe: true, autoAim: true, autoFire: touchDev, stickFix: false, full: touchDev }, p.opts);
  p.best = Object.assign({ wave: 0, byHero: {} }, p.best);
  if (!Array.isArray(p.best.byDiff)) p.best.byDiff = [p.best.wave | 0];
  for (let i = 0; i < D.diffs.length; i++) p.best.byDiff[i] = p.best.byDiff[i] | 0;
  p.diff = Math.max(0, Math.min(D.diffs.length - 1, p.diff | 0));
  p.stats = Object.assign({ runs: 0, kills: 0, gold: 0 }, p.stats);
  p.pts = Math.max(0, Math.floor(+p.pts) || 0);
  p.rivals = SRD.Cloud.capRivals(SRD.Cloud.rivals(p.rivals));
  { const q = p.quests && typeof p.quests === 'object' ? p.quests : {}, o = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}); p.quests = { day: typeof q.day === 'string' ? q.day : '', p: o(q.p), d: o(q.d) }; }
  if (!p.ptsInit) { p.ptsInit = 1; p.pts += (p.best.wave | 0) * 5 + Math.min(100, p.stats.runs | 0) * 2; }      /* هدية مرة وحدة للي لعب قبل النقاط */
  /* كتاب الوحوش {نوع: كم قتلت} + عدادات الإنجازات + الألقاب المفتوحة + اللقب المختار */
  p.daily = Object.assign({ day: '', best: 0, tries: 0, streak: 0, last: '', top: 0 }, p.daily);
  if (!p.book || typeof p.book !== 'object') p.book = {};
  p.ach = Object.assign({ boss: 0, champ: 0, revives: 0, falcon: 0 }, p.ach);
  if (!p.ach.combos || typeof p.ach.combos !== 'object') p.ach.combos = {};
  if (!p.titles || typeof p.titles !== 'object') p.titles = {};
  if (!D.titleNo(p.title) || !p.titles[p.title]) p.title = '';
  if (!D.heroes[p.mate] || (D.heroes[p.mate].lock && !p.own['h:' + p.mate])) p.mate = '';      /* الرفيق الآلي: بطله، أو فاضي = بدون */
  return p;
}
const Cloud = SRD.Cloud;
let cloudState = '', cloudJob = null, cloudTimer = 0, cloudQuiet = false, cloudAt = -1e9;      /* المزامنة بين الأجهزة (تحت، قسم «تقدمك على أكثر من جهاز») */
const prof = loadProfile();
const cloudOn = () => !!(Cloud && prof.sync && prof.sync.code && !prof.sync.off);
function save() { try { localStorage.setItem(KEY, JSON.stringify(prof)); } catch (e) { /* خاص/ممتلي */ } cloudSoon(); }
try { if (localStorage.getItem(KEY) === null) save(); } catch (e) { /* بدون تخزين */ }      /* أول فتحة: نثبّت رقم اللاعب على طول، عشان صفحة ثانية تاخذ نفسه */
const heroOpen = id => !!D.heroes[id] && (!D.heroes[id].lock || !!prof.own['h:' + id]);
const skinOf = (id, n) => (D.skins && D.skins[id] && D.skins[id][n - 1]) || null;
const skinOpen = (id, n) => n === 0 || !!(skinOf(id, n) && prof.own['s:' + id + ':' + n]);
const mySkin = () => { const n = prof.skin[prof.hero] | 0; return n > 0 && skinOpen(prof.hero, n) ? n : 0; };
const meRow = () => ({ slot: 0, name: prof.name, hero: prof.hero, sk: mySkin(), conn: true });
let triedCode = '';
/* ------------------------------------------------------------------ «كمّل جولتك» (لحالك)
   نقطة حفظ بمفتاح لحالها (مو بملف اللاعب، وما تنتقل بين الأجهزة): عند أول كل موجة، وبالدكان مع كل شراء.
   اللي يقفل اللعبة بنص موجة يرجع من أول نفس الموجة بتطويراته وذهبه، وبالصحة اللي طلع فيها لو كانت أقل (القفل والفتح ما يعبّي صحة).
   تنمسح لما الجولة تنتهي أو يطلع منها اللاعب من زر الاستراحة. تحدي اليوم والسباق والغرف ما لهم نقطة حفظ. */
const SOLO_KEY = 'saradeeb.solo.v1';
let soloOwn = false, soloFreeFn = null, soloTok = 0, soloKeep = false, soloAt = 0, soloSig = '', soloCk = null;
function soloLoad() {
  try {
    const c = JSON.parse(localStorage.getItem(SOLO_KEY) || 'null');
    if (!c || (c.v !== D.VER && c.v !== 'srd1-7') || !(Date.now() - c.t < 7 * 864e5) || !c.run || !(c.run.wave >= 1) || !heroOpen(c.hero)) return null;
    return c;
  } catch (e) { return null; }
}
function soloInfo() { const c = soloLoad(); return c ? { wave: c.run.wave | 0, hero: c.hero } : null; }
function soloDrop() { soloCk = null; soloSig = ''; try { localStorage.removeItem(SOLO_KEY); } catch (e) { /* بدون تخزين */ } }
function soloWrite() {
  const t = soloCk.t; soloCk.t = 0; const s = JSON.stringify(soloCk); soloCk.t = t;
  if (s === soloSig) return;
  soloSig = s;
  try { localStorage.setItem(SOLO_KEY, JSON.stringify(soloCk)); } catch (e) { /* خاص/ممتلي */ }
}
function soloMark(full) {
  if (!sim || !solo || !soloOwn || race) return;
  const r = sim.exportRun();
  if (!r) return;
  const ph = sim.phase;
  if (full || ph === 'clear' || ph === 'shop' || ph === 'descend')
    soloCk = { v: D.VER, t: Date.now(), hero: sim.me.hero, mate: mate ? { hero: mate.row.hero, me: mate.sim.exportMe() } : null, run: r };
  else if (soloCk && soloCk.run.at === 'wave' && soloCk.run.wave === r.wave) {
    const m = soloCk.run.me;
    m.hpFrac = Math.min(m.hpFrac, Math.max(0.01, r.me.hpFrac)); m.soul = Math.min(m.soul, r.me.soul);
  } else return;
  soloWrite();
}
/* قفل بين صفحات نفس المتصفح: الجولة الشغّالة بصفحة ما تنفتح «كمّل» بصفحة ثانية (وإلا تنحسب مرتين) */
function soloHold(wait, then) {
  const tok = ++soloTok;
  if (!navigator.locks) { soloOwn = true; then(true); return; }
  navigator.locks.request('saradeeb.solo', wait ? {} : { ifAvailable: true }, lock => {
    if (!lock) { if (tok === soloTok) then(false); return undefined; }
    if (tok !== soloTok) return undefined;
    soloOwn = true; then(true);
    return new Promise(res => { soloFreeFn = res; });
  }).catch(() => {});
}
function soloFree() {
  if (soloKeep) return;
  soloTok++; soloOwn = false; soloCk = null; soloSig = '';
  if (soloFreeFn) { soloFreeFn(); soloFreeFn = null; }
}
function rejoinInfo() { const r = prof.run; return r && r.code && !r.gone && Date.now() - r.at < 180000 ? { code: r.code } : null; }
/* ------------------------------------------------------------------ تحدي اليوم
   كل يوم سرداب واحد لكل اللاعبين (البذرة من التاريخ). اليوم يتبدل منتصف الليل بتوقيت الرياض. */
const dayKey = t => new Date((t == null ? Date.now() : t) + 3 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
const prevDay = d => dayKey(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)) - 86400e3);
const daySeed = d => ((Math.imul(parseInt(d, 10) | 0, 0x9E3779B1) ^ 0x5AD1B) >>> 0) || 1;
function dailyToday() { const d = prof.daily, k = dayKey(); if (d.day !== k) { d.day = k; d.best = 0; d.tries = 0; } return d; }
/* السلسلة حيّة إذا لعب اليوم أو أمس */
function dailyInfo() { const d = dailyToday(); return { best: d.best | 0, tries: d.tries | 0, streak: d.last === d.day || d.last === prevDay(d.day) ? d.streak | 0 : 0 }; }
let dailyDay = '';
/* سجل السباقات بيني وبين أصحابي. الخصم نعرفه برقم مشتق من حسابه (أو جهازه لو ما ربط)، فيبقى هو نفسه لو غيّر اسمه. */
const rvId = s => { let a = 2166136261, b = 5381; s = String(s); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const myRival = () => rvId(prof.acct || prof.pid);
const rivalRows = () => Object.keys(prof.rivals).map(k => prof.rivals[k]).sort((a, b) => b.at - a.at || (b.w + b.l + b.t) - (a.w + a.l + a.t)).map(r => ({ name: r.n, w: r.w, l: r.l, t: r.t }));
/* نسجّل نتيجتي مع كل خصم مرة وحدة بالسباق. final = النتيجة النهائية. قبلها (طالع والباقين يلعبون) نسجّل بس اللي انحسم:
   اللي خلص نقارنه، واللي لسا يلعب وعدّاني فاز عليّ، واللي لسا وراي ما ندري عنه. */
function rivalNote(rows, final) {
  const R = race, m = rows.find(q => q.me);
  if (!R || !m) return;
  R.rec = R.rec || {};
  const me = myRival(), at = Math.floor(Date.now() / 60000); let ch = false;
  for (const q of rows) {
    const o = R.st[q.slot], key = o && o.a;
    if (q.me || R.rec[q.slot] || !key || key === me) continue;
    const ahead = q.w > m.w || (q.w === m.w && q.k > m.k), eq = q.w === m.w && q.k === m.k;
    if (!final && !q.o && !ahead) continue;
    const r = prof.rivals[key] || (prof.rivals[key] = { n: '', w: 0, l: 0, t: 0, at: 0 });
    if (ahead) r.l++; else if (eq) r.t++; else r.w++;
    r.n = String(q.name || r.n || '').slice(0, 12); r.at = at; R.rec[q.slot] = 1; ch = true;
  }
  if (ch) { prof.rivals = SRD.Cloud.capRivals(SRD.Cloud.rivals(prof.rivals)); save(); pushProfile(); }
}
function rivalOf(slot) { const o = race && race.st[slot], r = o && o.a && prof.rivals[o.a]; return r ? { w: r.w, l: r.l, t: r.t } : null; }
/* ------------------------------------------------------------------ مهام اليوم
   ثلاث مهام تتبدل نص الليل (نفس يوم تحدي اليوم)، وكل وحدة تعطي نقاط أول ما تخلص. تنحسب من أي طور. */
function questState() {
  const k = dayKey(); let q = prof.quests;
  if (!q || !(q.day >= k)) q = prof.quests = { day: k, p: {}, d: {} };      /* يوم أحدث من ساعتي = جهازي الثاني سابقني، نخليه (وإلا المزامنة تلف على نفسها) */
  return q;
}
function questText(d) {
  if (d.kind === 'kills') return say('qKills', { n: d.need });
  if (d.kind === 'type') return say('qType', { n: d.need, name: D.monsters[d.mt].name });
  if (d.kind === 'boss') return d.need > 1 ? say('qBosses', { n: d.need }) : say('qBoss');
  if (d.kind === 'champ') return say('qChamp', { n: d.need });
  if (d.kind === 'run') return say('qRun', { n: d.need });
  if (d.hero) return say('qHero', { n: d.need, name: D.heroes[d.hero].name });
  if (d.diff != null) return say('qDiff', { n: d.need, name: D.diffs[d.diff].name });
  return say(d.daily ? 'qDaily' : 'qWave', { n: d.need });
}
function questRows() {
  const q = questState();
  return D.questsFor(q.day).map(d => ({ id: d.id, text: questText(d), need: d.need, have: q.d[d.id] ? d.need : Math.min(d.need, q.p[d.id] | 0), r: d.r, done: !!q.d[d.id] }));
}
/* v ينجمع للعدّادات، وللموجة وقتلى الجولة ناخذ الأعلى */
function questHit(kind, v, o) {
  const q = questState(); let got = false;
  for (const d of D.questsFor(q.day)) {
    if (d.kind !== kind || q.d[d.id]) continue;
    if (kind === 'type' && d.mt !== o) continue;
    if (kind === 'wave' && ((d.hero && d.hero !== o.hero) || (d.diff != null && o.diff < d.diff) || (d.daily && !o.daily))) continue;
    const cur = q.p[d.id] | 0, nv = Math.min(d.need, kind === 'wave' || kind === 'run' ? Math.max(cur, v | 0) : cur + (v | 0));
    if (nv === cur) continue;
    q.p[d.id] = nv; bookDirty = true;
    if (nv >= d.need) { q.d[d.id] = d.r; prof.pts += d.r; got = true; UI.toast(say('questDone', { text: questText(d), n: d.r }), 'good'); buzz(40); }
  }
  if (got) { bookDirty = false; save(); pushProfile(); }
}
function questRun() {
  if (!sim || !sim.me) return;
  questHit('wave', sim.wave, { hero: sim.me.hero, diff: sim.diff | 0, daily: !!sim.daily });
  questHit('run', sim.me.kills);
}
function titleVal(t) { let v = 0; try { v = Math.floor(+t.get(prof)) || 0; } catch (e) { v = 0; } return v; }
const titleRows = () => D.titles.map(t => ({ id: t.id, name: t.name, desc: t.desc, need: t.need, have: Math.min(t.need, titleVal(t)), open: !!prof.titles[t.id] }));
function pushProfile() {
  UI.profile({ name: prof.name, hero: prof.hero, opts: prof.opts, best: prof.best, stats: prof.stats, diff: prof.diff, rejoin: sim ? null : rejoinInfo(),
    book: prof.book, titles: titleRows(), title: prof.title, daily: dailyInfo(), pts: prof.pts, own: prof.own, skin: prof.skin, mate: prof.mate, cloud: cloudInfo(), resume: sim ? null : soloInfo(), quests: questRows(), rivals: rivalRows() });
}
/* نفحص الإنجازات ونفتح الألقاب الجديدة. وقت اللعب التنبيه قصير عشان ما يغطي الشاشة */
let bookDirty = false;
function checkTitles() {
  const got = [];
  for (const t of D.titles) if (!prof.titles[t.id] && titleVal(t) >= t.need) { prof.titles[t.id] = 1; got.push(t); }
  if (!got.length) return;
  save(); pushProfile();
  const playing = !!sim && sim.phase !== 'over' && sim.phase !== 'lobby';
  UI.toast((got.length === 1 ? say('title', { name: got[0].name }) : say('titles', { n: got.length })) + (playing ? '' : '. ' + say('titleHint')), 'good');
}
/* اهتزاز الجوال: ضربة قصيرة لما تنضرب، ونبضتين لما تطيح، وطويلة لما يطلع الزعيم */
let buzzAt = 0;
function buzz(p, gap) {
  if (!prof.opts.vibe || typeof navigator.vibrate !== 'function') return;
  const t = performance.now(); if (gap && t - buzzAt < gap) return;
  buzzAt = t; try { navigator.vibrate(p); } catch (e) { /* ممنوع قبل أول لمسة */ }
}
function applyAudio() { Audio.set({ sfx: prof.opts.sfx ? 0.8 : 0, music: 0 }); }      /* اللعبة بدون موسيقى (بطلب)، الأصوات بس */

/* ------------------------------------------------------------------ الحالة */
let sim = null, sess = null, solo = false, mate = null, paused = false, visit = -1, quickTimer = 0, quickMode = false;
let acc = 0, last = now(), prevPhase = '', prevShop = false, prevWave = 0, shopSig = '', overShown = false, afkWarned = false;
let lastAd = '', firstRun = false, hostToastAt = 0;

function destroySim() { soloFree(); coachStop(); spec = null; sim = null; solo = false; mate = null; race = null; raceOn = {}; paused = false; visit = -1; prevPhase = ''; prevShop = false; overShown = false; UI.paused(false); UI.shop({ open: false }); }
function toMenu(toastText, kind) {
  destroySim(); UI.screen('menu'); pushProfile();
  if (toastText) UI.toast(toastText, kind || 'bad');
  else iosTipSoon();
}
/* لاعب آيفون من سفاري: نشرح له مرة وحدة كيف يلعب بملء الشاشة. بعد أول جولة له، مو أول ما يفتح */
function iosTipSoon() {
  if ((prof.tips && prof.tips.ios) || prof.stats.runs < 1 || !UI.iosTip) return;
  setTimeout(() => { if (!sim && !(prof.tips && prof.tips.ios)) UI.iosTip(); }, 900);      /* الواجهة نفسها تتأكد إنه على القائمة وما فيه نافذة مفتوحة */
}
/* ------------------------------------------------------------------ شرح أول مرة
   تلميحات قصيرة وحدة وحدة بأول جولة للاعب الجديد، وكل تلميح يروح أول ما اللاعب يسويه. ما توقف اللعب.
   الترتيب: امشِ ← اضرب ← القدرة ← (الموجة 2) الزعيم ← أول علامة حمراء. والدكان له تلميحه بمكانه.
   اللي مات قبل ما يوصل القدرة يشوفه مرة ثانية بالجولة الجاية، وبس. ويرجّعه اللاعب من «كيف ألعب؟». */
const COACH = ['move', 'aim', 'sp', 'boss', 'red'];
let coach = null;
function coachStart(o) {
  coach = null;
  const tp = prof.tips || {};
  if ((o && (o.daily || o.race)) || !(tp.tutAgain || (!tp.tut && (prof.stats.runs === 0 || tp.tutMore)))) return;
  coach = { i: 0, t: 0, on: false, x: 0, y: 0, has: false, dist: 0, kills: -1, spUsed: false, again: !!tp.tutAgain };
  if (tp.tutAgain) { prof.tips = Object.assign({}, tp); delete prof.tips.tutAgain; save(); }
}
function coachStop() {
  if (!coach) return;
  const far = coach.i >= 3 || coach.again, tp = Object.assign({}, prof.tips);          /* اللي طلبه من «أعد الشرح» يشوفه جولة وحدة بس */
  coach = null;
  if (far || tp.tutMore) { tp.tut = 1; delete tp.tutMore; } else tp.tutMore = 1;
  prof.tips = tp; save();
}
function coachNext() { coach.i++; coach.t = 0; coach.on = false; coach.kills = -1; if (coach.i >= COACH.length) coachStop(); }
function coachTick(dt) {
  if (!coach || !sim || !sim.ready || race) return;
  const me = sim.me, ph = sim.phase, id = COACH[coach.i];
  if (!me) return;
  if (me.spT > 0) coach.spUsed = true;
  if (ph === 'over' || ph === 'lobby' || me.down) { if (id !== 'red') coach.on = false; coach.has = false; return; }
  const fight = ph === 'wave' || ph === 'intro', MIN = 2.5;          /* كل تلميح يبان على الأقل ثانيتين ونص، حتى لو اللاعب سواه على طول */
  if (id === 'move') {
    coach.on = fight;
    if (!fight) { coach.has = false; return; }
    if (coach.has) { const d = Math.hypot(me.x - coach.x, me.y - coach.y); if (d < 40) coach.dist += d; }
    coach.x = me.x; coach.y = me.y; coach.has = true; coach.t += dt;
    if ((coach.dist >= 70 && coach.t > 6) || coach.t > 25) coachNext();          /* أول ثواني الموجة لافتة «الموجة 1» فوق التلميح */
  } else if (id === 'aim') {
    coach.on = ph === 'wave';
    if (!coach.on) return;
    if (coach.kills < 0) coach.kills = me.kills;
    coach.t += dt;
    if ((me.kills > coach.kills && coach.t > MIN) || coach.t > 25) coachNext();
  } else if (id === 'sp') {
    if (coach.spUsed && (!coach.on || coach.t > MIN)) { coachNext(); return; }
    coach.on = ph === 'wave' || coach.on;
    if (ph === 'wave') { coach.t += dt; if (coach.t > 30) coachNext(); }
  } else if (id === 'boss') {
    coach.on = fight && sim.wave >= 2;
    if (coach.on) { coach.t += dt; if (coach.t > 8) coachNext(); }
  } else if (!coach.on) {          /* red: ننتظر أول علامة حمراء */
    if (ph === 'wave' && sim.telegraphs.length > 0) coach.on = true; else if (sim.wave > 6) coachNext();
  } else if (fight) { coach.t += dt; if (coach.t > 6) coachNext(); }
}
function coachHud() { return coach && coach.on && !race ? { id: COACH[coach.i], n: coach.i + 1, of: COACH.length } : null; }
function newSim(o) {
  sim = Sim.create(Object.assign({ seed: (Math.random() * 4294967295) >>> 0, name: prof.name, hero: prof.hero }, o));
  prevPhase = ''; prevShop = false; prevWave = 0; shopSig = ''; overShown = false; afkWarned = false; acc = 0; last = now();
  firstRun = prof.stats.runs === 0; lobDiff = sim.diff; champAt = -1;
  coachStart(o);
  statsDone = -1;         /* محاكاة جديدة = جولة جديدة تنحسب (كانت الجولة الثانية «لحالك» بعد الرجوع للقائمة ما تنحسب) */
  D.ctxHero = prof.hero;
}
/* لحالك، أو مع رفيق آلي (mateHero): وقتها محاكاتك تصير «صاحب غرفة» والرفيق ضيف على نفس الجهاز */
function soloRoster() { if (mate) mate.roster(meRow()); else sim.setRoster([meRow()]); }
function startSolo(toastText, diff, mateHero, ck) {
  if (sess) sess.leave(true);
  const keepOld = !ck && !!toastText && !!soloLoad();          /* دخل «لحالك» لأن النت طاح وعنده جولة محفوظة: المحفوظة تبقى، وهذي ما تكتب فوقها */
  destroySim();
  solo = true;
  const mh = Mate && mateHero && heroOpen(mateHero) ? mateHero : '';
  const so = { mySlot: 0, role: mh ? 'host' : 'solo', diff: diff | 0 };
  if (ck) so.seed = ck.run.seed >>> 0;
  newSim(so);
  if (mh) mate = Mate.create({ host: sim, hero: mh, name: say('mateName'), me: meRow(), state: ck && ck.mate && ck.mate.hero === mh ? ck.mate.me : null });
  soloRoster();
  if (!(ck && sim.resume(ck.run))) sim.requestStart();
  if (ck) { soloCk = ck; soloSig = ''; }
  else if (!keepOld) soloHold(true, ok => { if (ok && sim && solo && sim.phase === 'intro') soloMark(true); });
  UI.screen('game');
  if (toastText) UI.toast(toastText, 'info');
}

function startDaily() {
  if (sess) sess.leave(true);
  destroySim();
  solo = true; dailyDay = dayKey();
  newSim({ mySlot: 0, role: 'solo', diff: 0, seed: daySeed(dailyDay), daily: true });
  soloRoster();
  sim.requestStart();
  UI.screen('game');
  UI.toast(say('daily'), 'info');
}

/* ------------------------------------------------------------------ الغرف */
function ensureSession() {
  if (sess) return sess;
  const b = qs.get('broker');
  const bus = Net.createBus(b ? { brokers: [b] } : {});
  sess = Session.create({ bus, now, wall: () => Date.now(), rand: Math.random, ver: D.VER,
    me: { pid: prof.pid, name: prof.name, hero: prof.hero, tt: D.titleNo(prof.title), sk: mySkin() }, clock: () => { const s = roomSim(); return s && !solo ? s.T : 0; } });
  sess.onstate = onState; sess.onroster = onRoster; sess.onhost = onHost;
  sess.onmsg = (from, pkt, fromHost) => { if (!sim || solo) return; if (pkt && pkt.rc) onRace(from, pkt, fromHost); else roomSim().onNet(from, pkt, fromHost); };
  return sess;
}
function connectingText(s) { return s === 'searching' ? 'ندوّر لك غرفة…' : s === 'joining' ? 'ندخّلك الغرفة…' : 'نتصل…'; }
function onState(s, why) {
  if (s === 'connecting' || s === 'searching' || s === 'joining') {
    if (!sim) { UI.screen('connecting'); UI.connecting({ text: connectingText(s) }); }
    if (s === 'joining' && !sim) { tabJoinAt = now(); tabSay({ t: 'join', code: sess.code }); }      /* لو الغرفة مفتوحة بصفحة ثانية عندي: تطلع منها */
    return;
  }
  if (s === 'in') {
    clearTimeout(quickTimer);
    if (sess.visit !== visit) {
      if (race) { if (!race.over) endRunStats(); race = null; }      /* رجع للغرفة من جديد وهو بسباق: سباقه راح */
      visit = sess.visit; solo = false; lastAd = '';
      newSim({ mySlot: sess.slot, role: sess.isHost ? 'host' : 'guest' });
      sim.setRoom({ pub: sess.pub });
      sim.setRoster(sess.roster);
      const r = prof.run;
      if (r && r.code === sess.code && r.me && Date.now() - r.at < 1800000) sim.importMe(r.me);
      UI.screen(!sess.pub && sim.phase === 'lobby' ? 'lobby' : 'game');
      pushLobby();
    } else UI.toast(say('reconnected'), 'good', say('reconnecting'));
    return;
  }
  if (s === 'reconnecting') { UI.toast(say('reconnecting'), 'bad'); return; }
  if (s === 'failed') {
    clearTimeout(quickTimer);
    const wasQuick = quickMode && !sim;
    if (why === 'offline' && wasQuick) { startSolo(say('offlineSolo')); return; }
    if (sim && why === 'offline') saveRun();
    /* الغرفة ما ردّت: نخفي «ارجع للغرفة»، والتطويرات المحفوظة تبقى لو دخلها بالرقم بعدين */
    if (why === 'notfound' && prof.run && String(prof.run.code) === triedCode) { prof.run.gone = true; save(); }
    if (race && !race.over) endRunStats();          /* سباق وانقطع الاتصال نهائي: الجولة تنحسب مثل اللي يطلع بالزر */
    toMenu(say(why === 'notfound' ? 'notfound' : why === 'full' ? 'full' : why === 'ver' ? 'ver' : why === 'self' ? 'tabHeld' : why === 'offline' ? 'timeout' : 'timeout'));
  }
}
function onRoster(r) {
  if (!sim || solo) return;
  roomSim().setRoster(r);
  pushLobby();
}
function onHost(h) {
  if (!sim || solo) return;
  roomSim().setRole(h.me ? 'host' : 'guest');
  if (h.prev >= 0 && h.slot >= 0 && now() - hostToastAt > 2) {
    hostToastAt = now();
    const p = roomSim().players[h.slot];
    UI.toast(h.me ? say('hostMe') : say('hostOther', { name: p ? iso(p.name) : '' }), 'info');
  }
  pushLobby();
}
let lobDiff = 0, champAt = -1;
function pushLobby() {
  if (!sim || !sess || solo) return;
  const rs = roomSim(); lobDiff = rs.diff; lobBusy = raceBusy();
  UI.lobby({ code: sess.code, pub: sess.pub, roster: sess.roster, mySlot: sess.slot, isHost: sess.isHost, canStart: sess.isHost, diff: rs.diff,
    busy: lobBusy, canRace: sess.isHost && sess.roster.filter(q => q.conn !== false).length > 1 });
}

/* ------------------------------------------------------------------ السباق
   كل لاعب بسرداب لحاله بنفس البذرة (نفس الوحوش والدكان)، واللي يوصل موجة أبعد يفوز، والتعادل للأكثر قتل.
   محاكاة الغرفة تبقى شغّالة ورا (race.room) عشان الغرفة ما تطيح، وكل لاعب يرسل حالته مرة بالثانية.
   الرسائل (فيها rc) تمشي على نفس قناة الغرفة: go من صاحب الغرفة، و st من كل متسابق. */
let race = null, raceSeen = -1e9, lobBusy = false, raceEndAt = -1e9;
/* تفرّج بالسباق: اللي خلصت جولته يتفرج على متسابق لسا يلعب بدل شاشة الانتظار.
   المتسابق يرسل صورة جولته (نفس رسائل صاحب الغرفة باللعب الجماعي) بس طول ما أحد يطلبها، والمتفرج يشغّلها
   بمحاكاة «ضيف» للعرض فقط. الرسائل: w = أبي أتفرج على الخانة t (كل ثانية)، v = صورة جولتي. */
let spec = null;
const SPEC_IN = { mx: 0, my: 0, aim: null, aimDist: null, aimAuto: false, fire: false, autoFire: false, special: false };
const specList = () => (race && race.over && !race.done ? raceRows().filter(q => !q.me && !q.o).map(q => q.slot).sort((a, b) => a - b) : []);
function specAsk(full) { spec.askAt = now(); spec.fullAsk = false; sess.send({ rc: 'w', id: race.id, t: spec.slot, f: full ? 1 : 0 }); }
function specStart(slot) {
  const st = race && race.st[slot], r = sess && sess.roster.find(q => q.slot === slot);
  if (!st) return false;
  const g = Sim.create({ seed: 1, mySlot: sess.slot, role: 'guest', aux: true, name: prof.name, hero: prof.hero });
  g.setRoster([{ slot, name: st.name, hero: st.hero, sk: r ? r.sk | 0 : 0, conn: true, pid: r ? r.pid : 'w' + slot }]);
  g.setInput(SPEC_IN);
  /* للرسم: الكاميرا على المتسابق، وبطلي أنا ما له وجود بالصورة */
  const only = [null, null, null, null], view = Object.create(g);
  Object.defineProperty(view, 'me', { get: () => g.players[slot] });
  Object.defineProperty(view, 'mySlot', { get: () => slot });
  Object.defineProperty(view, 'players', { get: () => { only[slot] = g.players[slot]; return only; } });
  spec = { slot, name: st.name, sim: g, view, t0: now(), got: 0, askAt: -9, fullAsk: false, off: 0, have: false };
  specAsk(true);
  return true;
}
function specStop(back) { if (!spec) return; spec = null; if (back && race) UI.screen('over'); }
const specOn = () => { const h = spec && spec.sim.ready ? spec.sim.players[spec.slot] : null; return h && h.seen ? h : null; };
function specStep() {          /* خطوة محاكاة العرض: بطلي مركون برا الخريطة وما ينضرب ولا يلقط شي */
  const g = spec.sim, me = g.me;
  me.x = me.px = -9000; me.y = me.py = -9000; me.protect = 9; me.down = false;
  g.step(DT);
  if (g.netOut) { if (Array.isArray(g.netOut.e) && g.netOut.e.some(e => e[0] === 14)) spec.fullAsk = true; g.netOut = null; }
}
function specTick(t) {
  const S = spec, list = specList();
  if (!list.length) { specStop(true); return; }
  if (!list.includes(S.slot)) { specStart(list[0]); return; }          /* اللي أتفرج عليه طاح أو طلع: ننتقل للي بعده */
  if (t - Math.max(S.got, S.t0) > 7) { specStop(true); UI.toast(say('watchFail', { name: iso(S.name) }), 'bad'); return; }
  if (S.have) S.sim.setClock(t + S.off);
  if (S.fullAsk ? t - S.askAt > 0.4 : t - S.askAt >= 1) specAsk(S.fullAsk);
}
function specNet(from, p) {
  const S = spec;
  if (!S || !race || race.id !== p.id || from !== S.slot) return;
  const t = now(); S.got = t;
  if (p.s && isFinite(p.s.t)) {          /* ساعة جولته: أقل تأخير شفناه هو المرجع، وينزل بهدوء لو جولته تأخرت */
    const d = p.s.t - t;
    if (!S.have) { S.have = true; S.off = d; } else if (d > S.off) S.off = d; else S.off += (d - S.off) * 0.05;
  }
  S.sim.onNet(from, p, true);
}
const raceEnded = [];                               /* آخر كم سباق خلص عندي (رقمه وترتيبه)، عشان أرد على متسابق فاته الحسم */
let raceOn = {};                                    /* سباق شغّال وأنا مو فيه: خانة المتسابق -> آخر مرة سمعناه */
const RACE_STALE = 45;                              /* لاعب ساكت هالمدة = طلع (النت يقطع ويرجع، فنصبر عليه) */
const racePlace = rows => { const m = rows.find(q => q.me); return m ? 1 + rows.filter(q => q.w > m.w || (q.w === m.w && q.k > m.k)).length : 0; };
function raceEndSend(id, rows) {          /* النتيجة لمتسابق انحسب طالع وهو لسا يلعب (كان ساكت ورجع)، مرة بالثانية بالكثير */
  const t = now();
  if (!rows || t - raceEndAt < 1) return;
  raceEndAt = t;
  sess.send({ rc: 'end', id, rows: rows.map(q => [q.slot, q.w, q.k, q.out ? 1 : 0]) });
}
function raceQuit() {            /* طالع من السباق قبل ما تخلص جولتي: نعلّم الباقين على طول */
  if (!race || !sess || race.over) return;
  const s = sim.summary();
  sess.send({ rc: 'st', id: race.id, w: Math.max(1, s.wave), k: s.kills | 0, hp: 0, o: 1, x: 1, f: 1 });
}
const roomSim = () => (race ? race.room : sim);
function raceBusy() {            /* فيه سباق شغّال وأنا مو فيه. المتسابق اللي نته يقطع ثواني نصبر عليه مثل ما يصبرون عليه المتسابقين */
  if (race) return false;
  const t = now();
  if (t - raceSeen < 4) return true;
  for (const k in raceOn) if (t - raceOn[k] < RACE_STALE && sess && sess.roster.some(q => q.slot === +k)) return true;
  return false;
}
function raceHost() {
  if (!sim || !sess || solo || race || !sess.isHost || sess.pub || sim.phase !== 'lobby' || raceBusy()) return;
  const slots = sess.roster.filter(q => q.conn !== false).map(q => q.slot);
  if (slots.length < 2) { UI.toast(say('raceNeed'), 'bad'); return; }
  const go = { rc: 'go', id: 1 + ((Math.random() * 1e9) | 0), seed: ((Math.random() * 4294967295) >>> 0) || 1, diff: sim.diff, slots };
  sess.send(go); raceStart(go);
  race.go = go; race.goAt = now(); race.goUntil = now() + 4;       /* نعيدها كم مرة لو ضاعت */
}
function raceStart(go) {
  const t = now();
  raceOn = {};
  race = { id: go.id, room: sim, st: {}, sentAt: -1e9, evalAt: 0, go: null, goAt: 0, goUntil: 0, over: false, frozen: false, done: false, place: 0, rows: null, sum: null, res: null, sig: '' };
  for (const s of go.slots) if (s !== sess.slot) {
    const r = sess.roster.find(q => q.slot === s);
    race.st[s] = { slot: s, name: r ? r.name : '', hero: r ? r.hero : 'knight', w: 1, hp: 100, k: 0, o: 0, at: t, a: r && r.pid ? rvId(r.pid) : '' };
  }
  const room = sim;
  newSim({ mySlot: sess.slot, role: 'solo', seed: go.seed, diff: go.diff, race: true });
  race.room = room; lobDiff = room.diff;
  sim.setRoster([Object.assign(meRow(), { slot: sess.slot })]);
  sim.requestStart();
  UI.shop({ open: false }); UI.screen('game'); UI.toast(say('raceGo'), 'info');
}
function raceExit() {            /* نرجع لمحاكاة الغرفة */
  if (!race) return;
  if (race.over && !race.done) rivalNote(raceRows(), false);
  if (race.done) { raceEnded.unshift({ id: race.id, rows: race.rows }); raceEnded.length = Math.min(raceEnded.length, 8); }      /* لو رجع متسابق كان ساكت نقول له النتيجة */
  else { const t = now(); for (const k in race.st) { const o = race.st[k]; if (!o.o && t - o.at <= RACE_STALE && sess.roster.some(q => q.slot === o.slot)) raceOn[k] = o.at; } }      /* فيه ناس لسا يتسابقون: الغرفة مشغولة من الحين */
  spec = null;
  sim = race.room; race = null;
  prevPhase = ''; prevShop = false; prevWave = 0; shopSig = ''; overShown = false; afkWarned = false; acc = 0; last = now(); lobDiff = sim.diff; champAt = -1; statsDone = -1;
  D.ctxHero = prof.hero; paused = false;
  UI.paused(false); UI.shop({ open: false });
  UI.screen(sim.phase === 'lobby' && !sess.pub ? 'lobby' : 'game'); pushLobby();
}
function onRace(from, p, fromHost) {
  if (!sess || sess.state !== 'in') return;
  if (p.rc === 'go') {
    if (!fromHost || (race && (race.id === p.id || !race.over))) return;
    if (!Array.isArray(p.slots) || !p.slots.includes(sess.slot) || (!race && prof.run && prof.run.rid === (p.id | 0))) { raceSeen = now(); return; }      /* مو فيه، أو سباق طلعت منه (أعدت الصفحة): ما أرجع له من أول */
    if (race) raceExit();
    if (sim.phase !== 'lobby' || !sim.ready) return;
    raceStart({ id: p.id | 0, seed: p.seed >>> 0, diff: p.diff | 0, slots: p.slots.map(q => q & 3) });
    return;
  }
  if (p.rc === 'end') {            /* جهاز ثاني حسم السباق وأنا ساكت (جوالي كان مقفول مثلاً): آخذ نتيجته، عشان الكل يشوف نفس الترتيب */
    if (!race || race.id !== p.id || race.done || !race.st[from] || !Array.isArray(p.rows)) return;
    const rows = [];
    for (const q of p.rows) {
      if (!Array.isArray(q)) continue;
      const slot = q[0] & 3, mine = slot === sess.slot, o = race.st[slot];
      if ((!mine && !o) || rows.some(x => x.slot === slot)) continue;
      rows.push({ slot, name: mine ? prof.name : o.name, hero: mine ? sim.me.hero : o.hero, w: Math.max(1, q[1] | 0), k: Math.max(0, q[2] | 0), o: 1, out: !!q[3], me: mine, hp: 0 });
    }
    if (!rows.some(q => q.me)) return;
    raceMine(true); raceDone(rows.sort((a, b) => b.w - a.w || b.k - a.k || a.slot - b.slot));
    return;
  }
  if (p.rc === 'v') { specNet(from, p); return; }
  if (p.rc === 'w') {            /* أحد يبي يتفرج على جولتي: أرسلها طول ما يطلب */
    if (!race || race.id !== p.id || race.over || (p.t | 0) !== sess.slot) return;
    const t = now(); race.watchAt = t;
    if (sim.role !== 'host') { sim.setRole('host'); sim.wantFull(); race.fullAt = t; }
    else if (p.f && t - (race.fullAt || 0) > 0.8) { sim.wantFull(); race.fullAt = t; }
    return;
  }
  if (p.rc !== 'st') return;
  if (!race || race.id !== p.id) {
    const e = !p.f && raceEnded.find(q => q.id === p.id);
    if (e && e.rows.some(q => q.slot === from)) raceEndSend(p.id, e.rows);      /* سباق خلص عندنا وهو لسا يلعبه أو ينتظر نتيجته */
    else if (!race) { if (p.o) delete raceOn[from]; else raceOn[from] = raceSeen = now(); }
    return;
  }
  const s = race.st[from];
  if (!s) return;
  if (race.done) { if (!p.f) raceEndSend(race.id, race.rows); return; }      /* f = عنده النتيجة النهائية */
  s.w = Math.max(1, p.w | 0); s.hp = Math.max(0, Math.min(100, p.hp | 0)); s.k = Math.max(0, p.k | 0); s.o = p.o ? 1 : 0; s.x = p.x ? 1 : 0; s.at = now();
  if (typeof p.a === 'string' && /^[a-z0-9]{6,16}$/.test(p.a)) s.a = p.a;
  if (s.o) raceEval();
}
function raceSend(t) {
  const R = race, me = sim.me;
  R.sentAt = t;
  sess.send({ rc: 'st', id: R.id, w: R.over ? R.sum.wave : Math.max(1, sim.wave), k: R.over ? R.sum.kills : me.kills | 0,
    hp: R.over && !R.frozen ? 0 : Math.round(100 * me.hp / Math.max(1, me.maxHp)), o: R.over ? 1 : 0, f: R.done ? 1 : 0, a: myRival() });
}
function raceRows() {
  const R = race, t = now(), me = sim.me;
  const rows = [{ slot: sess.slot, name: prof.name, hero: me.hero, w: R.over ? R.sum.wave : Math.max(1, sim.wave), k: R.over ? R.sum.kills : me.kills | 0, o: R.over ? 1 : 0, out: false, me: true, hp: 0 }];
  for (const k in R.st) {
    const s = R.st[k], r = sess.roster.find(q => q.slot === s.slot);
    const gone = !s.o && (!r || t - s.at > RACE_STALE);
    rows.push({ slot: s.slot, name: s.name, hero: s.hero, w: s.w, k: s.k, o: s.o || gone ? 1 : 0, out: gone || !!s.x, me: false, hp: s.hp });
  }
  return rows.sort((a, b) => b.w - a.w || b.k - a.k || a.slot - b.slot);
}
function raceMine(won) {          /* جولتي خلصت: طحت، أو حسمت الفوز وأنا واقف */
  const R = race;
  if (R.over) return;
  R.over = true; R.frozen = !!won; overShown = true; prevPhase = sim.phase;        /* شاشة النتيجة طلعت: تبديل مرحلة بنفس اللحظة ما يرجّع شاشة اللعب */
  R.res = endRunStats(); R.sum = R.res ? R.res.s : sim.summary();
  pushProfile();
  raceSend(now()); UI.shop({ open: false }); UI.screen('over');
}
function raceEval() {
  const R = race;
  if (!R || R.done || !sim.ready) return;
  { const t = now(), d = t - (R.heardAt || t); R.heardAt = t;          /* الوقت اللي جهازي ما كان يسمع فيه (واقف، أو خطه طايح) ما ينحسب سكوت على الباقين */
    if (d > 2 || !sess || sess.state !== 'in' || !sess.linkAlive()) for (const k in R.st) R.st[k].at = Math.min(t, R.st[k].at + d); }
  let rows = raceRows();
  const alive = rows.filter(q => !q.o), a = alive[0];
  const clinch = alive.length === 1 && rows.length > 1 && rows.every(q => q === a || a.w > q.w);      /* آخر واحد واقف وعدّى الكل */
  if (alive.length && !clinch) { if (R.over) racePush(rows); return; }
  if (clinch && a.me) { raceMine(true); rows = raceRows(); }
  raceDone(rows);
}
function raceDone(rows) {        /* النتيجة النهائية: المركز بعدد اللي أحسن مني فعلاً، واللي تساووا بالموجة والوحوش تعادل */
  const R = race, m = rows.find(q => q.me);
  specStop(true);
  R.done = true; R.rows = rows; R.place = racePlace(rows);
  rivalNote(rows, true);
  R.tie = R.place === 1 && rows.some(q => !q.me && q.w === m.w && q.k === m.k);
  const win = R.place === 1 && !R.tie;
  UI.toast(say(R.tie ? 'raceTie' : win ? 'raceWin' : 'raceEnd'), win ? 'good' : 'info'); Audio.sfx(win ? 'wave_clear' : 'ui_click');
  racePush(rows);
}
function racePush(rows) {
  const R = race, s = R.sum, r = R.res;
  rows = rows || R.rows || raceRows();
  const sig = rows.map(q => [q.slot, q.w, q.k, q.o, q.out ? 1 : 0].join()).join('|') + '|' + R.done;
  if (sig === R.sig) return;
  R.sig = sig;
  UI.over({ wave: s.wave, depth: s.depth, diff: s.diff | 0, kills: s.kills, gold: s.gold, time: s.time, best: prof.best.byDiff[s.diff | 0] | 0, isBest: !!(r && r.isBest), canRestart: true,
    rank: null, mates: [], note: R.done ? '' : say('raceWait'), pts: r ? r.pts : 0, ptsAll: prof.pts, mySlot: sess.slot, canWatch: !R.done && R.over && rows.some(q => !q.me && !q.o),
    race: { done: R.done, place: R.place, tie: !!R.tie, rows: rows.map(q => ({ slot: q.slot, name: q.name, hero: q.hero, wave: q.w, kills: q.k, over: !!q.o || R.done, out: !!q.out, me: !!q.me, h2h: R.done && !q.me ? rivalOf(q.slot) : null })) } });
}
function raceTick(t) {
  const R = race;
  if (R.room.ready && R.room.phase !== 'lobby') { if (!R.over) endRunStats(); raceExit(); return; }     /* صاحب الغرفة بدأ لعب جماعي */
  if (R.go && t < R.goUntil && t - R.goAt >= 1) { R.goAt = t; sess.send(R.go); }
  if (t - R.sentAt >= (R.over ? 2 : 1)) raceSend(t);
  if (t - R.evalAt >= 0.5) { R.evalAt = t; raceEval(); }
  if (race === R && sim.role === 'host' && (R.over || t - (R.watchAt || -9) > 3)) sim.setRole('solo');          /* ما عاد أحد يتفرج: نوقف الإرسال */
}
function leaveRoom() {
  clearTimeout(quickTimer);
  if (race && sess && !race.done) rivalNote(raceRows(), false);
  raceQuit();
  if (sim && sim.phase !== 'over' && sim.phase !== 'lobby') endRunStats();
  if (sim && solo && soloOwn && !sim.daily) soloDrop();          /* طلع من الجولة بنفسه: انتهت، ما لها «كمّل» */
  if (sim) { delete prof.run; save(); }       /* إلغاء من شاشة الاتصال ما يمسح الجولة المحفوظة */
  if (sess) sess.leave(true);
  toMenu();
}

/* ------------------------------------------------------------------ نفس المتصفح بصفحتين
   الملف المحفوظ واحد للصفحتين: لما صفحة تحفظ، الثانية تاخذ نسختها، عشان حفظها بعدين ما يمسح جولة أو نقاط.
   ولو دخلت الصفحة الجديدة غرفة مفتوحة بالقديمة: القديمة تطلع (وإلا اللاعب ياخذ خانتين)، والجولة الجماعية تكمل بالجديدة.
   لو القديمة هي صاحبة الغرفة تبقى (طلوعها يهز الغرفة)، والجديدة ترجع للقائمة مع تنبيه. */
addEventListener('storage', e => { if (e.key === KEY && e.newValue) adoptStored(); else if (e.key === SOLO_KEY && !sim) pushProfile(); });
function adoptStored() {
  const p = loadProfile();
  if (p.pid !== prof.pid) return;
  const mine = bookDirty ? { book: prof.book, combos: prof.ach.combos, falcon: prof.ach.falcon } : null;      /* عدّادات جولتي اللي ما انحفظت للحين */
  for (const k in prof) if (!(k in p)) delete prof[k];
  Object.assign(prof, p);
  if (mine) {
    for (const k in mine.book) prof.book[k] = Math.max(prof.book[k] | 0, mine.book[k] | 0);
    Object.assign(prof.ach.combos, mine.combos); if (mine.falcon) prof.ach.falcon = 1;
  }
  applyAudio(); pushProfile();
}
const tabId = rid(8);
let tabs = null, tabJoinAt = -1e9;
function tabSay(m) { if (tabs) try { tabs.postMessage(Object.assign({ tab: tabId, at: Date.now() }, m)); } catch (e) { /* القناة مقفولة */ } }
function onTab(m) {
  if (!m || m.tab === tabId || !sess || !m.code || sess.code !== m.code) return;
  if (m.t === 'join') {
    if (!sim || solo) return;                                    /* أنا مو داخل هالغرفة */
    if (sess.isHost && Date.now() - m.at < 2000) { tabSay({ t: 'held', code: m.code, to: m.tab }); return; }
    clearTimeout(quickTimer);
    if (race) { raceQuit(); if (!race.over) endRunStats(); }       /* السباق ما ينتقل: ينحسب لي لين هنا */
    else saveRun();                                               /* الجولة الجماعية تكمل بالصفحة الجديدة بنفس التطويرات */
    sess.leave(true);
    toMenu(say('tabMoved'), 'info');
  } else if (m.t === 'held' && m.to === tabId && now() - tabJoinAt < 4) {
    if (sim) leaveRoom(); else { sess.leave(true); toMenu(); }
    UI.toast(say('tabHeld'), 'info');
  }
}
try { tabs = new BroadcastChannel('saradeeb.tabs'); tabs.onmessage = e => onTab(e.data); } catch (e) { /* متصفح قديم: بدون */ }

/* ------------------------------------------------------------------ تقدمك على أكثر من جهاز
   السيرفر يحفظ نسخة وحدة برمز، وكل جهاز مربوط فيه يزامن: أول ما تفتح اللعبة، بعد كل جولة، وبعد أي شراء أو تغيير.
   prof.sync = { code, base: آخر نسخة زامنتها, rev, seq, at, sent, off }. المنطق نفسه في cloud.js. */
const inRun = () => !!sim && sim.phase !== 'over' && sim.phase !== 'lobby';
function cloudInfo() { const s = prof.sync; return { code: cloudOn() ? s.code : '', old: s && s.off ? s.code : '', state: cloudState }; }
function cloudSave() { cloudQuiet = true; save(); cloudQuiet = false; }
const cloudErr = e => { const m = e && e.message; return m === '404' ? 'gone' : m === '429' ? 'rate' : 'offline'; };
/* بعد أي حفظ: نزامن بعد شوي، بس مو بنص الجولة، ومو إذا ما تغيّر شي ينتقل */
function cloudSoon(ms) {
  if (cloudQuiet || !cloudOn()) return;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => {
    if (!cloudOn() || inRun()) return;
    if (prof.sync.base && Cloud.same(Cloud.pack(prof), prof.sync.base) && now() - cloudAt < 120) return;
    cloudSync();
  }, ms || 4000);
}
/* صفحتين بنفس المتصفح ما يزامنون بنفس اللحظة */
const cloudLock = fn => (navigator.locks && navigator.locks.request ? navigator.locks.request('saradeeb.cloud', fn) : fn());
function cloudSync() {
  if (!cloudOn()) return Promise.resolve(false);
  if (cloudJob) return cloudJob;
  cloudState = 'busy'; pushProfile();
  cloudJob = cloudLock(cloudRun).then(() => { cloudState = 'ok'; return true; }, e => { cloudState = cloudErr(e); return false; })
    .then(r => { cloudJob = null; cloudAt = now(); pushProfile(); return r; });
  return cloudJob;
}
async function cloudRun() {
  adoptStored();
  const dev = prof.pid, path = '/api/saves/' + prof.sync.code;
  let S = await api(path + '?app=saradeeb');
  for (let i = 0; i < 4; i++) {
    const body = S.body && typeof S.body === 'object' ? S.body : {}, sb = Cloud.pack(body), seqs = body.seqs && typeof body.seqs === 'object' ? body.seqs : {};
    /* محاولة سابقة انقطعت قبل ما يوصلنا الرد: لو السيرفر استلمها، اللي أرسلته وقتها صار هو الأساس (وإلا ينحسب مرتين) */
    if (prof.sync.sent) { if ((seqs[dev] | 0) >= prof.sync.sent.seq) { prof.sync.base = prof.sync.sent.snap; prof.sync.seq = prof.sync.sent.seq; } delete prof.sync.sent; }
    const L = Cloud.pack(prof), M = Cloud.merge(L, prof.sync.base || null, sb);
    let rev = S.rev;
    if (!Cloud.same(M, sb)) {
      const seq = (prof.sync.seq | 0) + 1;
      prof.sync.sent = { seq, snap: L }; cloudSave();
      const r = await api(path, { app: 'saradeeb', rev: S.rev, body: Object.assign({}, M, { acct: body.acct || prof.pid, seqs: Object.assign({}, seqs, { [dev]: seq }) }) });
      if (r.conflict) { delete prof.sync.sent; S = r; continue; }      /* جهازي الثاني سبقني: أدمج مع نسخته وأعيد */
      rev = r.rev; prof.sync.seq = seq; delete prof.sync.sent;
    }
    /* اللي تغيّر عندي وقت الانتظار (شراء، جولة خلصت) ينضاف فوق النسخة المدموجة ويروح بالمزامنة الجاية */
    const cur = Cloud.pack(prof), fin = Cloud.same(cur, L) ? M : Cloud.merge(cur, L, M);
    Cloud.apply(prof, fin); fixProfile(prof);
    if (/^[a-z0-9]{6,24}$/.test(body.acct || '')) prof.acct = body.acct;
    Object.assign(prof.sync, { base: M, rev, at: Date.now() });
    cloudSave();
    if (sess) sess.setMe({ name: prof.name, hero: prof.hero, sk: mySkin(), tt: D.titleNo(prof.title) });
    if (sim && solo && sim.phase === 'over') soloRoster();
    checkTitles();
    if (!Cloud.same(Cloud.pack(prof), M)) cloudSoon(1500);
    return;
  }
  throw new Error('busy');
}
/* رمز جديد: نرفع تقدم هذا الجهاز */
function cloudNew() {
  if (!Cloud || cloudJob) return;
  cloudState = 'busy'; pushProfile();
  const L = Cloud.pack(prof);
  cloudJob = api('/api/saves', { app: 'saradeeb', body: Object.assign({}, L, { acct: prof.pid, seqs: { [prof.pid]: 1 } }) }).then(r => {
    if (!Cloud.CODE_RE.test(r.code || '')) throw new Error('bad');
    prof.sync = { code: r.code, base: L, rev: r.rev, seq: 1, at: Date.now() }; prof.acct = prof.pid;
    cloudSave(); cloudState = 'ok'; UI.toast(say('cloudMade'), 'good');
  }, e => { cloudState = ''; UI.toast(say(cloudErr(e) === 'rate' ? 'cloudRate' : 'cloudOffline'), 'bad'); })
    .then(() => { cloudJob = null; cloudAt = now(); pushProfile(); });
}
/* ربط برمز موجود: تقدم هذا الجهاز ينجمع مع تقدم الرمز */
function cloudLink(code) {
  code = Cloud ? Cloud.cleanCode(code) : '';
  if (!Cloud || cloudJob || cloudOn()) return;
  if (!Cloud.CODE_RE.test(code)) { UI.toast(say('cloudBadCode'), 'bad'); return; }
  const old = prof.sync;
  prof.sync = old && old.code === code ? Object.assign({}, old) : { code, base: null, seq: 0 };      /* نفس رمزي السابق: أكمل من آخر مزامنة، ما ينجمع تقدمي مرتين */
  delete prof.sync.off;
  cloudSave();
  cloudSync().then(ok => {
    if (ok) { UI.toast(say('cloudLinked'), 'good'); return; }
    const why = cloudState;
    if (old) prof.sync = old; else delete prof.sync;
    cloudSave(); cloudState = ''; pushProfile();
    UI.toast(say(why === 'gone' ? 'cloudNoCode' : why === 'rate' ? 'cloudRate' : 'cloudOffline'), 'bad');
  });
}
function cloudOff() {
  if (!cloudOn() || cloudJob) return;
  clearTimeout(cloudTimer);
  prof.sync.off = true; delete prof.acct; cloudSave(); cloudState = ''; pushProfile();
  UI.toast(say('cloudOffDone'), 'info');
}

/* ------------------------------------------------------------------ الحفظ والقائمة */
function saveRun() {
  if (!sim || solo || !sess || !sess.code) return;
  if (race) { prof.run = { code: sess.code, at: Date.now(), rid: race.id }; save(); return; }       /* بالسباق نحفظ رقم الغرفة بس، عشان «ارجع للغرفة» لو انعادت الصفحة */
  prof.run = { code: sess.code, run: sim.run, wave: sim.wave, me: sim.exportMe(), at: Date.now() };
  save();
}
let statsDone = -1;
function endRunStats() {
  if (!sim || statsDone === sim.run * 1000 + visit) return null;
  statsDone = sim.run * 1000 + visit;
  const s = sim.summary();
  prof.stats.runs++; prof.stats.kills += s.kills; prof.stats.gold += s.gold;
  if (sim.me) prof.ach.revives += sim.me.revives | 0;
  let dBest = false;
  if (s.daily && dailyDay === dayKey()) {       /* اللي عدّى منتصف الليل وهو يلعب: رقمه يروح لقائمة أمس بس */
    const d = dailyToday(); d.tries++;
    if (s.wave > d.best) { d.best = s.wave; dBest = d.tries > 1; }
    if (d.last !== d.day) { d.streak = d.last === prevDay(d.day) ? (d.streak | 0) + 1 : 1; d.last = d.day; d.top = Math.max(d.top | 0, d.streak); }
  }
  const di = s.diff | 0, isBest = s.wave > (prof.best.byDiff[di] | 0);       /* الرقم الجديد يُحسب لكل صعوبة لحالها */
  if (isBest) prof.best.byDiff[di] = s.wave;
  if (s.wave > prof.best.wave) prof.best.wave = s.wave;
  if (s.wave > (prof.best.byHero[s.hero] || 0)) prof.best.byHero[s.hero] = s.wave;
  const pts = s.wave < (D.rules.ptsFrom || 1) ? 0 : Math.max(0, Math.round(s.wave * (D.rules.ptsDiff[di] || 1)));      /* نقطة لكل موجة، والصعب والجحيم أكثر. اللي ما عدّى أول موجة ما ياخذ شي */
  prof.pts += pts;
  bookDirty = false; save();
  checkTitles();
  return { s, isBest, dBest, pts };
}
function isoWeek() {
  const d = new Date(), t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return y + 'w' + String(w).padStart(2, '0');
}
const dailyBoard = day => 'srd-d' + (day || dayKey());
const boardId = (kind, diff) => diff === 'd' ? dailyBoard() : 'srd-' + isoWeek() + '-' + (kind === 'team' ? 'team' : 'solo') + ((D.diffs[diff | 0] || D.diffs[0]).board || '');
async function api(path, body) {
  const r = await fetch(SERVER + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
const rows = d => (d.top || []).map(r => ({ name: r.name, wave: Math.floor((86400 - r.v) / 1000), me: !!r.me }));
function showBoard(kind, diff) {
  if (diff === 'd') kind = 'solo'; else diff = Math.max(0, Math.min(D.diffs.length - 1, diff | 0));
  UI.board({ kind, diff, rows: [], state: 'loading' });
  api('/api/scores/' + boardId(kind, diff) + '?p=' + encodeURIComponent(prof.acct || prof.pid)).then(
    d => UI.board({ kind, diff, rows: rows(d), state: 'ok' }), () => UI.board({ kind, diff, rows: [], state: 'error' }));
}
function submitScore(s, team, done) {
  const v = Math.max(10, 86400 - (Math.min(86, s.wave) * 1000 + Math.min(999, s.kills)));
  if (s.wave < 1) return;
  api('/api/scores/' + (s.daily ? dailyBoard(dailyDay) : boardId(team ? 'team' : 'solo', s.diff)), { p: prof.acct || prof.pid, name: prof.name.slice(0, 16), v }).then(d => { if (d && d.me) done(d.me.rank); }, () => {});
}
function showOver() {
  if (overShown || !sim) return;
  if (race) { raceMine(false); raceEval(); if (race && !race.done) racePush(); return; }
  overShown = true;
  const r = endRunStats(), s = r ? r.s : sim.summary(), team = !solo && s.team.length > 1;
  delete prof.run; save();
  const o = { wave: s.wave, depth: s.depth, diff: s.diff | 0, kills: s.kills, gold: s.gold, time: s.time, best: s.daily ? prof.daily.best | 0 : prof.best.byDiff[s.diff | 0] | 0, isBest: !!(r && (s.daily ? r.dBest : r.isBest)), canRestart: true, rank: null, mates: team || mate ? s.team : [], note: mate ? say('unranked') : '',
    daily: !!s.daily, streak: s.daily ? dailyInfo().streak : 0, pts: r ? r.pts : 0, ptsAll: prof.pts };
  UI.over(o); UI.screen('over');
  if (r && (s.daily ? r.dBest : r.isBest)) UI.toast(say(s.daily ? 'dailyBest' : 'best'), 'good');
  pushProfile();
  if (!mate) submitScore(s, team, rank => { if (overShown) { o.rank = rank; UI.over(o); } });      /* جولة الرفيق ما تدخل الترتيب */
}

/* ------------------------------------------------------------------ أزرار الواجهة */
function setHero(id) {
  prof.hero = id; save(); pushProfile();
  if (sess) sess.setMe({ hero: prof.hero, sk: mySkin() });
  if (sim && solo) soloRoster();
}
function onAction(a, p) {
  p = p || {};
  switch (a) {
    case 'quick':
      if (sim) return;
      quickMode = true; ensureSession().quick({ maxWave: prof.stats.runs < 2 ? 3 : 10 });
      clearTimeout(quickTimer);
      quickTimer = setTimeout(() => { if (!sim && sess && sess.state === 'connecting') { sess.leave(true); startSolo(say('offlineSolo')); } }, 7000);
      break;
    case 'host': if (!sim) { quickMode = false; ensureSession().host({ pub: false }); } break;
    case 'join': if (!sim) { quickMode = false; triedCode = String(p.code); ensureSession().join(p.code); } break;
    case 'rejoin': { const r = rejoinInfo(); if (r && !sim) { quickMode = false; triedCode = String(r.code); ensureSession().join(r.code); } break; }
    case 'solo': if (!sim) {
      const sv = soloInfo();
      if (sv && !p.sure) { UI.ask(say('soloNew', { n: sv.wave }), say('soloNewYes'), say('soloNewNo'), () => onAction('solo', { diff: p.diff, sure: 1 })); break; }
      if (sv) soloDrop();
      prof.diff = Math.max(0, Math.min(D.diffs.length - 1, (p && p.diff) | 0)); save(); startSolo('', prof.diff, prof.mate);
    } break;
    case 'soloBack': {
      if (sim || !soloLoad()) { pushProfile(); break; }
      soloHold(false, ok => {
        const c = ok && !sim ? soloLoad() : null;
        if (!c) { soloFree(); pushProfile(); if (!ok) UI.toast(say('soloBusy'), 'bad'); return; }
        if (sess) sess.leave(true);
        if (prof.hero !== c.hero) { prof.hero = c.hero; save(); }
        soloKeep = true;
        try { startSolo('', c.run.diff, c.mate ? c.mate.hero : '', c); } finally { soloKeep = false; }
      });
      break;
    }
    case 'daily': if (!sim) startDaily(); break;
    case 'mate': prof.mate = p.hero && heroOpen(p.hero) ? p.hero : ''; save(); pushProfile(); break;
    case 'diff': if (sim && !solo && !race && sim.setDiff(p && p.diff)) pushLobby(); break;
    case 'start': if (sim && !race && !raceBusy()) sim.requestStart(); break;
    case 'race': raceHost(); break;
    case 'watch': if (race && !spec) { const l = specList(); if (l.length && specStart(l[0])) UI.screen('game'); } break;
    case 'watchNext': if (spec) { const l = specList(); if (l.length > 1) specStart(l[(l.indexOf(spec.slot) + 1) % l.length]); } break;
    case 'watchOff': specStop(true); break;
    case 'leave': leaveRoom(); break;
    case 'hero':
      if (!D.heroes[p.id]) break;
      if (!heroOpen(p.id)) { pushProfile(); break; }
      setHero(p.id);
      break;
    case 'unlock': {     /* فتح بطل (skin = 0) أو شكل بالنقاط */
      const hero = D.heroes[p.hero] ? p.hero : '', n = p.skin | 0;
      if (!hero || n < 0) break;
      const key = n ? 's:' + hero + ':' + n : 'h:' + hero, cost = n ? (skinOf(hero, n) || {}).cost | 0 : D.heroes[hero].lock | 0;
      if (!cost || prof.own[key] || (n && !heroOpen(hero))) break;
      if (prof.pts < cost) { UI.toast(say('needPts'), 'bad'); break; }
      prof.pts -= cost; prof.own[key] = 1;
      if (n) { prof.skin[hero] = n; setHero(prof.hero); UI.toast(say('gotSkin', { name: skinOf(hero, n).name }), 'good'); }
      else { setHero(hero); UI.toast(say('gotHero', { name: D.heroes[hero].name }), 'good'); }
      Audio.sfx('buy');
      break;
    }
    case 'skin': {       /* اختيار شكل مفتوح (0 = الأصلي) */
      const n = p.n | 0;
      if (!D.heroes[p.hero] || !skinOpen(p.hero, n)) break;
      prof.skin[p.hero] = n; setHero(prof.hero);
      break;
    }
    case 'name':
      prof.name = String(p.name || '').trim().slice(0, 12) || prof.name; save();
      if (sess) sess.setMe({ name: prof.name });
      break;
    case 'buy': if (sim && !sim.buy(p.i)) UI.toast(say('needGold'), 'bad'); break;
    case 'potion': if (sim) sim.buyPotion(); break;
    case 'event': if (sim) sim.takeEvent(); break;
    case 'reroll': if (sim && !sim.reroll()) UI.toast(say('needGold'), 'bad'); break;
    case 'ready': if (sim) sim.setReady(p.on !== false); break;
    case 'again': if (race) { if (race.over) raceExit(); } else if (sim && sim.daily) startDaily(); else if (sim) sim.requestRestart(); break;
    case 'pause': if (sim && solo) paused = true; break;
    case 'resume': paused = false; break;
    case 'opt':
      prof.opts[p.k] = !!p.v; save(); applyAudio(); pushProfile();
      break;
    case 'title':       /* ضغطة على لقب مفتوح تختاره، وضغطة ثانية عليه تشيله */
      if (!prof.titles[p.id] || !D.titleNo(p.id)) break;
      prof.title = prof.title === p.id ? '' : p.id; save(); pushProfile();
      if (sess) sess.setMe({ tt: D.titleNo(prof.title) });
      break;
    case 'quests': pushProfile(); UI.quests(); break;
    case 'tutAgain': prof.tips = Object.assign({}, prof.tips, { tutAgain: 1 }); save(); UI.toast(say('tutNext'), 'info'); break;
    case 'tip': if (p.k) { prof.tips = Object.assign({}, prof.tips, { [String(p.k).slice(0, 12)]: 1 }); save(); } break;
    case 'cloudNew': if (!cloudOn()) cloudNew(); break;
    case 'cloudLink': cloudLink(p.code); break;
    case 'cloudOff': cloudOff(); break;
    case 'cloudSync': if (!inRun()) cloudSync(); break;
    case 'emote': if (sim) sim.emote(p.i | 0); break;
    case 'share': share(); break;
    case 'board': showBoard(p.kind === 'team' ? 'team' : 'solo', p.diff); break;
  }
}
function share() {
  if (!sess || !sess.code) return;
  const url = location.origin + location.pathname + '?room=' + sess.code + (SRD.L && SRD.L.en ? '&lang=en' : ''), text = say('shareText', { code: sess.code });
  if (navigator.share) navigator.share({ title: 'سراديب', text, url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => UI.toast('نسخنا الرابط', 'good'), () => {});
}

/* ------------------------------------------------------------------ الفريم */
function readInput() {
  const i = UI.input, me = sim.me;
  let aim = null, aimDist = null;
  if (i.ptr) {
    const w = Render.screenToWorld(i.ptr.x, i.ptr.y), dx = w.x - me.x, dy = w.y - me.y;
    aim = Math.atan2(dy, dx); aimDist = Math.min(140, Math.sqrt(dx * dx + dy * dy));
  } else if (i.aimX || i.aimY) { aim = Math.atan2(i.aimY, i.aimX); aimDist = i.aimLen ? i.aimLen * 140 : null; }
  return { mx: i.mx, my: i.my, aim, aimDist, aimAuto: !!prof.opts.autoAim && aim === null, fire: !!i.fire, autoFire: !!prof.opts.autoFire, special: !!i.special };
}
const iso = s => (s && SRD.L && SRD.L.en ? '\u2068' + String(s).replace(/[\u2066-\u2069]/g, '') + '\u2069' : s || '');          /* اسم لاعب داخل تنبيه: النسخة الإنجليزية ما تترجمه */
function mateName(slot) { const p = sim && sim.players[slot]; return p ? iso(p.name) : ''; }
function onFx(list) {
  for (const f of list) {
    switch (f.type) {
      case 'wave':
        if (f.boss) { const b = D.monsters[D.bossIds[((f.n / 5 - 1) | 0) % D.bossIds.length]], gr = f.n % D.rules.greatEvery === 0; UI.banner(say(gr ? 'great' : 'boss'), say('bossSub', { name: b ? (gr && b.gname) || b.name : '' }), 'boss'); buzz(gr ? 320 : 180); }
        else UI.banner(say('wave', { n: f.n }), say('waveSub'), 'wave');
        break;
      case 'clear': UI.banner(say(solo || race ? 'clearSolo' : 'clear', { n: f.n }), '', 'good'); break;
      case 'descend': { const th = D.themes[(f.depth - 1) % D.themes.length]; UI.banner(say('floor', { n: f.depth }), th ? th.name : '', 'floor'); break; }
      case 'hurt': if (f.slot === sim.mySlot) buzz(25, 220); break;
      case 'down':
        if (f.slot === sim.mySlot) { buzz([90, 60, 90]); saveRun(); if (!solo && sim.players.some(q => q && q.slot !== sim.mySlot && q.conn && !q.down && !q.afk)) UI.toast(say('down'), 'bad'); }
        else if (!sim.me.down) UI.toast(say('mateDown', { name: mateName(f.slot) }), 'bad');
        break;
      case 'revive':
        if (f.slot === sim.mySlot) UI.toast(say(f.soul ? 'soul' : 'revived'), 'good');
        else if (sim.phase !== 'intro' && sim.phase !== 'lobby' && sim.phase !== 'over') UI.toast(say('mateUp', { name: mateName(f.slot) }), 'good');   /* جولة جديدة مو «قام» */
        break;
      case 'join': {
        const r = sess && sess.roster.find(q => q.slot === f.slot), tn = r ? D.titleName(r.tt) : '', name = f.name || mateName(f.slot);
        UI.toast(tn ? say('joinedT', { name: iso(name), title: tn }) : say('joined', { name: iso(name) }), 'info'); break;
      }
      case 'leave': UI.toast(say('left', { name: iso(f.name) }), 'info'); break;
      case 'back': UI.toast(say('back', { name: f.name ? iso(f.name) : mateName(f.slot) }), 'info'); break;
      case 'seen': {
        const m = D.monsters[f.mtype]; if (m && !m.boss && sim.wave > 1) UI.toast(say('seen', { name: m.name }), 'info');
        if (D.tips[f.mtype] && !(f.mtype in prof.book)) { prof.book[f.mtype] = 0; bookDirty = true; checkTitles(); }
        break;
      }
      case 'bossphase': { const m = D.monsters[f.id]; if (!m) break;
        if (f.k === 1) { UI.toast(say('greatShield'), 'bad'); buzz(120); }
        else if (f.k === 3) UI.toast(say('greatBreak'), 'good');
        else if (f.k === 2) { UI.banner(say('greatRise'), say('bossSub', { name: m.gname || m.name }), 'boss'); buzz(320); }
        else UI.toast(say('bossPhase', { name: m.name }), 'bad');
        break; }
      case 'champ': {
        const k = sim.run * 1000 + sim.wave; if (k === champAt) break; champAt = k;
        const m = D.monsters[f.mtype], c = D.champs[f.kind] || D.champs[0];
        UI.toast(say(solo || race ? 'champSolo' : 'champ', { kind: c.name, name: m ? m.name : '' }), 'bad'); buzz(60);
        break;
      }
      case 'kill':
        if (f.mine) { questHit('kills', 1); questHit('type', 1, f.mtype); }
        if (f.boss) questHit('boss', 1);          /* الزعيم والنخبة تنحسب لكل اللي بالغرفة */
        if (f.champ) questHit('champ', 1);
        if (f.mine && D.tips[f.mtype]) {
          prof.book[f.mtype] = (prof.book[f.mtype] | 0) + 1; bookDirty = true;
          if (f.boss) prof.ach.boss++;
          if (f.champ) prof.ach.champ++;
          if (f.boss || f.champ) checkTitles();
        }
        if (f.champ) UI.toast(say('champDead'), 'good'); else if (f.boss) { const m = D.monsters[f.mtype]; UI.toast(say('bossDead', { name: m ? m.name : '' }), 'good'); } break;
      case 'combo': { const k = D.combos.find(c => c.id === f.id); if (k) { UI.toast(say('combo', { name: k.name, desc: k.desc }), 'good'); buzz(40); prof.ach.combos[k.id] = 1; bookDirty = true; checkTitles(); } break; }
      case 'catchup': UI.toast(say('catchUp', { n: f.v }), 'good'); break;
      case 'restored': UI.toast(say('restored'), 'good'); break;
    }
  }
}
function phaseChange(ph) {
  if (sim.me && sim.me.falcon && !prof.ach.falcon) { prof.ach.falcon = 1; bookDirty = true; checkTitles(); }
  questRun();
  if (bookDirty) { bookDirty = false; save(); }
  if (solo && ph === 'intro') soloMark(true);
  if (solo && ph === 'over' && soloOwn && !sim.daily) soloDrop();
  if (ph === 'over') showOver();
  else {
    if (prevPhase === 'over' || overShown) { overShown = false; statsDone = -1; }
    UI.screen(ph === 'lobby' && sess && !sess.pub && !solo && !race ? 'lobby' : 'game');
  }
  if (ph === 'lobby') pushLobby();
}
const hud = { mates: [] };
function pushHud() {
  const wh = specOn(), S = wh ? spec.sim : sim;          /* وأنا أتفرج: الشريط يعرض جولة اللي أتفرج عليه */
  const me = wh || sim.me, th = D.themes[(S.depth - 1) % D.themes.length], b = S.boss;
  hud.slot = wh ? spec.slot : sim.mySlot; hud.hp = me.hp; hud.maxHp = me.maxHp; hud.gold = me.gold; hud.wave = Math.max(1, S.wave); hud.depth = S.depth;
  hud.floorName = th ? th.name : ''; hud.left = S.left; hud.bossIn = S.bossIn; hud.phase = S.phase;
  hud.watch = spec ? { name: spec.name, ready: !!wh, shop: !!wh && S.phase === 'shop', more: specList().length > 1 } : null;
  hud.spCd = me.stats.spCd > 0 ? me.spT / me.stats.spCd : 0; hud.spName = D.heroes[me.hero].sp.name;
  hud.down = !spec && me.down; hud.reviveP = me.reviveP;
  hud.boss = b ? { name: (b.great && D.monsters[b.type].gname) || D.monsters[b.type].name, hp: b.hp, maxHp: b.maxHp, great: !!b.great, shield: !!b.shield, life2: !!b.life2 } : null;
  hud.mates.length = 0; hud.race = !!race; hud.solo = solo;
  if (race) {            /* بالسباق: خصومك، كل واحد بموجته وصحته */
    for (const q of raceRows().sort((x, y) => x.slot - y.slot)) if (!q.me && !(spec && q.slot === spec.slot)) hud.mates.push({ slot: q.slot, name: q.name, hp: q.o ? 0 : q.hp, maxHp: 100, down: !!q.o && !q.out, conn: !q.out, tag: say(q.o ? 'raceTagOut' : 'raceTag', { n: q.w }) });
  } else for (const p of sim.players) if (p && !p.me) hud.mates.push(p);
  if (spec) { hud.firstRun = false; hud.coach = null; hud.net = 'ok'; UI.hud(hud); return; }
  hud.net = solo || !sess ? 'ok' : sess.state === 'reconnecting' ? 'reconnecting' : !race && sess.hostAge() > 1.5 ? 'lag' : 'ok';
  hud.firstRun = firstRun && sim.wave <= 1; hud.coach = coachHud();
  UI.hud(hud);
}
function pushShop() {
  const sh = sim.shop, me = sim.me;
  if (!sh.open) { if (prevShop) { UI.shop({ open: false }); shopSig = ''; } return; }
  let total = 0, rdy = 0;
  for (const p of sim.players) if (p && p.conn && !p.afk) { total++; if (p.ready) rdy++; }
  const timed = sim.phase === 'shop' && sim.phaseEnd > 0, tl = timed ? Math.ceil(sim.phaseLeft) : -1;
  let sig = me.gold + '|' + sh.rerollPrice + '|' + sh.potionPrice + '|' + sh.ready + '|' + rdy + '/' + total + '|' + tl + '|' + Math.ceil(me.hp);
  for (const c of sh.cards) sig += '|' + c.id + c.rarity + c.price + (c.sold ? 's' : '');
  const ev = sh.event;
  sig += '|' + (sh.free ? 'F' : '') + (ev ? ev.kind + (ev.done ? 1 : 0) : '');
  if (sig === shopSig) return;
  shopSig = sig;
  const ups = sim.upgrades(), has = id => (ups[id] || 0) > 0;
  /* تلميح التركيبة على الكرت: يكمّلها الحين، أو وش يتركب معه */
  const tagOf = id => {
    if (has(id)) return null;
    let pair = null;
    for (const k of D.combos) {
      const other = k.a === id ? k.b : k.b === id ? k.a : null;
      if (!other) continue;
      if (has(other)) return { done: true, text: say('comboDone', { name: k.name }) };
      if (!pair) pair = { done: false, text: say('comboPair', { name: D.upgrades[other].name }) };
    }
    return pair;
  };
  const evDef = ev ? D.events[ev.kind] : null;
  UI.shop({ open: true, gold: me.gold, rerollPrice: sh.rerollPrice, potionPrice: sh.potionPrice,
    event: ev ? { kind: ev.kind, name: evDef.name, desc: evDef.desc.split('{g}').join(String(ev.g)).split('{hp}').join(String(ev.hp)), ask: !!evDef.ask, done: !!ev.done } : null,
    cards: sh.cards.map(c => { const u = D.upgrades[c.id], free = sh.free && !c.sold; return { id: c.id, rarity: c.rarity, price: free ? 0 : c.price, free, sold: c.sold, name: u.name, desc: u.desc(c.rarity, me.hero), icon: u.icon, afford: free || c.price <= me.gold, tag: c.sold ? null : tagOf(c.id) }; }),
    timeLeft: timed ? sim.phaseLeft : null, ready: sh.ready, readyCount: rdy, total,
    hint: coach && sim.wave <= 1 && !sh.ready ? say(sh.cards.some(c => c.sold) || !sh.cards.some(c => !c.sold && (sh.free || c.price <= me.gold)) ? 'coReady' : 'coBuy') : sh.ready && total > 1 ? say('shopWait') : '' });
}
function frame(hidden) {
  const t = now();
  let dt = t - last;
  last = t;
  if (sess) { const rs = roomSim(); sess.canHost = !rs || solo || rs.role !== 'guest' || rs.ready; sess.tick(); }
  if (!sim) return;
  if (sim.role === 'guest') sim.setClock(sess.hostNow());
  const room = race ? race.room : null, held = !!(race && race.frozen);         /* held: حسمت السباق وأنا واقف، فجولتي توقف مكانها */
  if (room && room.role === 'guest') room.setClock(sess.hostNow());
  if (paused && solo) { if (!hidden && sim.ready) Render.draw(sim, 1, { shake: false, paused: true }); return; }
  if (!held) sim.setInput(readInput());
  acc += dt;
  if (acc > 0.25) {
    if (race && hidden && !held) acc = Math.min(acc, 2);          /* سباق والصفحة مخفية: الجولة تمشي بوقتها (السباق ما فيه توقيف) */
    else { if (sim.role !== 'guest' && !held) sim.skip(acc - DT); if (room) room.skip(acc - DT); acc = DT; }
  }
  while (acc >= DT) {
    if (!held) sim.step(DT);
    acc -= DT;
    if (room) { room.step(DT); if (room.netOut) { sess.send(room.netOut); room.netOut = null; } room.fx.length = 0; }
    if (sim.netOut) { if (mate) mate.fromHost(sim.netOut); else if (race) sess.send(Object.assign({ rc: 'v', id: race.id }, sim.netOut)); else if (sess && !solo) sess.send(sim.netOut); sim.netOut = null; }
    if (mate) mate.step(DT);
    if (spec) specStep();
  }
  if (coach) coachTick(Math.min(0.25, dt));
  const fx = sim.fx.splice(0);
  if (fx.length) { onFx(fx); if (!spec) { Render.fx(fx); Audio.fx(fx, sim.me); } }
  if (race) raceTick(t);
  if (spec) specTick(t);
  if (spec) { const f2 = spec.sim.fx.splice(0), h = specOn(); if (h && f2.length) { Render.fx(f2); Audio.fx(f2, h); } }
  if (!sim) return;
  if (lobBusy !== raceBusy()) pushLobby();
  if (sim.ready) {
    if (sim.phase !== prevPhase) { phaseChange(sim.phase); prevPhase = sim.phase; }
    if (prevShop && !sim.shop.open) saveRun();
    if (!hidden) Render.draw(specOn() ? spec.view : sim, acc / DT, { shake: !!prof.opts.shake, paused: false });
    pushHud(); pushShop();
    prevShop = sim.shop.open;
    if (solo && soloOwn && Math.abs(t - soloAt) > (sim.phase === 'wave' ? 3 : 1)) { soloAt = t; soloMark(false); }
  }
  if (sess && !solo && !race && sim.diff !== lobDiff) {          /* صاحب الغرفة غيّر الصعوبة */
    const mine = sess.isHost; pushLobby();
    if (!mine) UI.toast(say('diffSet', { name: D.diffs[sim.diff].name }), 'info');
  }
  if (sess && !solo && !race && sess.isHost) { const k = sim.wave + sim.phase; if (k !== lastAd) { lastAd = k; sess.setAd({ wave: sim.wave, phase: sim.phase }); } }
  /* غياب: تنبيه، وبالغرف العامة نطلّعه بعد دقيقة ونص */
  const me = sim.me;
  if (me.afk && !afkWarned) { afkWarned = true; UI.toast(say('afk'), 'bad'); } else if (!me.afk) afkWarned = false;
  if (me.afkT > 90 && sess && sess.pub && !solo) { leaveRoom(); UI.toast(say('afkKick'), 'bad'); }
}
function raf() { if (!document.hidden) { try { frame(false); } catch (e) { console.error(e); } } requestAnimationFrame(raf); }

/* ------------------------------------------------------------------ الإقلاع */
function boot() {
  UI.init({ onAction });
  applyAudio(); pushProfile(); UI.screen('menu');
  checkTitles();          /* لاعب قديم: ألقابه اللي استحقها قبل تنفتح له من أول مرة */
  const cv = document.getElementById('cv');
  Render.init(cv); Render.resize();
  addEventListener('resize', () => Render.resize());
  addEventListener('orientationchange', () => setTimeout(() => Render.resize(), 200));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (sim && solo && sim.phase !== 'over') { paused = true; UI.paused(true); }
      else if (sim && sess && sess.isHost && roomSim().phase !== 'lobby') sess.handover();   /* بغرفة الانتظار صاحبها يبقى صاحبها (يطلع يرسل الرقم ويرجع) */
      saveRun(); soloMark(false);
    } else { last = now(); if (cloudOn() && !sim && now() - cloudAt > 60) cloudSync(); }      /* رجعت للعبة: آخذ اللي لعبته بجهازي الثاني */
  });
  addEventListener('pagehide', () => {
    saveRun(); soloMark(false);
    if (race && !race.over) { raceQuit(); endRunStats(); }          /* قفل الصفحة أو أعادها بنص السباق: جولته تنحسب والباقين ما ينتظرونه */
    if (sess && sess.state === 'in') sess.leave(true);
  });
  /* الصفحة رجعت من ذاكرة المتصفح بعد ما طلعنا من الغرفة: نبدأ نظيف */
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  setInterval(() => { if (document.hidden) { try { frame(true); } catch (e) { console.error(e); } } }, 250);
  requestAnimationFrame(raf);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && !qs.has('nosw')) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  const room = (qs.get('room') || '').replace(/\D/g, '');
  if (room.length === 5) onAction('join', { code: room }); else iosTipSoon();
  cloudSoon(800);
}
SRD.Main = { get sim() { return sim; }, get sess() { return sess; }, get mate() { return mate; }, get race() { return race; }, get spec() { return spec; }, get cloudState() { return cloudState; }, prof, onAction };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
