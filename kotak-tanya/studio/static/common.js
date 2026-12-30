// Dipakai semua halaman: fetch JSON, toast, penjaga login, format kecil.
import { ask } from './ui.js';
export { ask };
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
  const name = user.name || user.email;
  el.innerHTML = `<a class="btn small ghost" href="/jobs" id="navJobs">Job<span class="count" id="navJobsN" hidden></span></a>
    <button class="avatar" popovertarget="mUser" aria-label="Akun ${esc(name)}">${esc(name.trim()[0]?.toUpperCase())}</button>
    <div class="menu" id="mUser" popover><div class="id"><b class="who">${esc(name)}</b><small>${esc(user.email)}</small></div>${user.is_admin ? '<a href="/admin">Panel admin</a>' : ''}<button id="btnLogout">Keluar</button></div>`;
  $('#btnLogout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); location.href = '/login'; };
  countJobs(); setInterval(() => { if (!document.hidden) countJobs(); }, 15000);
}
export async function countJobs(n) {
  try { n ??= (await api('/api/jobs?count=1')).active; } catch { return; }
  const el = $('#navJobsN'); if (el) { el.hidden = !n; el.textContent = n; }
}

// ---------- job ----------
export const JOB_TEXT = { queued: 'Antre', running: 'Berjalan', paused: 'Dijeda', done: 'Selesai', failed: 'Gagal', canceled: 'Dibatalkan' };
const JOB_TONE = { queued: '', running: 'run', paused: 'warn', done: 'good', failed: 'bad', canceled: '' };
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const jobActive = (j) => ['queued', 'running', 'paused'].includes(j.status);
export const sessionLink = (j) => (/^https:\/\/claude\.ai\//.test(j.result?.session_url || '') ? `<a href="${esc(j.result.session_url)}" target="_blank" rel="noreferrer">Buka sesi Claude</a>` : '');
const secs = (a, b) => (new Date(b) - new Date(a)) / 1000;
/** Satu job, sama di menu Job dan di halaman proyek. Jeda/lanjut + batal selama aktif, hapus setelah berakhir. */
export function jobCard(j, { now = Date.now(), project = false, logOpen = false } = {}) {
  const on = jobActive(j), claude = j.job_type === 'claude'; const last = j.last ?? (j.log || '').trimEnd().split('\n').pop();
  const b = (act, text, cls = '') => `<button class="small ${cls}" data-job="${j.id}" data-act="${act}">${text}</button>`;
  const acts = !on ? b('remove', '<i class="ic ic-trash"></i>', 'icon ghost').replace('<button', '<button title="Hapus dari riwayat" aria-label="Hapus dari riwayat"') : (claude ? '' : j.status === 'paused' ? b('resume', 'Lanjutkan') : b('pause', 'Jeda')) + b('cancel', 'Batalkan', 'ghost danger');
  const took = j.started_at && j.finished_at ? secs(j.started_at, j.finished_at) : 0;
  const meta = [sessionLink(j), project && j.project_title ? `<a href="/p/${j.project_id}">${esc(j.project_title)}</a>` : '',
    ...(j.status === 'queued' ? ['Menunggu giliran'] : on ? [`${fmtDur(Math.max(0, secs(j.started_at, now)))}`, esc(last)] : [fmtDate(j.finished_at || j.created_at), took >= 1 ? fmtDur(took) : '', j.error && (j.status === 'failed' || claude) ? `<span class="bad">${esc(j.error)}</span>` : ''])].filter(Boolean);
  return `<article class="job ${j.status}" id="${j.id}">
    <div class="job-head"><b>${esc(cap(j.name))}</b><span class="badge ${JOB_TONE[j.status]}">${JOB_TEXT[j.status]}</span>${on && j.started_at ? `<span class="pct">${j.progress || 0}%</span>` : ''}</div>
    <div class="job-meta">${meta.join(' · ')}</div><div class="job-acts">${acts}</div>
    ${on && j.started_at ? `<div class="progress" role="progressbar" aria-valuenow="${j.progress || 0}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(j.name)}"><i style="width:${j.progress || 0}%"></i></div>` : ''}
    ${j.log ? `<details data-log="${j.id}" ${logOpen ? 'open' : ''}><summary>Log</summary><pre>${esc(j.log)}</pre></details>` : ''}
  </article>`;
}
/** Pasang sekali pada wadah; `after(tindakan)` dipanggil setelah aksi. */
export function bindJobButtons(root, after) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act][data-job]'); if (!b) return; const { job, act } = b.dataset;
    if (act === 'cancel' && !(await ask('Batalkan job ini?', 'Yang sudah dikerjakan tidak bisa dilanjutkan. Video yang sudah jadi tidak berubah.', { ok: 'Batalkan job', danger: true }))) return;
    b.disabled = true;
    try { await api(`/api/jobs/${job}${act === 'remove' ? '' : `/${act}`}`, { method: act === 'remove' ? 'DELETE' : 'POST' }); }
    catch (err) { toast(err.message, 5000); }
    b.disabled = false; countJobs(); after?.(act);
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
