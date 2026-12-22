// KOTAK TANYA — Episode 4 "Perahu Blok Tenggelam" — deterministic render(t). Tepi sungai piksel Blokmerta; kolam uji 2 bagian (KOTAK A batu kecil / KOTAK B kayu besar), mangkuk batu TERAPUNG.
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

function buoyDiagramTexture() { // hologram: BOLA batu tenggelam vs MANGKUK batu TERAPUNG (garis air)
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // water band
  x.fillStyle = 'rgba(58,134,255,0.45)'; x.fillRect(40, 330, S - 80, 190); x.strokeStyle = '#8fd3ff'; x.lineWidth = 8; x.beginPath(); x.moveTo(40, 330); x.lineTo(S - 40, 330); x.stroke();
  // left: ball sinks
  x.fillStyle = '#9aa3ad'; x.beginPath(); x.arc(215, 455, 52, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#ff6b6b'; x.lineWidth = 12; x.beginPath(); x.moveTo(215, 250); x.lineTo(215, 380); x.stroke(); x.beginPath(); x.moveTo(180, 345); x.lineTo(215, 385); x.lineTo(250, 345); x.stroke();
  x.fillStyle = '#ff6b6b'; x.font = 'bold 48px Baloo2'; x.fillText('BOLA', 215, 150); x.fillText('tenggelam', 215, 205);
  // right: wide bowl floats
  x.fillStyle = '#9aa3ad'; x.beginPath(); x.moveTo(420, 300); x.lineTo(690, 300); x.lineTo(660, 360); x.lineTo(450, 360); x.closePath(); x.fill(); x.fillStyle = '#c3cad2'; x.fillRect(420, 288, 270, 14);
  x.strokeStyle = '#7bed9f'; x.lineWidth = 12; x.beginPath(); x.moveTo(555, 480); x.lineTo(555, 390); x.stroke(); x.beginPath(); x.moveTo(520, 425); x.lineTo(555, 385); x.lineTo(590, 425); x.stroke();
  x.fillStyle = '#7bed9f'; x.font = 'bold 48px Baloo2'; x.fillText('MANGKUK', 555, 150); x.fillText('lebar', 555, 205);
  x.fillStyle = '#4df0ff'; x.font = 'bold 120px Baloo2'; x.fillText('TERAPUNG', S / 2, 640);
  x.font = 'bold 36px Baloo2'; x.fillStyle = '#ffffff'; x.fillText('berat vs air · lebar = menyebar ringan', S / 2, 705);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function riverFaceTexture() { // muka sungai cemberut (mata + alis miring + mulut melengkung ke bawah)
  const c = document.createElement('canvas'); c.width = 512; c.height = 300; const x = c.getContext('2d');
  x.fillStyle = 'rgba(20,60,140,0.55)'; x.beginPath(); x.ellipse(256, 150, 240, 130, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffffff'; for (const ex of [160, 352]) { x.beginPath(); x.ellipse(ex, 120, 48, 56, 0, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#101828'; for (const ex of [168, 344]) { x.beginPath(); x.arc(ex, 128, 22, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = '#101828'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(100, 50); x.lineTo(200, 80); x.stroke(); x.beginPath(); x.moveTo(412, 50); x.lineTo(312, 80); x.stroke();
  x.beginPath(); x.moveTo(170, 240); x.quadraticCurveTo(256, 170, 342, 240); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stoneBoat() { const g = new THREE.Group(); const hull = box(0.5, 0.2, 0.3, plastic(0x7d8590)); hull.position.y = 0.1; g.add(hull); const mast = box(0.04, 0.4, 0.04, plastic(0x6e4728)); mast.position.set(0, 0.4, 0); g.add(mast); const flag = box(0.18, 0.12, 0.02, plastic(0xff4d6d)); flag.position.set(0.1, 0.5, 0); g.add(flag); return g; }
function leafBoat() { const g = new THREE.Group(); const leaf = box(0.55, 0.04, 0.3, plastic(0x6fcf7a)); leaf.position.y = 0.02; g.add(leaf); const tip = box(0.18, 0.04, 0.16, plastic(0x5bb86a)); tip.position.set(0.33, 0.02, 0); g.add(tip); const stem = box(0.03, 0.25, 0.03, plastic(0x4ea84a)); stem.position.set(-0.12, 0.14, 0); stem.rotation.z = 0.3; g.add(stem); return g; }
function stoneBowl() { const g = new THREE.Group(); const m = plastic(0x8a929c); const base = box(0.56, 0.05, 0.56, m); base.position.y = 0.025; g.add(base); for (const [x, z, w, d] of [[0, 0.265, 0.56, 0.05], [0, -0.265, 0.56, 0.05], [0.265, 0, 0.05, 0.56], [-0.265, 0, 0.05, 0.56]]) { const r = box(w, 0.12, d, m); r.position.set(x, 0.085, z); g.add(r); } return g; }
function testTub() { // kolam uji 2 bagian: dinding biru, air transparan, sekat tengah, label A/B di dinding depan
  const g = new THREE.Group(); const blue = plastic(0x3a86ff); const W = 1.7, H = 0.5, D = 0.9, th = 0.05;
  for (const [x, y, z, w, h, d] of [[0, H / 2, D / 2 - th / 2, W, H, th], [0, H / 2, -D / 2 + th / 2, W, H, th], [W / 2 - th / 2, H / 2, 0, th, H, D], [-W / 2 + th / 2, H / 2, 0, th, H, D], [0, th / 2, 0, W, th, D], [0, H / 2, 0, th, H, D]]) { const b = box(w, h, d, blue); b.position.set(x, y, z); g.add(b); }
  const wm = new THREE.MeshStandardMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0.55, roughness: 0.2 });
  const waters = [];
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - th * 1.5, 0.4, D - th * 2), wm); w.position.set(s * (W / 4), th + 0.2, 0); w.receiveShadow = true; g.add(w); waters.push(w); }
  const lab = (txt, col) => new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: makeTextTexture(txt, { w: 512, h: 256, font: 'bold 150px Baloo2', border: null, bg: '#ffffff', fg: col }) }));
  const la = lab('KOTAK A', '#c45a00'), lb = lab('KOTAK B', '#1d4fb8'); la.position.set(-W / 4, 0.3, D / 2 + 0.001); lb.position.set(W / 4, 0.3, D / 2 + 0.001); g.add(la, lb);
  g.userData = { waters, la, lb, surfaceY: th + 0.4 }; return g;
}

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene);
  // cast
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  // riverbank props
  const sBoat = stoneBoat(); scene.add(sBoat); const lBoat = leafBoat(); scene.add(lBoat);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: riverFaceTexture(), transparent: true })); face.rotation.x = -Math.PI / 2; face.position.set(11.6, 0.09, 3.9); scene.add(face); face.visible = false;
  const thrown = box(0.3, 0.3, 0.3, plastic(0x6e7680)); scene.add(thrown); thrown.visible = false;
  const tub = testTub(); tub.position.set(9.0, 0, 2.6); scene.add(tub); const SURF = tub.userData.surfaceY;
  const stone = box(0.2, 0.2, 0.2, plastic(0x5f6770)); scene.add(stone); stone.visible = false; stone.castShadow = true;
  const wood = box(0.46, 0.3, 0.36, plastic(0xc08b55)); scene.add(wood); wood.visible = false; wood.castShadow = true;
  const bowl = stoneBowl(); scene.add(bowl); bowl.visible = false;
  const handStone = box(0.2, 0.2, 0.2, plastic(0x5f6770)); luna.parts.handR.add(handStone); handStone.position.set(0, -0.08, 0.1); handStone.visible = false;
  const handBowl = stoneBowl(); handBowl.scale.setScalar(0.8); luna.parts.handR.add(handBowl); handBowl.position.set(0.15, -0.1, 0.25); handBowl.visible = false;
  const bubbles = []; for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035 + 0.01 * (i % 3), 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); b.visible = false; scene.add(b); bubbles.push(b); }
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: buoyDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // ---- anchors (tepi sungai: tanah sampai x=10, air mulai x=10) ----
  const HOOK_B = V(9.3, 0, 4.5), HOOK_K = V(9.8, 0, 3.4), HOOK_L = V(8.4, 0, 3.6), BLOK = V(7.4, 0, 1.0);
  const LAB_B = V(9.75, 0, 1.6), LAB_L = V(8.3, 0, 1.6), LAB_K = V(9.95, 0, 3.5);
  const A = V(8.6, SURF, 2.6), B = V(9.4, SURF, 2.6); // pusat permukaan air Kotak A / B (dunia)
  const bimaPath = [{ t: 0, x: HOOK_B.x, z: HOOK_B.z }, { t: 11.9, x: HOOK_B.x, z: HOOK_B.z }, { t: 13.0, x: LAB_B.x, z: LAB_B.z }, { t: 99, x: LAB_B.x, z: LAB_B.z }];
  const lunaPath = [{ t: 0, x: HOOK_L.x, z: HOOK_L.z }, { t: 12.95, x: HOOK_L.x, z: HOOK_L.z }, { t: 13.85, x: LAB_L.x, z: LAB_L.z }, { t: 99, x: LAB_L.x, z: LAB_L.z }];
  const kwekPath = [{ t: 0, x: HOOK_K.x, z: HOOK_K.z }, { t: 12.0, x: HOOK_K.x, z: HOOK_K.z }, { t: 13.1, x: LAB_K.x, z: LAB_K.z }, { t: 99, x: LAB_K.x, z: LAB_K.z }];

  // ---- camera ----
  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK — low at the water line: stone boat sinks, leaf boat sails; Bima at frame-left
      const k = ease.out(seg(t, 1.2, 2.4)); pos = mix(V(12.0, 0.55, 5.7), V(11.6, 0.7, 5.5), k); look = mix(V(10.2, 0.3, 4.45), V(9.9, 0.55, 4.5), k); fov = fovFor(35);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.35) { // TEBAKAN — medium on Bima; WHIP PAN to the river face on "SUNGAINYA" (6.8), stone flies out
      const k = ease.io(seg(t, 6.75, 7.1)); pos = mix(V(9.4, 1.25, 7.2), V(9.7, 1.7, 6.6), k); look = mix(V(9.2, 1.0, 4.4), V(11.5, 0.2, 3.9), k); fov = lerp(fovFor(40), fovFor(38), k);
    } else if (t < 11.7) { // PAK BLOK — OTS over Bima's shoulder; ZOOM OBJEK to his hands shaping a wide bowl (10.4–11.0)
      const k = ease.io(seg(t, 10.4, 11.0)); pos = mix(V(10.4, 1.65, 4.9), V(9.3, 1.35, 3.4), k); look = mix(V(7.4, 1.35, 1.0), V(7.45, 1.05, 1.25), k); fov = lerp(fovFor(45), fovFor(70), k);
    } else if (t < 13.0) { const k = ease.out(seg(t, 11.7, 13.0)); pos = mix(V(9.2, 1.42, 5.45), V(9.1, 1.38, 5.2), k); look = V(8.4, 1.3, 3.6); fov = fovFor(85); }
    else if (t < 14.4) { // BUILD — high angle over the test tub, slow orbit
      const k = seg(t, 13.0, 14.4); pos = mix(V(9.9, 2.5, 5.4), V(8.4, 2.6, 5.5), k); look = V(9.0, 0.35, 2.4); fov = fovFor(35);
    } else if (t < 16.1) { // DROPS — 3/4 close on the tub: stone sinks (A), wood floats (B)
      const k = ease.out(seg(t, 14.4, 16.1)); pos = mix(V(9.2, 1.3, 4.6), V(9.1, 1.15, 4.2), k); look = mix(V(9.0, 0.35, 2.6), V(9.0, 0.4, 2.6), k); fov = fovFor(40);
    } else if (t < 18.5) { // HITCHCOCK on Bima's realisation
      const k = ease.io(seg(t, 16.1, 17.6)); const d0 = 1.7, d1 = 3.2, d = lerp(d0, d1, k); const h0 = Math.tan(fovFor(40) / 2 * Math.PI / 180) * d0; fov = 2 * Math.atan(h0 / d) * 180 / Math.PI; pos = LAB_B.clone().add(V(0, 1.25, d)); look = LAB_B.clone().add(V(0, 1.2, 0));
    } else if (t < 20.9) { // LUNA makes the bowl, sets it on Kotak A
      const k = ease.out(seg(t, 18.5, 20.9)); pos = mix(V(8.3, 1.35, 4.7), V(8.5, 1.2, 4.4), k); look = mix(V(8.35, 0.95, 2.2), V(8.6, 0.7, 2.4), k); fov = fovFor(42);
    } else if (t < 21.85) { // CRASH ZOOM to the floating stone bowl on "ngapung"; Kwek hops aboard
      const cz = ease.out(seg(t, 20.9, 21.1)); pos = mix(V(8.9, 1.2, 4.6), V(8.9, 1.0, 4.25), cz); look = mix(V(8.7, 0.6, 2.6), V(8.6, 0.55, 2.6), cz); fov = lerp(fovFor(40), fovFor(50), cz);
    } else if (t < 23.8) { const k = ease.out(seg(t, 21.85, 23.8)); pos = mix(LAB_L.clone().add(V(0.2, 1.45, 2.3)), LAB_L.clone().add(V(0.15, 1.55, 2.0)), k); look = mix(LAB_L.clone().add(V(0, 1.3, 0)), LAB_L.clone().add(V(0.05, 1.62, 0.1)), k); fov = fovFor(42); }
    else if (t < 25.8) { // FRONTAL on the hologram
      const k = ease.io(seg(t, 23.8, 24.4)); const hp = holoPos(); pos = mix(LAB_L.clone().add(V(0.15, 1.55, 2.0)), hp.clone().add(V(0, 0, 2.2)), k); look = mix(LAB_L.clone().add(V(0.05, 1.62, 0.1)), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k);
    } else if (t < 27.5) { const k = ease.out(seg(t, 25.8, 27.3)); const mid = LAB_L.clone().lerp(LAB_B, 0.5).add(V(0, 1.15, 0)); pos = mix(mid.clone().add(V(0, 0, 2.8)), mid.clone().add(V(0, 0, 2.45)), k); look = mid; fov = fovFor(45); }
    else { // OUTRO — on Kwek's stone bowl: tilt, calm sinking; CRANE NAIK over the river
      const k = ease.io(seg(t, 29.0, 30)); pos = mix(V(9.4, 0.85, 4.1), V(10.5, 5.5, 10.5), k); look = mix(V(8.6, 0.45, 2.6), V(9.5, 0.5, 0.5), k); fov = lerp(fovFor(45), fovFor(32), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 24.4 && t < 25.8)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  function holoPos() { return LAB_L.clone().add(V(0.08, 1.95, 0.15)); }
  const bob = (t, ph = 0, a = 0.015) => Math.sin(t * 2.6 + ph) * a;
  function bubbleBurst(t, t0, at, n = 5) { for (let i = 0; i < n; i++) { const b = bubbles[i]; const s = t0 + i * 0.12; const d = t - s; if (d >= 0 && d < 0.4) { b.visible = true; const k = d / 0.4; b.position.set(at.x + Math.sin(i * 2.1) * 0.08, at.y + k * 0.35, at.z + Math.cos(i * 1.7) * 0.08); b.material.opacity = 0.85 * (1 - k); b.scale.setScalar(0.7 + k * 0.6); } } }

  function update(t) {
    W.update(t); const c = cameraAt(t);
    W.setSunAt(V(0.55, 0.8, 0.45).normalize(), t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(9.25, 0.58, 2.18); W.gold.scale.setScalar(0.4); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    bubbles.forEach((b) => (b.visible = false));
    // hook boats
    { const sink = ease.in(seg(t, 0.35, 1.05)); sBoat.visible = t < 1.3; sBoat.position.set(10.55, 0.07 - 0.45 * sink, 4.5); sBoat.rotation.z = -0.6 * sink; sBoat.rotation.x = 0.2 * sink; if (t >= 0.6) bubbleBurst(t, 0.6, V(10.55, 0.08, 4.5)); if (t >= 1.1) bubbleBurst(t, 1.1, V(10.55, 0.08, 4.5), 3);
      const k = seg(t, 0, 3); lBoat.visible = t < 3; lBoat.position.set(10.75 + 0.35 * k, 0.07 + bob(t, 0.5, 0.012), 5.6 - 2.6 * k); lBoat.rotation.y = Math.PI / 2 + 0.1 + Math.sin(t * 1.5) * 0.08; lBoat.rotation.z = Math.sin(t * 2.2) * 0.05; }
    // tebakan: river face + thrown stone
    face.visible = t >= 6.3 && t < 9.1; if (face.visible) { const k = ease.back(seg(t, 6.3, 6.7)); const d = seg(t, 8.9, 9.1); face.scale.setScalar(Math.max(0.001, k * (1 + 0.5 * d))); face.material.opacity = 1 - d; face.position.z = 3.9 + Math.sin(t * 3) * 0.05; }
    thrown.visible = t >= 7.3 && t < 11.7; if (thrown.visible) { const k = seg(t, 7.3, 7.8); const p0 = V(11.3, 0.0, 4.0), p1 = V(9.9, 0.15, 1.2); thrown.position.copy(p0).lerp(p1, k); thrown.position.y += Math.sin(k * Math.PI) * 1.3 + (k >= 1 ? 0 : 0); thrown.rotation.set(k * 4, k * 3, 0); if (k >= 1) { thrown.position.y = 0.15; thrown.rotation.set(0, 0.4, 0); } }
    // tub build pop-ins (tok 13.0 … 14.2): tub walls, water A, water B, label A, label B
    { const parts = [[tub, 13.0], [tub.userData.waters[0], 13.2], [tub.userData.waters[1], 13.4], [tub.userData.la, 13.6], [tub.userData.lb, 13.8]]; parts.forEach(([o, t0]) => { const k = ease.back(seg(t, t0, t0 + 0.25)); o.visible = k > 0.001; if (o !== tub) o.scale.setScalar(Math.max(0.001, k)); }); if (tub.visible) tub.scale.setScalar(Math.max(0.001, ease.back(seg(t, 13.0, 13.25)))); }
    // Kotak A: small stone drops 14.6, sinks to the bottom with bubbles; removed by Luna at 18.7
    stone.visible = t >= 14.45 && t < 18.7; if (stone.visible) { const fall = ease.in(seg(t, 14.45, 14.62)); const sink = ease.out(seg(t, 14.65, 15.3)); stone.position.set(A.x, lerp(0.95, SURF - 0.05, fall) - 0.26 * sink, A.z); stone.rotation.y = fall * 2; if (t >= 14.75) bubbleBurst(t, 14.75, V(A.x, SURF, A.z)); }
    // Kotak B: big wood block drops 15.3, floats + bobs
    wood.visible = t >= 15.15; if (wood.visible) { const fall = ease.in(seg(t, 15.15, 15.32)); const settle = ease.out(seg(t, 15.32, 15.9)); const over = Math.sin(seg(t, 15.32, 15.9) * Math.PI) * 0.06; wood.position.set(B.x, lerp(0.95, SURF - 0.08, fall) - over + (t > 15.9 ? bob(t, 1.2, 0.012) : 0), B.z); wood.rotation.z = Math.sin(t * 2.4) * 0.04 * settle; }
    // stone bowl: in Luna's hand 19.0–20.0, set on Kotak A 20.0–20.4, floats; Kwek aboard from 21.3; outro tilt + calm sinking
    handStone.visible = t >= 18.7 && t < 19.0; handBowl.visible = t >= 19.0 && t < 20.0;
    bowl.visible = t >= 20.0; let bowlTop = null;
    if (bowl.visible) { const k = ease.io(seg(t, 20.0, 20.4)); const start = V(A.x - 0.1, 0.95, A.z + 0.35); const kwekLoad = ease.out(seg(t, 21.55, 21.9)) * 0.05; const tilt = ease.io(seg(t, 27.6, 28.5)); const sink = ease.io(seg(t, 28.5, 29.7)); bowl.position.copy(start).lerp(V(A.x, SURF - 0.03, A.z), k); bowl.position.y += (k >= 1 ? bob(t, 0.3, 0.012) : 0) - kwekLoad - 0.36 * sink; bowl.rotation.z = 0.42 * tilt; bowl.updateMatrixWorld(true); bowlTop = bowl.localToWorld(V(0, 0.06, 0)); if (t >= 28.6) bubbleBurst(t, 28.6, V(A.x + 0.2, SURF, A.z), 4); if (t >= 29.1) bubbleBurst(t, 29.1, V(A.x - 0.15, SURF, A.z + 0.1), 4); }

    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, 0, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 3) { bima.group.rotation.y = Math.PI / 2 - 0.1; Bp.headP.rotation.x = 0.3; expr = t < 0.5 ? 'senang' : (t < 1.2 ? 'kaget' : 'kaget'); if (t >= 0.5) { const k = ease.back(seg(t, 0.5, 0.8)); Bp.armL.rotation.x = -2.5 * k; Bp.armR.rotation.x = -2.5 * k; Bp.armL.rotation.z = -0.35 * k; Bp.armR.rotation.z = 0.35 * k; Bp.torsoG.rotation.x = 0.15 * k; } if (t >= 1.3) { Bp.headP.rotation.y = -0.6 * ease.out(seg(t, 1.3, 1.6)); } } // leans over the water, hands to head when the boat sinks, turns to Kwek's boat
      else if (t < 9.35) { bima.group.rotation.y = 0.05; expr = 'senang'; const k = ease.back(seg(t, 6.25, 6.55)); Bp.armR.rotation.x = -1.3 * k; Bp.armR.rotation.z = -1.1 * k; Bp.headP.rotation.y = -0.5 * k; if (t >= 7.3) { expr = t < 8.9 ? 'kaget' : 'senang'; Bp.headP.rotation.y = -0.5 + 0.9 * ease.out(seg(t, 7.3, 7.8)); } } // points at the river, follows the flying stone
      else if (t < 11.7) { bima.group.rotation.y = -0.6; expr = 'serius'; Bp.headP.rotation.x = 0.2 * ease.io(seg(t, 10.4, 10.9)); }
      else if (t < 13.0) { if (!p.moving) bima.group.rotation.y = 0.2; }
      else if (t < 16.1) { bima.group.rotation.y = 0.15; Bp.headP.rotation.x = 0.45; expr = t >= 14.7 && t < 15.3 ? 'kaget' : 'serius'; const k = (Math.sin(t * 6.3) + 1) / 2; if (t < 14.3) { Bp.armR.rotation.x = -1.2 - 0.6 * k; Bp.torsoG.rotation.x = 0.15 * k; } else { Bp.armL.rotation.x = -1.0; Bp.armR.rotation.x = -1.0; } } // watches the drops
      else if (t < 18.5) { const k = ease.back(seg(t, 16.1, 16.4)); bima.group.rotation.y = 0; Bp.torsoG.rotation.x = 0.2 * k; Bp.armL.rotation.x = -1.4 * k; Bp.armL.rotation.z = 0.6 * k; expr = 'kaget'; const k2 = ease.back(seg(t, 17.2, 17.5)); Bp.armL.rotation.x = lerp(Bp.armL.rotation.x, -2.6, k2); Bp.armR.rotation.x = -2.6 * k2; Bp.armL.rotation.z = lerp(Bp.armL.rotation.z, -0.35, k2); Bp.armR.rotation.z = 0.35 * k2; } // points at A on "kecil", both arms up on "ngapung"
      else if (t < 20.9) { bima.group.rotation.y = -0.5; Bp.headP.rotation.x = 0.3; expr = 'serius'; Bp.armL.rotation.x = -0.9; }
      else if (t < 27.5) { bima.group.rotation.y = t < 21.85 ? -0.4 : 0.0; expr = t < 21.85 ? 'kaget' : (t < 26.0 ? 'kaget' : 'senang'); if (t < 21.85) { const k = ease.back(seg(t, 20.9, 21.2)); Bp.armL.rotation.x = -1.4 * k; Bp.armL.rotation.z = 0.8 * k; Bp.headP.rotation.x = 0.35 * k; } if (t >= 26.3) { Bp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.3, 26.6)); Bp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.3, 26.6)); } }
      else { bima.group.rotation.y = -0.4; Bp.headP.rotation.x = 0.35; expr = t < 28.0 ? 'senyum' : (t < 29.3 ? 'kaget' : 'senang'); if (t >= 28.0) { const k = ease.back(seg(t, 28.0, 28.3)); Bp.armL.rotation.x = -2.2 * k; Bp.armR.rotation.x = -2.2 * k; } }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, 0, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      if (t < 3) { luna.group.rotation.y = Math.PI / 2 - 0.35; Lp.headP.rotation.x = 0.3; expr = t < 0.6 ? 'senyum' : 'kaget'; if (t >= 0.6) { Lp.armR.rotation.x = -1.6 * ease.back(seg(t, 0.6, 0.9)); } }
      else if (t < 9.35) { luna.group.rotation.y = 0.35; expr = 'serius'; Lp.armR.rotation.x = -1.1; Lp.armR.rotation.z = -0.5; if (t >= 8.0 && t < 8.7) Lp.headP.rotation.y = Math.sin((t - 8.0) * 14) * 0.18; }
      else if (t < 11.7) { luna.group.rotation.y = -0.2; Lp.headP.rotation.x = 0.1; }
      else if (t < 13.85) { if (!p.moving) { luna.group.rotation.y = 0.05; const g = seg(t, 11.5, 11.7) * (1 - seg(t, 11.7, 11.9)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 11.75, 12.05)); Lp.armL.rotation.x = lerp(-0.9, -1.45, k); Lp.armL.rotation.z = lerp(0.25, 0.1, k); bk.rotation.set(0.9, 0, 0); Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; } }
      else if (t < 16.1) { luna.group.rotation.y = 0.3; Lp.headP.rotation.x = 0.35; expr = 'senang'; // drops stone (14.45) and wood (15.15) with the right hand
        const d1 = seg(t, 14.0, 14.4), r1 = seg(t, 14.6, 15.0), d2 = seg(t, 14.9, 15.1), r2 = seg(t, 15.3, 15.7); const reach = Math.max(ease.io(d1) * (1 - ease.io(r1)), ease.io(d2) * (1 - ease.io(r2))); Lp.armR.rotation.x = -1.5 * reach; Lp.armR.rotation.z = -0.5 * reach; Lp.torsoG.rotation.x = 0.25 * reach; }
      else if (t < 18.5) { luna.group.rotation.y = 0.3; Lp.headP.rotation.x = 0.3; expr = 'serius'; }
      else if (t < 21.85) { luna.group.rotation.y = 0.35; expr = 'senang'; const take = ease.io(seg(t, 18.5, 18.7)) * (1 - ease.io(seg(t, 18.75, 19.0))); const show = ease.back(seg(t, 19.0, 19.3)); const place = ease.io(seg(t, 19.9, 20.3)) * (1 - ease.io(seg(t, 20.35, 20.6))); Lp.armR.rotation.x = -1.5 * take - 1.25 * show * (1 - place) - 1.5 * place; Lp.armR.rotation.z = -0.5 * take - 0.4 * place; Lp.armL.rotation.x = -0.9 - 0.5 * show * (1 - place); Lp.torsoG.rotation.x = 0.25 * Math.max(take, place) + 0.05 * show; Lp.headP.rotation.x = 0.25 + 0.1 * place; if (t >= 20.9) { Lp.headP.rotation.y = 0.5 * ease.out(seg(t, 20.9, 21.2)); } }
      else { luna.group.rotation.y = 0.0; const k = ease.back(seg(t, 21.85, 22.35)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 26.3) { Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.3, 26.6)); } if (t >= 22.9 && t < 23.5) Lp.torsoG.rotation.x = 0.1 * Math.sin((t - 22.9) * 5.2);
        if (t >= 27.5) { luna.group.rotation.y = 0.5; Lp.headP.rotation.x = 0.3; Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = t < 28.0 ? 'senyum' : (t < 29.3 ? 'kaget' : 'senang'); if (t >= 28.0) { Lp.armR.rotation.x = -1.9 * ease.back(seg(t, 28.0, 28.3)); } } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- PAK BLOK (di tepi sungai, membawa ember) ----
    blok.resetPose(); blok.group.position.copy(BLOK); blok.group.rotation.y = 0.7; idle(blok, t, 3.1); { const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (t >= 9.35 && t < 11.7) { const k = ease.back(seg(t, 9.6, 10.0)); const wide = ease.io(seg(t, 10.3, 10.8)); P.armL.rotation.x = -1.4 * k; P.armR.rotation.x = -1.4 * k; P.armL.rotation.z = lerp(0.1, 0.75, wide) * k; P.armR.rotation.z = lerp(-0.1, -0.75, wide) * k; P.headP.rotation.x = 0.15 * k; expr = 'senang'; } // hands apart = "lebar", shaped like a bowl
      else { P.armL.rotation.x = -1.1; P.armR.rotation.x = -1.1; if (t >= 6 && t < 9.35) expr = 'serius'; if (t < 3 && t >= 0.5) expr = 'kaget'; }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0;
      if (t < 3) { kwek.group.rotation.y = Math.PI / 2 + 0.35; kwekIdle(kwek, t, 0.4); led = t < 1.0 ? 'normal' : 'happy'; if (t >= 1.0) { K.wingL.rotation.z = -1.3 - Math.sin(t * 9) * 0.3; K.wingR.rotation.z = 1.3 + Math.sin(t * 9) * 0.3; K.bodyG.position.y = 0.05 + Math.abs(Math.sin(t * 9)) * 0.08; } } // proud of the leaf boat
      else if (t < 12.0) { kwek.group.rotation.y = -0.3; kwekIdle(kwek, t, 0.4); led = t >= 7.3 && t < 9.1 ? 'panic' : 'normal'; if (t >= 7.3 && t < 9.1) { K.headP.rotation.y = -0.6 + 1.2 * ease.out(seg(t, 7.3, 7.8)); } }
      else if (t < 13.1) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); } }
      else if (t < 21.3) { kwek.group.rotation.y = smoothAngle('kw', -Math.PI / 2 + 0.4, 0.15); kwekIdle(kwek, t, 0.4); K.headP.rotation.x = 0.4; led = (t >= 14.75 && t < 15.3) ? 'q' : ((t >= 20.3) ? 'happy' : 'normal'); if (t >= 15.4 && t < 15.9) { led = 'happy'; K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } }
      else { // hops onto the stone bowl (21.3–21.6), stands proud; outro: tilt → panic → sinks calmly
        const k = ease.out(seg(t, 21.3, 21.6)); const from = LAB_K.clone(); const to = bowlTop || V(A.x, SURF + 0.06, A.z); kwek.group.position.copy(from).lerp(to, k); kwek.group.position.y += Math.sin(k * Math.PI) * 0.5; kwek.group.rotation.y = 0.1; kwek.group.rotation.z = bowl.rotation.z;
        if (k < 1) { K.wingL.rotation.z = -1.4; K.wingR.rotation.z = 1.4; } else kwekIdle(kwek, t, 0.4);
        led = t < 21.6 ? 'happy' : (t < 27.6 ? 'happy' : (t < 28.0 ? 'q' : (t < 29.2 ? 'panic' : 'sad')));
        if (t >= 21.6 && t < 27.6) { K.bodyG.rotation.x = -0.12; K.headP.rotation.x = -0.2; K.wingL.rotation.z = -0.6; K.wingR.rotation.z = 0.6; } // proud chest out
        if (t >= 27.9 && t < 29.2) { K.wingL.rotation.z = -1.5 + Math.sin(t * 22) * 0.4; K.wingR.rotation.z = 1.5 - Math.sin(t * 22) * 0.4; K.headP.rotation.y = Math.sin(t * 12) * 0.4; }
        if (t >= 29.2) { K.headP.rotation.x = 0.3; K.wingL.rotation.z = -0.2; K.wingR.rotation.z = 0.2; }
      }
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- hologram ----
    holo.visible = t >= 22.2 && t < 27.4; if (holo.visible) { const k = ease.back(seg(t, 22.2, 22.9)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holo.rotation.y = 0; holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 27.0) holo.scale.multiplyScalar(1 - seg(t, 27.0, 27.4)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['KOK YANG KECIL', 'MENANG?!'], t, -0.4, { size: 80, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.5) OV.drawEpisodeTag(ctx, 'EP 4 · Perahu Blok Tenggelam', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 14.75 && t < 18.5) { OV.drawSmall(ctx, 'KOTAK A: batu KECIL → tenggelam', t, 14.75, { x: 40, y: 190, size: 30, fill: '#ff8a1f' }); if (t >= 15.65) OV.drawSmall(ctx, 'KOTAK B: kayu BESAR → ngapung', t, 15.65, { x: 40, y: 232, size: 30, fill: '#8fc2ff' }); }
    if (t >= 20.3 && t < 21.85) OV.drawSmall(ctx, 'batu bentuk MANGKUK → TERAPUNG!', t, 20.3, { x: 40, y: 190, size: 30, fill: '#ffe15a' });
    if (t >= 26.3 && t < 27.8) OV.drawSticker(ctx, 'TERAPUNG', t, 26.3, { x: 360, y: 400, size: 100, rot: -0.07, hold: 1.5 });
    if (t >= 28.4) { OV.drawSmall(ctx, 'Coba di rumah: plastisin bola vs plastisin mangkuk di baskom', t, 28.4, { x: 40, y: 955, size: 26 }); OV.drawSmall(ctx, 'Episode berikutnya: Pelangi di Selang Pak Blok!', t, 29.1, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
