// KOTAK TANYA Studio — frontend (vanilla ES module). Memakai /lib/overlay.js yang sama dengan render, jadi pratinjau subtitle = hasil render.
import * as OV from '/lib/overlay.js';
const $ = (s) => document.querySelector(s); const $$ = (s) => [...document.querySelectorAll(s)];
const S = { ep: null, tl: null, voices: {}, media: {}, sfxIds: [], sel: null, dirty: false, espeak: { variants: [] } };
const DUR = 30;
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); };
const log = (m) => { const l = $('#log'); l.textContent += (l.textContent ? '\n' : '') + m; l.scrollTop = l.scrollHeight; };
const api = async (url, opt = {}) => { const r = await fetch(url, { headers: opt.body && !(opt.body instanceof FormData) ? { 'content-type': 'application/json' } : {}, ...opt }); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || j.message || r.statusText); return j; };
const setDirty = (d = true) => { S.dirty = d; $('#dirty').hidden = !d; };
const fmt = (x) => Number(x).toFixed(2);
const video = $('#video');

// ---------- load ----------
async function loadEpisodes() { const eps = await api('/api/episodes'); $('#epSel').innerHTML = eps.map((e) => `<option>${e}</option>`).join(''); await loadEp(eps[0]); }
async function loadEp(ep) {
  const d = await api(`/api/ep/${ep}`); S.ep = ep; S.tl = d.timeline; S.voices = d.voices; S.media = d.media; S.sfxIds = d.sfx_ids; S.sel = null; setDirty(false);
  $('#btnSrt').href = `/api/ep/${ep}/srt`;
  fillSpeakers(); renderSources(); renderAll(); renderVoices();
}
function fillSpeakers() { const opts = Object.entries(S.voices).map(([k, v]) => `<option value="${k}">${v.label || k}</option>`).join(''); $('#edSpeaker').innerHTML = opts; $('#newSpeaker').innerHTML = opts; }
function renderSources() {
  const m = S.media; const list = [['clean_mix', 'Pratinjau bersih + mix (subtitle langsung)'], ['studio_mix', 'Mix studio terakhir (subtitle terbakar)'], ['final', 'Final (subtitle terbakar)'], ['clean', 'Render bersih (tanpa audio baru)'], ['silent', 'Render diam']].filter(([k]) => m[k]);
  $('#srcSel').innerHTML = list.map(([k, l]) => `<option value="${k}">${l}</option>`).join('') || '<option value="">(belum ada video — Render dulu)</option>';
  setSource(list[0]?.[0]);
}
function setSource(k) { if (!k) return; $('#srcSel').value = k; const was = video.currentTime; video.src = S.media[k] + '?v=' + Date.now(); video.currentTime = was || 0; S.src = k; }
const vo = () => S.tl.vo; const voDur = (v) => v.dur || 1;

// ---------- timeline ----------
function renderAll() { renderTimeline(); renderTable(); renderSfx(); renderEditor(); }
function renderTimeline() {
  const lane = $('#laneVo'), W = lane.clientWidth; const px = (t) => (t / DUR) * W;
  $('#ruler').innerHTML = [...Array(DUR + 1).keys()].map((s) => `<span style="left:${px(s)}px">${s}</span>`).join('');
  lane.innerHTML = vo().map((v, i) => `<div class="vo ${S.voices[v.speaker] ? v.speaker : 'other'} ${S.sel === v.id ? 'sel' : ''}" data-id="${v.id}" style="left:${px(v.t)}px;width:${Math.max(8, px(voDur(v)))}px" title="${v.text}">${v.caption || v.text}</div>`).join('');
  $('#laneSfx').innerHTML = S.tl.sfx.map((s, i) => `<div class="sfx" data-i="${i}" style="left:${px(s.t)}px" title="${s.id} @ ${fmt(s.t)}"></div>`).join('');
  // drag to move VO blocks
  lane.querySelectorAll('.vo').forEach((el) => { el.onpointerdown = (e) => { const v = vo().find((x) => x.id === el.dataset.id); select(v.id); const x0 = e.clientX, t0 = v.t; el.setPointerCapture(e.pointerId); el.onpointermove = (ev) => { v.t = Math.max(0, Math.min(DUR - voDur(v), Math.round((t0 + (ev.clientX - x0) / W * DUR) * 20) / 20)); el.style.left = px(v.t) + 'px'; $('#edT').value = fmt(v.t); setDirty(); }; el.onpointerup = () => { el.onpointermove = null; renderTable(); drawCaptionPreview(); }; }; });
  $('#laneSfx').querySelectorAll('.sfx').forEach((el) => { el.onclick = () => { showTab('sfx'); $$('#tblSfx tbody tr')[+el.dataset.i]?.scrollIntoView({ block: 'center' }); }; });
}
$('#timeline').addEventListener('click', (e) => { if (e.target.closest('.vo,.sfx')) return; const r = $('#laneVo').getBoundingClientRect(); const t = (e.clientX - r.left) / r.width * DUR; if (t >= 0 && t <= DUR) { video.currentTime = t; updatePlayhead(); } });
function updatePlayhead() { if (!S.tl) return; const W = $('#laneVo').clientWidth; $('#playhead').style.left = 10 + video.currentTime / DUR * W + 'px'; $('#tcur').textContent = fmt(video.currentTime); drawLiveCaptions(); drawCaptionPreview(); }

// ---------- table ----------
function renderTable() {
  $('#tblLines tbody').innerHTML = vo().map((v, i) => `<tr data-id="${v.id}" class="${S.sel === v.id ? 'sel' : ''}"><td>${i + 1}</td><td>${fmt(v.t)}</td><td>${fmt(voDur(v))}</td><td>${S.voices[v.speaker]?.label?.split(' ')[0] || v.speaker}</td><td>${v.text}${v.caption ? `<br><small style="color:#6b7280">sub: ${v.caption}</small>` : ''}</td><td><button class="small" data-hear="${v.id}">🔊</button></td></tr>`).join('');
  $$('#tblLines tbody tr').forEach((tr) => { tr.onclick = (e) => { if (e.target.dataset.hear) return hear(e.target.dataset.hear); select(tr.dataset.id); video.currentTime = vo().find((v) => v.id === tr.dataset.id).t; updatePlayhead(); }; });
}
function renderSfx() {
  const opts = S.sfxIds.map((s) => `<option>${s}</option>`).join('');
  $('#tblSfx tbody').innerHTML = S.tl.sfx.map((s, i) => `<tr data-i="${i}"><td><input type="number" step="0.05" value="${s.t}" data-k="t"></td><td><select data-k="id">${opts.replace(`<option>${s.id}</option>`, `<option selected>${s.id}</option>`)}</select> <button class="small" data-play="${s.id}">▶</button></td><td><input type="number" step="0.05" value="${s.gain ?? 0.55}" data-k="gain"></td><td><button class="small danger" data-del="${i}">✕</button></td></tr>`).join('');
  $('#tblSfx').onchange = (e) => { const tr = e.target.closest('tr'); const s = S.tl.sfx[+tr.dataset.i]; const k = e.target.dataset.k; if (!k) return; s[k] = k === 'id' ? e.target.value : +e.target.value; setDirty(); renderTimeline(); };
  $('#tblSfx').onclick = (e) => { if (e.target.dataset.del) { S.tl.sfx.splice(+e.target.dataset.del, 1); setDirty(); renderSfx(); renderTimeline(); } if (e.target.dataset.play) new Audio(`/sfx/${e.target.dataset.play}.wav`).play(); };
}
$('#btnAddSfx').onclick = () => { S.tl.sfx.push({ id: S.sfxIds[0], t: +video.currentTime.toFixed(2), gain: 0.55 }); setDirty(); renderSfx(); renderTimeline(); };

// ---------- editor ----------
function select(id) { S.sel = id; renderAll(); }
function cur() { return vo().find((v) => v.id === S.sel); }
function renderEditor() {
  const v = cur(); $('#edEmpty').hidden = !!v; $('#edForm').hidden = !v; $('#edId').textContent = v ? v.id : ''; if (!v) return;
  $('#edSpeaker').value = v.speaker; $('#edText').value = v.text; $('#edCaption').value = v.caption || ''; $('#edT').value = fmt(v.t); $('#edDur').value = fmt(voDur(v)) + ' s';
  const ov = v.voice; $('#edVoiceOn').checked = !!ov; const p = ov || S.voices[v.speaker] || {};
  $('#vVoice').innerHTML = ['id', ...S.espeak.variants.map((x) => 'id+' + x)].map((x) => `<option ${x === p.voice ? 'selected' : ''}>${x}</option>`).join('');
  $('#vPitch').value = p.pitch ?? 50; $('#vSpeed').value = p.speed ?? 170; $('#vGap').value = p.gap ?? 1; $('#edVoice').style.opacity = ov ? 1 : 0.5;
  $('#edWordsManual').checked = !!v.words; renderWords(v); drawCaptionPreview();
}
function profileFromForm() { return { voice: $('#vVoice').value, pitch: +$('#vPitch').value, speed: +$('#vSpeed').value, gap: +$('#vGap').value, amp: 180 }; }
function bindEditor() {
  $('#edSpeaker').onchange = () => { const v = cur(); v.speaker = $('#edSpeaker').value; setDirty(); renderAll(); };
  $('#edText').oninput = () => { const v = cur(); v.text = $('#edText').value; if (!v.words) renderWords(v); setDirty(); renderTimeline(); drawCaptionPreview(); };
  $('#edCaption').oninput = () => { const v = cur(); v.caption = $('#edCaption').value; if (v.words) { v.words = null; $('#edWordsManual').checked = false; } renderWords(v); setDirty(); renderTimeline(); drawCaptionPreview(); };
  $('#edT').onchange = () => { const v = cur(); v.t = Math.max(0, +$('#edT').value); setDirty(); renderAll(); };
  $('#edVoiceOn').onchange = () => { const v = cur(); v.voice = $('#edVoiceOn').checked ? profileFromForm() : null; $('#edVoice').style.opacity = v.voice ? 1 : 0.5; setDirty(); };
  $('#edVoice').onchange = () => { const v = cur(); if ($('#edVoiceOn').checked) { v.voice = profileFromForm(); setDirty(); } };
  $('#btnHear').onclick = () => hear(cur().id);
  $('#btnPreviewTts').onclick = async (e) => { e.target.disabled = true; try { const r = await api('/api/tts/preview', { method: 'POST', body: JSON.stringify({ text: $('#edText').value, profile: profileFromForm() }) }); new Audio(r.url).play(); toast(`Coba TTS: ${fmt(r.dur)} s`); } catch (err) { toast('Gagal: ' + err.message); } e.target.disabled = false; };
  $('#btnTts').onclick = async (e) => { const v = cur(); e.target.disabled = true; try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/tts`, { method: 'POST', body: JSON.stringify({ text: v.text, profile: v.voice || profileFromForm() }) }); v.dur = r.dur; toast(`TTS diperbarui (${fmt(r.dur)} s). Simpan lalu Mix ulang.`); setDirty(); renderAll(); new Audio(r.url).play(); } catch (err) { toast('Gagal: ' + err.message); } e.target.disabled = false; };
  $('#edUpload').onchange = async () => { const f = $('#edUpload').files[0]; if (!f) return; const v = cur(); const fd = new FormData(); fd.append('file', f); try { const r = await api(`/api/ep/${S.ep}/vo/${v.id}/upload`, { method: 'POST', body: fd }); v.dur = r.dur; toast(`Rekaman dipasang (${fmt(r.dur)} s). Simpan lalu Mix ulang.`); setDirty(); renderAll(); } catch (err) { toast('Gagal: ' + err.message); } $('#edUpload').value = ''; };
  $('#btnDel').onclick = async () => { const v = cur(); if (!confirm(`Hapus baris "${v.text}"?`)) return; await api(`/api/ep/${S.ep}/vo/${v.id}`, { method: 'DELETE' }); S.tl.vo = vo().filter((x) => x.id !== v.id); S.sel = null; renderAll(); toast('Baris dihapus'); };
  $('#edWordsManual').onchange = () => { const v = cur(); if ($('#edWordsManual').checked) v.words = autoWords(v); else v.words = null; setDirty(); renderWords(v); };
  $('#btnWordsReset').onclick = () => { const v = cur(); v.words = $('#edWordsManual').checked ? autoWords(v) : null; setDirty(); renderWords(v); };
  $('#tblWords').onchange = (e) => { const v = cur(); if (!v.words) return; const tr = e.target.closest('tr'); const w = v.words[+tr.dataset.i]; w[e.target.dataset.k] = +e.target.value; setDirty(); drawCaptionPreview(); };
}
function autoWords(v) { return OV.wordTimes(v.caption || v.text, 0, voDur(v)).map((w) => ({ w: w.w, s: +w.s.toFixed(2), e: +w.e.toFixed(2) })); }
function renderWords(v) { const ws = v.words || autoWords(v); const ro = v.words ? '' : 'readonly'; $('#tblWords tbody').innerHTML = ws.map((w, i) => `<tr data-i="${i}"><td>${w.w}</td><td><input type="number" step="0.01" value="${w.s}" data-k="s" ${ro}></td><td><input type="number" step="0.01" value="${w.e}" data-k="e" ${ro}></td></tr>`).join(''); }
function hear(id) { new Audio(`/vo/${id}.wav?v=${Date.now()}`).play(); }

// ---------- caption preview (same code path as the render) ----------
const segs = () => vo().filter((v) => v.speaker !== 'jingle').map((v) => ({ text: v.caption || v.text, words: v.words, t0: v.t, dur: voDur(v) }));
function drawSegsAt(ctx, t, y) { const ss = segs(); ss.forEach((s, i) => { const nx = ss[i + 1]; if (nx && t >= nx.t0) return; OV.drawCaption(ctx, s, t, { y }); }); }
function drawLiveCaptions() { const c = $('#capCanvas'); const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); c.style.display = ($('#liveCap').checked && (S.src === 'clean_mix' || S.src === 'clean')) ? 'block' : 'none'; if (c.style.display === 'none') return; drawSegsAt(ctx, video.currentTime, 940); }
function drawCaptionPreview() { const c = $('#capPreview'); const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height); const v = cur(); const t = video.currentTime; const inSel = v && t >= v.t && t <= v.t + voDur(v) + 0.5; ctx.save(); ctx.translate(0, -790); drawSegsAt(ctx, inSel || !v ? t : v.t + 0.3, 940); ctx.restore(); if (v && !inSel) { ctx.font = '12px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText('(playhead di luar baris — menampilkan awal baris)', 12, 20); } }
$('#liveCap').onchange = drawLiveCaptions;

// ---------- voices tab ----------
function renderVoices() {
  const vars = ['id', ...S.espeak.variants.map((x) => 'id+' + x)];
  $('#voices').innerHTML = Object.entries(S.voices).map(([k, p]) => `<div class="vp" data-k="${k}"><b>${k}</b><label>Label<input data-f="label" value="${p.label || ''}"></label><label>Varian<select data-f="voice">${vars.map((x) => `<option ${x === p.voice ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Pitch<input type="number" data-f="pitch" value="${p.pitch}"></label><label>Kecepatan<input type="number" data-f="speed" value="${p.speed}"></label><label>Jeda<input type="number" data-f="gap" value="${p.gap ?? 1}"></label><button class="small" data-try="${k}">👂 contoh</button></div>`).join('');
  $('#voices').onchange = (e) => { const row = e.target.closest('.vp'); const p = S.voices[row.dataset.k]; const f = e.target.dataset.f; p[f] = ['label', 'voice'].includes(f) ? e.target.value : +e.target.value; };
  $('#voices').onclick = async (e) => { const k = e.target.dataset.try; if (!k) return; const r = await api('/api/tts/preview', { method: 'POST', body: JSON.stringify({ text: 'Satu kotak, satu tanya! Es krim kena panas, jadi meleleh.', profile: { amp: 180, ...S.voices[k] } }) }); new Audio(r.url).play(); };
  $('#btnSaveVoices').onclick = async () => { await api('/api/voices', { method: 'PUT', body: JSON.stringify(S.voices) }); toast('Profil suara disimpan'); fillSpeakers(); };
}

// ---------- actions ----------
$('#btnSave').onclick = async () => { await api(`/api/ep/${S.ep}/timeline`, { method: 'PUT', body: JSON.stringify(S.tl) }); setDirty(false); toast('Timeline disimpan'); };
$('#btnMix').onclick = async (e) => { if (S.dirty) await $('#btnSave').onclick(); e.target.disabled = true; toast('Mix ulang…'); try { const r = await api(`/api/ep/${S.ep}/mix`, { method: 'POST' }); log(r.log); const d = await api(`/api/ep/${S.ep}`); S.media = d.media; d.timeline.vo.forEach((nv) => { const v = vo().find((x) => x.id === nv.id); if (v) v.dur = nv.dur; }); renderSources(); renderAll(); toast('Mix selesai — video diperbarui'); } catch (err) { toast('Mix gagal: ' + err.message); log('MIX ERROR ' + err.message); } e.target.disabled = false; };
async function startRender(kind, btn) { if (S.dirty) await $('#btnSave').onclick(); btn.disabled = true; const { job } = await api(`/api/ep/${S.ep}/render?kind=${kind}`, { method: 'POST' }); showTab('log'); log(`▶ render ${kind} dimulai (job ${job})`); const poll = async () => { const j = await api(`/api/job/${job}`); $('#log').textContent = `[${j.name}] ${j.status}\n` + j.log; $('#log').scrollTop = 1e9; if (j.status === 'running') return setTimeout(poll, 2000); btn.disabled = false; toast(j.status === 'done' ? 'Render selesai' : 'Render GAGAL — lihat Log'); if (j.status === 'done') { const d = await api(`/api/ep/${S.ep}`); S.media = d.media; renderSources(); } }; poll(); }
$('#btnRenderClean').onclick = (e) => startRender('clean', e.target); $('#btnRenderFinal').onclick = (e) => startRender('final', e.target);
$('#btnAddLine').onclick = async () => { const v = await api(`/api/ep/${S.ep}/vo`, { method: 'POST', body: JSON.stringify({ speaker: $('#newSpeaker').value, text: $('#newText').value || 'Teks baru', t: +$('#newT').value }) }); const d = await api(`/api/ep/${S.ep}`); S.tl = d.timeline; S.sel = v.id; renderAll(); toast('Baris ditambahkan (TTS dibuat). Mix ulang untuk mendengar di video.'); };
$('#epSel').onchange = () => loadEp($('#epSel').value);
$('#btnPlay').onclick = () => video.paused ? video.play() : video.pause(); video.onplay = () => ($('#btnPlay').textContent = '⏸'); video.onpause = () => ($('#btnPlay').textContent = '▶');
$('#srcSel').onchange = () => setSource($('#srcSel').value);
function showTab(k) { $$('.tabs nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === k)); $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + k)); }
$$('.tabs nav button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
(function tick() { updatePlayhead(); requestAnimationFrame(tick); })();
window.addEventListener('resize', renderTimeline); window.onbeforeunload = () => (S.dirty ? 'Perubahan belum disimpan' : undefined);

bindEditor();
document.fonts.load('800 40px Baloo2').then(async () => { S.espeak = await api('/api/espeak-voices'); await loadEpisodes(); });
