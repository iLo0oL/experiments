'use strict';
/* سراديب: الصوت. كل شي مصنوع بالكود (WebAudio) — ما فيه ولا ملف صوتي.
   • المؤثرات: كل اسم له «وصفة» صغيرة من مذبذبات وضجيج وأغلفة. الأصوات اللي تتكرر كثير (ضربة، عملة، سهم…)
     تتغير نغمتها شوي كل مرة ولها حد أدنى بين كل تشغيلين وحد أعلى للأصوات المتزامنة، عشان ٤٠ وحش يموتون مع بعض ما يخربون السماعة.
   • الموسيقى: أربع حلقات تشيبتون على مقام الحجاز (ري): نبضتين للّحن + باص مثلث + إيقاع دُم/تَك، يجدولها مؤقّت يسبق الوقت بشوي.
   • ما ينشأ أي شي قبل Audio.unlock() من لمسة المستخدم، وكل الدوال ساكتة وما ترمي أخطاء لو الصوت مو متاح.

   SRD.Audio.unlock()                      first user gesture; safe to call again (resumes a suspended context)
   SRD.Audio.sfx(name, {vol, pan})         vol 0..2 (default 1), pan -1..1
   SRD.Audio.music(name | null)            'menu' | 'battle' | 'boss' | 'shop'; same name again = no-op; remembered while locked/muted
   SRD.Audio.set({sfx, music})             0..1 each (true = default level, false = 0); applies at once
   SRD.Audio.fx(list, listener)            drained sim.fx → sounds (quieter with distance from listener {x,y,slot?})
   extras: Audio.names, Audio.tracks, Audio.stats(), Audio.render(name | [names], {dur, step}) → Promise (offline render, tests)
*/
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const G = globalThis;
const Ctx = G.AudioContext || G.webkitAudioContext || null;
const OffCtx = G.OfflineAudioContext || G.webkitOfflineAudioContext || null;
const DOC = typeof document !== 'undefined' ? document : null;

const DEF = { sfx: 0.8, music: 0.35 };
const LOOK = 0.32;             // seconds of music scheduled ahead of the audio clock
const TICK = 50;               // ms between scheduler runs
const CAP = [10, 14, 18];      // max simultaneous sfx voices for priority 0 (spam) / 1 (normal) / 2 (important)
const POLY = 5;                // max simultaneous voices of one name
const GAP = 0.04;              // default min seconds between two plays of the same name
const TRIM = { sfx: 1.0, music: 1.0, out: 0.62 };   // gain staging (out undoes the compressor's built-in make-up gain)

const noop = () => {};
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);          // midi note → Hz
const nowMs = () => (G.performance && G.performance.now ? G.performance.now() : Date.now());

/* ───────────────────────── rig: buses → compressor → soft clip → destination ───────────────────────── */

function pulseWave(ac, duty) {   // band-limited pulse with the given duty cycle (NES-style 25% / 12.5%)
  const n = 40, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    const a = 2 / (Math.PI * k);
    re[k] = a * Math.sin(2 * Math.PI * k * duty);
    im[k] = a * (1 - Math.cos(2 * Math.PI * k * duty));
  }
  return ac.createPeriodicWave(re, im);
}
function bassWave(ac) {          // triangle + a few low harmonics so the bass survives phone speakers
  const n = 16, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k += 2) im[k] = (8 / (Math.PI * Math.PI)) * ((k >> 1) & 1 ? -1 : 1) / (k * k);
  im[2] += 0.3; im[3] += 0.22; im[4] += 0.12; im[5] += 0.08; im[6] += 0.04;
  return ac.createPeriodicWave(re, im);
}
let clipCurve = null;
function softClip() {            // straight below 0.6, then bends towards 0.885: nothing ever leaves louder than that
  if (clipCurve) return clipCurve;
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  return (clipCurve = c);
}

function makeRig(ac) {
  const R = { ac, W: {} };
  const sr = ac.sampleRate, nz = ac.createBuffer(1, Math.floor(sr * 2), sr), d = nz.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  R.nz = nz;
  R.W.p25 = pulseWave(ac, 0.25); R.W.p12 = pulseWave(ac, 0.125); R.W.bass = bassWave(ac);
  R.sfx = ac.createGain(); R.mus = ac.createGain();
  R.lp = ac.createBiquadFilter(); R.lp.type = 'lowpass'; R.lp.frequency.value = 6800; R.lp.Q.value = 0.5;   // takes the edge off the pulses
  R.comp = ac.createDynamicsCompressor();
  R.comp.threshold.value = -15; R.comp.knee.value = 9; R.comp.ratio.value = 9;
  R.comp.attack.value = 0.002; R.comp.release.value = 0.12;
  R.trim = ac.createGain(); R.trim.gain.value = TRIM.out;
  R.clip = ac.createWaveShaper(); R.clip.curve = softClip();
  R.master = ac.createGain();    // only used to fade when the page hides / shows
  R.sfx.connect(R.comp); R.mus.connect(R.lp); R.lp.connect(R.comp);
  R.comp.connect(R.trim); R.trim.connect(R.clip); R.clip.connect(R.master); R.master.connect(ac.destination);
  return R;
}

/* ───────────────────────── synth primitives ─────────────────────────
   K (kit) = { ac, out, nz, W, p, end, last } — everything is created on K.ac and connected to K.out,
   so the same recipes run on the live context and on an OfflineAudioContext.
   opts: v peak gain · a attack · h hold-then-release shape (else percussive decay) · r release · sus/dc sustain level / decay time
         f2 (+fd, lin) pitch sweep · w wave · lp/lp2 low-pass (sweep) · vib [rateHz, cents, delay] · to destination node */

function env(g, t, d, v, o) {
  const a = Math.min(o.a == null ? 0.004 : o.a, d * 0.5);
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(v, t + a);
  if (o.h) {
    const r = Math.min(o.r || 0.03, (d - a) * 0.9), s = o.sus || 1;
    if (s !== 1) g.linearRampToValueAtTime(v * s, Math.min(t + a + (o.dc || 0.08), t + d - r));
    g.setValueAtTime(v * s, t + d - r);
    g.linearRampToValueAtTime(0, t + d);
  } else {
    g.exponentialRampToValueAtTime(v * 0.012 + 1e-5, t + d);
    g.linearRampToValueAtTime(0, t + d + 0.012);
  }
}
function done(K, src, end) { if (end > K.end) { K.end = end; K.last = src; } }

function vibCurve(rate, cents, dur) {
  const n = Math.max(3, Math.ceil(dur * 64)), c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * dur; c[i] = cents * Math.min(1, x * 5) * Math.sin(2 * Math.PI * rate * x); }
  return c;
}

function tone(K, t, d, f, o) {
  const ac = K.ac, os = ac.createOscillator(), g = ac.createGain(), w = o.w || 'square', p = K.p;
  if (K.W[w]) os.setPeriodicWave(K.W[w]); else os.type = w;
  os.frequency.setValueAtTime(f * p, t);
  if (o.f2) {
    if (o.lin) os.frequency.linearRampToValueAtTime(o.f2 * p, t + (o.fd || d));
    else os.frequency.exponentialRampToValueAtTime(o.f2 * p, t + (o.fd || d));
  }
  if (o.vib && d > o.vib[2] + 0.06) os.detune.setValueCurveAtTime(vibCurve(o.vib[0], o.vib[1], d - o.vib[2]), t + o.vib[2], d - o.vib[2]);
  env(g.gain, t, d, o.v == null ? 0.2 : o.v, o);
  let src = os;
  if (o.lp) {
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 0.7;
    fl.frequency.setValueAtTime(o.lp, t);
    if (o.lp2) fl.frequency.exponentialRampToValueAtTime(o.lp2, t + d);
    os.connect(fl); src = fl;
  }
  src.connect(g); g.connect(o.to || K.out);
  os.start(t); os.stop(t + d + 0.04);
  done(K, os, t + d + 0.02);
}

function noise(K, t, d, o) {
  const ac = K.ac, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = K.nz; s.loop = true;
  fl.type = o.ft || 'lowpass'; fl.Q.value = o.q || 0.7;
  fl.frequency.setValueAtTime(o.f * K.p, t);
  if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2 * K.p, t + (o.fd || d));
  env(g.gain, t, d, o.v == null ? 0.2 : o.v, o);
  s.connect(fl); fl.connect(g); g.connect(o.to || K.out);
  s.start(t, Math.random() * 1.9); s.stop(t + d + 0.04);
  done(K, s, t + d + 0.02);
}

/* ───────────────────────── sound effects ───────────────────────── */

const SFX = {
  ui_click(K, t) {
    tone(K, t, 0.04, 1400, { f2: 1000, v: 0.2 });
    tone(K, t, 0.025, 2800, { w: 'sine', v: 0.1 });
  },
  ui_back(K, t) {
    tone(K, t, 0.06, hz(76), { w: 'p25', v: 0.18, h: 1 });
    tone(K, t + 0.06, 0.1, hz(71), { w: 'p25', v: 0.18 });
  },
  ui_error(K, t) {
    tone(K, t, 0.09, 155, { w: 'sawtooth', v: 0.3, h: 1, lp: 1500 });
    tone(K, t + 0.13, 0.17, 117, { w: 'sawtooth', v: 0.3, h: 1, lp: 1500 });
  },
  buy(K, t) {                     // drawer tick + three bright notes up
    noise(K, t, 0.03, { ft: 'highpass', f: 6000, v: 0.2 });
    tone(K, t + 0.02, 0.06, hz(88), { w: 'p25', v: 0.18, h: 1 });
    tone(K, t + 0.08, 0.06, hz(91), { w: 'p25', v: 0.18, h: 1 });
    tone(K, t + 0.14, 0.34, hz(95), { w: 'p25', v: 0.2 });
    tone(K, t + 0.14, 0.4, hz(107), { w: 'sine', v: 0.07 });
  },
  reroll(K, t) {                  // shuffled cards
    [520, 780, 620, 930, 700, 1040].forEach((f, i) => tone(K, t + i * 0.045, 0.05, f, { w: 'triangle', v: 0.3 }));
    noise(K, t, 0.28, { ft: 'bandpass', f: 1800, f2: 3600, q: 2, v: 0.12, a: 0.05 });
  },
  coin(K, t) {                    // B5 → E6
    tone(K, t, 0.065, hz(83), { v: 0.17, h: 1, r: 0.015 });
    tone(K, t + 0.06, 0.28, hz(88), { v: 0.17 });
  },
  heart(K, t) {                   // soft rising triad
    [72, 76, 79, 84].forEach((m, i) => tone(K, t + i * 0.075, i === 3 ? 0.34 : 0.16, hz(m), { w: 'triangle', v: 0.34, a: 0.01 }));
    tone(K, t + 0.225, 0.3, hz(96), { w: 'sine', v: 0.08, a: 0.02 });
  },
  swing(K, t) {
    noise(K, t, 0.15, { ft: 'bandpass', f: 500, f2: 2900, q: 1.4, v: 0.6, a: 0.05 });
  },
  arrow(K, t) {
    tone(K, t, 0.06, 1700, { w: 'triangle', f2: 700, v: 0.3, a: 0.002 });
    noise(K, t, 0.05, { ft: 'highpass', f: 4500, v: 0.16, a: 0.004 });
  },
  fire(K, t) {
    noise(K, t, 0.26, { ft: 'bandpass', f: 260, f2: 2300, q: 1.1, v: 0.5, a: 0.17 });
    tone(K, t, 0.22, 110, { w: 'sawtooth', f2: 420, v: 0.14, a: 0.13, lp: 1500 });
  },
  bolt(K, t) {
    tone(K, t, 0.14, 1500, { w: 'sine', f2: 520, v: 0.32, a: 0.012 });
    tone(K, t, 0.09, 3000, { w: 'sine', f2: 1040, v: 0.07, a: 0.01 });
  },
  hit(K, t) {
    noise(K, t, 0.07, { f: 1900, f2: 350, v: 0.55, a: 0.001 });
    tone(K, t, 0.08, 210, { w: 'sine', f2: 70, v: 0.4, a: 0.001 });
  },
  crit(K, t) {
    noise(K, t, 0.1, { ft: 'bandpass', f: 4200, f2: 2200, q: 0.9, v: 0.6, a: 0.001 });
    tone(K, t, 0.11, 1750, { f2: 820, v: 0.17, a: 0.001 });
    tone(K, t + 0.02, 0.17, 2637, { w: 'sine', v: 0.14 });
  },
  kill(K, t) {
    tone(K, t, 0.17, 920, { f2: 120, v: 0.2, a: 0.002 });
    noise(K, t, 0.09, { f: 2500, f2: 500, v: 0.22 });
  },
  explode(K, t) {
    noise(K, t, 0.55, { f: 1100, f2: 70, v: 0.8, a: 0.004 });
    tone(K, t, 0.42, 120, { w: 'sine', f2: 32, v: 0.6, a: 0.003 });
    noise(K, t, 0.06, { ft: 'highpass', f: 2500, v: 0.25 });
  },
  hurt(K, t) {
    tone(K, t, 0.19, 165, { f2: 88, v: 0.5, a: 0.003, lp: 650 });
    noise(K, t, 0.05, { f: 800, v: 0.3 });
  },
  down(K, t) {
    tone(K, t, 0.15, hz(67), { w: 'p25', v: 0.2, h: 1 });
    tone(K, t + 0.15, 0.15, hz(63), { w: 'p25', v: 0.2, h: 1 });
    tone(K, t + 0.3, 0.5, hz(55), { w: 'p25', f2: hz(50), v: 0.2, vib: [7, 30, 0.08] });
    tone(K, t + 0.3, 0.5, hz(43), { w: 'triangle', f2: hz(38), v: 0.3 });
  },
  revive(K, t) {
    tone(K, t, 0.2, 220, { w: 'triangle', f2: 880, v: 0.32, a: 0.02 });
    tone(K, t + 0.2, 0.09, hz(81), { w: 'p25', v: 0.18, h: 1 });
    tone(K, t + 0.29, 0.34, hz(86), { w: 'p25', v: 0.18 });
    tone(K, t + 0.29, 0.4, hz(98), { w: 'sine', v: 0.08 });
  },
  special_knight(K, t) {          // big swish, rising saw, then a clang
    noise(K, t, 0.26, { ft: 'bandpass', f: 350, f2: 4200, q: 1.2, v: 0.7, a: 0.1 });
    tone(K, t, 0.2, 180, { w: 'sawtooth', f2: 760, v: 0.2, a: 0.08, lp: 2400 });
    tone(K, t + 0.2, 0.28, 1760, { v: 0.14 });
    tone(K, t + 0.2, 0.22, 2640, { v: 0.08 });
    noise(K, t + 0.2, 0.08, { ft: 'highpass', f: 3000, v: 0.3 });
  },
  special_archer(K, t) {          // seven quick plucks
    for (let i = 0; i < 7; i++) {
      tone(K, t + i * 0.035, 0.07, 1500 + i * 110, { w: 'triangle', f2: 800 + i * 60, v: 0.26, a: 0.002 });
      noise(K, t + i * 0.035, 0.04, { ft: 'highpass', f: 5000, v: 0.1, a: 0.003 });
    }
    noise(K, t, 0.3, { ft: 'bandpass', f: 900, f2: 2600, q: 1, v: 0.2, a: 0.1 });
  },
  special_mage(K, t) {            // falling whistle (0.56 s, the meteor's delay) then a low boom
    tone(K, t, 0.56, 1900, { w: 'sine', f2: 240, v: 0.28, a: 0.03, h: 1 });
    tone(K, t, 0.56, 1930, { w: 'triangle', f2: 250, v: 0.14, a: 0.03, h: 1 });
    noise(K, t, 0.56, { ft: 'bandpass', f: 3000, f2: 500, q: 1.5, v: 0.25, a: 0.3, h: 1 });
    noise(K, t + 0.58, 0.5, { f: 900, f2: 60, v: 0.6, a: 0.003 });
    tone(K, t + 0.58, 0.4, 100, { w: 'sine', f2: 30, v: 0.5, a: 0.003 });
  },
  special_healer(K, t) {          // shimmering water chime
    [74, 81, 86, 90, 93].forEach((m, i) => {
      tone(K, t + i * 0.09, 0.5, hz(m), { w: 'sine', v: 0.2, a: 0.012 });
      tone(K, t + i * 0.09, 0.3, hz(m - 12), { w: 'triangle', v: 0.1, a: 0.012 });
    });
    noise(K, t, 0.75, { ft: 'highpass', f: 5200, v: 0.07, a: 0.25 });
  },
  wave_start(K, t) {              // ta-ta-ta-taaa
    [[69, 66], [74, 69], [78, 74]].forEach((p, i) => {
      tone(K, t + i * 0.1, 0.09, hz(p[0]), { w: 'p25', v: 0.2, h: 1 });
      tone(K, t + i * 0.1, 0.09, hz(p[1]), { w: 'p12', v: 0.12, h: 1 });
    });
    tone(K, t + 0.3, 0.45, hz(81), { w: 'p25', v: 0.2, h: 1, r: 0.2, vib: [6.5, 18, 0.12] });
    tone(K, t + 0.3, 0.45, hz(78), { w: 'p12', v: 0.12, h: 1, r: 0.2 });
    tone(K, t + 0.3, 0.45, hz(50), { w: 'triangle', v: 0.3, h: 1, r: 0.2 });
    drum(K, t, 'D', 0.8); drum(K, t + 0.3, 'D', 1);
  },
  wave_clear(K, t) {              // happy two-octave arpeggio + chord
    [74, 78, 81, 86, 90, 93].forEach((m, i) => tone(K, t + i * 0.065, 0.075, hz(m), { w: 'p25', v: 0.18, h: 1 }));
    [86, 90, 93].forEach((m) => tone(K, t + 0.39, 0.5, hz(m), { w: 'p25', v: 0.11 }));
    tone(K, t + 0.39, 0.55, hz(98), { w: 'sine', v: 0.08 });
    tone(K, t + 0.39, 0.4, hz(50), { w: 'triangle', v: 0.3 });
  },
  boss_warn(K, t) {               // Eb2 … D2
    [[39, 0, 0.55], [38, 0.62, 1.0]].forEach((n) => {
      const f = hz(n[0]), s = t + n[1], d = n[2];
      tone(K, s, d, f, { w: 'sawtooth', v: 0.45, h: 1, a: 0.03, r: 0.25, lp: 560, lp2: 260 });
      tone(K, s, d, f * 1.011, { w: 'sawtooth', v: 0.32, h: 1, a: 0.03, r: 0.25, lp: 560, lp2: 260 });
      tone(K, s, d, f * 2, { w: 'p25', v: 0.1, h: 1, a: 0.05, r: 0.25, lp: 1100 });
      tone(K, s, 0.3, 95, { w: 'sine', f2: 40, v: 0.6, a: 0.002 });
      noise(K, s, 0.22, { f: 420, f2: 120, v: 0.5, a: 0.002 });
    });
  },
  boss_die(K, t) {                // long falling rumble, a few thumps, sparkle on top
    noise(K, t, 1.5, { f: 1400, f2: 50, v: 0.6, a: 0.01 });
    tone(K, t, 1.4, 260, { w: 'sawtooth', f2: 28, v: 0.3, lp: 1800, lp2: 200 });
    [0, 0.28, 0.56, 0.9].forEach((at) => {
      tone(K, t + at, 0.3, 130, { w: 'sine', f2: 35, v: 0.55, a: 0.003 });
      noise(K, t + at, 0.2, { f: 700, f2: 150, v: 0.4, a: 0.003 });
    });
    [86, 93, 90, 98, 93, 102, 98, 105, 110].forEach((m, i) => tone(K, t + 0.7 + i * 0.12, 0.26, hz(m), { w: i & 1 ? 'triangle' : 'sine', v: 0.13 }));
    [86, 93, 98].forEach((m) => tone(K, t + 1.75, 0.5, hz(m), { w: 'sine', v: 0.1, a: 0.02 }));
  },
  spawn(K, t) {
    tone(K, t, 0.26, 95, { w: 'triangle', f2: 310, v: 0.4, a: 0.08 });
    noise(K, t, 0.24, { ft: 'bandpass', f: 500, f2: 1600, q: 3, v: 0.25, a: 0.1 });
  },
  shop_open(K, t) {               // three little bells
    [81, 86, 90].forEach((m, i) => {
      const f = hz(m), s = t + i * 0.12;
      tone(K, s, 0.45, f, { w: 'sine', v: 0.24, a: 0.002 });
      tone(K, s, 0.2, f * 2.76, { w: 'sine', v: 0.06, a: 0.002 });
      tone(K, s, 0.1, f * 4.1, { w: 'sine', v: 0.03, a: 0.002 });
      tone(K, s, 0.3, f, { w: 'triangle', v: 0.08, a: 0.002 });
    });
  },
  descend(K, t) {                 // stairs going down the Hijaz scale, then a thud
    [74, 72, 70, 69, 67, 66, 63, 62].forEach((m, i) => {
      tone(K, t + i * 0.075, 0.09, hz(m), { w: 'triangle', v: 0.3, a: 0.004 });
      tone(K, t + i * 0.075, 0.07, hz(m - 12), { w: 'p25', v: 0.1, lp: 2400 - i * 220 });
    });
    tone(K, t + 0.6, 0.3, 110, { w: 'sine', f2: 38, v: 0.55, a: 0.003 });
    noise(K, t + 0.6, 0.25, { f: 500, f2: 100, v: 0.4, a: 0.003 });
  },
  gameover(K, t) {                // slow sad walk down to D
    [[69, 0, 0.24], [67, 0.24, 0.24], [66, 0.48, 0.24], [63, 0.72, 0.3], [62, 1.02, 0.9]].forEach((n, i) => {
      tone(K, t + n[1], n[2], hz(n[0]), { w: 'p25', v: 0.2, h: i < 4, r: 0.06, vib: [5.5, 22, 0.1] });
      tone(K, t + n[1], n[2], hz(n[0] - 12), { w: 'triangle', v: 0.2, h: i < 4, r: 0.06 });
    });
    tone(K, t, 1.0, hz(38), { w: 'bass', v: 0.3, h: 1, a: 0.02, r: 0.2 });
    tone(K, t + 1.02, 0.9, hz(38), { w: 'bass', v: 0.34, a: 0.01 });
  },
  join(K, t) {
    tone(K, t, 0.09, hz(69), { w: 'triangle', v: 0.4, h: 1 });
    tone(K, t + 0.09, 0.24, hz(74), { w: 'triangle', v: 0.4 });
    tone(K, t + 0.09, 0.2, hz(86), { w: 'sine', v: 0.08 });
  },
  leave(K, t) {
    tone(K, t, 0.1, hz(74), { w: 'triangle', v: 0.34, h: 1 });
    tone(K, t + 0.1, 0.28, hz(69), { w: 'triangle', f2: hz(67), v: 0.34 });
  },
  countdown(K, t) {
    tone(K, t, 0.1, 880, { v: 0.16, h: 1, r: 0.05 });
    tone(K, t, 0.05, 1760, { w: 'sine', v: 0.08 });
  },
  emote(K, t) {                   // bubble pop
    tone(K, t, 0.08, 420, { w: 'sine', f2: 980, v: 0.4, a: 0.005, lin: 1, h: 1, r: 0.01 });
    tone(K, t + 0.075, 0.1, 980, { w: 'sine', f2: 760, v: 0.32 });
  },
  potbreak(K, t) {                // clay shatter
    noise(K, t, 0.05, { ft: 'highpass', f: 3000, v: 0.4, a: 0.001 });
    [2300, 3400, 4700, 2900].forEach((f, i) => noise(K, t + 0.015 + i * 0.028, 0.07, { ft: 'bandpass', f, q: 9, v: 1.1, a: 0.001 }));
    tone(K, t, 0.07, 240, { w: 'triangle', f2: 110, v: 0.3, a: 0.001 });
  },
};

// random pitch spread (±fraction) for sounds that repeat a lot
SFX.special_brave = SFX.special_knight;          /* الدوّامة: نفس صوت الهجمة */
const VARY = { hit: 0.08, crit: 0.05, kill: 0.09, coin: 0.012, arrow: 0.07, swing: 0.12, fire: 0.07, bolt: 0.06,
               hurt: 0.06, explode: 0.08, spawn: 0.1, potbreak: 0.08, heart: 0.015 };
// min seconds between two plays of one name (default GAP)
const GAPS = { ui_click: 0.02, hit: 0.045, crit: 0.06, kill: 0.05, coin: 0.055, swing: 0.05, fire: 0.05, hurt: 0.09,
               explode: 0.08, spawn: 0.15, heart: 0.22, potbreak: 0.06, emote: 0.12, countdown: 0.2 };
// priority: 0 = first to be dropped when busy, 2 = always wanted (default 1)
const PRI = { hit: 0, coin: 0, arrow: 0, swing: 0, kill: 0, bolt: 0, fire: 0, spawn: 0, potbreak: 0,
              wave_start: 2, wave_clear: 2, boss_warn: 2, boss_die: 2, gameover: 2, down: 2, revive: 2, descend: 2, shop_open: 2 };
const COIN_STEPS = [0, 2, 4, 5, 7, 9, 11, 12];   // a run of coins climbs a scale

function voice(R, name, t, vol, pan, p) {
  const ac = R.ac, out = ac.createGain();
  out.gain.value = vol;
  let tail = out;
  if (pan && ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan; out.connect(tail); }
  tail.connect(R.sfx);
  const K = { ac, out, nz: R.nz, W: R.W, p, end: t, last: null };
  SFX[name](K, t);
  if (K.last) K.last.onended = () => { try { tail.disconnect(); } catch (e) {} };
  return K;
}

/* ───────────────────────── music ─────────────────────────
   Tiny MML per channel: a..g = note in the current octave, A..G = one octave above, + / - sharp / flat,
   number = length (4 = quarter, 8 = eighth, dot = ×1.5), r rest, o4 octave, < > octave down/up, l8 default length,
   v0..9 volume, q1..8 gate (eighths of the length), [ceg]4 chord, ^4 tie, | bar line (checked: 4 beats per bar).
   Drums: 16 steps per bar — D dum · T tak · k ka · h shaker · S clap · . rest; shorter strings repeat. */

const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function mml(src, warn, tag) {
  const ev = [], n = src.length;
  let i = 0, t = 0, oct = 4, L = 0.5, vol = 7, q = 7, chord = null, tie = 0;
  const num = () => { const s = i; while (i < n && src.charCodeAt(i) >= 48 && src.charCodeAt(i) <= 57) i++; return i > s ? +src.slice(s, i) : 0; };
  const len = () => { const v = num(); let b = v ? 4 / v : L, add = b; while (src[i] === '.') { add /= 2; b += add; i++; } return b; };
  while (i < n) {
    const ch = src[i++], lo = ch.toLowerCase();
    if (ch === ' ' || ch === '\n' || ch === '\t') continue;
    if (ch === '|') { if (Math.abs(t / 4 - Math.round(t / 4)) > 1e-6) warn.push(tag + ': bar line at beat ' + t.toFixed(3)); }
    else if (ch === 'o') oct = num();
    else if (ch === '>') oct++;
    else if (ch === '<') oct--;
    else if (ch === 'l') L = len();
    else if (ch === 'v') vol = num();
    else if (ch === 'q') q = num() || 7;
    else if (ch === 'r') t += len();
    else if (ch === '[') chord = [];
    else if (ch === ']' && chord) {
      const b = len();
      for (const m of chord) ev.push([t, b * q / 8, m, vol / 9]);
      tie = chord.length; t += b; chord = null;
    } else if (ch === '^') {
      const b = len();
      for (let k = 1; k <= tie && k <= ev.length; k++) ev[ev.length - k][1] += b;
      t += b;
    } else if (SEMI[lo] !== undefined) {
      let m = SEMI[lo] + 12 * (oct + 1 + (ch !== lo ? 1 : 0));
      if (src[i] === '+' || src[i] === '#') { m++; i++; } else if (src[i] === '-') { m--; i++; }
      if (chord) chord.push(m);
      else { const b = len(); ev.push([t, b * q / 8, m, vol / 9]); tie = 1; t += b; }
    } else warn.push(tag + ': unexpected "' + ch + '"');
  }
  return { ev, len: t };
}

const bars = (pre, ...b) => pre + ' ' + b.join(' | ');
const rep = (s, n) => (s + ' ').repeat(n);
// accompaniment figures, written from octave 3 (arps) / octave 2 (bass); chords of D Hijaz: D · Eb · Cm · Gm
const arD = 'a D F+ D a D F+ D', arE = 'b- E- G E- b- E- G E-', arC = 'g C E- C g C E- C', arG = 'b- D G D b- D G D';
const mbD = 'd4. d a4 D4', mbE = 'e-4. e- b-4 E-4', mbC = 'C4. C G4 C4', mbG = 'g4. g D4 G4';             // menu bass
const stG = rep('r [g b- D]', 4), stC = rep('r [g C E-]', 4), stD = rep('r [a D F+]', 4), stE = rep('r [b- E- G]', 4);   // shop off-beat stabs
const bbD = 'd d16 d16 D d d d16 d16 D a', bbE = 'e- e-16 e-16 E- e- e- e-16 e-16 E- b-',                // battle bass (gallop)
      bbC = 'C C16 C16 g C C C16 C16 E- g', bbG = 'g g16 g16 G g g g16 g16 G D';
const xr1 = 'd d D d e- d D d f+ d D d e- d c+ d', xr2 = 'd d D d e- d D d g f+ e- f+ g f+ e- d',       // boss pedal riff
      xr3 = 'e- e- E- e- g e- E- e- b- e- E- e- g e- d e-', xr4 = 'd d D d e- d D d b- a g f+ e- d c+ d';
const xbD = 'd d D d d d D d', xbE = 'e- e- E- e- e- e- E- e-', xbG = 'g g G g g g G g', xbC = 'C C g C C C g C';   // boss bass
const xRiff = bars('o4 l16 v6', xr1, xr2, xr3, xr4), xBass = bars('o2 l8', xbD, xbD, xbE, xbD);
const xDr = rep('D.kkT.kkD.D.T.kk', 3) + 'D.kkT.kkD.D.TTTT';

// each section = [lead 1, lead 2, bass, drums]; w = waves of the two leads; echo = [delay in beats, send, feedback] on lead 1
const TRACKS = {
  /* القائمة: هادية وغامضة — 16 bars */
  menu: { bpm: 92, w: ['square', 'triangle'], echo: [0.75, 0.3, 0.35], mix: [0.8, 1.5, 1, 0.55], order: ['A', 'A2', 'B', 'A3'], sec: {
    A: ['o4 l8 v7 d4 e- f+ g4 f+ e- | f+4. g a2 | b-4 a g b- a g f+ | g f+ e- f+ d2',
        '',
        bars('o2 l8', mbD, mbD, mbE, mbD),
        'D.....T.D...T...'],
    A2: ['o4 l8 v7 a4 b- C D4 C b- | a4. g b-4 a4 | g a b- a g f+ e- f+ | e-16 d16 e-16 d16 d2 r4',
         bars('o3 l8 v5', arD, arG, arE, arD),
         bars('o2 l8', mbD, mbG, mbE, mbD),
         'D.T...T.D...T.k.'],
    B: ['o4 l8 v7 c4 e- g C4 b- g | b-4 g e- g2 | e- g b- E- D4 b-4 | a b- a g f+4 r4',
        bars('o3 l8 v5', arC, arC, arE, arD),
        bars('o2 l8', mbC, mbC, mbE, mbD),
        'D.T...T.D...T.k.'],
    A3: ['o4 l8 v7 d4 e- f+ g4 f+ e- | f+4. g a4 D4 | C b- a g b- a g e- | f+ e- d2.',
         bars('o3 l8 v5', arD, arD, 'b- E- G E- g C E- C', 'a D F+ D a4 r4'),
         bars('o2 l8', mbD, mbD, 'e-4 b-4 C4 G4', 'd4. d a4 d4'),
         rep('D.T...T.D...T.k.', 3) + 'D.T...T.D.k.T.kk'],
  } },
  /* القتال: سريع ومتحمس — 32 bars */
  battle: { bpm: 138, w: ['p25', 'p12'], echo: [0.75, 0.2, 0.3], mix: [1, 1, 1, 0.8], order: ['I', 'A', 'A2', 'B', 'A', 'C', 'A2', 'E'], sec: {
    I: ['o4 l16 v6 d d a d e- d a d f+ d a d e- d a d | d d a d e- d a d g d a d f+ d e- d | e- e- b- e- g e- b- e- E- e- b- e- g e- b- e- | d d a d e- d a d b- a g f+ e- d c d',
        '',
        bars('o2 l8', bbD, bbD, bbE, bbD),
        rep('D...T...D.D.T...', 3) + 'D.kkT.kkD.TkTkTT'],
    A: ['o4 l8 v7 a4 a16 b-16 a16 g16 f+ g a4 | b-4 a16 g16 f+16 g16 a2 | C4 C16 D16 C16 b-16 a b- C4 | b-16 a16 g16 f+16 e-16 f+16 g16 a16 f+4 d4',
        bars('o3 l8 v4', arD, arD, arC, arD),
        bars('o2 l8', bbD, bbD, bbC, bbD),
        'D.kkT.k.D.D.T.kk'],
    A2: ['o4 l8 v7 D4 D16 E-16 D16 C16 b- C D4 | E-4 D16 C16 b-16 C16 D2 | G F+ E- D E- D C b- | a16 b-16 C16 b-16 a16 g16 f+16 g16 a4 D4',
         bars('o3 l8 v4', arD, arD, arE, arD),
         bars('o2 l8', bbD, bbD, bbE, bbD),
         rep('D.kkT.k.D.D.T.kk', 3) + 'D.kkT.kkD.D.TkTk'],
    B: ['o4 l8 v7 g2 b-4 D4 | C4. b- a2 | b-2 g4 e-4 | f+4. g a C b- a',
        bars('o3 l16 v3', rep('g b- D b-', 4), rep('g b- D b-', 4), rep('g b- E- b-', 4), rep('f+ a D a', 4)),
        bars('o2 l8', bbG, bbG, bbE, bbD),
        'D..kT...D.k.T...'],
    C: ['o4 l8 v7 q5 C r C E- r C E- G | F+ r F+ E- r D C a | C r C E- r G E- C | D r a D q7 F+4 A4',
        'o4 l8 v4 q5 g r g C r g C E- | D r D C r a f+ d | g r g C r E- C g | a r f+ a q7 D4 F+4',
        bars('o2 l8', bbC, bbD, bbC, bbD),
        'D.kkT.k.D.D.T.kk'],
    E: ['o4 l16 v6 G E- b- E- G E- b- E- B- G E- G B- G E- G | A F+ D F+ A F+ D F+ D a f+ a D a f+ a | G E- b- E- G E- b- E- g e- g b- E- b- g b- | a b- a g l8 f+ e- d4 r4',
        'o3 l1 v4 q8 [b- E- G] | [a D F+] | [b- E- G] | [a D F+]2 r2',
        bars('o2 l8', bbE, bbD, bbE, 'd d16 d16 D d d4 r4'),
        rep('D.kkT.kkD.D.T.kk', 3) + 'D.kkT.kkDkDkTTTT'],
  } },
  /* الزعيم: متوتر، حجاز كار (دو دييز) — 24 bars */
  boss: { bpm: 150, w: ['p12', 'p25'], echo: [0.5, 0.14, 0.2], mix: [1.1, 1, 1.1, 1], order: ['R', 'R2', 'T', 'Rb', 'H', 'X'], sec: {
    R: [xRiff, '', xBass, xDr],
    R2: ['o4 l4 v7 a2 b- a | g f+ e- f+ | g2 b- g | f+ e- c+ d',
         bars('o4 l16 v3', xr1, xr2, xr3, xr4), xBass, 'D.k.T.kkD.D.T.k.'],
    T: ['o4 l16 v6 g g b- b- D D b- b- g g b- b- D D b- b- | a a C C E- E- C C a a C C E- E- C C | f+ f+ a a D D a a f+ f+ a a D D a a | a a D D F+ F+ D D a D F+ A A A A A',
        'o4 l1 v4 q8 d | e- | f+ | a',
        bars('o2 l8', xbG, xbC, xbD, 'l16 d d D D d d D D d d D D D D D D'),
        rep('DkkkTkkkDkkkTkkk', 3) + 'DkDkTkTkDDDDTTTT'],
    Rb: [xRiff, 'o4 l8 v4 q4 ' + rep('a', 8) + '|' + rep('a', 8) + '|' + rep('b-', 8) + '| a a a a a a C+ C+', xBass, xDr],
    H: ['o4 l8 v7 D4 E- D C+ D E- F+ | G4 F+ E- G F+ E- D | F+4 E- D C+ D b- a | b-4 a g f+4 d4',
        bars('o4 l16 v3', xr1, xr3, xr1, xr4),
        bars('o2 l8', xbD, xbE, xbD, xbD),
        'D.kkT.kkD.D.T.kk'],
    X: ['o4 l8 v7 q4 d r4 d r4 e- r | d r4 d r4 f+ r | d r4 d r4 e- r | l16 q7 d e- f+ g a b- C+ D E- D C+ b- a g f+ e-',
        'o4 l8 v5 q4 a r4 a r4 b- r | a r4 a r4 D r | a r4 a r4 b- r | l16 q7 f+ g a b- C+ D E- F+ G F+ E- D C+ b- a g',
        'o2 l8 q4 d r4 d r4 e- r | d r4 d r4 f+ r | d r4 d r4 e- r | l16 q7 d d d d d d d d D D D D D D D D',
        rep('D.....D.....T...', 3) + 'DkkkDkkkTkTkTTTT'],
  } },
  /* الدكان: سوق خفيف على صول نهاوند (نفس نغمات الحجاز) — 16 bars */
  shop: { bpm: 104, w: ['p25', 'square'], echo: [0.5, 0.18, 0.25], mix: [0.9, 1, 1, 0.6], order: ['A', 'A2', 'B', 'A3'], sec: {
    A: ['o4 l8 v7 q5 g b- D b- g b- D4 | E- D C b- a4 g4 | C E- G E- C b- a g | f+ a D a f+ a D4',
        bars('o3 l8 v4 q3', stG, stG, stC, stD),
        'o2 l4 q6 g D g D | g D g D | C g C g | D a D a',
        'D.D.k.T.D.k.T.k.'],
    A2: ['o4 l8 v7 q5 g b- D b- g b- D4 | E- D C b- C b- a g | e- g C g f+ a C a | b-4 g4 r d g4',
         bars('o3 l8 v4 q3', stG, stG, rep('r [g C E-]', 2) + rep('r [a C F+]', 2), stG),
         'o2 l4 q6 g D g D | g D g D | C g D a | g D g D',
         rep('D.D.k.T.D.k.T.k.', 3) + 'D.D.k.T.D.k.TkTk'],
    B: ['o4 l8 v7 q7 b-4. E- D4 b-4 | g4. b- a4 g4 | C4. E- D4 C4 | a D C b- a g f+4',
        bars('o3 l8 v4 q3', stE, stE, stC, stD),
        'o2 l4 q6 E- b- E- b- | E- b- E- b- | C g C g | D a D a',
        'D.D.k.T.D.k.T.k.'],
    A3: ['o4 l8 v7 q5 g b- D b- g b- D4 | E- D C b- C E- G4 | F+ E- D C b- a g f+ | g4 G D b- g r4',
         bars('o3 l8 v4 q3', stG, stC, stD, 'r [g b- D] r [g b- D] [g b- D]4 r4'),
         'o2 l4 q6 g D g D | C g C g | D a D a | g D g r',
         rep('D.D.k.T.D.k.T.k.', 3) + 'D.D.k.T.D.kkT.TT'],
  } },
};

function compile(name) {
  const tr = TRACKS[name];
  if (tr.c) return tr.c;
  const ch = [[], [], [], []], warn = [];
  let at = 0;
  for (const key of tr.order) {
    const s = tr.sec[key], parts = [];
    let len = 0;
    for (let c = 0; c < 3; c++) { parts[c] = mml(s[c] || '', warn, name + '.' + key + '.' + c); len = Math.max(len, parts[c].len); }
    len = Math.max(4, Math.ceil(len / 4 - 1e-6) * 4);
    for (let c = 0; c < 3; c++) {
      if (parts[c].len && Math.abs(parts[c].len - len) > 1e-6) warn.push(name + '.' + key + '.' + c + ': ' + parts[c].len + ' beats, section has ' + len);
      for (const e of parts[c].ev) ch[c].push([at + e[0], e[1], e[2], e[3]]);
    }
    const ds = (s[3] || '').replace(/[\s|]/g, '');
    if (ds.length % 16) warn.push(name + '.' + key + '.3: ' + ds.length + ' drum steps');
    if (ds) for (let i = 0; i < len * 4; i++) { const k = ds[i % ds.length]; if (k !== '.') ch[3].push([at + i / 4, 0, k, 1]); }
    at += len;
  }
  return (tr.c = { name, bpm: tr.bpm, spb: 60 / tr.bpm, len: at, bars: at / 4, ch, warn });
}

function drum(K, t, k, v) {
  if (k === 'D') {        // dum: low pitched thump
    tone(K, t, 0.2, 165, { w: 'sine', f2: 52, fd: 0.12, v: 0.8 * v, a: 0.002 });
    noise(K, t, 0.03, { f: 900, v: 0.25 * v, a: 0.001 });
  } else if (k === 'T') { // tak: bright rim hit
    noise(K, t, 0.07, { ft: 'bandpass', f: 2400, q: 1.2, v: 0.6 * v, a: 0.001 });
    tone(K, t, 0.05, 520, { w: 'triangle', f2: 380, v: 0.22 * v, a: 0.001 });
  } else if (k === 'k') { // ka: soft filler
    noise(K, t, 0.035, { ft: 'bandpass', f: 3600, q: 1.5, v: 0.32 * v, a: 0.001 });
  } else if (k === 'h') { // shaker
    noise(K, t, 0.025, { ft: 'highpass', f: 7500, v: 0.16 * v, a: 0.001 });
  } else if (k === 'S') { // clap
    noise(K, t, 0.13, { ft: 'bandpass', f: 1700, q: 0.8, v: 0.5 * v, a: 0.001 });
  }
}

function makePlayer(R, name, t0) {
  const ac = R.ac, c = compile(name), tr = TRACKS[name], spb = c.spb;
  const out = ac.createGain(), lead = ac.createGain();
  out.gain.setValueAtTime(0, 0); out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(1, t0 + 0.03);
  lead.connect(out);
  let fb = null;
  if (tr.echo) {
    const send = ac.createGain(), dl = ac.createDelay(2);
    fb = ac.createGain();
    send.gain.value = tr.echo[1]; fb.gain.value = tr.echo[2]; dl.delayTime.value = tr.echo[0] * spb;
    lead.connect(send); send.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(out);
  }
  out.connect(R.mus);
  const K = { ac, out, nz: R.nz, W: R.W, p: 1, end: 0, last: null };
  const mix = tr.mix || [1, 1, 1, 1];
  const P = {
    name, c, out, base: t0, idx: [0, 0, 0, 0], lp: [0, 0, 0, 0],
    st: { notes: 0, late: 0, stalls: 0, loops: 0, until: t0, minAhead: Infinity, per: [0, 0, 0, 0], last: [t0, t0, t0, t0], gap: [0, 0, 0, 0] },
    play(ch, e, t) {
      if (ch === 3) { drum(K, t, e[2], mix[3]); return; }
      const d = e[1] * spb, f = hz(e[2]);
      if (ch === 2) tone(K, t, Math.max(0.05, d), f, { w: 'bass', v: 0.36 * e[3] * mix[2], h: 1, a: 0.008, r: 0.05, sus: 0.8, dc: 0.1 });
      else tone(K, t, Math.max(0.04, d), f, { w: tr.w[ch], v: (ch ? 0.13 : 0.17) * e[3] * mix[ch], h: 1, a: 0.006, r: 0.04, sus: 0.62, dc: 0.07,
                                               vib: d > 0.32 ? [5.6, 14, 0.14] : null, to: ch ? out : lead });
    },
    // schedule every event that starts before `until`; called by the timer with until = now + LOOK
    pump(now, until) {
      const st = P.st;
      let next = Infinity;
      for (let ch = 0; ch < 4; ch++) { const ev = c.ch[ch]; if (ev.length) next = Math.min(next, P.base + (P.lp[ch] * c.len + ev[P.idx[ch]][0]) * spb); }
      if (now - next > 0.2) { P.base += now - next + 0.05; st.stalls++; }   // after a stall carry on from where the music stopped
      for (let ch = 0; ch < 4; ch++) {
        const ev = c.ch[ch];
        if (!ev.length) continue;
        for (let n = 0; n < 4000; n++) {
          const e = ev[P.idx[ch]], te = P.base + (P.lp[ch] * c.len + e[0]) * spb;
          if (te >= until) break;
          if (te < now) st.late++;
          P.play(ch, e, te < now ? now : te);
          st.notes++; st.per[ch]++;
          if (te - now < st.minAhead) st.minAhead = te - now;
          if (te - st.last[ch] > st.gap[ch]) st.gap[ch] = te - st.last[ch];
          st.last[ch] = te;
          if (++P.idx[ch] >= ev.length) { P.idx[ch] = 0; P.lp[ch]++; }
        }
      }
      st.until = until;
      st.loops = Math.min.apply(null, P.lp.filter((_, ch) => c.ch[ch].length));
    },
    stop(now, fade) {
      const g = out.gain;
      try {
        if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now);
        else { const v = g.value; g.cancelScheduledValues(now); g.setValueAtTime(v, now); }
        g.linearRampToValueAtTime(0, now + fade);
      } catch (e) {}
      P.dead = true;
      setTimeout(() => { try { out.disconnect(); if (fb) fb.disconnect(); } catch (e) {} }, (fade + 0.5) * 1000);
    },
  };
  return P;
}

/* ───────────────────────── live engine ───────────────────────── */

let eng = null;                               // created by unlock(), never before
const vol = { sfx: DEF.sfx, music: DEF.music };
let want = null;                              // requested track; kept while locked or while music volume is 0
let tap = null;                               // test hook: called with (name, vol, pan) for every voice that really plays

function wake() {
  const E = eng;
  E.kick = nowMs();
  if (!E.hidden && E.ac.state !== 'running') { const p = E.ac.resume(); if (p && p.catch) p.catch(noop); }
}
function tick() {
  try {
    const E = eng;
    if (!E.pl || E.hidden) { stopTimer(); return; }
    const now = E.ac.currentTime;
    E.pl.pump(now, now + LOOK);
  } catch (e) {}
}
function startTimer() { const E = eng; if (!E.timer && E.pl && !E.hidden) E.timer = setInterval(tick, TICK); }
function stopTimer() { const E = eng; if (E.timer) { clearInterval(E.timer); E.timer = 0; } }

function syncMusic() {
  const E = eng;
  if (!E) return;
  const target = vol.music > 0 ? want : null;
  if ((E.pl ? E.pl.name : null) === target) return;
  const now = E.ac.currentTime;
  if (E.pl) { E.pl.stop(now, 0.35); E.pl = null; }
  if (target) {
    E.pl = makePlayer(E.R, target, now + (E.fresh ? 0.06 : 0.14));
    E.fresh = false;
    tick(); startTimer();
  } else { E.fresh = true; stopTimer(); }
}
function applyVol() {
  const E = eng;
  if (!E) return;
  const t = E.ac.currentTime;
  for (const k of ['sfx', 'music']) {
    const g = (k === 'sfx' ? E.R.sfx : E.R.mus).gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(vol[k] * TRIM[k], t, 0.012);
  }
  syncMusic();
}
function onVis() {
  const E = eng;
  if (!E || !DOC) return;
  try {
    E.hidden = !!DOC.hidden;
    const t = E.ac.currentTime, g = E.R.master.gain;
    clearTimeout(E.sus);
    g.cancelScheduledValues(t);
    if (E.hidden) {
      stopTimer();
      g.setTargetAtTime(0, t, 0.02);                // silent within ~80 ms even if the page gets frozen right away
      E.sus = setTimeout(() => { try { if (E.hidden) { const p = E.ac.suspend(); if (p && p.catch) p.catch(noop); } } catch (e) {} }, 150);
    } else {
      wake();
      g.setTargetAtTime(1, t, 0.06);
      tick(); startTimer();
    }
  } catch (e) {}
}

function unlock() {
  try {
    if (!Ctx) return;
    if (!eng) {
      const ac = new Ctx();
      const E = { ac, R: makeRig(ac), pl: null, timer: 0, hidden: !!(DOC && DOC.hidden), fresh: true, kick: 0, sus: 0,
                  voices: [], lastAt: {}, coinN: 0, coinAt: 0, st: { played: 0, dropped: 0 } };
      E.R.sfx.gain.value = vol.sfx * TRIM.sfx; E.R.mus.gain.value = vol.music * TRIM.music;
      try { const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, ac.sampleRate); b.connect(ac.destination); b.start(0); } catch (e) {}   // iOS unlock
      eng = E;
      if (DOC) DOC.addEventListener('visibilitychange', onVis);
      // later gestures revive a context the OS interrupted (phone call, tab switch on iOS)
      const again = () => { try { if (eng.ac.state !== 'running') wake(); } catch (e) {} };
      if (G.addEventListener) for (const ev of ['pointerdown', 'touchend', 'keydown']) G.addEventListener(ev, again, { capture: true, passive: true });
    }
    wake();
    syncMusic();
  } catch (e) {}
}

function sfx(name, o) {
  try {
    const E = eng;
    if (!E || !has(SFX, name) || vol.sfx <= 0 || E.hidden) return;
    const ms = nowMs();
    if (E.ac.state !== 'running' && ms - E.kick > 300) return;     // never queue sounds on a sleeping context
    const now = E.ac.currentTime, vs = E.voices, pri = has(PRI, name) ? PRI[name] : 1;
    let same = 0;
    for (let i = vs.length - 1; i >= 0; i--) { if (vs[i].end <= now) vs.splice(i, 1); else if (vs[i].name === name) same++; }
    if (ms - (E.lastAt[name] || -1e9) < (GAPS[name] || GAP) * 1000 || vs.length >= CAP[pri] || same >= POLY) { E.st.dropped++; return; }
    E.lastAt[name] = ms;
    let p = 1;
    if (VARY[name]) p += (Math.random() * 2 - 1) * VARY[name];
    if (name === 'coin') {
      E.coinN = ms - E.coinAt < 450 ? Math.min(E.coinN + 1, COIN_STEPS.length - 1) : 0;
      E.coinAt = ms;
      p *= Math.pow(2, COIN_STEPS[E.coinN] / 12);
    }
    const v = o && typeof o.vol === 'number' && o.vol === o.vol ? clamp(o.vol, 0, 2) : 1;
    const pan = o && typeof o.pan === 'number' && o.pan === o.pan ? clamp(o.pan, -1, 1) : 0;
    if (v <= 0) return;
    const K = voice(E.R, name, now + 0.004, v, pan, p);
    vs.push({ name, end: K.end });
    E.st.played++;
    if (tap) tap(name, v, pan);
  } catch (e) {}
}

function music(name) {
  try {
    if (name == null || name === false || name === '') want = null;
    else if (has(TRACKS, name)) want = name;
    else return;
    syncMusic();
  } catch (e) {}
}

function set(o) {
  try {
    if (!o || typeof o !== 'object') return;
    for (const k of ['sfx', 'music']) {
      let v = o[k];
      if (v === true) v = DEF[k]; else if (v === false) v = 0;
      if (typeof v === 'number' && v === v) vol[k] = clamp(v, 0, 1);
    }
    applyVol();
  } catch (e) {}
}

/* sim.fx → sounds. Returns [sfx name, volume, positional: 0 no · 1 yes · 2 yes but never below half] */
const SHOOT = { archer: 'arrow', mage: 'fire', healer: 'bolt' };
function mapFx(f, me) {
  const own = me < 0 || f.slot == null || f.slot === me;
  switch (f.type) {
    case 'hit': return [f.crit ? 'crit' : 'hit', f.mine === false ? 0.5 : 1, 1];
    case 'kill': return f.boss ? ['boss_die', 1, 0] : ['kill', 0.9, 1];
    case 'shoot': return has(SHOOT, f.hero) ? [SHOOT[f.hero], own ? 1 : 0.55, 1] : null;
    case 'swing': return ['swing', own ? 1 : 0.55, 1];
    case 'special': return has(SFX, 'special_' + f.hero) ? ['special_' + f.hero, own ? 1 : 0.75, 1] : null;
    case 'hurt': return ['hurt', own ? 1 : 0.5, 1];
    case 'down': return ['down', 1, 0];
    case 'revive': return ['revive', 1, 0];
    case 'coin': return ['coin', 0.9, 1];
    case 'heart': return ['heart', 1, 1];
    case 'heal': return ['heart', 0.45, 1];
    case 'spawn': return ['spawn', 0.55, 1];
    case 'explode': return ['explode', 1, 1];
    case 'potbreak': return ['potbreak', 0.85, 1];
    case 'wave': return [f.boss ? 'boss_warn' : 'wave_start', 1, 0];
    case 'clear': return ['wave_clear', 1, 0];
    case 'shop': return ['shop_open', 1, 0];
    case 'descend': return ['descend', 1, 0];
    case 'over': return ['gameover', 1, 0];
    case 'join': return ['join', 1, 0];
    case 'leave': return ['leave', 1, 0];
    case 'buy': return ['buy', 1, 0];
    case 'emote': return ['emote', 0.9, 2];
  }
  return null;
}
function fx(list, L) {
  try {
    if (!eng || !list || !list.length) return;
    const me = L && typeof L.slot === 'number' ? L.slot : -1;
    const here = !!L && typeof L.x === 'number' && typeof L.y === 'number';
    const acc = {};                                        // one voice per name per call: the loudest wins
    for (let i = 0; i < list.length; i++) {
      const f = list[i], m = f && mapFx(f, me);
      if (!m) continue;
      let v = m[1], pan = 0;
      if (m[2] && here && typeof f.x === 'number' && typeof f.y === 'number') {
        const dx = f.x - L.x, dy = f.y - L.y;
        let g = 1 / (1 + (dx * dx + dy * dy) / 22500);    // half volume at 150 px
        if (m[2] === 2 && g < 0.5) g = 0.5;
        if (g < 0.05) continue;
        v *= g; pan = clamp(dx / 200, -0.7, 0.7);
      }
      if (!acc[m[0]] || acc[m[0]].vol < v) acc[m[0]] = { vol: v, pan };
    }
    for (const name in acc) sfx(name, acc[name]);
  } catch (e) {}
}

/* ───────────────────────── offline render (tests / previews) ─────────────────────────
   render('coin') · render('battle', {dur: 40, step: 0.1}) · render(['hit','explode','menu'], {dur: 3})
   step > 0 drives the real look-ahead scheduler on the offline clock; otherwise everything is scheduled at once.
   Resolves {buffer, sfx:[{name,dur}], music:{name, st, bars, loopSec} | null}, or null when it cannot render. */
function render(what, o) {
  try {
    o = o || {};
    const list = (Array.isArray(what) ? what : [what]).filter((n) => has(SFX, n) || has(TRACKS, n));
    if (!OffCtx || !list.length) return Promise.resolve(null);
    const track = list.find((n) => has(TRACKS, n)) || null;
    const sr = o.sr || 44100, dur = o.dur || (track ? 30 : 3);
    const oc = new OffCtx(2, Math.ceil(sr * dur), sr), R = makeRig(oc);
    R.sfx.gain.value = (o.sfx == null ? DEF.sfx : o.sfx) * TRIM.sfx;
    R.mus.gain.value = (o.music == null ? DEF.music : o.music) * TRIM.music;
    const info = { sfx: [], music: null };
    for (const n of list) if (has(SFX, n)) { const K = voice(R, n, 0.02, o.vol == null ? 1 : o.vol, o.pan || 0, o.p || 1); info.sfx.push({ name: n, dur: K.end - 0.02 }); }
    if (track) {
      const P = makePlayer(R, track, 0.05);
      info.music = { name: track, st: P.st, bars: P.c.bars, loopSec: P.c.len * P.c.spb, warn: P.c.warn };
      if (o.step > 0 && oc.suspend) {
        P.pump(0, LOOK);
        for (let t = o.step; t < dur; t += o.step) oc.suspend(t).then(() => { P.pump(oc.currentTime, oc.currentTime + LOOK); oc.resume(); });
      } else P.pump(0, dur);
    }
    return new Promise((res) => {
      const ok = (b) => { info.buffer = b; res(info); };
      oc.oncomplete = (e) => ok(e.renderedBuffer);
      const p = oc.startRendering();
      if (p && p.then) p.then(ok, () => res(null));
    });
  } catch (e) { return Promise.resolve(null); }
}

function stats() {
  const E = eng;
  if (!E) return { unlocked: false, vol: { sfx: vol.sfx, music: vol.music }, want };
  const now = E.ac.currentTime;
  return { unlocked: true, state: E.ac.state, hidden: E.hidden, time: now, vol: { sfx: vol.sfx, music: vol.music }, want,
           voices: E.voices.filter((v) => v.end > now).length, played: E.st.played, dropped: E.st.dropped, timer: !!E.timer,
           music: E.pl ? Object.assign({ name: E.pl.name }, E.pl.st) : null };
}

SRD.Audio = {
  unlock, sfx, music, set, fx,
  names: Object.keys(SFX), tracks: Object.keys(TRACKS),
  stats, render,
  _t: { SFX, TRACKS, CAP, POLY, LOOK, compile, mapFx, set tap(f) { tap = f; }, get eng() { return eng; } },   // test hooks only
};
})();
