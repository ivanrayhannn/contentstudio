# EP 7 — Asset Checklist (Gate 2)

| Aset | Status | Builder / file |
|---|---|---|
| Bima, Luna, Pak Blok (R6, ekspresi senyum/kaget/serius/senang/sedih) | ADA | lib/avatar.js createHuman |
| Kwek (LED normal/blink/happy/q/sad/panic/dizzy) | ADA | lib/avatar.js createKwek |
| 4 klon Bima (gag barisan peniru) | ADA | createHuman('bima') ×4, ep07/scene.js |
| Gua blok (massa kiri/kanan, lintel, dinding belakang, stalaktit, lantai gelap, puing) + PointLight hangat | ADA | ep07/scene.js cave() |
| Sawah terbuka (petak, air, 100 tunas InstancedMesh, pematang) | ADA | ep07/scene.js paddy() |
| Papan KOTAK A / KOTAK B | ADA | signPost() + makeTextTexture |
| Cincin gelombang suara (30 torus pool; event pergi–pantul–balik, oranye/cyan) | ADA | updateRings() |
| Hologram diagram gema (mulut → gelombang → DINDING → balik → telinga; MEMANTUL) | ADA | echoDiagramTexture() |
| Buku Luna, logo stage, blok emas | ADA | lib/world.js |
| VO 8 baris espeak-ng + 3 gema "halo" (lowpass + volume turun) | ADA | audio/vo-ep07.sh |
| SFX kwek_echo1–3 (baru), whoosh, clap, clap_far, kwek*, pop, boing, buyar, page, ding, tok, sparkle, holo, bigsticker, chime, step | ADA | audio/sfx/ |
| Musik bed + jingle | ADA | audio/ |
