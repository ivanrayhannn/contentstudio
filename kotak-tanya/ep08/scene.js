// KOTAK TANYA — Episode 8 "Magnet Mencuri Sendok Warung" — deterministic render(t). Warung Pak Blok: sendok terbang ke blok hitam (magnet), meja uji 4 benda, dua kutub, paruh Kwek ketarik, Kwek nempel di kulkas.
import * as THREE from '/node_modules/three/build/three.module.js';
import { createHuman, createKwek, idle, walk, blinkOn, kwekRun, kwekIdle, ease, seg, lerp, clamp01, box, plastic } from '/lib/avatar.js';
import { buildWorld, book, logoStage, makeTextTexture } from '/lib/world.js';
import * as OV from '/lib/overlay.js';

const fovFor = (mm) => 2 * Math.atan(Math.tan(Math.atan(18 / mm)) * 16 / 9) * 180 / Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a.clone().lerp(b, k);
function pathAt(path, t) {
  if (t <= path[0].t) return { x: path[0].x, z: path[0].z, y: path[0].y || 0, moving: 0, dx: 0, dz: 1 };
  for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1]; if (t >= a.t && t <= b.t) { const k = (t - a.t) / (b.t - a.t); const kk = a.ease === 'lin' ? k : ease.io(k); const dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz); return { x: a.x + dx * kk, z: a.z + dz * kk, y: lerp(a.y || 0, b.y || 0, kk) + (a.hop ? Math.sin(k * Math.PI) * a.hop : 0), moving: d > 0.01 && !a.hop ? 1 : 0, hop: !!a.hop, dx: d > 0.01 ? dx / d : 0, dz: d > 0.01 ? dz / d : 1 }; } }
  const l = path.at(-1); return { x: l.x, z: l.z, y: l.y || 0, moving: 0, dx: 0, dz: 1 };
}
let damp = {}; const smoothAngle = (key, target, k = 0.25) => { if (damp[key] === undefined) damp[key] = target; let d = target - damp[key]; d = Math.atan2(Math.sin(d), Math.cos(d)); damp[key] += d * k; return damp[key]; };

function magnetDiagramTexture() { // hologram: magnet bar + field arcs; BESI ✔, KAYU ✘, PLASTIK ✘; MAGNET
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // bar magnet: red N (left) + blue S (right)
  x.fillStyle = '#ff4d4d'; x.fillRect(184, 130, 200, 110); x.fillStyle = '#3a86ff'; x.fillRect(384, 130, 200, 110); x.fillStyle = '#ffffff'; x.font = 'bold 72px Baloo2'; x.fillText('U', 284, 212); x.fillText('S', 484, 212);
  // field arcs
  x.strokeStyle = '#4df0ff'; x.lineWidth = 7; for (let i = 1; i <= 3; i++) { x.beginPath(); x.ellipse(384, 185, 230 + i * 55, 90 + i * 55, 0, 0, Math.PI * 2); x.stroke(); }
  // three objects with verdicts
  const item = (cx, label, col, ok) => { x.fillStyle = col; x.fillRect(cx - 55, 420, 110, 70); x.fillStyle = '#ffffff'; x.font = 'bold 32px Baloo2'; x.fillText(label, cx, 530); x.fillStyle = ok ? '#5ad66f' : '#ff6b6b'; x.font = 'bold 64px Baloo2'; x.fillText(ok ? '✔' : '✘', cx, 600); };
  item(160, 'BESI', '#bfc7d1', true); item(384, 'KAYU', '#9a6a3e', false); item(608, 'PLASTIK', '#ff8ad0', false);
  x.fillStyle = '#4df0ff'; x.font = 'bold 128px Baloo2'; x.fillText('MAGNET', S / 2, 715);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function magnet(len = 0.32, h = 0.14) { const g = new THREE.Group(); const body = box(len * 0.6, h, h, plastic(0x1b1b1f, { roughness: 0.35 })); g.add(body); const capR = box(len * 0.2, h * 1.05, h * 1.05, plastic(0xff3b3b)); capR.position.x = len * 0.4; g.add(capR); const capB = box(len * 0.2, h * 1.05, h * 1.05, plastic(0x3a86ff)); capB.position.x = -len * 0.4; g.add(capB); g.userData.len = len; return g; }
function spoon() { const g = new THREE.Group(); const m = plastic(0xd9dee6, { metalness: 0.6, roughness: 0.25 }); const handle = box(0.035, 0.26, 0.02, m); handle.position.y = 0.13; g.add(handle); const bowl = box(0.08, 0.1, 0.03, m); bowl.position.y = 0.3; g.add(bowl); return g; }
function nail() { const g = new THREE.Group(); const m = plastic(0xb8bec8, { metalness: 0.6, roughness: 0.3 }); const sh = box(0.26, 0.03, 0.03, m); g.add(sh); const hd = box(0.03, 0.07, 0.07, m); hd.position.x = -0.13; g.add(hd); return g; }
function fridge() { const g = new THREE.Group(); const body = box(0.9, 1.6, 0.7, plastic(0xf4f6f8)); body.position.y = 0.8; g.add(body); const door = box(0.84, 0.95, 0.04, plastic(0xffffff)); door.position.set(0, 0.6, 0.36); g.add(door); const door2 = box(0.84, 0.5, 0.04, plastic(0xffffff)); door2.position.set(0, 1.32, 0.36); g.add(door2); const seam = box(0.86, 0.03, 0.05, plastic(0xb8bec8)); seam.position.set(0, 1.065, 0.36); g.add(seam); const hd = box(0.05, 0.4, 0.05, plastic(0xb8bec8)); hd.position.set(0.34, 0.65, 0.4); g.add(hd); const hd2 = box(0.05, 0.22, 0.05, plastic(0xb8bec8)); hd2.position.set(0.34, 1.32, 0.4); g.add(hd2);
  [[-0.28, 1.4, 0xff6b6b], [-0.1, 1.25, 0xffd166], [0.1, 1.42, 0x5ad66f], [-0.3, 0.3, 0x3a86ff], [0.15, 0.25, 0xc77dff]].forEach(([mx, my, col]) => { const fm = box(0.12, 0.1, 0.02, plastic(col)); fm.position.set(mx, my, 0.39); g.add(fm); }); // fridge magnets
  return g; }
function cup() { const g = new THREE.Group(); const c = box(0.26, 0.22, 0.26, plastic(0x4dd0e1)); c.position.y = 0.11; g.add(c); return g; }

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene); W.hemi.intensity = 0.55;
  const fr = fridge(); fr.position.set(-1.7, 0.25, -4.3); scene.add(fr); // behind the counter, back-left corner (door faces +z, face at z -3.95)
  const cp = cup(); cp.position.set(-0.4, 1.23, -2.6); scene.add(cp);
  const TT = V(1.7, 0.74, -0.5); // test table top centre
  const mejaSign = (() => { const tex = makeTextTexture('MEJA UJI', { w: 512, h: 160, font: 'bold 96px Baloo2' }); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.19), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(1.7, 0.6, -0.08); scene.add(m); return m; })();
  // magnets + attachables
  const mag = magnet(); scene.add(mag); const mag2 = magnet(0.26, 0.11); scene.add(mag2); mag2.visible = false;
  const spoons = [0, 1, 2].map((i) => { const s = spoon(); s.scale.setScalar(1.6); scene.add(s); return s; });
  const tSpoon = spoon(); tSpoon.rotation.z = Math.PI / 2; scene.add(tSpoon); const tNail = nail(); scene.add(tNail);
  const tWood = box(0.14, 0.14, 0.14, plastic(0x9a6a3e)); scene.add(tWood); const tPlast = box(0.14, 0.14, 0.14, plastic(0xff8ad0, { roughness: 0.25 })); scene.add(tPlast);
  // gag: giant hungry black block above the counter
  const gag = new THREE.Group(); scene.add(gag); gag.position.set(0.5, 1.55, -2.0); gag.visible = false;
  { const b = box(0.9, 0.9, 0.9, plastic(0x1b1b1f)); gag.add(b); const eyeM = plastic(0xffffff); for (const s of [-1, 1]) { const e = box(0.16, 0.16, 0.05, eyeM); e.position.set(s * 0.22, 0.2, 0.46); gag.add(e); const p = box(0.07, 0.07, 0.06, plastic(0x111111)); p.position.set(s * 0.22 + 0.02, 0.18, 0.47); gag.add(p); }
    const mouth = new THREE.Group(); mouth.position.set(0, -0.12, 0.46); gag.add(mouth); const jaw = box(0.5, 0.26, 0.08, plastic(0xff3b3b)); jaw.position.y = -0.13; mouth.add(jaw); for (let i = 0; i < 4; i++) { const th = box(0.08, 0.1, 0.06, eyeM); th.position.set(-0.18 + i * 0.12, -0.04, 0.04); mouth.add(th); } gag.userData.mouth = mouth;
    const sp = [0, 1, 2, 3].map((i) => { const s = spoon(); s.position.set(-0.4 + i * 0.25, 0.1, 0.6); s.rotation.z = -0.4; gag.add(s); return s; }); gag.userData.spoons = sp; }
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: magnetDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // ---- anchors ----
  const P_HOOK = [0.3, 0, -3.4], P_OUT = [-0.5, 0, -3.5];
  const K_HOOK = [0.7, 0, -1.7], B_HOOK = [-0.3, 0, -1.6], B_TAB = [0.3, 0, -1.75], L_HOOK = [-1.3, 0, -1.95], L_TAB = [0.25, 0, -0.35];
  const wp = (a, t, extra = {}) => ({ t, x: a[0], z: a[2], y: a[1], ...extra });
  const bimaPath = [wp(B_HOOK, 0), wp(B_HOOK, 11.8), wp(B_TAB, 12.3), wp(B_TAB, 99)];
  const lunaPath = [wp(L_HOOK, 0), wp(L_HOOK, 10.6), wp([-1.0, 0, -0.9], 11.0), wp(L_TAB, 11.6), wp(L_TAB, 99)];
  const kwekPath = [wp(K_HOOK, 0), wp(K_HOOK, 11.9), wp([1.6, 0, -1.85], 12.45, { hop: 0.25 }), wp([1.6, 0.47, -1.35], 12.7, { hop: 0.3 }), wp([1.6, 0.74, -0.55], 12.95), wp([1.6, 0.74, -0.55], 13.3), wp([1.3, 0.74, -0.55], 13.5), wp([1.3, 0.74, -0.55], 14.3), wp([1.55, 0.74, -0.55], 14.6), wp([1.55, 0.74, -0.55], 15.4), wp([1.8, 0.74, -0.55], 15.7), wp([1.8, 0.74, -0.55], 16.5), wp([2.05, 0.74, -0.55], 16.8), wp([2.05, 0.74, -0.55], 18.0), wp([1.5, 0.74, -0.6], 18.4), wp([1.5, 0.74, -0.6], 18.7), wp([2.0, 0.74, -0.45], 19.0), wp([2.0, 0.74, -0.45], 27.45), wp([1.0, 0, 0.35], 27.7, { hop: 0.3 }), wp([0.9, 0, -0.6], 27.8), wp([0.7, 0, -1.7], 28.0), wp([0.4, 1.23, -2.6], 28.2, { hop: 0.35 }), wp([0.4, 1.23, -2.6], 99)];
  const blokPath = [wp(P_HOOK, 0), wp(P_HOOK, 28.25), wp(P_OUT, 28.6), wp(P_OUT, 99)];
  const holoPos = () => V(0.9, 2.3, -1.0);

  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK: front-left of the warung, looking along the counter: spoons fly from the cup to Kwek's black block; Pak Blok gapes
      const k = ease.out(seg(t, 0.9, 2.6)); pos = mix(V(1.1, 1.15, 0.5), V(1.0, 1.1, 0.2), k); look = mix(V(0.35, 0.95, -2.3), V(0.4, 0.95, -2.3), k); fov = fovFor(35);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.2) { // TEBAKAN: medium on Bima; WHIP to the hungry block chewing spoons above the counter
      const k = ease.io(seg(t, 6.9, 7.2)); pos = mix(V(-0.3, 1.3, 0.6), V(0.3, 1.5, 0.4), k); look = mix(V(-0.3, 1.1, -1.6), V(0.5, 1.45, -2.0), k); fov = fovFor(40);
    } else if (t < 11.85) { // PETUNJUK: Pak Blok behind the counter takes his spoons back; ZOOM OBJEK: the four test objects on the table, frontal from above
      const k = ease.io(seg(t, 11.0, 11.35)); pos = mix(V(1.2, 1.9, -0.4), V(1.7, 1.85, 0.3), k); look = mix(V(0.2, 1.2, -3.3), V(1.65, 0.76, -0.35), k); fov = lerp(fovFor(50), fovFor(45), k);
    } else if (t < 13.1) { const k = ease.out(seg(t, 11.85, 13.1)); pos = mix(V(0.25, 1.42, 1.65), V(0.25, 1.4, 1.5), k); look = V(0.25, 1.3, -0.35); fov = fovFor(85); }
    else if (t < 18.3) { // EKSPERIMEN: Kwek on the test table with the magnet, four objects along the front edge; slow push-in
      const k = seg(t, 13.1, 18.3); pos = mix(V(1.7, 1.55, 1.6), V(1.7, 1.45, 1.3), k); look = V(1.7, 0.82, -0.4); fov = fovFor(40);
    } else if (t < 21.2) { // KUTUB: over the table toward Luna's hand; magnet #2 slides to and away
      const k = ease.out(seg(t, 18.3, 21.2)); pos = mix(V(2.0, 1.5, 1.0), V(1.9, 1.45, 0.9), k); look = V(1.25, 0.85, -0.45); fov = fovFor(42);
    } else if (t < 23.0) { // KWEK KETARIK: from the south-east; Kwek slides across the table to the magnet
      const k = ease.out(seg(t, 21.2, 23.0)); pos = mix(V(2.7, 1.35, 1.3), V(2.6, 1.3, 1.15), k); look = V(1.6, 0.95, -0.45); fov = fovFor(32);
    } else if (t < 24.6) { const k = ease.out(seg(t, 23.0, 24.6)); pos = mix(V(1.7, 1.5, 1.0), V(1.65, 1.55, 0.9), k); look = V(0.6, 1.3, -0.6); fov = fovFor(40); }
    else if (t < 26.3) { const k = ease.io(seg(t, 24.6, 25.1)); const hp = holoPos(); pos = mix(V(1.65, 1.55, 0.9), hp.clone().add(V(0, 0, 2.1)), k); look = mix(V(0.6, 1.3, -0.6), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(40), fovFor(95), k); }
    else if (t < 27.5) { const k = ease.out(seg(t, 26.3, 27.4)); pos = mix(V(2.1, 1.65, 0.7), V(2.0, 1.6, 0.6), k); look = V(0.3, 1.35, -1.0); fov = fovFor(35); }
    else { // OUTRO: over the counter toward the fridge; Kwek yanked onto the door; Pak Blok racks spoons on him; CRANE OUT
      const k = ease.io(seg(t, 29.2, 30)); const pan = ease.io(seg(t, 27.95, 28.35)); pos = mix(V(-1.1, 1.75, -0.9), V(1.5, 3.6, 3.5), k); look = mix(mix(V(-0.3, 1.35, -3.2), V(-1.65, 1.5, -3.8), pan), V(-0.6, 1.2, -2.5), k); fov = lerp(fovFor(40), fovFor(35), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 25.1 && t < 26.3)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  const tmp = new THREE.Vector3();
  // attachment helper: world rest → snap (0.15 s) → riding on the magnet at a local offset
  const ride = (obj, offset, rotY) => { const p = mag.localToWorld(V(offset[0], offset[1], offset[2])); obj.position.copy(p); obj.rotation.set(0, mag.rotation.y + (rotY || 0), obj.rotation.z); return p; };
  function placeAttachable(obj, t, rest, restRot, attachT, offset, rotY, detachT, rest2, snapDur = 0.15) {
    if (t < attachT) { obj.position.set(...rest); obj.rotation.set(restRot[0], restRot[1], restRot[2]); return; }
    if (detachT !== undefined && t >= detachT) { const k = ease.out(seg(t, detachT, detachT + 0.25)); const from = mag.localToWorld(V(offset[0], offset[1], offset[2])); obj.position.copy(from).lerp(V(...rest2), k); obj.rotation.set(restRot[0], restRot[1], restRot[2]); return; }
    const target = mag.localToWorld(V(offset[0], offset[1], offset[2])); const k = ease.in(seg(t, attachT, attachT + snapDur)); obj.position.copy(V(...rest)).lerp(target, k); obj.rotation.set(restRot[0] * (1 - k), lerp(restRot[1], mag.rotation.y + (rotY || 0), k), restRot[2]);
  }

  function update(t) {
    W.update(t); const c = cameraAt(t);
    W.setSunAt(V(-0.45, 0.8, -0.4), t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(1.25, 0.13, 0.25); W.gold.scale.setScalar(0.5); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    // gag block
    gag.visible = t >= 7.0 && t < 8.85; if (gag.visible) { const sc = ease.back(seg(t, 7.0, 7.3)) * (1 - ease.in(seg(t, 8.6, 8.85))); gag.scale.setScalar(Math.max(0.001, sc)); gag.rotation.z = Math.sin(t * 6) * 0.06; gag.userData.mouth.rotation.x = -0.6 * Math.abs(Math.sin(t * 9)); gag.userData.spoons.forEach((s, i) => { const t0 = 7.1 + i * 0.3; const k = ease.in(seg(t, t0, t0 + 0.2)); s.visible = t >= t0 - 0.1 && k < 1; s.position.set(-0.4 + i * 0.25 + (0.4 - i * 0.25) * k, 0.1 - 0.2 * k, 0.6 - 0.4 * k); }); }

    // ---- PAK BLOK ---- (behind the counter; reaches over for his spoons; points at the table; outro: racks spoons on Kwek)
    blok.resetPose(); { const p = pathAt(blokPath, t); blok.group.position.set(p.x, p.y, p.z); const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (p.moving) { blok.group.rotation.y = Math.atan2(p.dx, p.dz); walk(blok, t, 1, 2.0); } else idle(blok, t, 3.1);
      if (t < 6) { blok.group.rotation.y = 0.35; const k = ease.back(seg(t, 0.45, 0.75)); P.armL.rotation.x = -1.9 * k; P.armR.rotation.x = -1.9 * k; P.armL.rotation.z = 0.5 * k; P.armR.rotation.z = -0.5 * k; P.torsoG.rotation.x = -0.1 * k; P.headP.rotation.z = 0.15 * k; expr = t >= 0.45 ? 'kaget' : 'senyum'; if (t >= 1.0) { P.headP.rotation.y = -0.4 * Math.sin((t - 1.0) * 10) * (1 - seg(t, 1.9, 2.3)); } } // "SENDOKKU ke mana": head whips side to side
      else if (t < 9.2) { blok.group.rotation.y = 0.35; expr = 'serius'; }
      else if (t < 11.85) { blok.group.rotation.y = 0.3; expr = 'serius'; const reach = ease.io(seg(t, 9.25, 9.5)) * (1 - ease.io(seg(t, 9.95, 10.2))); P.torsoG.rotation.x = 0.35 * reach; P.armR.rotation.x = -1.5 * reach; P.armR.rotation.z = -0.9 * reach; P.headP.rotation.y = -0.5 * reach; // leans over the counter toward the magnet
        const pt = ease.back(seg(t, 10.35, 10.65)) * (1 - ease.io(seg(t, 11.5, 11.8))); P.armR.rotation.x = lerp(P.armR.rotation.x, -1.4, pt); P.armR.rotation.z = lerp(P.armR.rotation.z, -0.75, pt); P.headP.rotation.y = lerp(P.headP.rotation.y, -0.6, pt); if (pt > 0.5) expr = 'senang'; } // "BENDA LAIN": points at the test table
      else if (t < 27.5) { blok.group.rotation.y = 0.5; expr = t >= 21.9 && t < 23.0 ? 'kaget' : (t >= 26.3 ? 'senang' : 'senyum'); if (t >= 17.0 && t < 17.6) { P.headP.rotation.z = -0.15; } }
      else { if (!p.moving) { blok.group.rotation.y = -1.4; expr = 'senang'; [28.6, 28.85, 29.1].forEach((t0) => { const k = Math.sin(clamp01((t - (t0 - 0.25)) / 0.4) * Math.PI); if (k > 0) { P.armR.rotation.x = -1.3 * k; P.armR.rotation.z = -0.2 * k; P.torsoG.rotation.x = 0.15 * k; } }); if (t >= 29.3) { P.armL.rotation.x = -0.5; P.armR.rotation.x = -0.5; P.armL.rotation.z = 0.4; P.armR.rotation.z = -0.4; P.headP.rotation.z = 0.15; } } } // racks spoons on Kwek, then "ta-da"
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, p.y, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      if (t < 10.6) { luna.group.rotation.y = 1.3; expr = t >= 0.6 && t < 3 ? 'kaget' : 'serius'; if (t >= 0.6 && t < 3) { const k = ease.back(seg(t, 0.6, 0.9)); Lp.armR.rotation.x = -1.3 * k; Lp.armR.rotation.z = -0.3 * k; Lp.torsoG.rotation.x = -0.08 * k; } if (t >= 7.0 && t < 8.85) Lp.headP.rotation.y = -0.4; }
      else if (t < 13.1) { if (!p.moving) { luna.group.rotation.y = 0.0; const k = ease.back(seg(t, 11.9, 12.2)); Lp.armR.rotation.z = -1.35 * k; Lp.armR.rotation.x = -0.2 * k; Lp.headP.rotation.y = -0.35 * k * (1 - ease.io(seg(t, 12.5, 12.8))); Lp.torsoG.rotation.x = 0.06 * k; expr = 'senang'; } } // "Coba dulu": points sideways at the table
      else if (t < 18.3) { luna.group.rotation.y = Math.PI / 2; Lp.headP.rotation.x = 0.12; expr = 'senang'; const pts = [[13.4, 14.3], [14.6, 15.4], [15.7, 16.5], [16.8, 18.0]]; pts.forEach(([a, b], i) => { const k = ease.back(seg(t, a, a + 0.25)) * (1 - ease.io(seg(t, b - 0.15, b))); if (k > 0) { Lp.armR.rotation.x = -1.15 * k; Lp.armR.rotation.z = (-0.1 - i * 0.12) * k; Lp.headP.rotation.y = (-0.1 - i * 0.1) * k; } }); if (t >= 16.95 && t < 17.6) expr = 'kaget'; } // names each object, hand sweeping along the table
      else if (t < 23.0) { luna.group.rotation.y = Math.PI / 2; const hold = ease.back(seg(t, 18.35, 18.6)); Lp.armR.rotation.x = -1.3 * hold; Lp.armR.rotation.z = -0.1; expr = 'senang'; if (t >= 19.55 && t < 20.0) { Lp.armR.rotation.y = -Math.PI * ease.io(seg(t, 19.55, 19.9)); } else if (t >= 20.0) Lp.armR.rotation.y = -Math.PI; // flips the magnet on "satunya"
        if (t >= 21.2) { Lp.armR.rotation.x = lerp(-1.3, -1.75, ease.io(seg(t, 21.15, 21.35))); expr = t >= 21.9 ? 'kaget' : 'senang'; if (t >= 21.9) { Lp.torsoG.rotation.x = 0.1 + 0.03 * Math.sin(t * 20); Lp.headP.rotation.z = -0.15; } } }
      else { luna.group.rotation.y = t < 26.3 ? Math.PI / 2 : lerp(Math.PI / 2, 0.8, ease.io(seg(t, 26.3, 26.6))); const up = ease.io(seg(t, 23.0, 23.4)); Lp.armR.rotation.x = lerp(-1.75, -2.0, up); Lp.armR.rotation.y = -Math.PI; Lp.armL.rotation.x = lerp(-0.9, -1.5, up); Lp.armL.rotation.z = lerp(0.25, -0.1, up); bk.rotation.set(0.15, 0, 0); bk.position.set(0.1, -0.02, 0.1); bk.userData.open(up);
        expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 26.3) { const jerk = Math.sin(clamp01((t - 26.3) / 0.3) * Math.PI); Lp.armR.rotation.x = -2.0 + 0.6 * jerk; Lp.armR.rotation.y = 0; Lp.armR.rotation.z = -0.3; Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.4, 26.7)); } // pulls Kwek off, cheers
        if (t >= 27.5) { luna.group.rotation.y = -0.9; Lp.armR.rotation.x = -0.4; Lp.armR.rotation.z = -0.2; Lp.armL.rotation.x = -0.9; bk.userData.open(0); expr = 'senang'; } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, p.y, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 6) { bima.group.rotation.y = 1.2; expr = t >= 0.5 ? 'kaget' : 'senyum'; const k = ease.back(seg(t, 0.5, 0.8)); Bp.armL.rotation.x = -1.6 * k; Bp.armL.rotation.z = 0.5 * k; Bp.torsoG.rotation.x = -0.1 * k; Bp.headP.rotation.x = -0.1 * k; } // hands to cheeks-ish: left arm up in shock
      else if (t < 9.2) { bima.group.rotation.y = 0.1; expr = 'senang'; const k = ease.back(seg(t, 6.25, 6.55)); Bp.armR.rotation.x = -1.3 * k; Bp.armR.rotation.z = -0.9 * k; Bp.headP.rotation.y = -0.45 * k; const k2 = ease.back(seg(t, 6.9, 7.2)); Bp.armL.rotation.x = -0.6 * k2; Bp.armL.rotation.z = 0.3 * k2; Bp.torsoG.rotation.x = -0.1 * k2; if (t >= 7.4 && t < 8.85) { Bp.armL.rotation.x = -0.6 - 0.2 * Math.sin(t * 8); } if (t >= 8.85) expr = 'kaget'; } // "LAPAR": points at the block, then rubs tummy
      else if (t < 11.85) { bima.group.rotation.y = 1.0; expr = 'serius'; Bp.headP.rotation.y = -0.4 * ease.io(seg(t, 10.9, 11.2)); }
      else if (t < 21.2) { if (!p.moving) { bima.group.rotation.y = 0.9; Bp.headP.rotation.x = 0.12; expr = 'senyum'; if (t >= 13.55 && t < 14.0) { Bp.armR.rotation.x = -0.9; Bp.armR.rotation.z = -0.3; expr = 'senang'; } if (t >= 16.95 && t < 17.6) { expr = 'kaget'; const k = ease.back(seg(t, 16.95, 17.15)); Bp.torsoG.rotation.x = -0.12 * k; Bp.armL.rotation.x = -1.2 * k; Bp.armL.rotation.z = 0.4 * k; } if (t >= 20.0 && t < 20.6) { Bp.headP.rotation.z = 0.2 * ease.io(seg(t, 20.0, 20.3)); } } }
      else if (t < 27.5) { bima.group.rotation.y = t < 26.3 ? 0.9 : lerp(0.9, 0.5, ease.io(seg(t, 26.3, 26.6))); expr = t < 23.0 ? 'kaget' : (t < 26.0 ? 'senyum' : 'senang'); const k = ease.back(seg(t, 21.3, 21.6)); Bp.armR.rotation.x = -1.5 * k; Bp.armR.rotation.z = -0.5 * k; Bp.torsoG.rotation.x = 0.12 * k; // "Kwek!": points at the sliding Kwek
        if (t >= 21.9 && t < 23.0) { const k2 = ease.back(seg(t, 21.95, 22.2)); Bp.armL.rotation.x = -2.3 * k2; Bp.armL.rotation.z = 0.3 * k2; Bp.armR.rotation.x = lerp(-1.5, -2.3, k2); Bp.armR.rotation.z = lerp(-0.5, -0.3, k2); Bp.headP.rotation.x = -0.15 * k2; } // "KETARIK": both hands to head
        if (t >= 26.3) { const k3 = ease.back(seg(t, 26.3, 26.6)); Bp.armR.rotation.x = -1.6 * k3; Bp.armR.rotation.z = -0.5 * k3; } }
      else { bima.group.rotation.y = -0.9; expr = t < 29.0 ? 'senyum' : 'senang'; if (t >= 29.0) { const k = ease.back(seg(t, 29.0, 29.3)); Bp.armL.rotation.x = -2.2 * k; Bp.armR.rotation.x = -2.2 * k; } }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- KWEK ----
    kwek.resetPose(); let kwekStuckMag = false, kwekFridge = false; { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0; kwek.group.rotation.x = 0;
      const holdMag = (k = 1) => { K.wingR.rotation.z = 1.25 * k; K.wingR.rotation.x = -0.9 * k; };
      if (t < 11.9) { kwek.group.rotation.y = 0.45; kwekIdle(kwek, t, 0.4); holdMag(); led = t < 0.35 ? 'happy' : (t < 1.0 ? 'normal' : (t < 3 ? 'q' : 'normal')); if (t >= 0.5 && t < 1.3) { K.headP.rotation.x = -0.25; K.headP.rotation.z = 0.15 * Math.sin((t - 0.5) * 12); } if (t >= 7.0 && t < 8.85) { K.headP.rotation.x = -0.45; led = 'q'; } if (t >= 9.5 && t < 10.2) { K.bodyG.rotation.x = -0.1; led = 'sad'; } if (t >= 10.4 && t < 11.9) { led = 'q'; K.headP.rotation.y = -0.5 * ease.io(seg(t, 10.4, 10.7)); } }
      else if (t < 13.3) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.9, 3.2); } else { kwek.group.rotation.y = p.hop ? smoothAngle('kw', 0.3, 0.3) : 0; kwekIdle(kwek, t, 0.4); if (p.hop) { K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } } holdMag(); led = 'happy'; }
      else if (t < 18.3) { kwek.group.rotation.y = 0; if (p.moving) kwekRun(kwek, t, 0.5, 3.0); else kwekIdle(kwek, t, 0.3); holdMag(); K.wingR.rotation.x = -1.35; K.headP.rotation.x = 0.35; led = 'normal'; // holds the magnet forward-down over the objects
        if (t >= 13.55 && t < 14.0) led = 'happy'; if (t >= 14.8 && t < 15.3) { led = 'q'; K.headP.rotation.z = 0.25; } if (t >= 15.9 && t < 16.4) { led = 'q'; K.headP.rotation.z = -0.25; } if (t >= 16.95 && t < 17.8) { led = 'panic'; const k = Math.sin(clamp01((t - 16.95) / 0.35) * Math.PI); K.bodyG.rotation.x = -0.25 * k; K.headP.rotation.x = -0.3 * k; kwek.group.position.z += 0.1 * k; } } // the nail hits hard: Kwek recoils
      else if (t < 21.2) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.6, 3.0); } else { kwek.group.rotation.y = t < 18.7 ? -Math.PI / 2 : -Math.PI / 2; kwekIdle(kwek, t, 0.4); } if (t < 18.5) holdMag(); else if (t < 18.7) { K.wingR.rotation.z = 1.4; K.wingR.rotation.x = -1.5; } led = t >= 18.9 && t < 19.3 ? 'happy' : (t >= 20.0 && t < 20.5 ? 'q' : 'normal'); if (t >= 20.0 && t < 20.5) K.headP.rotation.z = -0.25; }
      else if (t < 26.3) { kwek.group.rotation.y = -Math.PI / 2; led = 'normal';
        const slide = ease.in(seg(t, 21.3, 21.9)); kwek.group.position.x = lerp(2.0, 1.62, slide); K.bodyG.rotation.x = 0.35 * slide * (1 - seg(t, 21.9, 22.2)); K.footL.rotation.x = Math.sin(t * 40) * 0.5 * slide; K.footR.rotation.x = -Math.sin(t * 40) * 0.5 * slide; K.wingL.rotation.z = -0.8 * slide; K.wingR.rotation.z = 0.8 * slide; if (slide > 0.05) led = 'q';
        if (t >= 21.9) { kwekStuckMag = true; led = t < 23.0 ? 'panic' : 'dizzy'; const fl = Math.sin(t * 24); K.wingL.rotation.z = -1.2 + 0.4 * fl; K.wingR.rotation.z = 1.2 - 0.4 * fl; K.footL.rotation.x = 0.6 * Math.sin(t * 18); K.footR.rotation.x = -0.6 * Math.sin(t * 18); } }
      else if (t < 27.45) { kwek.group.rotation.y = -Math.PI / 2; const drop = ease.in(seg(t, 26.3, 26.55)); kwek.group.position.set(lerp(1.5, 1.8, drop), lerp(1.15, 0.74, drop) + Math.sin(drop * Math.PI) * 0.15, lerp(-0.45, -0.55, drop)); kwekIdle(kwek, t, 0.4); if (t < 26.5) { K.wingL.rotation.z = -1.2; K.wingR.rotation.z = 1.2; } led = t < 26.6 ? 'dizzy' : 'happy'; const land = Math.sin(clamp01((t - 26.5) / 0.3) * Math.PI); K.bodyG.position.y = 0.05 - 0.04 * land; }
      else if (t < 28.2) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.9, 3.4); } else { kwek.group.rotation.y = smoothAngle('kw', p.hop ? Math.atan2(p.dx, p.dz) : -2.4, 0.4); kwekIdle(kwek, t, 0.4); if (p.hop) { K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } } led = 'happy'; }
      else { kwekFridge = true; const k = ease.in(seg(t, 28.2, 28.35)); kwek.group.position.copy(V(0.4, 1.23, -2.6).lerp(V(-1.7, 1.3, -3.49), k)); kwek.group.rotation.y = lerp(-2.4, Math.PI, k); led = k < 1 ? 'panic' : (t < 29.2 ? 'panic' : 'sad');
        if (k >= 1) { const fl = Math.sin(t * 22); K.wingL.rotation.z = -1.1 + 0.5 * fl; K.wingR.rotation.z = 1.1 - 0.5 * fl; K.footL.rotation.x = 0.7 * Math.sin(t * 16); K.footR.rotation.x = -0.7 * Math.sin(t * 16); kwek.group.position.y += 0.02 * Math.sin(t * 22); if (t >= 29.2) { K.wingL.rotation.z = -0.3; K.wingR.rotation.z = 0.3; K.footL.rotation.x = 0; K.footR.rotation.x = 0; } } }
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- MAGNET placement (world space): Kwek's wing until 18.45, then Luna's hand ----
    { let holder, fwd; if (t < 18.45) { kwek.group.updateMatrixWorld(true); kwek.parts.wingR.getWorldPosition(tmp); const yaw = kwek.group.rotation.y; fwd = V(Math.sin(yaw), 0, Math.cos(yaw)); const down = t >= 13.3 && t < 18.3 ? 0.18 : 0.08; mag.position.copy(tmp).addScaledVector(fwd, 0.3).add(V(0, -down, 0)); mag.rotation.set(0, yaw + Math.PI / 2, 0); mag.rotation.x = t >= 13.3 && t < 18.3 ? 0.0 : 0; }
      else { luna.group.updateMatrixWorld(true); luna.parts.handR.getWorldPosition(tmp); const flip = t >= 19.55 ? Math.PI * ease.io(seg(t, 19.55, 19.9)) : 0; const yaw = luna.group.rotation.y; fwd = V(Math.sin(yaw), 0, Math.cos(yaw)); mag.position.copy(tmp).addScaledVector(fwd, 0.12).add(V(0, -0.03, 0)); mag.rotation.set(0, yaw + Math.PI / 2 + flip, 0); }
    }
    // Kwek stuck beak-first on the magnet: override his position from the magnet's +x (red) tip
    if (kwekStuckMag) { const tip = mag.localToWorld(V(mag.userData.len / 2, 0, 0)); kwek.group.position.set(tip.x + 0.46, tip.y - 0.56, tip.z); kwek.group.rotation.y = -Math.PI / 2; }
    // spoons: hook snap → back to the cup at 9.5 → outro racked on Kwek
    spoons.forEach((s, i) => { const rest = [-0.46 + i * 0.07, 1.33, -2.62 + (i % 2) * 0.05]; const restRot = [0, 0, 0.12 * (i - 1)];
      if (t >= 28.6 + i * 0.25) { const k = ease.io(seg(t, 28.6 + i * 0.25, 28.6 + i * 0.25 + 0.2)); kwek.group.updateMatrixWorld(true); const onK = kwek.group.localToWorld(V(-0.16 + i * 0.16, 0.42 + (i % 2) * 0.06, -0.28)); s.position.copy(V(...rest)).lerp(onK, k); s.rotation.set(0, Math.PI, 0.1 * (i - 1)); return; }
      placeAttachable(s, t, rest, restRot, 0.4 + i * 0.2, [0.1, -0.04 + i * 0.03, -0.09 + i * 0.09], Math.PI / 2, 9.5, rest, 0.18); });
    // test objects on the table's front edge
    placeAttachable(tSpoon, t, [1.3, 0.77, -0.22], [0, 0.2, Math.PI / 2], 13.55, [0.0, -0.16, 0.0], 0, 18.4, [1.35, 0.77, -0.8]);
    placeAttachable(tNail, t, [2.05, 0.765, -0.22], [0, 0.15, 0], 16.95, [0.0, -0.1, -0.08], Math.PI / 2, 18.4, [1.5, 0.765, -0.82], 0.08);
    tWood.position.set(1.55, 0.81, -0.22); tPlast.position.set(1.8, 0.81, -0.22); tWood.rotation.y = 0.2 + (t >= 14.75 && t < 15.1 ? 0.15 * Math.sin((t - 14.75) * 30) : 0); tPlast.rotation.y = -0.15 + (t >= 15.85 && t < 16.2 ? 0.15 * Math.sin((t - 15.85) * 30) : 0);
    tSpoon.visible = tNail.visible = tWood.visible = tPlast.visible = t >= 11.0; [tSpoon, tWood, tPlast, tNail].forEach((o, i) => { const k = ease.back(seg(t, 11.05 + i * 0.1, 11.3 + i * 0.1)); o.scale.setScalar(Math.max(0.001, t < 11.6 ? k : 1)); });
    // magnet #2: pops in 18.5, pulled to Luna's magnet 18.85–19.05, pushed away 20.0–20.3
    mag2.visible = t >= 18.5; { const k0 = ease.back(seg(t, 18.5, 18.75)); mag2.scale.setScalar(Math.max(0.001, k0)); const a = ease.in(seg(t, 18.85, 19.05)), b = ease.out(seg(t, 20.0, 20.3)); const tip = mag.localToWorld(V(mag.userData.len / 2, 0, 0)); const pulled = V(tip.x + 0.14, 0.795, tip.z); let pos = V(1.6, 0.795, -0.5).lerp(pulled, a); if (b > 0) pos = pulled.clone().lerp(V(2.1, 0.795, -0.62), b); mag2.position.copy(pos); mag2.rotation.y = a > 0.5 ? (t >= 20.0 ? Math.PI + 0.3 * b : Math.PI) : 0.4 * (1 - a); if (t >= 19.9 && t < 20.0) mag2.rotation.z = 0.1 * Math.sin(t * 60); else mag2.rotation.z = 0; }
    mejaSign.visible = t >= 11.0;
    // hologram
    holo.visible = t >= 24.6 && t < 27.4; if (holo.visible) { const k = ease.back(seg(t, 24.6, 25.3)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 27.0) holo.scale.multiplyScalar(1 - seg(t, 27.0, 27.4)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['SENDOKNYA', 'KABUR?!'], t, -0.4, { size: 84, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.5) OV.drawEpisodeTag(ctx, 'EP 8 · Magnet Mencuri Sendok Warung', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    const verdicts = [[13.6, 'NEMPEL!', 205], [14.8, 'TIDAK', 305], [15.9, 'TIDAK', 405], [17.0, 'NEMPEL KERAS!', 505]];
    verdicts.forEach(([t0, s, x]) => { if (t >= t0 && t < 18.3) OV.drawSticker(ctx, s, t, t0, { x, y: 700 - (s.length > 6 ? 40 : 0), size: s.length > 6 ? 30 : 36, rot: -0.05, hold: 1.0 }); });
    if (t >= 18.9 && t < 19.7) OV.drawSticker(ctx, 'TARIK ←', t, 18.9, { x: 360, y: 640, size: 60, rot: -0.06, hold: 0.6 });
    if (t >= 20.05 && t < 21.1) OV.drawSticker(ctx, 'DORONG →', t, 20.05, { x: 380, y: 640, size: 60, rot: 0.06, hold: 0.8 });
    if (t >= 16.9 && t < 21.2) OV.drawSmall(ctx, 'Nempel: besi (sendok, paku) · Tidak: kayu, plastik', t, 16.9, { x: 40, y: 190, size: 27, fill: '#8fc2ff' });
    if (t >= 26.3 && t < 28.0) OV.drawSticker(ctx, 'MAGNET', t, 26.3, { x: 360, y: 330, size: 104, rot: -0.07, hold: 1.6 });
    if (t >= 28.3) { OV.drawSmall(ctx, 'Coba di rumah: tes magnet kulkas ke 5 benda. Mana nempel?', t, 28.3, { x: 40, y: 845, size: 23 }); if (t >= 29.0) OV.drawSmall(ctx, 'Episode berikutnya: Sungai Jadi Keruh!', t, 29.0, { x: 40, y: 890, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
