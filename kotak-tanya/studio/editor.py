"""Editor suara & subtitle per episode — bagian "Video Studio" lama, kini bekerja di workspace satu proyek.

Semua route ada di bawah /api/p/<pid>/... (API) dan /p/<pid>/... (berkas media), hanya untuk pemilik proyek.
Pipeline render/mix (render.js, mix.js, audio/envelopes.js) tetap skrip produksi yang sama: studio hanya menulis
epNN/timeline.json dan audio/vo/<id>.wav di workspace proyek, lalu memanggil skrip itu lewat antrean job.
"""
import csv, io, json, os, re, shutil, subprocess, time, uuid, zipfile
from array import array
from pathlib import Path
from flask import Blueprint, g, jsonify, request, send_from_directory, abort, Response

import db as DB, tts, episodes_io as EIO, jobs as JOBS, videos as VID
from auth import current_user, login_required, get_user_secret
from workspace import Workspace, STUDIO, KT

bp = Blueprint("editor", __name__, url_prefix="/api/p/<pid>")
files_bp = Blueprint("editor_files", __name__, url_prefix="/p/<pid>")
FPS = 30
_analysis_cache = {}  # (path, mtime) -> dict


# ---------- proyek & workspace per request ----------
def load_project(pid):
    """Proyek milik user yang login → (project dict, Workspace). 404 bila bukan miliknya."""
    u = current_user()
    if not u: abort(401)
    with DB.session() as s:
        p = s.get(DB.Project, pid)
        if not p or p.user_id != u.id: abort(404, "proyek tidak ada")
        d = p.to_dict()
    ws = Workspace(DB.DATA / d["workspace"]); ws.ensure_dirs()
    tts.local.elevenlabs_key = get_user_secret(u.id, "ELEVENLABS_API_KEY")
    return d, ws

def _pull_pid(endpoint, values):
    g.project, g.ws = load_project(values.pop("pid"))

for _b in (bp, files_bp):
    _b.url_value_preprocessor(_pull_pid)
    _b.url_defaults(lambda endpoint, values: values.setdefault("pid", g.project["id"]) if "project" in g else None)

def ws() -> Workspace: return g.ws


# ---------- helpers (per workspace) ----------
def ep_dir(ep):
    if not ws().has_episode(ep): abort(404, "episode tidak ada")
    return ws().ep_dir(ep)

def final_name(ep): return f"{ep}_final.mp4"
def load_timeline(ep): return json.loads((ep_dir(ep) / "timeline.json").read_text())

def save_timeline(ep, tl):
    p = ep_dir(ep) / "timeline.json"
    bak = ep_dir(ep) / "backups"; bak.mkdir(exist_ok=True)
    shutil.copy(p, bak / f"timeline-{time.strftime('%Y%m%d-%H%M%S')}.json")
    for old in sorted(bak.glob("timeline-*.json"))[:-30]: old.unlink(missing_ok=True)
    p.write_text(json.dumps(tl, ensure_ascii=False, indent=2))

def load_voices(): return ws().load_voices()

def ffprobe_dur(path):
    try:
        return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).strip())
    except Exception:
        return 0.0

def safe_id(s): return re.sub(r"[^A-Za-z0-9_\-]", "_", s)[:60]
def vo_path(vid): return ws().vo_dir / f"{safe_id(vid)}.wav"

def episode_title(ep):
    d = ws().ep_dir(ep)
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
    return f"Episode {int(ep[2:])}"

MEDIA_NAMES = lambda ep: {"final": final_name(ep), "studio_mix": f"{ep}_studio_mix.mp4", "clean_mix": f"{ep}_clean_mix.mp4", "clean": f"{ep}_clean.mp4", "silent": f"{ep}_silent.mp4"}

def media_for(ep):
    d = ws().ep_dir(ep); pid = g.project["id"]
    out = {}
    for k, n in MEDIA_NAMES(ep).items():
        f = d / n
        out[k] = f"/p/{pid}/media/{ep}/{n}?v={int(f.stat().st_mtime)}" if f.exists() else None
    if ep == "ep01" and out["final"] is None:  # nama final lama episode 1 asli
        f = d / "KOTAK-TANYA-EP01-Es-Krim-Kwek-Hilang.mp4"
        if f.exists(): out["final"] = f"/p/{pid}/media/{ep}/{f.name}"
    return out

def episode_info(ep):
    d = ws().ep_dir(ep); tl = json.loads((d / "timeline.json").read_text()); m = media_for(ep)
    return {"id": ep, "n": int(ep[2:]), "title": episode_title(ep), "duration": tl.get("duration", 30),
            "lines": len(tl.get("vo", [])), "sfx": len(tl.get("sfx", [])), "speakers": sorted({v["speaker"] for v in tl.get("vo", [])}),
            "has": {k: bool(v) for k, v in m.items()}, "modified": (d / "timeline.json").stat().st_mtime,
            "kind": "video" if (d / "source.mp4").exists() else "scene"}

def normalize_wav(src, dst):
    af = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,"
          "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=7,aresample=48000")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", af, "-ac", "1", str(dst)], check=True)

def synth_to_vo(w: Workspace, text, profile, out_wav, provider=None):
    """Sintesis dengan provider terpilih → trim hening → loudnorm → 48 kHz mono. Dipakai juga oleh generate.py."""
    raw = out_wav.with_suffix(".raw.wav")
    try:
        prov = tts.synth(text, profile, raw, provider); normalize_wav(raw, out_wav)
    finally:
        raw.unlink(missing_ok=True)
    (w.originals / f"{out_wav.stem}.wav").unlink(missing_ok=True)
    return prov, ffprobe_dur(out_wav)

def forget_original(vid): (ws().originals / f"{vid}.wav").unlink(missing_ok=True)

def analyze_vo(path):
    """Waveform + envelope lip-sync (algoritma sama dengan audio/envelopes.js)."""
    path = Path(path)
    if not path.exists(): return {"dur": 0, "fps": FPS, "levels": [], "peaks": [], "pps": 100}
    key = (str(path), path.stat().st_mtime_ns)
    if key in _analysis_cache: return _analysis_cache[key]
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", "30000", "-"], capture_output=True).stdout
    samples = array("h"); samples.frombytes(pcm[: len(pcm) - len(pcm) % 2])
    n = len(samples); per = 1000; rms = []
    for i in range(0, n, per):
        chunk = samples[i:i + per]; rms.append((sum(x * x for x in chunk) / max(1, len(chunk))) ** 0.5 / 32768)
    peak = max(rms, default=0) or 1
    levels = [0 if r / peak < 0.12 else 1 if r / peak < 0.4 else 2 for r in rms]
    pb = 300; peaks = []
    for i in range(0, n, pb):
        chunk = samples[i:i + pb]; peaks.append(max((abs(x) for x in chunk), default=0) / 32768)
    pmax = max(peaks, default=0) or 1
    res = {"dur": round(n / 30000, 3), "fps": FPS, "levels": levels, "peaks": [round(p / pmax, 3) for p in peaks], "pps": 100}
    if len(_analysis_cache) > 400: _analysis_cache.clear()
    _analysis_cache[key] = res; return res

def stretch_vo(vid, tempo):
    tempo = max(0.5, min(2.0, float(tempo)))
    live = vo_path(vid); orig = ws().originals / f"{vid}.wav"
    if not live.exists(): abort(404, "file VO tidak ada")
    if not orig.exists(): shutil.copy(live, orig)
    if abs(tempo - 1) < 0.005: shutil.copy(orig, live)
    else: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(orig), "-af", f"atempo={tempo:.4f},aresample=48000", "-ac", "1", str(live)], check=True)
    return tempo, ffprobe_dur(live)

def build_envelopes(w: Workspace):
    """Level lip-sync & durasi tiap baris suara (audio/envelopes.json): dibaca render (mulut, waktu subtitle) dan mix (ducking)."""
    JOBS.run(["node", "envelopes.js"], cwd=str(w.audio), check=True, capture_output=True, text=True)

def do_mix(w: Workspace, ep, log=None):
    """envelopes (lip-sync) + mix audio + mux ke video terakhir yang ada. Berjalan di workspace `w` (bisa dari job)."""
    d = w.ep_dir(ep); out = d / f"{ep}_studio_mix.mp4"
    build_envelopes(w)
    silent = d / f"{ep}_silent.mp4"
    if not silent.exists(): raise JOBS.JobError("belum ada render video (ep_silent.mp4). Jalankan Render dulu.")
    r = JOBS.run(["node", "mix.js", ep, str(silent), str(out)], cwd=str(w.root), capture_output=True, text=True)
    if r.returncode != 0: raise JOBS.JobError((r.stderr or r.stdout)[-2000:])
    clean = d / f"{ep}_clean.mp4"
    if clean.exists():
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clean), "-i", str(d / "mix.m4a"), "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", str(d / f"{ep}_clean_mix.mp4")], check=True)
    return (r.stdout or "") + f"\nmix → {out.name}"

def line_profile(tl_line, voices):
    return tts.normalize_profile(tl_line.get("voice") or voices.get(tl_line["speaker"]) or {})

def match_recording(name, ids):
    stem = Path(name).stem.strip().lower(); byl = {i.lower(): i for i in ids}
    if stem in byl: return byl[stem]
    m = re.match(r"^(\d{1,3})\b", stem)
    if m:
        cands = [i for i in ids if re.match(rf"^0*{int(m.group(1))}_", i) or re.match(rf"^ep\d+_0*{int(m.group(1))}_", i)]
        if len(cands) == 1: return cands[0]
    for i in ids:
        if stem.endswith(i.lower()) or i.lower().endswith(stem): return i
    return None

def touch_project(stage=None):
    with DB.session() as s:
        p = s.get(DB.Project, g.project["id"]); p.updated_at = DB.now()
        if stage and DB.STAGES.index(stage) > DB.STAGES.index(p.stage): p.stage = stage


# ---------- berkas media ----------
@files_bp.get("/media/<ep>/<path:p>")
def media(ep, p): return send_from_directory(ep_dir(ep), p, conditional=True)

@files_bp.get("/vo/<name>")
def vo_file(name): return send_from_directory(ws().vo_dir, name, conditional=True, max_age=0)

@files_bp.get("/sfx/<name>")
def sfx_file(name): return send_from_directory(ws().sfx_dir, name, conditional=True)

@files_bp.get("/file/<vvid>")
def version_file(vvid):
    with DB.session() as s:
        vv = s.get(DB.VideoVersion, vvid)
        if not vv: abort(404)
        v = s.get(DB.Video, vv.video_id)
        if v.project_id != g.project["id"]: abort(404)
        path = VID.abs_path(vv.path)
    return send_from_directory(path.parent, path.name, conditional=True)


# ---------- API: episode ----------
@bp.get("/episodes")
def api_episodes(): return jsonify([episode_info(e) for e in ws().episodes()])

@bp.get("/ep/<ep>")
def api_ep(ep):
    tl = load_timeline(ep)
    for v in tl["vo"]: v["dur"] = round(ffprobe_dur(vo_path(v["id"])), 3)
    sfx_ids = sorted(p.stem for p in ws().sfx_dir.glob("*.wav"))
    return jsonify({"ep": ep, "info": episode_info(ep), "timeline": tl, "voices": load_voices(), "media": media_for(ep), "sfx_ids": sfx_ids, "project": g.project})

@bp.put("/ep/<ep>/timeline")
def api_save(ep):
    tl = request.get_json(force=True)
    for v in tl.get("vo", []):
        v.pop("dur", None); v["t"] = round(float(v["t"]), 3)
        for k in ("caption", "words", "voice", "src"):
            if not v.get(k): v.pop(k, None)
        if v.get("stretch") is None or abs(float(v.get("stretch", 1)) - 1) < 0.005: v.pop("stretch", None)
    tl["vo"].sort(key=lambda v: v["t"]); tl.setdefault("sfx", []).sort(key=lambda s: s["t"])
    save_timeline(ep, tl); touch_project("edit"); return jsonify({"ok": True})

@bp.get("/ep/<ep>/srt")
def api_srt(ep):
    tl = load_timeline(ep); lines = []
    def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"
    n = 0
    for v in sorted(tl["vo"], key=lambda v: v["t"]):
        if v["speaker"] == "jingle": continue
        n += 1; dur = ffprobe_dur(vo_path(v["id"])); lines += [str(n), f"{ts(v['t'])} --> {ts(v['t'] + dur)}", v.get("caption") or v["text"], ""]
    return Response("\n".join(lines), mimetype="text/plain", headers={"Content-Disposition": f"attachment; filename={ep}.srt"})

@bp.get("/ep/<ep>/script.<fmt>")
def api_script(ep, fmt):
    tl = load_timeline(ep); voices = load_voices(); rows = [v for v in sorted(tl["vo"], key=lambda v: v["t"]) if v["speaker"] != "jingle"]
    if fmt == "csv":
        buf = io.StringIO(); w = csv.writer(buf); w.writerow(["file", "mulai_detik", "pembicara", "teks"])
        for v in rows: w.writerow([f"{v['id']}.wav", f"{v['t']:.2f}", voices.get(v["speaker"], {}).get("label", v["speaker"]), v["text"]])
        return Response(buf.getvalue(), mimetype="text/csv", headers={"Content-Disposition": f"attachment; filename={ep}-naskah.csv"})
    out = [f"NASKAH REKAMAN — {ep.upper()} \"{episode_title(ep)}\"", "Simpan tiap baris sebagai file dengan nama persis seperti di kolom [file] (wav/mp3/m4a), lalu unggah lewat tab Rekaman batch.", ""]
    for v in rows: out.append(f"[{v['id']}]  @{v['t']:.2f}s  {voices.get(v['speaker'], {}).get('label', v['speaker'])}\n    {v['text']}\n")
    return Response("\n".join(out), mimetype="text/plain; charset=utf-8", headers={"Content-Disposition": f"attachment; filename={ep}-naskah.txt"})


# ---------- API: impor / ekspor / buat / hapus episode ----------
@bp.get("/episodes/<ep>/export")
def api_export(ep):
    ep_dir(ep); data = EIO.export_zip(ws().root, ep, episode_title(ep), include_lib=request.args.get("lib", "1") == "1", include_renders=request.args.get("renders", "0") == "1")
    return Response(data, mimetype="application/zip", headers={"Content-Disposition": f"attachment; filename=kotak-tanya-{ep}.zip"})

@bp.post("/episodes/import/stage")
def api_import_stage():
    items = [(f.filename, f.read()) for f in request.files.getlist("files")]
    if not items: abort(400, "tidak ada file")
    token, n = EIO.stage_upload(ws().uploads, items)
    pv = EIO.preview(ws().root, EIO.staged_dir(ws().uploads, token))
    return jsonify({"ok": True, "token": token, "files": n, **pv})

@bp.post("/episodes/import")
def api_import():
    j = request.get_json(force=True); stage = EIO.staged_dir(ws().uploads, j.get("token", "")) or abort(400, "staging tidak ada / kedaluwarsa")
    reports = []; voices = load_voices(); w = ws()
    for sel in j.get("episodes", []):
        try:
            r = EIO.import_episode(w.root, stage, sel["ep"], target=sel.get("target"), overwrite=bool(sel.get("overwrite")), shared_paths=j.get("shared", []), include_renders=True, normalize=normalize_wav)
        except (FileExistsError, ValueError) as e:
            reports.append({"ep": sel["ep"], "error": str(e)}); continue
        if j.get("tts_missing") and r["vo_missing"]:
            tl = load_timeline(r["ep"]); made = []
            for v in tl["vo"]:
                if v["id"] in r["vo_missing"]:
                    try:
                        prov, _ = synth_to_vo(w, v["text"], line_profile(v, voices), vo_path(v["id"])); v["src"] = f"tts:{prov}"; made.append(v["id"])
                    except tts.TTSError as e:
                        r["warnings"].append(f"TTS {v['id']}: {e}")
            if made: (w.ep_dir(r["ep"]) / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2))
            r["vo_tts"] = made; r["vo_missing"] = [x for x in r["vo_missing"] if x not in made]
        VID.get_or_create(g.project["id"], source="imported", ep=r["ep"], title=episode_title(r["ep"]))
        VID.sync_episode_renders(g.project["id"], r["ep"], w.root)
        reports.append(r)
    _analysis_cache.clear(); touch_project("video")
    return jsonify({"ok": True, "reports": reports, "episodes": [episode_info(e) for e in w.episodes()]})

@bp.post("/episodes/new")
def api_new_episode():
    j = request.get_json(force=True); w = ws()
    try:
        r = EIO.create_episode(w.root, int(j.get("number") or EIO.next_free_number(w.root)), j.get("title", ""), j.get("template"), j.get("duration", 30))
    except FileExistsError as e:
        return jsonify({"ok": False, "error": str(e)}), 409
    if not (w.ep_dir(r["ep"]) / "scene.js").exists():  # tanpa template: adegan generik supaya langsung bisa dirender
        import generate as GEN; GEN.write_generic_scene(w, r["ep"], title=j.get("title", ""))
    VID.get_or_create(g.project["id"], source="generated", ep=r["ep"], title=j.get("title", ""))
    return jsonify({"ok": True, **r, "episodes": [episode_info(e) for e in w.episodes()]})

@bp.delete("/episodes/<ep>")
def api_delete_episode(ep):
    ep_dir(ep); r = EIO.delete_episode(ws().root, ep, with_audio=request.args.get("with_audio") == "1"); _analysis_cache.clear()
    with DB.session() as s:
        for v in s.query(DB.Video).filter(DB.Video.project_id == g.project["id"], DB.Video.ep == ep): s.delete(v)
    return jsonify({"ok": True, **r, "episodes": [episode_info(e) for e in ws().episodes()]})

@bp.get("/episodes/next-free")
def api_next_free(): return jsonify({"number": EIO.next_free_number(ws().root)})


# ---------- API: baris suara ----------
@bp.get("/vo/<vid>/analysis")
def api_analysis(vid): return jsonify(analyze_vo(vo_path(vid)))

@bp.post("/ep/<ep>/vo/<vid>/tts")
def api_tts(ep, vid):
    j = request.get_json(force=True); tl = load_timeline(ep)
    v = next((x for x in tl["vo"] if x["id"] == vid), None)
    if not v: abort(404)
    prof = j.get("profile") or line_profile(v, load_voices())
    try:
        prov, dur = synth_to_vo(ws(), j.get("text", v["text"]), prof, vo_path(vid), j.get("provider"))
    except tts.TTSError as e:
        return jsonify({"ok": False, "error": str(e)}), 400
    return jsonify({"ok": True, "dur": dur, "src": f"tts:{prov}", "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@bp.post("/ep/<ep>/vo/<vid>/upload")
def api_upload(ep, vid):
    f = request.files.get("file")
    if not f: abort(400, "tidak ada file")
    tmp = ws().uploads / f"up-{uuid.uuid4().hex[:6]}{Path(f.filename).suffix or '.wav'}"; f.save(tmp)
    try: normalize_wav(tmp, vo_path(vid))
    finally: tmp.unlink(missing_ok=True)
    forget_original(vid)
    return jsonify({"ok": True, "dur": ffprobe_dur(vo_path(vid)), "src": "recording", "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@bp.post("/ep/<ep>/vo/batch")
def api_batch_upload(ep):
    tl = load_timeline(ep); ids = [v["id"] for v in tl["vo"]]; items = []
    for f in request.files.getlist("files"):
        if f.filename.lower().endswith(".zip"):
            with zipfile.ZipFile(io.BytesIO(f.read())) as z:
                for n in z.namelist():
                    if not n.endswith("/") and Path(n).suffix.lower() in (".wav", ".mp3", ".m4a", ".ogg", ".flac", ".aac"): items.append((Path(n).name, z.read(n)))
        else: items.append((f.filename, f.read()))
    matched, unmatched, failed = [], [], []
    for name, data in items:
        vid = match_recording(name, ids)
        if not vid: unmatched.append(name); continue
        tmp = ws().uploads / f"up-{uuid.uuid4().hex[:6]}{Path(name).suffix or '.wav'}"; tmp.write_bytes(data)
        try:
            normalize_wav(tmp, vo_path(vid)); forget_original(vid); matched.append({"file": name, "id": vid, "dur": round(ffprobe_dur(vo_path(vid)), 3)})
        except Exception as e:
            failed.append({"file": name, "error": str(e)[:200]})
        finally:
            tmp.unlink(missing_ok=True)
    for m in matched:
        for v in tl["vo"]:
            if v["id"] == m["id"]: v["src"] = "recording"; v.pop("stretch", None)
    if matched: save_timeline(ep, tl)
    return jsonify({"ok": True, "matched": matched, "unmatched": unmatched, "failed": failed, "total": len(items)})

@bp.post("/ep/<ep>/vo/<vid>/stretch")
def api_stretch(ep, vid):
    j = request.get_json(force=True); ep_dir(ep)
    if "tempo" in j: tempo = float(j["tempo"])
    else:
        orig = ws().originals / f"{vid}.wav"; base = ffprobe_dur(orig if orig.exists() else vo_path(vid)); tempo = base / max(0.1, float(j["dur"]))
    tempo, dur = stretch_vo(vid, tempo)
    return jsonify({"ok": True, "tempo": round(tempo, 4), "dur": dur, "url": f"/vo/{vid}.wav?v={int(time.time())}"})

@bp.post("/ep/<ep>/vo")
def api_vo_add(ep):
    j = request.get_json(force=True); tl = load_timeline(ep)
    vid = safe_id(j.get("id") or f"{ep}_{j['speaker']}_{uuid.uuid4().hex[:4]}")
    if any(v["id"] == vid for v in tl["vo"]): abort(400, "id sudah ada")
    v = {"id": vid, "t": float(j.get("t", 0)), "speaker": j["speaker"], "text": j.get("text", "Teks baru")}
    prof = line_profile(v, load_voices())
    try:
        prov, _ = synth_to_vo(ws(), v["text"], prof, vo_path(vid)); v["src"] = f"tts:{prov}"
    except tts.TTSError as e:
        if prof["provider"] != "recording": return jsonify({"ok": False, "error": str(e)}), 400
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "1", str(vo_path(vid))], check=True); v["src"] = "placeholder"
    tl["vo"].append(v); save_timeline(ep, tl); return jsonify(v)

@bp.delete("/ep/<ep>/vo/<vid>")
def api_vo_del(ep, vid):
    tl = load_timeline(ep); tl["vo"] = [v for v in tl["vo"] if v["id"] != vid]; save_timeline(ep, tl); return jsonify({"ok": True})


# ---------- API: suara & provider ----------
@bp.get("/voices")
def api_voices_get(): return jsonify(load_voices())

@bp.put("/voices")
def api_voices():
    ws().save_voices({k: tts.normalize_profile(v) for k, v in request.get_json(force=True).items()}); return jsonify({"ok": True})

@bp.get("/tts/providers")
def api_providers(): return jsonify(tts.providers_info(with_voices=request.args.get("voices", "1") == "1"))

@bp.post("/tts/secret")
def api_secret():
    """Kunci ElevenLabs milik user ini (tabel user_secrets); nilai tidak pernah dikirim balik."""
    j = request.get_json(force=True)
    if j.get("name") != "elevenlabs_api_key": abort(400, "nama kunci tidak dikenal")
    val = (j.get("value") or "").strip()
    with DB.session() as s:
        if val: s.merge(DB.UserSecret(user_id=g.user.id, name="ELEVENLABS_API_KEY", value=val, updated_at=DB.now()))
        else: s.execute(DB.UserSecret.__table__.delete().where(DB.UserSecret.user_id == g.user.id, DB.UserSecret.name == "ELEVENLABS_API_KEY"))
    tts.local.elevenlabs_key = val or None; tts._cache.clear()
    return jsonify({"ok": True, "key_set": bool(val)})

@bp.post("/tts/preview")
def api_tts_preview():
    j = request.get_json(force=True); tmp = ws().uploads / f"preview-{uuid.uuid4().hex[:6]}.wav"
    for old in ws().uploads.glob("preview-*.wav"):
        if time.time() - old.stat().st_mtime > 600: old.unlink(missing_ok=True)
    try:
        prov, dur = synth_to_vo(ws(), j["text"], j["profile"], tmp, j.get("provider"))
    except tts.TTSError as e:
        return jsonify({"ok": False, "error": str(e)}), 400
    return jsonify({"url": f"/api/tmp/{tmp.name}", "dur": dur, "provider": prov})

@bp.get("/tmp/<name>")
def api_tmp(name): return send_from_directory(ws().uploads, name, max_age=0)


# ---------- API: mix & render (job latar) ----------
def render_video(w: Workspace, ep, out, dur, ctx, start, span, clean=False):
    """render.js → `out`. Ditulis ke berkas sementara dulu, supaya render yang gagal atau dibatalkan tidak merusak video sebelumnya."""
    tmp = out.with_name(f"{out.stem}.part.mp4"); cmd = ["node", "render.js", "video", ep, str(tmp), "0", str(dur)] + (["--clean"] if clean else [])
    ctx.log("$ " + " ".join(cmd)); p = None
    try:
        p = JOBS.popen(cmd, late=True, cwd=str(w.root), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in p.stdout:
            m = re.match(r"frame (\d+)/(\d+)", line)
            if m: JOBS.can_stop(); ctx.progress(start + span * int(m.group(1)) / max(1, int(m.group(2))))
            ctx.log(line)
        if p.wait(): raise JOBS.JobError(f"render gagal (exit {p.returncode}) — lihat log")
        JOBS.checkpoint(); os.replace(tmp, out)
    finally:
        if p: JOBS.end(p)
        tmp.unlink(missing_ok=True)

def _render_job(w: Workspace, ep, kind, pid, label_final):
    def run(ctx):
        d = w.ep_dir(ep); out = d / (f"{ep}_clean.mp4" if kind == "clean" else f"{ep}_silent.mp4")
        tl = json.loads((d / "timeline.json").read_text()); dur = tl.get("duration", 30)
        build_envelopes(w)  # sebelum render: episode impor belum punya berkasnya, dan suara yang baru diganti harus ikut terbaca
        render_video(w, ep, out, dur, ctx, 5, 80, clean=kind == "clean")
        ctx.progress(88)
        if kind == "clean" and not (d / f"{ep}_silent.mp4").exists(): ctx.log("mix dilewati: belum ada render final")
        else: ctx.log(do_mix(w, ep))
        if kind == "final":
            final = d / label_final; shutil.copy(d / f"{ep}_studio_mix.mp4", final); ctx.log(f"final → {final.name}")
        VID.sync_episode_renders(pid, ep, w.root, ctx.id)
        return {"ep": ep, "kind": kind}
    return run

@bp.post("/ep/<ep>/render")
def api_render(ep):
    kind = request.args.get("kind", "final"); ep_dir(ep); touch_project("video")
    jid = JOBS.enqueue(g.user.id, g.project["id"], "render", f"render {'pratinjau' if kind == 'clean' else 'final'} {ep}", _render_job(ws(), ep, kind, g.project["id"], final_name(ep)), lane="cpu")
    return jsonify({"job": jid})

@bp.post("/ep/<ep>/mix")
def api_mix(ep):
    try:
        log = do_mix(ws(), ep); VID.sync_episode_renders(g.project["id"], ep, ws().root)
        m = media_for(ep); return jsonify({"ok": True, "log": log, "url": m["studio_mix"], "clean_url": m["clean_mix"]})
    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 500

@bp.get("/job/<jid>")
def api_job(jid):
    j = JOBS.job_info(jid)
    if not j or j["project_id"] != g.project["id"]: abort(404)
    j["status"] = {"failed": "error"}.get(j["status"], j["status"]); return jsonify(j)

@bp.get("/jobs")
def api_jobs():
    with DB.session() as s:
        rows = s.query(DB.AiJob).filter(DB.AiJob.project_id == g.project["id"]).order_by(DB.AiJob.created_at.desc()).limit(50).all()
        return jsonify([r.to_dict(exclude=("log",)) for r in rows])
