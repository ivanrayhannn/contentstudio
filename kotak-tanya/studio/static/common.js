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
  el.innerHTML = `${user.is_admin && location.pathname !== '/admin' ? '<a class="btn small" href="/admin" title="Panel admin: manajemen pengguna"><i class="ic ic-settings"></i><span class="tx">Admin</span></a>' : ''}<span class="who" data-initial="${esc((user.name || user.email).trim()[0]?.toUpperCase())}" title="${esc(user.name || '')} (${esc(user.email)})">${esc(user.name || user.email)}</span><button id="btnLogout" class="small" title="Keluar"><i class="ic ic-logout"></i><span class="tx">Keluar</span></button>`;
  $('#btnLogout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); location.href = '/login'; };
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
    if (j.status === 'done' || j.status === 'failed') return j;
    await new Promise((r) => setTimeout(r, every));
  }
}
