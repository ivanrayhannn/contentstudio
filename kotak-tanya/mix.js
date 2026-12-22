// Mix VO + music + SFX per ep/timeline.json and mux with the silent render → final MP4
const fs = require('fs'), path = require('path'); const { execFileSync } = require('child_process');
const [ep, videoIn, out] = process.argv.slice(2); const tl = JSON.parse(fs.readFileSync(path.join(__dirname, ep, 'timeline.json')));
const A = path.join(__dirname, 'audio'); const inputs = [], chains = []; let i = 0;
const addIn = (file, t, gain, extra = '') => { inputs.push('-i', file); const ms = Math.round(t * 1000); chains.push(`[${i}]${extra}adelay=${ms}|${ms},volume=${gain}[a${i}]`); i++; };
// music bed: base gain, ducked to 50% under every VO line (+0.15 s tail) and to 45% under the jingle
const voWin = tl.vo.filter((v) => v.speaker !== 'jingle').map((v) => { const d = JSON.parse(fs.readFileSync(path.join(A, 'envelopes.json')))[v.id].length / 30; return `between(t,${v.t.toFixed(2)},${(v.t + d + 0.15).toFixed(2)})`; }).join('+');
const duck = `volume='if(between(t,2.9,6.1),0.45,if(${voWin},0.7,1))':eval=frame,`;
for (const m of tl.music) addIn(path.join(A, m.id + '.wav'), m.t, m.gain, m.id === 'music_bed' ? duck : '');
for (const v of tl.vo) addIn(path.join(A, 'vo', v.id + '.wav'), v.t, v.speaker === 'jingle' ? 0.9 : 1.0);
for (const s of tl.sfx) addIn(path.join(A, 'sfx', s.id + '.wav'), s.t, s.gain || 0.55);
const mixed = chains.map((_, k) => `[a${k}]`).join('') + `amix=inputs=${i}:normalize=0:duration=longest,alimiter=limit=0.95,atrim=0:${tl.duration},asetpts=N/SR/TB[mix]`;
const filter = chains.join(';') + ';' + mixed;
const audioOut = path.join(__dirname, ep, 'mix.m4a');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, '-map', '[mix]', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '192k', audioOut], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', videoIn, '-i', audioOut, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log('mixed', i, 'audio layers →', out);
