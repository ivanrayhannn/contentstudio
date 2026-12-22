// KOTAK TANYA cast builders — blocky R6-style, original code-built. Identity locked per character.
import * as THREE from '/node_modules/three/build/three.module.js';

export const C = {
  skin: 0xf5c89a, skinDark: 0xe0a870, black: 0x151515, white: 0xffffff,
  bimaShirt: 0xff8a1f, bimaPants: 0x3b6fd8, bimaShoe: 0x2a2a2a,
  lunaJilbab: 0xc9a6ff, lunaDress: 0x8e6cf0, lunaShoe: 0x4a3f7a, lunaBook: 0x2f6df6,
  blokShirt: 0x3cb354, blokPants: 0x5a4632, blokApron: 0xf1e3c6,
  kwekBody: 0xffd21f, kwekBeak: 0xff8a1f, kwekPanel: 0x1b2340, kwekLed: 0x4df0ff,
};
export const plastic = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.0, ...extra });
export const box = (w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m; };

// ---------- FACE TEXTURES (human) ----------
// expr: senyum | kaget | takut | serius | sedih | senang ; mouth: 0 closed, 1 half, 2 open ; blink: bool
export function drawFace(ctx, S, id, expr, mouth, blink) {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#' + C.skin.toString(16).padStart(6, '0'); ctx.fillRect(0, 0, S, S);
  const cx = S / 2, ey = S * 0.42, ex = S * 0.2;
  let eyeR = S * 0.085, browY = ey - S * 0.17, browTilt = 0, browArc = 0.15, mouthY = S * 0.72, mouthW = S * 0.26;
  if (expr === 'kaget') { eyeR = S * 0.11; browY = ey - S * 0.24; browArc = 0.3; }
  if (expr === 'takut') { eyeR = S * 0.075; browY = ey - S * 0.2; browTilt = 0.35; }
  if (expr === 'serius') { browY = ey - S * 0.13; browArc = 0; browTilt = -0.15; }
  if (expr === 'sedih') { eyeR = S * 0.08; browY = ey - S * 0.19; browTilt = 0.4; }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // eyes
  for (const s of [-1, 1]) {
    const x = cx + s * ex;
    if (blink || expr === 'senang') {
      ctx.strokeStyle = '#151515'; ctx.lineWidth = S * 0.035; ctx.beginPath();
      if (expr === 'senang') ctx.arc(x, ey + S * 0.03, eyeR, Math.PI * 1.15, Math.PI * 1.85); else { ctx.moveTo(x - eyeR, ey); ctx.lineTo(x + eyeR, ey); }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x, ey, eyeR * 1.25, eyeR * 1.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.arc(x, ey + eyeR * 0.1, eyeR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - eyeR * 0.35, ey - eyeR * 0.35, eyeR * 0.3, 0, Math.PI * 2); ctx.fill();
    }
    // brow
    ctx.strokeStyle = id === 'pakblok' ? '#3a2a1a' : '#1a1a1a'; ctx.lineWidth = id === 'pakblok' ? S * 0.05 : S * 0.03;
    ctx.beginPath(); const bw = S * 0.11, tilt = browTilt * s * -1;
    ctx.moveTo(x - bw, browY + bw * tilt * 0.8 + bw * browArc); ctx.quadraticCurveTo(x, browY - bw * browArc * 1.5, x + bw, browY - bw * tilt * 0.8 + bw * browArc); ctx.stroke();
  }
  // identity: Luna glasses
  if (id === 'luna') {
    ctx.strokeStyle = '#2b2b4a'; ctx.lineWidth = S * 0.025;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * ex, ey, eyeR * 1.75, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - ex + eyeR * 1.75, ey); ctx.lineTo(cx + ex - eyeR * 1.75, ey); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - ex - eyeR * 1.75, ey); ctx.lineTo(0, ey - S * 0.03); ctx.moveTo(cx + ex + eyeR * 1.75, ey); ctx.lineTo(S, ey - S * 0.03); ctx.stroke();
  }
  // mouth
  ctx.strokeStyle = '#4a2a20'; ctx.lineWidth = S * 0.035; ctx.fillStyle = '#5a1f1f';
  if (mouth > 0) { // talking: open rounded mouth, size by level
    const mh = (mouth === 1 ? 0.07 : 0.12) * S, mw = mouthW * (mouth === 1 ? 0.6 : 0.8);
    ctx.beginPath(); ctx.ellipse(cx, mouthY, mw / 2, mh, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8c9a'; ctx.beginPath(); ctx.ellipse(cx, mouthY + mh * 0.5, mw * 0.3, mh * 0.35, 0, 0, Math.PI); ctx.fill();
  } else if (expr === 'kaget') { ctx.beginPath(); ctx.ellipse(cx, mouthY, S * 0.07, S * 0.09, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  else if (expr === 'takut') { ctx.beginPath(); for (let i = 0; i <= 6; i++) { const x = cx - mouthW / 2 + i * mouthW / 6, y = mouthY + (i % 2 ? -S * 0.015 : S * 0.015); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
  else if (expr === 'serius') { ctx.beginPath(); ctx.moveTo(cx - mouthW / 2, mouthY); ctx.lineTo(cx + mouthW / 2, mouthY); ctx.stroke(); }
  else if (expr === 'sedih') { ctx.beginPath(); ctx.moveTo(cx - mouthW / 2, mouthY + S * 0.03); ctx.quadraticCurveTo(cx, mouthY - S * 0.05, cx + mouthW / 2, mouthY + S * 0.03); ctx.stroke(); }
  else if (expr === 'senang') { ctx.beginPath(); ctx.moveTo(cx - mouthW * 0.6, mouthY - S * 0.03); ctx.quadraticCurveTo(cx, mouthY + S * 0.12, cx + mouthW * 0.6, mouthY - S * 0.03); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(cx - mouthW / 2, mouthY - S * 0.02); ctx.quadraticCurveTo(cx, mouthY + S * 0.06, cx + mouthW / 2, mouthY - S * 0.02); ctx.stroke(); }
  // identity: Pak Blok moustache (always on top of mouth area)
  if (id === 'pakblok') { ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(cx, mouthY - S * 0.07); ctx.quadraticCurveTo(cx - S * 0.12, mouthY - S * 0.16, cx - S * 0.2, mouthY - S * 0.04); ctx.quadraticCurveTo(cx - S * 0.08, mouthY - S * 0.03, cx, mouthY - S * 0.02); ctx.quadraticCurveTo(cx + S * 0.08, mouthY - S * 0.03, cx + S * 0.2, mouthY - S * 0.04); ctx.quadraticCurveTo(cx + S * 0.12, mouthY - S * 0.16, cx, mouthY - S * 0.07); ctx.fill(); }
  // cheeks (Bima rosy)
  if (id === 'bima') { ctx.fillStyle = 'rgba(255,120,120,0.35)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * S * 0.32, ey + S * 0.17, S * 0.05, 0, Math.PI * 2); ctx.fill(); } }
}

class FaceSet {
  constructor(id, drawFn, S = 256) { this.id = id; this.S = S; this.draw = drawFn; this.cache = new Map(); this.canvas = document.createElement('canvas'); this.canvas.width = S; this.canvas.height = S; this.ctx = this.canvas.getContext('2d'); }
  get(expr, mouth = 0, blink = false) {
    const k = `${expr}_${mouth}_${blink ? 1 : 0}`;
    if (!this.cache.has(k)) { this.draw(this.ctx, this.S, this.id, expr, mouth, blink); const tex = new THREE.CanvasTexture(this.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; tex.image = cloneCanvas(this.canvas); this.cache.set(k, tex); }
    return this.cache.get(k);
  }
}
function cloneCanvas(c) { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; }

// ---------- HUMAN AVATAR ----------
// Proportions (m): kids ~1.45 m tall; Pak Blok scaled 1.22
export function createHuman(id) {
  const g = new THREE.Group(); g.name = id;
  const legH = 0.5, torsoH = 0.55, headS = 0.38;
  const cfg = {
    bima: { shirt: C.bimaShirt, pants: C.bimaPants, shoe: C.bimaShoe, sleeve: C.skin, scale: 1 },
    luna: { shirt: C.lunaDress, pants: C.lunaDress, shoe: C.lunaShoe, sleeve: C.lunaDress, scale: 1.02 },
    pakblok: { shirt: C.blokShirt, pants: C.blokPants, shoe: 0x2a2a2a, sleeve: C.blokShirt, scale: 1.22 },
  }[id];
  const parts = {};
  const mk = (w, h, d, col) => box(w, h, d, plastic(col));
  // legs (pivot at hip)
  for (const s of ['L', 'R']) {
    const p = new THREE.Group(); p.position.set(s === 'L' ? -0.14 : 0.14, legH, 0);
    const leg = mk(0.25, legH, 0.26, cfg.pants); leg.position.y = -legH / 2; p.add(leg);
    const shoe = mk(0.27, 0.1, 0.3, cfg.shoe); shoe.position.set(0, -legH + 0.05, 0.02); p.add(shoe);
    g.add(p); parts['leg' + s] = p;
  }
  // torso
  const torsoG = new THREE.Group(); torsoG.position.y = legH; g.add(torsoG); parts.torsoG = torsoG;
  const torso = mk(0.56, torsoH, 0.3, cfg.shirt); torso.position.y = torsoH / 2; torsoG.add(torso); parts.torso = torso;
  if (id === 'pakblok') { const apron = mk(0.4, torsoH * 0.8, 0.04, C.blokApron); apron.position.set(0, torsoH * 0.45, 0.16); torsoG.add(apron); }
  if (id === 'bima') { const stripe = mk(0.58, 0.08, 0.32, 0xffffff); stripe.position.y = torsoH * 0.35; torsoG.add(stripe); }
  // arms (pivot at shoulder)
  for (const s of ['L', 'R']) {
    const p = new THREE.Group(); p.position.set(s === 'L' ? -0.4 : 0.4, torsoH - 0.05, 0); torsoG.add(p);
    const upper = mk(0.22, 0.26, 0.22, cfg.sleeve); upper.position.y = -0.13; p.add(upper);
    const lower = mk(0.22, 0.26, 0.22, id === 'luna' ? C.lunaDress : C.skin); lower.position.y = -0.37; p.add(lower);
    const hand = new THREE.Group(); hand.position.y = -0.5; p.add(hand);
    parts['arm' + s] = p; parts['hand' + s] = hand;
  }
  // head (pivot at neck)
  const headP = new THREE.Group(); headP.position.y = torsoH; torsoG.add(headP); parts.headP = headP;
  const faces = new FaceSet(id, drawFace);
  const faceMat = new THREE.MeshStandardMaterial({ map: faces.get('senyum'), roughness: 0.6 });
  const headMats = [plastic(C.skin), plastic(C.skin), plastic(C.skin), plastic(C.skin), faceMat, plastic(C.skin)];
  const head = new THREE.Mesh(new THREE.BoxGeometry(headS * 1.05, headS, headS), headMats); head.castShadow = true; head.position.y = headS / 2 + 0.02; headP.add(head); parts.head = head;
  // identity accessories
  if (id === 'bima') { // spiky black hair: cluster of boxes
    const hm = plastic(0x111111);
    const spikes = [[0, 0.06, 0, 0.42, 0.1, 0.4], [-0.12, 0.17, -0.05, 0.12, 0.16, 0.12], [0.02, 0.2, 0.03, 0.12, 0.2, 0.12], [0.14, 0.16, -0.06, 0.11, 0.15, 0.11], [-0.04, 0.14, -0.14, 0.12, 0.14, 0.1], [0.1, 0.13, 0.12, 0.1, 0.13, 0.1], [-0.15, 0.1, 0.1, 0.1, 0.12, 0.1]];
    for (const [x, y, z, w, h, d] of spikes) { const b = box(w, h, d, hm); b.position.set(x, headS + y - 0.04, z); b.rotation.set((z) * 0.6, 0, -x * 0.9); headP.add(b); }
    const back = box(0.42, 0.22, 0.2, hm); back.position.set(0, headS * 0.65, -0.12); headP.add(back);
  }
  if (id === 'luna') { // jilbab: hood box around head leaving the face open + shoulder drape
    const jm = plastic(C.lunaJilbab);
    const top = box(headS * 1.2, 0.1, headS * 1.15, jm); top.position.set(0, headS + 0.05, -0.02); headP.add(top);
    const back = box(headS * 1.2, headS * 1.1, 0.1, jm); back.position.set(0, headS / 2 + 0.02, -headS / 2 - 0.03); headP.add(back);
    for (const s of [-1, 1]) { const side = box(0.08, headS * 1.1, headS * 1.05, jm); side.position.set(s * (headS * 0.56), headS / 2 + 0.02, -0.02); headP.add(side); }
    const brim = box(headS * 1.22, 0.07, 0.08, jm); brim.position.set(0, headS + 0.0, headS / 2 + 0.01); headP.add(brim);
    const drape = box(0.64, 0.26, 0.38, jm); drape.position.set(0, torsoH - 0.1, -0.02); torsoG.add(drape);
    const chin = box(headS * 1.1, 0.07, headS * 1.05, jm); chin.position.set(0, 0.0, -0.02); headP.add(chin);
  }
  if (id === 'pakblok') { // short dark hair cap + peci-less; thicker build via scale
    const hm = plastic(0x2a1a0f); const cap = box(headS * 1.08, 0.09, headS * 1.02, hm); cap.position.set(0, headS + 0.04, -0.02); headP.add(cap);
    const back = box(headS * 1.08, 0.2, 0.08, hm); back.position.set(0, headS * 0.75, -headS / 2 - 0.02); headP.add(back);
  }
  g.scale.setScalar(cfg.scale);
  const state = { expr: 'senyum', mouth: 0, blink: false };
  const api = {
    group: g, parts, id, state, height: (legH + torsoH + headS + 0.1) * cfg.scale,
    setFace(expr = state.expr, mouth = state.mouth, blink = state.blink) { state.expr = expr; state.mouth = mouth; state.blink = blink; const tex = faces.get(expr, mouth, blink); if (faceMat.map !== tex) { faceMat.map = tex; faceMat.needsUpdate = true; } },
    resetPose() { for (const k of ['legL', 'legR', 'armL', 'armR', 'headP']) parts[k].rotation.set(0, 0, 0); torsoG.rotation.set(0, 0, 0); torsoG.position.set(0, legH, 0); torsoG.scale.set(1, 1, 1); g.position.y = 0; },
  };
  g.userData.api = api;
  return api;
}

// ---------- KWEK — robot duck ----------
export function drawLed(ctx, S, _id, expr) {
  ctx.clearRect(0, 0, S, S); ctx.fillStyle = '#0b1026'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#4df0ff'; ctx.strokeStyle = '#4df0ff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = S * 0.07;
  const px = (x, y, w, h) => ctx.fillRect(x * S, y * S, w * S, h * S);
  const ex = [0.22, 0.6], ey = 0.42;
  if (expr === 'q') { // "?!"
    ctx.font = `bold ${S * 0.62}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?!', S * 0.5, S * 0.52);
  } else if (expr === 'sad') { // T_T
    for (const x of ex) { px(x, ey - 0.08, 0.18, 0.06); px(x + 0.06, ey - 0.08, 0.06, 0.28); }
    px(0.3, 0.76, 0.4, 0.05);
  } else if (expr === 'happy') { // ^ ^
    for (const x of ex) { ctx.beginPath(); ctx.moveTo((x) * S, (ey + 0.08) * S); ctx.lineTo((x + 0.09) * S, (ey - 0.06) * S); ctx.lineTo((x + 0.18) * S, (ey + 0.08) * S); ctx.stroke(); }
  } else if (expr === 'dizzy') { // @ @
    for (const x of ex) { ctx.beginPath(); for (let a = 0; a < Math.PI * 5; a += 0.2) { const r = (0.02 + a * 0.011) * S; const X = (x + 0.09) * S + Math.cos(a) * r, Y = ey * S + Math.sin(a) * r; a ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); }
  } else if (expr === 'panic') { // big O O + wavy mouth
    for (const x of ex) { ctx.beginPath(); ctx.arc((x + 0.09) * S, ey * S, S * 0.13, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); for (let i = 0; i <= 6; i++) { const X = (0.3 + i * 0.4 / 6) * S, Y = (0.78 + (i % 2 ? -0.03 : 0.03)) * S; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke();
  } else if (expr === 'blink') { for (const x of ex) px(x, ey - 0.02, 0.18, 0.05); }
  else if (expr === 'sus') { for (const x of ex) px(x, ey - 0.03, 0.18, 0.08); px(0.36, 0.76, 0.28, 0.05); }
  else { for (const x of ex) px(x, ey - 0.09, 0.18, 0.18); } // normal square eyes
  // glow bloom
  ctx.globalAlpha = 0.25; ctx.filter = 'blur(6px)'; ctx.drawImage(ctx.canvas, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1;
}
export function createKwek() {
  const g = new THREE.Group(); g.name = 'kwek'; const parts = {};
  const ym = plastic(C.kwekBody), om = plastic(C.kwekBeak), pm = plastic(C.kwekPanel, { roughness: 0.35 });
  // feet
  for (const s of [-1, 1]) { const f = box(0.16, 0.05, 0.22, om); f.position.set(s * 0.12, 0.025, 0.04); g.add(f); parts[s < 0 ? 'footL' : 'footR'] = f; }
  const bodyG = new THREE.Group(); bodyG.position.y = 0.05; g.add(bodyG); parts.bodyG = bodyG;
  const body = box(0.42, 0.36, 0.5, ym); body.position.set(0, 0.2, 0); bodyG.add(body); parts.body = body;
  const chest = box(0.2, 0.14, 0.03, pm); chest.position.set(0, 0.2, 0.26); bodyG.add(chest); // chest panel
  const btn = box(0.05, 0.05, 0.02, plastic(0xff4a4a, { emissive: 0xff2222, emissiveIntensity: 0.6 })); btn.position.set(-0.05, 0.2, 0.28); bodyG.add(btn); parts.btn = btn;
  const tail = box(0.16, 0.1, 0.12, ym); tail.position.set(0, 0.3, -0.3); tail.rotation.x = 0.5; bodyG.add(tail); parts.tail = tail;
  for (const s of [-1, 1]) { const wp = new THREE.Group(); wp.position.set(s * 0.21, 0.3, 0.02); bodyG.add(wp); const w = box(0.06, 0.2, 0.3, ym); w.position.set(s * 0.03, -0.1, 0); wp.add(w); parts[s < 0 ? 'wingL' : 'wingR'] = wp; }
  // head
  const headP = new THREE.Group(); headP.position.set(0, 0.38, 0.12); bodyG.add(headP); parts.headP = headP;
  const neck = box(0.14, 0.12, 0.14, pm); neck.position.y = 0.04; headP.add(neck);
  const head = box(0.36, 0.3, 0.34, ym); head.position.y = 0.24; headP.add(head); parts.head = head;
  const ledCanvas = document.createElement('canvas'); ledCanvas.width = ledCanvas.height = 128; const lctx = ledCanvas.getContext('2d');
  const ledCache = new Map();
  const ledTex = (expr) => { if (!ledCache.has(expr)) { drawLed(lctx, 128, 'kwek', expr); const t = new THREE.CanvasTexture(cloneCanvas(ledCanvas)); t.colorSpace = THREE.SRGBColorSpace; ledCache.set(expr, t); } return ledCache.get(expr); };
  const ledMat = new THREE.MeshStandardMaterial({ map: ledTex('normal'), emissive: 0xffffff, emissiveMap: ledTex('normal'), emissiveIntensity: 1.2, roughness: 0.3 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.03), ledMat); panel.position.set(0, 0.27, 0.165); headP.add(panel); parts.panel = panel;
  const beak = box(0.2, 0.07, 0.18, om); beak.position.set(0, 0.13, 0.25); headP.add(beak); parts.beak = beak;
  const beakLo = box(0.18, 0.04, 0.15, plastic(0xe07a15)); beakLo.position.set(0, 0.085, 0.235); headP.add(beakLo); parts.beakLo = beakLo;
  const ant = box(0.03, 0.14, 0.03, pm); ant.position.set(0.1, 0.46, -0.05); headP.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), plastic(0x4df0ff, { emissive: 0x4df0ff, emissiveIntensity: 1 })); bulb.position.set(0.1, 0.54, -0.05); headP.add(bulb); parts.bulb = bulb;
  const bolt = box(0.04, 0.04, 0.02, pm); bolt.position.set(0.19, 0.24, 0.1); headP.add(bolt);
  const state = { led: 'normal' };
  const api = {
    group: g, parts, id: 'kwek', state, height: 0.85,
    setLed(expr) { if (state.led === expr) return; state.led = expr; const t = ledTex(expr); ledMat.map = t; ledMat.emissiveMap = t; ledMat.needsUpdate = true; },
    resetPose() { bodyG.rotation.set(0, 0, 0); bodyG.position.set(0, 0.05, 0); headP.rotation.set(0, 0, 0); parts.wingL.rotation.set(0, 0, 0); parts.wingR.rotation.set(0, 0, 0); parts.footL.position.set(-0.12, 0.025, 0.04); parts.footR.position.set(0.12, 0.025, 0.04); g.rotation.set(0, g.rotation.y, 0); },
  };
  g.userData.api = api; return api;
}

// ---------- POSE HELPERS (deterministic, eased) ----------
export const ease = {
  io: (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  back: (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  spring: (x) => 1 - Math.exp(-6 * x) * Math.cos(12 * x),
};
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const seg = (t, a, b) => clamp01((t - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;

// breathing + idle for humans (phase per character, never in sync)
export function idle(av, t, phase = 0) {
  const p = av.parts, br = Math.sin((t + phase) * 2 * Math.PI / 3.4);
  p.torsoG.scale.y = 1 + 0.012 * br; p.torsoG.position.y = 0.5 + 0.004 * br;
  p.armL.rotation.z += 0.05 + 0.02 * br; p.armR.rotation.z += -0.05 - 0.02 * br;
  p.headP.rotation.y += 0.04 * Math.sin((t + phase) * 0.7); p.headP.rotation.x += 0.02 * Math.sin((t + phase) * 0.5 + 1);
}
// weighted walk cycle: opposite arm/leg swing, bob, slight sway. k = 0..1 blend
export function walk(av, t, k = 1, rate = 2.2) {
  const p = av.parts, ph = t * rate * Math.PI * 2, sw = 0.75 * k;
  p.legL.rotation.x = Math.sin(ph) * sw; p.legR.rotation.x = -Math.sin(ph) * sw;
  p.armL.rotation.x = -Math.sin(ph) * sw * 0.8; p.armR.rotation.x = Math.sin(ph) * sw * 0.8;
  p.torsoG.position.y = 0.5 + Math.abs(Math.sin(ph)) * 0.045 * k; p.torsoG.rotation.z = Math.sin(ph) * 0.04 * k; p.torsoG.rotation.y = -Math.sin(ph) * 0.08 * k;
  p.headP.rotation.y = Math.sin(ph) * 0.08 * k; // head leads: counter the body
}
export function blinkOn(t, phase, period = 3.7) { const x = ((t + phase) % period + period) % period; return x < 0.13; }
// kwek waddle run
export function kwekRun(kw, t, k = 1, rate = 5) {
  const p = kw.parts, ph = t * rate * Math.PI * 2;
  p.footL.position.z = 0.04 + Math.sin(ph) * 0.1 * k; p.footR.position.z = 0.04 - Math.sin(ph) * 0.1 * k;
  p.bodyG.position.y = 0.05 + Math.abs(Math.sin(ph)) * 0.05 * k; p.bodyG.rotation.z = Math.sin(ph) * 0.12 * k; p.bodyG.rotation.x = -0.15 * k;
  p.wingL.rotation.z = -0.5 * k + Math.sin(ph * 2) * 0.3 * k; p.wingR.rotation.z = 0.5 * k - Math.sin(ph * 2) * 0.3 * k;
}
export function kwekIdle(kw, t, phase = 0) { const p = kw.parts, br = Math.sin((t + phase) * 2 * Math.PI / 2.9); p.bodyG.position.y = 0.05 + 0.006 * br; p.tail.rotation.z = Math.sin((t + phase) * 6) * 0.15; p.headP.rotation.y = 0.08 * Math.sin((t + phase) * 0.9); }
