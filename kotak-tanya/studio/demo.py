"""Seeding akun + proyek contoh (untuk uji UI, demo statis, dan `--demo` saat pertama kali menjalankan studio).

seed(email, password, title, src_root=KT, ep='ep01', renders=True) → {user_id, sid, pid, ws}
  - membuat user (bila belum ada) + sesi login, proyek dengan workspace-nya,
  - menyalin episode `ep` dari proyek kotak-tanya (timeline, scene, index) + VO yang dipakainya + envelopes,
  - menautkan render yang sudah ada (ep01_silent.mp4 dsb) supaya editor langsung punya pratinjau,
  - mencatat episode itu di tabel videos sebagai sumber `import`.
"""
import json, os, secrets, shutil, time
from sqlalchemy import select, func
from pathlib import Path
import db as DB, videos as VID
from workspace import KT, Workspace, provision

def _user(s, email, password, name):
    from werkzeug.security import generate_password_hash as hash_password
    u = s.scalar(select(DB.User).where(DB.User.email == email))
    if not u:
        u = DB.User(email=email, name=name, password_hash=hash_password(password), is_admin=s.scalar(select(func.count()).select_from(DB.User)) == 0); s.add(u); s.flush()
    return u

def import_episode(ws: Workspace, src_root: Path, ep: str, renders=True, link=True):
    src = Path(src_root); d = ws.ep_dir(ep)
    if d.exists(): shutil.rmtree(d)
    shutil.copytree(src / ep, d, ignore=shutil.ignore_patterns("backups", "*.mp4", "mix.m4a", "*.webm"))
    tl = json.loads((d / "timeline.json").read_text()); env_src = src / "audio" / "envelopes.json"
    env = json.loads(env_src.read_text()) if env_src.exists() else {}
    env_dst = ws.audio / "envelopes.json"; cur = json.loads(env_dst.read_text()) if env_dst.exists() else {}
    for v in tl.get("vo", []):
        f = src / "audio" / "vo" / f"{v['id']}.wav"
        if f.exists(): shutil.copy(f, ws.vo_dir / f.name)
        if v["id"] in env: cur[v["id"]] = env[v["id"]]
    env_dst.write_text(json.dumps(cur))
    for m in tl.get("music", []):
        f = src / "audio" / f"{m['id']}.wav"
        if f.exists() and not (ws.audio / f.name).exists(): shutil.copy(f, ws.audio / f.name)
    if renders:
        for f in (src / ep).glob(f"{ep}_*.mp4"):
            if link: (d / f.name).symlink_to(f.resolve())
            else: shutil.copy2(f, d / f.name)
        if (src / ep / "mix.m4a").exists(): shutil.copy(src / ep / "mix.m4a", d / "mix.m4a")
    return tl

def seed(email="demo@kotaktanya.local", password="demo12345", title="Kenapa Es Krim Meleleh?", *, src_root=KT, ep="ep01", renders=True, name="Demo"):
    DB.init_db()
    with DB.session() as s:
        u = _user(s, email, password, name)
        sid = secrets.token_urlsafe(32); s.add(DB.LoginSession(id=sid, user_id=u.id, expires_at=time.time() + 30 * 86400, user_agent="seed"))
        p = s.scalar(select(DB.Project).where(DB.Project.user_id == u.id, DB.Project.title == title))
        if not p:
            p = DB.Project(user_id=u.id, title=title, idea="Es krim Kwek lenyap dari mangkuk di siang bolong. Bima curiga ada pencuri (atau hantu?), Luna mengajak membuktikan lewat percobaan dua kotak: satu di bawah matahari, satu di bawah atap.",
                           platform="youtube", target_duration=30, tone="Kocak", stage="edit", status="in_progress"); s.add(p); s.flush(); p.workspace = f"ws/{p.id}"
        uid, pid, wsrel = u.id, p.id, p.workspace
    ws = provision(DB.DATA / wsrel)
    tl = import_episode(ws, src_root, ep, renders)
    vid = VID.get_or_create(pid, source="import", ep=ep, title=tl.get("title") or ep); VID.sync_episode_renders(pid, ep, ws.root)
    return {"user_id": uid, "sid": sid, "pid": pid, "ws": str(ws.root), "email": email, "password": password}

if __name__ == "__main__":
    import sys
    r = seed(); print(json.dumps(r))
