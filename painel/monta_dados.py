"""Monta painel/dados.json, que alimenta o painel, a partir das tabelas de dados/.

Nenhum número é digitado aqui: tudo sai dos CSVs. Os percentuais usam como base os vínculos analisados,
isto é, os que têm correspondência entre a CBO e a lista de ocupações da OIT.

    python painel/monta_dados.py
"""
import csv
import json
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "dados"

ESTADOS = {
    "AC": ("Acre", "Norte"), "AL": ("Alagoas", "Nordeste"), "AM": ("Amazonas", "Norte"), "AP": ("Amapá", "Norte"),
    "BA": ("Bahia", "Nordeste"), "CE": ("Ceará", "Nordeste"), "DF": ("Distrito Federal", "Centro-Oeste"),
    "ES": ("Espírito Santo", "Sudeste"), "GO": ("Goiás", "Centro-Oeste"), "MA": ("Maranhão", "Nordeste"),
    "MG": ("Minas Gerais", "Sudeste"), "MS": ("Mato Grosso do Sul", "Centro-Oeste"), "MT": ("Mato Grosso", "Centro-Oeste"),
    "PA": ("Pará", "Norte"), "PB": ("Paraíba", "Nordeste"), "PE": ("Pernambuco", "Nordeste"), "PI": ("Piauí", "Nordeste"),
    "PR": ("Paraná", "Sul"), "RJ": ("Rio de Janeiro", "Sudeste"), "RN": ("Rio Grande do Norte", "Nordeste"),
    "RO": ("Rondônia", "Norte"), "RR": ("Roraima", "Norte"), "RS": ("Rio Grande do Sul", "Sul"),
    "SC": ("Santa Catarina", "Sul"), "SE": ("Sergipe", "Nordeste"), "SP": ("São Paulo", "Sudeste"), "TO": ("Tocantins", "Norte"),
}
# seções da CNAE 2.0
SETORES = {
    "A": "Agropecuária", "B": "Indústrias extrativas", "C": "Indústria de transformação", "D": "Eletricidade e gás",
    "E": "Água e saneamento", "F": "Construção", "G": "Comércio", "H": "Transporte e armazenagem",
    "I": "Alojamento e alimentação", "J": "Informação e comunicação", "K": "Finanças", "L": "Atividades imobiliárias",
    "M": "Atividades profissionais", "N": "Serviços administrativos", "O": "Administração pública", "P": "Educação",
    "Q": "Saúde", "R": "Artes e cultura", "S": "Outros serviços", "T": "Serviços domésticos", "U": "Organismos internacionais",
}
MINIMO_PROFISSAO = 50   # profissões com menos vínculos no país ficam fora da busca
MINIMO_NO_ESTADO = 10   # e, em cada estado, só aparecem a partir deste número


def ler(nome):
    with open(DADOS / nome, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def setores(linhas):
    """Peso do setor no emprego, exposição dentro dele e quanto ele soma à exposição total, em pontos."""
    total = sum(l["mp"] for l in linhas)
    lista = [{"s": SETORES[l["sec"]], "peso": round(l["mp"] / total * 100, 1), "exp": round(l["e14"] / l["mp"] * 100, 1),
              "contrib": round(l["e14"] / total * 100, 2)} for l in linhas if l["mp"]]
    return sorted(lista, key=lambda s: -s["contrib"])


def montar():
    resumo = {l["uf"]: l for l in ler("uf_resumo.csv")}
    decomp = {l["uf"]: l for l in ler("decomposicao_uf.csv")}
    por_setor = defaultdict(list)
    for l in ler("uf_setor.csv"):
        por_setor[l["uf"]].append({"sec": l["sec"], "mp": int(l["mp"]), "e14": int(l["e14"])})

    ufs = {}
    for uf, (nome, regiao) in ESTADOS.items():
        r, d = resumo[uf], decomp[uf]
        ufs[uf] = {"n": nome, "r": regiao, "p14": round(float(r["exp14"]) * 100, 2), "p34": round(float(r["exp34"]) * 100, 2),
                   "vinc": int(r["emp_tot"]), "map": int(r["emp_map"]),
                   # diferença para o Brasil, em pontos: quanto vem dos setores que o estado tem e quanto das profissões dentro deles
                   "dif": round(float(d["delta"]), 2), "dif_setor": round(float(d["comp"]), 2), "dif_prof": round(float(d["within"]), 2),
                   "sec": setores(por_setor[uf])}
    for posicao, uf in enumerate(sorted(ufs, key=lambda u: -ufs[u]["p14"]), 1):
        ufs[uf]["rank"] = posicao

    def media(grupo, coluna):
        return round(sum(float(resumo[u][coluna]) * int(resumo[u]["emp_map"]) for u in grupo) / sum(int(resumo[u]["emp_map"]) for u in grupo) * 100, 2)

    br = {"p14": media(ESTADOS, "exp14"), "p34": media(ESTADOS, "exp34"),
          "vinc": sum(x["vinc"] for x in ufs.values()), "map": sum(x["map"] for x in ufs.values())}
    regs = {}
    for regiao in sorted({r for _, r in ESTADOS.values()}):
        grupo = [u for u, (_, r) in ESTADOS.items() if r == regiao]
        regs[regiao] = {"p14": media(grupo, "exp14"), "p34": media(grupo, "exp34")}

    pais = defaultdict(lambda: {"mp": 0, "e14": 0})
    for linhas in por_setor.values():
        for l in linhas:
            pais[l["sec"]]["mp"] += l["mp"]
            pais[l["sec"]]["e14"] += l["e14"]
    brsec = setores([{"sec": s, **v} for s, v in pais.items()])

    titulos = {l["CBO2002"]: l["TITULO"] for l in ler("cbo_titulos.csv")}
    prof = defaultdict(lambda: {"v": 0, "e": 0.0, "a": 0.0, "s": 0.0, "u": {}, "ok": True})
    for l in ler("uf_cbo_exposicao.csv"):
        p, v = prof[l["CBO2002"]], int(l["vinculos"])
        if l["exposto_1a4"] == "":   # profissão sem correspondência com a lista da OIT
            p["ok"] = False
            continue
        p["v"] += v
        p["e"] += v * float(l["exposto_1a4"])
        p["a"] += v * float(l["exposto_3a4"])
        p["s"] += v * float(l["remuneracao_media"] or 0)
        p["u"][l["UF"]] = v
    cbo = [{"c": c, "t": titulos[c], "v": p["v"], "e": round(p["e"] / p["v"], 3), "a": round(p["a"] / p["v"], 3), "s": round(p["s"] / p["v"]),
            "u": {uf: v for uf, v in sorted(p["u"].items()) if v >= MINIMO_NO_ESTADO}}
           for c, p in sorted(prof.items()) if p["ok"] and p["v"] >= MINIMO_PROFISSAO]

    mun = [[l["nome"], l["uf"], int(l["tot"]), round(float(l["p14"]), 1), round(float(l["p34"]), 1)] for l in ler("mun_exposicao.csv")]
    return {"ufs": ufs, "br": br, "regs": regs, "brsec": brsec, "cbo": cbo, "mun": mun}


if __name__ == "__main__":
    destino = RAIZ / "painel" / "dados.json"
    destino.write_text(json.dumps(montar(), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{destino.relative_to(RAIZ)} atualizado")
