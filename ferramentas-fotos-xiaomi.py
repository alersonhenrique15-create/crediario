# -*- coding: utf-8 -*-
"""Procura o render oficial de cada Xiaomi/Redmi/POCO nas páginas de specs do mi.com."""
import io, json, re, subprocess, sys, unicodedata, os
from PIL import Image

modelos = json.load(open(sys.argv[1], encoding="utf-8"))
dest = sys.argv[2]; os.makedirs(dest, exist_ok=True)

def slug(m):
    s = unicodedata.normalize("NFKD", m).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s

def candidatos(m):
    b = slug(m)
    c = [b, b + "-5g"]
    if b.endswith("-4g"): c.insert(0, b[:-3])
    b2 = re.sub(r"-\d{1,2}(-\d)?$", "", b)        # tira polegada do fim (pad-2-11)
    if b2 != b: c += [b2, b2 + "-5g"]
    return list(dict.fromkeys(c))

def baixa(u):
    r = subprocess.run(["curl", "-sSL", "-m", "30", "-o", "-", u], capture_output=True)
    return r.stdout if r.returncode == 0 else b""

RX = re.compile(r'i0[0-9]\.appmifile\.com/[^"\'\\ ]{20,160}\.(?:png|jpg|webp)')
resultado, falhou = {}, []
for m in modelos:
    achou = None
    for c in candidatos(m):
        html = baixa(f"https://www.mi.com/global/{c}/specs/").decode("utf-8", "replace")
        if len(html) < 60000: continue                 # página de 404
        urls = [u for u in dict.fromkeys(RX.findall(html))
                if not re.search(r"logo|favicon|icon|btn|avatar|404|maskable", u)]
        melhor = None
        for u in urls[:14]:
            dados = baixa("https://" + u)
            if len(dados) < 20000: continue
            try: im = Image.open(io.BytesIO(dados))
            except Exception: continue
            w, h = im.size
            if w < 700: continue
            quadrado = 0.78 <= w / h <= 1.3
            nota = (0 if quadrado else 1, -w)          # quadrado grande primeiro
            if melhor is None or nota < melhor[0]: melhor = (nota, dados, (w, h), u)
        if melhor:
            achou = (c, melhor); break
    if not achou: falhou.append(m); continue
    c, (_, dados, tam, u) = achou
    im = Image.open(io.BytesIO(dados))
    im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
    if im.mode == "RGBA":
        bb = im.getbbox()
        if bb: im = im.crop(bb)
    im.thumbnail((440, 540), Image.LANCZOS)
    nome = slug(m) + ".webp"
    im.save(os.path.join(dest, nome), "WEBP", quality=86, method=6)
    resultado[m] = nome
    print(f"  {m:26s} <- {c:26s} {tam[0]}x{tam[1]}")
json.dump(resultado, open(os.path.join(dest, "_mapa.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print(f"\n{len(resultado)} com foto | {len(falhou)} sem: {', '.join(falhou)}")
