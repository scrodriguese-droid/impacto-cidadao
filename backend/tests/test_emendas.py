import gzip
import io
import zipfile

import coletor_emendas as col
import emendas


def _zip(favorecidos: list[list[str]]) -> zipfile.ZipFile:
    def csv(*linhas):
        return "".join(";".join(f'"{c}"' for c in linha) + "\r\n" for linha in linhas).encode("cp1252")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("EmendasParlamentares.csv", csv(["Código da Emenda", "Nome Função", "Ano da Emenda", "Tipo de Emenda", "Nome do Autor da Emenda",
             "Valor Empenhado", "Valor Liquidado", "Valor Pago", "Valor Restos A Pagar Pagos"],
            ["202600010001", "Saúde", "2026", "Emenda Individual - Transferências Especiais", "FULANO DE TAL",
             "1000,00", "900,00", "500,00", "300,00"]))
        z.writestr("EmendasParlamentares_PorFavorecido.csv", csv(
            ["Código da Emenda", "Nome do Autor da Emenda", "Tipo de Emenda", "Ano/Mês", "Código do Favorecido",
             "Favorecido", "Natureza Jurídica", "UF Favorecido", "Município Favorecido", "Valor Recebido"], *favorecidos))
        z.writestr("EmendasParlamentares_Parcerias.csv", csv(
            ["Emenda Parlamentar", "CNPJ Beneficiário (Ente Recebedor)", "Objeto"]))
        z.writestr("EmendasParlamentares_PlanodeTrabalhoTransferenciasEspeciais.csv", csv(
            ["Emenda Parlamentar", "CNPJ do Beneficiário", "Plano de Ação", "Situação do Plano de Ação",
             "Situação do Plano de Trabalho", "Detalhamento do Objeto", "Valor"],
            ["202600010001", "1", "A", "IMPEDIDO", "Em Complementação", "Obra", "100,00"]))
    return zipfile.ZipFile(buf)


def _linha(mes, doc, natureza, valor, tipo="Emenda Individual - Transferências Especiais"):
    return ["202600010001", "FULANO", tipo, mes, doc, f"FAVORECIDO {doc}", natureza, "SP", "LIMEIRA", valor]


def test_total_soma_so_prefeitura_e_entidades_e_nao_guarda_pessoa_fisica(tmp_path):
    saida = col.processar(_zip([
        _linha("202605", "1", "Município", "398000,00"),
        _linha("202612", "1", "Município", "398000,00"),
        _linha("202603", "2", "Associação Privada", "10,50", "Emenda de Comissão"),
        _linha("202603", "3", "Fundo Público da Administração Direta Estadual ou do Distrito Federal", "7,00"),
        _linha("202603", "99999999999", "Sem informação", "5,00"),
    ]))
    col.gravar(saida, tmp_path)
    r = emendas.cidade("Limeira", "SP", pasta=tmp_path)
    assert r["total"] == 796010.50
    assert r["por_tipo"] == {"pix": 796000.0, "comissao": 10.5}
    assert (r["fora_estado"], r["fora_outros"]) == (7.0, 5.0)
    assert b"99999999999" not in gzip.decompress((tmp_path / "SP.json.gz").read_bytes())
    pix = r["itens"][0]
    assert pix["meses"] == [5, 12] and pix["area"] == "Saúde"
    assert pix["planos"][0]["situacao_acao"] == "IMPEDIDO"


def test_cidade_sem_pagamento_e_estado_sem_arquivo(tmp_path):
    col.gravar(col.processar(_zip([_linha("202605", "1", "Município", "1,00")])), tmp_path)
    assert emendas.cidade("Cidade Inventada", "SP", pasta=tmp_path)["total"] == 0
    assert emendas.cidade("Limeira", "RJ", pasta=tmp_path) is None


def test_chave_da_cidade_ignora_acento_e_pontuacao():
    assert col.chave_cidade("Santa Bárbara d'Oeste") == col.chave_cidade("SANTA BARBARA D OESTE")


def test_autor_separa_prometido_de_pago_e_acha_pelo_nome_com_acento(tmp_path):
    z = _zip([["202600010001", "FULANO DE TAL", "Emenda Individual - Transferências Especiais", "202605", "1",
               "MUNICIPIO", "Município", "SP", "LIMEIRA", "800,00"]])
    col._gravar_json(tmp_path / "autores.json.gz", col.processar_autores(z))
    ano = emendas.autor("Fulano de Tál", pasta=tmp_path)["anos"]["2026"]
    assert ano["pix"] == {"empenhado": 1000.0, "liquidado": 900.0, "pago": 800.0}
    assert ano["cidades"] == [["LIMEIRA", "SP", 800.0]]
    assert emendas.autor("Outra Pessoa", pasta=tmp_path)["anos"] == {}
