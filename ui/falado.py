"""Modo falado: geometria dos layouts, enquadramento do rosto e legendas por grupo."""
import math
import unicodedata

LAYOUTS = ("A", "B", "C", "D", "E", "F")


def _cx(x, y, w, h, raio=0):
    c = {"x": x, "y": y, "w": w, "h": h}
    return {**c, "raio": raio} if raio else c


def _geo(cam, painel, leg, rosto=(0.5, 0.38), zoom=1.0):
    return {"camera": cam, "painel": painel, "legenda": _cx(*leg), "rosto": list(rosto), "zoom": zoom}


def _aspecto(base, bolha, leg_base, leg_b, leg_cheia, tela_cheia, rosto, painel_base):
    g = {}
    for l in "AEF":
        g[l] = _geo(_cx(*base), _cx(*painel_base), leg_base, rosto)
    g["B"] = _geo(_cx(*bolha[:4], bolha[4]), _cx(*tela_cheia), leg_b, (0.5, 0.45), ZOOM_B)
    for l in "CD":
        g[l] = _geo(_cx(*tela_cheia), None, leg_cheia, rosto)
    return g


ZOOM_B = 2.2   # bolha = recorte do rosto, não o quadro inteiro (spec: "recorte quadrado do rosto")

GEOMETRIA = {
    "9:16": _aspecto((0, 920, 1080, 1000), (680, 1290, 340, 340, 170), (80, 1460, 920, 180),
                     (80, 1480, 560, 180), (80, 1460, 920, 180), (0, 0, 1080, 1920), (0.5, 0.38),
                     (30, 30, 1020, 860)),
    "16:9": _aspecto((1180, 0, 740, 1080), (1560, 700, 320, 320, 160), (1200, 800, 600, 180),
                     (120, 840, 1360, 160), (240, 820, 1440, 180), (0, 0, 1920, 1080), (0.5, 0.38),
                     (40, 40, 1100, 1000)),
}


def cobrir(caixa, fonte, rosto_px, ancora, zoom=1.0):
    """Cover da fonte na caixa (x zoom), rosto na âncora, sem expor fora da fonte (x,y relativos à caixa)."""
    fw, fh = fonte
    e = max(caixa["w"] / fw, caixa["h"] / fh) * zoom
    x = ancora[0] * caixa["w"] - rosto_px[0] * e
    y = ancora[1] * caixa["h"] - rosto_px[1] * e
    x = min(0.0, max(caixa["w"] - fw * e, x))
    y = min(0.0, max(caixa["h"] - fh * e, y))
    return {"escala": e, "x": x, "y": y}


def escala_max(aspecto, layout, fonte):
    """Ampliação da fonte no layout. O zoom conta: é ampliação real dos pixels da câmera (a bolha B com
    zoom 2,2 fica < 1x em 1080p e ~1x em 720p, então o bloqueio de 720p continua só para C/D)."""
    g = GEOMETRIA[aspecto][layout]
    c = g["camera"]
    return max(c["w"] / fonte[0], c["h"] / fonte[1]) * g["zoom"]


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


FAZ = {"titulo": "ABEF", "numero": "ABEF", "barras": "AB", "fluxo": "AB", "lista": "AB", "chip": "D",
       "palavra": "C", "imagem": "BE", "video": "F"}
LIMITE_LAYOUT = {"9:16": 6.0, "16:9": 12.0}
EXT = {"imagem": (".png", ".jpg", ".jpeg"), "video": (".mp4", ".webm")}   # o que o Chromium do render abre
TOL = 0.01


def _fonte(proj, cam):
    """(w, h, dur) da câmera via ffprobe, ou None."""
    import json, subprocess
    import motion
    p = motion._dentro(proj, cam.get("arquivo")) if isinstance(cam, dict) else None
    if p is None:
        return None
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                              "stream=width,height", "-of", "json", str(p)], capture_output=True, text=True, check=True).stdout
        s = json.loads(out)["streams"][0]
        return s["width"], s["height"], motion._duracao(p)
    except (subprocess.CalledProcessError, ValueError, KeyError, IndexError):
        return None


def validar_raiz(dados, proj, e):
    import motion
    cam = dados.get("camera")
    f = _fonte(proj, cam)
    r = cam.get("rosto") if isinstance(cam, dict) else None
    if f is None:
        e("raiz", "camera: precisa de {arquivo, rosto} com arquivo no projeto")
        return
    if not (isinstance(r, list) and len(r) == 2 and all(motion._num(v) for v in r)):
        e("raiz", "camera.rosto precisa ser [x, y] em pixels da fonte")
    if not motion._rel_ok(cam["arquivo"]):
        e("raiz", "camera.arquivo precisa ser caminho relativo sem '..'")
    p = dados.get("palavras")
    if not motion._rel_ok(p) or motion._dentro(proj, p) is None:
        e("raiz", "palavras: arquivo relativo existente no projeto")
    cenas = [c for c in dados.get("cenas") or [] if isinstance(c, dict)]
    if not all(motion._num(c.get("ini")) and motion._num(c.get("fim")) for c in cenas):
        return                                   # validar_cena reclama de cada uma
    prev = 0.0
    for c in cenas:
        if abs(c["ini"] - prev) > TOL:
            e(c.get("id", "raiz"), f"cenas precisam ser contínuas a partir de 0: ini {c['ini']} ≠ {prev}")
        prev = c["fim"]
    if cenas and prev > f[2] + 0.05:
        e("raiz", f"último fim {prev}s passa da câmera ({f[2]}s)")
    asp = dados.get("aspecto", "9:16")
    if asp in GEOMETRIA:
        for c in cenas:
            if c.get("layout") in ("C", "D") and escala_max(asp, c["layout"], f[:2]) > 2.5:
                e(c.get("id", "raiz"), f"layout {c['layout']} em {asp} com câmera {f[0]}x{f[1]}: ampliação "
                  f"{escala_max(asp, c['layout'], f[:2]):.1f}x (fonte de 720p não serve, use 1080p)")


def validar_cena(c, proj, e, dur_beat=0.8):
    import motion
    if c.get("layout") not in LAYOUTS:
        e(f"layout inválido: {c.get('layout')!r} ({'/'.join(LAYOUTS)})")
    if not (motion._num(c.get("ini")) and motion._num(c.get("fim")) and c["fim"] > c["ini"]):
        e("ini/fim precisam ser números com fim > ini")
        return
    d = c["fim"] - c["ini"]
    if not isinstance(c.get("destaques", []), list) or not all(motion._str(x) for x in c.get("destaques", [])):
        e("destaques precisa ser lista de textos")
    if "mascara" in c and (not motion._rel_ok(c["mascara"]) or motion._dentro(proj, c["mascara"]) is None):
        e("mascara: arquivo relativo existente no projeto")
    if c.get("layout") == "C" and "mascara" not in c and any(
            isinstance(b, dict) and b.get("faz") == "palavra" for b in c.get("beats") or []):
        e("layout C com beat palavra precisa de mascara (python ui/falado.py mascaras <proj>)")
    for n, b in enumerate(c.get("beats") or []):
        if not isinstance(b, dict) or b.get("faz") not in FAZ:
            e(f"beat {n}: faz inválido ({'|'.join(FAZ)})")
            continue
        faz = b["faz"]
        if c.get("layout") in LAYOUTS and c["layout"] not in FAZ[faz]:
            e(f"beat {n}: {faz} só vale nos layouts {FAZ[faz]}, não em {c['layout']}")
        if not (motion._num(b.get("s")) and b["s"] <= d - dur_beat):
            e(f"beat {n}: s precisa estar em [0, {d - dur_beat:.2f}] (beat perto do fim da cena)")
        if faz in ("imagem", "video"):
            if not motion._rel_ok(b.get("arquivo")) or motion._dentro(proj, b["arquivo"]) is None:
                e(f"beat {n}: arquivo relativo existente no projeto")
            elif not b["arquivo"].lower().endswith(EXT[faz]):
                e(f"beat {n} ({faz}): arquivo precisa ser {'/'.join(EXT[faz])} (não {b['arquivo']!r})")
        if faz == "imagem" and not motion._str(b.get("credito")):
            e(f"beat {n}: imagem sem credito")
        for m in _campos(b):
            e(f"beat {n} ({faz}): {m}")


def _campos(b):
    """Campos que o falado.js lê de cada beat; devolve os motivos de erro."""
    import motion
    faz, out = b["faz"], []
    txt = lambda v: isinstance(v, str)
    lista_txt = lambda v: isinstance(v, list) and v and all(motion._str(x) for x in v)
    if "label" in b and not txt(b["label"]):
        out.append("label precisa ser texto")
    if faz == "titulo" and "carimbo" in b:      # MITO/VERDADE batendo sobre a afirmação
        if not motion._str(b["carimbo"]):
            out.append("carimbo precisa ser texto")
        if "carimbo_s" in b and not motion._num(b["carimbo_s"], b.get("s", 0)):
            out.append("carimbo_s precisa ser número >= s")
    if faz in ("titulo", "chip", "palavra") and not motion._str(b.get("texto")):
        out.append("texto obrigatório")
    elif faz == "numero":
        if not motion._num(b.get("ate"), -math.inf):
            out.append("ate precisa ser número")
        if "de" in b and not motion._num(b["de"], -math.inf):
            out.append("de precisa ser número")
        if not all(txt(b.get(k, "")) for k in ("prefixo", "sufixo")):
            out.append("prefixo/sufixo precisam ser texto")
    elif faz == "barras":
        its = b.get("itens")
        if not (isinstance(its, list) and 1 <= len(its) <= 4):
            out.append("itens precisa ser lista de 1 a 4 barras")
        elif not all(isinstance(i, dict) and motion._str(i.get("rotulo")) and motion._num(i.get("valor"))
                     and isinstance(i.get("destaque", False), bool) for i in its):
            out.append("cada barra precisa de {rotulo, valor >= 0, destaque?: bool}")
    elif faz == "fluxo":
        cx = b.get("caixas")
        if not lista_txt(cx):
            out.append("caixas precisa ser lista de textos")
        elif "destaque" in b and not (b["destaque"] in cx or (isinstance(b["destaque"], int) and not isinstance(b["destaque"], bool)
                                                              and 0 <= b["destaque"] < len(cx))):
            out.append("destaque precisa ser uma das caixas ou índice válido")
    elif faz == "lista" and not lista_txt(b.get("itens")):
        out.append("itens precisa ser lista de textos")
    elif faz == "imagem" and "rola" in b and not (motion._num(b["rola"]) and 0 < b["rola"] <= 1):
        out.append("rola precisa ser fração (0 a 1] do que sobra da imagem abaixo da caixa")
    elif faz == "imagem" and "grifo" in b:
        g = b["grifo"]
        if not (isinstance(g, list) and len(g) == 4 and all(motion._num(v) and v <= 1 for v in g)
                and g[0] + g[2] <= 1 and g[1] + g[3] <= 1 and g[2] > 0 and g[3] > 0):
            out.append("grifo precisa ser [x, y, w, h] em frações (0 a 1) dentro da imagem")
    elif faz == "video" and b.get("moldura", "celular") not in ("celular", "browser"):
        out.append("moldura precisa ser celular ou browser")
    return out


def avisos(dados):
    asp = dados.get("aspecto", "9:16")
    lim = LIMITE_LAYOUT.get(asp, 6.0)
    out = [f"{c['id']}: layout {c.get('layout')} dura {c['fim'] - c['ini']:.1f}s (> {lim:g}s em {asp})"
           for c in dados.get("cenas", []) if c["fim"] - c["ini"] > lim]
    return out + [f"{c['id']}: mascara ignorada no layout {c.get('layout')} (só vale em C)"
                  for c in dados.get("cenas", []) if c.get("mascara") and c.get("layout") != "C"]


def mascara(proj, cena, _remove=None, camera="corte.mp4"):
    """Recorta a pessoa (rembg) de camera[ini..fim] a 30 fps -> webm VP9 com alfa. Devolve o caminho relativo."""
    import json, subprocess, tempfile
    from pathlib import Path
    from PIL import Image
    proj = Path(proj)
    if _remove is None:
        from rembg import new_session, remove
        sessao = new_session("u2net_human_seg")
        _remove = lambda img: remove(img, session=sessao)
    rel = f"falado/mascaras/{cena['id']}.webm"
    dest = proj / rel
    dest.with_suffix(".json").unlink(missing_ok=True)      # sem sidecar = vencida, até o webm novo ficar pronto
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(cena["ini"]), "-t", str(cena["fim"] - cena["ini"]),
                        "-i", str(proj / camera), "-vf", "fps=30", str(Path(tmp) / "%05d.png")], check=True)   # -r 30 na saída adianta 1 quadro: máscara atrasada = pessoa duplicada
        for f in sorted(Path(tmp).glob("*.png")):
            _remove(Image.open(f).convert("RGB")).save(f)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", str(Path(tmp) / "%05d.png"),
                        "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", str(dest)], check=True)
    dest.with_suffix(".json").write_text(json.dumps(_origem(cena, camera)), encoding="utf-8")
    return rel


def _origem(cena, camera):
    """De onde a máscara saiu: muda ini/fim ou a câmera = máscara vencida."""
    return {"ini": cena["ini"], "fim": cena["fim"], "camera": camera}


def mascaras(proj, _remove=None):
    """Gera a mascara de toda cena C sem mascara atual (mais nova que a camera e do mesmo ini/fim/camera);
    grava o caminho no cenas.json."""
    import json
    from pathlib import Path
    import pipeline
    proj = Path(proj)
    ler = lambda: json.loads((proj / "cenas.json").read_text(encoding="utf-8"))
    dados = ler()
    cam = dados["camera"]["arquivo"]
    mt = (proj / cam).stat().st_mtime
    feitas = {}
    def atual(c):
        m = proj / c["mascara"] if c.get("mascara") else None
        if not (m and m.exists() and m.stat().st_mtime >= mt):
            return False
        try:
            return json.loads(m.with_suffix(".json").read_text(encoding="utf-8")) == _origem(c, cam)
        except (OSError, ValueError):
            return False
    for c in dados["cenas"]:
        if c.get("layout") == "C" and not atual(c):
            if _remove is None:                      # uma sessao rembg por execucao
                from rembg import new_session, remove
                sessao = new_session("u2net_human_seg")
                _remove = lambda img: remove(img, session=sessao)
            feitas[c["id"]] = mascara(proj, c, _remove, cam)
    if feitas:
        dados = ler()                                # merge por id: nao pisa em edicao concorrente
        for c in dados["cenas"]:
            if c["id"] in feitas:
                c["mascara"] = feitas[c["id"]]
        pipeline.atomic_write_json(proj / "cenas.json", dados)
    return list(feitas)


def folha(proj, lang=None):
    """Folha de layouts: um quadro por cena (meio do trecho, largura 360) + layouts/folha.json."""
    import json
    from pathlib import Path
    from PIL import Image
    import kitframe
    import pipeline
    proj = Path(proj)
    dados = json.loads((proj / "cenas.json").read_text(encoding="utf-8"))
    pal = json.loads((proj / dados["palavras"]).read_text(encoding="utf-8"))
    dst = proj / "layouts"
    dst.mkdir(exist_ok=True)
    cenas = dados["cenas"]
    itens = [{"id": c["id"], "layout": c.get("layout"), "ini": c["ini"], "fim": c["fim"],
              "texto": " ".join(p["w"] for p in pal if c["ini"] <= p["t"] < c["fim"]),
              "png": None, "erro": None} for c in cenas]

    def pontos(r):
        mid = {c["id"]: c["ini"] + c["dur"] / 2 for c in r["cenas"]}
        return [(mid[i["id"]], dst / f"{i['id']}.png") for i in itens]
    try:
        kitframe.quadros(proj, pontos, lang)
        for i in itens:
            f = dst / f"{i['id']}.png"
            im = Image.open(f)
            im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS).save(f)
            i["png"] = f"layouts/{i['id']}.png"
    except Exception as e:  # noqa: BLE001
        for i in itens:
            if not i["png"]:
                i["erro"] = f"{type(e).__name__}: {e}"[:200]
    out = {"layouts": itens}
    pipeline.atomic_write_json(dst / "folha.json", out)
    return out


def render(proj, rascunho=False):
    """HyperFrames (mudo) + áudio da câmera + SFX dos cues + loudnorm -> final[_rascunho].mp4."""
    import json
    import os
    import subprocess
    import time
    from pathlib import Path
    import audio
    import motion
    import narrado
    import pipeline
    proj = Path(proj)
    dados = json.loads((proj / "cenas.json").read_text(encoding="utf-8"))
    cam = motion._dentro(proj, (dados.get("camera") or {}).get("arquivo"))
    if cam is None or not cam.is_file():
        raise ValueError("camera.arquivo ausente em cenas.json")
    out = proj / ("final_rascunho.mp4" if rascunho else "final.mp4")
    if cam.resolve() == out.resolve():
        raise ValueError(f"camera.arquivo é a própria saída ({out.name}): use o corte sem legenda (corte.mp4)")
    t0 = time.time()
    r = motion.render(proj, rascunho)
    if not r.get("ok"):
        return r
    tmp = out.with_name(f".{out.stem}.voz.mp4")
    tmp2 = out.with_name(f".{out.stem}.sfx.mp4")
    tmp3 = out.with_name(f".{out.stem}.tmp.mp4")    # final pronto só via os.replace: falha não pisa num final bom
    tmp4 = out.with_name(f".{out.stem}.trilha.mp4")
    cues = proj / "cues.json"
    try:
        som = json.loads((proj / "ui" / "state.json").read_text(encoding="utf-8")).get("audio") or {}
    except (OSError, ValueError):
        som = {}
    try:
        narrado._ff(["-i", r["video"], "-i", str(cam), "-map", "0:v", "-map", "1:a", "-t", f"{r['duracao']:.3f}",
                     "-c:v", "copy", *audio.AAC, str(tmp)])
        base = tmp
        if cues.is_file() and json.loads(cues.read_text(encoding="utf-8")):
            if any(not (narrado.SFX_DIR / f"{c['som']}.wav").is_file() for c in json.loads(cues.read_text(encoding="utf-8"))):
                audio.sfx_kit(narrado.SFX_DIR)
            lista = json.loads(cues.read_text(encoding="utf-8"))
            if som.get("sfx_db") is not None:   # o kit grava -18 dB; o projeto pode subir/baixar todos
                lista = [{**c, "ganho_db": float(som["sfx_db"])} for c in lista]
            audio.mix_sfx(tmp, lista, narrado.SFX_DIR, tmp2)
            base = tmp2
        if som.get("trilha"):               # padrao-youtube-longo.md §8.1: trilha com ducking sob a voz
            audio.mix_trilha(base, pipeline.ROOT / som["trilha"], tmp4,
                             nivel_db=float(som.get("nivel_db", -18)), duck_db=float(som.get("duck_db", -8)))
            base = tmp4
        narrado._ff(["-i", str(base), "-map", "0:v", "-map", "0:a", "-c:v", "copy",
                     "-af", "loudnorm=I=-14:TP=-1:LRA=11", *audio.AAC, "-movflags", "+faststart", str(tmp3)])
        os.replace(tmp3, out)
    finally:
        for f in (tmp, tmp2, tmp3, tmp4):
            f.unlink(missing_ok=True)
    st = proj / "ui" / "state.json"
    if st.parent.is_dir():          # merge: relê e preserva chaves alheias (ex.: aprovacoes)
        atual = {}
        try:
            if st.is_file():
                atual = json.loads(st.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            atual = None            # ilegível agora (escrita concorrente): não grava, nunca sobrescreve
        if isinstance(atual, dict):
            atual["render_s_por_s"] = round((time.time() - t0) / r["duracao"], 3)
            pipeline.atomic_write_json(st, atual)
    return {"ok": True, "video": str(out), "duracao": audio.duracao(out), "avisos": r.get("avisos", [])}


def validar(proj):
    """motion.validar em <proj>/cenas.json + avisos. Devolve (erros, avisos)."""
    import json
    from pathlib import Path
    import motion
    dados = json.loads((Path(proj) / "cenas.json").read_text(encoding="utf-8"))
    erros = motion.validar(dados, Path(proj))
    return erros, ([] if erros else avisos(dados))


if __name__ == "__main__":
    import sys
    if len(sys.argv) < 3 or sys.argv[1] not in ("mascaras", "folha", "render", "validar"):
        sys.exit("uso: python ui/falado.py mascaras|folha|render|validar <proj> [--rascunho]")
    if sys.argv[1] == "validar":
        er, av = validar(sys.argv[2])
        for x in er:
            print(f"ERRO {x['id']}: {x['motivo']}")
        for a in av:
            print(f"AVISO {a}")
        print("ok" if not er else f"{len(er)} erro(s)")
        sys.exit(1 if er else 0)
    if sys.argv[1] == "render":
        import json
        print(json.dumps(render(sys.argv[2], "--rascunho" in sys.argv[3:]), ensure_ascii=False))
    elif sys.argv[1] == "folha":
        import json
        print(json.dumps(folha(sys.argv[2]), ensure_ascii=False))
    else:
        print("mascaras:", ", ".join(mascaras(sys.argv[2])) or "nenhuma pendente")
