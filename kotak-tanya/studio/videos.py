"""Catatan video & versi berkas per proyek (tabel videos / video_versions)."""
import os, json, subprocess
from pathlib import Path
from sqlalchemy import select
import db as DB

def probe(path):
    """durasi, lebar, tinggi, ukuran berkas."""
    path = Path(path); d = w = h = 0
    try:
        out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", str(path)], text=True)
        j = json.loads(out); d = float(j.get("format", {}).get("duration") or 0)
        st = (j.get("streams") or [{}])[0]; w = int(st.get("width") or 0); h = int(st.get("height") or 0)
    except Exception:
        pass
    return {"duration": round(d, 3), "width": w, "height": h, "size": path.stat().st_size if path.exists() else 0}

def rel(path): return str(Path(os.path.abspath(path)).relative_to(DB.DATA))  # tanpa resolve(): render demo boleh berupa symlink ke luar DATA
def abs_path(relpath): return DB.DATA / relpath

def get_or_create(project_id, *, source="generated", ep="", title="", storyboard_id=None):
    with DB.session() as s:
        v = None
        if ep: v = s.scalar(select(DB.Video).where(DB.Video.project_id == project_id, DB.Video.ep == ep))
        if not v:
            v = DB.Video(project_id=project_id, source=source, ep=ep, title=title, storyboard_id=storyboard_id); s.add(v); s.flush()
        elif title and not v.title: v.title = title
        return v.id

def record_version(video_id, label, path, job_id=None):
    """Satu label per video (clean/final/…): versi lama dengan label sama diganti (berkas memang ditimpa di disk)."""
    path = Path(path)
    if not path.exists(): return None
    info = probe(path)
    with DB.session() as s:
        for old in s.scalars(select(DB.VideoVersion).where(DB.VideoVersion.video_id == video_id, DB.VideoVersion.label == label)): s.delete(old)
        vv = DB.VideoVersion(video_id=video_id, label=label, path=rel(path), job_id=job_id, **info); s.add(vv); s.flush(); return vv.id

LABELS = {"silent": "render tanpa suara", "clean": "pratinjau bersih (tanpa subtitle)", "clean_mix": "pratinjau bersih + audio",
          "studio_mix": "render + mix studio", "final": "final (siap publish)", "upload": "unggahan", "import": "impor"}

def list_for_project(project_id):
    with DB.session() as s:
        out = []
        for v in s.scalars(select(DB.Video).where(DB.Video.project_id == project_id).order_by(DB.Video.created_at)):
            d = v.to_dict(); d["versions"] = []
            for vv in v.versions:
                x = vv.to_dict(); x["exists"] = abs_path(vv.path).exists(); x["label_text"] = LABELS.get(vv.label, vv.label)
                x["url"] = f"/p/{project_id}/file/{vv.id}"; d["versions"].append(x)
            out.append(d)
        return out

def sync_episode_renders(project_id, ep, ws_root, job_id=None):
    """Daftarkan berkas render yang ada di folder episode (dipanggil setelah render/mix)."""
    names = {"silent": f"{ep}_silent.mp4", "clean": f"{ep}_clean.mp4", "clean_mix": f"{ep}_clean_mix.mp4", "studio_mix": f"{ep}_studio_mix.mp4"}
    d = Path(ws_root) / ep; vid = get_or_create(project_id, ep=ep)
    for label, n in names.items():
        if (d / n).exists(): record_version(vid, label, d / n, job_id)
    for f in d.glob("*.mp4"):
        if f.name not in names.values() and not f.name.endswith(("_silent.mp4", "_clean.mp4", ".part.mp4")): record_version(vid, "final", f, job_id)
    return vid
