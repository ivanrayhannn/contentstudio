// Kelola episode: dialog impor (zip / folder, pratinjau → pilih → impor), dialog episode baru, ekspor & hapus.
const $ = (s, r = document) => r.querySelector(s); const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const api = async (url, opt = {}) => { const r = await fetch(url, { headers: opt.body && !(opt.body instanceof FormData) ? { 'content-type': 'application/json' } : {}, ...opt }); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || j.message || r.statusText); return j; };

/** Kumpulkan File dari drop: zip langsung; folder ditelusuri (webkitGetAsEntry) dan tiap file diberi jalur relatifnya. */
async function filesFromDrop(dt) {
  const out = [];
  const walk = (entry, prefix) => new Promise((res) => {
    if (entry.isFile) entry.file((f) => { out.push({ file: f, path: prefix + f.name }); res(); }, res);
    else if (entry.isDirectory) { const rd = entry.createReader(); const all = []; const next = () => rd.readEntries(async (es) => { if (!es.length) { for (const e of all) await walk(e, prefix + entry.name + '/'); return res(); } all.push(...es); next(); }, res); next(); }
    else res();
  });
  const items = [...(dt.items || [])];
  if (items.length && items[0].webkitGetAsEntry) { for (const it of items) { const en = it.webkitGetAsEntry?.(); if (en) await walk(en, ''); } }
  if (!out.length) for (const f of dt.files) out.push({ file: f, path: f.name });
  return out;
}

export function initManage({ onEpisodesChanged, onOpen, toast, currentEp }) {
  const dlg = $('#dlgImport'), dlgNew = $('#dlgNew'); let stage = null;

  // ---------- impor ----------
  const showStep = (n) => { [1, 2, 3].forEach((i) => ($('#impStep' + i).hidden = i !== n)); };
  const openImport = () => { showStep(1); $('#impDrop').classList.remove('over'); dlg.showModal(); };
  async function upload(list) {
    if (!list.length) return toast('Tidak ada file');
    const fd = new FormData(); let total = 0; for (const { file, path } of list) { fd.append('files', file, path); total += file.size; }
    $('#impStatus').textContent = `Mengunggah ${list.length} file (${(total / 1048576).toFixed(1)} MB)…`;
    try { stage = await api('/api/episodes/import/stage', { method: 'POST', body: fd }); renderPreview(); showStep(2); }
    catch (e) { $('#impStatus').textContent = 'Gagal: ' + e.message; }
  }
  function renderPreview() {
    const eps = stage.episodes, free = stage.next_free; let nextFree = free;
    $('#impEpisodes').innerHTML = eps.length ? `<table><thead><tr><th></th><th>Episode</th><th>Judul</th><th>Baris</th><th>VO</th><th>SFX</th><th>Status</th></tr></thead><tbody>${eps.map((e, i) => {
      if (e.error) return `<tr><td></td><td>${esc(e.ep)}</td><td colspan="5" class="warn">${esc(e.error)}</td></tr>`;
      const vo = `${e.vo_in_package.length} di paket${e.vo_reuse.length ? `, ${e.vo_reuse.length} dari proyek` : ''}${e.vo_missing.length ? `, <b class="warn">${e.vo_missing.length} hilang</b>` : ''}`;
      const sfx = `${e.sfx} dipakai${e.sfx_new.length ? `, ${e.sfx_new.length} baru` : ''}${e.sfx_missing.length ? `, <b class="warn">${e.sfx_missing.length} tidak ada</b>` : ''}`;
      const target = e.exists ? nextFree++ : null;
      const status = e.exists ? `<span class="badge warn">sudah ada</span> <select data-mode="${i}"><option value="renumber">impor sebagai nomor baru</option><option value="overwrite">timpa ${esc(e.ep)}</option></select> <input type="number" min="1" max="99" value="${target}" data-target="${i}" style="width:64px" title="nomor episode tujuan">` : `<span class="badge rec">baru</span>`;
      return `<tr><td><input type="checkbox" data-sel="${i}" checked></td><td><b>${esc(e.ep)}</b>${e.has_scene ? '' : ' <span class="badge warn" title="tanpa scene.js/index.html: tidak bisa dirender">tanpa scene</span>'}</td><td>${esc(e.title)}</td><td>${e.lines}</td><td>${vo}</td><td>${sfx}</td><td>${status}</td></tr>`; }).join('')}</tbody></table>`
      : `<p class="warn">Tidak ada <code>epNN/timeline.json</code> di unggahan (${stage.files} file dikenali). Pastikan zip/folder berisi folder episode seperti <code>ep02/</code>.</p>`;
    $('#impShared').innerHTML = stage.shared.length ? `<details ${stage.shared.some((s) => s.status !== 'same') ? 'open' : ''}><summary>Pustaka bersama di paket (${stage.shared.filter((s) => s.status !== 'same').length} berbeda dari proyek)</summary>
      <p class="hint">lib/, render.js, mix.js, skrip audio dipakai SEMUA episode. Episode produksi belakangan biasanya butuh pustaka versi terbarunya; salinan lama disimpan sebagai <code>*.sebelum-impor</code>.</p>
      ${stage.shared.map((s) => `<label class="inline"><input type="checkbox" data-shared="${esc(s.path)}" ${s.status === 'same' ? 'disabled' : 'checked'}> <code>${esc(s.path)}</code> <span class="badge ${s.status === 'same' ? 'dim' : s.status === 'new' ? 'rec' : 'warn'}">${{ same: 'sama', new: 'baru', changed: 'berbeda' }[s.status]}</span></label>`).join('')}</details>` : '';
    $('#impGo').disabled = !eps.some((e) => !e.error);
    $('#impEpisodes').onchange = (e) => { const i = e.target.dataset.mode; if (i != null) { const inp = $(`[data-target="${i}"]`); inp.disabled = e.target.value === 'overwrite'; } };
  }
  async function doImport() {
    const sel = stage.episodes.map((e, i) => ({ e, i })).filter(({ e, i }) => !e.error && $(`[data-sel="${i}"]`)?.checked).map(({ e, i }) => {
      const mode = $(`[data-mode="${i}"]`)?.value; return { ep: e.ep, overwrite: mode === 'overwrite', target: e.exists && mode === 'renumber' ? +$(`[data-target="${i}"]`).value : null }; });
    if (!sel.length) return toast('Pilih minimal satu episode');
    const shared = $$('[data-shared]').filter((c) => c.checked && !c.disabled).map((c) => c.dataset.shared);
    $('#impGo').disabled = true; $('#impGo').textContent = 'Mengimpor…';
    try {
      const r = await api('/api/episodes/import', { method: 'POST', body: JSON.stringify({ token: stage.token, episodes: sel, shared, tts_missing: $('#impTts').checked }) });
      $('#impResult').innerHTML = r.reports.map((rep) => rep.error ? `<li class="warn"><b>${esc(rep.ep)}</b>: ${esc(rep.error)}</li>` :
        `<li><b>${esc(rep.ep)}</b>${rep.from !== rep.ep ? ` (dari ${esc(rep.from)}, id VO diberi awalan ${esc(rep.ep)}_)` : ''}: ${rep.files.length} berkas, ${rep.vo.length} VO, ${rep.sfx.length} SFX baru${rep.vo_tts?.length ? `, ${rep.vo_tts.length} VO dibuat dengan TTS` : ''}${rep.shared.length ? `, pustaka: ${rep.shared.map(esc).join(', ')}` : ''}${rep.vo_missing.length ? ` — <span class="warn">VO hilang: ${rep.vo_missing.map(esc).join(', ')}</span>` : ''}${rep.warnings.map((w) => ` — <span class="warn">${esc(w)}</span>`).join('')}</li>`).join('');
      showStep(3); const ok = r.reports.filter((x) => !x.error);
      onEpisodesChanged(r.episodes); if (ok.length) { toast(`${ok.length} episode diimpor`); $('#impOpen').onclick = () => { dlg.close(); onOpen(ok[0].ep); }; $('#impOpen').hidden = false; } else $('#impOpen').hidden = true;
    } catch (e) { toast('Impor gagal: ' + e.message, 5000); }
    $('#impGo').disabled = false; $('#impGo').textContent = 'Impor';
  }
  $('#impZip').onchange = () => { upload([...$('#impZip').files].map((f) => ({ file: f, path: f.name }))); $('#impZip').value = ''; };
  $('#impDir').onchange = () => { upload([...$('#impDir').files].map((f) => ({ file: f, path: f.webkitRelativePath || f.name }))); $('#impDir').value = ''; };
  const drop = $('#impDrop'); drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = async (e) => { e.preventDefault(); drop.classList.remove('over'); upload(await filesFromDrop(e.dataTransfer)); };
  $('#impBack').onclick = () => showStep(1); $('#impGo').onclick = doImport; $('#impClose').onclick = () => dlg.close();
  $$('[data-close]', dlg).forEach((b) => (b.onclick = () => dlg.close()));

  // ---------- episode baru ----------
  async function openNew(list) {
    const { number } = await api('/api/episodes/next-free'); $('#newNum').value = number; $('#newTitle').value = '';
    $('#newTemplate').innerHTML = '<option value="">(kosong — tanpa scene, hanya audio/subtitle)</option>' + list.map((e) => `<option value="${esc(e.id)}" ${e.id === currentEp() ? 'selected' : ''}>${esc(e.id)} — ${esc(e.title)}</option>`).join('');
    dlgNew.showModal(); $('#newTitle').focus();
  }
  $('#newGo').onclick = async (e) => {
    e.preventDefault();
    try { const r = await api('/api/episodes/new', { method: 'POST', body: JSON.stringify({ number: +$('#newNum').value, title: $('#newTitle').value.trim(), template: $('#newTemplate').value || null, duration: +$('#newDur').value || 30 }) }); dlgNew.close(); onEpisodesChanged(r.episodes); toast(`${r.ep} dibuat${r.copied.length ? ' dari template' : ''}`); onOpen(r.ep); }
    catch (err) { toast('Gagal: ' + err.message, 5000); }
  };
  $$('[data-close]', dlgNew).forEach((b) => (b.onclick = (e) => { e.preventDefault(); dlgNew.close(); }));

  // ---------- hapus ----------
  async function remove(ep, title) {
    if (!confirm(`Hapus ${ep} "${title}"? Folder ${ep}/ akan dihapus (render, dokumen, timeline).`)) return null;
    const withAudio = confirm(`Hapus juga file VO ${ep} di audio/vo/ yang tidak dipakai episode lain?\nOK = ya, hapus audionya · Batal = simpan audionya`);
    const r = await api(`/api/episodes/${ep}?with_audio=${withAudio ? 1 : 0}`, { method: 'DELETE' }); toast(`${ep} dihapus${r.removed_vo.length ? ` (+${r.removed_vo.length} VO)` : ''}`); onEpisodesChanged(r.episodes); return r;
  }

  return { openImport, openNew, remove };
}
