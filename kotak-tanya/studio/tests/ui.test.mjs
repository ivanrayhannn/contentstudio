// Uji UI KOTAK TANYA Studio (Playwright, headless). Dijalankan lewat studio/tests/run.sh terhadap salinan proyek.
// Mengecek: muat episode, pemilih episode, waveform, pilih baris, undo/redo, geser blok, seret ujung blok (stretch),
// batas kata manual di waveform, pratinjau mulut, provider TTS, override per baris, rekaman batch, tambah/hapus baris, simpan, SRT, mix.
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path';
const BASE = process.env.STUDIO_URL || 'http://127.0.0.1:5173'; const TMP = process.env.KT_TMP || '';
const PID = process.env.STUDIO_PID; const SID = process.env.STUDIO_SID;  // proyek uji + cookie sesi (dibuat run.sh)
// fetch dari Node: bawa cookie sesi dan arahkan /api/... editor ke /api/p/<pid>/...
const scope = (u) => (/^\/api\/(p|auth|projects|jobs|ai|youtube)\b/.test(u) ? u : u.replace(/^\/api\//, `/api/p/${PID}/`));
const fetch = (u, opt = {}) => globalThis.fetch(u.startsWith(BASE) ? BASE + scope(u.slice(BASE.length)) : u, { ...opt, headers: { cookie: `kt_sid=${SID}`, ...(opt.headers || {}) } });
const results = []; let fails = 0; let lastCheck = '';
const check = (name, ok, extra = '') => { lastCheck = name; results.push(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } }); await ctx.addCookies([{ name: 'kt_sid', value: SID, url: BASE }]); const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errs.push('CONSOLE ' + m.text()); });  // 400 yang disengaja (uji negatif) diabaikan
p.on('dialog', (d) => d.accept());
p.on('response', (r) => { if (r.status() === 404) errs.push(`404 ${r.url().replace(BASE, '')} (setelah: ${lastCheck})`); });
const S = () => p.evaluate(() => { const s = window.__studio.S; return { ep: s.ep, sel: s.sel, dirty: s.dirty, vo: s.tl.vo.map((v) => ({ id: v.id, t: v.t, dur: v.dur, text: v.text, words: v.words, stretch: v.stretch || null, src: v.src || null, voice: v.voice || null })), sfx: s.tl.sfx.length, canUndo: window.__studio.H.canUndo, canRedo: window.__studio.H.canRedo }; });
const line = async (id) => (await S()).vo.find((v) => v.id === id);
const box = async (sel) => { for (let i = 0; i < 50; i++) { const r = await p.locator(sel).boundingBox(); if (r) return r; await p.waitForTimeout(100); } throw new Error('tidak terlihat: ' + sel); };   // blok bisa sedang digambar ulang
const drag = async (x0, y0, x1, y1, steps = 12) => { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= steps; i++) await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await p.mouse.up(); };
const settle = (ms = 250) => p.waitForTimeout(ms);

try {
  // 1. muat
  await p.goto(`${BASE}/p/${PID}/edit`); await p.waitForFunction(() => window.__studio?.S?.tl, null, { timeout: 20000 });
  await p.waitForFunction(() => [...document.querySelectorAll('#laneVo .vo')].length && window.__studio.AU.get(window.__studio.S.tl.vo[0].id), null, { timeout: 20000 }); await settle(400);
  let s = await S(); check('episode ep01 termuat dengan 8 baris', s.ep === 'ep01' && s.vo.length === 8);
  check('blok timeline punya waveform (canvas tergambar)', await p.evaluate(() => [...document.querySelectorAll('#laneVo .vo canvas')].every((c) => c.width > 1 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x))));
  check('tiga wajah pratinjau mulut', (await p.locator('#faces .face').count()) === 3);

  // 2. pemilih episode
  await p.click('#epBtn'); check('menu episode terbuka dan berisi ep01', await p.locator('#epMenu.open .ep-item').count() >= 1 && (await p.locator('#epMenu .ep-item b').first().textContent()).includes('Es Krim'));
  check('tombol episode menampilkan nomor & judul', (await p.locator('#epBtn').textContent()).includes('EP 01'));
  await p.keyboard.press('Escape'); check('Esc menutup menu episode', !(await p.locator('#epMenu').evaluate((el) => el.classList.contains('open'))));

  // 3. pilih baris lewat tabel
  await p.click('#tblLines tbody tr:nth-child(3)'); await settle();
  s = await S(); check('klik tabel memilih baris 03', s.sel === '03_bima_hantu' && (await p.locator('#edForm').isVisible()));
  check('waveform baris terpilih tergambar', await p.evaluate(() => { const c = document.querySelector('#edWave'); return c.width > 10 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x); }));
  check('playhead pindah ke awal baris', Math.abs(await p.evaluate(() => document.querySelector('#video').currentTime) - 6.2) < 0.05);

  // 4. ketik teks → undo → redo
  await p.fill('#edText', 'Pasti HANTU ES yang makan!'); await settle(100);
  check('mengetik mengubah teks & dirty', (await line('03_bima_hantu')).text === 'Pasti HANTU ES yang makan!' && (await S()).dirty);
  await p.keyboard.press('Control+z'); await settle(); check('Ctrl+Z mengembalikan teks', (await line('03_bima_hantu')).text.startsWith('Pasti HANTU ES yang makan, kalau'));
  await p.keyboard.press('Control+Shift+z'); await settle(); check('Ctrl+Shift+Z mengulang perubahan', (await line('03_bima_hantu')).text === 'Pasti HANTU ES yang makan!');
  await p.click('#btnUndo'); await settle(); check('tombol ↶ berfungsi', (await line('03_bima_hantu')).text.startsWith('Pasti HANTU ES yang makan, kalau'));

  // 5. geser blok (pindah waktu mulai)
  let bb = await box('#laneVo .vo[data-id="05_luna_coba"]'); const laneBB = await box('#laneVo'); const pxPerSec = laneBB.width / 30;
  await drag(bb.x + bb.width / 2, bb.y + bb.height / 2, bb.x + bb.width / 2 + pxPerSec * 2, bb.y + bb.height / 2); await settle();
  let l5 = await line('05_luna_coba'); check('seret blok menggeser mulai ±2 s (snap 0,05)', Math.abs(l5.t - 13.25) < 0.1, `t=${l5.t}`);
  await p.keyboard.press('Control+z'); await settle(); check('undo geser blok', Math.abs((await line('05_luna_coba')).t - 11.25) < 0.001);

  // 6. seret ujung kanan blok → stretch audio
  const before = await line('03_bima_hantu'); bb = await box('#laneVo .vo[data-id="03_bima_hantu"]');
  await drag(bb.x + bb.width - 3, bb.y + bb.height / 2, bb.x + bb.width - 3 - pxPerSec * 0.8, bb.y + bb.height / 2); await p.waitForFunction(() => !window.__studio.S.busy, null, { timeout: 20000 }); await settle(400);
  let l3 = await line('03_bima_hantu'); check('seret ujung kanan memendekkan durasi (tempo > 1)', l3.dur < before.dur - 0.5 && l3.stretch > 1.2, `dur ${before.dur}→${l3.dur}, ×${l3.stretch}`);
  check('file audio ikut berubah (analisis dimuat ulang)', Math.abs(await p.evaluate(() => window.__studio.AU.get('03_bima_hantu').dur) - l3.dur) < 0.05);
  await p.keyboard.press('Control+z'); await p.waitForFunction((d) => Math.abs(window.__studio.S.tl.vo.find((v) => v.id === '03_bima_hantu').dur - d) < 0.02, before.dur, { timeout: 20000 }); await settle(200);
  l3 = await line('03_bima_hantu'); check('undo stretch memulihkan durasi & file', Math.abs(l3.dur - before.dur) < 0.02 && !l3.stretch, `dur=${l3.dur}`);
  if (TMP) check('salinan asli tersimpan untuk stretch ulang', fs.existsSync(path.join(TMP, '.studio', 'uploads', 'originals', '03_bima_hantu.wav')));
  // seret ujung kiri: akhir tetap
  bb = await box('#laneVo .vo[data-id="03_bima_hantu"]'); const end0 = before.t + before.dur;
  await drag(bb.x + 3, bb.y + bb.height / 2, bb.x + 3 + pxPerSec * 0.6, bb.y + bb.height / 2); await p.waitForFunction(() => !window.__studio.S.busy, null, { timeout: 20000 }); await settle(300);
  l3 = await line('03_bima_hantu'); check('seret ujung kiri: mulai maju, akhir tetap', l3.t > before.t + 0.3 && Math.abs(l3.t + l3.dur - end0) < 0.08, `t=${l3.t} dur=${l3.dur} end=${(l3.t + l3.dur).toFixed(2)} vs ${end0.toFixed(2)}`);
  await p.click('#btnUnstretch'); await p.waitForFunction((d) => Math.abs(window.__studio.S.tl.vo.find((v) => v.id === '03_bima_hantu').dur - d) < 0.02, before.dur, { timeout: 20000 });
  await p.keyboard.press('Control+z'); await settle(); await p.keyboard.press('Control+z'); await p.waitForFunction((t) => Math.abs(window.__studio.S.tl.vo.find((v) => v.id === '03_bima_hantu').t - t) < 0.001, before.t, { timeout: 20000 }); await settle(300);
  l3 = await line('03_bima_hantu'); check('kembalikan + undo ×2 → keadaan semula', Math.abs(l3.t - before.t) < 0.001 && Math.abs(l3.dur - before.dur) < 0.02 && !l3.stretch);

  // 7. waktu kata manual lewat waveform
  await p.click('#tblLines tbody tr:nth-child(3)'); await settle();
  await p.dblclick('#edWave', { position: { x: 30, y: 30 } }); await settle();
  l3 = await line('03_bima_hantu'); check('klik ganda waveform → mode manual (words terisi)', Array.isArray(l3.words) && l3.words.length > 3 && (await p.isChecked('#edWordsManual')));
  const wb = await box('#edWave'); const w1 = l3.words[1]; const bx = wb.x + (w1.s / l3.dur) * wb.width;
  await drag(bx, wb.y + 40, bx + 25, wb.y + 40, 6); await settle();
  const l3b = await line('03_bima_hantu'); check('seret batas kata menggeser kata 1 & 2', l3b.words[1].s > w1.s + 0.05 && l3b.words[0].e === l3b.words[1].s, `${w1.s}→${l3b.words[1].s}`);
  await p.keyboard.press('Control+z'); await settle(); check('undo batas kata', Math.abs((await line('03_bima_hantu')).words[1].s - w1.s) < 0.001);
  await p.keyboard.press('Control+z'); await settle(); check('undo mode manual → otomatis', !(await line('03_bima_hantu')).words);

  // 8. pratinjau mulut mengikuti level audio
  await p.evaluate(() => { document.querySelector('#video').currentTime = 6.2 + 4 / 30; }); await p.waitForTimeout(300);
  const talking = await p.evaluate(() => [...document.querySelectorAll('#faces .face')].map((f) => [f.dataset.id, f.classList.contains('talking'), f.querySelector('em').textContent]));
  check('pada 6,33 s mulut Bima terbuka, yang lain tutup', eq(talking, [['bima', true, 'buka'], ['luna', false, 'tutup'], ['pakblok', false, 'tutup']]), JSON.stringify(talking));
  await p.selectOption('#faceExpr', 'kaget'); await settle(100); check('ekspresi pratinjau bisa diganti', (await p.locator('#faces .face').first().getAttribute('data-key')).startsWith('kaget'));

  // 9. profil suara: provider per pembicara
  await p.click('.tabs nav button[data-tab="voices"]'); await settle();
  check('5 profil pembicara (Bima, Luna, Pak Blok, Kwek-jingle, Narator) dengan pemilih mesin', (await p.locator('#voices .vp').count()) === 5 && (await p.locator('#voices .vp .prov-sel').count()) === 5);
  check('pilihan mesin menandai yang belum tersedia (espeak tersedia)', (await p.locator('.vp[data-k="luna"] .prov-sel option').count()) === 4 && (await p.locator('.vp[data-k="luna"] .prov-sel option[value=espeak]:not(.off)').count()) === 1);
  await p.selectOption('.vp[data-k="luna"] .prov-sel', 'edge'); await settle();
  check('ganti mesin Luna → Edge memunculkan pilihan suara id-ID', (await p.locator('.vp[data-k="luna"] [data-prov="edge"][data-f="voice"] option').count()) >= 2 && (await p.locator('.vp[data-k="luna"] [data-prov="edge"][data-f="voice"]').inputValue()).startsWith('id-ID'));
  await p.selectOption('.vp[data-k="pakblok"] .prov-sel', 'recording'); await settle();
  check('mesin "rekaman" menampilkan catatan tanpa parameter', (await p.locator('.vp[data-k="pakblok"] .prov-note').count()) === 1);
  await p.selectOption('.vp[data-k="pakblok"] .prov-sel', 'elevenlabs'); await settle();
  check('ElevenLabs tanpa kunci → peringatan + kotak kunci API', (await p.locator('.vp[data-k="pakblok"] .prov-warn').count()) === 1 && (await p.locator('#elKey').count()) === 1);
  await p.fill('#elKey', 'uji-kunci-bukan-asli'); await p.click('#btnSaveKey'); await settle(800);
  check('kunci tersimpan (status ●) tanpa dikirim balik', (await p.locator('.keystate').textContent()).includes('tersimpan') && !(await p.content()).includes('uji-kunci-bukan-asli'));
  check('kunci tersimpan per user di DB (bukan file di repo)', !fs.existsSync(path.join(TMP, '.secrets.json')) && (await (await fetch(BASE + '/api/tts/providers?voices=0')).json()).elevenlabs?.key_set === true);
  await p.click('#btnDelKey'); await settle(800); check('kunci bisa dihapus', (await p.locator('.keystate').textContent()).includes('belum'));
  await p.selectOption('.vp[data-k="pakblok"] .prov-sel', 'espeak'); await p.selectOption('.vp[data-k="luna"] .prov-sel', 'espeak'); await settle();
  await p.click('#btnSaveVoices'); await settle(500);
  const vj = await (await fetch(BASE + '/api/voices')).json(); check('simpan profil → voices.json bentuk baru (provider + per-provider)', vj.luna.provider === 'espeak' && vj.luna.espeak.voice === 'id+f2' && vj.luna.edge.voice.startsWith('id-ID'));
  const ex = await p.evaluate(async () => { const r = await fetch(`/api/p/${window.STUDIO_PID}/tts/preview`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Satu kotak, satu tanya.', profile: { provider: 'espeak', espeak: { voice: 'id+f2', pitch: 55, speed: 175 } } }) }); return r.json(); });
  check('Coba TTS espeak lewat adaptor menghasilkan audio', ex.provider === 'espeak' && ex.dur > 0.5, JSON.stringify(ex));
  const exRec = await p.evaluate(async () => { const r = await fetch(`/api/p/${window.STUDIO_PID}/tts/preview`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x', profile: { provider: 'recording' } }) }); return [r.status, await r.json()]; });
  check('provider rekaman menolak sintesis dengan pesan jelas (400)', exRec[0] === 400 && /rekaman/i.test(exRec[1].error));

  // 10. override suara per baris
  await p.click('.tabs nav button[data-tab="lines"]'); await p.click('#tblLines tbody tr:nth-child(4)'); await settle();
  await p.check('#edVoiceOn'); await settle(); check('override aktif → form mesin per baris', !(await p.locator('#edVoiceBox').evaluate((el) => el.classList.contains('off'))) && (await line('04_pakblok_hint')).voice?.provider === 'espeak');
  await p.selectOption('#edVoiceBox .prov-sel', 'edge'); await settle();
  check('override bisa pakai mesin lain (Edge) & badge di tabel', (await line('04_pakblok_hint')).voice?.provider === 'edge' && (await p.locator('#tblLines tr[data-id="04_pakblok_hint"] .badge.ov').textContent()).includes('Edge'));
  await p.uncheck('#edVoiceOn'); await settle(); check('override dimatikan', !(await line('04_pakblok_hint')).voice);

  // 11. rekaman batch
  await p.click('.tabs nav button[data-tab="batch"]'); await settle();
  check('naskah .txt/.csv tersedia', (await p.getAttribute('#lnkScriptTxt', 'href')) === `/api/p/${PID}/ep/ep01/script.txt` && (await (await fetch(BASE + '/api/ep/ep01/script.csv')).text()).includes('05_luna_coba.wav'));
  if (TMP) {
    const src = path.join(TMP, 'audio', 'vo', '02_jingle.wav'); const rec = path.join(TMP, '05.wav'); fs.copyFileSync(src, rec);
    await p.setInputFiles('#batchFiles', rec); if (await p.evaluate(() => window.__studio.S.dirty)) await p.click('#dlgConfirm button[value=ok]'); await p.waitForFunction(() => document.querySelector('#batchResult')?.textContent.includes('dipasang'), null, { timeout: 30000 });
    await p.waitForFunction(() => window.__studio.S.tl.vo.find((v) => v.id === '05_luna_coba')?.src === 'recording' && document.querySelector('#laneVo .vo[data-id="05_luna_coba"].rec'), null, { timeout: 15000 }).catch(() => {}); await settle(300);
    const br = await p.locator('#batchResult').textContent(); check('unggah "05.wav" dikenali sebagai 05_luna_coba', br.includes('05_luna_coba') && (await line('05_luna_coba')).src === 'recording', br.trim().slice(0, 160) + ' | src=' + (await line('05_luna_coba')).src);
    check('blok rekaman ditandai di timeline', await p.locator('#laneVo .vo[data-id="05_luna_coba"].rec').count() === 1);
  }

  // 12. tambah baris, hapus (Del), undo, simpan
  await p.click('.tabs nav button[data-tab="lines"]'); await p.fill('#newText', 'Baris uji otomatis'); await p.fill('#newT', '27.5'); await p.click('#btnAddLine'); await p.waitForFunction(() => window.__studio.S.tl.vo.length === 9, null, { timeout: 20000 }); await settle(300);
  s = await S(); const added = s.vo.find((v) => v.text === 'Baris uji otomatis'); check('tambah baris → 9 baris, TTS dibuat, terpilih', !!added && s.sel === added.id && added.dur > 0.3 && added.src === 'tts:espeak');
  await p.keyboard.press('Delete'); await settle(); check('Del menghapus baris terpilih', (await S()).vo.length === 8);
  await p.keyboard.press('Control+z'); await settle(); check('undo hapus baris', (await S()).vo.length === 9);
  await p.keyboard.press('Control+s'); await settle(600); s = await S(); check('Ctrl+S menyimpan (dirty hilang)', !s.dirty);
  const saved = await (await fetch(BASE + '/api/ep/ep01')).json(); check('timeline.json berisi baris baru tanpa field sementara', saved.timeline.vo.length === 9 && saved.timeline.vo.every((v) => !('stretch' in v) && !('voice' in v)) && saved.timeline.vo.some((v) => v.src === 'recording' || !TMP));
  const srt = await (await fetch(BASE + '/api/ep/ep01/srt')).text(); check('SRT berisi baris uji', srt.includes('Baris uji otomatis') && srt.includes('-->'));

  // 13. mix (hanya bila render diam tersedia)
  const hasSilent = (await (await fetch(BASE + '/api/episodes')).json())[0].has.silent;
  if (hasSilent) { await p.click('[popovertarget=mMore]'); await p.click('#btnMix'); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('Mix selesai') || document.querySelector('#toast').textContent.includes('gagal'), null, { timeout: 120000 }); check('pasang audio ke video berhasil → video studio_mix', (await p.locator('#toast').textContent()).includes('Mix selesai') && (await p.locator('#srcSel option').allTextContents()).some((t) => t.includes('Video dengan audio'))); }
  else results.push('⏭ Mix dilewati (belum ada ep01_silent.mp4)');

  // 14. kelola episode: ekspor → impor (nomor baru) → episode baru → hapus → keadaan kosong → impor kembali
  if (TMP) {
    const nLines = (await S()).vo.length;  // ep01 kini 9 baris (ada baris uji)
    const zipBuf = Buffer.from(await (await fetch(BASE + '/api/episodes/ep01/export')).arrayBuffer()); const zipPath = path.join(TMP, 'paket-ep01.zip'); fs.writeFileSync(zipPath, zipBuf);
    check('ekspor ep01 menghasilkan zip dengan manifest + VO + pustaka', zipBuf.length > 100000 && zipBuf.subarray(0, 2).toString() === 'PK');
    await p.evaluate(() => window.__studio.manage.openImport()); await p.setInputFiles('#impZip', zipPath);
    await p.waitForFunction(() => !document.querySelector('#impStep2').hidden, null, { timeout: 60000 }); await settle(200);
    check('pratinjau impor: ep01 terdeteksi, sudah ada → nomor baru 2', (await p.locator('#impEpisodes tbody tr').count()) === 1 && (await p.locator('#impEpisodes .badge.warn').textContent()).includes('sudah ada') && (await p.inputValue('[data-target="0"]')) === '2');
    check('pustaka bersama terdeteksi sama (tidak dicentang)', (await p.locator('[data-shared]').count()) >= 5 && (await p.locator('[data-shared]:not([disabled])').count()) === 0);
    await p.click('#impGo'); await p.waitForFunction(() => !document.querySelector('#impStep3').hidden, null, { timeout: 60000 }); await settle(300);
    const res = await p.locator('#impResult').textContent(); check('impor selesai sebagai ep02 dengan semua VO', res.includes('ep02') && res.includes(`${nLines} VO`), res.slice(0, 160));
    await p.click('#impOpen'); await p.waitForFunction(() => window.__studio.S.ep === 'ep02', null, { timeout: 20000 }); await settle(600);
    s = await S(); check('ep02 terbuka: semua baris, id VO berawalan ep02_, audio ada', s.vo.length === nLines && s.vo.every((v) => v.id.startsWith('ep02_') && v.dur > 0.3), JSON.stringify(s.vo.map((v) => [v.id, v.dur])));
    check('index.html ep02 merujuk /ep02/', fs.readFileSync(path.join(TMP, 'ep02', 'index.html'), 'utf8').includes("'/ep02/scene.js'"));
    await p.click('#epBtn'); check('menu memuat 2 episode + tombol impor/baru/ekspor/hapus', (await p.locator('#epMenu .ep-item').count()) === 2 && (await p.locator('#epMenu [data-act="import"]').count()) === 1 && (await p.locator('#epMenu a[download]').count()) === 2 && (await p.locator('#epMenu [data-del]').count()) === 2);
    await p.keyboard.press('Escape');
    await p.evaluate(() => window.__studio.manage.openNew(window.__studio.picker.list)); await settle(300);
    check('dialog episode baru: nomor bebas berikutnya 3, template ep02 terpilih', (await p.inputValue('#newNum')) === '3' && (await p.inputValue('#newTemplate')) === 'ep02');
    await p.fill('#newTitle', 'Episode Uji Baru'); await p.click('#newGo'); await p.waitForFunction(() => window.__studio.S.ep === 'ep03', null, { timeout: 20000 }); await settle(300);
    check('ep03 dibuat dari template: timeline kosong, scene.js & index.html disalin dengan rujukan ep03', (await S()).vo.length === 0 && fs.existsSync(path.join(TMP, 'ep03', 'scene.js')) && fs.readFileSync(path.join(TMP, 'ep03', 'index.html'), 'utf8').includes('/ep03/') && (await p.locator('#epBtn').textContent()).includes('Episode Uji Baru'));
    await p.click('#epBtn'); await p.click('#epMenu [data-del="ep03"]'); await p.click('#dlgConfirm button[value=ok]'); await p.waitForFunction(() => window.__studio.picker.list.length === 2 && window.__studio.S.ep !== 'ep03' && window.__studio.S.tl, null, { timeout: 20000 }); await settle(300);
    check('hapus ep03 → kembali ke episode lain, folder terhapus', !fs.existsSync(path.join(TMP, 'ep03')) && ['ep01', 'ep02'].includes((await S()).ep));
    for (const ep of ['ep02', 'ep01']) { await p.evaluate((e) => { window.__studio.manage.remove(e, ''); }, ep); await p.click('#dlgConfirm button[value=ok]'); await p.waitForFunction((n) => window.__studio.picker.list.length === n, ep === 'ep02' ? 1 : 0, { timeout: 20000 }); }
    await settle(400); check('tanpa episode → tampilan awal (impor / episode baru)', (await p.locator('#emptyState').isVisible()) && (await p.locator('#epBtn').textContent()).includes('Belum ada'));
    await p.click('#emptyImport'); await p.setInputFiles('#impZip', zipPath); await p.waitForFunction(() => !document.querySelector('#impStep2').hidden, null, { timeout: 60000 }); await settle(200);
    check('impor ulang ke proyek kosong: status baru (tanpa konflik)', (await p.locator('#impEpisodes .badge.good').count()) === 1);
    await p.click('#impGo'); await p.waitForFunction(() => !document.querySelector('#impStep3').hidden, null, { timeout: 60000 }); await p.click('#impOpen');
    await p.waitForFunction((n) => window.__studio.S.ep === 'ep01' && window.__studio.S.tl?.vo.length === n, nLines, { timeout: 20000 }); await settle(500);
    s = await S(); check('ep01 kembali dari paket dengan id VO asli', s.vo[0].id === '01_bima_kenapa' && !(await p.locator('#emptyState').isVisible()), JSON.stringify([s.ep, s.vo.map((v) => v.id), await p.locator('#emptyState').isVisible()]));
  }

  await p.click('#tblLines tbody tr:nth-child(3)'); await p.evaluate(() => { document.querySelector('#video').currentTime = 6.5; window.scrollTo(0, 0); }); await settle(400);
  await p.screenshot({ path: path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'screenshot.png') });
  check('tidak ada error JS di konsol', errs.length === 0, errs.join(' | '));
} catch (e) { check('uji berjalan sampai akhir', false, e.stack || String(e)); }
await b.close();
console.log(results.join('\n')); console.log(`\n${results.length - fails} lulus, ${fails} gagal`);
process.exit(fails ? 1 : 0);
