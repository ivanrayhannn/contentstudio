#!/bin/bash
# VO Episode 2 — espeak-ng (profil sama dengan ep01)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep02_01_bima_ikut     id+m3 75 165 "Dia ngikutin aku terus!"
gen ep02_02_jingle        id+f4 70 175 "Satu kotak, satu tanya!"
gen ep02_03_bima_kembar   id+m3 75 200 "Itu kembaranku yang tinggal di tanah!"
gen ep02_04_pakblok_hint  id+m7 28 185 "Lihat, dari mana cahayanya?"
gen ep02_05_luna_coba     id+f2 55 175 "Coba dulu, yuk."
gen ep02_06_luna_setup    id+f2 55 205 "Kotak A pakai lampu. Kotak B gelap total."
gen ep02_07_bima_hilang   id+m3 75 200 "Lampu mati, bayangannya hilang!"
gen ep02_08_luna_jawab    id+f2 55 215 "Badan kita menghalangi cahaya. Tempat yang tidak kena cahaya, itulah bayangan!"
for f in ep02_*.wav; do printf "%-26s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
