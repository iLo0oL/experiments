'use strict';
/* سراديب: الربط. يشغّل الحلقة الرئيسية ويوصل الغرف ⇄ المحاكاة ⇄ الرسم والواجهة والصوت،
   ويحفظ ملف اللاعب، ويرسل أعمق موجة لقائمة أبطال الأسبوع. */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const { Data: D, Sim, Session, Net, UI, Mate } = SRD;
const Audio = SRD.Audio || { fx() {}, music() {}, set() {}, sfx() {}, unlock() {} };
const Render = SRD.Render || { init() {}, resize() {}, draw() {}, fx() {}, worldToScreen: (x, y) => ({ x, y }), screenToWorld: (x, y) => ({ x, y }) };
const DT = Sim.DT, KEY = 'saradeeb.v1', SERVER = 'https://experiments-production-0455.up.railway.app';
const say = D.say, now = () => performance.now() / 1000;
const qs = new URLSearchParams(location.search);

/* ------------------------------------------------------------------ ملف اللاعب */
const touchDev = (() => { try { return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches; } catch (e) { return false; } })();
const rid = n => { let s = ''; while (s.length < n) s += Math.floor(Math.random() * 36).toString(36); return s; };
function loadProfile() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* أول مرة */ }
  if (!p || typeof p !== 'object') p = {};
  if (!/^[a-z0-9]{6,24}$/.test(p.pid || '')) p.pid = rid(12);
  if (typeof p.name !== 'string' || !p.name.trim()) p.name = 'بطل' + Math.floor(10 + Math.random() * 90);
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
const prof = loadProfile();
function save() { try { localStorage.setItem(KEY, JSON.stringify(prof)); } catch (e) { /* خاص/ممتلي */ } }
const heroOpen = id => !!D.heroes[id] && (!D.heroes[id].lock || !!prof.own['h:' + id]);
const skinOf = (id, n) => (D.skins && D.skins[id] && D.skins[id][n - 1]) || null;
const skinOpen = (id, n) => n === 0 || !!(skinOf(id, n) && prof.own['s:' + id + ':' + n]);
const mySkin = () => { const n = prof.skin[prof.hero] | 0; return n > 0 && skinOpen(prof.hero, n) ? n : 0; };
const meRow = () => ({ slot: 0, name: prof.name, hero: prof.hero, sk: mySkin(), conn: true });
let triedCode = '';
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
function titleVal(t) { let v = 0; try { v = Math.floor(+t.get(prof)) || 0; } catch (e) { v = 0; } return v; }
const titleRows = () => D.titles.map(t => ({ id: t.id, name: t.name, desc: t.desc, need: t.need, have: Math.min(t.need, titleVal(t)), open: !!prof.titles[t.id] }));
function pushProfile() {
  UI.profile({ name: prof.name, hero: prof.hero, opts: prof.opts, best: prof.best, stats: prof.stats, diff: prof.diff, rejoin: sim ? null : rejoinInfo(),
    book: prof.book, titles: titleRows(), title: prof.title, daily: dailyInfo(), pts: prof.pts, own: prof.own, skin: prof.skin, mate: prof.mate });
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

function destroySim() { sim = null; solo = false; mate = null; paused = false; visit = -1; prevPhase = ''; prevShop = false; overShown = false; UI.paused(false); UI.shop({ open: false }); }
function toMenu(toastText, kind) {
  destroySim(); UI.screen('menu'); pushProfile();
  if (toastText) UI.toast(toastText, kind || 'bad');
}
function newSim(o) {
  sim = Sim.create(Object.assign({ seed: (Math.random() * 4294967295) >>> 0, name: prof.name, hero: prof.hero }, o));
  prevPhase = ''; prevShop = false; prevWave = 0; shopSig = ''; overShown = false; afkWarned = false; acc = 0; last = now();
  firstRun = prof.stats.runs === 0; lobDiff = sim.diff; champAt = -1;
  statsDone = -1;         /* محاكاة جديدة = جولة جديدة تنحسب (كانت الجولة الثانية «لحالك» بعد الرجوع للقائمة ما تنحسب) */
  D.ctxHero = prof.hero;
}
/* لحالك، أو مع رفيق آلي (mateHero): وقتها محاكاتك تصير «صاحب غرفة» والرفيق ضيف على نفس الجهاز */
function soloRoster() { if (mate) mate.roster(meRow()); else sim.setRoster([meRow()]); }
function startSolo(toastText, diff, mateHero) {
  if (sess) sess.leave(true);
  destroySim();
  solo = true;
  const mh = Mate && mateHero && heroOpen(mateHero) ? mateHero : '';
  newSim({ mySlot: 0, role: mh ? 'host' : 'solo', diff: diff | 0 });
  if (mh) mate = Mate.create({ host: sim, hero: mh, name: say('mateName'), me: meRow() });
  soloRoster();
  sim.requestStart();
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
    me: { pid: prof.pid, name: prof.name, hero: prof.hero, tt: D.titleNo(prof.title), sk: mySkin() }, clock: () => (sim && !solo ? sim.T : 0) });
  sess.onstate = onState; sess.onroster = onRoster; sess.onhost = onHost;
  sess.onmsg = (from, pkt, fromHost) => { if (sim && !solo) sim.onNet(from, pkt, fromHost); };
  return sess;
}
function connectingText(s) { return s === 'searching' ? 'ندوّر لك غرفة…' : s === 'joining' ? 'ندخّلك الغرفة…' : 'نتصل…'; }
function onState(s, why) {
  if (s === 'connecting' || s === 'searching' || s === 'joining') {
    if (!sim) { UI.screen('connecting'); UI.connecting({ text: connectingText(s) }); }
    return;
  }
  if (s === 'in') {
    clearTimeout(quickTimer);
    if (sess.visit !== visit) {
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
    toMenu(say(why === 'notfound' ? 'notfound' : why === 'full' ? 'full' : why === 'ver' ? 'ver' : why === 'offline' ? 'timeout' : 'timeout'));
  }
}
function onRoster(r) {
  if (!sim || solo) return;
  sim.setRoster(r);
  pushLobby();
}
function onHost(h) {
  if (!sim || solo) return;
  sim.setRole(h.me ? 'host' : 'guest');
  if (h.prev >= 0 && h.slot >= 0 && now() - hostToastAt > 2) {
    hostToastAt = now();
    const p = sim.players[h.slot];
    UI.toast(h.me ? say('hostMe') : say('hostOther', { name: p ? p.name : '' }), 'info');
  }
  pushLobby();
}
let lobDiff = 0, champAt = -1;
function pushLobby() {
  if (!sim || !sess || solo) return;
  lobDiff = sim.diff;
  UI.lobby({ code: sess.code, pub: sess.pub, roster: sess.roster, mySlot: sess.slot, isHost: sess.isHost, canStart: sess.isHost, diff: sim.diff });
}
function leaveRoom() {
  clearTimeout(quickTimer);
  if (sim && sim.phase !== 'over' && sim.phase !== 'lobby') endRunStats();
  if (sim) { delete prof.run; save(); }       /* إلغاء من شاشة الاتصال ما يمسح الجولة المحفوظة */
  if (sess) sess.leave(true);
  toMenu();
}

/* ------------------------------------------------------------------ الحفظ والقائمة */
function saveRun() {
  if (!sim || solo || !sess || !sess.code) return;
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
  const pts = Math.max(0, Math.round(s.wave * (D.rules.ptsDiff[di] || 1)));      /* نقطة لكل موجة، والصعب والجحيم أكثر */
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
  api('/api/scores/' + boardId(kind, diff) + '?p=' + encodeURIComponent(prof.pid)).then(
    d => UI.board({ kind, diff, rows: rows(d), state: 'ok' }), () => UI.board({ kind, diff, rows: [], state: 'error' }));
}
function submitScore(s, team, done) {
  const v = Math.max(10, 86400 - (Math.min(86, s.wave) * 1000 + Math.min(999, s.kills)));
  if (s.wave < 1) return;
  api('/api/scores/' + (s.daily ? dailyBoard(dailyDay) : boardId(team ? 'team' : 'solo', s.diff)), { p: prof.pid, name: prof.name.slice(0, 16), v }).then(d => { if (d && d.me) done(d.me.rank); }, () => {});
}
function showOver() {
  if (overShown || !sim) return;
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
    case 'solo': if (!sim) { prof.diff = Math.max(0, Math.min(D.diffs.length - 1, (p && p.diff) | 0)); save(); startSolo('', prof.diff, prof.mate); } break;
    case 'daily': if (!sim) startDaily(); break;
    case 'mate': prof.mate = p.hero && heroOpen(p.hero) ? p.hero : ''; save(); pushProfile(); break;
    case 'diff': if (sim && !solo && sim.setDiff(p && p.diff)) pushLobby(); break;
    case 'start': if (sim) sim.requestStart(); break;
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
    case 'again': if (sim && sim.daily) startDaily(); else if (sim) sim.requestRestart(); break;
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
    case 'emote': if (sim) sim.emote(p.i | 0); break;
    case 'share': share(); break;
    case 'board': showBoard(p.kind === 'team' ? 'team' : 'solo', p.diff); break;
  }
}
function share() {
  if (!sess || !sess.code) return;
  const url = location.origin + location.pathname + '?room=' + sess.code, text = say('shareText', { code: sess.code });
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
function mateName(slot) { const p = sim && sim.players[slot]; return p ? p.name : ''; }
function onFx(list) {
  for (const f of list) {
    switch (f.type) {
      case 'wave':
        if (f.boss) { const b = D.monsters[D.bossIds[((f.n / 5 - 1) | 0) % D.bossIds.length]]; UI.banner(say('boss'), say('bossSub', { name: b ? b.name : '' }), 'boss'); buzz(180); }
        else UI.banner(say('wave', { n: f.n }), say('waveSub'), 'wave');
        break;
      case 'clear': UI.banner(say(solo ? 'clearSolo' : 'clear', { n: f.n }), '', 'good'); break;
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
        UI.toast(tn ? say('joinedT', { name, title: tn }) : say('joined', { name }), 'info'); break;
      }
      case 'leave': UI.toast(say('left', { name: f.name || '' }), 'info'); break;
      case 'back': UI.toast(say('back', { name: f.name || mateName(f.slot) }), 'info'); break;
      case 'seen': {
        const m = D.monsters[f.mtype]; if (m && !m.boss && sim.wave > 1) UI.toast(say('seen', { name: m.name }), 'info');
        if (D.tips[f.mtype] && !(f.mtype in prof.book)) { prof.book[f.mtype] = 0; bookDirty = true; checkTitles(); }
        break;
      }
      case 'bossphase': { const m = D.monsters[f.id]; if (m) UI.toast(say('bossPhase', { name: m.name }), 'bad'); break; }
      case 'champ': {
        const k = sim.run * 1000 + sim.wave; if (k === champAt) break; champAt = k;
        const m = D.monsters[f.mtype], c = D.champs[f.kind] || D.champs[0];
        UI.toast(say(solo ? 'champSolo' : 'champ', { kind: c.name, name: m ? m.name : '' }), 'bad'); buzz(60);
        break;
      }
      case 'kill':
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
  if (bookDirty) { bookDirty = false; save(); }
  if (ph === 'over') showOver();
  else {
    if (prevPhase === 'over' || overShown) { overShown = false; statsDone = -1; }
    UI.screen(ph === 'lobby' && sess && !sess.pub && !solo ? 'lobby' : 'game');
  }
  if (ph === 'lobby') pushLobby();
}
const hud = { mates: [] };
function pushHud() {
  const me = sim.me, th = D.themes[(sim.depth - 1) % D.themes.length], b = sim.boss;
  hud.slot = sim.mySlot; hud.hp = me.hp; hud.maxHp = me.maxHp; hud.gold = me.gold; hud.wave = Math.max(1, sim.wave); hud.depth = sim.depth;
  hud.floorName = th ? th.name : ''; hud.left = sim.left; hud.bossIn = sim.bossIn; hud.phase = sim.phase;
  hud.spCd = me.stats.spCd > 0 ? me.spT / me.stats.spCd : 0; hud.spName = D.heroes[me.hero].sp.name;
  hud.down = me.down; hud.reviveP = me.reviveP;
  hud.boss = b ? { name: D.monsters[b.type].name, hp: b.hp, maxHp: b.maxHp } : null;
  hud.mates.length = 0;
  for (const p of sim.players) if (p && !p.me) hud.mates.push(p);
  hud.net = solo || !sess ? 'ok' : sess.state === 'reconnecting' ? 'reconnecting' : sess.hostAge() > 1.5 ? 'lag' : 'ok';
  hud.firstRun = firstRun && sim.wave <= 1;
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
    hint: firstRun && sim.wave <= 1 && !sh.ready ? say('shopHint') : sh.ready && total > 1 ? say('shopWait') : '' });
}
function frame(hidden) {
  const t = now();
  let dt = t - last;
  last = t;
  if (sess) { sess.canHost = !sim || solo || sim.role !== 'guest' || sim.ready; sess.tick(); }
  if (!sim) return;
  if (sim.role === 'guest') sim.setClock(sess.hostNow());
  if (paused && solo) { if (!hidden && sim.ready) Render.draw(sim, 1, { shake: false, paused: true }); return; }
  sim.setInput(readInput());
  acc += dt;
  if (acc > 0.25) { if (sim.role !== 'guest') sim.skip(acc - DT); acc = DT; }
  while (acc >= DT) {
    sim.step(DT); acc -= DT;
    if (sim.netOut) { if (mate) mate.fromHost(sim.netOut); else if (sess && !solo) sess.send(sim.netOut); sim.netOut = null; }
    if (mate) mate.step(DT);
  }
  const fx = sim.fx.splice(0);
  if (fx.length) { onFx(fx); Render.fx(fx); Audio.fx(fx, sim.me); }
  if (!sim) return;
  if (sim.ready) {
    if (sim.phase !== prevPhase) { phaseChange(sim.phase); prevPhase = sim.phase; }
    if (prevShop && !sim.shop.open) saveRun();
    if (!hidden) Render.draw(sim, acc / DT, { shake: !!prof.opts.shake, paused: false });
    pushHud(); pushShop();
    prevShop = sim.shop.open;
  }
  if (sess && !solo && sim.diff !== lobDiff) {          /* صاحب الغرفة غيّر الصعوبة */
    const mine = sess.isHost; pushLobby();
    if (!mine) UI.toast(say('diffSet', { name: D.diffs[sim.diff].name }), 'info');
  }
  if (sess && !solo && sess.isHost) { const k = sim.wave + sim.phase; if (k !== lastAd) { lastAd = k; sess.setAd({ wave: sim.wave, phase: sim.phase }); } }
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
      else if (sim && sess && sess.isHost && sim.phase !== 'lobby') sess.handover();   /* بغرفة الانتظار صاحبها يبقى صاحبها (يطلع يرسل الرقم ويرجع) */
      saveRun();
    } else last = now();
  });
  addEventListener('pagehide', () => { saveRun(); if (sess && sess.state === 'in') sess.leave(true); });
  /* الصفحة رجعت من ذاكرة المتصفح بعد ما طلعنا من الغرفة: نبدأ نظيف */
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  setInterval(() => { if (document.hidden) { try { frame(true); } catch (e) { console.error(e); } } }, 250);
  requestAnimationFrame(raf);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') && !qs.has('nosw')) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  const room = (qs.get('room') || '').replace(/\D/g, '');
  if (room.length === 5) onAction('join', { code: room });
}
SRD.Main = { get sim() { return sim; }, get sess() { return sess; }, get mate() { return mate; }, prof, onAction };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
