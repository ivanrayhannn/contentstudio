// Analisis audio per baris (waveform + level mulut) dan penggambar waveform.
// Data datang dari /api/vo/<id>/analysis — algoritma level sama persis dengan audio/envelopes.js yang dipakai render.
import { api } from './net.js';
const cache = new Map();       // id -> analysis
const pending = new Map();     // id -> Promise

export function get(id) { return cache.get(id); }
export function forget(id) { cache.delete(id); pending.delete(id); }
export function clearAll() { cache.clear(); pending.clear(); }

/** Ambil analisis (dipakai ulang bila sudah ada). `force` mengambil ulang setelah audio baris berubah. */
export function load(id, { force = false } = {}) {
  if (!force && cache.has(id)) return Promise.resolve(cache.get(id));
  if (!force && pending.has(id)) return pending.get(id);
  const p = api(`/api/vo/${encodeURIComponent(id)}/analysis?v=${Date.now()}`).then((a) => { cache.set(id, a); pending.delete(id); return a; }).catch(() => { pending.delete(id); return null; });
  pending.set(id, p); return p;
}

/** Level mulut (0 tutup, 1 setengah, 2 buka) baris `id` pada detik ke-`rel` dari awal baris. */
export function mouthAt(id, rel) {
  const a = cache.get(id); if (!a || rel < 0) return 0;
  return a.levels[Math.floor(rel * a.fps)] || 0;
}

/** Gambar waveform di canvas: `peaks` 0..1 per bin (pps bin/detik), rentang waktu [0, dur]. `bar` > 0 = gaya batang. */
export function drawWave(ctx, a, { x = 0, y = 0, w, h, color = 'rgba(255,255,255,.85)', mirror = true, dur = null, bar = 0 } = {}) {
  if (!a || !a.peaks?.length || w <= 0) return;
  const D = dur ?? a.dur; const mid = y + h / 2; ctx.fillStyle = color;
  if (bar) {  // batang membulat berjarak 1px (rasa timeline editor)
    const pitch = bar + 1, n = Math.max(1, Math.floor(w / pitch)), per = (D * a.pps) / n;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { let p = 0; for (let b = Math.floor(i * per); b < Math.max(Math.floor(i * per) + 1, (i + 1) * per) && b < a.peaks.length; b++) p = Math.max(p, a.peaks[b]); const hh = Math.max(1, p * (h / 2) * 0.95); ctx.roundRect(x + i * pitch, mid - hh, bar, hh * 2, bar / 2); }
    ctx.fill(); return;
  }
  const cols = Math.max(1, Math.floor(w)); const binsPerCol = (D * a.pps) / cols; // bin yang dipakai mengikuti rentang waktu yang digambar
  for (let c = 0; c < cols; c++) {
    const b0 = Math.floor(c * binsPerCol), b1 = Math.max(b0 + 1, Math.floor((c + 1) * binsPerCol)); let p = 0;
    for (let b = b0; b < b1 && b < a.peaks.length; b++) p = Math.max(p, a.peaks[b]);
    const hh = Math.max(mirror ? 1 : 0.5, p * (h / 2) * 0.95);
    if (mirror) ctx.fillRect(x + c, mid - hh, 1, hh * 2); else ctx.fillRect(x + c, y + h - hh * 2, 1, hh * 2);
  }
}

/** Pita level mulut: tiga tinggi (0/1/2) — gambaran kapan mulut karakter terbuka di render. */
export function drawLevels(ctx, a, { x = 0, y = 0, w, h, colors = ['transparent', 'rgba(255,255,255,.35)', 'rgba(255,255,255,.75)'] } = {}) {
  if (!a || !a.levels?.length || w <= 0) return;
  const n = a.levels.length; const cw = w / n;
  for (let i = 0; i < n; i++) { const l = a.levels[i]; if (!l) continue; ctx.fillStyle = colors[l]; const hh = l === 1 ? h * 0.5 : h; ctx.fillRect(x + i * cw, y + h - hh, Math.max(1, cw - 0.3), hh); }
}
