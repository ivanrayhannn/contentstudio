// Form profil suara per provider (espeak | edge | elevenlabs | recording) — dipakai di tab Profil suara dan override per baris.
// Bentuk profil: { label, provider, espeak:{...}, edge:{...}, elevenlabs:{...} } (lihat studio/tts.py).
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let PROV = {};  // info dari /api/tts/providers

export function setProviders(p) { PROV = p || {}; }
export function providers() { return PROV; }
export const PROVIDER_ORDER = ['espeak', 'edge', 'elevenlabs', 'recording'];

export function providerSelect(value, { name = 'provider' } = {}) {
  return `<select data-f="${name}" class="prov-sel">${PROVIDER_ORDER.filter((k) => PROV[k]).map((k) => {
    const p = PROV[k]; return `<option value="${k}" ${k === value ? 'selected' : ''} ${p.available ? '' : 'class="off"'}>${esc(p.label)}${p.available ? '' : ' — ' + esc(p.note)}</option>`; }).join('')}</select>`;
}

/** Field parameter untuk satu provider; nilai dari `params`. Setiap input punya data-prov & data-f agar mudah dibaca balik. */
export function providerFields(prov, params = {}) {
  const info = PROV[prov]; if (!info) return '';
  if (prov === 'recording') return `<div class="prov-note">Pembicara ini diisi rekaman manusia: unggah per baris (tombol Rekaman) atau sekaligus lewat tab <b>Rekaman batch</b>. Tidak ada TTS.</div>`;
  return `<div class="prov-fields">` + info.fields.map(([key, label, type, min, max, step]) => {
    const val = params[key] ?? '';
    if (type === 'select') {
      const voices = info.voices || [];
      if (!voices.length) return `<label>${esc(label)}<input data-prov="${prov}" data-f="${key}" value="${esc(val)}" placeholder="${prov === 'elevenlabs' ? 'voice id (daftar muncul setelah kunci diisi)' : ''}"></label>`;
      const opts = voices.map((v) => { const [id, name] = String(v).split('|'); return `<option value="${esc(id)}" ${id === val ? 'selected' : ''}>${esc(name || id)}</option>`; }).join('');
      const known = voices.some((v) => String(v).split('|')[0] === val);
      return `<label>${esc(label)}<select data-prov="${prov}" data-f="${key}">${known || !val ? '' : `<option value="${esc(val)}" selected>${esc(val)}</option>`}${opts}</select></label>`;
    }
    if (type === 'number') return `<label>${esc(label)}<input type="number" data-prov="${prov}" data-f="${key}" value="${esc(val)}" ${min != null ? `min="${min}"` : ''} ${max != null ? `max="${max}"` : ''} step="${step ?? 1}"></label>`;
    return `<label>${esc(label)}<input data-prov="${prov}" data-f="${key}" value="${esc(val)}"></label>`;
  }).join('') + `</div>` + (info.available ? '' : `<div class="prov-warn"><i class="ic ic-warn"></i> ${esc(info.label)} belum bisa dipakai: ${esc(info.note)}.</div>`);
}

/** Baca kembali profil dari sebuah elemen pembungkus (hasil providerSelect + providerFields). Menggabungkan ke `base` agar parameter provider lain tidak hilang. */
export function readProfile(root, base = {}) {
  const p = structuredClone(base); p.provider = root.querySelector('[data-f="provider"]')?.value || p.provider || 'espeak';
  root.querySelectorAll('[data-prov]').forEach((el) => { const prov = el.dataset.prov, k = el.dataset.f; p[prov] = p[prov] || {}; p[prov][k] = el.type === 'number' ? +el.value : el.value; });
  const label = root.querySelector('[data-f="label"]'); if (label) p.label = label.value;
  return p;
}

/** Ringkasan singkat profil untuk badge: "espeak id+m3" / "Edge Ardi" / "11Labs" / "rekaman". */
export function profileBadge(p) {
  if (!p) return ''; const prov = p.provider || 'espeak';
  if (prov === 'espeak') return `espeak ${p.espeak?.voice || ''}`;
  if (prov === 'edge') return `Edge ${(p.edge?.voice || '').replace('id-ID-', '').replace('Neural', '')}`;
  if (prov === 'elevenlabs') return `11Labs ${(p.elevenlabs?.voice_id || '').slice(0, 6)}`;
  return 'rekaman';
}

export function keyBox() {
  const el = PROV.elevenlabs; if (!el) return '';
  return `<div class="keybox"><b>Kunci API ElevenLabs</b> <span class="keystate ${el.key_set ? 'ok' : ''}">${el.key_set ? '● tersimpan' : '○ belum ada'}</span>
    <div class="row"><input type="password" id="elKey" placeholder="${el.key_set ? 'ganti kunci…' : 'tempel kunci xi-api-key'}" autocomplete="off"><button id="btnSaveKey" class="small">Simpan kunci</button>${el.key_set ? '<button id="btnDelKey" class="small danger">Hapus</button>' : ''}</div>
    <small>Disimpan di <code>studio/.secrets.json</code> (di-ignore git, chmod 600) — bukan di repo. Bisa juga lewat variabel lingkungan <code>ELEVENLABS_API_KEY</code>.</small></div>`;
}
