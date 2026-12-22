// KOTAK TANYA — Episode 2 "Bayangan Bima Ikut Terus" — deterministic render(t). Lab bayangan di POS RONDA (teduh), lampu sorot A (depan) & B (kanan).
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

function shadowDiagramTexture() { // hologram: lampu → cahaya → Kwek → BAYANGAN ; keyword CAHAYA
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round';
  // lamp (left)
  x.fillStyle = '#ffe15a'; x.beginPath(); x.arc(130, 300, 55, 0, Math.PI * 2); x.fill(); x.fillStyle = '#9aa3ad'; x.fillRect(100, 355, 60, 40);
  // light rays to the right (yellow), stopped by the duck block
  x.strokeStyle = '#ffe15a'; x.lineWidth = 8; for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(195, 300 + k * 38); x.lineTo(k === 0 || Math.abs(k) === 1 ? 390 : 640, 300 + k * 38 + (Math.abs(k) === 2 ? k * 40 : 0)); x.stroke(); }
  x.fillStyle = '#ffe15a'; x.font = 'bold 56px Baloo2'; x.textAlign = 'center'; x.fillText('CAHAYA', 300, 190);
  // duck block (center)
  x.fillStyle = '#ffd21f'; x.fillRect(400, 240, 90, 120); x.fillRect(420, 190, 60, 60); x.fillStyle = '#ff8a1f'; x.fillRect(480, 215, 40, 18);
  // shadow region (right, dark)
  x.fillStyle = 'rgba(10,20,40,0.95)'; x.beginPath(); x.moveTo(490, 240); x.lineTo(700, 215); x.lineTo(700, 400); x.lineTo(490, 360); x.closePath(); x.fill();
  x.strokeStyle = '#4df0ff'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#4df0ff'; x.font = 'bold 44px Baloo2'; x.fillText('BAYANGAN', 598, 450);
  x.font = 'bold 118px Baloo2'; x.fillText('CAHAYA', S / 2, 640);
  x.font = 'bold 40px Baloo2'; x.fillStyle = '#ffffff'; x.fillText('terhalang badan = gelap di belakang', S / 2, 700);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function darkenAvatar(root, keepEmissive = true) { // "Bima hitam" / Kwek di ruang gelap: semua material jadi hitam tanpa cahaya, kecuali LED
  root.traverse((o) => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material]; if (keepEmissive && mats.some((m) => m.emissiveMap || (m.emissive && m.emissive.getHex() === 0x4df0ff))) return; o.material = new THREE.MeshBasicMaterial({ color: 0x0b0f1a }); o.castShadow = false; });
}
function lampPost(h = 1.9, color = 0x9aa3ad) { // tiang + kepala lampu sorot blok + SpotLight berbayangan
  const g = new THREE.Group(); const post = box(0.1, h, 0.1, plastic(color)); post.position.y = h / 2; g.add(post);
  const arm = box(0.5, 0.08, 0.08, plastic(color)); arm.position.set(0.2, h, 0); g.add(arm);
  const headP = new THREE.Group(); headP.position.set(0.45, h - 0.02, 0); g.add(headP);
  const head = box(0.32, 0.26, 0.32, plastic(0x3a3f4a)); headP.add(head);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.04), new THREE.MeshBasicMaterial({ color: 0xfff1b0 })); bulb.position.z = 0.15; headP.add(bulb);
  const spot = new THREE.SpotLight(0xfff0c0, 0, 10, 0.55, 0.3, 1.0); spot.position.set(0, 0, 0.1); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.003; spot.shadow.camera.near = 0.2; spot.shadow.camera.far = 10; headP.add(spot);
  const sw = box(0.12, 0.18, 0.06, plastic(0xff4a4a)); sw.position.set(0, 1.0, 0.08); g.add(sw);
  g.userData = { spot, bulb, headP, head, post, arm, sw, on: (k) => { spot.intensity = 320 * k; bulb.material.color.setHex(k > 0.5 ? 0xfff1b0 : 0x55565c); }, aim: (worldPoint) => { headP.lookAt(worldPoint); spot.target.position.copy(worldPoint); } };
  g.userData.spot.target = new THREE.Object3D();
  return g;
}

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene); const PR = W.posRonda;
  // pos ronda becomes the shadow lab: remove the front rail (Kwek must enter), add a white screen board later via build
  PR.children.filter((c) => c.geometry && c.geometry.parameters && c.geometry.parameters.width === 2.6 && c.geometry.parameters.height === 0.1).forEach((c) => PR.remove(c));
  const L = (x, y, z) => PR.localToWorld(V(x, y, z)); // pos-ronda local → world
  // cast
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek(), kwekB = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group, kwekB.group); blok.group.position.set(0.2, 0.25, -3.3);
  darkenAvatar(kwekB.group); kwekB.group.visible = false;
  const twin = createHuman('bima'); darkenAvatar(twin.group, false); twin.group.visible = false; scene.add(twin.group); // "kembaran di tanah"
  // props on the pos ronda (local coords)
  const lampA = lampPost(2.0); lampA.position.set(-1.35, 0.4, 1.5); PR.add(lampA); scene.add(lampA.userData.spot.target); // front-left, high: Kwek's shadow falls back-right onto mat + board
  const lampB = lampPost(1.25, 0x8d6e63); lampB.position.set(1.55, 0.4, 0.5); lampB.rotation.y = Math.PI; PR.add(lampB); scene.add(lampB.userData.spot.target); // right side, low: shadow slides left
  const board = new THREE.Group(); board.position.set(0, 0.4, -1.15); PR.add(board);
  const bFrame = box(2.6, 1.7, 0.08, plastic(0x9a6a3e)); bFrame.position.y = 1.05; board.add(bFrame);
  const bWhite = box(2.4, 1.5, 0.04, plastic(0xffffff, { roughness: 0.9 })); bWhite.position.set(0, 1.05, 0.05); bWhite.receiveShadow = true; board.add(bWhite);
  for (const s of [-1, 1]) { const leg = box(0.08, 0.3, 0.08, plastic(0x6e4728)); leg.position.set(s * 1.1, 0.15, 0); board.add(leg); }
  const matA = box(1.2, 0.04, 1.2, plastic(0xff8a1f)); matA.position.set(-0.5, 0.42, 0.2); PR.add(matA); matA.receiveShadow = true; // Kotak A: alas oranye under the lamp
  const labA = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: makeTextTexture('KOTAK A', { w: 512, h: 256, font: 'bold 150px Baloo2', border: null, bg: '#ffffff', fg: '#c45a00' }) })); labA.rotation.x = -Math.PI / 2; labA.position.set(-0.5, 0.445, 0.72); PR.add(labA);
  const boxB = new THREE.Group(); boxB.position.set(1.0, 0.4, -0.75); PR.add(boxB); // Kotak B: dark room, open front
  const dark = new THREE.MeshBasicMaterial({ color: 0x05070d }); const blue = plastic(0x3a86ff);
  for (const [x, y, z, w, h, d, m] of [[0, 0.5, -0.45, 1.0, 1.0, 0.06, blue], [-0.47, 0.5, 0, 0.06, 1.0, 0.96, blue], [0.47, 0.5, 0, 0.06, 1.0, 0.96, blue], [0, 1.0, 0, 1.0, 0.06, 0.96, blue], [0, 0.46, -0.41, 0.88, 0.9, 0.02, dark], [-0.43, 0.46, 0, 0.02, 0.9, 0.88, dark], [0.43, 0.46, 0, 0.02, 0.9, 0.88, dark], [0, 0.96, 0, 0.88, 0.02, 0.88, dark], [0, 0.02, 0, 0.88, 0.02, 0.88, dark]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = m === blue; boxB.add(b); }
  const labB = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: makeTextTexture('KOTAK B', { w: 512, h: 256, font: 'bold 150px Baloo2', border: null, bg: '#ffffff', fg: '#1d4fb8' }) })); labB.position.set(0, 1.12, 0.3); labB.rotation.x = -0.3; boxB.add(labB);
  kwekB.group.position.copy(L(1.0, 0.42, -0.8)); kwekB.group.rotation.y = PR.rotation.y;
  // SENTER (flashlight) for the outro: lies on the mat, low, pointing at the board → Kwek's shadow becomes GIANT on the board
  const senter = new THREE.Group(); { const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10), plastic(0x4a4f5a)); body.rotation.x = Math.PI / 2; senter.add(body);
    const headC = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.1, 10), plastic(0x2e323b)); headC.rotation.x = Math.PI / 2; headC.position.z = -0.2; senter.add(headC);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); lens.position.z = -0.251; lens.rotation.y = Math.PI; senter.add(lens);
    const btn = box(0.05, 0.03, 0.08, plastic(0xff4a4a)); btn.position.set(0, 0.065, 0.02); senter.add(btn);
    const sp = new THREE.SpotLight(0xfff3c4, 0, 6, 0.62, 0.35, 1.0); sp.position.set(0, 0, -0.26); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.002; sp.shadow.camera.near = 0.1; sp.shadow.camera.far = 6; senter.add(sp);
    sp.target = new THREE.Object3D(); scene.add(sp.target); senter.userData = { sp, lens }; }
  senter.position.set(0.05, 0.47, 1.05); senter.rotation.y = Math.atan2(0.05 - (-0.35), 1.05 - (-1.15)) * -1; PR.add(senter); senter.visible = false;
  const buildItems = [matA, labA, board, lampA, boxB, labB, lampB]; // pop-in order (tok)
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: shadowDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // world anchors
  const KA = L(-0.5, 0.42, 0.2);            // Kwek's spot on mat A
  const FRONT = (x) => L(x, 0, 2.3);        // ground in front of the pos ronda
  const lunaSpot = FRONT(-0.9), bimaSpot = FRONT(0.9);
  const ENTER = L(1.75, 0, 0.4), STEP = L(1.45, 0.4, 0.4);
  const yawPR = PR.rotation.y;

  // ---- camera ----
  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK — low tracking shot along the road, Bima + long shadow; stops at 1.6, slight push on "ngikutin"
      const bx = bimaRoad(t).x; const k = ease.out(seg(t, 1.6, 2.6)); pos = mix(V(bx + 0.9, 1.05, 9.0), V(bx + 1.2, 1.1, 8.0), k); look = mix(V(bx + 0.6, 0.4, 5.8), V(bx + 1.1, 0.5, 5.8), k); fov = fovFor(32);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.35) { // TEBAKAN — medium on Bima; CRASH ZOOM #1 down to the black twin rising from the ground on "KEMBARANKU" (6.9)
      const k = ease.out(seg(t, 6.9, 7.15)); pos = mix(V(0.7, 1.05, 3.6), V(0.45, 1.2, 3.1), k); look = mix(V(0.6, 1.0, 1.4), V(-0.3, 0.7, 0.55), k); fov = lerp(fovFor(40), fovFor(42), k);
    } else if (t < 11.2) { // PAK BLOK — over-the-shoulder from behind Bima, then TILT NAIK to the sun on "cahayanya"
      const k = ease.io(seg(t, 10.2, 11.0)); pos = V(1.1, 1.45, 0.6); const sunPos = W.sunBlock.position.clone(); look = mix(V(0.2, 1.75, -3.3), pos.clone().add(sunPos.clone().sub(pos).normalize().multiplyScalar(5)), k); fov = lerp(fovFor(45), fovFor(40), k);
    } else if (t < 12.3) { const k = ease.out(seg(t, 11.2, 12.3)); pos = mix(V(-1.0, 1.35, 3.1), V(-1.05, 1.32, 2.8), k); look = V(-1.45, 1.22, 1.0); fov = fovFor(85); }
    else if (t < 15.0) { // BUILD — high angle over the pos ronda lab, slow orbit
      const k = seg(t, 12.3, 15); const c0 = L(1.2, 3.2, 4.2), c1 = L(-0.6, 3.0, 4.0); pos = mix(c0, c1, k); look = L(0, 0.8, -0.2); fov = fovFor(35);
    } else if (t < 17.6) { // LAMP A ON — low shot: Kwek + crisp shadow on the mat and board; push-in
      const k = ease.out(seg(t, 15, 17.6)); pos = mix(L(1.3, 1.05, 1.9), L(1.0, 0.95, 1.5), k); look = mix(L(-0.4, 0.75, -0.4), L(-0.45, 0.7, -0.5), k); fov = fovFor(32);
    } else if (t < 19.3) { // HITCHCOCK on Bima's realisation
      const k = ease.io(seg(t, 17.6, 19.0)); const d0 = 1.7, d1 = 3.2, d = lerp(d0, d1, k); const h0 = Math.tan(fovFor(40) / 2 * Math.PI / 180) * d0; fov = 2 * Math.atan(h0 / d) * 180 / Math.PI; const dir = V(Math.sin(yawPR), 0, Math.cos(yawPR)); pos = bimaSpot.clone().add(V(0, 1.25, 0)).add(dir.clone().multiplyScalar(d)); look = bimaSpot.clone().add(V(0, 1.2, 0));
    } else if (t < 21.3) { // LAMP B — low tracking on Kwek stomping its shadow; CRASH ZOOM #2 on the first stomp (19.9)
      const cz = ease.out(seg(t, 19.9, 20.1)); pos = mix(L(0.5, 1.15, 2.9), L(0.3, 0.95, 2.3), cz); look = mix(L(-0.6, 0.6, 0.2), L(-0.75, 0.5, 0.2), cz); fov = lerp(fovFor(40), fovFor(50), cz);
    } else if (t < 23.1) { const k = ease.out(seg(t, 21.3, 23.1)); const f = V(Math.sin(yawPR), 0, Math.cos(yawPR)); pos = mix(lunaSpot.clone().add(V(0.2, 1.45, 0)).add(f.clone().multiplyScalar(2.3)), lunaSpot.clone().add(V(0.15, 1.55, 0)).add(f.clone().multiplyScalar(2.0)), k); look = mix(lunaSpot.clone().add(V(0, 1.3, 0)), lunaSpot.clone().add(V(0.05, 1.62, 0.1)), k); fov = fovFor(42); }
    else if (t < 25.3) { // FRONTAL on the hologram
      const k = ease.io(seg(t, 23.1, 23.7)); const f = V(Math.sin(yawPR), 0, Math.cos(yawPR)); const hp = holoPos(); pos = mix(lunaSpot.clone().add(V(0.15, 1.55, 0)).add(f.clone().multiplyScalar(2.0)), hp.clone().add(f.clone().multiplyScalar(2.2)), k); look = mix(lunaSpot.clone().add(V(0.05, 1.62, 0.1)), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k);
    } else if (t < 27.0) { const k = ease.out(seg(t, 25.3, 26.8)); const f = V(Math.sin(yawPR), 0, Math.cos(yawPR)); const mid = lunaSpot.clone().lerp(bimaSpot, 0.45).add(V(0, 1.15, 0)); pos = mix(mid.clone().add(f.clone().multiplyScalar(2.6)), mid.clone().add(f.clone().multiplyScalar(2.25)), k); look = mid; fov = fovFor(45); }
    else { // OUTRO — from the giant duck shadow on the board, CRANE NAIK to reveal the whole set
      const k = ease.io(seg(t, 28.2, 30)); pos = mix(L(0.9, 1.65, 1.55), L(2.0, 7.5, 11.0), k); look = mix(L(-0.4, 0.7, -1.15), V(-2, 1.2, -1.5), k); fov = lerp(fovFor(38), fovFor(35), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 23.7 && t < 25.3)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  function holoPos() { return lunaSpot.clone().add(V(0.08, 1.95, 0.15)); }

  // ---- paths ----
  const roadPath = [{ t: 0, x: 4.2, z: 5.8, ease: 'lin' }, { t: 1.6, x: 0.4, z: 5.8 }, { t: 99, x: 0.4, z: 5.8 }];
  function bimaRoad(t) { return pathAt(roadPath, t); }
  const bimaPath = [{ t: 0, x: 0.6, z: 1.4 }, { t: 11.3, x: 0.6, z: 1.4 }, { t: 12.6, x: bimaSpot.x, z: bimaSpot.z }, { t: 99, x: bimaSpot.x, z: bimaSpot.z }];
  const lunaPath = [{ t: 0, x: -1.5, z: 1.0 }, { t: 12.35, x: -1.5, z: 1.0 }, { t: 13.6, x: lunaSpot.x, z: lunaSpot.z }, { t: 99, x: lunaSpot.x, z: lunaSpot.z }];
  const kwekPath = [{ t: 0, x: 2.2, z: 1.9 }, { t: 11.0, x: 2.2, z: 1.9 }, { t: 12.0, x: 0.5, z: 1.9, ease: 'lin' }, { t: 13.2, x: -3.4, z: -2.4, ease: 'lin' }, { t: 14.0, x: ENTER.x, z: ENTER.z, ease: 'lin' }, { t: 14.4, x: STEP.x, z: STEP.z, y: 0.42 }, { t: 15.0, x: KA.x, z: KA.z, y: 0.42 }, { t: 99, x: KA.x, z: KA.z, y: 0.42 }];

  function update(t) {
    W.update(t); const c = cameraAt(t);
    // light state: hook sun low from the front-left (long shadow behind Bima); lab beats dim the ambient so the lamps rule
    let sunDir = V(0.55, 0.8, 0.45).normalize();
    if (t < 3) sunDir = V(-0.6, 0.42, -0.55).normalize(); // sun from behind-left, low: Bima's long shadow falls forward-right toward camera, 'following' him along the road
    W.setSunAt(sunDir, t >= 3 && t < 6 ? V(0, -300, 0) : c.look); W.sunBlock.scale.setScalar(1);
    if (t >= 9.35 && t < 11.2) { W.sunBlock.position.copy(V(0.25, 0.7, -0.65).normalize().multiplyScalar(60)); W.sunBlock.scale.setScalar(4.5); }
    const lab = t >= 15 && t < 21.3 || t >= 27; const hook = t < 3; W.sun.intensity = lab ? 0.9 : hook ? 2.6 : 2.2; W.hemi.intensity = lab ? 0.28 : hook ? 0.42 : 0.75; W.bounce.intensity = lab ? 0.12 : hook ? 0.2 : 0.45;
    // lamps
    const aOn = (t >= 15.0 && t < 17.3); const bOn = t >= 19.3 && t < 27.0; const sOn = t >= 27.2;
    lampA.userData.on(aOn ? 1 : 0); lampB.userData.on(bOn ? 1 : 0);
    PR.updateMatrixWorld(true); lampA.userData.aim(L(-0.45, 0.55, -0.1)); { const k = ease.back(seg(t, 27.2, 27.45)); senter.visible = k > 0.001; senter.scale.setScalar(Math.max(0.001, k)); const on = sOn ? 1 : 0; senter.userData.sp.intensity = 38 * on * Math.min(1, seg(t, 27.4, 27.6) + 0.0); senter.userData.lens.material.color.setHex(sOn && t >= 27.4 ? 0xfff6c8 : 0x6a6d75); senter.userData.sp.target.position.copy(L(-0.35, 0.75, -1.15)); } lampB.userData.aim(L(-0.5 + (t >= 19.3 && t < 21.3 ? Math.sin((t - 19.3) * 2.2) * 0.25 : 0), 0.6, 0.2)); // lamp B swings a little → shadow slides
    // gold block: bottom-right corner of the build shot (on the ground by the right post), 14.0–15.0
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.copy(L(1.0, 0.68, 1.1)); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    // build pop-ins (tok 12.1 … 14.2)
    buildItems.forEach((it, i) => { const k = ease.back(seg(t, 12.1 + i * 0.3, 12.35 + i * 0.3)); it.visible = k > 0.001; it.scale.setScalar(Math.max(0.001, k)); });
    lampA.userData.spot.visible = lampA.visible; lampB.userData.spot.visible = lampB.visible;
    kwekB.group.visible = t >= 14.7 && t < 21.3; if (kwekB.group.visible) { kwekB.group.scale.setScalar(ease.back(seg(t, 14.7, 14.95))); kwekIdle(kwekB, t, 2.2); kwekB.setLed(blinkOn(t, 2.0, 3.1) ? 'blink' : 'normal'); }

    // ---- BIMA ----
    bima.resetPose(); { const B = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum';
      if (t < 3) { const p = bimaRoad(t); bima.group.position.set(p.x, 0, p.z); bima.group.rotation.y = -Math.PI / 2;
        if (t < 1.6) { walk(bima, t, 1, 3.2); B.torsoG.rotation.x = 0.12; expr = 'senang'; } // runs (fast cycle, lean forward)
        else { const k = ease.out(seg(t, 1.6, 1.85)); B.torsoG.rotation.x = -0.1 * (1 - k); B.headP.rotation.y = 1.25 * ease.out(seg(t, 1.7, 2.0)); B.torsoG.rotation.y = 0.55 * ease.out(seg(t, 1.75, 2.1)); B.headP.rotation.x = 0.4 * ease.out(seg(t, 1.8, 2.1)); expr = t > 1.75 ? 'kaget' : 'serius'; if (t > 2.2) { const kp = ease.back(seg(t, 2.2, 2.5)); B.armL.rotation.x = -1.1 * kp; B.armL.rotation.z = 1.2 * kp; } } // stops, whips head back at the shadow, points
      } else { const p = pathAt(bimaPath, t); bima.group.position.set(p.x, 0, p.z); if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
        if (t < 9.35) { bima.group.rotation.y = 0.05; const k = ease.back(seg(t, 6.3, 6.6)); B.armL.rotation.x = -1.2 * k; B.armL.rotation.z = 0.9 * k; B.headP.rotation.x = 0.35 * k; expr = 'senang'; // points down at his shadow
          if (t >= 7.0) { const k2 = ease.out(seg(t, 7.0, 7.4)); B.headP.rotation.y = 0.5 * k2; expr = t < 7.8 ? 'kaget' : 'senang'; B.armR.rotation.x = -2.5 * ease.back(seg(t, 7.2, 7.5)); } } // waves back at the twin
        else if (t < 11.2) { bima.group.rotation.y = -0.4; expr = 'serius'; B.headP.rotation.x = -0.35 * ease.io(seg(t, 10.2, 10.8)); }
        else if (t < 15) { if (!p.moving) { bima.group.rotation.y = yawPR; const k = (Math.sin(t * 6.3) + 1) / 2; B.armR.rotation.x = -1.2 - 0.6 * k; B.torsoG.rotation.x = 0.15 * k; } }
        else if (t < 17.6) { bima.group.rotation.y = yawPR + Math.PI + 0.3; B.headP.rotation.x = 0.3; expr = 'serius'; }
        else if (t < 21.3) { const k = ease.back(seg(t, 17.6, 17.9)); bima.group.rotation.y = yawPR; B.torsoG.rotation.x = 0.2 * k; B.armL.rotation.x = -1.4 * k; B.armL.rotation.z = 0.6 * k; expr = 'kaget'; // faces camera for the Hitchcock, points back at the lab
          const k2 = ease.back(seg(t, 18.4, 18.7)); B.armL.rotation.x = lerp(B.armL.rotation.x, -2.6, k2); B.armR.rotation.x = -2.6 * k2; B.armL.rotation.z = lerp(B.armL.rotation.z, -0.35, k2); B.armR.rotation.z = 0.35 * k2; if (t >= 19.9) { expr = 'senang'; B.torsoG.rotation.z = Math.sin(t * 14) * 0.05; B.armL.rotation.x = -0.5; B.armR.rotation.x = -0.5; } }
        else if (t < 27) { bima.group.rotation.y = yawPR - 0.5; expr = t < 25.5 ? 'kaget' : 'senang'; if (t >= 22.6 && t < 23.3) B.headP.rotation.x = Math.sin((t - 22.6) * 12) * 0.15; if (t >= 25.9) { B.armR.rotation.x = -1.6 * ease.back(seg(t, 25.9, 26.2)); B.armR.rotation.z = -0.5 * ease.back(seg(t, 25.9, 26.2)); } }
        else { bima.group.rotation.y = yawPR + Math.PI; expr = t >= 28.3 ? 'kaget' : 'senyum'; const k = ease.back(seg(t, 28.3, 28.6)); B.torsoG.rotation.x = -0.15 * k; B.armL.rotation.x = -2.4 * k; B.armR.rotation.x = -2.4 * k; B.armL.rotation.z = -0.3 * k; B.armR.rotation.z = 0.3 * k; bima.group.position.add(V(Math.sin(yawPR), 0, Math.cos(yawPR)).multiplyScalar(0.35 * k)); if (k > 0) { B.headP.rotation.x = -0.35 * k; } } // recoils half a step back at the giant shadow
      }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, 0, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25;
      if (t < 12.35) {
        if (t < 9.35) { luna.group.rotation.y = 0.35; expr = 'serius'; Lp.armR.rotation.x = -1.1; Lp.armR.rotation.z = -0.5; if (t >= 8.2 && t < 8.9) Lp.headP.rotation.y = Math.sin((t - 8.2) * 14) * 0.18; }
        else if (t < 11.0) { luna.group.rotation.y = -0.3; Lp.headP.rotation.x = -0.25 * ease.io(seg(t, 10.2, 10.8)); }
        else { luna.group.rotation.y = 0.05; const g = seg(t, 11.0, 11.2) * (1 - seg(t, 11.2, 11.4)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 11.25, 11.6)); Lp.armL.rotation.x = lerp(-0.9, -1.9, k); Lp.armL.rotation.z = lerp(0.25, 0.1, k); bk.rotation.set(0.9, 0, 0); Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; }
      } else if (t < 15) { if (!p.moving) { luna.group.rotation.y = yawPR; const k = (Math.sin(t * 6.3 + 1.5) + 1) / 2; Lp.armR.rotation.x = -1.3 - 0.5 * k; Lp.torsoG.rotation.x = 0.12 * k; } }
      else if (t < 21.2) { luna.group.rotation.y = yawPR + Math.PI - 0.3; Lp.headP.rotation.x = 0.3; expr = 'serius'; if (t >= 19.9) { expr = 'senang'; } }
      else { luna.group.rotation.y = yawPR; const k = ease.back(seg(t, 21.3, 21.8)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 25.6 ? 'serius' : 'senang'; if (t >= 25.9) { Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 25.9, 26.2)); } if (t >= 22.3 && t < 22.9) Lp.torsoG.rotation.x = 0.1 * Math.sin((t - 22.3) * 5.2);
        if (t >= 27) { luna.group.rotation.y = yawPR + Math.PI; Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- PAK BLOK ----
    blok.resetPose(); blok.group.position.set(0.2, 0.25, -3.3); idle(blok, t, 3.1); { const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (t >= 9.35 && t < 11.2) { const k = ease.back(seg(t, 9.75, 10.15)); P.armR.rotation.x = -0.5 * k; P.armR.rotation.z = -2.3 * k; P.headP.rotation.x = -0.45 * k; P.headP.rotation.y = -0.3 * k; P.armL.rotation.x = -1.1; }
      else if (t >= 27) { P.armR.rotation.x = -2.4; P.armR.rotation.z = -0.3; expr = 'senang'; } else { P.armL.rotation.x = -1.1; P.armR.rotation.x = -1.1; if (t >= 6 && t < 9.35) expr = 'serius'; }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- TWIN (kembaran hitam) 7.0–9.35: rises out of the ground beside Bima's shadow, waves, sinks/buyar ----
    twin.resetPose(); twin.group.visible = t >= 7.0 && t < 9.35; if (twin.group.visible) { const k = ease.out(seg(t, 7.0, 7.6)); const d = ease.in(seg(t, 9.1, 9.35)); twin.group.position.set(-0.35, -1.55 * (1 - k) - 1.6 * d, 0.55); twin.group.rotation.y = 0.5; const T = twin.parts; T.armR.rotation.x = -2.6; T.armR.rotation.z = -0.3 + Math.sin(t * 9) * 0.35; T.headP.rotation.z = Math.sin(t * 3) * 0.1; }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z);
      if (t < 3) { const b = bimaRoad(t); kwek.group.position.set(b.x - 0.95 + (t > 1.6 ? -0.1 * ease.out(seg(t, 1.6, 1.9)) : 0), 0, 6.25); kwek.group.rotation.y = -Math.PI / 2; if (t < 1.65) kwekRun(kwek, t, 1, 5); else { kwekIdle(kwek, t, 0.4); K.headP.rotation.y = 1.1 * ease.out(seg(t, 1.8, 2.1)); led = t > 1.9 ? 'q' : 'normal'; } } // chases Bima, stops, looks back at the shadows too
      else if (t < 11.0) { kwek.group.rotation.y = -0.6; kwekIdle(kwek, t, 0.4); led = t >= 7.0 && t < 9.3 ? 'panic' : (t >= 9.3 && t < 11 ? 'sus' : 'normal'); if (t >= 7.0 && t < 9.3) { K.wingL.rotation.z = -1.4; K.wingR.rotation.z = 1.4; } }
      else if (t < 14.0) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); }
      else if (t < 14.4) { const k = seg(t, 14.0, 14.4); kwek.group.position.y = 0.42 * k + 0.3 * Math.sin(k * Math.PI); kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } // hops onto the platform
      else if (t < 15.0) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.8, 3.2); }
      else if (t < 17.3) { kwek.group.rotation.y = smoothAngle('kw', yawPR, 0.15); kwekIdle(kwek, t, 0.4); led = 'happy'; if (t > 15.6) { K.wingL.rotation.z = -0.9 + Math.sin(t * 4) * 0.3; K.headP.rotation.y = Math.sin(t * 2) * 0.4; } } // poses under the lamp, admires its shadow
      else if (t < 19.3) { kwek.group.rotation.y = smoothAngle('kw', yawPR, 0.15); kwekIdle(kwek, t, 0.4); led = 'q'; K.headP.rotation.x = 0.5; K.headP.rotation.y = Math.sin(t * 5) * 0.5; } // where did it go?
      else if (t < 21.3) { // stomping its own shadow (left) — hop on 19.9 / 20.3 / 20.7, each hop lands a bit further left, shadow runs away
        const hops = [19.9, 20.3, 20.7]; let y = 0; let off = 0; hops.forEach((h, i) => { const k = seg(t, h, h + 0.3); y += 0.28 * Math.sin(k * Math.PI); off += 0.18 * ease.out(k); }); const f = V(Math.sin(yawPR + Math.PI / 2), 0, Math.cos(yawPR + Math.PI / 2)); kwek.group.position.add(f.multiplyScalar(-off)); kwek.group.position.y += y; kwek.group.rotation.y = smoothAngle('kw', yawPR + Math.PI / 2, 0.3); K.bodyG.rotation.x = -0.25; K.wingL.rotation.z = -1.2; K.wingR.rotation.z = 1.2; K.footL.position.z = 0.14; K.footR.position.z = 0.14; led = t < 20.8 ? 'panic' : 'dizzy'; K.headP.rotation.x = 0.5;
      } else if (t < 27) { kwek.group.rotation.y = smoothAngle('kw', yawPR, 0.1); kwekIdle(kwek, t, 0.4); led = t < 24 ? 'dizzy' : 'normal'; }
      else { // OUTRO: faces the board, spreads wings slowly → giant duck shadow (lamp A behind the camera side, in front of Kwek)
        kwek.group.rotation.y = smoothAngle('kw', yawPR + Math.PI, 0.15); kwekIdle(kwek, t, 0.4); const k = ease.io(seg(t, 27.6, 28.4)); K.wingL.rotation.z = -2.4 * k; K.wingR.rotation.z = 2.4 * k; K.wingL.rotation.x = -0.4 * k; K.wingR.rotation.x = -0.4 * k; K.headP.rotation.y = 0.6 * k; K.headP.rotation.x = -0.3 * k; led = t < 27.6 ? 'normal' : (t < 28.4 ? 'sus' : 'happy'); kwek.group.position.add(V(Math.sin(yawPR), 0, Math.cos(yawPR)).multiplyScalar(-0.15)); }
      kwek.setLed(led); if (t >= 14.4 && t < 17.3 && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- hologram ----
    holo.visible = t >= 21.6 && t < 27.0; if (holo.visible) { const k = ease.back(seg(t, 21.6, 22.3)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holo.rotation.y = yawPR; holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 26.6) holo.scale.multiplyScalar(1 - seg(t, 26.6, 27.0)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['SIAPA YANG', 'NGIKUTIN BIMA?!'], t, -0.4, { size: 90, y: 165 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27) OV.drawEpisodeTag(ctx, 'EP 2 · Bayangan Bima Ikut Terus', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 26.0 && t < 27.3) OV.drawSticker(ctx, 'CAHAYA', t, 26.0, { x: 360, y: 400, size: 108, rot: -0.07, hold: 1.3 });
    if (t >= 15.0 && t < 17.6) { OV.drawSmall(ctx, 'KOTAK A: lampu NYALA', t, 15.0, { x: 40, y: 190, size: 30, fill: '#ffe15a' }); OV.drawSmall(ctx, 'KOTAK B: gelap total', t, 15.2, { x: 40, y: 232, size: 30, fill: '#8fc2ff' }); if (t >= 17.3) OV.drawSmall(ctx, 'lampu MATI → ?', t, 17.3, { x: 40, y: 274, size: 30, fill: '#ff8a1f' }); }
    if (t >= 19.3 && t < 21.3) OV.drawSmall(ctx, 'lampu dari KANAN → bayangan ke KIRI', t, 19.3, { x: 40, y: 190, size: 28, fill: '#ffe15a' });
    if (t >= 27.3) { OV.drawSmall(ctx, 'Coba di rumah: senter + tangan di tembok', t, 27.3, { x: 40, y: 955, size: 28 }); OV.drawSmall(ctx, 'Episode berikutnya: Petir Dulu, Guntur Belakangan!', t, 28.3, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
