// Uji situs statis hasil build_static.py, dilayani di sub-jalur (/contentstudio/) seperti GitHub Pages.
// pakai: node studio/tests/static.test.mjs <folder site> <base url, mis. http://127.0.0.1:5199/contentstudio/>
import { chromium } from 'playwright';
import fs from 'node:fs';
const [SITE, BASE] = process.argv.slice(2);
const results = []; let fails = 0; let lastCheck = '';
const check = (name, ok, extra = '') => { lastCheck = name; results.push([ok, name, extra]); if (!ok) fails++; console.log(`${ok ? '✅' : '❌'} ${name}${ok || !extra ? '' : ' — ' + extra}`); };
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); }); p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
p.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url().replace(BASE, '')} (setelah: ${lastCheck})`); });
p.on('dialog', (d) => d.accept()); p.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText || '')) errs.push(`GAGAL ${r.url().replace(BASE, '')} ${r.failure()?.errorText}`); });
const S = () => p.evaluate(() => ({ ep: window.__studio.S.ep, vo: window.__studio.S.tl?.vo || [], sel: window.__studio.S.sel }));
const settle = (ms = 300) => p.waitForTimeout(ms);
try {
  await p.goto(BASE); await p.waitForFunction(() => window.__studio?.S?.tl, null, { timeout: 20000 }); await settle(1500);
  let s = await S(); check('situs statis memuat ep01 dengan 8 baris', s.ep === 'ep01' && s.vo.length === 8 && s.vo.every((v) => v.dur > 0.3));
  check('spanduk mode demo statis tampil', await p.locator('#staticBanner').isVisible());
  check('video pratinjau termuat dari jalur relatif', await p.evaluate(() => { const v = document.querySelector('#video'); return v.src.includes('/media/ep01/ep01_clean.mp4') && v.readyState >= 1 && v.duration > 25; }));
  check('gelombang blok tergambar (analisis dari JSON)', await p.evaluate(() => [...document.querySelectorAll('#laneVo canvas')].some((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; })));
  await p.click('#tblLines tbody tr:nth-child(3)'); await settle(300); s = await S(); check('pilih baris → editor terisi', s.sel === '03_bima_hantu' && (await p.inputValue('#edText')).length > 3);
  await p.fill('#edText', 'ubah teks demo'); await p.dispatchEvent('#edText', 'change'); await settle(200);
  await p.keyboard.press('Control+z'); await settle(200); check('undo berjalan di mode statis', (await S()).vo.find((v) => v.id === '03_bima_hantu').text !== 'ubah teks demo');
  await p.click('#btnSave'); await settle(400); check('simpan di mode statis → pesan butuh server (tanpa error JS)', (await p.locator('#toast').textContent()).includes('server studio'));
  await p.click('#epBtn'); await settle(200); check('menu episode ada dan tautan ekspor relatif', (await p.locator('#epMenu .ep-item').count()) === 1 && (await p.getAttribute('#epMenu a[download]', 'href')).startsWith('./api/episodes/ep01/export'));
  await p.keyboard.press('Escape');
  check('berkas penting ada di folder site', ['index.html', '.nojekyll', 'static/app.js', 'static/net.js', 'lib/avatar.js', 'vendor/three.module.js', 'api/episodes.json', 'api/ep/ep01.json', 'api/ep/ep01/srt', 'api/episodes/ep01/export', 'vo/01_bima_kenapa.wav', 'api/vo/01_bima_kenapa/analysis.json', 'media/ep01/ep01_clean.mp4'].every((f) => fs.existsSync(`${SITE}/${f}`)));
  check('tidak ada jalur absolut /static atau /node_modules di situs', !fs.readFileSync(`${SITE}/index.html`, 'utf8').includes('"/static/') && !fs.readFileSync(`${SITE}/lib/avatar.js`, 'utf8').includes('/node_modules/'));
  if (process.env.STATIC_SHOT) await p.screenshot({ path: process.env.STATIC_SHOT });
  check('tidak ada error JS / 404 di konsol', errs.length === 0, errs.slice(0, 4).join(' | '));
} catch (e) { check('uji berjalan sampai akhir', false, [e.message, ...errs.slice(0, 4)].join(' | ')); }
await b.close(); console.log(`\n${results.length - fails} lulus, ${fails} gagal`); process.exit(fails ? 1 : 0);
