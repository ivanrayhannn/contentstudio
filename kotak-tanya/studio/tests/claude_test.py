"""Uji "Buat video dengan Claude" tanpa menghubungi Claude: sambungan admin, tombol, token sekali pakai, dan jalur penuh
lewat alat sesi (routine/kt.py) — kecuali render, yang diganti video uji. Jalankan: studio/.venv/bin/python studio/tests/claude_test.py"""
import io, json, os, re, shutil, subprocess, sys, tempfile, threading, time, zipfile
from pathlib import Path
STUDIO = Path(__file__).resolve().parents[1]; TMP = Path(tempfile.mkdtemp(prefix="kt-claude-"))
os.environ.update(KT_DATA=str(TMP / "studio"), STUDIO_AI="template", STUDIO_YOUTUBE="fake", STUDIO_CLAUDE="fake")
sys.path.insert(0, str(STUDIO))
import app as APP, claude_run as CR, db as DB, jobs as JOBS, videos as VID
from werkzeug.serving import make_server
srv = make_server("127.0.0.1", 0, APP.app, threaded=True); URL = f"http://127.0.0.1:{srv.server_port}"; os.environ["STUDIO_PUBLIC_URL"] = URL
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = 0; n = 0
def check(name, ok, extra=""):
    global fails, n; n += 1; fails += 0 if ok else 1; print("✅" if ok else "❌", name, "" if ok else f"— {str(extra)[:600]}", flush=True)
def payload(): return dict(x.split("=", 1) for x in (DB.DATA / "claude-fake.txt").read_text().split())
def job(jid): return JOBS.job_info(jid)
def run(jid, path="", method="post", token=None, **k): return getattr(APP.app.test_client(), method)(f"/api/claude/run/{jid}{path}", headers={"Authorization": f"Bearer {token}"} if token else {}, **k)

# ---- sambungan & izin ----
a, b = APP.app.test_client(), APP.app.test_client()
a.post("/api/auth/register", json={"email": "uji@contoh.id", "password": "rahasia123"}); b.post("/api/auth/register", json={"email": "lain@contoh.id", "password": "rahasia123"})
IDE = "Es krim Kwek hilang dari mangkuk, Bima curiga hantu, Luna membuktikan itu panas matahari"
pid = a.post("/api/projects", json={"title": "Kenapa Es Krim Meleleh", "idea": IDE, "target_duration": 12}).get_json()["project"]["id"]; pid_b = b.post("/api/projects", json={"title": "Punya Lain", "idea": IDE}).get_json()["project"]["id"]
FIRE = "https://api.anthropic.com/v1/claude_code/routines/trig_uji123/fire"; RAHASIA = "tiruan-rahasia-routine-123"
check("belum disambungkan → ditolak dengan petunjuk", "Panel admin" in a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}).get_json()["error"])
check("alamat selain api.anthropic.com ditolak", all(a.put("/api/admin/claude", json={"url": u, "token": RAHASIA}).status_code == 400 for u in ("https://jahat.id/v1/claude_code/routines/trig_uji/fire", "http://api.anthropic.com/v1/claude_code/routines/trig_uji/fire", FIRE + "@jahat.id", FIRE + "?x=1", "https://api.anthropic.com/v1/claude_code/routines/../x/fire")))
check("alamat baru tanpa token ditolak", a.put("/api/admin/claude", json={"url": FIRE}).status_code == 400)
check("admin menyimpan sambungan", a.put("/api/admin/claude", json={"url": FIRE, "token": RAHASIA}).get_json()["configured"])
r = a.get("/api/admin/claude"); check("token tidak pernah dikirim balik; prompt memuat alamat studio", RAHASIA.encode() not in r.data and URL in r.get_json()["prompt"] and r.get_json()["domain"] == "127.0.0.1", r.data)
check("pengguna biasa: tidak bisa memakai, melihat, atau mengubah sambungan", b.get("/api/claude").get_json()["can_use"] is False and b.post(f"/api/p/{pid_b}/claude", json={"mode": "ide"}).status_code == 403 and b.get("/api/admin/claude").status_code == 403 and b.put("/api/admin/claude", json={"url": FIRE, "token": RAHASIA}).status_code == 403)
check("proyek orang lain 404, mode asing 400, storyboard kosong 400", a.post(f"/api/p/{pid_b}/claude", json={"mode": "ide"}).status_code == 404 and a.post(f"/api/p/{pid}/claude", json={"mode": "tes"}).status_code == 400 and a.post(f"/api/p/{pid}/claude", json={"mode": "storyboard"}).status_code == 400)

# ---- permintaan ke Claude (requests tiruan) ----
import requests
asli = requests.post; kirim = []
class R:
    def __init__(s, code, body=None): s.status_code = code; s.body = body
    def json(s):
        if s.body is None: raise ValueError
        return s.body
def tiruan(jawab): 
    def post(url, **k): kirim.append((url, k)); return jawab
    return post
os.environ["STUDIO_CLAUDE"] = ""
requests.post = tiruan(R(200, {"claude_code_session_url": "https://claude.ai/code/session_abc"})); s = CR._fire(FIRE, RAHASIA, "mode=ide"); u, k = kirim[-1]
check("permintaan sesuai dokumentasi, tanpa mengikuti pengalihan", s == "https://claude.ai/code/session_abc" and u == FIRE and k["headers"]["Authorization"] == f"Bearer {RAHASIA}" and k["headers"]["anthropic-version"] and k["json"] == {"text": "mode=ide"} and k["allow_redirects"] is False)
requests.post = tiruan(R(200, {"claude_code_session_url": "javascript:alert(1)"})); check("alamat sesi yang aneh tidak dipakai", CR._fire(FIRE, RAHASIA, "x") == "")
pesan = {}
for code in (400, 401, 403, 404, 429, 503):
    requests.post = tiruan(R(code)); kirim.clear()
    r = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}); pesan[code] = r.get_json()["error"]; assert r.status_code == 502 and len(kirim) == 1
check("tiap kegagalan punya pesan sendiri, tidak diulang otomatis, dan tidak meninggalkan job berjalan", len(set(pesan.values())) == 6 and not JOBS.active_for_project(pid) and RAHASIA not in str(pesan), pesan)
requests.post = asli; os.environ["STUDIO_CLAUDE"] = "fake"

# ---- token sekali pakai ----
jid = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}).get_json()["job"]; p = payload(); T = p["token"]
with DB.session() as s: simpan = s.get(DB.ClaudeRun, jid).token_hash
check("job berjalan dengan tautan sesi; token hanya disimpan sebagai hash", p["job"] == jid and job(jid)["status"] == "running" and job(jid)["result"]["session_url"].startswith("https://claude.ai/") and T not in simpan and T.encode() not in a.get(f"/api/jobs/{jid}").data)
r = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}); check("klik kedua ditolak dengan nama job yang berjalan", r.status_code == 409 and "Claude: cerita + video" in r.get_json()["error"], r.data)
def tanam(jenis):
    with DB.session() as s: j = DB.AiJob(user_id=job(jid)["user_id"], project_id=pid, job_type=jenis, name=f"uji {jenis}", status="running", progress=40); s.add(j); s.flush(); return j.id
def buang(x):
    with DB.session() as s: s.delete(s.get(DB.AiJob, x))
with DB.session() as s: s.get(DB.AiJob, jid).status = "failed"
x = tanam("generate"); r = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}); check("render yang sedang berjalan tidak menghalangi Claude", r.status_code == 200, r.data); jid2 = r.get_json()["job"]; buang(x)
a.post(f"/api/claude/jobs/{jid2}/cancel"); x = tanam("storyline"); r = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}); check("storyline yang sedang disusun ditunggu dulu", r.status_code == 409 and "uji storyline" in r.get_json()["error"] and "40%" in r.get_json()["error"], r.data); buang(x)
with DB.session() as s: s.get(DB.AiJob, jid).status = "running"
w = CR.Workspace(DB.DATA / "ws" / pid); w.ep_dir("ep01").mkdir(); check("nomor episode yang dipesan job antre tidak dipakai video lain", w.next_ep() == "ep02")
check("tanpa token / token salah → 404, termasuk lewat cookie admin", run(jid, method="get").status_code == 404 and run(jid, method="get", token="salah").status_code == 404 and a.get(f"/api/claude/run/{jid}").status_code == 404)
check("token job tidak membuka API lain", APP.app.test_client().get("/api/projects", headers={"Authorization": f"Bearer {T}"}).status_code == 401)
r = run(jid, method="get", token=T).get_json(); check("bahan berisi ide saja (tanpa data pengguna)", r["project"]["idea"] == IDE and "storyboard" not in r and "uji@contoh.id" not in json.dumps(r))
JOBS._started = False; JOBS.start_workers(); h = a.get("/api/health").get_json()
check("server dimulai ulang: job Claude tetap berjalan dan tidak menahan pembaruan", job(jid)["status"] == "running" and h["busy"] is False)
check("suara: teks kosong/terlalu panjang/tokoh asing ditolak", all(run(jid, "/tts", token=T, json=x).status_code == 400 for x in ({"speaker": "bima", "text": ""}, {"speaker": "bima", "text": "x" * 301}, {"speaker": "../x", "text": "halo"})))
with DB.session() as s: s.get(DB.ClaudeRun, jid).tts_used = CR.MAX_TTS
check("suara: ada batas per job", run(jid, "/tts", token=T, json={"speaker": "bima", "text": "halo"}).status_code == 429)
check("orang lain tidak bisa membatalkan", b.post(f"/api/claude/jobs/{jid}/cancel").status_code == 404)
a.post(f"/api/claude/jobs/{jid}/cancel"); check("dibatalkan → token mati (410)", job(jid)["status"] == "failed" and run(jid, method="get", token=T).status_code == 410 and run(jid, "/result", token=T).status_code == 410)
jid = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}).get_json()["job"]
with DB.session() as s: s.get(DB.ClaudeRun, jid).touched_at = time.time() - CR.STALE - 5
CR.expire_stale(); check("tanpa kabar 3 jam → gagal dengan penjelasan", job(jid)["status"] == "failed" and "3 jam" in job(jid)["error"])

# ---- jalur penuh lewat alat sesi ----
def kt(*x): 
    r = subprocess.run([sys.executable, str(STUDIO / "routine" / "kt.py"), *x], capture_output=True, text=True, env={**os.environ, "KT_KERJA": str(TMP / "kerja")}); return r.returncode, r.stdout + r.stderr
def mulai(): p = payload(); return kt("mulai", "--url", URL, "--mode", p["mode"], "--job", p["job"], "--token", p["token"])
def render_tiruan():
    d = TMP / "kerja/data/ws/ep01"; dur = json.loads((d / "timeline.json").read_text())["duration"]
    for nm in ("silent", "clean", "studio_mix", "final"): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"testsrc=size=180x320:rate=30:duration={dur}", "-f", "lavfi", "-i", f"sine=duration={dur}", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", str(d / f"ep01_{nm}.mp4")], check=True)
    return dur
jid = a.post("/api/admin/claude/test").get_json()["job"]; c, o = mulai(); check("tes sambungan selesai dari sisi sesi", c == 0 and job(jid)["status"] == "done", o)
jid = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}).get_json()["job"]; c, o = mulai(); check("sesi mulai: bahan terambil, pengguna dikabari", c == 0 and "Claude mulai bekerja" in job(jid)["log"], o)
K = TMP / "kerja"; (K / "naskah.json").write_text(json.dumps({"title": "", "beats": [], "scenes": [{"place": "bulan", "dialogue": [{"speaker": "budi", "text": ""}]}]})); c, o = kt("bangun")
check("naskah salah ditolak dengan daftar perbaikan", c != 0 and "place harus" in o and "speaker harus" in o and "Traceback" not in o, o)
sc = lambda **k: {"beat_label": "konflik", "title": "Adegan", "visual": "es krim di meja", "place": "meja", "shot": "medium", "mood": "senang", "duration": 3, "on_screen_text": "", "dialogue": [{"speaker": "bima", "text": "Halo semuanya!"}], **k}
(K / "naskah.json").write_text(json.dumps({"title": "Es Krim Kwek", "summary": "Ringkas.", "beats": [{"label": "hook", "content": "Es krim hilang.", "duration": 3}, {"label": "penutup", "content": "Karena panas.", "duration": 3}], "scenes": [sc(beat_label="hook"), sc(beat_label="penutup", dialogue=[{"speaker": "luna", "text": "Karena panas!"}, {"speaker": "kwek", "text": "Kwek!"}])]}))
c, o = kt("bangun"); ex = K / "data/ws/ep01/extras.js"; check("bangun: suara dari studio, tata waktu tercetak, extras.js tersedia", c == 0 and "TATA WAKTU" in o and "suara cadangan" not in o and ex.exists(), o)
rusak = ex.read_text(); ex.write_text("export default function () { throw new Error('sengaja rusak'); }"); c, o = kt("gambar", "1"); check("extras.js rusak → pesan kesalahannya terlihat", c != 0 and "sengaja rusak" in o and "Traceback" not in o, o)
ex.write_text(rusak); c, o = kt("gambar", "1,2,4"); check("cuplikan → satu lembar gambar", c == 0 and VID.probe(K / "lembar.jpg")["width"] > 900, o)
c, o = kt("kirim"); check("kirim sebelum render ditolak", c != 0 and "render" in o, o)
dur = render_tiruan(); c, o = kt("kirim"); d = job(jid); full = a.get(f"/api/projects/{pid}/full").get_json(); v = full["videos_full"][0] if full["videos_full"] else {}
check("kirim → video masuk proyek beserta storyline & storyboard", c == 0 and d["status"] == "done" and v.get("source") == "claude" and {"final", "studio_mix", "clean"} <= {x["label"] for x in v["versions"]} and full["storyline_full"]["engine"] == "claude" and len(full["storyboard_full"]["scenes"]) == 2 and full["stage"] == "video", (o, d, v))
ws = DB.DATA / "ws" / pid; ep = v["ep"]; e = a.get(f"/api/p/{pid}/ep/{ep}").get_json()
check("episode bisa dibuka di editor, lengkap dengan suara dan extras.js", all(x["dur"] > 0.2 for x in e["timeline"]["vo"]) and (ws / ep / "extras.js").exists() and (ws / "audio" / "envelopes.json").exists(), (e.get("error"), sorted(x.name for x in (ws / ep).iterdir()), [x["dur"] for x in e["timeline"]["vo"]]))
check("hasil kedua untuk job yang sama ditolak", kt("kirim")[0] != 0 and len(a.get(f"/api/projects/{pid}/full").get_json()["videos_full"]) == 1)
ver = full["storyboard_full"]["version"]; jid = a.post(f"/api/p/{pid}/claude", json={"mode": "storyboard"}).get_json()["job"]; c, o = mulai(); nk = json.loads((K / "naskah.json").read_text())
check("mode storyboard: naskah terisi dari storyboard, folder kerja lama dibuang", c == 0 and len(nk["scenes"]) == 2 and nk["scenes"][0]["visual"] == "es krim di meja" and not (K / "paket.zip").exists(), o)
T = payload()["token"]; kt("bangun"); render_tiruan(); sys.path.insert(0, str(STUDIO)); import episodes_io as EIO
root = K / "data/ws"; tlf = root / "ep01/timeline.json"; tl0 = tlf.read_text(); jahat = json.loads(tl0); jahat["vo"][0]["id"] = "../../../kabur"; tlf.write_text(json.dumps(jahat)); z = EIO.export_zip(root, "ep01", "x", include_lib=False, include_renders=True); tlf.write_text(tl0); os.utime(tlf, (time.time() - 60,) * 2)
def hasil(data, meta="{}"): return run(jid, "/result", token=T, data={"file": (io.BytesIO(data), "p.zip"), "meta": meta})
r = hasil(z); check("paket dengan jalur keluar folder ditolak", r.status_code == 400 and not list(TMP.rglob("kabur*")), r.data)
check("paket kosong / tanpa berkas ditolak, job tetap berjalan", hasil(b"bukan zip").status_code == 400 and run(jid, "/result", token=T, data={}).status_code == 400 and job(jid)["status"] == "running")
c, o = kt("kirim"); full = a.get(f"/api/projects/{pid}/full").get_json(); check("mode storyboard: video kedua masuk, storyboard pengguna tidak diganti", c == 0 and len(full["videos_full"]) == 2 and full["storyboard_full"]["version"] == ver and not list((ws / ".studio/uploads").glob("import-*")), o)
jid = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}).get_json()["job"]; mulai(); c, o = kt("gagal", "browser tidak bisa dipasang"); check("sesi bisa melapor gagal", "browser tidak bisa" in job(jid)["error"], o)
r = a.delete("/api/admin/claude"); check("putuskan sambungan", a.get("/api/claude").get_json()["configured"] is False)
srv.shutdown(); shutil.rmtree(TMP, ignore_errors=True)
print(f"\n{'SEMUA LULUS' if not fails else str(fails) + ' GAGAL'} ({n} uji)"); sys.exit(1 if fails else 0)
