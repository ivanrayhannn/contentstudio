// per-VO 30fps RMS envelope → lipsync levels (0 closed,1 half,2 open)
const { execSync } = require('child_process'); const fs = require('fs');
process.chdir(__dirname); const out = {}; for (const f of fs.readdirSync('vo').filter((f) => f.endsWith('.wav'))) {
  const pcm = execSync(`ffmpeg -v error -i vo/${f} -f s16le -ac 1 -ar 30000 -`, { maxBuffer: 1 << 26 });
  const n = Math.floor(pcm.length / 2), per = 1000, frames = []; let peak = 0;
  for (let i = 0; i < n; i += per) { let s = 0, c = 0; for (let j = i; j < Math.min(n, i + per); j++) { const v = pcm.readInt16LE(j * 2) / 32768; s += v * v; c++; } const r = Math.sqrt(s / c); frames.push(r); peak = Math.max(peak, r); }
  out[f.replace('.wav', '')] = frames.map((r) => r / peak < 0.12 ? 0 : r / peak < 0.4 ? 1 : 2);
}
fs.writeFileSync('envelopes.json', JSON.stringify(out)); console.log(Object.entries(out).map(([k, v]) => k + ':' + v.length + 'f').join(' '));
