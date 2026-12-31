#!/usr/bin/env bash
# Pasang KOTAK TANYA Studio di VPS Ubuntu 24.04 (Caddy HTTPS, systemd).
#   sudo bash vps-setup.sh          pasang / perbarui (aman diulang)
#   sudo bash vps-setup.sh admin    buat akun admin lalu buka situs; juga untuk reset password admin
# Situs baru meneruskan ke studio setelah akun admin dibuat; sebelumnya menjawab 503.
# Data (database + video) ada di /opt/kotaktanya/data, di luar folder git.
# Kunci API (opsional) diisi di /etc/kotaktanya.env, lalu: sudo systemctl restart kotaktanya
set -euo pipefail
DOMAIN=${DOMAIN:-sentosapersada.my.id}
REPO=${REPO:-https://github.com/ivanrayhannn/contentstudio.git}
BRANCH=${BRANCH:-claude/beautiful-gates-uxxuwl}
APP_USER=kotaktanya
HOME_DIR=/opt/kotaktanya
SRC=$HOME_DIR/contentstudio
KT=$SRC/kotak-tanya
DATA=$HOME_DIR/data
VOICES_LAMA=$HOME_DIR/voices-lama.json
ENV_FILE=/etc/kotaktanya.env
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo"; exit 1; }
cd /
as_app() { sudo -u "$APP_USER" -H "$@"; }

if [ "${1:-}" = admin ]; then
  manage() { as_app env KT_DATA="$DATA" "$KT/studio/.venv/bin/python" "$KT/studio/manage.py" "$@"; }
  read -rp "Email admin: " EMAIL
  manage admin --email "$EMAIL"
  if [ -f "$VOICES_LAMA" ]; then manage import-episodes --email "$EMAIL" --voices "$VOICES_LAMA"; else manage import-episodes --email "$EMAIL"; fi
  install -d -m 755 /etc/caddy/conf.d
  cat > /etc/caddy/Caddyfile.baru <<CADDY
$DOMAIN {
	encode gzip
	reverse_proxy 127.0.0.1:5173
}

# Situs lain di VPS ini (mis. AI RemixMate di subdomain, deploy/remixmate-setup.sh)
import /etc/caddy/conf.d/*.caddy
CADDY
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile.baru >/dev/null 2>&1 || { echo "Konfigurasi Caddy tidak valid"; exit 1; }
  install -o root -g caddy -m 640 /etc/caddy/Caddyfile.baru /etc/caddy/Caddyfile
  rm /etc/caddy/Caddyfile.baru
  systemctl reload caddy
  echo "SITUS AKTIF: https://$DOMAIN (masuk dengan $EMAIL)"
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
if ! grep -qE '^v(2[2-9]|[3-9][0-9])' <<<"$(node -v 2>/dev/null || true)"; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  $APT install nodejs
fi

echo "== 3/6 kode =="
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "$HOME_DIR" --shell /usr/sbin/nologin "$APP_USER"
UPDATER=0; if [ -f /etc/systemd/system/kotaktanya-update.timer ]; then UPDATER=1; systemctl stop kotaktanya-update.timer; fi
if [ -d "$SRC/.git" ]; then
  # Studio lama menyimpan profil suara di folder git. Sisihkan supaya tidak bentrok; dipakai lagi oleh perintah admin.
  if ! as_app git -C "$SRC" diff --quiet HEAD -- kotak-tanya/studio/voices.json; then
    as_app cp "$KT/studio/voices.json" "$VOICES_LAMA"
    as_app git -C "$SRC" checkout -q HEAD -- kotak-tanya/studio/voices.json
  fi
  # Hasil edit studio lama lainnya tetap di folder ini; --ff-only berhenti bila bentrok, tidak menimpa.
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
as_app studio/.venv/bin/pip install -q -r studio/requirements.txt

echo "== 5/6 layanan =="
install -d -o "$APP_USER" -g "$APP_USER" -m 700 "$DATA"
if [ ! -f "$ENV_FILE" ]; then
  install -o root -g root -m 600 /dev/null "$ENV_FILE"
  cat > "$ENV_FILE" <<'CONF'
# Hapus tanda # lalu isi yang dipakai. Setelah diubah: sudo systemctl restart kotaktanya
#ANTHROPIC_API_KEY=
#GOOGLE_CLIENT_ID=
#GOOGLE_CLIENT_SECRET=
CONF
fi
cat > /etc/systemd/system/kotaktanya.service <<UNIT
[Unit]
Description=KOTAK TANYA Studio
After=network-online.target
Wants=network-online.target

[Service]
User=$APP_USER
WorkingDirectory=$KT
Environment=PORT=5173
Environment=PATH=$KT/studio/.venv/bin:/usr/local/bin:/usr/bin:/bin
Environment=KT_DATA=$DATA
Environment=STUDIO_PUBLIC_URL=https://$DOMAIN
Environment=STUDIO_TRUST_PROXY=1
Environment=STUDIO_OPEN_SIGNUP=0
EnvironmentFile=-$ENV_FILE
ExecStart=$KT/studio/.venv/bin/python studio/app.py
Restart=always
RestartSec=3
UMask=0077
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable kotaktanya
systemctl restart kotaktanya
install -d -m 755 /etc/caddy/conf.d
if ! grep -q 'reverse_proxy 127.0.0.1:5173' /etc/caddy/Caddyfile; then
  printf '%s {\n\trespond "Situs sedang disiapkan" 503\n}\n\nimport /etc/caddy/conf.d/*.caddy\n' "$DOMAIN" > /etc/caddy/Caddyfile
fi
systemctl enable caddy
systemctl restart caddy

echo "== 6/6 cek =="
for _ in $(seq 1 30); do curl -sf http://127.0.0.1:5173/api/health >/dev/null && break; sleep 1; done
curl -sf http://127.0.0.1:5173/api/health >/dev/null || { journalctl -u kotaktanya -n 30 --no-pager; exit 1; }
if [ $UPDATER = 1 ]; then bash "$SRC/deploy/auto-update.sh" install; fi
echo "PASANG SELESAI. Lanjut (sekali saja): sudo bash $SRC/deploy/vps-setup.sh admin"
