# EP 10 — Asset Checklist (Gate 2, internal)

| Aset | Status | Sumber |
|---|---|---|
| Bima, Luna, Pak Blok (builder + 6 ekspresi, blink) | ADA | lib/avatar.js createHuman |
| Kwek (LED normal/blink/happy/q/sad/panic) | ADA | lib/avatar.js createKwek |
| Warung Pak Blok (meja, rak, lampion, papan nama), meja uji + bangku, dunia Blokmerta (awan, burung, jemuran, sungai, pot bunga — pot (3.2,0.9) dipindah ke (4.4,2.4) agar jalur roti bebas) | ADA | lib/world.js |
| Baskom adonan (bowl 1.5×) + adonan silinder krem yang naik + tutup miring | ADA (baru, verifikasi still 0.03/1.2/2.0) | ep10/scene.js |
| Toples RAGI (label canvas) mengikuti tangan kiri Pak Blok lalu di meja | ADA (still 9.8/12.0) | ep10/scene.js |
| Roti berkaki (loaf + mata + mulut + 2 kaki sepatu biru) | ADA (still 7.9/8.3) | ep10/scene.js bread() |
| Botol A/B kaca transparan + cairan + leher + balon (merah lemas / biru membesar) + gelembung + butiran ragi | ADA (still 14.5/16.9/19.2/20.8) | ep10/scene.js bottle() |
| Label A / B di meja | ADA | labelPlane |
| Hologram GAS (gula → ragi → gelembung → balon/adonan; teks GAS) | ADA (still 25.0) | gasDiagramTexture |
| MESIN TANYA emas raksasa (badan 7×7, pita, 2 pipa, kubus ? berputar, 2 slot, papan "MESIN TANYA", lampu merah) | ADA (still 28.3/28.55/29.0) | mesinTanya() |
| Blok emas W.gold (easter egg + terbang ke slot) | ADA | lib/world.js |
| Logo stage + confetti | ADA | lib/world.js logoStage |
| VO 10 baris espeak-ng (Bima id+m3, Luna id+f2, Pak Blok id+m7, jingle id+f4) + envelopes | ADA | audio/vo-ep10.sh |
| Musik bed ukulele+marimba, jingle | ADA | audio/synth.js |
| SFX: blub crack tok step kwek_q kwek_panic pop whoosh boing kwek kwek_long buyar page ding plop spray sparkle bubbles riser kwek_happy holo bigsticker chime rumble_in thunder_far clank beep | ADA (62 cue) | audio/sfx |
| Overlay: judul 2 baris, tag EP 10, caption per kata, label kecil, stiker, teks outro | ADA | lib/overlay.js |
