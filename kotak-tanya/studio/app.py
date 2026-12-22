"""KOTAK TANYA Studio — editor web untuk suara (VO) dan subtitle per episode.
Jalankan:  studio/.venv/bin/python studio/app.py   →  http://127.0.0.1:5173

Pipeline render/mix (render.js, mix.js, audio/envelopes.js) tidak disentuh: studio hanya menulis
epNN/timeline.json dan audio/vo/<id>.wav, lalu memanggil skrip yang sama seperti produksi.
"""
import csv, io, json, os, re, shutil, subprocess, threading, time, uuid, zipfile
from array import array
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory, abort, Response

import tts, episodes_io as EIO

ROOT = Path(os.environ.get("KT_ROOT") or Path(__file__).resolve().parent.parent).resolve()  # proyek kotak-tanya (KT_ROOT: root lain, mis. salinan untuk uji)
STUDIO = Path(__file__).resolve().parent
AUDIO = ROOT / "audio"
VO_DIR = AUDIO / "vo"
VOICES_FILE = Path(os.environ.get("KT_VOICES") or STUDIO / "voices.json")
UPLOADS = Path(os.environ.get("KT_UPLOADS") or STUDIO / "uploads")  # di-ignore git
ORIGINALS = UPLOADS / "originals"                       # salinan VO sebelum di-stretch (sumber untuk stretch ulang)
FPS = 30
app = Flask(__name__, static_folder=str(STUDIO / "static"), static_url_path="/static")
app.config["MAX_CONTENT_LENGTH"] = 512 * 1024 * 1024
_jobs = {}  # job_id -> {status, log, out}
_analysis_cache = {}  # (path, mtime) -> dict


# ---------- helpers ----------
def episodes():
    return sorted(p.name for p in ROOT.iterdir() if p.is_dir() and re.fullmatch(r"ep\d{2}", p.name) and (p / "timeline.json").exists())

def ep_dir(ep):
    if not re.fullmatch(r"ep\d{2}", ep) or not (ROOT / ep / "timeline.json").exists():
        abort(404, "episode tidak ada")
    return ROOT / ep

def final_name(ep):
    return "KOTAK-TANYA-EP01-Es-Krim-Kwek-Hilang.mp4" if ep == "ep01" else f"{ep}_final.mp4"

def load_timeline(ep): return json.loads((ep_dir(ep) / "timeline.json").read_text())

def save_timeline(ep, tl):
    p = ep_dir(ep) / "timeline.json"
    bak = ep_dir(ep) / "backups"; bak.mkdir(exist_ok=True)
    shutil.copy(p, bak / f"timeline-{time.strftime('%Y%m%d-%H%M%S')}.json")
    p.write_text(json.dumps(tl, ensure_ascii=False, indent=2))

def load_voices():
    """Profil suara dalam bentuk baru (provider + parameter per provider). File lama otomatis dinormalkan."""
    raw = json.loads(VOICES_FILE.read_text())
    return {k: tts.normalize_profile(v) for k, v in raw.items()}

def ffprobe_dur(path):
    try:
        return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).strip())
    except Exception:
        return 0.0

def safe_id(s): return re.sub(r"[^A-Za-z0-9_\-]", "_", s)[:60]

def vo_path(vid): return VO_DIR / f"{safe_id(vid)}.wav"

def episode_title(ep):
    """Judul episode: timeline.title → kutipan di heading DELIVERY.md / SCENE-TABLE.md → nama file final → 'Episode NN'."""
    d = ROOT / ep
    try:
        t = json.loads((d / "timeline.json").read_text()).get("title")
        if t: return t
    except Exception:
        pass
    for doc in ("DELIVERY.md", "SCENE-TABLE.md", "README.md"):
        f = d / doc
        if f.exists():
            first = (f.read_text(errors="ignore").splitlines() or [""])[0]
            m = re.search(r"[\"“]([^\"”]{3,80})[\"”]", first)
            if m: return m.group(1)
    fin = d / final_name(ep)
    if fin.exists() and ep == "ep01": return "Es Krim Kwek Hilang"
    return f"Episode {int(ep[2:])}"

def media_for(ep):
    d = ROOT / ep
    return {k: (f"/media/{ep}/{n}" if (d / n).exists() else None) for k, n in {
        "final": final_name(ep), "studio_mix": f"{ep}_studio_mix.mp4", "clean_mix": f"{ep}_clean_mix.mp4",
        "clean": f"{ep}_clean.mp4", "silent": f"{ep}_silent.mp4"}.items()}

def episode_info(ep):
    d = ROOT / ep; tl = json.loads((d / "timeline.json").read_text())
    m = media_for(ep)
    return {"id": ep, "n": int(ep[2:]), "title": episode_title(ep), "duration": tl.get("duration", 30),
            "lines": len(tl.get("vo", [])), "sfx": len(tl.get("sfx", [])),
            "speakers": sorted({v["speaker"] for v in tl.get("vo", [])}),
            "has": {k: bool(v) for k, v in m.items()}, "modified": (d / "timeline.json").stat().st_mtime}

def synth_to_vo(text, profile, out_wav, provider=None):
    """Sintesis dengan provider terpilih → trim hening → loudnorm → 48 kHz mono (pola yang sama dengan vo-lines.sh)."""
    raw = out_wav.with_suffix(".raw.wav")
    try:
        prov = tts.synth(text, profile, raw, provider)
        normalize_wav(raw, out_wav)
    finally:
        raw.unlink(missing_ok=True)
    forget_original(out_wav.stem)
    return prov, ffprobe_dur(out_wav)

def normalize_wav(src, dst):
    af = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
          "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", af, "-ac", "1", str(dst)], check=True)

def forget_original(vid):
    """Audio baris diganti (TTS/unggah) → salinan asli untuk stretch tidak berlaku lagi."""
    (ORIGINALS / f"{vid}.wav").unlink(missing_ok=True)

def analyze_vo(path):
    """Waveform + envelope lip-sync untuk satu file VO.
    Algoritmanya SAMA dengan audio/envelopes.js: PCM 30 kHz mono, RMS per 1000 sampel (= 1 frame 30 fps),
    level 0/1/2 dari rasio terhadap RMS puncak (<0.12 → 0, <0.4 → 1, else 2). `peaks` = 100 bin/detik untuk gambar waveform."""
    path = Path(path)
    if not path.exists(): return {"dur": 0, "fps": FPS, "levels": [], "peaks": [], "pps": 100}
    key = (str(path), path.stat().st_mtime_ns)
    if key in _analysis_cache: return _analysis_cache[key]
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", "30000", "-"], capture_output=True).stdout
    samples = array("h"); samples.frombytes(pcm[: len(pcm) - len(pcm) % 2])
    n = len(samples); per = 1000; rms = []
    for i in range(0, n, per):
        chunk = samples[i:i + per]
        rms.append((sum(x * x for x in chunk) / max(1, len(chunk))) ** 0.5 / 32768)
    peak = max(rms, default=0) or 1
    levels = [0 if r / peak < 0.12 else 1 if r / peak < 0.4 else 2 for r in rms]
    pb = 300; peaks = []
    for i in range(0, n, pb):
        chunk = samples[i:i + pb]
        peaks.append(max((abs(x) for x in chunk), default=0) / 32768)
    pmax = max(peaks, default=0) or 1
    peaks = [round(p / pmax, 3) for p in peaks]
    res = {"dur": round(n / 30000, 3), "fps": FPS, "levels": levels, "peaks": peaks, "pps": 100}
    if len(_analysis_cache) > 400: _analysis_cache.clear()
    _analysis_cache[key] = res; return res

def stretch_vo(vid, tempo):
    """Ubah durasi audio baris dengan ffmpeg atempo (pitch tetap) dari salinan ASLI, supaya stretch berulang tidak menumpuk artefak.
    tempo 1.0 = asli; 2.0 = dua kali lebih cepat (setengah durasi). Dibatasi 0.5–2.0."""
    tempo = max(0.5, min(2.0, float(tempo)))
    live = vo_path(vid); orig = ORIGINALS / f"{vid}.wav"
    if not live.exists(): abort(404, "file VO tidak ada")
    ORIGINALS.mkdir(parents=True, exist_ok=True)
    if not orig.exists(): shutil.copy(live, orig)
    if abs(tempo - 1) < 0.005:
        shutil.copy(orig, live)
    else:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(orig), "-af", f"atempo={tempo:.4f},aresample=48000", "-ac", "1", str(live)], check=True)
    return tempo, ffprobe_dur(live)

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

def line_profile(tl_line, voices):
    """Profil efektif sebuah baris: override per baris (bila ada) atau profil pembicara."""
    return tts.normalize_profile(tl_line.get("voice") or voices.get(tl_line["speaker"]) or {})

def match_recording(name, ids):
    """Cocokkan nama file rekaman dengan id baris: sama persis, lalu awalan nomor urut ('03' → '03_bima_hantu'), lalu tanpa ekstensi/awalan 'epNN_'."""
    stem = Path(name).stem.strip().lower()
    byl = {i.lower(): i for i in ids}
    if stem in byl: return byl[stem]
    m = re.match(r"^(\d{1,3})\b", stem)
    if m:
        cands = [i for i in ids if re.match(rf"^0*{int(m.group(1))}_", i) or re.match(rf"^ep\d+_0*{int(m.group(1))}_", i)]
        if len(cands) == 1: return cands[0]
    for i in ids:
        if stem.endswith(i.lower()) or i.lower().endswith(stem): return i
    return None


# ---------- pages & static ----------
@app.get("/")
def index(): return send_from_directory(STUDIO / "static", "index.html")

@app.get("/lib/<path:p>")
def lib(p): return send_from_directory(ROOT / "lib", p)          # overlay.js + avatar.js dipakai ulang untuk pratinjau

@app.get("/node_modules/three/build/<path:p>")
def three(p): return send_from_directory(ROOT / "node_modules" / "three" / "build", p)  # dibutuhkan avatar.js (import three)

@app.get("/assets/<path:p>")
def assets(p): return send_from_directory(ROOT / "assets", p)

@app.get("/media/<ep>/<path:p>")
def media(ep, p):
    d = ep_dir(ep); return send_from_directory(d, p, conditional=True)

@app.get("/vo/<name>")
def vo_file(name): return send_from_directory(VO_DIR, name, conditional=True, max_age=0)

@app.get("/sfx/<name>")
def sfx_file(name): return send_from_directory(AUDIO / "sfx", name, conditional=True)


# ---------- API: episode ----------
@app.get("/api/episodes")
def api_episodes(): return jsonify([episode_info(e) for e in episodes()])

@app.get("/api/ep/<ep>")
def api_ep(ep):
    tl = load_timeline(ep)
    for v in tl["vo"]:
        v["dur"] = round(ffprobe_dur(vo_path(v["id"])), 3)
    sfx_ids = sorted(p.stem for p in (AUDIO / "sfx").glob("*.wav"))
    return jsonify({"ep": ep, "info": episode_info(ep), "timeline": tl, "voices": load_voices(), "media": media_for(ep), "sfx_ids": sfx_ids})

@app.put("/api/ep/<ep>/timeline")
def api_save(ep):
    tl = request.get_json(force=True)
    for v in tl.get("vo", []):
        v.pop("dur", None); v["t"] = round(float(v["t"]), 3)
        for k in ("caption", "words", "voice", "src"):
            if not v.get(k): v.pop(k, None)
        if v.get("stretch") is None or abs(float(v.get("stretch", 1)) - 1) < 0.005: v.pop("stretch", None)
    tl["vo"].sort(key=lambda v: v["t"]); tl["sfx"].sort(key=lambda s: s["t"])
    save_timeline(ep, tl); return jsonify({"ok": True})

@app.get("/api/ep/<ep>/srt")
def api_srt(ep):
    tl = load_timeline(ep); lines = []
    def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"
    n = 0
    for v in sorted(tl["vo"], key=lambda v: v["t"]):
        if v["speaker"] == "jingle": continue
        n += 1; dur = ffprobe_dur(vo_path(v["id"])); lines += [str(n), f"{ts(v['t'])} --> {ts(v['t'] + dur)}", v.get("caption") or v["text"], ""]
    return Response("\n".join(lines), mimetype="text/plain", headers={"Content-Disposition": f"attachment; filename={ep}.srt"})

@app.get("/api/ep/<ep>/script.<fmt>")
def api_script(ep, fmt):
    """Naskah rekaman untuk pengisi suara: satu baris per VO, nama file yang diharapkan = <id>.wav/.mp3/.m4a."""
    tl = load_timeline(ep); voices = load_voices(); rows = [v for v in sorted(tl["vo"], key=lambda v: v["t"]) if v["speaker"] != "jingle"]
    if fmt == "csv":
        buf = io.StringIO(); w = csv.writer(buf); w.writerow(["file", "mulai_detik", "pembicara", "teks"])
        for v in rows: w.writerow([f"{v['id']}.wav", f"{v['t']:.2f}", voices.get(v["speaker"], {}).get("label", v["speaker"]), v["text"]])
        return Response(buf.getvalue(), mimetype="text/csv", headers={"Content-Disposition": f"attachment; filename={ep}-naskah.csv"})
    out = [f"NASKAH REKAMAN — {ep.upper()} \"{episode_title(ep)}\"", "Simpan tiap baris sebagai file dengan nama persis seperti di kolom [file] (wav/mp3/m4a), lalu unggah lewat tab Rekaman batch.", ""]
    for v in rows:
        out.append(f"[{v['id']}]  @{v['t']:.2f}s  {voices.get(v['speaker'], {}).get('label', v['speaker'])}\n    {v['text']}\n")
    return Response("\n".join(out), mimetype="text/plain; charset=utf-8", headers={"Content-Disposition": f"attachment; filename={ep}-naskah.txt"})


# ---------- API: impor / ekspor / buat / hapus episode ----------
@app.get("/api/episodes/<ep>/export")
def api_export(ep):
    ep_dir(ep); data = EIO.export_zip(ROOT, ep, episode_title(ep), include_lib=request.args.get("lib", "1") == "1", include_renders=request.args.get("renders", "0") == "1")
    return Response(data, mimetype="application/zip", headers={"Content-Disposition": f"attachment; filename=kotak-tanya-{ep}.zip"})

@app.post("/api/episodes/import/stage")
def api_import_stage():
    """Terima zip / banyak file (nama file membawa jalur relatif dari folder yang dipilih), simpan ke staging, kembalikan pratinjau."""
    items = [(f.filename, f.read()) for f in request.files.getlist("files")]
    if not items: abort(400, "tidak ada file")
    token, n = EIO.stage_upload(UPLOADS, items)
    pv = EIO.preview(ROOT, EIO.staged_dir(UPLOADS, token))
    return jsonify({"ok": True, "token": token, "files": n, **pv})

@app.post("/api/episodes/import")
def api_import():
    """Body: {token, episodes:[{ep, target?, overwrite?}], shared:[path…], tts_missing:bool}."""
    j = request.get_json(force=True); stage = EIO.staged_dir(UPLOADS, j.get("token", "")) or abort(400, "staging tidak ada / kedaluwarsa")
    reports = []; voices = load_voices()
    for sel in j.get("episodes", []):
        try:
            r = EIO.import_episode(ROOT, stage, sel["ep"], target=sel.get("target"), overwrite=bool(sel.get("overwrite")), shared_paths=j.get("shared", []), include_renders=True, normalize=normalize_wav)
        except (FileExistsError, ValueError) as e:
            reports.append({"ep": sel["ep"], "error": str(e)}); continue
        if j.get("tts_missing") and r["vo_missing"]:
            tl = load_timeline(r["ep"]); made = []
            for v in tl["vo"]:
                if v["id"] in r["vo_missing"]:
                    try:
                        prov, _ = synth_to_vo(v["text"], line_profile(v, voices), vo_path(v["id"])); v["src"] = f"tts:{prov}"; made.append(v["id"])
                    except tts.TTSError as e:
                        r["warnings"].append(f"TTS {v['id']}: {e}")
            if made: (ep_dir(r["ep"]) / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2))
            r["vo_tts"] = made; r["vo_missing"] = [x for x in r["vo_missing"] if x not in made]
        reports.append(r)
    _analysis_cache.clear()
    return jsonify({"ok": True, "reports": reports, "episodes": [episode_info(e) for e in episodes()]})

@app.post("/api/episodes/new")
def api_new_episode():
    j = request.get_json(force=True)
    try:
        r = EIO.create_episode(ROOT, int(j.get("number") or EIO.next_free_number(ROOT)), j.get("title", ""), j.get("template"), j.get("duration", 30))
    except FileExistsError as e:
        return jsonify({"ok": False, "error": str(e)}), 409
    return jsonify({"ok": True, **r, "episodes": [episode_info(e) for e in episodes()]})

@app.delete("/api/episodes/<ep>")
def api_delete_episode(ep):
    ep_dir(ep); r = EIO.delete_episode(ROOT, ep, with_audio=request.args.get("with_audio") == "1"); _analysis_cache.clear()
    return jsonify({"ok": True, **r, "episodes": [episode_info(e) for e in episodes()]})

@app.get("/api/episodes/next-free")
def api_next_free(): return jsonify({"number": EIO.next_free_number(ROOT)})


# ---------- API: baris suara ----------
@app.get("/api/vo/<vid>/analysis")
def api_analysis(vid):
    """Waveform (peaks) + level mulut 0/1/2 per frame — dipakai untuk gambar waveform di timeline dan pratinjau lip-sync."""
    return jsonify(analyze_vo(vo_path(vid)))

@app.post("/api/ep/<ep>/vo/<vid>/tts")
def api_tts(ep, vid):
    j = request.get_json(force=True); tl = load_timeline(ep)
    v = next((x for x in tl["vo"] if x["id"] == vid), None)
    if not v: abort(404)
    prof = j.get("profile") or line_profile(v, load_voices())
    text = j.get("text", v["text"])
    try:
        prov, dur = synth_to_vo(text, prof, vo_path(vid), j.get("provider"))
    except tts.TTSError as e:
        return jsonify({"ok": False, "error": str(e)}), 400
    return jsonify({"ok": True, "dur": dur, "src": f"tts:{prov}", "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@app.post("/api/ep/<ep>/vo/<vid>/upload")
def api_upload(ep, vid):
    f = request.files.get("file")
    if not f: abort(400, "tidak ada file")
    tmp = UPLOADS / f"up-{uuid.uuid4().hex[:6]}{Path(f.filename).suffix or '.wav'}"; f.save(tmp)
    try:
        normalize_wav(tmp, vo_path(vid))
    finally:
        tmp.unlink(missing_ok=True)
    forget_original(vid)
    return jsonify({"ok": True, "dur": ffprobe_dur(vo_path(vid)), "src": "recording", "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@app.post("/api/ep/<ep>/vo/batch")
def api_batch_upload(ep):
    """Rekaman batch: banyak file audio (atau satu .zip). Nama file dicocokkan ke id baris; setiap yang cocok menggantikan VO baris itu."""
    tl = load_timeline(ep); ids = [v["id"] for v in tl["vo"]]
    items = []  # (nama, bytes)
    for f in request.files.getlist("files"):
        if f.filename.lower().endswith(".zip"):
            with zipfile.ZipFile(io.BytesIO(f.read())) as z:
                for n in z.namelist():
                    if not n.endswith("/") and Path(n).suffix.lower() in (".wav", ".mp3", ".m4a", ".ogg", ".flac", ".aac"):
                        items.append((Path(n).name, z.read(n)))
        else:
            items.append((f.filename, f.read()))
    matched, unmatched, failed = [], [], []
    for name, data in items:
        vid = match_recording(name, ids)
        if not vid: unmatched.append(name); continue
        tmp = UPLOADS / f"up-{uuid.uuid4().hex[:6]}{Path(name).suffix or '.wav'}"; tmp.write_bytes(data)
        try:
            normalize_wav(tmp, vo_path(vid)); forget_original(vid)
            matched.append({"file": name, "id": vid, "dur": round(ffprobe_dur(vo_path(vid)), 3)})
        except Exception as e:
            failed.append({"file": name, "error": str(e)[:200]})
        finally:
            tmp.unlink(missing_ok=True)
    for m in matched:
        for v in tl["vo"]:
            if v["id"] == m["id"]: v["src"] = "recording"; v.pop("stretch", None)
    if matched: save_timeline(ep, tl)
    return jsonify({"ok": True, "matched": matched, "unmatched": unmatched, "failed": failed, "total": len(items)})

@app.post("/api/ep/<ep>/vo/<vid>/stretch")
def api_stretch(ep, vid):
    """Ubah durasi baris (drag ujung blok). Body: {tempo} atau {dur} (detik target)."""
    j = request.get_json(force=True); ep_dir(ep)
    if "tempo" in j: tempo = float(j["tempo"])
    else:
        orig = ORIGINALS / f"{vid}.wav"; base = ffprobe_dur(orig if orig.exists() else vo_path(vid))
        tempo = base / max(0.1, float(j["dur"]))
    tempo, dur = stretch_vo(vid, tempo)
    return jsonify({"ok": True, "tempo": round(tempo, 4), "dur": dur, "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@app.post("/api/ep/<ep>/vo")
def api_vo_add(ep):
    j = request.get_json(force=True); tl = load_timeline(ep)
    vid = safe_id(j.get("id") or f"{ep}_{j['speaker']}_{uuid.uuid4().hex[:4]}")
    if any(v["id"] == vid for v in tl["vo"]): abort(400, "id sudah ada")
    v = {"id": vid, "t": float(j.get("t", 0)), "speaker": j["speaker"], "text": j.get("text", "Teks baru")}
    prof = line_profile(v, load_voices())
    try:
        prov, _ = synth_to_vo(v["text"], prof, vo_path(vid))
        v["src"] = f"tts:{prov}"
    except tts.TTSError as e:
        # pembicara rekaman: buat baris dengan audio hening 1 detik supaya bisa diisi rekaman nanti
        if prof["provider"] != "recording": return jsonify({"ok": False, "error": str(e)}), 400
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "1", str(vo_path(vid))], check=True)
        v["src"] = "placeholder"
    tl["vo"].append(v); save_timeline(ep, tl); return jsonify(v)

@app.delete("/api/ep/<ep>/vo/<vid>")
def api_vo_del(ep, vid):
    tl = load_timeline(ep); tl["vo"] = [v for v in tl["vo"] if v["id"] != vid]; save_timeline(ep, tl)
    return jsonify({"ok": True})


# ---------- API: suara & provider ----------
@app.get("/api/voices")
def api_voices_get(): return jsonify(load_voices())

@app.put("/api/voices")
def api_voices():
    data = {k: tts.normalize_profile(v) for k, v in request.get_json(force=True).items()}
    VOICES_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2)); return jsonify({"ok": True})

@app.get("/api/tts/providers")
def api_providers(): return jsonify(tts.providers_info(with_voices=request.args.get("voices", "1") == "1"))

@app.post("/api/tts/secret")
def api_secret():
    """Simpan kunci API di studio/.secrets.json (di luar git, chmod 600). Nilai tidak pernah dikirim balik ke klien."""
    j = request.get_json(force=True); name = j.get("name", "")
    if name not in ("elevenlabs_api_key",): abort(400, "nama kunci tidak dikenal")
    tts.set_secret(name, (j.get("value") or "").strip()); tts._cache.clear()
    return jsonify({"ok": True, "key_set": tts.elevenlabs_available()})

@app.get("/api/espeak-voices")  # kompatibilitas lama
def api_espeak_voices():
    return jsonify({"base": ["id"], "variants": ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "f1", "f2", "f3", "f4", "f5", "croak", "whisper"]})

@app.post("/api/tts/preview")
def api_tts_preview():
    """Dengar dulu tanpa menyimpan."""
    j = request.get_json(force=True); tmp = UPLOADS / f"preview-{uuid.uuid4().hex[:6]}.wav"
    for old in UPLOADS.glob("preview-*.wav"):
        if time.time() - old.stat().st_mtime > 600: old.unlink(missing_ok=True)
    try:
        prov, dur = synth_to_vo(j["text"], j["profile"], tmp, j.get("provider"))
    except tts.TTSError as e:
        return jsonify({"ok": False, "error": str(e)}), 400
    return jsonify({"url": f"/api/tmp/{tmp.name}", "dur": dur, "provider": prov})

@app.get("/api/tmp/<name>")
def api_tmp(name): return send_from_directory(UPLOADS, name, max_age=0)


# ---------- API: mix & render ----------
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
        final = d / final_name(ep)
        def then():
            log = do_mix(ep); shutil.copy(d / f"{ep}_studio_mix.mp4", final); return log + f"\nfinal → {final.name}"
        jid = run_job("render final", ["node", "render.js", "video", ep, str(d / f"{ep}_silent.mp4")], then=then)
    return jsonify({"job": jid})

@app.get("/api/job/<jid>")
def api_job(jid):
    j = _jobs.get(jid) or abort(404); return jsonify({**j, "log": j["log"][-4000:]})

@app.get("/api/jobs")
def api_jobs(): return jsonify({k: {"name": v["name"], "status": v["status"], "started": v["started"]} for k, v in _jobs.items()})


@app.errorhandler(tts.TTSError)
def _tts_err(e): return jsonify({"ok": False, "error": str(e)}), 400

if __name__ == "__main__":
    UPLOADS.mkdir(exist_ok=True); ORIGINALS.mkdir(exist_ok=True)
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5173)), debug=False, threaded=True)
