'use strict';
/* سراديب: تقدمك على أكثر من جهاز (المنطق بس، بدون شبكة ولا واجهة).
   السيرفر يحفظ نسخة وحدة من التقدم برمز. كل جهاز يتذكر آخر نسخة شافها (الأساس)، ولما يزامن:
   - العدادات (النقاط، الجولات، القتل، الذهب، كتاب الوحوش): نسخة السيرفر + اللي زاد عندي من الأساس
     (والنقاط ممكن تنقص لو صرفت)، فلعب الجهازين ينجمع وما ينحسب شي مرتين.
   - الأرقام القياسية: الأكبر. المفتوح (أبطال، أشكال، ألقاب): الاثنين مع بعض.
   - الاختيارات (الاسم، البطل، الشكل، اللقب): اللي غيّرها آخر واحد. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const num = x => Math.max(0, Math.floor(+x) || 0);
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const sorted = (o, f) => { const r = {}; for (const k of Object.keys(obj(o)).sort()) { if (k.length > 40) continue; const v = f(o[k]); if (v) r[k] = v; } return r; };
const nums = o => sorted(o, num), flags = o => sorted(o, v => (v ? 1 : 0));

/* من ملف اللاعب (أو من نسخة السيرفر) لشكل واحد مرتب: هذا اللي ينتقل بين الأجهزة */
function pack(p) {
  p = obj(p); const st = obj(p.stats), ach = obj(p.ach), best = obj(p.best), d = obj(p.daily), pref = p.pref ? obj(p.pref) : p;
  return {
    v: 1,
    pts: num(p.pts), own: flags(p.own), titles: flags(p.titles),
    stats: { runs: num(st.runs), kills: num(st.kills), gold: num(st.gold) },
    book: nums(p.book),
    ach: { boss: num(ach.boss), champ: num(ach.champ), revives: num(ach.revives), falcon: ach.falcon ? 1 : 0, combos: flags(ach.combos) },
    best: { wave: num(best.wave), byHero: nums(best.byHero), byDiff: (Array.isArray(best.byDiff) ? best.byDiff : []).slice(0, 8).map(num) },
    daily: { day: str(d.day, 8), best: num(d.best), tries: num(d.tries), streak: num(d.streak), last: str(d.last, 8), top: num(d.top) },
    quests: qz(p),
    pref: { name: str(pref.name, 12), hero: str(pref.hero, 20), title: str(pref.title, 30), mate: str(pref.mate, 20), diff: num(pref.diff), skin: nums(pref.skin) },
  };
}
/* مهام اليوم: اليوم + تقدم كل مهمة + اللي خلصت (وقيمتها نقاط جائزتها) */
function qz(x) { const q = obj(obj(x).quests); return { day: str(q.day, 8), p: nums(q.p), d: nums(q.d) }; }
const zero = () => pack({});

/* L = عندي الحين، B = آخر نسخة زامنتها (null أول مرة)، S = نسخة السيرفر. كلها بشكل pack */
function merge(L, B, S) {
  const first = !B; B = B || zero();
  const add = (l, b, s) => Math.max(0, num(s) + num(l) - num(b));
  const addMap = (l, b, s) => { const r = {}; for (const k of Object.keys(Object.assign({}, s, l)).sort()) { const v = add(l[k], b[k], s[k]); if (v) r[k] = v; } return r; };
  const maxMap = (l, s) => { const r = {}; for (const k of Object.keys(Object.assign({}, s, l)).sort()) r[k] = Math.max(num(l[k]), num(s[k])); return r; };
  const or = (l, s) => flags(Object.assign({}, s, l));
  const byDiff = []; for (let i = 0; i < Math.max(L.best.byDiff.length, S.best.byDiff.length); i++) byDiff.push(Math.max(num(L.best.byDiff[i]), num(S.best.byDiff[i])));
  /* تحدي اليوم: اليوم الأحدث يغلب، ونفس اليوم ناخذ الأحسن. والسلسلة من اللي لعب آخر */
  const dl = L.daily, ds = S.daily, daily = { day: '', best: 0, tries: 0, streak: 0, last: '', top: Math.max(dl.top, ds.top) };
  if (dl.day === ds.day) { daily.day = dl.day; daily.best = Math.max(dl.best, ds.best); daily.tries = Math.max(dl.tries, ds.tries); }
  else { const n = dl.day > ds.day ? dl : ds; daily.day = n.day; daily.best = n.best; daily.tries = n.tries; }
  if (dl.last === ds.last) { daily.last = dl.last; daily.streak = Math.max(dl.streak, ds.streak); }
  else { const n = dl.last > ds.last ? dl : ds; daily.last = n.last; daily.streak = n.streak; }
  /* المهام: اليوم الأحدث يغلب، ونفس اليوم ناخذ الأبعد. واللي خلصها الجهازين كل واحد لحاله أخذ جائزتها مرتين، فنرجّع وحدة */
  const ql = qz(L), qs = qz(S), qb = qz(B); let quests, back = 0;
  if (ql.day === qs.day) { quests = { day: ql.day, p: maxMap(ql.p, qs.p), d: maxMap(ql.d, qs.d) }; for (const k of Object.keys(ql.d)) if (qs.d[k] && !(qb.day === ql.day && qb.d[k])) back += Math.min(ql.d[k], qs.d[k]); }
  else quests = JSON.parse(JSON.stringify(ql.day > qs.day ? ql : qs));
  const mine = !first && JSON.stringify(L.pref) !== JSON.stringify(B.pref);      /* غيّرت اختياراتي من آخر مزامنة؟ وأول ربط ناخذ اختيارات الحساب */
  return {
    v: 1,
    pts: Math.max(0, add(L.pts, B.pts, S.pts) - back), own: or(L.own, S.own), titles: or(L.titles, S.titles),
    stats: { runs: add(L.stats.runs, B.stats.runs, S.stats.runs), kills: add(L.stats.kills, B.stats.kills, S.stats.kills), gold: add(L.stats.gold, B.stats.gold, S.stats.gold) },
    book: addMap(L.book, B.book, S.book),
    ach: { boss: add(L.ach.boss, B.ach.boss, S.ach.boss), champ: add(L.ach.champ, B.ach.champ, S.ach.champ), revives: add(L.ach.revives, B.ach.revives, S.ach.revives),
      falcon: L.ach.falcon || S.ach.falcon ? 1 : 0, combos: or(L.ach.combos, S.ach.combos) },
    best: { wave: Math.max(L.best.wave, S.best.wave), byHero: maxMap(L.best.byHero, S.best.byHero), byDiff },
    daily,
    quests,
    pref: JSON.parse(JSON.stringify(mine ? L.pref : S.pref)),
  };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* نكتب النسخة المدموجة بملف اللاعب (اللي ما ينتقل، مثل الإعدادات ورقم الجهاز، يبقى مثل ما هو) */
function apply(p, m) {
  p.pts = m.pts; p.own = Object.assign({}, m.own); p.titles = Object.assign({}, m.titles);
  p.stats = Object.assign({}, p.stats, m.stats); p.book = Object.assign({}, m.book);
  p.ach = Object.assign({}, p.ach, m.ach, { combos: Object.assign({}, m.ach.combos) });
  p.best = Object.assign({}, p.best, { wave: m.best.wave, byHero: Object.assign({}, m.best.byHero), byDiff: m.best.byDiff.slice() });
  p.daily = Object.assign({}, p.daily, m.daily);
  { const q = qz(m); p.quests = { day: q.day, p: q.p, d: q.d }; }
  if (m.pref.name) p.name = m.pref.name;
  p.hero = m.pref.hero; p.title = m.pref.title; p.mate = m.pref.mate; p.diff = m.pref.diff; p.skin = Object.assign({}, m.pref.skin);
  return p;
}

/* الرمز: عشر خانات بدون الحروف والأرقام اللي تتلخبط (O 0 I 1). ينكتب بأي شكل وننظفه */
const CODE_RE = /^[A-HJ-NP-Z2-9]{10}$/;
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const showCode = c => (c ? c.slice(0, 5) + '-' + c.slice(5) : '');

SRD.Cloud = { pack, merge, apply, same, zero, cleanCode, showCode, CODE_RE };
})();
