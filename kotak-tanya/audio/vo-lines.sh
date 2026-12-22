#!/bin/bash
# VO Episode 1 — espeak-ng Indonesian (fallback; Edge TTS blocked by network policy)
# profile: BIMA = id+m3 pitch 75 speed 150 | LUNA = id+f2 pitch 55 speed 135 | PAKBLOK = id+m7 pitch 28 speed 118 | JINGLE = id+f4 pitch 70 speed 130
cd "$(dirname "$0")/vo"
gen() { # id voice pitch speed text
  espeak-ng -v "$2" -p "$3" -s "$4" -a 180 -g 1 -w "$1.raw.wav" "$5"
  # trim silence, normalise, 48k mono
  ffmpeg -y -loglevel error -i "$1.raw.wav" -af "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000" -ac 1 "$1.wav"
  rm -f "$1.raw.wav"
}
gen 01_bima_kenapa    id+m3 75 165 "Tapi kenapaaa?"
gen 02_jingle         id+f4 70 175 "Satu kotak, satu tanya!"
gen 03_bima_hantu     id+m3 75 205 "Pasti hantu es yang makan, kalau nggak ada yang lihat!"
gen 04_pakblok_hint   id+m7 28 185 "Tadi terik sekali, lho."
gen 05_luna_coba      id+f2 55 175 "Coba dulu, yuk."
gen 06_luna_setup     id+f2 55 205 "Kotak A kena matahari. Kotak B pakai atap."
gen 07_bima_genangan  id+m3 75 200 "Wah! Yang A jadi genangan!"
gen 08_luna_jawab     id+f2 55 215 "Es krim kena panas matahari, jadi meleleh jadi air. Bukan hantu, tapi panas!"
for f in *.wav; do printf "%-24s %s\n" "$f" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")"; done
