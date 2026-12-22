// KOTAK TANYA — Episode 9 "Air Sungai Jadi Keruh Pas Hujan" — deterministic render(t). Tepi sungai Blokmerta: hujan, sungai biru → cokelat; dua bukit mini (gundul vs berumput) → EROSI.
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

const BLUE = 0x4db8ff, BLUE_L = 0x8fd6ff, MUD = 0x8a5a2b, MUD_L = 0xa87a4a, SOIL = 0xb07a45, GRASS = 0x6fd27a, GRASS_D = 0x3fae5a;

function erosionDiagramTexture() { // hologram: kiri bukit gundul + hujan → tanah hanyut ke sungai; kanan bukit berakar → air jernih; EROSI
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // left: bare hill
  x.fillStyle = '#b07a45'; x.beginPath(); x.moveTo(60, 470); x.lineTo(200, 200); x.lineTo(340, 470); x.closePath(); x.fill();
  // rain arrows
  x.strokeStyle = '#8fd6ff'; x.lineWidth = 8; for (let i = 0; i < 4; i++) { const px = 110 + i * 60; x.beginPath(); x.moveTo(px + 30, 90); x.lineTo(px, 170); x.stroke(); }
  // mud flow arrow to river
  x.strokeStyle = '#c47a3a'; x.lineWidth = 16; x.beginPath(); x.moveTo(230, 300); x.lineTo(330, 440); x.lineTo(380, 520); x.stroke(); x.fillStyle = '#c47a3a'; x.beginPath(); x.moveTo(400, 560); x.lineTo(345, 520); x.lineTo(395, 500); x.closePath(); x.fill();
  x.fillStyle = '#8a5a2b'; x.fillRect(40, 540, 330, 60); x.fillStyle = '#ffffff'; x.font = 'bold 30px Baloo2'; x.fillText('SUNGAI KERUH', 205, 582);
  // right: grassy hill with tree + roots
  x.fillStyle = '#b07a45'; x.beginPath(); x.moveTo(420, 470); x.lineTo(560, 200); x.lineTo(700, 470); x.closePath(); x.fill();
  x.fillStyle = '#3fae5a'; x.beginPath(); x.moveTo(420, 470); x.lineTo(560, 200); x.lineTo(700, 470); x.lineTo(700, 450); x.lineTo(560, 230); x.lineTo(420, 450); x.closePath(); x.fill(); x.fillRect(420, 440, 280, 32);
  x.fillStyle = '#7a4e2a'; x.fillRect(548, 130, 24, 100); x.fillStyle = '#3fae5a'; x.fillRect(505, 70, 110, 80);
  x.strokeStyle = '#ffffff'; x.lineWidth = 6; [[-60, 60], [-30, 90], [0, 110], [30, 90], [60, 60]].forEach(([dx, dy]) => { x.beginPath(); x.moveTo(560, 235); x.lineTo(560 + dx * 0.4, 235 + dy * 0.5); x.lineTo(560 + dx, 235 + dy); x.stroke(); });
  x.strokeStyle = '#8fd6ff'; x.lineWidth = 8; for (let i = 0; i < 4; i++) { const px = 470 + i * 60; x.beginPath(); x.moveTo(px + 30, 90); x.lineTo(px, 170); x.stroke(); }
  x.fillStyle = '#4db8ff'; x.fillRect(400, 540, 330, 60); x.fillStyle = '#ffffff'; x.font = 'bold 30px Baloo2'; x.fillText('SUNGAI JERNIH', 565, 582);
  x.fillStyle = '#ffffff'; x.font = 'bold 30px Baloo2'; x.fillText('AKAR memegang tanah', 565, 505);
  x.fillStyle = '#4df0ff'; x.font = 'bold 128px Baloo2'; x.fillText('EROSI', S / 2, 700);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function signPost(label) { const g = new THREE.Group(); const post = box(0.08, 1.1, 0.08, plastic(0x9a6a3e)); post.position.y = 0.55; g.add(post); const tex = makeTextTexture(label, { size: 120, fill: '#1b1b1b', bg: '#fff1d6', w: 512, h: 192 }); const b = box(0.9, 0.34, 0.06, plastic(0xfff1d6)); b.position.y = 1.15; g.add(b); const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); face.position.set(0, 1.15, 0.035); g.add(face); return g; }
function hill(grassy) { // stepped wedge, peak at local z −0.65, slope down toward +z (front); top at y 1.0
  const g = new THREE.Group(); const soil = plastic(SOIL), grass = plastic(GRASS), grassD = plastic(GRASS_D);
  for (let i = 0; i < 5; i++) { const w = 1.4 - i * 0.2, d = 1.3 - i * 0.26; const b = box(w, 0.2, d, grassy && i > 0 ? grass : soil); b.position.set(0, 0.1 + i * 0.2, -0.65 + d / 2); b.castShadow = b.receiveShadow = true; g.add(b);
    if (grassy) { for (let j = 0; j < 3; j++) { const tuft = box(0.08, 0.1, 0.08, grassD); tuft.position.set(-w / 2 + 0.15 + j * (w - 0.3) / 2, 0.2 + i * 0.2 + 0.05, -0.65 + d - 0.08); g.add(tuft); } } }
  if (grassy) { [-0.55, 0.55].forEach((tx) => { const tr = box(0.12, 0.5, 0.12, plastic(0x7a4e2a)); tr.position.set(tx, 0.6 + 0.25, 0.0); g.add(tr); const lf = box(0.42, 0.4, 0.42, grassD); lf.position.set(tx, 0.6 + 0.5 + 0.2, 0.0); lf.castShadow = true; g.add(lf); }); }
  return g;
}
function pool() { const g = new THREE.Group(); const wall = plastic(0x9aa3ad); [[0, 0, -0.33, 1.0, 0.06], [0, 0, 0.33, 1.0, 0.06], [-0.5, 0, 0, 0.06, 0.72], [0.5, 0, 0, 0.06, 0.72]].forEach(([px, py, pz, w, d]) => { const b = box(w, 0.18, d, wall); b.position.set(px, 0.09, pz); g.add(b); });
  const base = box(1.0, 0.04, 0.72, wall); base.position.y = 0.02; g.add(base); const water = box(0.9, 0.08, 0.62, plastic(BLUE, { transparent: true, opacity: 0.92 })); water.position.y = 0.08; g.add(water); g.userData.water = water; return g; }
function bucket() { const g = new THREE.Group(); const b = box(0.22, 0.22, 0.22, plastic(0x3a86ff)); b.position.y = 0.11; g.add(b); const h = box(0.26, 0.03, 0.03, plastic(0xdddddd)); h.position.y = 0.26; g.add(h); const wt = box(0.18, 0.03, 0.18, plastic(BLUE_L)); wt.position.y = 0.2; g.add(wt); g.userData.water = wt; return g; }
function giantCup() { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.0, 2.4, 12), plastic(0xfff1d6)); body.position.y = 1.2; g.add(body); const coffee = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.1, 12), plastic(0x5a3a1e)); coffee.position.y = 2.38; g.add(coffee); const handle = box(0.3, 1.2, 0.3, plastic(0xfff1d6)); handle.position.set(1.45, 1.3, 0); g.add(handle); const hb = box(0.6, 0.3, 0.3, plastic(0xfff1d6)); hb.position.set(1.3, 1.9, 0); g.add(hb); const hb2 = hb.clone(); hb2.position.y = 0.7; g.add(hb2);
  g.userData.steam = [0, 1, 2, 3, 4].map((i) => { const s = box(0.25 + i * 0.05, 0.25, 0.25, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); s.position.set(-0.6 + i * 0.3, 2.8, 0.2); g.add(s); return s; });
  return g; }
function backHills(scene) { // across the river: bare hill (gundul) upstream, grassy hill with block trees downstream
  const g = new THREE.Group(); scene.add(g); const soil = plastic(SOIL), grass = plastic(GRASS), leaf = plastic(GRASS_D), trunk = plastic(0x7a4e2a);
  const mk = (cx, cz, grassy) => { for (let i = 0; i < 4; i++) { const w = 8 - i * 1.6, d = 6 - i * 1.2; const b = box(w, 1.0, d, grassy ? grass : soil); b.position.set(cx, 0.5 + i, cz); b.castShadow = true; g.add(b); }
    if (grassy) { [[-2.2, -1.2], [1.6, 1.4], [-0.6, 2.1], [2.4, -1.6], [0.2, -0.2]].forEach(([dx, dz], i) => { const h = 1.0 + i * 0.6; const tr = box(0.3, 1.2, 0.3, trunk); tr.position.set(cx + dx, 0.6 + Math.round(h), cz + dz); g.add(tr); const lf = box(1.2, 1.0, 1.2, leaf); lf.position.set(cx + dx, 1.7 + Math.round(h), cz + dz); lf.castShadow = true; g.add(lf); }); } };
  mk(21, 4.5, false); mk(21, -3.2, true); return g;
}

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene); W.hemi.intensity = 0.55;
  const skyTop0 = W.skyMat.uniforms.top.value.clone(), skyBot0 = W.skyMat.uniforms.bot.value.clone();
  backHills(scene);
  // river: colour switches blue → mud in the hook and stays muddy; mud blobs drift downstream (−z)
  const riverMat = W.river.material; const ripMats = W.ripples.map((r) => r.material);
  const blobs = []; for (let i = 0; i < 10; i++) { const b = box(1.4 + (i % 3) * 0.5, 0.05, 0.9, plastic(MUD_L)); b.position.set(10.6 + (i * 1.37 % 3.6), 0.1, 0); b.visible = false; scene.add(b); blobs.push(b); }
  // rain: 260 instanced streaks in the hook volume
  const rainN = 260; const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.35, 0.02), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.55 }), rainN); rain.frustumCulled = false; scene.add(rain);
  const rainSeed = []; for (let i = 0; i < rainN; i++) rainSeed.push({ x: 6 + Math.random() * 8, z: -3 + Math.random() * 9, y0: Math.random() * 6, sp: 5 + Math.random() * 2 });
  const dummy = new THREE.Object3D();
  // experiment set
  const HA = [6.6, 0, -3.25], HB = [8.4, 0, -3.25]; // hill group origin; peak at z −3.9, front foot at z −2.6
  const hillA = hill(false), hillB = hill(true); hillA.position.set(...HA); hillB.position.set(...HB); scene.add(hillA, hillB);
  const poolA = pool(), poolB = pool(); poolA.position.set(6.6, 0, -2.0); poolB.position.set(8.4, 0, -2.0); scene.add(poolA, poolB);
  const signA = signPost('BUKIT A'), signB = signPost('BUKIT B'); signA.position.set(5.4, 0, -3.3); signA.rotation.y = 0.4; signB.position.set(9.7, 0, -3.1); signB.rotation.y = -0.4; scene.add(signA, signB);
  const bk1 = bucket(); scene.add(bk1); const bk2 = bucket(); scene.add(bk2);
  // pour column + flows
  const dropN = 12; const drops = []; for (let i = 0; i < dropN; i++) { const d = box(0.09, 0.26, 0.09, plastic(BLUE_L)); d.visible = false; scene.add(d); drops.push(d); }
  const flows = []; for (let i = 0; i < 4; i++) { const f = box(0.2, 0.05, 0.26, plastic(MUD)); f.visible = false; scene.add(f); flows.push(f); }
  const planted = new THREE.Group(); const ptr = box(0.12, 0.5, 0.12, plastic(0x7a4e2a)); ptr.position.y = 0.25; planted.add(ptr); const plf = box(0.46, 0.42, 0.46, plastic(0x9be36a)); plf.position.y = 0.7; planted.add(plf); const plfl = box(0.1, 0.1, 0.1, plastic(0xff6b6b)); plfl.position.set(0.12, 0.92, 0.18); planted.add(plfl); planted.position.set(6.3, 0.8, -3.45); planted.visible = false; scene.add(planted);
  // gag: giant coffee cup upstream
  const cup = giantCup(); cup.position.set(12.5, 0, 16); cup.rotation.x = -0.55; cup.visible = false; scene.add(cup); const stream = box(0.4, 1.5, 0.4, plastic(0x3e2410)); stream.position.set(12.5, 0.8, 13.55); stream.rotation.x = -0.28; stream.visible = false; scene.add(stream); const splashRing = box(1.4, 0.06, 1.0, plastic(0xe8d3b0)); splashRing.position.set(12.5, 0.12, 13.2); splashRing.visible = false; scene.add(splashRing);
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: erosionDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  // cast
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // ---- anchors ----
  const B_HOOK = [8.9, 0, 0.6], L_HOOK = [8.6, 0, 1.5], K_HOOK = [9.6, 0, 0.9], K_BACK = [9.0, 0, 1.15], P_START = [5.8, 0, 2.0], P_HINT = [8.3, 0, 2.3], P_EXP = [7.5, 0, -4.8];
  const L_EXP = [5.8, 0, -2.6], B_EXP = [9.5, 0, -2.2], B_TWO = [7.3, 0, -1.0], KA = [6.6, 1.0, -3.72], KB = [8.4, 1.0, -3.72];
  const wp = (a, t, extra = {}) => ({ t, x: a[0], z: a[2], y: a[1], ...extra });
  const bimaPath = [wp(B_HOOK, 0), wp(B_HOOK, 12.5), wp(B_EXP, 13.4), wp(B_EXP, 24.3), wp([9.3, 0, -0.9], 24.7), wp(B_TWO, 25.3), wp(B_TWO, 99)];
  const lunaPath = [wp(L_HOOK, 0), wp(L_HOOK, 11.0), wp(L_EXP, 12.3), wp(L_EXP, 99)];
  const kwekPath = [wp(K_HOOK, 0), wp(K_HOOK, 1.3, { hop: 0.3 }), wp(K_BACK, 1.65), wp(K_BACK, 12.5), wp([7.8, 0, -0.6], 13.1), wp([6.6, 0, -1.2], 13.5, { hop: 0.45 }), wp([6.6, 0.4, -2.95], 13.9, { hop: 0.3 }), wp(KA, 14.2), wp(KA, 15.95, { hop: 0.3 }), wp([7.5, 1.3, -3.72], 16.15, { hop: 0.2 }), wp(KB, 16.35), wp(KB, 26.3, { hop: 0.3 }), wp([7.5, 1.4, -3.72], 26.55, { hop: 0.2 }), wp(KA, 26.8), wp(KA, 99)];
  const blokPath = [wp(P_START, 0), wp(P_START, 8.0), wp(P_HINT, 9.3), wp(P_HINT, 12.4), wp(P_EXP, 13.4), wp(P_EXP, 99)];
  const holoPos = () => V(6.5, 2.3, -1.9);

  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK: from over the water looking at the bank — rain, river turning brown, Kwek at the edge backing off
      const k = ease.out(seg(t, 0.6, 2.8)); pos = mix(V(10.6, 1.3, 4.1), V(10.4, 1.25, 3.8), k); look = V(8.9, 0.8, 1.5); fov = fovFor(35);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.2) { // TEBAKAN: medium on Bima; WHIP upstream to the giant coffee cup pouring into the river
      const k = ease.io(seg(t, 6.9, 7.2)); pos = mix(V(7.1, 1.35, 0.9), V(12.5, 2.2, 8.0), k); look = mix(V(8.9, 1.1, 0.6), V(12.5, 1.5, 15.5), k); fov = fovFor(40);
    } else if (t < 12.4) { // PETUNJUK: Pak Blok at the bank points across the river; ZOOM OBJEK: the two hills (gundul vs berumput) frontal
      const k = ease.io(seg(t, 11.2, 11.55)); pos = mix(V(10.6, 1.5, 3.9), V(11.0, 2.4, 0.8), k); look = mix(V(8.5, 1.05, 1.7), V(21, 2.0, 0.6), k); fov = fovFor(35);
    } else if (t < 13.7) { const k = ease.out(seg(t, 12.4, 13.7)); pos = mix(V(6.6, 1.42, -1.15), V(6.58, 1.4, -1.2), k); look = V(5.8, 1.3, -2.6); fov = fovFor(85); }
    else if (t < 19.2) { // EKSPERIMEN: high front on the two hills + pools, Luna left, Bima right, Kwek on the hills; slow push-in
      const k = ease.io(seg(t, 15.0, 15.6)); pos = mix(V(7.5, 1.85, 1.6), V(7.3, 1.5, 0.0), k); look = mix(V(7.5, 0.55, -2.5), V(7.4, 0.7, -2.9), k); fov = lerp(fovFor(32), fovFor(35), k);
    } else if (t < 21.9) { // KERUH vs JERNIH: from the left-front, pools large, Bima right pointing
      const k = ease.out(seg(t, 19.2, 21.9)); pos = mix(V(5.6, 1.5, 0.6), V(5.8, 1.4, 0.3), k); look = V(7.8, 0.7, -2.3); fov = fovFor(40);
    } else if (t < 23.9) { const k = ease.out(seg(t, 21.9, 23.9)); pos = mix(V(6.95, 1.45, -0.5), V(6.9, 1.55, -0.3), k); look = mix(V(5.8, 1.3, -2.6), V(5.8, 1.6, -2.6), k); fov = fovFor(42); }
    else if (t < 26.3) { const k = ease.io(seg(t, 23.9, 24.5)); const hp = holoPos(); pos = mix(V(6.9, 1.55, -0.3), hp.clone().add(V(0, 0, 2.1)), k); look = mix(V(5.8, 1.6, -2.6), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k); }
    else if (t < 27.9) { const k = ease.out(seg(t, 26.3, 27.8)); const mid = V(6.55, 1.5, -1.8); pos = mix(mid.clone().add(V(0, 0.1, 2.8)), mid.clone().add(V(0, 0.1, 2.5)), k); look = mid; fov = fovFor(35); }
    else { // OUTRO: Kwek plants a tree on bukit A, Bima "rains" on him; CRANE OUT over the river bank
      const k = ease.io(seg(t, 29.2, 30)); pos = mix(V(8.9, 1.7, 0.2), V(3.5, 6.0, 3.0), k); look = mix(V(6.8, 0.95, -3.0), V(7.0, 1.0, -2.5), k); fov = lerp(fovFor(45), fovFor(35), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 24.5 && t < 26.3)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }

  const colMix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k));
  function pourColumn(t, t0, t1, from, toY, col) { // drops falling from `from` down to toY
    const on = t >= t0 && t < t1; drops.forEach((d, i) => { d.visible = on; if (!on) return; const ph = (t * 2.6 + i * 0.37) % 1; d.position.set(from.x + Math.sin(i * 2.1) * 0.07, lerp(from.y, toY, ph), from.z + Math.cos(i * 1.7) * 0.07); d.material.color.setHex(col); d.scale.y = 1 + ph; });
  }
  function slopeFlow(t, t0, t1, hx, col) { // blobs sliding down the slope from the peak to the pool
    const on = t >= t0 && t < t1; flows.forEach((f, i) => { f.visible = on; if (!on) return; const ph = (t * 1.5 + i * 0.25) % 1; const k = ease.in(ph); f.position.set(hx + Math.sin(i * 3.1) * 0.25, lerp(1.02, 0.14, k), lerp(-3.65, -2.05, k)); f.rotation.x = -0.5 * (1 - k); f.material.color.setHex(col); f.material.opacity = 1; });
  }

  function update(t) {
    W.update(t);
    // river flows toward −z (upstream = +z): override ripple drift, tint water, drift mud blobs
    W.ripples.forEach((r, i) => { r.position.z = (8 - i * 1.9) - ((t * 0.6 + i * 0.37) % 1.9); });
    const mud = t < 3 ? ease.io(seg(t, 0.15, 1.4)) : 1; riverMat.color.copy(colMix(BLUE, MUD, mud)); ripMats.forEach((m) => m.color.copy(colMix(BLUE_L, MUD_L, mud)));
    blobs.forEach((b, i) => { b.visible = t < 3 || t >= 6; b.position.z = 12 - ((t * 1.1 + i * 2.3) % 22); b.material.color.setHex(mud > 0.6 ? MUD : MUD_L); });
    const c = cameraAt(t);
    // weather: hook = rain + grey sky + dim sun; after the stinger the rain has stopped
    const storm = t < 3 ? 1 : 0;
    W.skyMat.uniforms.top.value.copy(skyTop0).lerp(new THREE.Color(0x6f7f91), storm); W.skyMat.uniforms.bot.value.copy(skyBot0).lerp(new THREE.Color(0xb3bcc6), storm);
    W.sun.intensity = lerp(2.2, 0.8, storm); W.hemi.intensity = lerp(0.55, 0.5, storm); W.sunBlock.visible = !storm;
    W.setSunAt(V(-0.45, 0.8, -0.4), t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    rain.visible = t < 3; if (rain.visible) { for (let i = 0; i < rainN; i++) { const s = rainSeed[i]; dummy.position.set(s.x, ((s.y0 - t * s.sp) % 6 + 6) % 6, s.z); dummy.rotation.set(0, 0, 0.08); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix); } rain.instanceMatrix.needsUpdate = true; }
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(9.0, 0.13, -1.2); W.gold.scale.setScalar(0.5); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    // gag cup 7.0–8.85
    cup.visible = t >= 7.0 && t < 8.85; stream.visible = false; splashRing.visible = false; if (cup.visible) { const sc = ease.back(seg(t, 7.0, 7.35)) * (1 - ease.in(seg(t, 8.6, 8.85))); cup.scale.setScalar(Math.max(0.001, sc)); cup.rotation.x = -0.55 - 0.12 * Math.sin(t * 3); const sy = ease.out(seg(t, 7.3, 7.7)) * sc; stream.visible = sy > 0.02; stream.scale.y = Math.max(0.001, sy); stream.position.y = 1.5 - 0.75 * sy; splashRing.visible = sy > 0.9; splashRing.scale.setScalar(1 + 0.15 * Math.sin(t * 14)); cup.userData.steam.forEach((s, i) => { s.position.y = 2.8 + ((t * 0.8 + i * 0.3) % 1.2); s.material.opacity = 0.6 * (1 - ((t * 0.8 + i * 0.3) % 1.2) / 1.2); }); }
    // experiment props pop in 13.7+
    const popA = ease.back(seg(t, 13.7, 14.0)), popB = ease.back(seg(t, 13.9, 14.2)); hillA.visible = t >= 13.7; hillB.visible = t >= 13.9; hillA.scale.setScalar(Math.max(0.001, popA)); hillB.scale.setScalar(Math.max(0.001, popB));
    poolA.visible = hillA.visible; poolB.visible = hillB.visible; poolA.scale.setScalar(Math.max(0.001, popA)); poolB.scale.setScalar(Math.max(0.001, popB)); signA.visible = hillA.visible; signB.visible = hillB.visible; signA.scale.setScalar(Math.max(0.001, popA)); signB.scale.setScalar(Math.max(0.001, popB));
    poolA.userData.water.material.color.copy(colMix(BLUE, MUD, seg(t, 15.25, 15.9))); poolB.userData.water.material.color.setHex(BLUE); poolB.userData.water.scale.y = 1 + 0.6 * Math.max(0, Math.sin((t - 17.25) * 10)) * (t >= 17.25 && t < 17.9 ? 1 : 0);
    // flows
    if (t >= 15.1 && t < 16.1) slopeFlow(t, 15.1, 16.1, 6.6, MUD); else if (t >= 16.8 && t < 17.7) slopeFlow(t, 16.8, 17.7, 8.4, BLUE_L); else flows.forEach((f) => (f.visible = false));
    planted.visible = t >= 27.95; planted.scale.setScalar(Math.max(0.001, ease.back(seg(t, 27.95, 28.3))));

    // ---- PAK BLOK ----
    blok.resetPose(); { const p = pathAt(blokPath, t); blok.group.position.set(p.x, p.y, p.z); const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (p.moving) { blok.group.rotation.y = Math.atan2(p.dx, p.dz); walk(blok, t, 1, 2.0); } else idle(blok, t, 3.1);
      if (t < 8.0) { blok.group.rotation.y = 1.2; }
      else if (t < 12.4) { if (!p.moving) { blok.group.rotation.y = 1.0; expr = 'serius'; const pt = ease.back(seg(t, 9.4, 9.7)) * (1 - ease.io(seg(t, 11.0, 11.3))); P.armR.rotation.x = -1.5 * pt; P.armR.rotation.z = -0.9 * pt; P.headP.rotation.y = -0.6 * pt; // points across the river on "BUKITNYA"
          const q = ease.io(seg(t, 10.6, 10.9)); P.headP.rotation.z = 0.2 * q; if (t >= 10.6) expr = 'senang'; } }
      else { if (!p.moving) { blok.group.rotation.y = Math.PI; if (t >= 19.4 && t < 21.9) { P.headP.rotation.z = 0.15; expr = 'kaget'; } if (t >= 26.3) expr = 'senang'; if (t >= 28.3) { const k = ease.back(seg(t, 28.3, 28.6)); P.armL.rotation.x = -2.0 * k; P.armR.rotation.x = -2.0 * k; } } }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, p.y, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      if (t < 3) { luna.group.rotation.y = 0.8; expr = t < 0.8 ? 'senyum' : 'kaget'; if (t >= 1.2) { const k = ease.back(seg(t, 1.2, 1.5)); Lp.armR.rotation.x = -2.2 * k; Lp.armR.rotation.z = -0.5 * k; Lp.armL.rotation.x = -2.2 * k; Lp.armL.rotation.z = 0.5 * k; Lp.headP.rotation.x = -0.1 * k; bk.visible = k < 0.5; } } // hands to cheeks
      else if (t < 11.0) { luna.group.rotation.y = 0.8; expr = 'serius'; if (t >= 8.0 && t < 8.7) Lp.headP.rotation.y = Math.sin((t - 8.0) * 14) * 0.18; if (t >= 9.6 && t < 11.0) Lp.headP.rotation.y = -0.6 * ease.io(seg(t, 9.6, 9.9)); } // shakes head at the coffee; looks across the river
      else if (t < 13.7) { if (!p.moving) { luna.group.rotation.y = 0.5; const g = seg(t, 12.2, 12.4) * (1 - seg(t, 12.4, 12.6)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 12.45, 12.75)); Lp.armR.rotation.x = -1.3 * k; Lp.armR.rotation.z = -0.8 * k; Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; } } // "Coba": points to the hills
      else if (t < 19.2) { luna.group.rotation.y = 0.5; expr = 'senyum'; const pa = ease.back(seg(t, 14.05, 14.3)) * (1 - ease.io(seg(t, 14.9, 15.1))); const pb = ease.back(seg(t, 15.05, 15.3)) * (1 - ease.io(seg(t, 16.2, 16.4))); Lp.armR.rotation.x = -1.3 * (pa + pb); Lp.armR.rotation.z = -0.35 * pa - 1.0 * pb; Lp.headP.rotation.y = -0.1 * pa - 0.55 * pb; // GUNDUL → A ; berumput → B
        const h = ease.back(seg(t, 16.45, 16.75)) * (1 - ease.io(seg(t, 17.6, 17.8))); Lp.armR.rotation.x = lerp(Lp.armR.rotation.x, -2.6, h); Lp.armR.rotation.z = lerp(Lp.armR.rotation.z, -0.2, h); Lp.headP.rotation.x = -0.25 * h; if (h > 0.5) expr = 'senang'; } // "HUJANNYA": points up
      else if (t < 21.9) { luna.group.rotation.y = 0.5; expr = t >= 19.8 ? 'kaget' : 'senyum'; Lp.headP.rotation.y = -0.4; }
      else { luna.group.rotation.y = 0.5; const k = ease.back(seg(t, 21.9, 22.4)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 24.6 && t < 25.3) { Lp.armR.rotation.x = -1.6; Lp.armR.rotation.z = -0.4 + 0.3 * Math.sin((t - 24.6) * 9); } // "EROSI": hand sweeps
        if (t >= 25.6 && t < 26.3) { Lp.armR.rotation.x = -1.2; Lp.armR.rotation.z = -0.9; Lp.headP.rotation.y = -0.3; } // "AKAR": points at bukit B
        if (t >= 26.3) { luna.group.rotation.y = 0.3; Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.3, 26.6)); Lp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.3, 26.6)); Lp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.3, 26.6)); bk.userData.open(1); }
        if (t >= 27.9) { luna.group.rotation.y = 0.9; Lp.headP.rotation.y = 0.2; Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = 'senang'; if (t >= 28.75) { Lp.armL.rotation.x = -2.1 * ease.back(seg(t, 28.75, 29.05)); Lp.armR.rotation.x = -2.1 * ease.back(seg(t, 28.75, 29.05)); } } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, p.y, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 3) { bima.group.rotation.y = 0.9; expr = t < 0.5 ? 'senyum' : 'kaget'; if (t >= 1.05) { const k = ease.back(seg(t, 1.05, 1.35)); Bp.armR.rotation.x = -1.5 * k; Bp.armR.rotation.z = -0.35 * k; Bp.torsoG.rotation.x = -0.1 * k; Bp.armL.rotation.x = -0.4; Bp.armL.rotation.z = 0.4; } } // "COKELAT": points at the river
      else if (t < 9.2) { bima.group.rotation.y = -1.3; expr = 'senang'; const k = ease.back(seg(t, 6.45, 6.75)); bima.group.rotation.y = lerp(-1.3, -0.5, k); Bp.armR.rotation.x = -1.7 * k; Bp.armR.rotation.z = -0.2 * k; Bp.headP.rotation.x = -0.2 * k; const k2 = ease.back(seg(t, 7.6, 7.9)); Bp.armL.rotation.x = -1.2 * k2; Bp.armL.rotation.z = 0.6 * k2; if (t >= 8.85) expr = 'kaget'; } // "KOPI RAKSASA": points upstream
      else if (t < 12.5) { bima.group.rotation.y = 0.9; expr = 'serius'; Bp.headP.rotation.y = -0.6 * ease.io(seg(t, 9.6, 9.9)); if (t >= 11.0 && t < 11.3) expr = 'kaget'; }
      else if (t < 19.2) { if (!p.moving) { bima.group.rotation.y = -0.9; Bp.headP.rotation.y = 0.2; expr = t >= 15.3 && t < 16.2 ? 'kaget' : 'senyum'; if (t >= 15.3 && t < 16.0) { Bp.armR.rotation.x = -1.3 * ease.back(seg(t, 15.3, 15.55)); Bp.armR.rotation.z = 0.5; } } } // A turns muddy: points
      else if (t < 21.9) { if (!p.moving) { bima.group.rotation.y = -0.9; expr = 'kaget'; const k = ease.back(seg(t, 19.75, 20.05)) * (1 - ease.io(seg(t, 20.7, 20.9))); Bp.armR.rotation.x = -1.3 * k; Bp.armR.rotation.z = 0.7 * k; Bp.torsoG.rotation.x = 0.12 * k; const k2 = ease.back(seg(t, 20.95, 21.25)); Bp.armR.rotation.x = lerp(Bp.armR.rotation.x, -1.4, k2); Bp.armR.rotation.z = lerp(Bp.armR.rotation.z, 0.1, k2); if (k2 > 0.5) expr = 'senang'; Bp.headP.rotation.y = 0.3 * k - 0.1 * k2; } } // "KERUH" → A ; "JERNIH" → B
      else if (t < 27.9) { if (!p.moving) { bima.group.rotation.y = t < 25.3 ? -0.9 : -0.3; expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 26.3) { Bp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.3, 26.6)); Bp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.3, 26.6)); } } }
      else { bima.group.rotation.y = -2.3; expr = t < 28.5 ? 'senyum' : 'senang'; const lift = ease.io(seg(t, 28.3, 28.6)); const tip = ease.io(seg(t, 28.6, 28.8)); Bp.armL.rotation.x = -2.4 * lift; Bp.armR.rotation.x = -2.4 * lift; Bp.armL.rotation.z = 0.3 * lift; Bp.armR.rotation.z = -0.3 * lift; Bp.torsoG.rotation.x = -0.1 * lift + 0.25 * tip; Bp.headP.rotation.x = -0.3 * lift + 0.4 * tip; }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0; kwek.group.rotation.x = 0;
      if (t < 12.5) { if (p.hop) { kwek.group.rotation.y = Math.PI / 2; K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; led = 'panic'; }
        else { kwek.group.rotation.y = t < 1.3 ? Math.PI / 2 : (t < 2.4 ? Math.PI / 2 : lerp(Math.PI / 2, 0.9, ease.io(seg(t, 2.4, 2.8)))); kwekIdle(kwek, t, 0.4); if (t < 1.3) { const lean = ease.io(seg(t, 0.2, 0.9)) * (1 - ease.io(seg(t, 1.0, 1.3))); K.bodyG.rotation.x = 0.35 * lean; K.headP.rotation.x = -0.2 * lean; K.footR.rotation.x = -0.6 * lean; led = t < 0.9 ? 'happy' : 'q'; } else { led = t < 2.3 ? 'panic' : 'q'; if (t >= 1.65 && t < 2.3) { K.wingL.rotation.z = -0.8 + 0.3 * Math.sin(t * 20); K.wingR.rotation.z = 0.8 - 0.3 * Math.sin(t * 20); } if (t >= 6.2 && t < 9.2) { led = t >= 7.0 ? 'q' : 'normal'; K.headP.rotation.y = -0.5 * ease.io(seg(t, 7.0, 7.3)); } if (t >= 9.6 && t < 12.4) { K.headP.rotation.y = -0.7 * ease.io(seg(t, 9.6, 9.9)); } } } }
      else if (t < 14.2) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.9, 3.2); } else { kwek.group.rotation.y = p.hop ? Math.PI : smoothAngle('kw', Math.PI, 0.4); kwekIdle(kwek, t, 0.4); if (p.hop) { K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } } led = 'happy'; }
      else if (t < 26.3) { if (p.hop) { kwek.group.rotation.y = smoothAngle('kw', 0, 0.3); K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; led = 'happy'; }
        else { kwek.group.rotation.y = smoothAngle('kw', 0, 0.3); kwekIdle(kwek, t, 0.4); led = 'normal';
          const pourA = ease.io(seg(t, 14.75, 14.95)) * (1 - ease.io(seg(t, 15.75, 15.95))), pourB = ease.io(seg(t, 16.45, 16.65)) * (1 - ease.io(seg(t, 17.45, 17.65))); const pour = pourA + pourB; K.wingR.rotation.z = 1.9 * pour; K.wingR.rotation.x = -0.6 * pour; K.headP.rotation.x = 0.3 * pour; if (pour > 0.5) led = 'happy';
          if (t >= 15.3 && t < 15.95) { led = 'q'; K.headP.rotation.z = 0.3 * ease.io(seg(t, 15.3, 15.5)); } // sees the mud
          if (t >= 17.25 && t < 18.3) { led = 'happy'; kwek.group.position.y += 0.06 * Math.abs(Math.sin((t - 17.25) * 12)); }
          if (t >= 19.2 && t < 21.9) { if (t >= 20.3 && t < 21.2) { K.headP.rotation.x = 0.6 * Math.sin(seg(t, 20.3, 21.2) * Math.PI); K.bodyG.rotation.x = 0.25 * Math.sin(seg(t, 20.3, 21.2) * Math.PI); led = 'happy'; } else led = 'normal'; } // dips his beak toward pool B... from the hill top (cartoon)
          if (t >= 21.9) led = t >= 26.0 ? 'happy' : 'normal'; } }
      else { if (p.hop) { kwek.group.rotation.y = smoothAngle('kw', 0, 0.3); K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; led = 'happy'; }
        else { kwek.group.rotation.y = smoothAngle('kw', 0, 0.3); kwekIdle(kwek, t, 0.4); led = 'happy'; const plant = ease.io(seg(t, 27.6, 27.95)) * (1 - ease.io(seg(t, 28.0, 28.2))); K.bodyG.rotation.x = 0.4 * plant; K.wingL.rotation.z = -1.2 * plant; K.wingR.rotation.z = 1.2 * plant; // plants the tree
          const proud = ease.back(seg(t, 28.25, 28.55)) * (1 - ease.io(seg(t, 28.85, 29.05))); K.bodyG.rotation.x = lerp(K.bodyG.rotation.x, -0.15, proud); K.wingL.rotation.z = lerp(K.wingL.rotation.z, -2.2, proud); K.wingR.rotation.z = lerp(K.wingR.rotation.z, 2.2, proud); K.headP.rotation.x = -0.25 * proud;
          if (t >= 29.0) { led = 'sad'; K.bodyG.rotation.x = 0.1; K.headP.rotation.x = 0.35; K.wingL.rotation.z = -0.2; K.wingR.rotation.z = 0.2; } } }
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- buckets ----
    { // Kwek's bucket: appears at 13.7 in his right wing; tilts when pouring
      const kp = kwek.group.position; const fwd = V(Math.sin(kwek.group.rotation.y), 0, Math.cos(kwek.group.rotation.y)); const side = V(fwd.z, 0, -fwd.x);
      bk1.visible = t >= 13.7 && t < 27.5; const pourA = ease.io(seg(t, 14.75, 14.95)) * (1 - ease.io(seg(t, 15.75, 15.95))), pourB = ease.io(seg(t, 16.45, 16.65)) * (1 - ease.io(seg(t, 17.45, 17.65))); const pour = pourA + pourB;
      bk1.position.copy(kp).addScaledVector(fwd, 0.3 + 0.1 * pour).addScaledVector(side, 0.22 * (1 - pour) - 0.05 * pour).add(V(0, 0.28 + 0.32 * pour, 0)); bk1.rotation.set(fwd.z * 1.9 * pour, kwek.group.rotation.y, -fwd.x * 1.9 * pour); bk1.userData.water.visible = pour < 0.5 || t < 15.0;
      if (pourA > 0.5) pourColumn(t, 14.9, 15.8, bk1.position.clone().addScaledVector(fwd, 0.15).add(V(0, 0.05, 0)), 1.02, BLUE_L); else if (pourB > 0.5) pourColumn(t, 16.6, 17.5, bk1.position.clone().addScaledVector(fwd, 0.15).add(V(0, 0.05, 0)), 1.02, BLUE_L);
      else if (t >= 28.65 && t < 29.35) { const from = bk2.position.clone().add(V(0, 0.2, 0)), to = V(6.6, 1.75, -3.6); drops.forEach((d, i) => { const ph = (t * 1.6 + i * 0.26) % 1; d.visible = true; d.position.copy(from).lerp(to, ph); d.position.y += 0.7 * Math.sin(ph * Math.PI); d.material.color.setHex(BLUE_L); d.scale.set(1.3, 1.3, 1.3); }); } else { drops.forEach((d) => { d.visible = false; d.scale.set(1, 1, 1); }); }
      // Bima's bucket: in both hands from 27.9; raised and tipped over Kwek at 28.6
      bk2.visible = t >= 27.9; if (bk2.visible) { const bp = bima.group.position; const bf = V(Math.sin(bima.group.rotation.y), 0, Math.cos(bima.group.rotation.y)); const lift = ease.io(seg(t, 28.3, 28.6)); const tip = ease.io(seg(t, 28.6, 28.8)); bk2.scale.setScalar(1.3); bk2.position.copy(bp).addScaledVector(bf, 0.45 - 0.3 * lift).add(V(0, 0.95 + 1.0 * lift, 0)); bk2.rotation.set(1.6 * tip * bf.z, bima.group.rotation.y, -1.6 * tip * bf.x); bk2.userData.water.visible = tip < 0.5; }
    }
    // ---- hologram ----
    holo.visible = t >= 22.6 && t < 27.6; if (holo.visible) { const k = ease.back(seg(t, 22.6, 23.3)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 27.2) holo.scale.multiplyScalar(1 - seg(t, 27.2, 27.6)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['SUNGAINYA', 'GANTI WARNA?!'], t, -0.4, { size: 78, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.9) OV.drawEpisodeTag(ctx, 'EP 9 · Air Sungai Jadi Keruh Pas Hujan', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 11.7 && t < 12.4) { OV.drawSmall(ctx, '← BERUMPUT', t, 11.7, { x: 50, y: 560, size: 34, fill: '#8fd6ff' }); OV.drawSmall(ctx, 'GUNDUL →', t, 11.75, { x: 480, y: 560, size: 34, fill: '#ffb703' }); }
    if (t >= 17.6 && t < 21.9) OV.drawSticker(ctx, 'A: KERUH', t, 17.6, { x: 215, y: 600, size: 44, rot: -0.06, hold: 9 });
    if (t >= 18.35 && t < 21.9) OV.drawSticker(ctx, 'B: JERNIH', t, 18.35, { x: 505, y: 600, size: 44, rot: 0.06, hold: 9 });
    if (t >= 19.2 && t < 21.9) OV.drawSmall(ctx, 'Hujan sama banyak → tanah bukit gundul ikut hanyut', t, 19.2, { x: 40, y: 190, size: 27, fill: '#8fc2ff' });
    if (t >= 26.3 && t < 28.0) OV.drawSticker(ctx, 'EROSI', t, 26.3, { x: 360, y: 330, size: 110, rot: -0.07, hold: 1.6 });
    if (t >= 28.3) { OV.drawSmall(ctx, 'Coba di rumah: 2 nampan tanah, 1 ditutup daun, lalu siram', t, 28.3, { x: 40, y: 845, size: 23 }); if (t >= 29.0) OV.drawSmall(ctx, 'Episode berikutnya: Roti Mengembang Sendiri!', t, 29.0, { x: 40, y: 890, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
