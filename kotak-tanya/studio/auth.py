"""Login email + password, sesi per user (cookie HttpOnly), kunci API per user.

API:  POST /api/auth/register {email,name,password}   POST /api/auth/login {email,password}
      POST /api/auth/logout                            GET  /api/auth/me
      POST /api/auth/password {old,new}                GET/POST /api/auth/secrets (nama saja; nilai tak pernah dikirim balik)
"""
import ipaddress, math, os, secrets, threading, time
from functools import wraps
from urllib.parse import quote
from flask import Blueprint, g, jsonify, request, redirect, abort
from werkzeug.security import check_password_hash, generate_password_hash
from sqlalchemy import select, func
import db as DB

bp = Blueprint("auth", __name__)
COOKIE = "kt_sid"
SESSION_DAYS = 30
OPEN_SIGNUP = os.environ.get("STUDIO_OPEN_SIGNUP", "1") == "1"   # nilai awal; admin bisa mengubahnya dari panel (tabel app_settings)

def setting(key, default=""):
    with DB.session() as s:
        r = s.get(DB.AppSetting, key); return r.value if r else default

def set_setting(key, value):
    with DB.session() as s: s.merge(DB.AppSetting(key=key, value=str(value), updated_at=DB.now()))

def open_signup(): return setting("open_signup", "1" if OPEN_SIGNUP else "0") == "1"

# ---- pembatas percobaan (di memori proses; server studio berjalan sebagai satu proses) ----
class Limiter:
    """Maksimal `limit` percobaan per kunci dalam `window` detik."""
    def __init__(self, limit, window): self.limit, self.window, self.hits, self.lock = limit, window, {}, threading.Lock()
    def take(self, key):
        """Catat satu percobaan. 0 = boleh; >0 = detik sampai boleh mencoba lagi (percobaan yang ditolak tidak dicatat)."""
        now = time.monotonic()
        with self.lock:
            if len(self.hits) > 10000: self.hits = {k: v for k, v in self.hits.items() if v[-1] > now - self.window}
            h = [t for t in self.hits.get(key, []) if t > now - self.window]
            if len(h) >= self.limit: self.hits[key] = h; return math.ceil(h[0] + self.window - now)
            self.hits[key] = h + [now]; return 0
    def undo(self, key):
        with self.lock:
            if self.hits.get(key): self.hits[key].pop()
            if not self.hits.get(key): self.hits.pop(key, None)
    def clear(self, key):
        with self.lock: self.hits.pop(key, None)

LOGIN_PAIR = Limiter(5, 900)     # per email + alamat IP
LOGIN_IP = Limiter(30, 900)      # per alamat IP (menebak banyak email)
REGISTER_IP = Limiter(10, 3600)
PASSWORD_USER = Limiter(5, 900)  # ganti password: menebak password lama
_DUMMY_HASH = generate_password_hash(secrets.token_hex(16))  # dicek saat email tidak ada, supaya waktu jawabannya sama

def client_ip():
    """Alamat klien; IPv6 disatukan per /64 karena satu pelanggan memegang seluruh blok itu."""
    try: ip = ipaddress.ip_address(request.remote_addr or "")
    except ValueError: return request.remote_addr or "?"
    return str(ipaddress.ip_network((ip, 64), strict=False)) if ip.version == 6 else str(ip)

def too_many(wait):
    r = jsonify({"ok": False, "error": f"terlalu banyak percobaan; coba lagi dalam {max(1, math.ceil(wait / 60))} menit"}); r.status_code = 429; r.headers["Retry-After"] = str(wait); return r

def _valid_email(e): return bool(e) and "@" in e and 3 <= len(e) <= 120

def current_user():
    """User yang login (atau None); dicache per request."""
    if "user" in g: return g.user
    g.user = None
    sid = request.cookies.get(COOKIE) or (request.headers.get("Authorization", "").removeprefix("Bearer ").strip() or None)
    if sid:
        with DB.session() as s:
            ls = s.get(DB.LoginSession, sid)
            if ls and ls.expires_at > time.time() and ls.user.is_active:
                g.user = ls.user; g.session_id = sid
    return g.user

def login_required(fn):
    @wraps(fn)
    def w(*a, **k):
        if not current_user(): return jsonify({"ok": False, "error": "belum login", "login": True}), 401
        return fn(*a, **k)
    return w

def admin_required(fn):
    @wraps(fn)
    def w(*a, **k):
        u = current_user()
        if not u: return jsonify({"ok": False, "error": "belum login", "login": True}), 401
        if not u.is_admin: return jsonify({"ok": False, "error": "hanya admin"}), 403
        return fn(*a, **k)
    return w

def page_login_required(fn):
    @wraps(fn)
    def w(*a, **k):
        if not current_user(): return redirect("/login?next=" + quote(request.path, safe="/"))
        return fn(*a, **k)
    return w

def _issue(resp, user_id):
    sid = secrets.token_urlsafe(32)
    with DB.session() as s:
        s.add(DB.LoginSession(id=sid, user_id=user_id, expires_at=time.time() + SESSION_DAYS * 86400, user_agent=request.headers.get("User-Agent", "")[:200]))
        s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.expires_at < time.time()))
    resp.set_cookie(COOKIE, sid, max_age=SESSION_DAYS * 86400, httponly=True, samesite="Lax", secure=request.is_secure)
    return resp

@bp.post("/api/auth/register")
def register():
    j = request.get_json(force=True); email = (j.get("email") or "").strip().lower(); pw = j.get("password") or ""; name = (j.get("name") or "").strip()[:80]
    if not _valid_email(email): return jsonify({"ok": False, "error": "email tidak valid"}), 400
    if len(pw) < 8: return jsonify({"ok": False, "error": "password minimal 8 karakter"}), 400
    if not open_signup(): return jsonify({"ok": False, "error": "pendaftaran ditutup; minta admin membuatkan akun"}), 403
    if wait := REGISTER_IP.take(client_ip()): return too_many(wait)
    with DB.session() as s:
        n = s.scalar(select(func.count()).select_from(DB.User))
        if s.scalar(select(DB.User).where(DB.User.email == email)): return jsonify({"ok": False, "error": "email sudah terdaftar"}), 409
        u = DB.User(email=email, name=name or email.split("@")[0], password_hash=generate_password_hash(pw), is_admin=(n == 0), last_login_at=DB.now()); s.add(u); s.flush(); uid = u.id; pub = u.public()
    return _issue(jsonify({"ok": True, "user": pub}), uid)

@bp.post("/api/auth/login")
def login():
    j = request.get_json(force=True); email = (j.get("email") or "").strip().lower(); pw = j.get("password") or ""
    ip = client_ip(); pair = (email, ip)   # dicatat sebelum password dicek, supaya permintaan paralel tidak lolos
    if wait := LOGIN_IP.take(ip): return too_many(wait)
    if wait := LOGIN_PAIR.take(pair): return too_many(wait)
    with DB.session() as s:
        u = s.scalar(select(DB.User).where(DB.User.email == email))
        if not check_password_hash(u.password_hash if u else _DUMMY_HASH, pw) or not u: return jsonify({"ok": False, "error": "email atau password salah"}), 401
        if not u.is_active: return jsonify({"ok": False, "error": "akun dinonaktifkan; hubungi admin"}), 403
        u.last_login_at = DB.now(); uid = u.id; pub = u.public()
    LOGIN_PAIR.clear(pair); LOGIN_IP.undo(ip)
    return _issue(jsonify({"ok": True, "user": pub}), uid)

@bp.post("/api/auth/logout")
def logout():
    sid = request.cookies.get(COOKIE)
    if sid:
        with DB.session() as s: s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.id == sid))
    resp = jsonify({"ok": True}); resp.delete_cookie(COOKIE); return resp

@bp.get("/api/auth/me")
def me():
    u = current_user()
    return jsonify({"ok": True, "user": u.public() if u else None, "open_signup": open_signup()})

@bp.post("/api/auth/password")
@login_required
def change_password():
    j = request.get_json(force=True)
    if len(j.get("new") or "") < 8: return jsonify({"ok": False, "error": "password baru minimal 8 karakter"}), 400
    if wait := PASSWORD_USER.take(g.user.id): return too_many(wait)
    with DB.session() as s:
        u = s.get(DB.User, g.user.id)
        if not check_password_hash(u.password_hash, j.get("old") or ""): return jsonify({"ok": False, "error": "password lama salah"}), 401
        u.password_hash = generate_password_hash(j["new"])
        s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.user_id == u.id, DB.LoginSession.id != g.session_id))  # perangkat lain harus masuk ulang
    PASSWORD_USER.clear(g.user.id)
    return jsonify({"ok": True})

# ---- kunci API per user (nilai hanya tersimpan di DB, tak pernah kembali ke klien) ----
SECRET_NAMES = ("ELEVENLABS_API_KEY",)

def get_user_secret(user_id, name):
    with DB.session() as s:
        r = s.get(DB.UserSecret, (user_id, name)); return r.value if r else None

@bp.get("/api/auth/secrets")
@login_required
def secrets_list():
    with DB.session() as s:
        have = {r.name for r in s.scalars(select(DB.UserSecret).where(DB.UserSecret.user_id == g.user.id))}
    return jsonify({"ok": True, "set": sorted(have)})

@bp.post("/api/auth/secrets")
@login_required
def secrets_set():
    j = request.get_json(force=True); name = j.get("name", ""); val = (j.get("value") or "").strip()
    if name not in SECRET_NAMES: abort(400, "nama kunci tidak dikenal")
    with DB.session() as s:
        if val: s.merge(DB.UserSecret(user_id=g.user.id, name=name, value=val, updated_at=DB.now()))
        else: s.execute(DB.UserSecret.__table__.delete().where(DB.UserSecret.user_id == g.user.id, DB.UserSecret.name == name))
    return jsonify({"ok": True, "key_set": bool(val)})
