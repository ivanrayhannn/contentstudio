#!/usr/bin/env bash
# Pasang KOTAK TANYA Video Studio di VPS Ubuntu 24.04 (Caddy HTTPS + password, systemd).
#   sudo bash vps-setup.sh            pasang / perbarui
#   sudo bash vps-setup.sh password   atur password lalu buka situs
# Situs baru meneruskan ke studio setelah password diatur; sebelumnya menjawab 503.
set -euo pipefail
DOMAIN=${DOMAIN:-sentosapersada.my.id}
REPO=${REPO:-https://github.com/ivanrayhannn/contentstudio.git}
BRANCH=${BRANCH:-claude/beautiful-gates-uxxuwl}
APP_USER=kotaktanya
HOME_DIR=/opt/kotaktanya
SRC=$HOME_DIR/contentstudio
KT=$SRC/kotak-tanya
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo"; exit 1; }

if [ "${1:-}" = password ]; then
  read -rp "Username situs: " SITE_USER </dev/tty
  [[ "$SITE_USER" =~ ^[A-Za-z0-9_-]+$ ]] || { echo "Username hanya boleh huruf, angka, _ dan -"; exit 1; }
  HASH=$(caddy hash-password </dev/tty)
  [[ "$HASH" == '$2'* ]] || { echo "Password gagal dibuat"; exit 1; }
  umask 077
  cat > /etc/caddy/Caddyfile.baru <<CADDY
$DOMAIN {
	encode gzip
	basicauth {
		$SITE_USER $HASH
	}
	reverse_proxy 127.0.0.1:5173
}
CADDY
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.baru >/dev/null 2>&1 || { echo "Konfigurasi Caddy tidak valid"; exit 1; }
  install -o root -g caddy -m 640 /etc/caddy/Caddyfile.baru /etc/caddy/Caddyfile
  rm /etc/caddy/Caddyfile.baru
  systemctl reload caddy
  echo "PASSWORD AKTIF: https://$DOMAIN"
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive
echo "== 1/6 swap =="
if [ -z "$(swapon --noheadings)" ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== 2/6 paket sistem =="
APT="apt-get -o DPkg::Lock::Timeout=600 -yq"
$APT update
$APT install git curl ca-certificates ffmpeg espeak-ng python3-venv caddy
if ! node -v 2>/dev/null | grep -qE '^v(2[2-9]|[3-9][0-9])'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  $APT install nodejs
fi

echo "== 3/6 kode =="
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "$HOME_DIR" --shell /usr/sbin/nologin "$APP_USER"
as_app() { sudo -u "$APP_USER" -H "$@"; }
if [ -d "$SRC/.git" ]; then
  # Hasil edit di studio ikut tersimpan di folder ini; --ff-only berhenti bila bentrok, tidak menimpa.
  as_app git -C "$SRC" pull --ff-only origin "$BRANCH"
else
  as_app git clone --branch "$BRANCH" "$REPO" "$SRC"
fi

echo "== 4/6 dependensi =="
cd "$KT"
as_app npm ci --no-audit --no-fund
as_app npm install --no-save --no-audit --no-fund playwright@1.63
npx --no-install playwright install-deps chromium
as_app npx --no-install playwright install chromium
as_app python3 -m venv studio/.venv
as_app studio/.venv/bin/pip install -q flask edge-tts

echo "== 5/6 layanan =="
cat > /etc/systemd/system/kotaktanya.service <<UNIT
[Unit]
Description=KOTAK TANYA Video Studio
After=network-online.target
Wants=network-online.target

[Service]
User=$APP_USER
WorkingDirectory=$KT
Environment=PORT=5173
Environment=PATH=$KT/studio/.venv/bin:/usr/local/bin:/usr/bin:/bin
ExecStart=$KT/studio/.venv/bin/python studio/app.py
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable kotaktanya
systemctl restart kotaktanya
if ! grep -q basicauth /etc/caddy/Caddyfile; then
  printf '%s {\n\trespond "Situs sedang disiapkan" 503\n}\n' "$DOMAIN" > /etc/caddy/Caddyfile
fi
systemctl enable caddy
systemctl restart caddy

echo "== 6/6 cek =="
for _ in $(seq 1 30); do curl -sf http://127.0.0.1:5173/api/episodes >/dev/null && break; sleep 1; done
curl -sf http://127.0.0.1:5173/api/episodes >/dev/null || { journalctl -u kotaktanya -n 30 --no-pager; exit 1; }
echo "PASANG SELESAI. Lanjut: sudo bash $SRC/deploy/vps-setup.sh password"
