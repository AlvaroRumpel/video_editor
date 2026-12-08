"""Smoke da home e do modal Novo vídeo."""
import json

from test_ui_smoke import fake_root, page, ui_url  # noqa: F401


def test_vazio_some_e_aparece_com_chip(page, ui_url, fake_root):
    (fake_root / "edit" / "vazia" / "ui").mkdir(parents=True)
    page.goto(ui_url + "/#/", wait_until="domcontentloaded")
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_selector(".lib-card")
    assert page.locator(".lib-card", has_text="vazia").count() == 0
    page.click(".lib-chip[data-vazios]")
    page.wait_for_selector(".lib-card >> text=vazia")
    page.click(".lib-chip[data-vazios]")
    page.fill("#lib-busca", "vazia")   # busca acha vazio com chip desligado
    page.wait_for_selector(".lib-card >> text=vazia")


def test_roteiro_grava_pedido(page, ui_url, fake_root):
    page.goto(ui_url + "/#/", wait_until="domcontentloaded")
    page.click("#btn-new")
    page.click(".novo-card[data-intencao=roteiro]")
    page.fill("#new-descricao", "prazos")
    page.fill("#new-nome", "prazos-x")
    page.fill("#new-duracao", "10")
    page.fill("#new-publico", "calouros")
    page.click("#new-send")
    page.wait_for_selector(".novo-toast")
    q = json.loads((fake_root / ".ui-runtime" / "queue.json").read_text(encoding="utf-8"))
    t = q[-1]
    assert t["type"] == "roteiro"
    assert t["target"] == {"tema": "prazos", "duracao_min": 10, "publico": "calouros", "nome": "prazos-x"}


def test_validacao_inline(page, ui_url):
    page.goto(ui_url + "/#/", wait_until="domcontentloaded")
    page.click("#btn-new")
    page.click(".novo-card[data-intencao=roteiro]")
    page.click("#new-send")
    assert page.locator("[data-erro=descricao]").is_visible()
    assert page.locator("[data-erro=nome]").is_visible()
    assert page.locator("#modal").is_visible()
