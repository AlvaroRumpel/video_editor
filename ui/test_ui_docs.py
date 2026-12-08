"""Aba Docs: editar/salvar, não perder edição, pedir mudança."""
import json

from test_ui_smoke import ui_url, page, fake_root  # noqa: F401


def _abre(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "roteiro.md").write_text("# Roteiro\n\nPrimeira frase do roteiro.\n", encoding="utf-8")
    page.goto(ui_url + "/#/p/edit-fake/docs", wait_until="domcontentloaded")
    page.wait_for_selector(".docs-md")


def test_editar_e_salvar(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root)
    page.click(".docs-seg button[data-m=editar]")
    page.wait_for_selector("#docs-ta")
    page.fill("#docs-ta", "# Novo\n\ntexto editado\n")
    assert page.locator(".docs-dirty").is_visible()
    page.press("#docs-ta", "Control+s")
    page.wait_for_function("!document.querySelector('.docs-dirty') || document.querySelector('.docs-dirty').hidden")
    assert (fake_root / "edit-fake" / "roteiro.md").read_text(encoding="utf-8") == "# Novo\n\ntexto editado\n"


def test_edicao_sobrevive_a_rerender(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root)
    page.click(".docs-seg button[data-m=editar]")
    page.fill("#docs-ta", "rascunho meu")
    (fake_root / "edit-fake" / "roteiro.md").write_text("mudou no disco\n", encoding="utf-8")
    page.evaluate("renderDocsTab()")
    page.wait_for_function("!document.getElementById('docs-stale').hidden")
    assert page.input_value("#docs-ta") == "rascunho meu"


def test_pedir_mudanca_com_selecao(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root)
    page.evaluate("""() => {
      const p = document.querySelector('.docs-md p'); const r = document.createRange();
      r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      document.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));
    }""")
    page.click("#docs-sel-btn")
    page.fill("#docs-ask-ta", "mais curto")
    page.press("#docs-ask-ta", "Enter")
    page.wait_for_selector("#docs-ask", state="detached")
    q = json.loads((fake_root / "edit-fake" / "ui" / "queue.json").read_text(encoding="utf-8"))
    q = q if isinstance(q, list) else q.get("pedidos", q.get("queue", []))
    r = [x for x in q if x.get("type") == "instrucao"][-1]
    assert r["target"] == {"doc": "roteiro.md", "trecho": "Primeira frase do roteiro."}
    assert r["text"] == "mais curto"
