"""Antrean pekerjaan latar (storyline/storyboard AI, generate, render, mix, impor, publish).

Status disimpan di tabel ai_jobs supaya bisa dipantau dari UI dan bertahan setelah restart (job yang
masih 'running' saat server mati ditandai failed ketika server naik lagi). Eksekusi di thread dalam proses:
  - antrean 'cpu' (render/mix/generate) satu per satu — Chromium + ffmpeg berat;
  - antrean 'io' (AI, unggah YouTube, impor) sampai 3 bersamaan.
"""
import queue, threading, time, traceback
import db as DB

class JobCtx:
    def __init__(self, job_id): self.id = job_id; self._log = []
    def log(self, line):
        self._log.append(str(line).rstrip())
        with DB.session() as s:
            j = s.get(DB.AiJob, self.id); j.log = (j.log + str(line).rstrip() + "\n")[-20000:]
    def progress(self, p):
        with DB.session() as s: s.get(DB.AiJob, self.id).progress = max(0, min(100, int(p)))
    def result(self, **kv):
        with DB.session() as s:
            j = s.get(DB.AiJob, self.id); r = DB.jload(j.result_json); r.update(kv); j.result_json = DB.jdump(r)

_queues = {"cpu": queue.Queue(), "io": queue.Queue()}
_started = False

def _worker(lane):
    while True:
        job_id, fn = _queues[lane].get()
        with DB.session() as s:
            j = s.get(DB.AiJob, job_id)
            if not j or j.status != "queued": _queues[lane].task_done(); continue
            j.status = "running"; j.started_at = DB.now()
        ctx = JobCtx(job_id)
        try:
            res = fn(ctx)
            with DB.session() as s:
                j = s.get(DB.AiJob, job_id); j.status = "done"; j.progress = 100; j.finished_at = DB.now()
                if isinstance(res, dict):
                    r = DB.jload(j.result_json); r.update(res); j.result_json = DB.jdump(r)
                    if "tokens_used" in res: j.tokens_used = res["tokens_used"]
        except Exception as e:
            msg = str(e) or e.__class__.__name__
            with DB.session() as s:
                j = s.get(DB.AiJob, job_id); j.status = "failed"; j.error = msg[:2000]; j.finished_at = DB.now()
                j.log = (j.log + "\nERROR: " + msg + "\n" + ("".join(traceback.format_exc())[-3000:] if not isinstance(e, JobError) else ""))[-20000:]
        finally:
            _queues[lane].task_done()

class JobError(RuntimeError):
    """Kegagalan yang pesannya aman ditampilkan ke pengguna (tanpa traceback)."""

def start_workers():
    global _started
    if _started: return
    _started = True
    with DB.session() as s:  # job yang terputus karena server mati
        for j in s.query(DB.AiJob).filter(DB.AiJob.status.in_(["queued", "running"]), DB.AiJob.job_type != "claude"):  # job claude dikerjakan di luar server ini
            j.status = "failed"; j.error = "server dimulai ulang saat job berjalan"; j.finished_at = DB.now()
    for lane, n in (("cpu", 1), ("io", 3)):
        for _ in range(n): threading.Thread(target=_worker, args=(lane,), daemon=True).start()

def enqueue(user_id, project_id, job_type, name, fn, lane="cpu"):
    """fn(ctx) → dict hasil (opsional). Mengembalikan id job."""
    with DB.session() as s:
        j = DB.AiJob(user_id=user_id, project_id=project_id, job_type=job_type, name=name); s.add(j); s.flush(); jid = j.id
    _queues[lane].put((jid, fn)); return jid

def job_info(jid, log_tail=4000):
    with DB.session() as s:
        j = s.get(DB.AiJob, jid)
        if not j: return None
        d = j.to_dict(); d["log"] = (j.log or "")[-log_tail:]; return d

def active_for_project(project_id):
    with DB.session() as s:
        return [j.to_dict(exclude=("log",)) for j in s.query(DB.AiJob).filter(DB.AiJob.project_id == project_id, DB.AiJob.status.in_(["queued", "running"])).order_by(DB.AiJob.created_at)]

def blocking(project_id, types):
    """Pesan untuk pengguna bila ada job jenis `types` yang masih berjalan di proyek ini; None bila bebas."""
    j = next((j for j in active_for_project(project_id) if j["job_type"] in types), None)
    if not j: return None
    state = "masih antre" if j["status"] == "queued" else f"masih berjalan ({j['progress']}%)"
    return f"\"{j['name']}\" {state}. " + ("Tunggu hasilnya, atau batalkan dari kotak status di atas." if j["job_type"] == "claude" else "Tunggu sampai selesai, lalu coba lagi.")

def wait(jid, timeout=600):
    """Untuk uji / skrip: tunggu sampai selesai."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        d = job_info(jid)
        if d and d["status"] in ("done", "failed"): return d
        time.sleep(0.5)
    raise TimeoutError(jid)
