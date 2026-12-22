"""KOTAK TANYA Studio — editor web untuk suara (VO) dan subtitle per episode.
Jalankan:  studio/.venv/bin/python studio/app.py   →  http://127.0.0.1:5173
"""
import json, os, re, shutil, subprocess, threading, time, uuid
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory, abort, Response

ROOT = Path(__file__).resolve().parent.parent          # proyek kotak-tanya
STUDIO = Path(__file__).resolve().parent
AUDIO = ROOT / "audio"
VO_DIR = AUDIO / "vo"
VOICES_FILE = STUDIO / "voices.json"
UPLOADS = STUDIO / "uploads"
FPS = 30
app = Flask(__name__, static_folder=str(STUDIO / "static"), static_url_path="/static")
_jobs = {}  # job_id -> {status, log, out}


# ---------- helpers ----------
def episodes():
    return sorted(p.name for p in ROOT.iterdir() if p.is_dir() and (p / "timeline.json").exists())

def ep_dir(ep):
    if not re.fullmatch(r"ep\d{2}", ep) or not (ROOT / ep / "timeline.json").exists():
        abort(404, "episode tidak ada")
    return ROOT / ep

def load_timeline(ep): return json.loads((ep_dir(ep) / "timeline.json").read_text())

def save_timeline(ep, tl):
    p = ep_dir(ep) / "timeline.json"
    bak = ep_dir(ep) / "backups"; bak.mkdir(exist_ok=True)
    shutil.copy(p, bak / f"timeline-{time.strftime('%Y%m%d-%H%M%S')}.json")
    p.write_text(json.dumps(tl, ensure_ascii=False, indent=2))

def load_voices(): return json.loads(VOICES_FILE.read_text())

def ffprobe_dur(path):
    try:
        return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).strip())
    except Exception:
        return 0.0

def safe_id(s): return re.sub(r"[^A-Za-z0-9_\-]", "_", s)[:60]

def synth_espeak(text, prof, out_wav):
    """espeak-ng → trim hening → loudnorm → 48 kHz mono (pola yang sama dengan vo-lines.sh)."""
    raw = out_wav.with_suffix(".raw.wav")
    subprocess.run(["espeak-ng", "-v", prof["voice"], "-p", str(int(prof["pitch"])), "-s", str(int(prof["speed"])),
                    "-a", str(int(prof.get("amp", 180))), "-g", str(int(prof.get("gap", 1))), "-w", str(raw), text], check=True)
    normalize_wav(raw, out_wav); raw.unlink(missing_ok=True)
    return ffprobe_dur(out_wav)

def normalize_wav(src, dst):
    af = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
          "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", af, "-ac", "1", str(dst)], check=True)

def run_job(name, cmd, cwd=ROOT, then=None):
    jid = uuid.uuid4().hex[:8]; _jobs[jid] = {"name": name, "status": "running", "log": "", "started": time.time()}
    def worker():
        try:
            p = subprocess.Popen(cmd, cwd=str(cwd), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            for line in p.stdout: _jobs[jid]["log"] += line
            p.wait()
            if p.returncode != 0: raise RuntimeError(f"exit {p.returncode}")
            if then: _jobs[jid]["log"] += then()
            _jobs[jid]["status"] = "done"
        except Exception as e:
            _jobs[jid]["log"] += f"\nERROR: {e}"; _jobs[jid]["status"] = "error"
    threading.Thread(target=worker, daemon=True).start()
    return jid

def do_mix(ep):
    """envelopes (lip-sync) + mix audio + mux ke video terakhir yang ada."""
    d = ep_dir(ep); out = d / f"{ep}_studio_mix.mp4"
    subprocess.run(["node", "envelopes.js"], cwd=str(AUDIO), check=True, capture_output=True, text=True)
    silent = d / f"{ep}_silent.mp4"
    if not silent.exists(): raise RuntimeError("belum ada render video (ep_silent.mp4). Jalankan Render dulu.")
    r = subprocess.run(["node", "mix.js", ep, str(silent), str(out)], cwd=str(ROOT), capture_output=True, text=True)
    if r.returncode != 0: raise RuntimeError(r.stderr or r.stdout)
    clean = d / f"{ep}_clean.mp4"
    if clean.exists():  # versi tanpa subtitle untuk pratinjau WYSIWYG
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clean), "-i", str(d / "mix.m4a"), "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", str(d / f"{ep}_clean_mix.mp4")], check=True)
    return (r.stdout or "") + f"\nmix → {out.name}"


# ---------- pages & static ----------
@app.get("/")
def index(): return send_from_directory(STUDIO / "static", "index.html")

@app.get("/lib/<path:p>")
def lib(p): return send_from_directory(ROOT / "lib", p)          # overlay.js dipakai ulang untuk pratinjau subtitle

@app.get("/assets/<path:p>")
def assets(p): return send_from_directory(ROOT / "assets", p)

@app.get("/media/<ep>/<path:p>")
def media(ep, p):
    d = ep_dir(ep); return send_from_directory(d, p, conditional=True)

@app.get("/vo/<name>")
def vo_file(name): return send_from_directory(VO_DIR, name, conditional=True, max_age=0)

@app.get("/sfx/<name>")
def sfx_file(name): return send_from_directory(AUDIO / "sfx", name, conditional=True)


# ---------- API ----------
@app.get("/api/episodes")
def api_episodes(): return jsonify(episodes())

@app.get("/api/ep/<ep>")
def api_ep(ep):
    tl = load_timeline(ep); d = ep_dir(ep)
    for v in tl["vo"]:
        v["dur"] = round(ffprobe_dur(VO_DIR / f"{v['id']}.wav"), 3)
    media = {k: (f"/media/{ep}/{n}" if (d / n).exists() else None) for k, n in {
        "final": f"KOTAK-TANYA-EP01-Es-Krim-Kwek-Hilang.mp4" if ep == "ep01" else f"{ep}_final.mp4",
        "studio_mix": f"{ep}_studio_mix.mp4", "clean_mix": f"{ep}_clean_mix.mp4", "clean": f"{ep}_clean.mp4", "silent": f"{ep}_silent.mp4"}.items()}
    sfx_ids = sorted(p.stem for p in (AUDIO / "sfx").glob("*.wav"))
    return jsonify({"ep": ep, "timeline": tl, "voices": load_voices(), "media": media, "sfx_ids": sfx_ids})

@app.put("/api/ep/<ep>/timeline")
def api_save(ep):
    tl = request.get_json(force=True)
    for v in tl.get("vo", []):
        v.pop("dur", None); v["t"] = round(float(v["t"]), 3)
        if not v.get("caption"): v.pop("caption", None)
        if not v.get("words"): v.pop("words", None)
        if not v.get("voice"): v.pop("voice", None)
    tl["vo"].sort(key=lambda v: v["t"]); tl["sfx"].sort(key=lambda s: s["t"])
    save_timeline(ep, tl); return jsonify({"ok": True})

@app.put("/api/voices")
def api_voices():
    VOICES_FILE.write_text(json.dumps(request.get_json(force=True), ensure_ascii=False, indent=2)); return jsonify({"ok": True})

@app.get("/api/espeak-voices")
def api_espeak_voices():
    out = subprocess.run(["espeak-ng", "--voices=id"], capture_output=True, text=True).stdout
    base = [l.split()[3] for l in out.splitlines()[1:] if len(l.split()) > 3]
    variants = ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "f1", "f2", "f3", "f4", "f5", "croak", "whisper"]
    return jsonify({"base": base, "variants": variants})

@app.post("/api/tts/preview")
def api_tts_preview():
    """Dengar dulu tanpa menyimpan."""
    j = request.get_json(force=True); tmp = UPLOADS / f"preview-{uuid.uuid4().hex[:6]}.wav"
    for old in UPLOADS.glob("preview-*.wav"):
        if time.time() - old.stat().st_mtime > 600: old.unlink(missing_ok=True)
    dur = synth_espeak(j["text"], j["profile"], tmp)
    return jsonify({"url": f"/api/tmp/{tmp.name}", "dur": dur})

@app.get("/api/tmp/<name>")
def api_tmp(name): return send_from_directory(UPLOADS, name, max_age=0)

@app.post("/api/ep/<ep>/vo/<vid>/tts")
def api_tts(ep, vid):
    j = request.get_json(force=True); tl = load_timeline(ep)
    v = next((x for x in tl["vo"] if x["id"] == vid), None)
    if not v: abort(404)
    prof = j.get("profile") or load_voices()[v["speaker"]]
    text = j.get("text", v["text"])
    dur = synth_espeak(re.sub(r"\s+", " ", text).strip(), prof, VO_DIR / f"{vid}.wav")
    return jsonify({"ok": True, "dur": dur, "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@app.post("/api/ep/<ep>/vo/<vid>/upload")
def api_upload(ep, vid):
    f = request.files.get("file")
    if not f: abort(400, "tidak ada file")
    tmp = UPLOADS / f"up-{uuid.uuid4().hex[:6]}{Path(f.filename).suffix or '.wav'}"; f.save(tmp)
    try:
        normalize_wav(tmp, VO_DIR / f"{vid}.wav")
    finally:
        tmp.unlink(missing_ok=True)
    return jsonify({"ok": True, "dur": ffprobe_dur(VO_DIR / f"{vid}.wav"), "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@app.post("/api/ep/<ep>/vo")
def api_vo_add(ep):
    j = request.get_json(force=True); tl = load_timeline(ep)
    vid = safe_id(j.get("id") or f"{ep}_{j['speaker']}_{uuid.uuid4().hex[:4]}")
    if any(v["id"] == vid for v in tl["vo"]): abort(400, "id sudah ada")
    v = {"id": vid, "t": float(j.get("t", 0)), "speaker": j["speaker"], "text": j.get("text", "Teks baru")}
    synth_espeak(v["text"], load_voices()[v["speaker"]], VO_DIR / f"{vid}.wav")
    tl["vo"].append(v); save_timeline(ep, tl); return jsonify(v)

@app.delete("/api/ep/<ep>/vo/<vid>")
def api_vo_del(ep, vid):
    tl = load_timeline(ep); tl["vo"] = [v for v in tl["vo"] if v["id"] != vid]; save_timeline(ep, tl)
    return jsonify({"ok": True})

@app.post("/api/ep/<ep>/mix")
def api_mix(ep):
    try:
        return jsonify({"ok": True, "log": do_mix(ep), "url": f"/media/{ep}/{ep}_studio_mix.mp4?v={int(time.time())}",
                        "clean_url": f"/media/{ep}/{ep}_clean_mix.mp4?v={int(time.time())}" if (ep_dir(ep) / f"{ep}_clean_mix.mp4").exists() else None})
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 500

@app.post("/api/ep/<ep>/render")
def api_render(ep):
    kind = request.args.get("kind", "final")  # final | clean
    d = ep_dir(ep)
    if kind == "clean":
        jid = run_job("render clean", ["node", "render.js", "video", ep, str(d / f"{ep}_clean.mp4"), "--clean"], then=lambda: do_mix(ep))
    else:
        final = d / ("KOTAK-TANYA-EP01-Es-Krim-Kwek-Hilang.mp4" if ep == "ep01" else f"{ep}_final.mp4")
        def then():
            log = do_mix(ep); shutil.copy(d / f"{ep}_studio_mix.mp4", final); return log + f"\nfinal → {final.name}"
        jid = run_job("render final", ["node", "render.js", "video", ep, str(d / f"{ep}_silent.mp4")], then=then)
    return jsonify({"job": jid})

@app.get("/api/job/<jid>")
def api_job(jid):
    j = _jobs.get(jid) or abort(404); return jsonify({**j, "log": j["log"][-4000:]})

@app.get("/api/ep/<ep>/srt")
def api_srt(ep):
    tl = load_timeline(ep); lines = []
    def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"
    n = 0
    for v in sorted(tl["vo"], key=lambda v: v["t"]):
        if v["speaker"] == "jingle": continue
        n += 1; dur = ffprobe_dur(VO_DIR / f"{v['id']}.wav"); lines += [str(n), f"{ts(v['t'])} --> {ts(v['t'] + dur)}", v.get("caption") or v["text"], ""]
    return Response("\n".join(lines), mimetype="text/plain", headers={"Content-Disposition": f"attachment; filename={ep}.srt"})

if __name__ == "__main__":
    UPLOADS.mkdir(exist_ok=True)
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5173)), debug=False)
