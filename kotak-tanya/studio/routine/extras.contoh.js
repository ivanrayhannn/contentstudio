// Properti, gerak, dan kamera khusus video ini. Dipanggil mesin story-scene.js setelah pose bawaan tiap frame.
// Wajib deterministik: hitung semuanya dari t (detik). Jangan pakai Math.random, Date, atau menyimpan keadaan antar-frame.
export default function (k) {
  const { THREE, scene, V, ease, seg, lerp } = k;

  // 1. buat properti sekali di sini, sembunyikan, lalu tampilkan di adegannya
  const contoh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x3aa0ff, roughness: 0.6 }));
  contoh.castShadow = true; contoh.visible = false; scene.add(contoh);

  return {
    // info = { sc, i, k, focus, logo }: adegan aktif, nomornya (mulai 0), kemajuannya 0..1, tokoh yang disorot
    update(t, info) {
      contoh.visible = false;
      if (info.i === 1) { contoh.visible = true; contoh.position.set(1.7, lerp(1.4, 1.0, ease.io(seg(t, info.sc.t0, info.sc.t0 + 0.8))), -0.5); }
    },
    // kembalikan { pos, look, fov } untuk mengganti kamera, atau null untuk memakai kamera bawaan
    camera(t, base, info) { return null; },
    // gambar 2D di atas video (kanvas 720×1280); subtitle sudah digambar di y≈940
    overlay(ctx, t, info) {},
  };
}
