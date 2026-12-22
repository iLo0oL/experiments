'use strict';
/* شعاع: الشاشات. القائمة، الغرفة، تسجيل اللبس، النتيجة، وطريقة اللعب. */
(() => {
const SH = globalThis.SH, Vn = SH.Vision, Sfx = SH.Sfx, Game = SH.Game, Cam = SH.Game.Cam;
const { WEAPONS, TEAMS } = Game;
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY = 'shuaa.v1';
const SITE = new URL('./', location.href).href;

/* ------------------------------------------------------------ الحفظ */
const S = Object.assign({ name: '', w: 'rifle', sig: null, sw: '', sigAt: 0, snd: true, stats: { games: 0, wins: 0, kills: 0, deaths: 0, best: 0, bestWave: 0 } }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
if (!WEAPONS[S.w]) S.w = 'rifle';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
Sfx.on = S.snd !== false;

let room = null, screen = '', scanStop = null, wake = null;

/* ------------------------------------------------------------ أدوات الواجهة */
function show(id) {
  screen = id;
  for (const s of $$('.screen')) s.hidden = s.id !== id;
  document.body.dataset.screen = id;
  $('#stage').hidden = !(id === 'play' || id === 'scan');
  if (id === 'play') keepAwake(); else releaseAwake();
}
function toast(s, ms) {
  const el = $('#toast'); el.textContent = s; el.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), ms || 2400);
}
function sheet(html, opts) {
  const ov = $('#sheet');
  ov.innerHTML = '<div class="card">' + html + '</div>';
  ov.hidden = false;
  ov.onclick = e => { if (e.target === ov && !(opts && opts.sticky)) closeSheet(); };
  return ov.firstChild;
}
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }
function confirmBox(msg, yes, no) {
  return new Promise(res => {
    const c = sheet('<p class="big">' + esc(msg) + '</p><div class="row"><button class="btn hot" data-y>' + esc(yes || 'إي') + '</button><button class="btn" data-n>' + esc(no || 'لا') + '</button></div>');
    c.querySelector('[data-y]').onclick = () => { closeSheet(); res(true); };
    c.querySelector('[data-n]').onclick = () => { closeSheet(); res(false); };
  });
}
async function keepAwake() { try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
function releaseAwake() { try { if (wake) wake.release(); } catch (e) {} wake = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && screen === 'play') keepAwake(); });

/* تحميل العين: نبدأه بدري عشان يكون جاهز وقت اللعب */
function warmVision() {
  if (Vn.state === 'ready' || Vn.state === 'loading') return Vn._p || Promise.resolve();
  return Vn.load().catch(() => {});
}
async function needVision(where) {
  if (Vn.state === 'ready') return true;
  const box = $('#loading');
  box.hidden = false;
  box.innerHTML = '<div class="spin"></div><p>نجهّز عين الليزر…</p><small>أول مرة تحتاج نت وتاخذ شوي (حوالي ٢٠ ميغا)، وبعدها تنحفظ بجوالك</small>';
  try { await Vn.load(); box.hidden = true; return true; }
  catch (e) {
    box.innerHTML = '<p>ما قدرت أجهّز عين الليزر 😕</p><small>تأكد من النت وجرب مرة ثانية</small><div class="row"><button class="btn hot" id="vRetry">جرّب مرة ثانية</button><button class="btn" id="vBack">رجوع</button></div>';
    return new Promise(res => {
      $('#vRetry').onclick = async () => { box.hidden = true; res(await needVision(where)); };
      $('#vBack').onclick = () => { box.hidden = true; res(false); };
    });
  }
}
function camError() {
  const m = Cam.err === 'denied'
    ? '<p class="big">الكاميرا مقفلة 📷</p><p>اللعبة تحتاج الكاميرا عشان تشوف اللي تنشّن عليهم. افتح إعدادات المتصفح واسمح للكاميرا لهالموقع، وبعدين ارجع.</p>'
    : '<p class="big">ما لقيت كاميرا 📷</p><p>جرب من جوال فيه كاميرا خلفية، وتأكد إن ما فيه تطبيق ثاني ماسكها.</p>';
  sheet(m + '<button class="btn hot wide" onclick="document.querySelector(\'#sheet\').hidden=true">طيب</button>');
}

/* ------------------------------------------------------------ القائمة */
function renderHome() {
  $('#name').value = S.name || '';
  const st = S.stats;
  $('#homeStats').innerHTML = st.games || st.best
    ? '<span>🎮 ' + st.games + ' جولة</span><span>💥 ' + st.kills + ' طيحة</span><span>🏆 ' + st.wins + ' فوز</span><span>🛸 أعلى تدريب ' + st.best + '</span>'
    : '<span>جديد؟ اقرأ «طريقة اللعب» أول 👆</span>';
  $('#sndBtn').textContent = Sfx.on ? '🔊' : '🔈';
  $('#homeWpn').innerHTML = Object.keys(WEAPONS).map(k => '<button data-w="' + k + '" class="' + (S.w === k ? 'on' : '') + '" style="--c:' + WEAPONS[k].col + '" title="' + esc(WEAPONS[k].desc) + '">' + WEAPONS[k].ico + ' ' + WEAPONS[k].name + '</button>').join('');
  for (const b of $$('#homeWpn [data-w]')) b.onclick = () => { S.w = b.dataset.w; save(); Sfx.play('tap'); renderHome(); };
}
function needName() {
  const n = $('#name').value.trim().slice(0, 14);
  if (!n) { $('#name').focus(); toast('اكتب اسمك أول'); $('#name').classList.add('shake'); setTimeout(() => $('#name').classList.remove('shake'), 500); return ''; }
  S.name = n; save(); return n;
}
$('#name').addEventListener('change', () => { S.name = $('#name').value.trim().slice(0, 14); save(); });
$('#sndBtn').onclick = () => { Sfx.on = !Sfx.on; S.snd = Sfx.on; save(); renderHome(); Sfx.play('tap'); };
$('#btnHost').onclick = async () => { if (!needName()) return; Sfx.unlock(); warmVision(); await hostRoom(); };
$('#btnJoin').onclick = () => { if (!needName()) return; Sfx.unlock(); joinSheet(''); };
$('#btnTrain').onclick = () => { Sfx.unlock(); startTraining(); };
$('#btnHelp').onclick = () => { show('help'); };
$('#helpBack').onclick = () => show(room ? 'room' : 'home');

function joinSheet(code) {
  const c = sheet('<p class="big">ادخل غرفة</p><p>اكتب الرمز اللي عند صاحب الغرفة (٥ خانات)</p><input id="codeIn" class="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="1ABCD" value="' + esc(code) + '"><button class="btn hot wide" id="codeGo">ادخل</button>');
  const inp = c.querySelector('#codeIn');
  inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  const go = async () => { const v = SH.Room.parseCode(inp.value); if (!v) { toast('الرمز غلط، لازم ٥ خانات'); return; } closeSheet(); warmVision(); await joinRoom(v); };
  c.querySelector('#codeGo').onclick = go;
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  setTimeout(() => inp.focus(), 50);
}

/* ------------------------------------------------------------ الغرفة */
function makeRoom() {
  if (room) { try { room.leave(); } catch (e) {} }
  room = SH.Room.create({ me: { name: S.name, w: S.w, sig: S.sig, sw: S.sw, t: 'a' } });
  room.onplayers = () => { if (screen === 'room') renderRoom(); };
  room.ongame = g => onGame(g);
  room.onevent = ev => Game.onEvent(ev);
  room.onstatus = (s, why) => {
    const chip = $('#netChip');
    if (chip) chip.textContent = s === 'in' ? (ownServer() ? '🟢 متصل بسيرفرنا' : '🟡 متصل بسيرفر عام (احتياطي)') : s === 'reconnecting' ? '🟡 نعيد الاتصال…' : s === 'connecting' ? '⚪ نتصل…' : '🔴 مو متصل';
    if (s === 'reconnecting') toast('النت ضعيف، نحاول نرجع…');
    if (s === 'failed' && why === 'offline' && screen !== 'home') { toast('انقطع الاتصال بالغرفة', 4000); exitToHome(); }
  };
  return room;
}
/* أول خانة برمز الغرفة = رقم السيرفر: 1 سيرفرنا على Railway، والباقي سيرفرات عامة احتياط */
const ownServer = () => !!(room && room.code && room.code[0] === '1');
$('#netChip').onclick = () => {
  if (!room || room.status !== 'in') return;
  toast(ownServer() ? 'الغرفة على سيرفرنا الخاص، وهو الأسرع والأثبت' : 'سيرفرنا ما رد وقت انسوّت الغرفة، فاستخدمنا سيرفر عام. يشتغل عادي بس ممكن يبطي أو يقطع', 4500);
};
function busy(msg) { const b = $('#loading'); b.hidden = false; b.innerHTML = '<div class="spin"></div><p>' + esc(msg) + '</p>'; }
function unbusy() { $('#loading').hidden = true; }

async function hostRoom() {
  busy('نسوي الغرفة…');
  makeRoom();
  try { await room.host({ mode: 'teams', mins: 5, regen: 1, respawn: 10, strict: 1 }); }
  catch (e) { unbusy(); toast('ما قدرت أتصل. تأكد من النت', 3500); room = null; return; }
  unbusy();
  history.replaceState(null, '', '?r=' + room.code);
  show('room'); renderRoom();
  if (!S.sig) setTimeout(() => toast('سجّل لبسك عشان أصحابك يعرفونك 👕', 3500), 600);
}
async function joinRoom(code) {
  busy('ندخل الغرفة ' + code + '…');
  makeRoom();
  try { await room.join(code); }
  catch (e) {
    unbusy(); room = null;
    toast(e.message === 'noroom' ? 'ما لقيت غرفة بهالرمز، تأكد منه' : e.message === 'badcode' ? 'الرمز غلط' : 'ما قدرت أتصل. تأكد من النت', 3500);
    return;
  }
  unbusy();
  /* نروح للفريق الأقل */
  const n = { a: 0, b: 0 };
  for (const p of room.players.values()) n[p.t === 'b' ? 'b' : 'a']++;
  room.setProfile({ t: n.b < n.a ? 'b' : 'a' });
  history.replaceState(null, '', '?r=' + room.code);
  show('room'); renderRoom();
  const g = room.game;
  if (g && (g.ph === 'cd' || g.ph === 'play')) { toast('الجولة شغّالة! ندخلك…'); enterPlay(); }
}
function exitToHome() {
  Game.stop(); Cam.stop(); if (scanStop) scanStop();
  if (room) { try { room.leave(); } catch (e) {} room = null; }
  history.replaceState(null, '', location.pathname);
  show('home'); renderHome();
}
$('#roomLeave').onclick = async () => { if (await confirmBox('تطلع من الغرفة؟', 'إي، أطلع', 'لا')) exitToHome(); };

function sigAge() {
  if (!S.sig) return '';
  const h = (Date.now() - S.sigAt) / 3600e3;
  return h < 1 ? 'توها' : h < 20 ? 'اليوم' : 'من ' + Math.round(h / 24) + ' يوم';
}
function renderRoom() {
  if (!room) return;
  const g = room.game || {}, me = room.me, host = room.isHost, list = room.list().filter(p => p.on);
  $('#roomCode').textContent = room.code;
  $('#roomHost').textContent = host ? 'أنت الهوست 👑' : 'الهوست: ' + (room.player(g.h) ? room.player(g.h).name : '…');
  /* بطاقتي */
  const old = S.sig && Date.now() - S.sigAt > 10 * 3600e3;
  $('#myCard').innerHTML =
    '<div class="me-top"><span class="sw' + (me.sw ? '' : ' none') + '" style="background:' + (me.sw || 'transparent') + '"></span><b>' + esc(me.name) + '</b>' +
    '<button class="btn sm' + (S.sig ? '' : ' hot') + '" id="scanBtn">' + (S.sig ? '👕 لبسك مسجّل ' + sigAge() + (old ? ' ⚠️' : '') + ' · عيد' : '👕 سجّل لبسك') + '</button></div>' +
    (g.mode === 'teams' ? '<div class="teams">' + ['a', 'b'].map(k => '<button class="tm' + (me.t === k ? ' on' : '') + '" data-t="' + k + '" style="--c:' + TEAMS[k].col + '">' + TEAMS[k].ico + ' ' + TEAMS[k].name + '</button>').join('') + '</div>' : '') +
    '<div class="wpns">' + Object.keys(WEAPONS).map(k => '<button class="wp' + (me.w === k ? ' on' : '') + '" data-w="' + k + '" style="--c:' + WEAPONS[k].col + '"><i>' + WEAPONS[k].ico + '</i><b>' + WEAPONS[k].name + '</b><small>' + WEAPONS[k].desc + '</small></button>').join('') + '</div>';
  $('#scanBtn').onclick = () => startScan();
  for (const b of $$('#myCard [data-t]')) b.onclick = () => { Sfx.play('tap'); room.setProfile({ t: b.dataset.t }); };
  for (const b of $$('#myCard [data-w]')) b.onclick = () => { Sfx.play('tap'); S.w = b.dataset.w; save(); room.setProfile({ w: S.w }); };

  /* اللاعبين */
  const warn = similarPairs(list, g.mode === 'teams');
  const pl = p => {
    const st = p.st || {};
    const tcol = g.mode === 'teams' ? TEAMS[p.t === 'b' ? 'b' : 'a'].col : Game.colorOf(p);
    return '<li style="--c:' + tcol + '"><span class="sw' + (p.sw ? '' : ' none') + '" style="background:' + (p.sw || 'transparent') + '" title="' + (p.sw ? 'لون لبسه' : 'ما سجّل لبسه') + '"></span>' +
      '<b>' + esc(p.name) + (p.me ? ' (أنت)' : '') + '</b>' + (g.h === p.id ? ' 👑' : '') + (p.sig ? '' : ' <small class="warn">ما سجّل لبسه</small>') +
      '<span class="end">' + (WEAPONS[p.w] || WEAPONS.rifle).ico + (st.r !== undefined && st.r === g.n && (g.ph === 'play' || g.ph === 'cd') ? ' 🎮' : '') + '</span></li>';
  };
  let html = '';
  if (g.mode === 'teams') {
    for (const k of ['a', 'b']) {
      const ps = list.filter(p => (p.t === 'b' ? 'b' : 'a') === k);
      html += '<h4 style="color:' + TEAMS[k].col + '">' + TEAMS[k].ico + ' ' + TEAMS[k].name + ' <small>(' + ps.length + ')</small></h4><ul class="pl">' + (ps.map(pl).join('') || '<li class="empty">ما فيه أحد</li>') + '</ul>';
    }
  } else html = '<h4>اللاعبين <small>(' + list.length + ')</small></h4><ul class="pl">' + list.map(pl).join('') + '</ul>';
  if (warn.length) html += '<p class="warnbox">⚠️ ' + warn.map(w => esc(w[0]) + ' و' + esc(w[1])).join('، ') + ': لبسهم متشابه وممكن اللعبة تلخبط بينهم. واحد منهم يغيّر لونه أو يلبس شي فوق.</p>';
  $('#players').innerHTML = html;

  /* الإعدادات */
  const set = $('#settings');
  const opt = (key, val, label) => '<button class="op' + (g[key] === val ? ' on' : '') + '" data-k="' + key + '" data-v="' + val + '"' + (host ? '' : ' disabled') + '>' + label + '</button>';
  set.innerHTML =
    '<div class="srow"><span>النوع</span>' + opt('mode', 'teams', '🦅 فريقين 🐺') + opt('mode', 'ffa', '🎯 كل واحد لحاله') + '</div>' +
    '<div class="srow"><span>الوقت</span>' + [3, 5, 10, 15].map(m => opt('mins', m, m + ' د')).join('') + '</div>' +
    '<div class="srow"><span>ترجع بعد</span>' + [5, 10, 15].map(m => opt('respawn', m, m + ' ث')).join('') + '</div>' +
    '<div class="srow"><span>يرجع الدم</span>' + opt('regen', 1, 'إي') + opt('regen', 0, 'لا') + '</div>' +
    '<div class="srow"><span>تحقق اللبس</span>' + opt('strict', 1, 'إي (أدق)') + opt('strict', 0, 'لا (أي شخص ينحسب)') + '</div>';
  if (host) for (const b of $$('#settings [data-k]')) b.onclick = () => {
    Sfx.play('tap');
    const v = b.dataset.k === 'mode' ? b.dataset.v : +b.dataset.v;
    room.setGame(Object.assign({}, room.game, { [b.dataset.k]: v }));
    renderRoom();
  };
  const live = g.ph === 'cd' || g.ph === 'play';
  $('#startBtn').hidden = !host || live;
  $('#waitHost').hidden = host || live;
  $('#rejoinBtn').hidden = !live;
  $('#startBtn').textContent = '🚀 ابدأ الجولة (' + list.length + ' ' + (list.length === 1 ? 'لاعب' : 'لاعبين') + ')';
}
function similarPairs(list, tm) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (tm && a.t === b.t) continue;
    const sa = a.me ? Vn.unpack(a.sig) : a.sig, sb = b.me ? Vn.unpack(b.sig) : b.sig;
    if (sa && sb && Vn.similarity(sa, sb) > 0.5) out.push([a.name, b.name]);
  }
  return out;
}
$('#roomShare').onclick = async () => {
  const link = SITE + '?r=' + room.code;
  const text = 'تعال العب معي شعاع 🔫 ليزر تاق بالجوال! الرمز: ' + room.code;
  if (navigator.share) { try { await navigator.share({ title: 'شعاع', text, url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + '\n' + link); toast('انتسخ الرابط'); } catch (e) { toast(link, 5000); }
};
$('#roomQr').onclick = async () => {
  const link = SITE + '?r=' + room.code;
  await loadQR();
  const q = window.qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); let p = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += 'M' + x + ' ' + y + 'h1v1h-1z';
  sheet('<p class="big">صوّر الكود بكاميرا جوالك</p><div class="qr"><svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + p + '" fill="#000"/></svg></div><p class="code-big">' + room.code + '</p><button class="btn wide" onclick="document.querySelector(\'#sheet\').hidden=true">تمام</button>');
};
let qrP = null;
function loadQR() { return qrP || (qrP = new Promise((res, rej) => { if (window.qrcode) return res(); const s = document.createElement('script'); s.src = 'vendor/qrcode-generator-2.0.4.js'; s.onload = () => res(); s.onerror = () => { qrP = null; rej(new Error('qr')); }; document.head.appendChild(s); })); }

$('#startBtn').onclick = async () => {
  if (!room || !room.isHost) return;
  const list = room.online();
  if (list.length < 2 && !(await confirmBox('أنت لحالك بالغرفة. تبدأ كذا؟', 'إي ابدأ', 'أنتظر'))) return;
  const noSig = list.filter(p => !p.sig).map(p => p.name);
  if (noSig.length && list.length >= 2 && room.game.strict !== 0 &&
    !(await confirmBox(noSig.join(' و') + (noSig.length > 1 ? ' ما سجّلوا لبسهم' : ' ما سجّل لبسه') + '. اللعبة ما تقدر تتأكد منه، فأي شخص ما تعرفه بينحسب إنه هو. تبدأ كذا؟', 'إي ابدأ', 'خله يسجّل'))) return;
  if (room.game.mode === 'teams') {
    const n = { a: 0, b: 0 }; for (const p of list) n[p.t === 'b' ? 'b' : 'a']++;
    if (list.length >= 2 && (!n.a || !n.b) && !(await confirmBox('كل اللاعبين بنفس الفريق! تبدأ كذا؟', 'إي', 'لا'))) return;
  }
  const g = room.game;
  room.setGame(Object.assign({}, g, { ph: 'cd', n: (g.n | 0) + 1, t0: room.hostNow() + 6000, dur: (g.mins || 5) * 60000, res: null }));
};
$('#rejoinBtn').onclick = () => enterPlay();

/* ------------------------------------------------------------ تغيّر حالة الجولة */
let lastRound = -1;
function onGame(g) {
  if (!room || !g) return;
  if (screen === 'room') renderRoom();
  if ((g.ph === 'cd' || g.ph === 'play') && g.n !== lastRound && screen !== 'play' && screen !== 'scan') { enterPlay(); return; }
  if (g.ph === 'end' && (screen === 'play' || (screen === 'room' && lastRound === g.n && !endShown[g.n]))) { showEnd(g); return; }
  if (g.ph === 'lobby' && (screen === 'play' || screen === 'end')) { Game.stop(); Cam.stop(); show('room'); renderRoom(); }
}
async function enterPlay() {
  const g = room && room.game; if (!g) return;
  lastRound = g.n;
  if (scanStop) scanStop();
  closeSheet();
  show('play');
  const ok = await Cam.start('environment');
  if (!ok) { camError(); show('room'); renderRoom(); return; }
  Game.G.onExit = async () => {
    if (await confirmBox('تطلع من الجولة؟ الباقين بيكملون', 'إي، أطلع', 'لا')) { Game.stop(); Cam.stop(); show('room'); renderRoom(); }
  };
  Game.setRound(g.n);
  await Game.begin('online', { room, rules: g, weapon: room.me.w });
  if (!(await needVision('play'))) { Game.stop(); Cam.stop(); show('room'); renderRoom(); }
}

const endShown = {};
function showEnd(g) {
  endShown[g.n] = true;
  Game.stop(); Cam.stop();
  const res = (g.res && g.res.length ? g.res : Game.results(room));
  const myId = room.me.id, mine = res.find(r => r.id === myId) || { k: 0, d: 0, hs: 0 };
  let title = '', win = false;
  if (g.mode === 'teams') {
    const sc = { a: 0, b: 0 }; for (const r of res) sc[r.t === 'b' ? 'b' : 'a'] += r.k;
    if (sc.a === sc.b) title = '🤝 تعادل! ' + sc.a + ' : ' + sc.b;
    else { const w = sc.a > sc.b ? 'a' : 'b'; title = TEAMS[w].ico + ' فاز ' + TEAMS[w].name + '! ' + Math.max(sc.a, sc.b) + ' : ' + Math.min(sc.a, sc.b); win = room.me.t === w; }
  } else {
    const top = res.slice().sort((a, b) => b.k - a.k || a.d - b.d)[0];
    title = top ? '🏆 الفايز: ' + top.n + ' (' + top.k + ' طيحة)' : 'انتهت الجولة';
    win = !!top && top.id === myId && top.k > 0;
  }
  Sfx.play(win ? 'win' : 'lose');
  S.stats.games++; S.stats.kills += mine.k; S.stats.deaths += mine.d; if (win) S.stats.wins++; save();
  const best = (key, label) => { const r = res.slice().sort((a, b) => b[key] - a[key])[0]; return r && r[key] ? '<span>' + label + ' <b>' + esc(r.n) + '</b> (' + r[key] + ')</span>' : ''; };
  $('#endBody').innerHTML =
    '<h2 class="' + (win ? 'win' : '') + '">' + esc(title) + '</h2>' +
    '<p class="mine">أنت: 💥 ' + mine.k + ' طيحة · 💀 ' + mine.d + ' · 🎯 ' + mine.hs + ' راس</p>' +
    '<div class="awards">' + best('k', '🔥 أكثر واحد طيّح') + best('hs', '🎯 ملك الراس') + '</div>' +
    Game.boardHtml(res);
  $('#endAgain').hidden = !room.isHost; $('#endAgain').textContent = '🔁 جولة ثانية';
  $('#endBack').textContent = room.isHost ? 'للغرفة' : 'للغرفة (ننتظر الهوست)';
  $('#endAgain').onclick = () => { room.setGame(Object.assign({}, room.game, { ph: 'lobby', res: null })); };
  $('#endBack').onclick = () => { if (room.isHost) room.setGame(Object.assign({}, room.game, { ph: 'lobby', res: null })); show('room'); renderRoom(); };
  show('end');
}

/* ------------------------------------------------------------ تسجيل اللبس */
async function startScan() {
  show('scan');
  const ui = $('#scanMsg'), bar = $('#scanBar');
  ui.textContent = 'نشغّل الكاميرا…'; bar.style.width = '0%';
  let facing = 'user';
  const okCam = await Cam.start(facing);
  if (!okCam) { camError(); show(room ? 'room' : 'home'); if (room) renderRoom(); return; }
  if (!(await needVision('scan'))) { Cam.stop(); show(room ? 'room' : 'home'); if (room) renderRoom(); return; }
  const cv = $('#fx'), c = cv.getContext('2d'), det = document.createElement('canvas'), dc = det.getContext('2d', { willReadFrequently: true });
  const hs = [], swatches = [];
  let running = true, last = 0, raf = 0, done = false, lastTune = 0;
  const NEED = 24;
  scanStop = () => { running = false; cancelAnimationFrame(raf); scanStop = null; };
  $('#scanFlip').onclick = async () => { facing = facing === 'user' ? 'environment' : 'user'; hs.length = 0; await Cam.start(facing); };
  $('#scanCancel').onclick = () => { scanStop && scanStop(); Cam.stop(); show(room ? 'room' : 'home'); if (room) renderRoom(); };
  const loop = () => {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (!Cam.ready() || done) return;
    const t = performance.now();
    if (t - last < Math.max(90, Vn.gap())) return;          /* الجهاز البطيء ياخذ راحته، عشان الأزرار ما تعلق */
    last = t;
    const L = 448; if (W >= H) { det.width = L; det.height = Math.round((L * H) / W); } else { det.height = L; det.width = Math.round((L * W) / H); }
    const cr = Cam.crop(W, H, 1);
    dc.drawImage(Cam.video, cr.sx, cr.sy, cr.sw, cr.sh, 0, 0, det.width, det.height);
    const poses = Vn.detect(det);
    /* أول استخدام ثقيل للعين يصير هنا، فنختار أسرع طريقة للجهاز من الحين بدل نص الجولة */
    if (t - lastTune > 1000) { lastTune = t; Vn.tune(); }
    const mirror = Cam.facing === 'user';
    let best = null;
    for (const lm of poses) { const g = Vn.geom(lm, det.width, det.height); if (g && (!best || g.th > best.g.th)) best = { lm, g }; }
    if (!best) { ui.textContent = facing === 'user' ? 'ابعد الجوال عنك شوي لين يبان صدرك وكتوفك' : 'وجّه الكاميرا على صاحبك لين يبان صدره'; return; }
    if (poses.length > 1) ui.textContent = 'خل شخص واحد بس قدام الكاميرا';
    /* نرسم الصدر على الشاشة */
    const gs = Vn.geom(best.lm.map(p => ({ x: mirror ? 1 - p.x : p.x, y: p.y, v: p.v })), W, H);
    c.strokeStyle = '#2de2e6'; c.lineWidth = 3; c.fillStyle = 'rgba(45,226,230,.18)';
    c.beginPath(); gs.torso.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(gs.head.x, gs.head.y, gs.head.r, 0, 6.283); c.stroke();
    const frac = best.g.sw / Math.min(det.width, det.height);      /* نسبةً للضلع القصير، عشان التسجيل بالعرض ما يطلب قرب زايد */
    if (frac < 0.14) { ui.textContent = 'قرّب شوي'; return; }
    const sig = Vn.signature(dc.getImageData(0, 0, det.width, det.height), best.g);
    if (!sig) { ui.textContent = 'خل صدرك يبان كامل'; return; }
    hs.push(sig.h); swatches.push(sig.sw);
    if (poses.length < 2) ui.textContent = 'اثبت… نقرا لون لبسك';
    bar.style.width = Math.round((hs.length / NEED) * 100) + '%';
    if (hs.length >= NEED) {
      done = true;
      const avg = Vn.average(hs);
      const sw = swatches[Math.floor(swatches.length / 2)];
      S.sig = Vn.pack(avg); S.sw = sw; S.sigAt = Date.now(); save();
      if (room) room.setProfile({ sig: S.sig, sw: S.sw });
      Sfx.play('kill');
      ui.innerHTML = 'تم! لون لبسك <span class="sw" style="background:' + sw + '"></span>';
      setTimeout(() => { if (scanStop) scanStop(); Cam.stop(); show(room ? 'room' : 'home'); if (room) renderRoom(); else renderHome(); toast('سجّلت لبسك 👕'); }, 1100);
    }
  };
  raf = requestAnimationFrame(loop);
}

/* ------------------------------------------------------------ التدريب */
async function startTraining() {
  const orientP = SH.Orient.enable();          /* لازم تنطلب مع الضغطة نفسها (آيفون) */
  show('play');
  Game.G.onExit = async () => { if (await confirmBox('توقف التدريب؟', 'إي', 'لا')) { Game.stop(); Cam.stop(); show('home'); renderHome(); } };
  Game.G.onEnd = r => showTrainEnd(r);
  await orientP;
  const ok = await Cam.start('environment');
  if (!ok) toast('بدون كاميرا: اسحب الشاشة عشان تلف', 3500);
  warmVision();
  await Game.begin('train', { weapon: S.w });
  if (SH.Orient.mode !== 'sensor') setTimeout(() => { if (SH.Orient.mode !== 'sensor' && screen === 'play') toast('ما لقيت حساس الحركة: اسحب الشاشة عشان تلف', 3500); }, 1500);
}
function showTrainEnd(r) {
  if (screen !== 'play') return;
  Game.stop(); Cam.stop();
  const rec = r.score > (S.stats.best || 0);
  if (rec) S.stats.best = r.score;
  S.stats.bestWave = Math.max(S.stats.bestWave || 0, r.wave); save();
  $('#endBody').innerHTML = '<h2 class="' + (rec ? 'win' : '') + '">' + (rec ? '🏆 رقم قياسي جديد!' : '💥 طحت!') + '</h2>' +
    '<div class="bigscore">' + r.score + '</div>' +
    '<p class="mine">وصلت الموجة ' + r.wave + ' · طيّحت ' + r.kills + ' درون · الدقة ' + r.acc + '%</p>' +
    '<p class="mine">أعلى نتيجة لك: ' + S.stats.best + '</p>' +
    '<div class="wpns mini">' + Object.keys(WEAPONS).map(k => '<button class="wp' + (S.w === k ? ' on' : '') + '" data-w="' + k + '" style="--c:' + WEAPONS[k].col + '"><i>' + WEAPONS[k].ico + '</i><b>' + WEAPONS[k].name + '</b></button>').join('') + '</div>';
  for (const b of $$('#endBody [data-w]')) b.onclick = () => { S.w = b.dataset.w; save(); for (const x of $$('#endBody [data-w]')) x.classList.toggle('on', x === b); Sfx.play('tap'); };
  $('#endAgain').hidden = false; $('#endAgain').textContent = '🔁 مرة ثانية';
  $('#endAgain').onclick = () => startTraining();
  $('#endBack').textContent = 'القائمة';
  $('#endBack').onclick = () => { show('home'); renderHome(); };
  show('end');
}

/* الهوست يقفل الجولة لما يخلص وقتها، حتى لو هو طالع من ساحة اللعب */
setInterval(() => {
  if (!room || !room.isHost || !room.game || room.status !== 'in') return;
  const g = room.game;
  if ((g.ph === 'cd' || g.ph === 'play') && g.t0 && room.hostNow() > g.t0 + g.dur + 1500) room.setGame(Object.assign({}, g, { ph: 'end', res: Game.results(room) }));
}, 1000);

/* ------------------------------------------------------------ البداية */
function boot() {
  renderHome();
  show('home');
  const r = new URLSearchParams(location.search).get('r');
  const code = SH.Room.parseCode(r);
  if (code) {
    if (S.name) joinSheet(code);
    else { toast('اكتب اسمك وبعدين «ادخل غرفة»', 3500); $('#btnJoin').onclick = () => { if (!needName()) return; Sfx.unlock(); joinSheet(code); }; }
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('pagehide', () => { if (room) try { room.leave(); } catch (e) {} });
SH.App = { S, get room() { return room; }, show, startScan, startTraining, joinRoom, hostRoom };
boot();
})();
