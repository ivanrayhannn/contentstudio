// Lapisan jaringan studio. Dua mode:
//  - server  : berbicara ke studio/app.py (Flask) — mode normal.
//  - statis  : situs hasil `studio/build_static.py` (mis. GitHub Pages). GET /api/... dibaca dari berkas JSON hasil build;
//              aksi tulis (TTS, stretch, simpan, mix, render, impor) ditolak dengan pesan jelas. Editing di browser tetap jalan.
export const STATIC = !!window.STUDIO_STATIC;
export const BASE = STATIC ? (window.STUDIO_STATIC.base ?? '.') : '';
/** Jalur absolut server ('/vo/x.wav') → jalur yang benar untuk mode aktif ('./vo/x.wav' di situs statis). */
/** Proyek aktif (diisi server lewat window.STUDIO_PID): semua API editor & berkas berada di bawah /api/p/<pid> dan /p/<pid>. */
export const PID = window.STUDIO_PID || '';
const scoped = (p) => (PID && /^\/(vo|sfx|media)\//.test(p) ? `/p/${PID}${p}` : p);
export const url = (p) => (STATIC && p.startsWith('/') ? BASE + p : scoped(p));
const apiPath = (p) => (PID && p.startsWith('/api/') && !/^\/api\/(p|auth|projects|jobs|ai|youtube)\b/.test(p) ? `/api/p/${PID}${p.slice(4)}` : p);
export const apiUrl = (p) => apiPath(p);
export const STATIC_MSG = 'Mode demo statis: aksi ini butuh server studio. Jalankan `studio/.venv/bin/python studio/app.py` di komputer Anda.';

export async function api(path, opt = {}) {
  if (STATIC) {
    if ((opt.method || 'GET').toUpperCase() !== 'GET') throw new Error(STATIC_MSG);
    const clean = path.split('?')[0];
    const r = await fetch(BASE + clean + '.json'); if (!r.ok) throw new Error(`tidak ada data demo untuk ${clean}`);
    return r.json();
  }
  path = apiPath(path);
  const r = await fetch(path, { headers: opt.body && !(opt.body instanceof FormData) ? { 'content-type': 'application/json' } : {}, ...opt });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.login) { location.href = '/login?next=' + encodeURIComponent(location.pathname); throw new Error('belum login'); }
  if (!r.ok || j.ok === false) throw new Error(j.error || j.message || r.statusText); return j;
}
