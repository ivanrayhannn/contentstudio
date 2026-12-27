import { $, $$, api, esc, toast, requireUser, userMenu, fmtDate, fmtDur, countJobs, jobActive, jobButtons, bindJobButtons, JOB_TEXT } from './common.js';

userMenu(await requireUser());
const BADGE = { queued: 'dim', running: 'run', paused: 'warn', done: 'rec', failed: 'bad', canceled: 'dim' };
const ask = (title, text) => new Promise((res) => { $('#cfTitle').textContent = title; $('#cfText').textContent = text; const d = $('#dlgConfirm'); d.returnValue = ''; d.onclose = () => res(d.returnValue === 'ok'); d.showModal(); });
const open = new Set(); let timer = null; let drawn = {};

const secs = (a, b) => (new Date(b) - new Date(a)) / 1000;
function info(j, now) {
  if (j.status === 'queued') return j.started_at ? 'Menunggu giliran untuk dilanjutkan' : 'Menunggu giliran';
  if (jobActive(j)) return `Dimulai ${fmtDur(Math.max(0, secs(j.started_at, now)))} lalu${j.last ? ` · ${esc(j.last)}` : ''}`;
  const t = j.started_at && j.finished_at ? secs(j.started_at, j.finished_at) : 0, took = t >= 1 ? ` · lama ${fmtDur(t)}` : '';
  return `${fmtDate(j.finished_at || j.created_at)}${took}${j.status === 'failed' && j.error ? ` · ${esc(j.error)}` : ''}`;
}
function row(j, now) {
  const link = /^https:\/\/claude\.ai\//.test(j.result?.session_url || '') ? `<a href="${esc(j.result.session_url)}" target="_blank" rel="noreferrer">Buka sesi Claude</a>` : '';
  return `<article class="job ${j.status}" id="${j.id}">
    <div class="job-head"><b>${esc(j.name)}</b><span class="badge ${BADGE[j.status]}">${JOB_TEXT[j.status]}</span>${jobActive(j) ? `<span class="pct">${j.progress}%</span>` : ''}</div>
    ${jobActive(j) ? `<div class="bar" role="progressbar" aria-valuenow="${j.progress}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(j.name)}"><i style="width:${j.progress}%"></i></div>` : ''}
    <div class="job-meta">${j.project_title ? `<a href="/p/${j.project_id}">${esc(j.project_title)}</a> · ` : ''}${info(j, now)}</div>
    <div class="job-foot">${jobButtons(j)}${link}${j.job_type === 'claude' && jobActive(j) ? '<span class="hint">Dikerjakan di sesi Claude, jadi tidak bisa dijeda.</span>' : ''}</div>
    ${j.log ? `<details data-log="${j.id}" ${open.has(j.id) ? 'open' : ''}><summary>Log</summary><pre>${esc(j.log)}</pre></details>` : ''}
  </article>`;
}
function draw(el, html) {   // hanya bila berubah, supaya fokus tombol dan pilihan teks di log tidak hilang
  if (drawn[el.id] === html) return; const at = document.activeElement?.dataset?.job && { ...document.activeElement.dataset };
  const tops = Object.fromEntries($$('pre', el).map((p) => [p.parentElement.dataset.log, p.scrollTop + p.clientHeight >= p.scrollHeight - 4 ? 1e9 : p.scrollTop]));
  el.innerHTML = html; drawn[el.id] = html;
  $$('details', el).forEach((d) => { $('pre', d).scrollTop = tops[d.dataset.log] ?? 1e9; d.ontoggle = () => { if (d.open) { open.add(d.dataset.log); $('pre', d).scrollTop = 1e9; } else open.delete(d.dataset.log); }; });
  if (at) (el.querySelector(`[data-job="${at.job}"][data-act="${at.act}"]`) || el.querySelector(`[data-job="${at.job}"]`))?.focus();
}
async function load() {
  clearTimeout(timer); let n = 0;
  try {
    const { jobs, now } = await api('/api/jobs'); const act = jobs.filter(jobActive), past = jobs.filter((j) => !jobActive(j)); n = act.length; countJobs(n);
    draw($('#active'), act.map((j) => row(j, now)).join('') || '<div class="hint">Tidak ada yang berjalan. Mulai dari Generate video atau Buat video dengan Claude di halaman proyek.</div>');
    draw($('#past'), past.map((j) => row(j, now)).join('') || '<div class="hint">Riwayat kosong.</div>'); $('#btnClear').hidden = !past.length;
  } catch { /* koneksi putus sebentar; dicoba lagi */ }
  timer = setTimeout(load, n ? 2000 : 8000);
}
bindJobButtons(document.body, ask, load);
$('#btnClear').onclick = async () => { if (!(await ask('Hapus semua riwayat?', 'Hanya catatan job yang dihapus. Video dan proyek tetap ada.'))) return; try { const r = await api('/api/jobs', { method: 'DELETE' }); toast(`${r.removed} catatan dihapus`); } catch (e) { toast(e.message, 5000); } load(); };
load();
