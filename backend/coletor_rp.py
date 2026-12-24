"""Coletor do orçamento federal por Identificador de Resultado Primário (RP).

Fonte: base aberta do SIOP (Ministério do Planejamento e Orçamento), consultada por SPARQL:
  https://www1.siop.planejamento.gov.br/sparql/  (dados de orcamento.dados.gov.br, um grafo por ano)

Grava dados/orcamento/rp.json; a API só lê esse arquivo. Valores dos Orçamentos Fiscal e da Seguridade Social:
"lei" é a dotação inicial, "atualizado" inclui créditos e cortes do ano, e "pago" é o pago no próprio ano.

Uso (a partir da raiz do projeto):
    python backend/coletor_rp.py
"""
from __future__ import annotations

import json
import logging
import sys
from datetime import date
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "dados" / "orcamento" / "rp.json"
URL = "https://www1.siop.planejamento.gov.br/sparql/"
PRIMEIRO_ANO = 2019
CAMPOS = ("lei", "atualizado", "empenhado", "pago")
log = logging.getLogger("coletor_rp")

CONSULTA = """PREFIX loa: <http://vocab.e.gov.br/2013/09/loa#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?cod ?rotulo (SUM(?ini) AS ?lei) (SUM(?atu) AS ?atualizado) (SUM(?emp) AS ?empenhado) (SUM(?pag) AS ?pago)
WHERE {{ GRAPH <http://orcamento.dados.gov.br/{ano}/> {{
  ?i a loa:ItemDespesa ; loa:temResultadoPrimario ?rp ; loa:valorDotacaoInicial ?ini ;
     loa:valorLeiMaisCredito ?atu ; loa:valorEmpenhado ?emp ; loa:valorPago ?pag .
  ?rp loa:codigo ?cod ; rdfs:label ?rotulo . }} }}
GROUP BY ?cod ?rotulo ORDER BY ?cod"""


def montar(respostas: dict[int, dict]) -> dict:
    """{ano: JSON do SPARQL} -> o arquivo publicado. Ano sem linhas (base ainda não publicada) fica de fora."""
    anos = {}
    for ano, resposta in sorted(respostas.items(), reverse=True):
        linhas = {}
        for b in resposta["results"]["bindings"]:
            if "cod" not in b:
                continue
            linhas[b["cod"]["value"]] = {"rotulo": b["rotulo"]["value"],
                                         **{c: round(float(b[c]["value"]), 2) for c in CAMPOS}}
        if linhas:
            anos[str(ano)] = linhas
    return {"anos": anos, "fonte": URL, "fonte_nome": "SIOP, Ministério do Planejamento e Orçamento (dados abertos da LOA)",
            "consultado_em": date.today().isoformat()}


def conferir(novo: dict, antigo: dict | None) -> None:
    """Recusa resposta incompleta, para o robô não apagar o que já está publicado."""
    if not novo["anos"]:
        raise RuntimeError("O SIOP não devolveu nenhum ano. Nada foi gravado.")
    for ano, linhas in novo["anos"].items():
        if not {"0", "1", "2"} <= set(linhas):
            raise RuntimeError(f"Ano {ano} sem RP 0, 1 ou 2: resposta incompleta. Nada foi gravado.")
    faltam = set((antigo or {}).get("anos", {})) - set(novo["anos"])
    if faltam:
        raise RuntimeError(f"Anos que sumiram da resposta: {sorted(faltam)}. Nada foi gravado.")


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    respostas = {}
    with httpx.Client(timeout=300, follow_redirects=True) as cliente:
        for ano in range(PRIMEIRO_ANO, date.today().year + 2):
            r = cliente.get(URL, params={"query": CONSULTA.format(ano=ano)},
                            headers={"Accept": "application/sparql-results+json"})
            r.raise_for_status()
            respostas[ano] = r.json()
    dados = montar(respostas)
    conferir(dados, json.loads(DESTINO.read_text(encoding="utf-8")) if DESTINO.exists() else None)
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding="utf-8")
    log.info("Anos %s gravados em %s", ", ".join(dados["anos"]), DESTINO)
    return 0


if __name__ == "__main__":
    sys.exit(main())
