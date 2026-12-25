// Episode berlatar VIDEO (MP4 yang diunggah / dibuat Claude di luar studio): tiap frame diambil dari <video> (seek deterministik),
// dipaskan ke 720×1280 (cover), lalu subtitle/stiker dari timeline digambar di atasnya dengan overlay yang sama seperti episode 3D.
// Audio asli video ikut dicampur lewat timeline.music (audio/<ep>_source.wav) oleh mix.js.
import * as OV from '/lib/overlay.js';

const STORY = /*STORY*/{}/*END*/;

export async function init(canvas, data) {
  const { timeline, env } = data;
  const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.preload = 'auto';
  video.src = STORY.src; await new Promise((res, rej) => { video.onloadeddata = res; video.onerror = () => rej(new Error('video sumber tidak bisa dimuat: ' + STORY.src)); });
  const ctx = canvas.getContext('2d');
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const octx = ov.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: (env[v.id] || []).length / 30 }));
  const fit = STORY.fit || 'cover';
  async function seek(t) {
    const tt = Math.min(Math.max(0, t), Math.max(0, video.duration - 0.001));
    if (Math.abs(video.currentTime - tt) < 1e-3 && video.readyState >= 2) return;
    await new Promise((res) => { const done = () => { video.removeEventListener('seeked', done); res(); }; video.addEventListener('seeked', done); video.currentTime = tt; });
  }
  function draw() {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OV.W, OV.H);
    const vw = video.videoWidth || OV.W, vh = video.videoHeight || OV.H; const s = fit === 'contain' ? Math.min(OV.W / vw, OV.H / vh) : Math.max(OV.W / vw, OV.H / vh);
    const w = vw * s, h = vh * s; ctx.drawImage(video, (OV.W - w) / 2, (OV.H - h) / 2, w, h);
  }
  function overlay(t) {
    octx.clearRect(0, 0, OV.W, OV.H);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(octx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    for (const st of STORY.stickers || []) if (t >= st.t && t < st.t + 1.6) OV.drawSticker(octx, st.text, t, st.t, { x: 360, y: 430, size: 90, rot: -0.07, hold: 1.3 });
    if (STORY.title_lines?.length && t < 2.6) OV.drawTitle(octx, STORY.title_lines, t, 0.1, { size: 80, y: 165 });
  }
  return {
    async renderFrame(t, opts = {}) {
      await seek(t); draw(); if (opts.overlay !== false) { overlay(t); ctx.drawImage(ov, 0, 0); }
      return canvas.toDataURL('image/jpeg', 0.93);
    },
  };
}
