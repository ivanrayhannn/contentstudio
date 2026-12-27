"""Proyek & alur cerita: ide → storyline (berversi, babak) → storyboard (berversi, adegan).

API (semua butuh login; proyek hanya milik user):
  GET/POST /api/projects            GET/PATCH/DELETE /api/projects/<pid>      GET /api/projects/<pid>/full
  POST /api/p/<pid>/storyline/generate        PUT /api/p/<pid>/storyline  {title?, summary?, beats:[{label,content,duration}]}
  POST /api/p/<pid>/storyboard/generate       PUT /api/p/<pid>/storyboard {scenes:[...]}
  GET  /api/ai                               — mesin AI yang aktif
"""
import json, re
from flask import Blueprint, g, jsonify, request, abort
from sqlalchemy import select, func, desc
import db as DB, jobs as JOBS, ai as AI, videos as VID
from auth import current_user, login_required
from workspace import provision, remove as remove_ws, Workspace

bp = Blueprint("story", __name__)

def _project_or_404(s, pid):
    p = s.get(DB.Project, pid)
    if not p or p.user_id != g.user.id: abort(404, "proyek tidak ada")
    return p

def _latest_storyline(s, pid):
    sl = s.scalar(select(DB.Storyline).where(DB.Storyline.project_id == pid).order_by(desc(DB.Storyline.version)).limit(1))
    if not sl: return None
    return {**sl.to_dict(), "beats": [b.to_dict() for b in sl.beats]}

def _latest_storyboard(s, pid):
    sb = s.scalar(select(DB.Storyboard).where(DB.Storyboard.project_id == pid).order_by(desc(DB.Storyboard.version)).limit(1))
    if not sb: return None
    return {**sb.to_dict(), "scenes": [sc.to_dict() for sc in sb.scenes], "total": round(sum(sc.duration for sc in sb.scenes), 1)}

def project_summary(s, p: DB.Project):
    d = p.to_dict(); sl = _latest_storyline(s, p.id); sb = _latest_storyboard(s, p.id)
    d["storyline"] = {"version": sl["version"], "title": sl["title"], "beats": len(sl["beats"])} if sl else None
    d["storyboard"] = {"version": sb["version"], "scenes": len(sb["scenes"]), "total": sb["total"]} if sb else None
    d["videos"] = s.scalar(select(func.count()).select_from(DB.Video).where(DB.Video.project_id == p.id))
    d["published"] = s.scalar(select(func.count()).select_from(DB.Publication).where(DB.Publication.project_id == p.id, DB.Publication.status == "done"))
    d["jobs"] = JOBS.active_for_project(p.id)
    return d

@bp.get("/api/ai")
@login_required
def api_ai(): return jsonify(AI.describe())

@bp.get("/api/projects")
@login_required
def list_projects():
    with DB.session() as s:
        rows = s.scalars(select(DB.Project).where(DB.Project.user_id == g.user.id).order_by(desc(DB.Project.updated_at))).all()
        return jsonify([project_summary(s, p) for p in rows])

@bp.post("/api/projects")
@login_required
def create_project():
    j = request.get_json(force=True); title = (j.get("title") or "").strip()[:120]
    if len(title) < 3: return jsonify({"ok": False, "error": "judul minimal 3 karakter"}), 400
    dur = int(j.get("target_duration") or 30)
    if not 5 <= dur <= 600: return jsonify({"ok": False, "error": "durasi 5–600 detik"}), 400
    with DB.session() as s:
        p = DB.Project(user_id=g.user.id, title=title, idea=(j.get("idea") or "").strip()[:4000], platform=j.get("platform") if j.get("platform") in DB.PLATFORMS else "youtube",
                       target_duration=dur, tone=j.get("tone") if j.get("tone") in DB.TONES else "Santai")
        s.add(p); s.flush(); p.workspace = f"ws/{p.id}"; provision(DB.DATA / p.workspace); d = project_summary(s, p)
    return jsonify({"ok": True, "project": d})

@bp.get("/api/projects/<pid>")
@login_required
def get_project(pid):
    with DB.session() as s: return jsonify(project_summary(s, _project_or_404(s, pid)))

@bp.get("/api/projects/<pid>/full")
@login_required
def get_project_full(pid):
    with DB.session() as s:
        p = _project_or_404(s, pid); d = project_summary(s, p)
        d["storyline_full"] = _latest_storyline(s, pid); d["storyboard_full"] = _latest_storyboard(s, pid)
        d["storyline_versions"] = [x.version for x in s.scalars(select(DB.Storyline).where(DB.Storyline.project_id == pid).order_by(DB.Storyline.version))]
        d["videos_full"] = VID.list_for_project(pid)
        d["publications"] = [x.to_dict() for x in s.scalars(select(DB.Publication).where(DB.Publication.project_id == pid).order_by(desc(DB.Publication.created_at)))]
        ws = Workspace(DB.DATA / p.workspace); d["episodes"] = ws.episodes(); d["ai"] = AI.describe()
        d["recent_jobs"] = [x.to_dict(exclude=("log",)) for x in s.scalars(select(DB.AiJob).where(DB.AiJob.project_id == pid).order_by(desc(DB.AiJob.created_at)).limit(8))]
        return jsonify(d)

@bp.patch("/api/projects/<pid>")
@login_required
def patch_project(pid):
    j = request.get_json(force=True)
    with DB.session() as s:
        p = _project_or_404(s, pid)
        if "title" in j and len((j["title"] or "").strip()) >= 3: p.title = j["title"].strip()[:120]
        if "idea" in j: p.idea = (j["idea"] or "").strip()[:4000]
        if j.get("platform") in DB.PLATFORMS: p.platform = j["platform"]
        if j.get("tone") in DB.TONES: p.tone = j["tone"]
        if "target_duration" in j and 5 <= int(j["target_duration"]) <= 600: p.target_duration = int(j["target_duration"])
        if j.get("status") in ("draft", "in_progress", "completed"): p.status = j["status"]
        if isinstance(j.get("settings"), dict): p.settings_json = DB.jdump({**DB.jload(p.settings_json), **j["settings"]})
        p.updated_at = DB.now(); return jsonify({"ok": True, "project": project_summary(s, p)})

@bp.delete("/api/projects/<pid>")
@login_required
def delete_project(pid):
    with DB.session() as s:
        _project_or_404(s, pid)
    for j in JOBS.active_for_project(pid): JOBS.cancel(j["id"])   # jangan biarkan render menulis ke folder yang dihapus
    with DB.session() as s:
        p = _project_or_404(s, pid); wsdir = DB.DATA / p.workspace if p.workspace else None; s.delete(p)
    if wsdir and wsdir.exists() and wsdir.resolve().is_relative_to(DB.DATA.resolve()): remove_ws(wsdir)
    return jsonify({"ok": True})

def advance(s, p, stage):
    if DB.STAGES.index(stage) > DB.STAGES.index(p.stage): p.stage = stage
    if p.status == "draft": p.status = "in_progress"
    p.updated_at = DB.now()

# ---------- storyline ----------
def _save_storyline(pid, data, engine):
    with DB.session() as s:
        p = s.get(DB.Project, pid)
        ver = (s.scalar(select(func.max(DB.Storyline.version)).where(DB.Storyline.project_id == pid)) or 0) + 1
        sl = DB.Storyline(project_id=pid, version=ver, title=data["title"], summary=data["summary"], engine=engine); s.add(sl); s.flush()
        for i, b in enumerate(data["beats"]): s.add(DB.StoryBeat(storyline_id=sl.id, order_index=i, label=b["label"], content=b["content"], duration_estimate=int(b["duration"])))
        advance(s, p, "storyline"); return sl.id, ver

@bp.post("/api/p/<pid>/storyline/generate")
@login_required
def storyline_generate(pid):
    with DB.session() as s: project = _project_or_404(s, pid).to_dict()
    if len(project["idea"].strip()) < 10: return jsonify({"ok": False, "error": "tulis ide ceritanya dulu (minimal 10 karakter)"}), 400
    def run(ctx):
        ctx.log(f"mesin: {AI.engine()}"); ctx.progress(10)
        try: res = AI.storyline(project)
        except AI.AIError as e: raise JOBS.JobError(str(e))
        ctx.progress(90); sid, ver = _save_storyline(pid, res, res["engine"]); ctx.log(f"storyline v{ver}: {len(res['beats'])} babak")
        return {"storyline_id": sid, "version": ver, "tokens_used": res["tokens"]}
    jid = JOBS.enqueue(g.user.id, pid, "storyline", "susun storyline", run, lane="io")
    return jsonify({"ok": True, "job": jid})

@bp.put("/api/p/<pid>/storyline")
@login_required
def storyline_put(pid):
    """Simpan suntingan sebagai versi baru (riwayat tetap)."""
    j = request.get_json(force=True)
    with DB.session() as s: p = _project_or_404(s, pid); cur = _latest_storyline(s, pid)
    beats = [{"label": b.get("label") if b.get("label") in ("hook", "konflik", "penutup") else "konflik", "content": (b.get("content") or "").strip()[:AI.BEAT_MAX], "duration": max(1, int(b.get("duration_estimate", b.get("duration", 5)) or 1))} for b in j.get("beats", [])]
    beats = [b for b in beats if b["content"]]
    if not beats: return jsonify({"ok": False, "error": "minimal satu babak berisi"}), 400
    data = {"title": (j.get("title") or (cur or {}).get("title") or p.title).strip()[:80], "summary": (j.get("summary") if "summary" in j else (cur or {}).get("summary", "")) or "", "beats": beats}
    sid, ver = _save_storyline(pid, data, "manual")
    with DB.session() as s: return jsonify({"ok": True, "storyline": _latest_storyline(s, pid)})

# ---------- storyboard ----------
def _save_storyboard(pid, storyline_id, scenes, engine):
    with DB.session() as s:
        p = s.get(DB.Project, pid)
        ver = (s.scalar(select(func.max(DB.Storyboard.version)).where(DB.Storyboard.project_id == pid)) or 0) + 1
        sb = DB.Storyboard(project_id=pid, storyline_id=storyline_id, version=ver, engine=engine); s.add(sb); s.flush()
        for i, sc in enumerate(scenes):
            s.add(DB.Scene(storyboard_id=sb.id, order_index=i, beat_label=sc["beat_label"], title=sc["title"], visual=sc["visual"], dialogue_json=DB.jdump(sc["dialogue"]),
                           on_screen_text=sc.get("on_screen_text", ""), duration=float(sc["duration"]), shot=sc["shot"], place=sc["place"], mood=sc["mood"]))
        advance(s, p, "storyboard"); return sb.id, ver

@bp.post("/api/p/<pid>/storyboard/generate")
@login_required
def storyboard_generate(pid):
    with DB.session() as s:
        project = _project_or_404(s, pid).to_dict(); sl = _latest_storyline(s, pid)
    if not sl: return jsonify({"ok": False, "error": "susun storyline dulu"}), 400
    sl_data = {"title": sl["title"], "summary": sl["summary"], "beats": [{"label": b["label"], "content": b["content"], "duration": b["duration_estimate"]} for b in sl["beats"]]}
    def run(ctx):
        ctx.log(f"mesin: {AI.engine()} · storyline v{sl['version']}"); ctx.progress(10)
        try: res = AI.storyboard(project, sl_data)
        except AI.AIError as e: raise JOBS.JobError(str(e))
        ctx.progress(90); sid, ver = _save_storyboard(pid, sl["id"], res["scenes"], res["engine"]); ctx.log(f"storyboard v{ver}: {len(res['scenes'])} adegan")
        return {"storyboard_id": sid, "version": ver, "tokens_used": res["tokens"]}
    jid = JOBS.enqueue(g.user.id, pid, "storyboard", "susun storyboard", run, lane="io")
    return jsonify({"ok": True, "job": jid})

@bp.put("/api/p/<pid>/storyboard")
@login_required
def storyboard_put(pid):
    j = request.get_json(force=True)
    with DB.session() as s: p = _project_or_404(s, pid); cur = _latest_storyboard(s, pid)
    raw = []
    for sc in j.get("scenes", []):
        dl = sc.get("dialogue"); dl = dl if isinstance(dl, list) else DB.jload(sc.get("dialogue_json", "[]"), [])
        raw.append({**sc, "dialogue": [{"speaker": d.get("speaker") if d.get("speaker") in DB.CAST else "narator", "text": d.get("text", "")} for d in dl], "beat_label": sc.get("beat_label", "konflik")})
    scenes = AI.normalize_scenes(raw, sum(float(sc.get("duration") or 1) for sc in raw) or p.target_duration)
    if not scenes: return jsonify({"ok": False, "error": "minimal satu adegan"}), 400
    _save_storyboard(pid, (cur or {}).get("storyline_id"), scenes, "manual")
    with DB.session() as s: return jsonify({"ok": True, "storyboard": _latest_storyboard(s, pid)})
