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
ap = argparse.ArgumentParser(); ap.add_argument("--out", default=str(STUDIO.parent / "site")); ap.add_argument("--no-renders", action="store_true")
ap.add_argument("--root", default=None, help="proyek kotak-tanya sumber episode (default: induk studio/)"); ap.add_argument("--data", default=None, help="folder data sementara untuk proyek demo (default: <out>-data)")
args = ap.parse_args()
OUT = Path(args.out).resolve(); DATA = Path(args.data or (str(OUT) + "-data")).resolve()
os.environ["KT_DATA"] = str(DATA); os.environ.setdefault("STUDIO_AI", "template"); os.environ.setdefault("STUDIO_YOUTUBE", "fake")
if DATA.exists(): shutil.rmtree(DATA)
import demo  # noqa: E402
seed = demo.seed(src_root=Path(args.root) if args.root else demo.KT)   # akun + proyek demo berisi salinan ep01 (render ditautkan)
import app as A  # noqa: E402  (memakai route Flask lewat test_client → data persis seperti server)
from workspace import Workspace  # noqa: E402
PID = seed["pid"]; WS = Workspace(DATA / "ws" / PID); ROOT = demo.KT
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir(parents=True)
c = A.app.test_client(); c.set_cookie("kt_sid", seed["sid"])
API = f"/api/p/{PID}"

def get(path, dest, must=True):
    r = c.get(API + path)
    if r.status_code != 200:
        if must: raise SystemExit(f"{path} → {r.status_code}")
        return False
    d = OUT / dest; d.parent.mkdir(parents=True, exist_ok=True); d.write_bytes(r.data); return True

def cp(src, dest):
    d = OUT / dest; d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(src, d)

# --- UI ---
html = (STUDIO / "static" / "index.html").read_text()
html = html.replace('href="/static/', 'href="./static/').replace('src="/static/', 'src="./static/').replace("url('/assets/", "url('./assets/")
html = html.replace("<script>window.STUDIO_PID = '__PID__';</script>\n", "")
html = html.replace('<script type="module" src="./static/app.js">', '<script>window.STUDIO_STATIC = { base: "." };</script>\n<script type="module" src="./static/app.js">')
assert 'STUDIO_STATIC' in html and '"/static/' not in html and '__PID__' not in html
(OUT / "index.html").write_text(html)
for f in (STUDIO / "static").iterdir():
    if f.suffix in (".js", ".css"): cp(f, f"static/{f.name}")
for f in (ROOT / "lib").glob("*.js"):
    (OUT / "lib").mkdir(exist_ok=True)
    (OUT / "lib" / f.name).write_text(f.read_text().replace("'/node_modules/three/build/three.module.js'", "'../vendor/three.module.js'"))
cp(ROOT / "node_modules" / "three" / "build" / "three.module.js", "vendor/three.module.js")
for f in (ROOT / "assets" / "fonts").glob("*"): cp(f, f"assets/fonts/{f.name}")
(OUT / ".nojekyll").write_text("")

# --- data API (GET saja): /api/p/<pid>/... dibekukan sebagai api/... (net.js mode statis membaca jalur tanpa pid) ---
get("/episodes", "api/episodes.json"); get("/tts/providers?voices=0", "api/tts/providers.json"); get("/episodes/next-free", "api/episodes/next-free.json")
get("/voices", "api/voices.json")
sfx_used = set(); n_vo = 0
for ep in WS.episodes():
    get(f"/ep/{ep}", f"api/ep/{ep}.json"); get(f"/ep/{ep}/srt", f"api/ep/{ep}/srt")
    get(f"/ep/{ep}/script.txt", f"api/ep/{ep}/script.txt"); get(f"/ep/{ep}/script.csv", f"api/ep/{ep}/script.csv")
    get(f"/episodes/{ep}/export", f"api/episodes/{ep}/export")  # paket zip bisa diunduh dari situs
    d = json.loads((OUT / f"api/ep/{ep}.json").read_text())
    for v in d["timeline"]["vo"]:
        p = WS.vo_dir / f"{v['id']}.wav"
        if p.exists(): cp(p, f"vo/{p.name}"); get(f"/vo/{v['id']}/analysis", f"api/vo/{v['id']}/analysis.json"); n_vo += 1
    sfx_used |= {s["id"] for s in d["timeline"].get("sfx", [])}
    for k, url in list(d["media"].items()):  # media: /p/<pid>/media/<ep>/<file>?v=… → media/<ep>/<file>; video silent (tanpa suara) dilewati
        if url and not args.no_renders and k != "silent":
            relp = url.split("?")[0].removeprefix(f"/p/{PID}/"); cp(WS.root / relp.removeprefix("media/"), relp); d["media"][k] = "/" + relp
        else: d["media"][k] = None
    d["info"]["has"] = {k: bool(v) for k, v in d["media"].items()}
    (OUT / f"api/ep/{ep}.json").write_text(json.dumps(d, ensure_ascii=False))
eps = json.loads((OUT / "api/episodes.json").read_text())
for e in eps: e["has"] = json.loads((OUT / f"api/ep/{e['id']}.json").read_text())["info"]["has"]
(OUT / "api/episodes.json").write_text(json.dumps(eps, ensure_ascii=False))
for p in WS.sfx_dir.glob("*.wav"): cp(p, f"sfx/{p.name}")  # semua SFX: tab SFX bisa memutar & menambah
shutil.rmtree(DATA, ignore_errors=True)

total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
print(f"situs statis: {OUT}  ({sum(1 for f in OUT.rglob('*') if f.is_file())} berkas, {total/1e6:.1f} MB, {len(eps)} episode, {n_vo} VO)")
