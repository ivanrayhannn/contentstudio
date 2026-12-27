"""KOTAK TANYA Studio — satu aplikasi: ide cerita → storyline → storyboard → generate video → edit (suara & subtitle) → publish YouTube.
Jalankan:  studio/.venv/bin/python studio/app.py   →  http://127.0.0.1:5173

Modul: db.py (SQLite), auth.py (login & sesi), story.py (proyek, storyline, storyboard), generate.py (video dari storyboard /
unggahan), editor.py (suara, subtitle, render, mix, impor/ekspor episode), publish.py (YouTube), claude_run.py (video lewat routine Claude Code), jobs.py (antrean latar),
workspace.py (folder per proyek, memakai lib/ render.js / mix.js dari proyek kotak-tanya).
"""
import os
from pathlib import Path
from urllib.parse import quote
from flask import Flask, jsonify, redirect, request, send_from_directory, abort, Response

import db as DB, jobs as JOBS, tts
import auth, story, editor, generate, publish, admin, claude_run, jobs_api  # noqa: F401  (generate menambah route ke editor.bp)
from auth import current_user, page_login_required
from workspace import STUDIO, KT

app = Flask(__name__, static_folder=str(STUDIO / "static"), static_url_path="/static")
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024 * 1024
app.register_blueprint(auth.bp); app.register_blueprint(story.bp); app.register_blueprint(editor.bp); app.register_blueprint(editor.files_bp); app.register_blueprint(publish.bp); app.register_blueprint(admin.bp); app.register_blueprint(claude_run.bp); app.register_blueprint(jobs_api.bp)

if os.environ.get("STUDIO_TRUST_PROXY") == "1":   # di belakang Caddy/nginx: alamat klien & https dari X-Forwarded-*
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

def page(name, **vars):
    html = (STUDIO / "static" / name).read_text()
    for k, v in vars.items(): html = html.replace("__" + k + "__", v)
    return Response(html, mimetype="text/html")

@app.get("/login")
def login_page():
    if current_user(): return redirect("/")
    return page("login.html")

@app.get("/")
@page_login_required
def home(): return page("home.html")

@app.get("/p/<pid>")
@page_login_required
def project_page(pid): editor.load_project(pid); return page("project.html", PID=pid)

@app.get("/p/<pid>/edit")
@page_login_required
def editor_page(pid): editor.load_project(pid); return page("index.html", PID=pid)

@app.get("/jobs")
@page_login_required
def jobs_page(): return page("jobs.html")

@app.get("/admin")
@page_login_required
def admin_page():
    if not current_user().is_admin: abort(403)
    return page("admin.html")

@app.get("/lib/<path:p>")
def lib(p): return send_from_directory(KT / "lib", p)

@app.get("/node_modules/three/build/<path:p>")
def three(p): return send_from_directory(KT / "node_modules" / "three" / "build", p)

@app.get("/assets/<path:p>")
def assets(p): return send_from_directory(KT / "assets", p)

@app.get("/api/health")
def health():
    """Dicek skrip VPS: aplikasi hidup, dan `busy` = ada job (render/unggah) yang tidak boleh terputus restart."""
    with DB.session() as s: busy = s.query(DB.AiJob.id).filter(DB.AiJob.status.in_(DB.JOB_ACTIVE), DB.AiJob.job_type != "claude").first() is not None
    return jsonify({"ok": True, "busy": busy, "ai": __import__("ai").describe()["engine"], "youtube": publish.configured()})

@app.errorhandler(tts.TTSError)
def _tts_err(e): return jsonify({"ok": False, "error": str(e)}), 400

@app.errorhandler(404)
def _404(e):
    if request.path.startswith("/api/"): return jsonify({"ok": False, "error": getattr(e, "description", "tidak ditemukan")}), 404
    return e

@app.errorhandler(400)
def _400(e): return jsonify({"ok": False, "error": getattr(e, "description", "permintaan salah")}), 400

@app.errorhandler(403)
def _403(e):
    if request.path.startswith("/api/"): return jsonify({"ok": False, "error": getattr(e, "description", "tidak diizinkan")}), 403
    return Response("<h2>403</h2><p>Halaman ini hanya untuk admin. <a href='/'>Kembali</a></p>", status=403, mimetype="text/html")

@app.errorhandler(401)
def _401(e):
    if request.path.startswith("/api/"): return jsonify({"ok": False, "error": "belum login", "login": True}), 401
    return redirect("/login?next=" + quote(request.path, safe="/"))

DB.init_db()
JOBS.start_workers()
publish.start_scheduler()
claude_run.start_watcher()

if __name__ == "__main__":
    app.run(host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 5173)), debug=False, threaded=True)
