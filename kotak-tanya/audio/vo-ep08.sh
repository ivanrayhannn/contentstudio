#!/bin/bash
# VO Episode 8 — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep08_01_pakblok_loh    id+m7 28 185 "Loh? Sendokku ke mana?!"
gen ep08_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep08_03_bima_lapar     id+m3 75 200 "Blok itu lapar, dia makan sendok!"
gen ep08_04_pakblok_hint   id+m7 28 195 "Coba tempel ke benda lain. Semua nempel?"
gen ep08_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep08_06_luna_setup     id+f2 55 222 "Sendok logam, nempel. Kayu, tidak. Plastik, tidak. Paku, nempel keras!"
gen ep08_07_luna_kutub     id+f2 55 215 "Ujung yang ini tarik, ujung satunya dorong!"
gen ep08_08_bima_kwek      id+m3 75 205 "Kwek! Paruhmu ketarik!"
gen ep08_09_luna_jawab     id+f2 55 232 "Blok itu magnet. Magnet hanya menarik benda dari logam tertentu, seperti besi. Kayu dan plastik tidak mau."
