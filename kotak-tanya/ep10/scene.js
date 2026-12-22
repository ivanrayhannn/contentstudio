// KOTAK TANYA — Episode 10 "Roti Pak Blok Mengembang Sendiri" (FINALE) — deterministic render(t). Warung Pak Blok: adonan "hidup", roti berkaki, botol A/B + balon, ragi → GAS; MESIN TANYA emas raksasa bangkit di belakang warung.
import * as THREE from '/node_modules/three/build/three.module.js';
import { createHuman, createKwek, idle, walk, blinkOn, kwekRun, kwekIdle, ease, seg, lerp, clamp01, box, plastic } from '/lib/avatar.js';
import { buildWorld, book, logoStage, makeTextTexture, bowl } from '/lib/world.js';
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

const GOLD = 0xffc62b;
function gasDiagramTexture() { // hologram: RAGI (makhluk blok kecil) makan GULA → gelembung GAS → balon & adonan mengembang
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // sugar cubes
  x.fillStyle = '#ffffff'; [[70, 300], [120, 330], [90, 380]].forEach(([px, py]) => { x.fillRect(px, py, 44, 44); x.strokeStyle = '#cfd8e3'; x.lineWidth = 4; x.strokeRect(px, py, 44, 44); });
  x.fillStyle = '#ffffff'; x.font = 'bold 30px Baloo2'; x.fillText('GULA', 110, 470);
  // yeast creatures (tan blocks with eyes)
  [[230, 300, 0], [300, 350, 1], [240, 400, 2]].forEach(([px, py, i]) => { x.fillStyle = '#e8c48a'; x.fillRect(px, py, 56, 48); x.fillStyle = '#101828'; x.fillRect(px + 12, py + 14, 9, 9); x.fillRect(px + 34, py + 14, 9, 9); x.fillStyle = '#ff6b6b'; x.fillRect(px + 20, py + 32, 16, 6); });
  x.fillStyle = '#ffffff'; x.font = 'bold 30px Baloo2'; x.fillText('RAGI', 280, 470);
  // bubbles rising
  x.strokeStyle = '#8fd6ff'; x.lineWidth = 6; [[400, 330, 14], [430, 280, 18], [470, 230, 22], [520, 190, 26]].forEach(([px, py, r]) => { x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.stroke(); });
  x.fillStyle = '#8fd6ff'; x.font = 'bold 30px Baloo2'; x.fillText('gelembung', 460, 470);
  // balloon + dough
  x.fillStyle = '#5aa9ff'; x.beginPath(); x.ellipse(640, 240, 70, 85, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#ffffff'; x.fillRect(630, 325, 20, 40);
  x.fillStyle = '#f6e7c1'; x.beginPath(); x.ellipse(640, 420, 80, 45, 0, Math.PI, 0); x.fill(); x.fillStyle = '#5ad6ff'; x.fillRect(555, 420, 170, 20);
  x.fillStyle = '#ffffff'; x.font = 'bold 28px Baloo2'; x.fillText('MENGEMBANG', 640, 480);
  // arrows
  x.strokeStyle = '#ffb703'; x.lineWidth = 10; [[150, 350, 215, 350], [370, 350, 400, 330], [560, 230, 590, 230]].forEach(([a, b, c2, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d); x.stroke(); });
  x.fillStyle = '#ffffff'; x.font = 'bold 36px Baloo2'; x.fillText('RAGI makan GULA → keluar GAS', S / 2, 560);
  x.fillStyle = '#4df0ff'; x.font = 'bold 150px Baloo2'; x.fillText('GAS', S / 2, 700);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function labelPlane(text, w = 0.3, h = 0.12, opts = {}) { const tex = makeTextTexture(text, { font: 'bold 110px Baloo2', fg: '#1b1b1b', bg: '#fff1d6', w: 512, h: 200, ...opts }); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); return m; }
function bottle(balloonColor) { // glass bottle with sugar water + neck; balloon on top (scale animated)
  const g = new THREE.Group(); const glass = plastic(0xcfeeff, { transparent: true, opacity: 0.45, roughness: 0.1 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 12), glass); body.position.y = 0.18; g.add(body);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.22, 12), plastic(0xf2d9a6, { transparent: true, opacity: 0.9 })); liquid.position.y = 0.12; g.add(liquid); g.userData.liquid = liquid;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 12), glass); neck.position.y = 0.42; g.add(neck);
  const bal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), plastic(balloonColor, { roughness: 0.35 })); bal.position.y = 0.48 + 0.16; bal.visible = false; g.add(bal); g.userData.balloon = bal;
  const bub = []; for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), plastic(0xffffff)); b.visible = false; g.add(b); bub.push(b); } g.userData.bubbles = bub;
  return g;
}
function bread() { // gag: loaf with legs and eyes, faces +x
  const g = new THREE.Group(); const loaf = box(0.8, 0.45, 0.5, plastic(0xc98a4b)); loaf.position.y = 0.55; g.add(loaf); const top = box(0.82, 0.12, 0.52, plastic(0xe0a866)); top.position.y = 0.8; g.add(top);
  [[-0.1, 0.08], [0.1, -0.08]].forEach(([dz]) => {}); const eyeW = (dz) => { const e = box(0.04, 0.1, 0.1, plastic(0xffffff)); e.position.set(0.41, 0.62, dz); g.add(e); const p = box(0.02, 0.05, 0.05, plastic(0x101828)); p.position.set(0.43, 0.62, dz); g.add(p); }; eyeW(-0.12); eyeW(0.12);
  const mouth = box(0.03, 0.05, 0.18, plastic(0x7a3b1e)); mouth.position.set(0.41, 0.45, 0); g.add(mouth);
  const legL = new THREE.Group(), legR = new THREE.Group(); [legL, legR].forEach((l, i) => { l.position.set(0.15, 0.33, i ? 0.15 : -0.15); const s = box(0.1, 0.33, 0.1, plastic(0x7a3b1e)); s.position.y = -0.165; l.add(s); const f = box(0.2, 0.06, 0.12, plastic(0x3a86ff)); f.position.set(0.05, -0.33, 0); l.add(f); g.add(l); });
  g.userData = { legL, legR }; return g;
}
function mesinTanya() { // giant gold MESIN TANYA: body, pipes, two team slots on the front (+z face), rotating ? cube on top
  const g = new THREE.Group(); const gold = plastic(GOLD, { emissive: 0xffb300, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.4 }); const dark = plastic(0x2a1f10);
  const body = box(7, 7.0, 3.4, gold); body.position.y = 3.5; body.castShadow = true; g.add(body);
  const band = box(7.2, 0.4, 3.6, plastic(0x7a4e2a)); band.position.y = 5.4; g.add(band);
  [[-2.8, 1], [2.8, 1]].forEach(([px]) => { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.6, 10), gold); pipe.position.set(px, 8.2, -0.6); g.add(pipe); const cap = box(1.1, 0.3, 1.1, plastic(0x7a4e2a)); cap.position.set(px, 9.55, -0.6); g.add(cap); });
  const topCube = box(2.6, 2.6, 2.6, gold); topCube.position.y = 8.3; g.add(topCube); g.userData.topCube = topCube;
  const q = labelPlane('?', 1.7, 1.7, { bg: '#1b1b1b', fg: '#ffc62b', font: 'bold 210px Baloo2', w: 256, h: 256 }); q.position.set(0, 0, 1.31); topCube.add(q);
  g.userData.slots = [-1.8, 1.8].map((px) => { const frame = box(2.2, 2.2, 0.3, dark); frame.position.set(px, 4.3, 1.75); g.add(frame); const glow = box(1.7, 1.7, 0.1, new THREE.MeshBasicMaterial({ color: 0x4df0ff })); glow.position.set(px, 4.3, 1.92); glow.visible = false; g.add(glow); return { frame, glow, x: px }; });
  const sign = labelPlane('MESIN TANYA', 6.4, 1.4, { bg: '#1b1b1b', fg: '#ffc62b', font: 'bold 170px Baloo2', w: 1024, h: 220 }); sign.position.set(0, 6.3, 1.72); g.add(sign);
  g.userData.lamp = box(0.5, 0.5, 0.5, new THREE.MeshBasicMaterial({ color: 0xff3b3b })); g.userData.lamp.position.set(0, 9.9, 0); g.add(g.userData.lamp);
  return g;
}

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene); W.hemi.intensity = 0.55;
  scene.children.forEach((o) => { if (Math.abs(o.position.x - 3.2) < 0.01 && Math.abs(o.position.z - 0.9) < 0.01) { o.position.x = 4.4; o.position.z = 2.4; } }); // flower pot moved off the bread's escape route
  const lamp = new THREE.PointLight(0xffe2b0, 0.8, 6, 1.5); lamp.position.set(0, 2.4, -2.2); scene.add(lamp);
  // dough basin on the counter (counter top y ≈ 1.23, z −2.6)
  const basin = bowl(); basin.scale.setScalar(1.5); basin.position.set(-0.2, 1.23, -2.6); scene.add(basin); basin.userData.puddle.visible = false; basin.userData.drip.visible = false;
  const dough = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.3, 14), plastic(0xf6e7c1, { roughness: 0.9 })); dough.position.set(-0.2, 1.3, -2.6); scene.add(dough);
  const lid = box(0.78, 0.05, 0.78, plastic(0xdfe6ee)); lid.position.set(-0.2, 1.55, -2.6); scene.add(lid);
  // yeast jar
  const jar = new THREE.Group(); const jb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12), plastic(0xfff1d6)); jb.position.y = 0.11; jar.add(jb); const jl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 12), plastic(0xd9472e)); jl.position.y = 0.24; jar.add(jl); const jlab = labelPlane('RAGI', 0.2, 0.09); jlab.position.set(0, 0.11, 0.112); jar.add(jlab); jar.visible = false; scene.add(jar);
  // bottles on the test table (top y 0.74)
  const botA = bottle(0xff6b6b), botB = bottle(0x5aa9ff); botA.position.set(1.4, 0.74, -0.5); botB.position.set(2.0, 0.74, -0.5); botA.visible = botB.visible = false; scene.add(botA, botB);
  const labA = labelPlane('A', 0.16, 0.16, { w: 256, h: 256, font: 'bold 190px Baloo2' }), labB = labelPlane('B', 0.16, 0.16, { w: 256, h: 256, font: 'bold 190px Baloo2' }); labA.position.set(1.4, 0.86, -0.36); labB.position.set(2.0, 0.86, -0.36); labA.visible = labB.visible = false; scene.add(labA, labB);
  const yeastBits = []; for (let i = 0; i < 8; i++) { const b = box(0.03, 0.03, 0.03, plastic(0xe8c48a)); b.visible = false; scene.add(b); yeastBits.push(b); }
  const roti = bread(); roti.visible = false; scene.add(roti);
  const mesin = mesinTanya(); mesin.position.set(0, -11, -10.5); scene.add(mesin);
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: gasDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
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
  const P_HOOK = [0.8, 0, -3.3], B_HOOK = [0.6, 0, -1.5], L_HOOK = [-0.9, 0, -1.2], L_TAB = [0.6, 0, -0.75], B_EXP = [2.75, 0, -0.5];
  const K_HOOK = [-0.9, 1.23, -2.5], K_BACK = [-1.55, 1.23, -2.45], K_BENCH = [1.75, 0.47, -1.35];
  const wp = (a, t, extra = {}) => ({ t, x: a[0], z: a[2], y: a[1], ...extra });
  const bimaPath = [wp(B_HOOK, 0), wp(B_HOOK, 11.6), wp([0.5, 0, 0.5], 12.1), wp([2.9, 0, 0.6], 12.6), wp(B_EXP, 12.9), wp(B_EXP, 99)];
  const lunaPath = [wp(L_HOOK, 0), wp(L_HOOK, 11.5), wp(L_TAB, 12.4), wp(L_TAB, 99)];
  const kwekPath = [wp(K_HOOK, 0), wp(K_HOOK, 1.0), wp(K_BACK, 2.4, { ease: 'lin' }), wp(K_BACK, 7.0, { hop: 0.35 }), wp([-2.0, 0, -1.9], 7.3), wp([-1.7, 0, -0.3], 7.7), wp([0.5, 0, 0.6], 8.2), wp([2.2, 0, 0.9], 8.6), wp([3.5, 0, 0.8], 8.95), wp([3.5, 0, 0.8], 12.6), wp([3.6, 0, -1.0], 13.0), wp([2.9, 0, -1.4], 13.35, { hop: 0.4 }), wp(K_BENCH, 13.7), wp(K_BENCH, 99)];
  const blokPath = [wp(P_HOOK, 0), wp(P_HOOK, 99)];
  const rotiPath = [wp([-0.2, 0, -2.0], 7.0), wp([-0.1, 0, -1.0], 7.35), wp([0.8, 0, 0.4], 7.9), wp([2.2, 0, 0.7], 8.4), wp([4.2, 0, 0.5], 8.85)];
  const holoPos = () => V(1.3, 2.3, -1.0);
  const GOLD_SPOT = V(2.75, 2.2, -0.6);

  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK: over Bima's shoulder to the counter: the dough lifts the lid, Kwek backs away along the counter
      const k = ease.io(seg(t, 0.9, 2.3)); pos = mix(V(-0.3, 1.8, -0.9), V(1.2, 2.6, 0.6), k); look = mix(V(-0.2, 1.4, -2.6), V(-0.3, 1.2, -2.6), k); fov = lerp(fovFor(35), fovFor(32), k);
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.2) { // TEBAKAN: medium on Bima; WHIP low to the running bread with Kwek chasing
      const k = ease.io(seg(t, 6.9, 7.2)); const bp = pathAt(rotiPath, Math.max(7.0, t)); const bl = V(bp.x, 0.45, bp.z); pos = mix(V(1.6, 1.35, -0.1), bl.clone().add(V(2.0, 0.35, 1.6)), k); look = mix(V(0.6, 1.15, -1.5), bl, k); fov = lerp(fovFor(40), fovFor(35), k);
    } else if (t < 12.55) { // PETUNJUK: Pak Blok lifts the RAGI jar, sets it on the counter; ZOOM OBJEK frontal on the jar
      const k = ease.io(seg(t, 11.0, 11.4)); pos = mix(V(1.7, 1.55, -1.3), V(1.4, 1.42, -1.1), k); look = mix(V(0.8, 1.35, -3.3), V(1.4, 1.36, -2.6), k); fov = lerp(fovFor(45), fovFor(85), k);
    } else if (t < 14.0) { const k = ease.out(seg(t, 12.55, 14.0)); pos = mix(V(1.45, 1.45, 1.05), V(1.42, 1.43, 1.0), k); look = V(0.6, 1.3, -0.75); fov = fovFor(55); }
    else if (t < 18.3) { // EKSPERIMEN: front of the table, bottles centre, Kwek on the bench behind, Luna left, Bima right
      const k = seg(t, 14.0, 18.3); pos = mix(V(1.6, 1.55, 1.9), V(1.65, 1.45, 1.6), k); look = V(1.75, 0.85, -0.5); fov = fovFor(35);
    } else if (t < 20.0) { const k = ease.out(seg(t, 18.3, 20.0)); pos = mix(V(2.2, 1.2, 0.9), V(2.15, 1.15, 0.8), k); look = V(2.0, 0.95, -0.7); fov = fovFor(55); } // Kwek's ear to bottle B
    else if (t < 21.85) { const k = ease.out(seg(t, 20.0, 21.85)); pos = mix(V(1.2, 1.3, 1.1), V(1.3, 1.25, 1.0), k); look = V(2.0, 0.95, -0.5); fov = fovFor(40); } // balloon B
    else if (t < 23.8) { const k = ease.out(seg(t, 21.85, 23.8)); pos = mix(V(1.54, 1.45, 1.46), V(1.5, 1.55, 1.6), k); look = mix(V(0.6, 1.3, -0.75), V(0.6, 1.6, -0.75), k); fov = fovFor(42); }
    else if (t < 26.3) { const k = ease.io(seg(t, 23.8, 24.4)); const hp = holoPos(); pos = mix(V(1.5, 1.55, 1.6), hp.clone().add(V(0, 0, 2.1)), k); look = mix(V(0.6, 1.6, -0.75), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k); }
    else if (t < 27.4) { const k = ease.out(seg(t, 26.3, 27.3)); const mid = V(1.6, 1.5, -0.7); pos = mix(mid.clone().add(V(0, 0.1, 2.9)), mid.clone().add(V(0, 0.1, 2.7)), k); look = mid; fov = fovFor(35); }
    else { // FINALE: pull back and up — the giant gold MESIN TANYA rises behind the warung; the gold block flies into a slot
      const k = ease.io(seg(t, 27.4, 29.0)); pos = mix(V(1.6, 1.6, 2.0), V(3.0, 5.5, 8.5), k); look = mix(V(1.0, 1.4, -1.0), V(0.0, 5.0, -9.5), k); fov = lerp(fovFor(35), fovFor(30), k);
    }
    if (!(t >= 3 && t < 6) && !(t >= 24.4 && t < 26.3)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }

  function update(t) {
    W.update(t); const c = cameraAt(t);
    W.setSunAt(V(-0.45, 0.8, -0.4), t >= 3 && t < 6 ? V(0, -300, 0) : c.look);
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    // dough rises in the hook (and stays risen)
    const rise = t < 3 ? ease.io(seg(t, 0.2, 2.6)) : 1; const wob = t < 3 ? Math.sin(t * 9) * 0.02 : 0; dough.scale.set(1 + 0.2 * rise, 1.0 + 1.1 * rise + wob, 1 + 0.2 * rise); dough.position.y = 1.3 + dough.scale.y * 0.15 - 0.075;
    lid.position.y = 1.3 + dough.scale.y * 0.3 + 0.03; lid.position.x = -0.2 - 0.12 * rise; lid.rotation.z = 0.5 * rise + (t < 3 ? Math.sin(t * 11) * 0.04 * rise : 0); lid.rotation.x = 0.1 * rise;
    // gold block easter egg 14–15 (top-right of the experiment frame), then flies to the machine 27.8–28.6
    const fly = ease.io(seg(t, 27.8, 28.6)); W.gold.visible = (t >= 14.0 && t < 15.0) || t >= 27.75; W.gold.scale.setScalar(t >= 27.75 ? 0.5 + 1.5 * fly : 0.5); W.gold.rotation.y = t * 1.5;
    const slotWorld = V(-1.8, 4.3, -8.55); W.gold.position.copy(GOLD_SPOT).lerp(slotWorld, fly); W.gold.position.y += Math.sin(fly * Math.PI) * 2.5;
    // MESIN TANYA rises 27.4–28.5
    const up = ease.out(seg(t, 27.4, 28.5)); mesin.position.y = lerp(-11, 0, up); mesin.position.x = (up > 0 && up < 1) ? Math.sin(t * 60) * 0.03 : 0; mesin.userData.topCube.rotation.y = t * 0.6;
    mesin.userData.slots[0].glow.visible = t >= 28.6; mesin.userData.slots[1].glow.visible = false; mesin.userData.lamp.material.color.setHex(t >= 28.6 && Math.floor(t * 4) % 2 === 0 ? 0xff3b3b : 0x5a1010);
    // jar
    jar.visible = t >= 9.55 && t < 27.4;
    // gag bread 7.0–8.85
    roti.visible = t >= 7.0 && t < 8.85; if (roti.visible) { const p = pathAt(rotiPath, t); roti.position.set(p.x, 0, p.z); roti.rotation.y = Math.atan2(p.dx, p.dz) - Math.PI / 2; const sc = ease.back(seg(t, 7.0, 7.2)) * (1 - ease.in(seg(t, 8.6, 8.85))); roti.scale.setScalar(Math.max(0.001, sc)); const sw = Math.sin(t * 22); roti.userData.legL.rotation.z = 0.9 * sw; roti.userData.legR.rotation.z = -0.9 * sw; roti.position.y = Math.abs(Math.sin(t * 22)) * 0.06; roti.rotation.z = 0.08 * sw; }
    // bottles pop at 14.1 / 15.6; yeast sprinkle 16.6–17.1; balloons pop 17.6/17.75; B inflates 18.0–23.5; bubbles in B 18.0–27
    const pa = ease.back(seg(t, 14.1, 14.4)), pb = ease.back(seg(t, 15.6, 15.9)); botA.visible = t >= 14.1; botB.visible = t >= 15.6; botA.scale.setScalar(Math.max(0.001, pa)); botB.scale.setScalar(Math.max(0.001, pb)); labA.visible = botA.visible; labB.visible = botB.visible; labA.scale.setScalar(Math.max(0.001, pa)); labB.scale.setScalar(Math.max(0.001, pb));
    botB.userData.liquid.material.color.setHex(t >= 16.9 ? 0xe6c58c : 0xf2d9a6);
    yeastBits.forEach((b, i) => { const on = t >= 16.6 && t < 17.15; b.visible = on; if (on) { const ph = ((t - 16.6) * 2.2 + i * 0.12) % 1; b.position.set(2.0 + Math.sin(i * 2.3) * 0.05, lerp(1.45, 1.2, ph), -0.5 + Math.cos(i * 1.9) * 0.05); } });
    const balA = botA.userData.balloon, balB = botB.userData.balloon; balA.visible = t >= 17.6; balB.visible = t >= 17.75;
    { const ka = ease.back(seg(t, 17.6, 17.9)); balA.scale.set(0.5 * ka, 0.35 * ka, 0.5 * ka); balA.position.y = 0.48 + 0.06; balA.rotation.z = 0.9; // limp
      const kb = ease.back(seg(t, 17.75, 18.05)); const grow = 0.45 + 1.15 * ease.io(seg(t, 18.0, 23.5)); const breathe = 1 + 0.02 * Math.sin(t * 6); balB.scale.setScalar(kb * grow * breathe); balB.position.y = 0.48 + 0.16 * grow * kb; }
    botB.userData.bubbles.forEach((b, i) => { const on = t >= 18.0 && t < 27.4; b.visible = on; if (on) { const ph = (t * 0.9 + i * 0.17) % 1; b.position.set(Math.sin(i * 2.1) * 0.06, 0.03 + ph * 0.2, Math.cos(i * 1.7) * 0.06); b.scale.setScalar(0.6 + ph); } });

    // ---- PAK BLOK ----
    blok.resetPose(); { const p = pathAt(blokPath, t); blok.group.position.set(p.x, p.y, p.z); const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum'; idle(blok, t, 3.1);
      blok.group.rotation.y = -0.3;
      if (t < 3) { expr = t < 0.4 ? 'senyum' : 'kaget'; const k = ease.back(seg(t, 0.45, 0.75)); P.armL.rotation.x = -1.9 * k; P.armR.rotation.x = -1.9 * k; P.armL.rotation.z = 0.5 * k; P.armR.rotation.z = -0.5 * k; P.torsoG.rotation.x = -0.12 * k; if (t >= 1.6) P.headP.rotation.x = 0.25 * ease.io(seg(t, 1.6, 1.9)); } // hands up, then peers at the lid
      else if (t < 9.2) { expr = t >= 7.0 && t < 8.85 ? 'kaget' : 'senyum'; if (t >= 7.0 && t < 8.85) P.headP.rotation.y = -0.6; }
      else if (t < 12.55) { expr = 'serius'; const lift = ease.back(seg(t, 9.55, 9.85)) * (1 - ease.io(seg(t, 10.3, 10.55))); P.armL.rotation.x = -2.1 * lift; P.armL.rotation.z = 0.3 * lift; // lifts the jar on "RAGI"
        const set = ease.io(seg(t, 10.3, 10.55)); P.armL.rotation.x = lerp(P.armL.rotation.x, -1.0, set); if (t >= 10.55) { P.armL.rotation.x = -1.0 * (1 - ease.io(seg(t, 10.8, 11.1))); } if (t >= 11.3) { expr = 'senang'; P.headP.rotation.z = 0.15; } }
      else if (t < 27.4) { expr = t >= 20.0 && t < 21.85 ? 'kaget' : 'senyum'; if (t >= 26.3) expr = 'senang'; }
      else { blok.group.rotation.y = lerp(-0.3, Math.PI, ease.io(seg(t, 27.4, 27.9))); expr = 'serius'; const k = ease.back(seg(t, 27.9, 28.3)); P.armR.rotation.x = -2.2 * k; P.armR.rotation.z = -0.4 * k; if (t >= 29.2) { blok.group.rotation.y = lerp(Math.PI, 0.3, ease.io(seg(t, 29.2, 29.6))); expr = 'senang'; } } // turns to the machine, points up at the empty slot, turns back smiling
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
      // jar follows his right hand while lifted (9.55–10.55), then sits on the counter
      if (jar.visible) { if (t < 10.55) { const hp = new THREE.Vector3(); P.handL.getWorldPosition(hp); jar.position.copy(hp).add(V(0, 0.02, 0.1)); jar.rotation.y = -0.3; } else { jar.position.set(1.4, 1.23, -2.6); jar.rotation.y = 0; } }
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, p.y, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum'; Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25; bk.visible = true;
      if (t < 3) { luna.group.rotation.y = 2.6; expr = t < 0.6 ? 'senyum' : 'kaget'; Lp.headP.rotation.y = 0.3; if (t >= 1.4) { const k = ease.back(seg(t, 1.4, 1.7)); Lp.torsoG.rotation.x = -0.1 * k; Lp.armR.rotation.x = -0.5 * k; } }
      else if (t < 11.5) { luna.group.rotation.y = 1.3; expr = t >= 7.0 && t < 8.85 ? 'kaget' : 'serius'; if (t >= 8.0 && t < 8.7) Lp.headP.rotation.y = Math.sin((t - 8.0) * 14) * 0.18; if (t >= 9.6) Lp.headP.rotation.y = -0.4; }
      else if (t < 14.0) { if (!p.moving) { luna.group.rotation.y = 0.4; const g = seg(t, 12.35, 12.55) * (1 - seg(t, 12.55, 12.75)); Lp.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 12.6, 12.9)); Lp.armR.rotation.x = -1.3 * k; Lp.armR.rotation.z = -0.9 * k; Lp.torsoG.rotation.x = 0.08 * k; expr = 'senang'; } } // "Coba": points to the table
      else if (t < 18.3) { luna.group.rotation.y = 0.4; expr = 'senyum'; const a = ease.back(seg(t, 14.05, 14.3)) * (1 - ease.io(seg(t, 15.3, 15.5))); const b = ease.back(seg(t, 15.55, 15.8)) * (1 - ease.io(seg(t, 16.4, 16.55))); Lp.armR.rotation.x = -1.2 * (a + b); Lp.armR.rotation.z = -0.9 * a - 1.15 * b; Lp.headP.rotation.y = -0.4 * a - 0.6 * b; // Botol A / Botol B
        const sp = ease.io(seg(t, 16.55, 16.75)) * (1 - ease.io(seg(t, 17.15, 17.35))); Lp.armR.rotation.x = lerp(Lp.armR.rotation.x, -1.5, sp); Lp.armR.rotation.z = lerp(Lp.armR.rotation.z, -1.2, sp); Lp.handR.rotation.z = Math.sin(t * 30) * 0.3 * sp; Lp.headP.rotation.y = lerp(Lp.headP.rotation.y, -0.7, sp); // sprinkles RAGI over B
        const bl = ease.back(seg(t, 17.55, 17.85)); Lp.armR.rotation.x = lerp(Lp.armR.rotation.x, -1.4, bl); Lp.armR.rotation.z = lerp(Lp.armR.rotation.z, -0.6, bl); if (bl > 0.5) expr = 'senang'; } // "BALON"
      else if (t < 20.0) { luna.group.rotation.y = 0.4; expr = 'serius'; Lp.headP.rotation.y = -0.6; Lp.headP.rotation.z = 0.15 * ease.io(seg(t, 18.6, 18.9)); const k = ease.back(seg(t, 18.9, 19.2)); Lp.armR.rotation.x = -1.2 * k; Lp.armR.rotation.z = -1.0 * k; } // "MAKAN": points at bottle B
      else if (t < 21.85) { luna.group.rotation.y = 0.4; expr = 'kaget'; Lp.headP.rotation.y = -0.5; }
      else { luna.group.rotation.y = 0.4; const k = ease.back(seg(t, 21.85, 22.35)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 24.3 && t < 24.9) { Lp.armR.rotation.x = -1.7; Lp.armR.rotation.z = -0.3 + 0.3 * Math.sin((t - 24.3) * 10); } // "GAS": hand pops up
        if (t >= 26.3) { luna.group.rotation.y = 0.2; Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 26.3, 26.6)); Lp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.3, 26.6)); Lp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.3, 26.6)); bk.userData.open(1); }
        if (t >= 27.4) { luna.group.rotation.y = lerp(0.2, Math.PI, ease.io(seg(t, 27.6, 28.1))); Lp.headP.rotation.x = -0.35 * ease.io(seg(t, 27.9, 28.3)); Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = 'kaget'; } } // turns to look up at the machine
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- BIMA ----
    bima.resetPose(); { const Bp = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, p.y, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      if (t < 3) { bima.group.rotation.y = 3.5; expr = t < 0.5 ? 'senyum' : 'kaget'; if (t >= 0.7) { const k = ease.back(seg(t, 0.7, 1.0)); Bp.armR.rotation.x = -1.5 * k; Bp.armR.rotation.z = -0.3 * k; Bp.torsoG.rotation.x = -0.1 * k; Bp.armL.rotation.x = -0.4; Bp.armL.rotation.z = 0.4; } if (t >= 1.8) { Bp.torsoG.rotation.x = -0.2; Bp.headP.rotation.x = -0.1; } } // "HIDUP": points at the basin, leans back
      else if (t < 9.2) { bima.group.rotation.y = 0.7; expr = 'senang'; const k = ease.back(seg(t, 6.5, 6.8)); Bp.armR.rotation.x = -1.2 * k; Bp.armR.rotation.z = -0.7 * k; Bp.headP.rotation.y = -0.5 * k; const k2 = ease.back(seg(t, 7.3, 7.6)); Bp.armL.rotation.x = -1.0 * k2; Bp.armL.rotation.z = 0.5 * k2; Bp.legL.rotation.x = 0.6 * Math.sin(t * 12) * k2 * (t < 8.6 ? 1 : 0); Bp.legR.rotation.x = -0.6 * Math.sin(t * 12) * k2 * (t < 8.6 ? 1 : 0); if (t >= 8.85) expr = 'kaget'; } // "KAKI": points, then wiggles his own legs
      else if (t < 12.5) { if (!p.moving) { bima.group.rotation.y = 2.6; expr = 'serius'; Bp.headP.rotation.y = 0.3; if (t >= 11.0 && t < 11.4) expr = 'kaget'; } }
      else if (t < 18.3) { if (!p.moving) { bima.group.rotation.y = -1.2; Bp.headP.rotation.y = 0.3; expr = t >= 17.75 && t < 18.3 ? 'kaget' : 'senyum'; } }
      else if (t < 20.0) { bima.group.rotation.y = -1.2; Bp.headP.rotation.y = 0.5; Bp.headP.rotation.x = 0.15; expr = 'serius'; }
      else if (t < 21.85) { bima.group.rotation.y = -1.2; expr = 'kaget'; const k = ease.back(seg(t, 20.35, 20.65)); Bp.armL.rotation.x = -1.4 * k; Bp.armL.rotation.z = 0.9 * k; Bp.torsoG.rotation.x = 0.12 * k; Bp.headP.rotation.y = 0.6 * k; if (t >= 21.2) expr = 'senang'; } // "MENGGELEMBUNG": points at balloon B
      else if (t < 27.4) { if (!p.moving) { bima.group.rotation.y = -0.9; expr = t < 26.0 ? 'serius' : 'senang'; if (t >= 26.3) { Bp.armR.rotation.x = -1.6 * ease.back(seg(t, 26.3, 26.6)); Bp.armR.rotation.z = -0.5 * ease.back(seg(t, 26.3, 26.6)); } } }
      else { bima.group.rotation.y = lerp(-0.9, Math.PI, ease.io(seg(t, 27.5, 28.0))); expr = 'kaget'; Bp.headP.rotation.x = -0.35 * ease.io(seg(t, 27.9, 28.3)); if (t >= 28.6) { const k = ease.back(seg(t, 28.6, 28.9)); Bp.armL.rotation.x = -2.3 * k; Bp.armR.rotation.x = -2.3 * k; expr = 'senang'; } }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z); kwek.group.rotation.z = 0; kwek.group.rotation.x = 0;
      if (t < 7.0) { kwek.group.rotation.y = Math.PI / 2; // faces the basin (+x) on the counter
        if (t < 1.0) { kwekIdle(kwek, t, 0.4); led = t < 0.5 ? 'normal' : 'q'; K.headP.rotation.x = 0.2 * ease.io(seg(t, 0.3, 0.6)); }
        else if (t < 2.4) { const st = Math.sin(t * 14); K.footL.rotation.x = 0.5 * st; K.footR.rotation.x = -0.5 * st; kwek.group.position.y += Math.abs(st) * 0.015; K.bodyG.rotation.x = -0.15; K.headP.rotation.x = -0.1; led = t < 1.7 ? 'q' : 'panic'; } // backs away slowly, leaning back
        else { kwekIdle(kwek, t, 0.4); led = t < 3 ? 'panic' : 'normal'; if (t >= 6.2) { led = 'q'; K.headP.rotation.y = 0.6 * ease.io(seg(t, 6.5, 6.8)); } } }
      else if (t < 12.6) { if (p.hop) { kwek.group.rotation.y = smoothAngle('kw', -0.7, 0.4); K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; led = 'happy'; } else if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.9, 3.6); led = 'happy'; } else { kwek.group.rotation.y = smoothAngle('kw', t < 9.2 ? Math.PI / 2 : -2.2, 0.3); kwekIdle(kwek, t, 0.4); led = t < 9.4 ? 'q' : 'normal'; if (t >= 8.85 && t < 9.4) { K.headP.rotation.z = 0.3; K.headP.rotation.y = 0.5 * Math.sin((t - 8.85) * 12); } } }
      else if (t < 13.75) { if (p.hop) { kwek.group.rotation.y = smoothAngle('kw', 0, 0.4); K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } else if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 0.9, 3.4); } led = 'happy'; }
      else { kwek.group.rotation.y = smoothAngle('kw', 0, 0.3); kwekIdle(kwek, t, 0.4); led = 'normal';
        if (t >= 17.75 && t < 18.3) led = 'q';
        if (t >= 18.3 && t < 20.0) { const k = ease.io(seg(t, 18.3, 18.7)) * (1 - ease.io(seg(t, 19.75, 20.0))); K.headP.rotation.z = -0.9 * k; K.headP.rotation.x = 0.2 * k; K.bodyG.rotation.z = -0.25 * k; kwek.group.position.x += 0.1 * k; led = k > 0.5 ? (Math.floor(t * 3) % 2 ? 'q' : 'happy') : 'q'; } // ear to bottle B
        if (t >= 20.0 && t < 21.85) { led = 'happy'; if (t >= 21.3) kwek.group.position.y += 0.06 * Math.abs(Math.sin((t - 21.3) * 12)); }
        if (t >= 26.3) led = 'happy';
        if (t >= 27.4) { kwek.group.rotation.y = smoothAngle('kw', Math.PI, 0.25); K.headP.rotation.x = -0.4 * ease.io(seg(t, 27.9, 28.3)); led = t >= 29.4 ? 'q' : 'normal'; if (t >= 29.4) { const k = ease.back(seg(t, 29.4, 29.6)); K.headP.rotation.z = 0.35 * k; K.wingL.rotation.z = -0.9 * k; K.wingR.rotation.z = 0.9 * k; } } } // looks up at the machine; "kwek?!"
      kwek.setLed(led); if (t >= 6 && t < 27 && led === 'normal' && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- hologram ----
    holo.visible = t >= 22.6 && t < 27.3; if (holo.visible) { const k = ease.back(seg(t, 22.6, 23.3)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 26.9) holo.scale.multiplyScalar(1 - seg(t, 26.9, 27.3)); }
    lamp.intensity = 0.8 + (t >= 7.0 && t < 8.85 ? 0.6 : 0);
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['ADONANNYA', 'HIDUP?!'], t, -0.4, { size: 84, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27.4) OV.drawEpisodeTag(ctx, 'EP 10 · Roti Pak Blok Mengembang Sendiri', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 17.9 && t < 21.85) OV.drawSmall(ctx, 'A: tanpa ragi → balon lemas · B: + ragi → balon mengembang', t, 17.9, { x: 40, y: 190, size: 25, fill: '#8fc2ff' });
    if (t >= 20.6 && t < 21.85) OV.drawSticker(ctx, 'B MENGEMBANG!', t, 20.6, { x: 470, y: 560, size: 46, rot: 0.06, hold: 1.2 });
    if (t >= 26.3 && t < 27.6) OV.drawSticker(ctx, 'GAS', t, 26.3, { x: 360, y: 330, size: 120, rot: -0.07, hold: 1.2 });
    if (t >= 27.6) OV.drawSmall(ctx, 'Coba di rumah: ragi + gula + air hangat, pasang balon', t, 27.6, { x: 40, y: 845, size: 23 });
    if (t >= 29.0) OV.drawSticker(ctx, 'MUSIM 2 SEGERA!', t, 29.0, { x: 360, y: 400, size: 72, rot: -0.05, hold: 1.5 });
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
