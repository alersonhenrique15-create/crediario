# -*- coding: utf-8 -*-
"""Troca o preço de venda da planilha embutida (antiga) pelo da tabela
publicada em precos.json, que é a atual. Sai um base atualizado."""
import json, re, sys, unicodedata
from collections import Counter

base = json.load(open(sys.argv[1], encoding="utf-8"))
pj   = json.load(open(sys.argv[2], encoding="utf-8"))

def ch(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    s = re.sub(r"^iphone ", "", s)
    return re.sub(r"\s+", " ", s)

CORES = ("preto","branco","azul","bordo","laranja","verde","lavander","prata",
         "dourado","roxo","rosa","amarelo","vermelho","grafite","titanio")
def semCor(c):
    p = c.split()
    return " ".join(x for x in p if x not in CORES)

exato, porModelo = {}, {}
for k, v in pj["itens"].items():
    nome, cond = k.rsplit("|", 1)
    exato[(ch(nome), cond)] = v
    porModelo.setdefault((semCor(ch(nome)), cond), []).append(v)

conta = Counter()
for b in base:
    cond = "s" if b["semi"] else "n"
    k = (ch(b["n"]), cond)
    antigo = b["p"]
    if k in exato:
        b["p"] = exato[k]; conta["exato"] += 1
    else:
        k2 = (semCor(ch(b["n"])), cond)
        if k2 in porModelo:
            b["p"] = min(porModelo[k2]); conta["por modelo"] += 1
        else:
            conta["mantido (fora da tabela)"] += 1
            b["precoAntigo"] = True
            continue
    if abs(b["p"] - antigo) > 0.01: conta["mudou de valor"] += 1

json.dump(base, open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("tabela publicada em:", pj["em"][:10])
for k, v in conta.items(): print(f"  {k}: {v}")
fora = [b for b in base if b.get("precoAntigo")]
print("\nsem preço novo (segue o de 04/11), por grupo:",
      dict(Counter(b["g"] for b in fora)))
cpo = [b for b in fora if " CPO" in (" " + b["n"].upper())]
print("desses, CPO:", len(cpo), "— a tabela publicada só traz novo (|n) e seminovo (|s)")
