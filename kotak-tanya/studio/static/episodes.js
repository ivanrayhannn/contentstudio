// Pemilih episode: tombol di header + panel daftar episode dengan judul, jumlah baris, dan status render.
import { url, apiUrl } from './net.js';
import { ask } from './ui.js';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ago = (ts) => { const d = (Date.now() / 1000 - ts); if (d < 60) return 'baru saja'; if (d < 3600) return `${Math.floor(d / 60)} mnt lalu`; if (d < 86400) return `${Math.floor(d / 3600)} jam lalu`; return `${Math.floor(d / 86400)} hari lalu`; };

const status = ({ has: h = {} }) => (h.final ? 'final' : h.studio_mix ? 'video dengan audio' : h.clean || h.silent ? 'belum ada audio di video' : 'belum dirender');

export function initEpisodePicker({ btn, menu, onPick, isDirty, onImport, onNew, onDelete }) {
  let list = [], current = null;
  const render = () => {
    btn.innerHTML = current ? `<span class="epnum">EP ${String(current.n).padStart(2, '0')}</span><span class="eptitle">${esc(current.title)}</span><i class="ic ic-caret"></i>` : `<span class="eptitle">${list.length ? 'Pilih episode' : 'Belum ada episode'}</span><i class="ic ic-caret"></i>`;
    menu.innerHTML = (list.length ? list.map((e) => `<div class="ep-row"><button class="ep-item ${current?.id === e.id ? 'on' : ''}" data-ep="${e.id}">
        <span class="epnum">${String(e.n).padStart(2, '0')}</span>
        <span class="ep-body"><b>${esc(e.title)}</b><span class="ep-meta">${e.lines} baris, ${e.duration} dtk, ${status(e)}, diubah ${ago(e.modified)}</span></span></button>
        <a class="btn icon ghost" href="${url(apiUrl(`/api/episodes/${e.id}/export`))}" download title="Ekspor sebagai zip" aria-label="Ekspor ${e.id} sebagai zip"><i class="ic ic-down"></i></a><button class="icon ghost" data-del="${e.id}" title="Hapus episode" aria-label="Hapus ${e.id}"><i class="ic ic-trash"></i></button></div>`).join('')
        : '<p class="ep-empty">Belum ada episode.</p>') +
      '<div class="ep-foot"><button class="ghost" data-act="new"><i class="ic ic-plus"></i>Episode baru</button><button class="ghost" data-act="import"><i class="ic ic-up"></i>Impor</button></div>';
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
    if (isDirty() && !(await ask('Pindah tanpa menyimpan?', 'Perubahan di episode ini akan hilang.', { ok: 'Pindah', danger: true }))) return;
    await onPick(id);
  };
  return {
    setList(l) { list = l; if (current && !list.some((x) => x.id === current.id)) current = null; render(); },
    setCurrent(info) { current = info; if (info) { const i = list.findIndex((x) => x.id === info.id); if (i >= 0) list[i] = info; else list.push(info); } render(); },
    get list() { return list; },
  };
}
