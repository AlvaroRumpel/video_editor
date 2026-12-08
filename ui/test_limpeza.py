"""Aba disco: classificação, tamanho, e mandar para a Lixeira só o que é regenerável."""
import json
import os
import sys

import pytest

import limpeza
from test_server import client  # noqa: F401 — fixture reexport
from test_pipeline import fake_root  # noqa: F401

PID = "edit-fake"


@pytest.fixture
def proj(fake_root):
    p = fake_root / PID
    (fake_root / "bruto" / "fake.mkv").write_bytes(b"bruto")          # fonte do edl.json existe
    (p / "clips_zoom").mkdir()
    for i in range(3):
        (p / "clips_zoom" / f"seg_{i:03}.mp4").write_bytes(b"x" * 100)
    (p / "clips_zoom" / "sub").mkdir()
    (p / "clips_zoom" / "sub" / "a.bin").write_bytes(b"y" * 50)
    (p / "final_v1.mp4").write_bytes(b"v" * 10)
    (p / "corte.mp4").write_bytes(b"c" * 10)
    (p / "misterio.bin").write_bytes(b"?")
    (p / "ui").mkdir(exist_ok=True)
    return p


@pytest.fixture
def lixo(monkeypatch):
    chamadas = []
    monkeypatch.setattr(limpeza, "para_lixeira", lambda path: chamadas.append(path))
    return chamadas


def _entregar(p):
    with (p / "ui" / "eventos.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps({"ts": "2026-12-08T10:00:00+00:00", "tipo": "etapa", "etapa": "entrega", "status": "fim"}) + "\n")


def test_classifica_regras_principais(proj, fake_root):
    c = lambda rel: limpeza.classificar(proj, fake_root, rel)[0]
    assert c("clips_zoom") == c("corte.mp4") == "intermediario"
    assert c("final_v1.mp4") == c("amostra") == "versao_antiga"
    assert c("transcripts") == c("edl.json") == c("ui") == c("master.srt") == c("roteiro.v5.md") == "manter"
    assert c("misterio.bin") == "desconhecido"
    assert c("preview.mp4") == "manter"                       # sem final.mp4: é o vídeo em revisão
    (proj / "final.mp4").write_bytes(b"f" * 7)
    assert c("preview.mp4") == "versao_antiga"
    assert c("final.mp4") == "manter"                         # sem cópia em Export/
    (fake_root / "Export").mkdir()
    (fake_root / "Export" / "Nome - horizontal.mp4").write_bytes(b"f" * 7)
    assert c("final.mp4") == "versao_antiga"
    (proj / "motion").mkdir()
    assert c("motion") == "desconhecido"                      # sem marcador: não foi o motion.py
    (proj / "motion" / ".motion").write_text("x")
    assert c("motion") == "intermediario"
    assert c("video.mp4") == "desconhecido"                   # sem cenas.json
    (proj / "cenas.json").write_text("{}")
    assert c("video.mp4") == "intermediario"
    (fake_root / "bruto" / "fake.mkv").unlink()
    assert c("corte.mp4") == c("clips_zoom") == "manter"      # sem bruto não se regenera


def test_lista_tamanho_recursivo_e_sugestao(client, proj):
    j = client.get("/api/disco", params={"id": PID}).json()
    it = {i["path"]: i for i in j["itens"]}
    assert it["clips_zoom"]["bytes"] == 350 and it["clips_zoom"]["arquivos"] == 4
    assert [i["bytes"] for i in j["itens"]] == sorted((i["bytes"] for i in j["itens"]), reverse=True)
    assert j["total_bytes"] == sum(i["bytes"] for i in j["itens"])
    assert j["entregue"] is False and not any(i["sugerido"] for i in j["itens"])   # em andamento: nada pré-marcado
    _entregar(proj)
    j = client.get("/api/disco", params={"id": PID}).json()
    it = {i["path"]: i for i in j["itens"]}
    assert j["entregue"] and it["clips_zoom"]["sugerido"] and not it["edl.json"]["sugerido"]


def test_abre_falado_em_subitens(client, proj):
    (proj / "falado" / "mascaras").mkdir(parents=True)
    (proj / "falado" / "mascaras" / "c01.webm").write_bytes(b"m")
    it = {i["path"]: i for i in client.get("/api/disco", params={"id": PID}).json()["itens"]}
    assert it["falado/mascaras"]["categoria"] == "intermediario" and "falado" not in it


def test_apagar_so_permitidos(client, proj, lixo):
    r = client.post("/api/disco/apagar", params={"id": PID}, json={"paths": ["clips_zoom", "final_v1.mp4"]})
    assert r.status_code == 200
    j = r.json()
    assert j["apagados"] == ["clips_zoom", "final_v1.mp4"] and j["bytes"] == 360 and j["falhas"] == []
    assert lixo == [(proj / "clips_zoom").resolve(), (proj / "final_v1.mp4").resolve()]


@pytest.mark.parametrize("ruim", ["edl.json", "transcripts", "misterio.bin", "../bruto/fake.mkv",
                                  "clips_zoom/../../bruto", ".", "nao-existe.mp4", "clips_zoom/seg_000.mp4"])
def test_recusa_lista_inteira(client, proj, lixo, ruim):
    r = client.post("/api/disco/apagar", params={"id": PID}, json={"paths": ["clips_zoom", ruim]})
    assert r.status_code == 400 and lixo == []


def test_recusa_durante_render_e_execucao(client, proj, lixo):
    (proj / "ui" / "state.json").write_text(json.dumps({"render": {"fase": "render", "pct": 40}}))
    assert client.post("/api/disco/apagar", params={"id": PID}, json={"paths": ["clips_zoom"]}).status_code == 409
    (proj / "ui" / "state.json").write_text(json.dumps({"render": {"fase": "pronto", "pct": 100}}))
    (proj / "ui" / "queue.json").write_text(json.dumps([{"id": 1, "status": "executing"}]))
    assert client.post("/api/disco/apagar", params={"id": PID}, json={"paths": ["clips_zoom"]}).status_code == 409
    assert lixo == []


def test_falha_de_um_item_nao_derruba_os_outros(client, proj, monkeypatch):
    def lixeira(path):
        if path.name == "corte.mp4":
            raise OSError("travado")
    monkeypatch.setattr(limpeza, "para_lixeira", lixeira)
    j = client.post("/api/disco/apagar", params={"id": PID}, json={"paths": ["corte.mp4", "final_v1.mp4"]}).json()
    assert j["apagados"] == ["final_v1.mp4"] and j["falhas"] == [{"path": "corte.mp4", "erro": "travado"}]


@pytest.mark.skipif(sys.platform != "win32" or not os.environ.get("LIXEIRA_REAL"),
                    reason="opt-in (LIXEIRA_REAL=1): deixa um .txt na Lixeira do Windows a cada rodada")
def test_para_lixeira_real_com_arquivo_do_teste(tmp_path):
    f = tmp_path / "descartavel_teste_limpeza.txt"
    f.write_text("pode ir para a lixeira")
    limpeza.para_lixeira(f)
    assert not f.exists()
