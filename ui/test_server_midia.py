"""Rotas novas da UI: mídia do projeto, edição de doc, histórico da conversa."""
import json

from test_server import client  # noqa: F401 — fixture reexport
from test_pipeline import fake_root  # noqa: F401


def test_media_serve_arquivo_do_projeto(client, fake_root):
    d = fake_root / "edit-fake" / "thumbs"
    d.mkdir()
    (d / "a.png").write_bytes(b"png")
    r = client.get("/api/media", params={"id": "edit-fake", "path": "thumbs/a.png"})
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert client.get("/api/media", params={"id": "edit-fake", "path": "thumbs/x.png"}).status_code == 404


def test_media_recusa_fuga_e_tipo(client, fake_root):
    (fake_root / "segredo.png").write_bytes(b"x")
    assert client.get("/api/media", params={"id": "edit-fake", "path": "../segredo.png"}).status_code == 400
    assert client.get("/api/media", params={"id": "edit-fake", "path": "edl.json"}).status_code == 400
    assert client.get("/api/media", params={"id": "../x", "path": "a.png"}).status_code == 400


def test_media_assets(client, fake_root):
    m = fake_root / "assets" / "music"
    m.mkdir(parents=True)
    (m / "sb-X.mp3").write_bytes(b"mp3")
    r = client.get("/api/media", params={"id": "_assets", "path": "music/sb-X.mp3"})
    assert r.status_code == 200 and r.headers["content-type"] == "audio/mpeg"
    assert client.get("/api/media", params={"id": "_assets", "path": "../edit-fake/preview.mp4"}).status_code == 400


def test_midia_inventario(client, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "thumbs").mkdir()
    (proj / "thumbs" / "c.png").write_bytes(b"p")
    (proj / "ui").mkdir(exist_ok=True)
    (proj / "ui" / "capa.jpg").write_bytes(b"j")          # ui/ fica fora
    (proj / "ui" / "state.json").write_text(json.dumps({"thumbnail": "thumbs/c.png"}), encoding="utf-8")
    m = fake_root / "assets" / "music"
    m.mkdir(parents=True)
    (m / "sb-X.mp3").write_bytes(b"mp3")
    j = client.get("/api/midia", params={"id": "edit-fake"}).json()
    paths = {a["path"] for a in j["arquivos"]}
    assert {"preview.mp4", "thumbs/c.png"} <= paths and "ui/capa.jpg" not in paths
    assert j["thumbnail"] == "thumbs/c.png" and j["principal"] == "preview.mp4"
    assert [t["path"] for t in j["trilhas"]] == ["sb-X.mp3"]


def test_doc_raw_e_put(client, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "roteiro.md").write_text("# a\n", encoding="utf-8")
    assert client.get("/api/doc", params={"id": "edit-fake", "name": "roteiro.md"}).json()["raw"] == "# a\n"
    r = client.put("/api/doc", params={"id": "edit-fake", "name": "roteiro.md"}, json={"content": "# b\n"})
    assert r.status_code == 200 and (proj / "roteiro.md").read_text(encoding="utf-8") == "# b\n"
    assert client.put("/api/doc", params={"id": "edit-fake", "name": "novo.md"}, json={"content": "x"}).status_code == 404
    assert client.put("/api/doc", params={"id": "edit-fake", "name": "../x.md"}, json={"content": "x"}).status_code == 400
    assert client.put("/api/doc", params={"id": "edit-fake", "name": "roteiro.md"}, json={}).status_code == 400


def test_reply_guarda_historico_e_consome_anexos(client, fake_root):
    q = fake_root / "edit-fake" / "ui" / "queue.json"
    q.parent.mkdir(exist_ok=True)
    q.write_text(json.dumps([{"id": 1, "type": "instrucao", "target": None, "text": "thumb", "status": "waiting_reply",
                              "resultado": "qual das 3?", "reply": None,
                              "anexos": [{"path": "thumbs/a.png"}], "opcoes": ["A", "B"]}]), encoding="utf-8")
    e = client.post("/api/reply", params={"id": "edit-fake"}, json={"qid": 1, "text": "A"}).json()
    assert [(h["de"], h["texto"]) for h in e["historico"]] == [("claude", "qual das 3?"), ("voce", "A")]
    assert e["historico"][0]["anexos"] == [{"path": "thumbs/a.png"}]
    assert "anexos" not in e and "opcoes" not in e and e["status"] == "pending"


def test_midia_pasta_cheia_nao_esconde_o_resto(client, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "clips_zoom").mkdir()
    for i in range(80):
        (proj / "clips_zoom" / f"seg_{i:03}.mp4").write_bytes(b"x")
    (proj / "thumbs").mkdir()
    (proj / "thumbs" / "a.png").write_bytes(b"p")
    arqs = client.get("/api/midia", params={"id": "edit-fake"}).json()["arquivos"]
    assert arqs[0]["pasta"] == ""                                   # raiz primeiro
    assert sum(a["pasta"] == "clips_zoom" for a in arqs) == 60      # teto por pasta
    assert any(a["path"] == "thumbs/a.png" for a in arqs)


def test_midia_entregas_e_thumbnail_em_export(client, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "final.mp4").write_bytes(b"F" * 123)
    exp = fake_root / "Export"
    exp.mkdir(exist_ok=True)
    (exp / "Meu video - horizontal.mp4").write_bytes(b"F" * 123)
    (exp / "Meu video - thumb 1.png").write_bytes(b"p")
    (exp / "Outro video - thumb 1.png").write_bytes(b"p")
    (proj / "ui").mkdir(exist_ok=True)
    (proj / "ui" / "state.json").write_text(json.dumps({"thumbnail": "Export/Meu video - thumb 1.png"}), encoding="utf-8")
    j = client.get("/api/midia", params={"id": "edit-fake"}).json()
    assert [e["path"] for e in j["entregas"]] == ["Meu video - horizontal.mp4", "Meu video - thumb 1.png"]
    assert j["thumbnail"] == "Export/Meu video - thumb 1.png"
    r = client.get("/api/media", params={"id": "_export", "path": "Meu video - thumb 1.png"})
    assert r.status_code == 200


def test_midia_avisa_pasta_cortada(client, fake_root):
    d = fake_root / "edit-fake" / "segs"
    d.mkdir()
    for i in range(65):
        (d / f"s{i:03}.png").write_bytes(b"p")
    j = client.get("/api/midia", params={"id": "edit-fake"}).json()
    assert j["cortadas"] == {"segs": 65}
    assert sum(1 for a in j["arquivos"] if a["pasta"] == "segs") == 60
