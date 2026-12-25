"""Uji cepat keamanan login & perintah server (tanpa render). Jalankan: studio/.venv/bin/python studio/tests/security_test.py"""
import json, os, subprocess, sys, tempfile
from pathlib import Path
STUDIO = Path(__file__).resolve().parents[1]
os.environ.update(KT_DATA=tempfile.mkdtemp(prefix="kt-sec-"), STUDIO_AI="template", STUDIO_TRUST_PROXY="1", STUDIO_OPEN_SIGNUP="0", STUDIO_YOUTUBE="", GOOGLE_CLIENT_ID="uji", GOOGLE_CLIENT_SECRET="uji")
sys.path.insert(0, str(STUDIO))
import app as APP, auth, db as DB, publish
fails = 0; n = 0
def check(name, ok, extra=""):
    global fails, n; n += 1; fails += 0 if ok else 1; print("✅" if ok else "❌", name, "" if ok else f"— {str(extra)[:300]}")
def manage(*a, stdin=""): return subprocess.run([sys.executable, str(STUDIO / "manage.py"), *a], input=stdin, capture_output=True, text=True)
def cl(): return APP.app.test_client()
def login(c, email, pw, ip="203.0.113.1"): return c.post("/api/auth/login", json={"email": email, "password": pw}, headers={"X-Forwarded-For": ip, "X-Forwarded-Proto": "https"})

check("pendaftaran tertutup: orang luar tidak bisa merebut akun admin pertama", cl().post("/api/auth/register", json={"email": "x@contoh.id", "password": "rahasia123"}).status_code == 403)
check("manage admin menolak password pendek", manage("admin", "--email", "bos@contoh.id", stdin="pendek\n").returncode != 0)
r = manage("admin", "--email", "Bos@contoh.id", stdin="rahasia123\n"); check("manage admin membuat akun", r.returncode == 0 and "dibuat" in r.stdout, r.stderr)
c = cl(); r = login(c, "bos@contoh.id", "rahasia123"); ck = r.headers.get("Set-Cookie", "")
check("masuk sebagai admin; cookie Secure+HttpOnly+SameSite di belakang HTTPS", r.status_code == 200 and r.get_json()["user"]["is_admin"] and all(x in ck for x in ("Secure", "HttpOnly", "SameSite=Lax")), ck)
check("health untuk skrip VPS: ok & tidak sibuk", c.get("/api/health").get_json()["busy"] is False and b'"busy":false' in c.get("/api/health").data)

codes = [login(cl(), "bos@contoh.id", "salah", "198.51.100.7").status_code for _ in range(6)]; check("5 tebakan salah → ke-6 ditolak 429", codes == [401] * 5 + [429], codes)
r = login(cl(), "bos@contoh.id", "rahasia123", "198.51.100.7"); check("selama diblokir password benar pun ditolak, dengan Retry-After", r.status_code == 429 and int(r.headers["Retry-After"]) > 0)
check("IP lain tetap bisa masuk (pemilik akun tidak terkunci)", login(cl(), "bos@contoh.id", "rahasia123", "203.0.113.9").status_code == 200)
codes = [login(cl(), f"a{i}@contoh.id", "salah", "198.51.100.8").status_code for i in range(31)]; check("menebak banyak email dari satu IP → 429", codes[:30] == [401] * 30 and codes[30] == 429, codes)
codes = [login(cl(), "bos@contoh.id", "salah", f"2001:db8:1:2::{i:x}").status_code for i in range(1, 7)]; check("ganti-ganti alamat IPv6 dalam satu /64 tetap dibatasi", codes[-1] == 429, codes)
for _ in range(8): last = login(cl(), "bos@contoh.id", "rahasia123", "203.0.113.20").status_code
check("login benar berulang tidak pernah diblokir", last == 200)

c2 = cl(); login(c2, "bos@contoh.id", "rahasia123", "203.0.113.21")
codes = [c.post("/api/auth/password", json={"old": "salah", "new": "barubaru1"}).status_code for _ in range(6)]; check("menebak password lama dibatasi", codes == [401] * 5 + [429], codes)
auth.PASSWORD_USER.hits.clear(); r = c.post("/api/auth/password", json={"old": "rahasia123", "new": "barubaru1"}); check("ganti password memutus perangkat lain, sesi sendiri tetap", r.status_code == 200 and c.get("/api/projects").status_code == 200 and c2.get("/api/projects").status_code == 401)

url = c.get("/api/youtube/connect").get_json()["url"]; state = url.split("state=")[1].split("&")[0]
check("callback YouTube di browser orang lain ditolak", cl().get(f"/api/youtube/callback?state={state}&code=x").status_code == 403)
r = cl().get("/p/a%26b%23c"); check("jalur di ?next= di-escape", r.headers["Location"].endswith("/login?next=/p/a%26b%23c"), r.headers.get("Location"))

r = manage("admin", "--email", "bos@contoh.id", stdin="pulihkan99\n"); check("manage admin memulihkan akun: password baru, sesi lama mati", "dipulihkan" in r.stdout and c.get("/api/projects").status_code == 401 and login(cl(), "bos@contoh.id", "pulihkan99", "203.0.113.30").status_code == 200, r.stderr)
v = Path(os.environ["KT_DATA"]) / "v.json"; v.write_text(json.dumps({"bima": {"label": "Bima VPS", "provider": "espeak", "espeak": {"voice": "id"}}}))
r = manage("import-episodes", "--email", "bos@contoh.id", "--voices", str(v)); check("episode lama terimpor", r.returncode == 0 and "ep01" in r.stdout, r.stderr[-300:])
with DB.session() as s: ws = DB.DATA / s.query(DB.Project).one().workspace
check("hasil impor berupa salinan (bukan symlink ke folder git), suara lama ikut, narator tetap ada", not any(p.is_symlink() for p in (ws / "ep01").iterdir()) and json.loads((ws / "voices.json").read_text())["bima"]["label"] == "Bima VPS" and "narator" in json.loads((ws / "voices.json").read_text()))
check("impor kedua kali tidak menggandakan", "sudah pernah" in manage("import-episodes", "--email", "bos@contoh.id").stdout)
print(f"\n{'SEMUA LULUS' if not fails else str(fails) + ' GAGAL'} ({n} uji)"); sys.exit(1 if fails else 0)
