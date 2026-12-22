#!/bin/bash
# VO Episode 3 — espeak-ng (profil sama dengan ep01/ep02)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep03_01_bima_telat    id+m3 75 170 "Kok suaranya telat?!"
gen ep03_02_jingle        id+f4 70 175 "Satu kotak, satu tanya!"
gen ep03_03_bima_malu     id+m3 75 200 "Gunturnya malu, jadi datang belakangan!"
gen ep03_04_pakblok_hint  id+m7 28 185 "Coba, mana yang sampai duluan?"
gen ep03_05_luna_coba     id+f2 55 175 "Coba dulu, yuk!"
gen ep03_06_luna_jauh     id+f2 55 195 "Aku pukul dari jauh, ya!"
gen ep03_07_bima_lihat    id+m3 75 200 "Kelihatan dulu, bunyinya belakangan!"
gen ep03_08_bima_dekat    id+m3 75 195 "Kalau dekat, barengan!"
gen ep03_09_luna_jawab    id+f2 55 228 "Cahaya kilat super cepat sampai ke mata. Suara guntur lebih lambat. Jadi lihat dulu, dengar belakangan!"
for f in ep03_*.wav; do printf "%-26s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
