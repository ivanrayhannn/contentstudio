"""Antrean pekerjaan latar (storyline/storyboard AI, generate, render, mix, impor, publish).

Status disimpan di tabel ai_jobs supaya bisa dipantau dari UI dan bertahan setelah restart (job yang
masih aktif saat server mati ditandai failed ketika server naik lagi). Eksekusi di thread dalam proses:
  - jalur 'cpu' (render/mix/generate) satu per satu — Chromium + ffmpeg berat;
  - jalur 'io' (AI, unggah YouTube, impor) sampai 3 bersamaan.

Jeda / lanjut / batal: program berat dijalankan lewat popen()/run() di modul ini, jadi prosesnya (beserta anaknya) bisa
dihentikan sementara atau dimatikan. Di sela-selanya job berhenti di pos periksa: tiap ctx.log() dan ctx.progress().
Job yang dijeda melepas jalurnya, supaya job lain bisa jalan; saat dilanjutkan ia menunggu jalurnya kosong lagi.
"""
import os, queue, signal, subprocess, threading, time, traceback
import db as DB

class JobError(RuntimeError):
    """Kegagalan yang pesannya aman ditampilkan ke pengguna (tanpa traceback)."""

class Canceled(JobError):
    def __init__(self): super().__init__("dibatalkan")

class _Lane:
    def __init__(self, n): self.slots = threading.Semaphore(n); self.queue = queue.Queue()

class _Ctl:
    """Kendali satu job yang belum selesai. state: queued | running | paused | resuming."""
    def __init__(self, job_id, lane, fn, on_abort=None):
        self.id = job_id; self.lane = lane; self.fn = fn; self.on_abort = on_abort; self.state = "queued"; self.started = False; self.cancel = False
        self.go = threading.Event(); self.go.set(); self.has_slot = False; self.turn = 0; self.proc = None; self.can_stop = True
    def aborted(self, why):
        if not self.on_abort: return
        try: self.on_abort(why)
        except Exception as e: print("jobs: beres-beres gagal:", e)
    def check(self):
        if self.cancel: raise Canceled()
        self.go.wait()
        if self.cancel: raise Canceled()

_lanes = {"cpu": _Lane(1), "io": _Lane(3)}
_ctl = {}                    # job_id → _Ctl
_lock = threading.RLock()
_here = threading.local()    # _here.ctl: job yang dikerjakan thread ini
_started = False

class JobCtx:
    def __init__(self, job_id): self.id = job_id
    def _check(self):
        c = _ctl.get(self.id)
        if c: c.check()
    def _row(self, s):
        j = s.get(DB.AiJob, self.id)
        if not j: raise Canceled()   # proyeknya dihapus
        return j
    def log(self, line):
        self._check()
        with DB.session() as s: j = self._row(s); j.log = (j.log + str(line).rstrip() + "\n")[-20000:]
    def progress(self, p):
        self._check()
        with DB.session() as s: self._row(s).progress = max(0, min(100, int(p)))
    def result(self, **kv):
        with DB.session() as s: j = self._row(s); j.result_json = DB.jdump({**DB.jload(j.result_json), **kv})

# ---------- proses anak ----------
def _tree(pid):
    """[(pid, waktu mulai)] proses `pid` beserta seluruh turunannya. Chromium dibuka di grup proses sendiri, jadi grup saja tidak cukup."""
    kids = {}; born = {}
    try:
        for d in os.listdir("/proc"):
            if not d.isdigit(): continue
            try: f = open(f"/proc/{d}/stat").read().rsplit(")", 1)[1].split()
            except OSError: continue
            kids.setdefault(int(f[1]), []).append(int(d)); born[int(d)] = f[19]
    except OSError: pass        # bukan Linux: hanya proses utamanya
    out = [pid]
    for p in out: out += kids.get(p, [])
    return [(p, born.get(p)) for p in out]

def _alive(pid, born):
    if born is None: return True
    try: f = open(f"/proc/{pid}/stat").read().rsplit(")", 1)[1].split()
    except OSError: return False
    return f[19] == born and f[0] != "Z"

def _signal(procs, sig):
    for pid, _ in procs:
        try: os.kill(pid, sig)
        except OSError: pass

def _stop(p):
    seen = set()
    for _ in range(3):          # ulangi bila ada anak yang baru lahir di antaranya
        new = [x for x in _tree(p.pid) if x not in seen]
        if not new: break
        _signal(new, signal.SIGSTOP); seen.update(new)

def _kill(p):
    """Minta berhenti baik-baik (Playwright menutup browsernya sendiri), lalu paksa yang tersisa."""
    procs = p.kt_tree = _tree(p.pid); _signal(procs[::-1], signal.SIGCONT)
    try: p.terminate()
    except OSError: pass
    def force():
        time.sleep(3)
        for pid, born in procs:
            if _alive(pid, born):
                try: os.kill(pid, signal.SIGKILL)
                except OSError: pass
    threading.Thread(target=force, daemon=True).start()

def popen(cmd, *, late=False, **k):
    """subprocess.Popen yang ikut dijeda/dibatalkan bersama job-nya. late=True: baru boleh dibekukan setelah can_stop()
    (render punya batas waktu saat membuka halaman; membekukannya di situ membuatnya gagal begitu dilanjutkan)."""
    c = getattr(_here, "ctl", None)
    if not c: return subprocess.Popen(cmd, **k)
    c.check(); p = subprocess.Popen(cmd, **k)
    with _lock:
        c.proc = p; c.can_stop = not late
        if c.cancel: _kill(p)
        elif c.state != "running" and c.can_stop: _stop(p)
    return p

def end(p):
    """Pastikan proses `p` (dan turunannya) benar-benar berakhir."""
    with _lock:
        if p.poll() is None and not hasattr(p, "kt_tree"): _kill(p)
    p.wait(); left = getattr(p, "kt_tree", []); stop = time.time() + 5
    while time.time() < stop and any(b and _alive(i, b) for i, b in left): time.sleep(0.05)   # ffmpeg bisa hidup sebentar setelah induknya mati

def checkpoint():
    """Berhenti di sini bila job ini dijeda, keluar bila dibatalkan."""
    c = getattr(_here, "ctl", None)
    if c: c.check()

def can_stop():
    c = getattr(_here, "ctl", None)
    if c and not c.can_stop:
        with _lock:
            c.can_stop = True
            if c.state != "running" and c.proc and c.proc.poll() is None: _stop(c.proc)

def run(cmd, *, check=False, capture_output=False, **k):
    """subprocess.run versi popen() di atas."""
    if capture_output: k.update(stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    p = popen(cmd, **k); out, err = p.communicate(); checkpoint()
    if check and p.returncode: raise subprocess.CalledProcessError(p.returncode, cmd, out, err)
    return subprocess.CompletedProcess(cmd, p.returncode, out, err)

# ---------- pelaksana ----------
def _set(job_id, status, **kv):
    with DB.session() as s:
        j = s.get(DB.AiJob, job_id)
        if j: j.status = status; [setattr(j, a, b) for a, b in kv.items()]

def _finish(job_id, status, *, error=None, trace="", res=None):
    with DB.session() as s:
        j = s.get(DB.AiJob, job_id)
        if not j or j.status == "canceled": return
        j.status = status; j.finished_at = DB.now(); j.error = error
        if status == "done": j.progress = 100
        if error and status == "failed": j.log = (j.log + "\nERROR: " + error + "\n" + trace)[-20000:]
        if isinstance(res, dict):
            j.result_json = DB.jdump({**DB.jload(j.result_json), **res})
            if "tokens_used" in res: j.tokens_used = res["tokens_used"]

def _work(c):
    _here.ctl = c
    try: res = c.fn(JobCtx(c.id)); c.check(); _finish(c.id, "done", res=res)
    except Exception as e:
        c.aborted("dibatalkan" if c.cancel else (str(e) or e.__class__.__name__)[:500])
        if c.cancel or isinstance(e, Canceled): _finish(c.id, "canceled", error="Dibatalkan.")
        else: _finish(c.id, "failed", error=(str(e) or e.__class__.__name__)[:2000], trace="" if isinstance(e, JobError) else "".join(traceback.format_exc())[-3000:])
    finally:
        with _lock:
            _ctl.pop(c.id, None)
            if c.has_slot: c.has_slot = False; c.lane.slots.release()

def _dispatch(lane):
    while True:
        c = lane.queue.get(); lane.slots.acquire()
        with _lock:   # selama menunggu giliran, job bisa saja dijeda atau dibatalkan
            ok = _ctl.get(c.id) is c and c.state == "queued" and not c.started and not c.cancel
            if ok: c.state = "running"; c.started = c.has_slot = True; _set(c.id, "running", started_at=DB.now())
        if ok: threading.Thread(target=_work, args=(c,), daemon=True).start()
        else: lane.slots.release()

def start_workers():
    global _started
    if _started: return
    _started = True
    with DB.session() as s:  # job yang terputus karena server mati
        for j in s.query(DB.AiJob).filter(DB.AiJob.status.in_(DB.JOB_ACTIVE), DB.AiJob.job_type != "claude"):  # job claude dikerjakan di luar server ini
            j.status = "failed"; j.error = "server dimulai ulang saat job berjalan"; j.finished_at = DB.now()
    for lane in _lanes.values(): threading.Thread(target=_dispatch, args=(lane,), daemon=True).start()

def enqueue(user_id, project_id, job_type, name, fn, lane="cpu", on_abort=None):
    """fn(ctx) → dict hasil (opsional). on_abort(alasan) dipanggil bila job gagal atau dibatalkan. Mengembalikan id job."""
    with DB.session() as s:
        j = DB.AiJob(user_id=user_id, project_id=project_id, job_type=job_type, name=name); s.add(j); s.flush(); jid = j.id
    c = _Ctl(jid, _lanes[lane], fn, on_abort)
    with _lock: _ctl[jid] = c
    c.lane.queue.put(c); return jid

# ---------- kendali dari pengguna ----------
def pause(job_id):
    with _lock:
        c = _ctl.get(job_id)
        if not c or c.cancel or c.state == "paused": return False
        c.state = "paused"; c.turn += 1; c.go.clear(); _set(job_id, "paused")
        if c.proc and c.can_stop and c.proc.poll() is None: _stop(c.proc)
        if c.has_slot: c.has_slot = False; c.lane.slots.release()
        return True

def resume(job_id):
    with _lock:
        c = _ctl.get(job_id)
        if not c or c.cancel or c.state != "paused": return False
        _set(job_id, "queued")
        if not c.started: c.state = "queued"; c.go.set(); c.lane.queue.put(c); return True
        c.state = "resuming"; turn = c.turn
    def wait_slot():
        while not c.lane.slots.acquire(timeout=0.5):
            if c.cancel or c.turn != turn: return
        with _lock:
            if c.cancel or c.turn != turn or _ctl.get(job_id) is not c: c.lane.slots.release(); return
            c.has_slot = True; c.state = "running"; _set(job_id, "running")
            if c.proc and c.proc.poll() is None: _signal(_tree(c.proc.pid)[::-1], signal.SIGCONT)
            c.go.set()
    threading.Thread(target=wait_slot, daemon=True).start(); return True

def cancel(job_id):
    with _lock:
        c = _ctl.get(job_id)
        if not c or c.cancel: return False
        c.cancel = True; _set(job_id, "canceled", error="Dibatalkan.", finished_at=DB.now())
        if c.proc and c.proc.poll() is None: _kill(c.proc)
        c.go.set()
        if not c.started: _ctl.pop(job_id, None)
    if not c.started: c.aborted("dibatalkan")
    return True

def job_info(jid, log_tail=4000):
    with DB.session() as s:
        j = s.get(DB.AiJob, jid)
        if not j: return None
        d = j.to_dict(); d["log"] = (j.log or "")[-log_tail:]; return d

def active_for_project(project_id):
    with DB.session() as s:
        return [j.to_dict(exclude=("log",)) for j in s.query(DB.AiJob).filter(DB.AiJob.project_id == project_id, DB.AiJob.status.in_(DB.JOB_ACTIVE)).order_by(DB.AiJob.created_at)]

def blocking(project_id, types):
    """Pesan untuk pengguna bila ada job jenis `types` yang masih berjalan di proyek ini; None bila bebas."""
    j = next((j for j in active_for_project(project_id) if j["job_type"] in types), None)
    if not j: return None
    state = {"queued": "masih antre", "paused": f"sedang dijeda ({j['progress']}%)"}.get(j["status"], f"masih berjalan ({j['progress']}%)")
    return f"\"{j['name']}\" {state}. Lihat, lanjutkan, atau batalkan di menu Job."

def wait(jid, timeout=600):
    """Untuk uji / skrip: tunggu sampai selesai."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        d = job_info(jid)
        if d and d["status"] not in DB.JOB_ACTIVE: return d
        time.sleep(0.5)
    raise TimeoutError(jid)
