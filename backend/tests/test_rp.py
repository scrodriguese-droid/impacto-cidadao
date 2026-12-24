import pytest

import coletor_rp as col


def _resposta(*codigos):
    def valor(v):
        return {"value": str(v)}
    return {"results": {"bindings": [{"cod": valor(c), "rotulo": valor(f"RP {c}"), "lei": valor(10), "atualizado": valor(12),
                                      "empenhado": valor(8), "pago": valor(5)} for c in codigos]}}


def test_ano_sem_dados_fica_de_fora_e_valores_viram_numero():
    dados = col.montar({2026: _resposta("0", "1", "2"), 2027: _resposta()})
    assert list(dados["anos"]) == ["2026"]
    assert dados["anos"]["2026"]["1"]["atualizado"] == 12.0


def test_resposta_incompleta_nao_substitui_o_publicado():
    antigo = col.montar({2025: _resposta("0", "1", "2"), 2026: _resposta("0", "1", "2")})
    col.conferir(antigo, antigo)
    with pytest.raises(RuntimeError):
        col.conferir(col.montar({2026: _resposta("0", "1", "2")}), antigo)
    with pytest.raises(RuntimeError):
        col.conferir(col.montar({2026: _resposta("2")}), None)
