"""Modo falado: geometria dos layouts, enquadramento do rosto e legendas por grupo."""
import unicodedata

LAYOUTS = ("A", "B", "C", "D", "E", "F")


def _cx(x, y, w, h, raio=0):
    c = {"x": x, "y": y, "w": w, "h": h}
    return {**c, "raio": raio} if raio else c


def _geo(cam, painel, leg, rosto=(0.5, 0.38)):
    return {"camera": cam, "painel": painel, "legenda": _cx(*leg), "rosto": list(rosto)}


def _aspecto(base, bolha, leg_base, leg_b, leg_cheia, tela_cheia, rosto, painel_base):
    g = {}
    for l in "AEF":
        g[l] = _geo(_cx(*base), _cx(*painel_base), leg_base, rosto)
    g["B"] = _geo(_cx(*bolha[:4], bolha[4]), _cx(*tela_cheia), leg_b, (0.5, 0.45))
    for l in "CD":
        g[l] = _geo(_cx(*tela_cheia), None, leg_cheia, rosto)
    return g


GEOMETRIA = {
    "9:16": _aspecto((0, 920, 1080, 1000), (680, 1290, 340, 340, 170), (80, 1460, 920, 180),
                     (80, 1480, 560, 180), (80, 1460, 920, 180), (0, 0, 1080, 1920), (0.5, 0.38),
                     (30, 30, 1020, 860)),
    "16:9": _aspecto((1180, 0, 740, 1080), (1560, 700, 320, 320, 160), (1200, 800, 700, 180),
                     (120, 860, 1360, 160), (240, 840, 1440, 180), (0, 0, 1920, 1080), (0.5, 0.38),
                     (40, 40, 1100, 1000)),
}


def cobrir(caixa, fonte, rosto_px, ancora):
    """Cover da fonte na caixa, rosto na âncora, sem expor fora da fonte (x,y relativos à caixa)."""
    fw, fh = fonte
    e = max(caixa["w"] / fw, caixa["h"] / fh)
    x = ancora[0] * caixa["w"] - rosto_px[0] * e
    y = ancora[1] * caixa["h"] - rosto_px[1] * e
    x = min(0.0, max(caixa["w"] - fw * e, x))
    y = min(0.0, max(caixa["h"] - fh * e, y))
    return {"escala": e, "x": x, "y": y}


def escala_max(aspecto, layout, fonte):
    c = GEOMETRIA[aspecto][layout]["camera"]
    return max(c["w"] / fonte[0], c["h"] / fonte[1])


def norm(palavra):
    s = unicodedata.normalize("NFD", palavra.lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return s.strip(".,!?;:\"'()[]…-–—")


def legendas(palavras, ini, fim, destaques, max_pal=3, pausa=0.35):
    dest = {norm(d) for d in destaques}
    grupos, atual, ant = [], [], None
    for p in palavras:
        if p["t"] < ini or p["t"] >= fim:
            continue
        if atual and (len(atual) >= max_pal or p["t"] - ant["e"] > pausa or ant["w"].rstrip("\"')]”’»").endswith((".", "!", "?", ",", "…"))):
            grupos.append(atual)
            atual = []
        atual.append({"w": p["w"], "t": p["t"], "chave": norm(p["w"]) in dest})
        ant = p
    if atual:
        grupos.append(atual)
    out = [{"t0": g[0]["t"], "pal": g} for g in grupos]
    for i, g in enumerate(out):
        g["t1"] = out[i + 1]["t0"] if i + 1 < len(out) else fim
    return out
