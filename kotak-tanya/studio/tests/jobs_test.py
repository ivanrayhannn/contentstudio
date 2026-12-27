"""Uji menu Job: jeda, lanjut, batal, hapus — pada proses tiruan dan satu render video sungguhan.
Jalankan: studio/.venv/bin/python studio/tests/jobs_test.py [--render]   (--render: hanya bagian render sungguhan, ±1 menit)"""
import json, os, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path
STUDIO = Path(__file__).resolve().parents[1]; TMP = Path(tempfile.mkdtemp(prefix="kt-jobs-"))
os.environ.update(KT_DATA=str(TMP / "data"), STUDIO_AI="template", STUDIO_YOUTUBE="fake", STUDIO_CLAUDE="fake")
sys.path.insert(0, str(STUDIO))
import app as APP, db as DB, jobs as JOBS, videos as VID
fails = 0; n = 0
def check(name, ok, extra=""):
    global fails, n; n += 1; fails += 0 if ok else 1; print("✅" if ok else "❌", name, "" if ok else f"— {str(extra)[:500]}", flush=True)
def until(fn, t=20):
    end = time.time() + t
    while time.time() < end:
        if fn(): return True
        time.sleep(0.05)
    return False
st = lambda j: JOBS.job_info(j)["status"]
a, b = APP.app.test_client(), APP.app.test_client()
uid = a.post("/api/auth/register", json={"email": "uji@contoh.id", "password": "rahasia123"}).get_json()["user"]["id"]; b.post("/api/auth/register", json={"email": "lain@contoh.id", "password": "rahasia123"})
pid = a.post("/api/projects", json={"title": "Uji Job", "idea": "Kenapa balon bisa terbang tinggi ke langit?", "target_duration": 6}).get_json()["project"]["id"]
act = lambda j, x, c=a: c.post(f"/api/jobs/{j}/{x}")
def hitung(tag, langkah=400, on_abort=None, lane="cpu"):
    """Job yang menjalankan proses beranak: cucu prosesnya menulis angka terus-menerus."""
    f = TMP / f"{tag}.txt"; f.write_text("0"); py = f"import time\nfor i in range({langkah}):\n open({str(f)!r},'w').write(str(i+1)); time.sleep(.02)"
    def run(ctx): JOBS.run(["bash", "-c", f'{sys.executable} -c "$K" & wait $!'], check=True, env={**os.environ, "K": py}); ctx.progress(90); return {"tag": tag}
    return JOBS.enqueue(uid, pid, "render", f"uji {tag}", run, lane=lane, on_abort=on_abort), f
val = lambda f: int(f.read_text() or 0)
hidup = lambda f: subprocess.run(["pgrep", "-f", str(f)], capture_output=True).returncode == 0

if "--render" not in sys.argv:
    j1, f1 = hitung("satu"); j2, f2 = hitung("dua", 60); until(lambda: val(f1) > 5)
    check("satu job berat berjalan, yang berikutnya antre", st(j1) == "running" and st(j2) == "queued")
    check("job aktif tidak bisa dihapus", a.delete(f"/api/jobs/{j1}").status_code == 409)
    check("orang lain tidak bisa melihat atau mengendalikan", b.get(f"/api/jobs/{j1}").status_code == 404 and all(act(j1, x, b).status_code == 404 for x in ("pause", "resume", "cancel")) and b.delete(f"/api/jobs/{j1}").status_code == 404 and b.get("/api/jobs").get_json()["jobs"] == [])
    r = act(j1, "pause"); time.sleep(0.2); v = val(f1); time.sleep(0.6); check("jeda membekukan proses beserta anaknya", r.status_code == 200 and st(j1) == "paused" and val(f1) == v, (v, val(f1)))
    check("jeda dua kali ditolak rapi", act(j1, "pause").status_code == 409)
    check("job yang dijeda memberi giliran ke job berikutnya sampai selesai", until(lambda: st(j2) == "done") and val(f2) == 60 and st(j1) == "paused" and val(f1) == v, st(j2))
    j3, f3 = hitung("tiga"); until(lambda: val(f3) > 3); act(j1, "resume"); time.sleep(0.8); check("dilanjutkan saat jalur dipakai → menunggu giliran, tidak berbarengan", st(j1) == "queued" and val(f1) == v and st(j3) == "running")
    h = a.get("/api/health").get_json(); check("server melapor sibuk selama ada job aktif", h["busy"] is True)
    mulai = []; j4 = JOBS.enqueue(uid, pid, "render", "uji empat", lambda ctx: mulai.append(1), on_abort=lambda why: mulai.append(why)); act(j4, "cancel"); check("membatalkan yang masih antre: tidak pernah dijalankan, beres-beres dipanggil", st(j4) == "canceled" and mulai == ["dibatalkan"], mulai)
    act(j3, "cancel"); check("batal mematikan seluruh prosesnya", st(j3) == "canceled" and until(lambda: not hidup(f3), 6)); check("lalu job yang dilanjutkan jalan lagi dari titik terakhir", until(lambda: st(j1) == "running" and val(f1) > v + 3), (st(j1), val(f1), v))
    act(j1, "pause"); time.sleep(.2); act(j1, "cancel"); check("membatalkan job yang sedang dijeda", st(j1) == "canceled" and until(lambda: not hidup(f1), 6))
    j5, f5 = hitung("lima", 30); check("jalur tetap bisa dipakai setelah semua itu", until(lambda: st(j5) == "done"), st(j5))
    # dijeda saat masih antre, lalu dilanjutkan
    j6, f6 = hitung("enam", 60); until(lambda: val(f6) > 2); j7, f7 = hitung("tujuh", 20); act(j7, "pause"); until(lambda: st(j6) == "done"); time.sleep(.4)
    check("dijeda selagi antre → dilewati", st(j7) == "paused" and val(f7) == 0); act(j7, "resume"); check("dilanjutkan → dikerjakan sampai selesai", until(lambda: st(j7) == "done") and val(f7) == 20)
    # tekan jeda/lanjut berkali-kali: jalur tidak boleh bocor
    j8, f8 = hitung("delapan", 250); until(lambda: val(f8) > 2)
    for _ in range(8): act(j8, "pause"); act(j8, "resume"); time.sleep(.03)
    check("jeda/lanjut beruntun → tetap selesai, jalur kembali satu", until(lambda: st(j8) == "done", 25) and until(lambda: JOBS._lanes["cpu"].slots._value == 1, 3), (st(j8), JOBS._lanes["cpu"].slots._value))
    def gagal(ctx): ctx.log("coba"); raise RuntimeError("meledak")
    j9 = JOBS.enqueue(uid, pid, "render", "uji gagal", gagal); until(lambda: st(j9) == "failed"); check("kegagalan biasa tetap tercatat 'gagal'", "meledak" in JOBS.job_info(j9)["error"])
    # daftar, hapus, riwayat
    d = a.get("/api/jobs").get_json(); check("daftar: judul proyek, log terakhir, hitungan aktif", d["active"] == 0 and len(d["jobs"]) == 9 and d["jobs"][0]["project_title"] == "Uji Job" and a.get("/api/jobs?count=1").get_json()["active"] == 0, d["active"])
    check("hapus satu dari riwayat", a.delete(f"/api/jobs/{j9}").status_code == 200 and a.get(f"/api/jobs/{j9}").status_code == 404)
    # publikasi & unggahan yang dibatalkan
    with DB.session() as s: p = DB.Publication(project_id=pid, user_id=uid, title="x"); s.add(p); s.flush(); pub = p.id
    import publish
    tahan = [hitung(f"io{i}", lane="io")[0] for i in range(3)]; j = JOBS.enqueue(uid, pid, "publish", "unggah", publish.publish_job(pub, uid), lane="io", on_abort=lambda w: publish._pub_failed(pub, w)); act(j, "cancel"); [act(x, "cancel") for x in tahan]; until(lambda: not hidup(TMP / "io"), 8)
    with DB.session() as s: check("batal publish → publikasinya bisa diulang, bukan menggantung", s.get(DB.Publication, pub).status == "failed" and s.get(DB.Publication, pub).error == "dibatalkan")
    # Claude
    a.put("/api/admin/claude", json={"url": "https://api.anthropic.com/v1/claude_code/routines/trig_uji123/fire", "token": "tiruan-rahasia-routine-123"}); j = a.post(f"/api/p/{pid}/claude", json={"mode": "ide"}).get_json()["job"]
    check("job Claude: jeda ditolak dengan alasan, batal bisa", act(j, "pause").status_code == 400 and st(j) == "running" and act(j, "cancel").status_code == 200 and st(j) == "canceled")
    r = a.delete("/api/jobs").get_json(); check("hapus semua riwayat", a.get("/api/jobs").get_json()["jobs"] == [] and r["ok"])
else:
    import generate; from story import _latest_storyboard
    a.post(f"/api/p/{pid}/storyline/generate"); until(lambda: not JOBS.active_for_project(pid)); a.post(f"/api/p/{pid}/storyboard/generate"); until(lambda: not JOBS.active_for_project(pid))
    with DB.session() as s: sb = _latest_storyboard(s, pid)
    ep = "ep01"; w = generate.Workspace(DB.DATA / "ws" / pid); d = w.ep_dir(ep); part = d / f"{ep}_silent.part.mp4"; from editor import synth_to_vo; import tts
    tl, _ = generate.build_episode(w, ep, "Uji", sb["scenes"], say=lambda t, sp, out: synth_to_vo(w, t, tts.normalize_profile({}), out, "espeak"), target=6)
    tl["duration"] = 4; (d / "timeline.json").write_text(json.dumps(tl)); render = lambda: a.post(f"/api/p/{pid}/ep/{ep}/render?kind=final").get_json()["job"]
    g1 = render(); prog = lambda: JOBS.job_info(g1)["progress"]; browser = lambda j: j in JOBS._ctl and JOBS._ctl[j].proc and len(JOBS._tree(JOBS._ctl[j].proc.pid)) >= 4
    until(lambda: browser(g1), 60); act(g1, "pause"); time.sleep(1.5); check("render: dijeda saat baru membuka browser", st(g1) == "paused"); act(g1, "resume")
    check("render: jalan lagi", until(lambda: prog() > 10, 90)); act(g1, "pause"); time.sleep(1); q = prog()
    def cpu(): return sum(sum(map(int, open(f"/proc/{p}/stat").read().rsplit(")", 1)[1].split()[11:13])) for p, _ in JOBS._tree(JOBS._ctl[g1].proc.pid))
    c0 = cpu(); time.sleep(3); check("render: dijeda di tengah → kemajuan dan prosesor diam", 10 < q < 85 and prog() == q and cpu() - c0 <= 2, (q, prog(), cpu() - c0))
    act(g1, "resume"); check("render: dilanjutkan → selesai", until(lambda: st(g1) in ("done", "failed"), 120) and st(g1) == "done", JOBS.job_info(g1)["log"][-600:])
    info = VID.probe(d / f"{ep}_final.mp4"); check("render: videonya utuh, tidak ada berkas sementara tertinggal", abs(info["duration"] - 4) < 0.2 and not part.exists(), info)
    lama = (d / f"{ep}_silent.mp4").read_bytes(); g2 = render(); until(lambda: JOBS.job_info(g2)["progress"] > 6, 60); pr = [p for p, _ in JOBS._tree(JOBS._ctl[g2].proc.pid)]; act(g2, "cancel")
    check("render ulang dibatalkan: node, browser, ffmpeg mati semua", len(pr) >= 4 and until(lambda: not any(os.path.exists(f"/proc/{p}") and open(f"/proc/{p}/stat").read().rsplit(")", 1)[1].split()[0] != "Z" for p in pr), 8), pr)
    usai = until(lambda: g2 not in JOBS._ctl, 8); baru = (d / f"{ep}_silent.mp4").read_bytes(); check("render ulang dibatalkan: video lama tidak rusak", usai and baru == lama and not part.exists(), (usai, len(lama), len(baru), part.exists()))
    g3 = a.post(f"/api/p/{pid}/ep/{ep}/render?kind=final").get_json()["job"]; until(lambda: st(g3) == "running", 10); check("hapus proyek di tengah render → job ikut berhenti", a.delete(f"/api/projects/{pid}").status_code == 200 and until(lambda: g3 not in JOBS._ctl, 15))
    check("antrean sehat setelahnya", (lambda x: until(lambda: st(x) == "done"))(JOBS.enqueue(uid, None, "render", "akhir", lambda ctx: None)))
shutil.rmtree(TMP, ignore_errors=True)
print(f"\n{'SEMUA LULUS' if not fails else str(fails) + ' GAGAL'} ({n} uji)"); sys.exit(1 if fails else 0)
