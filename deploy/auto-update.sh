#!/usr/bin/env bash
# Auto-update Video Studio (+ AI RemixMate bila terpasang): tiap 1 menit VPS mengambil commit baru dari branch utama di GitHub.
#   sudo bash auto-update.sh install    pasang timer (menyalin skrip ini ke /usr/local/sbin)
#   sudo kotaktanya-update              jalankan sekali sekarang
#   journalctl -u kotaktanya-update     lihat log
# Yang dijalankan sebagai root adalah salinan di /usr/local/sbin, bukan berkas dari repo:
# setelah mengubah skrip ini, jalankan "install" lagi.
set -euo pipefail
BRANCH=${BRANCH:-claude/beautiful-gates-uxxuwl}
APP_USER=${APP_USER:-kotaktanya}
SRC=${SRC:-/opt/kotaktanya/contentstudio}
STATE=${STATE:-/var/lib/kotaktanya-update}
URL=${URL:-http://127.0.0.1:5173/api/health}
KT=$SRC/kotak-tanya
RM=$SRC/remixmate
RM_URL=${RM_URL:-http://127.0.0.1:8010/health}
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo"; exit 1; }

if [ "${1:-}" = install ]; then
  install -o root -g root -m 755 "$0" /usr/local/sbin/kotaktanya-update
  cat > /etc/systemd/system/kotaktanya-update.service <<'UNIT'
[Unit]
Description=Ambil versi baru Video Studio dari GitHub
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/kotaktanya-update
TimeoutStartSec=15min
UNIT
  cat > /etc/systemd/system/kotaktanya-update.timer <<'UNIT'
[Unit]
Description=Cek versi baru Video Studio tiap 1 menit

[Timer]
OnBootSec=1min
OnUnitInactiveSec=1min
AccuracySec=5s

[Install]
WantedBy=timers.target
UNIT
  systemctl daemon-reload
  systemctl enable --now kotaktanya-update.timer
  systemctl start kotaktanya-update.service
  echo "AUTO-UPDATE AKTIF"
  exit 0
fi

mkdir -p "$STATE"
cd /
as_app() { sudo -u "$APP_USER" -H "$@"; }
repo() { as_app git -C "$SRC" "$@"; }
deps() { # npm ci menghapus playwright (dipasang --no-save), jadi dipasang lagi
  as_app bash -c 'cd "$1" && npm ci --no-audit --no-fund && npm install --no-save --no-audit --no-fund playwright@1.63 && npx --no-install playwright install chromium' _ "$KT"
}
pydeps() { # rollback bisa kembali ke versi lama yang belum punya requirements.txt
  if [ -f "$KT/studio/requirements.txt" ]; then as_app "$KT/studio/.venv/bin/pip" install -q -r "$KT/studio/requirements.txt"; fi
}
healthy() { for _ in $(seq 1 30); do curl -sf "$URL" >/dev/null && return 0; sleep 1; done; return 1; }
# AI RemixMate (deploy/remixmate-setup.sh) terpasang bila unit systemd-nya ada.
rm_installed() { [ -f /etc/systemd/system/remixmate.service ] && [ -x "$RM/.venv/bin/pip" ]; }
rm_pydeps() { as_app "$RM/.venv/bin/pip" install -q -r "$RM/requirements.txt" && as_app "$RM/.venv/bin/pip" install -q -e "$RM" --no-deps; }
rm_frontend() { # bangun ulang UI lalu salin ke folder yang dibaca Caddy
  as_app bash -c 'cd "$1/frontend" && npm ci --no-audit --no-fund && npm run build' _ "$RM" || return 1
  rm -rf /var/www/remixmate/* && cp -r "$RM/frontend/dist/." /var/www/remixmate/ && chmod -R a+rX /var/www/remixmate
}
rm_healthy() { for _ in $(seq 1 60); do curl -sf "$RM_URL/live" >/dev/null && return 0; sleep 1; done; return 1; }

repo fetch -q origin "$BRANCH"
OLD=$(repo rev-parse HEAD)
NEW=$(repo rev-parse FETCH_HEAD)
[ "$OLD" != "$NEW" ] || exit 0
[ "$(cat "$STATE/gagal" 2>/dev/null || true)" != "$NEW" ] || exit 0   # versi ini sudah pernah gagal

if pgrep -u "$APP_USER" -f 'render\.js|mix\.js|envelopes\.js|ffmpeg' >/dev/null; then
  echo "Render/mix sedang berjalan, update ditunda"; exit 0
fi
if grep -q '"busy":true' <<<"$(curl -sf "$URL" || true)"; then echo "Ada job berjalan (mis. unggah YouTube), update ditunda"; exit 0; fi
if rm_installed && grep -qE '"active_jobs": *[1-9]' <<<"$(curl -sf "$RM_URL" || true)"; then echo "RemixMate sedang merender, update ditunda"; exit 0; fi
if ! repo merge -q --ff-only "$NEW"; then
  echo "UPDATE BERHENTI: berkas yang sama diubah di VPS dan di GitHub. Editan di VPS tidak ditimpa."; exit 1
fi
CHANGED=$(repo diff --name-only "$OLD" "$NEW")
STUDIO=0; if grep -q '^kotak-tanya/' <<<"$CHANGED"; then STUDIO=1; fi
REMIX=0; if rm_installed && grep -q '^remixmate/' <<<"$CHANGED"; then REMIX=1; fi
[ $STUDIO = 1 ] || [ $REMIX = 1 ] || { echo "Diperbarui ke ${NEW:0:7} (aplikasi tidak berubah)"; exit 0; }

LOCK=0; if grep -q '^kotak-tanya/package-lock.json$' <<<"$CHANGED"; then LOCK=1; fi
REQ=0; if grep -q '^kotak-tanya/studio/requirements.txt$' <<<"$CHANGED"; then REQ=1; fi
RM_REQ=0; if grep -qE '^remixmate/(requirements\.txt|pyproject\.toml)$' <<<"$CHANGED"; then RM_REQ=1; fi
RM_UI=0; if grep -q '^remixmate/frontend/' <<<"$CHANGED"; then RM_UI=1; fi
OK=1
if [ $STUDIO = 1 ]; then
  if [ $LOCK = 1 ]; then deps || OK=0; fi
  if [ $OK = 1 ] && [ $REQ = 1 ]; then pydeps || OK=0; fi
  if [ $OK = 1 ]; then systemctl restart kotaktanya; healthy || OK=0; fi
fi
if [ $OK = 1 ] && [ $REMIX = 1 ]; then
  if [ $RM_REQ = 1 ]; then rm_pydeps || OK=0; fi
  if [ $OK = 1 ] && [ $RM_UI = 1 ]; then rm_frontend || OK=0; fi
  if [ $OK = 1 ]; then systemctl restart remixmate; rm_healthy || OK=0; fi
fi
if [ $OK = 1 ]; then echo "Diperbarui ke ${NEW:0:7}"; exit 0; fi

echo "Versi ${NEW:0:7} gagal berjalan, kembali ke ${OLD:0:7}"
echo "$NEW" > "$STATE/gagal"
repo reset -q --keep "$OLD"
if [ $STUDIO = 1 ]; then
  if [ $LOCK = 1 ]; then deps || true; fi
  if [ $REQ = 1 ]; then pydeps || true; fi
  systemctl restart kotaktanya
fi
if [ $REMIX = 1 ]; then
  if [ $RM_REQ = 1 ]; then rm_pydeps || true; fi
  if [ $RM_UI = 1 ]; then rm_frontend || true; fi
  systemctl restart remixmate
fi
exit 1
