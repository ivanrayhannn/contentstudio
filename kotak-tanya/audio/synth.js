// Synthesised CC0-free music bed + SFX for KOTAK TANYA (all generated in code, no samples)
const fs = require('fs');
const SR = 48000;
function wav(path, chans) { // chans: [Float32Array] 1 or 2
  const n = chans[0].length, nc = chans.length;
  const buf = Buffer.alloc(44 + n * nc * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * nc * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(nc, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * nc * 2, 28); buf.writeUInt16LE(nc * 2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * nc * 2, 40);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { let v = Math.max(-1, Math.min(1, chans[c][i])); buf.writeInt16LE(Math.round(v * 32767), o); o += 2; }
  fs.writeFileSync(path, buf);
}
const mk = (sec) => new Float32Array(Math.ceil(sec * SR));
const add = (dst, src, at, gain = 1) => { const s = Math.floor(at * SR); for (let i = 0; i < src.length && s + i < dst.length; i++) dst[s + i] += src[i] * gain; };
const f = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// --- instruments ---
function marimba(midi, dur = 0.5, vel = 1) {
  const n = Math.floor(dur * SR), out = new Float32Array(n), fr = f(midi);
  for (let i = 0; i < n; i++) { const t = i / SR; const env = Math.exp(-t * 9) * (1 - Math.exp(-t * 2500));
    out[i] = vel * env * (Math.sin(2 * Math.PI * fr * t) + 0.35 * Math.sin(2 * Math.PI * fr * 4 * t) * Math.exp(-t * 30) + 0.12 * Math.sin(2 * Math.PI * fr * 9.9 * t) * Math.exp(-t * 60)); }
  return out;
}
function pluck(midi, dur = 1.2, vel = 1) { // Karplus-Strong ukulele string
  const fr = f(midi), N = Math.round(SR / fr), n = Math.floor(dur * SR), out = new Float32Array(n), ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = (rnd() * 2 - 1);
  // soften initial burst (nylon)
  for (let k = 0; k < 2; k++) for (let i = 1; i < N; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
  let p = 0; for (let i = 0; i < n; i++) { const v = ring[p]; const nx = ring[(p + 1) % N]; ring[p] = 0.996 * 0.5 * (v + nx); out[i] = vel * v * Math.exp(-i / SR * 1.5); p = (p + 1) % N; }
  return out;
}
function noise(dur, lp = 0.2, env = (t) => 1) { const n = Math.floor(dur * SR), out = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { y += lp * ((rnd() * 2 - 1) - y); out[i] = y * env(i / SR); } return out; }
function sine(fr0, fr1, dur, env = (t) => 1, shape = 'sin') { const n = Math.floor(dur * SR), out = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR, k = t / dur; const fr = fr0 + (fr1 - fr0) * k; ph += 2 * Math.PI * fr / SR; let v = Math.sin(ph); if (shape === 'sq') v = Math.tanh(3 * v); out[i] = v * env(t); } return out; }
const expEnv = (a, d) => (t) => (1 - Math.exp(-t / a)) * Math.exp(-t * d);

// --- MUSIC BED: ukulele + marimba, 105 BPM, C major, 31 s ---
const BPM = 105, B = 60 / BPM, LEN = 31;
const L = mk(LEN), R = mk(LEN);
const chords = [[60, 64, 67, 72], [67, 71, 74, 79], [57, 60, 64, 69], [65, 69, 72, 77]]; // C G Am F (uke voicings)
const strumPat = [[0, 1], [1, 1], [1.5, -1], [2.5, -1], [3, 1], [3.5, -1]]; // beat, direction
const bars = Math.ceil(LEN / (4 * B));
for (let bar = 0; bar < bars; bar++) {
  const ch = chords[bar % 4];
  for (const [bt, dir] of strumPat) {
    const t0 = bar * 4 * B + bt * B; if (t0 > LEN - 0.2) continue;
    const order = dir > 0 ? ch : [...ch].reverse();
    order.forEach((m, i) => { const s = pluck(m, 1.1, 0.22 * (dir > 0 ? 1 : 0.8)); add(L, s, t0 + i * 0.014, 0.9); add(R, s, t0 + i * 0.014, 0.7); });
  }
  // shaker on off-8ths
  for (let e = 0; e < 8; e++) { const t0 = bar * 4 * B + e * B / 2; if (e % 2 === 1 && t0 < LEN - 0.1) { const s = noise(0.07, 0.6, expEnv(0.002, 60)); add(L, s, t0, 0.05); add(R, s, t0, 0.07); } }
}
// marimba melody: pentatonic motif, 2-bar phrases, varies every phrase
const motifs = [[72, 74, 76, 79, 76, 74, 72, 67], [76, 79, 81, 79, 76, 74, 72, 74], [67, 72, 74, 76, 74, 72, 69, 67], [72, 76, 79, 84, 79, 76, 74, 72]];
for (let ph = 0; ph < Math.ceil(bars / 2); ph++) {
  const mo = motifs[ph % motifs.length];
  mo.forEach((m, i) => { const t0 = ph * 8 * B + i * B; if (t0 < LEN - 0.3 && !(ph === 0 && i > 5)) { const s = marimba(m, 0.6, 0.5); add(L, s, t0, 0.6); add(R, s, t0, 0.8); } });
}
// soften overall, gentle lowpass via averaging for warmth
for (const C of [L, R]) { let y = 0; for (let i = 0; i < C.length; i++) { y += 0.35 * (C[i] - y); C[i] = y * 0.9; } }
wav('music_bed.wav', [L, R]);

// --- JINGLE (3 s): "Sa-tu ko-tak, sa-tu ta-nya!" marimba + bell, ends on a resolved chord ---
{ const J = mk(3.2); const notes = [[0, 72], [0.25, 76], [0.5, 79], [0.75, 84], [1.15, 79], [1.4, 81], [1.65, 83], [1.9, 84]];
  for (const [t, m] of notes) add(J, marimba(m, 0.5, 0.9), t, 1);
  for (const m of [72, 76, 79, 84]) add(J, marimba(m, 1.2, 0.6), 2.25, 0.8);
  add(J, sine(2093, 2093, 1.0, expEnv(0.003, 4)), 2.25, 0.15);
  wav('jingle.wav', [J, J]); }

// --- SFX ---
const sfx = {};
sfx.tok = (() => { const o = mk(0.12); add(o, sine(180, 90, 0.09, expEnv(0.001, 40)), 0, 0.8); add(o, noise(0.05, 0.9, expEnv(0.001, 120)), 0, 0.5); return o; })();
sfx.pop = (() => { const o = mk(0.15); add(o, sine(420, 950, 0.1, expEnv(0.002, 35)), 0, 0.7); return o; })();
sfx.whoosh = (() => { const o = mk(0.45); add(o, noise(0.42, 0.25, (t) => Math.sin(Math.PI * t / 0.42) ** 2), 0, 0.5); return o; })();
sfx.ding = (() => { const o = mk(0.8); add(o, sine(1760, 1760, 0.8, expEnv(0.002, 5)), 0, 0.35); add(o, sine(2637, 2637, 0.6, expEnv(0.002, 7)), 0, 0.15); return o; })();
sfx.chime = (() => { const o = mk(1.4); [72, 76, 79, 84].forEach((m, i) => add(o, marimba(m, 0.9, 0.8), i * 0.11, 1)); add(o, sine(2093, 2093, 1.0, expEnv(0.003, 4)), 0.33, 0.12); return o; })();
sfx.boing = (() => { const o = mk(0.5); const n = o.length; let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; const fr = 320 * Math.exp(-t * 2.5) * (1 + 0.25 * Math.sin(2 * Math.PI * 18 * t)); ph += 2 * Math.PI * fr / SR; o[i] = Math.tanh(2 * Math.sin(ph)) * Math.exp(-t * 6) * 0.6; } return o; })();
sfx.splat = (() => { const o = mk(0.25); add(o, noise(0.22, 0.12, expEnv(0.002, 18)), 0, 0.8); add(o, sine(140, 60, 0.15, expEnv(0.001, 25)), 0, 0.5); return o; })();
sfx.buyar = (() => { const o = mk(0.6); add(o, noise(0.5, 0.5, (t) => Math.exp(-t * 7) * (1 - Math.exp(-t * 400))), 0, 0.35); add(o, sine(900, 300, 0.4, expEnv(0.003, 9)), 0, 0.3); return o; })();
sfx.sunpop = (() => { const o = mk(0.4); add(o, sine(600, 1500, 0.25, expEnv(0.01, 12)), 0, 0.35); add(o, sine(1500, 1500, 0.3, expEnv(0.02, 10)), 0.1, 0.15); return o; })();
sfx.slip = (() => { const o = mk(0.7); add(o, noise(0.25, 0.35, (t) => Math.sin(Math.PI * t / 0.25) ** 2), 0, 0.5); add(o, sfx.boing, 0.18, 1); return o; })();
sfx.step = (() => { const o = mk(0.09); add(o, noise(0.08, 0.3, expEnv(0.001, 60)), 0, 0.5); add(o, sine(120, 80, 0.06, expEnv(0.001, 50)), 0, 0.4); return o; })();
sfx.sizzle = (() => { const o = mk(2.5); add(o, noise(2.4, 0.5, (t) => 0.25 * Math.sin(Math.PI * t / 2.4)), 0, 0.5); return o; })();
sfx.riser = (() => { const o = mk(2.2); add(o, sine(220, 880, 2.1, (t) => (t / 2.1) ** 2 * 0.5), 0, 0.5); add(o, noise(2.1, 0.08, (t) => (t / 2.1) ** 2), 0, 0.3); return o; })();
sfx.page = (() => { const o = mk(0.3); add(o, noise(0.28, 0.5, (t) => Math.sin(Math.PI * t / 0.28)), 0, 0.3); return o; })();
sfx.holo = (() => { const o = mk(1.0); add(o, sine(520, 1040, 0.9, expEnv(0.05, 4), 'sq'), 0, 0.12); add(o, sine(1560, 1560, 0.8, expEnv(0.1, 5)), 0.1, 0.06); return o; })();
sfx.bigsticker = (() => { const o = mk(0.6); add(o, sine(300, 600, 0.12, expEnv(0.002, 30)), 0, 0.6); add(o, sfx.ding, 0.08, 0.8); return o; })();
// Kwek robot-duck voice: tanh-shaped sine with vibrato, downward glide
function kwek(dur, f0, f1, vib = 25) { const o = mk(dur); const n = o.length; let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR, k = t / dur; const fr = (f0 + (f1 - f0) * k) * (1 + 0.04 * Math.sin(2 * Math.PI * vib * t)); ph += 2 * Math.PI * fr / SR; o[i] = Math.tanh(2.5 * Math.sin(ph) + 0.6 * Math.sin(2 * ph)) * Math.sin(Math.PI * k) ** 0.6 * 0.5; } return o; }
sfx.kwek = kwek(0.22, 720, 520);
sfx.kwek_q = (() => { const o = mk(0.6); add(o, kwek(0.2, 650, 900, 30), 0, 1); add(o, kwek(0.25, 950, 700, 30), 0.28, 1); return o; })(); // "kwek?!"
sfx.kwek_sad = (() => { const o = mk(0.9); add(o, kwek(0.85, 600, 330, 12), 0, 0.9); return o; })();
sfx.kwek_panic = (() => { const o = mk(0.8); [0, 0.2, 0.4].forEach((t, i) => add(o, kwek(0.17, 800 + i * 80, 650 + i * 80, 40), t, 1)); return o; })();
sfx.kwek_happy = (() => { const o = mk(0.6); add(o, kwek(0.18, 700, 900, 30), 0, 1); add(o, kwek(0.22, 900, 1100, 30), 0.22, 1); return o; })();
sfx.kwek_long = kwek(0.7, 850, 500, 35);
// EP3: storm pack — lightning crack, thunder rumble, wood-block clap (near / far), rain bed, count beeps
sfx.crack = (() => { const o = mk(0.5); add(o, noise(0.06, 0.95, expEnv(0.0005, 90)), 0, 0.9); add(o, sine(3200, 400, 0.18, expEnv(0.001, 25)), 0, 0.5); add(o, noise(0.4, 0.4, expEnv(0.01, 12)), 0.03, 0.35); return o; })();
sfx.thunder = (() => { const o = mk(3.2); add(o, noise(3.0, 0.03, (t) => (1 - Math.exp(-t / 0.08)) * Math.exp(-t * 1.3) * (1 + 0.4 * Math.sin(2 * Math.PI * 3.1 * t))), 0, 1.6); add(o, sine(55, 32, 2.0, expEnv(0.02, 2.2)), 0.02, 0.6); add(o, noise(1.4, 0.06, expEnv(0.3, 2.5)), 0.9, 0.5); return o; })();
sfx.thunder_far = (() => { const o = mk(2.6); add(o, noise(2.5, 0.015, (t) => (1 - Math.exp(-t / 0.25)) * Math.exp(-t * 1.6)), 0, 0.9); add(o, sine(48, 30, 1.8, expEnv(0.1, 2.0)), 0.1, 0.35); return o; })();
sfx.clap = (() => { const o = mk(0.25); add(o, noise(0.04, 0.85, expEnv(0.0005, 150)), 0, 0.9); add(o, sine(520, 260, 0.12, expEnv(0.001, 45)), 0, 0.7); add(o, sine(1300, 1300, 0.08, expEnv(0.001, 60)), 0, 0.25); return o; })();
sfx.clap_far = (() => { const o = mk(0.5); add(o, sine(380, 200, 0.16, expEnv(0.004, 25)), 0, 0.45); add(o, noise(0.3, 0.12, expEnv(0.01, 14)), 0.01, 0.3); return o; })();
sfx.rain = (() => { const o = mk(3.0); add(o, noise(3.0, 0.55, (t) => 0.5 + 0.08 * Math.sin(2 * Math.PI * 0.7 * t)), 0, 0.5); return o; })();
sfx.beep = (() => { const o = mk(0.2); add(o, sine(1046, 1046, 0.12, expEnv(0.002, 25), 'sq'), 0, 0.25); return o; })();
sfx.rumble_in = (() => { const o = mk(1.6); add(o, noise(1.5, 0.02, (t) => (t / 1.5) ** 1.5), 0, 0.9); return o; })();
// EP4: water pack — blub (sink), splash (drop), plop (gentle set-down), bubbles
sfx.blub = (() => { const o = mk(0.6); add(o, sine(520, 140, 0.28, expEnv(0.004, 9)), 0, 0.6); add(o, sine(900, 1400, 0.08, expEnv(0.002, 40)), 0.3, 0.25); add(o, sine(700, 1200, 0.07, expEnv(0.002, 45)), 0.42, 0.2); return o; })();
sfx.splash = (() => { const o = mk(0.6); add(o, noise(0.5, 0.35, (t) => Math.exp(-t * 9) * (1 - Math.exp(-t * 300))), 0, 0.7); add(o, sine(300, 120, 0.15, expEnv(0.002, 20)), 0, 0.4); return o; })();
sfx.plop = (() => { const o = mk(0.35); add(o, sine(380, 180, 0.14, expEnv(0.003, 22)), 0, 0.55); add(o, noise(0.12, 0.3, expEnv(0.002, 50)), 0, 0.3); return o; })();
sfx.bubbles = (() => { const o = mk(1.2); [0, 0.14, 0.31, 0.45, 0.66, 0.8, 1.0].forEach((t, i) => add(o, sine(700 + i * 90, 1300 + i * 120, 0.07, expEnv(0.002, 45)), t, 0.22)); return o; })();
// EP5: spray (hiss), sneeze, sparkle, drip
sfx.spray = (() => { const o = mk(1.6); add(o, noise(0.32, 1.5, (t) => (1 - Math.exp(-t * 30)) * (t < 1.3 ? 1 : Math.exp(-(t - 1.3) * 12)) * (0.85 + 0.15 * Math.sin(t * 37))), 0, 0.55); return o; })();
sfx.sneeze = (() => { const o = mk(0.9); add(o, noise(0.25, 0.22, (t) => Math.exp(-t * 14)), 0, 0.5); add(o, sine(640, 260, 0.3, expEnv(0.01, 7)), 0.08, 0.6); add(o, noise(0.5, 0.35, (t) => (1 - Math.exp(-t * 200)) * Math.exp(-t * 11)), 0.22, 0.7); add(o, sine(300, 180, 0.2, expEnv(0.005, 12)), 0.22, 0.4); return o; })();
sfx.sparkle = (() => { const o = mk(1.0); [1568, 1976, 2349, 2637, 3136, 3520, 3951].forEach((f, i) => add(o, sine(f, f, 0.14, expEnv(0.004, 18)), i * 0.07, 0.22)); return o; })();
sfx.drip = (() => { const o = mk(0.3); add(o, sine(1400, 700, 0.09, expEnv(0.002, 50)), 0, 0.5); return o; })();
sfx.zing = (() => { const o = mk(0.35); add(o, sine(900, 2600, 0.22, expEnv(0.005, 9)), 0, 0.45); add(o, noise(0.04, 0.9, expEnv(0.001, 90)), 0.2, 0.5); add(o, sine(1400, 1100, 0.08, expEnv(0.001, 40)), 0.21, 0.5); return o; })(); // magnet snap: rising whistle + metallic click
sfx.clank = (() => { const o = mk(0.25); add(o, sine(2200, 1900, 0.18, expEnv(0.001, 25)), 0, 0.4); add(o, sine(3100, 3000, 0.12, expEnv(0.001, 35)), 0, 0.25); add(o, noise(0.03, 0.9, expEnv(0.001, 120)), 0, 0.5); return o; })(); // metal on metal
sfx.thud = (() => { const o = mk(0.2); add(o, sine(140, 60, 0.16, expEnv(0.002, 22)), 0, 0.9); add(o, noise(0.04, 0.9, expEnv(0.001, 110)), 0, 0.35); return o; })(); // soft repel / wood knock
sfx.slide = (() => { const o = mk(0.5); add(o, noise(0.5, 0.9, (t) => Math.sin(Math.PI * t / 0.5) ** 2 * 0.5), 0, 0.5); add(o, sine(300, 900, 0.5, (t) => Math.sin(Math.PI * t / 0.5) ** 2 * 0.3), 0, 0.5); return o; })(); // Kwek sliding across the table
fs.mkdirSync('sfx', { recursive: true });
for (const [k, v] of Object.entries(sfx)) wav(`sfx/${k}.wav`, [v]);
console.log('written music_bed.wav jingle.wav and', Object.keys(sfx).length, 'sfx');
