// Dipakai semua halaman: fetch JSON, toast, penjaga login, format kecil.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function api(path, opt = {}) {
  const r = await fetch(path, { headers: opt.body && !(opt.body instanceof FormData) ? { 'content-type': 'application/json' } : {}, ...opt });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && j.login) { location.href = '/login?next=' + encodeURIComponent(location.pathname); throw new Error('belum login'); }
  if (!r.ok || j.ok === false) throw new Error(j.error || j.message || r.statusText);
  return j;
}

let toastEl;
export function toast(msg, ms = 2800) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'toast'; document.body.appendChild(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastEl._h); toastEl._h = setTimeout(() => toastEl.classList.remove('on'), ms);
}

export async function requireUser() {
  const { user } = await api('/api/auth/me');
  if (!user) { location.href = '/login?next=' + encodeURIComponent(location.pathname); throw new Error('belum login'); }
  return user;
}

export function userMenu(user) {
  const el = $('#userMenu'); if (!el) return;
  el.innerHTML = `<a class="btn small" href="/jobs" id="navJobs" title="Job: pantau, jeda, atau batalkan pekerjaan"><i class="ic ic-log"></i><span class="tx">Job</span><span class="count" id="navJobsN" hidden></span></a>${user.is_admin && location.pathname !== '/admin' ? '<a class="btn small" href="/admin" title="Panel admin: manajemen pengguna"><i class="ic ic-settings"></i><span class="tx">Admin</span></a>' : ''}<span class="who" data-initial="${esc((user.name || user.email).trim()[0]?.toUpperCase())}" title="${esc(user.name || '')} (${esc(user.email)})">${esc(user.name || user.email)}</span><button id="btnLogout" class="small" title="Keluar"><i class="ic ic-logout"></i><span class="tx">Keluar</span></button>`;
  $('#btnLogout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); location.href = '/login'; };
  countJobs(); setInterval(() => { if (!document.hidden) countJobs(); }, 15000);
}
export async function countJobs(n) {
  try { n ??= (await api('/api/jobs?count=1')).active; } catch { return; }
  const el = $('#navJobsN'); if (el) { el.hidden = !n; el.textContent = n; }
}

// ---------- job ----------
export const JOB_TEXT = { queued: 'antre', running: 'berjalan', paused: 'dijeda', done: 'selesai', failed: 'gagal', canceled: 'dibatalkan' };
export const jobActive = (j) => ['queued', 'running', 'paused'].includes(j.status);
/** Tombol sesuai status: jeda/lanjut + batal selama aktif, hapus setelah berakhir. */
export function jobButtons(j, { remove = true } = {}) {
  const b = (act, icon, text, cls = '') => `<button class="small ${cls}" data-job="${j.id}" data-act="${act}"><i class="ic ic-${icon}"></i>${text}</button>`;
  if (!jobActive(j)) return remove ? b('remove', 'trash', 'Hapus', 'danger') : '';
  const pause = j.job_type === 'claude' ? '' : j.status === 'paused' ? b('resume', 'play', 'Lanjutkan') : b('pause', 'pause', 'Jeda');
  return pause + b('cancel', 'x', 'Batalkan', 'danger');
}
/** Pasang sekali pada wadah; `ask(judul, teks)` → Promise<boolean>, `after()` dipanggil setelah aksi. */
export function bindJobButtons(root, ask, after) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const { job, act } = b.dataset;
    if (act === 'cancel' && !(await ask('Batalkan job ini?', 'Yang sudah dikerjakan tidak bisa dilanjutkan. Video yang sudah jadi sebelumnya tidak berubah.'))) return;
    b.disabled = true;
    try { await api(`/api/jobs/${job}${act === 'remove' ? '' : `/${act}`}`, { method: act === 'remove' ? 'DELETE' : 'POST' }); }
    catch (err) { toast(err.message, 5000); }
    b.disabled = false; countJobs(); after?.();
  });
}

export const fmtDur = (s) => { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const fmtDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? iso : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); };
export const STAGES = [['ide', 'Ide'], ['storyline', 'Storyline'], ['storyboard', 'Storyboard'], ['video', 'Video'], ['edit', 'Edit'], ['publish', 'Publish']];
export const stageIndex = (s) => Math.max(0, STAGES.findIndex(([k]) => k === s));

/** Pantau job sampai selesai; onTick(job) dipanggil tiap polling. */
export async function pollJob(jid, onTick, every = 1500) {
  let miss = 0;
  for (;;) {
    let j;
    try { j = await api(`/api/jobs/${jid}`); miss = 0; }
    catch (e) { if (++miss > 40) throw e; await new Promise((r) => setTimeout(r, 3000)); continue; }   // koneksi putus / server sedang diperbarui: coba lagi ±2 menit
    onTick?.(j);
    if (!jobActive(j)) return j;
    await new Promise((r) => setTimeout(r, every));
  }
}
