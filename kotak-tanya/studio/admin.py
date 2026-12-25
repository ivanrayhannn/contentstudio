"""Panel admin — manajemen pengguna (hanya user dengan is_admin).

API (semua di bawah /api/admin, wajib admin):
  GET  /users                      daftar user + jumlah proyek/video/publikasi, sesi aktif, login terakhir
  POST /users {email,name,password,is_admin}        buat akun (tanpa lewat pendaftaran)
  PATCH /users/<id> {name?,is_admin?,is_active?,password?}   ubah / reset password / nonaktifkan
  DELETE /users/<id>               hapus akun beserta proyek, workspace, sesi, kunci; tidak boleh diri sendiri / admin terakhir
  DELETE /users/<id>/sessions      paksa keluar dari semua perangkat
  GET/PUT /settings                {open_signup}
"""
import time
from flask import Blueprint, g, jsonify, request, abort
from sqlalchemy import select, func
from werkzeug.security import generate_password_hash
import db as DB
from auth import admin_required, open_signup, set_setting, _valid_email
from workspace import remove as remove_ws

bp = Blueprint("admin", __name__, url_prefix="/api/admin")

def _counts(s, uid):
    pr = s.scalar(select(func.count()).select_from(DB.Project).where(DB.Project.user_id == uid))
    vid = s.scalar(select(func.count()).select_from(DB.Video).join(DB.Project, DB.Video.project_id == DB.Project.id).where(DB.Project.user_id == uid))
    pub = s.scalar(select(func.count()).select_from(DB.Publication).where(DB.Publication.user_id == uid, DB.Publication.status == "done"))
    ses = s.scalar(select(func.count()).select_from(DB.LoginSession).where(DB.LoginSession.user_id == uid, DB.LoginSession.expires_at > time.time()))
    jobs = s.scalar(select(func.count()).select_from(DB.AiJob).where(DB.AiJob.user_id == uid, DB.AiJob.status.in_(("queued", "running"))))
    return {"projects": pr, "videos": vid, "published": pub, "sessions": ses, "active_jobs": jobs, "youtube": bool(s.get(DB.YoutubeAccount, uid))}

def _user_row(s, u): return {**u.public(), **_counts(s, u.id)}

def _last_admin(s, uid):
    """True bila uid adalah satu-satunya admin aktif."""
    others = s.scalar(select(func.count()).select_from(DB.User).where(DB.User.is_admin == True, DB.User.is_active == True, DB.User.id != uid))  # noqa: E712
    return others == 0

@bp.get("/users")
@admin_required
def users_list():
    with DB.session() as s:
        rows = [_user_row(s, u) for u in s.scalars(select(DB.User).order_by(DB.User.created_at))]
    return jsonify({"ok": True, "users": rows, "me": g.user.id})

@bp.post("/users")
@admin_required
def users_create():
    j = request.get_json(force=True); email = (j.get("email") or "").strip().lower(); pw = j.get("password") or ""; name = (j.get("name") or "").strip()[:80]
    if not _valid_email(email): return jsonify({"ok": False, "error": "email tidak valid"}), 400
    if len(pw) < 8: return jsonify({"ok": False, "error": "password minimal 8 karakter"}), 400
    with DB.session() as s:
        if s.scalar(select(DB.User).where(DB.User.email == email)): return jsonify({"ok": False, "error": "email sudah terdaftar"}), 409
        u = DB.User(email=email, name=name or email.split("@")[0], password_hash=generate_password_hash(pw), is_admin=bool(j.get("is_admin"))); s.add(u); s.flush()
        return jsonify({"ok": True, "user": _user_row(s, u)})

@bp.patch("/users/<uid>")
@admin_required
def users_patch(uid):
    j = request.get_json(force=True)
    with DB.session() as s:
        u = s.get(DB.User, uid)
        if not u: abort(404)
        if "name" in j: u.name = (j["name"] or "").strip()[:80] or u.name
        if "password" in j and j["password"]:
            if len(j["password"]) < 8: return jsonify({"ok": False, "error": "password minimal 8 karakter"}), 400
            u.password_hash = generate_password_hash(j["password"]); s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.user_id == uid, DB.LoginSession.id != getattr(g, "session_id", None)))
        if "is_admin" in j:
            if not j["is_admin"] and _last_admin(s, uid): return jsonify({"ok": False, "error": "tidak bisa mencabut admin terakhir"}), 400
            u.is_admin = bool(j["is_admin"])
        if "is_active" in j:
            if not j["is_active"]:
                if uid == g.user.id: return jsonify({"ok": False, "error": "tidak bisa menonaktifkan diri sendiri"}), 400
                if _last_admin(s, uid) and u.is_admin: return jsonify({"ok": False, "error": "tidak bisa menonaktifkan admin terakhir"}), 400
                s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.user_id == uid))
            u.is_active = bool(j["is_active"])
        return jsonify({"ok": True, "user": _user_row(s, u)})

@bp.delete("/users/<uid>/sessions")
@admin_required
def users_logout_all(uid):
    with DB.session() as s:
        if not s.get(DB.User, uid): abort(404)
        n = s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.user_id == uid)).rowcount
    return jsonify({"ok": True, "removed": n})

@bp.delete("/users/<uid>")
@admin_required
def users_delete(uid):
    if uid == g.user.id: return jsonify({"ok": False, "error": "tidak bisa menghapus akun sendiri"}), 400
    with DB.session() as s:
        u = s.get(DB.User, uid)
        if not u: abort(404)
        if u.is_admin and _last_admin(s, uid): return jsonify({"ok": False, "error": "tidak bisa menghapus admin terakhir"}), 400
        if s.scalar(select(func.count()).select_from(DB.AiJob).where(DB.AiJob.user_id == uid, DB.AiJob.status.in_(("queued", "running")))): return jsonify({"ok": False, "error": "masih ada job berjalan milik user ini; tunggu selesai"}), 409
        wsdirs = [DB.DATA / p.workspace for p in s.scalars(select(DB.Project).where(DB.Project.user_id == uid)) if p.workspace]
        for p in s.scalars(select(DB.Project).where(DB.Project.user_id == uid)): s.delete(p)
        s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.user_id == uid))
        s.execute(DB.UserSecret.__table__.delete().where(DB.UserSecret.user_id == uid))
        ya = s.get(DB.YoutubeAccount, uid)
        if ya: s.delete(ya)
        s.delete(u)
    for d in wsdirs:
        if d.exists() and d.resolve().is_relative_to(DB.DATA.resolve()): remove_ws(d)
    return jsonify({"ok": True, "removed_projects": len(wsdirs)})

@bp.get("/settings")
@admin_required
def settings_get(): return jsonify({"ok": True, "open_signup": open_signup()})

@bp.put("/settings")
@admin_required
def settings_put():
    j = request.get_json(force=True)
    if "open_signup" in j: set_setting("open_signup", "1" if j["open_signup"] else "0")
    return jsonify({"ok": True, "open_signup": open_signup()})
