// 2D overlay: title, per-word sticker captions (yellow rounded font, black outline), stickers, small texts. Safe zone aware.
export const W = 720, H = 1280;
export const SAFE = { right: 620, bottom: 1040, top: 140 }; // keep critical text left of x=620 and above y=1040
const FONT = 'Baloo2';
const easeBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export function outlinedText(ctx, text, x, y, size, { fill = '#ffe15a', stroke = '#151515', lw = size * 0.16, align = 'center' } = {}) {
  ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

// Big hook title: 1–2 lines, pops in with a spring, sits in the upper third (above the subject)
export function drawTitle(ctx, lines, t, t0, { size = 86, y = 250, color = '#ffe15a' } = {}) {
  const k = clamp01((t - t0) / 0.35); if (k <= 0) return; const s = easeBack(k);
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s); ctx.rotate(-0.03);
  lines.forEach((ln, i) => outlinedText(ctx, ln, 0, (i - (lines.length - 1) / 2) * size * 1.08, size, { fill: color, lw: size * 0.2 }));
  ctx.restore();
}

// word timings: distribute segment duration by (chars+1), with a tiny head lag so no word leads its voice
export function wordTimes(text, t0, dur) {
  const words = text.split(/\s+/).filter(Boolean); const weights = words.map((w) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 1.2); const tot = weights.reduce((a, b) => a + b, 0);
  let acc = 0; return words.map((w, i) => { const s = t0 + acc / tot * dur; acc += weights[i]; return { w, s, e: t0 + acc / tot * dur }; });
}

// Kinetic per-word caption: all words of the current line visible once spoken, active word on a yellow sticker with a spring pop.
export function drawCaption(ctx, seg, t, { y = 930, size = 50, maxW = 560 } = {}) {
  if (t < seg.t0 - 0.02 || t > seg.t0 + seg.dur + 0.5) return;
  const words = Array.isArray(seg.words) && seg.words.length ? seg.words.map((w) => ({ w: w.w, s: seg.t0 + w.s, e: seg.t0 + w.e })) : wordTimes(seg.text, seg.t0, seg.dur);
  ctx.font = `800 ${size}px ${FONT}`;
  // wrap into lines (max 2)
  const lines = [[]]; let lw = 0; const gap = size * 0.5;
  for (const wd of words) { const ww = ctx.measureText(wd.w).width; if (lw + ww + (lines.at(-1).length ? gap : 0) > maxW && lines.at(-1).length) { lines.push([]); lw = 0; } lines.at(-1).push({ ...wd, ww }); lw += ww + gap; }
  // draw only the line that contains the active (or last spoken) word, plus the previous line if 2 lines fit
  let activeIdx = words.findIndex((w) => t >= w.s && t < w.e); if (activeIdx < 0) activeIdx = t >= seg.t0 + seg.dur ? words.length - 1 : -1;
  let lineIdx = 0, cnt = 0; for (let i = 0; i < lines.length; i++) { if (activeIdx < cnt + lines[i].length) { lineIdx = i; break; } cnt += lines[i].length; }
  const showLines = lines.length <= 2 ? lines : lines.slice(Math.max(0, lineIdx - (lineIdx === lines.length - 1 ? 1 : 0)), Math.min(lines.length, Math.max(2, lineIdx + 1) + (lineIdx === 0 ? 1 : 0))).slice(0, 2);
  const baseY = y - (showLines.length - 1) * size * 0.65;
  showLines.forEach((ln, li) => {
    const total = ln.reduce((a, w) => a + w.ww, 0) + gap * (ln.length - 1); let x = W / 2 - total / 2; const yy = baseY + li * size * 1.3;
    for (const wd of ln) {
      if (t < wd.s - 0.01) { x += wd.ww + gap; continue; } // never before its voice
      const active = t >= wd.s && t < wd.e + 0.08; const k = clamp01((t - wd.s) / 0.18); const pop = 1 + 0.22 * (easeBack(k) - 1) + (active ? 0.1 : 0);
      ctx.save(); ctx.translate(x + wd.ww / 2, yy); ctx.scale(pop, pop);
      if (active) { ctx.fillStyle = '#ffe15a'; ctx.strokeStyle = '#151515'; ctx.lineWidth = 6; roundRect(ctx, -wd.ww / 2 - 9, -size * 0.58, wd.ww + 18, size * 1.16, 14); ctx.fill(); ctx.stroke(); outlinedText(ctx, wd.w, 0, 2, size, { fill: '#151515', stroke: '#151515', lw: 1 }); }
      else outlinedText(ctx, wd.w, 0, 2, size, { fill: '#ffe15a', lw: size * 0.18 });
      ctx.restore(); x += wd.ww + gap;
    }
  });
}

// Big keyword sticker (appearance #3 of the keyword), spring pop + slight tilt
export function drawSticker(ctx, text, t, t0, { x = 360, y = 600, size = 110, rot = -0.08, bg = '#ffe15a', fg = '#151515', hold = 99 } = {}) {
  if (t < t0 || t > t0 + hold) return; const k = clamp01((t - t0) / 0.3); const s = easeBack(k) * (1 + 0.02 * Math.sin((t - t0) * 9));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.font = `800 ${size}px ${FONT}`; const w = ctx.measureText(text).width;
  ctx.fillStyle = bg; ctx.strokeStyle = '#151515'; ctx.lineWidth = 10; roundRect(ctx, -w / 2 - 28, -size * 0.62, w + 56, size * 1.24, 28); ctx.fill(); ctx.stroke();
  outlinedText(ctx, text, 0, 4, size, { fill: fg, stroke: fg, lw: 1 }); ctx.restore();
}

export function drawSmall(ctx, text, t, t0, { x = 40, y = 980, size = 30, align = 'left', fill = '#ffffff' } = {}) {
  if (t < t0) return; const k = clamp01((t - t0) / 0.3); ctx.save(); ctx.globalAlpha = k; outlinedText(ctx, text, x, y, size, { fill, align, lw: size * 0.22 }); ctx.restore();
}

// Logo stinger text: "KOTAK TANYA" big + tagline, letter-by-letter pop
export function drawLogo(ctx, t, t0) {
  const k = clamp01((t - t0) / 0.5); if (k <= 0) return;
  const word = 'KOTAK TANYA'; const size = 104; ctx.font = `800 ${size}px ${FONT}`; const w = ctx.measureText(word).width; let x = W / 2 - w / 2;
  for (let i = 0; i < word.length; i++) { const ch = word[i]; const cw = ctx.measureText(ch).width; const kk = clamp01((t - t0 - i * 0.045) / 0.3); if (kk > 0) { ctx.save(); ctx.translate(x + cw / 2, 430 + Math.sin(t * 3 + i) * 3); ctx.scale(easeBack(kk), easeBack(kk)); outlinedText(ctx, ch, 0, 0, size, { fill: i < 5 ? '#ff8a1f' : '#2f6df6', stroke: '#151515', lw: 20 }); ctx.restore(); } x += cw; }
  const k2 = clamp01((t - t0 - 0.6) / 0.3); if (k2 > 0) { ctx.save(); ctx.translate(W / 2, 840); ctx.scale(easeBack(k2), easeBack(k2)); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#151515'; ctx.lineWidth = 8; roundRect(ctx, -300, -46, 600, 92, 30); ctx.fill(); ctx.stroke(); outlinedText(ctx, 'Satu Kotak, Satu Tanya!', 0, 3, 50, { fill: '#151515', stroke: '#151515', lw: 1 }); ctx.restore(); }
}

export function drawEpisodeTag(ctx, text, t, t0) { // small top-left episode badge (inside safe zone)
  if (t < t0) return; const k = clamp01((t - t0) / 0.3); ctx.save(); ctx.translate(30, 90); ctx.scale(easeBack(k), easeBack(k)); ctx.font = `800 30px ${FONT}`; const w = ctx.measureText(text).width;
  ctx.fillStyle = '#2f6df6'; ctx.strokeStyle = '#151515'; ctx.lineWidth = 5; roundRect(ctx, 0, -24, w + 32, 48, 14); ctx.fill(); ctx.stroke(); outlinedText(ctx, text, 16, 2, 30, { fill: '#ffffff', stroke: '#ffffff', lw: 1, align: 'left' }); ctx.restore();
}
