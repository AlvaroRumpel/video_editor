"""Conversa (chat.js): chat por projeto, anexos, opções, rascunho, título da aba."""
import json

from test_ui_smoke import fake_root, page, pw, ui_url  # noqa: F401 — fixtures

PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")


def _fila(proj, entradas):
    (proj / "ui" / "queue.json").write_text(json.dumps(entradas), encoding="utf-8")


def test_anexos_e_opcoes(page, ui_url, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "thumbs").mkdir()
    (proj / "thumbs" / "a.png").write_bytes(PNG)
    _fila(proj, [{"id": 5, "type": "instrucao", "text": "Thumbnails (aberto pelo Claude)", "status": "waiting_reply",
                  "resultado": "qual thumb?", "anexos": [{"path": "thumbs/a.png", "legenda": "A"}],
                  "opcoes": ["A", "B"]}])
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector(".chat-opcao")
    img = page.locator("#queue-panel .chat-anexos img")
    assert img.count() == 1 and "path=thumbs%2Fa.png" in img.get_attribute("src")
    assert page.locator(".chat-opcao").count() == 2
    assert page.locator(".queue-reply-input").count() == 1   # texto livre continua
    assert page.locator(".chat-abertura .chat-quem").inner_text().lower() == "claude"
    page.click(".chat-opcao[data-texto=B]")
    page.wait_for_function("!document.querySelector('.chat-opcao')")
    q = json.loads((proj / "ui" / "queue.json").read_text(encoding="utf-8"))[0]
    assert q["reply"] == "B" and q["status"] == "pending"
    # rodada antiga vira histórico e o anexo continua visível (menor)
    page.wait_for_selector(".chat-anexos.menor img")


def test_chat_do_projeto_filtra_global(page, ui_url, fake_root):
    _fila(fake_root / "edit-fake", [{"id": 3, "type": "instrucao", "text": "do projeto", "status": "done"}])
    rt = fake_root / ".ui-runtime"
    rt.mkdir(exist_ok=True)
    (rt / "queue.json").write_text(json.dumps([
        {"id": 1, "type": "novo-projeto", "text": "Edit Fake", "target": {"nome": "Edit Fake"}, "status": "done"},
        {"id": 2, "type": "novo-projeto", "text": "outro projeto", "target": {"nome": "outro"}, "status": "pending"}]),
        encoding="utf-8")
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector(".chat-pedido")
    textos = page.locator(".chat-pedido .chat-abertura .chat-texto").all_inner_texts()
    assert textos == ["Edit Fake", "do projeto"]   # cronológico, sem o global de outro projeto
    assert page.locator("#chat-title").text_content() == "Conversa"


def test_rascunho_sobrevive_redesenho_e_titulo(page, ui_url, fake_root):
    proj = fake_root / "edit-fake"
    _fila(proj, [{"id": 1, "type": "instrucao", "text": "x", "status": "waiting_reply", "resultado": "?"},
                 {"id": 2, "type": "instrucao", "text": "y", "status": "waiting_reply", "resultado": "??"}])
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector("#queue-panel .queue-reply-input")
    page.wait_for_function("document.title === '(2) video_editor'")
    page.fill("#queue-panel .queue-reply-input[data-qid='1']", "rascunho")
    # muda outro pedido: força redesenho real
    _fila(proj, [{"id": 1, "type": "instrucao", "text": "x", "status": "waiting_reply", "resultado": "?"},
                 {"id": 2, "type": "instrucao", "text": "y", "status": "done", "resultado": "ok"}])
    page.evaluate("loadProject(S.pid)")
    page.wait_for_function("document.title === '(1) video_editor'")
    assert page.input_value("#queue-panel .queue-reply-input[data-qid='1']") == "rascunho"
    assert page.evaluate("document.activeElement.dataset.qid") == "1"


def test_caixa_de_entrada(page, ui_url, fake_root):
    _fila(fake_root / "edit-fake", [{"id": 1, "type": "instrucao", "text": "pergunta", "status": "waiting_reply",
                                     "resultado": "?"}])
    page.goto(ui_url + "/#/", wait_until="domcontentloaded")
    page.wait_for_selector("#queue-panel a[href='#/p/edit-fake']")
    assert page.locator("#chat-title").text_content() == "Caixa de entrada"
    page.wait_for_function("document.title === '(1) video_editor'")
