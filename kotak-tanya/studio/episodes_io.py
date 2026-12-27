"""Impor / ekspor / buat / hapus episode untuk KOTAK TANYA Studio.

Paket episode = zip dengan tata letak yang sama seperti proyek:
  manifest.json                     (format, ep, title, daftar vo/sfx — opsional, dibuat saat ekspor)
  epNN/timeline.json, scene.js, index.html, *.md, *.jpg, stills/ …
  audio/vo/<id>.wav                 VO baris episode itu
  audio/sfx/<id>.wav                SFX yang dipakai timeline
  lib/*.js, render.js, mix.js, audio/envelopes.js, audio/synth.js   pustaka bersama (opsional)
Impor juga menerima zip/folder seluruh proyek kotak-tanya (banyak episode sekaligus) — jalur dipotong
mulai segmen epNN/, audio/, lib/ atau berkas root yang dikenal.
"""
import hashlib, io, json, re, shutil, time, zipfile
from pathlib import Path

EP_RE = re.compile(r"^ep\d{2}$")
SHARED = ["render.js", "mix.js", "audio/envelopes.js", "audio/synth.js", "audio/vo-lines.sh"]
SHARED_DIRS = ["lib"]
AUDIO_EXT = (".wav", ".mp3", ".m4a", ".ogg", ".flac")
SKIP_IN_EP = ("backups/", "qc/seq/", "mix.m4a", "render.log", ".DS_Store")
PART = ".part.mp4"   # render yang belum selesai


def _sha(b): return hashlib.sha1(b).hexdigest()[:12]

ID_RE = re.compile(r"[A-Za-z0-9_\-]{1,80}")

def check_ids(tl):
    """Id suara/SFX/musik dipakai sebagai nama berkas; tolak yang berisi jalur (../)."""
    for kind in ("vo", "sfx", "music"):
        for x in tl.get(kind) or []:
            if not ID_RE.fullmatch(str(x.get("id", ""))): raise ValueError(f"id {kind} tidak valid: {str(x.get('id'))[:40]!r}")

def norm_path(name):
    """'kotak-tanya/ep05/scene.js' → 'ep05/scene.js'; 'paket/audio/vo/x.wav' → 'audio/vo/x.wav'; lainnya None."""
    parts = [p for p in name.replace("\\", "/").split("/") if p and p != "."]
    if not parts or parts[-1].startswith("."): return None
    for i, seg in enumerate(parts):
        if EP_RE.match(seg) or seg in ("audio", "lib"): return "/".join(parts[i:])
        if seg in ("render.js", "mix.js", "manifest.json") and i == len(parts) - 1: return seg
    return None


# ---------- ekspor ----------
def export_zip(root, ep, title, include_lib=True, include_renders=False):
    root = Path(root); d = root / ep; tl = json.loads((d / "timeline.json").read_text())
    buf = io.BytesIO(); z = zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED)
    vo_ids = [v["id"] for v in tl.get("vo", [])]; sfx_ids = sorted({s["id"] for s in tl.get("sfx", [])}); files = []
    for f in sorted(d.rglob("*")):
        if not f.is_file(): continue
        rel = f.relative_to(root).as_posix(); inner = f.relative_to(d).as_posix()
        if any(inner.startswith(s) or inner == s for s in SKIP_IN_EP): continue
        if f.name.endswith(PART) or (f.suffix in (".mp4", ".m4a") and not include_renders): continue
        z.write(f, rel); files.append(rel)
    for vid in vo_ids:
        f = root / "audio" / "vo" / f"{vid}.wav"
        if f.exists(): z.write(f, f"audio/vo/{vid}.wav"); files.append(f"audio/vo/{vid}.wav")
    for sid in sfx_ids:
        f = root / "audio" / "sfx" / f"{sid}.wav"
        if f.exists(): z.write(f, f"audio/sfx/{sid}.wav"); files.append(f"audio/sfx/{sid}.wav")
    if include_lib:
        for rel in shared_files(root):
            z.write(root / rel, rel); files.append(rel)
    z.writestr("manifest.json", json.dumps({"format": "kotak-tanya-episode/1", "ep": ep, "title": title, "exported": time.strftime("%Y-%m-%dT%H:%M:%S"),
                                            "vo": vo_ids, "sfx": sfx_ids, "files": files}, ensure_ascii=False, indent=2))
    z.close(); return buf.getvalue()

def shared_files(root):
    root = Path(root); out = []
    for rel in SHARED:
        if (root / rel).exists(): out.append(rel)
    for dn in SHARED_DIRS:
        for f in sorted((root / dn).glob("*.js")): out.append(f.relative_to(root).as_posix())
    return out


# ---------- staging unggahan ----------
def stage_upload(uploads_dir, items):
    """items = [(nama, bytes)]; zip dibongkar. Disimpan ke uploads/import-<token>/ dengan jalur ternormalisasi."""
    uploads_dir = Path(uploads_dir); uploads_dir.mkdir(parents=True, exist_ok=True)
    for old in uploads_dir.glob("import-*"):  # bersihkan staging lama (> 2 jam)
        if old.is_dir() and time.time() - old.stat().st_mtime > 7200: shutil.rmtree(old, ignore_errors=True)
    token = hashlib.sha1(f"{time.time()}{len(items)}".encode()).hexdigest()[:10]; dst = uploads_dir / f"import-{token}"; dst.mkdir()
    n = 0
    def put(name, data):
        nonlocal n
        rel = norm_path(name)
        if not rel: return
        p = dst / rel
        if not p.resolve().is_relative_to(dst.resolve()): return  # jalur nakal (..)
        p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(data); n += 1
    for name, data in items:
        if name.lower().endswith(".zip"):
            try:
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    for zi in z.infolist():
                        if not zi.is_dir() and zi.file_size < 300 * 1024 * 1024: put(zi.filename, z.read(zi))
            except zipfile.BadZipFile:
                pass
        else:
            put(name, data)
    return token, n

def staged_dir(uploads_dir, token):
    if not re.fullmatch(r"[0-9a-f]{10}", token or ""): return None
    d = Path(uploads_dir) / f"import-{token}"; return d if d.is_dir() else None


# ---------- pratinjau ----------
def preview(root, stage):
    """Apa saja yang ada di staging: episode (dengan status konflik, VO hilang, SFX baru) + pustaka bersama yang berbeda."""
    root = Path(root); stage = Path(stage); eps = []
    manifest = json.loads((stage / "manifest.json").read_text()) if (stage / "manifest.json").exists() else {}
    for tlf in sorted(stage.glob("ep[0-9][0-9]/timeline.json")):
        ep = tlf.parent.name
        try: tl = json.loads(tlf.read_text())
        except Exception as e: eps.append({"ep": ep, "error": f"timeline.json rusak: {e}"}); continue
        vo_ids = [v["id"] for v in tl.get("vo", [])]; sfx_ids = sorted({s["id"] for s in tl.get("sfx", [])})
        vo_in_pkg = {p.stem for p in (stage / "audio" / "vo").glob("*") if p.suffix.lower() in AUDIO_EXT} if (stage / "audio" / "vo").exists() else set()
        vo_exist = {p.stem for p in (root / "audio" / "vo").glob("*.wav")}
        sfx_in_pkg = {p.stem for p in (stage / "audio" / "sfx").glob("*.wav")} if (stage / "audio" / "sfx").exists() else set()
        sfx_exist = {p.stem for p in (root / "audio" / "sfx").glob("*.wav")}
        title = tl.get("title") or (manifest.get("title") if manifest.get("ep") == ep else None) or _title_from_docs(tlf.parent) or f"Episode {int(ep[2:])}"
        files = [f.relative_to(tlf.parent).as_posix() for f in tlf.parent.rglob("*") if f.is_file()]
        eps.append({"ep": ep, "n": int(ep[2:]), "title": title, "lines": len(vo_ids), "sfx": len(sfx_ids), "duration": tl.get("duration", 30),
                    "exists": (root / ep / "timeline.json").exists(),
                    "has_scene": "scene.js" in files and "index.html" in files,
                    "vo_in_package": sorted(v for v in vo_ids if v in vo_in_pkg),
                    "vo_missing": sorted(v for v in vo_ids if v not in vo_in_pkg and v not in vo_exist),
                    "vo_reuse": sorted(v for v in vo_ids if v not in vo_in_pkg and v in vo_exist),
                    "sfx_new": sorted(s for s in sfx_ids if s in sfx_in_pkg and s not in sfx_exist),
                    "sfx_missing": sorted(s for s in sfx_ids if s not in sfx_in_pkg and s not in sfx_exist),
                    "files": sorted(files)})
    shared = []
    for rel in sorted(set(shared_files(stage)) | {p.relative_to(stage).as_posix() for p in stage.glob("lib/*.js")}):
        src = stage / rel; cur = root / rel
        if not src.exists(): continue
        same = cur.exists() and _sha(cur.read_bytes()) == _sha(src.read_bytes())
        shared.append({"path": rel, "status": "same" if same else ("changed" if cur.exists() else "new"), "size": src.stat().st_size})
    free = next_free_number(root, [e["ep"] for e in eps])
    return {"episodes": eps, "shared": shared, "manifest": manifest, "next_free": free}

def _title_from_docs(d):
    for doc in ("DELIVERY.md", "SCENE-TABLE.md", "README.md"):
        f = d / doc
        if f.exists():
            first = (f.read_text(errors="ignore").splitlines() or [""])[0]
            m = re.search(r"[\"“]([^\"”]{3,80})[\"”]", first)
            if m: return m.group(1)
    return None

def next_free_number(root, reserved=()):
    taken = {int(p.name[2:]) for p in Path(root).glob("ep[0-9][0-9]") if (p / "timeline.json").exists()} | {int(r[2:]) for r in reserved}
    n = 1
    while n in taken: n += 1
    return n


# ---------- impor ----------
def rewrite_ep_refs(text, old, new):
    """Ganti rujukan epNN → epMM (jalur /epNN/, awalan id epNN_), tanpa menyentuh kata lain."""
    return re.sub(rf"(?<![A-Za-z0-9]){old}(?=[/_\"'.\s)]|$)", new, text)

def import_episode(root, stage, ep, *, target=None, overwrite=False, shared_paths=(), include_renders=True, normalize=None):
    """Salin satu episode dari staging ke proyek. target = nomor baru (renumber) atau None (pakai nomor paket).
    Mengembalikan laporan: ep tujuan, berkas disalin, VO/SFX ditulis, VO hilang, pustaka diperbarui, peringatan."""
    root = Path(root); stage = Path(stage); src = stage / ep
    if not (src / "timeline.json").exists(): raise ValueError(f"{ep}/timeline.json tidak ada di paket")
    dst_ep = f"ep{int(target):02d}" if target else ep
    dst = root / dst_ep
    if (dst / "timeline.json").exists() and not overwrite: raise FileExistsError(f"{dst_ep} sudah ada")
    tl = json.loads((src / "timeline.json").read_text()); check_ids(tl); report = {"ep": dst_ep, "from": ep, "files": [], "vo": [], "sfx": [], "vo_missing": [], "shared": [], "warnings": []}
    renum = dst_ep != ep
    # peta id VO lama → baru (renumber: awalan epNN_ diganti; id tanpa awalan diberi awalan agar tidak bentrok)
    idmap = {}
    for v in tl.get("vo", []):
        old = v["id"]
        if renum:
            new = re.sub(rf"^{ep}_", f"{dst_ep}_", old) if old.startswith(f"{ep}_") else f"{dst_ep}_{old}"
        else: new = old
        idmap[old] = new; v["id"] = new
    # cadangkan timeline lama bila menimpa
    if (dst / "timeline.json").exists():
        bak = dst / "backups"; bak.mkdir(exist_ok=True); shutil.copy(dst / "timeline.json", bak / f"timeline-{time.strftime('%Y%m%d-%H%M%S')}-sebelum-impor.json")
    dst.mkdir(parents=True, exist_ok=True)
    for f in sorted(src.rglob("*")):
        if not f.is_file(): continue
        inner = f.relative_to(src).as_posix()
        if any(inner.startswith(s) or inner == s for s in SKIP_IN_EP): continue
        if f.suffix in (".mp4", ".m4a") and not include_renders: continue
        out = dst / inner; out.parent.mkdir(parents=True, exist_ok=True)
        if inner == "timeline.json": continue
        if renum and f.suffix in (".html", ".js", ".md"):
            out.write_text(rewrite_ep_refs(f.read_text(errors="ignore"), ep, dst_ep))
        elif renum and f.suffix == ".mp4" and ep in f.name:
            out = dst / f.name.replace(ep, dst_ep); shutil.copy(f, out)
        else: shutil.copy(f, out)
        report["files"].append(out.relative_to(root).as_posix())
    (dst / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2)); report["files"].append(f"{dst_ep}/timeline.json")
    # VO
    vo_src = stage / "audio" / "vo"; vo_dst = root / "audio" / "vo"; vo_dst.mkdir(parents=True, exist_ok=True)
    for old, new in idmap.items():
        cand = next((p for p in [vo_src / f"{old}.wav"] + sorted(vo_src.glob(f"{old}.*")) if p.exists()), None) if vo_src.exists() else None
        if cand:
            if cand.suffix.lower() == ".wav": shutil.copy(cand, vo_dst / f"{new}.wav")
            elif normalize: normalize(cand, vo_dst / f"{new}.wav")
            else: report["warnings"].append(f"VO {old}: format {cand.suffix} butuh konversi"); continue
            report["vo"].append(new)
        elif (vo_dst / f"{new}.wav").exists(): pass  # sudah ada di proyek
        elif not renum and (vo_dst / f"{old}.wav").exists(): pass
        else: report["vo_missing"].append(new)
    # SFX: tambah yang belum ada; yang sudah ada tidak ditimpa (dipakai episode lain)
    sfx_src = stage / "audio" / "sfx"; sfx_dst = root / "audio" / "sfx"; sfx_dst.mkdir(parents=True, exist_ok=True)
    for sid in sorted({s["id"] for s in tl.get("sfx", [])}):
        p = sfx_src / f"{sid}.wav"
        if p.exists() and not (sfx_dst / f"{sid}.wav").exists(): shutil.copy(p, sfx_dst / f"{sid}.wav"); report["sfx"].append(sid)
        elif not p.exists() and not (sfx_dst / f"{sid}.wav").exists(): report["warnings"].append(f"SFX '{sid}' tidak ada di paket maupun proyek")
    # pustaka bersama yang dipilih
    for rel in shared_paths:
        s = stage / rel
        if s.exists() and (rel in SHARED or rel.startswith("lib/")) and s.suffix in (".js", ".sh"):
            t = root / rel; t.parent.mkdir(parents=True, exist_ok=True)
            if t.exists(): shutil.copy(t, t.with_suffix(t.suffix + ".sebelum-impor"))
            shutil.copy(s, t); report["shared"].append(rel)
    if not (dst / "scene.js").exists(): report["warnings"].append("scene.js tidak ada — episode bisa diedit suaranya, tapi tidak bisa dirender")
    return report


# ---------- episode baru & hapus ----------
def create_episode(root, number, title, template=None, duration=30):
    root = Path(root); ep = f"ep{int(number):02d}"; d = root / ep
    if (d / "timeline.json").exists(): raise FileExistsError(f"{ep} sudah ada")
    d.mkdir(parents=True)
    tl = {"title": title or f"Episode {int(number)}", "fps": 30, "duration": int(duration), "vo": [], "music": [{"id": "music_bed", "t": 0.0, "gain": 0.13}, {"id": "jingle", "t": 3.0, "gain": 0.4}], "sfx": []}
    copied = []
    if template and EP_RE.match(template) and (root / template / "timeline.json").exists():
        ttl = json.loads((root / template / "timeline.json").read_text()); tl["music"] = ttl.get("music", tl["music"]); tl["duration"] = ttl.get("duration", tl["duration"])
        for name in ("scene.js", "index.html"):
            f = root / template / name
            if f.exists(): (d / name).write_text(rewrite_ep_refs(f.read_text(errors="ignore"), template, ep)); copied.append(name)
    (d / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2))
    return {"ep": ep, "copied": copied}

def delete_episode(root, ep, with_audio=False):
    root = Path(root); d = root / ep
    if not EP_RE.match(ep) or not (d / "timeline.json").exists(): raise FileNotFoundError(ep)
    removed_vo = []
    if with_audio:
        ids = {v["id"] for v in json.loads((d / "timeline.json").read_text()).get("vo", [])}
        used_elsewhere = set()
        for other in root.glob("ep[0-9][0-9]/timeline.json"):
            if other.parent.name != ep: used_elsewhere |= {v["id"] for v in json.loads(other.read_text()).get("vo", [])}
        for vid in ids - used_elsewhere:
            f = root / "audio" / "vo" / f"{vid}.wav"
            if f.exists(): f.unlink(); removed_vo.append(vid)
    shutil.rmtree(d)
    return {"ep": ep, "removed_vo": removed_vo}
