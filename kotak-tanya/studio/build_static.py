#!/usr/bin/env python3
"""Bangun salinan statis Video Studio (mis. untuk GitHub Pages).

Hasilnya folder `site/` yang bisa dilayani server berkas apa pun: UI studio lengkap + data episode yang ada
(timeline, analisis gelombang, media hasil render, VO, SFX, pustaka) dalam berkas JSON/statis, tanpa Flask.
Di browser, `static/net.js` membaca GET /api/... dari berkas `.json`; aksi tulis (TTS, simpan, render, impor)
ditolak dengan pesan yang jelas. Semua jalur relatif, jadi aman di sub-jalur seperti /contentstudio/.

Pakai:  studio/.venv/bin/python studio/build_static.py [--out site] [--no-renders]
"""
import argparse, os, shutil, sys, re, json
from pathlib import Path

STUDIO = Path(__file__).resolve().parent
sys.path.insert(0, str(STUDIO))
ap = argparse.ArgumentParser(); ap.add_argument("--out", default=str(STUDIO.parent / "site")); ap.add_argument("--no-renders", action="store_true"); ap.add_argument("--root", default=None)
args = ap.parse_args()
if args.root: os.environ["KT_ROOT"] = args.root
os.environ.setdefault("KT_UPLOADS", str(STUDIO / "uploads"))
import app as A  # noqa: E402  (memakai route Flask lewat test_client → data persis seperti server)

ROOT = A.ROOT; OUT = Path(args.out).resolve()
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir(parents=True)
c = A.app.test_client()

def get(path, dest, must=True):
    r = c.get(path)
    if r.status_code != 200:
        if must: raise SystemExit(f"{path} → {r.status_code}")
        return False
    d = OUT / dest; d.parent.mkdir(parents=True, exist_ok=True); d.write_bytes(r.data); return True

def cp(src, dest):
    d = OUT / dest; d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(src, d)

# --- UI ---
html = (STUDIO / "static" / "index.html").read_text()
html = html.replace('href="/static/', 'href="./static/').replace('src="/static/', 'src="./static/').replace("url('/assets/", "url('./assets/")
html = html.replace('<script type="module" src="./static/app.js">', '<script>window.STUDIO_STATIC = { base: "." };</script>\n<script type="module" src="./static/app.js">')
assert 'STUDIO_STATIC' in html and '"/static/' not in html
(OUT / "index.html").write_text(html)
for f in (STUDIO / "static").iterdir():
    if f.suffix in (".js", ".css"): cp(f, f"static/{f.name}")
for f in (ROOT / "lib").glob("*.js"):
    (OUT / "lib").mkdir(exist_ok=True)
    (OUT / "lib" / f.name).write_text(f.read_text().replace("'/node_modules/three/build/three.module.js'", "'../vendor/three.module.js'"))
cp(ROOT / "node_modules" / "three" / "build" / "three.module.js", "vendor/three.module.js")
for f in (ROOT / "assets" / "fonts").glob("*"): cp(f, f"assets/fonts/{f.name}")
(OUT / ".nojekyll").write_text("")

# --- data API (GET saja) ---
get("/api/episodes", "api/episodes.json"); get("/api/tts/providers?voices=0", "api/tts/providers.json"); get("/api/episodes/next-free", "api/episodes/next-free.json")
get("/api/voices", "api/voices.json")
sfx_used = set(); n_vo = 0
for ep in A.episodes():
    get(f"/api/ep/{ep}", f"api/ep/{ep}.json"); get(f"/api/ep/{ep}/srt", f"api/ep/{ep}/srt")
    get(f"/api/ep/{ep}/script.txt", f"api/ep/{ep}/script.txt"); get(f"/api/ep/{ep}/script.csv", f"api/ep/{ep}/script.csv")
    get(f"/api/episodes/{ep}/export", f"api/episodes/{ep}/export")  # paket zip bisa diunduh dari situs
    d = json.loads((OUT / f"api/ep/{ep}.json").read_text())
    for v in d["timeline"]["vo"]:
        p = A.vo_path(v["id"])
        if p.exists(): cp(p, f"vo/{p.name}"); get(f"/api/vo/{v['id']}/analysis", f"api/vo/{v['id']}/analysis.json"); n_vo += 1
    sfx_used |= {s["id"] for s in d["timeline"].get("sfx", [])}
    for k, url in list(d["media"].items()):  # video silent (tanpa suara) tidak berguna di demo → dilewati
        if url and not args.no_renders and k != "silent": cp(ROOT / url.removeprefix("/media/"), url.removeprefix("/"))
        else: d["media"][k] = None
    d["info"]["has"] = {k: bool(v) for k, v in d["media"].items()}
    (OUT / f"api/ep/{ep}.json").write_text(json.dumps(d, ensure_ascii=False))
eps = json.loads((OUT / "api/episodes.json").read_text())
for e in eps: e["has"] = json.loads((OUT / f"api/ep/{e['id']}.json").read_text())["info"]["has"]
(OUT / "api/episodes.json").write_text(json.dumps(eps, ensure_ascii=False))
for p in (A.AUDIO / "sfx").glob("*.wav"): cp(p, f"sfx/{p.name}")  # semua SFX: tab SFX bisa memutar & menambah

total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
print(f"situs statis: {OUT}  ({sum(1 for f in OUT.rglob('*') if f.is_file())} berkas, {total/1e6:.1f} MB, {len(A.episodes())} episode, {n_vo} VO)")
