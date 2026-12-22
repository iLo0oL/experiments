'use strict';
/* ناقل رسائل الألعاب الأونلاين (سراديب وشعاع): وسيط MQTT 3.1.1 صغير فوق WebSocket على المسار /mqtt.
   • بدون قاعدة بيانات: كل شي بالذاكرة، ولو أعيد تشغيل السيرفر اللعبة تعيد الاتصال لحالها.
   • يدعم اللي تحتاجه اللعبة بس: QoS 0، الرسائل المحفوظة (retain)، الوصية (will)، والاشتراك بموضوع كامل أو بـ«/+» في آخره.
   • مو وسيط عام: المواضيع لازم تبدأ ببادئة لعبة معروفة، وفيه حدود على العدد والحجم والسرعة. */
const { WebSocketServer } = require('ws');

const PATH = '/mqtt';
const TOPIC_OK = /^(?:srd|shu)\d{1,2}\/[A-Za-z0-9_\-\/+]{1,110}$/;      /* srd = سراديب، shu = شعاع */
const MAX_CONNS = 600, MAX_SUBS = 48, MAX_MSG = 48 * 1024, MAX_BUFFERED = 768 * 1024;
const RATE = 90, BURST = 360;                 /* رسالة بالثانية لكل اتصال (اللعبة ترسل ١٤ تقريباً) */
const RETAIN_MAX = 3000, RETAIN_TTL = 15 * 60e3, IDLE_MS = 45e3;

function attach(server, opts) {
  const origins = (opts && opts.origins) || [];
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG + 512, perMessageDeflate: false,
    handleProtocols: set => (set.has('mqtt') ? 'mqtt' : false) });
  const conns = new Set();
  const byId = new Map();          /* clientId → اتصال */
  const subs = new Map();          /* موضوع أو «بادئة/+» → Set(اتصال) */
  const retained = new Map();      /* موضوع → { msg, at } */
  const stats = { total: 0, msgs: 0, dropped: 0 };

  const enc = s => Buffer.from(s, 'utf8');
  function packet(type, body) {
    const len = []; let n = body.length;
    do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0);
    return Buffer.concat([Buffer.from([type, ...len]), body]);
  }
  function pubPacket(topic, msg, retain) {
    const t = enc(topic), head = Buffer.alloc(2); head.writeUInt16BE(t.length);
    return packet(0x30 | (retain ? 1 : 0), Buffer.concat([head, t, msg]));
  }
  function sendRaw(c, buf) {
    if (c.ws.readyState !== 1) return;
    if (c.ws.bufferedAmount > MAX_BUFFERED) { stats.dropped++; return; }     /* جهاز نته واقف: ما نكدّس له */
    try { c.ws.send(buf); } catch (e) {}
  }
  function deliver(topic, msg) {
    const pkt = pubPacket(topic, msg, false);
    const a = subs.get(topic); if (a) for (const c of a) sendRaw(c, pkt);
    const i = topic.lastIndexOf('/');
    const b = i > 0 ? subs.get(topic.slice(0, i) + '/+') : null; if (b) for (const c of b) sendRaw(c, pkt);
  }
  function publish(topic, msg, retain) {
    stats.msgs++;
    if (retain) {
      if (!msg.length) retained.delete(topic);
      else if (retained.has(topic) || retained.size < RETAIN_MAX) retained.set(topic, { msg, at: Date.now() });
    }
    deliver(topic, msg);
  }
  const filterOk = f => TOPIC_OK.test(f) && (f.indexOf('+') < 0 || (f.endsWith('/+') && f.indexOf('+') === f.length - 1));
  function subscribe(c, f) {
    if (!c.subs.has(f)) {
      if (c.subs.size >= MAX_SUBS) return;
      c.subs.add(f);
      let s = subs.get(f); if (!s) subs.set(f, (s = new Set())); s.add(c);
    }
    /* المحفوظ يوصل عند كل اشتراك */
    if (f.endsWith('/+')) {
      const pre = f.slice(0, -1);
      for (const [t, r] of retained) if (t.startsWith(pre) && t.indexOf('/', pre.length) < 0) sendRaw(c, pubPacket(t, r.msg, true));
    } else { const r = retained.get(f); if (r) sendRaw(c, pubPacket(f, r.msg, true)); }
  }
  function unsubscribe(c, f) {
    if (!c.subs.delete(f)) return;
    const s = subs.get(f); if (s) { s.delete(c); if (!s.size) subs.delete(f); }
  }
  function drop(c, sendWill) {
    if (c.gone) return; c.gone = true;
    conns.delete(c);
    if (c.id && byId.get(c.id) === c) byId.delete(c.id);
    for (const f of c.subs) { const s = subs.get(f); if (s) { s.delete(c); if (!s.size) subs.delete(f); } }
    c.subs.clear();
    if (sendWill && c.will) publish(c.will.topic, c.will.msg, false);
    c.will = null;
    try { c.ws.terminate(); } catch (e) {}
  }

  function handle(c, h, p) {
    const type = h >> 4;
    if (!c.ok) {
      if (type !== 1) return drop(c, false);
      let i = 0;
      const str = () => { const n = p.readUInt16BE(i); i += 2; const s = p.subarray(i, i + n); if (s.length !== n) throw new Error('short'); i += n; return s; };
      if (str().toString() !== 'MQTT' || p[i++] !== 4) return drop(c, false);
      const flags = p[i++]; i += 2;                                           /* keep-alive: نستخدم مهلتنا */
      const id = str().toString();
      if (!/^[A-Za-z0-9_\-]{1,40}$/.test(id)) return drop(c, false);
      if (flags & 0x04) {
        const topic = str().toString(), msg = Buffer.from(str());
        if (!TOPIC_OK.test(topic) || topic.indexOf('+') >= 0 || msg.length > 256) return drop(c, false);
        c.will = { topic, msg };
      }
      const old = byId.get(id); if (old) drop(old, false);
      c.id = id; c.ok = true; byId.set(id, c);
      return sendRaw(c, Buffer.from([0x20, 2, 0, 0]));
    }
    if (type === 3) {
      const qos = (h >> 1) & 3, tl = p.readUInt16BE(0), topic = p.subarray(2, 2 + tl).toString();
      const msg = Buffer.from(p.subarray(2 + tl + (qos ? 2 : 0)));
      if (!TOPIC_OK.test(topic) || topic.indexOf('+') >= 0) return;
      publish(topic, msg, !!(h & 1));
    } else if (type === 8) {
      const pid = p.subarray(0, 2), codes = []; let i = 2;
      while (i < p.length) {
        const n = p.readUInt16BE(i), f = p.subarray(i + 2, i + 2 + n).toString(); i += 2 + n + 1;
        if (filterOk(f)) { subscribe(c, f); codes.push(c.subs.has(f) ? 0 : 0x80); } else codes.push(0x80);
      }
      sendRaw(c, packet(0x90, Buffer.concat([pid, Buffer.from(codes)])));
    } else if (type === 10) {
      let i = 2;
      while (i < p.length) { const n = p.readUInt16BE(i); unsubscribe(c, p.subarray(i + 2, i + 2 + n).toString()); i += 2 + n; }
      sendRaw(c, Buffer.from([0xB0, 2, p[0], p[1]]));
    } else if (type === 12) sendRaw(c, Buffer.from([0xD0, 0]));
    else if (type === 14) { c.will = null; drop(c, false); }
  }
  /* الباكت ممكن يوصل مقسوم أو أكثر من واحد بنفس الفريم */
  function feed(c, chunk) {
    let b = c.buf.length ? Buffer.concat([c.buf, chunk]) : chunk, off = 0;
    while (b.length - off >= 2 && !c.gone) {
      let mul = 1, len = 0, i = off + 1, byte, short = false;
      do { if (i >= b.length) { short = true; break; } byte = b[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128 && mul <= 2097152);
      if (len > MAX_MSG) return drop(c, true);
      if (short || b.length < i + len) break;
      const now = Date.now();
      c.tokens = Math.min(BURST, c.tokens + (now - c.tokAt) * RATE / 1000) - 1; c.tokAt = now;
      if (c.tokens < 0) return drop(c, true);
      c.seen = now;
      handle(c, b[off], b.subarray(i, i + len));
      off = i + len;
    }
    c.buf = c.gone ? Buffer.alloc(0) : Buffer.from(b.subarray(off));
    if (c.buf.length > MAX_MSG + 8) drop(c, true);
  }

  wss.on('connection', ws => {
    const c = { ws, id: '', ok: false, gone: false, will: null, subs: new Set(), buf: Buffer.alloc(0), seen: Date.now(), tokens: BURST, tokAt: Date.now() };
    conns.add(c); stats.total++;
    ws.on('message', (data, isBinary) => {
      if (!isBinary) return drop(c, false);
      try { feed(c, Buffer.isBuffer(data) ? data : Buffer.concat([].concat(data))); } catch (e) { drop(c, true); }
    });
    ws.on('close', () => drop(c, true));
    ws.on('error', () => drop(c, true));
  });

  server.on('upgrade', (req, socket, head) => {
    let path = ''; try { path = new URL(req.url, 'http://x').pathname; } catch (e) {}
    const origin = req.headers.origin;
    if (path !== PATH || (origin && origins.length && !origins.includes(origin)) || conns.size >= MAX_CONNS) {
      try { socket.write('HTTP/1.1 ' + (path !== PATH ? '404 Not Found' : conns.size >= MAX_CONNS ? '503 Service Unavailable' : '403 Forbidden') + '\r\nConnection: close\r\n\r\n'); } catch (e) {}
      return socket.destroy();
    }
    socket.on('error', () => {});
    try { wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req)); } catch (e) { socket.destroy(); }
  });

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const c of conns) if (now - c.seen > IDLE_MS) drop(c, true);
    for (const [t, r] of retained) if (now - r.at > RETAIN_TTL) retained.delete(t);
  }, 10e3);
  sweep.unref();

  return {
    path: PATH,
    info: () => ({ conns: conns.size, topics: subs.size, retained: retained.size, total: stats.total, msgs: stats.msgs, dropped: stats.dropped }),
    close() { clearInterval(sweep); for (const c of Array.from(conns)) drop(c, false); wss.close(); }
  };
}

module.exports = { attach, PATH };
