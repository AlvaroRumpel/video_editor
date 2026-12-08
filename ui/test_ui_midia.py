"""Smoke da Visão (hero) + aba Mídia + lightbox."""
import json

import pytest

from test_ui_smoke import ui_url, page, fake_root  # noqa: F401 — fixtures


def _state(fake_root, **kw):
    p = fake_root / "edit-fake" / "ui" / "state.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    d.update(kw)
    p.write_text(json.dumps(d), encoding="utf-8")


def test_hero_video_nao_recria_e_mostra_render(page, ui_url, fake_root):
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector("#visao-hero video")
    assert "preview.mp4" in page.get_attribute("#visao-hero video", "src")
    page.evaluate("document.querySelector('#visao-hero video').dataset.marca = 'x'")
    page.evaluate("S.proj.state.render = {fase: 'segmentos', pct: 40, eta: 65, seg: 2, total: 5, log: 'seg 2 ok'}; renderHero()")
    page.wait_for_selector(".hero-render:not([hidden])")
    txt = page.inner_text(".hero-render")
    assert "seg 2/5" in txt and "1:05" in txt and "seg 2 ok" in txt
    assert page.get_attribute("#visao-hero video", "data-marca") == "x"   # mesmo elemento
    page.evaluate("S.proj.state.render.pct = 100; renderHero()")
    assert page.locator(".hero-render").is_hidden()


def test_aba_midia_lista_thumbs_e_trilha(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "thumbs").mkdir()
    (fake_root / "edit-fake" / "thumbs" / "a.png").write_bytes(b"\x89PNG")
    (fake_root / "assets" / "music").mkdir(parents=True, exist_ok=True)
    (fake_root / "assets" / "music" / "calma.mp3").write_bytes(b"\x00" * 8)
    _state(fake_root, audio={"trilha": "calma"})
    page.goto(ui_url + "/#/p/edit-fake/midia", wait_until="domcontentloaded")
    page.wait_for_selector(".m-sec")
    assert page.locator(".m-sec[data-pasta=thumbs] .m-img").count() == 1
    assert "calma.mp3" in page.inner_text(".m-trilha.em-uso")
    page.click(".m-chip[data-tipo=audio]")
    assert page.locator(".m-img").count() == 0


def test_lightbox_abre_e_fecha_com_esc(page, ui_url, fake_root):
    (fake_root / "edit-fake" / "thumbs").mkdir()
    (fake_root / "edit-fake" / "thumbs" / "a.png").write_bytes(b"\x89PNG")
    page.goto(ui_url + "/#/p/edit-fake/midia", wait_until="domcontentloaded")
    page.wait_for_selector(".m-img")
    page.click(".m-img")
    assert page.locator("#lightbox").is_visible()
    assert page.locator("#lightbox img").count() == 1
    page.keyboard.press("Escape")
    assert page.locator("#lightbox").is_hidden()


def test_cartao_thumbnail_mostra_as_compostas_de_export(page, ui_url, fake_root):
    proj = fake_root / "edit-fake"
    (proj / "thumbs").mkdir()
    (proj / "thumbs" / "a.png").write_bytes(b"PNG")          # quadro cru: não é opção
    (proj / "final.mp4").write_bytes(b"F" * 321)
    (fake_root / "Formatos" / "teste.md").write_text("---\netapas: cortes, thumbnail\n---\n# t\n", encoding="utf-8")
    exp = fake_root / "Export"
    exp.mkdir(exist_ok=True)
    (exp / "Meu video - horizontal.mp4").write_bytes(b"F" * 321)
    for n in (1, 2):
        (exp / f"Meu video - thumb {n}.png").write_bytes(b"PNG")
    page.goto(ui_url + "/#/p/edit-fake/board", wait_until="domcontentloaded")
    page.wait_for_selector("#card-thumbnail .thumb-op")
    ops = page.locator("#card-thumbnail .thumb-op")
    assert ops.count() == 2
    assert "thumb 1" in ops.first.inner_text()
    assert "_export" in ops.first.locator("img").get_attribute("src")
    page.goto(ui_url + "/#/p/edit-fake/midia", wait_until="domcontentloaded")
    page.wait_for_selector(".m-sec[data-pasta='Export (entrega)'] .m-img")
