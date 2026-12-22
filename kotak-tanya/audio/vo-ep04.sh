#!/bin/bash
# VO Episode 4 — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep04_01_bima_kok       id+m3 75 170 "Kok yang kecil menang?!"
gen ep04_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep04_03_bima_sungai    id+m3 75 200 "Sungainya nggak suka batu!"
gen ep04_04_pakblok_hint   id+m7 28 185 "Coba lihat bentuknya, bukan ukurannya."
gen ep04_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep04_06_luna_setup     id+f2 55 205 "Kotak A batu kecil. Kotak B kayu besar."
gen ep04_07_bima_tenggelam id+m3 75 200 "Yang kecil tenggelam, yang besar ngapung!"
gen ep04_08_luna_mangkuk   id+f2 55 200 "Sekarang batunya kubuat jadi mangkuk."
gen ep04_09_bima_ngapung   id+m3 75 200 "Batunya ngapung!"
gen ep04_10_luna_jawab     id+f2 55 228 "Yang penting bukan besar kecil, tapi berat dibanding airnya. Bentuk lebar bisa terapung karena menyebar ringan di atas air!"
for f in ep04_*.wav; do printf "%-26s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
