// KOTAK TANYA — Episode 7 "Suara Bima Menggema di Gua" — deterministic render(t). Gua blok dekat sungai; gelombang suara digambar sebagai cincin cyan yang berjalan dan MEMANTUL dari dinding batu.
import * as THREE from '/node_modules/three/build/three.module.js';
import { createHuman, createKwek, idle, walk, blinkOn, kwekRun, kwekIdle, ease, seg, lerp, clamp01, box, plastic } from '/lib/avatar.js';
import { buildWorld, book, logoStage, makeTextTexture } from '/lib/world.js';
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

function echoDiagramTexture() { // hologram: mulut → gelombang → DINDING → gelombang balik → telinga; MEMANTUL
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // wall on the right
  x.fillStyle = '#9aa3ad'; x.fillRect(600, 110, 90, 420); x.strokeStyle = '#ffffff'; x.lineWidth = 6; for (let r = 0; r < 4; r++) for (let cc = 0; cc < 2; cc++) x.strokeRect(600 + cc * 45, 110 + r * 105, 45, 105);
  // head (speaker) on the left: mouth + ear
  x.fillStyle = '#ffd9b3'; x.fillRect(90, 200, 150, 150); x.fillStyle = '#101828'; x.fillRect(125, 240, 22, 22); x.fillRect(175, 240, 22, 22); x.fillStyle = '#ff6b6b'; x.beginPath(); x.arc(160, 315, 22, 0, Math.PI); x.fill();
  // outgoing arcs (orange) and returning arcs (cyan)
  x.lineWidth = 10; for (let i = 0; i < 4; i++) { x.strokeStyle = '#ffb703'; x.beginPath(); x.arc(250 + i * 85, 290, 40, -1.0, 1.0); x.stroke(); }
  for (let i = 0; i < 4; i++) { x.strokeStyle = '#4df0ff'; x.beginPath(); x.arc(560 - i * 85, 400, 40, Math.PI - 1.0, Math.PI + 1.0); x.stroke(); }
  x.fillStyle = '#ffffff'; x.font = 'bold 34px Baloo2'; x.fillText('SUARA PERGI →', 400, 230); x.fillText('← BALIK (GEMA)', 400, 480); x.fillText('DINDING', 645, 575);
  x.fillStyle = '#4df0ff'; x.font = 'bold 118px Baloo2'; x.fillText('MEMANTUL', S / 2, 690);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function signPost(label) { const g = new THREE.Group(); const post = box(0.08, 1.1, 0.08, plastic(0x9a6a3e)); post.position.y = 0.55; g.add(post); const tex = makeTextTexture(label, { size: 120, fill: '#1b1b1b', bg: '#fff1d6', w: 512, h: 192 }); const b = box(0.9, 0.34, 0.06, plastic(0xfff1d6)); b.position.y = 1.15; g.add(b); const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); face.position.set(0, 1.15, 0.035); g.add(face); return g; }
function cave(scene) { // blocky rock hill at x 3..10, z 8.5..14 with a tunnel 2.2 wide × 2.4 tall facing −z
  const g = new THREE.Group(); scene.add(g); const rock = plastic(0x8d949c), rock2 = plastic(0x7a828a), dark = plastic(0x3a3f45, { roughness: 1 });
  const P = (w, h, d, x, y, z, m = rock) => { const b = box(w, h, d, m); b.position.set(x, y, z); g.add(b); return b; };
  P(2.4, 4.2, 5.5, 4.2, 2.1, 11.25); // left mass (x 3..5.4)
  P(2.4, 4.2, 5.5, 8.8, 2.1, 11.25, rock2); // right mass (x 7.6..10)
  P(2.2, 1.8, 5.5, 6.5, 3.3, 11.25); // lintel above the tunnel (y 2.4..4.2)
  P(7.0, 3.4, 1.0, 6.5, 1.7, 13.5, rock2); // back wall (z 13..14)
  P(5.0, 1.4, 4.0, 6.5, 4.9, 11.5, rock2); P(3.0, 1.0, 2.5, 6.2, 6.0, 11.8); // caps
  P(1.4, 1.0, 1.4, 3.0, 0.5, 8.2, rock2); P(1.0, 0.7, 1.0, 10.2, 0.35, 8.6); P(0.8, 0.5, 0.8, 9.0, 0.25, 7.6, rock2); // rubble at the foot
  P(2.2, 0.06, 4.5, 6.5, 0.03, 11.25, dark); // dark tunnel floor
  for (let i = 0; i < 5; i++) P(0.16, 0.5 + (i % 2) * 0.3, 0.16, 5.7 + i * 0.4, 2.4 - 0.25 - (i % 2) * 0.15, 9.6 + (i % 3) * 1.1, rock2); // stalactites
  g.userData = { wallZ: 13.0, mouthZ: 8.5, faceZ: 8.5 }; return g;
}
function paddy(scene) { // open rice field: flat patch + tuft rows + low bund
  const g = new THREE.Group(); g.position.set(0.5, 0, 10.5); scene.add(g);
  const base = box(5.2, 0.08, 5.2, plastic(0x8fe07a)); base.position.y = 0.04; g.add(base);
  const wat = box(4.8, 0.03, 4.8, plastic(0x9fe3ff, { transparent: true, opacity: 0.55 })); wat.position.y = 0.085; g.add(wat);
  const tuft = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.45, 0.07), plastic(0x3fae5a), 100); const m = new THREE.Matrix4(); let n = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { if (Math.hypot(i - 4.5, j - 4.5) < 1.3) continue; m.makeTranslation(-2.1 + i * 0.47, 0.3, -2.1 + j * 0.47); tuft.setMatrixAt(n++, m); } tuft.count = n; tuft.castShadow = true; g.add(tuft);
  for (const [x, z, w, d] of [[0, 2.7, 5.6, 0.3], [0, -2.7, 5.6, 0.3], [2.7, 0, 0.3, 5.6], [-2.7, 0, 0.3, 5.6]]) { const b = box(w, 0.18, d, plastic(0xd9b27c)); b.position.set(x, 0.09, z); g.add(b); }
  return g;
}

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene); W.hemi.intensity = 0.55;
  const gua = cave(scene); paddy(scene);
  const signA = signPost('KOTAK A'), signB = signPost('KOTAK B'); signA.position.set(-1.7, 0.1, 12.9); signA.rotation.y = 0.3; signB.position.set(2.9, 0, 6.6); signB.rotation.y = 3.6; scene.add(signA, signB);
  const caveLight = new THREE.PointLight(0xffe2b0, 0.9, 7, 1.5); caveLight.position.set(6.5, 1.9, 10.2); scene.add(caveLight);
  // sound rings: pool of 30 half-torus meshes, assigned per frame to active events
  const ringGeo = new THREE.TorusGeometry(0.32, 0.035, 6, 20, Math.PI * 1.1); const rings = [];
  for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x4df0ff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); rings.push(m); }
  // events: t0, origin, dir (unit), wall distance (null = open), speed, life, colour
  const EV = [];
  const ev = (t0, o, d, wall, col = 0x4df0ff, speed = 8, life = 1.6, n = 3) => EV.push({ t0, o, d: d.clone().normalize(), wall, col, speed, life, n });
  ev(0.55, V(6.5, 1.35, 7.9), V(0, 0, 1), 5.1, 0xffb703, 8, 2.6); // Bima's HALO into the cave, bounces off the back wall (returns ≈1.85)
  ev(10.9, V(6.0, 1.3, 8.1), V(0.05, 0, 1), 4.9, 0xffb703, 8, 1.6); // Pak Blok's clap
  for (const d of [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1), V(1, 0, 1), V(-1, 0, 1), V(1, 0, -1), V(-1, 0, -1)]) ev(14.4, V(0.5, 1.0, 10.5), d, null, 0x4df0ff, 5, 1.1, 2); // Kotak A: spreads, never returns
  ev(16.2, V(4.2, 1.0, 6.5), V(0, 0, 1), 2.0, 0x4df0ff, 8, 1.3); // Kotak B: hits the rock face at z 8.5, returns ≈16.7
  for (const t0 of [17.7, 18.05, 18.35, 18.6, 18.8]) ev(t0, V(4.2, 1.0, 6.5), V(0, 0, 1), 2.0, 0x4df0ff, 8, 1.3);
  ev(27.75, V(6.5, 1.0, 8.2), V(0, 0, 1), 4.8, 0x4df0ff, 8, 2.6, 4); // outro: into the cave, many returns
  // Bima clones for the gag
  const clones = []; for (let i = 0; i < 4; i++) { const c = createHuman('bima'); c.group.position.set(6.5 + (i % 2 ? 0.25 : -0.25), 0, 9.6 + i * 1.0); c.group.rotation.y = Math.PI; c.group.visible = false; scene.add(c.group); clones.push(c); }
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false; holo.rotation.y = Math.PI;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: echoDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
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
  const B_HOOK = [6.5, 0, 7.6], L_HOOK = [7.6, 0, 6.6], K_HOOK = [7.9, 0, 6.3], K_HIDE = [7.95, 0, 5.85], P_HOOK = [5.0, 0, 6.9], P_HINT = [6.0, 0, 7.9];
  const K_A = [0.5, 0, 10.5], B_A = [4.0, 0, 9.6], L_A = [4.2, 0, 8.4], K_B = [4.2, 0, 6.5], B_B = [5.2, 0, 5.7], L_B = [6.1, 0, 5.2], P_B = [3.2, 0, 4.4], K_OUT = [6.5, 0, 8.2], L_CLOSE = [6.4, 0, 5.3];
  const wp = (a, t, extra = {}) => ({ t, x: a[0], z: a[2], y: a[1], ...extra });
  const bimaPath = [wp(B_HOOK, 0), wp(B_HOOK, 11.8), wp([4.3, 0, 8.9], 12.4), wp(B_A, 13.0), wp(B_A, 15.0), wp(B_B, 15.6), wp(B_B, 99)];
  const lunaPath = [wp(L_HOOK, 0), wp(L_HOOK, 11.4), wp([7.8, 0, 6.0], 11.7), wp([7.8, 0, 6.0], 13.05), wp([5.7, 0, 7.0], 13.5), wp(L_A, 13.9), wp(L_A, 15.0), wp(L_B, 15.7), wp(L_B, 99)];
  const kwekPath = [wp(K_HOOK, 0), wp(K_HOOK, 1.3), wp(K_HIDE, 1.6), wp(K_HIDE, 11.8), wp([4.6, 0, 6.9], 12.2), wp([1.9, 0, 7.2], 12.6), wp(K_A, 13.0), wp(K_A, 15.0), wp(K_B, 15.5), wp(K_B, 27.3), wp(K_OUT, 27.6), wp(K_OUT, 99)];
  const blokPath = [wp(P_HOOK, 0), wp(P_HOOK, 8.9), wp(P_HINT, 9.25), wp(P_HINT, 11.8), wp(P_B, 12.3), wp(P_B, 99)];
  const holoPos = () => V(6.0, 2.35, 5.5);

  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK: from inside the dark cave looking out: Bima shouting into the cave, Luna, Kwek hiding behind her
      const k = ease.out(seg(t, 1.2, 2.6)); pos = mix(V(6.5, 1.3, 12.2), V(6.4, 1.25, 10.6), k); look = mix(V(6.6, 1.15, 6.8), V(6.7, 1.2, 6.9), k); fov = fovFor(35);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.2) { // TEBAKAN: medium on Bima at the mouth; WHIP into the cave: a row of mimicking Bimas
      const k = ease.io(seg(t, 6.9, 7.2)); pos = mix(V(5.7, 1.3, 5.0), V(6.5, 1.3, 8.0), k); look = mix(V(6.5, 1.15, 7.6), V(6.5, 1.0, 12.5), k); fov = fovFor(40);
    } else if (t < 11.85) { // PETUNJUK: Pak Blok at the mouth, hand to ear, claps; ZOOM OBJEK: follow the wave to the back wall (frontal)
      const k = ease.io(seg(t, 11.0, 11.4)); pos = mix(V(6.5, 1.35, 10.4), V(6.5, 1.25, 10.2), k); look = mix(V(6.0, 1.05, 7.7), V(6.5, 1.25, 13.0), k); fov = lerp(fovFor(35), fovFor(45), k);
    } else if (t < 13.1) { const k = ease.out(seg(t, 11.85, 13.1)); pos = mix(V(7.8, 1.42, 4.25), V(7.8, 1.38, 4.5), k); look = V(7.8, 1.3, 6.0); fov = fovFor(85); }
    else if (t < 15.2) { // KOTAK A: wide high over the open paddy, Kwek small in the middle, rings spread and die
      const k = seg(t, 13.1, 15.2); pos = mix(V(1.2, 2.8, 15.5), V(1.0, 2.7, 15.0), k); look = V(0.5, 0.5, 10.0); fov = fovFor(35);
    } else if (t < 17.6) { // KOTAK B: Kwek in profile facing the rock face, rings go and come back
      const k = ease.out(seg(t, 15.2, 17.6)); pos = mix(V(1.6, 1.2, 4.6), V(1.9, 1.15, 4.8), k); look = V(4.6, 1.0, 7.4); fov = fovFor(40);
    } else if (t < 21.9) { // FAST KWEKS: from the rock face looking back at Kwek's face, Bima & Luna behind; Kwek gets dizzy
      const k = ease.out(seg(t, 17.6, 21.9)); pos = mix(V(4.5, 1.05, 8.3), V(4.4, 1.0, 8.0), k); look = V(4.9, 0.95, 6.0); fov = fovFor(38);
    } else if (t < 23.9) { const k = ease.out(seg(t, 21.9, 23.9)); pos = mix(V(6.0, 1.45, 3.0), V(6.0, 1.55, 3.25), k); look = mix(V(6.1, 1.3, 5.2), V(6.1, 1.62, 5.2), k); fov = fovFor(42); }
    else if (t < 25.9) { const k = ease.io(seg(t, 23.9, 24.5)); const hp = holoPos(); pos = mix(V(6.0, 1.55, 3.25), hp.clone().add(V(0, 0, -2.1)), k); look = mix(V(6.1, 1.62, 5.2), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k); }
    else if (t < 27.5) { const k = ease.out(seg(t, 25.9, 27.3)); const mid = V(5.65, 1.55, 5.45); pos = mix(mid.clone().add(V(0, 0, -2.7)), mid.clone().add(V(0, 0, -2.4)), k); look = mid; fov = fovFor(35); }
    else { // OUTRO: from inside the cave at Kwek in the mouth; rings fly past; CRANE OUT over the hill
      const k = ease.io(seg(t, 29.2, 30)); pos = mix(V(6.5, 1.1, 11.4), V(2.5, 5.5, 1.5), k); look = mix(V(6.5, 0.9, 8.2), V(6.0, 1.2, 9.0), k); fov = lerp(fovFor(45), fovFor(35), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 24.5 && t < 25.9)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  const tmp = new THREE.Vector3();
  function updateRings(t) {
    rings.forEach((r) => (r.visible = false)); let ri = 0;
    for (const e of EV) { const age = t - e.t0; if (age < 0 || age > e.life) continue;
      for (let j = 0; j < e.n; j++) { if (ri >= rings.length) break; const s = (age - j * 0.09) * e.speed; if (s <= 0) continue; let d = s, back = false; if (e.wall !== null && s > e.wall) { d = 2 * e.wall - s; back = true; if (d < 0) { d = -d; back = false; if (d > e.wall) { d = 2 * e.wall - d; back = true; } } }
        const bounces = e.wall === null ? 0 : Math.floor(s / e.wall); const fade = clamp01(1 - age / e.life) * (e.wall === null ? 1 : Math.pow(0.75, bounces));
        if (fade <= 0.02 || d < 0) continue; const r = rings[ri++]; r.visible = true; r.position.copy(e.o).addScaledVector(e.d, Math.max(0.05, d)); r.lookAt(r.position.clone().add(e.d)); r.rotation.z += back ? Math.PI * 0.95 : -Math.PI * 0.05; const sc = 1 + Math.min(d, 6) * 0.22 + j * 0.15; r.scale.setScalar(sc); r.material.color.setHex(back ? 0x4df0ff : e.col); r.material.opacity = 0.85 * fade; }
    }
  }

  function update(t) {
    W.update(t); const c = cameraAt(t);
    W.setSunAt(V(-0.45, 0.8, -0.4), t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(3.0, 1.25, 8.2); W.gold.scale.setScalar(0.5); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    updateRings(t);
    // signs pop
    signA.visible = t >= 13.3; signA.scale.setScalar(Math.max(0.001, ease.back(seg(t, 13.3, 13.6)))); signB.visible = t >= 15.4; signB.scale.setScalar(Math.max(0.001, ease.back(seg(t, 15.4, 15.7))));
    // clones gag 7.0–8.85: each mimics Bima's point with a growing delay, then buyar
    clones.forEach((cl, i) => { const on = t >= 7.0 && t < 8.85; cl.group.visible = on; if (!on) return; cl.resetPose(); const sc = ease.back(seg(t, 7.05 + i * 0.3, 7.3 + i * 0.3)) * (1 - ease.in(seg(t, 8.6, 8.85))); cl.group.scale.setScalar(Math.max(0.001, sc)); const k = ease.back(seg(t, 7.4 + i * 0.25, 7.7 + i * 0.25)); cl.parts.armR.rotation.x = -1.4 * k; cl.parts.armR.rotation.z = -0.5 * k; cl.parts.headP.rotation.y = 0.25 * Math.sin(t * 6 + i); idle(cl, t + i, 0); cl.setFace('senang', mouthFor('bima', t - i * 0.25), false); });

    // ---- PAK BLOK ----
    blok.resetPose(); { const p = pathAt(blokPath, t); blok.group.position.set(p.x, p.y, p.z); const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (p.moving) { blok.group.rotation.y = Math.atan2(p.dx, p.dz); walk(blok, t, 1, 2.0); } else idle(blok, t, 3.1);
      if (t < 8.9) { blok.group.rotation.y = 0.6; if (t >= 1.7 && t < 3) { P.headP.rotation.y = -0.4; expr = 'serius'; } }
      else if (t < 11.85) { if (!p.moving) { blok.group.rotation.y = 0.2; expr = 'serius'; const ear = ease.io(seg(t, 9.3, 9.6)) * (1 - ease.io(seg(t, 10.5, 10.7))); P.armR.rotation.x = -2.6 * ear; P.armR.rotation.z = -0.9 * ear; P.headP.rotation.z = 0.25 * ear; // hand cupped to the ear
          const clap = ease.io(seg(t, 10.55, 10.8)); const hit = Math.sin(seg(t, 10.8, 10.95) * Math.PI); P.armL.rotation.x = -1.4 * clap; P.armR.rotation.x = lerp(P.armR.rotation.x, -1.4, clap); P.armL.rotation.z = (0.6 - 0.55 * hit) * clap; P.armR.rotation.z = (-0.6 + 0.55 * hit) * clap; // clap
          const pt = ease.back(seg(t, 11.05, 11.35)); if (pt > 0) { blok.group.rotation.y = lerp(0.2, 0.0, pt); P.armR.rotation.x = -1.6 * pt; P.armR.rotation.z = -0.1; P.armL.rotation.x = -1.4 * (1 - pt); P.headP.rotation.y = 0.5 * pt; expr = 'senang'; } } } // points into the cave on "ke mana"
      else { if (!p.moving) { blok.group.rotation.y = 0.5; if (t >= 19.4 && t < 21.9) { P.headP.rotation.z = 0.2; expr = 'kaget'; } if (t >= 26.3) expr = 'senang'; } }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, p.y, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      if (t < 3) { luna.group.rotation.y = -0.35; expr = t < 0.5 ? 'senyum' : 'kaget'; if (t >= 1.3) { const k = ease.back(seg(t, 1.3, 1.6)); Lp.headP.rotation.y = 0.6 * k; Lp.armR.rotation.x = -0.5 * k; } } // looks over her shoulder at hiding Kwek
      else if (t < 11.4) { luna.group.rotation.y = -0.9; expr = 'serius'; if (t >= 8.0 && t < 8.7) Lp.headP.rotation.y = Math.sin((t - 8.0) * 14) * 0.18; if (t >= 10.7 && t < 11.85) Lp.headP.rotation.y = 0.5 * ease.io(seg(t, 10.7, 11.0)); }
      else if (t < 13.05) { if (!p.moving) { luna.group.rotation.y = Math.PI; const g = seg(t, 11.65, 11.85) * (1 - seg(t, 11.85, 12.05)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 11.9, 12.2)); Lp.armL.rotation.x = lerp(-0.9, -1.45, k); Lp.armL.rotation.z = lerp(0.25, 0.1, k); bk.rotation.set(0.9, 0, 0); Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; } }
      else if (t < 15.0) { if (!p.moving) { luna.group.rotation.y = -1.9; Lp.headP.rotation.x = 0.1; const k = ease.back(seg(t, 13.95, 14.25)); Lp.armR.rotation.x = -1.2 * k; Lp.armR.rotation.z = -0.6 * k; expr = 'senang'; } } // presents Kotak A
      else if (t < 21.9) { if (!p.moving) { luna.group.rotation.y = -0.9; Lp.headP.rotation.y = 0.0; expr = t >= 16.7 && t < 17.6 ? 'kaget' : (t >= 19.4 ? 'senang' : 'senyum'); if (t >= 16.7 && t < 17.3) { Lp.armR.rotation.x = -1.3 * ease.back(seg(t, 16.7, 16.95)); Lp.armR.rotation.z = -0.5; } } }
      else { luna.group.rotation.y = Math.PI; const k = ease.back(seg(t, 21.9, 22.4)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 26.3) Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.3, 26.6)); if (t >= 24.2 && t < 24.9) { Lp.armR.rotation.x = -1.6; Lp.armR.rotation.z = -0.4 + 0.5 * Math.sin((t - 24.2) * 9); } // "memantul": hand bounces
        if (t >= 27.5) { luna.group.rotation.y = 2.6; Lp.headP.rotation.x = 0.1; Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = 'senang'; if (t >= 29.0) { Lp.armR.rotation.x = -1.6 * ease.back(seg(t, 29.0, 29.3)); Lp.armR.rotation.z = -0.4; } } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, p.y, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 3) { bima.group.rotation.y = 0.0; const sh = ease.back(seg(t, 0.3, 0.55)) * (1 - ease.io(seg(t, 1.2, 1.5))); Bp.armL.rotation.x = -2.5 * sh; Bp.armR.rotation.x = -2.5 * sh; Bp.armL.rotation.z = 0.7 * sh; Bp.armR.rotation.z = -0.7 * sh; Bp.torsoG.rotation.x = -0.15 * sh; Bp.headP.rotation.x = -0.2 * sh; expr = t < 1.2 ? 'senang' : 'kaget'; // hands cupped, shouts
        if (t >= 1.7) { const k = ease.back(seg(t, 1.7, 2.0)); Bp.torsoG.rotation.x = -0.12 * k; Bp.headP.rotation.z = 0.2 * k; Bp.armR.rotation.x = -0.9 * k; Bp.armR.rotation.z = -0.3 * k; } } // leans back as the echo returns
      else if (t < 9.2) { bima.group.rotation.y = -2.7; expr = 'senang'; const k = ease.back(seg(t, 6.25, 6.55)); Bp.armR.rotation.x = 1.5 * k; Bp.armR.rotation.z = -0.5 * k; Bp.headP.rotation.y = 1.0 * k * (1 - ease.io(seg(t, 6.9, 7.2))); const k2 = ease.back(seg(t, 7.4, 7.7)); Bp.armL.rotation.x = -1.2 * k2; Bp.armL.rotation.z = 0.6 * k2; if (t >= 8.85) expr = 'kaget'; } // "BIMA LAIN": points into the cave
      else if (t < 11.85) { bima.group.rotation.y = -0.6; expr = 'serius'; Bp.headP.rotation.y = 0.5 * ease.io(seg(t, 10.9, 11.2)); if (t >= 10.85 && t < 11.0) expr = 'kaget'; }
      else if (t < 15.0) { if (!p.moving) { bima.group.rotation.y = -1.5; Bp.headP.rotation.x = 0.1; expr = t >= 14.4 && t < 15.0 ? 'serius' : 'senyum'; if (t >= 14.7) { Bp.armR.rotation.x = -0.4; Bp.armR.rotation.z = -0.9 * ease.io(seg(t, 14.7, 14.9)); Bp.headP.rotation.z = 0.2; } } } // shrugs: nothing came back
      else if (t < 19.4) { if (!p.moving) { bima.group.rotation.y = -0.5; expr = t >= 16.7 ? 'kaget' : 'senyum'; if (t >= 16.7 && t < 17.3) { Bp.armR.rotation.x = -1.4 * ease.back(seg(t, 16.7, 16.95)); Bp.armR.rotation.z = -0.3; } } }
      else if (t < 21.9) { if (!p.moving) { bima.group.rotation.y = -0.5; expr = 'kaget'; const k = ease.back(seg(t, 19.45, 19.75)); Bp.armR.rotation.x = -1.5 * k; Bp.armR.rotation.z = -0.3 * k; Bp.torsoG.rotation.x = 0.15 * k; const k2 = ease.io(seg(t, 20.5, 20.9)); Bp.armL.rotation.x = -1.4 * k2; Bp.armL.rotation.z = 0.6 * k2; Bp.armR.rotation.z = lerp(-0.3 * k, -0.9, k2); } } // "BALIK": points at the returning rings; "Makin banyak": both arms wide
      else if (t < 27.5) { if (!p.moving) { bima.group.rotation.y = Math.PI; expr = t < 26.0 ? 'kaget' : 'senang'; if (t >= 26.3) { Bp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.3, 26.6)); Bp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.3, 26.6)); } } }
      else { bima.group.rotation.y = 2.4; Bp.headP.rotation.x = 0.1; expr = t < 29.0 ? 'senyum' : 'senang'; if (t >= 29.0) { const k = ease.back(seg(t, 29.0, 29.3)); Bp.armL.rotation.x = -2.2 * k; Bp.armR.rotation.x = -2.2 * k; } }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0; kwek.group.rotation.x = 0;
      const kwekAt = (t0) => { const k = Math.sin(clamp01((t - t0) / 0.3) * Math.PI); if (k > 0) { K.headP.rotation.x = -0.35 * k; K.bodyG.rotation.x = -0.1 * k; K.wingL.rotation.z = -0.7 * k; K.wingR.rotation.z = 0.7 * k; K.beak.position.y = 0.13 + 0.03 * k; K.beakLo.position.y = 0.085 - 0.04 * k; } return k > 0; };
      if (t < 11.8) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.9, 3.2); led = 'panic'; } else { kwek.group.rotation.y = t < 1.3 ? 0.2 : (t < 2.1 ? Math.PI : lerp(Math.PI, 0.4, ease.io(seg(t, 2.1, 2.5)))); kwekIdle(kwek, t, 0.4); led = t < 0.5 ? 'normal' : (t < 1.3 ? 'q' : (t < 2.1 ? 'panic' : 'q')); if (t >= 2.1 && t < 3) { K.headP.rotation.x = 0.1; kwek.group.position.x += 0.35 * ease.io(seg(t, 2.1, 2.5)); } if (t >= 7.0 && t < 8.85) led = 'q'; if (t >= 10.85 && t < 11.8) { K.headP.rotation.y = 0.5 * ease.io(seg(t, 10.9, 11.2)); led = 'q'; } } }
      else if (t < 15.0) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); } else { kwek.group.rotation.y = Math.PI * 0.5; kwekIdle(kwek, t, 0.4); if (kwekAt(14.4)) led = 'happy'; else if (t >= 14.7) { led = 'q'; K.headP.rotation.z = 0.3 * ease.io(seg(t, 14.8, 15.0)); } } }
      else if (t < 17.6) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); } else { kwek.group.rotation.y = 0; kwekIdle(kwek, t, 0.4); if (kwekAt(16.2)) led = 'happy'; else if (t >= 16.65 && t < 17.3) { led = 'happy'; K.headP.rotation.x = -0.2; kwek.group.position.y += 0.06 * Math.abs(Math.sin((t - 16.65) * 12)); } else if (t >= 17.3) led = 'q'; } }
      else if (t < 27.3) { kwek.group.rotation.y = 0; kwekIdle(kwek, t, 0.4); let any = false; for (const t0 of [17.7, 18.05, 18.35, 18.6, 18.8]) if (kwekAt(t0)) any = true; led = any ? 'happy' : 'normal';
        if (t >= 19.3) { const dz = clamp01((t - 19.3) / 0.4) * (1 - ease.io(seg(t, 21.3, 21.9))); kwek.group.rotation.z = Math.sin(t * 7) * 0.18 * dz; K.headP.rotation.y = Math.sin(t * 9) * 0.5 * dz; K.headP.rotation.z = Math.cos(t * 5) * 0.25 * dz; kwek.group.position.y += Math.abs(Math.sin(t * 7)) * 0.03 * dz; led = dz > 0.2 ? 'dizzy' : 'normal'; if (t >= 19.3 && t < 19.9) { const h = Math.sin(seg(t, 19.3, 19.7) * Math.PI); kwek.group.position.y += 0.2 * h; K.wingL.rotation.z = -1.4 * h; K.wingR.rotation.z = 1.4 * h; } }
        if (t >= 21.9 && t < 27.3) { kwek.group.rotation.y = Math.PI; led = t >= 26.3 ? 'happy' : 'normal'; } }
      else { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.35); kwekRun(kwek, t, 0.9, 3.0); } else { kwek.group.rotation.y = 0; kwekIdle(kwek, t, 0.4); if (kwekAt(27.75)) led = 'happy';
          const cnt = [28.25, 28.5, 28.75, 29.0]; let n = 0; for (const c0 of cnt) if (t >= c0) n++; if (n > 0 && t < 29.5) { const k = Math.sin(clamp01((t - cnt[n - 1]) / 0.25) * Math.PI); K.wingR.rotation.z = 1.3 + 0.3 * k; K.wingR.rotation.x = -0.8; K.headP.rotation.z = 0.12 * n; led = n < 4 ? 'q' : 'dizzy'; } if (t >= 29.5) led = 'happy'; } }
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- hologram ----
    holo.visible = t >= 22.6 && t < 27.4; if (holo.visible) { const k = ease.back(seg(t, 22.6, 23.3)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 27.0) holo.scale.multiplyScalar(1 - seg(t, 27.0, 27.4)); }
    caveLight.intensity = 0.9 + (t >= 7.0 && t < 8.85 ? 0.8 : 0);
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['GUANYA BISA', 'NGOMONG?!'], t, -0.4, { size: 80, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.5) OV.drawEpisodeTag(ctx, 'EP 7 · Suara Bima Menggema di Gua', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 14.6 && t < 17.6) OV.drawSmall(ctx, 'KOTAK A: sawah terbuka → suara pergi, tidak kembali', t, 14.6, { x: 40, y: 190, size: 28, fill: '#8fc2ff' });
    if (t >= 16.8 && t < 21.9) OV.drawSmall(ctx, 'KOTAK B: dinding batu → suara MEMANTUL balik', t, 16.8, { x: 40, y: t < 17.6 ? 230 : 190, size: 28, fill: '#ff8a1f' });
    if (t >= 26.3 && t < 28.0) OV.drawSticker(ctx, 'MEMANTUL', t, 26.3, { x: 360, y: 760, size: 100, rot: -0.07, hold: 1.6 });
    if (t >= 28.25 && t < 29.6) { ['1', '2', '3', '4?!'].forEach((s, i) => { const t0 = 28.25 + i * 0.25; if (t >= t0) OV.drawSticker(ctx, s, t, t0, { x: 170 + i * 125, y: 330, size: 74, rot: (i % 2 ? 0.08 : -0.08), hold: 1.4 - i * 0.25 }); }); }
    if (t >= 28.3) { OV.drawSmall(ctx, 'Coba di rumah: tepuk tangan di kamar mandi, lalu di kamar tidur. Beda?', t, 28.3, { x: 40, y: 955, size: 25 }); if (t >= 29.1) OV.drawSmall(ctx, 'Episode berikutnya: Sendok Warung Dicuri Magnet!', t, 29.1, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
