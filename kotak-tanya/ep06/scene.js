// KOTAK TANYA — Episode 6 "Tanaman Pos Ronda Layu" — deterministic render(t). Pos ronda jadi ruangan berdinding dengan satu jendela: pot segar di sudut terang vs pot layu di sudut gelap; KOTAK A dekat jendela / KOTAK B di lemari; time-lapse 3 hari; kata kunci CAHAYA.
import * as THREE from '/node_modules/three/build/three.module.js';
import { createHuman, createKwek, idle, walk, blinkOn, kwekRun, kwekIdle, ease, seg, lerp, clamp01, box, plastic } from '/lib/avatar.js';
import { buildWorld, book, logoStage, makeTextTexture, testBox } from '/lib/world.js';
import * as OV from '/lib/overlay.js';

const fovFor = (mm) => 2 * Math.atan(Math.tan(Math.atan(18 / mm)) * 16 / 9) * 180 / Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a.clone().lerp(b, k);
function pathAt(path, t) {
  if (t <= path[0].t) return { x: path[0].x, z: path[0].z, y: path[0].y || 0, moving: 0, dx: 0, dz: 1 };
  for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1]; if (t >= a.t && t <= b.t) { const k = (t - a.t) / (b.t - a.t); const kk = a.ease === 'lin' ? k : ease.io(k); const dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz); return { x: a.x + dx * kk, z: a.z + dz * kk, y: lerp(a.y || 0, b.y || 0, kk), moving: d > 0.01 ? 1 : 0, dx: d > 0.01 ? dx / d : 0, dz: d > 0.01 ? dz / d : 1 }; } }
  const l = path.at(-1); return { x: l.x, z: l.z, y: l.y || 0, moving: 0, dx: 0, dz: 1 };
}
let damp = {}; const smoothAngle = (key, target, k = 0.25) => { if (damp[key] === undefined) damp[key] = target; let d = target - damp[key]; d = Math.atan2(Math.sin(d), Math.cos(d)); damp[key] += d * k; return damp[key]; };

function faceTexture(sad) { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#101828'; for (const ex of [88, 168]) { x.beginPath(); x.arc(ex, sad ? 110 : 100, 16, 0, Math.PI * 2); x.fill(); } x.strokeStyle = '#101828'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); if (sad) { x.moveTo(90, 190); x.quadraticCurveTo(128, 150, 166, 190); x.stroke(); x.beginPath(); x.moveTo(60, 70); x.lineTo(104, 84); x.stroke(); x.beginPath(); x.moveTo(196, 70); x.lineTo(152, 84); x.stroke(); x.fillStyle = '#7fc4ff'; x.beginPath(); x.ellipse(180, 150, 8, 14, 0, 0, Math.PI * 2); x.fill(); } else { x.moveTo(84, 160); x.quadraticCurveTo(128, 205, 172, 160); x.stroke(); x.fillStyle = 'rgba(255,120,140,0.55)'; for (const ex of [62, 194]) { x.beginPath(); x.arc(ex, 150, 16, 0, Math.PI * 2); x.fill(); } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function lightDiagramTexture() { // hologram: AIR + CAHAYA → daun masak MAKANAN; tanpa cahaya → lapar
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // sun top-right, drop top-left, leaf centre
  x.fillStyle = '#ffd60a'; x.beginPath(); x.arc(600, 150, 60, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#ffd60a'; x.lineWidth = 10; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(600 + Math.cos(a) * 78, 150 + Math.sin(a) * 78); x.lineTo(600 + Math.cos(a) * 105, 150 + Math.sin(a) * 105); x.stroke(); }
  x.fillStyle = '#7fc4ff'; x.beginPath(); x.moveTo(170, 80); x.quadraticCurveTo(240, 170, 170, 220); x.quadraticCurveTo(100, 170, 170, 80); x.fill();
  x.strokeStyle = '#ffffff'; x.lineWidth = 12; x.beginPath(); x.moveTo(210, 250); x.lineTo(330, 350); x.stroke(); x.beginPath(); x.moveTo(540, 230); x.lineTo(430, 340); x.stroke();
  x.fillStyle = '#34c759'; x.beginPath(); x.moveTo(384, 300); x.quadraticCurveTo(560, 330, 384, 520); x.quadraticCurveTo(208, 330, 384, 300); x.fill(); x.strokeStyle = '#1f8f3a'; x.lineWidth = 8; x.beginPath(); x.moveTo(384, 320); x.lineTo(384, 500); x.stroke();
  x.fillStyle = '#ffffff'; x.font = 'bold 38px Baloo2'; x.fillText('AIR', 170, 262); x.fillText('CAHAYA', 600, 275); x.fillText('= MAKANAN', 384, 565);
  x.fillStyle = '#4df0ff'; x.font = 'bold 128px Baloo2'; x.fillText('CAHAYA', S / 2, 680);
  x.font = 'bold 32px Baloo2'; x.fillStyle = '#ff6b6b'; x.fillText('tanpa cahaya → pucat & lapar', S / 2, 730);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function pottedPlant(sad) { // pot + stem + two leaf "arms" + flower head with a face
  const g = new THREE.Group(); const pot = box(0.4, 0.36, 0.4, plastic(0xc8643c)); pot.position.y = 0.18; g.add(pot); const soil = box(0.34, 0.04, 0.34, plastic(0x5a3b22)); soil.position.y = 0.37; g.add(soil);
  const bend = new THREE.Group(); bend.position.y = 0.37; g.add(bend);
  const col = sad ? 0xb9c77a : 0x3fae5a; const stem = box(0.07, 0.5, 0.07, plastic(col)); stem.position.y = 0.25; bend.add(stem);
  const arms = []; for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 0.03, 0.3, 0); bend.add(piv); const leaf = box(0.26, 0.05, 0.12, plastic(sad ? 0xcfd98f : 0x6fd27a)); leaf.position.x = s * 0.15; piv.add(leaf); piv.rotation.z = sad ? s * 0.9 : -s * 0.35; arms.push(piv); }
  const head = box(0.28, 0.26, 0.26, plastic(sad ? 0xe9c6c0 : 0xff6b8a)); head.position.y = 0.6; bend.add(head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: faceTexture(sad), transparent: true })); face.position.set(0, 0.6, 0.135); bend.add(face);
  if (sad) { bend.rotation.z = 0.55; bend.rotation.x = 0.25; }
  g.userData = { bend, arms, head, face }; return g;
}
function sprout() { const g = new THREE.Group(); const stemM = plastic(0x3fae5a), leafM = plastic(0x6fd27a); const bend = new THREE.Group(); g.add(bend); const stem = box(0.05, 0.36, 0.05, stemM); stem.position.y = 0.18; bend.add(stem); for (const s of [-1, 1]) { const l = box(0.2, 0.04, 0.1, leafM); l.position.set(s * 0.1, 0.3, 0); l.rotation.z = -s * 0.4; bend.add(l); } const bud = box(0.1, 0.1, 0.1, leafM); bud.position.y = 0.4; bend.add(bud); g.userData = { bend, mats: [stemM, leafM], base: [0x3fae5a, 0x6fd27a] }; return g; }
function cupboard() { const g = new THREE.Group(); const m = plastic(0x8a5a3c); const W = 0.85, H = 1.1, D = 0.6, th = 0.05;
  for (const [x, y, z, w, h, d] of [[0, H / 2, -D / 2 + th / 2, W, H, th], [-W / 2 + th / 2, H / 2, 0, th, H, D], [W / 2 - th / 2, H / 2, 0, th, H, D], [0, th / 2, 0, W, th, D], [0, H - th / 2, 0, W, th, D]]) { const b = box(w, h, d, m); b.position.set(x, y, z); g.add(b); }
  const doors = []; for (const s of [-1, 1]) { const hinge = new THREE.Group(); hinge.position.set(s * (W / 2 - th), 0, D / 2); g.add(hinge); const door = box(W / 2 - th, H - 0.02, 0.04, plastic(0xa56e48)); door.position.set(-s * (W / 4 - th / 2), H / 2, 0.02); hinge.add(door); const knob = box(0.05, 0.05, 0.04, plastic(0xffd60a)); knob.position.set(-s * (W / 2 - th * 2.2), H / 2, 0.05); hinge.add(knob); doors.push(hinge); }
  g.userData = { doors, W, H, D, th }; return g; }
function wateringCan() { const g = new THREE.Group(); const body = box(0.22, 0.2, 0.16, plastic(0x3a86ff)); body.position.y = -0.02; g.add(body); const spout = box(0.05, 0.05, 0.3, plastic(0x3a86ff)); spout.position.set(0.0, 0.05, 0.18); spout.rotation.x = -0.5; g.add(spout); const handle = box(0.04, 0.16, 0.04, plastic(0x2a5fb8)); handle.position.set(0, 0.14, -0.04); g.add(handle); const tip = new THREE.Object3D(); tip.position.set(0, 0.12, 0.32); g.add(tip); g.userData.tip = tip; return g; }

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene); W.hemi.intensity = 0.42; W.bounce.intensity = 0.3;
  const pr = W.posRonda; pr.updateMatrixWorld(true); pr.children.forEach((c) => { if (Math.abs(c.position.x + 1.0) < 1e-6 && Math.abs(c.position.z - 1.0) < 1e-6) c.visible = false; }); // hide the kit's default pot
  const L = (x, y, z) => pr.localToWorld(V(x, y, z)); const ROT = 0.35; // local → world; local yaw + ROT = world yaw
  const localDir = (wx, wy, wz) => { const c = Math.cos(ROT), s = Math.sin(ROT); return V(wx * c + wz * s, wy, -wx * s + wz * c); }; // local vector → world vector
  // walls: back, left, right (short, with window) → the pos becomes a dim room with one bright window
  const wallM = plastic(0xc9a070); const bw = box(2.84, 2.0, 0.08, wallM); bw.position.set(0, 1.4, -1.42); pr.add(bw); const lw = box(0.08, 2.0, 2.84, wallM); lw.position.set(-1.42, 1.4, 0); pr.add(lw);
  const rwZ0 = -1.42, rwZ1 = 0.5, winZ0 = -0.95, winZ1 = -0.1, winY0 = 1.0, winY1 = 1.8; // right wall z-range and window opening
  for (const [y, h, z0, z1] of [[0.4 + (winY0 - 0.4) / 2, winY0 - 0.4, rwZ0, rwZ1], [winY1 + (2.4 - winY1) / 2, 2.4 - winY1, rwZ0, rwZ1], [(winY0 + winY1) / 2, winY1 - winY0, rwZ0, winZ0], [(winY0 + winY1) / 2, winY1 - winY0, winZ1, rwZ1]]) { const p = box(0.08, h, z1 - z0, wallM); p.position.set(1.42, y, (z0 + z1) / 2); pr.add(p); }
  const fm = plastic(0xffffff); for (const [y, h, z, d] of [[winY0 - 0.03, 0.06, (winZ0 + winZ1) / 2, winZ1 - winZ0 + 0.12], [winY1 + 0.03, 0.06, (winZ0 + winZ1) / 2, winZ1 - winZ0 + 0.12], [(winY0 + winY1) / 2, winY1 - winY0, winZ0 - 0.03, 0.06], [(winY0 + winY1) / 2, winY1 - winY0, winZ1 + 0.03, 0.06], [(winY0 + winY1) / 2, 0.04, (winZ0 + winZ1) / 2, winZ1 - winZ0]]) { const f = box(0.1, h, d, fm); f.position.set(1.42, y, z); pr.add(f); }
  // light beam from the window + spotlight that actually lights the bench
  const SUN_L = V(0.75, 0.5, 0.1); const winC = V(1.42, (winY0 + winY1) / 2, (winZ0 + winZ1) / 2); const spot = winC.clone().addScaledVector(SUN_L, -(winC.y - 0.4) / SUN_L.y); SUN_L.normalize(); // floor hit point
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.85, winC.distanceTo(spot) + 0.3), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.2, depthWrite: false, fog: false })); beam.position.copy(winC).lerp(spot, 0.5); beam.lookAt(spot); beam.renderOrder = 2; pr.add(beam);
  const motes = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false })); pr.add(m); motes.push(m); }
  const winLight = new THREE.SpotLight(0xfff0b0, 25, 5, 0.42, 0.5, 1.2); winLight.position.copy(winC).addScaledVector(SUN_L, 0.6); winLight.target.position.copy(spot); pr.add(winLight, winLight.target);
  // hook pots
  const fresh = pottedPlant(false); fresh.position.set(0.3, 0.4, -0.75); fresh.rotation.y = -0.25; pr.add(fresh); // in the window beam
  const sadP = pottedPlant(true); sadP.position.set(-0.95, 0.4, -1.1); sadP.rotation.y = 0.5; pr.add(sadP); // dark corner
  const hearts = []; for (let i = 0; i < 6; i++) { const h = box(0.12, 0.12, 0.06, plastic(0xff5e8a, { emissive: 0xff5e8a, emissiveIntensity: 0.3 })); h.visible = false; pr.add(h); hearts.push(h); }
  // experiment set: bench + Kotak A under the window beam, cupboard + Kotak B in the dark corner
  const bench = box(1.3, 0.3, 0.5, plastic(0xc08b55)); bench.position.set(0.05, 0.55, -0.6); pr.add(bench);
  const boxA = testBox('A'), boxB = testBox('B'); [boxA, boxB].forEach((b) => { b.userData.ice.visible = false; b.scale.setScalar(0.6); }); boxA.position.set(0.25, 0.7, -0.6); pr.add(boxA);
  const cup = cupboard(); cup.position.set(-1.0, 0.4, -0.95); pr.add(cup); boxB.position.set(0, 0.05, -0.05); cup.add(boxB);
  const sA = sprout(), sB = sprout(); sA.position.y = 0.08; boxA.add(sA); sB.position.y = 0.08; boxB.add(sB);
  const can = wateringCan(); const drops = []; for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0x9fdcff, fog: false })); d.visible = false; scene.add(d); drops.push(d); }
  const sunglasses = new THREE.Group(); for (const s of [-1, 1]) { const lens = box(0.12, 0.09, 0.02, plastic(0x111318, { roughness: 0.25 })); lens.position.set(s * 0.075, 0, 0); sunglasses.add(lens); } const bridge = box(0.04, 0.02, 0.02, plastic(0x111318)); sunglasses.add(bridge); sunglasses.position.set(0, 0.29, 0.195); sunglasses.visible = false;
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: lightDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  // cast
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group); kwek.parts.headP.add(sunglasses);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // ---- anchors (local pos-ronda coords; platform top y = 0.4) ----
  const SUN_W = localDir(SUN_L.x, SUN_L.y, SUN_L.z).normalize();
  const B_HOOK = [-1.1, 0.4, 0.5], K_HOOK = [0.7, 0.4, -0.1], L_HOOK = [-1.3, 0, 2.4], P_HOOK = [-0.3, 0.4, -0.9];
  const L_BUILD = [-0.7, 0.4, 0.2], L_WA = [1.0, 0.4, -0.5], L_WB = [-0.85, 0.4, -0.05], L_OUT = [2.2, 0, 2.6], L_LAB = [0.6, 0.4, 0.9], L_END = [-1.9, 0, 2.8];
  const K_WAIT = [-1.1, 0.4, 0.85], K_OPEN = [-1.15, 0.4, -0.05], K_BACK = [-1.2, 0.4, 0.15], K_SIT = [0.65, 0.7, -0.6];
  const B_OUT = [1.9, 0, 1.5], B_OTS = [0.75, 0.4, -0.15], B_TWO = [-0.8, 0.4, 0.8], B_END = [-2.4, 0, 2.9], P_LAB = [3.0, 0, 2.9];
  const B_FLOOR = [-0.65, 0.4, -0.25], B_BENCH = [-0.25, 0.7, -0.6];
  const wp = (a, t, extra = {}) => { const w = L(a[0], a[1], a[2]); return { t, x: w.x, z: w.z, y: a[1], ...extra }; };
  const bimaPath = [wp(B_HOOK, 0), wp(B_HOOK, 11.8), wp([0.9, 0.4, 1.7], 12.3), wp([1.6, 0, 2.1], 12.6), wp(B_OUT, 12.85), wp(B_OUT, 18.7), wp([1.6, 0, 2.0], 18.85), wp([0.9, 0.4, 1.4], 19.0), wp(B_OTS, 19.15), wp(B_OTS, 20.25), wp(B_TWO, 20.6), wp(B_TWO, 27.3), wp([-0.9, 0.4, 1.55], 27.6), wp([-1.4, 0, 2.4], 27.9), wp(B_END, 28.3), wp(B_END, 99)];
  const lunaPath = [wp(L_HOOK, 0), wp(L_HOOK, 13.0), wp([-0.5, 0.4, 1.3], 13.3), wp(L_BUILD, 13.55), wp(L_BUILD, 14.3), wp([0.4, 0.4, 0.15], 14.6), wp([1.05, 0.4, 0.0], 14.85), wp(L_WA, 15.05), wp(L_WA, 15.5), wp([1.05, 0.4, 0.0], 15.65), wp([0.4, 0.4, 0.15], 15.9), wp(L_WB, 16.25), wp(L_WB, 16.8), wp([0.9, 0.4, 0.6], 17.15), wp([1.0, 0.4, 1.55], 17.3), wp([1.7, 0, 2.2], 17.45), wp(L_OUT, 17.6), wp(L_OUT, 20.9), wp([1.6, 0, 2.2], 21.1), wp([0.9, 0.4, 1.6], 21.4), wp(L_LAB, 21.7), wp(L_LAB, 27.2), wp([-0.3, 0.4, 1.45], 27.65), wp([-1.0, 0, 2.3], 27.95), wp(L_END, 28.3), wp(L_END, 99)];
  const kwekPath = [wp(K_HOOK, 0), wp(K_HOOK, 11.8), wp([0.3, 0.4, 0.6], 12.05), wp(K_WAIT, 12.4), wp(K_WAIT, 18.7), wp(K_OPEN, 19.05), wp(K_OPEN, 20.3), wp(K_BACK, 20.7), wp(K_BACK, 27.5), wp([-0.65, 0.4, 0.2], 27.75), wp([-0.65, 0.4, 0.2], 27.85), wp([-0.25, 0.4, -0.05], 28.25), wp([-0.25, 0.4, -0.05], 28.55), wp(K_SIT, 28.85), wp(K_SIT, 99)];
  const blokPath = [wp(P_LAB, 0), wp(P_LAB, 8.3), wp([1.6, 0, 2.2], 8.6), wp([0.9, 0.4, 1.6], 8.8), wp([-0.6, 0.4, -0.2], 9.3), wp(P_HOOK, 9.55), wp(P_HOOK, 12.4), wp([-0.6, 0.4, -0.2], 12.6), wp([0.9, 0.4, 1.6], 13.0), wp([1.6, 0, 2.2], 13.2), wp(P_LAB, 13.5), wp(P_LAB, 99)];
  const CL = (x, y, z) => L(x, y, z); // camera helper (local → world)
  function holoPos() { return L(-0.1, 2.05, 0.85); }
  const dayPhase = (t) => ((t - 17.3) / 0.6) % 1; // 3 sun passes in 17.3–19.1
  function sunDirAt(t) { if (t < 17.3 || t >= 19.1) return SUN_W; const ph = dayPhase(t) * Math.PI; return localDir(Math.cos(ph) * 0.9 + 0.1, Math.max(0.12, Math.sin(ph) * 0.85), -0.25 + Math.sin(ph) * 0.3).normalize(); }

  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK: into the dim room: sad pot in the dark corner (left of centre), fresh pot in the window beam (right of centre), Bima bent over the sad one, Kwek right
      const k = ease.out(seg(t, 1.2, 2.4)); pos = mix(CL(0.5, 1.2, 2.5), CL(0.45, 1.25, 2.3), k); look = mix(CL(-0.5, 0.95, -0.85), CL(-0.55, 1.1, -0.85), k); fov = fovFor(35);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.35) { // TEBAKAN: medium on Bima; WHIP PAN to the two pots "missing each other"
      const k = ease.io(seg(t, 6.9, 7.2)); pos = mix(CL(-0.7, 1.3, 2.5), CL(0.0, 1.0, 2.2), k); look = mix(CL(-1.1, 1.15, 0.35), CL(-0.3, 0.75, -0.95), k); fov = fovFor(40);
    } else if (t < 11.75) { // PAK BLOK waters both (pots the subject); on "SATU" whip to the window, ending frontal (ZOOM OBJEK: jendela + matahari)
      const k = ease.io(seg(t, 11.0, 11.35)); pos = mix(CL(0.5, 1.3, 2.8), CL(-0.5, 1.4, -0.2), k); look = mix(CL(-0.3, 0.95, -0.7), CL(1.42, 1.5, -0.52), k); fov = lerp(fovFor(40), fovFor(50), k);
    } else if (t < 13.1) { const k = ease.out(seg(t, 11.75, 13.1)); const lw = L(L_HOOK[0], 0, L_HOOK[2]); const f = localDir(0, 0, 1); pos = mix(lw.clone().add(V(f.x * 1.75, 1.42, f.z * 1.75)), lw.clone().add(V(f.x * 1.5, 1.38, f.z * 1.5)), k); look = lw.clone().add(V(0, 1.3, 0)); fov = fovFor(85); }
    else if (t < 14.3) { // BUILD: through the gap between the right post and the right wall; bench+A in the beam, cupboard in the corner, Luna presenting at the left
      const k = seg(t, 13.1, 14.3); pos = mix(CL(1.9, 1.9, 1.45), CL(1.8, 1.95, 1.5), k); look = CL(-0.4, 0.7, -0.7); fov = fovFor(40);
    } else if (t < 15.6) { // WATER A: Luna in profile at the bench's end, pouring into A under the beam
      const k = ease.out(seg(t, 14.3, 15.6)); pos = mix(CL(0.9, 1.2, 1.5), CL(0.8, 1.15, 1.4), k); look = CL(0.6, 0.85, -0.6); fov = fovFor(40);
    } else if (t < 17.3) { // WATER B: the plant's POV from inside the cupboard: Luna pours toward the lens, then the doors shut to dark
      const k = ease.out(seg(t, 15.6, 17.3)); pos = mix(CL(-1.0, 0.9, -1.15), CL(-1.0, 0.92, -1.12), k); look = CL(-0.85, 1.4, 0.0); fov = fovFor(35);
    } else if (t < 19.1) { // TIME-LAPSE: wide from the front, framed by the two posts, sun sweeps
      const k = seg(t, 17.3, 19.1); pos = mix(CL(0.9, 1.5, 4.6), CL(0.8, 1.55, 4.4), k); look = CL(-0.1, 0.9, -0.5); fov = fovFor(40);
    } else if (t < 20.6) { // REVEAL: OTS over Bima into the open cupboard, Kwek at the door
      const k = ease.out(seg(t, 19.1, 20.6)); pos = mix(CL(1.1, 1.35, 1.2), CL(1.0, 1.3, 1.1), k); look = CL(-1.0, 0.8, -0.95); fov = fovFor(30);
    } else if (t < 21.6) { // COMPARE: high front, B pulled out on the floor (pale, leaning to the window) vs A on the bench
      const k = ease.out(seg(t, 20.6, 21.6)); pos = mix(CL(0.3, 2.0, 1.9), CL(0.25, 1.95, 1.75), k); look = CL(-0.3, 0.6, -0.5); fov = fovFor(45);
    } else if (t < 23.9) { const k = ease.out(seg(t, 21.6, 23.9)); const lw = L(L_LAB[0], 0.4, L_LAB[2]); const f = localDir(0, 0, 1); pos = mix(lw.clone().add(V(f.x * 2.2, 1.45, f.z * 2.2)), lw.clone().add(V(f.x * 1.95, 1.55, f.z * 1.95)), k); look = mix(lw.clone().add(V(0, 1.3, 0)), lw.clone().add(V(0, 1.62, 0)), k); fov = fovFor(42); }
    else if (t < 25.9) { const k = ease.io(seg(t, 23.9, 24.5)); const hp = holoPos(); const f = localDir(0, 0, 1); const lw = L(L_LAB[0], 0.4, L_LAB[2]); pos = mix(lw.clone().add(V(f.x * 1.95, 1.55, f.z * 1.95)), hp.clone().add(V(f.x * 2.1, 0, f.z * 2.1)), k); look = mix(lw.clone().add(V(0, 1.62, 0)), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k); }
    else if (t < 27.5) { const k = ease.out(seg(t, 25.9, 27.3)); const mid = L((L_LAB[0] + B_TWO[0]) / 2, 0.4 + 1.15, (L_LAB[2] + B_TWO[2]) / 2); const f = localDir(0, 0, 1); pos = mix(mid.clone().add(V(f.x * 2.7, 0, f.z * 2.7)), mid.clone().add(V(f.x * 2.4, 0, f.z * 2.4)), k); look = mid; fov = fovFor(35); }
    else { // OUTRO: Kwek carries B to the bench, sunbathes in the beam; CRANE OUT
      const k = ease.io(seg(t, 29.2, 30)); pos = mix(CL(1.2, 1.35, 2.6), CL(2.5, 3.0, 6.5), k); look = mix(CL(-0.2, 0.75, -0.6), CL(0, 1.0, 0), k); fov = fovFor(40);
    }
    if (!(t >= 3 && t < 6) && !(t >= 24.5 && t < 25.9)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  const tmp = new THREE.Vector3();
  function dripFrom(origin, t, t0, n = 3) { for (let i = 0; i < n; i++) { const d = drops[i]; const s = t - t0 - i * 0.2; if (s >= 0 && s < 0.4) { d.visible = true; d.position.copy(origin).add(V(Math.sin(i * 2.3) * 0.06, 0.55 - 4.0 * s * s, Math.cos(i * 1.7) * 0.06)); } } }
  const rainOn = (target, t, t0, t1, period = 0.3) => { if (t >= t0 && t < t1) dripFrom(target, t, t0 + Math.floor((t - t0) / period) * period, 2); };

  function update(t) {
    W.update(t); const c = cameraAt(t);
    const sd = sunDirAt(t); W.setSunAt(sd, t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    { const low = clamp01(1 - sd.y / 0.5); W.sun.color.setHex(0xfff2d6).lerp(new THREE.Color(0xffa94d), low * 0.8); W.sun.intensity = 2.2 - 0.6 * low; W.skyMat.uniforms.top.value.setHex(0x3f8fe8).lerp(new THREE.Color(0xff9a5c), low * 0.7); W.skyMat.uniforms.bot.value.setHex(0xbfe6ff).lerp(new THREE.Color(0xffd3a1), low * 0.8); }
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.copy(L(-0.05, 0.82, -0.42)); W.gold.scale.setScalar(0.4); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    drops.forEach((d) => (d.visible = false));
    motes.forEach((m, i) => { const s = ((t * 0.08 + i * 0.083) % 1); m.position.copy(winC).lerp(spot, s).add(V(Math.sin(i * 2.1 + t * 0.7) * 0.25, Math.cos(i * 1.3 + t * 0.5) * 0.25, Math.sin(i * 0.7 + t * 0.6) * 0.2)); m.rotation.set(t + i, t * 0.7, 0); });
    // hook plants: sad one droops + sways; gag 7.0–8.85: both wave their leaf-arms at each other, hearts rise; buyar at 8.85
    { const gag = t >= 7.0 && t < 8.85 ? 1 : 0; const w = Math.sin(t * 9) * 0.5; fresh.userData.arms[0].rotation.z = 0.35 + (gag ? -0.9 - w : 0); fresh.userData.arms[1].rotation.z = -0.35 + (gag ? 0.9 + w : 0); sadP.userData.arms[0].rotation.z = -0.9 + (gag ? 1.6 + w : 0) + Math.sin(t * 2) * 0.05; sadP.userData.arms[1].rotation.z = 0.9 + (gag ? -1.6 - w : 0); sadP.userData.bend.rotation.z = 0.55 + Math.sin(t * 1.7) * 0.04 - (gag ? 0.25 : 0); fresh.userData.bend.rotation.z = gag ? Math.sin(t * 6) * 0.15 : 0;
      fresh.visible = sadP.visible = t < 13.1; // hook pots make way for the experiment set
      hearts.forEach((h, i) => { const d = t - (7.2 + i * 0.22); h.visible = !!(gag && d >= 0 && d < 1.4); if (h.visible) { const k = d / 1.4; h.position.set(lerp(-0.85, 0.2, (i % 2 ? k : 1 - k)), 1.35 + k * 0.5 + Math.sin(k * 6) * 0.08, lerp(-1.05, -0.7, (i % 2 ? k : 1 - k)) + 0.1 * (i % 3)); h.rotation.set(0, t * 2 + i, 0); h.scale.setScalar(0.6 + 0.4 * Math.sin(k * Math.PI)); } }); }
    // build pops
    { const parts = [[bench, 13.1], [boxA, 13.3], [cup, 13.5], [boxB, 13.7]]; parts.forEach(([o, t0]) => { const k = ease.back(seg(t, t0, t0 + 0.25)); o.visible = k > 0.001; const base = o === boxA || o === boxB ? 0.6 : 1; o.scale.setScalar(Math.max(0.001, k * base)); }); }
    // cupboard doors: open until 16.4, closed 16.4–19.05, Kwek opens 19.05–19.5, stay open
    { const closeK = ease.io(seg(t, 16.5, 16.8)) * (1 - ease.out(seg(t, 19.05, 19.5))); const open = 1.5 * (1 - closeK); cup.userData.doors[0].rotation.y = -open; cup.userData.doors[1].rotation.y = open; }
    // sprouts: grow during the time-lapse; B pales and bends toward the door gap, then turns to Kwek after the reveal
    { const g = ease.io(seg(t, 17.3, 19.1)); const base = 0.3; sA.scale.setScalar(base + 0.7 * g); sB.scale.setScalar(base + 0.5 * g); sA.visible = t >= 13.3; sB.visible = t >= 13.7; sA.userData.bend.rotation.set(Math.sin(t * 1.3) * 0.03, 0, 0);
      const pale = g; sB.userData.mats.forEach((m, i) => m.color.setHex(sB.userData.base[i]).lerp(new THREE.Color(0xe3e6a8), pale * 0.85)); sA.userData.mats.forEach((m, i) => m.color.setHex(sA.userData.base[i]));
      const toKwek = ease.back(seg(t, 19.6, 20.2)) * (1 - ease.io(seg(t, 20.8, 21.3))); const toWin = ease.back(seg(t, 20.8, 21.5)); sB.userData.bend.rotation.x = -0.6 * g * (1 - 0.3 * toKwek) * (1 - toWin); sB.userData.bend.rotation.y = 0.9 * toKwek; sB.userData.bend.rotation.z = 0.25 * toKwek - 0.75 * toWin; }

    // ---- PAK BLOK ----
    blok.resetPose(); { const p = pathAt(blokPath, t); blok.group.position.set(p.x, p.y, p.z); const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (p.moving) { blok.group.rotation.y = Math.atan2(p.dx, p.dz); walk(blok, t, 1, 2.0); } else idle(blok, t, 3.1);
      const holdCan = t >= 8.3 && t < 13.5; if (holdCan) { if (can.parent !== P.handR) { P.handR.add(can); can.position.set(0, -0.08, 0.12); } can.visible = true; can.scale.setScalar(1); }
      if (t < 8.3) { blok.group.rotation.y = -2.3 + ROT; P.headP.rotation.x = 0.1; if (t >= 1.3 && t < 3) P.headP.rotation.y = 0.5 * ease.out(seg(t, 1.3, 1.6)); }
      else if (t < 11.75) { if (!p.moving) {
          const yawFresh = 0.7, yawSad = -0.9, yawCam = 0.0; const k1 = ease.io(seg(t, 10.1, 10.4)), k2 = ease.io(seg(t, 10.75, 11.0));
          blok.group.rotation.y = lerp(lerp(yawFresh, yawSad, k1), yawCam, k2) + ROT;
          const pour = (t >= 9.6 && t < 10.1 ? ease.io(seg(t, 9.6, 9.75)) : 0) + (t >= 10.4 && t < 10.75 ? ease.io(seg(t, 10.4, 10.5)) * (1 - ease.io(seg(t, 10.65, 10.75))) : 0);
          const side = 1 - k1; P.armR.rotation.x = -0.9 - 0.5 * pour - 0.3 * k1; P.armR.rotation.z = -0.9 * side - 0.5 * pour * side; P.torsoG.rotation.z = -0.18 * pour * side; P.torsoG.rotation.x = 0.2 * pour * k1; P.headP.rotation.x = 0.3 * (1 - k2); P.headP.rotation.y = (0.6 * side - 0.4 * k1) * (1 - k2);
          if (k2 > 0) { P.armR.rotation.x = lerp(-1.2, -1.75, k2); P.armR.rotation.z = -0.15 * k2; P.torsoG.rotation.x = 0; P.torsoG.rotation.z = 0; P.headP.rotation.y = 0; expr = 'senang'; // index up on "SATU"
            const k3 = ease.back(seg(t, 11.0, 11.3)); P.armR.rotation.x = lerp(-1.75, -1.4, k3); P.armR.rotation.z = lerp(-0.15, -1.1, k3); P.headP.rotation.y = -0.7 * k3; P.headP.rotation.x = -0.3 * k3; } // then points at the window
          if (t < 10.75) expr = 'serius';
        } }
      else if (t < 13.5) { if (!p.moving) blok.group.rotation.y = 0.2 + ROT; }
      else { if (!p.moving) { blok.group.rotation.y = -2.3 + ROT; P.armL.rotation.x = -0.9; P.armL.rotation.z = 0.4; if (t >= 28.85) expr = 'senang'; } if (can.parent === P.handR) can.visible = false; }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
      rainOn(L(0.3, 0.9, -0.75), t, 9.7, 10.1); rainOn(L(-0.95, 0.9, -1.1), t, 10.45, 10.75);
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, p.y, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      const holdCan = t >= 14.3 && t < 16.8; if (holdCan) { if (can.parent !== Lp.handR) { Lp.handR.add(can); can.position.set(0, -0.08, 0.12); } can.visible = true; can.scale.setScalar(Math.max(0.001, ease.back(seg(t, 14.3, 14.55)))); } else if (can.parent === Lp.handR) can.visible = false;
      if (t < 6) { luna.group.rotation.y = -0.5 + ROT; Lp.headP.rotation.x = 0.1; expr = t < 0.5 ? 'senyum' : 'sedih'; }
      else if (t < 11.75) { luna.group.rotation.y = -0.4 + ROT; expr = 'serius'; if (t >= 8.0 && t < 8.7) Lp.headP.rotation.y = Math.sin((t - 8.0) * 14) * 0.18; }
      else if (t < 13.0) { luna.group.rotation.y = 0.05 + ROT; const g = seg(t, 11.55, 11.75) * (1 - seg(t, 11.75, 11.95)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 11.8, 12.1)); Lp.armL.rotation.x = lerp(-0.9, -1.45, k); Lp.armL.rotation.z = lerp(0.25, 0.1, k); bk.rotation.set(0.9, 0, 0); Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; }
      else if (t < 14.3) { if (!p.moving) { luna.group.rotation.y = 0.9 + ROT; expr = 'senang'; const k = ease.back(seg(t, 13.5, 13.8)); Lp.armR.rotation.x = -1.2 * k; Lp.armR.rotation.z = -0.9 * k; Lp.headP.rotation.y = -0.4 * k; } } // presents the set
      else if (t < 17.3) { if (!p.moving) { const atA = t < 15.6; luna.group.rotation.y = (atA ? -Math.PI / 2 : Math.PI) + ROT; Lp.headP.rotation.x = 0.35; expr = 'senang';
          const w = atA ? ease.io(seg(t, 15.05, 15.2)) * (1 - ease.io(seg(t, 15.4, 15.5))) : ease.io(seg(t, 16.25, 16.35)) * (1 - ease.io(seg(t, 16.45, 16.55)));
          Lp.armR.rotation.x = -1.25 - 0.4 * w; Lp.armR.rotation.z = -0.2 * w; Lp.torsoG.rotation.x = 0.25 * w;
          if (t >= 16.5) { const cl = ease.io(seg(t, 16.5, 16.8)); Lp.armR.rotation.x = -1.25 * (1 - cl) - 1.3 * cl; Lp.armL.rotation.x = lerp(-0.9, -1.3, cl); Lp.armL.rotation.z = lerp(0.25, -0.1, cl); Lp.armR.rotation.z = 0.1 * cl; Lp.torsoG.rotation.x = 0.15 * cl; } } }
      else if (t < 21.9) { if (!p.moving) { luna.group.rotation.y = -2.4 + ROT; Lp.headP.rotation.x = 0.1; expr = t >= 19.1 ? 'serius' : 'senyum'; if (t >= 17.3 && t < 19.1) idle(luna, t * 4, 1.7); } }
      else { luna.group.rotation.y = 0.0 + ROT; const k = ease.back(seg(t, 21.9, 22.4)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 26.4 ? 'serius' : 'senang'; if (t >= 26.6) Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.6, 26.9)); if (t >= 23.0 && t < 23.6) Lp.torsoG.rotation.x = 0.1 * Math.sin((t - 23.0) * 5.2);
        if (t >= 27.2) { if (!p.moving) luna.group.rotation.y = 2.5 + ROT; Lp.headP.rotation.x = 0.1; Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = 'senang'; if (t >= 28.9) { Lp.armR.rotation.x = -1.6 * ease.back(seg(t, 28.9, 29.2)); Lp.armR.rotation.z = -0.4; } } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
      rainOn(L(0.25, 1.15, -0.6), t, 15.1, 15.45); rainOn(L(-0.95, 0.85, -0.7), t, 16.27, 16.5, 0.25);
    }
    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, p.y, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 3) { const k = ease.back(seg(t, 1.3, 1.7)); bima.group.rotation.y = lerp(2.9, 0.35, ease.io(seg(t, 1.3, 1.7))) + ROT; Bp.torsoG.rotation.x = 0.5 * (1 - k); Bp.headP.rotation.x = 0.4 * (1 - k); Bp.armL.rotation.x = -0.6 * (1 - k); Bp.armR.rotation.x = -0.6 * (1 - k); expr = t < 0.5 ? 'serius' : 'sedih'; // bent over the sad plant
        if (t >= 1.3) { Bp.armR.rotation.x = -1.3 * k; Bp.armR.rotation.z = -0.8 * k; Bp.headP.rotation.y = -0.4 * k; expr = 'kaget'; } } // "SEDIH": whips round to camera, points back at the plant
      else if (t < 9.35) { bima.group.rotation.y = 0.15 + ROT; expr = 'senang'; const k = ease.back(seg(t, 6.25, 6.55)); Bp.armR.rotation.x = -1.3 * k; Bp.armR.rotation.z = -0.9 * k; Bp.headP.rotation.y = -0.4 * k; const k2 = ease.back(seg(t, 7.3, 7.6)); Bp.armL.rotation.x = -1.3 * k2; Bp.armL.rotation.z = 1.0 * k2; Bp.headP.rotation.y = lerp(-0.4 * k, 0.5, k2); if (t >= 8.85) expr = 'kaget'; } // "kangen": points at the sad one; "di luar": points at the lit one
      else if (t < 11.8) { bima.group.rotation.y = 0.6 + ROT; expr = 'serius'; Bp.headP.rotation.y = -0.6 * ease.io(seg(t, 10.8, 11.2)); Bp.headP.rotation.x = -0.2 * ease.io(seg(t, 10.8, 11.2)); }
      else if (t < 18.7) { if (!p.moving) { bima.group.rotation.y = -2.25 + ROT; Bp.headP.rotation.x = 0.15; Bp.armL.rotation.x = -0.4; Bp.armL.rotation.z = 0.3; if (t >= 17.3) idle(bima, t * 4, 0); } }
      else if (t < 20.3) { if (!p.moving) { bima.group.rotation.y = -2.0 + ROT; Bp.headP.rotation.x = 0.25; expr = 'kaget'; const k = ease.back(seg(t, 19.35, 19.65)); Bp.armR.rotation.x = -1.55 * k; Bp.armR.rotation.z = -0.25 * k; Bp.torsoG.rotation.x = 0.18 * k; } } // "PUCAT": points into the cupboard
      else if (t < 21.9) { if (!p.moving) { bima.group.rotation.y = 0.9 + ROT; expr = 'kaget'; const k2 = ease.io(seg(t, 20.75, 21.1)); Bp.headP.rotation.z = 0.35 * k2; Bp.torsoG.rotation.z = 0.2 * k2; Bp.armR.rotation.x = -1.2 * k2; Bp.armR.rotation.z = -0.9 * k2; } } // "miring cari cahaya": tilts with the plant, arm to the window
      else if (t < 27.5) { if (!p.moving) { bima.group.rotation.y = 0.0 + ROT; expr = t < 26.4 ? 'kaget' : 'senang'; if (t >= 26.6) { Bp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.6, 26.9)); Bp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.6, 26.9)); } } }
      else { if (!p.moving) bima.group.rotation.y = 2.4 + ROT; Bp.headP.rotation.x = 0.1; expr = t < 28.9 ? 'senyum' : 'senang'; if (t >= 28.9) { const k = ease.back(seg(t, 28.9, 29.2)); Bp.armL.rotation.x = -2.2 * k; Bp.armR.rotation.x = -2.2 * k; } }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- KWEK ----
    kwek.resetPose(); sunglasses.visible = false; { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0; kwek.group.rotation.x = 0;
      const faceLocal = (yaw) => { kwek.group.rotation.y = yaw + ROT; };
      if (t < 11.8) { if (!p.moving) { faceLocal(-2.6); kwekIdle(kwek, t, 0.4); led = t < 3 ? (t < 0.5 ? 'normal' : 'sad') : (t >= 7.0 && t < 8.85 ? 'q' : 'normal'); if (t >= 2.0 && t < 3) { faceLocal(lerp(-2.6, 0.3, ease.io(seg(t, 2.0, 2.4)))); led = 'q'; } if (t >= 10.8 && t < 11.75) K.headP.rotation.y = -1.0 * ease.io(seg(t, 10.8, 11.2)); } }
      else if (t < 18.7) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); } else { faceLocal(-2.6); kwekIdle(kwek, t >= 17.3 ? t * 4 : t, 0.4); led = t >= 16.5 ? 'q' : 'normal'; if (t >= 16.5 && t < 17.3) K.headP.rotation.x = 0.4; } }
      else if (t < 27.5) { // opens the doors, peeks in; the sprout turns to him → startled hop; then drags B out
        if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); if (t >= 20.3 && t < 20.7) { faceLocal(Math.PI); K.wingL.rotation.x = -1.3; K.wingR.rotation.x = -1.3; led = 'q'; } }
        else { faceLocal(t < 20.3 ? -2.9 : -2.6); kwekIdle(kwek, t, 0.4); const o = ease.io(seg(t, 19.05, 19.5)); const rel = ease.io(seg(t, 19.5, 19.8)); K.wingL.rotation.x = -1.3 * o * (1 - rel); K.wingR.rotation.x = -1.3 * o * (1 - rel); K.headP.rotation.x = 0.35 * ease.io(seg(t, 19.5, 19.9)); led = t < 19.5 ? 'normal' : 'q';
          if (t >= 19.9 && t < 20.3) { const h = Math.sin(seg(t, 19.9, 20.3) * Math.PI); kwek.group.position.y += 0.18 * h; K.wingL.rotation.z = -1.4 * h; K.wingR.rotation.z = 1.4 * h; led = 'panic'; } else if (t >= 20.7) { K.headP.rotation.z = 0.3; led = 'q'; } } }
      else { // OUTRO: carries B (held overhead) to the bench, sets it down, hops up and sunbathes in the beam with sunglasses
        if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.35); kwekRun(kwek, t, 0.9, 3.0); } else kwekIdle(kwek, t, 0.4);
        if (t >= 27.75 && t < 28.5) { K.wingL.rotation.x = -1.4; K.wingR.rotation.x = -1.4; if (!p.moving) faceLocal(Math.PI); }
        if (t >= 28.55 && t < 28.85) { const h = Math.sin(seg(t, 28.55, 28.85) * Math.PI); kwek.group.position.y += 0.35 * h; K.footL.position.y -= 0.05 * h; K.footR.position.y -= 0.05 * h; }
        if (t >= 28.85) { faceLocal(0.35); const sit = ease.io(seg(t, 28.9, 29.2)); K.bodyG.rotation.x = -0.45 * sit; K.headP.rotation.x = -0.25 * sit; K.wingL.rotation.z = -2.4 * sit; K.wingR.rotation.z = 2.4 * sit; K.wingL.rotation.x = -1.2 * sit; K.wingR.rotation.x = -1.2 * sit; led = 'happy'; sunglasses.visible = t >= 29.0; sunglasses.scale.setScalar(Math.max(0.001, ease.back(seg(t, 29.0, 29.25)))); if (sunglasses.visible) led = 'sus'; }
      }
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // Kotak B: in the cupboard → dragged out to the floor (20.3–20.7) → carried by Kwek (27.75–28.3) → on the bench next to A
    { const inCup = L(-1.0, 0.45, -1.0), onFloor = L(B_FLOOR[0], B_FLOOR[1], B_FLOOR[2]), onBench = L(B_BENCH[0], B_BENCH[1], B_BENCH[2]);
      if (t < 20.3) { if (boxB.parent !== cup) { cup.add(boxB); boxB.position.set(0, 0.05, -0.05); boxB.rotation.y = 0; } }
      else { if (boxB.parent !== scene) scene.add(boxB); boxB.scale.setScalar(0.6); boxB.rotation.y = ROT;
        if (t < 27.75) { const k = ease.io(seg(t, 20.3, 20.7)); boxB.position.copy(inCup).lerp(onFloor, k); boxB.position.y = 0.4 + 0.05 + 0.03 * Math.abs(Math.sin(k * Math.PI * 3)) * (k < 1 ? 1 : 0); }
        else if (t < 28.3) { kwek.group.updateMatrixWorld(true); const hp = kwek.parts.headP.getWorldPosition(tmp.clone()); const lift = ease.out(seg(t, 27.75, 27.95)); const fw = V(Math.sin(kwek.group.rotation.y), 0, Math.cos(kwek.group.rotation.y)); const hold = hp.clone().add(fw.multiplyScalar(0.42)).add(V(0, -0.2, 0)); boxB.position.copy(onFloor).lerp(hold, lift); boxB.rotation.y = kwek.group.rotation.y; }
        else { const k = ease.out(seg(t, 28.3, 28.5)); kwek.group.updateMatrixWorld(true); const fw = V(Math.sin(kwek.group.rotation.y), 0, Math.cos(kwek.group.rotation.y)); const hp = kwek.parts.headP.getWorldPosition(tmp.clone()).add(fw.multiplyScalar(0.42)).add(V(0, -0.2, 0)); boxB.position.copy(hp).lerp(onBench, k);
          sB.userData.mats.forEach((m, i) => m.color.setHex(sB.userData.base[i]).lerp(new THREE.Color(0xe3e6a8), 0.85 * (1 - ease.io(seg(t, 28.6, 29.6))))); const up = ease.io(seg(t, 28.6, 29.8)); sB.userData.bend.rotation.set(0, 0, -0.75 * (1 - up)); } } }
    // ---- hologram ----
    holo.visible = t >= 22.6 && t < 27.4; if (holo.visible) { const k = ease.back(seg(t, 22.6, 23.3)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holo.rotation.y = ROT; holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 27.0) holo.scale.multiplyScalar(1 - seg(t, 27.0, 27.4)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['KENAPA YANG INI', 'SEDIH?!'], t, -0.4, { size: 80, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.5) OV.drawEpisodeTag(ctx, 'EP 6 · Tanaman Pos Ronda Layu', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 17.3 && t < 19.1) { const d = Math.min(3, 1 + Math.floor((t - 17.3) / 0.6)); const t0 = 17.3 + (d - 1) * 0.6; OV.drawSticker(ctx, 'HARI ' + d, t, t0, { x: 360, y: 300, size: 84, rot: -0.05, hold: 0.42 }); }
    if (t >= 19.5 && t < 21.9) OV.drawSmall(ctx, 'KOTAK B: lemari gelap → pucat, miring', t, 19.5, { x: 40, y: 190, size: 28, fill: '#ff8a1f' });
    if (t >= 20.8 && t < 21.9) OV.drawSmall(ctx, 'KOTAK A: kena CAHAYA → hijau tegak', t, 20.8, { x: 40, y: 230, size: 28, fill: '#8fc2ff' });
    if (t >= 26.6 && t < 28.1) OV.drawSticker(ctx, 'CAHAYA', t, 26.6, { x: 360, y: 760, size: 104, rot: -0.07, hold: 1.5 });
    if (t >= 28.3) { OV.drawSmall(ctx, 'Coba di rumah: kacang hijau di kapas — satu di jendela, satu di lemari', t, 28.3, { x: 40, y: 955, size: 25 }); if (t >= 29.1) OV.drawSmall(ctx, 'Episode berikutnya: Suara Bima Menggema!', t, 29.1, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
