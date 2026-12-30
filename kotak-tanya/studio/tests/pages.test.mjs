// Uji halaman baru (Playwright): login/daftar, daftar proyek, halaman proyek (ide → storyline → storyboard, unggah, publish tiruan).
// Tidak merender video (lama); generate diuji di tests/backend_test.py (FULL=1).
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path';
const BASE = process.env.STUDIO_URL || 'http://127.0.0.1:5173'; const TMP = process.env.KT_TMP || '';
const results = []; let fails = 0; let last = '';
const check = (name, ok, extra = '') => { last = name; results.push(`${ok ? '✅' : '❌'} ${name}${extra && !ok ? ' — ' + extra : ''}`); if (!ok) fails++; };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }); const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERROR ' + (e.stack || e.message))); p.on('console', (m) => { if (m.type() === 'error' && !/status of (400|401|403|404|409)/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
p.on('response', (r) => { if (r.status() === 404) errs.push(`404 ${r.url().replace(BASE, '')} (setelah: ${last})`); });
const settle = (ms = 300) => p.waitForTimeout(ms);
const email = `uji${Date.now()}@contoh.id`;
try {
  // login / daftar
  await p.goto(BASE + '/'); await p.waitForURL(/\/login/); check('tanpa sesi → dialihkan ke /login', p.url().includes('/login?next='));
  check('mode Masuk tidak menampilkan kolom Nama', await p.locator('#rowName').isHidden());
  await p.goto(BASE + '/login?next=' + encodeURIComponent('//evil.example/x'));
  await p.click('#tabRegister'); await p.fill('#name', 'Penguji'); await p.fill('#email', email); await p.fill('#password', 'pendek'); await p.click('#btnGo'); await settle(500);
  check('password pendek ditolak (validasi browser, tetap di /login)', p.url().includes('/login') && !(await p.evaluate(() => document.querySelector('#password').validity.valid)));
  await p.fill('#password', 'rahasia123'); await p.click('#btnGo'); await p.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 10000 }); check('?next= ke situs lain tidak keluar dari studio', new URL(p.url()).origin === BASE, p.url()); await p.goto(BASE + '/'); await p.waitForSelector('#emptyHome:not([hidden]), .card', { timeout: 10000 });
  check('daftar → masuk daftar proyek (kosong)', (await p.locator('#emptyHome').isVisible()) && (await p.locator('#userMenu .who').textContent()) === 'Penguji');
  // proyek baru
  await p.click('#emptyNew'); await p.fill('#newTitle', 'Kenapa Langit Biru?'); await p.fill('#newIdea', 'Kwek bertanya kenapa langit biru padahal udara tidak berwarna. Bima menebak karena pantulan laut; Luna membuktikan dengan senter dan segelas air susu.');
  await p.selectOption('#newTone', 'Kocak'); await p.selectOption('#newDur', '15'); await p.click('#newGo'); await p.waitForURL(/\/p\/p_/, { timeout: 10000 }); await p.waitForSelector('#stepper a.cur');
  const pid = new URL(p.url()).pathname.split('/p/')[1]; check('proyek dibuat → halaman proyek, tahap Ide aktif', (await p.locator('#stepper a.cur').textContent()).includes('Ide') && (await p.inputValue('#fIdea')).startsWith('Kwek'));
  check('panel storyline & storyboard belum tampil', await p.locator('#pStoryline').isHidden() && await p.locator('#pStoryboard').isHidden());
  // storyline
  await p.click('#btnStoryline'); await p.waitForSelector('#pStoryline:not([hidden]) .beat', { timeout: 30000 }); await settle(400);
  check('storyline tersusun: babak hook…penutup, panel job tersembunyi lagi', (await p.locator('#beats .beat').count()) >= 3 && (await p.locator('#beats .beat .bl').first().inputValue()) === 'hook' && (await p.locator('#beats .beat .bl').last().inputValue()) === 'penutup' && await p.locator('#jobBox').isHidden(), JSON.stringify([await p.locator('#beats .beat').count(), await p.locator('#beats .beat .bl').first().inputValue(), await p.locator('#jobBox').isHidden()]));
  check('stepper maju ke Storyline', (await p.locator('#stepper a.cur').textContent()).includes('Storyline'));
  await p.fill('#beats .beat:nth-child(1) .bc', 'Kwek berkedip panik: LANGIT BIRU, TAPI UDARA BENING?!'); await p.click('#btnSaveStoryline'); await settle(600);
  check('sunting babak → versi 2 tersimpan', (await p.locator('#slVer').textContent()).startsWith('v2') && (await p.inputValue('#beats .beat:nth-child(1) .bc')).startsWith('Kwek berkedip'));
  // storyboard
  await p.click('#btnStoryboard'); await p.waitForSelector('#pStoryboard:not([hidden]) .scene', { timeout: 30000 }); await settle(400);
  const nsc = await p.locator('#scenes .scene').count(); check('storyboard tersusun: ≥3 adegan dengan dialog, total durasi tampil', nsc >= 3 && (await p.locator('#scenes .dline').count()) >= nsc && (await p.locator('#sbTotal').textContent()).includes('target 15'));
  await p.click('#scenes .scene:nth-child(1) .addl'); await p.selectOption('#scenes .scene:nth-child(1) .dline:last-child select', 'narator'); await p.fill('#scenes .scene:nth-child(1) .dline:last-child .lt', 'Siang itu langit sangat cerah.');
  await p.selectOption('#scenes .scene:nth-child(2) .place', 'halaman'); await p.click('#btnSaveStoryboard'); await settle(700);
  check('tambah dialog narator + ubah tempat → storyboard v2', (await p.locator('#sbVer').textContent()).startsWith('v2') && (await p.locator('#scenes .scene:nth-child(2) .place').inputValue()) === 'halaman' && (await p.locator('#scenes .scene:nth-child(1) .dline select').last().inputValue()) === 'narator');
  check('tombol Claude hanya untuk admin', (await p.locator('#btnClaudeBoard').isVisible()) === (await p.locator('#userMenu a[href="/admin"]').count() === 1));
  check('tombol Buat video & editor tersedia', (await p.locator('#btnGenerate').isVisible()) && (await p.getAttribute('#lnkEditor', 'href')) === `/p/${pid}/edit`);
  // unggah MP4 (video pendek dibuat ffmpeg) → episode berlatar video
  const mp4 = path.join(TMP, 'uji-upload.mp4');
  if (!fs.existsSync(mp4)) { const { execSync } = await import('node:child_process'); execSync(`ffmpeg -y -loglevel error -f lavfi -i testsrc=size=360x640:rate=30 -f lavfi -i sine=frequency=440 -t 2 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "${mp4}"`); }
  await p.setInputFiles('#fileUp', mp4); await p.waitForSelector('#jobBox:not([hidden])', { timeout: 10000 }); await p.waitForFunction(() => document.querySelector('#jobBox').hidden && document.querySelectorAll('.vcard').length >= 1, null, { timeout: 90000 }); await settle(400);
  check('unggah MP4 → kartu video "Unggahan" dengan episode + tombol edit', (await p.locator('.vcard').count()) === 1 && (await p.locator('.vcard .badge').first().textContent()) === 'Unggahan' && (await p.locator('.vcard a[href*="/edit#ep01"]').count()) === 1);
  check('versi unggahan bisa diunduh; stepper di Video', (await p.locator('.vcard .vers a').count()) >= 1 && (await p.locator('#stepper a.cur').textContent()).includes('Video'));
  // editor terbuka untuk episode unggahan
  await p.click('.vcard a[href*="/edit#ep01"]'); await p.waitForFunction(() => window.__studio?.S?.tl, null, { timeout: 20000 }); await settle(500);
  check('editor memuat episode video (kind video, sumber tampil, link kembali ke proyek)', (await p.evaluate(() => window.__studio.S.info.kind)) === 'video' && (await p.locator('#srcSel option').count()) >= 1 && (await p.getAttribute('#lnkProject', 'href')) === `/p/${pid}`);
  await p.selectOption('#newSpeaker', 'narator'); await p.fill('#newText', 'Narasi tambahan di atas video unggahan.'); await p.fill('#newT', '0.5'); await p.click('#btnAddLine'); await p.waitForFunction(() => window.__studio.S.tl.vo.length === 1 && window.__studio.S.tl.vo[0].dur > 0.3, null, { timeout: 30000 }); await settle(300);
  check('tambah voice-over narator ke video unggahan (TTS) → baris berdurasi', (await p.evaluate(() => window.__studio.S.tl.vo[0].speaker)) === 'narator');
  await p.keyboard.press('Control+s'); await settle(600); check('simpan timeline episode video', !(await p.evaluate(() => window.__studio.S.dirty)));
  // langkah: satu panel tampil pada satu waktu, alamatnya ikut berubah
  await p.goto(`${BASE}/p/${pid}`); await p.waitForSelector('#stepper a[aria-current=step]'); const terlihat = () => p.evaluate(() => [...document.querySelectorAll('main > .panel')].filter((x) => !x.hidden).map((x) => x.id).join());
  const awal = (await p.waitForFunction(() => document.querySelector('main > .panel:not([hidden])'))) && await terlihat(); await p.click('#stepper a[href="#storyline"]'); const kedua = await terlihat();
  check('halaman proyek: satu langkah tampil, tab langkah memindahkannya', awal === 'pVideo' && kedua === 'pStoryline' && new URL(p.url()).hash === '#storyline', `${awal} → ${kedua}`);
  // publish (tiruan)
  await p.goto(`${BASE}/p/${pid}#publish`); await p.waitForSelector('#btnYtOn', { timeout: 10000 }); await p.click('#btnYtOn'); await p.waitForSelector('#btnYtOff', { timeout: 10000 });
  check('hubungkan YouTube (tiruan) → status terhubung', (await p.locator('#ytStatus b').textContent()).includes('Kanal'));
  check('pilihan versi berisi unggahan, judul terisi otomatis', (await p.locator('#pubVersion option').count()) >= 1 && (await p.inputValue('#pubTitle')).includes('KOTAK TANYA'));
  await p.fill('#pubTags', 'anak, sains'); await p.selectOption('#pubPrivacy', 'public'); await p.click('#btnPublish'); await p.waitForFunction(() => document.querySelector('.pub .st.done'), null, { timeout: 30000 }); await settle(300);
  check('publish → publikasi "terbit" dengan tautan youtu.be, proyek selesai', (await p.locator('.pub a').first().getAttribute('href')).startsWith('https://youtu.be/') && (await p.locator('#stepper a.cur').textContent()).includes('Publish'));
  // daftar proyek menampilkan kartu + logout
  await p.goto(BASE + '/'); await p.waitForSelector('.card'); check('daftar proyek: kartu proyek dengan tahap & hitungan video/terbit', (await p.locator('.card .now').textContent()) === 'Selesai' && (await p.locator('.card .sub').textContent()).includes('1 video') && (await p.locator('.card .sub').textContent()).includes('1 terbit'));
  await p.screenshot({ path: process.env.HOME_SHOT || path.join(TMP, 'screenshot-home.png') }).catch(() => {});
  // panel admin: user pertama di DB adalah admin. Bila DB sudah berisi akun lain (run.sh menanam akun demo), masuk sebagai admin itu.
  const A = process.env.ADMIN_EMAIL ? { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } : null;
  if (A) { await p.click('.avatar'); await p.click('#btnLogout'); await p.waitForURL(/\/login/); await p.fill('#email', A.email); await p.fill('#password', A.password); await p.click('#btnGo'); await p.waitForURL((u) => !u.pathname.includes('/login')); await p.waitForSelector('#userMenu .avatar'); }
  check('menu pengguna admin punya tautan Admin', (await p.locator('#userMenu a[href="/admin"]').count()) === 1);
  await p.goto(BASE + '/admin'); await p.waitForSelector('#tblUsers tbody tr'); await settle(300);
  // sambungan Claude: simpan → tombol di proyek → job berjalan → batalkan (STUDIO_CLAUDE=fake)
  await p.fill('#clUrl', 'https://api.anthropic.com/v1/claude_code/routines/trig_uji123/fire'); await p.fill('#clToken', 'tiruan-rahasia-routine-123'); await p.click('#formClaude button[type=submit]'); await p.waitForSelector('#clTry:not([hidden])');
  check('admin menyambungkan Claude: token dikosongkan lagi, prompt siap disalin', (await p.inputValue('#clToken')) === '' && (await p.locator('#clState').textContent()) === 'Tersambung' && (await p.inputValue('#clPrompt')).includes('PANDUAN.md'));
  const cpid = await p.evaluate(async () => (await (await fetch('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Uji Claude', idea: 'Kenapa balon bisa terbang tinggi ke langit?' }) })).json()).project.id);
  await p.goto(`${BASE}/p/${cpid}`); await p.click('#btnClaudeIdea'); await p.click('#dlgConfirm button[value=ok]'); await p.waitForSelector('#jobBox [data-act=cancel]');
  check('Buat video dengan Claude → job berjalan dengan tautan sesi', (await p.getAttribute('#jobBox a', 'href')) === 'https://claude.ai/code/session_uji');
  await p.reload(); await p.waitForSelector('#jobBox [data-act=cancel]'); await p.click('#jobBox [data-act=cancel]'); await p.waitForSelector('#dlgConfirm[open]'); await p.click('#dlgConfirm button[value=ok]'); await p.waitForSelector('#jobBox .job.canceled', { timeout: 10000 });
  check('halaman dibuka ulang tetap memantau; batalkan → status gagal dengan penjelasan', (await p.locator('#jobBox').textContent()).includes('Dibatalkan'));
  // menu Job: tautan + hitungan di header, jeda tidak tersedia untuk Claude, batal, hapus riwayat
  await p.locator('#jobBox a[href="/jobs"], #navJobs').first().waitFor(); await p.evaluate((id) => fetch(`/api/p/${id}/claude`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'ide' }) }), cpid);
  await p.click('#navJobs'); await p.waitForSelector('#active .job'); await p.waitForSelector('#navJobsN:not([hidden])');
  check('menu Job: job aktif dengan proyek, persen, dan tombol batal', (await p.locator('#active .job').textContent()).includes('Uji Claude') && (await p.locator('#active .pct').textContent()).endsWith('%') && (await p.locator('#active [data-act=cancel]').count()) === 1 && (await p.locator('#active [data-act=pause]').count()) === 0 && (await p.locator('#navJobsN').textContent()) === '1');
  await p.click('#active [data-act=cancel]'); await p.click('#dlgConfirm button[value=ok]'); await p.waitForSelector('#active .job', { state: 'detached' }); check('batalkan dari menu Job → pindah ke riwayat', (await p.locator('#past .job.canceled').count()) >= 2 && await p.locator('#navJobsN').isHidden());
  const past = await p.locator('#past .job').count(); await p.locator('#past [data-act=remove]').first().click(); await p.waitForFunction((n) => document.querySelectorAll('#past .job').length === n - 1, past); check('hapus satu catatan riwayat', true);
  await p.evaluate((id) => fetch(`/api/projects/${id}`, { method: 'DELETE' }), cpid); await p.goto(BASE + '/admin'); await p.waitForSelector('#tblUsers tbody tr'); await settle(300);
  check('panel admin: tabel pengguna dengan baris "kamu" + hitungan', (await p.locator('#tblUsers tbody tr').count()) >= 1 && (await p.locator('#tblUsers tbody tr .me').count()) === 1 && (await p.locator('#uCount').textContent()).includes('admin'));
  const rows0 = await p.locator('#tblUsers tbody tr').count();
  await p.click('#btnNewUser'); await p.fill('#uName', 'Kru'); await p.fill('#uEmail', `kru${Date.now()}@contoh.id`); await p.fill('#uPassword', 'rahasia123'); await p.click('#uGo'); await p.waitForFunction((n) => document.querySelectorAll('#tblUsers tbody tr').length > n, rows0, { timeout: 10000 }); await settle(300);
  check('akun baru dibuat dari panel', (await p.locator('#tblUsers tbody tr').count()) === rows0 + 1 && (await p.locator('#tblUsers tbody tr:last-child td').first().textContent()).includes('Kru'));
  await p.click('#tblUsers tbody tr:last-child .acts > button'); await p.click('#tblUsers tbody tr:last-child [data-toggle]'); await p.waitForFunction(() => document.querySelector('#tblUsers tbody tr:last-child .badge.warn'), null, { timeout: 10000 });
  check('nonaktifkan akun dari panel', (await p.locator('#tblUsers tbody tr:last-child .badge.warn').textContent()) === 'Nonaktif');
  await p.click('#tblUsers tbody tr:last-child .acts > button'); await p.click('#tblUsers tbody tr:last-child [data-del]'); await p.waitForSelector('#dlgConfirm[open]'); await p.click('#dlgConfirm button[value="ok"]'); await p.waitForFunction((n) => document.querySelectorAll('#tblUsers tbody tr').length === n, rows0, { timeout: 10000 });
  check('hapus akun dari panel', (await p.locator('#tblUsers tbody tr').count()) === rows0);
  await p.goto(BASE + '/'); await p.waitForSelector('.card');
  await p.click('.avatar'); await p.click('#btnLogout'); await p.waitForURL(/\/login/); check('keluar → /login; API ditolak', p.url().includes('/login') && (await (await globalThis.fetch(BASE + '/api/projects')).status) === 401);
  // isolasi antar user
  await p.click('#tabRegister'); await p.fill('#email', `lain${Date.now()}@contoh.id`); await p.fill('#password', 'rahasia123'); await p.click('#btnGo'); await p.waitForURL((u) => u.pathname === '/'); await p.waitForSelector('#emptyHome:not([hidden]), .card');
  check('user lain: daftar proyek kosong', await p.locator('#emptyHome').isVisible());
  const r = await p.goto(`${BASE}/p/${pid}`); check('user lain membuka proyek orang → 404', r.status() === 404);
  const ra = await p.goto(`${BASE}/admin`); check('user biasa membuka /admin → 403, tanpa tautan Admin', ra.status() === 403);
} catch (e) { check('uji berhenti karena error (setelah: ' + last + '): ' + e.message.split('\n')[0], false); }
await b.close();
const real = errs.filter((e) => !/40[34] \/(p\/p_[^ ]*|admin) \(setelah: user lain/.test(e));
console.log(results.join('\n')); if (real.length) console.log('\nerror halaman:\n' + real.join('\n'));
console.log(`\n${fails === 0 && real.length === 0 ? 'SEMUA LULUS' : fails + ' GAGAL'} (${results.length} uji)`); process.exit(fails || real.length ? 1 : 0);
