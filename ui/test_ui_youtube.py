"""Aba YouTube: gerar, renderizar publicacao.md, escolher título, edição sobrevive."""
import json

from test_ui_smoke import ui_url, page, fake_root  # noqa: F401

PUB = """# Publicação: x
## Títulos
- Título um
- Título dois que é bem mais longo do que sessenta caracteres para disparar o alerta
## Descrição
Linha 1
Linha 2
## Capítulos
0:00 Abertura
0:30 Meio
1:15 Fim
## Tags
a, b, c
## Extra
algo
"""


def _fila(fake_root):
    q = json.loads((fake_root / "edit-fake" / "ui" / "queue.json").read_text(encoding="utf-8"))
    return q if isinstance(q, list) else q.get("pedidos", q.get("queue", []))


def _abre(page, ui_url, sel):
    page.goto(ui_url + "/#/p/edit-fake/youtube", wait_until="domcontentloaded")
    page.wait_for_selector(sel)


def test_sem_arquivo_gerar_enfileira(page, ui_url, fake_root):
    _abre(page, ui_url, "#yt-gerar")
    page.click("#yt-gerar")
    page.wait_for_selector(".yt-gerando")
    r = [x for x in _fila(fake_root) if x.get("type") == "instrucao"][-1]
    assert r["target"]["doc"] == "publicacao.md"
    assert "titles-and-thumbnails" in r["text"]


def test_com_arquivo_renderiza_e_escolhe_titulo(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "publicacao.md").write_text(PUB, encoding="utf-8")
    _abre(page, ui_url, ".yt-card")
    assert page.locator(".yt-item").count() == 2
    assert page.locator(".yt-n.warn").count() == 1
    assert page.locator(".yt-cap").count() == 3
    assert page.locator(".yt-tag").count() == 3
    assert "algo" in page.inner_text("#tab-youtube")
    page.click("[data-titulo='Título dois que é bem mais longo do que sessenta caracteres para disparar o alerta']")
    page.wait_for_selector(".yt-item.on")
    st = json.loads((fake_root / "edit-fake" / "ui" / "state.json").read_text(encoding="utf-8"))
    assert st["titulo"].startswith("Título dois")


def test_edicao_sobrevive_a_rerender(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "publicacao.md").write_text(PUB, encoding="utf-8")
    _abre(page, ui_url, "#yt-edit")
    page.click("#yt-edit")
    page.fill("#yt-ta", "rascunho meu")
    page.evaluate("renderYoutube()")
    page.wait_for_timeout(300)
    assert page.input_value("#yt-ta") == "rascunho meu"
    page.press("#yt-ta", "Control+s")
    page.wait_for_function("!document.getElementById('yt-dirty') || document.getElementById('yt-dirty').hidden")
    assert (fake_root / "edit-fake" / "publicacao.md").read_text(encoding="utf-8") == "rascunho meu"


def test_copiar_poe_o_texto_na_area_de_transferencia(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "publicacao.md").write_text(PUB, encoding="utf-8")
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    _abre(page, ui_url, ".yt-btn[data-c]")
    b = page.locator(".yt-btn[data-c]").first
    b.click()
    page.wait_for_function("document.querySelector('.yt-btn[data-c]').textContent === 'copiado'")
    assert page.evaluate("navigator.clipboard.readText()").strip() != ""


def test_sair_do_projeto_com_edicao_pede_confirmacao(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "publicacao.md").write_text(PUB, encoding="utf-8")
    _abre(page, ui_url, "#yt-edit")
    page.click("#yt-edit")
    page.fill("#yt-ta", "rascunho meu")
    page.once("dialog", lambda d: d.dismiss())          # cancelar: fica no projeto, rascunho intacto
    page.evaluate("location.hash = '#/'")
    page.wait_for_function("location.hash.includes('edit-fake')")
    assert page.input_value("#yt-ta") == "rascunho meu"
    page.once("dialog", lambda d: d.accept())           # confirmar: sai
    page.evaluate("location.hash = '#/'")
    page.wait_for_function("document.body.dataset.route === 'library'")
