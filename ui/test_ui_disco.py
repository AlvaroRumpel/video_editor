"""Aba disco: lista, checkbox só no regenerável, modal próprio e Lixeira injetada."""
import limpeza
from test_ui_smoke import ui_url, page, pw, fake_root  # noqa: F401


def test_marcar_confirmar_e_mandar_para_lixeira(page, ui_url, fake_root, monkeypatch):
    chamadas = []
    monkeypatch.setattr(limpeza, "para_lixeira", lambda path: chamadas.append(path))
    proj = fake_root / "edit-fake"
    (proj / "qc").mkdir()
    (proj / "qc" / "folha.png").write_bytes(b"x" * 2000)
    (proj / "roteiro.md").write_text("# r", encoding="utf-8")

    page.goto(ui_url + "/#/p/edit-fake/disco", wait_until="domcontentloaded")
    page.wait_for_selector(".dk-tab")
    assert page.locator(".dk-row[data-path='qc']").count() == 1
    assert page.locator(".dk-row[data-path='roteiro.md']").count() == 1
    assert page.locator(".dk-row[data-path='qc'] .dk-chk").count() == 1
    assert page.locator(".dk-row[data-path='roteiro.md'] .dk-chk").count() == 0
    assert page.locator(".dk-aviso").first.is_visible()                     # sem entrega: aviso, nada marcado
    assert not page.is_checked(".dk-row[data-path='qc'] .dk-chk")

    page.check(".dk-row[data-path='qc'] .dk-chk")
    page.evaluate("renderDisco()")                                           # SSE não perde a seleção
    assert page.is_checked(".dk-row[data-path='qc'] .dk-chk")
    assert "1 item" in page.inner_text("#dk-resumo")
    page.click("#dk-apagar")
    page.wait_for_selector(".dk-modal")
    assert "Lixeira do Windows" in page.inner_text(".dk-modal")
    page.click("#dk-confirmar")
    page.wait_for_selector(".dk-msg")
    assert chamadas == [(proj / "qc").resolve()]
