#!/usr/bin/env python3
"""Alat untuk sesi Claude Code yang membuat video KOTAK TANYA Studio (lihat PANDUAN.md di folder ini).

  kt.py mulai --url URL --mode MODE --job ID --token TOKEN   siapkan alat, ambil bahan dari studio
  kt.py bangun                   naskah.json → suara, tata waktu, adegan (boleh diulang; suara yang sama tidak diminta lagi)
  kt.py gambar [t1,t2,…]         cuplikan → lembar.jpg (tanpa argumen: 3 per adegan)
  kt.py render                   video lengkap + campuran suara (jalankan di latar belakang; ±10 menit)
  kt.py kirim                    kirim hasil ke studio
  kt.py lapor PERSEN "pesan"     kabari pengguna
  kt.py gagal "alasan"           berhenti dan beri tahu pengguna
"""
import argparse, hashlib, json, math, os, shutil, subprocess, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent; STUDIO = HERE.parent; KT = STUDIO.parent
KERJA = Path(os.environ.get("KT_KERJA") or "/tmp/kt-claude"); STATE = KERJA / "sambungan.json"; NASKAH = KERJA / "naskah.json"; EP = "ep01"
os.environ["KT_DATA"] = str(KERJA / "data")

def sh(cmd, **k): return subprocess.run(cmd, check=True, **k)
def stop(msg): sys.exit("BERHENTI: " + msg)

def in_venv():
    """Jalankan ulang di dalam studio/.venv bila sudah ada."""
    py = STUDIO / ".venv" / "bin" / "python"
    if py.exists() and Path(sys.prefix).resolve() != (STUDIO / ".venv").resolve(): os.execv(str(py), [str(py), str(Path(__file__).resolve()), *sys.argv[1:]])

def siapkan():
    if not (STUDIO / ".venv" / "bin" / "python").exists():
        print("menyiapkan Python …", flush=True); sh([sys.executable, "-m", "venv", str(STUDIO / ".venv")]); sh([str(STUDIO / ".venv/bin/pip"), "install", "-q", "-r", str(STUDIO / "requirements.txt")])
    if not (KT / "node_modules" / "three").exists(): print("menyiapkan three.js …", flush=True); sh(["npm", "ci", "--no-audit", "--no-fund", "--silent"], cwd=KT)
    if subprocess.run(["node", "-e", "require('playwright')"], cwd=KT, capture_output=True).returncode:
        print("menyiapkan browser …", flush=True); sh(["npm", "install", "--no-save", "--no-audit", "--no-fund", "--silent", "playwright@1.63"], cwd=KT); sh(["npx", "--no-install", "playwright", "install", "--with-deps", "chromium"], cwd=KT)
    kurang = [p for p, b in (("ffmpeg", "ffmpeg"), ("espeak-ng", "espeak-ng")) if not shutil.which(b)]
    if kurang:
        print("memasang", *kurang, "…", flush=True); root = [] if os.geteuid() == 0 else ["sudo"]
        subprocess.run([*root, "apt-get", "update", "-qq"]); sh([*root, "apt-get", "install", "-y", "-qq", *kurang], stdout=subprocess.DEVNULL)

# ---------- hubungan ke studio ----------
def state():
    if not STATE.exists(): stop("belum dimulai; jalankan `kt.py mulai …` dulu")
    return json.loads(STATE.read_text())

def panggil(method, path="", *, tries=4, timeout=60, **k):
    import requests
    st = state(); url = f"{st['url']}/api/claude/run/{st['job']}{path}"; err = ""
    for n in range(tries):
        try: r = requests.request(method, url, headers={"Authorization": f"Bearer {st['token']}"}, timeout=timeout, **{a: (b() if callable(b) else b) for a, b in k.items()})
        except requests.RequestException as e:
            err = f"studio tidak bisa dihubungi ({e.__class__.__name__})"; time.sleep(2 ** n * 2); continue
        if r.status_code == 410: stop("pengguna membatalkan job ini atau waktunya habis. Berhenti bekerja.")
        if r.status_code < 500: return r
        err = f"studio menjawab {r.status_code}"; time.sleep(2 ** n * 2)
    raise ConnectionError(err + f". Pastikan domain {st['url']} ada di Allowed domains pada environment routine.")

def pesan(r):
    try: return r.json().get("error") or r.text[:300]
    except ValueError: return r.text[:300]

def lapor(persen, teks):
    try: panggil("POST", "/progress", tries=2, json={"progress": persen, "message": teks})
    except ConnectionError as e: print("kabar tidak terkirim:", e)

# ---------- episode ----------
def ruang():
    sys.path.insert(0, str(STUDIO)); from workspace import provision
    return provision(KERJA / "data" / "ws")

def baca_naskah():
    import ai as AI, db as DB
    try: n = json.loads(NASKAH.read_text())
    except (OSError, ValueError) as e: stop(f"naskah.json tidak bisa dibaca: {e}")
    salah = []
    if not str(n.get("title") or "").strip(): salah.append("title kosong")
    if len(n.get("title") or "") > 80: salah.append("title lebih dari 80 karakter")
    for i, b in enumerate(n.get("beats") or []):
        if b.get("label") not in ("hook", "konflik", "penutup"): salah.append(f"beats[{i}].label harus hook/konflik/penutup")
        if not 1 <= len(b.get("content") or "") <= AI.BEAT_MAX: salah.append(f"beats[{i}].content harus 1–{AI.BEAT_MAX} karakter")
    if not n.get("beats"): salah.append("beats kosong")
    if not n.get("scenes"): salah.append("scenes kosong")
    pilihan = {"place": DB.PLACES, "shot": DB.SHOTS, "mood": ["senyum", "senang", "kaget", "serius"], "beat_label": ["hook", "konflik", "penutup"]}
    for i, sc in enumerate(n.get("scenes") or []):
        for key, ok in pilihan.items():
            if sc.get(key) not in ok: salah.append(f"scenes[{i}].{key} harus salah satu dari {'/'.join(ok)}")
        if not isinstance(sc.get("duration"), (int, float)) or sc["duration"] <= 0: salah.append(f"scenes[{i}].duration harus angka (detik)")
        if len(sc.get("dialogue") or []) > 4: salah.append(f"scenes[{i}] punya lebih dari 4 dialog; pecah jadi dua adegan")
        for d in sc.get("dialogue") or []:
            if d.get("speaker") not in DB.CAST: salah.append(f"scenes[{i}] speaker harus salah satu dari {'/'.join(DB.CAST)}")
            if not 1 <= len(d.get("text") or "") <= 160: salah.append(f"scenes[{i}] dialog harus 1–160 karakter")
    if salah: stop("naskah.json perlu diperbaiki:\n- " + "\n- ".join(salah))
    n["scenes"] = AI.normalize_scenes(n["scenes"], sum(float(s["duration"]) for s in n["scenes"])); return n

def cmd_mulai(a):
    if not a.url.startswith("https://") and "127.0.0.1" not in a.url: stop("alamat studio harus https")
    siapkan()
    if STATE.exists() and json.loads(STATE.read_text()).get("job") != a.job: shutil.rmtree(KERJA)
    KERJA.mkdir(parents=True, exist_ok=True); STATE.touch(mode=0o600); STATE.write_text(json.dumps({"url": a.url.rstrip("/"), "job": a.job, "token": a.token})); in_venv(); lanjut_mulai()

def lanjut_mulai():
    try: r = panggil("GET")
    except ConnectionError as e: stop(str(e))
    if r.status_code != 200: stop(f"studio menolak: {pesan(r)}")
    b = r.json()
    if b["mode"] == "tes": print("Mode tes: sambungan berhasil." if panggil("POST", "/result").ok else "Mode tes: gagal"); return
    (KERJA / "bahan.json").write_text(json.dumps(b, ensure_ascii=False, indent=2))
    if b["mode"] == "storyboard" and not NASKAH.exists():
        sl = b.get("storyline") or {"title": b["project"]["title"], "summary": "", "beats": [{"label": "hook", "content": b["project"]["idea"][:400] or b["project"]["title"], "duration": 5}]}
        NASKAH.write_text(json.dumps({**sl, "scenes": b["storyboard"]["scenes"]}, ensure_ascii=False, indent=2))
    ruang(); lapor(5, "Claude mulai bekerja"); print(f"Siap. Mode: {b['mode']}\nBahan : {KERJA}/bahan.json\nNaskah: {NASKAH}{' (sudah terisi dari storyboard)' if NASKAH.exists() else ' (tulis dulu)'}")

def cmd_bangun(a):
    w = ruang(); n = baca_naskah(); st = state(); target = json.loads((KERJA / "bahan.json").read_text())["project"]["target_duration"]
    import generate, tts; from editor import ffprobe_dur, synth_to_vo
    simpan = KERJA / "suara"; simpan.mkdir(exist_ok=True); catat = []
    def say(text, speaker, out):
        f = simpan / f"{hashlib.sha1(f'{speaker}|{text}'.encode()).hexdigest()[:16]}.wav"
        if not f.exists():
            try: r = panggil("POST", "/tts", json={"speaker": speaker, "text": text}); ok = r.ok and r.headers.get("content-type", "").startswith("audio/")
            except ConnectionError: ok = False
            if ok: f.write_bytes(r.content); f.with_suffix(".txt").write_text(r.headers.get("X-TTS-Provider", "studio"))
            else: catat.append(text[:40]); prov, dur = synth_to_vo(w, text, tts.normalize_profile(w.load_voices().get(speaker) or {}), out, "espeak"); return prov, dur
        shutil.copy(f, out); return f.with_suffix(".txt").read_text(), ffprobe_dur(out)
    ex = w.ep_dir(EP) / "extras.js"
    if not ex.exists(): ex.parent.mkdir(exist_ok=True); shutil.copy(HERE / "extras.contoh.js", ex)
    for old in w.vo_dir.glob(f"{EP}_*.wav"): old.unlink()
    tl, story = generate.build_episode(w, EP, n["title"].strip(), n["scenes"], say=say, target=target, log=print, extras=True)
    (KERJA / "adegan.json").write_text(json.dumps(story["scenes"]))
    print(f"\nTATA WAKTU ({tl['duration']} dtk, target {target} dtk)")
    for i, sc in enumerate(story["scenes"]):
        print(f"adegan {i}: {sc['t0']}–{sc['t1']} · {sc['place']}/{sc['shot']}/{sc['mood']} · {sc['title']}")
        for v in tl["vo"]:
            if sc["t0"] <= v["t"] < sc["t1"]: print(f"   {v['t']:6.2f}  {v['speaker']}: {v['text']}")
    print(f"logo: {story['logo_t']}\nProperti & gerak khusus: {ex}")
    if tl["duration"] > target * 1.3 + 3: print(f"PERHATIAN: jauh lebih panjang dari target. Pendekkan dialognya lalu jalankan `bangun` lagi.")
    if catat: print(f"PERHATIAN: {len(catat)} baris memakai suara cadangan karena studio tidak memberi suara.")

def perlu_episode():
    w = ruang(); d = w.ep_dir(EP)
    if not (d / "scene.js").exists(): stop("jalankan `kt.py bangun` dulu")
    return w, d

def cmd_gambar(a):
    w, d = perlu_episode(); out = KERJA / "cuplikan"; shutil.rmtree(out, ignore_errors=True)
    adegan = json.loads((KERJA / "adegan.json").read_text())
    ts = [float(x) for x in a.waktu.split(",")] if a.waktu else [round(s["t0"] + (s["t1"] - s["t0"]) * f, 2) for s in adegan for f in (0.2, 0.5, 0.85)]
    r = subprocess.run(["node", "render.js", "stills", EP, ",".join(map(str, ts)), str(out)], cwd=w.root, capture_output=True, text=True); log = r.stdout + r.stderr
    if r.returncode or "PAGE ERROR" in log or "CONSOLE" in log: stop("adegan bermasalah, periksa extras.js:\n" + log[-3000:])
    kolom = min(6, len(ts)); baris = math.ceil(len(ts) / kolom); lembar = KERJA / "lembar.jpg"
    for i, t in enumerate(ts): shutil.copy(out / f"t{t:.2f}.jpg", out / f"urut{i:03d}.jpg")
    sh(["ffmpeg", "-y", "-loglevel", "error", "-i", str(out / "urut%03d.jpg"), "-vf", f"scale=300:534,tile={kolom}x{baris}:padding=4:color=white", "-frames:v", "1", str(lembar)])
    for f in out.glob("urut*.jpg"): f.unlink()
    print(f"{lembar}  ({kolom}×{baris}; urutan kiri→kanan, atas→bawah)\nwaktu: {', '.join(map(str, ts))}\nukuran penuh: {out}/")

def cmd_render(a):
    from editor import do_mix  # noqa: E402  (butuh sys.path dari ruang())
    w, d = perlu_episode(); dur = json.loads((d / "timeline.json").read_text())["duration"]; maju = {}; masalah = []
    def jalan(nama, extra):
        p = subprocess.Popen(["node", "render.js", "video", EP, str(d / f"{EP}_{nama}.mp4"), "0", str(dur), *extra], cwd=w.root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in p.stdout:
            if line.startswith("frame "): x, y = line.split()[1].split("/"); maju[nama] = int(x) / max(1, int(y))
            elif "ERROR" in line or "CONSOLE" in line: masalah.append(line.strip())
        if p.wait(): masalah.append(f"render {nama} gagal ({p.returncode})")
        maju[nama] = 1
    th = [threading.Thread(target=jalan, args=x) for x in (("silent", []), ("clean", ["--clean"]))]; [t.start() for t in th]; n = 0
    while any(t.is_alive() for t in th):
        time.sleep(5); n += 1
        if n % 6 == 0: p = sum(maju.values()) / 2; print(f"render {p:.0%}", flush=True); lapor(45 + 45 * p, f"merender video {p:.0%}")
    if masalah: stop("render bermasalah:\n" + "\n".join(masalah[:10]))
    print(do_mix(w, EP)); shutil.copy(d / f"{EP}_studio_mix.mp4", d / f"{EP}_final.mp4"); print(f"SELESAI: {d}/{EP}_final.mp4")

def cmd_kirim(a):
    import episodes_io as EIO
    w, d = perlu_episode(); n = baca_naskah(); hasil = d / f"{EP}_studio_mix.mp4"
    if not hasil.exists(): stop("jalankan `kt.py render` dulu")
    baru = max((d / f).stat().st_mtime for f in ("scene.js", "extras.js", "timeline.json"))
    if (d / f"{EP}_silent.mp4").stat().st_mtime < baru: stop("adegan berubah setelah render terakhir; render lagi")
    lapor(94, "mengirim hasil ke studio"); z = KERJA / "paket.zip"; z.write_bytes(EIO.export_zip(w.root, EP, n["title"], include_lib=False, include_renders=True))
    meta = json.dumps({k: n.get(k) for k in ("title", "summary", "beats", "scenes")}, ensure_ascii=False)
    r = panggil("POST", "/result", timeout=600, files=lambda: {"file": ("paket.zip", z.read_bytes(), "application/zip")}, data={"meta": meta})
    if not r.ok: stop(f"studio menolak paket: {pesan(r)}")
    print(f"TERKIRIM: {r.json()['ep']}, {r.json()['duration']} dtk")

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="cmd", required=True)
    m = sp.add_parser("mulai"); [m.add_argument(f"--{x}", required=True) for x in ("url", "mode", "job", "token")]
    sp.add_parser("bangun"); sp.add_parser("gambar").add_argument("waktu", nargs="?"); sp.add_parser("render"); sp.add_parser("kirim")
    l = sp.add_parser("lapor"); l.add_argument("persen", type=float); l.add_argument("pesan"); sp.add_parser("gagal").add_argument("alasan")
    a = ap.parse_args()
    if a.cmd == "mulai": return cmd_mulai(a)
    in_venv(); ruang() if a.cmd not in ("lapor", "gagal") else None
    if a.cmd == "lapor": lapor(a.persen, a.pesan)
    elif a.cmd == "gagal": r = panggil("POST", "/fail", json={"error": a.alasan}); print("dilaporkan" if r.ok else pesan(r))
    else: {"bangun": cmd_bangun, "gambar": cmd_gambar, "render": cmd_render, "kirim": cmd_kirim}[a.cmd](a)

if __name__ == "__main__": main()
