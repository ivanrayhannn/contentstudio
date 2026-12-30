"""Adaptor TTS untuk KOTAK TANYA Studio.

Satu antarmuka untuk beberapa mesin suara:
  espeak      — espeak-ng lokal (selalu ada, kualitas robotik, cepat)
  edge        — Microsoft Edge neural TTS lewat paket `edge-tts` (gratis, perlu internet)
  elevenlabs  — ElevenLabs API (perlu kunci; dibaca dari env ELEVENLABS_API_KEY atau studio/.secrets.json)
  recording   — pembicara memakai rekaman manusia; tidak ada sintesis, baris diisi lewat unggah / rekaman batch

Setiap provider punya `synth(text, params, out_wav)` yang menulis WAV mentah (belum dinormalisasi),
lalu app.py menormalkan (trim hening, loudnorm, 48 kHz mono) dengan pipeline yang sama untuk semua mesin.

Format profil suara (voices.json) — per pembicara:
  { "label": "...", "provider": "espeak",
    "espeak":     { "voice": "id+m3", "pitch": 75, "speed": 165, "amp": 180, "gap": 1 },
    "edge":       { "voice": "id-ID-ArdiNeural", "rate": "+0%", "pitch": "+0Hz", "volume": "+0%" },
    "elevenlabs": { "voice_id": "...", "model_id": "eleven_multilingual_v2", "stability": 0.5, "similarity_boost": 0.75, "style": 0.0, "speed": 1.0 } }
Profil lama yang datar ({voice,pitch,speed,...}) dibaca sebagai espeak.
Override per baris (`vo[].voice`) memakai bentuk yang sama: {"provider": "...", "<provider>": {...}}; bentuk datar lama = espeak.
"""
import json, os, re, shutil, subprocess, threading, urllib.request, urllib.error
from pathlib import Path

local = threading.local()   # kunci per user (diisi oleh app per request / per job): local.elevenlabs_key

STUDIO = Path(__file__).resolve().parent
SECRETS_FILE = Path(os.environ.get("KT_SECRETS") or STUDIO / ".secrets.json")   # di-ignore git (lihat studio/.gitignore)

PROVIDERS = ["espeak", "edge", "elevenlabs", "recording"]
DEFAULTS = {
    "espeak": {"voice": "id+m3", "pitch": 50, "speed": 170, "amp": 180, "gap": 1},
    "edge": {"voice": "id-ID-ArdiNeural", "rate": "+0%", "pitch": "+0Hz", "volume": "+0%"},
    "elevenlabs": {"voice_id": "", "model_id": "eleven_multilingual_v2", "stability": 0.5, "similarity_boost": 0.75, "style": 0.0, "speed": 1.0},
    "recording": {},
}
EDGE_ID_VOICES = ["id-ID-ArdiNeural", "id-ID-GadisNeural"]  # daftar bawaan bila tidak bisa mengambil daftar dari jaringan


class TTSError(RuntimeError):
    """Kesalahan yang aman ditampilkan ke pengguna (tanpa stack trace)."""


# ---------- rahasia (kunci API) ----------
def _secrets():
    try:
        return json.loads(SECRETS_FILE.read_text()) if SECRETS_FILE.exists() else {}
    except Exception:
        return {}

def get_secret(name):
    """Urutan: variabel lingkungan → studio/.secrets.json. Nilai tidak pernah dikirim ke klien."""
    return os.environ.get(name.upper()) or _secrets().get(name.lower()) or ""

def set_secret(name, value):
    s = _secrets()
    if value: s[name.lower()] = value
    else: s.pop(name.lower(), None)
    SECRETS_FILE.write_text(json.dumps(s, indent=2)); os.chmod(SECRETS_FILE, 0o600)


# ---------- normalisasi profil ----------
def normalize_profile(p):
    """Terima profil lama (datar, espeak) maupun baru; kembalikan bentuk baru lengkap dengan default tiap provider."""
    p = dict(p or {})
    if "provider" not in p:  # bentuk lama: semua parameter adalah espeak
        flat = {k: p.pop(k) for k in list(p) if k in DEFAULTS["espeak"]}
        p["provider"] = "espeak"; p["espeak"] = {**DEFAULTS["espeak"], **flat}
    if p["provider"] not in PROVIDERS: p["provider"] = "espeak"
    for prov, d in DEFAULTS.items():
        p[prov] = {**d, **(p.get(prov) or {})}
    return p

def params_for(profile, provider=None):
    p = normalize_profile(profile); prov = provider or p["provider"]
    return prov, p.get(prov, {})


# ---------- provider: espeak-ng ----------
def espeak_available():
    return shutil.which("espeak-ng") is not None

def espeak_voices():
    try:
        out = subprocess.run(["espeak-ng", "--voices=id"], capture_output=True, text=True, timeout=10).stdout
        base = [l.split()[3] for l in out.splitlines()[1:] if len(l.split()) > 3]
    except Exception:
        base = ["id"]
    variants = ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "f1", "f2", "f3", "f4", "f5", "croak", "whisper"]
    return ["id"] + [f"id+{v}" for v in variants] + [b for b in base if b != "id"]

def synth_espeak(text, prm, out_wav):
    prm = {**DEFAULTS["espeak"], **prm}
    r = subprocess.run(["espeak-ng", "-v", str(prm["voice"]), "-p", str(int(prm["pitch"])), "-s", str(int(prm["speed"])),
                        "-a", str(int(prm.get("amp", 180))), "-g", str(int(prm.get("gap", 1))), "-w", str(out_wav), text],
                       capture_output=True, text=True)
    if r.returncode != 0: raise TTSError("espeak-ng gagal: " + (r.stderr or r.stdout).strip()[:300])


# ---------- provider: Edge TTS ----------
def edge_available():
    try:
        import edge_tts  # noqa: F401
        return True
    except Exception:
        return shutil.which("edge-tts") is not None

_cache = {}
def _cached(key, ttl, fn):
    import time
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < ttl: return hit[1]
    val = fn(); _cache[key] = (time.time(), val); return val

def edge_voices():
    """Daftar suara id-ID. Coba dari jaringan (cepat gagal bila diblokir), lalu fallback bawaan. Di-cache 10 menit."""
    return _cached("edge_voices", 600, _edge_voices)

def _edge_voices():
    try:
        import asyncio, edge_tts
        async def _ls(): return await edge_tts.list_voices()
        voices = asyncio.run(asyncio.wait_for(_ls(), 6))
        ids = sorted(v["ShortName"] for v in voices if v.get("Locale", "").startswith("id-"))
        if ids: return ids
    except Exception:
        pass
    return EDGE_ID_VOICES

def synth_edge(text, prm, out_wav):
    prm = {**DEFAULTS["edge"], **prm}
    mp3 = Path(str(out_wav) + ".mp3")
    try:
        import asyncio, edge_tts
        async def _run():
            c = edge_tts.Communicate(text, prm["voice"], rate=prm["rate"], pitch=prm["pitch"], volume=prm["volume"])
            await c.save(str(mp3))
        asyncio.run(asyncio.wait_for(_run(), 60))
    except ImportError:
        r = subprocess.run(["edge-tts", "--voice", prm["voice"], "--rate", prm["rate"], "--pitch", prm["pitch"], "--volume", prm["volume"],
                            "--text", text, "--write-media", str(mp3)], capture_output=True, text=True, timeout=90)
        if r.returncode != 0: raise TTSError("edge-tts gagal: " + (r.stderr or r.stdout).strip()[:300])
    except Exception as e:
        mp3.unlink(missing_ok=True)
        raise TTSError(f"Edge TTS tidak bisa dihubungi ({type(e).__name__}: {str(e)[:160]}). Jaringan ke speech.platform.bing.com mungkin diblokir; pakai espeak atau unggah rekaman.")
    if not mp3.exists() or mp3.stat().st_size < 200:
        mp3.unlink(missing_ok=True); raise TTSError("Edge TTS tidak mengembalikan audio (teks kosong atau koneksi diblokir).")
    _to_wav(mp3, out_wav); mp3.unlink(missing_ok=True)


# ---------- provider: ElevenLabs ----------
EL_API = "https://api.elevenlabs.io/v1"

def elevenlabs_key():
    """Kunci milik user yang sedang aktif (thread-local) → env → studio/.secrets.json."""
    return getattr(local, "elevenlabs_key", None) or get_secret("ELEVENLABS_API_KEY")

def elevenlabs_available(): return bool(elevenlabs_key())

def elevenlabs_voices():
    return _cached("el_voices:" + elevenlabs_key()[-6:], 600, _elevenlabs_voices)

def _elevenlabs_voices():
    key = elevenlabs_key()
    if not key: return []
    try:
        req = urllib.request.Request(f"{EL_API}/voices", headers={"xi-api-key": key})
        with urllib.request.urlopen(req, timeout=10) as r:
            data = json.loads(r.read().decode())
        return [{"voice_id": v["voice_id"], "name": v.get("name", v["voice_id"]), "labels": v.get("labels", {})} for v in data.get("voices", [])]
    except Exception:
        return []

def synth_elevenlabs(text, prm, out_wav):
    prm = {**DEFAULTS["elevenlabs"], **prm}
    key = elevenlabs_key()
    if not key: raise TTSError("Kunci ElevenLabs belum diatur. Isi di tab Profil suara → Kunci API (disimpan di studio/.secrets.json, di luar git) atau set ELEVENLABS_API_KEY.")
    if not prm.get("voice_id"): raise TTSError("voice_id ElevenLabs kosong untuk pembicara ini.")
    body = {"text": text, "model_id": prm["model_id"],
            "voice_settings": {"stability": float(prm["stability"]), "similarity_boost": float(prm["similarity_boost"]),
                               "style": float(prm.get("style", 0)), "speed": float(prm.get("speed", 1.0))}}
    req = urllib.request.Request(f"{EL_API}/text-to-speech/{prm['voice_id']}?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), method="POST",
                                 headers={"xi-api-key": key, "content-type": "application/json", "accept": "audio/mpeg"})
    mp3 = Path(str(out_wav) + ".mp3")
    try:
        with urllib.request.urlopen(req, timeout=60) as r: mp3.write_bytes(r.read())
    except urllib.error.HTTPError as e:
        raise TTSError(f"ElevenLabs menolak ({e.code}): {e.read().decode(errors='ignore')[:200]}")
    except Exception as e:
        raise TTSError(f"ElevenLabs tidak bisa dihubungi ({type(e).__name__}). Jaringan ke api.elevenlabs.io mungkin diblokir.")
    _to_wav(mp3, out_wav); mp3.unlink(missing_ok=True)


# ---------- provider: rekaman ----------
def synth_recording(text, prm, out_wav):
    raise TTSError("Pembicara ini memakai rekaman manusia — tidak ada TTS. Unggah rekaman untuk baris ini atau sekaligus di tab Rekaman.")


# ---------- umum ----------
def _to_wav(src, dst):
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", "48000", str(dst)], capture_output=True, text=True)
    if r.returncode != 0: raise TTSError("ffmpeg gagal mengubah audio: " + r.stderr[:200])

SYNTH = {"espeak": synth_espeak, "edge": synth_edge, "elevenlabs": synth_elevenlabs, "recording": synth_recording}

def synth(text, profile, out_wav, provider=None):
    """Sintesis `text` dengan provider dari profil (atau `provider` paksa) ke WAV mentah. Mengembalikan nama provider yang dipakai."""
    prov, prm = params_for(profile, provider)
    text = re.sub(r"\s+", " ", text or "").strip()
    if not text: raise TTSError("Teks kosong.")
    SYNTH[prov](text, prm, Path(out_wav))
    return prov

def providers_info(with_voices=True):
    """Status tiap provider untuk UI: tersedia atau tidak, alasannya, daftar suara, dan field parameter."""
    info = {
        "espeak": {"label": "espeak-ng (lokal)", "available": espeak_available(), "note": "" if espeak_available() else "espeak-ng tidak terpasang",
                   "fields": [["voice", "Varian", "select"], ["pitch", "Pitch", "number", 0, 99], ["speed", "Kecepatan", "number", 80, 400], ["gap", "Jeda", "number", 0, 20]]},
        "edge": {"label": "Edge TTS (neural, gratis)", "available": edge_available(), "note": "" if edge_available() else "pip install edge-tts di studio/.venv",
                 "fields": [["voice", "Suara", "select"], ["rate", "Tempo (+0%)", "text"], ["pitch", "Pitch (+0Hz)", "text"], ["volume", "Volume (+0%)", "text"]]},
        "elevenlabs": {"label": "ElevenLabs (neural, berbayar)", "available": elevenlabs_available(), "note": "" if elevenlabs_available() else "kunci API belum diatur",
                       "needs_key": True, "key_set": elevenlabs_available(),
                       "fields": [["voice_id", "Voice ID", "select"], ["model_id", "Model", "text"], ["stability", "Stabilitas", "number", 0, 1, 0.05], ["similarity_boost", "Kemiripan", "number", 0, 1, 0.05], ["speed", "Tempo", "number", 0.7, 1.2, 0.05]]},
        "recording": {"label": "Rekaman manusia", "available": True, "note": "isi lewat unggah / rekaman batch", "fields": []},
    }
    if with_voices:
        info["espeak"]["voices"] = espeak_voices() if info["espeak"]["available"] else []
        info["edge"]["voices"] = edge_voices() if info["edge"]["available"] else EDGE_ID_VOICES
        info["elevenlabs"]["voices"] = [f"{v['voice_id']}|{v['name']}" for v in elevenlabs_voices()]
    return info
