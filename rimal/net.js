'use strict';
/* حرب الرمال: اللعب أونلاين ضد صاحبك.
   • يتصل بسيرفر MQTT عام ومجاني عن طريق WebSocket، بدون سيرفر خاص.
   • اللي يسوّي الغرفة (المضيف) يشغّل المعركة كلها عنده، ويرسل لصاحبه اللي يشوفه ٥ مرات بالثانية.
   • صاحبه يرسل أوامره بس، والمضيف ينفّذها.
   • أول رقم من رقم الغرفة يحدد أي سيرفر، عشان الاثنين يتصلون بنفس السيرفر.
*/
(() => {
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt'
];
const VER = 'rimal1';

/* ============ عميل MQTT 3.1.1 صغير ============ */
class MiniMQTT {
  constructor(url, opts) {
    this.url = url; this.o = opts; this.buf = new Uint8Array(0); this.pid = 1; this.ok = false;
    this.te = new TextEncoder(); this.td = new TextDecoder();
  }
  str(s) { const b = this.te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  pkt(type, body) {
    const len = []; let n = body.length;
    do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0);
    const out = new Uint8Array(1 + len.length + body.length);
    out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
    return out;
  }
  open() {
    return new Promise((res, rej) => {
      let done = false;
      const fail = e => { if (!done) { done = true; rej(e); } try { this.ws.close(); } catch {} };
      try { this.ws = new WebSocket(this.url, ['mqtt']); } catch (e) { return fail(e); }
      this.ws.binaryType = 'arraybuffer';
      const timer = setTimeout(() => fail(new Error('timeout')), 7000);
      this.ws.onopen = () => {
        const o = this.o, will = o.will;
        const flags = 0x02 | (will ? 0x04 : 0);
        const body = [...this.str('MQTT'), 4, flags, 0, 45, ...this.str(o.clientId)];
        if (will) body.push(...this.str(will.topic), ...this.str(will.msg));
        this.send(this.pkt(0x10, body));
      };
      this.onConnack = rc => {
        clearTimeout(timer);
        if (rc === 0) { done = true; this.ok = true; this.lastRx = Date.now(); this.ping = setInterval(() => this.keep(), 15000); res(); }
        else fail(new Error('refused ' + rc));
      };
      this.ws.onmessage = e => this.rx(new Uint8Array(e.data));
      this.ws.onerror = () => fail(new Error('ws error'));
      this.ws.onclose = () => {
        clearTimeout(timer); clearInterval(this.ping);
        const was = this.ok; this.ok = false;
        if (!done) fail(new Error('closed'));
        else if (was && this.o.onClose) this.o.onClose();
      };
    });
  }
  keep() {
    if (Date.now() - this.lastRx > 50000) { try { this.ws.close(); } catch {} return; }
    this.send(new Uint8Array([0xC0, 0]));
  }
  send(bytes) { try { if (this.ws && this.ws.readyState === 1) this.ws.send(bytes); } catch {} }
  rx(chunk) {
    this.lastRx = Date.now();
    const b = new Uint8Array(this.buf.length + chunk.length);
    b.set(this.buf); b.set(chunk, this.buf.length);
    let off = 0;
    while (b.length - off >= 2) {
      let mul = 1, len = 0, i = off + 1, byte;
      do { if (i >= b.length) { this.buf = b.slice(off); return; } byte = b[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128 && mul < 268435456);
      if (b.length < i + len) break;
      this.handle(b[off], b.subarray(i, i + len));
      off = i + len;
    }
    this.buf = b.slice(off);
  }
  handle(h, p) {
    const type = h >> 4;
    if (type === 2) this.onConnack && this.onConnack(p[1]);
    else if (type === 3) {
      const qos = (h >> 1) & 3, tl = (p[0] << 8) | p[1];
      const topic = this.td.decode(p.subarray(2, 2 + tl));
      let i = 2 + tl;
      if (qos) { const id = (p[i] << 8) | p[i + 1]; i += 2; if (qos === 1) this.send(this.pkt(0x40, [id >> 8, id & 255])); }
      let msg; try { msg = this.td.decode(p.subarray(i)); } catch { return; }
      this.o.onMessage && this.o.onMessage(topic, msg, !!(h & 1));
    }
  }
  nextId() { this.pid = (this.pid % 65000) + 1; return [this.pid >> 8, this.pid & 255]; }
  subscribe(topics) { if (!topics.length) return; const body = [...this.nextId()]; for (const t of topics) body.push(...this.str(t), 0); this.send(this.pkt(0x82, body)); }
  unsubscribe(topics) { if (!topics.length) return; const body = [...this.nextId()]; for (const t of topics) body.push(...this.str(t)); this.send(this.pkt(0xA2, body)); }
  publish(topic, msg, retain) { this.send(this.pkt(0x30 | (retain ? 1 : 0), [...this.str(topic), ...this.te.encode(msg)])); }
  close() { this.o.onClose = null; try { this.send(new Uint8Array([0xE0, 0])); this.ws.close(); } catch {} clearInterval(this.ping); }
}

const N = {
  c: null, code: '', role: '', cb: null, closed: true, tries: 0, rt: 0, url: '',
  override() { return new URLSearchParams(location.search).get('broker'); },
  emit(k, v) { try { this.cb && this.cb(k, v); } catch (e) { console.warn(e); } },
  topic(dir) { return `${VER}/${this.code}/${dir}`; },
  host(cb) {
    this.stop(); this.role = 'host'; this.cb = cb; this.closed = false; this.code = '';
    this.firstConnect(BROKERS.map((u, i) => [u, i]));
  },
  join(code, cb) {
    this.stop(); this.role = 'guest'; this.cb = cb; this.closed = false; this.code = String(code);
    const i = Math.max(0, Math.min(BROKERS.length - 1, (+this.code[0] || 1) - 1));
    this.firstConnect([[BROKERS[i], i]]);
  },
  async firstConnect(list) {
    const o = this.override(); if (o) list = [[o, 0]];
    this.emit('status', 'connecting');
    for (const [url, i] of list) {
      if (this.closed) return;
      if (this.role === 'host') this.code = String(i + 1) + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
      if (await this.open(url)) { if (this.role === 'host') this.emit('code', this.code); return; }
    }
    this.emit('status', 'offline');
    if (this.role === 'guest') this.retry();
  },
  async open(url) {
    const c = new MiniMQTT(url, {
      clientId: 'rm_' + Math.random().toString(36).slice(2, 12),
      onMessage: (t, m) => { if (this.c !== c) return; let o; try { o = JSON.parse(m); } catch { return; } this.emit('msg', o); },
      onClose: () => this.lost(c)
    });
    try { await c.open(); } catch (e) { return false; }
    if (this.closed) { c.close(); return false; }
    this.c = c; this.url = url; this.tries = 0;
    c.subscribe([this.topic(this.role === 'host' ? 'c' : 's')]);
    this.emit('status', 'online');
    return true;
  },
  lost(c) { if (this.c !== c) return; this.c = null; this.emit('status', 'lost'); this.retry(); },
  retry() {
    if (this.closed) return; clearTimeout(this.rt);
    this.rt = setTimeout(async () => { if (this.closed) return; if (!(await this.open(this.override() || this.url || BROKERS[(+this.code[0] || 1) - 1]))) this.retry(); }, Math.min(15000, 1500 * 2 ** this.tries++));
  },
  send(o) { if (this.c && this.c.ok) this.c.publish(this.topic(this.role === 'host' ? 's' : 'c'), JSON.stringify(o)); },
  stop() { this.closed = true; clearTimeout(this.rt); if (this.c) this.c.close(); this.c = null; this.role = ''; }
};
window.RimalNet = N;
})();
