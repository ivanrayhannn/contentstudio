// KOTAK TANYA — Episode 5 "Pelangi di Selang Pak Blok" — deterministic render(t). Halaman warung: kebun Pak Blok + selang; KOTAK A semprot di teduh (payung) / KOTAK B membelakangi matahari → PELANGI; kata kunci WARNA.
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
function keyAt(keys, t) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i < keys.length - 1; i++) { const [ta, va] = keys[i], [tb, vb] = keys[i + 1]; if (t >= ta && t <= tb) return lerp(va, vb, ease.io((t - ta) / (tb - ta))); } return keys.at(-1)[1]; }
let damp = {}; const smoothAngle = (key, target, k = 0.25) => { if (damp[key] === undefined) damp[key] = target; let d = target - damp[key]; d = Math.atan2(Math.sin(d), Math.cos(d)); damp[key] += d * k; return damp[key]; };
const RB = [0xff3b30, 0xff9500, 0xffd60a, 0x34c759, 0x32ade6, 0x5856d6, 0xaf52de];

function colorDiagramTexture() { // hologram: CAHAYA PUTIH → tetesan air → kipas 7 WARNA
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // white beam from the left into a droplet
  x.strokeStyle = '#ffffff'; x.lineWidth = 26; x.beginPath(); x.moveTo(60, 330); x.lineTo(300, 330); x.stroke();
  x.fillStyle = '#ffffff'; x.font = 'bold 40px Baloo2'; x.fillText('CAHAYA PUTIH', 185, 270);
  x.fillStyle = 'rgba(120,200,255,0.9)'; x.beginPath(); x.moveTo(370, 230); x.quadraticCurveTo(460, 330, 370, 420); x.quadraticCurveTo(280, 330, 370, 230); x.fill();
  x.fillStyle = '#ffffff'; x.font = 'bold 34px Baloo2'; x.fillText('tetesan air', 370, 470);
  // fan of seven colours to the right
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  RB.forEach((col, i) => { x.strokeStyle = hex(col); x.lineWidth = 20; x.beginPath(); x.moveTo(430, 330); x.lineTo(720, 200 + i * 44); x.stroke(); });
  x.fillStyle = '#4df0ff'; x.font = 'bold 140px Baloo2'; x.fillText('WARNA', S / 2, 640);
  x.font = 'bold 34px Baloo2'; x.fillStyle = '#ffffff'; x.fillText('putih = campuran banyak warna · air membelokkannya', S / 2, 700);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function rainbow(R, tube = 0.035) { const g = new THREE.Group(); const mats = []; RB.forEach((col, i) => { const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false, fog: false }); mats.push(m); const arc = new THREE.Mesh(new THREE.TorusGeometry(R * (1 - i * 0.075), tube, 6, 36, Math.PI), m); g.add(arc); }); g.userData.mats = mats; g.userData.setAlpha = (a) => { mats.forEach((m) => (m.opacity = 0.85 * a)); g.visible = a > 0.01; }; return g; }
function plant(col) { const g = new THREE.Group(); const stem = box(0.06, 0.4, 0.06, plastic(0x3e9b4a)); stem.position.y = 0.2; g.add(stem); for (const s of [-1, 1]) { const l = box(0.18, 0.05, 0.1, plastic(0x55c060)); l.position.set(s * 0.1, 0.22, 0); l.rotation.z = -s * 0.5; g.add(l); } const f = box(0.18, 0.18, 0.18, plastic(col)); f.position.y = 0.48; g.add(f); return g; }
function parasol() { const g = new THREE.Group(); const pole = box(0.08, 2.2, 0.08, plastic(0x8a6a4a)); pole.position.y = 1.1; g.add(pole); const roof = box(2.4, 0.12, 2.4, plastic(0xff6b6b)); roof.position.y = 2.2; g.add(roof); for (const s of [-0.8, 0, 0.8]) { const st = box(0.5, 0.04, 2.4, plastic(0xffffff)); st.position.set(s, 2.28, 0); g.add(st); } const top = box(0.16, 0.16, 0.16, plastic(0xffd60a)); top.position.y = 2.38; g.add(top); return g; }
function sprayBottle() { const g = new THREE.Group(); const body = box(0.1, 0.16, 0.07, plastic(0x7fd3ff, { transparent: true, opacity: 0.85 })); body.position.y = -0.04; g.add(body); const head = box(0.06, 0.06, 0.14, plastic(0xff6b6b)); head.position.set(0, 0.07, 0.04); g.add(head); const tip = new THREE.Object3D(); tip.position.set(0, 0.07, 0.12); g.add(tip); g.userData.tip = tip; return g; }
function nozzle() { const g = new THREE.Group(); const b = box(0.07, 0.07, 0.3, plastic(0xffd60a)); b.position.set(0, -0.06, 0.1); g.add(b); const ring = box(0.1, 0.1, 0.05, plastic(0x222a33)); ring.position.set(0, -0.06, 0.24); g.add(ring); const tip = new THREE.Object3D(); tip.position.set(0, -0.06, 0.27); g.add(tip); g.userData.tip = tip; return g; }

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene);
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  // garden bed + plants (left of the warung yard), tap on the warung wall, hose
  const soil = box(2.4, 0.14, 1.6, plastic(0x6b4a2e)); soil.position.set(-4.7, 0.07, -0.3); scene.add(soil);
  [[-5.5, -0.7, 0xff5e8a], [-4.7, -0.8, 0xffd60a], [-3.9, -0.7, 0xff8a3d], [-5.4, 0.1, 0x9b5de5], [-4.6, 0.2, 0xff5e8a], [-3.8, 0.1, 0x5ad1ff]].forEach(([x, z, c]) => { const p = plant(c); p.position.set(x, 0.14, z); scene.add(p); });
  const tap = box(0.14, 0.14, 0.2, plastic(0x9aa5b1)); tap.position.set(-1.2, 0.35, -1.4); scene.add(tap); const handle = box(0.16, 0.05, 0.05, plastic(0xd9472e)); handle.position.set(-1.2, 0.45, -1.4); scene.add(handle);
  const HOSE_N = 16; const hose = []; for (let i = 0; i < HOSE_N; i++) { const m = plastic(0x3fa34d); const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1), m); s.castShadow = true; scene.add(s); hose.push(s); }
  const hoseLight = new THREE.PointLight(0xffffff, 0, 3.5); hoseLight.position.set(-1.8, 0.5, 0.4); scene.add(hoseLight);
  const sparks = []; for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: RB[i % 7], fog: false })); s.visible = false; scene.add(s); sparks.push(s); }
  const noz = nozzle(); blok.parts.handR.add(noz); noz.position.set(0, -0.06, 0.08);
  const bottle = sprayBottle(); luna.parts.handR.add(bottle); bottle.position.set(0, -0.1, 0.12); bottle.visible = false;
  // spray particles (shared by hose + bottle)
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.85, fog: false });
  const sprayGeo = new THREE.SphereGeometry(0.032, 6, 4);
  const mkSpray = (n) => { const arr = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(sprayGeo, sprayMat); m.visible = false; scene.add(m); arr.push(m); } return arr; };
  const hoseSpray = mkSpray(40), bottleSpray = mkSpray(22);
  function spray(parts, origin, target, t, active, width = 0.28, arc = 0) { const dir = target.clone().sub(origin); const L = dir.length(); dir.normalize(); const side = V(-dir.z, 0, dir.x); parts.forEach((p, i) => { if (!active) { p.visible = false; return; } const s = ((t * 1.7 + i * 0.0931) % 1); p.visible = true; p.position.copy(origin).addScaledVector(dir, s * L).addScaledVector(side, Math.sin(i * 7.3 + t * 2.1) * s * width).add(V(0, Math.cos(i * 2.9) * s * 0.12 - 0.55 * s * s + arc * 4 * s * (1 - s), 0)); p.scale.setScalar(1 - s * 0.35); }); }
  // rainbows: hook (in the garden spray), B (in Pak Blok's spray at Kotak B), outro big arch around Kwek
  const rbHook = rainbow(0.6), rbB = rainbow(0.62), rbBig = rainbow(1.0, 0.05); scene.add(rbHook, rbB, rbBig);
  // test boxes + parasol
  const boxA = testBox('A'), boxB = testBox('B'); boxA.userData.ice.visible = false; boxB.userData.ice.visible = false; boxA.position.set(-0.3, 0, 2.5); boxB.position.set(-3.2, 0, 2.7); scene.add(boxA, boxB);
  const pA = plant(0xff5e8a); pA.position.y = 0.08; boxA.add(pA); const pB = plant(0x5ad1ff); pB.position.y = 0.08; boxB.add(pB);
  const para = parasol(); para.position.set(-0.75, 0, 4.4); scene.add(para);
  // drips from soaked Kwek
  const drips = []; for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(sprayGeo, sprayMat); d.visible = false; scene.add(d); drips.push(d); }
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: colorDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // ---- anchors ----
  const SUN = V(-0.15, 0.72, 0.68).normalize(); // sun is toward +z (behind most cameras) → rainbows face the viewer
  const BLOK = V(-2.6, 0, 1.6); const TAP = V(-1.2, 0.3, -1.3);
  const GARDEN_T = V(-6.0, 0.3, 0.2), B_T = V(-3.2, 0.45, 2.7), KWEK_T = V(-2.0, 1.25, 4.6), A_T = V(-0.3, 0.45, 2.5);
  const HOOK_B = V(-5.8, 0, 1.4), HOOK_K = V(-4.0, 0, 2.1), HOOK_L = V(0.4, 0, 3.2);
  const LAB_B = V(-3.0, 0, 4.4), LAB_B2 = LAB_B, LAB_B3 = V(-0.4, 0, 3.6), LAB_L = V(0.6, 0, 3.5), LAB_K = V(-2.0, 0, 4.6);
  const bimaPath = [{ t: 0, x: -6.7, z: 1.1 }, { t: 0.0, x: -6.7, z: 1.1 }, { t: 0.55, x: HOOK_B.x, z: HOOK_B.z }, { t: 13.0, x: HOOK_B.x, z: HOOK_B.z }, { t: 13.6, x: -5.0, z: 3.2 }, { t: 14.3, x: LAB_B.x, z: LAB_B.z }, { t: 21.5, x: LAB_B.x, z: LAB_B.z }, { t: 22.1, x: -1.8, z: 3.5 }, { t: 22.7, x: LAB_B3.x, z: LAB_B3.z }, { t: 99, x: LAB_B3.x, z: LAB_B3.z }];
  const lunaPath = [{ t: 0, x: HOOK_L.x, z: HOOK_L.z }, { t: 13.1, x: HOOK_L.x, z: HOOK_L.z }, { t: 13.6, x: LAB_L.x, z: LAB_L.z }, { t: 99, x: LAB_L.x, z: LAB_L.z }];
  const kwekPath = [{ t: 0, x: HOOK_K.x, z: HOOK_K.z }, { t: 13.0, x: HOOK_K.x, z: HOOK_K.z }, { t: 13.5, x: -3.6, z: 3.6 }, { t: 14.0, x: LAB_K.x, z: LAB_K.z }, { t: 99, x: LAB_K.x, z: LAB_K.z }];
  const KW_FACE = Math.atan2(-2.3 - LAB_K.x, 2.3 - LAB_K.z); // facing the B spray
  const kwOff = (t) => keyAt([[16.9, 1.0], [17.0, 1.0], [17.6, -0.9], [18.2, 0.8], [18.55, 0], [19.2, 0], [19.45, 1.1], [19.7, 1.1], [19.95, 0], [40, 0]], t);
  const rbBAlpha = (t) => (t < 16.9 ? 0 : clamp01(1 - Math.abs(kwOff(t)) / 0.45));

  function holoPos() { return LAB_L.clone().add(V(0.08, 1.95, 0.15)); }
  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK: Bima left (frozen), rainbow in the garden spray centre, Pak Blok's arm right edge; push-in
      const k = ease.out(seg(t, 1.2, 2.4)); pos = mix(V(-2.0, 1.1, 3.6), V(-2.6, 1.05, 3.0), k); look = mix(V(-4.9, 0.95, 0.8), V(-5.0, 0.95, 0.8), k); fov = fovFor(55);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.35) { // TEBAKAN: medium on Bima; WHIP PAN down to the glowing hose on "SELANG"
      const k = ease.io(seg(t, 7.4, 7.7)); pos = mix(V(-5.0, 1.3, 3.6), V(-1.0, 1.45, 2.8), k); look = mix(V(-5.8, 1.05, 1.4), V(-2.0, 0.1, 0.0), k); fov = lerp(fovFor(40), fovFor(50), k);
    } else if (t < 11.75) { // PAK BLOK: OTS, then TILT UP to the sun on "mataharinya"
      const k = ease.io(seg(t, 10.3, 11.0)); const p0 = V(-6.5, 1.55, 2.4); pos = mix(p0, V(-6.2, 1.5, 2.5), k); look = mix(V(-2.6, 1.3, 1.6), p0.clone().addScaledVector(SUN, 10), k); fov = lerp(fovFor(45), fovFor(100), k);
    } else if (t < 13.1) { const k = ease.out(seg(t, 11.75, 13.1)); pos = mix(V(0.55, 1.42, 4.95), V(0.5, 1.38, 4.7), k); look = V(0.4, 1.3, 3.2); fov = fovFor(85); }
    else if (t < 14.6) { // BUILD: high angle over the yard, both boxes + parasol
      const k = seg(t, 13.1, 14.6); pos = mix(V(1.8, 2.3, 6.5), V(1.3, 2.4, 6.6), k); look = V(-1.6, 0.5, 2.9); fov = fovFor(35);
    } else if (t < 17.0) { // KOTAK A under the parasol: Luna sprays, no rainbow
      const k = ease.out(seg(t, 14.6, 17.0)); pos = mix(V(-1.5, 1.25, 5.4), V(-1.3, 1.2, 5.0), k); look = V(0.0, 0.6, 2.8); fov = fovFor(50);
    } else if (t < 18.5) { // BIMA medium with push: "Yang teduh nggak ada pelangi!"
      const k = ease.io(seg(t, 17.0, 18.4)); pos = mix(V(-3.3, 1.25, 6.4), V(-3.2, 1.22, 6.0), k); look = mix(V(-3.0, 1.15, 4.4), V(-2.8, 1.15, 4.4), k); fov = fovFor(45);
    } else if (t < 21.5) { // KOTAK B: Kwek turning left-front, Bima right-front, rainbow centre-back
      const k = seg(t, 18.5, 21.5); pos = mix(V(0.4, 1.45, 7.2), V(0.2, 1.4, 6.8), k); look = V(-2.4, 0.8, 2.6); fov = fovFor(40);
    } else if (t < 23.6) { const k = ease.out(seg(t, 21.5, 23.6)); pos = mix(LAB_L.clone().add(V(0.15, 1.45, 2.3)), LAB_L.clone().add(V(0.1, 1.55, 2.0)), k); look = mix(LAB_L.clone().add(V(0, 1.3, 0)), LAB_L.clone().add(V(0.05, 1.62, 0.1)), k); fov = fovFor(42); }
    else if (t < 25.6) { const k = ease.io(seg(t, 23.6, 24.2)); const hp = holoPos(); pos = mix(LAB_L.clone().add(V(0.1, 1.55, 2.0)), hp.clone().add(V(0, 0, 2.2)), k); look = mix(LAB_L.clone().add(V(0.05, 1.62, 0.1)), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k); }
    else if (t < 27.5) { const k = ease.out(seg(t, 25.6, 27.3)); const mid = LAB_L.clone().lerp(LAB_B3, 0.5).add(V(0, 1.15, 0)); pos = mix(mid.clone().add(V(0, 0, 2.9)), mid.clone().add(V(0, 0, 2.5)), k); look = mid; fov = fovFor(45); }
    else { // OUTRO: low front on Kwek inside the big rainbow; CRANE UP
      const k = ease.io(seg(t, 29.2, 30)); pos = mix(V(-2.1, 0.8, 6.9), V(-0.5, 5.2, 10.5), k); look = mix(V(-2.0, 0.65, 4.6), V(-2.0, 0.8, 1.5), k); fov = lerp(fovFor(45), fovFor(35), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 24.2 && t < 25.6)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  const tmp = new THREE.Vector3();
  function layHose(end) { const pts = [TAP, V(-1.5, 0.08, -0.5), V(-1.3, 0.08, 0.6), end.clone().add(V(0.15, -0.5, -0.1)), end]; const curve = new THREE.CatmullRomCurve3(pts); const sp = curve.getSpacedPoints(HOSE_N); for (let i = 0; i < HOSE_N; i++) { const a = sp[i], b = sp[i + 1]; const s = hose[i]; s.position.copy(a).lerp(b, 0.5); s.scale.z = a.distanceTo(b) + 0.03; s.lookAt(b); } }

  function update(t) {
    W.update(t); const c = cameraAt(t);
    W.setSunAt(SUN, t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(-0.3, 0.6, 2.07); W.gold.scale.setScalar(0.4); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    // props pop-in (BUILD)
    { const parts = [[boxA, 13.1], [para, 13.3], [boxB, 13.5]]; parts.forEach(([o, t0]) => { const k = ease.back(seg(t, t0, t0 + 0.25)); o.visible = k > 0.001; o.scale.setScalar(Math.max(0.001, k)); }); bottle.visible = t >= 14.0; if (bottle.visible) bottle.scale.setScalar(Math.max(0.001, ease.back(seg(t, 14.0, 14.25)))); }

    // ---- PAK BLOK: waters the garden (hook–16.4), turns to Kotak B (16.4–16.9), sprays over Kwek in the outro ----
    blok.resetPose(); blok.group.position.copy(BLOK); idle(blok, t, 3.1); { const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      const toB = ease.io(seg(t, 16.4, 16.9)), toK = ease.io(seg(t, 27.4, 27.8)); const rotG = -2.25, rotB = -0.5, rotK = 0.2; blok.group.rotation.y = lerp(lerp(rotG, rotB, toB), rotK, toK);
      P.armR.rotation.x = -1.25 + 0.15 * Math.sin(t * 1.3); P.armL.rotation.x = -0.9; P.armL.rotation.z = 0.35; // right hand nozzle, left hand on hose
      if (t >= 7.5 && t < 9.1) { const k = ease.io(seg(t, 7.5, 7.9)); P.armR.rotation.x = lerp(-1.25, -1.9, k); P.headP.rotation.x = 0.5 * k; expr = 'serius'; } // lifts hose, stares at it (gag)
      if (t >= 9.35 && t < 11.75) { const k = ease.back(seg(t, 9.9, 10.3)); P.armL.rotation.x = lerp(-0.9, -2.9, k); P.armL.rotation.z = lerp(0.35, 0.15, k); P.headP.rotation.x = -0.55 * k; P.armR.rotation.x = lerp(-1.25, -2.2, k); P.armR.rotation.z = -0.9 * k; expr = 'senang'; } // points up at the sun, shields eyes
      if (t >= 27.5) { P.armR.rotation.x = -1.6; P.headP.rotation.x = -0.15; expr = t >= 28.85 && t < 29.4 ? 'kaget' : 'senang'; }
      if (t < 3 && t >= 1.3) P.headP.rotation.y = 0.5 * ease.out(seg(t, 1.3, 1.6)); // glances at Bima
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    blok.group.updateMatrixWorld(true); const nozTip = noz.userData.tip.getWorldPosition(tmp.clone()); layHose(noz.getWorldPosition(tmp.clone()));
    // hose glow gag 7.6–8.85
    { const g = t >= 7.6 && t < 8.85 ? 1 : 0; const fade = g * (1 - seg(t, 8.75, 8.85)); hose.forEach((s, i) => { const col = RB[(i + Math.floor(t * 8)) % 7]; s.material.emissive.setHex(fade > 0 ? col : 0x000000); s.material.emissiveIntensity = 0.9 * fade; }); hoseLight.intensity = 6 * fade; hoseLight.color.setHex(RB[Math.floor(t * 6) % 7]); hoseLight.position.copy(hose[9].position).add(V(0, 0.4, 0));
      sparks.forEach((s, i) => { const d = t - (7.6 + i * 0.1); s.visible = d >= 0 && t < 8.85 && d < 1.1; if (s.visible) { const p = hose[2 + ((i * 3) % 12)].position; s.position.set(p.x + Math.sin(i * 2.3) * 0.15, p.y + 0.1 + ((d * 0.6) % 0.7), p.z + Math.cos(i * 1.7) * 0.15); s.rotation.set(t * 3 + i, t * 2, 0); } }); }
    // Pak Blok's spray target: garden → B → over Kwek
    const sprayT = t < 16.4 ? GARDEN_T : (t < 16.9 ? mix(GARDEN_T, B_T, ease.io(seg(t, 16.4, 16.9))) : (t < 27.4 ? B_T : mix(B_T, KWEK_T, ease.io(seg(t, 27.4, 27.8)))));
    spray(hoseSpray, nozTip, sprayT, t, !(t >= 3 && t < 6) && !(t >= 7.6 && t < 9.1), 0.28, 0.35);
    // hook rainbow in the garden spray (sun behind the viewer)
    { const mid = nozTip.clone().lerp(GARDEN_T, 0.5).add(V(0, 0.42, 0)); rbHook.position.copy(mid); rbHook.lookAt(c.pos); rbHook.userData.setAlpha(t < 3 ? 1 : 0); }
    // Kotak B rainbow: visible only when Kwek has settled with his back to the sun
    { const mid = nozTip.clone().lerp(B_T, 0.55).add(V(0, 0.42, 0)); rbB.position.copy(mid); rbB.lookAt(c.pos); rbB.userData.setAlpha(t >= 16.9 && t < 27.4 ? rbBAlpha(t) : 0); }
    // outro big rainbow around Kwek
    { rbBig.position.set(LAB_K.x, 0.05, LAB_K.z); rbBig.lookAt(c.pos.clone().setY(0.05)); const a = t >= 27.5 ? ease.out(seg(t, 27.5, 28.0)) * (t >= 28.85 && t < 29.1 ? 0.55 : 1) : 0; rbBig.userData.setAlpha(a); rbBig.scale.setScalar(1 + 0.03 * Math.sin(t * 9)); }

    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, 0, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      if (t < 6) { luna.group.rotation.y = -1.2; Lp.headP.rotation.x = 0.1; expr = t < 0.5 ? 'senyum' : 'senang'; }
      else if (t < 11.75) { luna.group.rotation.y = -0.9; expr = 'serius'; if (t >= 8.0 && t < 8.7) Lp.headP.rotation.y = Math.sin((t - 8.0) * 14) * 0.18; }
      else if (t < 13.1) { luna.group.rotation.y = 0.05; const g = seg(t, 11.55, 11.75) * (1 - seg(t, 11.75, 11.95)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 11.8, 12.1)); Lp.armL.rotation.x = lerp(-0.9, -1.45, k); Lp.armL.rotation.z = lerp(0.25, 0.1, k); bk.rotation.set(0.9, 0, 0); Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; }
      else if (t < 17.0) { if (!p.moving) luna.group.rotation.y = Math.atan2(A_T.x - LAB_L.x, A_T.z - LAB_L.z); Lp.headP.rotation.x = 0.3; expr = 'senang'; // sprays Kotak A in bursts
        const burst = t >= 14.4 && t < 16.7 ? ((t - 14.4) % 0.7) < 0.45 : false; const aim = ease.io(seg(t, 14.1, 14.4)); Lp.armR.rotation.x = -1.35 * aim - (burst ? 0.12 : 0); Lp.armR.rotation.z = -0.15 * aim; Lp.torsoG.rotation.x = 0.12 * aim; luna.userData = { burst }; }
      else if (t < 21.5) { luna.group.rotation.y = -0.9; Lp.headP.rotation.x = 0.1; expr = 'senyum'; Lp.armR.rotation.x = -0.4; }
      else { luna.group.rotation.y = 0.0; const k = ease.back(seg(t, 21.5, 22.0)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 26.2) Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.2, 26.5)); if (t >= 22.6 && t < 23.2) Lp.torsoG.rotation.x = 0.1 * Math.sin((t - 22.6) * 5.2);
        if (t >= 27.5) { luna.group.rotation.y = -0.6; Lp.headP.rotation.x = 0.2; Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = t < 28.85 ? 'senang' : (t < 29.4 ? 'kaget' : 'senang'); if (t >= 28.85) Lp.armR.rotation.x = -1.9 * ease.back(seg(t, 28.85, 29.1)); } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    luna.group.updateMatrixWorld(true); { const tip = bottle.userData.tip.getWorldPosition(tmp.clone()); spray(bottleSpray, tip, A_T, t, !!(luna.userData && luna.userData.burst) && t >= 14.4 && t < 16.7, 0.18); if (!(t >= 13.1 && t < 17.0)) luna.userData = {}; }

    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, 0, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 3) { if (!p.moving) { bima.group.rotation.y = 1.86; } const fr = ease.out(seg(t, 0.5, 0.65)); // FREEZE mid-step: stiff, arms half-raised, lean back
        if (fr > 0 && t < 1.3) { Bp.armL.rotation.x = -0.6 * fr; Bp.armR.rotation.x = -0.6 * fr; Bp.armL.rotation.z = 0.5 * fr; Bp.armR.rotation.z = -0.5 * fr; Bp.torsoG.rotation.x = -0.1 * fr; Bp.legL.rotation.x = 0.3 * fr; Bp.headP.rotation.x = -0.05; idle(bima, t, 0); Bp.torsoG.position.y = 0; }
        expr = t < 0.5 ? 'senyum' : 'kaget'; if (t >= 1.3) { const k = ease.back(seg(t, 1.3, 1.6)); Bp.armR.rotation.x = -1.5 * k; Bp.armR.rotation.z = -0.4 * k; Bp.headP.rotation.y = 0.0; Bp.torsoG.rotation.x = -0.12 * k; Bp.armL.rotation.x = -0.5; Bp.armL.rotation.z = 0.4; } } // points at the rainbow on "PELANGI"
      else if (t < 9.35) { bima.group.rotation.y = 0.35; expr = 'senang'; const k = ease.back(seg(t, 6.25, 6.55)); Bp.armR.rotation.x = -1.2 * k; Bp.armR.rotation.z = -0.4 * k; const k2 = ease.back(seg(t, 7.35, 7.65)); Bp.armR.rotation.x = lerp(Bp.armR.rotation.x, -0.5, k2); Bp.headP.rotation.x = 0.5 * k2; if (t >= 8.85) expr = 'kaget'; } // "selang": points down at the hose
      else if (t < 11.75) { bima.group.rotation.y = 1.6; expr = 'serius'; Bp.headP.rotation.x = -0.5 * ease.io(seg(t, 10.3, 10.9)); } // looks up with Pak Blok
      else if (t < 13.0) { bima.group.rotation.y = 1.6; }
      else if (t < 17.0) { if (!p.moving) { bima.group.rotation.y = Math.atan2(A_T.x - LAB_B.x, A_T.z - LAB_B.z); Bp.headP.rotation.x = 0.35; expr = t >= 15.3 ? 'serius' : 'senang'; if (t >= 15.3) { Bp.armL.rotation.x = -0.4; Bp.armL.rotation.z = 0.7; Bp.armR.rotation.x = -0.4; Bp.armR.rotation.z = -0.7; } } } // shrug: no rainbow
      else if (t < 18.5) { if (!p.moving) { bima.group.rotation.y = 0.6; const k = ease.back(seg(t, 17.1, 17.4)); Bp.armL.rotation.x = -1.6 * k; Bp.armL.rotation.z = 1.2 * k; Bp.headP.rotation.y = 0.7 * k; const k2 = ease.back(seg(t, 17.75, 18.0)); Bp.armL.rotation.x = lerp(Bp.armL.rotation.x, -0.5, k2); Bp.armR.rotation.x = -0.5 * k2; Bp.armL.rotation.z = lerp(Bp.armL.rotation.z, 0.8, k2); Bp.armR.rotation.z = -0.8 * k2; Bp.headP.rotation.y = lerp(0.5 * k, 0, k2); expr = 'serius'; } } // "teduh": points back at A; "nggak ada": palms out
      else if (t < 21.5) { if (!p.moving) { bima.group.rotation.y = Math.atan2(-2.3 - LAB_B.x, 2.3 - LAB_B.z); Bp.headP.rotation.x = 0.1; const on = rbBAlpha(t); expr = on > 0.5 ? 'kaget' : 'serius'; const pt = ease.back(seg(t, 18.6, 18.85)) * (1 - ease.io(seg(t, 19.2, 19.4))) + ease.back(seg(t, 19.95, 20.2)); Bp.armL.rotation.x = -1.5 * clamp01(pt); Bp.armL.rotation.z = 0.3 * clamp01(pt); Bp.torsoG.rotation.x = 0.15 * clamp01(pt); if (t >= 19.2 && t < 19.9) { Bp.armL.rotation.x = -0.4; Bp.armL.rotation.z = 0.7; Bp.armR.rotation.x = -0.4; Bp.armR.rotation.z = -0.7; } } } // "Muncul": points; "Hilang": palms; "Muncul lagi": points
      else if (t < 27.5) { if (!p.moving) { bima.group.rotation.y = 0.0; expr = t < 26.0 ? 'kaget' : 'senang'; if (t >= 26.2) { Bp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.2, 26.5)); Bp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.2, 26.5)); } } }
      else { bima.group.rotation.y = -0.6; Bp.headP.rotation.x = 0.2; expr = t < 28.85 ? 'senang' : (t < 29.4 ? 'kaget' : 'senang'); if (t >= 28.85) { const k = ease.back(seg(t, 28.85, 29.1)); Bp.armL.rotation.x = -2.2 * k; Bp.armR.rotation.x = -2.2 * k; } }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0; kwek.group.rotation.x = 0; kwek.group.scale.set(1, 1, 1);
      if (t < 13.0) { kwek.group.rotation.y = lerp(-2.7, 0.5, ease.back(seg(t, 0.9, 1.25))); if (t >= 6) kwek.group.rotation.y = -2.0; kwekIdle(kwek, t, 0.4); led = t < 0.9 ? 'normal' : (t < 3 ? 'q' : 'normal'); if (t >= 0.9 && t < 3) { K.headP.rotation.x = -0.15; K.bodyG.position.y = 0.05 + Math.abs(Math.sin(t * 7)) * 0.05; } if (t >= 7.6 && t < 9.1) led = 'q'; if (t >= 10.3 && t < 11.75) K.headP.rotation.x = -0.6; }
      else if (t < 14.1) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); } }
      else if (t < 16.9) { kwek.group.rotation.y = smoothAngle('kw', KW_FACE + 0.9, 0.15); kwekIdle(kwek, t, 0.4); led = t >= 16.3 ? 'q' : 'normal'; }
      else if (t < 27.5) { // searching: turns, hops sideways; settles with back to the sun → rainbow
        const off = kwOff(t); kwek.group.rotation.y = KW_FACE + off; kwekIdle(kwek, t, 0.4); kwek.group.position.x += off * 0.18; const on = rbBAlpha(t); led = on > 0.5 ? 'happy' : (t >= 19.2 && t < 19.95 ? 'sad' : 'q');
        const spin = Math.abs(kwOff(t + 0.03) - kwOff(t - 0.03)); if (spin > 0.01) { K.wingL.rotation.z = -0.9; K.wingR.rotation.z = 0.9; K.bodyG.position.y = 0.05 + Math.abs(Math.sin(t * 16)) * 0.06; }
        if (on > 0.5) { K.bodyG.rotation.x = -0.1; K.wingL.rotation.z = -0.5; K.wingR.rotation.z = 0.5; }
      } else { // OUTRO: soaked and proud inside the rainbow → sneeze
        kwek.group.rotation.y = 0.1; kwekIdle(kwek, t, 0.4); K.bodyG.rotation.x = -0.12; K.wingL.rotation.z = -0.6; K.wingR.rotation.z = 0.6; led = 'happy';
        const ant = ease.io(seg(t, 28.45, 28.85)); const sn = ease.out(seg(t, 28.85, 28.95)) * (1 - ease.io(seg(t, 29.2, 29.5)));
        K.headP.rotation.x = -0.45 * ant + 0.6 * sn; K.bodyG.rotation.x = -0.12 - 0.2 * ant + 0.5 * sn; kwek.group.scale.set(1 + 0.12 * sn, 1 - 0.15 * sn, 1 + 0.12 * sn); K.wingL.rotation.z = -0.6 - 0.8 * ant - 0.6 * sn; K.wingR.rotation.z = 0.6 + 0.8 * ant + 0.6 * sn;
        if (t >= 28.45 && t < 28.85) led = 'q'; else if (t >= 28.85 && t < 29.4) led = 'dizzy'; else led = 'happy';
      }
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // drips from soaked Kwek + sneeze burst
    drips.forEach((d, i) => { d.visible = false; if (t >= 27.5) { if (t >= 28.85 && t < 29.35) { const k = (t - 28.85) / 0.5; const a = i * 0.785; d.visible = true; d.position.set(LAB_K.x + Math.cos(a) * (0.2 + k * 0.9), 0.55 + Math.sin(k * Math.PI) * 0.35 - k * 0.2, LAB_K.z + Math.sin(a) * (0.2 + k * 0.9) + 0.3 * k); d.scale.setScalar(1.3 * (1 - k * 0.5)); } else { const s = (t * 1.3 + i * 0.19) % 1; d.visible = true; d.position.set(LAB_K.x + Math.sin(i * 2.1) * 0.26, 0.6 - s * 0.6, LAB_K.z + Math.cos(i * 1.7) * 0.22); d.scale.setScalar(0.8); } } });
    // ---- hologram ----
    holo.visible = t >= 22.2 && t < 27.4; if (holo.visible) { const k = ease.back(seg(t, 22.2, 22.9)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 27.0) holo.scale.multiplyScalar(1 - seg(t, 27.0, 27.4)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['PAK BLOK PUNYA', 'PELANGI?!'], t, -0.4, { size: 78, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.5) OV.drawEpisodeTag(ctx, 'EP 5 · Pelangi di Selang Pak Blok', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 15.3 && t < 21.5) OV.drawSmall(ctx, 'KOTAK A: teduh → tidak ada pelangi', t, 15.3, { x: 40, y: 190, size: 30, fill: '#ff8a1f' });
    if (t >= 18.6 && t < 21.5) OV.drawSmall(ctx, 'KOTAK B: membelakangi matahari → PELANGI!', t, 18.6, { x: 40, y: 232, size: 30, fill: '#8fc2ff' });
    if (t >= 20.0 && t < 21.5) OV.drawSmall(ctx, 'pelangi = cahaya putih terurai jadi WARNA', t, 20.0, { x: 40, y: 274, size: 30, fill: '#ffe15a' });
    if (t >= 26.2 && t < 27.7) OV.drawSticker(ctx, 'WARNA', t, 26.2, { x: 360, y: 400, size: 110, rot: -0.07, hold: 1.5 });
    if (t >= 28.88 && t < 29.9) OV.drawSticker(ctx, 'HACHIM!', t, 28.88, { x: 360, y: 520, size: 92, rot: 0.08, hold: 1.0 });
    if (t >= 28.3) { OV.drawSmall(ctx, 'Coba di rumah: gelas air bening dekat jendela + kertas putih', t, 28.3, { x: 40, y: 955, size: 26 }); if (t >= 29.1) OV.drawSmall(ctx, 'Episode berikutnya: Tanaman Pos Ronda Layu!', t, 29.1, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
