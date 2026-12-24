"""Emendas parlamentares recebidas por cidade (lê os arquivos gerados por coletor_emendas.py)."""
from __future__ import annotations

import gzip
import json
from functools import lru_cache
from pathlib import Path

from coletor_emendas import DESTINO, chave_autor, chave_cidade


@lru_cache(maxsize=8)
def _estado(uf: str, pasta: Path) -> dict | None:
    arq = pasta / f"{uf}.json.gz"
    return json.loads(gzip.decompress(arq.read_bytes())) if arq.exists() else None


def cidade(nome: str, uf: str, ano: str | None = None, pasta: Path = DESTINO) -> dict | None:
    """None quando os dados do estado não foram coletados; cidade sem pagamento devolve lista vazia."""
    dados = _estado(uf, pasta)
    if dados is None:
        return None
    ano = ano if ano in dados["anos"] else dados["anos"][0]
    do_ano = dados["cidades"].get(chave_cidade(nome), {}).get(ano, {})
    itens = do_ano.get("itens", [])
    por_tipo: dict[str, float] = {}
    for i in itens:
        por_tipo[i["tipo"]] = por_tipo.get(i["tipo"], 0) + i["valor"]
    return {
        "ano": ano, "anos": dados["anos"], "arquivo_de": dados["arquivo_de"], "fonte": dados["fonte"],
        "ultimo_mes": dados["ultimo_mes"] if ano == dados["anos"][0] else 12,
        "total": round(sum(por_tipo.values()), 2), "por_tipo": {t: round(v, 2) for t, v in por_tipo.items()},
        "fora_estado": do_ano.get("fora_estado", 0), "fora_outros": do_ano.get("fora_outros", 0),
        "itens": itens,
    }


def autor(nome: str, pasta: Path = DESTINO) -> dict | None:
    """Emendas individuais de um parlamentar. None = dados não coletados; anos vazios = nome não encontrado."""
    dados = _estado("autores", pasta)
    if dados is None:
        return None
    a = dados["autores"].get(chave_autor(nome))
    return {"arquivo_de": dados["arquivo_de"], "nome": a["nome"] if a else None, "anos": a["anos"] if a else {}}


# sigla de hoje -> nome do mesmo partido no V-Party (quando ele mudou de nome). Partidos criados por fusão ficam sem nota.
SIGLA_VPARTY = {"PL": "PR / PL", "MDB": "PMDB", "PP": "PPB", "REPUBLICANOS": "PRB"}


def posicao(eco: float | None) -> str:
    """Faixa na escala econômica do V-Party, de 0 (mais Estado na economia) a 6 (menos Estado)."""
    if eco is None:
        return "sem_nota"
    return "esquerda" if eco < 2.5 else "direita" if eco > 3.5 else "centro"


def por_partido(deputados: list[dict], vparty: dict, pasta: Path = DESTINO) -> dict | None:
    """Emendas individuais dos deputados somadas pelo partido atual de cada um. Senadores não entram."""
    dados = _estado("autores", pasta)
    if dados is None:
        return None
    ano_nota = max(vparty["anos"])
    notas = {p["sigla"]: p["eco"] for p in vparty["anos"][ano_nota]}
    anos = {}
    for ano in dados["anos"]:
        partidos: dict[str, dict] = {}
        vistos: set[str] = set()
        for d in deputados:
            chave = chave_autor(d["nome"])
            do_ano = dados["autores"].get(chave, {}).get("anos", {}).get(ano)
            if not do_ano or chave in vistos:
                continue
            vistos.add(chave)
            sigla = d["partido"]
            eco = notas.get(SIGLA_VPARTY.get(sigla, sigla))
            p = partidos.setdefault(sigla, {"sigla": sigla, "eco": eco, "posicao": posicao(eco),
                                            "deputados": 0, "empenhado": 0.0, "pago": 0.0})
            p["deputados"] += 1
            for campo in ("empenhado", "pago"):
                p[campo] += do_ano["individual"][campo] + do_ano["pix"][campo]
        for p in partidos.values():
            p["empenhado"], p["pago"] = round(p["empenhado"], 2), round(p["pago"], 2)
        anos[ano] = sorted(partidos.values(), key=lambda p: -p["empenhado"])
    return {"arquivo_de": dados["arquivo_de"], "anos": anos, "vparty_ano": ano_nota,
            "vparty_fonte": vparty["fonte"], "vparty_url": vparty["doi"]}
