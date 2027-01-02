'use strict';
/* سراديب: الرفيق الآلي. بطل يتحكم فيه الجهاز يلعب معك لما تكون لحالك.
   الطريقة: محاكاة ثانية «ضيف» على نفس الجهاز، ومحاكاتك أنت تصير «صاحب الغرفة»، والرسائل بينهم تنتقل
   بالذاكرة بدل النت. كذا الرفيق يمشي على نفس قواعد اللاعب الحقيقي بالضبط (ضرره، دكانه، إنعاشه) بدون كود خاص له.
   SRD.Mate.create({host, hero, name, me}) → {sim, row, roster(me), fromHost(pkt), step(dt)} */
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const { Data: D, Sim, World: W } = SRD;
const R = D.rules, TS = W.TS, hyp = Math.hypot;
const clone = o => JSON.parse(JSON.stringify(o));

function create(o) {
  const host = o.host, slot = 1, hero = D.heroes[o.hero] ? o.hero : 'healer', hd = D.heroes[hero];
  const row = { slot, name: o.name || 'رفيق', hero, sk: 0, conn: true, pid: 'bot', bot: 1 };
  const bot = Sim.create({ seed: 1, mySlot: slot, role: 'guest', aux: true, name: row.name, hero });
  if (o.state) bot.importMe(o.state);          /* «كمّل جولتك»: الرفيق يرجع بتطويراته */
  const melee = hd.atk.kind === 'arc';
  /* حالة التفكير */
  let fld = null, fldKey = -1, fldAt = -9, side = 1, sideAt = 0, lastX = 0, lastY = 0, stuckT = 0, jukeT = 0, jukeA = 0, wasDown = false, shopDone = false, thinkT = 0;
  let inp = { mx: 0, my: 0, aim: null, aimDist: null, aimAuto: true, fire: false, autoFire: true, special: false };

  function roster(me) { const list = [Object.assign({}, me, { slot: 0 }), row]; host.setRoster(list); bot.setRoster(list); }
  roster(o.me);

  /* خطوة باتجاه نقطة: مباشرة إذا الطريق فاضي، وإلا على حقل المسافات (نفس طريقة الوحوش) */
  function toward(me, tx, ty) {
    const map = bot.map;
    if (W.walkLos(map, me.x, me.y, tx, ty)) return [tx - me.x, ty - me.y];
    const key = Math.floor(ty / TS) * map.w + Math.floor(tx / TS);
    if (!fld || key !== fldKey && bot.lt - fldAt > 0.25) { fld = W.field(map, tx, ty, fld || undefined); fldKey = key; fldAt = bot.lt; }
    const w = map.w, h = map.h, cx = Math.floor(me.x / TS), cy = Math.floor(me.y / TS);
    if (cx < 1 || cy < 1 || cx >= w - 1 || cy >= h - 1) return [tx - me.x, ty - me.y];
    let best = fld[cy * w + cx], bx = cx, by = cy;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const v = fld[(cy + dy) * w + cx + dx];
      if (v >= best) continue;
      if (dx && dy && (fld[cy * w + cx + dx] === W.UNREACH || fld[(cy + dy) * w + cx] === W.UNREACH)) continue;
      best = v; bx = cx + dx; by = cy + dy;
    }
    if (best === W.UNREACH) return [tx - me.x, ty - me.y];
    return [bx * TS + TS / 2 - me.x, by * TS + TS / 2 - me.y];
  }
  /* الخطر: دوائر وأقواس وخطوط الوحوش اللي بتضرب قريب + برك النار والسم. يرجّع اتجاه الهروب أو null */
  function danger(me) {
    const Tr = bot.Tr; let ex = 0, ey = 0, hit = false;
    for (const t of bot.telegraphs) {
      if (!t.hostile || t.shape === 'spawn' || t.t1 - Tr > 1.1) continue;
      const dx = me.x - t.x, dy = me.y - t.y, d = hyp(dx, dy);
      if (t.shape === 'circle') {
        if (!(t.dmg > 0) || d > t.r + 9) continue;
        const a = d > 1 ? Math.atan2(dy, dx) : jukeA; ex += Math.cos(a); ey += Math.sin(a); hit = true;
      } else if (t.shape === 'arc') {
        if (!(t.dmg > 0) || d > t.range + 10) continue;
        let da = Math.atan2(dy, dx) - t.dir; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        if (d >= 6 && Math.abs(da) > t.half + 0.25) continue;
        /* القوس القصير نطلع منه لورا، والعريض نلف حوله */
        const a = t.range < 60 ? Math.atan2(dy, dx) : t.dir + (da >= 0 ? 1 : -1) * Math.PI / 2;
        ex += Math.cos(a); ey += Math.sin(a); hit = true;
      } else if (t.shape === 'line') {
        const c = Math.cos(t.dir), s = Math.sin(t.dir), along = dx * c + dy * s, off = -dx * s + dy * c;
        if (along < -8 || along > t.len + 8 || Math.abs(off) > t.w / 2 + 12) continue;
        const k = off >= 0 ? 1 : -1; ex += -s * k; ey += c * k; hit = true;
      }
    }
    for (const z of bot.hazards) {
      if (z.kind === 'oasis') continue;
      const dx = me.x - z.x, dy = me.y - z.y, d = hyp(dx, dy);
      if (d > z.r + 7) continue;
      const a = d > 1 ? Math.atan2(dy, dx) : jukeA; ex += Math.cos(a); ey += Math.sin(a); hit = true;
    }
    return hit && (ex || ey) ? [ex, ey] : null;
  }
  function think() {
    const s = bot, me = s.me, hu = s.players[0];
    const out = { mx: 0, my: 0, aim: null, aimDist: null, aimAuto: true, fire: false, autoFire: true, special: false };
    if (!s.ready || !me || !hu || s.phase === 'lobby' || s.phase === 'over' || s.shop.open) return out;
    const dHu = hyp(hu.x - me.x, hu.y - me.y);
    let mv = null;
    if (me.down) { if (dHu > 10) mv = toward(me, hu.x, hu.y); return go(out, mv, me); }       /* طايح: يزحف صوبك عشان تقوّمه */
    /* أقرب وحش، وكم وحش لاصق */
    let near = null, nd = 1e9, close = 0, boss = false; const guards = s.monsters.some(q => q.guard && !q.dead);
    for (const m of s.monsters) {
      if (m.type === 'pot' || m.dead || m.st === 'spawn') continue;
      const d = hyp(m.x - me.x, m.y - me.y) - (m.r || 6);
      if (d < nd && !(m.shield && guards)) { nd = d; near = m; }          /* الزعيم بدرعه: الحراس أول */
      if (d < 40) { close++; if (m.boss) boss = true; }
    }
    if (s.lt - sideAt > 2.2) { side = -side; sideAt = s.lt; }
    const esc = danger(me), sp = hd.sp, low = me.hp < me.maxHp * 0.4;
    if (hu.down) {
      /* أهم شي: يقوّمك. يوقف جنبك لين تقوم */
      if (dHu > R.reviveR - 9) mv = toward(me, hu.x, hu.y);
      else if (esc && dHu < R.reviveR - 14) mv = null;
      if (hero === 'healer' && dHu < sp.r - 8) out.special = true;
    } else if (dHu > 175) {
      mv = toward(me, hu.x, hu.y);                                 /* بعيد عنك مرة: يرجع لك */
    } else if (near && nd < 160) {
      const a = Math.atan2(near.y - me.y, near.x - me.x);
      if (melee) {
        const want = hd.atk.range - 10;
        if (nd > want) mv = toward(me, near.x, near.y);
        else mv = [Math.cos(a + side * 1.5) * 0.35, Math.sin(a + side * 1.5) * 0.35];
        if (low && close >= 3) mv = [-Math.cos(a), -Math.sin(a)];  /* صحته قليلة والزحمة عليه: ينسحب شوي */
      } else {
        const want = Math.min(78, hd.atk.range * 0.5);
        if (nd < want - 22) { const b = a + Math.PI + side * 0.7; mv = [Math.cos(b), Math.sin(b)]; }
        else if (nd > want + 22 || !W.los(s.map, me.x, me.y, near.x, near.y)) mv = toward(me, near.x, near.y);
        else mv = [Math.cos(a + side * 1.57) * 0.6, Math.sin(a + side * 1.57) * 0.6];
        if (dHu > 120) { const h = toward(me, hu.x, hu.y), k = hyp(h[0], h[1]) || 1; mv = [mv[0] + h[0] / k, mv[1] + h[1] / k]; }
      }
      /* القدرة الخاصة */
      if (hero === 'knight') {            /* الاندفاع يمشي باتجاه الحركة: نوجّهها للوحش لحظة الضغط */
        out.special = nd > 14 && nd < 70 && W.walkLos(s.map, me.x, me.y, near.x, near.y);
        if (out.special && me.spT < 0.12 && !(low && close >= 3)) mv = [Math.cos(a), Math.sin(a)];
      }
      else if (hero === 'brave') out.special = close >= 2 || boss;
      else if (hero === 'archer') out.special = nd < 120;
      else if (hero === 'mage') {         /* النيزك: على وحشين أو أكثر داخل المدى، أو وحش ثقيل */
        let c = 0, big = false;
        for (const m of s.monsters) if (m.type !== 'pot' && !m.dead && m.st !== 'spawn' && !m.pred && hyp(m.x - me.x, m.y - me.y) <= sp.range) { c++; if (m.boss || m.hp > 2 * hd.atk.dmg) big = true; }
        out.special = c >= 2 || big;
      }
      else if (hero === 'healer') {
        const need = hu.hp < hu.maxHp * 0.6 || me.hp < me.maxHp * 0.5;
        if (need && dHu > sp.r - 10 && hu.hp < hu.maxHp * 0.6) mv = toward(me, hu.x, hu.y);
        out.special = need && (dHu < sp.r - 6 || me.hp < me.maxHp * 0.5);
      }
    } else {
      /* هدوء: يلقط الذهب القريب (والقلوب إذا محتاجها وأنت مو محتاجها)، وإلا يمشي معك */
      let drop = null, dd = 110;
      for (const d of s.drops) {
        if (d.gone) continue;
        if (d.kind === 'heart' && !(me.hp < me.maxHp * 0.6 && hu.hp > hu.maxHp * 0.75)) continue;
        const k = hyp(d.x - me.x, d.y - me.y);
        if (k < dd && hyp(d.x - hu.x, d.y - hu.y) < 150) { dd = k; drop = d; }
      }
      if (drop) mv = toward(me, drop.x, drop.y);
      else if (dHu > 46) mv = toward(me, hu.x, hu.y);
    }
    if (esc) mv = mv && !hu.down ? [esc[0] * 2 + mv[0] / (hyp(mv[0], mv[1]) || 1) * 0.4, esc[1] * 2 + mv[1] / (hyp(mv[0], mv[1]) || 1) * 0.4] : esc;
    return go(out, mv, me);
  }
  /* يحوّل الاتجاه لدخل، ويتفادى الشوك الطالع، ويفك نفسه لو علق بجدار */
  function go(out, mv, me) {
    if (!mv) { stuckT = 0; return out; }
    let k = hyp(mv[0], mv[1]);
    if (k < 0.01) return out;
    let x = mv[0] / k, y = mv[1] / k; const sc = Math.min(1, Math.max(0.35, k));
    if (jukeT > 0) { x = Math.cos(jukeA); y = Math.sin(jukeA); }
    else {
      const nx = me.x + x * 10, ny = me.y + y * 10;
      if (W.spikesAt(bot.map, nx, ny) && !W.spikesAt(bot.map, me.x, me.y) && W.spikesUp(bot.map, Math.floor(nx / TS), Math.floor(ny / TS), bot.Tr + 0.15)) return out;
    }
    out.mx = x * (k < 1 ? sc : 1); out.my = y * (k < 1 ? sc : 1);
    return out;
  }
  function shopping() {
    const s = bot, sh = s.shop;
    if (!sh.open) { shopDone = false; return; }
    if (shopDone || sh.ready) return;
    const me = s.me;
    if (me.hp < me.maxHp * 0.5) s.buyPotion();
    for (let guard = 0; guard < 8; guard++) {
      const k = sh.cards.map((q, i) => [q, i]).filter(([q]) => !q.sold && (sh.free || q.price <= me.gold)).sort((a, b) => b[0].price - a[0].price)[0];
      if (!k || !s.buy(k[1])) break;
    }
    s.setReady(true); shopDone = true;
  }

  return {
    sim: bot, row, roster,
    fromHost(pkt) { bot.onNet(0, clone(pkt), true); },
    step(dt) {
      bot.setClock(host.T);
      thinkT -= dt;
      if (thinkT <= 0) {                 /* يفكر 15 مرة بالثانية، مو كل إطار */
        thinkT += 1 / 15; if (thinkT < -0.2) thinkT = 0;
        const me = bot.me;
        if (me && bot.ready) {
          /* علق؟ (يبي يمشي وما تحرك) → يلف شوي */
          const want = hyp(inp.mx, inp.my) > 0.3 && !me.down, moved = hyp(me.x - lastX, me.y - lastY);
          lastX = me.x; lastY = me.y;
          if (jukeT > 0) jukeT -= 1 / 15;
          else if (want && moved < 0.6) { stuckT += 1 / 15; if (stuckT > 0.5) { stuckT = 0; jukeT = 0.45; jukeA = Math.atan2(inp.my, inp.mx) + (Math.random() < 0.5 ? 1.6 : -1.6); } }
          else stuckT = 0;
          if (me.down !== wasDown) { wasDown = me.down; if (bot.phase === 'wave') bot.emote(me.down ? 0 : 1); }     /* «تعال!» لما يطيح و«شكراً» لما يقوم */
        }
        inp = think();
      }
      bot.setInput(inp);
      bot.step(dt);
      if (bot.netOut) { host.onNet(slot, clone(bot.netOut), false); bot.netOut = null; }
      bot.fx.length = 0;
      shopping();
    }
  };
}
SRD.Mate = { create, heroFor: h => (h === 'healer' ? 'knight' : 'healer') };
})();
