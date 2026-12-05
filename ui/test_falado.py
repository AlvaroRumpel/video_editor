import math

import pytest

import falado
import motion


def test_tema_pessoal_carrega():
    t = motion.carregar_tema("pessoal")
    assert t["cores"]["acento"] == "#4D8DFF"
    assert t["cores"]["fundo"]["escuro"] == "#070b16"
    assert t["fontes"]["punch"] == {"familia": "K Inter", "peso": 900}


def test_cobrir_cover_e_ancora():
    r = falado.cobrir({"x": 0, "y": 920, "w": 1080, "h": 1000}, (1920, 1080), (960, 400), [0.5, 0.38])
    assert r["escala"] == pytest.approx(max(1080 / 1920, 1000 / 1080))
    assert r["x"] + 960 * r["escala"] == pytest.approx(540, abs=1)


def test_cobrir_clamp_borda():
    r = falado.cobrir({"x": 0, "y": 0, "w": 1080, "h": 1920}, (1920, 1080), (60, 400), [0.5, 0.38])
    assert r["x"] <= 0
    assert r["x"] + 1920 * r["escala"] >= 1080


def test_escala_max_vertical():
    assert falado.escala_max("9:16", "D", (1920, 1080)) == pytest.approx(1920 / 1080)
    assert falado.escala_max("9:16", "D", (1280, 720)) > 2.6


def test_norm():
    assert falado.norm("Rápido,") == "rapido"
    assert falado.norm("API!") == "api"


def test_legenda_fora_do_rosto():
    for asp, lays in falado.GEOMETRIA.items():
        for lay, g in lays.items():
            c, L = g["camera"], g["legenda"]
            fx, fy = c["x"] + g["rosto"][0] * c["w"], c["y"] + g["rosto"][1] * c["h"]
            px = min(max(fx, L["x"]), L["x"] + L["w"])
            py = min(max(fy, L["y"]), L["y"] + L["h"])
            assert math.hypot(px - fx, py - fy) >= 140, (asp, lay)


def test_legendas_agrupa_e_destaca():
    P = lambda i, w: {"t": i * 0.3, "e": i * 0.3 + 0.2, "w": w}
    g = falado.legendas([P(i, w) for i, w in enumerate(["um", "dois", "tres", "muito", "rápido."])],
                        0, 5, ["rapido"])
    assert [len(x["pal"]) for x in g] == [3, 2]
    assert g[1]["pal"][1]["chave"] is True and g[0]["pal"][0]["chave"] is False
    assert g[-1]["t1"] == 5
    g = falado.legendas([{"t": 0, "e": 0.2, "w": "a"}, {"t": 0.7, "e": 0.9, "w": "b"}], 0, 2, [])
    assert len(g) == 2


def test_legendas_com_ini_absoluto():
    P = lambda t, w: {"t": t, "e": t + 0.2, "w": w}
    pal = [P(1, "fora"), P(5, "a"), P(5.3, 'b."'), P(5.6, "c"), P(5.9, ""), P(9, "depois")]
    g = falado.legendas(pal, 5, 8, [])
    assert [x["t0"] for x in g] == [5, 5.6]
    assert g[0]["t1"] == 5.6 and g[-1]["t1"] == 8
    assert [p["w"] for x in g for p in x["pal"]] == ["a", 'b."', "c", ""]


# ---- modo falado no motion ----
import copy
import json
import shutil
import subprocess


@pytest.fixture(scope="module")
def cam6s(tmp_path_factory):
    d = tmp_path_factory.mktemp("cam")
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1920x1080:r=30:d=6",
                    "-pix_fmt", "yuv420p", str(d / "corte.mp4")], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=30:d=6",
                    "-pix_fmt", "yuv420p", str(d / "corte720.mp4")], check=True)
    return d


BASE = {"marca": "pessoal", "aspecto": "9:16", "modo": "falado",
        "camera": {"arquivo": "corte.mp4", "rosto": [960, 400]}, "palavras": "palavras.json",
        "cenas": [{"id": "c01", "tipo": "falado", "layout": "D", "ini": 0.0, "fim": 3.4, "destaques": ["rapido"],
                   "beats": [{"faz": "chip", "s": 1.2, "texto": "3 apps no ar"}]},
                  {"id": "c02", "tipo": "falado", "layout": "A", "ini": 3.4, "fim": 6.0}]}


def _fal(tmp_path, cam6s, mut=None):
    for f in ("corte.mp4", "corte720.mp4"):
        shutil.copy(cam6s / f, tmp_path / f)
    (tmp_path / "f.png").write_bytes(b"png")
    (tmp_path / "palavras.json").write_text(json.dumps(
        [{"t": 0.2, "e": 0.5, "w": "muito"}, {"t": 0.6, "e": 0.9, "w": "rápido."}, {"t": 3.5, "e": 3.8, "w": "fim"}]))
    d = copy.deepcopy(BASE)
    if mut:
        mut(d)
    return d


def _motivos(d, tmp_path):
    return " | ".join(x["motivo"] for x in motion.validar(d, tmp_path))


def test_valida_falado_ok(tmp_path, cam6s):
    assert motion.validar(_fal(tmp_path, cam6s), tmp_path) == []


@pytest.mark.parametrize("ini", [3.5, 3.3])
def test_falado_buraco_ou_sobreposicao(tmp_path, cam6s, ini):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(ini=ini))
    assert "contínu" in _motivos(d, tmp_path)


def test_falado_passa_da_camera(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(fim=7.0))
    assert "câmera" in _motivos(d, tmp_path)


def test_falado_beat_fora_do_layout(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(beats=[{"faz": "chip", "s": 0.5, "texto": "x"}]))
    m = _motivos(d, tmp_path)
    assert "chip" in m and "D" in m


def test_falado_beat_perto_do_fim(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][0]["beats"][0].update(s=2.8))
    assert "beat" in _motivos(d, tmp_path)


def test_falado_imagem_sem_credito(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(layout="E", beats=[{"faz": "imagem", "s": 0.5, "arquivo": "f.png"}]))
    assert "credito" in _motivos(d, tmp_path)


def test_falado_cd_bloqueado_720p(tmp_path, cam6s):
    def mut(d):
        d["camera"]["arquivo"] = "corte720.mp4"
        d["cenas"][1].update(layout="C")
    m = _motivos(_fal(tmp_path, cam6s, mut), tmp_path)
    assert "720" in m or "ampli" in m
    d = _fal(tmp_path, cam6s, lambda d: (mut(d), d.update(aspecto="16:9")))
    assert "ampli" not in _motivos(d, tmp_path)


def test_falado_layout_longo_avisa(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: (d["cenas"].pop(), d["cenas"][0].update(fim=7.0, beats=[])))
    # câmera de 6 s: usa um corte maior só no aviso (validar checa a câmera, avisos não)
    assert any("c01" in a for a in falado.avisos(d))
    d["cenas"][0]["fim"] = 6.0
    d["cenas"][0]["ini"] = 0.0
    assert motion.validar(d, tmp_path) == []


def test_resolver_falado(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s)
    r = motion.resolver(d, motion.carregar_tema("pessoal"), tmp_path)
    c = r["cenas"][0]
    assert c["saida"] is None and c["dur"] == pytest.approx(3.4) and c["fundo"] == "escuro" and c["fixos"] is False
    assert c["legendas"] and "escala" in c["camera_px"]


def test_falado_beat_s_negativo(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][0]["beats"][0].update(s=-0.5))
    assert "beat" in _motivos(d, tmp_path)


def test_falado_camera_corrompida_vira_erro(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s)
    (tmp_path / "corte.mp4").write_bytes(b"nao e video")
    assert "camera" in _motivos(d, tmp_path)


def test_falado_tipo_e_modo_casam(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(tipo="frase"))
    assert motion.validar(d, tmp_path)
    d = _fal(tmp_path, cam6s, lambda d: d.pop("modo"))
    assert motion.validar(d, tmp_path)


def _montado(tmp_path, cam6s, extra_beats=True, mut=None):
    def m(d):
        if extra_beats:
            shutil.copy(tmp_path / "corte.mp4", tmp_path / "b.mp4")
            (tmp_path / "x.png").write_bytes(b"png")
            d["cenas"][0].update(layout="F", beats=[{"faz": "video", "s": 0.5, "arquivo": "b.mp4"}], mascara="b.mp4")
            d["cenas"][1].update(layout="E", beats=[{"faz": "imagem", "s": 0.5, "arquivo": "x.png", "credito": "AP"}])
        if mut:
            mut(d)
    d = _fal(tmp_path, cam6s, m)
    tema = motion.carregar_tema("pessoal")
    r = motion.resolver(d, tema, tmp_path)
    comp = tmp_path / "motion"
    motion._preparar(comp, tmp_path, r, tema, motion.MOTION)
    tempos = {"duracao": 6.0, "cenas": [{"id": "c01", "ini": 0, "dur": 3.4}, {"id": "c02", "ini": 3.4, "dur": 2.6}]}
    return r, tema, comp, motion._html(r, tema, {}, tempos)


def test_html_e_preparar_falado(tmp_path, cam6s):
    import re
    r, tema, comp, html = _montado(tmp_path, cam6s)
    assert re.search(r'<div id="f-cam"><video id="f-cam-v" class="clip" src="midia/camera.mp4"[^>]*data-duration="6.000"', html)
    dados = json.loads(re.search(r"__KIT_DADOS = (.*?);</script>", html).group(1))
    assert set(dados["falado"]) == {"geometria", "fonte", "safe"} and dados["falado"]["safe"] == [80, 180, 1000, 1660] and dados["falado"]["fonte"] == [1920, 1080]
    assert html.count('src="kit/falado.js"') == 1
    tracks = re.findall(r'data-track-index="(\d+)"', html)
    assert len(tracks) == len(set(tracks))
    assert (comp / "midia" / "camera.mp4").is_file() and (comp / "b.mp4").is_file() and (comp / "x.png").is_file()


def test_html_sem_falado_js_fora_do_modo(tmp_path):
    d = {"marca": "pessoal", "cenas": [{"id": "c01", "tipo": "frase", "linhas": [{"texto": "oi"}]}]}
    tema = motion.carregar_tema("pessoal")
    html = motion._html(motion.resolver(d, tema, tmp_path), tema, {}, None)
    assert "falado.js" not in html and "f-cam" not in html
    assert motion._tem_acoes_js({"modo": "doc", "cenas": []}).count("falado.js") == 0


def test_preparar_falado_rejeita_dotdot(tmp_path, cam6s):
    def mut(d):
        d["cenas"][0]["beats"] = [{"faz": "video", "s": 0.5, "arquivo": "../b.mp4"}]
        d["cenas"][0]["layout"] = "F"
    with pytest.raises(ValueError):
        _montado(tmp_path, cam6s, extra_beats=False, mut=lambda d: (mut(d), d["cenas"][0]["beats"][0].update(arquivo="../b.mp4")))


# ---- kit falado.js (e2e) ----
import importlib.util
from pathlib import Path

pw = pytest.mark.skipif(importlib.util.find_spec("playwright") is None, reason="sem playwright")


@pw
def test_falado_e2e_layouts(tmp_path, cam6s):
    from playwright.sync_api import sync_playwright
    d = _fal(tmp_path, cam6s)
    (tmp_path / "cenas.json").write_text(json.dumps(d), encoding="utf-8")
    r = motion.montar(tmp_path)
    assert r["ok"], r["erros"]
    geo = falado.GEOMETRIA["9:16"]
    cam = lambda lay: {k: geo[lay]["camera"][k] for k in "xywh"}
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        try:
            pg = b.new_page(viewport={"width": 1080, "height": 1920})
            erros = []
            pg.on("pageerror", lambda ex: erros.append(str(ex)))
            pg.goto(Path(r["index"]).resolve().as_uri())
            pg.wait_for_function("window.__kit !== undefined", timeout=20000)
            assert pg.evaluate("__kit.erros") == [] and erros == []
            cx = lambda t: pg.evaluate("t => { __kit.ir(t); return __falado.caixa(t); }", t)
            assert {k: cx(1.0)[k] for k in "xywh"} == pytest.approx(cam("D"))
            assert {k: cx(3.6)[k] for k in "xywh"} == pytest.approx(cam("A"))
            m = cx(3.4)
            assert geo["D"]["camera"]["y"] < m["y"] < geo["A"]["camera"]["y"]
            assert geo["A"]["camera"]["h"] < m["h"] < geo["D"]["camera"]["h"]
            # a caixa do DOM segue o __falado.caixa
            box = pg.evaluate("(() => { const r = document.getElementById('f-cam').getBoundingClientRect(); return [r.y, r.height]; })()")
            assert box == pytest.approx([m["y"], m["h"]], abs=1)
            pg.evaluate("__kit.ir(1.0)")
            leg = pg.evaluate("""[...document.querySelectorAll('#c01 .f-leg')]
                .filter(e => getComputedStyle(e).opacity === '1').map(e => e.textContent)""")
            assert len(leg) == 1 and "muito" in leg[0]
            assert pg.evaluate("document.querySelectorAll('#c01 .f-leg .f-chave').length") == 1
            sons = {c["som"] for c in pg.evaluate("__kit.cues")}
            assert {"whoosh", "pop"} <= sons
        finally:
            b.close()


def test_folha_layouts_e2e(tmp_path, cam6s):
    from PIL import Image
    d = _fal(tmp_path, cam6s)
    (tmp_path / "cenas.json").write_text(json.dumps(d), encoding="utf-8")
    out = falado.folha(tmp_path)["layouts"]
    assert [c["id"] for c in out] == ["c01", "c02"] and [c["layout"] for c in out] == ["D", "A"]
    assert out[0]["texto"] == "muito rápido." and out[1]["texto"] == "fim"
    for c in out:
        assert c["erro"] is None and c["png"] == f"layouts/{c['id']}.png"
        assert Image.open(tmp_path / c["png"]).size == (360, 640)
    assert json.loads((tmp_path / "layouts" / "folha.json").read_text(encoding="utf-8"))["layouts"] == out


def test_legenda_dentro_da_safe_area():
    for asp, lays in falado.GEOMETRIA.items():
        x0, y0, x1, y1 = motion.ASPECTOS[asp]["safe"]
        for lay, g in lays.items():
            L = g["legenda"]
            assert x0 <= L["x"] and L["x"] + L["w"] <= x1 and y0 <= L["y"] and L["y"] + L["h"] <= y1, (asp, lay)


BEAT_RUIM = [
    ("A", {"faz": "titulo"}, "texto"),
    ("A", {"faz": "titulo", "texto": "x", "label": 3}, "label"),
    ("A", {"faz": "numero"}, "ate"),
    ("A", {"faz": "numero", "ate": 5, "de": "1"}, "de"),
    ("A", {"faz": "numero", "ate": 5, "sufixo": 2}, "sufixo"),
    ("B", {"faz": "barras", "itens": []}, "itens"),
    ("B", {"faz": "barras", "itens": [{"rotulo": "a", "valor": 1}] * 5}, "itens"),
    ("B", {"faz": "barras", "itens": [{"rotulo": "a", "valor": -1}]}, "barra"),
    ("B", {"faz": "barras", "itens": [{"valor": 1}]}, "barra"),
    ("B", {"faz": "fluxo", "caixas": []}, "caixas"),
    ("B", {"faz": "fluxo", "caixas": ["a", "b"], "destaque": "c"}, "destaque"),
    ("B", {"faz": "fluxo", "caixas": ["a", "b"], "destaque": 2}, "destaque"),
    ("B", {"faz": "lista", "itens": "a"}, "itens"),
    ("D", {"faz": "chip", "texto": ""}, "texto"),
    ("C", {"faz": "palavra"}, "texto"),
    ("E", {"faz": "imagem", "arquivo": "f.png", "credito": "AP", "grifo": [0.5, 0.1, 0.6, 0.1]}, "grifo"),
    ("E", {"faz": "imagem", "arquivo": "f.png", "credito": "AP", "grifo": [0.1, 0.1]}, "grifo"),
    ("F", {"faz": "video", "arquivo": "corte.mp4", "moldura": "tv"}, "moldura"),
]


@pytest.mark.parametrize("lay,beat,palavra", BEAT_RUIM)
def test_falado_campos_do_beat(tmp_path, cam6s, lay, beat, palavra):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(layout=lay, beats=[{"s": 0.5, **beat}]))
    assert palavra in _motivos(d, tmp_path)


BEAT_BOM = [("A", {"faz": "titulo", "texto": "x", "label": "y"}), ("A", {"faz": "numero", "ate": -3, "de": 2, "prefixo": ""}),
            ("B", {"faz": "barras", "itens": [{"rotulo": "a", "valor": 0, "destaque": True}]}),
            ("B", {"faz": "fluxo", "caixas": ["a", "b"], "destaque": 1}), ("B", {"faz": "lista", "itens": ["a"]}),
            ("D", {"faz": "chip", "texto": "x"}),
            ("E", {"faz": "imagem", "arquivo": "f.png", "credito": "AP", "grifo": [0.2, 0.1, 0.8, 0.9]}),
            ("F", {"faz": "video", "arquivo": "corte.mp4", "moldura": "browser"})]


@pytest.mark.parametrize("lay,beat", BEAT_BOM)
def test_falado_campos_do_beat_ok(tmp_path, cam6s, lay, beat):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(layout=lay, beats=[{"s": 0.5, **beat}]))
    assert motion.validar(d, tmp_path) == []


def test_falado_c_palavra_exige_mascara(tmp_path, cam6s):
    mut = lambda d: d["cenas"][1].update(layout="C", beats=[{"faz": "palavra", "s": 0.5, "texto": "x"}])
    assert "mascara" in _motivos(_fal(tmp_path, cam6s, mut), tmp_path)
    shutil.copy(tmp_path / "corte.mp4", tmp_path / "m.webm")
    d = _fal(tmp_path, cam6s, lambda d: (mut(d), d["cenas"][1].update(mascara="m.webm")))
    assert motion.validar(d, tmp_path) == []


def _remove_falso(img):
    from PIL import Image
    w, h = img.size
    out = Image.new("RGBA", (w, h), (255, 0, 0, 255))
    out.paste((0, 0, 0, 0), (0, 0, w // 2, h))          # metade esquerda transparente
    return out


def _probe(arq, *campos):
    out = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,nb_read_frames:stream_tags=alpha_mode", "-of", "json", str(arq)],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)["streams"][0]


def test_mascara_gera_webm_alpha(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s)
    rel = falado.mascara(tmp_path, {"id": "c03", "ini": 1.0, "fim": 1.2}, _remove=_remove_falso)
    assert rel == "falado/mascaras/c03.webm"
    s = _probe(tmp_path / rel)
    assert (s["width"], s["height"], s["nb_read_frames"]) == (1920, 1080, "6")
    assert s["tags"]["alpha_mode"] == "1"
    assert not list((tmp_path / "falado" / "mascaras").glob("*.png"))


def test_mascaras_cli_gera_so_as_pendentes(tmp_path, cam6s):
    def mut(d):
        d["cenas"][0].update(layout="C", fim=0.2, beats=[])
        d["cenas"][1].update(ini=0.2)
    d = _fal(tmp_path, cam6s, mut)
    (tmp_path / "cenas.json").write_text(json.dumps(d), encoding="utf-8")
    assert falado.mascaras(tmp_path, _remove=_remove_falso) == ["c01"]
    assert json.loads((tmp_path / "cenas.json").read_text(encoding="utf-8"))["cenas"][0]["mascara"] == "falado/mascaras/c01.webm"
    assert falado.mascaras(tmp_path, _remove=_remove_falso) == []      # já atual


@pw
def test_falado_e2e_todos_os_beats(tmp_path, cam6s):
    """Uma cena por faz (painel entra/sai, C com máscara webm): montar ok e sem erro do kit."""
    for f in ("corte.mp4",):
        shutil.copy(cam6s / f, tmp_path / f)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1200x700", "-frames:v", "1",
                    str(tmp_path / "print.png")], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=black@0.0:s=1920x1080:r=30:d=1,format=yuva420p",
                    "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", str(tmp_path / "mask.webm")], check=True)
    (tmp_path / "palavras.json").write_text(json.dumps(
        [{"t": i * 0.4, "e": i * 0.4 + 0.3, "w": w} for i, w in enumerate("isso e muito rapido agora mesmo sim".split())]))
    C = lambda i, lay, beats, **k: {"id": f"c{i:02d}", "tipo": "falado", "layout": lay, "ini": i - 1.0, "fim": float(i),
                                    "beats": beats, **k}
    d = {**BASE, "cenas": [
        C(1, "D", [{"faz": "chip", "s": 0.1, "texto": "3 apps"}], destaques=["rapido"]),
        C(2, "A", [{"faz": "titulo", "s": 0.0, "label": "l", "texto": "Anotus"},
                   {"faz": "numero", "s": 0.15, "ate": 50, "de": 240, "sufixo": " s"}]),
        C(3, "B", [{"faz": "barras", "s": 0.0, "itens": [{"rotulo": "a", "valor": 2}, {"rotulo": "b", "valor": 1, "destaque": True}]},
                   {"faz": "fluxo", "s": 0.1, "caixas": ["a", "b", "c"], "destaque": "b"},
                   {"faz": "lista", "s": 0.15, "itens": ["um", "dois"]}]),
        C(4, "C", [{"faz": "palavra", "s": 0.1, "texto": "SaaS"}], mascara="mask.webm"),
        C(5, "E", [{"faz": "imagem", "s": 0.1, "arquivo": "print.png", "credito": "AP", "grifo": [0.1, 0.4, 0.8, 0.1]}]),
        C(6, "F", [{"faz": "video", "s": 0.1, "arquivo": "corte.mp4", "moldura": "browser"}]),
    ]}
    (tmp_path / "cenas.json").write_text(json.dumps(d), encoding="utf-8")
    r = motion.montar(tmp_path)
    assert r["ok"], r["erros"]
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        try:
            pg = b.new_page(viewport={"width": 1080, "height": 1920})
            pg.goto(Path(r["index"]).resolve().as_uri())
            pg.wait_for_function("window.__kit !== undefined", timeout=20000)
            assert pg.evaluate("__kit.erros") == []
            op = lambda t: pg.evaluate("t => { __kit.ir(t); return +getComputedStyle(document.getElementById('f-painel')).opacity; }", t)
            assert op(0.5) == 0 and op(1.9) == 1 and op(3.5) == 0      # painel entra no A, sai no C
            assert pg.evaluate("__kit.ir(3.5), getComputedStyle(document.getElementById('f-m-c04')).visibility") == "visible"
            assert pg.evaluate("__kit.ir(1.5), getComputedStyle(document.getElementById('f-m-c04')).visibility") == "hidden"
        finally:
            b.close()


def test_render_mux(tmp_path, monkeypatch):
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x240:r=30:d=6", "-f", "lavfi",
                    "-i", "sine=f=440:d=6", "-shortest", "-pix_fmt", "yuv420p", str(tmp_path / "corte.mp4")], check=True)
    mudo = tmp_path / "mudo.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x240:r=30:d=6",
                    "-pix_fmt", "yuv420p", str(mudo)], check=True)
    (tmp_path / "cenas.json").write_text(json.dumps({"camera": {"arquivo": "corte.mp4"}}), encoding="utf-8")
    (tmp_path / "cues.json").write_text(json.dumps([{"t": 1.0, "som": "whoosh", "ganho_db": -18},
                                                    {"t": 2.0, "som": "pop", "ganho_db": -18}]), encoding="utf-8")
    (tmp_path / "ui").mkdir()
    (tmp_path / "ui" / "state.json").write_text(json.dumps({"aprovacoes": {"x": 1}}), encoding="utf-8")

    def fake(proj, rascunho=False, lang=None):
        shutil.copy(mudo, proj / "video.mp4")
        return {"ok": True, "video": str(proj / "video.mp4"), "duracao": 6.0}
    monkeypatch.setattr(motion, "render", fake)
    r = falado.render(tmp_path)
    assert r["ok"] and r["video"].endswith("final.mp4")
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type:format=duration",
                          "-of", "json", r["video"]], capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    assert any(s["codec_type"] == "audio" for s in j["streams"])
    assert float(j["format"]["duration"]) == pytest.approx(6.0, abs=0.05)
    st = json.loads((tmp_path / "ui" / "state.json").read_text(encoding="utf-8"))
    assert st["aprovacoes"] == {"x": 1} and st["render_s_por_s"] > 0
    assert not list(tmp_path.glob(".final*"))


def test_cli_validar(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s)
    (tmp_path / "cenas.json").write_text(json.dumps(d))
    assert falado.validar(tmp_path) == ([], [])
    d["cenas"][1]["ini"] = 3.0
    (tmp_path / "cenas.json").write_text(json.dumps(d))
    assert falado.validar(tmp_path)[0]


# ---- revisão final ----
@pytest.mark.parametrize("faz,lay,arq,ok", [("imagem", "E", "f.html", False), ("imagem", "E", "f.png", True),
                                             ("video", "F", "f.mov", False), ("video", "F", "f.webm", True)])
def test_falado_extensao_do_beat(tmp_path, cam6s, faz, lay, arq, ok):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(layout=lay, beats=[{"faz": faz, "s": 0.5, "arquivo": arq, "credito": "AP"}]))
    (tmp_path / arq).write_bytes(b"x")
    m = _motivos(d, tmp_path)
    assert (m == "") if ok else ("arquivo precisa ser" in m and arq in m)


def test_cobrir_zoom_bolha():
    g = falado.GEOMETRIA["9:16"]["B"]
    base = falado.cobrir(g["camera"], (1920, 1080), (960, 400), g["rosto"])
    z = falado.cobrir(g["camera"], (1920, 1080), (960, 400), g["rosto"], g["zoom"])
    assert g["zoom"] > 2 and z["escala"] == pytest.approx(base["escala"] * g["zoom"])
    c = g["camera"]
    assert z["x"] + 960 * z["escala"] == pytest.approx(c["w"] / 2, abs=1)       # rosto no centro da bolha
    r = falado.cobrir(g["camera"], (1920, 1080), (40, 30), g["rosto"], g["zoom"])  # rosto no canto: clamp segura
    assert r["x"] <= 0 and r["y"] <= 0 and r["x"] + 1920 * r["escala"] >= c["w"] and r["y"] + 1080 * r["escala"] >= c["h"]
    assert falado.escala_max("9:16", "B", (1920, 1080)) < 1


def test_resolver_bolha_com_zoom(tmp_path, cam6s):
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(layout="B"))
    r = motion.resolver(d, motion.carregar_tema("pessoal"), tmp_path)
    assert r["cenas"][1]["camera_px"]["escala"] == pytest.approx(340 / 1080 * falado.ZOOM_B)


def test_mascaras_regera_quando_ini_fim_muda(tmp_path, cam6s):
    def mut(d):
        d["cenas"][0].update(layout="C", fim=0.2, beats=[])
        d["cenas"][1].update(ini=0.2)
    d = _fal(tmp_path, cam6s, mut)
    cj = tmp_path / "cenas.json"
    cj.write_text(json.dumps(d), encoding="utf-8")
    assert falado.mascaras(tmp_path, _remove=_remove_falso) == ["c01"]
    assert falado.mascaras(tmp_path, _remove=_remove_falso) == []
    d = json.loads(cj.read_text(encoding="utf-8"))
    d["cenas"][0]["fim"] = d["cenas"][1]["ini"] = 0.3
    cj.write_text(json.dumps(d), encoding="utf-8")
    assert falado.mascaras(tmp_path, _remove=_remove_falso) == ["c01"]
    assert _probe(tmp_path / "falado/mascaras/c01.webm")["nb_read_frames"] == "9"
    d = json.loads(cj.read_text(encoding="utf-8"))
    d["camera"]["arquivo"] = "c2.mp4"
    shutil.copy(tmp_path / "corte.mp4", tmp_path / "c2.mp4")
    import os
    os.utime(tmp_path / "c2.mp4", (0, 0))                 # câmera "velha": só o caminho mudou
    cj.write_text(json.dumps(d), encoding="utf-8")
    assert falado.mascaras(tmp_path, _remove=_remove_falso) == ["c01"]


def test_mascara_fora_do_c_ignorada(tmp_path, cam6s):
    r, tema, comp, html = _montado(tmp_path, cam6s)          # c01 é F com mascara
    assert "f-m-c01" not in html and "mascara" not in r["cenas"][0]
    d = _fal(tmp_path, cam6s, lambda d: d["cenas"][1].update(mascara="corte.mp4"))
    assert any("c02" in a and "mascara" in a for a in falado.avisos(d))


def test_tracks_unicos_com_120_cenas(tmp_path, cam6s):
    import re
    shutil.copy(cam6s / "corte.mp4", tmp_path / "m.webm")
    d = _fal(tmp_path, cam6s, lambda d: d.update(cenas=[
        {"id": f"c{i:03d}", "tipo": "falado", "layout": "C", "ini": i * 0.05, "fim": (i + 1) * 0.05, "mascara": "m.webm"}
        for i in range(120)]))
    tema = motion.carregar_tema("pessoal")
    html = motion._html(motion.resolver(d, tema, tmp_path), tema, {}, None)
    tracks = re.findall(r'data-track-index="(\d+)"', html)
    assert len(tracks) == 120 + 1 + 120 + 2 and len(tracks) == len(set(tracks))


def test_fontes_inclui_insumos_do_falado(tmp_path, cam6s):
    def mut(d):
        d["cenas"][0].update(layout="C", beats=[], mascara="m.webm")
        d["cenas"][1].update(layout="E", beats=[{"faz": "imagem", "s": 0.5, "arquivo": "f.png", "credito": "AP"}])
    d = _fal(tmp_path, cam6s, mut)
    (tmp_path / "cenas.json").write_text(json.dumps(d), encoding="utf-8")
    fs = set(motion._fontes(tmp_path, tmp_path / "cenas.json", motion.MOTION))
    assert {tmp_path / x for x in ("corte.mp4", "palavras.json", "m.webm", "f.png")} <= fs


def _render_proj(tmp_path, monkeypatch, camera="corte.mp4"):
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x240:r=30:d=2", "-f", "lavfi",
                    "-i", "sine=f=440:d=2", "-shortest", "-pix_fmt", "yuv420p", str(tmp_path / "corte.mp4")], check=True)
    (tmp_path / "cenas.json").write_text(json.dumps({"camera": {"arquivo": camera}}), encoding="utf-8")
    (tmp_path / "ui").mkdir()
    chamado = []

    def fake(proj, rascunho=False, lang=None):
        chamado.append(1)
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x240:r=30:d=2",
                        "-pix_fmt", "yuv420p", str(proj / "video.mp4")], check=True)
        return {"ok": True, "video": str(proj / "video.mp4"), "duracao": 2.0}
    monkeypatch.setattr(motion, "render", fake)
    return chamado


def test_render_state_ilegivel_nao_sobrescreve(tmp_path, monkeypatch):
    _render_proj(tmp_path, monkeypatch)
    st = tmp_path / "ui" / "state.json"
    st.write_text('{"formato": "falado", "aprov', encoding="utf-8")      # meio escrito pela UI
    assert falado.render(tmp_path)["ok"]
    assert st.read_text(encoding="utf-8") == '{"formato": "falado", "aprov'


def test_render_recusa_camera_igual_saida(tmp_path, monkeypatch):
    chamado = _render_proj(tmp_path, monkeypatch, camera="final.mp4")
    shutil.copy(tmp_path / "corte.mp4", tmp_path / "final.mp4")
    with pytest.raises(ValueError, match="própria saída"):
        falado.render(tmp_path)
    assert not chamado


def test_render_falha_nao_pisa_final(tmp_path, monkeypatch):
    import narrado
    _render_proj(tmp_path, monkeypatch)
    (tmp_path / "final.mp4").write_bytes(b"final bom")
    orig = narrado._ff

    def ff(args):
        if args[-1].endswith(".tmp.mp4"):
            Path(args[-1]).write_bytes(b"meio")
            raise subprocess.CalledProcessError(1, "ffmpeg")
        return orig(args)
    monkeypatch.setattr(narrado, "_ff", ff)
    with pytest.raises(subprocess.CalledProcessError):
        falado.render(tmp_path)
    assert (tmp_path / "final.mp4").read_bytes() == b"final bom"
    assert not list(tmp_path.glob(".final*"))


LONGAS = ["automatização", "desenvolvimento", "responsabilidade", "inconstitucionalissimamente", "ok"]


def _pagina(pg, index):
    pg.goto(Path(index).resolve().as_uri())
    pg.wait_for_function("window.__kit !== undefined", timeout=20000)
    pg.evaluate("document.fonts.ready.then(() => true)")


JS_LEGS = """t => { __kit.ir(t); return [...document.querySelectorAll('.f-leg')].map(e => ({
    sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight, fs: parseFloat(e.style.fontSize)})); }"""


@pw
def test_falado_e2e_legenda_longa_e_painel(tmp_path, cam6s):
    """Palavras longas cabem na zona da legenda (B 9:16 e A 16:9) e a deriva do painel não salta entre cenas com painel."""
    from playwright.sync_api import sync_playwright
    pal = json.dumps([{"t": t, "e": t + 0.2, "w": w} for t, w in zip((0.2, 0.5, 0.8, 3.6, 3.9), LONGAS)])
    casos = {"9:16": lambda d: (d["cenas"][0].update(layout="B", beats=[], destaques=["desenvolvimento"]),
                                d["cenas"][1].update(layout="A")),
             "16:9": lambda d: (d.update(aspecto="16:9"), d["cenas"].pop(), d["cenas"][0].update(layout="A", fim=6.0, beats=[]))}
    idx = {}
    for asp, mut in casos.items():                # montar usa o playwright síncrono: antes do browser do teste
        proj = tmp_path / asp.replace(":", "x")
        proj.mkdir()
        d = _fal(proj, cam6s, mut)
        (proj / "palavras.json").write_text(pal, encoding="utf-8")
        (proj / "cenas.json").write_text(json.dumps(d), encoding="utf-8")
        r = motion.montar(proj)
        assert r["ok"], (asp, r.get("erros") or r)
        idx[asp] = (r["index"], d["cenas"][0]["layout"])
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        try:
            for asp, (index, lay) in idx.items():
                a = motion.ASPECTOS[asp]
                pg = b.new_page(viewport={"width": a["w"], "height": a["h"]})
                _pagina(pg, index)
                legs = pg.evaluate(JS_LEGS, 1.0)
                assert len(legs) == 2
                for g in legs:
                    assert g["sw"] <= g["cw"] + 1 and g["sh"] <= g["ch"] + 1, (asp, g)
                L = falado.GEOMETRIA[asp][lay]["legenda"]
                assert legs[0]["fs"] < round(L["h"] * 0.45)               # 3 palavras longas: a fonte desceu
                if asp == "9:16":
                    esc = lambda t: pg.evaluate("""t => { __kit.ir(t);
                        return parseFloat(document.getElementById('f-painel').style.transform.split('scale(')[1]); }""", t)
                    x, z = esc(2.99), esc(3.01)                           # B -> A: painel nos dois lados
                    assert z > 1.001 and abs(z - x) < 0.001, (x, z)
                pg.close()
        finally:
            b.close()
