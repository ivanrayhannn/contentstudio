"""Menu Job: pantau dan kendalikan pekerjaan latar milik pengguna yang login.

  GET    /api/jobs            semua job (aktif dulu, lalu riwayat); ?count=1 → hanya {active}
  GET    /api/jobs/<id>       satu job beserta log
  POST   /api/jobs/<id>/pause | resume | cancel
  DELETE /api/jobs/<id>       hapus dari riwayat (hanya yang sudah berakhir)
  DELETE /api/jobs            bersihkan seluruh riwayat
"""
from flask import Blueprint, abort, g, jsonify, request
from sqlalchemy import func, select
import claude_run, db as DB, jobs as JOBS
from auth import login_required

bp = Blueprint("jobs_api", __name__)

def _mine(s, jid):
    j = s.get(DB.AiJob, jid)
    if not j or j.user_id != g.user.id: abort(404, "job tidak ada")
    return j

@bp.get("/api/jobs")
@login_required
def jobs_list():
    mine = DB.AiJob.user_id == g.user.id; active = DB.AiJob.status.in_(DB.JOB_ACTIVE)
    with DB.session() as s:
        n = s.scalar(select(func.count()).select_from(DB.AiJob).where(mine, active))
        if request.args.get("count"): return jsonify({"ok": True, "active": n})
        rows = s.scalars(select(DB.AiJob).where(mine, active).order_by(DB.AiJob.created_at)).all() + s.scalars(select(DB.AiJob).where(mine, ~active).order_by(DB.AiJob.created_at.desc()).limit(100)).all()
        titles = dict(s.execute(select(DB.Project.id, DB.Project.title).where(DB.Project.user_id == g.user.id)).all()); out = []
        for j in rows:
            log = (j.log or "").rstrip(); out.append({**j.to_dict(exclude=("log",)), "project_title": titles.get(j.project_id), "log": log[-4000:], "last": log.rsplit("\n", 1)[-1][:200]})
    return jsonify({"ok": True, "active": n, "jobs": out, "now": DB.now()})

@bp.get("/api/jobs/<jid>")
@login_required
def job_status(jid):
    with DB.session() as s: _mine(s, jid)
    return jsonify(JOBS.job_info(jid))

@bp.post("/api/jobs/<jid>/<any(pause, resume, cancel):act>")
@login_required
def job_act(jid, act):
    with DB.session() as s: kind = _mine(s, jid).job_type
    if kind == "claude":
        if act != "cancel": return jsonify({"ok": False, "error": "Video dari Claude dikerjakan di sesi Claude, jadi tidak bisa dijeda dari sini."}), 400
        done = claude_run.cancel(jid)
    else: done = getattr(JOBS, act)(jid)
    if not done: return jsonify({"ok": False, "error": "Job ini sudah berubah status. Muat ulang daftarnya."}), 409
    return jsonify({"ok": True, "job": JOBS.job_info(jid)})

@bp.delete("/api/jobs/<jid>")
@login_required
def job_remove(jid):
    with DB.session() as s:
        j = _mine(s, jid)
        if j.status in DB.JOB_ACTIVE: return jsonify({"ok": False, "error": "Job masih aktif. Batalkan dulu, lalu hapus."}), 409
        s.delete(j)
    return jsonify({"ok": True})

@bp.delete("/api/jobs")
@login_required
def jobs_clear():
    with DB.session() as s:
        rows = s.scalars(select(DB.AiJob).where(DB.AiJob.user_id == g.user.id, ~DB.AiJob.status.in_(DB.JOB_ACTIVE))).all()
        for j in rows: s.delete(j)
    return jsonify({"ok": True, "removed": len(rows)})
