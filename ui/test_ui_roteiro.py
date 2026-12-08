"""Aba Roteiro: criar pedido, pacote, editar/salvar, edição sobrevive a re-render."""
import json

from test_ui_smoke import ui_url, page, fake_root  # noqa: F401

ROTEIRO = """# Roteiro: Teste

## Pacote
- **Título:** Troquei de emprego por estabilidade.
- **Thumb:** rosto grande. Texto: **"SEGURO"**.
- **Alternativas:** "Alt um" · "Alt dois"
- **Espectador:** dev que foi demitido.

## Hook (0:00-0:20)
"Eu troquei de emprego." [F12]
"""


def _abre(page, ui_url, fake_root, roteiro=ROTEIRO):
    if roteiro is not None:
        (fake_root / "edit-fake" / "roteiro.md").write_text(roteiro, encoding="utf-8")
    page.goto(ui_url + "/#/p/edit-fake/roteiro", wait_until="domcontentloaded")


def test_sem_roteiro_cria_pedido(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root, None)
    page.wait_for_selector("#rot-form")
    page.click("#rot-pedir")
    assert page.locator("#rot-erro").is_visible()
    page.fill("#rot-tema", "mercado tech")
    page.fill("#rot-dur", "8")
    page.fill("#rot-pub", "devs")
    page.click("#rot-pedir")
    page.wait_for_selector("text=Pedido enviado")
    q = json.loads((fake_root / ".ui-runtime" / "queue.json").read_text(encoding="utf-8"))
    q = q if isinstance(q, list) else q.get("pedidos", q.get("queue", []))
    r = [x for x in q if x.get("type") == "roteiro"][-1]
    assert r["target"]["nome"] == "edit-fake"
    assert r["target"]["tema"] == "mercado tech"
    assert r["target"]["duracao_min"] == 8


def test_pacote_e_indice(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root)
    page.wait_for_selector(".rot-titulo")
    assert "Troquei de emprego" in page.inner_text(".rot-titulo")
    assert page.locator(".rot-chip").count() == 2
    assert page.locator(".rot-toc a", has_text="0:00–0:20").count() == 1
    assert page.locator(".rot-tag").inner_text() == "[F12]"


def test_editar_e_salvar(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root)
    page.click(".rot-seg button[data-m=editar]")
    page.wait_for_selector("#rot-ta")
    page.fill("#rot-ta", "# Novo\n\ntexto editado\n")
    assert page.locator("#rot-dirty").is_visible()
    page.press("#rot-ta", "Control+s")
    page.wait_for_function("document.getElementById('rot-dirty').hidden")
    assert (fake_root / "edit-fake" / "roteiro.md").read_text(encoding="utf-8") == "# Novo\n\ntexto editado\n"


def test_edicao_sobrevive_a_rerender(page, ui_url, fake_root):
    _abre(page, ui_url, fake_root)
    page.click(".rot-seg button[data-m=editar]")
    page.wait_for_selector("#rot-ta")
    page.fill("#rot-ta", "rascunho meu")
    (fake_root / "edit-fake" / "roteiro.md").write_text("mudou no disco\n", encoding="utf-8")
    page.evaluate("renderRoteiro()")
    page.wait_for_function("!document.getElementById('rot-stale').hidden")
    assert page.input_value("#rot-ta") == "rascunho meu"


def test_clique_na_etiqueta_abre_a_pesquisa_no_fato(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "pesquisa.md").write_text("# Pesquisa\n\n- [F12] dado oficial do fato\n", encoding="utf-8")
    _abre(page, ui_url, fake_root)
    page.wait_for_selector(".rot-tag")
    page.click(".rot-tag")
    page.wait_for_selector("#rot-main.pesq")
    assert "dado oficial" in page.inner_text(".rot-flash")
