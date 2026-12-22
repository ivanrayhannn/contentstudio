// Pemilih episode: tombol di header + panel daftar episode dengan judul, jumlah baris, dan status render.
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = (ts) => { const d = (Date.now() / 1000 - ts); if (d < 60) return 'baru saja'; if (d < 3600) return `${Math.floor(d / 60)} mnt lalu`; if (d < 86400) return `${Math.floor(d / 3600)} jam lalu`; return `${Math.floor(d / 86400)} hari lalu`; };

export function statusChips(info) {
  const h = info.has || {}; const chips = [];
  if (h.final) chips.push(['final', '🚀 final']);
  if (h.studio_mix) chips.push(['mix', '🎚 mix']);
  if (h.clean) chips.push(['clean', '🎬 pratinjau bersih']);
  else if (h.silent) chips.push(['silent', '🎞 render diam']);
  if (!chips.length) chips.push(['none', 'belum dirender']);
  return chips.map(([k, l]) => `<span class="chip chip-${k}">${l}</span>`).join('');
}

export function initEpisodePicker({ btn, menu, onPick, isDirty }) {
  let list = [], current = null;
  const render = () => {
    btn.innerHTML = current ? `<span class="epnum">EP ${String(current.n).padStart(2, '0')}</span><span class="eptitle">${esc(current.title)}</span><span class="caret">▾</span>` : 'Episode ▾';
    menu.innerHTML = `<div class="ep-head">Episode <small>${list.length} tersedia · folder epNN/ dengan timeline.json</small></div>` +
      list.map((e) => `<button class="ep-item ${current?.id === e.id ? 'on' : ''}" data-ep="${e.id}">
        <span class="epnum">${String(e.n).padStart(2, '0')}</span>
        <span class="ep-body"><b>${esc(e.title)}</b><span class="ep-meta">${e.lines} baris · ${e.sfx} SFX · ${e.duration} s · ${e.speakers.map(esc).join(', ')}</span><span class="ep-chips">${statusChips(e)}</span></span>
        <span class="ep-time">${ago(e.modified)}</span></button>`).join('');
  };
  const close = () => menu.classList.remove('open');
  btn.onclick = (e) => { e.stopPropagation(); menu.classList.toggle('open'); };
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  menu.onclick = async (e) => {
    const it = e.target.closest('.ep-item'); if (!it) return; const id = it.dataset.ep; close();
    if (id === current?.id) return;
    if (isDirty() && !confirm('Perubahan episode ini belum disimpan. Tetap pindah episode? (perubahan hilang)')) return;
    await onPick(id);
  };
  return {
    setList(l) { list = l; render(); },
    setCurrent(info) { current = info; if (info) { const i = list.findIndex((x) => x.id === info.id); if (i >= 0) list[i] = info; else list.push(info); } render(); },
    get list() { return list; },
  };
}
