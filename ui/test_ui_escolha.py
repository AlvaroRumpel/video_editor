"""Tela de escolha na Visão, mídia citada no texto do chat, amostras no hero."""
import json

from test_ui_smoke import fake_root, page, pw, ui_url  # noqa: F401 — fixtures
from test_ui_chat import PNG


def _fila(proj, entradas):
    (proj / "ui" / "queue.json").write_text(json.dumps(entradas), encoding="utf-8")


def test_escolha_com_opcao_por_anexo(page, ui_url, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "thumbs").mkdir()
    for n in "abc":
        (proj / "thumbs" / f"{n}.png").write_bytes(PNG)
    _fila(proj, [{"id": 7, "type": "instrucao", "text": "Thumbnail (aberto pelo Claude)", "status": "waiting_reply",
                  "resultado": "qual das 3?", "opcoes": ["A", "B", "C"],
                  "anexos": [{"path": f"thumbs/{n}.png", "legenda": n.upper()} for n in "abc"]}])
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector("#visao-escolha .esc-card img")
    assert page.locator("#visao-escolha .esc-card").count() == 3
    assert page.locator("#visao-escolha .esc-card .esc-opcao").count() == 3   # botão embaixo de cada imagem
    page.click("#visao-escolha .esc-opcao[data-texto=C]")
    page.wait_for_function("document.getElementById('visao-escolha').hidden")
    q = json.loads((proj / "ui" / "queue.json").read_text(encoding="utf-8"))[0]
    assert q["reply"] == "C" and q["status"] == "pending"


def test_midia_citada_no_texto_vira_anexo(page, ui_url, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "thumbs").mkdir()
    (proj / "thumbs" / "a.png").write_bytes(PNG)
    m = fake_root / "assets" / "music"
    m.mkdir(parents=True)
    (m / "sb-Calma.mp3").write_bytes(b"x")
    _fila(proj, [{"id": 8, "type": "instrucao", "text": "trilha", "status": "waiting_reply",
                  "resultado": "Veja thumbs/a.png e thumbs/nao-existe.png. Sugiro a trilha sb-Calma, aprova?"}])
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector("#queue-panel .chat-anexo audio")
    assert "sb-Calma.mp3" in page.locator("#queue-panel .chat-anexo audio").get_attribute("src")
    page.wait_for_function("document.querySelectorAll('#queue-panel .chat-anexo img').length === 1")   # o inexistente some
    page.wait_for_selector("#visao-escolha .esc-card audio")   # sem `anexos` no pedido: a tela de escolha abre mesmo assim
    page.click(".chat-atalho[data-tab=board]")


def test_hero_lista_amostras(page, ui_url, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "amostra").mkdir()
    (proj / "amostra" / "rascunho.mp4").write_bytes(b"\x00" * 16)
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector(".hero-outro")
    assert "amostra/rascunho.mp4" in page.locator(".hero-outro").inner_text()
    page.click(".hero-outro")
    page.wait_for_selector("#lightbox video")
