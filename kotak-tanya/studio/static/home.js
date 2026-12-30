import { $, $$, api, ask, cap, esc, toast, requireUser, userMenu, fmtDate, STAGES, stageIndex } from './common.js';

const TONES = ['Santai', 'Hangat & nostalgia', 'Haru', 'Kocak', 'Inspiratif', 'Misteri', 'Dokumenter'];
const user = await requireUser(); userMenu(user);
$('#newTone').innerHTML = TONES.map((t) => `<option>${t}</option>`).join('');

async function load() {
  const list = await api('/api/projects');
  $('#emptyHome').hidden = list.length > 0; $('#btnNew').hidden = !list.length; $('#projects').innerHTML = list.map(card).join('');
  $$('[data-del]').forEach((b) => (b.onclick = async () => { const p = list.find((x) => x.id === b.dataset.del); if (!(await ask(`Hapus "${p.title}"?`, 'Semua video dan berkas proyek ini ikut terhapus. Tidak bisa dibatalkan.', { ok: 'Hapus proyek', danger: true }))) return; await api(`/api/projects/${p.id}`, { method: 'DELETE' }); toast('Proyek dihapus'); load(); }));
}
function card(p) {
  const si = stageIndex(p.stage), done = p.status === 'completed'; const job = p.jobs?.[0];
  const count = [p.videos && `${p.videos} video`, p.published && `${p.published} terbit`].filter(Boolean).join(' · ');
  return `<article class="card">
    <h2><a href="/p/${p.id}">${esc(p.title)}</a></h2><button class="small icon ghost del" data-del="${p.id}" title="Hapus proyek" aria-label="Hapus proyek ${esc(p.title)}"><i class="ic ic-trash"></i></button>
    <p class="idea">${esc(p.idea || 'Ide belum ditulis')}</p>
    <div class="steps" aria-hidden="true">${STAGES.map((_, i) => `<i class="${done || i <= si ? 'on' : ''}"></i>`).join('')}</div>
    <div class="meta">${job ? `<span class="badge run">${esc(cap(job.name))}</span>` : `<span class="now">${done ? 'Selesai' : STAGES[si][1]}</span>`}<span class="sub">${count || fmtDate(p.updated_at)}</span></div>
  </article>`;
}
const openNew = () => { $('#formNew').reset(); $('#dlgNew').showModal(); $('#newTitle').focus(); };
$('#btnNew').onclick = openNew; $('#emptyNew').onclick = openNew; $('#newCancel').onclick = () => $('#dlgNew').close();
$('#formNew').onsubmit = async (e) => {
  e.preventDefault(); $('#newGo').disabled = true;
  try {
    const { project } = await api('/api/projects', { method: 'POST', body: JSON.stringify({ title: $('#newTitle').value.trim(), idea: $('#newIdea').value.trim(), tone: $('#newTone').value, target_duration: +$('#newDur').value, platform: $('#newPlatform').value }) });
    location.href = `/p/${project.id}`;
  } catch (err) { toast('Gagal: ' + err.message, 5000); $('#newGo').disabled = false; }
};
load();
window.__home = { load };
