"""A API da Câmara devolve os eventos por id, não por data: a "última pauta" tem de ser a mais recente."""
from datetime import date

import governismo


def test_ultima_pauta_e_a_mais_recente(monkeypatch):
    def evento(i, quando):
        return {"id": i, "dataHoraInicio": quando, "descricaoTipo": "Sessão Deliberativa", "situacao": "Encerrada"}

    def json(url, params=None):
        if url.endswith("/pauta"):
            return {"dados": [{"proposicao_": {"siglaTipo": "PL", "numero": 1, "ano": 2026}}]}
        passado = params["dataFim"] == "2026-12-08"
        return {"dados": [evento(1, "2026-11-10T14:00"), evento(2, "2026-12-04T11:00")] if passado else []}

    monkeypatch.setattr(governismo._http, "json", json)
    assert governismo._camara_agenda(date(2026, 12, 8))["ultima_deliberativa"]["inicio"] == "2026-12-04T11:00"
