import { $, $$, api, ask, cap, esc, toast, requireUser, userMenu, fmtDate, STAGES, stageIndex, pollJob, countJobs, jobCard, bindJobButtons, JOB_TEXT } from './common.js';

const PID = window.STUDIO_PID; const P = (p) => `/api/p/${PID}${p}`;
const TONES = ['Santai', 'Hangat & nostalgia', 'Haru', 'Kocak', 'Inspiratif', 'Misteri', 'Dokumenter'];
const CAST = [['bima', 'Bima'], ['luna', 'Luna'], ['pakblok', 'Pak Blok'], ['kwek', 'Kwek'], ['narator', 'Narator']];
const PLACES = [['meja', 'Meja percobaan'], ['warung', 'Warung Pak Blok'], ['halaman', 'Halaman'], ['kotak', 'Kotak percobaan']];
const SHOTS = [['wide', 'Wide'], ['medium', 'Medium'], ['close', 'Close-up']]; const MOODS = [['senyum', 'Senyum'], ['senang', 'Senang'], ['kaget', 'Kaget'], ['serius', 'Serius']]; const BEATS = [['hook', 'Hook'], ['konflik', 'Konflik'], ['penutup', 'Penutup']];
const opts = (list, cur) => list.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`; }).join('');

const user = await requireUser(); userMenu(user);
let D = null; let polling = null; let claude = { configured: false, can_use: false };
$('#fTone').innerHTML = opts(TONES); 

async function load(keepForms = false) {
  D = await api(`/api/projects/${PID}/full`); document.title = `${D.title} — KOTAK TANYA Studio`; $('#hdTitle').textContent = D.title;
  show(view || startView()); if (!keepForms) { fillIde(); fillStoryline(); fillStoryboard(); }
  renderVideos(); renderPublish(); $('#aiInfo').textContent = D.ai.engine === 'claude' ? '' : 'Storyline disusun dari template, belum memakai AI.';
  if (D.jobs?.length && !polling) watchJob(D.jobs[0].id);
}
// ---------- langkah: satu panel tampil pada satu waktu ----------
const PANELS = { ide: '#pIde', storyline: '#pStoryline', storyboard: '#pStoryboard', video: '#pVideo', publish: '#pPublish' }; let view = null;
const locked = (k) => (k === 'storyline' && !D.storyline_full ? 'Buat storyline dari langkah Ide dulu' : k === 'storyboard' && !D.storyboard_full ? 'Buat storyboard dari langkah Storyline dulu' : '');
function show(k, { scroll = false } = {}) {
  if (!PANELS[k] || locked(k)) k = 'ide'; view = k;
  for (const [n, sel] of Object.entries(PANELS)) $(sel).hidden = n !== k;
  history.replaceState(null, '', '#' + k); renderStepper(); if (scroll) scrollTo({ top: 0, behavior: 'smooth' });
}
function renderStepper() {
  const si = stageIndex(D.stage), all = D.status === 'completed';
  $('#stepper').innerHTML = STAGES.map(([k, l], i) => {
    const why = locked(k), done = i < si || (all && i === si); const edit = k === 'edit';
    return `<a ${edit ? `id="lnkEditor" href="/p/${PID}/edit"` : why ? 'role="link"' : `href="#${k}"`} class="${i < si ? 'done' : i === si ? 'cur' : ''}" ${view === k ? 'aria-current="step"' : ''} ${why ? `aria-disabled="true" title="${why}"` : ''}><span class="n">${done ? '<i class="ic ic-check"></i>' : i + 1}</span>${l}</a>`;
  }).join('');
  $$('#stepper a:not(#lnkEditor)').forEach((a) => (a.onclick = (e) => { e.preventDefault(); if (a.hash) show(a.hash.slice(1)); }));
}
addEventListener('hashchange', () => { if (D) show(location.hash.slice(1)); });
const startView = () => { const h = location.hash.slice(1); return PANELS[h] ? h : D.stage === 'edit' ? 'video' : D.stage; };

// ---------- job box ----------
async function watchJob(jid) {
  polling = jid; const box = $('#jobBox'); box.hidden = false; countJobs(); let logOpen = false;
  const draw = (j) => { logOpen = $('details', box)?.open ?? logOpen; const html = jobCard(j, { logOpen }); if (box.dataset.html === html) return; box.dataset.html = html; box.innerHTML = html; const pre = $('pre', box); if (pre) pre.scrollTop = 1e9; };
  const j = await pollJob(jid, (j) => { if (polling === jid) draw(j); });
  countJobs();
  if (polling !== jid) { toast(`${j.name}: ${JOB_TEXT[j.status]}`, 5000); await load(true); return j; }   // kotak status sedang dipakai job yang lebih baru
  polling = null;
  if (j.status === 'done') { toast('Selesai: ' + cap(j.name)); box.hidden = true; }
  else { toast(j.status === 'failed' ? 'Gagal: ' + (j.error || j.name) : 'Dibatalkan: ' + j.name, 6000); draw(j); }
  await load(); return j;
}
bindJobButtons($('#jobBox'), (act) => { if (act === 'remove') $('#jobBox').hidden = true; });
async function askClaude(mode, save) {
  if (!claude.configured) { if (await ask('Sambungkan Claude dulu', 'Claude belum tersambung ke studio ini. Cukup dilakukan sekali.', { ok: 'Buka panel admin' })) location.href = '/admin#claude'; return; }
  try {
    await save();
    const isi = mode === 'ide' ? 'Claude menulis storyline dan storyboard baru dari ide ini, menganimasikannya, lalu mengirim videonya ke sini. Versi yang sudah ada tetap tersimpan.' : 'Claude menganimasikan storyboard ini sesuai deskripsi visualnya, lalu mengirim videonya ke sini. Ceritanya tidak diubah.';
    if (!(await ask('Buat video dengan Claude?', `${isi} Memakai kuota langganan Claude-mu dan lebih lama dari Buat video. Halaman ini boleh ditutup.`, { ok: 'Buat video' }))) return;
    const r = await api(P('/claude'), { method: 'POST', body: JSON.stringify({ mode }) }); scrollTo({ top: 0, behavior: 'smooth' }); if ((await watchJob(r.job)).status === 'done') show('video');
  } catch (e) { toast(e.message, 7000); await load(true); }
}
async function initClaude() {
  claude = await api('/api/claude'); if (!claude.can_use) return;
  for (const id of ['#btnClaudeIdea', '#btnClaudeBoard']) $(id).hidden = false;
  $('#btnClaudeIdea').onclick = () => askClaude('ide', saveIde); $('#btnClaudeBoard').onclick = () => askClaude('storyboard', saveStoryboard);
}
async function runJob(path, body) { const r = await api(P(path), { method: 'POST', body: JSON.stringify(body || {}) }); return watchJob(r.job); }

// ---------- 1. ide ----------
function fillIde() { $('#fTitle').value = D.title; $('#fIdea').value = D.idea || ''; $('#fTone').value = D.tone; $('#fDur').value = D.target_duration; $('#fPlatform').value = D.platform; }
async function saveIde() { const { project } = await api(`/api/projects/${PID}`, { method: 'PATCH', body: JSON.stringify({ title: $('#fTitle').value.trim(), idea: $('#fIdea').value.trim(), tone: $('#fTone').value, target_duration: +$('#fDur').value, platform: $('#fPlatform').value }) }); D = { ...D, ...project }; $('#hdTitle').textContent = D.title; return project; }
$('#btnSaveIde').onclick = async () => { try { await saveIde(); toast('Ide disimpan'); } catch (e) { toast(e.message, 5000); } };
$('#btnStoryline').onclick = async () => { try { await saveIde(); if (D.storyline_full && !(await ask('Susun ulang storyline?', 'Storyline sekarang disimpan sebagai versi lama, lalu diganti yang baru.', { ok: 'Susun ulang' }))) return; if ((await runJob('/storyline/generate')).status === 'done') show('storyline', { scroll: true }); } catch (e) { toast(e.message, 6000); } };

// ---------- 2. storyline ----------
function fillStoryline() {
  const sl = D.storyline_full; if (!sl) return;
  $('#slVer').textContent = `v${sl.version}, ${fmtDate(sl.created_at)}`; $('#slTitle').value = sl.title || '';
  $('#beats').innerHTML = sl.beats.map((b, i) => beatRow(b, i)).join(''); bindBeats();
}
const DUR = (cls, val, step = 1) => `<span class="unit" data-unit="dtk"><input class="${cls}" type="number" min="1" max="600" step="${step}" value="${val}" aria-label="Durasi (detik)"></span>`;
const DEL = (cls, what) => `<button class="icon ghost ${cls}" title="Hapus ${what}" aria-label="Hapus ${what}"><i class="ic ic-trash"></i></button>`;
const beatRow = (b, i) => `<div class="beat" data-i="${i}"><select class="bl" aria-label="Babak">${opts(BEATS, b.label)}</select><textarea class="bc" aria-label="Isi babak" placeholder="Apa yang terjadi di babak ini">${esc(b.content)}</textarea>${DUR('bd', b.duration_estimate ?? b.duration ?? 5)}${DEL('bx', 'babak')}</div>`;
function bindBeats() { $$('.beat .bx').forEach((b) => (b.onclick = () => b.closest('.beat').remove())); }
const readBeats = () => $$('#beats .beat').map((el) => ({ label: $('.bl', el).value, content: $('.bc', el).value.trim(), duration_estimate: +$('.bd', el).value })).filter((b) => b.content);
$('#btnAddBeat').onclick = () => { $('#beats').insertAdjacentHTML('beforeend', beatRow({ label: 'konflik', content: '', duration_estimate: 5 }, $$('#beats .beat').length)); bindBeats(); };
async function saveStoryline() { const r = await api(P('/storyline'), { method: 'PUT', body: JSON.stringify({ title: $('#slTitle').value.trim(), beats: readBeats() }) }); D.storyline_full = r.storyline; fillStoryline(); return r.storyline; }
$('#btnSaveStoryline').onclick = async () => { try { const sl = await saveStoryline(); toast(`Storyline v${sl.version} disimpan`); } catch (e) { toast(e.message, 5000); } };
$('#btnStorylineAgain').onclick = () => $('#btnStoryline').onclick();
$('#btnStoryboard').onclick = async () => { try { await saveStoryline(); if (D.storyboard_full && !(await ask('Susun ulang storyboard?', 'Storyboard sekarang disimpan sebagai versi lama, lalu diganti yang baru.', { ok: 'Susun ulang' }))) return; if ((await runJob('/storyboard/generate')).status === 'done') show('storyboard', { scroll: true }); } catch (e) { toast(e.message, 6000); } };

// ---------- 3. storyboard ----------
function fillStoryboard() {
  const sb = D.storyboard_full; if (!sb) return;
  $('#sbVer').textContent = `v${sb.version}, ${fmtDate(sb.created_at)}`;
  $('#scenes').innerHTML = sb.scenes.map((sc, i) => sceneCard(sc, i)).join(''); bindScenes(); updateTotal();
}
function sceneCard(sc, i) {
  const dl = Array.isArray(sc.dialogue) ? sc.dialogue : JSON.parse(sc.dialogue_json || '[]');
  return `<div class="scene" data-i="${i}">
    <div class="scene-head"><span class="num">${i + 1}</span><input class="title" value="${esc(sc.title)}" aria-label="Judul adegan" placeholder="Judul adegan">${sc.status === 'rendered' ? '<span class="badge good">Sudah dirender</span>' : ''}${DEL('sx', 'adegan')}</div>
    <div class="set"><label>Babak<select class="beat-sel">${opts(BEATS, sc.beat_label)}</select></label><label>Tempat<select class="place">${opts(PLACES, sc.place)}</select></label><label>Kamera<select class="shot">${opts(SHOTS, sc.shot)}</select></label><label>Ekspresi<select class="mood">${opts(MOODS, sc.mood)}</select></label><label>Durasi${DUR('dur', sc.duration, 0.5)}</label></div>
    <div class="side"><label>Visual<textarea class="visual">${esc(sc.visual || '')}</textarea></label><label>Teks di layar<input class="ost" maxlength="40" value="${esc(sc.on_screen_text || '')}"></label></div>
    <div class="side"><span class="lbl">Dialog</span><div class="dlg-lines">${dl.map((d) => lineRow(d)).join('')}</div><button class="small ghost addl"><i class="ic ic-plus"></i>Dialog</button></div>
  </div>`;
}
const lineRow = (d) => `<div class="dline"><select aria-label="Tokoh">${opts(CAST, d.speaker)}</select><textarea class="lt" rows="1" maxlength="160" aria-label="Kalimat">${esc(d.text)}</textarea>${DEL('lx', 'dialog')}</div>`;
function bindScenes() {
  $$('.scene .sx').forEach((b) => (b.onclick = () => { b.closest('.scene').remove(); updateTotal(); }));
  $$('.scene .lx').forEach((b) => (b.onclick = () => b.closest('.dline').remove()));
  $$('.scene .addl').forEach((b) => (b.onclick = () => { $('.dlg-lines', b.closest('.scene')).insertAdjacentHTML('beforeend', lineRow({ speaker: 'bima', text: '' })); bindScenes(); }));
  $$('.scene .dur').forEach((i) => (i.oninput = updateTotal));
}
function updateTotal() { const t = $$('#scenes .scene .dur').reduce((a, i) => a + (+i.value || 0), 0); $('#sbTotal').textContent = `${$$('#scenes .scene').length} adegan, ${+t.toFixed(1)} dtk (target ${D.target_duration} dtk)`; }
const readScenes = () => $$('#scenes .scene').map((el) => ({ title: $('.title', el).value, beat_label: $('.beat-sel', el).value, place: $('.place', el).value, shot: $('.shot', el).value, mood: $('.mood', el).value, duration: +$('.dur', el).value, visual: $('.visual', el).value, on_screen_text: $('.ost', el).value, dialogue: $$('.dline', el).map((l) => ({ speaker: $('select', l).value, text: $('.lt', l).value.replace(/\s*\n\s*/g, ' ').trim() })).filter((d) => d.text) }));
$('#btnAddScene').onclick = () => { $('#scenes').insertAdjacentHTML('beforeend', sceneCard({ title: 'Adegan baru', beat_label: 'konflik', place: 'meja', shot: 'medium', mood: 'senyum', duration: 4, visual: '', dialogue: [{ speaker: 'bima', text: '' }], on_screen_text: '' }, $$('#scenes .scene').length)); bindScenes(); updateTotal(); };
async function saveStoryboard() { const r = await api(P('/storyboard'), { method: 'PUT', body: JSON.stringify({ scenes: readScenes() }) }); D.storyboard_full = r.storyboard; fillStoryboard(); return r.storyboard; }
$('#btnSaveStoryboard').onclick = async () => { try { const sb = await saveStoryboard(); toast(`Storyboard v${sb.version} disimpan`); } catch (e) { toast(e.message, 5000); } };
$('#btnStoryboardAgain').onclick = () => $('#btnStoryboard').onclick();
$('#btnGenerate').onclick = async () => {
  try {
    await saveStoryboard(); const existing = D.videos_full.find((v) => v.source === 'generated');
    const body = {};
    if (existing?.ep) { const a = await ask('Ganti video yang ada?', `Proyek ini sudah punya video ${existing.ep} dari storyboard.`, { ok: `Ganti ${existing.ep}`, alt: 'Buat episode baru' }); if (!a) return; if (a === 'ok') body.ep = existing.ep; }
    show('video', { scroll: true }); await runJob('/generate', body);
  } catch (e) { toast(e.message, 6000); }
};

// ---------- 4. video ----------
const SOURCE = { generated: 'Dari storyboard', claude: 'Claude', upload: 'Unggahan', import: 'Impor' };
function renderVideos() {
  const vids = D.videos_full || []; $('#videos').innerHTML = vids.map((v) => {
    const have = v.versions.filter((x) => x.exists), best = ['final', 'studio_mix', 'clean_mix', 'upload', 'clean', 'silent', 'import'].map((l) => have.find((x) => x.label === l)).find(Boolean);
    return `<div class="vcard">${best ? `<video controls preload="metadata" src="${best.url}?v=${encodeURIComponent(best.updated_at || '')}#t=1"></video>` : ''}
      <div class="vt"><b>${esc(v.title)}</b><span class="badge plain">${SOURCE[v.source] || esc(v.source)}</span></div>
      <div class="row">${v.ep ? `<a class="btn" href="/p/${PID}/edit#${v.ep}">Edit</a>` : ''}<button class="icon" popovertarget="mv-${v.id}" title="Unduh atau hapus" aria-label="Unduh atau hapus ${esc(v.title)}"><i class="ic ic-more"></i></button></div>
      <div class="menu vers" id="mv-${v.id}" popover>${have.map((x) => `<a href="${x.url}" download><i class="ic ic-down"></i><span>${esc(cap(x.label_text))}<small>${x.duration} dtk, ${(x.size / 1e6).toFixed(1)} MB</small></span></a>`).join('')}<hr><button class="danger" data-vdel="${v.id}">Hapus video</button></div></div>`;
  }).join('') + '<div id="drop" class="drop" role="button" tabindex="0"><i class="ic ic-up"></i><span id="dropText"><b>Unggah MP4</b><br>klik atau seret ke sini</span></div>';
  $$('[data-vdel]').forEach((b) => (b.onclick = async () => { if (!(await ask('Hapus video ini?', 'Berkas unggahannya ikut terhapus. Episode di editor tetap ada.', { ok: 'Hapus video', danger: true }))) return; await api(P(`/videos/${b.dataset.vdel}`), { method: 'DELETE' }); load(true); }));
  const drop = $('#drop'); drop.onclick = () => $('#fileUp').click(); drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop.click(); } };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); }; drop.ondragleave = () => drop.classList.remove('on');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); };
}
$('#fileUp').onchange = () => { if ($('#fileUp').files[0]) upload($('#fileUp').files[0]); $('#fileUp').value = ''; };
async function upload(file) {
  const fd = new FormData(); fd.append('file', file); fd.append('title', file.name.replace(/\.[^.]+$/, '')); fd.append('edit', '1');
  show('video'); $('#dropText').textContent = `Mengunggah ${file.name}`;
  try { const r = await api(P('/videos/upload'), { method: 'POST', body: fd }); toast('Video diterima, menyiapkan episode'); if (r.job) await watchJob(r.job); else await load(true); }
  catch (e) { toast('Gagal unggah: ' + e.message, 6000); renderVideos(); }
}

// ---------- 6. publish ----------
async function renderPublish() {
  const st = await api('/api/youtube/status'); const box = $('#ytStatus');
  const vers = (D.videos_full || []).flatMap((v) => v.versions.filter((x) => x.exists && x.label !== 'silent' && x.label !== 'clean').map((x) => ({ ...x, vt: v.title })));
  if (!st.configured) box.innerHTML = '<p>YouTube belum disiapkan di server. Admin perlu mengisi <code>GOOGLE_CLIENT_ID</code> dan <code>GOOGLE_CLIENT_SECRET</code>.</p>';
  else if (st.account) box.innerHTML = `<span class="badge good">Terhubung</span><b>${esc(st.account.channel_title || st.account.channel_id)}</b>${vers.length ? '' : '<span class="hint">Belum ada video bersuara untuk dipublish.</span>'}<button id="btnYtOff" class="small ghost">Putuskan</button>`;
  else box.innerHTML = '<p>Hubungkan akun YouTube sekali untuk mulai publish.</p><button id="btnYtOn" class="primary">Hubungkan YouTube</button>';
  $('#formPub').hidden = !st.account || !vers.length;
  $('#btnYtOn') && ($('#btnYtOn').onclick = async () => { const r = await api('/api/youtube/connect'); if (r.url) location.href = r.url; else renderPublish(); });
  $('#btnYtOff') && ($('#btnYtOff').onclick = async () => { await api('/api/youtube/disconnect', { method: 'POST' }); renderPublish(); });
  const prefer = vers.find((x) => x.label === 'final') || vers[0];
  $('#pubVersion').innerHTML = vers.map((x) => `<option value="${x.id}" ${x === prefer ? 'selected' : ''}>${esc(x.vt)}, ${esc(x.label_text)}</option>`).join('');
  if (!$('#pubTitle').value) $('#pubTitle').value = (D.storyline_full?.title || D.title) + ' | KOTAK TANYA';
  if (!$('#pubDesc').value) $('#pubDesc').value = D.storyline_full?.summary || D.idea || '';
  $('#pubKids').checked = !!(D.settings || {}).made_for_kids;
  const ST = { queued: ['Antre', ''], uploading: ['Mengunggah', 'run'], done: ['Terbit', 'good'], scheduled: ['Terjadwal', 'good'], failed: ['Gagal', 'bad'] };
  $('#pubs').innerHTML = (D.publications || []).map((p) => { const [t, tone] = ST[p.status] || [p.status, '']; return `<div class="pub"><span>${p.url ? `<a href="${p.url}" target="_blank" rel="noreferrer">${esc(p.title)}</a>` : `<b>${esc(p.title)}</b>`}<br><span class="hint">${p.publish_at ? 'Tayang ' + fmtDate(p.publish_at) : fmtDate(p.created_at)}${p.status === 'failed' && p.error ? `, ${esc(p.error)}` : ''}</span></span><span class="badge st ${p.status} ${tone}">${t}</span>${p.status === 'failed' ? `<button class="small" data-retry="${p.id}">Ulangi</button>` : ''}<button class="small icon ghost" data-pdel="${p.id}" title="Hapus catatan" aria-label="Hapus catatan publikasi"><i class="ic ic-trash"></i></button></div>`; }).join('');
  $$('[data-retry]').forEach((b) => (b.onclick = async () => { const r = await api(P(`/publications/${b.dataset.retry}/retry`), { method: 'POST' }); watchJob(r.job); }));
  $$('[data-pdel]').forEach((b) => (b.onclick = async () => { await api(P(`/publications/${b.dataset.pdel}`), { method: 'DELETE' }); load(true); }));
}
$('#pubAt').oninput = () => { $('#btnPublish').textContent = $('#pubAt').value ? 'Jadwalkan' : 'Publish sekarang'; };
$('#formPub').onsubmit = async (e) => {
  e.preventDefault(); if (!$('#pubVersion').value) return toast('Belum ada video untuk dipublish');
  const at = $('#pubAt').value ? new Date($('#pubAt').value).toISOString() : '';
  try {
    const r = await api(P('/publish'), { method: 'POST', body: JSON.stringify({ version_id: $('#pubVersion').value, title: $('#pubTitle').value.trim(), description: $('#pubDesc').value, tags: $('#pubTags').value.split(',').map((s) => s.trim()).filter(Boolean), privacy: $('#pubPrivacy').value, publish_at: at, made_for_kids: $('#pubKids').checked }) });
    toast('Unggahan dimulai'); await watchJob(r.job);
  } catch (err) { toast(err.message, 6000); }
};

initClaude(); load();
window.__project = { load, get D() { return D; } };
