// KOTAK TANYA — Episode 3 "Petir Dulu, Guntur Belakangan" — deterministic render(t). Badai di Blokmerta; eksperimen dua balok kayu di jalan desa.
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
// lightning flash profile: hard hit, dip, second hit, decay
const flashAt = (t, t0) => { const d = t - t0; if (d < 0 || d > 0.45) return 0; if (d < 0.07) return 1; if (d < 0.12) return 0.25; if (d < 0.18) return 0.9; return 0.9 * (1 - seg(d, 0.18, 0.45)); };

function soundDiagramTexture() { // hologram: KILAT = cahaya (roket, CEPAT) vs GUNTUR = suara (siput, LAMBAT)
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28); x.lineCap = 'round'; x.lineJoin = 'round'; x.textAlign = 'center';
  // row 1: lightning bolt → long fast arrow → eye
  x.fillStyle = '#ffe15a'; x.beginPath(); x.moveTo(110, 110); x.lineTo(165, 110); x.lineTo(135, 175); x.lineTo(185, 175); x.lineTo(105, 290); x.lineTo(130, 205); x.lineTo(85, 205); x.closePath(); x.fill();
  x.strokeStyle = '#ffe15a'; x.lineWidth = 14; x.beginPath(); x.moveTo(215, 200); x.lineTo(560, 200); x.stroke(); x.beginPath(); x.moveTo(520, 160); x.lineTo(575, 200); x.lineTo(520, 240); x.stroke();
  x.fillStyle = '#ffe15a'; x.font = 'bold 54px Baloo2'; x.fillText('CAHAYA = CEPAT', 390, 130);
  x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(660, 200, 48, 30, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#1a2a44'; x.beginPath(); x.arc(660, 200, 16, 0, Math.PI * 2); x.fill();
  // row 2: sound waves + snail → short slow arrow → ear
  x.strokeStyle = '#ff9f43'; x.lineWidth = 8; for (let r = 30; r <= 90; r += 30) { x.beginPath(); x.arc(110, 430, r, -0.9, 0.9); x.stroke(); }
  x.fillStyle = '#ff9f43'; x.beginPath(); x.arc(300, 445, 46, 0, Math.PI * 2); x.fill(); x.fillStyle = '#c0632b'; x.beginPath(); x.arc(300, 445, 24, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffb36b'; x.fillRect(250, 470, 130, 28); x.fillRect(360, 440, 24, 58); x.strokeStyle = '#ffb36b'; x.lineWidth = 6; x.beginPath(); x.moveTo(372, 440); x.lineTo(392, 412); x.stroke();
  x.strokeStyle = '#ff9f43'; x.lineWidth = 14; x.beginPath(); x.moveTo(420, 470); x.lineTo(540, 470); x.stroke(); x.beginPath(); x.moveTo(505, 435); x.lineTo(555, 470); x.lineTo(505, 505); x.stroke();
  x.fillStyle = '#ff9f43'; x.font = 'bold 54px Baloo2'; x.fillText('SUARA = siput', 470, 380);
  x.fillStyle = '#ffffff'; x.font = 'bold 60px Baloo2'; x.fillText('👂', 660, 490);
  x.fillStyle = '#4df0ff'; x.font = 'bold 128px Baloo2'; x.fillText('LAMBAT', S / 2, 650);
  x.font = 'bold 38px Baloo2'; x.fillStyle = '#ffffff'; x.fillText('lihat dulu  →  dengar belakangan', S / 2, 710);
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function lightningBolt() { // jagged white bolt of boxes, unlit (MeshBasic), fog-free
  const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const pts = [[0, 0], [-0.9, -2.2], [0.5, -2.6], [-0.6, -5.2], [0.9, -5.6], [-0.2, -8.6], [0.4, -9.4]];
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const dx = x1 - x0, dy = y1 - y0; const len = Math.hypot(dx, dy); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, len + 0.3, 0.5), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); b.rotation.z = Math.atan2(dx, -dy) * -1; g.add(b); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.3), m); br.position.set(1.1, -3.6, 0); br.rotation.z = -0.7; g.add(br);
  const glow = new THREE.PointLight(0xdfe8ff, 0, 60); glow.position.set(0, -4, 2); g.add(glow); g.userData = { glow };
  return g;
}
function shyCloud() { // awan kotak pipi merah: peeks over the warung roof, blushes, hides, poofs
  const g = new THREE.Group(); const cm = plastic(0xf4f7ff);
  for (const [x, y, z, w, h, d] of [[0, 0, 0, 2.2, 1.0, 1.2], [-0.9, 0.35, 0, 1.1, 0.9, 1.0], [0.8, 0.45, 0, 1.3, 1.1, 1.0], [0, 0.75, 0, 1.0, 0.8, 0.9]]) { const b = box(w, h, d, cm); b.position.set(x, y, z); g.add(b); }
  const eyeM = plastic(0x1a1a1a); for (const s of [-1, 1]) { const e = box(0.16, 0.26, 0.05, eyeM); e.position.set(s * 0.38, 0.2, 0.62); g.add(e); }
  const cheeks = []; for (const s of [-1, 1]) { const ch = box(0.3, 0.16, 0.05, plastic(0xff6b7a)); ch.position.set(s * 0.72, -0.05, 0.62); g.add(ch); cheeks.push(ch); }
  const mouth = box(0.18, 0.08, 0.05, eyeM); mouth.position.set(0, -0.12, 0.62); g.add(mouth);
  g.userData = { cheeks, mouth }; return g;
}
function woodBlock() { return box(0.16, 0.12, 0.3, plastic(0xc08b55)); }

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene);
  // cast
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group); blok.group.position.set(0.2, 0.25, -3.3);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12);
  // two wooden blocks: Pak Blok's pair, then Luna's pair (same look)
  const blokL = woodBlock(), blokR = woodBlock(); blok.parts.handL.add(blokL); blok.parts.handR.add(blokR); blokL.position.set(0, -0.04, 0.1); blokR.position.set(0, -0.04, 0.1);
  const lunaBL = woodBlock(), lunaBR = woodBlock(); luna.parts.handL.add(lunaBL); luna.parts.handR.add(lunaBR); lunaBL.position.set(0, -0.04, 0.1); lunaBR.position.set(0, -0.04, 0.1);
  // sky props
  const bolt = lightningBolt(); scene.add(bolt); bolt.visible = false;
  const cloud = shyCloud(); scene.add(cloud); cloud.visible = false;
  // sound ring (visible "bunyi" travelling from Luna's blocks to Bima's ear)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, fog: false })); scene.add(ring); ring.visible = false;
  const ring2 = ring.clone(); ring2.material = ring.material.clone(); scene.add(ring2); ring2.visible = false;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0xffe15a, fog: false })); scene.add(star); star.visible = false;
  // hologram
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  holo.add(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })));
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: soundDiagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const logo = logoStage(); scene.add(logo);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };

  // ---- anchors ----
  const YARD_B = V(0.6, 0, 1.4), YARD_K = V(1.4, 0, 1.9), YARD_L = V(-1.5, 0, 1.0);
  const ROAD_B = V(1.5, 0, 5.2), ROAD_K = V(2.3, 0, 6.25), FAR_L = V(-8.0, 0, 5.6), NEAR_L = V(-0.3, 0, 5.5);
  const BOLT1 = V(9, 14, -20), BOLT2 = V(-7, 15, -24);
  const chestOf = (av) => av.group.position.clone().add(V(Math.sin(av.group.rotation.y), 0, Math.cos(av.group.rotation.y)).multiplyScalar(0.42)).add(V(0, 0.5, 0));
  const inArms = (t) => (t >= 1.6 && t < 3) || t >= 28.72;

  // ---- paths ----
  const bimaPath = [{ t: 0, x: YARD_B.x, z: YARD_B.z }, { t: 11.6, x: YARD_B.x, z: YARD_B.z }, { t: 12.8, x: ROAD_B.x, z: ROAD_B.z }, { t: 99, x: ROAD_B.x, z: ROAD_B.z }];
  const lunaPath = [{ t: 0, x: YARD_L.x, z: YARD_L.z }, { t: 12.85, x: YARD_L.x, z: YARD_L.z }, { t: 13.4, x: -2.4, z: 5.4, ease: 'lin' }, { t: 14.6, x: FAR_L.x, z: FAR_L.z, ease: 'lin' }, { t: 17.2, x: FAR_L.x, z: FAR_L.z }, { t: 18.7, x: NEAR_L.x, z: NEAR_L.z, ease: 'lin' }, { t: 99, x: NEAR_L.x, z: NEAR_L.z }];
  const kwekPath = [{ t: 0, x: YARD_K.x, z: YARD_K.z }, { t: 11.7, x: YARD_K.x, z: YARD_K.z }, { t: 12.8, x: ROAD_K.x, z: ROAD_K.z }, { t: 99, x: ROAD_K.x, z: ROAD_K.z }];

  // ---- camera ----
  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK — low wide in the yard, storm sky over the right shoulder of the warung; thunder jolt at 1.55
      const k = ease.out(seg(t, 1.6, 2.6)); pos = mix(V(1.0, 0.75, 4.6), V(0.95, 0.9, 4.0), k); look = mix(V(0.5, 1.6, 0.5), V(0.6, 1.3, 1.2), k); fov = lerp(fovFor(28), fovFor(32), k);
      const j = Math.exp(-(t - 1.55) * 7) * (t >= 1.55 ? 1 : 0); pos.x += Math.sin(t * 80) * 0.05 * j; pos.y += Math.sin(t * 95 + 1) * 0.04 * j;
    } else if (t < 6) { const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50); }
    else if (t < 9.35) { // TEBAKAN — medium on Bima, WHIP TILT up to the shy cloud over the roof on "MALU" (6.9)
      const k = ease.io(seg(t, 6.85, 7.2)); pos = mix(V(0.9, 1.3, 4.2), V(0.9, 1.1, 4.4), k); look = mix(V(0.6, 1.15, 1.4), V(0.0, 4.9, -1.5), k); fov = lerp(fovFor(40), fovFor(45), k);
    } else if (t < 11.3) { // PAK BLOK — OTS from behind Bima; ZOOM OBJEK onto the two wooden blocks (10.3–11.0)
      const k = ease.io(seg(t, 10.3, 11.0)); pos = mix(V(1.1, 1.45, 0.6), V(0.9, 1.35, -0.6), k); look = mix(V(0.2, 1.55, -3.3), V(0.2, 1.22, -3.05), k); fov = lerp(fovFor(45), fovFor(80), k);
    } else if (t < 12.9) { const k = ease.out(seg(t, 11.3, 12.9)); pos = mix(V(-1.0, 1.35, 3.1), V(-1.05, 1.32, 2.8), k); look = V(-1.45, 1.22, 1.0); fov = fovFor(85); }
    else if (t < 16.3) { // EKSPERIMEN JAUH — OTS behind Bima down the road; Luna runs far; claps + travelling sound ring
      const k = seg(t, 12.9, 16.3); pos = mix(V(3.3, 1.5, 4.5), V(3.0, 1.4, 4.7), k); look = mix(V(-3.0, 0.9, 5.6), V(-3.5, 0.9, 5.6), k); fov = fovFor(30);
    } else if (t < 18.5) { // BIMA CLOSE — reaction + ear cup; slow push
      const k = ease.out(seg(t, 16.3, 18.5)); pos = mix(V(-0.9, 1.3, 5.9), V(-0.6, 1.3, 5.75), k); look = V(1.5, 1.25, 5.2); fov = fovFor(60);
    } else if (t < 20.9) { // TWO-SHOT from the roadside; CRASH ZOOM #2 onto the blocks on the near clap (19.0)
      const cz = ease.out(seg(t, 19.0, 19.2)) * (1 - ease.io(seg(t, 19.35, 19.6))); pos = mix(V(0.7, 1.25, 8.7), V(0.2, 1.05, 7.2), cz); look = mix(V(0.6, 1.0, 5.4), V(-0.3, 1.05, 5.55), cz); fov = lerp(fovFor(40), fovFor(55), cz);
    } else if (t < 22.7) { const k = ease.out(seg(t, 20.9, 22.7)); pos = mix(NEAR_L.clone().add(V(0.2, 1.45, 2.3)), NEAR_L.clone().add(V(0.15, 1.55, 2.0)), k); look = mix(NEAR_L.clone().add(V(0, 1.3, 0)), NEAR_L.clone().add(V(0.05, 1.62, 0.1)), k); fov = fovFor(42); }
    else if (t < 25.3) { // FRONTAL on the hologram
      const k = ease.io(seg(t, 22.7, 23.3)); const hp = holoPos(); pos = mix(NEAR_L.clone().add(V(0.15, 1.55, 2.0)), hp.clone().add(V(0, 0, 2.2)), k); look = mix(NEAR_L.clone().add(V(0.05, 1.62, 0.1)), hp.clone().add(V(0, -0.11, 0)), k); fov = lerp(fovFor(42), fovFor(95), k);
    } else if (t < 27.0) { const k = ease.out(seg(t, 25.3, 26.8)); const mid = NEAR_L.clone().lerp(ROAD_B, 0.5).add(V(0, 1.15, 0)); pos = mix(mid.clone().add(V(0, 0, 2.7)), mid.clone().add(V(0, 0, 2.35)), k); look = mid; fov = fovFor(45); }
    else { // OUTRO — storm again on the road: Kwek counts; thunder jolt; CRANE NAIK to the stormy sky
      const k = ease.io(seg(t, 29.0, 30)); pos = mix(V(1.6, 1.0, 8.4), V(3.5, 6.0, 12.0), k); look = mix(V(1.7, 1.0, 5.7), V(-1.0, 6.0, -8.0), k); fov = lerp(fovFor(40), fovFor(30), k);
      const j = Math.exp(-(t - 28.7) * 7) * (t >= 28.7 ? 1 : 0); pos.x += Math.sin(t * 80) * 0.05 * j; pos.y += Math.sin(t * 95 + 1) * 0.04 * j;
    }
    if (!(t >= 3 && t < 6) && !(t >= 23.3 && t < 25.3)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }
  function holoPos() { return NEAR_L.clone().add(V(0.08, 1.95, 0.15)); }

  // ---- weather ----
  const SKY = { clearTop: new THREE.Color(0x6fc1ff), clearBot: new THREE.Color(0xe8f6ff), stormTop: new THREE.Color(0x273352), stormBot: new THREE.Color(0x5a6888), castTop: new THREE.Color(0x7f93b5), castBot: new THREE.Color(0xd3dbe8), white: new THREE.Color(0xffffff) };
  const FOGC = { storm: new THREE.Color(0x3a4560), cast: new THREE.Color(0xb8c4d6) };
  function weather(t, c) {
    const storm = t < 3 || t >= 27; const fl = Math.max(flashAt(t, 0.0), flashAt(t, 27.2), flashAt(t, 29.5));
    const top = (storm ? SKY.stormTop : SKY.castTop).clone().lerp(SKY.white, fl * 0.85), bot = (storm ? SKY.stormBot : SKY.castBot).clone().lerp(SKY.white, fl * 0.85);
    W.skyMat.uniforms.top.value.copy(top); W.skyMat.uniforms.bot.value.copy(bot);
    const fc = (storm ? FOGC.storm : FOGC.cast).clone().lerp(SKY.white, fl * 0.6); scene.fog.color.copy(fc); scene.background.copy(fc); scene.fog.near = storm ? 18 : 26; scene.fog.far = storm ? 55 : 70;
    W.sun.color.setHex(storm ? 0x8fa4c8 : 0xeef2fc).lerp(SKY.white, fl); W.sun.intensity = (storm ? 0.9 : 1.6) + fl * 6; W.hemi.intensity = (storm ? 0.32 : 0.62) + fl * 2.2; W.bounce.intensity = storm ? 0.08 : 0.3;
    W.hemi.color.setHex(storm ? 0x7d8db5 : 0xcfdcf0);
    W.setSunAt(V(0.3, 0.8, 0.5).normalize(), t >= 3 && t < 6 ? V(0, -300, 0) : c.look); W.sunBlock.visible = false;
    // bolt
    const b1 = flashAt(t, 0.0), b2 = flashAt(t, 27.2), b3 = flashAt(t, 29.5); const bv = Math.max(b1, b2, b3);
    bolt.visible = bv > 0.3; bolt.position.copy(b3 > 0 ? BOLT2 : BOLT1); bolt.scale.setScalar(b3 > 0 ? 1.4 : 1.0); bolt.userData.glow.intensity = bv * 40;
  }

  function update(t) {
    W.update(t); const c = cameraAt(t); weather(t, c);
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(3.6, 0.25, 6.55); W.gold.rotation.y = t * 1.5;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    // shy cloud 6.3–9.1: rises over the roof, blushes, trembles, sinks, poofs
    cloud.visible = t >= 6.3 && t < 9.1; if (cloud.visible) { const up = ease.back(seg(t, 6.3, 6.9)); const down = ease.in(seg(t, 8.3, 8.7)); const poof = seg(t, 8.8, 9.1); cloud.position.set(0.0, 3.0 + 2.1 * up - 1.6 * down, -1.6); cloud.rotation.z = Math.sin(t * 18) * 0.03 * (t > 7.0 && t < 8.3 ? 1 : 0); cloud.scale.setScalar(Math.max(0.001, 1 - poof) * (1 + 0.5 * poof)); cloud.userData.cheeks.forEach((ch) => ch.scale.setScalar(1 + 0.6 * ease.out(seg(t, 7.0, 7.5)))); }
    // blocks: Pak Blok holds them until 11.3, Luna from 11.3
    blokL.visible = blokR.visible = t < 11.3; lunaBL.visible = lunaBR.visible = t >= 11.3;

    // ---- BIMA ----
    bima.resetPose(); { const B = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum'; const p = pathAt(bimaPath, t); bima.group.position.set(p.x, 0, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0);
      const hug = (k) => { B.armL.rotation.x = -1.05 * k; B.armR.rotation.x = -1.05 * k; B.armL.rotation.z = -0.35 * k; B.armR.rotation.z = 0.35 * k; };
      if (t < 3) { bima.group.rotation.y = 0.05; // looks up at the sky; flinches at the thunder, catches Kwek
        if (t < 1.55) { B.headP.rotation.x = -0.45; expr = t < 1.0 ? 'kaget' : 'serius'; if (t < 1.0) { B.armR.rotation.x = -1.9; B.armR.rotation.z = -0.4; } }
        else { const k = ease.back(seg(t, 1.55, 1.85)); expr = t < 2.3 ? 'kaget' : 'serius'; B.torsoG.rotation.x = -0.12 * k; hug(k); B.headP.rotation.x = 0.25 * k; if (t >= 2.0) { B.headP.rotation.y = 0.35 * Math.sin((t - 2.0) * 6); } bima.group.position.add(V(0, 0, 0.12 * k)); }
      } else if (t < 9.35) { bima.group.rotation.y = 0.05; expr = 'senang'; const k = ease.back(seg(t, 6.3, 6.6)); B.armL.rotation.x = -2.6 * k; B.armL.rotation.z = 0.25 * k; B.headP.rotation.x = -0.5 * k; if (t >= 8.3) { expr = 'kaget'; B.headP.rotation.x = -0.5 + 0.3 * ease.out(seg(t, 8.8, 9.1)); } } // points up at the shy cloud
      else if (t < 11.3) { bima.group.rotation.y = -0.4; expr = 'serius'; B.headP.rotation.x = 0.2 * ease.io(seg(t, 10.3, 10.8)); }
      else if (t < 12.9) { if (!p.moving) { bima.group.rotation.y = 0.2; } }
      else if (t < 16.3) { bima.group.rotation.y = -Math.PI / 2; expr = 'serius'; B.headP.rotation.x = -0.05; const g = ease.back(seg(t, 14.9, 15.1)); expr = t >= 14.9 ? 'kaget' : 'serius'; B.torsoG.rotation.x = 0.1 * g; if (t >= 15.45) { B.armR.rotation.x = -2.3 * ease.back(seg(t, 15.45, 15.7)); B.armR.rotation.z = -0.9 * ease.back(seg(t, 15.45, 15.7)); } } // watches Luna far away; flinch at the sound
      else if (t < 19.4) { bima.group.rotation.y = -Math.PI / 2 + 0.25; expr = t < 18.4 ? 'kaget' : 'senang'; const k = ease.back(seg(t, 16.3, 16.6)); B.armL.rotation.x = -2.3 * k; B.armL.rotation.z = 0.9 * k; B.headP.rotation.z = -0.15 * k; if (t >= 17.4) { const k2 = ease.back(seg(t, 17.4, 17.7)); B.armR.rotation.x = -1.3 * k2; B.armR.rotation.z = -0.9 * k2; } if (t >= 19.0) { expr = 'kaget'; B.torsoG.rotation.x = -0.1 * ease.back(seg(t, 19.0, 19.2)); } } // ear cup, then points
      else if (t < 27) { bima.group.rotation.y = t < 20.9 ? -Math.PI / 2 + 0.3 : 0.0; expr = t < 20.9 ? 'senang' : (t < 25.6 ? 'kaget' : 'senang'); if (t < 20.9) { const k = ease.back(seg(t, 19.4, 19.7)); B.armL.rotation.x = -1.4 * k; B.armR.rotation.x = -1.4 * k; B.armL.rotation.z = 0.9 * k; B.armR.rotation.z = -0.9 * k; } if (t >= 25.9) { B.armR.rotation.x = -1.6 * ease.back(seg(t, 25.9, 26.2)); B.armR.rotation.z = -0.5 * ease.back(seg(t, 25.9, 26.2)); } }
      else { bima.group.rotation.y = 0.05; B.headP.rotation.x = -0.4 * (1 - seg(t, 28.7, 28.9)); expr = t < 28.7 ? 'senyum' : 'kaget'; const k = ease.back(seg(t, 28.7, 29.0)); hug(k); B.torsoG.rotation.x = -0.12 * k; if (t >= 29.2) expr = 'senang'; }
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0.3, 0, 0); bk.position.set(0, -0.02, 0.12); bk.visible = t < 11.3 || t >= 20.9; { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, 0, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 3.0); } else idle(luna, t, 1.7);
      const Lp = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum';
      const clapPose = (k) => { Lp.armL.rotation.x = -1.5; Lp.armR.rotation.x = -1.5; Lp.armL.rotation.z = lerp(0.9, -0.05, k); Lp.armR.rotation.z = lerp(-0.9, 0.05, k); };
      const clapAt = (t0) => { const d = t - t0; if (d < -0.3 || d > 0.35) return null; if (d < 0) return ease.in(seg(d, -0.3, 0)) ; return 1 - ease.out(seg(d, 0.0, 0.35)) * 0.6; };
      if (t < 11.3) { Lp.armL.rotation.x = -0.9; Lp.armL.rotation.z = 0.25;
        if (t < 3) { luna.group.rotation.y = 0.35; Lp.headP.rotation.x = -0.4 * (t < 1.55 ? 1 : 0); expr = t < 1.55 ? 'serius' : 'kaget'; if (t >= 1.55) { const k = ease.back(seg(t, 1.55, 1.8)); Lp.torsoG.rotation.x = -0.1 * k; Lp.armR.rotation.x = -1.9 * k; Lp.armR.rotation.z = 0.3 * k; } }
        else if (t < 9.35) { luna.group.rotation.y = 0.35; expr = 'serius'; Lp.armR.rotation.x = -1.1; Lp.armR.rotation.z = -0.5; if (t >= 8.2 && t < 8.9) Lp.headP.rotation.y = Math.sin((t - 8.2) * 14) * 0.18; }
        else { luna.group.rotation.y = -0.3; Lp.headP.rotation.x = -0.1; }
      } else if (t < 12.9) { luna.group.rotation.y = 0.05; const k = ease.back(seg(t, 11.4, 11.8)); Lp.armL.rotation.x = -1.15 * k; Lp.armR.rotation.x = -1.15 * k; Lp.armL.rotation.z = 0.5 * k; Lp.armR.rotation.z = -0.5 * k; Lp.torsoG.rotation.x = 0.06 * k; expr = 'senang'; if (t >= 12.2) { const g = ease.io(seg(t, 12.2, 12.5)); Lp.armL.rotation.z = lerp(0.5, 0.1, g); Lp.armR.rotation.z = lerp(-0.5, -0.1, g); } } // shows the two blocks, taps them together once
      else if (t < 17.2) { if (!p.moving) { luna.group.rotation.y = Math.PI / 2; expr = 'senang'; const c1 = clapAt(14.9), c2 = clapAt(15.7); const k = c1 !== null ? c1 : (c2 !== null ? c2 : 0); clapPose(k); if (c1 === null && c2 === null) { Lp.armL.rotation.x = -1.5; Lp.armR.rotation.x = -1.5; Lp.armL.rotation.z = 0.9; Lp.armR.rotation.z = -0.9; } } else { Lp.armL.rotation.x = -1.2; Lp.armR.rotation.x = -1.2; } } // far away, faces Bima (+x), big claps
      else if (t < 20.9) { if (!p.moving) { luna.group.rotation.y = Math.PI / 2; expr = 'senang'; const c1 = clapAt(19.0), c2 = clapAt(19.5); const k = c1 !== null ? c1 : (c2 !== null ? c2 : 0); clapPose(k); if (c1 === null && c2 === null) { Lp.armL.rotation.x = -1.5; Lp.armR.rotation.x = -1.5; Lp.armL.rotation.z = 0.9; Lp.armR.rotation.z = -0.9; } } else { Lp.armL.rotation.x = -1.2; Lp.armR.rotation.x = -1.2; } }
      else { luna.group.rotation.y = 0.0; const k = ease.back(seg(t, 20.9, 21.4)); Lp.armL.rotation.x = lerp(-0.9, -1.55, k); Lp.armL.rotation.z = lerp(0.25, -0.2, k); Lp.armR.rotation.x = lerp(-0.2, -1.5, k); Lp.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 25.6 ? 'serius' : 'senang'; if (t >= 25.9) { Lp.headP.rotation.z = -0.12 * ease.back(seg(t, 25.9, 26.2)); } if (t >= 22.0 && t < 22.6) Lp.torsoG.rotation.x = 0.1 * Math.sin((t - 22.0) * 5.2);
        if (t >= 27) { luna.group.rotation.y = 0.3; Lp.headP.rotation.x = -0.4 * (1 - seg(t, 28.7, 28.9)); Lp.armL.rotation.x = -0.9; Lp.armR.rotation.x = -0.3; bk.userData.open(0); expr = t < 28.7 ? 'senyum' : 'kaget'; if (t >= 28.7) { const k2 = ease.back(seg(t, 28.7, 28.95)); Lp.armR.rotation.x = -1.9 * k2; Lp.torsoG.rotation.x = -0.1 * k2; } } }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- PAK BLOK ----
    blok.resetPose(); blok.group.position.set(0.2, 0.25, -3.3); idle(blok, t, 3.1); { const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (t < 3) { P.headP.rotation.x = -0.35 * (t < 1.55 ? 1 : 0); expr = t < 1.55 ? 'serius' : 'kaget'; P.armL.rotation.x = -1.1; P.armR.rotation.x = -1.1; }
      else if (t >= 9.35 && t < 11.3) { P.armL.rotation.x = -1.5; P.armR.rotation.x = -1.5; const tap = (t0) => { const d = t - t0; return d < -0.2 || d > 0.25 ? 0 : (d < 0 ? ease.in(seg(d, -0.2, 0)) : 1 - ease.out(seg(d, 0, 0.25)) * 0.7); }; const k = Math.max(tap(10.0), tap(10.3)); P.armL.rotation.z = lerp(0.55, 0.05, k); P.armR.rotation.z = lerp(-0.55, -0.05, k); P.headP.rotation.x = 0.25 * ease.io(seg(t, 10.0, 10.4)); expr = 'senang'; }
      else { P.armL.rotation.x = -1.1; P.armR.rotation.x = -1.1; if (t >= 6 && t < 9.35) expr = 'serius'; if (t >= 27) expr = 'senang'; }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = pathAt(kwekPath, t); const K = kwek.parts; let led = 'normal'; kwek.group.position.set(p.x, p.y, p.z);
      const jumpInto = (t0, from) => { const k = ease.out(seg(t, t0, t0 + 0.28)); const tgt = chestOf(bima); kwek.group.position.copy(from).lerp(tgt, k); kwek.group.position.y += Math.sin(k * Math.PI) * 0.45; kwek.group.rotation.y = bima.group.rotation.y; K.wingL.rotation.z = -1.6; K.wingR.rotation.z = 1.6; K.bodyG.rotation.z = Math.sin(t * 40) * 0.06 * (k >= 1 ? 1 : 0); K.headP.rotation.x = -0.25; };
      if (t < 3) { kwek.group.rotation.y = -0.2; kwekIdle(kwek, t, 0.4); K.headP.rotation.x = -0.4 * (t < 1.55 ? 1 : 0); led = t < 1.55 ? 'q' : 'panic'; if (t >= 1.6) { jumpInto(1.6, YARD_K); led = t < 2.4 ? 'panic' : 'sad'; } }
      else if (t < 11.7) { kwek.group.rotation.y = -0.4; kwekIdle(kwek, t, 0.4); led = t >= 6.3 && t < 9.1 ? 'sus' : 'normal'; if (t >= 6.3 && t < 9.1) K.headP.rotation.x = -0.5; }
      else if (t < 12.8) { if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); } }
      else if (t < 20.9) { kwek.group.rotation.y = smoothAngle('kw', -Math.PI / 2, 0.15); kwekIdle(kwek, t, 0.4); led = 'normal'; if (t >= 14.9 && t < 15.45) { led = 'q'; K.headP.rotation.z = 0.35; } if ((t >= 15.45 && t < 15.7) || (t >= 16.25 && t < 16.5)) { led = 'panic'; K.bodyG.position.y = 0.05 + 0.18 * Math.sin(seg(t, t < 16 ? 15.45 : 16.25, t < 16 ? 15.7 : 16.5) * Math.PI); } if (t >= 19.0 && t < 19.3) { led = 'happy'; K.wingL.rotation.z = -1.2; K.wingR.rotation.z = 1.2; } }
      else if (t < 27) { kwek.group.rotation.y = smoothAngle('kw', 0.1, 0.1); kwekIdle(kwek, t, 0.4); led = t < 25.3 ? 'normal' : 'happy'; }
      else { // OUTRO: counts after the flash (head bob per kwek), then the thunder scares it into Bima's arms anyway
        kwek.group.rotation.y = 0.1; kwekIdle(kwek, t, 0.4); K.headP.rotation.x = -0.4 * (1 - seg(t, 27.25, 27.45)); led = t < 27.2 ? 'normal' : 'q';
        [27.5, 27.9, 28.3].forEach((h) => { const d = t - h; if (d >= 0 && d < 0.3) { K.headP.rotation.x += 0.3 * Math.sin(d / 0.3 * Math.PI); K.wingL.rotation.z = -0.8 * Math.sin(d / 0.3 * Math.PI); } });
        if (t >= 28.72) { jumpInto(28.72, ROAD_K); led = t < 29.4 ? 'panic' : 'dizzy'; }
      }
      kwek.setLed(led); if (!inArms(t) && t >= 6 && t < 27 && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
    }
    // ---- sound rings + clap star (far claps travel 0.55 s; near claps arrive at once) ----
    const rings = [[ring, 14.9, 15.45, FAR_L], [ring2, 15.7, 16.25, FAR_L]];
    rings.forEach(([r, t0, t1, from]) => { r.visible = t >= t0 && t < t1 + 0.1; if (r.visible) { const k = seg(t, t0, t1); r.position.copy(from).add(V(0, 1.05, 0)).lerp(ROAD_B.clone().add(V(-0.3, 1.2, 0)), k); r.rotation.y = Math.PI / 2; const s = 0.35 + 0.9 * k; r.scale.setScalar(s); r.material.opacity = 0.9 * (1 - 0.6 * k); } });
    const starAt = [[14.9, FAR_L], [15.7, FAR_L], [19.0, NEAR_L], [19.5, NEAR_L]]; star.visible = false; starAt.forEach(([t0, at]) => { const d = t - t0; if (d >= 0 && d < 0.22) { star.visible = true; star.position.copy(at).add(V(0, 1.1, 0.35)); star.scale.setScalar(0.6 + 2.6 * d); star.rotation.z = d * 9; } });
    // ---- hologram ----
    holo.visible = t >= 21.2 && t < 26.8; if (holo.visible) { const k = ease.back(seg(t, 21.2, 21.9)); holo.position.copy(holoPos()).add(V(0, -0.65 * (1 - k), 0)); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k), 1); holo.rotation.y = 0; holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 26.4) holo.scale.multiplyScalar(1 - seg(t, 26.4, 26.8)); }
    cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['KENAPA SUARANYA', 'TELAT?!'], t, -0.4, { size: 74, y: 160 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27) OV.drawEpisodeTag(ctx, 'EP 3 · Petir Dulu, Guntur Belakangan', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 14.9 && t < 16.3) { OV.drawSmall(ctx, 'pukulan KELIHATAN dulu', t, 14.9, { x: 40, y: 190, size: 30, fill: '#ffe15a' }); if (t >= 15.45) OV.drawSmall(ctx, 'bunyinya datang belakangan → LAMBAT', t, 15.45, { x: 40, y: 232, size: 30, fill: '#ffb347' }); }
    [[15.45, 'TOK!'], [16.25, 'TOK!']].forEach(([t0, s]) => { if (t >= t0 && t < t0 + 0.55) OV.drawSticker(ctx, s, t, t0, { x: 520, y: 560, size: 72, rot: 0.08, hold: 0.55 }); });
    [[19.0, 'TOK!'], [19.5, 'TOK!']].forEach(([t0, s]) => { if (t >= t0 && t < t0 + 0.4) OV.drawSticker(ctx, s, t, t0, { x: 300, y: 520, size: 64, rot: -0.1, hold: 0.4 }); });
    if (t >= 19.0 && t < 20.9) OV.drawSmall(ctx, 'dekat → lihat & dengar BARENGAN', t, 19.0, { x: 40, y: 190, size: 30, fill: '#ffe15a' });
    if (t >= 25.3 && t < 26.8) OV.drawSticker(ctx, 'LAMBAT', t, 25.3, { x: 360, y: 400, size: 108, rot: -0.07, hold: 1.5 });
    [[27.5, '1'], [27.9, '2'], [28.3, '3']].forEach(([t0, s]) => { if (t >= t0 && t < t0 + 0.42) OV.drawSticker(ctx, s, t, t0, { x: 470, y: 520, size: 86, rot: 0.06, hold: 0.42 }); });
    if (t >= 27.3) { OV.drawSmall(ctx, 'Coba di rumah: hitung detik antara kilat & guntur', t, 27.3, { x: 40, y: 955, size: 28 }); OV.drawSmall(ctx, 'Episode berikutnya: Perahu Blok Tenggelam!', t, 28.3, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }
  return { renderFrame(t, opts = {}) { update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t); octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0); return out.toDataURL('image/jpeg', 0.93); }, scene, cam };
}
