#!/bin/bash
# VO Episode 7 — espeak-ng (profil sama)
cd "$(dirname "$0")/vo"
gen() { espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"; rm -f "$1.raw.wav"; }
gen ep07_01_bima_halo      id+m3 78 150 "Haloo!"
gen ep07_02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen ep07_03_bima_tiru      id+m3 75 200 "Ada Bima lain di dalam gua yang suka meniru!"
gen ep07_04_pakblok_hint   id+m7 28 195 "Dengar baik-baik. Suaranya pergi ke mana?"
gen ep07_05_luna_coba      id+f2 55 175 "Coba dulu, yuk!"
gen ep07_06_luna_setup     id+f2 55 220 "Kotak A: Kwek bersuara di sawah terbuka. Kotak B: menghadap dinding batu."
gen ep07_07_bima_balik     id+m3 75 200 "Kweknya balik lagi! Makin banyak!"
gen ep07_08_luna_jawab     id+f2 55 232 "Suara jalan lewat udara, kena dinding keras, lalu memantul balik ke telinga kita. Itu namanya gema."
# gua echoes of "Haloo!" — darker and quieter each bounce
for i in 1 2 3; do lp=$((2200 - i*450)); vol=$(python3 -c "print([0.55,0.32,0.18][$i-1])"); ffmpeg -y -loglevel error -i ep07_01_bima_halo.wav -af "lowpass=f=$lp,volume=$vol,aresample=48000" -ac 1 ep07_echo$i.wav; done
cd ../sfx && for i in 1 2 3; do lp=$((2600 - i*500)); vol=$(python3 -c "print([0.6,0.36,0.2][$i-1])"); ffmpeg -y -loglevel error -i kwek.wav -af "lowpass=f=$lp,volume=$vol" kwek_echo$i.wav; done; cd ../vo
for f in ep07_*.wav; do printf "%-26s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
