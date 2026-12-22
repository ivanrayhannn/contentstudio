// BLOKMERTA kit — Roblox-padat: flat plastic colours, studs, three dense layers. Original code-built.
import * as THREE from '/node_modules/three/build/three.module.js';
import { plastic, box } from './avatar.js';

const P = { grass: 0x7fd36a, grassDark: 0x66bf55, dirt: 0xd9b27c, wood: 0x9a6a3e, woodLight: 0xc08b55, woodDark: 0x6e4728, tile: 0xd9472e, tileDark: 0xb8341e, cream: 0xfff1d6, sky: 0x9fd8ff, water: 0x4db8ff, waterLight: 0x8fd6ff, stone: 0x9aa3ad, leaf: 0x3fae5a, leafLight: 0x6fd27a, trunk: 0x7a4e2a, pole: 0x8d8d8d, gold: 0xffc21a };

export function makeTextTexture(text, { w = 512, h = 128, bg = '#fff1d6', fg = '#4a2a10', font = 'bold 64px Baloo2', pad = 10, border = '#7a4e2a' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); if (border) { x.lineWidth = 12; x.strokeStyle = border; x.strokeRect(6, 6, w - 12, h - 12); }
  x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function studs(scene, cx, cz, w, d, step = 0.5, color = P.grass, y = 0.02) {
  const nx = Math.floor(w / step), nz = Math.floor(d / step);
  const geo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8); const m = new THREE.InstancedMesh(geo, plastic(color), nx * nz);
  const o = new THREE.Object3D(); let i = 0;
  for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) { o.position.set(cx - w / 2 + (ix + 0.5) * step, y + 0.03, cz - d / 2 + (iz + 0.5) * step); o.updateMatrix(); m.setMatrixAt(i++, o.matrix); }
  m.receiveShadow = true; m.castShadow = false; scene.add(m); return m;
}

function tree(x, z, s = 1, palm = false) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  if (palm) {
    for (let i = 0; i < 5; i++) { const seg = box(0.26, 0.6, 0.26, plastic(P.trunk)); seg.position.set(i * 0.06, 0.3 + i * 0.58, 0); seg.rotation.z = -0.1; g.add(seg); }
    for (let i = 0; i < 6; i++) { const f = box(1.6, 0.08, 0.4, plastic(i % 2 ? P.leaf : P.leafLight)); f.position.set(0.3 + Math.cos(i) * 0.6, 3.1 - Math.abs(Math.sin(i * 1.3)) * 0.2, Math.sin(i) * 0.6); f.rotation.set(0, i * 1.05, -0.35); g.add(f); }
  } else {
    const tr = box(0.4, 1.4, 0.4, plastic(P.trunk)); tr.position.y = 0.7; g.add(tr);
    const c1 = box(1.8, 1.2, 1.8, plastic(P.leaf)); c1.position.y = 1.9; g.add(c1);
    const c2 = box(1.2, 1.0, 1.2, plastic(P.leafLight)); c2.position.set(0.2, 2.8, 0.1); g.add(c2);
    const c3 = box(0.9, 0.7, 1.4, plastic(P.leaf)); c3.position.set(-0.5, 2.3, 0.5); g.add(c3);
  }
  g.scale.setScalar(s); return g;
}

function house(x, z, rotY, wall, roof, w = 3, d = 3, h = 2.2) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  const body = box(w, h, d, plastic(wall)); body.position.y = h / 2; g.add(body);
  for (let i = 0; i < 3; i++) { const r = box(w + 0.6 - i * 0.5, 0.35, d + 0.6 - i * 0.5, plastic(i % 2 ? roof : roof - 0x101010)); r.position.y = h + 0.17 + i * 0.35; g.add(r); }
  const door = box(0.7, 1.3, 0.1, plastic(P.woodDark)); door.position.set(-0.6, 0.65, d / 2 + 0.03); g.add(door);
  const win = box(0.7, 0.6, 0.08, plastic(0xffe9a0, { emissive: 0xffd866, emissiveIntensity: 0.35 })); win.position.set(0.7, 1.3, d / 2 + 0.03); g.add(win);
  return g;
}

export function buildWorld(scene) {
  const W = {};
  // ----- sky + light -----
  scene.background = new THREE.Color(P.sky); scene.fog = new THREE.Fog(0xcfe9ff, 28, 70);
  const skyGeo = new THREE.SphereGeometry(90, 16, 8); const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(0x6fc1ff) }, bot: { value: new THREE.Color(0xe8f6ff) } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 p; void main(){ float k = clamp(p.y/60.0, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, k), 1.0); }' });
  W.skyMat = skyMat; W.sky = new THREE.Mesh(skyGeo, skyMat); scene.add(W.sky);
  W.hemi = new THREE.HemisphereLight(0xbfe4ff, 0x7fb05a, 0.75); scene.add(W.hemi);
  W.sun = new THREE.DirectionalLight(0xfff2d6, 2.2); W.sun.position.set(8, 14, 7); W.sun.castShadow = true; W.sun.shadow.mapSize.set(2048, 2048);
  const sc = W.sun.shadow.camera; sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 50; W.sun.shadow.bias = -0.0015; scene.add(W.sun); scene.add(W.sun.target);
  W.bounce = new THREE.DirectionalLight(0xa8e07a, 0.45); W.bounce.position.set(-6, 3, -4); scene.add(W.bounce); // green bounce from grass/rice, opposite key
  // visible sun block
  W.sunBlock = box(1.6, 1.6, 1.6, new THREE.MeshBasicMaterial({ color: 0xffd84a, fog: false })); W.sunBlock.castShadow = false; scene.add(W.sunBlock);
  W.setSun = (dir) => { W.sun.position.copy(dir).multiplyScalar(16); W.sunBlock.position.copy(dir).multiplyScalar(60); W.sunBlock.rotation.y += 0.01; };
  W.setSun(new THREE.Vector3(0.55, 0.8, 0.45).normalize());
  // setSunAt: sun placed relative to the shot's focus point with a tight shadow frustum (ep02+). Shadows only resolve reliably when the light sits ~10 u from the focus with a short depth range.
  W.setSunAt = (dir, focus, dist = 10) => { W.sun.target.position.set(focus.x, 0, focus.z); W.sun.position.copy(W.sun.target.position).add(dir.clone().multiplyScalar(dist)); const c = W.sun.shadow.camera; if (c.far !== 25) { c.left = -12; c.right = 12; c.top = 12; c.bottom = -12; c.near = 0.5; c.far = 25; c.updateProjectionMatrix(); } W.sunBlock.position.copy(dir).multiplyScalar(60); W.sunBlock.rotation.y += 0.01; };

  // ----- ground layers -----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), plastic(P.grass)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const yard = new THREE.Mesh(new THREE.BoxGeometry(12, 0.08, 9), plastic(P.grassDark)); yard.position.set(0, 0.0, 0.5); yard.receiveShadow = true; scene.add(yard);
  studs(scene, 0, 0.5, 12, 9, 0.5, P.grassDark, 0.04);
  const path = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 2.4), plastic(P.dirt)); path.position.set(0, 0.0, 5.8); path.receiveShadow = true; scene.add(path);
  studs(scene, 0, 5.8, 40, 2.4, 0.5, P.dirt, 0.03);

  // ----- WARUNG PAK BLOK (midground anchor, readable sign) -----
  const wg = new THREE.Group(); wg.position.set(0, 0, -3.2); scene.add(wg); W.warung = wg;
  const plat = box(4.6, 0.25, 3.4, plastic(P.woodLight)); plat.position.y = 0.125; wg.add(plat);
  // back + side walls from alternating planks (colour blocking)
  for (let i = 0; i < 9; i++) { const pl = box(4.6, 0.26, 0.12, plastic(i % 2 ? P.wood : P.woodLight)); pl.position.set(0, 0.38 + i * 0.26, -1.64); wg.add(pl); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const pl = box(0.12, 0.26, 2.4, plastic(i % 2 ? P.woodLight : P.wood)); pl.position.set(s * 2.24, 0.38 + i * 0.26, -0.5); wg.add(pl); }
  for (const s of [-1, 1]) { const post = box(0.2, 2.9, 0.2, plastic(P.woodDark)); post.position.set(s * 2.3, 1.45, 1.6); wg.add(post); }
  // counter
  const counter = box(3.6, 0.9, 0.6, plastic(P.woodDark)); counter.position.set(0, 0.7, 0.6); wg.add(counter);
  const counterTop = box(3.8, 0.08, 0.75, plastic(P.woodLight)); counterTop.position.set(0, 1.19, 0.6); wg.add(counterTop);
  // shelves with jars
  const shelf = box(4.2, 0.08, 0.5, plastic(P.woodLight)); shelf.position.set(0, 1.9, -1.3); wg.add(shelf);
  const jarCols = [0xff6b6b, 0x5ad66f, 0x5aa9ff, 0xffd166, 0xff9f43, 0xc77dff, 0x4dd0e1];
  jarCols.forEach((c, i) => { const j = box(0.3, 0.36, 0.3, plastic(c)); j.position.set(-1.8 + i * 0.6, 2.12, -1.3); wg.add(j); const lid = box(0.32, 0.06, 0.32, plastic(0xeeeeee)); lid.position.set(-1.8 + i * 0.6, 2.33, -1.3); wg.add(lid); });
  // snack packs hanging
  const rail = box(4.2, 0.05, 0.05, plastic(0x444444)); rail.position.set(0, 2.62, 1.0); wg.add(rail);
  for (let i = 0; i < 6; i++) { if (i === 2 || i === 3) continue; const yy = 2.4 - (i % 2) * 0.3; const s = box(0.18, 0.28, 0.05, plastic([0xff4d6d, 0x3a86ff, 0xffbe0b][i % 3])); s.position.set(-1.5 + i * 0.6, yy, 1.0); wg.add(s); const st = box(0.015, 2.62 - yy - 0.14, 0.015, plastic(0xdddddd)); st.position.set(-1.5 + i * 0.6, (2.62 + yy + 0.14) / 2, 1.0); wg.add(st); }
  // roof: stepped red tile slabs
  for (let i = 0; i < 4; i++) { const r = box(5.6 - i * 0.35, 0.22, 4.4 - i * 0.6, plastic(i % 2 ? P.tile : P.tileDark)); r.position.set(0, 3.0 + i * 0.22, -0.2 + i * 0.1); wg.add(r); }
  const ridge = box(5.7, 0.2, 0.5, plastic(P.woodDark)); ridge.position.set(0, 3.95, -0.3); wg.add(ridge);
  // sign
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.6, 0.1), [plastic(P.woodDark), plastic(P.woodDark), plastic(P.woodDark), plastic(P.woodDark), new THREE.MeshStandardMaterial({ map: makeTextTexture('WARUNG PAK BLOK', { w: 1024, h: 220, font: 'bold 120px Baloo2' }), roughness: 0.7 }), plastic(P.woodDark)]);
  sign.position.set(0, 2.75, 1.72); sign.castShadow = true; wg.add(sign); W.sign = sign;
  // hanging lamp
  const cord = box(0.03, 0.5, 0.03, plastic(0x222222)); cord.position.set(0.8, 2.75, 0.4); wg.add(cord);
  const lamp = box(0.3, 0.2, 0.3, plastic(0xfff3b0, { emissive: 0xffe08a, emissiveIntensity: 0.6 })); lamp.position.set(0.8, 2.4, 0.4); wg.add(lamp);
  // bench + table outside the warung (hero table for the ice cream)
  const table = new THREE.Group(); table.position.set(1.7, 0, -0.5); scene.add(table); W.table = table;
  const tt = box(1.2, 0.08, 0.8, plastic(P.woodLight)); tt.position.y = 0.7; table.add(tt);
  for (const [x, z] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) { const l = box(0.1, 0.66, 0.1, plastic(P.woodDark)); l.position.set(x, 0.33, z); table.add(l); }
  const bench = box(1.3, 0.1, 0.4, plastic(P.wood)); bench.position.set(0, 0.42, -0.85); table.add(bench);
  for (const x of [-0.55, 0.55]) { const l = box(0.1, 0.4, 0.3, plastic(P.woodDark)); l.position.set(x, 0.2, -0.85); table.add(l); }
  // flower pots (foreground framing)
  const potCols = [0xff6b9d, 0xffd166, 0xff8a1f];
  [[-2.9, 1.2], [3.2, 0.9], [2.9, 2.4]].forEach(([x, z], i) => { const pot = box(0.45, 0.45, 0.45, plastic(0xc8643c)); pot.position.set(x, 0.3, z); scene.add(pot); const st = box(0.06, 0.5, 0.06, plastic(P.leaf)); st.position.set(x, 0.75, z); scene.add(st); const fl = box(0.3, 0.3, 0.3, plastic(potCols[i])); fl.position.set(x, 1.05, z); scene.add(fl); });
  // fence along the yard front
  for (let i = 0; i < 12; i++) { if (i >= 4 && i <= 7) continue; const f = box(0.14, 0.9, 0.14, plastic(0xe9e2d0)); f.position.set(-5.5 + i * 1.0, 0.45, 4.3); scene.add(f); }
  for (const s of [-1, 1]) { const rail = box(3.6, 0.1, 0.1, plastic(0xe9e2d0)); rail.position.set(s * 3.8, 0.65, 4.3); scene.add(rail); }
  // crates + barrel beside warung
  const crate = box(0.7, 0.7, 0.7, plastic(P.woodLight)); crate.position.set(-3.1, 0.35, -2.6); scene.add(crate);
  const crate2 = box(0.6, 0.6, 0.6, plastic(P.wood)); crate2.position.set(-3.1, 1.0, -2.5); crate2.rotation.y = 0.3; scene.add(crate2);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), plastic(0x3a86ff)); barrel.position.set(3.3, 0.45, -2.6); barrel.castShadow = true; scene.add(barrel);
  // bicycle (simple)
  const bike = new THREE.Group(); bike.position.set(-3.9, 0, 0.2); bike.rotation.y = 0.4; scene.add(bike);
  for (const x of [-0.5, 0.5]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 14), plastic(0x222222)); wh.position.set(x, 0.37, 0); bike.add(wh); }
  const frame = box(1.0, 0.06, 0.06, plastic(0xff4d6d)); frame.position.set(0, 0.55, 0); frame.rotation.z = 0.25; bike.add(frame);
  const seat = box(0.25, 0.08, 0.14, plastic(0x222222)); seat.position.set(-0.2, 0.8, 0); bike.add(seat);
  const hb = box(0.06, 0.06, 0.5, plastic(0x888888)); hb.position.set(0.45, 0.85, 0); bike.add(hb);

  // ----- POS RONDA (midground left) -----
  const pr = new THREE.Group(); pr.position.set(-6.2, 0, -4.5); pr.rotation.y = 0.35; scene.add(pr); W.posRonda = pr;
  const prPlat = box(3, 0.4, 3, plastic(P.woodLight)); prPlat.position.y = 0.2; pr.add(prPlat);
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) { const p = box(0.2, 2.4, 0.2, plastic(P.woodDark)); p.position.set(x, 1.6, z); pr.add(p); }
  const prRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.2, 4), plastic(P.tile)); prRoof.position.y = 3.4; prRoof.rotation.y = Math.PI / 4; prRoof.castShadow = true; pr.add(prRoof);
  const kent = box(0.18, 0.7, 0.18, plastic(P.wood)); kent.position.set(1.1, 1.9, 1.2); pr.add(kent);
  const railL = box(2.6, 0.1, 0.1, plastic(P.wood)); railL.position.set(0, 0.9, 1.3); pr.add(railL);
  const prPot = box(0.4, 0.4, 0.4, plastic(0xc8643c)); prPot.position.set(-1.0, 0.6, 1.0); pr.add(prPot);
  const prPlant = box(0.3, 0.5, 0.3, plastic(P.leafLight)); prPlant.position.set(-1.0, 1.05, 1.0); pr.add(prPlant);

  // ----- utility pole + sagging cable + laundry line (midground) -----
  const pole1 = box(0.22, 5.5, 0.22, plastic(P.pole)); pole1.position.set(4.6, 2.75, -1.2); scene.add(pole1);
  const pole2 = box(0.22, 5.5, 0.22, plastic(P.pole)); pole2.position.set(-9.5, 2.75, -1.6); scene.add(pole2);
  const cross = box(0.9, 0.12, 0.12, plastic(P.pole)); cross.position.set(4.6, 5.1, -1.2); scene.add(cross);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(4.6, 5.1, -1.2), new THREE.Vector3(-2.4, 4.3, -1.4), new THREE.Vector3(-9.5, 5.0, -1.6)]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.025, 4, false), plastic(0x222222)));
  const line = new THREE.CatmullRomCurve3([new THREE.Vector3(2.4, 2.4, -1.5), new THREE.Vector3(4.6, 2.2, -1.2)]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(line, 6, 0.015, 4, false), plastic(0xeeeeee)));
  W.laundry = [0xff6b6b, 0x5aa9ff, 0xffd166].map((c, i) => { const cl = new THREE.Group(); cl.position.copy(line.getPoint(0.2 + i * 0.3)); const m = box(0.36, 0.5, 0.04, plastic(c)); m.position.y = -0.25; cl.add(m); scene.add(cl); return cl; });

  // ----- background: house rows, trees, sawah terraces, hills, river, clouds -----
  [house(-11, -9, 0.3, 0xffd6e0, P.tile), house(-15.5, -7, 0.1, 0xd6f5ff, 0x5a7d9a, 3.4, 3, 2.6), house(9, -10, -0.4, 0xfff3b0, P.tileDark, 3.2, 3.6, 2.4), house(13.5, -8, -0.2, 0xd8ffd0, 0x5a7d9a), house(-19, -12, 0.6, 0xffe0c0, P.tile, 2.6, 2.6, 2)].forEach((h) => scene.add(h));
  [[-4.2, -8, 1.1, false], [6.5, -6.5, 1.0, false], [-8.5, 2.5, 0.9, false], [7.5, 3.5, 1.0, true], [11.5, -2, 1.1, true], [-13, -2.5, 1.0, false], [16, -4, 1.2, true], [-6.5, -14, 1.3, false], [3, -14, 1.2, false]].forEach(([x, z, s, p]) => scene.add(tree(x, z, s, p)));
  // sawah terraces (stepped) in the back
  for (let i = 0; i < 6; i++) { const w = 60, d = 6, y = i * 0.7; const ter = box(w, 0.7 + y, d, plastic(i % 2 ? 0x7fd36a : 0x5fc252)); ter.position.set(0, (0.7 + y) / 2, -20 - i * 5.2); ter.receiveShadow = true; scene.add(ter); const wat = box(w - 2, 0.1, d - 1.2, plastic(0x9fe3ff)); wat.position.set(0, 0.7 + y + 0.02, -20 - i * 5.2); scene.add(wat); for (let r = 0; r < 14; r++) { const row = box(w - 3, 0.3, 0.3, plastic(0x4ea84a)); row.position.set(0, 0.7 + y + 0.2, -22.5 - i * 5.2 + r * 0.38); scene.add(row); } }
  // hills
  [[-25, -48, 14, 9], [0, -55, 20, 12], [28, -50, 16, 10], [-45, -40, 12, 7], [48, -42, 12, 8]].forEach(([x, z, w, h], i) => { const hl = box(w, h, w * 0.8, plastic(i % 2 ? 0x5bb86a : 0x4aa35c)); hl.position.set(x, h / 2 - 1, z); scene.add(hl); const cap = box(w * 0.6, h * 0.5, w * 0.5, plastic(0x6fcf7a)); cap.position.set(x, h - 0.5, z); scene.add(cap); });
  // river on the right
  const river = box(5, 0.1, 80, plastic(P.water)); river.position.set(12.5, 0.02, -10); scene.add(river); W.river = river;
  W.ripples = []; for (let i = 0; i < 24; i++) { const r = box(0.8, 0.04, 0.3, plastic(P.waterLight)); r.position.set(11 + (i * 0.73 % 3.2), 0.09, 8 - i * 1.9); scene.add(r); W.ripples.push(r); }
  for (const s of [-1, 1]) { const bank = box(0.8, 0.3, 80, plastic(P.dirt)); bank.position.set(12.5 + s * 2.7, 0.1, -10); scene.add(bank); }
  // boulders + cones
  [[-5.5, 2.8, 0.5], [5.2, 3.2, 0.4], [-7.5, -0.5, 0.6]].forEach(([x, z, s]) => { const b = box(s, s * 0.7, s, plastic(P.stone)); b.position.set(x, s * 0.35, z); b.rotation.y = x; scene.add(b); });
  // clouds (drift)
  W.clouds = []; const cm = plastic(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.15 });
  for (let i = 0; i < 7; i++) { const cg = new THREE.Group(); const bx = -30 + i * 10 + (i % 2) * 4, by = 14 + (i % 3) * 2.5, bz = -25 - (i % 4) * 8; cg.position.set(bx, by, bz); for (let j = 0; j < 4; j++) { const c = box(2.2 + (j % 2), 1.3, 1.6, cm); c.castShadow = false; c.position.set(j * 1.6 - 2.4, (j % 2) * 0.6, (j % 3) * 0.4); cg.add(c); } scene.add(cg); W.clouds.push(cg); }
  // birds (tiny block V's) far away
  W.birds = []; for (let i = 0; i < 3; i++) { const b = new THREE.Group(); const w1 = box(0.4, 0.05, 0.12, plastic(0x222222)), w2 = box(0.4, 0.05, 0.12, plastic(0x222222)); w1.position.x = -0.2; w2.position.x = 0.2; w1.rotation.z = 0.5; w2.rotation.z = -0.5; b.add(w1, w2); b.position.set(-10 + i * 6, 9 + i, -30); scene.add(b); W.birds.push(b); }

  // ----- GOLD BLOCK easter egg (hidden until cued) -----
  W.gold = box(0.5, 0.5, 0.5, plastic(P.gold, { emissive: 0xffb300, emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.4 })); W.gold.visible = false; scene.add(W.gold);

  // living-set update
  W.update = (t) => {
    W.clouds.forEach((c, i) => { c.position.x += 0; c.position.x = (-30 + i * 10 + (i % 2) * 4) + t * 0.18 * (1 + (i % 2) * 0.3); });
    W.laundry.forEach((l, i) => { l.rotation.x = Math.sin(t * 2.1 + i) * 0.25; l.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.08; });
    W.ripples.forEach((r, i) => { r.position.z += 0; r.position.z = (8 - i * 1.9) + ((t * 0.6 + i * 0.37) % 1.9); });
    W.birds.forEach((b, i) => { b.position.x = -10 + i * 6 + t * 0.8; b.position.y = 9 + i + Math.sin(t * 3 + i) * 0.2; });
  };
  return W;
}

// ---------- PROPS ----------
export function iceCream(scoopColor = 0xffb6d9) { // cone + scoop in a bowl-free form (for hands / test boxes)
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 6), plastic(0xd9a066)); cone.rotation.x = Math.PI; cone.position.y = 0.15; cone.castShadow = true; g.add(cone);
  const scoop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), plastic(scoopColor)); scoop.position.y = 0.36; scoop.castShadow = true; g.add(scoop);
  const scoop2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), plastic(0xfff1d6)); scoop2.position.y = 0.55; scoop2.castShadow = true; g.add(scoop2);
  const cherry = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), plastic(0xff2d55)); cherry.position.y = 0.68; g.add(cherry);
  g.userData = { scoop, scoop2, cherry, cone };
  return g;
}
export function bowl() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.16, 12, 1, true), plastic(0x5ad6ff, { side: THREE.DoubleSide })); b.position.y = 0.08; b.castShadow = true; g.add(b);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12), plastic(0x3bb8e6)); base.position.y = 0.01; g.add(base);
  const spoon = box(0.04, 0.02, 0.3, plastic(0xdddddd)); spoon.position.set(0.35, 0.02, 0.05); spoon.rotation.y = 0.5; g.add(spoon);
  const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12), plastic(0xfff8ec, { roughness: 0.25 })); puddle.position.y = 0.03; g.add(puddle);
  const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 10), plastic(0xfff8ec, { roughness: 0.25 })); drip.position.set(0.3, 0.0, -0.1); drip.scale.set(1.4, 1, 0.9); g.add(drip);
  g.userData = { puddle, drip }; return g;
}
export function testBox(label) { // open-top test box with a readable label
  const g = new THREE.Group(); const col = label === 'A' ? 0xff8a1f : 0x3a86ff;
  const floor = box(0.9, 0.08, 0.9, plastic(0xbfd8e6)); floor.position.y = 0.04; g.add(floor);
  const walls = [];
  for (const [x, z, w, d] of [[0, -0.43, 0.9, 0.06], [-0.43, 0, 0.06, 0.9], [0.43, 0, 0.06, 0.9]]) { const wl = box(w, 0.5, d, plastic(col)); wl.position.set(x, 0.33, z); g.add(wl); walls.push(wl); }
  const front = box(0.9, 0.16, 0.06, plastic(col)); front.position.set(0, 0.16, 0.43); g.add(front);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: makeTextTexture('KOTAK ' + label, { w: 512, h: 256, font: 'bold 150px Baloo2', border: null, bg: '#ffffff', fg: label === 'A' ? '#c45a00' : '#1d4fb8' }), roughness: 0.6 })); lab.position.set(0, 0.16, 0.465); lab.scale.setScalar(0.7); g.add(lab);
  const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 12), plastic(0xfff3dc, { roughness: 0.2 })); puddle.position.y = 0.095; puddle.scale.set(0.001, 1, 0.001); g.add(puddle);
  const ice = iceCream(label === 'A' ? 0xffb6d9 : 0xffb6d9); ice.position.y = 0.08; g.add(ice);
  g.userData = { floor, walls, front, lab, puddle, ice }; return g;
}
export function roofKit() { // 4 posts + red roof for Kotak B
  const g = new THREE.Group(); const posts = [];
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { const p = box(0.08, 1.1, 0.08, plastic(0x9a6a3e)); p.position.set(x, 0.55, z); g.add(p); posts.push(p); }
  const roof = box(1.5, 0.12, 1.5, plastic(0xd9472e)); roof.position.y = 1.15; g.add(roof);
  const roof2 = box(1.1, 0.12, 1.1, plastic(0xb8341e)); roof2.position.y = 1.27; g.add(roof2);
  g.userData = { posts, roof, roof2 }; return g;
}
export function ghost() { // "HANTU ES" — cute blocky ice ghost with ice-cream teeth
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xeaf8ff, transparent: true, opacity: 0.85, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.7), m); body.position.y = 0.6; g.add(body);
  for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.7), m); w.position.set(-0.3 + i * 0.3, 0.05 - (i % 2) * 0.1, 0); g.add(w); }
  for (const s of [-1, 1]) { const e = box(0.16, 0.2, 0.05, plastic(0x111111)); e.position.set(s * 0.2, 0.78, 0.36); g.add(e); }
  const mouth = box(0.42, 0.16, 0.05, plastic(0x2a1030)); mouth.position.set(0, 0.42, 0.36); g.add(mouth);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 5), plastic(i % 2 ? 0xffb6d9 : 0xfff1d6)); t.rotation.x = Math.PI; t.position.set(-0.15 + i * 0.1, 0.46, 0.39); g.add(t); }
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 0.22), m); a.position.set(s * 0.6, 0.55, 0.1); a.rotation.z = -s * 0.6; g.add(a); }
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.4, 6), plastic(0xd9a066)); hat.position.set(0.1, 1.28, 0); hat.rotation.z = 0.2; g.add(hat);
  g.userData = { mat: m }; return g;
}
export function book() { // Luna's BUKU KOTAK: blue box that opens into two halves + hologram plane
  const g = new THREE.Group();
  const halfL = new THREE.Group(), halfR = new THREE.Group(); g.add(halfL, halfR);
  const cL = box(0.16, 0.035, 0.24, plastic(0x2f6df6)); cL.position.x = -0.08; halfL.add(cL);
  const cR = box(0.16, 0.035, 0.24, plastic(0x2f6df6)); cR.position.x = 0.08; halfR.add(cR);
  const pL = box(0.15, 0.02, 0.22, plastic(0xfffaf0)); pL.position.set(-0.08, 0.025, 0); halfL.add(pL);
  const pR = box(0.15, 0.02, 0.22, plastic(0xfffaf0)); pR.position.set(0.08, 0.025, 0); halfR.add(pR);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ map: makeTextTexture('?', { w: 128, h: 128, font: 'bold 100px Baloo2', bg: '#2f6df6', fg: '#ffffff', border: null }), roughness: 0.5 })); q.rotation.x = -Math.PI / 2; q.position.set(0.08, 0.019, 0); halfR.add(q);
  const spine = box(0.03, 0.04, 0.24, plastic(0x1d4fb8)); g.add(spine);
  g.userData = { halfL, halfR, open: (k) => { halfL.rotation.z = k * Math.PI * 0.95; halfR.rotation.z = -k * Math.PI * 0.95; } };
  return g;
}
export function diagramTexture() { // cyan hologram diagram: PANAS → es krim → MELELEH → air
  const S = 768; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  x.clearRect(0, 0, S, S); x.strokeStyle = '#4df0ff'; x.fillStyle = '#4df0ff'; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = 'rgba(77,240,255,0.35)'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * S / 8, 0); x.lineTo(i * S / 8, S); x.stroke(); x.beginPath(); x.moveTo(0, i * S / 8); x.lineTo(S, i * S / 8); x.stroke(); }
  x.strokeStyle = '#4df0ff'; x.lineWidth = 9; x.strokeRect(14, 14, S - 28, S - 28);
  // sun
  x.fillStyle = '#ffe15a'; x.strokeStyle = '#ffe15a'; x.beginPath(); x.arc(150, 150, 60, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; x.beginPath(); x.moveTo(150 + Math.cos(a) * 78, 150 + Math.sin(a) * 78); x.lineTo(150 + Math.cos(a) * 108, 150 + Math.sin(a) * 108); x.stroke(); }
  // heat waves toward ice cream
  x.strokeStyle = '#ff8a1f'; x.lineWidth = 8; for (let k = 0; k < 3; k++) { x.beginPath(); for (let i = 0; i <= 20; i++) { const px = 240 + i * 11, py = 150 + k * 48 + Math.sin(i * 0.9) * 14; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
  x.fillStyle = '#ff8a1f'; x.font = 'bold 60px Baloo2'; x.textAlign = 'center'; x.fillText('PANAS', 355, 100);
  // ice cream (center right)
  x.fillStyle = '#d9a066'; x.beginPath(); x.moveTo(560, 230); x.lineTo(640, 230); x.lineTo(600, 360); x.closePath(); x.fill();
  x.fillStyle = '#ffb6d9'; x.beginPath(); x.arc(600, 215, 52, 0, Math.PI * 2); x.fill();
  // arrow down
  x.strokeStyle = '#4df0ff'; x.lineWidth = 10; x.beginPath(); x.moveTo(600, 380); x.lineTo(600, 470); x.stroke(); x.beginPath(); x.moveTo(570, 445); x.lineTo(600, 480); x.lineTo(630, 445); x.stroke();
  // puddle + drops
  x.fillStyle = '#fff8ec'; x.beginPath(); x.ellipse(600, 540, 120, 36, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#8fd6ff'; for (const [dx, dy] of [[520, 500], [680, 505], [600, 520]]) { x.beginPath(); x.moveTo(dx, dy - 24); x.quadraticCurveTo(dx + 18, dy + 6, dx, dy + 14); x.quadraticCurveTo(dx - 18, dy + 6, dx, dy - 24); x.fill(); }
  // keyword (appearance #2 of MELELEH)
  x.fillStyle = '#4df0ff'; x.font = 'bold 118px Baloo2'; x.textAlign = 'center'; x.fillText('MELELEH', S / 2, 690);
  x.font = 'bold 44px Baloo2'; x.fillStyle = '#ffffff'; x.fillText('es krim + panas = air', S / 2, 740);
  // glow
  x.globalAlpha = 0.5; x.filter = 'blur(8px)'; x.drawImage(c, 0, 0); x.filter = 'none'; x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function logoStage() { // STINGER stage far below the world: pastel backdrop + 3D question box
  const g = new THREE.Group(); g.position.set(0, -300, 0);
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(40, 70), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); bg.position.z = -8; g.add(bg);
  // confetti blocks
  const cols = [0xff6b6b, 0x5aa9ff, 0x5ad66f, 0xc77dff, 0xff9f43]; const conf = [];
  for (let i = 0; i < 26; i++) { const b = box(0.3, 0.3, 0.3, plastic(cols[i % 5])); b.castShadow = false; b.position.set(-4 + (i * 2.17 % 8), -6 + (i * 1.73 % 12), -4 + (i % 3)); b.userData.seed = i; g.add(b); conf.push(b); }
  const faceTex = makeTextTexture('?', { w: 256, h: 256, font: 'bold 200px Baloo2', bg: '#ff8a1f', fg: '#ffffff', border: '#ffffff' });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5 })); cube.castShadow = false; g.add(cube);
  const l = new THREE.DirectionalLight(0xffffff, 1.6); l.position.set(3, 6, 8); g.add(l); const a = new THREE.AmbientLight(0xffffff, 0.8); g.add(a);
  g.userData = { cube, conf }; return g;
}
