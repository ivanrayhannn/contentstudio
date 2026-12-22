#!/bin/bash
# VO Episode 10 (finale) — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep10_01_bima_hidup     id+m3 80 185 "Adonannya hidup!"
gen ep10_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep10_03_bima_kaki      id+m3 75 200 "Rotinya punya kaki, mau kabur!"
gen ep10_04_pakblok_hint   id+m7 28 195 "Rahasianya ragi. Coba satu pakai, satu tidak."
gen ep10_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep10_06_luna_setup     id+f2 55 232 "Botol A: gula dan air hangat. Botol B: sama, tambah ragi. Pasang balon!"
gen ep10_07_luna_makan     id+f2 55 205 "Ada yang makan gulanya."
gen ep10_08_bima_balon     id+m3 75 205 "Balon B menggelembung sendiri!"
gen ep10_09_luna_jawab     id+f2 55 242 "Ragi itu makhluk kecil. Dia makan gula dan mengeluarkan gas. Gas itulah yang membuat adonan dan balon mengembang."
gen ep10_10_pakblok_final  id+m7 28 215 "Masih kurang satu tim untuk menyalakannya."
