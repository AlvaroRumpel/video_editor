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
