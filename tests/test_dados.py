"""Confere as tabelas de dados/ entre si e com o arquivo que alimenta o painel."""
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "painel"))
from monta_dados import ESTADOS, montar  # noqa: E402


def ler(nome):
    with open(RAIZ / "dados" / nome, encoding="utf-8") as f:
        return list(csv.DictReader(f))


@pytest.fixture(scope="module")
def painel():
    return montar()


def test_arquivo_do_painel_esta_em_dia(painel):
    publicado = json.loads((RAIZ / "painel" / "dados.json").read_text(encoding="utf-8"))
    assert publicado == json.loads(json.dumps(painel)), "rode python painel/monta_dados.py"


def test_numeros_do_trabalho(painel):
    br, ufs = painel["br"], painel["ufs"]
    assert (br["p14"], br["p34"]) == (35.15, 17.54)
    assert round(br["map"] / br["vinc"], 2) == 0.93
    ordem = sorted(ufs, key=lambda u: -ufs[u]["p14"])
    assert (ordem[0], ordem[-1]) == ("DF", "MS")
    assert round(ufs["DF"]["p14"] - ufs["MS"]["p14"], 1) == 12.3


def test_estados_batem_com_as_profissoes():
    """O percentual de cada estado tem de sair da soma das profissões."""
    soma = defaultdict(lambda: [0, 0.0, 0.0, 0])
    for l in ler("uf_cbo_exposicao.csv"):
        s, v = soma[l["UF"]], int(l["vinculos"])
        s[3] += v
        if l["exposto_1a4"] != "":
            s[0] += v
            s[1] += v * float(l["exposto_1a4"])
            s[2] += v * float(l["exposto_3a4"])
    for l in ler("uf_resumo.csv"):
        mapeados, e14, e34, total = soma[l["uf"]]
        assert mapeados == int(l["emp_map"]) and total == int(l["emp_tot"]), l["uf"]
        assert e14 / mapeados == pytest.approx(float(l["exp14"]), abs=1e-9), l["uf"]
        assert e34 / mapeados == pytest.approx(float(l["exp34"]), abs=1e-9), l["uf"]


def test_decomposicao_fecha(painel):
    """Diferença para o Brasil = efeito dos setores + efeito das profissões."""
    linhas = ler("decomposicao_uf.csv")
    assert {l["uf"] for l in linhas} == set(ESTADOS)
    for l in linhas:
        assert float(l["comp"]) + float(l["within"]) == pytest.approx(float(l["delta"]), abs=1e-9), l["uf"]
        assert float(l["p"]) == pytest.approx(painel["ufs"][l["uf"]]["p14"], abs=0.006), l["uf"]


def test_setores_somam_o_total_do_estado(painel):
    for uf, x in painel["ufs"].items():
        assert sum(s["contrib"] for s in x["sec"]) == pytest.approx(x["p14"], abs=0.2), uf
        assert sum(s["peso"] for s in x["sec"]) == pytest.approx(100, abs=0.6), uf


def test_municipios():
    linhas = ler("mun_exposicao.csv")
    assert len({l["ID_MUNICIPIO"] for l in linhas}) == len(linhas) == 5571
    for l in linhas:
        if float(l["mp"]):
            assert float(l["e14"]) / float(l["mp"]) * 100 == pytest.approx(float(l["p14"]), abs=1e-6), l["nome"]
        assert float(l["e34"]) <= float(l["e14"]) + 1e-9 and int(l["mp"]) <= int(l["tot"]), l["nome"]


def test_profissoes_do_painel(painel):
    codigos = [c["c"] for c in painel["cbo"]]
    assert len(codigos) == len(set(codigos))
    for c in painel["cbo"]:
        assert 0 <= c["a"] <= c["e"] <= 1 and c["v"] >= 50 and c["t"], c["c"]
