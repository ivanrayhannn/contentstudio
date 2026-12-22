#!/bin/bash
# VO Episode 6 — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep06_01_bima_sedih     id+m3 75 170 "Kenapa yang ini sedih?!"
gen ep06_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep06_03_bima_kangen    id+m3 75 200 "Dia kangen temannya yang di luar!"
gen ep06_04_pakblok_hint   id+m7 28 195 "Dua-duanya disiram. Bedanya cuma satu."
gen ep06_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep06_06_luna_setup     id+f2 55 220 "Kotak A dekat jendela. Kotak B di lemari tertutup. Disiram sama banyak."
gen ep06_07_bima_pucat     id+m3 75 200 "Yang di lemari pucat, miring cari cahaya!"
gen ep06_08_luna_jawab     id+f2 55 232 "Air saja tidak cukup. Tanaman masak makanannya sendiri dari cahaya matahari. Tanpa cahaya, dia kelaparan!"
for f in ep06_*.wav; do printf "%-26s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
