"""Coletor das emendas parlamentares por cidade.

Fonte: "Emendas parlamentares" do Portal da Transparência (CGU), arquivo aberto oficial (~48 MB zipado):
  https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/emendas-parlamentares/EmendasParlamentares.zip

Grava um arquivo compactado por estado em dados/emendas/UF.json.gz; a API (backend/emendas.py) só lê esses arquivos.

Regras (declaradas na tela):
  * o valor é o que o favorecido RECEBEU no ano do pagamento; a emenda pode ser de um orçamento anterior;
  * a cidade é a do cadastro (sede) de quem recebeu, não necessariamente onde o dinheiro foi aplicado;
  * o total da cidade soma só prefeitura e órgãos municipais e entidades sem fins lucrativos; governo estadual,
    empresas e pessoas físicas aparecem à parte, apenas como total (nomes de pessoas físicas não são guardados);
  * empenhado e liquidado não vêm separados por cidade no arquivo, por isso não aparecem.

Uso (a partir da raiz do projeto):
    python backend/coletor_emendas.py
    python backend/coletor_emendas.py --zip caminho/EmendasParlamentares.zip
"""
from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import logging
import sys
import tempfile
import unicodedata
import zipfile
from collections import defaultdict
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "dados" / "emendas"
URL = "https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/emendas-parlamentares/EmendasParlamentares.zip"
N_ANOS = 2  # o ano mais recente do arquivo e o anterior
log = logging.getLogger("coletor_emendas")

TIPOS = {
    "Emenda Individual - Transferências com Finalidade Definida": "individual",
    "Emenda Individual - Transferências Especiais": "pix",
    "Emenda de Bancada": "bancada",
    "Emenda de Comissão": "comissao",
    "Emenda de Relator": "relator",
}
ENTIDADES = {"Associação Privada", "Fundação Privada", "Organização Social (OS)", "Organização Religiosa"}


def chave_cidade(nome: str) -> str:
    """'Santa Bárbara d'Oeste' e 'SANTA BARBARA D OESTE' viram a mesma chave."""
    sem = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode()
    return "".join(c for c in sem.upper() if c.isalnum())


def grupo_favorecido(natureza: str) -> str:
    if natureza == "Município" or "Municipal" in natureza:
        return "prefeitura"
    if natureza in ENTIDADES:
        return "entidade"
    if "Estadual" in natureza or natureza == "Estado ou Distrito Federal":
        return "estado"
    return "outros"


def _num(txt: str) -> float:
    return float(txt.replace(".", "").replace(",", ".")) if txt else 0.0


def _ler(z: zipfile.ZipFile, nome: str):
    with z.open(nome) as bruto:
        yield from csv.DictReader(io.TextIOWrapper(bruto, encoding="cp1252", newline=""), delimiter=";")


def processar(z: zipfile.ZipFile) -> dict[str, dict]:
    """Devolve {UF: {"cidades": {chave: {ano: {...}}}}}."""
    # 1) área e ação de cada emenda (o arquivo principal não separa o valor por cidade)
    areas: dict[str, set[str]] = defaultdict(set)
    for r in _ler(z, "EmendasParlamentares.csv"):
        if r["Nome Função"]:
            areas[r["Código da Emenda"]].add(r["Nome Função"])

    # 2) quem recebeu, em que cidade
    linhas: dict[tuple, dict] = defaultdict(dict)  # (uf, cidade, ano) -> {(cnpj, emenda): item}
    fora: dict[tuple, dict] = defaultdict(lambda: defaultdict(float))
    anos_vistos = {r["Ano/Mês"][:4] for r in _ler(z, "EmendasParlamentares_PorFavorecido.csv")}
    anos = set(sorted(a for a in anos_vistos if a.isdigit())[-N_ANOS:])
    for r in _ler(z, "EmendasParlamentares_PorFavorecido.csv"):
        ano, uf, cidade = r["Ano/Mês"][:4], r["UF Favorecido"], chave_cidade(r["Município Favorecido"])
        if ano not in anos or len(uf) != 2 or not uf.isalpha() or not cidade:
            continue
        valor, grupo = _num(r["Valor Recebido"]), grupo_favorecido(r["Natureza Jurídica"])
        local = (uf, cidade, ano)
        if grupo in ("estado", "outros"):
            fora[local][grupo] += valor
            linhas[local]  # garante a cidade mesmo sem item listado
            continue
        codigo, doc = r["Código da Emenda"], r["Código do Favorecido"]
        item = linhas[local].get((doc, codigo))
        if item is None:
            funcoes = areas.get(codigo, set())
            item = linhas[local][(doc, codigo)] = {
                "emenda": codigo, "ano_emenda": codigo[:4] if codigo[:4].isdigit() else None,
                "autor": r["Nome do Autor da Emenda"], "tipo": TIPOS.get(r["Tipo de Emenda"], "outro"),
                "favorecido": r["Favorecido"], "cnpj": doc, "grupo": grupo,
                "area": next(iter(funcoes)) if len(funcoes) == 1 else None, "n_areas": len(funcoes),
                "valor": 0.0, "meses": set(),
            }
        item["valor"] += valor
        item["meses"].add(int(r["Ano/Mês"][4:6]))

    # 3) finalidade das transferências com parceria (fundo a fundo) e planos de trabalho das emendas Pix
    objetos: dict[tuple[str, str], list[str]] = defaultdict(list)
    for r in _ler(z, "EmendasParlamentares_Parcerias.csv"):
        chave = (r["CNPJ Beneficiário (Ente Recebedor)"], r["Emenda Parlamentar"])
        texto = " ".join(r["Objeto"].split())[:240]
        if texto and texto not in objetos[chave]:
            objetos[chave].append(texto)
    planos: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for r in _ler(z, "EmendasParlamentares_PlanodeTrabalhoTransferenciasEspeciais.csv"):
        planos[(r["CNPJ do Beneficiário"], r["Emenda Parlamentar"])].append({
            "plano": r["Plano de Ação"], "situacao_acao": r["Situação do Plano de Ação"],
            "situacao_trabalho": r["Situação do Plano de Trabalho"] or None,
            "objeto": " ".join(r["Detalhamento do Objeto"].split())[:400] or None, "valor": _num(r["Valor"]),
        })

    saida: dict[str, dict] = defaultdict(lambda: {"cidades": defaultdict(dict)})
    for (uf, cidade, ano), itens in linhas.items():
        lista = []
        for chave, item in itens.items():
            if round(item["valor"], 2) == 0:
                continue
            item["valor"] = round(item["valor"], 2)
            item["meses"] = sorted(item["meses"])
            if item["tipo"] == "pix":
                item["planos"] = planos.get(chave, [])
            elif chave in objetos:
                item["objetos"] = objetos[chave][:3]
            lista.append(item)
        lista.sort(key=lambda i: -i["valor"])
        saida[uf]["cidades"][cidade][ano] = {
            "itens": lista, **{f"fora_{g}": round(v, 2) for g, v in fora.get((uf, cidade, ano), {}).items()},
        }
    ultimo_mes = max((m for (_, _, a), itens in linhas.items() if a == max(anos) for i in itens.values() for m in i["meses"]), default=None)
    info = z.getinfo("EmendasParlamentares_PorFavorecido.csv").date_time
    for dados in saida.values():
        dados.update({"arquivo_de": "%04d-%02d-%02d" % info[:3], "anos": sorted(anos, reverse=True),
                      "ultimo_mes": ultimo_mes, "fonte": URL})
    return saida


def chave_autor(nome: str) -> str:
    """Nome do autor sem a observação entre parênteses que o arquivo às vezes acrescenta."""
    return chave_cidade(nome.split("(")[0])


def processar_autores(z: zipfile.ZipFile) -> dict:
    """Emendas individuais de cada parlamentar: prometido e pago (por ano do orçamento) e para quem foi."""
    linhas = [r for r in _ler(z, "EmendasParlamentares.csv")
              if TIPOS.get(r["Tipo de Emenda"]) in ("individual", "pix") and r["Ano da Emenda"].isdigit()]
    anos = set(sorted({r["Ano da Emenda"] for r in linhas})[-N_ANOS:])
    autores: dict[str, dict] = {}
    zero = lambda: {"empenhado": 0.0, "liquidado": 0.0, "pago": 0.0}  # noqa: E731
    for r in linhas:
        ano = r["Ano da Emenda"]
        if ano not in anos:
            continue
        nome = r["Nome do Autor da Emenda"].split("(")[0].strip()
        a = autores.setdefault(chave_autor(nome), {"nome": nome, "anos": {}})
        d = a["anos"].setdefault(ano, {"individual": zero(), "pix": zero(), "cidades": defaultdict(float),
                                       "recebedores": defaultdict(float), "estado": 0.0, "outros": 0.0})
        t = d[TIPOS[r["Tipo de Emenda"]]]
        t["empenhado"] += _num(r["Valor Empenhado"])
        t["liquidado"] += _num(r["Valor Liquidado"])
        # o que foi pago no próprio ano mais o que ficou para pagar depois ("restos a pagar") e já saiu
        t["pago"] += _num(r["Valor Pago"]) + _num(r["Valor Restos A Pagar Pagos"])
    for r in _ler(z, "EmendasParlamentares_PorFavorecido.csv"):
        if TIPOS.get(r["Tipo de Emenda"]) not in ("individual", "pix"):
            continue
        d = autores.get(chave_autor(r["Nome do Autor da Emenda"]), {}).get("anos", {}).get(r["Código da Emenda"][:4])
        if d is None:
            continue
        valor, grupo = _num(r["Valor Recebido"]), grupo_favorecido(r["Natureza Jurídica"])
        if grupo in ("estado", "outros"):
            d[grupo] += valor
            continue
        d["cidades"][(r["Município Favorecido"], r["UF Favorecido"])] += valor
        d["recebedores"][(r["Favorecido"], r["Município Favorecido"], r["UF Favorecido"])] += valor

    def maiores(soma: dict, n: int) -> list:
        return [[*k, round(v, 2)] for k, v in sorted(soma.items(), key=lambda kv: -kv[1])[:n] if v > 0]

    for a in autores.values():
        for d in a["anos"].values():
            for tipo in ("individual", "pix"):
                d[tipo] = {k: round(v, 2) for k, v in d[tipo].items()}
            d["recebido_local"] = round(sum(d["cidades"].values()), 2)
            d["n_cidades"] = sum(1 for v in d["cidades"].values() if v > 0)
            d["cidades"], d["recebedores"] = maiores(d["cidades"], 10), maiores(d["recebedores"], 10)
            d["estado"], d["outros"] = round(d["estado"], 2), round(d["outros"], 2)
    info = z.getinfo("EmendasParlamentares.csv").date_time
    return {"arquivo_de": "%04d-%02d-%02d" % info[:3], "anos": sorted(anos, reverse=True), "autores": autores}


def _gravar_json(arq: Path, dados: dict) -> None:
    texto = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
    arq.write_bytes(gzip.compress(texto.encode("utf-8"), mtime=0))


def gravar(saida: dict[str, dict], destino: Path = DESTINO) -> None:
    destino.mkdir(parents=True, exist_ok=True)
    for uf, dados in saida.items():
        _gravar_json(destino / f"{uf}.json.gz", dados)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--zip", type=Path, help="usa um arquivo já baixado")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    with tempfile.TemporaryDirectory() as tmp:
        arq = args.zip
        if not arq:
            arq = Path(tmp) / "emendas.zip"
            with httpx.stream("GET", URL, timeout=600, follow_redirects=True) as r:
                r.raise_for_status()
                with arq.open("wb") as f:
                    for pedaco in r.iter_bytes():
                        f.write(pedaco)
        with zipfile.ZipFile(arq) as z:
            saida, autores = processar(z), processar_autores(z)
    # trava: arquivo incompleto não substitui o que já está publicado
    if len(saida) < 27:
        raise RuntimeError(f"Arquivo da CGU incompleto: só {len(saida)} estados. Nada foi gravado.")
    gravar(saida)
    _gravar_json(DESTINO / "autores.json.gz", autores)
    log.info("%d estados gravados em %s", len(saida), DESTINO)
    return 0


if __name__ == "__main__":
    sys.exit(main())
