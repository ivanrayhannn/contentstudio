// KOTAK TANYA — Episode 1 "Es Krim Kwek Hilang" — deterministic render(t)
import * as THREE from '/node_modules/three/build/three.module.js';
import { createHuman, createKwek, idle, walk, blinkOn, kwekRun, kwekIdle, ease, seg, lerp, clamp01, box, plastic } from '/lib/avatar.js';
import { buildWorld, iceCream, bowl, testBox, roofKit, ghost, book, diagramTexture, logoStage } from '/lib/world.js';
import * as OV from '/lib/overlay.js';

const fovFor = (mm) => 2 * Math.atan(Math.tan(Math.atan(18 / mm)) * 16 / 9) * 180 / Math.PI; // vertical FOV for 9:16 from a 35mm-equiv lens
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a.clone().lerp(b, k);
// piecewise path: [{t,x,z}] → {x,z,moving,dirx,dirz}
function pathAt(path, t) {
  if (t <= path[0].t) return { x: path[0].x, z: path[0].z, moving: 0, dx: 0, dz: 1 };
  for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1]; if (t >= a.t && t <= b.t) { const k = (t - a.t) / (b.t - a.t); const kk = a.ease === 'lin' ? k : ease.io(k); const dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz); return { x: a.x + dx * kk, z: a.z + dz * kk, moving: d > 0.01 ? 1 : 0, dx: d > 0.01 ? dx / d : 0, dz: d > 0.01 ? dz / d : 1, t0: a.t, t1: b.t }; } }
  const l = path.at(-1); return { x: l.x, z: l.z, moving: 0, dx: 0, dz: 1 };
}
const faceTo = (g, tx, tz) => { g.rotation.y = Math.atan2(tx - g.position.x, tz - g.position.z); };
let damp = {}; const smoothAngle = (key, target, k = 0.25) => { if (damp[key] === undefined) damp[key] = target; let d = target - damp[key]; d = Math.atan2(Math.sin(d), Math.cos(d)); damp[key] += d * k; return damp[key]; };

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene);
  // cast
  const bima = createHuman('bima'), luna = createHuman('luna'), blok = createHuman('pakblok'), kwek = createKwek();
  scene.add(bima.group, luna.group, blok.group, kwek.group);
  blok.group.position.set(0.2, 0.25, -3.3); blok.group.rotation.y = 0; // on the warung platform behind the counter
  // props
  const bw = bowl(); bw.position.set(0.05, 0.74, 0.05); W.table.add(bw);
  const ice2 = iceCream(0x9be7a0); ice2.visible = false; scene.add(ice2); // Kwek's new ice cream (outro)
  const gh = ghost(); gh.visible = false; scene.add(gh);
  const boxA = testBox('A'), boxB = testBox('B'), roofB = roofKit(); boxA.position.set(-1.9, 0.04, 0.6); boxB.position.set(-0.5, 0.04, 0.6); roofB.position.set(-0.5, 0.04, 0.6); scene.add(boxA, boxB, roofB);
  const dripOut = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 12), plastic(0xfff8ec, { roughness: 0.2 })); dripOut.position.set(-1.9, 0.06, 1.3); dripOut.scale.set(0.001, 1, 0.001); scene.add(dripOut);
  const bk = book(); luna.parts.handL.add(bk); bk.position.set(0, -0.02, 0.12); bk.rotation.set(0, 0, 0);
  const holo = new THREE.Group(); scene.add(holo); holo.visible = false;
  const holoBack = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({ color: 0x06142a, transparent: true, opacity: 0.8 })); holo.add(holoBack);
  const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: diagramTexture(), transparent: true })); holoPlane.position.z = 0.005; holo.add(holoPlane);
  const holoLight = new THREE.PointLight(0x4df0ff, 0, 3); holo.add(holoLight);
  const miniSun = new THREE.Group(); const ms = box(0.5, 0.5, 0.5, new THREE.MeshBasicMaterial({ color: 0xffe15a })); ms.castShadow = false; miniSun.add(ms); for (let i = 0; i < 8; i++) { const r = box(0.12, 0.3, 0.12, new THREE.MeshBasicMaterial({ color: 0xffb000 })); r.castShadow = false; r.position.set(Math.cos(i * Math.PI / 4) * 0.45, Math.sin(i * Math.PI / 4) * 0.45, 0); r.rotation.z = i * Math.PI / 4; miniSun.add(r); } const msl = new THREE.PointLight(0xffd27a, 0, 4); miniSun.add(msl); miniSun.visible = false; scene.add(miniSun);
  const logo = logoStage(); scene.add(logo);
  // overlay canvas
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const voById = Object.fromEntries(timeline.vo.map((v) => [v.id, v]));
  const vo = timeline.vo.map((v) => ({ ...v, dur: env[v.id].length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return env[v.id][f] || 0; } } return 0; };
  const speaking = (speaker, t) => mouthFor(speaker, t) > 0 || vo.some((v) => v.speaker === speaker && t >= v.t && t < v.t + v.dur);

  // ---- camera script ----
  const SUN_DIR_DEFAULT = V(0.55, 0.8, 0.45).normalize();
  function cameraAt(t) {
    let pos, look, fov = fovFor(50);
    if (t < 3) { // HOOK — child eye-level, 85mm push-in on the bowl; crash zoom on "Tapi kenapaaa?" (1.72)
      const k = ease.out(seg(t, 0, 1.7)); pos = mix(V(2.1, 1.78, 1.7), V(2.05, 1.68, 1.4), k); look = V(1.72, 0.85, -0.55); fov = fovFor(70);
      const cz = seg(t, 1.72, 1.95); const z2 = ease.out(cz); pos = mix(pos, V(1.95, 1.5, 0.85), z2); look = mix(look, V(1.75, 0.76, -0.45), z2); fov = lerp(fov, fovFor(80), z2);
    } else if (t < 6) { // STINGER
      const k = seg(t, 3, 6); pos = V(Math.sin(k * 1.2) * 0.8, -300 + 0.2, 7.5 - k * 0.8); look = V(0, -300, 0); fov = fovFor(50);
    } else if (t < 9.35) { // TEBAKAN — medium on Bima, pan right to the ghost (menoleh menemukan) at 7.0–7.6
      const k = ease.io(seg(t, 7.0, 7.7)); pos = mix(V(0.7, 1.05, 3.4), V(1.1, 1.1, 2.9), k); look = mix(V(0.6, 1.0, 1.4), V(1.7, 1.15, -0.6), k); fov = fovFor(45);
    } else if (t < 11.2) { // PAK BLOK hint — eye-level, then TILT NAIK to the sun (berkuasa: the sun is the culprit) on "terik"
      const k = ease.io(seg(t, 9.95, 11.0)); pos = V(0.7, 1.6, 0.4); const sunPos = W.sunBlock.position.clone(); look = mix(V(0.2, 1.8, -3.3), pos.clone().add(sunPos.clone().sub(pos).normalize().multiplyScalar(5)), k); fov = lerp(fovFor(50), fovFor(40), k);
    } else if (t < 12.3) { // LUNA close — 85mm, slight dolly in
      const k = ease.out(seg(t, 11.2, 12.3)); pos = mix(V(-0.5, 1.32, 3.15), V(-0.55, 1.3, 2.85), k); look = V(-0.9, 1.2, 1.2); fov = fovFor(85);
    } else if (t < 15.0) { // BUILD montage — high angle, slow crane/orbit
      const k = seg(t, 12.3, 15); pos = mix(V(0.6, 3.3, 4.3), V(-0.4, 3.0, 4.0), k); look = V(-1.2, 0.5, 0.5); fov = fovFor(35);
    } else if (t < 17.6) { // TIME-LAPSE — low eye-level two-shot of the boxes, sun arc visible, slow push-in
      const k = seg(t, 15, 17.6); pos = mix(V(-1.05, 1.0, 3.3), V(-1.05, 0.95, 2.9), k); look = V(-1.05, 1.25, 0.6); fov = fovFor(35);
    } else if (t < 19.3) { // HITCHCOCK zoom on Bima's realisation ("Wah!") — dolly back while FOV narrows, head size constant
      const k = ease.io(seg(t, 17.6, 19.0)); const d0 = 1.7, d1 = 3.2, d = lerp(d0, d1, k); const f0 = fovFor(40); const h0 = Math.tan(f0 / 2 * Math.PI / 180) * d0; fov = 2 * Math.atan(h0 / d) * 180 / Math.PI; pos = V(0.4, 1.25, -0.3 + d); look = V(0.5, 1.2, -0.3);
    } else if (t < 21.3) { // KWEK slip — low tracking shot following Kwek, crash zoom on the slip (19.9)
      const kx = kwekPos(t).x; const cz = ease.out(seg(t, 19.9, 20.1)); pos = mix(V(kx + 0.3, 0.7, 4.2), V(kx + 0.7, 0.75, 3.5), cz); look = mix(V(kx, 0.45, 1.4), V(kx + 0.3, 0.5, 1.4), cz); fov = lerp(fovFor(45), fovFor(55), cz);
    } else if (t < 23.1) { // JAWABAN — Luna medium (50mm), hologram rising
      const k = ease.out(seg(t, 21.3, 23.1)); pos = mix(V(-0.72, 1.45, 3.5), V(-0.76, 1.55, 3.2), k); look = mix(V(-0.88, 1.3, 1.2), V(-0.86, 1.62, 1.3), k); fov = fovFor(42);
    } else if (t < 25.3) { // FRONTAL explanation zoom on the hologram — square to the board, held ~2 s
      const k = ease.io(seg(t, 23.1, 23.7)); pos = mix(V(-0.76, 1.55, 3.2), V(-0.82, 1.95, 3.55), k); look = mix(V(-0.86, 1.62, 1.3), V(-0.82, 1.84, 1.35), k); fov = lerp(fovFor(42), fovFor(95), k);
    } else if (t < 27.0) { // back to Luna + Bima two-shot: "Bukan hantu, tapi panas!" — slow push-in
      const k = ease.out(seg(t, 25.3, 26.8)); pos = mix(V(-0.2, 1.25, 3.3), V(-0.25, 1.22, 2.9), k); look = V(-0.3, 1.15, 1.3); fov = fovFor(45);
    } else { // OUTRO — CRANE NAIK: from Kwek at ground to a reveal of the whole set
      const k = ease.io(seg(t, 27.6, 30)); pos = mix(V(-1.6, 0.9, 4.2), V(0.5, 7.5, 11.5), k); look = mix(V(-2.3, 0.6, 1.6), V(0, 1.2, -1.5), k); fov = lerp(fovFor(45), fovFor(35), k);
    }
    // handheld micro-drift (POV life), still-locked during stinger + frontal board
    if (!(t >= 3 && t < 6) && !(t >= 23.7 && t < 25.3)) { pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004; }
    return { pos, look, fov };
  }

  // ---- character paths ----
  const bimaPath = [{ t: 0, x: 0.6, z: 1.4 }, { t: 11.3, x: 0.6, z: 1.4 }, { t: 12.5, x: 0.6, z: -0.3 }, { t: 99, x: 0.6, z: -0.3 }];
  const lunaPath = [{ t: 0, x: -0.9, z: 1.2 }, { t: 12.35, x: -0.9, z: 1.2 }, { t: 12.9, x: -2.9, z: 1.0 }, { t: 13.5, x: -2.6, z: -0.3 }, { t: 20.3, x: -2.6, z: -0.3 }, { t: 21.2, x: -0.9, z: 1.2 }, { t: 99, x: -0.9, z: 1.2 }];
  // Kwek: on bench until 11.0, hops down, walks round the table at z 1.9, waits, runs to the puddle, slips, lands
  const kwekPath = [{ t: 0, x: 1.7, z: -1.35 }, { t: 11.0, x: 1.7, z: -1.35 }, { t: 11.4, x: 2.7, z: -1.0 }, { t: 12.0, x: 2.7, z: 1.9, ease: 'lin' }, { t: 14.4, x: -3.2, z: 1.9, ease: 'lin' }, { t: 19.3, x: -3.2, z: 1.9 }, { t: 19.9, x: -1.95, z: 1.35, ease: 'lin' }, { t: 20.45, x: -1.3, z: 1.4, ease: 'lin' }, { t: 27.0, x: -1.3, z: 1.4 }, { t: 27.6, x: -2.3, z: 1.6 }, { t: 28.4, x: -2.3, z: 1.6 }, { t: 29.4, x: 0.6, z: -1.6, ease: 'lin' }, { t: 99, x: 0.6, z: -1.6 }];
  function kwekPos(t) { return pathAt(kwekPath, t); }

  function update(t) {
    damp = damp; // persistent smoothing between sequential frames (render is sequential)
    W.update(t);
    // ---- sun / light state ----
    let sunDir = SUN_DIR_DEFAULT.clone();
    if (t >= 15 && t < 18) { const k = seg(t, 15, 17.6); const a = lerp(-1.0, 1.0, k); sunDir = V(a * 0.9, 0.22 + 0.14 * Math.sin(k * Math.PI), -0.5).normalize(); W.sun.intensity = 2.0 + 0.8 * Math.sin(k * Math.PI); W.sun.color.setHex(k < 0.15 || k > 0.85 ? 0xffd9a0 : 0xfff2d6); }
    else if (t >= 18) { sunDir = V(0.75, 0.62, 0.25).normalize(); W.sun.intensity = 2.2; W.sun.color.setHex(0xfff2d6); }
    else { W.sun.intensity = 2.2; W.sun.color.setHex(0xfff2d6); }
    W.setSun(sunDir); W.sunBlock.scale.setScalar(t >= 15 && t < 18 ? 3.0 : 1);
    if (t >= 9.35 && t < 11.2) { W.sunBlock.position.copy(V(0.25, 0.7, -0.65).normalize().multiplyScalar(60)); W.sunBlock.scale.setScalar(4.5); } // visible sun for the tilt-up (light unchanged)
    // ---- gold block: 1 s at 14.0–15.0, top-left of the build shot ----
    W.gold.visible = t >= 14.0 && t < 15.0; W.gold.position.set(-4.9, 2.05, -3.0); W.gold.rotation.y = t * 1.5;
    // ---- stinger stage ----
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t < 6 ? ease.back(seg(t, 3.0, 3.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });

    // ---- BIMA ----
    bima.resetPose(); { const p = pathAt(bimaPath, t); bima.group.position.set(p.x, 0, p.z);
      if (p.moving) { bima.group.rotation.y = Math.atan2(p.dx, p.dz); walk(bima, t, 1, 2.0); } else idle(bima, t, 0.0);
      const B = bima.parts; const m = mouthFor('bima', t); let expr = 'senyum';
      if (t < 3) { // hook: off-screen reaction, nothing to pose
      } else if (t < 9.35) { // TEBAKAN: faces camera, arms wide "hantu" wiggle on "HANTU" (6.6), kaget when ghost pops (7.0)
        bima.group.rotation.y = 0.05; const k = ease.back(seg(t, 6.55, 6.9)); B.armL.rotation.x = -2.2 * k; B.armR.rotation.x = -2.2 * k; B.armL.rotation.z = 0.5 * k + Math.sin(t * 9) * 0.15 * k; B.armR.rotation.z = -0.5 * k - Math.sin(t * 9 + 1) * 0.15 * k;
        B.torsoG.rotation.x = -0.08 * k; expr = t >= 7.0 && t < 7.6 ? 'kaget' : 'senang'; if (t >= 7.0) { const k2 = ease.out(seg(t, 7.0, 7.4)); B.headP.rotation.y = -0.9 * k2; B.torsoG.rotation.y = -0.4 * k2; } // turns to look at the ghost
        if (t >= 9.15) { const k3 = ease.out(seg(t, 9.15, 9.35)); B.armL.rotation.x *= 1 - k3; B.armR.rotation.x *= 1 - k3; }
      } else if (t < 11.2) { bima.group.rotation.y = -0.6; expr = 'serius'; B.headP.rotation.x = -0.3 * ease.io(seg(t, 9.9, 10.6)); } // looks up at the sun with Pak Blok
      else if (t < 15) { if (!p.moving) { bima.group.rotation.y = 0; const k = (Math.sin(t * 6.3) + 1) / 2; B.armR.rotation.x = -1.2 - 0.6 * k; B.armL.rotation.x = -0.3; B.torsoG.rotation.x = 0.15 * k; } } // placing blocks (tok rhythm)
      else if (t < 17.6) { bima.group.rotation.y = -0.35; B.headP.rotation.x = 0.35; B.armL.rotation.x = -0.4; B.armL.rotation.z = 0.4; expr = 'serius'; } // watching box A melt
      else if (t < 21.3) { // "Wah!" — realisation: lean in + point at A (left) on "Wah", kaget, then hands to cheeks on "genangan"
        const k = ease.back(seg(t, 17.6, 17.9)); bima.group.rotation.y = -0.2; B.torsoG.rotation.x = 0.22 * k; B.armL.rotation.x = -1.4 * k; B.armL.rotation.z = 0.8 * k; B.headP.rotation.y = -0.4 * k; B.headP.rotation.x = 0.25 * k;
        const k2 = ease.back(seg(t, 18.5, 18.8)); B.armL.rotation.x = lerp(B.armL.rotation.x, -2.6, k2); B.armR.rotation.x = -2.6 * k2; B.armL.rotation.z = lerp(B.armL.rotation.z, -0.35, k2); B.armR.rotation.z = 0.35 * k2; expr = 'kaget';
        if (t >= 19.9) { expr = 'senang'; B.torsoG.rotation.z = Math.sin(t * 14) * 0.05; B.armL.rotation.x = -0.5; B.armR.rotation.x = -0.5; } // laughing at Kwek's slip
      } else if (t < 27) { bima.group.position.set(0.0, 0, 1.5); bima.group.rotation.y = -0.6; // stands beside Luna, listens, nods on "MELELEH", grins on "panas!"
        expr = t < 25.5 ? 'kaget' : 'senang'; if (t >= 22.9 && t < 23.6) B.headP.rotation.x = Math.sin((t - 22.9) * 12) * 0.15; if (t >= 25.3) { bima.group.rotation.y = -0.2; B.armR.rotation.x = -1.6 * ease.back(seg(t, 25.9, 26.2)); B.armR.rotation.z = -0.5 * ease.back(seg(t, 25.9, 26.2)); } }
      else { bima.group.position.set(0.0, 0, 1.5); bima.group.rotation.y = -1.0; expr = 'senang'; B.armR.rotation.x = -2.6 + Math.sin(t * 8) * 0.2; B.armR.rotation.z = -0.3; } // waves at Kwek
      bima.setFace(expr, m, blinkOn(t, 0.0));
    }
    // ---- LUNA ----
    luna.resetPose(); bk.userData.open(0); bk.rotation.set(0, 0, 0); bk.position.set(0, -0.02, 0.12); { const p = pathAt(lunaPath, t); luna.group.position.set(p.x, 0, p.z);
      if (p.moving) { luna.group.rotation.y = Math.atan2(p.dx, p.dz); walk(luna, t, 1, 2.0); } else idle(luna, t, 1.7);
      const L = luna.parts; const m = mouthFor('luna', t); let expr = 'senyum';
      L.armL.rotation.x = -0.9; L.armL.rotation.z = 0.25; bk.rotation.set(0.3, 0, 0); // carries the book at her side, two-hand hug by default
      if (t < 12.35) {
        if (t < 9.35) { luna.group.rotation.y = 0.35; expr = 'serius'; L.armR.rotation.x = -1.1; L.armR.rotation.z = -0.5; if (t >= 8.4 && t < 9.1) L.headP.rotation.y = Math.sin((t - 8.4) * 14) * 0.18; } // arms folded, slow head shake at the myth
        else if (t < 11.0) { luna.group.rotation.y = -0.3; L.headP.rotation.x = -0.25 * ease.io(seg(t, 9.9, 10.6)); expr = 'senyum'; }
        else { // glance away (11.0) and back (11.2), raises the book on "Coba" with a lean-in
          luna.group.rotation.y = 0.05; const g = seg(t, 11.0, 11.2) * (1 - seg(t, 11.2, 11.4)); L.headP.rotation.y = 0.5 * g; const k = ease.back(seg(t, 11.25, 11.6)); L.armL.rotation.x = lerp(-0.9, -1.9, k); L.armL.rotation.z = lerp(0.25, 0.1, k); bk.rotation.set(0.9, 0, 0); L.torsoG.rotation.x = 0.08 * k; expr = 'senang'; }
      } else if (t < 15) { if (!p.moving) { luna.group.rotation.y = 0.1; const k = (Math.sin(t * 6.3 + 1.5) + 1) / 2; L.armR.rotation.x = -1.3 - 0.5 * k; L.torsoG.rotation.x = 0.12 * k; } }
      else if (t < 21.2) { luna.group.rotation.y = 0.45; L.headP.rotation.x = 0.3; expr = 'serius'; if (t >= 19.9 && t < 21.2) { expr = 'kaget'; L.armR.rotation.x = -2.5; L.armR.rotation.z = 0.3; } } // watches; hands to mouth at Kwek's slip
      else { // JAWABAN: faces camera, opens the book flat at chest on "Es" (21.3), hologram rises; serius while explaining, senang at "Bukan hantu"
        luna.group.rotation.y = 0.0; const k = ease.back(seg(t, 21.3, 21.8)); L.armL.rotation.x = lerp(-0.9, -1.55, k); L.armL.rotation.z = lerp(0.25, -0.2, k); L.armR.rotation.x = lerp(-0.2, -1.5, k); L.armR.rotation.z = lerp(0, 0.35, k); bk.rotation.set(0.1, 0, 0); bk.position.set(0.12, -0.02, 0.1); bk.userData.open(k);
        expr = t < 25.6 ? 'serius' : 'senang'; if (t >= 25.9) { L.headP.rotation.z = -0.12 * ease.back(seg(t, 25.9, 26.2)); L.torsoG.rotation.x = 0.1 * ease.back(seg(t, 25.9, 26.2)); }
        if (t >= 22.9 && t < 23.5) L.torsoG.rotation.x = 0.1 * Math.sin((t - 22.9) * 5.2); // emphasis lean on "MELELEH"
      }
      luna.setFace(expr, m, blinkOn(t, 1.7, 4.1));
    }
    // ---- PAK BLOK ----
    blok.resetPose(); blok.group.position.set(0.2, 0.25, -3.3); idle(blok, t, 3.1); { const P = blok.parts; const m = mouthFor('pakblok', t); let expr = 'senyum';
      if (t >= 6 && t < 9.35) { P.armL.rotation.x = -1.2; P.armR.rotation.x = -1.2; expr = 'serius'; P.headP.rotation.y = -0.3; } // leans on the counter watching Bima
      else if (t >= 9.35 && t < 11.2) { const k = ease.back(seg(t, 9.55, 9.95)); P.armR.rotation.x = -0.5 * k; P.armR.rotation.z = -2.3 * k; P.headP.rotation.x = -0.45 * k; P.headP.rotation.y = -0.3 * k; P.armL.rotation.x = -1.1; P.torsoG.rotation.x = -0.05 * k; expr = 'senyum'; } // points up at the sun on "terik"
      else if (t >= 27) { P.armR.rotation.x = -2.4; P.armR.rotation.z = -0.3; expr = 'senang'; } // waves in the reveal
      else { P.armL.rotation.x = -1.1; P.armR.rotation.x = -1.1; }
      blok.setFace(expr, m, blinkOn(t, 3.1, 4.6));
    }
    // ---- KWEK ----
    kwek.resetPose(); { const p = kwekPos(t); const K = kwek.parts; let led = 'normal'; let y = 0;
      kwek.group.position.set(p.x, 0, p.z);
      if (t < 11.0) { y = 0.47; kwek.group.rotation.y = 0.15; kwekIdle(kwek, t, 0.4); // on the bench facing the bowl / camera
        if (t < 1.2) { led = 'q'; K.headP.rotation.z = Math.sin(t * 8) * 0.12 * (1 - seg(t, 0.9, 1.2)); K.headP.rotation.x = 0.35; } // "?!" head tilt at the bowl
        else if (t < 6) { led = 'sad'; K.headP.rotation.x = 0.5; K.bodyG.rotation.x = 0.1; K.wingL.rotation.z = -0.15; K.wingR.rotation.z = 0.15; } // T_T slumps on "T_T"
        else if (t < 7.0) { led = 'sad'; K.headP.rotation.x = 0.3; }
        else if (t < 9.2) { led = 'panic'; const k = ease.back(seg(t, 7.0, 7.3)); K.wingL.rotation.z = -1.6 * k; K.wingR.rotation.z = 1.6 * k; K.headP.rotation.y = -0.5 * k; K.bodyG.rotation.x = -0.2 * k; K.bodyG.position.y = 0.05 + 0.06 * k * Math.abs(Math.sin(t * 20)); } // ghost! wings up, hop
        else { led = 'sus'; K.headP.rotation.y = Math.sin(t * 1.5) * 0.4; }
      } else if (t < 11.4) { const k = seg(t, 11.0, 11.4); y = 0.47 * (1 - k) + 0.35 * Math.sin(k * Math.PI); kwek.group.rotation.y = Math.atan2(p.dx, p.dz); led = 'normal'; K.wingL.rotation.z = -1.0; K.wingR.rotation.z = 1.0; } // hop off the bench
      else if (t < 14.4) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); led = 'normal'; }
      else if (t < 19.3) { kwek.group.rotation.y = smoothAngle('kw', 0.9, 0.2); kwekIdle(kwek, t, 0.4); led = t > 15.5 && t < 17.6 ? 'sus' : 'normal'; K.headP.rotation.x = 0.1 + 0.05 * Math.sin(t * 2); } // watching the boxes, wobbles
      else if (t < 19.9) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.5); kwekRun(kwek, t, 1, 5); led = 'happy'; } // runs to see the puddle
      else if (t < 20.45) { // SLIP: feet forward, body tips back, airborne arc, lands on its back
        const k = seg(t, 19.9, 20.45); kwek.group.rotation.y = Math.atan2(p.dx, p.dz); y = 0.55 * Math.sin(k * Math.PI); K.bodyG.rotation.x = -k * 2.4; K.wingL.rotation.z = -2.2; K.wingR.rotation.z = 2.2; K.footL.position.z = 0.25; K.footR.position.z = 0.25; led = 'panic';
      } else if (t < 27.0) { // down on its back, legs twitching, dizzy LEDs
        kwek.group.rotation.y = Math.atan2(0.4, 1); K.bodyG.rotation.x = -2.6; K.bodyG.position.y = 0.3; K.footL.position.z = 0.25 + Math.sin(t * 9) * 0.05; K.footR.position.z = 0.25 - Math.sin(t * 9) * 0.05; K.wingL.rotation.z = -1.2 + Math.sin(t * 5) * 0.2; K.wingR.rotation.z = 1.2; led = t < 24 ? 'dizzy' : (t < 26 ? 'blink' : 'normal'); K.headP.rotation.x = -0.3;
      } else if (t < 27.6) { const k = ease.back(seg(t, 27.0, 27.4)); kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); K.bodyG.rotation.x = -2.6 * (1 - k); K.bodyG.position.y = 0.3 * (1 - k) + 0.05 * k; led = 'happy'; } // gets up
      else if (t < 28.4) { kwek.group.rotation.y = smoothAngle('kw', 0.1, 0.2); kwekIdle(kwek, t, 0.4); K.wingR.rotation.x = -1.6; K.wingR.rotation.z = 0.3; led = t < 28.0 ? 'happy' : (t < 28.3 ? 'q' : 'panic'); if (t >= 28.05) K.headP.rotation.x = -0.6 * ease.out(seg(t, 28.05, 28.3)); } // holds new ice cream, looks up at the mini sun
      else if (t < 29.4) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.4); kwekRun(kwek, t, 1, 5.5); K.wingR.rotation.x = -1.6; led = 'panic'; }
      else { kwek.group.rotation.y = smoothAngle('kw', Math.PI, 0.2); kwekIdle(kwek, t, 0.4); K.wingR.rotation.x = -1.6; led = 'happy'; }
      kwek.group.position.y = y; kwek.setLed(led);
      if (t >= 14.4 && t < 19.3 && blinkOn(t, 0.9, 3.3)) kwek.setLed('blink');
      // new ice cream in Kwek's right wing (outro)
      ice2.visible = t >= 27.2; if (ice2.visible) { const s = ease.back(seg(t, 27.2, 27.5)); kwek.parts.wingR.updateWorldMatrix(true, false); const wp = new THREE.Vector3(0.08, -0.25, 0.1).applyMatrix4(kwek.parts.wingR.matrixWorld); ice2.position.copy(wp); ice2.scale.setScalar(s * 0.9); ice2.rotation.y = kwek.group.rotation.y; }
      miniSun.visible = t >= 28.0; if (miniSun.visible) { const s = ease.back(seg(t, 28.0, 28.3)); miniSun.scale.setScalar(s); const target = V(kwek.group.position.x, 2.3, kwek.group.position.z); if (t > 28.4) { target.z = Math.max(target.z, -0.9); } miniSun.position.copy(target); miniSun.rotation.z = t * 2; msl.intensity = 2 * s; }
    }
    // ---- GHOST (7.0–9.35) ----
    gh.visible = t >= 7.0 && t < 9.4; if (gh.visible) { const k = ease.back(seg(t, 7.0, 7.35)); const d = seg(t, 9.15, 9.35); gh.position.set(1.7, 1.25 + Math.sin(t * 2.5) * 0.08, -0.55); gh.scale.setScalar(k * (1 + 0.3 * d) * (1 - ease.in(d))); gh.rotation.y = Math.sin(t * 1.5) * 0.3 - 0.2; gh.userData.mat.opacity = 0.85 * (1 - d); }
    // ---- TEST BOXES: pop-in sequence 12.1–14.7 (tok), melt 15.4–17.4, drip 17.2 ----
    const popS = (t0) => ease.back(seg(t, t0, t0 + 0.25));
    const bA = boxA.userData, bB = boxB.userData, rB = roofB.userData;
    bA.floor.scale.setScalar(Math.max(0.001, popS(12.1))); bA.walls.forEach((w, i) => w.scale.setScalar(Math.max(0.001, popS(12.4 + i * 0.1)))); bA.front.scale.setScalar(Math.max(0.001, popS(12.7))); bA.lab.visible = t >= 12.7;
    bB.floor.scale.setScalar(Math.max(0.001, popS(13.0))); bB.walls.forEach((w, i) => w.scale.setScalar(Math.max(0.001, popS(13.3 + i * 0.1)))); bB.front.scale.setScalar(Math.max(0.001, popS(13.6))); bB.lab.visible = t >= 13.6;
    rB.posts.forEach((p, i) => p.scale.setScalar(Math.max(0.001, popS(13.9 + i * 0.05)))); rB.roof.scale.setScalar(Math.max(0.001, popS(14.2))); rB.roof2.scale.setScalar(Math.max(0.001, popS(14.25)));
    bA.ice.scale.setScalar(Math.max(0.001, popS(14.5))); bB.ice.scale.setScalar(Math.max(0.001, popS(14.7)));
    const melt = ease.io(seg(t, 15.4, 17.4)); if (melt > 0) { const u = bA.ice.userData; u.scoop.scale.setScalar(Math.max(0.001, 1 - melt)); u.scoop2.scale.setScalar(Math.max(0.001, 1 - melt * 1.3)); u.cherry.position.y = 0.68 - melt * 0.45; u.scoop.position.y = 0.36 - melt * 0.15; bA.ice.rotation.z = melt * 0.9; bA.ice.position.y = 0.08 - melt * 0.05; bA.puddle.scale.set(0.001 + melt * 1.3, 1, 0.001 + melt * 1.3); }
    const dr = ease.out(seg(t, 17.2, 18.0)); dripOut.scale.set(0.001 + dr, 1, 0.001 + dr * 0.8);
    // ---- HOLOGRAM ----
    holo.visible = t >= 21.6 && t < 27.0; if (holo.visible) { const k = ease.back(seg(t, 21.6, 22.3)); holo.position.set(-0.82, 1.3 + 0.65 * k, 1.35); holo.scale.set(Math.max(0.001, k), Math.max(0.001, k * (0.9 + 0.1 * Math.min(1, k))), 1); holo.rotation.y = 0; holoPlane.material.opacity = 0.92 + 0.08 * Math.sin(t * 40); holoLight.intensity = 1.5 * k; if (t >= 26.6) { const d = seg(t, 26.6, 27.0); holo.scale.multiplyScalar(1 - d); } }
    // ---- camera ----
    const c = cameraAt(t); cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
    W.sun.target.position.set(c.look.x, 0, c.look.z); if (t >= 3 && t < 6) { W.sun.target.position.set(0, -300, 0); }
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    if (t < 3) OV.drawTitle(ctx, ['ES KRIM KWEK', 'HILANG?!'], t, -0.4, { size: 92, y: 165 });
    if (t >= 3 && t < 6) OV.drawLogo(ctx, t, 3.05);
    if (t >= 6 && t < 27) OV.drawEpisodeTag(ctx, 'EP 1 · Es Krim Kwek Hilang', t, 6.0);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    if (t >= 26.0 && t < 27.3) OV.drawSticker(ctx, 'MELELEH', t, 26.0, { x: 360, y: 400, size: 104, rot: -0.07, hold: 1.3 });
    if (t >= 15.0 && t < 17.6) { OV.drawSmall(ctx, 'KOTAK A: kena matahari', t, 15.0, { x: 40, y: 190, size: 30, fill: '#ff8a1f' }); OV.drawSmall(ctx, 'KOTAK B: pakai atap', t, 15.2, { x: 40, y: 232, size: 30, fill: '#8fc2ff' }); OV.drawSmall(ctx, '⏩ time-lapse', t, 15.0, { x: 40, y: 274, size: 26 }); }
    if (t >= 27.3) { OV.drawSmall(ctx, 'Coba di rumah: es batu di jendela vs di lemari', t, 27.3, { x: 40, y: 955, size: 28 }); OV.drawSmall(ctx, 'Episode berikutnya: Bayangan Bima Ikut Terus!', t, 28.3, { x: 40, y: 1000, size: 28, fill: '#ffe15a' }); }
  }

  return {
    renderFrame(t, opts = {}) {
      update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t);
      octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0);
      return out.toDataURL('image/jpeg', 0.93);
    },
    scene, cam,
  };
}
