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
