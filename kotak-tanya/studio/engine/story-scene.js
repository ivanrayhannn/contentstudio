// KOTAK TANYA — adegan generik dari storyboard (deterministic render(t)).
// Dibuat oleh studio/generate.py: blok STORY di bawah diisi dari storyboard proyek; sisanya mesin yang sama untuk semua video.
// Dunia & tokoh dari lib/world.js dan lib/avatar.js (sama dengan Episode 1), kamera per adegan dari shot/place/fokus pembicara.
import * as THREE from '/node_modules/three/build/three.module.js';
import { createHuman, createKwek, idle, walk, blinkOn, kwekRun, kwekIdle, ease, seg, lerp, clamp01 } from '/lib/avatar.js';
import { buildWorld, testBox, roofKit, logoStage } from '/lib/world.js';
import * as OV from '/lib/overlay.js';

const STORY = /*STORY*/{}/*END*/;

const fovFor = (mm) => 2 * Math.atan(Math.tan(Math.atan(18 / mm)) * 16 / 9) * 180 / Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a.clone().lerp(b, k);
// posisi tokoh per tempat (x, z) — mengikuti tata letak dunia: meja di (1.7,-0.5), warung di z≈-3, kotak percobaan di z≈0.6
const SPOTS = {
  meja:    { bima: [0.6, 1.4], luna: [-0.9, 1.2], pakblok: [0.2, -3.3], kwek: [1.7, -1.35, 0.47], face: 'cam' },
  warung:  { bima: [0.55, -1.7], luna: [-0.7, -1.8], pakblok: [0.2, -3.3], kwek: [1.5, -1.5, 0], face: 'blok' },
  halaman: { bima: [1.1, 2.3], luna: [-1.1, 2.1], pakblok: [0.2, -3.3], kwek: [0.05, 2.75, 0], face: 'cam' },
  kotak:   { bima: [-1.5, 1.6], luna: [-0.35, 1.7], pakblok: [0.2, -3.3], kwek: [-2.5, 1.7, 0], face: 'kotak' },
};
const SHOT = { close: { d: 1.7, h: 0.32, mm: 70 }, medium: { d: 2.7, h: 0.5, mm: 50 }, wide: { d: 5.0, h: 1.6, mm: 32 } };
const KWEK_LED = { senyum: 'normal', senang: 'happy', kaget: 'panic', serius: 'sus' };
const MOVE = 0.9; // detik berjalan saat pindah tempat

export async function init(canvas, data) {
  const { timeline, env } = data;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(OV.W, OV.H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(60, 9 / 16, 0.05, 400);
  const W = buildWorld(scene);
  const cast = { bima: createHuman('bima'), luna: createHuman('luna'), pakblok: createHuman('pakblok') }; const kwek = createKwek();
  for (const c of Object.values(cast)) scene.add(c.group); scene.add(kwek.group);
  const boxA = testBox('A'), boxB = testBox('B'), roofB = roofKit(); boxA.position.set(-1.9, 0.04, 0.6); boxB.position.set(-0.5, 0.04, 0.6); roofB.position.set(-0.5, 0.04, 0.6); scene.add(boxA, boxB, roofB);
  const logo = logoStage(); scene.add(logo);
  const ov = document.createElement('canvas'); ov.width = OV.W; ov.height = OV.H; const ctx = ov.getContext('2d');
  const out = document.createElement('canvas'); out.width = OV.W; out.height = OV.H; const octx = out.getContext('2d');
  const vo = timeline.vo.map((v) => ({ ...v, dur: (env[v.id] || []).length / 30 }));
  const mouthFor = (speaker, t) => { for (const v of vo) { if (v.speaker === speaker && t >= v.t && t < v.t + v.dur) { const f = Math.floor((t - v.t) * 30); return (env[v.id] || [])[f] || 0; } } return 0; };
  const speakingLine = (t) => vo.find((v) => v.speaker !== 'jingle' && t >= v.t && t < v.t + v.dur + 0.15);
  const scenes = STORY.scenes; const last = scenes[scenes.length - 1]; const T_END = last.t1; const T_LOGO = STORY.logo_t ?? T_END;
  const sceneAt = (t) => { for (let i = scenes.length - 1; i >= 0; i--) if (t >= scenes[i].t0) return [scenes[i], i]; return [scenes[0], 0]; };
  const spotOf = (sc, who) => { const s = SPOTS[sc.place] || SPOTS.meja; const p = s[who]; return { x: p[0], z: p[1], y: p[2] || 0 }; };
  let extras = null; const infoAt = (t) => { const [sc, i] = sceneAt(t); return { sc, i, k: seg(t, sc.t0, sc.t1), focus: focusOf(sc, t), logo: t >= T_LOGO }; };
  let damp = {}; const smoothAngle = (key, target, k = 0.25) => { if (damp[key] === undefined) damp[key] = target; let d = target - damp[key]; d = Math.atan2(Math.sin(d), Math.cos(d)); damp[key] += d * k; return damp[key]; };
  const faceAngle = (from, tx, tz) => Math.atan2(tx - from.x, tz - from.z);

  // posisi tokoh: diam di spot adegan; berjalan MOVE detik bila spot adegan ini beda dari sebelumnya
  function placeOf(i, sc, who, t) {
    const cur = spotOf(sc, who); const prev = i > 0 ? spotOf(scenes[i - 1], who) : cur;
    const k = ease.io(seg(t, sc.t0, sc.t0 + MOVE)); const moving = (Math.hypot(cur.x - prev.x, cur.z - prev.z) > 0.05) && k < 1;
    return { x: lerp(prev.x, cur.x, k), z: lerp(prev.z, cur.z, k), y: lerp(prev.y, cur.y, k), moving, dx: cur.x - prev.x, dz: cur.z - prev.z };
  }
  function focusOf(sc, t) { const l = speakingLine(t); if (l && l.speaker !== 'narator' && l.speaker !== 'jingle') return l.speaker; return sc.focus || 'bima'; }
  function headPos(who, i, sc, t) { const p = placeOf(i, sc, who, t); return V(p.x, who === 'kwek' ? p.y + 0.55 : 1.15, p.z); }

  function cameraAt(t) {
    const [sc, i] = sceneAt(t); const sh = SHOT[sc.shot] || SHOT.medium; const who = focusOf(sc, t);
    const target = headPos(who, i, sc, t); const k = seg(t, sc.t0, sc.t1); const d = sh.d * (1 - 0.08 * ease.io(k));  // push-in pelan
    const side = (i % 2 ? 1 : -1) * (sc.shot === 'close' ? 0.35 : 0.6);
    let pos = V(target.x + side, target.y + sh.h, target.z + d); let look = target.clone();
    if (sc.shot === 'wide') { look = V((target.x + 0) / 2, 0.9, target.z - 0.6); pos = V(target.x * 0.4 + side * 1.5, 2.6, target.z + d); }
    if (who === 'kwek' && sc.shot !== 'wide') { pos.y = target.y + 0.25 + sh.h * 0.4; }
    if (t >= T_LOGO) { const kk = seg(t, T_LOGO, T_LOGO + 2.5); pos = V(Math.sin(kk * 1.2) * 0.8, -300 + 0.2, 7.5 - kk * 0.8); look = V(0, -300, 0); return { pos, look, fov: fovFor(50) }; }
    pos.x += Math.sin(t * 1.7) * 0.006 + Math.sin(t * 2.9) * 0.004; pos.y += Math.sin(t * 2.3 + 1) * 0.005; look.x += Math.sin(t * 1.3) * 0.004;
    return { pos, look, fov: fovFor(sh.mm) };
  }

  function update(t) {
    W.update(t); W.sun.intensity = 2.2; W.sun.color.setHex(0xfff2d6); W.setSun(V(0.55, 0.8, 0.45).normalize()); W.gold.visible = false;
    const [sc, i] = sceneAt(t); const spots = SPOTS[sc.place] || SPOTS.meja; const focus = focusOf(sc, t); const ft = headPos(focus, i, sc, t);
    const camP = cameraAt(t).pos;
    logo.userData.cube.rotation.set(0.4 + Math.sin(t) * 0.2, t * 1.4, 0.1); logo.userData.cube.scale.setScalar(t >= T_LOGO ? ease.back(seg(t, T_LOGO, T_LOGO + 0.5)) : 1);
    logo.userData.conf.forEach((b) => { const s = b.userData.seed; b.rotation.set(t * (0.5 + s * 0.05), t * 0.7, 0); b.position.y = -6 + ((s * 1.73 + t * (0.6 + s * 0.03)) % 12); });
    const show = sc.place === 'kotak' || scenes.some((s) => s.place === 'kotak'); boxA.visible = boxB.visible = roofB.visible = show;
    for (const [id, av] of Object.entries(cast)) {
      av.resetPose(); const p = placeOf(i, sc, id, t); av.group.position.set(p.x, 0, p.z); const P = av.parts; const m = mouthFor(id, t);
      const present = sc.cast.includes(id) || id === 'pakblok'; av.group.visible = present;
      if (!present) continue;
      let yaw;
      if (p.moving) { yaw = Math.atan2(p.dx, p.dz); walk(av, t, 1, 2.0); }
      else {
        idle(av, t, id === 'bima' ? 0 : id === 'luna' ? 1.7 : 3.1);
        const faceCam = spots.face === 'cam' || focus === id; const tgt = faceCam ? camP : (spots.face === 'blok' ? V(0.2, 0, -3.3) : V(-1.2, 0, 0.6));
        yaw = faceAngle(av.group.position, focus === id ? camP.x : tgt.x, focus === id ? camP.z : tgt.z);
        if (focus !== id && focus !== 'narator') { yaw = faceAngle(av.group.position, ft.x, ft.z); }
        yaw = smoothAngle('yaw_' + id, yaw, 0.2);
        if (m > 0) { // bicara: gestur tangan + anggukan ringan
          P.armR.rotation.x = -0.9 - 0.3 * Math.sin(t * 6.3); P.armR.rotation.z = -0.25; P.headP.rotation.x = Math.sin(t * 4.1) * 0.05; P.torsoG.rotation.x = 0.03;
          if (sc.mood === 'kaget') { P.armL.rotation.x = -2.2; P.armR.rotation.x = -2.2; P.armL.rotation.z = 0.4; P.armR.rotation.z = -0.4; }
          if (sc.mood === 'senang') { P.armL.rotation.x = -0.6 - 0.3 * Math.sin(t * 6.3 + 1); P.armL.rotation.z = 0.3; }
        } else if (focus !== id) { P.headP.rotation.x = 0.05; }
      }
      av.group.rotation.y = yaw;
      const expr = m > 0 || focus === id ? sc.mood : (sc.mood === 'kaget' ? 'kaget' : 'senyum');
      av.setFace(expr, m, blinkOn(t, id === 'bima' ? 0 : id === 'luna' ? 1.7 : 3.1, id === 'luna' ? 4.1 : 3.7));
    }
    cast.pakblok.group.position.y = 0.25;  // di balik konter
    { kwek.resetPose(); const K = kwek.parts; const p = placeOf(i, sc, 'kwek', t); kwek.group.position.set(p.x, p.y, p.z); kwek.group.visible = sc.cast.includes('kwek');
      let led = KWEK_LED[sc.mood] || 'normal';
      if (p.moving) { kwek.group.rotation.y = smoothAngle('kw', Math.atan2(p.dx, p.dz), 0.3); kwekRun(kwek, t, 0.9, 3.2); }
      else { kwek.group.rotation.y = smoothAngle('kw', faceAngle(kwek.group.position, focus === 'kwek' ? camP.x : ft.x, focus === 'kwek' ? camP.z : ft.z), 0.2); kwekIdle(kwek, t, 0.4); }
      const q = STORY.kwek.find((c) => t >= c.t && t < c.t + 0.9);
      if (q) { led = q.led; const k = ease.back(seg(t, q.t, q.t + 0.25)); K.wingL.rotation.z = -1.4 * k; K.wingR.rotation.z = 1.4 * k; K.bodyG.position.y = 0.05 + 0.08 * k * Math.abs(Math.sin(t * 18)); }
      if (blinkOn(t, 0.9, 3.3) && !q) led = 'blink';
      kwek.setLed(led); }
    extras?.update?.(t, infoAt(t));
    const base = cameraAt(t); const c = (t < T_LOGO && extras?.camera?.(t, base, infoAt(t))) || base; cam.position.copy(c.pos); cam.lookAt(c.look); cam.fov = c.fov; cam.updateProjectionMatrix();
    W.sun.target.position.set(c.look.x, 0, c.look.z); if (t >= T_LOGO) W.sun.target.position.set(0, -300, 0);
  }

  function overlay(t) {
    ctx.clearRect(0, 0, OV.W, OV.H);
    const [sc] = sceneAt(t);
    if (STORY.title_lines?.length && t < scenes[0].t1) { const longest = Math.max(...STORY.title_lines.map((l) => l.length)); OV.drawTitle(ctx, STORY.title_lines, t, scenes[0].t0 + 0.1, { size: Math.max(44, Math.min(92, Math.floor(620 / (longest * 0.58)))), y: 165 }); }
    if (t >= scenes[0].t1 && t < T_LOGO && STORY.tag) OV.drawEpisodeTag(ctx, STORY.tag, t, scenes[0].t1);
    vo.forEach((v, i) => { if (v.speaker === 'jingle') return; const nx = vo[i + 1]; if (nx && t >= nx.t) return; OV.drawCaption(ctx, { text: v.caption || v.text, words: v.words, t0: v.t, dur: v.dur }, t, { y: 940 }); });
    for (const st of STORY.stickers) if (t >= st.t && t < st.t + 1.6) OV.drawSticker(ctx, st.text, t, st.t, { x: 360, y: 430, size: st.text.length > 10 ? 72 : 100, rot: -0.07, hold: 1.3 });
    if (t >= T_LOGO) OV.drawLogo(ctx, t, T_LOGO + 0.05);
    if (STORY.cta && t >= T_END - 3 && t < T_LOGO) OV.drawSmall(ctx, STORY.cta, t, T_END - 3, { x: 40, y: 165, size: 28, fill: '#ffe15a' });
    if (t < T_LOGO) extras?.overlay?.(ctx, t, infoAt(t));
  }

  // epNN/extras.js (opsional): properti, gerak, dan kamera khusus untuk satu video — ditulis Claude, lihat studio/routine/PANDUAN.md
  if (STORY.extras) extras = await (await import('./extras.js')).default({ THREE, scene, world: W, cast, kwek, boxes: { boxA, boxB, roofB }, vo, scenes, OV, V, fovFor, ease, seg, lerp, clamp01, headPos: (who, t) => { const [sc, i] = sceneAt(t); return headPos(who, i, sc, t); }, spotOf });

  return {
    renderFrame(t, opts = {}) {
      update(t); renderer.render(scene, cam); if (opts.overlay === false) ctx.clearRect(0, 0, OV.W, OV.H); else overlay(t);
      octx.drawImage(canvas, 0, 0); octx.drawImage(ov, 0, 0);
      return out.toDataURL('image/jpeg', 0.93);
    },
    scene, cam,
  };
}
