// Headless renderer: static server + Playwright Chromium (SwiftShader) → JPEG frames → ffmpeg
// usage: node render.js stills <ep> <t1,t2,...> [outdir] | node render.js video <ep> <out.mp4> [start] [end]   (end bawaan = duration di <ep>/timeline.json)
const http = require('http'), fs = require('fs'), path = require('path'); const { spawn } = require('child_process');
const { chromium } = require('playwright');
const ROOT = __dirname; const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.css': 'text/css', '.webm': 'video/webm', '.mp4': 'video/mp4' };
function serve() { return new Promise((res) => { const s = http.createServer((req, r) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } 
  // Range wajib ada: tanpa jawaban 206, Chromium menganggap <video> tidak bisa di-seek dan semua frame jadi frame pertama
  const size = fs.statSync(p).size, type = MIME[path.extname(p)] || 'application/octet-stream'; const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (m && Number(m[1]) < size) { const a = Number(m[1]), b = Math.min(size - 1, m[2] ? Number(m[2]) : size - 1); r.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 }); return fs.createReadStream(p, { start: a, end: b }).pipe(r); }
  r.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': size }); fs.createReadStream(p).pipe(r); }); s.listen(0, '127.0.0.1', () => res(s)); }); }
function timelineDuration(ep) { try { return Number(JSON.parse(fs.readFileSync(path.join(ROOT, ep, 'timeline.json'))).duration) || 0; } catch { return 0; } }
(async () => {
  const clean = process.argv.includes('--clean'); const [mode, ep, arg, a4, a5] = process.argv.slice(2).filter((x) => x !== '--clean');
  const server = await serve(); const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-web-security'] });
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/${ep}/index.html`); await page.evaluate(() => window.__ready);
  const grab = async (t) => Buffer.from((await page.evaluate(([tt, c]) => window.renderFrame(tt, { overlay: !c }), [t, clean])).split(',')[1], 'base64');
  if (mode === 'stills') {
    const outdir = a4 || path.join(ROOT, ep, 'stills'); fs.mkdirSync(outdir, { recursive: true });
    const ts = arg.split(',').map(Number); const t0 = Date.now();
    for (const t of ts) { // warm sequential smoothing by rendering a couple of lead-in frames
      for (let k = 6; k >= 1; k--) await grab(Math.max(0, t - k / 30));
      fs.writeFileSync(path.join(outdir, `t${t.toFixed(2)}.jpg`), await grab(t)); }
    console.log(`stills: ${ts.length} in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${outdir}`);
  } else if (mode === 'video') {
    const fps = 30, start = Number(a4 || 0), end = Number(a5 || timelineDuration(ep) || 30); const n = Math.round((end - start) * fps);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps), arg], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) { const buf = await grab(start + i / fps); if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r)); if (i % 150 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000 / Math.max(1, i)).toFixed(2)} s/frame`); }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(`video done: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s → ${arg}`);
  }
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
