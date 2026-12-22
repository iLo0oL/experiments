'use strict';
/* شعاع: ناقل الرسائل. عميل MQTT 3.1.1 صغير فوق WebSocket (نفس فكرة سراديب).
   نجرب سيرفر تجارب أول، ولو ما رد أو رفض مواضيعنا نروح للسيرفرات العامة.
   رقم السيرفر ينحط بأول خانة من رمز الغرفة عشان اللي يدخل يروح لنفس السيرفر. */
(() => {
const SH = (globalThis.SH = globalThis.SH || {});
/* الترتيب ثابت: الجديد ينضاف بالآخر بس، لأن رمز الغرفة يعتمد على مكان السيرفر بالقائمة */
const BROKERS = [
  'wss://experiments-production-0455.up.railway.app/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt'
];

class MiniMQTT {
  constructor(url, opts) {
    this.url = url; this.o = opts; this.buf = new Uint8Array(0); this.pid = 1; this.ok = false;
    this.te = new TextEncoder(); this.td = new TextDecoder(); this.acks = new Map();
  }
  str(s) { const b = this.te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  pkt(type, body) {
    const len = []; let n = body.length;
    do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0);
    const out = new Uint8Array(1 + len.length + body.length);
    out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
    return out;
  }
  open(ms) {
    return new Promise((res, rej) => {
      let done = false;
      const fail = e => { if (!done) { done = true; rej(e); } try { this.ws.close(); } catch (e2) {} };
      try { this.ws = new WebSocket(this.url, ['mqtt']); } catch (e) { return fail(e); }
      this.ws.binaryType = 'arraybuffer';
      const timer = setTimeout(() => fail(new Error('timeout')), ms || 6000);
      this.ws.onopen = () => {
        const o = this.o, will = o.will;
        const body = [...this.str('MQTT'), 4, 0x02 | (will ? 0x04 : 0), 0, 20, ...this.str(o.clientId)];
        if (will) body.push(...this.str(will.topic), ...this.str(will.msg));
        this.send(this.pkt(0x10, body));
      };
      this.onConnack = rc => {
        clearTimeout(timer);
        if (rc === 0) { done = true; this.ok = true; this.ping = setInterval(() => this.send(new Uint8Array([0xC0, 0])), 8000); res(); }
        else fail(new Error('refused ' + rc));
      };
      this.ws.onmessage = e => this.rx(new Uint8Array(e.data));
      this.ws.onerror = () => fail(new Error('ws error'));
      this.ws.onclose = () => {
        clearTimeout(timer); clearInterval(this.ping);
        const was = this.ok; this.ok = false;
        for (const f of this.acks.values()) f(null);
        this.acks.clear();
        if (!done) fail(new Error('closed'));
        else if (was && this.o.onClose) this.o.onClose();
      };
    });
  }
  send(bytes) { try { if (this.ws && this.ws.readyState === 1) this.ws.send(bytes); } catch (e) {} }
  rx(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length);
    b.set(this.buf); b.set(chunk, this.buf.length);
    let off = 0;
    while (b.length - off >= 2) {
      let mul = 1, len = 0, i = off + 1, byte, short = false;
      do { if (i >= b.length) { short = true; break; } byte = b[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128 && mul < 268435456);
      if (short || b.length < i + len) break;
      const h = b[off], body = b.subarray(i, i + len);
      off = i + len;
      try { this.handle(h, body); } catch (e) { if (typeof console !== 'undefined') console.error(e); }
    }
    this.buf = b.slice(off);
  }
  handle(h, p) {
    const type = h >> 4;
    if (type === 2) { if (this.onConnack) this.onConnack(p[1]); }
    else if (type === 9) {                                   /* SUBACK: نعرف إذا السيرفر قبل المواضيع */
      const id = (p[0] << 8) | p[1], f = this.acks.get(id);
      if (f) { this.acks.delete(id); f(Array.from(p.subarray(2))); }
    } else if (type === 3) {
      const qos = (h >> 1) & 3, tl = (p[0] << 8) | p[1];
      const topic = this.td.decode(p.subarray(2, 2 + tl));
      let i = 2 + tl;
      if (qos) { const id = (p[i] << 8) | p[i + 1]; i += 2; if (qos === 1) this.send(this.pkt(0x40, [id >> 8, id & 255])); }
      let msg;
      try { msg = this.td.decode(p.subarray(i)); } catch (e) { return; }
      if (this.o.onMessage) this.o.onMessage(topic, msg, !!(h & 1));
    }
  }
  nextId() { this.pid = (this.pid % 65000) + 1; return this.pid; }
  subscribe(topics) {
    const id = this.nextId(), body = [id >> 8, id & 255];
    for (const t of topics) body.push(...this.str(t), 0);
    return new Promise(res => {
      const timer = setTimeout(() => { this.acks.delete(id); res(null); }, 5000);
      this.acks.set(id, codes => { clearTimeout(timer); res(codes); });
      this.send(this.pkt(0x82, body));
    });
  }
  unsubscribe(topics) { const id = this.nextId(), body = [id >> 8, id & 255]; for (const t of topics) body.push(...this.str(t)); this.send(this.pkt(0xA2, body)); }
  publish(topic, msg, retain) {
    const t = this.str(topic), m = this.te.encode(msg), body = new Uint8Array(t.length + m.length);
    body.set(t); body.set(m, t.length);
    this.send(this.pkt(0x30 | (retain ? 1 : 0), body));
  }
  close() { this.o.onClose = null; this.ok = false; try { this.send(new Uint8Array([0xE0, 0])); this.ws.close(); } catch (e) {} clearInterval(this.ping); }
}

/* bus.connect يجرب السيرفرات بالترتيب، ويتأكد إن السيرفر يقبل اشتراكنا قبل ما يعتمده */
function createBus(list) {
  list = list && list.length ? list : BROKERS;
  let c = null, gen = 0;
  const bus = {
    onmsg: null, onstatus: null, brokers: list, index: -1,
    async connect(o) {
      const my = ++gen;
      if (c) { const old = c; c = null; old.close(); }
      const order = o.index !== undefined && o.index !== null ? [o.index] : list.map((_, i) => i);
      for (const i of order) {
        if (i < 0 || i >= list.length) continue;
        const k = new MiniMQTT(list[i], {
          clientId: o.clientId, will: o.will || null,
          onMessage: (t, m, r) => { if (c === k && bus.onmsg) bus.onmsg(t, m, r); },
          onClose: () => { if (c === k) { c = null; if (bus.onstatus) bus.onstatus('lost'); } }
        });
        try { await k.open(order.length > 1 ? 4000 : 7000); } catch (e) { if (my !== gen) throw new Error('superseded'); continue; }
        if (my !== gen) { k.close(); throw new Error('superseded'); }
        c = k;
        const codes = await k.subscribe(o.topics);
        if (my !== gen) throw new Error('superseded');
        if (!codes || codes.some(x => x & 0x80)) { c = null; k.close(); continue; }
        bus.index = i;
        if (bus.onstatus) bus.onstatus('online');
        return i;
      }
      throw new Error('offline');
    },
    close() { gen++; if (c) { const old = c; c = null; old.close(); } bus.index = -1; },
    get ok() { return !!(c && c.ok); },
    pub(topic, msg, retain) { if (c && c.ok) c.publish(topic, String(msg), !!retain); },
    sub(topics) { return c && c.ok ? c.subscribe(topics) : Promise.resolve(null); },
    unsub(topics) { if (c && c.ok) c.unsubscribe(topics); }
  };
  return bus;
}

SH.Net = { createBus, BROKERS, MiniMQTT };
})();
