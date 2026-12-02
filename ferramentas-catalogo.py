# -*- coding: utf-8 -*-
"""BASE (planilha do Avalia) -> produtos.json da vitrine.
Agrupa variantes por modelo+armazenamento+condicao e junta as cores."""
import json, re, sys, unicodedata

CORES = {
    "PRETO":"#1C1C1E","BRANCO":"#F2F1EC","AZUL":"#2B4C7E","BORDO":"#6E2639",
    "LARANJA":"#C8622A","VERDE":"#A8C3A0","LAVANDER":"#C9BFE0","LAVANDA":"#C9BFE0",
    "PRATA":"#D8DADC","DOURADO":"#D8C08A","ROXO":"#6B5B8E","ROSA":"#E7C3C6",
    "AMARELO":"#E6C84F","VERMELHO":"#A32B2B","GRAFITE":"#4A4A4C","TITANIO":"#9E9A93",
}
CORES_RX = re.compile(r"\b(" + "|".join(CORES) + r")\b")

def titulo(s):
    if not s: return s
    def f(p):
        up = {"SE","XR","XS","GB","TB","NFC","CPO","MM","JBL","SL","HD"}
        u = p.upper()
        if u in up: return u
        if any(ch.isdigit() for ch in p): return u       # 16E, 15C, M5, A07, 17T, X8
        return p.capitalize()
    return " ".join(f(p) for p in s.split())

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii","ignore").decode()
    return re.sub(r"[^a-z0-9]+","-", s.lower()).strip("-")

def parse(it):
    nome = re.sub(r"\s+"," ", it["n"].strip())
    up   = nome.upper()
    g    = it["g"]
    obs  = []
    tags = []

    pol = bool(re.search(r"POLEGADAS?", up))             # só então o número é polegada
    up = up.replace("S/ MICROFONE","SEM MICROFONE").replace("C/ MICROFONE","COM MICROFONE")
    cpo = " CPO" in (" "+up)
    if cpo: up = up.replace(" CPO","")
    if "BATERIA TROCADA" in up:
        obs.append("bateria trocada"); up = up.replace("BATERIA TROCADA","")
    if "SEMI NOVO" in up or "SEMINOVO" in up:
        it = dict(it, semi=True); up = up.replace("SEMI NOVO","").replace("SEMINOVO","")
    if "LANCAMENTO" in up or "LANÇAMENTO" in up:
        tags.append("Lançamento"); up = re.sub(r"LAN[ÇC]AMENTO","",up)
    for t in ("5G","NFC"):
        if re.search(r"\b"+t+r"\b", up): tags.append(t)

    # armazenamento: 512GB, 1TB, 256/8GB, 512G
    arm = ""
    m = re.search(r"\b(\d{3,4})\s*(?:GB)?\s*/\s*(\d{1,2})\s*(?:GB|R)?\b", up)   # 512/12GB, 256GB/4
    if m:
        arm, ram0 = m.group(1)+"GB", m.group(2)+"GB RAM"
        up = up.replace(m.group(0), " ")
    else:
        ram0 = ""
    m = None if arm else re.search(r"\b(\d+)\s*(TB)\b", up)
    if m: arm = m.group(1)+"TB"
    elif not arm:
        m = re.search(r"\b(\d{2,4})\s*G[B]?\b", up)
        if m: arm = m.group(1)+"GB"
    # RAM: "8R", "/8R", "256/8GB", "8GB" depois da barra
    ram = ram0
    m = None if ram else re.search(r"/\s*(\d{1,2})\s*(?:GB|R)\b", up) or re.search(r"\b(\d{1,2})\s*R\b", up)
    if m: ram = m.group(1)+"GB RAM"

    cor = ""
    m = CORES_RX.search(up)
    if m: cor = m.group(1)

    # limpa tokens já consumidos
    resto = up
    for pat in (r"\b\d+\s*TB\b", r"\b\d{2,4}\s*G[B]?\b", r"/\s*\d{1,2}\s*(?:GB|R)\b",
                r"\b\d{1,2}\s*R\b", r"\b5G\b", r"\bNFC\b", r"\bPOLEGADAS?\b", r"\bTABLET\b"):
        resto = re.sub(pat, " ", resto)
    if cor: resto = CORES_RX.sub(" ", resto)
    resto = re.sub(r"[\/,]+"," ", resto)
    resto = re.sub(r"\s+"," ", resto).strip()

    marca, categoria = "Apple", g
    if g == "iPhone":
        if resto.startswith("MACBOOK"):
            categoria = "Mac";   modelo = titulo(resto).replace("Macbook","MacBook")
        else:
            categoria = "iPhone"
            r = re.sub(r"^IPHONE\s*","", resto).strip()
            r = re.sub(r"^17\s+AIR$","AIR", r)          # "17 AIR" é o iPhone Air
            modelo = "iPhone " + titulo(r) if r else "iPhone"
    elif g == "Apple Watch":
        categoria = "Apple Watch"
        r = re.sub(r"^APPLE WATCH\s*","", resto).strip()
        mm = re.search(r"\b(\d{2})\s*MM\b", r)
        if mm: r = re.sub(r"\b\d{2}\s*MM\b","", r).strip()
        modelo = ("Apple Watch " + titulo(r)).strip()
        if mm: arm = mm.group(1)+"mm"
    elif g == "iPad":
        categoria = "iPad"
        r = re.sub(r"^IPAD\s*","", resto).strip()
        if pol: r = re.sub(r"\b(\d{1,2}(?:[.,]\d)?)$", r'\1 pol', r)
        modelo = ("iPad " + titulo(r)).strip()
    elif g == "JBL":
        marca, categoria = "JBL", "Som"
        modelo = "JBL " + titulo(resto)
    else:                                                # Xiaomi / Realme / Moto / Samsung
        r = resto
        if r.startswith("MOTO"):
            marca, modelo = "Motorola", titulo(r)
        elif r.startswith("GALAXY") or re.match(r"^A\d{2}\b", r) or r.startswith("M21"):
            marca = "Samsung"
            modelo = titulo(r if r.startswith("GALAXY") else "GALAXY "+r)
        elif r.startswith("REALME") or r.startswith("REAME"):
            marca = "Realme"; modelo = titulo(re.sub(r"^REAME","REALME", r))
        else:
            marca = "Xiaomi"
            if r.startswith("NOTE"):  r = "REDMI " + r
            if r.startswith("MI "):   r = "XIAOMI " + r[3:]
            modelo = titulo(r)
        if pol: modelo = re.sub(r"\b(\d{1,2}(?:[.,]\d)?)$", r'\1 pol', modelo)
        categoria = "Tablet" if re.search(r"\bPAD\b", r) else "Android"

    modelo = re.sub(r"\s+"," ", modelo).strip().replace(" Pol", "\u201d").replace(" pol", "\u201d")
    cond = "Seminovo" if it["semi"] else ("CPO" if cpo else "Lacrado")
    return dict(marca=marca, categoria=categoria, modelo=modelo, arm=arm, ram=ram,
                cor=cor, cond=cond, tags=tags, obs=obs, preco=it["p"])

def main(entrada, saida):
    base = json.load(open(entrada, encoding="utf-8"))
    cards = {}
    sem_preco = []
    for it in base:
        if it["p"] <= 0:
            sem_preco.append(it["n"]); continue
        p = parse(it)
        k = (p["modelo"], p["arm"], p["cond"])
        c = cards.setdefault(k, dict(
            id=slug("-".join(x for x in (p["modelo"], p["arm"], p["cond"]) if x)),
            marca=p["marca"], categoria=p["categoria"], modelo=p["modelo"],
            arm=p["arm"], ram=p["ram"], cond=p["cond"], tags=[], obs=[],
            cores=[], preco=p["preco"], fotos={}))
        c["preco"] = min(c["preco"], p["preco"])
        if p["ram"] and not c["ram"]: c["ram"] = p["ram"]
        for t in p["tags"]:
            if t not in c["tags"]: c["tags"].append(t)
        for o in p["obs"]:
            if o not in c["obs"]: c["obs"].append(o)
        if p["cor"]:
            nomes = [x["nome"] for x in c["cores"]]
            if p["cor"] not in nomes:
                c["cores"].append(dict(nome=titulo(p["cor"]).capitalize(),
                                       hex=CORES[p["cor"]], preco=p["preco"]))
    # ---- um card por MODELO + CONDIÇÃO; capacidade e cor viram variantes ----
    ORDEM_ARM = lambda a: (0 if not a else
        (int(re.sub(r"\D","",a) or 0) * (1024 if a.endswith("TB") else 1)))
    # a cor que a Apple põe em primeiro lugar no lançamento é a cara do modelo
    ASSINATURA = {
        "iPhone 18 Pro":"Bordo", "iPhone 18 Pro Max":"Bordo",
        "iPhone 17 Pro":"Laranja", "iPhone 17 Pro Max":"Laranja",
        "iPhone 17":"Lavander", "iPhone 17E":"Rosa",
        "iPhone Air":"Azul", "iPhone Duo":"Branco", "iPhone 16":"Azul",
    }
    grupos = {}
    for c in cards.values():
        k = (c["modelo"], c["cond"])
        g = grupos.setdefault(k, dict(
            id=slug(c["modelo"] + "-" + c["cond"]), marca=c["marca"],
            categoria=c["categoria"], modelo=c["modelo"], cond=c["cond"],
            ram=c["ram"], tags=[], obs=[], cores=[], variantes=[], fotos={}))
        if c["cores"]:
            for cor in c["cores"]:
                g["variantes"].append(dict(arm=c["arm"], cor=cor["nome"], preco=cor["preco"]))
                if cor["nome"] not in [x["nome"] for x in g["cores"]]:
                    g["cores"].append(dict(nome=cor["nome"], hex=cor["hex"]))
        else:
            g["variantes"].append(dict(arm=c["arm"], cor="", preco=c["preco"]))
        if c["ram"] and not g["ram"]: g["ram"] = c["ram"]
        for t in c["tags"]:
            if t not in g["tags"]: g["tags"].append(t)
        for o in c["obs"]:
            if o not in g["obs"]: g["obs"].append(o)

    cards = {}
    for k, g in grupos.items():
        g["variantes"].sort(key=lambda v: (ORDEM_ARM(v["arm"]), v["cor"]))
        g["preco"] = min(v["preco"] for v in g["variantes"])
        g["precoMax"] = max(v["preco"] for v in g["variantes"])
        # capacidades distintas, na ordem de tamanho
        vistos, arms = set(), []
        for v in g["variantes"]:
            if v["arm"] not in vistos: vistos.add(v["arm"]); arms.append(v["arm"])
        g["arms"] = arms
        # a cor de lançamento vem primeiro na lista de cores
        assin = ASSINATURA.get(g["modelo"])
        if assin and assin in [x["nome"] for x in g["cores"]]:
            g["cores"].sort(key=lambda x: 0 if x["nome"] == assin else 1)
            g["assinatura"] = assin
        cards[k] = g

    CATW = {"iPhone":0,"Android":1,"iPad":2,"Tablet":3,"Apple Watch":4,"Mac":5,"Som":6}
    CONDW = {"Lacrado":0,"CPO":1,"Seminovo":2}
    def rank(c):
        """iPhone se ordena por geração; o resto, do mais caro para o mais barato.
        Em Android o número do nome não é geração — Poco C85 e Realme Note 70
        furavam a fila na frente dos topo de linha."""
        if c["categoria"] == "iPhone":
            m = re.search(r"\b(\d{1,2})\b", c["modelo"])
            ger = float(m.group(1)) if m else 0.0
            if "Duo" in c["modelo"]: ger = 17.5
            elif ger and ger < 10: ger += 10          # SE 2, XR e afins no fim
            bloco = int((99 - ger) * 10)
            resto = min(int(c["preco"] / 200), 99)
        else:
            bloco = min(int((30000 - c["preco"]) / 320), 990)
            resto = 0
        return (CATW.get(c["categoria"], 9) * 10000000
                + bloco * 10000
                + CONDW.get(c["cond"], 3) * 100
                + resto)

    for c in cards.values(): c["rank"] = rank(c)
    out = sorted(cards.values(), key=lambda c: c["rank"])
    json.dump(out, open(saida,"w",encoding="utf-8"), ensure_ascii=False, indent=1)
    print("cards:", len(out), "| itens sem preço ignorados:", len(sem_preco))
    from collections import Counter
    print("por categoria:", dict(Counter(c["categoria"] for c in out)))
    print("por condição:", dict(Counter(c["cond"] for c in out)))
    print("sem preço:", ", ".join(sem_preco[:20]))

main(sys.argv[1], sys.argv[2])
