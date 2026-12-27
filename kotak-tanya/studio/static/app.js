// KOTAK TANYA Studio — frontend (vanilla ES module).
// Pratinjau subtitle memakai /lib/overlay.js dan pratinjau mulut memakai /lib/avatar.js — kode yang SAMA dengan render,
// jadi apa yang terlihat di studio = hasil render.
import * as OV from '../lib/overlay.js';  // relatif: jalan di server (/static → /lib) maupun situs statis
import { drawFace, blinkOn } from '../lib/avatar.js';
import { History } from './history.js';
import * as AU from './audio.js';
import { initEpisodePicker, statusChips } from './episodes.js';
import * as VX from './voices.js';
import { initManage } from './manage.js';
import { api, url, apiUrl, STATIC, STATIC_MSG, PID } from './net.js';
if (PID) { const pp = `/p/${PID}`; for (const id of ['lnkProject', 'emptyProject']) { const a = document.getElementById(id); if (a) a.href = pp; } const lp = document.getElementById('lnkPublish'); if (lp) lp.href = pp + '#publish'; }
if (!STATIC) import('./common.js').then(({ api: capi, userMenu }) => capi('/api/auth/me').then((j) => j.user && userMenu(j.user)).catch(() => {}));

const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = { ep: null, info: null, tl: null, voices: {}, media: {}, sfxIds: [], sel: null, dirty: false, src: null, zoom: 1, fileStretch: {}, busy: false };
const H = new History();
const DUR = () => S.tl?.duration || 30;
const SNAP = 0.05;
const toast = (m, ms = 2600) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms); };
const log = (m) => { const l = $('#log'); l.textContent += (l.textContent ? '\n' : '') + m; l.scrollTop = l.scrollHeight; };
const setDirty = (d = true) => { S.dirty = d; $('#dirty').hidden = !d; };
const fmt = (x) => Number(x).toFixed(2);
const snapT = (t) => Math.round(t / SNAP) * SNAP;
const video = $('#video');
const vo = () => S.tl?.vo || []; const voDur = (v) => v.dur || 1; const cur = () => S.tl ? vo().find((v) => v.id === S.sel) : null;
const isTyping = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

// ---------- riwayat (undo/redo) ----------
const snapshot = () => ({ tl: structuredClone(S.tl), sel: S.sel });
/** Semua perubahan timeline lewat sini supaya bisa di-undo. */
function mutate(label, fn, { coalesce = false, render = 'all' } = {}) {
  H.record(label, snapshot(), { coalesce }); fn(); setDirty();
  if (render === 'all') renderAll(); else if (render === 'timeline') { renderTimeline(); renderTable(); } else if (render === 'none') { /* pemanggil yang menggambar */ }
}
async function applySnapshot(snap) {
  S.tl = snap.tl; S.sel = snap.sel && vo().some((v) => v.id === snap.sel) ? snap.sel : null; setDirty(); renderAll();
  // audio baris yang pernah di-stretch: samakan file dengan nilai stretch di snapshot
  for (const v of vo()) {
    const want = v.stretch || 1, have = S.fileStretch[v.id] || 1;
    if (Math.abs(want - have) > 0.004) { try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/stretch`, { method: 'POST', body: JSON.stringify({ tempo: want }) }); v.dur = r.dur; S.fileStretch[v.id] = r.tempo; await AU.load(v.id, { force: true }); renderTimeline(); renderTable(); if (v.id === S.sel) renderEditor(); } catch (e) { toast('Gagal memulihkan durasi: ' + e.message); } }
  }
}
function undo() { const e = H.undo(snapshot()); if (!e) return toast('Tidak ada yang bisa di-undo'); applySnapshot(e.snap); toast('↶ Undo: ' + e.label); }
function redo() { const e = H.redo(snapshot()); if (!e) return toast('Tidak ada yang bisa di-redo'); applySnapshot(e.snap); toast('↷ Redo: ' + e.label); }
H.onChange((h) => { $('#btnUndo').disabled = !h.canUndo; $('#btnRedo').disabled = !h.canRedo; $('#btnUndo').title = h.canUndo ? `Undo: ${h.undoLabel} (Ctrl+Z)` : 'Undo (Ctrl+Z)'; $('#btnRedo').title = h.canRedo ? `Redo: ${h.redoLabel} (Ctrl+Shift+Z)` : 'Redo (Ctrl+Shift+Z)'; });

// ---------- muat episode ----------
const manage = initManage({ toast, currentEp: () => S.ep, onOpen: (ep) => loadEp(ep), onEpisodesChanged: (eps) => { picker.setList(eps); if (S.ep && !eps.some((e) => e.id === S.ep)) loadEp(eps[0]?.id); else if (!S.ep && eps.length) loadEp(eps[0].id); else if (!eps.length) showEmpty(true); } });
const picker = initEpisodePicker({ btn: $('#epBtn'), menu: $('#epMenu'), onPick: loadEp, isDirty: () => S.dirty, onImport: manage.openImport, onNew: manage.openNew,
  onDelete: async (ep, title) => { if (ep === S.ep && S.dirty && !confirm('Perubahan belum disimpan akan hilang. Lanjut hapus?')) return; await manage.remove(ep, title); } });
$('#emptyImport').onclick = manage.openImport; $('#emptyNew').onclick = () => manage.openNew(picker.list);
function showEmpty(on) { $('#emptyState').hidden = !on; $('main').classList.toggle('is-empty', on); if (on) { S.ep = null; S.tl = null; picker.setCurrent(null); $('#epStatus').innerHTML = ''; location.hash = ''; setDirty(false); } }
async function loadEpisodes() {
  const eps = await api('/api/episodes'); picker.setList(eps);
  const want = location.hash.replace('#', ''); await loadEp(eps.find((e) => e.id === want)?.id || eps[0]?.id);
}
async function loadEp(ep) {
  if (!ep) { showEmpty(true); return; }
  showEmpty(false);
  const d = await api(`/api/ep/${ep}`); S.ep = ep; S.info = d.info; S.tl = d.timeline; S.voices = d.voices; S.media = d.media; S.sfxIds = d.sfx_ids; S.sel = null; S.fileStretch = {}; setDirty(false); H.clear();
  vo().forEach((v) => { if (v.stretch) S.fileStretch[v.id] = v.stretch; });
  location.hash = ep; picker.setCurrent(S.info); $('#epStatus').innerHTML = statusChips(S.info);
  $('#btnSrt').href = url(apiUrl(`/api/ep/${ep}/srt`)); $('#lnkScriptTxt').href = url(apiUrl(`/api/ep/${ep}/script.txt`)); $('#lnkScriptCsv').href = url(apiUrl(`/api/ep/${ep}/script.csv`));
  AU.clearAll(); fillSpeakers(); renderSources(); renderAll(); renderVoices(); renderBatch();
  Promise.all(vo().map((v) => AU.load(v.id))).then(() => { drawBlockWaves(); renderEditor(); });
}
async function refreshInfo() { const d = await api(`/api/ep/${S.ep}`); S.media = d.media; S.info = d.info; picker.setCurrent(S.info); $('#epStatus').innerHTML = statusChips(S.info); d.timeline.vo.forEach((nv) => { const v = vo().find((x) => x.id === nv.id); if (v) v.dur = nv.dur; }); renderSources(); }
function fillSpeakers() { const opts = Object.entries(S.voices).map(([k, v]) => `<option value="${k}">${esc(v.label || k)}</option>`).join(''); $('#edSpeaker').innerHTML = opts; $('#newSpeaker').innerHTML = opts; }
function renderSources() {
  const m = S.media; const list = [['clean_mix', 'Pratinjau bersih + mix (subtitle langsung)'], ['studio_mix', 'Mix studio terakhir (subtitle terbakar)'], ['final', 'Final (subtitle terbakar)'], ['clean', 'Render bersih (tanpa audio baru)'], ['silent', 'Render diam']].filter(([k]) => m[k]);
  $('#srcSel').innerHTML = list.map(([k, l]) => `<option value="${k}">${l}</option>`).join('') || '<option value="">(belum ada video — Render dulu)</option>';
  if (!list.length) { video.removeAttribute('src'); video.load(); S.src = null; $('#tdur').textContent = fmt(DUR()); return; }  // jangan sisakan URL episode lama
  setSource(list.find(([k]) => k === S.src)?.[0] || list[0]?.[0]);
}
function setSource(k) { if (!k) return; $('#srcSel').value = k; const was = video.currentTime; video.src = url(S.media[k]) + '?v=' + Date.now(); video.currentTime = was || 0; S.src = k; }

// ---------- timeline ----------
function renderAll() { renderTimeline(); renderTable(); renderSfx(); renderEditor(); }
const laneW = () => $('#tlInner').clientWidth;
const px = (t) => (t / DUR()) * laneW();
const tAt = (clientX) => { const r = $('#laneVo').getBoundingClientRect(); return (clientX - r.left) / r.width * DUR(); };
function renderTimeline() {
  if (!S.tl) return;
  const inner = $('#tlInner'); inner.style.width = Math.round($('#tlScroll').clientWidth * S.zoom) + 'px';
  const W = laneW(); const lane = $('#laneVo');
  const pps = W / DUR(); const every = [1, 2, 5, 10, 15, 30, 60, 120].find((x) => x * pps >= 58) || 300;  // jarak label mengikuti lebar per detik
  const step = pps >= 90 ? 0.5 : pps >= 9 ? 1 : every; const marks = []; for (let s = 0; s <= DUR(); s += step) marks.push(s);
  $('#ruler').innerHTML = marks.map((s) => { const lb = s % every === 0; return `<span class="${lb ? 'lb' : ''}" style="left:${px(s)}px">${lb ? `<b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b>` : ''}</span>`; }).join('');
  lane.innerHTML = vo().map((v) => `<div class="vo ${S.voices[v.speaker] ? v.speaker : 'other'} ${S.sel === v.id ? 'sel' : ''} ${v.src === 'recording' ? 'rec' : ''}" data-id="${esc(v.id)}" style="left:${px(v.t)}px;width:${Math.max(10, px(voDur(v)))}px" title="${esc(v.text)} — ${fmt(v.t)} s, ${fmt(voDur(v))} s${v.stretch ? ` (×${v.stretch.toFixed(2)})` : ''}">
      <canvas class="wv"></canvas><span class="lbl">${esc(v.caption || v.text)}</span><span class="h l" title="Seret: geser awal (durasi berubah, akhir tetap)"></span><span class="h r" title="Seret: ubah durasi (tempo audio, nada tetap)"></span></div>`).join('');
  $('#laneSfx').innerHTML = S.tl.sfx.map((s, i) => `<div class="sfx" data-i="${i}" style="left:${px(s.t)}px" title="${esc(s.id)} @ ${fmt(s.t)}"></div>`).join('');
  lane.querySelectorAll('.vo').forEach(bindBlock);
  $('#laneSfx').querySelectorAll('.sfx').forEach((el) => { el.onclick = () => { showTab('sfx'); const tr = $$('#tblSfx tbody tr')[+el.dataset.i]; tr?.scrollIntoView({ block: 'center' }); tr?.classList.add('flash'); setTimeout(() => tr?.classList.remove('flash'), 900); }; });
  drawBlockWaves(); updatePlayhead();
}
const WAVE_COLORS = { bima: ['#f27a1a', '#f7ab3d'], luna: ['#7a5af0', '#b08cf8'], pakblok: ['#1f9d57', '#55c98a'], jingle: ['#d39406', '#efbd3a'], other: ['#2b62ee', '#22b3c1'] };  // gelap → terang, senada --c-* di style.css
/** Gambar waveform + pita level mulut di dalam tiap blok VO. */
function drawBlockWaves() {
  const dpr = window.devicePixelRatio || 1;
  $$('#laneVo .vo').forEach((el) => {
    const v = vo().find((x) => x.id === el.dataset.id); const a = AU.get(v?.id); const c = el.querySelector('canvas'); if (!c) return;
    const w = el.clientWidth, h = el.clientHeight; c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
    const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, w, h); if (!a) return;
    const [c1, c2] = WAVE_COLORS[v.speaker] || WAVE_COLORS.other; const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, c1); g.addColorStop(1, c2);
    AU.drawWave(ctx, a, { x: 0, y: 18, w, h: h - 28, color: g, dur: voDur(v), bar: 2 });
    AU.drawLevels(ctx, a, { x: 0, y: h - 8, w, h: 5, colors: ['transparent', c2, c1] });
  });
}
/** Seret blok: tengah = geser waktu mulai; ujung kiri/kanan = ubah durasi (audio di-stretch dengan atempo, nada tetap). */
function bindBlock(el) {
  el.onpointerdown = (e) => {
    const v = vo().find((x) => x.id === el.dataset.id); if (!v) return; selectLight(v.id);  // tanpa render ulang lane: elemen yang diseret harus tetap hidup
    const mode = e.target.classList.contains('h') ? (e.target.classList.contains('l') ? 'left' : 'right') : 'move';
    const x0 = e.clientX, t0 = v.t, d0 = voDur(v), end0 = t0 + d0, orig = d0 / (S.fileStretch[v.id] || 1);  // orig = durasi audio asli
    const minD = orig / 2, maxD = Math.min(orig * 2, DUR()); let moved = false, newT = t0, newD = d0; const tip = $('#dragTip');
    el.setPointerCapture(e.pointerId); el.classList.add('drag'); e.preventDefault();
    el.onpointermove = (ev) => {
      const dt = (ev.clientX - x0) / laneW() * DUR(); if (!moved && Math.abs(ev.clientX - x0) < 3) return;
      if (!moved) { moved = true; H.record(mode === 'move' ? 'geser baris' : 'ubah durasi baris', snapshot()); }
      if (mode === 'move') { newT = Math.max(0, Math.min(DUR() - d0, snapT(t0 + dt))); v.t = newT; el.style.left = px(newT) + 'px'; $('#edT').value = fmt(newT); tip.textContent = `mulai ${fmt(newT)} s`; }
      else if (mode === 'right') { newD = Math.max(minD, Math.min(maxD, snapT(d0 + dt))); el.style.width = Math.max(10, px(newD)) + 'px'; tip.textContent = `durasi ${fmt(newD)} s · tempo ×${(orig / newD).toFixed(2)}`; }
      else { newT = Math.max(0, Math.min(end0 - minD, snapT(t0 + dt))); newD = Math.min(maxD, end0 - newT); newT = end0 - newD; el.style.left = px(newT) + 'px'; el.style.width = Math.max(10, px(newD)) + 'px'; tip.textContent = `mulai ${fmt(newT)} s · durasi ${fmt(newD)} s · tempo ×${(orig / newD).toFixed(2)}`; }
      tip.style.display = 'block'; tip.style.left = ev.clientX + 12 + 'px'; tip.style.top = ev.clientY - 30 + 'px'; setDirty();
    };
    el.onpointerup = el.onpointercancel = async () => {
      el.onpointermove = null; el.classList.remove('drag'); tip.style.display = 'none'; if (!moved) return;
      if (mode === 'move') { renderTable(); renderEditor(); return; }
      const tempo = orig / newD; v.t = newT; S.busy = true; el.classList.add('busy');
      try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/stretch`, { method: 'POST', body: JSON.stringify({ tempo }) }); v.dur = r.dur; v.stretch = Math.abs(r.tempo - 1) < 0.005 ? null : r.tempo; S.fileStretch[v.id] = r.tempo; if (v.words) v.words = autoWords(v); await AU.load(v.id, { force: true }); toast(`Durasi ${fmt(r.dur)} s (tempo ×${r.tempo.toFixed(2)}). Mix ulang untuk mendengar di video.`); }
      catch (err) { toast('Gagal mengubah durasi: ' + err.message); }
      S.busy = false; renderAll();
    };
  };
}
$('#tlInner').addEventListener('click', (e) => { if (e.target.closest('.vo,.sfx')) return; const t = tAt(e.clientX); if (t >= 0 && t <= DUR()) { video.currentTime = t; updatePlayhead(); } });
function setZoom(z) { S.zoom = Math.max(1, Math.min(6, z)); $('#zoomLbl').textContent = S.zoom.toFixed(1) + '×'; renderTimeline(); }
$('#zoomIn').onclick = () => setZoom(S.zoom * 1.5); $('#zoomOut').onclick = () => setZoom(S.zoom / 1.5); $('#zoomFit').onclick = () => setZoom(1);
let lastT = -1;
function updatePlayhead() {
  if (!S.tl) return; const t = video.currentTime; $('#playhead').style.left = px(t) + 'px'; $('#tcur').textContent = fmt(t);
  if (!video.paused && S.zoom > 1) { const sc = $('#tlScroll'); const x = px(t); if (x < sc.scrollLeft + 40 || x > sc.scrollLeft + sc.clientWidth - 40) sc.scrollLeft = x - 80; }
  if (t !== lastT) { lastT = t; drawLiveCaptions(); drawCaptionPreview(); drawFaces(); drawEdWave(); }
}

// ---------- tabel baris ----------
const srcBadge = (v) => v.src === 'recording' ? '<span class="badge rec"><i class="ic ic-mic"></i>rekaman</span>' : v.src === 'placeholder' ? '<span class="badge warn"><i class="ic ic-wait"></i>belum ada audio</span>' : v.src?.startsWith('tts:') ? `<span class="badge">${esc(v.src.slice(4))}</span>` : '<span class="badge dim">tts</span>';
function renderTable() {
  $('#tblLines tbody').innerHTML = vo().map((v, i) => `<tr data-id="${esc(v.id)}" class="${S.sel === v.id ? 'sel' : ''}"><td>${i + 1}</td><td>${fmt(v.t)}</td><td>${fmt(voDur(v))}${v.stretch ? `<small class="dim"> ×${v.stretch.toFixed(2)}</small>` : ''}</td><td><span class="dot ${esc(v.speaker)}"></span>${esc(S.voices[v.speaker]?.label?.split(' ')[0] || v.speaker)}</td><td>${esc(v.text)}${v.caption ? `<br><small class="dim">sub: ${esc(v.caption)}</small>` : ''}</td><td>${srcBadge(v)}${v.voice ? `<span class="badge ov" title="override suara">${esc(VX.profileBadge(v.voice))}</span>` : ''}</td><td><button class="small icon" data-hear="${esc(v.id)}" title="dengar" aria-label="Dengar baris"><i class="ic ic-volume"></i></button></td></tr>`).join('');
  $$('#tblLines tbody tr').forEach((tr) => { tr.onclick = (e) => { if (e.target.dataset.hear) return hear(e.target.dataset.hear); select(tr.dataset.id); video.currentTime = vo().find((v) => v.id === tr.dataset.id).t; updatePlayhead(); }; });
}
function renderSfx() {
  const opts = S.sfxIds.map((s) => `<option>${esc(s)}</option>`).join('');
  $('#tblSfx tbody').innerHTML = S.tl.sfx.map((s, i) => `<tr data-i="${i}"><td><input type="number" step="0.05" value="${s.t}" data-k="t"></td><td><select data-k="id">${opts.replace(`<option>${s.id}</option>`, `<option selected>${s.id}</option>`)}</select> <button class="small icon" data-play="${esc(s.id)}" title="dengar" aria-label="Dengar SFX"><i class="ic ic-play"></i></button></td><td><input type="number" step="0.05" value="${s.gain ?? 0.55}" data-k="gain"></td><td><button class="small icon danger" data-del="${i}" title="hapus" aria-label="Hapus SFX"><i class="ic ic-x"></i></button></td></tr>`).join('');
  $('#tblSfx').onchange = (e) => { const tr = e.target.closest('tr'); const k = e.target.dataset.k; if (!k) return; const val = k === 'id' ? e.target.value : +e.target.value; mutate('ubah SFX', () => { S.tl.sfx[+tr.dataset.i][k] = val; }, { render: 'timeline' }); };
  $('#tblSfx').onclick = (e) => { if (e.target.dataset.del) { mutate('hapus SFX', () => { S.tl.sfx.splice(+e.target.dataset.del, 1); }, { render: 'none' }); renderSfx(); renderTimeline(); } if (e.target.dataset.play) new Audio(url(`/sfx/${e.target.dataset.play}.wav`)).play(); };
}
$('#btnAddSfx').onclick = () => { mutate('tambah SFX', () => { S.tl.sfx.push({ id: S.sfxIds[0], t: +video.currentTime.toFixed(2), gain: 0.55 }); }, { render: 'none' }); renderSfx(); renderTimeline(); };

// ---------- editor baris ----------
function select(id, { scroll = true } = {}) { S.sel = id; renderAll(); if (scroll) $(`#tblLines tr[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }); }
/** Pilih baris tanpa membangun ulang timeline (dipakai saat mulai menyeret blok). */
function selectLight(id) { S.sel = id; $$('#laneVo .vo').forEach((b) => b.classList.toggle('sel', b.dataset.id === id)); $$('#tblLines tbody tr').forEach((r) => r.classList.toggle('sel', r.dataset.id === id)); renderEditor(); }
function renderEditor() {
  const v = cur(); $('#edEmpty').hidden = !!v; $('#edForm').hidden = !v; $('#edId').textContent = v ? v.id : ''; if (!v) return;
  $('#edSpeaker').value = v.speaker; $('#edText').value = v.text; $('#edCaption').value = v.caption || ''; $('#edT').value = fmt(v.t); $('#edDur').value = fmt(voDur(v)) + ' s';
  $('#edMeta').innerHTML = `${srcBadge(v)} ${v.stretch ? `<span class="badge ov">tempo ×${v.stretch.toFixed(2)} <button class="link" id="btnUnstretch">kembalikan</button></span>` : ''}`;
  $('#btnUnstretch') && ($('#btnUnstretch').onclick = () => applyStretch(v, 1));
  $('#edVoiceOn').checked = !!v.voice; renderVoiceOverride(v);
  const prof = v.voice || S.voices[v.speaker]; const isRec = (prof?.provider || 'espeak') === 'recording';
  $('#btnTts').disabled = isRec; $('#btnTts').title = isRec ? 'Pembicara memakai rekaman — unggah file' : 'Buat ulang audio baris ini dengan mesin TTS profil';
  $('#edWordsManual').checked = !!v.words; renderWords(v); drawEdWave(true); drawCaptionPreview(); drawFaces(true);
}
function renderVoiceOverride(v) {
  const box = $('#edVoiceBox'); const on = !!v.voice; box.classList.toggle('off', !on);
  const p = v.voice || S.voices[v.speaker] || { provider: 'espeak' };
  box.innerHTML = `<label>Mesin ${VX.providerSelect(p.provider)}</label>${VX.providerFields(p.provider, p[p.provider])}`;
  box.onchange = (e) => { if (!$('#edVoiceOn').checked) return; const base = cur().voice || structuredClone(S.voices[cur().speaker] || {}); const np = VX.readProfile(box, base); delete np.label; mutate('ubah override suara', () => { cur().voice = np; }, { render: 'none' }); if (e.target.dataset.f === 'provider') renderVoiceOverride(cur()); renderTable(); };
}
function overrideProfile() { const v = cur(); return v.voice || structuredClone(S.voices[v.speaker]); }
async function applyStretch(v, tempo) {
  H.record('kembalikan durasi', snapshot());
  try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/stretch`, { method: 'POST', body: JSON.stringify({ tempo }) }); v.dur = r.dur; v.stretch = Math.abs(r.tempo - 1) < 0.005 ? null : r.tempo; S.fileStretch[v.id] = r.tempo; if (v.words) v.words = autoWords(v); await AU.load(v.id, { force: true }); setDirty(); renderAll(); toast(`Durasi dikembalikan: ${fmt(r.dur)} s`); } catch (e) { toast('Gagal: ' + e.message); }
}
function bindEditor() {
  $('#edSpeaker').onchange = () => mutate('ganti pembicara', () => { cur().speaker = $('#edSpeaker').value; });
  $('#edText').oninput = () => { mutate('ubah teks', () => { const v = cur(); v.text = $('#edText').value; }, { coalesce: true, render: 'none' }); const v = cur(); if (!v.words) renderWords(v); renderTimeline(); renderTable(); drawCaptionPreview(); drawEdWave(true); };
  $('#edCaption').oninput = () => { mutate('ubah subtitle', () => { const v = cur(); v.caption = $('#edCaption').value; if (v.words) { v.words = null; $('#edWordsManual').checked = false; } }, { coalesce: true, render: 'none' }); renderWords(cur()); renderTimeline(); renderTable(); drawCaptionPreview(); drawEdWave(true); };
  $('#edT').onchange = () => mutate('ubah waktu mulai', () => { cur().t = Math.max(0, Math.min(DUR() - voDur(cur()), +$('#edT').value)); });
  $('#edVoiceOn').onchange = () => { const on = $('#edVoiceOn').checked; mutate(on ? 'aktifkan override suara' : 'hapus override suara', () => { const v = cur(); v.voice = on ? structuredClone(S.voices[v.speaker]) : null; if (v.voice) delete v.voice.label; }, { render: 'none' }); renderVoiceOverride(cur()); renderTable(); };
  $('#btnHear').onclick = () => hear(cur().id);
  $('#btnPreviewTts').onclick = async (e) => { e.target.disabled = true; try { const r = await api('/api/tts/preview', { method: 'POST', body: JSON.stringify({ text: $('#edText').value, profile: overrideProfile() }) }); new Audio(r.url).play(); toast(`Coba TTS (${r.provider}): ${fmt(r.dur)} s`); } catch (err) { toast('Gagal: ' + err.message, 5000); } e.target.disabled = false; };
  $('#btnTts').onclick = async (e) => { const v = cur(); e.target.disabled = true; try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/tts`, { method: 'POST', body: JSON.stringify({ text: v.text, profile: v.voice || null }) }); afterAudioReplaced(v, r); toast(`TTS diperbarui (${r.src.slice(4)}, ${fmt(r.dur)} s). Simpan lalu Mix ulang.`); new Audio(r.url).play(); } catch (err) { toast('Gagal: ' + err.message, 5000); } e.target.disabled = false; };
  $('#edUpload').onchange = async () => { const f = $('#edUpload').files[0]; if (!f) return; const v = cur(); const fd = new FormData(); fd.append('file', f); try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/upload`, { method: 'POST', body: fd }); afterAudioReplaced(v, r); toast(`Rekaman dipasang (${fmt(r.dur)} s). Simpan lalu Mix ulang.`); } catch (err) { toast('Gagal: ' + err.message); } $('#edUpload').value = ''; };
  $('#btnDel').onclick = () => deleteLine(cur());
  $('#edWordsManual').onchange = () => { const on = $('#edWordsManual').checked; mutate(on ? 'waktu kata manual' : 'waktu kata otomatis', () => { const v = cur(); v.words = on ? autoWords(v) : null; }, { render: 'none' }); renderWords(cur()); drawEdWave(true); };
  $('#btnWordsReset').onclick = () => { mutate('reset waktu kata', () => { const v = cur(); v.words = $('#edWordsManual').checked ? autoWords(v) : null; }, { render: 'none' }); renderWords(cur()); drawEdWave(true); };
  $('#tblWords').onchange = (e) => { const v = cur(); if (!v.words) return; const tr = e.target.closest('tr'); const i = +tr.dataset.i, k = e.target.dataset.k, val = +e.target.value; mutate('ubah waktu kata', () => { v.words[i][k] = val; }, { render: 'none' }); drawCaptionPreview(); drawEdWave(true); };
  $('#faceExpr').onchange = () => drawFaces(true);
}
/** Setelah audio baris diganti (TTS / unggah): durasi, sumber, stretch direset, analisis dimuat ulang. Tidak bisa di-undo (file sudah ditimpa). */
function afterAudioReplaced(v, r) { v.dur = r.dur; v.src = r.src; v.stretch = null; S.fileStretch[v.id] = 1; if (v.words) v.words = autoWords(v); setDirty(); AU.load(v.id, { force: true }).then(() => { renderAll(); }); renderAll(); }
function deleteLine(v) { if (!v || !confirm(`Hapus baris "${v.text}"? (bisa di-undo sebelum Simpan)`)) return; mutate('hapus baris', () => { S.tl.vo = vo().filter((x) => x.id !== v.id); S.sel = null; }); toast('Baris dihapus — Simpan untuk menerapkan'); }
function autoWords(v) { return OV.wordTimes(v.caption || v.text, 0, voDur(v)).map((w) => ({ w: w.w, s: +w.s.toFixed(2), e: +w.e.toFixed(2) })); }
function renderWords(v) { const ws = v.words || autoWords(v); const ro = v.words ? '' : 'readonly'; $('#tblWords tbody').innerHTML = ws.map((w, i) => `<tr data-i="${i}"><td>${esc(w.w)}</td><td><input type="number" step="0.01" value="${w.s}" data-k="s" ${ro}></td><td><input type="number" step="0.01" value="${w.e}" data-k="e" ${ro}></td></tr>`).join(''); }
function hear(id) { new Audio(url(`/vo/${id}.wav?v=${Date.now()}`)).play(); }

// ---------- waveform baris terpilih (+ batas kata yang bisa diseret) ----------
const WAVE_H = 112, LEVEL_H = 14;
let edWaveHadPh = false;
function drawEdWave(force = false) {
  const v = cur(); const c = $('#edWave'); if (!S.tl || !v || !c) return; const a = AU.get(v.id); const dpr = window.devicePixelRatio || 1;
  const w = c.clientWidth || 380, h = WAVE_H; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const t = video.currentTime, inSel = t >= v.t && t <= v.t + voDur(v); if (!force && !inSel && !edWaveHadPh) return; edWaveHadPh = inSel;  // gambar ulang hanya bila playhead di dalam baris (atau baru keluar)
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const d = voDur(v); const X = (s) => (s / d) * w;
  const ws = v.words || autoWords(v);
  ws.forEach((wd, i) => { ctx.fillStyle = i % 2 ? '#ffffff' : '#e9f0ff'; ctx.fillRect(X(wd.s), 0, X(wd.e) - X(wd.s), h - LEVEL_H); });
  if (a) { const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2b62ee'); g.addColorStop(1, '#22b3c1'); AU.drawWave(ctx, a, { x: 0, y: 16, w, h: h - LEVEL_H - 30, color: g, dur: d, bar: 2 }); AU.drawLevels(ctx, a, { x: 0, y: h - LEVEL_H, w, h: LEVEL_H - 2, colors: ['transparent', '#f7cf8d', '#f0a336'] }); }
  else { ctx.fillStyle = '#57648a'; ctx.font = '12px Inter, system-ui'; ctx.fillText('memuat waveform…', 10, h / 2); }
  ctx.font = '600 11px Inter, system-ui'; ctx.textBaseline = 'top';
  ws.forEach((wd, i) => { const x0 = X(wd.s), x1 = X(wd.e); ctx.fillStyle = v.words ? '#2b62ee' : '#c3d0ef'; if (i) { ctx.fillRect(x0 - 0.5, 0, v.words ? 2 : 1, h - LEVEL_H); } ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, h); ctx.clip(); ctx.fillStyle = '#3a4666'; ctx.fillText(wd.w, x0 + 3, 3); ctx.restore(); });
  if (inSel) { ctx.fillStyle = '#14161d'; ctx.fillRect(X(t - v.t) - 1, 0, 2, h); }
  ctx.fillStyle = '#57648a'; ctx.font = '500 10px Inter, system-ui'; ctx.textAlign = 'right'; ctx.fillText(`${fmt(d)} s · mulut: ▮ setengah ▮ buka`, w - 6, h - LEVEL_H - 11); ctx.textAlign = 'left';
}
function bindEdWave() {
  const c = $('#edWave'); let drag = null;
  const near = (e) => { const v = cur(); if (!v?.words) return null; const r = c.getBoundingClientRect(); const x = e.clientX - r.left; const d = voDur(v); for (let i = 1; i < v.words.length; i++) { const bx = (v.words[i].s / d) * r.width; if (Math.abs(bx - x) < 7) return i; } return null; };
  c.onpointermove = (e) => { if (drag) { const v = cur(); const r = c.getBoundingClientRect(); const d = voDur(v); const s = Math.max(v.words[drag - 1].s + 0.05, Math.min(v.words[drag].e - 0.05, (e.clientX - r.left) / r.width * d)); v.words[drag].s = +s.toFixed(2); v.words[drag - 1].e = +s.toFixed(2); setDirty(); drawEdWave(true); drawCaptionPreview(); return; } c.style.cursor = near(e) != null ? 'col-resize' : 'pointer'; };
  c.onpointerdown = (e) => { const i = near(e); if (i != null) { H.record('geser batas kata', snapshot()); drag = i; c.setPointerCapture(e.pointerId); } };
  c.onpointerup = (e) => { if (drag) { drag = null; renderWords(cur()); return; } const v = cur(); if (!v) return; const r = c.getBoundingClientRect(); video.currentTime = v.t + (e.clientX - r.left) / r.width * voDur(v); updatePlayhead(); };
  c.ondblclick = (e) => { const v = cur(); if (!v) return; if (!v.words) { $('#edWordsManual').checked = true; $('#edWordsManual').onchange(); } };
}

// ---------- pratinjau mulut (lip-sync) ----------
const FACE_IDS = () => Object.keys(S.voices).filter((k) => k !== 'jingle' && k !== 'narator');  // narator tidak punya wajah di adegan
const faceCache = {};
function mouthFor(speaker, t) { for (const v of vo()) { if (v.speaker === speaker && t >= v.t && t < v.t + voDur(v)) return AU.mouthAt(v.id, t - v.t); } return 0; }
function drawFaces(force = false) {
  const row = $('#faces'); if (!S.tl) return; const ids = FACE_IDS(); const t = video.currentTime; const expr = $('#faceExpr').value;
  if (row.childElementCount !== ids.length) row.innerHTML = ids.map((id) => `<div class="face" data-id="${esc(id)}"><canvas width="192" height="192"></canvas><span>${esc(S.voices[id]?.label?.split(' ')[0] || id)}</span><em></em></div>`).join('');
  ids.forEach((id, i) => {
    const m = mouthFor(id, t); const blink = blinkOn(t, i * 1.3); const key = `${expr}_${m}_${blink ? 1 : 0}`; const el = row.children[i];
    if (!force && el.dataset.key === key) return; el.dataset.key = key;
    const c = el.querySelector('canvas'); drawFace(c.getContext('2d'), 192, id, expr, m, blink);
    el.classList.toggle('talking', m > 0); el.classList.toggle('active', vo().some((v) => v.speaker === id && t >= v.t && t < v.t + voDur(v)));
    el.querySelector('em').textContent = ['tutup', 'setengah', 'buka'][m];
  });
}

// ---------- pratinjau subtitle (jalur kode yang sama dengan render) ----------
const segs = () => vo().filter((v) => v.speaker !== 'jingle').map((v) => ({ text: v.caption || v.text, words: v.words, t0: v.t, dur: voDur(v) }));
function drawSegsAt(ctx, t, y) { const ss = segs(); ss.forEach((s, i) => { const nx = ss[i + 1]; if (nx && t >= nx.t0) return; OV.drawCaption(ctx, s, t, { y }); }); }
function drawLiveCaptions() { const c = $('#capCanvas'); const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); c.style.display = ($('#liveCap').checked && (S.src === 'clean_mix' || S.src === 'clean')) ? 'block' : 'none'; if (c.style.display === 'none') return; drawSegsAt(ctx, video.currentTime, 940); }
function drawCaptionPreview() { const c = $('#capPreview'); const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); const v = cur(); const t = video.currentTime; const inSel = v && t >= v.t && t <= v.t + voDur(v) + 0.5; ctx.save(); ctx.translate(0, -790); drawSegsAt(ctx, inSel || !v ? t : v.t + 0.3, 940); ctx.restore(); if (v && !inSel) { ctx.font = '12px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText('(playhead di luar baris — menampilkan awal baris)', 12, 20); } }
$('#liveCap').onchange = drawLiveCaptions;

// ---------- tab profil suara ----------
function renderVoices() {
  $('#voices').innerHTML = Object.entries(S.voices).map(([k, p]) => `<div class="vp" data-k="${esc(k)}">
      <div class="vp-head"><span class="dot ${esc(k)}"></span><b>${esc(k)}</b><label>Label<input data-f="label" value="${esc(p.label || '')}"></label><label>Mesin${VX.providerSelect(p.provider)}</label><button class="small" data-try="${esc(k)}"><i class="ic ic-ear"></i>Contoh</button></div>
      <div class="vp-fields">${VX.providerFields(p.provider, p[p.provider])}</div></div>`).join('') + VX.keyBox();
  $('#voices').onchange = (e) => { const row = e.target.closest('.vp'); if (!row) return; const k = row.dataset.k; S.voices[k] = VX.readProfile(row, S.voices[k]); if (e.target.dataset.f === 'provider') row.querySelector('.vp-fields').innerHTML = VX.providerFields(S.voices[k].provider, S.voices[k][S.voices[k].provider]); $('#voicesDirty').hidden = false; };
  $('#voices').onclick = async (e) => {
    const k = e.target.dataset.try; if (k) { e.target.disabled = true; try { const r = await api('/api/tts/preview', { method: 'POST', body: JSON.stringify({ text: 'Satu kotak, satu tanya! Es krim kena panas, jadi meleleh.', profile: S.voices[k] }) }); new Audio(r.url).play(); toast(`Contoh ${k} (${r.provider})`); } catch (err) { toast('Gagal: ' + err.message, 5000); } e.target.disabled = false; }
    if (e.target.id === 'btnSaveKey') { const val = $('#elKey').value.trim(); if (!val) return toast('Kunci kosong'); await api('/api/tts/secret', { method: 'POST', body: JSON.stringify({ name: 'elevenlabs_api_key', value: val }) }); toast('Kunci ElevenLabs disimpan (di luar git)'); await loadProviders(); renderVoices(); }
    if (e.target.id === 'btnDelKey') { await api('/api/tts/secret', { method: 'POST', body: JSON.stringify({ name: 'elevenlabs_api_key', value: '' }) }); toast('Kunci dihapus'); await loadProviders(); renderVoices(); }
  };
  $('#btnSaveVoices').onclick = async () => { await api('/api/voices', { method: 'PUT', body: JSON.stringify(S.voices) }); toast('Profil suara disimpan'); $('#voicesDirty').hidden = true; fillSpeakers(); renderTable(); };
  $('#provStatus').innerHTML = Object.entries(VX.providers()).map(([k, p]) => `<span class="chip ${p.available ? 'chip-clean' : 'chip-none'}" title="${esc(p.note)}">${p.available ? '●' : '○'} ${esc(p.label)}</span>`).join('');
}
async function loadProviders() { VX.setProviders(await api('/api/tts/providers')); }

// ---------- tab rekaman batch ----------
function renderBatch() {
  const box = $('#batchLines'); box.innerHTML = `<table><thead><tr><th>File yang diharapkan</th><th>Pembicara</th><th>Teks</th><th>Sumber saat ini</th></tr></thead><tbody>${vo().filter((v) => v.speaker !== 'jingle').map((v) => `<tr><td><code>${esc(v.id)}.wav</code></td><td>${esc(S.voices[v.speaker]?.label?.split(' ')[0] || v.speaker)}</td><td>${esc(v.text)}</td><td>${srcBadge(v)}</td></tr>`).join('')}</tbody></table>`;
}
async function uploadBatch(fileList) {
  const files = [...(fileList || [])];  // salin dulu: input file dikosongkan setelah handler, sementara kita masih menunggu simpan
  if (!files.length) return; if (S.dirty) { if (!confirm('Simpan perubahan timeline dulu sebelum rekaman batch?')) return; await $('#btnSave').onclick(); }
  const fd = new FormData(); files.forEach((f) => fd.append('files', f)); const res = $('#batchResult'); res.innerHTML = '<p>Mengunggah & menormalkan…</p>';
  try {
    const r = await api(`/api/ep/${S.ep}/vo/batch`, { method: 'POST', body: fd });
    res.innerHTML = `<p><b>${r.matched.length}</b> dari ${r.total} file dipasang.${r.unmatched.length ? ` <span class="dim">Tidak cocok: ${r.unmatched.map(esc).join(', ')}</span>` : ''}${r.failed.length ? ` <span class="warn">Gagal: ${r.failed.map((f) => esc(f.file + ' (' + f.error + ')')).join(', ')}</span>` : ''}</p>` +
      (r.matched.length ? `<ul>${r.matched.map((m) => `<li><code>${esc(m.file)}</code> → <b>${esc(m.id)}</b> (${fmt(m.dur)} s)</li>`).join('')}</ul><p>Mix ulang untuk mendengar di video.</p>` : '');
    const d = await api(`/api/ep/${S.ep}`); S.tl = d.timeline; S.fileStretch = {}; H.clear(); setDirty(false); AU.clearAll(); renderAll(); renderBatch(); Promise.all(vo().map((v) => AU.load(v.id))).then(() => { drawBlockWaves(); renderEditor(); });
    toast(`${r.matched.length} rekaman dipasang`);
  } catch (e) { res.innerHTML = `<p class="warn">Gagal: ${esc(e.message)}</p>`; }
}
function bindBatch() {
  const drop = $('#drop'); $('#batchFiles').onchange = () => { uploadBatch($('#batchFiles').files); $('#batchFiles').value = ''; };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); uploadBatch(e.dataTransfer.files); };
}

// ---------- aksi header ----------
$('#btnSave').onclick = async () => { await api(`/api/ep/${S.ep}/timeline`, { method: 'PUT', body: JSON.stringify(S.tl) }); setDirty(false); toast('Timeline disimpan'); refreshInfo(); };
$('#btnMix').onclick = async (e) => { if (S.dirty) await $('#btnSave').onclick(); e.target.disabled = true; toast('Mix ulang…'); try { const r = await api(`/api/ep/${S.ep}/mix`, { method: 'POST' }); log(r.log); await refreshInfo(); renderAll(); toast('Mix selesai — video diperbarui'); } catch (err) { toast('Mix gagal: ' + err.message, 5000); log('MIX ERROR ' + err.message); } e.target.disabled = false; };
async function startRender(kind, btn) { if (S.dirty) await $('#btnSave').onclick(); btn.disabled = true; const { job } = await api(`/api/ep/${S.ep}/render?kind=${kind}`, { method: 'POST' }); showTab('log'); log(`▶ render ${kind} dimulai (job ${job})`); const poll = async () => { const j = await api(`/api/job/${job}`); $('#log').textContent = `[${j.name}] ${j.status}\n` + j.log; $('#log').scrollTop = 1e9; if (['running', 'queued', 'paused'].includes(j.status)) return setTimeout(poll, 2000); btn.disabled = false; toast({ done: 'Render selesai', canceled: 'Render dibatalkan' }[j.status] || 'Render GAGAL — lihat Log'); if (j.status === 'done') { await refreshInfo(); } }; poll(); }
$('#btnRenderClean').onclick = (e) => startRender('clean', e.target); $('#btnRenderFinal').onclick = (e) => startRender('final', e.target);
$('#btnAddLine').onclick = async (e) => {
  e.target.disabled = true;
  try { const v = await api(`/api/ep/${S.ep}/vo`, { method: 'POST', body: JSON.stringify({ speaker: $('#newSpeaker').value, text: $('#newText').value || 'Teks baru', t: +$('#newT').value }) }); const a = await AU.load(v.id, { force: true }); v.dur = a?.dur || 1; mutate('tambah baris', () => { vo().push(v); vo().sort((x, y) => x.t - y.t); S.sel = v.id; }); $('#newText').value = ''; renderBatch(); toast(v.src === 'placeholder' ? 'Baris ditambahkan (pembicara rekaman — unggah audionya).' : 'Baris ditambahkan (TTS dibuat). Mix ulang untuk mendengar di video.'); }
  catch (err) { toast('Gagal: ' + err.message, 5000); } e.target.disabled = false;
};
$('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
$('#btnPlay').onclick = () => video.paused ? video.play() : video.pause(); video.onplay = () => $('#btnPlay').classList.add('playing'); video.onpause = () => $('#btnPlay').classList.remove('playing');
video.onloadedmetadata = () => { $('#tdur').textContent = fmt(video.duration || DUR()); };
$('#srcSel').onchange = () => setSource($('#srcSel').value);
function showTab(k) { $$('.tabs nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === k)); $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + k)); }
$$('.tabs nav button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); $('#btnSave').onclick(); return; }
  if (isTyping()) return;
  if (e.key === ' ') { e.preventDefault(); $('#btnPlay').onclick(); }
  if (e.key === 'Delete') { if (cur()) { e.preventDefault(); deleteLine(cur()); } }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { video.currentTime = Math.max(0, Math.min(DUR(), video.currentTime + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30))); updatePlayhead(); }
  if (e.key === 'Escape') { S.sel = null; renderAll(); }
});
(function tick() { updatePlayhead(); requestAnimationFrame(tick); })();
window.addEventListener('resize', () => { renderTimeline(); drawEdWave(true); }); window.onbeforeunload = () => (S.dirty ? 'Perubahan belum disimpan' : undefined);

bindEditor(); bindEdWave(); bindBatch();
if (STATIC) {  // situs demo (GitHub Pages): tandai, dan beri tahu sekali untuk aksi yang butuh server
  document.body.classList.add('static'); $('#staticBanner').hidden = false;
  ['#btnSave', '#btnMix', '#btnRenderClean', '#btnRenderFinal', '#btnTts', '#btnPreviewTts', '#btnAddLine', '#btnSaveVoices'].forEach((sel) => { const b = $(sel); if (b) b.title = STATIC_MSG; });
  // aksi tulis gagal dengan STATIC_MSG dari net.js; tangkap di satu tempat → toast, bukan error konsol
  window.addEventListener('unhandledrejection', (e) => { if (e.reason?.message === STATIC_MSG) { e.preventDefault(); toast(STATIC_MSG, 4000); for (const b of document.querySelectorAll('button:disabled')) b.disabled = false; } });
}
document.fonts.load('800 40px Baloo2').then(async () => { await loadProviders(); await loadEpisodes(); });
window.__studio = { S, H, AU, undo, redo, mutate, loadEp, select, applyStretch, picker, manage };  // untuk uji Playwright
