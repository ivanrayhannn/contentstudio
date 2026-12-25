"""Mesin AI untuk alur cerita: ide → storyline → storyboard → (pengayaan adegan).

Dua mesin dengan keluaran berbentuk sama:
  claude    — Anthropic Messages API (paket `anthropic`), keluaran terstruktur lewat tool-use berskema;
              aktif bila ANTHROPIC_API_KEY ada dan STUDIO_AI != "template". Model: env STUDIO_MODEL.
  template  — deterministik tanpa jaringan (untuk uji, demo, dan cadangan saat AI gagal).
Kunci API dibaca hanya dari lingkungan server; tidak pernah disimpan di repo atau dikirim ke klien.
"""
import json, os, re

MODEL = os.environ.get("STUDIO_MODEL", "claude-opus-5-6")
TIMEOUT = 120
BEAT_MAX = 400

class AIError(RuntimeError):
    """Pesan yang aman & berguna untuk ditampilkan ke kreator."""

def engine():
    if os.environ.get("STUDIO_AI", "").lower() == "template": return "template"
    return "claude" if os.environ.get("ANTHROPIC_API_KEY") else "template"

def describe():
    e = engine()
    return {"engine": e, "model": MODEL if e == "claude" else None, "note": "" if e == "claude" else "ANTHROPIC_API_KEY tidak diatur di server → memakai mesin template (tanpa AI)"}

# ---------- Claude ----------
def _client():
    try:
        import anthropic
    except ImportError as e:
        raise AIError("paket anthropic belum terpasang di studio/.venv") from e
    return anthropic.Anthropic(timeout=TIMEOUT, max_retries=2), anthropic

def ask_json(system, user, schema, *, name="hasil", max_tokens=8000):
    """Satu permintaan → dict sesuai `schema` (JSON Schema) lewat tool-use yang dipaksa. Mengembalikan (dict, tokens)."""
    client, anthropic = _client()
    try:
        r = client.messages.create(model=MODEL, max_tokens=max_tokens, system=system, messages=[{"role": "user", "content": user}],
                                   tools=[{"name": name, "description": "Kirim hasil akhir dalam struktur ini.", "input_schema": schema}],
                                   tool_choice={"type": "tool", "name": name})
    except anthropic.AuthenticationError as e: raise AIError("API key Anthropic ditolak. Periksa ANTHROPIC_API_KEY di server.") from e
    except anthropic.PermissionDeniedError as e: raise AIError("Akun Anthropic ini tidak punya akses ke model yang dipakai.") from e
    except anthropic.RateLimitError as e: raise AIError("Batas kuota API Anthropic tercapai. Coba lagi beberapa saat lagi.") from e
    except anthropic.APIConnectionError as e: raise AIError("Tidak bisa terhubung ke Claude. Periksa koneksi server.") from e
    except anthropic.APIStatusError as e: raise AIError(f"Layanan Claude bermasalah ({e.status_code}). Coba lagi sebentar lagi.") from e
    if r.stop_reason == "refusal": raise AIError("AI menolak permintaan ini. Ubah idenya sedikit lalu coba lagi.")
    if r.stop_reason == "max_tokens": raise AIError("Jawaban AI terpotong sebelum selesai. Coba lagi.")
    for blk in r.content:
        if blk.type == "tool_use" and blk.name == name: return blk.input, r.usage.input_tokens + r.usage.output_tokens
    raise AIError("Hasil AI tidak sesuai format. Coba lagi.")

# ---------- storyline ----------
STORYLINE_SYSTEM = """Kamu penulis cerita untuk video pendek vertikal anak & keluarga (YouTube Shorts, TikTok, Reels) yang dibuat kreator solo,
di dunia animasi 3D "KOTAK TANYA": Bima (anak laki-laki penasaran), Luna (anak perempuan pintar yang suka bereksperimen),
Pak Blok (penjaga warung yang bijak), dan Kwek (bebek robot lucu yang hanya bisa berkata kwek). Cerita boleh melibatkan sebagian tokoh saja.

Susun storyline dalam tiga babak berurutan:
1. hook — tepat satu poin: momen pertama yang membuat penonton berhenti menggulir.
2. konflik — dua atau tiga poin: apa yang dipertaruhkan, rintangan, lalu titik balik.
3. penutup — tepat satu poin: resolusi memuaskan + satu kalimat yang mudah diingat.

Aturan: Bahasa Indonesia luwes sesuai gaya bahasa yang diminta; tiap poin 1–3 kalimat yang bisa langsung dibayangkan sebagai adegan
(maks %d karakter); duration dalam detik dan jumlah semuanya = durasi target; title maks 80 karakter; summary 1–2 kalimat;
tetap setia pada ide kreator, jangan menambah tokoh di luar dunia KOTAK TANYA.""" % BEAT_MAX

STORYLINE_SCHEMA = {"type": "object", "required": ["title", "summary", "beats"], "properties": {
    "title": {"type": "string"}, "summary": {"type": "string"},
    "beats": {"type": "array", "items": {"type": "object", "required": ["label", "content", "duration"], "properties": {
        "label": {"type": "string", "enum": ["hook", "konflik", "penutup"]}, "content": {"type": "string"}, "duration": {"type": "integer"}}}}}}

def storyline(project):
    """→ {title, summary, beats:[{label, content, duration}], engine, tokens}"""
    if engine() == "claude":
        user = "\n".join([f"Judul kerja: {project['title']}", f"Ide cerita: {project['idea']}", f"Gaya bahasa: {project['tone']}",
                          f"Durasi target: {project['target_duration']} detik", f"Platform: {project['platform']}"])
        out, tokens = ask_json(STORYLINE_SYSTEM, user, STORYLINE_SCHEMA)
        res = normalize_storyline(out, project); res.update(engine="claude", tokens=tokens); return res
    res = template_storyline(project); res.update(engine="template", tokens=0); return res

def normalize_storyline(out, project):
    beats = [{"label": b.get("label", "konflik"), "content": (b.get("content") or "").strip()[:BEAT_MAX], "duration": int(b.get("duration") or 1)} for b in out.get("beats", [])]
    beats = [b for b in beats if b["content"]]
    order = {"hook": 0, "konflik": 1, "penutup": 2}
    labels = [b["label"] for b in beats]
    if not {"hook", "konflik", "penutup"} <= set(labels) or labels != sorted(labels, key=order.get):
        raise AIError("Hasil AI tidak lengkap (babak hook, konflik, dan penutup harus ada berurutan). Coba lagi.")
    return {"title": (out.get("title") or project["title"]).strip()[:80], "summary": (out.get("summary") or "").strip(), "beats": fit_durations(beats, project["target_duration"])}

def fit_durations(beats, target):
    raw = [max(1, round(b["duration"]) or 1) for b in beats]; total = sum(raw) or 1
    scaled = [max(1, round(d / total * target)) for d in raw]
    diff = target - sum(scaled); i = scaled.index(max(scaled)); scaled[i] = max(1, scaled[i] + diff)
    return [{**b, "duration": s} for b, s in zip(beats, scaled)]

def template_storyline(project):
    idea = re.sub(r"[.!?]+$", "", project["idea"].strip()) or project["title"]; t = int(project["target_duration"])
    beats = [
        {"label": "hook", "content": f"Kwek menemukan sesuatu yang aneh: {idea}. Bima langsung berteriak, \"Lho, kok bisa?!\"", "duration": 1},
        {"label": "konflik", "content": f"Bima yakin ada penjelasan ajaib di balik {idea}, tapi Luna tidak percaya begitu saja.", "duration": 2},
        {"label": "konflik", "content": "Luna mengajak mencoba sendiri: mereka menyiapkan percobaan kecil di meja Pak Blok, dan hasilnya mengejutkan.", "duration": 2},
        {"label": "penutup", "content": f"Ternyata jawabannya sederhana dan masuk akal. Satu kotak, satu tanya: {idea} bisa dijelaskan sains!", "duration": 1},
    ]
    return {"title": project["title"][:80], "summary": f"Bima, Luna, dan Kwek menyelidiki {idea} dengan percobaan kecil, lalu menemukan penjelasannya.", "beats": fit_durations(beats, t)}

# ---------- storyboard ----------
STORYBOARD_SYSTEM = """Kamu sutradara storyboard untuk video animasi 3D vertikal (9:16) "KOTAK TANYA".
Dunia (sudah ada, tidak bisa ditambah): halaman depan warung Pak Blok dengan meja kayu, bangku, kotak-kotak percobaan, matahari balok.
Tokoh (hanya ini): bima, luna, pakblok, kwek (hanya "kwek!"), dan narator (suara latar, tidak tampak).
Tempat (place): meja | warung | halaman | kotak.  Shot: wide | medium | close.  Mood (ekspresi dominan): senyum | senang | kaget | serius.

Pecah storyline menjadi adegan 3–8 detik, total durasi = durasi target. Tiap adegan: title singkat, visual (apa yang terlihat & gerak tokoh,
1–2 kalimat), dialogue = daftar {speaker, text} (0–3 baris, tiap baris maks 90 karakter, bisa dibaca dalam durasi adegan: ±12 karakter/detik),
on_screen_text (stiker singkat, boleh kosong), duration (detik, bilangan), shot, place, mood, beat_label (hook|konflik|penutup) dari babak asalnya.
Adegan pertama harus memancing (hook), adegan terakhir menutup dengan kalimat yang mudah diingat."""

STORYBOARD_SCHEMA = {"type": "object", "required": ["scenes"], "properties": {"scenes": {"type": "array", "items": {"type": "object",
    "required": ["title", "visual", "dialogue", "duration", "shot", "place", "mood", "beat_label"], "properties": {
    "title": {"type": "string"}, "visual": {"type": "string"},
    "dialogue": {"type": "array", "items": {"type": "object", "required": ["speaker", "text"], "properties": {"speaker": {"type": "string", "enum": ["bima", "luna", "pakblok", "kwek", "narator"]}, "text": {"type": "string"}}}},
    "on_screen_text": {"type": "string"}, "duration": {"type": "number"}, "shot": {"type": "string", "enum": ["wide", "medium", "close"]},
    "place": {"type": "string", "enum": ["meja", "warung", "halaman", "kotak"]}, "mood": {"type": "string", "enum": ["senyum", "senang", "kaget", "serius"]},
    "beat_label": {"type": "string", "enum": ["hook", "konflik", "penutup"]}}}}}}

def storyboard(project, sl):
    """sl = {title, summary, beats:[...]} → {scenes:[...], engine, tokens}"""
    if engine() == "claude":
        user = "\n".join([f"Judul: {sl['title']}", f"Ringkasan: {sl['summary']}", f"Gaya bahasa: {project['tone']}", f"Durasi target: {project['target_duration']} detik", "", "Storyline:"] +
                         [f"- [{b['label']}, {b['duration']} dtk] {b['content']}" for b in sl["beats"]])
        out, tokens = ask_json(STORYBOARD_SYSTEM, user, STORYBOARD_SCHEMA, max_tokens=12000)
        res = {"scenes": normalize_scenes(out.get("scenes", []), project["target_duration"]), "engine": "claude", "tokens": tokens}
        if not res["scenes"]: raise AIError("AI tidak menghasilkan adegan. Coba lagi.")
        return res
    return {"scenes": template_storyboard(project, sl), "engine": "template", "tokens": 0}

def clip_line(text, limit):
    """Pendekkan dialog tanpa memotong kata: utamakan batas klausa (koma, titik koma), lalu batas kata."""
    text = text.strip()
    if len(text) <= limit: return text
    head = text[:limit + 1]; cut = max(head.rfind(c) for c in (", ", "; ", ". ", "! ", "? "))
    if cut < limit * 0.4: cut = head.rfind(" ")
    return text[:cut if cut > 0 else limit].rstrip(" ,;:")

def normalize_scenes(scenes, target):
    out = []
    for sc in scenes:
        dl = [{"speaker": d.get("speaker", "narator"), "text": clip_line(d.get("text") or "", 160)} for d in sc.get("dialogue", []) if (d.get("text") or "").strip()]
        out.append({"title": (sc.get("title") or "Adegan").strip()[:80], "visual": (sc.get("visual") or "").strip()[:600], "dialogue": dl[:4],
                    "on_screen_text": (sc.get("on_screen_text") or "").strip()[:40], "duration": max(1.0, float(sc.get("duration") or 4)),
                    "shot": sc.get("shot") if sc.get("shot") in ("wide", "medium", "close") else "medium",
                    "place": sc.get("place") if sc.get("place") in ("meja", "warung", "halaman", "kotak") else "meja",
                    "mood": sc.get("mood") if sc.get("mood") in ("senyum", "senang", "kaget", "serius") else "senyum",
                    "beat_label": sc.get("beat_label") if sc.get("beat_label") in ("hook", "konflik", "penutup") else "konflik"})
    total = sum(s["duration"] for s in out) or 1
    for s in out: s["duration"] = round(s["duration"] / total * target, 1)
    return out

LINE_MAX = 120  # karakter per dialog di mesin template
_SPEAKER_CYCLE = ["bima", "luna", "pakblok"]
_SHOTS = ["medium", "close", "wide"]; _PLACES = {"hook": "meja", "konflik": "kotak", "penutup": "halaman"}; _MOODS = {"hook": "kaget", "konflik": "serius", "penutup": "senang"}

def _sentences(text): return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]

def template_storyboard(project, sl):
    scenes = []; k = 0
    for bi, b in enumerate(sl["beats"]):
        sents = _sentences(b["content"]) or [b["content"]]
        n = max(1, min(round(b["duration"] / 6), len(sents)))   # adegan ≤ jumlah kalimat: tiap adegan dapat kalimat yang berbeda
        per = b["duration"] / n; chunks = [sents[i * len(sents) // n:(i + 1) * len(sents) // n] or sents[-1:] for i in range(n)]
        for i in range(n):
            lines = chunks[i][:2]; spk = _SPEAKER_CYCLE[k % 3]
            dialogue = [{"speaker": _SPEAKER_CYCLE[(k + j) % 3], "text": clip_line(t, LINE_MAX)} for j, t in enumerate(lines)]
            if b["label"] == "hook" and i == 0: dialogue = [{"speaker": "kwek", "text": "Kwek?!"}, {"speaker": "bima", "text": clip_line(lines[0], LINE_MAX)}] + dialogue[1:]
            text = " ".join(lines)
            scenes.append({"title": f"{b['label'].capitalize()} {i + 1}" if n > 1 else b["label"].capitalize(), "visual": text, "dialogue": dialogue,
                           "on_screen_text": sl["title"][:24].upper() if (bi == 0 and i == 0) else ("KOTAK TANYA" if bi == len(sl["beats"]) - 1 and i == n - 1 else ""),
                           "duration": per, "shot": _SHOTS[k % 3], "place": _PLACES[b["label"]], "mood": _MOODS[b["label"]], "beat_label": b["label"]})
            k += 1
    return normalize_scenes(scenes, project["target_duration"])
