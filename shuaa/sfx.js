'use strict';
/* شعاع: الأصوات. كلها تنولد بالجوال (WebAudio)، ما فيه ملفات صوت. */
(() => {
const SH = (globalThis.SH = globalThis.SH || {});
let ac = null, out = null, noiseBuf = null;
const S = { on: true };

function ctx() {
  if (!S.on) return null;
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    ac = new A();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    out = ac.createGain(); out.gain.value = 0.7; out.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function tone(type, f0, f1, dur, vol, at, dest) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + (at || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, f0, f1, q, at, type) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + (at || 0);
  const s = a.createBufferSource(); s.buffer = noiseBuf;
  const f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const P = {
  rifle() { tone('square', 1500, 260, 0.09, 0.16); tone('sawtooth', 900, 180, 0.07, 0.07); noise(0.05, 0.08, 3000, 800, 0.8); },
  sniper() { tone('sawtooth', 2200, 90, 0.38, 0.2); tone('sine', 140, 50, 0.35, 0.3); noise(0.25, 0.14, 1800, 200, 0.7); },
  shotgun() { noise(0.28, 0.35, 1400, 160, 0.6); tone('square', 420, 60, 0.18, 0.18); tone('sine', 90, 40, 0.25, 0.3); },
  empty() { tone('square', 1800, 1800, 0.025, 0.08); tone('square', 1200, 1200, 0.025, 0.06, 0.05); },
  reload() { tone('square', 500, 500, 0.04, 0.08); tone('square', 800, 800, 0.04, 0.08, 0.18); tone('sawtooth', 300, 1400, 0.35, 0.05, 0.3); },
  reloaded() { tone('square', 1100, 1100, 0.04, 0.09); tone('square', 1650, 1650, 0.06, 0.09, 0.06); },
  hit() { tone('square', 1900, 1900, 0.045, 0.12); tone('sine', 2600, 2600, 0.06, 0.08, 0.02); },
  head() { tone('sine', 2400, 2400, 0.08, 0.16); tone('sine', 3600, 3600, 0.14, 0.12, 0.05); },
  friend() { tone('triangle', 500, 380, 0.16, 0.12); },
  kill() { [880, 1175, 1568, 2093].forEach((f, i) => tone('square', f, f, 0.09, 0.09, i * 0.06)); },
  hurt() { tone('sawtooth', 220, 70, 0.25, 0.25); noise(0.2, 0.2, 600, 150, 0.7); },
  die() { tone('sawtooth', 400, 40, 1.1, 0.25); noise(0.9, 0.18, 900, 80, 0.6); },
  spawn() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.12, 0.12, i * 0.07)); },
  beep() { tone('square', 880, 880, 0.12, 0.12); },
  go() { tone('square', 1320, 1320, 0.45, 0.16); tone('sawtooth', 660, 660, 0.45, 0.06); },
  rocket() { noise(0.7, 0.25, 400, 2400, 1.4, 0, 'bandpass'); tone('sawtooth', 120, 600, 0.6, 0.08); },
  boom() { noise(1.1, 0.5, 900, 60, 0.5, 0, 'lowpass'); tone('sine', 110, 30, 0.9, 0.45); },
  flash() { tone('sine', 3000, 9000, 0.5, 0.08); noise(0.4, 0.15, 6000, 9000, 2, 0, 'highpass'); },
  blind() { tone('sine', 6800, 6800, 2.2, 0.06); },
  shield() { [700, 1050, 1400].forEach((f, i) => tone('sine', f, f * 1.5, 0.5, 0.08, i * 0.05)); },
  shieldHit() { tone('triangle', 2400, 1800, 0.12, 0.1); },
  ready() { tone('triangle', 1400, 2100, 0.12, 0.07); },
  lock() { tone('square', 1600, 1600, 0.05, 0.06); },
  drone() { tone('sine', 300, 900, 0.5, 0.05); },
  charge() { tone('sawtooth', 200, 1400, 1.2, 0.05); },
  zap() { tone('sawtooth', 1200, 100, 0.3, 0.16); noise(0.25, 0.12, 2000, 300, 1); },
  pop() { noise(0.4, 0.3, 1600, 100, 0.6); tone('square', 600, 80, 0.3, 0.12); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.16, 0.1, i * 0.12)); },
  lose() { [392, 370, 349, 262].forEach((f, i) => tone('triangle', f, f * 0.98, 0.3, 0.13, i * 0.22)); },
  tap() { tone('sine', 900, 1200, 0.05, 0.06); }
};
S.play = n => { try { if (P[n]) P[n](); } catch (e) {} };
S.unlock = () => { ctx(); };
S.buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
SH.Sfx = S;
})();
