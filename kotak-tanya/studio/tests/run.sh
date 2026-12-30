#!/usr/bin/env bash
# Uji studio secara headless, di folder data sementara (DB SQLite + workspace per proyek), supaya proyek asli tidak tersentuh.
#   studio/tests/run.sh            # semua uji: backend (API, tanpa render panjang), UI editor, halaman baru, situs statis
#   KEEP=1 studio/tests/run.sh     # jangan hapus folder sementara (server.log, data)
#   FULL=1 studio/tests/run.sh     # + uji backend ujung-ke-ujung dengan render video sungguhan (±4 menit)
set -euo pipefail
KT=$(cd "$(dirname "$0")/../.." && pwd); PY="$KT/studio/.venv/bin/python"
TMP=$(mktemp -d /tmp/kt-studio-test.XXXXXX); SRV=""; SRV2=""
cleanup() { [ -n "$SRV" ] && kill "$SRV" 2>/dev/null || true; [ -n "${SRV2:-}" ] && kill "$SRV2" 2>/dev/null || true; [ -z "${KEEP:-}" ] && rm -rf "$TMP" || echo "folder uji: $TMP"; }
trap cleanup EXIT
export KT_DATA="$TMP/data" STUDIO_AI=template STUDIO_YOUTUBE=fake STUDIO_CLAUDE=fake
PORT=${PORT:-5199}

if [ -n "${FULL:-}" ]; then echo "== backend ujung-ke-ujung (dengan render) =="; KT_DATA="$TMP/data-full" "$PY" "$KT/studio/tests/backend_test.py"; "$PY" "$KT/studio/tests/jobs_test.py" --render; echo; fi

echo "== sistem desain =="; "$PY" "$KT/studio/tests/design_test.py"; echo
echo "== keamanan login & manage.py =="; "$PY" "$KT/studio/tests/security_test.py"; echo
echo "== buat video dengan Claude =="; "$PY" "$KT/studio/tests/claude_test.py" 2>/dev/null; echo
echo "== menu job =="; "$PY" "$KT/studio/tests/jobs_test.py"; echo

# akun + proyek contoh berisi salinan ep01 (VO, envelopes, render yang ada ditautkan)
SEED=$(cd "$KT/studio" && "$PY" demo.py)
PID=$(echo "$SEED" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["pid"])'); SID=$(echo "$SEED" | "$PY" -c 'import json,sys; print(json.load(sys.stdin)["sid"])')
PORT=$PORT "$PY" "$KT/studio/app.py" > "$TMP/server.log" 2>&1 & SRV=$!
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1 && break; sleep 0.25; done
curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null || { echo "server tidak naik"; cat "$TMP/server.log"; exit 1; }
echo "== UI editor =="
STUDIO_URL="http://127.0.0.1:$PORT" STUDIO_PID="$PID" STUDIO_SID="$SID" KT_TMP="$TMP/data/ws/$PID" node "$KT/studio/tests/ui.test.mjs"
echo; echo "== halaman login / daftar proyek / proyek =="
STUDIO_URL="http://127.0.0.1:$PORT" KT_TMP="$TMP" ADMIN_EMAIL=demo@kotaktanya.local ADMIN_PASSWORD=demo12345 node "$KT/studio/tests/pages.test.mjs"

# --- situs statis (GitHub Pages): proyek demo dari data sementara, dilayani di sub-jalur /contentstudio/ ---
echo; echo "== situs statis =="
"$PY" "$KT/studio/build_static.py" --out "$TMP/site" --data "$TMP/data-static"
mkdir -p "$TMP/srv"; ln -s "$TMP/site" "$TMP/srv/contentstudio"
(cd "$TMP/srv" && python3 -m http.server $((PORT + 1)) --bind 127.0.0.1 > "$TMP/http.log" 2>&1) & SRV2=$!
for i in $(seq 1 40); do curl -sf "http://127.0.0.1:$((PORT + 1))/contentstudio/index.html" >/dev/null 2>&1 && break; sleep 0.25; done
STATIC_SHOT="$KT/studio/screenshot-static.png" node "$KT/studio/tests/static.test.mjs" "$TMP/site" "http://127.0.0.1:$((PORT + 1))/contentstudio/"
