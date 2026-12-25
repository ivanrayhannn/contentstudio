"""Uji alur bisnis lewat API (tanpa browser): daftar → login → proyek → storyline → storyboard → generate video (render pendek)
→ unggah MP4 jadi episode berlatar video → publish (mode tiruan). Jalankan:
  KT_DATA=/tmp/ktdata STUDIO_AI=template STUDIO_YOUTUBE=fake studio/.venv/bin/python studio/tests/backend_test.py
"""
import json, os, sys, time, io, shutil, subprocess, tempfile
from pathlib import Path
os.environ.setdefault("STUDIO_AI", "template"); os.environ.setdefault("STUDIO_YOUTUBE", "fake")
os.environ.setdefault("KT_DATA", tempfile.mkdtemp(prefix="kt-backend-"))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as APP, jobs as JOBS, db as DB, videos as VID

c = APP.app.test_client(); fails = 0
def check(name, ok, extra=""):
    global fails; fails += 0 if ok else 1; print(("✅" if ok else "❌"), name, ("— " + str(extra)[:300]) if (extra and not ok) else "")
def J(r):
    j = r.get_json(); return {} if j is None else j
def wait(jid, timeout=900):
    d = JOBS.wait(jid, timeout); return d

# auth
r = c.post("/api/auth/register", json={"email": "uji@contoh.id", "name": "Uji", "password": "rahasia123"}); check("daftar user pertama (admin)", r.status_code == 200 and J(r)["user"]["is_admin"], r.data[:200])
check("tanpa login ditolak 401", APP.app.test_client().get("/api/projects").status_code == 401)
r = c.post("/api/auth/register", json={"email": "uji@contoh.id", "password": "rahasia123"}); check("email ganda ditolak 409", r.status_code == 409)
r = c.post("/api/auth/login", json={"email": "uji@contoh.id", "password": "salah"}); check("password salah 401", r.status_code == 401)
r = c.get("/api/auth/me"); check("me → user login", J(r)["user"]["email"] == "uji@contoh.id")

# proyek
r = c.post("/api/projects", json={"title": "Kenapa Es Krim Meleleh", "idea": "Es krim Kwek hilang dari mangkuk, Bima curiga hantu, Luna membuktikan itu panas matahari", "tone": "Kocak", "target_duration": 12, "platform": "youtube"})
p = J(r)["project"]; pid = p["id"]; check("buat proyek + workspace", r.status_code == 200 and (DB.DATA / p["workspace"] / "audio" / "sfx").exists() and (DB.DATA / p["workspace"] / "render.js").exists(), r.data[:200])
c2 = APP.app.test_client(); c2.post("/api/auth/register", json={"email": "lain@contoh.id", "password": "rahasia123"})
check("user lain tidak bisa membuka proyek (404)", c2.get(f"/api/projects/{pid}").status_code == 404 and c2.get(f"/api/p/{pid}/episodes").status_code == 404)
check("editor proyek kosong: 0 episode", J(c.get(f"/api/p/{pid}/episodes")) == [])

# storyline
jid = J(c.post(f"/api/p/{pid}/storyline/generate"))["job"]; d = wait(jid, 60); check("job storyline selesai (template)", d["status"] == "done", d.get("error"))
full = J(c.get(f"/api/projects/{pid}/full")); sl = full["storyline_full"]
check("storyline v1: hook/konflik/penutup, durasi total = target", sl and [b["label"] for b in sl["beats"]][0] == "hook" and sl["beats"][-1]["label"] == "penutup" and sum(b["duration_estimate"] for b in sl["beats"]) == 12, sl)
beats = sl["beats"]; beats[0]["content"] = "Kwek berteriak: es krimnya LENYAP!"
r = c.put(f"/api/p/{pid}/storyline", json={"beats": beats, "title": "Es Krim Lenyap"}); check("sunting storyline → versi 2", J(r)["storyline"]["version"] == 2 and J(r)["storyline"]["beats"][0]["content"].startswith("Kwek"), r.data[:200])
check("tahap proyek = storyline", J(c.get(f"/api/projects/{pid}"))["stage"] == "storyline")

# storyboard
jid = J(c.post(f"/api/p/{pid}/storyboard/generate"))["job"]; d = wait(jid, 60); check("job storyboard selesai", d["status"] == "done", d.get("error"))
sb = J(c.get(f"/api/projects/{pid}/full"))["storyboard_full"]
check("storyboard: adegan dengan dialog, tempat, shot; total ≈ target", sb and len(sb["scenes"]) >= 3 and all(sc["dialogue"] for sc in sb["scenes"]) and abs(sb["total"] - 12) < 1.5, sb and (len(sb["scenes"]), sb["total"]))
scenes = sb["scenes"]; scenes[0]["dialogue"].append({"speaker": "narator", "text": "Hari itu panas sekali."}); scenes[1]["place"] = "kotak"
r = c.put(f"/api/p/{pid}/storyboard", json={"scenes": scenes}); check("sunting storyboard → v2 dengan narator", J(r)["storyboard"]["version"] == 2 and any(d["speaker"] == "narator" for d in J(r)["storyboard"]["scenes"][0]["dialogue"]), r.data[:300])

# generate video (render ±12 dtk ≈ 400 frame)
t0 = time.time(); r = c.post(f"/api/p/{pid}/generate", json={}); jid = J(r)["job"]; ep = J(r)["ep"]; check("job generate dimulai", r.status_code == 200 and ep == "ep01", r.data[:200])
check("generate ganda ditolak 409", c.post(f"/api/p/{pid}/generate", json={}).status_code == 409)
d = wait(jid, 1200); check(f"job generate selesai ({time.time() - t0:.0f} dtk)", d["status"] == "done", (d.get("error") or "") + "\n" + d.get("log", "")[-1500:])
ws = DB.DATA / p["workspace"]
tl = json.loads((ws / ep / "timeline.json").read_text()) if (ws / ep / "timeline.json").exists() else {}
check("timeline: baris VO per dialog (tanpa kwek) + jingle, sfx, durasi ≥ target", tl and len([v for v in tl["vo"] if v["speaker"] != "jingle"]) >= 4 and tl["duration"] >= 12 and tl["sfx"], tl and (len(tl["vo"]), tl["duration"]))
check("berkas render: silent, studio_mix, final", all((ws / ep / f"{ep}_{k}.mp4").exists() for k in ("silent", "studio_mix", "final")), list((ws / ep).glob("*.mp4")))
vdur = [VID.probe(ws / ep / f"{ep}_{k}.mp4")["duration"] for k in ("silent", "studio_mix", "final")]; check("panjang video = durasi timeline (tidak terpotong / kepanjangan)", all(abs(x - tl["duration"]) < 0.2 for x in vdur), (vdur, tl["duration"]))
AI = __import__("ai"); long = "Bima yakin ada penjelasan ajaib di balik langit biru padahal udara di sekitar kita bening sekali, tapi Luna tidak percaya begitu saja sampai ada bukti."
check("dialog panjang tidak dipotong di tengah kata", AI.clip_line(long, 120).endswith("bening sekali") and AI.clip_line("satu dua tiga empat", 12) == "satu dua" and AI.clip_line("pendek", 120) == "pendek" and all(d["text"].split()[-1] in sc["visual"] or d["speaker"] in ("kwek", "narator") for sc in sb["scenes"] for d in sc["dialogue"]))
vids = J(c.get(f"/api/p/{pid}/videos")); check("tercatat di videos + versi", vids and vids[0]["ep"] == ep and {v["label"] for v in vids[0]["versions"]} >= {"silent", "studio_mix", "final"}, vids)
epi = J(c.get(f"/api/p/{pid}/ep/{ep}")); check("editor membuka episode hasil generate (VO berdurasi, media studio_mix)", all(v["dur"] > 0.2 for v in epi["timeline"]["vo"]) and epi["media"]["studio_mix"], epi.get("media"))
check("tahap proyek = video", J(c.get(f"/api/projects/{pid}"))["stage"] == "video")

# unggah MP4 → episode berlatar video
src = ws / ep / f"{ep}_final.mp4"
r = c.post(f"/api/p/{pid}/videos/upload", data={"file": (open(src, "rb"), "dari-claude.mp4"), "title": "Video dari Claude", "edit": "1"}, content_type="multipart/form-data")
up = J(r); check("unggah MP4 diterima", r.status_code == 200 and up["ep"] == "ep02", r.data[:200])
d = wait(up["job"], 600); check("episode video siap (webm + audio sumber)", d["status"] == "done" and (ws / "ep02" / "source.webm").exists() and (ws / "audio" / "ep02_source.wav").exists(), d.get("error"))
r = c.post(f"/api/p/{pid}/ep/ep02/vo", json={"speaker": "narator", "text": "Ini video dari Claude dengan narasi tambahan.", "t": 1.0}); check("tambah VO narator ke episode video", r.status_code == 200 and J(r)["src"].startswith("tts:"), r.data[:200])
check("daftar video: 2 (generate + unggahan)", len(J(c.get(f"/api/p/{pid}/videos"))) == 2)

# impor MP4 ke proyek baru → tambah suara → render final (proyek ini belum pernah generate, jadi belum punya envelopes.json)
def terang(f, t):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(t), "-i", str(f), "-frames:v", "1", "-vf", "scale=8:8,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    return sum(raw) / max(1, len(raw))
def impor(dur, vo_t):
    q = J(c.post("/api/projects", json={"title": "Impor saja", "idea": "video dari luar"}))["project"]; qw = DB.DATA / q["workspace"]; f = DB.DATA / "impor.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"color=black:s=360x640:r=30:d={dur},geq=lum='40+60*T':cb=128:cr=128", "-f", "lavfi", "-i", f"sine=f=330:d={dur}", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", str(f)], check=True)
    u = J(c.post(f"/api/p/{q['id']}/videos/upload", data={"file": (open(f, "rb"), "luar.mp4"), "edit": "1"}, content_type="multipart/form-data")); wait(u["job"], 300); e = u["ep"]
    c.post(f"/api/p/{q['id']}/ep/{e}/vo", json={"speaker": "narator", "text": "Narasi tambahan.", "t": vo_t})
    out = {}
    for kind in ("clean", "final"):
        d = wait(J(c.post(f"/api/p/{q['id']}/ep/{e}/render?kind={kind}"))["job"], 900); out[kind] = (d["status"], d.get("error"), VID.probe(qw / e / (f"{e}_clean.mp4" if kind == "clean" else f"{e}_final.mp4"))["duration"])
    out["gerak"] = [(round(terang(f, t)), round(terang(qw / e / f"{e}_final.mp4", t))) for t in (0.1, dur - 0.2)]
    c.delete(f"/api/projects/{q['id']}"); return out
r = impor(3, 1.0); check("MP4 impor: pratinjau bersih & render final jadi, panjangnya sama dengan sumber", all(r[k][0] == "done" and abs(r[k][2] - 3) < 0.2 for k in ("clean", "final")), r)
check("gambar MP4 impor bergerak sesuai sumber (tidak beku di frame pertama)", all(abs(a - b) < 15 for a, b in r["gerak"]) and r["gerak"][1][1] - r["gerak"][0][1] > 80, r["gerak"])

# publish (tiruan)
check("status youtube: terkonfigurasi (fake), belum terhubung", J(c.get("/api/youtube/status"))["configured"] and not J(c.get("/api/youtube/status"))["account"])
r = c.post(f"/api/p/{pid}/publish", json={"version_id": "x"}); check("publish tanpa versi valid ditolak", r.status_code == 400)
c.get("/api/youtube/connect"); check("akun youtube terhubung (fake)", J(c.get("/api/youtube/status"))["account"]["channel_title"].startswith("Kanal"))
final = next(v for v in vids[0]["versions"] if v["label"] == "final")
r = c.post(f"/api/p/{pid}/publish", json={"version_id": final["id"], "title": "Kenapa Es Krim Meleleh? | KOTAK TANYA", "description": "Eksperimen Bima & Luna", "tags": ["anak", "sains"], "privacy": "public"})
pub = J(r); check("publish dimulai", r.status_code == 200, r.data[:200])
d = wait(pub["job"], 60); pd = J(c.get(f"/api/p/{pid}/publications/{pub['publication_id']}"))
check("publikasi selesai dengan URL, proyek completed", d["status"] == "done" and pd["status"] == "done" and pd["url"].startswith("https://youtu.be/") and J(c.get(f"/api/projects/{pid}"))["status"] == "completed", pd)
r = c.post(f"/api/p/{pid}/publish", json={"version_id": final["id"], "title": "Terjadwal", "privacy": "public", "publish_at": "2030-01-01T10:00:00+07:00"})
d = wait(J(r)["job"], 60); pd = J(c.get(f"/api/p/{pid}/publications/{J(r)['publication_id']}")); check("publish terjadwal → status scheduled, waktu UTC", pd["status"] == "scheduled" and pd["publish_at"] == "2030-01-01T03:00:00Z", pd)
r = c.post(f"/api/p/{pid}/publish", json={"version_id": final["id"], "publish_at": "2020-01-01T00:00:00Z"}); check("jadwal lampau ditolak", r.status_code == 400)

# panel admin: manajemen user
check("user biasa ditolak dari /api/admin (403)", c2.get("/api/admin/users").status_code == 403 and c2.get("/admin").status_code == 403)
ul = J(c.get("/api/admin/users")); check("admin melihat daftar user + hitungan proyek", len(ul["users"]) == 2 and next(u for u in ul["users"] if u["email"] == "uji@contoh.id")["projects"] == 1 and ul["me"] == ul["users"][0]["id"], ul)
r = c.post("/api/admin/users", json={"email": "baru@contoh.id", "name": "Baru", "password": "rahasia123"}); nu = J(r).get("user", {}); check("admin membuat akun", r.status_code == 200 and nu.get("email") == "baru@contoh.id" and not nu.get("is_admin"), r.data[:200])
check("email ganda saat membuat akun → 409", c.post("/api/admin/users", json={"email": "baru@contoh.id", "password": "rahasia123"}).status_code == 409)
c3 = APP.app.test_client(); check("akun buatan admin bisa masuk", c3.post("/api/auth/login", json={"email": "baru@contoh.id", "password": "rahasia123"}).status_code == 200)
r = c.patch(f"/api/admin/users/{nu['id']}", json={"is_active": False}); check("nonaktifkan → sesi diputus, login ditolak 403", J(r)["user"]["is_active"] is False and c3.get("/api/projects").status_code == 401 and c3.post("/api/auth/login", json={"email": "baru@contoh.id", "password": "rahasia123"}).status_code == 403)
c.patch(f"/api/admin/users/{nu['id']}", json={"is_active": True, "password": "barubaru123", "name": "Baru Sekali", "is_admin": True}); r = c3.post("/api/auth/login", json={"email": "baru@contoh.id", "password": "barubaru123"}); check("aktifkan + reset password + jadikan admin", r.status_code == 200 and J(r)["user"]["is_admin"] and J(r)["user"]["name"] == "Baru Sekali", r.data[:200])
check("reset password memutus sesi lama: login pakai password lama 401", c3.post("/api/auth/login", json={"email": "baru@contoh.id", "password": "rahasia123"}).status_code == 401)
me_id = ul["me"]; check("tidak bisa menonaktifkan / menghapus diri sendiri", c.patch(f"/api/admin/users/{me_id}", json={"is_active": False}).status_code == 400 and c.delete(f"/api/admin/users/{me_id}").status_code == 400)
c3.patch(f"/api/admin/users/{nu["id"]}", json={"is_admin": False}); check("admin terakhir tidak bisa dicabut (dan user yang bukan admin lagi → 403)", c.patch(f"/api/admin/users/{me_id}", json={"is_admin": False}).status_code == 400 and c3.get("/api/admin/users").status_code == 403)
r = c.put("/api/admin/settings", json={"open_signup": False}); check("pendaftaran ditutup → daftar baru ditolak 403, /me melaporkan", J(r)["open_signup"] is False and APP.app.test_client().post("/api/auth/register", json={"email": "x@contoh.id", "password": "rahasia123"}).status_code == 403 and J(c.get("/api/auth/me"))["open_signup"] is False)
c.put("/api/admin/settings", json={"open_signup": True})
r = c.delete(f"/api/admin/users/{nu['id']}/sessions"); check("putus semua sesi user", J(r)["removed"] >= 1 and c3.get("/api/projects").status_code == 401)
lain_id = next(u["id"] for u in ul["users"] if u["email"] == "lain@contoh.id"); c2.post("/api/projects", json={"title": "Proyek Lain"}); ws2 = DB.DATA / J(c2.get("/api/projects"))[0]["workspace"]
r = c.delete(f"/api/admin/users/{lain_id}"); check("hapus user → proyek & workspace ikut terhapus, sesinya mati", J(r).get("removed_projects") == 1 and not ws2.exists() and c2.get("/api/projects").status_code == 401, r.data[:200])

# hapus proyek → workspace ikut terhapus
check("hapus proyek membersihkan workspace", J(c.delete(f"/api/projects/{pid}"))["ok"] and not ws.exists())
print(f"\n{'SEMUA LULUS' if not fails else str(fails) + ' GAGAL'}  (data: {DB.DATA})"); sys.exit(1 if fails else 0)
