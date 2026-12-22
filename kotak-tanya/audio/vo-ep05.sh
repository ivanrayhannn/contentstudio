#!/bin/bash
# VO Episode 5 — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep05_01_bima_pelangi   id+m3 75 170 "Pak Blok punya pelangi?!"
gen ep05_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep05_03_bima_selang    id+m3 75 205 "Pak Blok nyimpen pelangi di dalam selang!"
gen ep05_04_pakblok_hint   id+m7 28 195 "Coba lihat, mataharinya ada di mana?"
gen ep05_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep05_06_luna_setup     id+f2 55 215 "Kotak A semprot di tempat teduh. Kotak B membelakangi matahari."
gen ep05_07_bima_teduh     id+m3 75 200 "Yang teduh nggak ada pelangi!"
gen ep05_08_bima_muncul    id+m3 75 185 "Muncul! Hilang! Muncul lagi!"
gen ep05_09_luna_jawab     id+f2 55 232 "Cahaya matahari itu putih, tapi isinya banyak warna. Tetesan air membelokkan cahaya, warnanya terpisah jadi pelangi!"
for f in ep05_*.wav; do printf "%-26s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
