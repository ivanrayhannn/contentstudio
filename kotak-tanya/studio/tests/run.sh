#!/usr/bin/env bash
# Uji UI studio secara headless (Playwright) di SALINAN proyek, supaya timeline/audio asli tidak tersentuh.
#   studio/tests/run.sh            # jalankan semua uji
#   KEEP=1 studio/tests/run.sh     # jangan hapus folder sementara (untuk melihat server.log)
set -euo pipefail
KT=$(cd "$(dirname "$0")/../.." && pwd)
TMP=$(mktemp -d /tmp/kt-studio-test.XXXXXX); PID=""; PID2=""
cleanup() { [ -n "$PID" ] && kill "$PID" 2>/dev/null || true; [ -n "${PID2:-}" ] && kill "$PID2" 2>/dev/null || true; [ -z "${KEEP:-}" ] && rm -rf "$TMP" || echo "folder uji: $TMP"; }
trap cleanup EXIT
# salin yang ditulis studio (episode, audio), symlink yang hanya dibaca (lib, assets, node_modules, skrip render/mix)
mkdir -p "$TMP/audio"
for d in "$KT"/ep[0-9][0-9]; do cp -r "$d" "$TMP/"; done
rm -rf "$TMP"/ep*/backups "$TMP"/ep*/*.mp4 "$TMP"/ep*/mix.m4a
cp -r "$KT/audio/vo" "$KT/audio/sfx" "$TMP/audio/"; cp "$KT/audio/"*.wav "$KT/audio/"*.js "$KT/audio/envelopes.json" "$TMP/audio/" 2>/dev/null || true
for f in lib assets node_modules; do ln -s "$KT/$f" "$TMP/$f"; done
cp "$KT/render.js" "$KT/mix.js" "$TMP/"   # disalin (bukan symlink): __dirname skrip harus menunjuk ke salinan
cp "$KT/studio/voices.json" "$TMP/voices.json"
# render yang sudah ada dipinjam (symlink) agar uji Mix bisa jalan; hasil mix ditulis ke folder sementara
for m in "$KT"/ep01/ep01_silent.mp4 "$KT"/ep01/ep01_clean.mp4; do [ -f "$m" ] && ln -s "$m" "$TMP/ep01/$(basename "$m")"; done
PORT=${PORT:-5199}
KT_ROOT="$TMP" KT_UPLOADS="$TMP/uploads" KT_SECRETS="$TMP/.secrets.json" KT_VOICES="$TMP/voices.json" PORT=$PORT "$KT/studio/.venv/bin/python" "$KT/studio/app.py" > "$TMP/server.log" 2>&1 & PID=$!
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$PORT/api/episodes" >/dev/null 2>&1 && break; sleep 0.25; done
curl -sf "http://127.0.0.1:$PORT/api/episodes" >/dev/null || { echo "server tidak naik"; cat "$TMP/server.log"; exit 1; }
STUDIO_URL="http://127.0.0.1:$PORT" KT_TMP="$TMP" node "$KT/studio/tests/ui.test.mjs"

# --- situs statis (GitHub Pages): dibangun dari proyek asli (hanya dibaca), dilayani di sub-jalur /contentstudio/ ---
echo; echo "== situs statis =="
KT_ROOT="$KT" KT_UPLOADS="$TMP/uploads" KT_SECRETS="$TMP/.secrets.json" KT_VOICES="$KT/studio/voices.json" "$KT/studio/.venv/bin/python" "$KT/studio/build_static.py" --out "$TMP/site"
mkdir -p "$TMP/srv"; ln -s "$TMP/site" "$TMP/srv/contentstudio"
(cd "$TMP/srv" && python3 -m http.server $((PORT + 1)) --bind 127.0.0.1 > "$TMP/http.log" 2>&1) & PID2=$!
sleep 1; STATIC_SHOT="$KT/studio/screenshot-static.png" node "$KT/studio/tests/static.test.mjs" "$TMP/site" "http://127.0.0.1:$((PORT + 1))/contentstudio/"
