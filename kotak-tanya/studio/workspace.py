"""Workspace berkas per proyek.

Setiap proyek punya folder sendiri (DATA/ws/<pid>/) dengan tata letak yang sama persis seperti proyek
kotak-tanya asli, supaya render.js / mix.js / envelopes.js bisa dipakai tanpa perubahan:
  epNN/              episode (timeline.json, scene.js, index.html, hasil render)
  audio/vo/          VO per baris          audio/sfx/   efek suara (disalin dari pustaka bersama)
  audio/*.wav        musik bed & jingle    audio/envelopes.js (lip-sync)
  lib/ assets/ node_modules/   → symlink ke proyek kotak-tanya (hanya dibaca)
  render.js mix.js   disalin (skrip memakai __dirname)
  voices.json        profil suara per pembicara (salinan dari studio/voices.json)
  .studio/uploads/   staging unggahan, salinan asli VO untuk stretch, pratinjau TTS
"""
import json, os, re, shutil
from pathlib import Path

STUDIO = Path(__file__).resolve().parent
KT = Path(os.environ.get("KT_ROOT") or STUDIO.parent).resolve()   # proyek kotak-tanya: sumber lib/assets/node_modules/render/mix/sfx

class Workspace:
    def __init__(self, root: Path):
        self.root = Path(root)
        self.audio = self.root / "audio"
        self.vo_dir = self.audio / "vo"
        self.sfx_dir = self.audio / "sfx"
        self.uploads = self.root / ".studio" / "uploads"
        self.originals = self.uploads / "originals"
        self.voices_file = self.root / "voices.json"

    def ensure_dirs(self):
        for d in (self.vo_dir, self.sfx_dir, self.uploads, self.originals): d.mkdir(parents=True, exist_ok=True)

    def episodes(self):
        if not self.root.exists(): return []
        return sorted(p.name for p in self.root.iterdir() if p.is_dir() and re.fullmatch(r"ep\d{2}", p.name) and (p / "timeline.json").exists())

    def has_episode(self, ep): return bool(re.fullmatch(r"ep\d{2}", ep or "")) and (self.root / ep / "timeline.json").exists()

    def ep_dir(self, ep): return self.root / ep

    def next_ep(self):
        nums = [int(p.name[2:]) for p in self.root.glob("ep[0-9][0-9]") if p.is_dir()]   # termasuk folder yang baru dipesan
        return f"ep{(max(nums) + 1) if nums else 1:02d}"

    def load_voices(self):
        import tts
        if not self.voices_file.exists(): shutil.copy(STUDIO / "voices.json", self.voices_file)
        raw = json.loads(self.voices_file.read_text())
        return {k: tts.normalize_profile(v) for k, v in raw.items()}

    def save_voices(self, data): self.voices_file.write_text(json.dumps(data, ensure_ascii=False, indent=2))


def provision(root: Path, *, template: Path = None) -> Workspace:
    """Siapkan workspace baru (idempoten): folder audio + pustaka bersama dari proyek kotak-tanya."""
    src = Path(template or KT); ws = Workspace(root); ws.ensure_dirs()
    for f in ("music_bed.wav", "jingle.wav", "envelopes.js", "synth.js"):
        if (src / "audio" / f).exists() and not (ws.audio / f).exists(): shutil.copy(src / "audio" / f, ws.audio / f)
    for f in (src / "audio" / "sfx").glob("*.wav"):
        if not (ws.sfx_dir / f.name).exists(): shutil.copy(f, ws.sfx_dir / f.name)
    for d in ("lib", "assets", "node_modules"):
        link = ws.root / d
        if not link.exists() and not link.is_symlink(): link.symlink_to(src / d, target_is_directory=True)
    for f in ("render.js", "mix.js"):
        if not (ws.root / f).exists(): shutil.copy(src / f, ws.root / f)
    if not ws.voices_file.exists(): shutil.copy(STUDIO / "voices.json", ws.voices_file)
    return ws

def remove(root: Path):
    root = Path(root)
    if root.exists(): shutil.rmtree(root)
