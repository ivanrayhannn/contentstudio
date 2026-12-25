"""Generate video dari storyboard (mesin KOTAK TANYA 3D) + episode berlatar video unggahan.

Alur job "generate":
  storyboard terbaru → naskah (baris VO per dialog, cue Kwek, stiker, judul) → TTS tiap baris (profil pembicara workspace)
  → tata waktu per adegan (durasi sebenarnya dari audio) → tulis epNN/{scene.js, index.html, timeline.json}
  → envelopes + render (render.js, dengan subtitle) → mix (mix.js) → epNN_studio_mix.mp4 = hasil, dicatat di videos/video_versions.
Hasilnya langsung bisa dibuka di editor (tab Edit) untuk mengganti suara, subtitle, SFX, lalu Render final → Publish.
"""
import json, math, re, shutil, subprocess, uuid
from pathlib import Path
from flask import g, jsonify, request, abort
from sqlalchemy import select, desc

import db as DB, jobs as JOBS, tts, videos as VID
from editor import bp, ws, load_project, synth_to_vo, build_envelopes, do_mix, ffprobe_dur, normalize_wav, safe_id, episode_info, media_for, touch_project, FPS, _analysis_cache
from workspace import Workspace, STUDIO, KT

ENGINE = STUDIO / "engine"
INDEX_HTML = """<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Baloo2'; src: url('/assets/fonts/Baloo2-ExtraBold.ttf'); font-weight: 800; }
body { margin: 0; background: #000; } canvas { display: block; }
</style></head><body><canvas id="gl" width="720" height="1280"></canvas>
<script type="module">
  import { init } from '/%(ep)s/scene.js';
  window.__ready = (async () => {
    await document.fonts.load('800 40px Baloo2'); await document.fonts.ready;
    const [timeline, env] = await Promise.all([fetch('/%(ep)s/timeline.json').then((r) => r.json()), fetch('/audio/envelopes.json').then((r) => r.json())]);
    const app = await init(document.getElementById('gl'), { timeline, env });
    window.renderFrame = (t, opts) => app.renderFrame(t, opts);
    return true;
  })();
</script></body></html>
"""
KWEK_SFX = {"senyum": ("kwek", "normal"), "senang": ("kwek_happy", "happy"), "kaget": ("kwek_panic", "panic"), "serius": ("kwek_q", "q")}
GAP = 0.35          # jeda antar baris
LEAD = 0.3          # jeda awal adegan
LOGO = 2.2          # durasi stinger logo di akhir

def slug(s): return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")[:18] or "x"

def title_lines(title):
    words = title.upper().split();
    if len(title) <= 14: return [title.upper()]
    half = len(title) // 2; best = min(range(1, len(words)), key=lambda i: abs(len(" ".join(words[:i])) - half)) if len(words) > 1 else 1
    return [" ".join(words[:best]), " ".join(words[best:])][:2]

def write_scene(w: Workspace, ep, story, engine="story-scene.js"):
    src = (ENGINE / engine).read_text()
    a, b = src.index("/*STORY*/"), src.index("/*END*/") + len("/*END*/")
    code = src[:a] + json.dumps(story, ensure_ascii=False) + src[b:]
    d = w.ep_dir(ep); d.mkdir(exist_ok=True)
    (d / "scene.js").write_text(code); (d / "index.html").write_text(INDEX_HTML % {"ep": ep})

def write_generic_scene(w: Workspace, ep, title=""):
    """Episode baru tanpa template: satu adegan kosong supaya langsung bisa dirender; timeline-nya diisi lewat editor."""
    tl = json.loads((w.ep_dir(ep) / "timeline.json").read_text()) if (w.ep_dir(ep) / "timeline.json").exists() else {"duration": 30, "fps": FPS, "music": [{"id": "music_bed", "t": 0, "gain": 0.13}], "vo": [], "sfx": []}
    dur = tl.get("duration", 30)
    story = {"title": title or ep, "title_lines": title_lines(title) if title else [], "tag": title[:36] if title else "", "cta": "", "logo_t": max(1, dur - LOGO), "kwek": [], "stickers": [],
             "scenes": [{"t0": 0, "t1": max(1, dur - LOGO), "place": "meja", "shot": "medium", "mood": "senyum", "cast": ["bima", "luna", "kwek"], "focus": "bima"}]}
    write_scene(w, ep, story)
    if title: tl["title"] = title
    (w.ep_dir(ep) / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2))

# ---------- storyboard → naskah + timeline ----------
def build_script(ep, project, scenes):
    """Rencana baris VO & cue sebelum TTS (waktu diisi setelah durasi audio diketahui)."""
    lines, kweks, stickers = [], [], []; n = 0
    for si, sc in enumerate(scenes):
        for d in sc["dialogue"]:
            n += 1
            if d["speaker"] == "kwek": kweks.append({"scene": si, "text": d["text"]}); continue
            lines.append({"id": safe_id(f"{ep}_{n:02d}_{d['speaker']}_{slug(d['text'])}"), "speaker": d["speaker"], "text": d["text"].strip(), "scene": si})
        if sc.get("on_screen_text") and si > 0: stickers.append({"scene": si, "text": sc["on_screen_text"][:28]})
    return lines, kweks, stickers

def layout(scenes, lines, kweks, stickers, durs, target):
    """Tata waktu: tiap adegan minimal durasi storyboard, diperpanjang bila dialognya lebih panjang."""
    t = 0.0; out_scenes = []; vo = []; sfx = []; kcues = []; stk = []
    by_scene = {}
    for ln in lines: by_scene.setdefault(ln["scene"], []).append(ln)
    kw_by = {}
    for k in kweks: kw_by.setdefault(k["scene"], []).append(k)
    for si, sc in enumerate(scenes):
        t0 = t; cur = t0 + LEAD
        for k in kw_by.get(si, []):
            sid, led = KWEK_SFX.get(sc["mood"], KWEK_SFX["senyum"]); sfx.append({"id": sid, "t": round(cur, 2), "gain": 0.7}); kcues.append({"t": round(cur, 2), "led": led}); cur += 0.9
        for ln in by_scene.get(si, []):
            vo.append({"id": ln["id"], "speaker": ln["speaker"], "t": round(cur, 2), "text": ln["text"]}); cur += durs.get(ln["id"], 1.0) + GAP
        t1 = max(t0 + float(sc["duration"]), cur + 0.2)
        if si > 0: sfx.append({"id": "whoosh", "t": round(t0, 2), "gain": 0.35})
        if sc["beat_label"] == "penutup" and (si == 0 or scenes[si - 1]["beat_label"] != "penutup"): sfx.append({"id": "ding", "t": round(t0 + 0.1, 2), "gain": 0.6})
        for s in stickers:
            if s["scene"] == si: stk.append({"t": round(t0 + 0.4, 2), "text": s["text"]}); sfx.append({"id": "pop", "t": round(t0 + 0.4, 2), "gain": 0.6})
        cast = sorted({d["speaker"] for d in sc["dialogue"] if d["speaker"] in ("bima", "luna", "kwek", "pakblok")} | {"bima", "luna", "kwek"})
        focus = next((d["speaker"] for d in sc["dialogue"] if d["speaker"] in ("bima", "luna", "pakblok")), next((d["speaker"] for d in sc["dialogue"] if d["speaker"] == "kwek"), "bima"))
        out_scenes.append({"t0": round(t0, 2), "t1": round(t1, 2), "place": sc["place"], "shot": sc["shot"], "mood": sc["mood"], "cast": [c for c in cast if c != "pakblok"] + (["pakblok"] if "pakblok" in cast else []), "focus": focus, "title": sc["title"]})
        t = t1
    logo_t = round(t, 2); duration = math.ceil(logo_t + LOGO)
    return out_scenes, vo, sfx, kcues, stk, logo_t, duration

def build_episode(w: Workspace, ep, title, scenes, *, say, target, log=lambda *_: None, progress=lambda *_: None, storyboard=None, extras=False):
    """Naskah → suara → tata waktu → epNN/scene.js + timeline.json + envelopes. `say(text, speaker, path) → (penyedia, durasi)`.
    extras=True: scene.js memuat epNN/extras.js (properti & gerak khusus). Mengembalikan (timeline, story)."""
    d = w.ep_dir(ep); d.mkdir(exist_ok=True)
    if not (d / "timeline.json").exists(): (d / "timeline.json").write_text('{"duration": 30, "fps": 30, "music": [], "vo": [], "sfx": []}')
    lines, kweks, stickers = build_script(ep, None, scenes); log(f"{len(scenes)} adegan · {len(lines)} baris suara · {len(kweks)} cue Kwek"); progress(3)
    durs = {}; src = {}
    for i, ln in enumerate(lines):
        prov, durs[ln["id"]] = say(ln["text"], ln["speaker"], w.vo_dir / f"{ln['id']}.wav"); src[ln["id"]] = f"tts:{prov}"; progress(3 + 17 * (i + 1) / max(1, len(lines)))
    st_scenes, vo, sfx, kcues, stk, logo_t, duration = layout(scenes, lines, kweks, stickers, durs, target)
    for v in vo: v["src"] = src.get(v["id"], "")
    jingle = KT / "audio" / "vo" / "02_jingle.wav"; music = [{"id": "music_bed", "t": 0.0, "gain": 0.13}]
    if jingle.exists():
        shutil.copy(jingle, w.vo_dir / f"{ep}_jingle.wav"); vo.append({"id": f"{ep}_jingle", "speaker": "jingle", "t": round(logo_t + 0.4, 2), "text": "Satu kotak, satu tanya!"})
        if (w.audio / "jingle.wav").exists(): music.append({"id": "jingle", "t": round(logo_t, 2), "gain": 0.4})
    story = {"title": title, "title_lines": title_lines(title), "tag": title[:36], "cta": "Satu kotak, satu tanya — ikuti terus!", "logo_t": logo_t, "kwek": kcues, "stickers": stk, "scenes": st_scenes}
    if extras: story["extras"] = True
    write_scene(w, ep, story)
    tl = {"title": title, "duration": duration, "fps": FPS, "music": music, "vo": sorted(vo, key=lambda v: v["t"]), "sfx": sorted(sfx, key=lambda s: s["t"]), **({"storyboard_id": storyboard["id"], "storyboard_version": storyboard["version"]} if storyboard else {})}
    (d / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2)); log(f"timeline: {duration} dtk, logo di {logo_t} dtk"); progress(22)
    log("hitung envelope lip-sync …"); build_envelopes(w)
    return tl, story

def generate_job(pid, uid, w: Workspace, project, sb, ep):
    scenes = [{**sc, "dialogue": sc.get("dialogue") if isinstance(sc.get("dialogue"), list) else DB.jload(sc.get("dialogue_json", "[]"), [])} for sc in sb["scenes"]]
    def run(ctx):
        tts.local.elevenlabs_key = __import__("auth").get_user_secret(uid, "ELEVENLABS_API_KEY")
        voices = w.load_voices(); d = w.ep_dir(ep); title = sb.get("title") or project["title"]
        def say(text, speaker, out):
            prof = tts.normalize_profile(voices.get(speaker) or voices.get("narator") or {})
            try: return synth_to_vo(w, text, prof, out)
            except tts.TTSError as e: ctx.log(f"TTS {out.stem} gagal ({e}) → espeak"); return synth_to_vo(w, text, prof, out, "espeak")
        tl, _ = build_episode(w, ep, title, scenes, say=say, target=project["target_duration"], log=ctx.log, progress=ctx.progress, storyboard=sb); duration = tl["duration"]
        out = d / f"{ep}_silent.mp4"; cmd = ["node", "render.js", "video", ep, str(out), "0", str(duration)]; ctx.log("$ " + " ".join(cmd))
        p = subprocess.Popen(cmd, cwd=str(w.root), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in p.stdout:
            ctx.log(line); m = re.match(r"frame (\d+)/(\d+)", line)
            if m: ctx.progress(22 + 68 * int(m.group(1)) / max(1, int(m.group(2))))
        p.wait()
        if p.returncode != 0: raise JOBS.JobError(f"render gagal (exit {p.returncode}) — lihat log")
        ctx.progress(92); ctx.log(do_mix(w, ep)); shutil.copy(d / f"{ep}_studio_mix.mp4", d / f"{ep}_final.mp4")
        vid = VID.get_or_create(pid, source="generated", ep=ep, title=title, storyboard_id=sb["id"]); VID.sync_episode_renders(pid, ep, w.root, ctx.id)
        with DB.session() as s:
            pr = s.get(DB.Project, pid); pr.updated_at = DB.now()
            if DB.STAGES.index("video") > DB.STAGES.index(pr.stage): pr.stage = "video"
            for sc in s.query(DB.Scene).filter(DB.Scene.storyboard_id == sb["id"]): sc.status = "rendered"
        _analysis_cache.clear()
        return {"ep": ep, "video_id": vid, "duration": duration}
    return run

@bp.post("/generate")
def api_generate():
    """Mulai job generate dari storyboard terbaru. Body: {ep?: 'epNN' untuk menimpa episode yang ada}."""
    j = request.get_json(silent=True) or {}; w = ws(); pid = g.project["id"]
    with DB.session() as s:
        sb = s.scalar(select(DB.Storyboard).where(DB.Storyboard.project_id == pid).order_by(desc(DB.Storyboard.version)).limit(1))
        if not sb: return jsonify({"ok": False, "error": "susun storyboard dulu"}), 400
        sbd = {**sb.to_dict(), "scenes": [sc.to_dict() for sc in sb.scenes]}
        sl = s.get(DB.Storyline, sb.storyline_id) if sb.storyline_id else None; sbd["title"] = sl.title if sl else g.project["title"]
    if not sbd["scenes"]: return jsonify({"ok": False, "error": "storyboard kosong"}), 400
    if msg := JOBS.blocking(pid, [t for t in DB.JOB_TYPES if t != "claude"]): return jsonify({"ok": False, "error": msg}), 409
    ep = j.get("ep") if w.has_episode(j.get("ep") or "") else w.next_ep()
    w.ep_dir(ep).mkdir(exist_ok=True)   # pesan nomornya sekarang: video dari Claude bisa tiba selama job ini antre
    jid = JOBS.enqueue(g.user.id, pid, "generate", f"generate video {ep} (storyboard v{sbd['version']})", generate_job(pid, g.user.id, w, g.project, sbd, ep), lane="cpu")
    touch_project("video"); return jsonify({"ok": True, "job": jid, "ep": ep})

# ---------- video unggahan → episode berlatar video ----------
def create_video_episode(w: Workspace, ep, source: Path, title, ctx=None):
    d = w.ep_dir(ep); d.mkdir(exist_ok=True); log = ctx.log if ctx else (lambda *_: None)
    dur = ffprobe_dur(source) or 10
    log("transcode ke WebM (VP9) supaya bisa dibaca Chromium headless …")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(source), "-vf", "scale='if(gt(a,9/16),-2,720)':'if(gt(a,9/16),1280,-2)'", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "32", "-row-mt", "1", "-an", str(d / "source.webm")], check=True)
    if ctx: ctx.progress(70)
    has_audio = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", str(source)], capture_output=True, text=True).stdout.strip() != ""
    music = []
    if has_audio:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(source), "-vn", "-ac", "2", "-ar", "48000", str(w.audio / f"{ep}_source.wav")], check=True)
        music.append({"id": f"{ep}_source", "t": 0.0, "gain": 1.0})
    shutil.copy(source, d / "source.mp4")
    story = {"src": f"/{ep}/source.webm", "fit": "cover", "title_lines": [], "stickers": []}
    write_scene(w, ep, story, engine="video-scene.js")
    tl = {"title": title, "duration": math.ceil(dur), "fps": FPS, "music": music, "vo": [], "sfx": [], "source": "upload"}
    (d / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2))
    shutil.copy(source, d / f"{ep}_clean.mp4")  # pratinjau awal di editor = video aslinya
    return tl

@bp.post("/videos/upload")
def api_video_upload():
    """Unggah MP4 (mis. video buatan Claude). Opsi form `edit=1`: jadikan episode berlatar video supaya bisa diberi VO/subtitle."""
    f = request.files.get("file")
    if not f: abort(400, "tidak ada file")
    w = ws(); pid = g.project["id"]; title = (request.form.get("title") or Path(f.filename).stem)[:120]
    up = w.root / "uploads"; up.mkdir(exist_ok=True); dest = up / f"{uuid.uuid4().hex[:8]}{Path(f.filename).suffix.lower() or '.mp4'}"; f.save(dest)
    info = VID.probe(dest)
    if info["duration"] <= 0: dest.unlink(missing_ok=True); return jsonify({"ok": False, "error": "file bukan video yang bisa dibaca"}), 400
    vid = VID.get_or_create(pid, source="upload", ep="", title=title); VID.record_version(vid, "upload", dest)
    make_ep = request.form.get("edit", "1") == "1"; ep = None
    if make_ep:
        ep = w.next_ep()
        with DB.session() as s: s.get(DB.Video, vid).ep = ep
        def run(ctx):
            ctx.log(f"episode {ep} dari {dest.name} ({info['duration']} dtk)"); create_video_episode(w, ep, dest, title, ctx)
            VID.sync_episode_renders(pid, ep, w.root, ctx.id); return {"ep": ep}
        jid = JOBS.enqueue(g.user.id, pid, "upload", f"siapkan episode dari video {title}", run, lane="cpu")
    else: jid = None
    touch_project("video")
    return jsonify({"ok": True, "video_id": vid, "ep": ep, "job": jid, **info})

@bp.get("/videos")
def api_videos(): return jsonify(VID.list_for_project(g.project["id"]))

@bp.delete("/videos/<vid>")
def api_video_delete(vid):
    with DB.session() as s:
        v = s.get(DB.Video, vid)
        if not v or v.project_id != g.project["id"]: abort(404)
        for vv in v.versions:
            p = VID.abs_path(vv.path)
            if vv.label == "upload" and p.exists(): p.unlink()
        s.delete(v)
    return jsonify({"ok": True})
