#!/bin/bash
# VO Episode 9 — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep09_01_bima_coklat    id+m3 78 185 "Sungainya jadi cokelat!"
gen ep09_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep09_03_bima_kopi      id+m3 75 200 "Ada yang nyeduh kopi raksasa di hulu!"
gen ep09_04_pakblok_hint   id+m7 28 195 "Lihat bukitnya. Yang gundul, atau yang berumput?"
gen ep09_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep09_06_luna_setup     id+f2 55 222 "Bukit A gundul. Bukit B berumput dan berpohon. Hujannya sama banyak."
gen ep09_07_bima_keruh     id+m3 75 205 "Kolam A keruh! Kolam B tetap jernih!"
gen ep09_08_luna_jawab     id+f2 55 232 "Hujan membawa tanah dari bukit gundul ke sungai, itu namanya erosi. Akar tumbuhan memegang tanah supaya tidak hanyut."
