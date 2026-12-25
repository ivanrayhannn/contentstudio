"""Perintah pemeliharaan di server (tanpa menjalankan aplikasinya). Pakai KT_DATA yang sama dengan app.py.

  python studio/manage.py admin --email a@b.id [--name Nama]
      Buat akun admin (atau reset password & pulihkan akun yang sudah ada), lalu tutup pendaftaran.
      Password diketik di terminal, atau dibaca dari stdin bila bukan terminal.
  python studio/manage.py import-episodes --email a@b.id [--voices berkas.json]
      Salin episode epNN/ di folder kotak-tanya ke proyek "Episode studio lama" milik akun itu (sekali saja).
"""
import argparse, getpass, json, sys
from sqlalchemy import select
from werkzeug.security import generate_password_hash
import db as DB

IMPORT_TITLE = "Episode studio lama"

def _password():
    if not sys.stdin.isatty(): return sys.stdin.readline().rstrip("\n")
    pw = getpass.getpass("Password admin (minimal 8 karakter): ")
    if pw != getpass.getpass("Ulangi password: "): sys.exit("Password tidak sama")
    return pw

def cmd_admin(a):
    from auth import _valid_email, set_setting
    email = a.email.strip().lower()
    if not _valid_email(email): sys.exit("Email tidak valid")
    pw = _password()
    if len(pw) < 8: sys.exit("Password minimal 8 karakter")
    with DB.session() as s:
        u = s.scalar(select(DB.User).where(DB.User.email == email)); new = u is None
        if new: u = DB.User(email=email, name=a.name or email.split("@")[0], password_hash=""); s.add(u); s.flush()
        u.password_hash = generate_password_hash(pw); u.is_admin = True; u.is_active = True
        s.execute(DB.LoginSession.__table__.delete().where(DB.LoginSession.user_id == u.id))
    set_setting("open_signup", "0")
    print(f"Admin {'dibuat' if new else 'dipulihkan'}: {email}. Pendaftaran ditutup (bisa dibuka lagi di /admin).")

def cmd_import(a):
    import demo, videos as VID
    from workspace import KT, Workspace, provision
    eps = Workspace(KT).episodes()
    if not eps: print("Tidak ada episode untuk diimpor."); return
    with DB.session() as s:
        u = s.scalar(select(DB.User).where(DB.User.email == a.email.strip().lower()))
        if not u: sys.exit("Akun belum ada; jalankan perintah admin dulu")
        if s.scalar(select(DB.Project).where(DB.Project.user_id == u.id, DB.Project.title == IMPORT_TITLE)): print("Episode lama sudah pernah diimpor."); return
        p = DB.Project(user_id=u.id, title=IMPORT_TITLE, idea="Episode dari studio sebelum ada akun.", platform="youtube", target_duration=30, tone="Santai", stage="edit", status="in_progress")
        s.add(p); s.flush(); p.workspace = f"ws/{p.id}"; pid, wsrel = p.id, p.workspace
    w = provision(DB.DATA / wsrel)
    if a.voices: w.voices_file.write_text(json.dumps({**json.loads(w.voices_file.read_text()), **json.loads(open(a.voices).read())}, ensure_ascii=False, indent=2))
    for ep in eps:
        tl = demo.import_episode(w, KT, ep, link=False)   # disalin: suntingan baru tidak menyentuh folder git
        VID.get_or_create(pid, source="import", ep=ep, title=tl.get("title") or ep); VID.sync_episode_renders(pid, ep, w.root)
    print(f"{len(eps)} episode diimpor ke proyek \"{IMPORT_TITLE}\": {', '.join(eps)}")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sub = ap.add_subparsers(dest="cmd", required=True)
    x = sub.add_parser("admin"); x.add_argument("--email", required=True); x.add_argument("--name", default=""); x.set_defaults(fn=cmd_admin)
    x = sub.add_parser("import-episodes"); x.add_argument("--email", required=True); x.add_argument("--voices"); x.set_defaults(fn=cmd_import)
    a = ap.parse_args(); DB.init_db(); a.fn(a)
