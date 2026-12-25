import { $, $$, api, esc, toast, requireUser, userMenu, fmtDate, STAGES, stageIndex, pollJob } from './common.js';

const PID = window.STUDIO_PID; const P = (p) => `/api/p/${PID}${p}`;
const TONES = ['Santai', 'Hangat & nostalgia', 'Haru', 'Kocak', 'Inspiratif', 'Misteri', 'Dokumenter'];
const CAST = [['bima', 'Bima'], ['luna', 'Luna'], ['pakblok', 'Pak Blok'], ['kwek', 'Kwek (robot)'], ['narator', 'Narator']];
const PLACES = [['meja', 'Meja percobaan'], ['warung', 'Warung Pak Blok'], ['halaman', 'Halaman'], ['kotak', 'Kotak percobaan']];
const SHOTS = [['wide', 'Wide'], ['medium', 'Medium'], ['close', 'Close-up']]; const MOODS = ['senyum', 'senang', 'kaget', 'serius']; const BEATS = ['hook', 'konflik', 'penutup'];
const opts = (list, cur) => list.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`; }).join('');

const user = await requireUser(); userMenu(user);
let D = null; let polling = null; let claude = { configured: false, can_use: false };
$('#fTone').innerHTML = opts(TONES); $('#lnkEditor').href = `/p/${PID}/edit`;

async function load(keepForms = false) {
  D = await api(`/api/projects/${PID}/full`); document.title = `${D.title} — KOTAK TANYA Studio`; $('#hdTitle').textContent = D.title;
  renderStepper(); if (!keepForms) { fillIde(); fillStoryline(); fillStoryboard(); }
  renderVideos(); renderPublish(); $('#aiInfo').textContent = D.ai.engine === 'claude' ? `Mesin AI: Claude (${D.ai.model})` : `Mesin AI: template — ${D.ai.note}`;
  if (D.jobs?.length && !polling) watchJob(D.jobs[0].id);
  if (location.hash === '#publish') $('#pPublish').scrollIntoView();
}
function renderStepper() {
  const si = stageIndex(D.stage);
  $('#stepper').innerHTML = STAGES.map(([k, l], i) => `<a href="#${k}" class="${i < si ? 'done' : i === si ? 'cur' : ''}"><span class="n">${i + 1}</span>${l}</a>`).join('');
  $$('#stepper a').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const t = { ide: '#pIde', storyline: '#pStoryline', storyboard: '#pStoryboard', video: '#pVideo', edit: null, publish: '#pPublish' }[a.hash.slice(1)]; if (a.hash === '#edit') location.href = `/p/${PID}/edit`; else if (t) { $(t).hidden = false; $(t).scrollIntoView({ behavior: 'smooth' }); } }));
}

// ---------- job box ----------
async function watchJob(jid) {
  polling = jid; const box = $('#jobBox'); box.hidden = false;
  const j = await pollJob(jid, (j) => { if (polling !== jid) return; const c = j.job_type === 'claude'; const head = c ? claudeInfo(j) : '';
    box.innerHTML = `<b>${esc(j.name)}</b> · ${j.status === 'running' ? 'berjalan' : j.status === 'queued' ? 'antre' : j.status}${head}<div class="bar"><i style="width:${j.progress || 0}%"></i></div><pre>${esc((j.log || '').split('\n').slice(-6).join('\n'))}</pre>`; });
  if (polling !== jid) { toast(`${j.status === 'done' ? 'Selesai' : 'Gagal'}: ${j.name}`, 5000); await load(true); return j; }   // kotak status sedang dipakai job yang lebih baru
  polling = null;
  if (j.status === 'failed') { toast('Gagal: ' + (j.error || j.name), 6000); box.innerHTML = `<b>${esc(j.name)}</b> · <span class="warn">gagal</span>: ${esc(j.error || '')}${j.job_type === 'claude' ? claudeLink(j) : ''}<pre>${esc((j.log || '').split('\n').slice(-12).join('\n'))}</pre>`; }
  else { toast('Selesai: ' + j.name); box.hidden = true; }
  await load(); return j;
}
const claudeLink = (j) => (/^https:\/\/claude\.ai\//.test(j.result?.session_url || '') ? ` <a href="${esc(j.result.session_url)}" target="_blank" rel="noreferrer">Buka sesi Claude</a>` : '');
const claudeInfo = (j) => (j.status !== 'running' ? '' : `<div class="row jobacts"><span class="hint">Lebih lama dari Generate video. Halaman ini boleh ditutup.</span>${claudeLink(j)}<button class="small danger" data-ccancel="${j.id}"><i class="ic ic-x"></i>Batalkan</button></div>`);
$('#jobBox').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ccancel]'); if (!b) return;
  if (!(await confirmDlg('Batalkan pembuatan video?', 'Studio berhenti menunggu hasilnya. Sesi Claude yang sudah terbuka akan berhenti sendiri saat menghubungi studio lagi.'))) return;
  try { await api(`/api/claude/jobs/${b.dataset.ccancel}/cancel`, { method: 'POST' }); } catch (err) { toast(err.message, 5000); }
});
async function askClaude(mode, save) {
  if (!claude.configured) { if (await confirmDlg('Sambungkan Claude dulu', 'Claude belum tersambung ke studio ini. Buka panel admin untuk menyambungkannya sekali saja.')) location.href = '/admin#claude'; return; }
  try {
    await save();
    const isi = mode === 'ide' ? 'Claude menulis storyline dan storyboard baru dari ide ini, menganimasikannya, lalu mengirim videonya ke sini. Versi yang sudah ada tetap tersimpan.' : 'Claude menganimasikan storyboard ini sesuai deskripsi visualnya, lalu mengirim videonya ke sini. Ceritanya tidak diubah.';
    if (!(await confirmDlg('Buat video dengan Claude?', `${isi} Pengerjaannya memakai kuota langganan Claude-mu.`))) return;
    const r = await api(P('/claude'), { method: 'POST', body: JSON.stringify({ mode }) }); $('#jobBox').scrollIntoView({ behavior: 'smooth', block: 'center' }); await watchJob(r.job);
  } catch (e) { toast(e.message, 7000); await load(true); }
}
async function initClaude() {
  claude = await api('/api/claude'); if (!claude.can_use) return;
  for (const id of ['#btnClaudeIdea', '#btnClaudeBoard', '#claudeHint']) $(id).hidden = false;
  $('#btnClaudeIdea').onclick = () => askClaude('ide', saveIde); $('#btnClaudeBoard').onclick = () => askClaude('storyboard', saveStoryboard);
}
async function runJob(path, body) { const r = await api(P(path), { method: 'POST', body: JSON.stringify(body || {}) }); return watchJob(r.job); }
const confirmDlg = (title, text) => new Promise((res) => { $('#cfTitle').textContent = title; $('#cfText').textContent = text; const d = $('#dlgConfirm'); d.onclose = () => res(d.returnValue === 'ok'); d.showModal(); });

// ---------- 1. ide ----------
function fillIde() { $('#fTitle').value = D.title; $('#fIdea').value = D.idea || ''; $('#fTone').value = D.tone; $('#fDur').value = D.target_duration; $('#fPlatform').value = D.platform; }
async function saveIde() { const { project } = await api(`/api/projects/${PID}`, { method: 'PATCH', body: JSON.stringify({ title: $('#fTitle').value.trim(), idea: $('#fIdea').value.trim(), tone: $('#fTone').value, target_duration: +$('#fDur').value, platform: $('#fPlatform').value }) }); D = { ...D, ...project }; $('#hdTitle').textContent = D.title; return project; }
$('#btnSaveIde').onclick = async () => { try { await saveIde(); toast('Ide disimpan'); } catch (e) { toast(e.message, 5000); } };
$('#btnStoryline').onclick = async () => { try { await saveIde(); if (D.storyline_full && !(await confirmDlg('Susun ulang storyline?', 'Storyline yang ada tetap tersimpan sebagai versi lama; versi baru akan menggantikannya.'))) return; await runJob('/storyline/generate'); $('#pStoryline').hidden = false; $('#pStoryline').scrollIntoView({ behavior: 'smooth' }); } catch (e) { toast(e.message, 6000); } };

// ---------- 2. storyline ----------
function fillStoryline() {
  const sl = D.storyline_full; $('#pStoryline').hidden = !sl; if (!sl) return;
  $('#slVer').textContent = `v${sl.version} · ${sl.engine} · ${fmtDate(sl.created_at)}`; $('#slTitle').value = sl.title || '';
  $('#beats').innerHTML = sl.beats.map((b, i) => beatRow(b, i)).join(''); bindBeats();
}
const beatRow = (b, i) => `<div class="beat" data-i="${i}"><div class="lbl"><select class="bl">${opts(BEATS, b.label)}</select><small>babak ${i + 1}</small></div><textarea class="bc" placeholder="apa yang terjadi di babak ini">${esc(b.content)}</textarea><div><input class="bd" type="number" min="1" max="600" value="${b.duration_estimate ?? b.duration ?? 5}" title="durasi (detik)"> <small class="hint">dtk</small><br><button class="small icon danger bx" title="hapus babak" aria-label="Hapus babak"><i class="ic ic-trash"></i></button></div></div>`;
function bindBeats() { $$('.beat .bx').forEach((b) => (b.onclick = () => b.closest('.beat').remove())); }
const readBeats = () => $$('#beats .beat').map((el) => ({ label: $('.bl', el).value, content: $('.bc', el).value.trim(), duration_estimate: +$('.bd', el).value })).filter((b) => b.content);
$('#btnAddBeat').onclick = () => { $('#beats').insertAdjacentHTML('beforeend', beatRow({ label: 'konflik', content: '', duration_estimate: 5 }, $$('#beats .beat').length)); bindBeats(); };
async function saveStoryline() { const r = await api(P('/storyline'), { method: 'PUT', body: JSON.stringify({ title: $('#slTitle').value.trim(), beats: readBeats() }) }); D.storyline_full = r.storyline; fillStoryline(); return r.storyline; }
$('#btnSaveStoryline').onclick = async () => { try { const sl = await saveStoryline(); toast(`Storyline v${sl.version} disimpan`); } catch (e) { toast(e.message, 5000); } };
$('#btnStorylineAgain').onclick = () => $('#btnStoryline').onclick();
$('#btnStoryboard').onclick = async () => { try { await saveStoryline(); if (D.storyboard_full && !(await confirmDlg('Pecah ulang storyboard?', 'Storyboard yang ada tetap tersimpan sebagai versi lama.'))) return; await runJob('/storyboard/generate'); $('#pStoryboard').hidden = false; $('#pStoryboard').scrollIntoView({ behavior: 'smooth' }); } catch (e) { toast(e.message, 6000); } };

// ---------- 3. storyboard ----------
function fillStoryboard() {
  const sb = D.storyboard_full; $('#pStoryboard').hidden = !sb; if (!sb) return;
  $('#sbVer').textContent = `v${sb.version} · ${sb.engine} · ${fmtDate(sb.created_at)}`;
  $('#scenes').innerHTML = sb.scenes.map((sc, i) => sceneCard(sc, i)).join(''); bindScenes(); updateTotal();
}
function sceneCard(sc, i) {
  const dl = Array.isArray(sc.dialogue) ? sc.dialogue : JSON.parse(sc.dialogue_json || '[]');
  return `<div class="scene" data-i="${i}">
    <div class="scene-head"><b>#${i + 1}</b><input class="title" value="${esc(sc.title)}" placeholder="judul adegan"><select class="beat">${opts(BEATS, sc.beat_label)}</select><select class="place">${opts(PLACES, sc.place)}</select><select class="shot">${opts(SHOTS, sc.shot)}</select><select class="mood">${opts(MOODS, sc.mood)}</select><input class="dur" type="number" min="1" step="0.5" value="${sc.duration}" title="durasi (detik)"><span class="hint">dtk</span><span class="badge ${sc.status === 'rendered' ? 'rec' : 'dim'}">${sc.status === 'rendered' ? 'sudah dirender' : 'draf'}</span><button class="small icon danger sx" title="hapus adegan" aria-label="Hapus adegan"><i class="ic ic-trash"></i></button></div>
    <textarea class="visual" placeholder="deskripsi visual (dipakai Claude untuk animasinya; Generate video hanya memakai tempat/shot/ekspresi di atas)">${esc(sc.visual || '')}</textarea>
    <div class="dlg-lines">${dl.map((d) => lineRow(d)).join('')}</div>
    <div class="row"><button class="small addl"><i class="ic ic-plus"></i>Dialog</button><input class="ost" maxlength="40" value="${esc(sc.on_screen_text || '')}" placeholder="teks stiker di layar (opsional)"></div>
  </div>`;
}
const lineRow = (d) => `<div class="dline"><select>${opts(CAST, d.speaker)}</select><input maxlength="160" value="${esc(d.text)}" placeholder="kalimat"><button class="small icon danger lx" title="hapus" aria-label="Hapus dialog"><i class="ic ic-x"></i></button></div>`;
function bindScenes() {
  $$('.scene .sx').forEach((b) => (b.onclick = () => { b.closest('.scene').remove(); updateTotal(); }));
  $$('.scene .lx').forEach((b) => (b.onclick = () => b.closest('.dline').remove()));
  $$('.scene .addl').forEach((b) => (b.onclick = () => { $('.dlg-lines', b.closest('.scene')).insertAdjacentHTML('beforeend', lineRow({ speaker: 'bima', text: '' })); bindScenes(); }));
  $$('.scene .dur').forEach((i) => (i.oninput = updateTotal));
}
function updateTotal() { const t = $$('#scenes .scene .dur').reduce((a, i) => a + (+i.value || 0), 0); $('#sbTotal').textContent = `${$$('#scenes .scene').length} adegan · total ${t.toFixed(1)} dtk (target ${D.target_duration} dtk)`; }
const readScenes = () => $$('#scenes .scene').map((el) => ({ title: $('.title', el).value, beat_label: $('.beat', el).value, place: $('.place', el).value, shot: $('.shot', el).value, mood: $('.mood', el).value, duration: +$('.dur', el).value, visual: $('.visual', el).value, on_screen_text: $('.ost', el).value, dialogue: $$('.dline', el).map((l) => ({ speaker: $('select', l).value, text: $('input', l).value.trim() })).filter((d) => d.text) }));
$('#btnAddScene').onclick = () => { $('#scenes').insertAdjacentHTML('beforeend', sceneCard({ title: 'Adegan baru', beat_label: 'konflik', place: 'meja', shot: 'medium', mood: 'senyum', duration: 4, visual: '', dialogue: [{ speaker: 'bima', text: '' }], on_screen_text: '' }, $$('#scenes .scene').length)); bindScenes(); updateTotal(); };
async function saveStoryboard() { const r = await api(P('/storyboard'), { method: 'PUT', body: JSON.stringify({ scenes: readScenes() }) }); D.storyboard_full = r.storyboard; fillStoryboard(); return r.storyboard; }
$('#btnSaveStoryboard').onclick = async () => { try { const sb = await saveStoryboard(); toast(`Storyboard v${sb.version} disimpan`); } catch (e) { toast(e.message, 5000); } };
$('#btnStoryboardAgain').onclick = () => $('#btnStoryboard').onclick();
$('#btnGenerate').onclick = async () => {
  try {
    await saveStoryboard(); const existing = D.videos_full.find((v) => v.source === 'generated');
    const body = {}; if (existing?.ep && (await confirmDlg('Timpa video sebelumnya?', `Episode ${existing.ep} hasil generate sebelumnya akan dirender ulang dari storyboard ini. Batal = buat episode baru.`))) body.ep = existing.ep;
    $('#pVideo').scrollIntoView({ behavior: 'smooth' }); await runJob('/generate', body);
  } catch (e) { toast(e.message, 6000); }
};

// ---------- 4. video ----------
function renderVideos() {
  const vids = D.videos_full || []; $('#videos').innerHTML = vids.length ? vids.map((v) => {
    const best = ['final', 'studio_mix', 'clean_mix', 'upload', 'silent', 'clean', 'import'].map((l) => v.versions.find((x) => x.label === l && x.exists)).find(Boolean);
    return `<div class="vcard"><div class="vt">${esc(v.title)} <span class="badge dim">${{ generated: 'generate', claude: 'Claude' }[v.source] || v.source}</span>${v.ep ? ` <span class="badge">${v.ep}</span>` : ''}</div>
      ${best ? `<video controls preload="metadata" src="${best.url}?v=${encodeURIComponent(best.updated_at || '')}"></video>` : '<div class="hint">belum ada berkas</div>'}
      <div class="vers">${v.versions.filter((x) => x.exists).map((x) => `<a class="btn small" href="${x.url}" download title="${esc(x.label_text)} · ${x.duration} dtk · ${(x.size / 1e6).toFixed(1)} MB"><i class="ic ic-down"></i>${esc(x.label_text)}</a>`).join('')}</div>
      <div class="row">${v.ep ? `<a class="btn small primary" href="/p/${PID}/edit#${v.ep}"><i class="ic ic-mix"></i>Edit suara &amp; subtitle</a>` : ''}<button class="small danger" data-vdel="${v.id}"><i class="ic ic-trash"></i>Hapus catatan</button></div></div>`;
  }).join('') : '<div class="hint">Belum ada video. Generate dari storyboard, atau unggah MP4.</div>';
  $$('[data-vdel]').forEach((b) => (b.onclick = async () => { if (!(await confirmDlg('Hapus video dari daftar?', 'Berkas unggahan ikut dihapus; episode di editor tidak dihapus.'))) return; await api(P(`/videos/${b.dataset.vdel}`), { method: 'DELETE' }); load(true); }));
}
const drop = $('#drop'); drop.onclick = () => $('#fileUp').click();
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); }; drop.ondragleave = () => drop.classList.remove('on');
drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); };
$('#fileUp').onchange = () => { if ($('#fileUp').files[0]) upload($('#fileUp').files[0]); $('#fileUp').value = ''; };
async function upload(file) {
  const fd = new FormData(); fd.append('file', file); fd.append('title', file.name.replace(/\.[^.]+$/, '')); fd.append('edit', '1');
  const txt = $('#dropText'); const was = txt.innerHTML; txt.textContent = `mengunggah ${file.name} …`;
  try { const r = await api(P('/videos/upload'), { method: 'POST', body: fd }); toast(`Video diterima (${r.duration} dtk) — menyiapkan episode ${r.ep}`); if (r.job) await watchJob(r.job); else await load(true); }
  catch (e) { toast('Gagal unggah: ' + e.message, 6000); }
  txt.innerHTML = was;
}

// ---------- 6. publish ----------
async function renderPublish() {
  const st = await api('/api/youtube/status'); const box = $('#ytStatus');
  if (!st.configured) box.innerHTML = `<span class="warn">YouTube belum dikonfigurasi di server</span> <span class="hint">— ${esc(st.note)}. Lihat README (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).</span>`;
  else if (st.account) box.innerHTML = `<span class="badge rec">terhubung</span> <b>${esc(st.account.channel_title || st.account.channel_id)}</b> <span class="hint">sejak ${fmtDate(st.account.connected_at)}</span> <button id="btnYtOff" class="small">putuskan</button>`;
  else box.innerHTML = `<span class="hint">Belum ada akun YouTube terhubung.</span> <button id="btnYtOn" class="primary"><i class="ic ic-link"></i>Hubungkan akun YouTube</button>`;
  $('#btnYtOn') && ($('#btnYtOn').onclick = async () => { const r = await api('/api/youtube/connect'); if (r.url) location.href = r.url; else renderPublish(); });
  $('#btnYtOff') && ($('#btnYtOff').onclick = async () => { await api('/api/youtube/disconnect', { method: 'POST' }); renderPublish(); });
  const vers = (D.videos_full || []).flatMap((v) => v.versions.filter((x) => x.exists && x.label !== 'silent' && x.label !== 'clean').map((x) => ({ ...x, vt: v.title })));
  const prefer = vers.find((x) => x.label === 'final') || vers[0];
  $('#pubVersion').innerHTML = vers.map((x) => `<option value="${x.id}" ${x === prefer ? 'selected' : ''}>${esc(x.vt)} — ${esc(x.label_text)} (${x.duration} dtk)</option>`).join('') || '<option value="">(belum ada video)</option>';
  if (!$('#pubTitle').value) $('#pubTitle').value = (D.storyline_full?.title || D.title) + ' | KOTAK TANYA';
  if (!$('#pubDesc').value) $('#pubDesc').value = D.storyline_full?.summary || D.idea || '';
  $('#pubKids').checked = !!(D.settings || {}).made_for_kids;
  $('#pubs').innerHTML = (D.publications || []).map((p) => `<div class="pub"><span><b>${esc(p.title)}</b> <span class="hint">${esc(p.privacy)} · ${fmtDate(p.created_at)}${p.publish_at ? ' · tayang ' + fmtDate(p.publish_at) : ''}</span></span><span><span class="st ${p.status}">${{ queued: 'antre', uploading: 'mengunggah', done: 'terbit', scheduled: 'terjadwal', failed: 'gagal' }[p.status] || p.status}</span> ${p.url ? `<a href="${p.url}" target="_blank" rel="noreferrer">${esc(p.url)}</a>` : ''} ${p.status === 'failed' ? `<span class="warn">${esc(p.error || '')}</span> <button class="small" data-retry="${p.id}">ulangi</button>` : ''} <button class="small icon danger" data-pdel="${p.id}" aria-label="Hapus catatan publikasi"><i class="ic ic-x"></i></button></span></div>`).join('') || '<div class="hint">Belum ada publikasi.</div>';
  $$('[data-retry]').forEach((b) => (b.onclick = async () => { const r = await api(P(`/publications/${b.dataset.retry}/retry`), { method: 'POST' }); watchJob(r.job); }));
  $$('[data-pdel]').forEach((b) => (b.onclick = async () => { await api(P(`/publications/${b.dataset.pdel}`), { method: 'DELETE' }); load(true); }));
}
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
