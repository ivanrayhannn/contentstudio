"""Penjaga sistem desain (studio/docs/desain.md): di luar :root, jarak, huruf, radius, bayangan, dan warna hanya boleh memakai token.
Jalankan: python3 studio/tests/design_test.py"""
import re, sys
from pathlib import Path
ST = Path(__file__).resolve().parents[1] / "static"
fails = 0; n = 0
def check(name, bad):
    global fails, n; n += 1; fails += bool(bad); print("❌" if bad else "✅", name, *(f"\n     {b}" for b in list(bad)[:12]))
css = re.sub(r"/\*.*?\*/", "", (ST / "style.css").read_text(), flags=re.S)
root = re.search(r":root\{(.*?)\n\}", css, re.S)[1]; tok = dict(re.findall(r"(--[\w-]+):([^;}]+)", root))
body = re.sub(r"@font-face\{[^}]*\}|:root\{[^}]*\}|url\([^)]*\)", "", css)
decl = [(sel.strip(), p, v) for sel, blk in re.findall(r"([^{}]+)\{([^{}]*)\}", body) for p, v in re.findall(r"([\w-]+)\s*:\s*([^;]+)", blk)]
SPACE = r"(0|auto|var\(--s[1-7]\)|calc\(-1\*var\(--s[1-7]\)\)|-1px)"

check("skala jarak 4/8/12/16/24/32/48", [] if [tok[f"--s{i}"] for i in range(1, 8)] == ["4px", "8px", "12px", "16px", "24px", "32px", "48px"] else ["token --s1..--s7 berubah"])
check("tinggi baris huruf kelipatan 4", [f"--t{i}: {tok[f'--t{i}']}" for i in range(1, 6) if int(re.search(r"/(\d+)px", tok[f"--t{i}"])[1]) % 4])
check("margin, padding, gap hanya dari token", [f"{s} {{{p}:{v}}}" for s, p, v in decl if re.fullmatch(r"(margin|padding|(row-|column-)?gap)(-\w+)*", p) and not re.fullmatch(rf"{SPACE}( {SPACE})*", v.strip())])
check("ukuran huruf hanya dari token", [f"{s} {{{p}:{v}}}" for s, p, v in decl if (p == "font" and "var(--t" not in v) or (p == "font-size" and v.strip() not in {tok[f"--t{i}"].split("/")[0] for i in range(1, 6)})])
check("radius hanya dari token", [f"{s} {{{p}:{v}}}" for s, p, v in decl if p == "border-radius" and not re.fullmatch(r"0|var\(--(r[123]|full)\)", v.strip())])
check("bayangan hanya dari token", [f"{s} {{{p}:{v}}}" for s, p, v in decl if p == "box-shadow" and not re.fullmatch(r"none|var\(--(e1|ring)\)", v.strip())])
check("warna hanya dari token", [f"{s} {{{p}:{v}}}" for s, p, v in decl if re.search(r"#[0-9a-f]{3,8}\b|rgba?\(|hsl", v, re.I)])
check("tanpa gradasi hiasan", [f"{s} {{{p}}}" for s, p, v in decl if "gradient" in v])
check("semua token dipakai", [t for t in tok if f"var({t})" not in css and not t.startswith("--c-") and not any(t in f.read_text() for f in ST.glob("*.js"))])

def lum(h): c = [int((h[1:] if len(h) == 7 else "".join(x * 2 for x in h[1:]))[i:i + 2], 16) / 255 for i in (0, 2, 4)]; c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]; return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def ratio(a, b): a, b = sorted((lum(tok[a]), lum(tok[b])), reverse=True); return (a + .05) / (b + .05)
pairs = [(f, b) for f in ("--ink", "--mut", "--accent") for b in ("--canvas", "--surface", "--well", "--accent-bg")] + [(f, "--surface") for f in ("--good", "--warn", "--bad")] + [("--bad", "--bad-bg"), ("--on", "--accent"), ("--on", "--bad"), ("--on", "--night"), ("--on-night", "--night"), ("--accent-press", "--accent-bg")]
check("kontras teks minimal 4,5 banding 1", [f"{f} di atas {b}: {ratio(f, b):.2f}" for f, b in pairs if ratio(f, b) < 4.5])

pages = {f.name: f.read_text() for f in [*ST.glob("*.html"), *ST.glob("*.js")]}
icons = set(re.findall(r"^\.ic-([a-z]+)\{", (ST / "icons.css").read_text(), re.M)); used = {i for t in pages.values() for i in re.findall(r"\bic ic-([a-z]+)", t)}
check("setiap ikon ada dan dipakai", sorted(used ^ icons))
check("tidak ada style= di halaman (kecuali posisi yang dihitung)", [f"{f}: {m}" for f, t in pages.items() for m in re.findall(r'style="[^"]*"', t) if not re.fullmatch(r'style="(display:none|((left|width|height|top):[^;"]*;?)+)"', m)])
check("tidak ada confirm()/prompt()/alert() bawaan browser", [f"{f}: {m}" for f, t in pages.items() for m in re.findall(r"(?<![\w.])(?:confirm|prompt|alert)\(", t)])
check("tombol ikon punya nama untuk pembaca layar", [f"{f}: {m[:90]}" for f, t in pages.items() for m in re.findall(r'<button[^>]*>\s*<i class="ic[^>]*></i>\s*</button>', t) if "aria-label" not in m])
print(f"\n{n - fails} lulus, {fails} gagal"); sys.exit(1 if fails else 0)
