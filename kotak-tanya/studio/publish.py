"""Publish ke YouTube — OAuth per user, unggah resumable, jadwal tayang.

Konfigurasi server (env): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (OAuth client "Web application" di Google Cloud dengan
YouTube Data API v3 aktif), STUDIO_PUBLIC_URL (mis. https://studio.contoh.id; redirect URI = <URL>/api/youtube/callback).
STUDIO_YOUTUBE=fake → pengunggah tiruan (untuk uji/demo tanpa akun Google).
Token refresh disimpan di tabel youtube_accounts milik user; tidak pernah dikirim ke klien.

API: GET /api/youtube/status · GET /api/youtube/connect (→ URL Google) · GET /api/youtube/callback · POST /api/youtube/disconnect
     POST /api/p/<pid>/publish {version_id, title, description, tags[], privacy, publish_at?, made_for_kids?}
     GET  /api/p/<pid>/publications · POST /api/p/<pid>/publications/<id>/retry · DELETE /api/p/<pid>/publications/<id>
"""
import json, os, secrets, threading, time
from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request, redirect, abort
from sqlalchemy import select, desc
import db as DB, jobs as JOBS, videos as VID
from auth import current_user, login_required

bp = Blueprint("publish", __name__)
SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"]
TOKEN_URI = "https://oauth2.googleapis.com/token"
UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos"
API_URL = "https://www.googleapis.com/youtube/v3"
CHUNK = 8 * 1024 * 1024
_states = {}  # state → (user_id, expiry)

def fake(): return os.environ.get("STUDIO_YOUTUBE", "").lower() == "fake"
def configured(): return fake() or bool(os.environ.get("GOOGLE_CLIENT_ID") and os.environ.get("GOOGLE_CLIENT_SECRET"))
def public_url(): return (os.environ.get("STUDIO_PUBLIC_URL") or request.url_root.rstrip("/")).rstrip("/")

def _client_config(): return {"web": {"client_id": os.environ["GOOGLE_CLIENT_ID"], "client_secret": os.environ["GOOGLE_CLIENT_SECRET"], "auth_uri": "https://accounts.google.com/o/oauth2/auth", "token_uri": TOKEN_URI}}

def _flow(redirect_uri):
    from google_auth_oauthlib.flow import Flow
    return Flow.from_client_config(_client_config(), scopes=SCOPES, redirect_uri=redirect_uri)

def _account(user_id):
    with DB.session() as s:
        a = s.get(DB.YoutubeAccount, user_id); return a.to_dict() if a else None

def _access_token(user_id):
    """Token akses segar (refresh bila kedaluwarsa)."""
    if fake(): return "fake-token"
    acc = _account(user_id)
    if not acc: raise JOBS.JobError("akun YouTube belum dihubungkan")
    if acc["access_token"] and acc["token_expiry"] - 120 > time.time(): return acc["access_token"]
    from google.oauth2.credentials import Credentials
    from google.auth.transport.requests import Request
    creds = Credentials(acc["access_token"] or None, refresh_token=acc["refresh_token"], token_uri=TOKEN_URI, client_id=os.environ["GOOGLE_CLIENT_ID"], client_secret=os.environ["GOOGLE_CLIENT_SECRET"], scopes=SCOPES)
    try: creds.refresh(Request())
    except Exception as e: raise JOBS.JobError(f"gagal menyegarkan token Google: {e}. Hubungkan ulang akun YouTube.")
    with DB.session() as s:
        a = s.get(DB.YoutubeAccount, user_id); a.access_token = creds.token; a.token_expiry = creds.expiry.replace(tzinfo=timezone.utc).timestamp() if creds.expiry else time.time() + 3000
    return creds.token

def _channel(token):
    import requests
    r = requests.get(f"{API_URL}/channels", params={"part": "snippet", "mine": "true"}, headers={"Authorization": f"Bearer {token}"}, timeout=20)
    if r.status_code != 200: return {}
    items = r.json().get("items") or []
    return {"id": items[0]["id"], "title": items[0]["snippet"]["title"]} if items else {}

# ---------- koneksi akun ----------
@bp.get("/api/youtube/status")
@login_required
def yt_status():
    acc = _account(g.user.id)
    return jsonify({"ok": True, "configured": configured(), "fake": fake(), "account": ({"channel_id": acc["channel_id"], "channel_title": acc["channel_title"], "connected_at": acc["connected_at"]} if acc else None),
                    "note": "" if configured() else "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET belum diatur di server"})

@bp.get("/api/youtube/connect")
@login_required
def yt_connect():
    if fake():
        with DB.session() as s: s.merge(DB.YoutubeAccount(user_id=g.user.id, channel_id="UC_fake", channel_title="Kanal Uji (tiruan)", refresh_token="fake", scopes=" ".join(SCOPES)))
        return jsonify({"ok": True, "url": None, "connected": True})
    if not configured(): return jsonify({"ok": False, "error": "YouTube belum dikonfigurasi di server (GOOGLE_CLIENT_ID/SECRET)"}), 400
    state = secrets.token_urlsafe(24); _states[state] = (g.user.id, time.time() + 600)
    url, _ = _flow(public_url() + "/api/youtube/callback").authorization_url(access_type="offline", prompt="consent", include_granted_scopes="true", state=state)
    return jsonify({"ok": True, "url": url})

@bp.get("/api/youtube/callback")
def yt_callback():
    st = _states.pop(request.args.get("state", ""), None)
    if not st or st[1] < time.time(): return "Sesi OAuth kedaluwarsa. Ulangi dari halaman Publish.", 400
    u = current_user()   # yang menyetujui di Google harus user yang memulai; tanpa ini tautan OAuth orang lain bisa mencuri akses kanal
    if not u or u.id != st[0]: return "Akun studio berbeda dari yang memulai koneksi YouTube. Masuk lalu ulangi dari halaman Publish.", 403
    if request.args.get("error"): return redirect("/?youtube=denied")
    flow = _flow(public_url() + "/api/youtube/callback")
    try: flow.fetch_token(code=request.args.get("code"))
    except Exception as e: return f"Gagal menukar kode OAuth: {e}", 400
    c = flow.credentials; ch = _channel(c.token)
    with DB.session() as s:
        old = s.get(DB.YoutubeAccount, st[0]); refresh = c.refresh_token or (old.refresh_token if old else "")
        if not refresh: return "Google tidak memberi refresh token. Cabut akses aplikasi di akun Google lalu hubungkan lagi.", 400
        s.merge(DB.YoutubeAccount(user_id=st[0], channel_id=ch.get("id", ""), channel_title=ch.get("title", ""), refresh_token=refresh, access_token=c.token,
                                  token_expiry=c.expiry.replace(tzinfo=timezone.utc).timestamp() if c.expiry else 0, scopes=" ".join(c.scopes or SCOPES), connected_at=DB.now()))
    return redirect("/?youtube=connected")

@bp.post("/api/youtube/disconnect")
@login_required
def yt_disconnect():
    with DB.session() as s:
        a = s.get(DB.YoutubeAccount, g.user.id)
        if a: s.delete(a)
    return jsonify({"ok": True})

# ---------- unggah ----------
def upload_video(token, path, meta, ctx):
    """Resumable upload → id video YouTube."""
    import requests
    path = __import__("pathlib").Path(path); size = path.stat().st_size
    h = {"Authorization": f"Bearer {token}", "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)}
    r = requests.post(UPLOAD_URL, params={"uploadType": "resumable", "part": "snippet,status"}, headers=h, data=json.dumps(meta), timeout=30)
    if r.status_code != 200: raise JOBS.JobError(f"YouTube menolak memulai unggahan ({r.status_code}): {r.text[:300]}")
    loc = r.headers["Location"]; sent = 0; ctx.log(f"unggah {size / 1e6:.1f} MB …")
    with open(path, "rb") as f:
        while sent < size:
            chunk = f.read(CHUNK); end = sent + len(chunk) - 1
            rr = requests.put(loc, headers={"Authorization": f"Bearer {token}", "Content-Length": str(len(chunk)), "Content-Range": f"bytes {sent}-{end}/{size}"}, data=chunk, timeout=300)
            if rr.status_code in (200, 201): return rr.json()["id"]
            if rr.status_code != 308: raise JOBS.JobError(f"unggahan terputus ({rr.status_code}): {rr.text[:300]}")
            sent = end + 1; ctx.progress(10 + 85 * sent / size)
    raise JOBS.JobError("unggahan selesai tanpa jawaban id video")

def _pub_failed(pub_id, why):
    with DB.session() as s:
        p = s.get(DB.Publication, pub_id)
        if p and p.status in ("queued", "uploading"): p.status = "failed"; p.error = why; p.updated_at = DB.now()

def publish_job(pub_id, user_id):
    def run(ctx):
        with DB.session() as s:
            p = s.get(DB.Publication, pub_id); p.status = "uploading"; p.job_id = ctx.id; p.updated_at = DB.now(); d = p.to_dict()
            vv = s.get(DB.VideoVersion, p.version_id) if p.version_id else None; path = VID.abs_path(vv.path) if vv else None
        if not path or not path.exists(): raise JOBS.JobError("berkas video tidak ada lagi")
        meta = {"snippet": {"title": d["title"][:100], "description": d["description"][:5000], "tags": d["tags"][:30], "categoryId": "22"},
                "status": {"privacyStatus": d["privacy"], "selfDeclaredMadeForKids": bool(json.loads(d.get("tags_json", "[]") and "[]") or False)}}
        with DB.session() as s: meta["status"]["selfDeclaredMadeForKids"] = bool(DB.jload(s.get(DB.Project, d["project_id"]).settings_json).get("made_for_kids"))
        if d.get("publish_at"): meta["status"]["privacyStatus"] = "private"; meta["status"]["publishAt"] = d["publish_at"]
        ctx.log(f"judul: {meta['snippet']['title']} · privasi: {meta['status']['privacyStatus']}" + (f" · tayang {d['publish_at']}" if d.get("publish_at") else ""))
        token = _access_token(user_id); ctx.progress(10)
        if fake():
            time.sleep(1.0); vid_id = "fake" + secrets.token_hex(4); ctx.log("(mode tiruan: tidak ada unggahan sungguhan)")
        else: vid_id = upload_video(token, path, meta, ctx)
        url = f"https://youtu.be/{vid_id}"
        with DB.session() as s:
            p = s.get(DB.Publication, pub_id); p.status = "scheduled" if d.get("publish_at") else "done"; p.remote_id = vid_id; p.url = url; p.updated_at = DB.now()
            pr = s.get(DB.Project, d["project_id"]); pr.stage = "publish"; pr.status = "completed"; pr.updated_at = DB.now()
        ctx.log(f"→ {url}"); return {"url": url, "id": vid_id}
    return run

@bp.post("/api/p/<pid>/publish")
@login_required
def publish_create(pid):
    j = request.get_json(force=True)
    with DB.session() as s:
        pr = s.get(DB.Project, pid)
        if not pr or pr.user_id != g.user.id: abort(404)
        vv = s.get(DB.VideoVersion, j.get("version_id", ""))
        if not vv or s.get(DB.Video, vv.video_id).project_id != pid: return jsonify({"ok": False, "error": "pilih versi video"}), 400
        if not _account(g.user.id): return jsonify({"ok": False, "error": "hubungkan akun YouTube dulu"}), 400
        title = (j.get("title") or pr.title).strip()[:100]; privacy = j.get("privacy") if j.get("privacy") in ("public", "unlisted", "private") else "private"
        publish_at = (j.get("publish_at") or "").strip() or None
        if publish_at:
            try: dt = datetime.fromisoformat(publish_at.replace("Z", "+00:00"))
            except ValueError: return jsonify({"ok": False, "error": "format jadwal salah"}), 400
            if dt.tzinfo is None: dt = dt.replace(tzinfo=timezone.utc)
            if dt.timestamp() < time.time() + 60: return jsonify({"ok": False, "error": "jadwal harus di masa depan"}), 400
            publish_at = dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        tags = [t.strip()[:30] for t in (j.get("tags") or []) if t and t.strip()][:30]
        if "made_for_kids" in j: pr.settings_json = DB.jdump({**DB.jload(pr.settings_json), "made_for_kids": bool(j["made_for_kids"])})
        pub = DB.Publication(project_id=pid, user_id=g.user.id, version_id=vv.id, title=title, description=(j.get("description") or "")[:5000], tags_json=DB.jdump(tags), privacy=privacy, publish_at=publish_at)
        s.add(pub); s.flush(); pub_id = pub.id
    jid = JOBS.enqueue(g.user.id, pid, "publish", f"unggah ke YouTube: {title}", publish_job(pub_id, g.user.id), lane="io", on_abort=lambda why: _pub_failed(pub_id, why))
    with DB.session() as s: s.get(DB.Publication, pub_id).job_id = jid
    return jsonify({"ok": True, "publication_id": pub_id, "job": jid})

@bp.get("/api/p/<pid>/publications")
@login_required
def publications(pid):
    with DB.session() as s:
        pr = s.get(DB.Project, pid)
        if not pr or pr.user_id != g.user.id: abort(404)
        return jsonify([x.to_dict() for x in s.scalars(select(DB.Publication).where(DB.Publication.project_id == pid).order_by(desc(DB.Publication.created_at)))])

@bp.post("/api/p/<pid>/publications/<pub_id>/retry")
@login_required
def publication_retry(pid, pub_id):
    with DB.session() as s:
        p = s.get(DB.Publication, pub_id)
        if not p or p.project_id != pid or p.user_id != g.user.id: abort(404)
        if p.status not in ("failed", "queued"): return jsonify({"ok": False, "error": "hanya publikasi gagal yang bisa diulang"}), 400
        p.status = "queued"; p.error = None; title = p.title
    jid = JOBS.enqueue(g.user.id, pid, "publish", f"unggah ulang ke YouTube: {title}", publish_job(pub_id, g.user.id), lane="io", on_abort=lambda why: _pub_failed(pub_id, why))
    with DB.session() as s: s.get(DB.Publication, pub_id).job_id = jid
    return jsonify({"ok": True, "job": jid})

@bp.delete("/api/p/<pid>/publications/<pub_id>")
@login_required
def publication_delete(pid, pub_id):
    with DB.session() as s:
        p = s.get(DB.Publication, pub_id)
        if not p or p.project_id != pid or p.user_id != g.user.id: abort(404)
        if p.status == "uploading": return jsonify({"ok": False, "error": "sedang diunggah"}), 400
        s.delete(p)
    return jsonify({"ok": True})

# ---------- penjaga: publikasi yang gagal terjadwal / job hilang saat restart ----------
def _scheduler():
    while True:
        time.sleep(60)
        try:
            with DB.session() as s:
                for p in s.query(DB.Publication).filter(DB.Publication.status == "uploading"):
                    j = s.get(DB.AiJob, p.job_id) if p.job_id else None
                    if not j or j.status in ("failed", "canceled"): p.status = "failed"; p.error = (j.error if j else None) or "job terputus"; p.updated_at = DB.now()
        except Exception:
            pass

def start_scheduler(): threading.Thread(target=_scheduler, daemon=True).start()

# sinkronkan status job → publikasi (dipanggil worker lewat hook sederhana: cek saat status diminta)
@bp.get("/api/p/<pid>/publications/<pub_id>")
@login_required
def publication_get(pid, pub_id):
    with DB.session() as s:
        p = s.get(DB.Publication, pub_id)
        if not p or p.project_id != pid or p.user_id != g.user.id: abort(404)
        j = s.get(DB.AiJob, p.job_id) if p.job_id else None
        if j and j.status in ("failed", "canceled") and p.status in ("queued", "uploading"): p.status = "failed"; p.error = j.error; p.updated_at = DB.now()
        d = p.to_dict(); d["job"] = j.to_dict(exclude=("log",)) if j else None; return jsonify(d)
