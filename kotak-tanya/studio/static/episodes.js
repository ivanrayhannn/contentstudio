// Pemilih episode: tombol di header + panel daftar episode dengan judul, jumlah baris, dan status render.
import { url, apiUrl } from './net.js';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = (ts) => { const d = (Date.now() / 1000 - ts); if (d < 60) return 'baru saja'; if (d < 3600) return `${Math.floor(d / 60)} mnt lalu`; if (d < 86400) return `${Math.floor(d / 3600)} jam lalu`; return `${Math.floor(d / 86400)} hari lalu`; };

export function statusChips(info) {
  const h = info.has || {}; const chips = [];
  if (h.final) chips.push(['final', '<i class="ic ic-rocket"></i>final']);
  if (h.studio_mix) chips.push(['mix', '<i class="ic ic-mix"></i>mix']);
  if (h.clean) chips.push(['clean', '<i class="ic ic-clap"></i>pratinjau bersih']);
  else if (h.silent) chips.push(['silent', '<i class="ic ic-film"></i>render diam']);
  if (!chips.length) chips.push(['none', 'belum dirender']);
  return chips.map(([k, l]) => `<span class="chip chip-${k}">${l}</span>`).join('');
}

export function initEpisodePicker({ btn, menu, onPick, isDirty, onImport, onNew, onDelete }) {
  let list = [], current = null;
  const render = () => {
    btn.innerHTML = current ? `<span class="epnum">EP ${String(current.n).padStart(2, '0')}</span><span class="eptitle">${esc(current.title)}</span><span class="caret"><i class="ic ic-caret"></i></span>` : `<span class="eptitle">${list.length ? 'Pilih episode' : 'Belum ada episode'}</span><span class="caret"><i class="ic ic-caret"></i></span>`;
    menu.innerHTML = `<div class="ep-head">Episode <small>${list.length} tersedia · folder epNN/ dengan timeline.json</small></div>` +
      (list.length ? list.map((e) => `<div class="ep-row"><button class="ep-item ${current?.id === e.id ? 'on' : ''}" data-ep="${e.id}">
        <span class="epnum">${String(e.n).padStart(2, '0')}</span>
        <span class="ep-body"><b>${esc(e.title)}</b><span class="ep-meta">${e.lines} baris · ${e.sfx} SFX · ${e.duration} s · ${e.speakers.map(esc).join(', ')}</span><span class="ep-chips">${statusChips(e)}</span></span>
        <span class="ep-time">${ago(e.modified)}</span></button>
        <span class="ep-actions"><a class="small btn" href="${url(apiUrl(`/api/episodes/${e.id}/export`))}" download title="Ekspor ${e.id} sebagai zip (episode + VO + SFX + pustaka)"><i class="ic ic-down"></i>zip</a><button class="small danger" data-del="${e.id}" title="Hapus episode" aria-label="Hapus episode"><i class="ic ic-trash"></i></button></span></div>`).join('')
        : `<p class="ep-empty">Belum ada episode. Impor paket episode (zip/folder) atau buat episode baru.</p>`) +
      `<div class="ep-foot"><button class="small" data-act="import"><i class="ic ic-up"></i>Impor episode…</button><button class="small" data-act="new"><i class="ic ic-plus"></i>Episode baru…</button></div>`;
  };
  const close = () => menu.classList.remove('open');
  btn.onclick = (e) => { e.stopPropagation(); menu.classList.toggle('open'); };
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  menu.onclick = async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act; if (act) { close(); return act === 'import' ? onImport() : onNew(list); }
    const del = e.target.closest('[data-del]')?.dataset.del; if (del) { close(); const info = list.find((x) => x.id === del); return onDelete(del, info?.title || ''); }
    if (e.target.closest('a')) return;
    const it = e.target.closest('.ep-item'); if (!it) return; const id = it.dataset.ep; close();
    if (id === current?.id) return;
    if (isDirty() && !confirm('Perubahan episode ini belum disimpan. Tetap pindah episode? (perubahan hilang)')) return;
    await onPick(id);
  };
  return {
    setList(l) { list = l; if (current && !list.some((x) => x.id === current.id)) current = null; render(); },
    setCurrent(info) { current = info; if (info) { const i = list.findIndex((x) => x.id === info.id); if (i >= 0) list[i] = info; else list.push(info); } render(); },
    get list() { return list; },
  };
}
