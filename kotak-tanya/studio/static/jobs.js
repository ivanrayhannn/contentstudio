import { $, $$, api, ask, toast, requireUser, userMenu, countJobs, jobActive, jobCard, bindJobButtons } from './common.js';

userMenu(await requireUser());
const open = new Set(); let timer = null; let drawn = {};
const row = (j, now) => jobCard(j, { now, project: true, logOpen: open.has(j.id) });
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
    draw($('#active'), act.map((j) => row(j, now)).join('') || '<p class="empty">Tidak ada job yang berjalan.</p>');
    draw($('#past'), past.map((j) => row(j, now)).join('')); $('#pPast').hidden = !past.length;
  } catch { /* koneksi putus sebentar; dicoba lagi */ }
  timer = setTimeout(load, n ? 2000 : 8000);
}
bindJobButtons(document.body, load);
$('#btnClear').onclick = async () => { if (!(await ask('Hapus semua riwayat?', 'Hanya catatan job yang dihapus. Video dan proyek tetap ada.', { ok: 'Hapus riwayat', danger: true }))) return; try { const r = await api('/api/jobs', { method: 'DELETE' }); toast(`${r.removed} catatan dihapus`); } catch (e) { toast(e.message, 5000); } load(); };
load();
