#!/usr/bin/env bash
# Pasang AI RemixMate (folder remixmate/) di VPS yang sama dengan KOTAK TANYA Studio,
# di subdomain sendiri lewat Caddy (HTTPS otomatis) dan systemd.
#   sudo bash remixmate-setup.sh             pasang / perbarui (aman diulang)
#   sudo bash remixmate-setup.sh password    pasang / ganti password situs (API RemixMate tidak punya login sendiri)
#   REMIX_DOMAIN=remix.contoh.id sudo bash remixmate-setup.sh    pakai subdomain lain
# Arahkan record DNS A/AAAA subdomain ke IP VPS sebelum menjalankan; Caddy mengambil sertifikat sendiri.
# Data (library, outputs, database job) ada di /opt/kotaktanya/data/remixmate, di luar folder git.
set -euo pipefail
DOMAIN=${REMIX_DOMAIN:-remix.sentosapersada.my.id}
REPO=${REPO:-https://github.com/ivanrayhannn/contentstudio.git}
BRANCH=${BRANCH:-claude/beautiful-gates-uxxuwl}
API_PORT=${REMIX_API_PORT:-8010}
APP_USER=kotaktanya
HOME_DIR=/opt/kotaktanya
SRC=$HOME_DIR/contentstudio
RM=$SRC/remixmate
DATA=$HOME_DIR/data/remixmate
WEB=/var/www/remixmate
SITE=/etc/caddy/conf.d/remixmate.caddy
AUTH=/etc/caddy/remixmate-auth.caddy
ENV_FILE=/etc/remixmate.env
[ "$(id -u)" = 0 ] || { echo "Jalankan dengan sudo"; exit 1; }
cd /
as_app() { sudo -u "$APP_USER" -H "$@"; }

# Blok situs Caddy. Password (bila ada) di-import dari berkas terpisah supaya tidak hilang saat blok ditulis ulang.
write_site() {
  install -d -m 755 /etc/caddy/conf.d
  cat > "$SITE.baru" <<CADDY
$DOMAIN {
	encode gzip
	import $AUTH
	request_body {
		max_size 512MB
	}
	# Frontend memanggil /api/* (awalan dibuang), /events/* (SSE) dan /outputs/* (hasil mix) ke API.
	handle_path /api/* {
		reverse_proxy 127.0.0.1:$API_PORT
	}
	handle /events/* {
		reverse_proxy 127.0.0.1:$API_PORT {
			flush_interval -1
		}
	}
	handle /outputs/* {
		reverse_proxy 127.0.0.1:$API_PORT
	}
	handle /docs* {
		reverse_proxy 127.0.0.1:$API_PORT
	}
	handle /redoc* {
		reverse_proxy 127.0.0.1:$API_PORT
	}
	handle /openapi.json {
		reverse_proxy 127.0.0.1:$API_PORT
	}
	handle {
		root * $WEB
		try_files {path} /index.html
		file_server
	}
}
CADDY
  [ -f "$AUTH" ] || install -o root -g caddy -m 640 /dev/null "$AUTH"
  if ! grep -q 'import /etc/caddy/conf.d/\*.caddy' /etc/caddy/Caddyfile 2>/dev/null; then
    printf '\nimport /etc/caddy/conf.d/*.caddy\n' >> /etc/caddy/Caddyfile
  fi
  install -o root -g caddy -m 640 "$SITE.baru" "$SITE"
  rm "$SITE.baru"
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile >/dev/null 2>&1 || { rm -f "$SITE"; echo "Konfigurasi Caddy tidak valid"; caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile; exit 1; }
  systemctl reload caddy
}

if [ "${1:-}" = password ]; then
  read -rp "Username: " USERNAME
  read -rsp "Password: " PASSWORD; echo
  [ -n "$USERNAME" ] && [ -n "$PASSWORD" ] || { echo "Username dan password tidak boleh kosong"; exit 1; }
  HASH=$(caddy hash-password --plaintext "$PASSWORD")
  printf 'basic_auth {\n\t%s %s\n}\n' "$USERNAME" "$HASH" > "$AUTH.baru"
  install -o root -g caddy -m 640 "$AUTH.baru" "$AUTH"; rm "$AUTH.baru"
  write_site
  echo "PASSWORD AKTIF untuk https://$DOMAIN (user: $USERNAME)"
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
$APT install git curl ca-certificates ffmpeg python3.12 python3.12-venv caddy
if ! grep -qE '^v(2[2-9]|[3-9][0-9])' <<<"$(node -v 2>/dev/null || true)"; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  $APT install nodejs
fi

echo "== 3/6 kode =="
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "$HOME_DIR" --shell /usr/sbin/nologin "$APP_USER"
if [ -d "$SRC/.git" ]; then
  as_app git -C "$SRC" fetch -q origin "$BRANCH"
  as_app git -C "$SRC" merge -q --ff-only FETCH_HEAD
else
  as_app git clone --branch "$BRANCH" "$REPO" "$SRC"
fi
[ -d "$RM" ] || { echo "Folder remixmate/ belum ada di branch $BRANCH"; exit 1; }

echo "== 4/6 dependensi (torch CPU, Demucs, librosa; unduhan besar, sabar) =="
cd "$RM"
[ -x .venv/bin/python ] || as_app python3.12 -m venv .venv
as_app .venv/bin/pip install -q --upgrade pip
# torch versi CPU dari indeks PyTorch: jauh lebih kecil daripada versi CUDA di PyPI (VPS tidak punya GPU).
as_app .venv/bin/pip install -q torch==2.7.1 torchaudio==2.7.1 --index-url https://download.pytorch.org/whl/cpu
as_app .venv/bin/pip install -q -r requirements.txt
as_app .venv/bin/pip install -q -e . --no-deps
as_app bash -c 'cd frontend && npm ci --no-audit --no-fund && npm run build'
install -d -m 755 "$WEB"
rm -rf "$WEB"/*
cp -r frontend/dist/. "$WEB"/
chmod -R a+rX "$WEB"

echo "== 5/6 layanan =="
install -d -o "$APP_USER" -g "$APP_USER" -m 700 "$DATA" "$DATA/library" "$DATA/outputs"
if [ ! -f "$ENV_FILE" ]; then
  install -o root -g root -m 600 /dev/null "$ENV_FILE"
  cat > "$ENV_FILE" <<'CONF'
# Variabel tambahan AI RemixMate (REMIXMATE_<SECTION>_<KEY>, lihat remixmate/config.yaml).
# Setelah diubah: sudo systemctl restart remixmate
#REMIXMATE_REMIX_MAX_SONG_SECONDS=180
CONF
fi
cat > /etc/systemd/system/remixmate.service <<UNIT
[Unit]
Description=AI RemixMate API
After=network-online.target
Wants=network-online.target

[Service]
User=$APP_USER
WorkingDirectory=$RM
Environment=PATH=$RM/.venv/bin:/usr/local/bin:/usr/bin:/bin
Environment=REMIXMATE_DEVICE=cpu
Environment=REMIXMATE_FRONTEND_URL=https://$DOMAIN
Environment=REMIXMATE_LIBRARY_LIBRARY_DIR=$DATA/library
Environment=REMIXMATE_LIBRARY_OUTPUTS_DIR=$DATA/outputs
Environment=OMP_NUM_THREADS=2
EnvironmentFile=-$ENV_FILE
ExecStart=$RM/.venv/bin/python -m uvicorn scripts.api.main:app --host 127.0.0.1 --port $API_PORT --proxy-headers --timeout-graceful-shutdown 30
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
systemctl enable remixmate
systemctl restart remixmate
write_site
systemctl enable caddy

echo "== 6/6 cek =="
for _ in $(seq 1 60); do curl -sf "http://127.0.0.1:$API_PORT/health/live" >/dev/null && break; sleep 1; done
curl -sf "http://127.0.0.1:$API_PORT/health/live" >/dev/null || { journalctl -u remixmate -n 30 --no-pager; exit 1; }
echo "PASANG SELESAI: https://$DOMAIN"
if [ ! -s "$AUTH" ]; then
  echo "Situs belum berpassword; siapa pun bisa merender. Jalankan: sudo bash $SRC/deploy/remixmate-setup.sh password"
fi
echo "Tambah lagu: sudo -u $APP_USER env REMIXMATE_LIBRARY_LIBRARY_DIR=$DATA/library $RM/.venv/bin/python -m scripts.scan /folder/musik --analyze   (jalankan dari $RM)"
