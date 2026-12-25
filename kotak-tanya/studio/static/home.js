import { $, $$, api, esc, toast, requireUser, userMenu, fmtDate, STAGES, stageIndex } from './common.js';

const TONES = ['Santai', 'Hangat & nostalgia', 'Haru', 'Kocak', 'Inspiratif', 'Misteri', 'Dokumenter'];
const user = await requireUser(); userMenu(user);
$('#newTone').innerHTML = TONES.map((t) => `<option>${t}</option>`).join('');

async function load() {
  const [list, ai] = await Promise.all([api('/api/projects'), api('/api/ai')]);
  $('#aiNote').hidden = ai.engine === 'claude'; $('#aiNote').textContent = ai.engine === 'claude' ? '' : `Mesin AI: template (tanpa Claude). ${ai.note} — storyline & storyboard tetap bisa disusun dan disunting manual.`;
  $('#emptyHome').hidden = list.length > 0; $('#projects').innerHTML = list.map(card).join('');
  $$('[data-open]').forEach((el) => (el.onclick = () => (location.href = `/p/${el.dataset.open}`)));
  $$('[data-del]').forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); if (!confirm('Hapus proyek ini beserta semua video & ruang kerjanya?')) return; await api(`/api/projects/${b.dataset.del}`, { method: 'DELETE' }); toast('Proyek dihapus'); load(); }));
}
function card(p) {
  const si = stageIndex(p.stage); const busy = p.jobs?.length ? `<span class="badge run"><i class="ic ic-wait"></i>${esc(p.jobs[0].name)}</span>` : '';
  const steps = STAGES.map(([k, l], i) => `<span class="step ${i < si ? 'done' : i === si ? 'cur' : ''}">${l}</span>`).join('');
  return `<article class="card" data-open="${p.id}">
    <div class="card-head"><h3>${esc(p.title)}</h3><button class="small icon danger" data-del="${p.id}" title="Hapus proyek" aria-label="Hapus proyek"><i class="ic ic-trash"></i></button></div>
    <p class="idea">${esc(p.idea || '(ide belum ditulis)')}</p>
    <div class="steps">${steps}</div>
    <div class="meta"><span>${esc(p.tone)} · ${p.target_duration} dtk · ${esc(p.platform)}</span>${busy}<span class="badge ${p.status}">${{ draft: 'draf', in_progress: 'berjalan', completed: 'selesai' }[p.status] || p.status}</span></div>
    <div class="meta sub">${p.storyline ? `storyline v${p.storyline.version}` : 'belum ada storyline'} · ${p.storyboard ? `${p.storyboard.scenes} adegan` : 'belum ada storyboard'} · ${p.videos} video · ${p.published} terbit · diubah ${fmtDate(p.updated_at)}</div>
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
