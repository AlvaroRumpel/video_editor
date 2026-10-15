import importlib.util
import json
import shutil
import subprocess
from pathlib import Path

import pytest

import motion


def test_kit_tem_vendor_fontes_e_icone():
    k = motion.MOTION / "kit"
    for f in ("vendor/gsap.min.js", "fonts/Fraunces.ttf", "fonts/Fraunces-Italic.ttf", "fonts/Inter.ttf",
              "fonts/Archivo.ttf", "fonts/IBMPlexMono-Medium.ttf", "fonts/IBMPlexMono-SemiBold.ttf"):
        assert (k / f).stat().st_size > 10_000, f
    assert (motion.MOTION / "temas" / "campeio" / "icone.png").stat().st_size > 1_000
    pkg = json.loads((motion.MOTION / "package.json").read_text(encoding="utf-8"))
    assert pkg["dependencies"] == {"gsap": "3.14.2", "hyperframes": "0.8.141"}

def _cenas(**extra):
    d = {"marca": "anotus", "aspecto": "9:16", "cenas": [
        {"id": "c01", "tipo": "frase", "linhas": [
            {"t": "Pare de", "estilo": "punch"},
            {"t": "decorar.", "estilo": "display", "anim": "letras", "destaque": ["marca-texto", "risco"]}]},
        {"id": "c02", "tipo": "endcard"}]}
    d.update(extra)
    return d

def test_temas_carregam_e_diferem():
    a, c = motion.carregar_tema("anotus"), motion.carregar_tema("campeio")
    assert a["cores"]["acento"] != c["cores"]["acento"]

def test_tema_inexistente_e_marca_invalida():
    with pytest.raises(ValueError, match="tema não existe"):
        motion.carregar_tema("nada")
    with pytest.raises(ValueError, match="marca inválida"):
        motion.carregar_tema("../x")

def test_tema_sem_chave(tmp_path):
    (tmp_path / "temas").mkdir()
    t = json.loads((motion.MOTION / "temas" / "anotus.json").read_text(encoding="utf-8"))
    del t["cores"]["acento"]
    (tmp_path / "temas" / "x.json").write_text(json.dumps(t), encoding="utf-8")
    with pytest.raises(ValueError, match="falta cores.acento"):
        motion.carregar_tema("x", tmp_path)

def test_validar_ok(tmp_path):
    assert motion.validar(_cenas(), tmp_path) == []

@pytest.mark.parametrize("mut, cid, trecho", [
    (lambda d: d["cenas"][0].update(tipo="xpto"), "c01", "tipo desconhecido"),
    (lambda d: d["cenas"][1].update(id="c01"), "c01", "id duplicado"),
    (lambda d: d["cenas"][0].update(id="cena1"), "#0", "id inválido"),
    (lambda d: d["cenas"][0]["linhas"][1].update(destaque=["neon"]), "c01", "destaque inválido"),
    (lambda d: d["cenas"][0]["linhas"][0].update(estilo="serif"), "c01", "estilo inválido"),
    (lambda d: d["cenas"][0]["linhas"][0].update(t=" "), "c01", "falta t"),
    (lambda d: d["cenas"].append({"id": "c03", "tipo": "custom", "html": "x.html"}), "c03", "html não encontrado"),
    (lambda d: d["cenas"].append({"id": "c03", "tipo": "custom", "html": "x.html"}), "c03", "custom precisa de dur"),
    (lambda d: d["cenas"][1].update(saida={"transicao": "fade", "dur": 0.3}), "c02", "última cena"),
    (lambda d: d["cenas"][0].update(saida={"transicao": "zoom", "dur": 0.3}), "c01", "saida precisa de transicao (fade|wipe|iris|mergulho|recuo|corte)"),
    (lambda d: d["cenas"].insert(1, {"id": "c09", "tipo": "tela", "arquivo": "../fora.png"}), "c09", "arquivo não encontrado"),
    (lambda d: d["cenas"].insert(1, {"id": "c09", "tipo": "lista", "itens": ["a"] * 7}), "c09", "no máximo 6"),
    (lambda d: d["cenas"].insert(1, {"id": "c09", "tipo": "numero", "valor": "mil"}), "c09", "valor precisa"),
    (lambda d: d.update(aspecto="4:3"), "raiz", "aspecto"),
])
def test_validar_erros(tmp_path, mut, cid, trecho):
    d = _cenas()
    mut(d)
    erros = motion.validar(d, tmp_path)
    assert any(e["id"] == cid and trecho in e["motivo"] for e in erros), erros

def test_validar_tela_fora_do_projeto(tmp_path):
    proj = tmp_path / "proj"
    proj.mkdir()
    (tmp_path / "fora.png").write_bytes(b"x")
    d = _cenas()
    d["cenas"].insert(1, {"id": "c09", "tipo": "tela", "arquivo": "../fora.png"})
    assert any(e["id"] == "c09" for e in motion.validar(d, proj))

def test_resolver_defaults_e_temas(tmp_path):
    d = _cenas()
    a = motion.resolver(d, motion.carregar_tema("anotus"), tmp_path)
    c = motion.resolver(d, motion.carregar_tema("campeio"), tmp_path)
    l0 = a["cenas"][0]["linhas"][0]
    assert (l0["anim"], l0["cor"], l0["destaque"], l0["em"]) == ("palavras", "tinta", [], None)
    assert a["cenas"][0]["saida"] == {"transicao": "fade", "dur": 0.3}
    assert a["cenas"][1]["saida"] is None and a["cenas"][1]["fixos"] is False
    assert a["cenas"][1]["fundo"] == "marca" and a["cenas"][1]["cor"] == "sobre"
    assert a["cenas"][1]["cta"] != c["cenas"][1]["cta"]
    assert d["cenas"][0]["linhas"][0] == {"t": "Pare de", "estilo": "punch"}  # não muta a entrada

def test_resolver_saida_alinhada_a_quadro(tmp_path):
    d = _cenas()
    d["cenas"][0]["saida"] = {"transicao": "iris", "dur": 0.47}
    r = motion.resolver(d, motion.carregar_tema("anotus"), tmp_path)
    assert r["cenas"][0]["saida"]["dur"] == round(14 / 30, 6)

def test_resolver_numero_mono_por_tema(tmp_path):
    d = {"marca": "x", "cenas": [{"id": "c01", "tipo": "numero", "valor": 1250}]}
    assert motion.resolver(d, motion.carregar_tema("anotus"), tmp_path)["cenas"][0]["estilo"] == "display"
    assert motion.resolver(d, motion.carregar_tema("campeio"), tmp_path)["cenas"][0]["estilo"] == "mono"

def test_css_vars_e_tema_js():
    css = motion._css_vars(motion.carregar_tema("campeio"))
    assert "--k-fundo-marca:linear-gradient" in css and '--k-mono-familia:"K Plex Mono"' in css
    assert "--k-display-tamanho:160px" in css
    assert "--k-display-tamanho:210px" in motion._css_vars(motion.carregar_tema("anotus"))
    tj = motion._tema_js(motion.carregar_tema("campeio"))
    assert tj["assinatura"] == {"tipo": "icone", "src": "kit/tema/icone.png"} and tj["barra"] is True


pw = pytest.mark.skipif(importlib.util.find_spec("playwright") is None, reason="sem playwright")


def _proj(tmp_path, dados, nome="proj"):
    p = tmp_path / nome
    p.mkdir(exist_ok=True)
    (p / "cenas.json").write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    return p


@pw
def test_montar_gera_composicao_tempos_e_cues(tmp_path):
    p = _proj(tmp_path, _cenas())
    r = motion.montar(p)
    assert r["ok"], r["erros"]
    html = (p / "motion" / "index.html").read_text(encoding="utf-8")
    assert html.count('class="clip cena"') == 2 and "cdn." not in html
    c1, c2 = r["cenas"]
    assert c1["ini"] == 0 and abs(c2["ini"] - (c1["dur"] - 0.3)) < 1e-3   # sobreposição do fade
    assert abs(r["duracao"] - (c2["ini"] + c2["dur"])) < 0.04
    assert f'data-duration="{r["duracao"]:.3f}"' in html
    sons = {c["som"] for c in json.loads((p / "cues.json").read_text(encoding="utf-8"))}
    assert {"rise", "whoosh-reveal", "sting-endcard", "pop-dourado", "click-pill"} <= sons
    assert (p / "motion" / ".motion").is_file() and (p / "motion" / "kit" / "vendor" / "gsap.min.js").is_file()


@pw
def test_montar_campeio_mesmo_json(tmp_path):
    d = _cenas(marca="campeio")
    r = motion.montar(_proj(tmp_path, d))
    assert r["ok"], r["erros"]


@pw
def test_montar_dur_abaixo_do_minimo(tmp_path):
    d = _cenas()
    d["cenas"][0]["dur"] = 0.5
    r = motion.montar(_proj(tmp_path, d))
    assert not r["ok"] and any(e["id"] == "c01" and "abaixo do mínimo" in e["motivo"] for e in r["erros"])


@pw
def test_montar_linha_longa_estoura(tmp_path):
    d = _cenas()
    d["cenas"][0]["linhas"][1]["t"] = "inconstitucionalissimamente"
    r = motion.montar(_proj(tmp_path, d))
    assert not r["ok"]
    assert any(e["id"] == "c01" and ("estoura" in e["motivo"] or "safe area" in e["motivo"]) for e in r["erros"])


@pw
def test_montar_fonte_fallback(tmp_path):
    md = tmp_path / "m"
    shutil.copytree(motion.MOTION / "kit", md / "kit")
    (md / "temas").mkdir()
    t = json.loads((motion.MOTION / "temas" / "anotus.json").read_text(encoding="utf-8"))
    t["fontes"]["display"]["familia"] = "K Inexistente"
    (md / "temas" / "anotus.json").write_text(json.dumps(t), encoding="utf-8")
    r = motion.montar(_proj(tmp_path, _cenas()), motion_dir=md)
    assert any("fonte em fallback (K Inexistente)" in e["motivo"] for e in r["erros"]), r


def test_montar_nao_apaga_pasta_alheia(tmp_path):
    p = _proj(tmp_path, _cenas())
    (p / "motion").mkdir()
    (p / "motion" / "meu.txt").write_text("x", encoding="utf-8")
    with pytest.raises(ValueError, match="não foi criado"):
        motion.montar(p)
    assert (p / "motion" / "meu.txt").exists()


def test_montar_erro_de_schema_nao_gera_nada(tmp_path):
    d = _cenas()
    d["cenas"][0]["tipo"] = "xpto"
    p = _proj(tmp_path, d)
    r = motion.montar(p)
    assert not r["ok"] and r["erros"][0]["id"] == "c01" and not (p / "motion").exists()


def test_montar_lang_invalido(tmp_path):
    with pytest.raises(ValueError, match="lang inválido"):
        motion.montar(_proj(tmp_path, _cenas()), "../x")


@pw
def test_montar_lang_usa_pastas_proprias(tmp_path):
    p = _proj(tmp_path, _cenas())
    d = _cenas()
    d["cenas"][0]["linhas"][0]["t"] = "Stop"
    d["cenas"][1].update(cta="Try it", tagline="Study smarter", url="anotus.app/en")
    (p / "cenas.en.json").write_text(json.dumps(d), encoding="utf-8")
    assert motion.montar(p)["ok"] and motion.montar(p, "en")["ok"]
    assert (p / "motion.en" / "index.html").exists() and (p / "cues.en.json").exists() and (p / "cues.json").exists()
    assert '"Stop"' in (p / "motion.en" / "index.html").read_text(encoding="utf-8")


CUSTOM = """<div class="k-linha k-display k-cor-tinta" data-k-texto><span class="k-txt" id="{id}-t">custom</span></div>
<script>
KIT.custom((c) => {{
  const alvo = c.layer.querySelector("#{id}-t");
  c.el.appendChild(alvo.parentElement);
  return c.C.mascara(c.tl, alvo, c.t0);
}});
</script>
"""


def _ff(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def _midia(p: Path):
    _ff("-f", "lavfi", "-i", "testsrc2=s=1080x1920:d=1", "-frames:v", "1", str(p / "tela.png"))
    _ff("-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=3", "-pix_fmt", "yuv420p", str(p / "clip.mp4"))


def _todos(marca):
    return {"marca": marca, "cenas": [
        {"id": "c01", "tipo": "numero", "valor": 1250, "legenda": "usuários", "saida": {"transicao": "wipe", "dur": 0.4}},
        {"id": "c02", "tipo": "lista", "titulo": "Três passos", "itens": ["Grifar", "Revisar", "Lembrar"],
         "saida": {"transicao": "iris", "dur": 0.47}},
        {"id": "c03", "tipo": "tela", "arquivo": "tela.png", "label": "Busca"},
        {"id": "c04", "tipo": "tela", "arquivo": "clip.mp4", "moldura": "browser"},
        {"id": "c05", "tipo": "lista", "itens": ["um", "dois"], "marcador": "assinatura"},
        {"id": "c06", "tipo": "custom", "html": "c06.html", "dur": 2.5},
        {"id": "c07", "tipo": "endcard"}]}


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
@pytest.mark.parametrize("marca", ["anotus", "campeio", "dark-historia"])
def test_todos_os_tipos_montam(tmp_path, marca):
    p = _proj(tmp_path, _todos(marca))
    _midia(p)
    (p / "c06.html").write_text(CUSTOM.format(id="c06"), encoding="utf-8")
    r = motion.montar(p)
    assert r["ok"], r["erros"]
    assert abs(r["cenas"][3]["dur"] - 3.0) < 0.04          # tela com vídeo: dur = duração do arquivo
    assert abs(r["cenas"][2]["dur"] - 3.0) < 0.04          # tela com imagem: 3 s
    html = (p / "motion" / "index.html").read_text(encoding="utf-8")
    assert '<video class="k-midia clip" src="midia/c04.mp4"' in html and (p / "motion" / "midia" / "c03.png").is_file()
    sons = {c["som"] for c in json.loads((p / "cues.json").read_text(encoding="utf-8"))}
    assert {"tick", "click-pill", "rise", "sting-endcard"} <= sons


@pw
def test_custom_sem_registro_vira_erro(tmp_path):
    d = _cenas()
    d["cenas"].insert(1, {"id": "c05", "tipo": "custom", "html": "c05.html", "dur": 2})
    p = _proj(tmp_path, d)
    (p / "c05.html").write_text("<div>nada</div>", encoding="utf-8")
    r = motion.montar(p)
    assert any(e["id"] == "c05" and "KIT.custom" in e["motivo"] for e in r["erros"])


@pw
def test_custom_erro_cai_na_cena_certa(tmp_path):
    # 1ª custom não registra nada, 2ª registra: o erro vai só para a 1ª (mapa por id, não por ordem)
    d = _cenas()
    d["cenas"].insert(1, {"id": "c05", "tipo": "custom", "html": "c05.html", "dur": 2})
    d["cenas"].insert(2, {"id": "c06", "tipo": "custom", "html": "c06.html", "dur": 3})
    p = _proj(tmp_path, d)
    (p / "c05.html").write_text("<div>nada</div>", encoding="utf-8")
    (p / "c06.html").write_text(CUSTOM.format(id="c06"), encoding="utf-8")
    r = motion.montar(p)
    assert [e["id"] for e in r["erros"] if "KIT.custom" in e["motivo"]] == ["c05"]
    assert not any(e["id"] == "c06" for e in r["erros"]), r["erros"]


@pw
def test_custom_registrado_duas_vezes_vira_erro(tmp_path):
    d = _cenas()
    d["cenas"].insert(1, {"id": "c05", "tipo": "custom", "html": "c05.html", "dur": 2})
    p = _proj(tmp_path, d)
    html = CUSTOM.format(id="c05")
    (p / "c05.html").write_text(html + html.split("</div>", 1)[1], encoding="utf-8")
    r = motion.montar(p)
    assert any(e["id"] == "c05" and "2x" in e["motivo"] for e in r["erros"])


def _abrir(index, fn, w=1080, h=1920):
    """Abre o index.html com os args padrão do Chromium e roda fn(pagina)."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        try:
            pg = b.new_page(viewport={"width": w, "height": h})
            pg.set_default_timeout(15000)
            pg.goto(index.resolve().as_uri())
            pg.wait_for_function("window.__kit !== undefined", timeout=20000)
            return fn(pg)
        finally:
            b.close()


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_brilho_so_aparece_durante_a_iris(tmp_path):
    p = _proj(tmp_path, _todos("campeio"))
    _midia(p)
    (p / "c06.html").write_text(CUSTOM.format(id="c06"), encoding="utf-8")
    r = motion.montar(p)
    assert r["ok"], r["erros"]
    ini = r["cenas"][2]["ini"]    # c03 entra por íris (saída da c02, 0,47 s)

    def vis(pg, t):
        pg.evaluate("t => __kit.ir(t)", t)
        return pg.evaluate("getComputedStyle(document.getElementById('k-brilho')).visibility")
    v = _abrir(p / "motion" / "index.html", lambda pg: [vis(pg, 1.0), vis(pg, ini + 0.2), vis(pg, ini + 1.0)])
    assert v == ["hidden", "visible", "hidden"]


@pw
def test_painters_rodam_com_suppress_events(tmp_path):
    d = {"marca": "anotus", "cenas": [{"id": "c01", "tipo": "numero", "valor": 1250}]}
    p = _proj(tmp_path, d)
    r = motion.montar(p)
    assert r["ok"], r["erros"]

    def texto(pg, t):
        pg.evaluate("t => { __timelines.main.totalTime(t, true); }", t)
        return pg.evaluate("document.querySelector('#c01 .k-numero').textContent")
    a, b, fim = _abrir(p / "motion" / "index.html", lambda pg: [texto(pg, 0.2), texto(pg, 0.4), texto(pg, 1.5)])
    assert a != b and fim == "1.250"


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_kenburns_fica_dentro_da_moldura(tmp_path):
    d = {"marca": "anotus", "cenas": [{"id": "c01", "tipo": "tela", "arquivo": "tela.png"}]}
    p = _proj(tmp_path, d)
    _midia(p)
    r = motion.montar(p)
    assert r["ok"], r["erros"]
    c = r["cenas"][0]

    def medir(pg):
        pg.evaluate("t => __kit.ir(t)", c["ini"] + c["dur"] - 0.05)
        return pg.evaluate("""(() => {
          const cx = document.querySelector('#c01 .k-midia-caixa'), r = cx.getBoundingClientRect();
          return {ov: getComputedStyle(cx).overflow, x0: r.left, y0: r.top, x1: r.right, y1: r.bottom,
                  img: cx.querySelector('img') !== null};
        })()""")
    m = _abrir(p / "motion" / "index.html", medir)
    assert m["ov"] == "hidden" and m["img"]
    assert m["x0"] >= 92 and m["y0"] >= 170 and m["x1"] <= 988 and m["y1"] <= 1750


ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")


def _montado(tmp_path, dur=2.0, suf=""):
    p = tmp_path / "proj"
    (p / f"motion{suf}").mkdir(parents=True, exist_ok=True)
    (p / "ui").mkdir(exist_ok=True)
    (p / "ui" / "state.json").write_text(json.dumps({"aprovacoes": {"x": 1}}), encoding="utf-8")
    (p / f"motion{suf}" / "index.html").write_text("<html></html>", encoding="utf-8")
    (p / f"motion{suf}" / "tempos.json").write_text(json.dumps(
        {"duracao": dur, "cenas": [{"id": "c01", "ini": 0, "dur": dur / 2, "min": 1, "saida": 0.3},
                                   {"id": "c02", "ini": dur / 2 - 0.3, "dur": dur / 2 + 0.3, "min": 1, "saida": 0}]}),
        encoding="utf-8")
    return p


def _fake_hf(dur, pix="yuv420p", rng="tv", rc=0, cmds=None, tam="1080x1920"):
    def run(cmd, cwd, env, linha):
        if cmds is not None:
            cmds.append((cmd, env))
        if rc:
            return rc, ["boom: chrome caiu"]
        for i in (10, 50, 100):
            linha(f"\x1b[32mRendering\x1b[0m {i}%")
        _ff("-f", "lavfi", "-i", f"color=c=gray:s={tam}:r=30:d={dur}", "-pix_fmt", pix,
            "-color_range", rng, str(cmd[cmd.index("-o") + 1]))
        return 0, ["ok"]
    return run


@pytest.fixture
def sem_hf(monkeypatch):
    monkeypatch.setattr(motion, "_hf_bin", lambda md: None)
    monkeypatch.setattr(motion, "_velho", lambda idx, fontes: False)


def test_pct():
    assert motion._pct("Rendering 42%") == 42.0
    assert motion._pct("frame 15/150") == 10.0
    assert motion._pct("nada aqui") is None


def test_render_sem_node_modules(tmp_path):
    with pytest.raises(RuntimeError, match="npm ci"):
        motion.render(_montado(tmp_path), motion_dir=tmp_path / "m")


@ffmpeg
def test_render_confere_e_preserva_state(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)
    cmds = []
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0, cmds=cmds))
    r = motion.render(p)
    assert r["ok"] and (p / "video.mp4").is_file()
    cmd, env = cmds[0]
    assert cmd[cmd.index("--fps") + 1] == "30" and cmd[cmd.index("-q") + 1] == "looks"
    assert cmd[cmd.index("--crf") + 1] == "18" and env["HYPERFRAMES_NO_TELEMETRY"] == "1"
    st = json.loads((p / "ui" / "state.json").read_text(encoding="utf-8"))
    assert st["aprovacoes"] == {"x": 1} and st["render"]["fase"] == "pronto" and st["render"]["pct"] == 100


@ffmpeg
def test_render_corrige_range_pc(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0, pix="yuvj420p", rng="pc"))
    motion.render(p)
    pr = motion._probe(p / "video.mp4")
    assert pr["pix_fmt"] == "yuv420p" and pr["range"] == "tv"


@ffmpeg
def test_render_frames_errados_falha(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path, dur=3.0)
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0))
    with pytest.raises(RuntimeError, match="frames"):
        motion.render(p)
    assert not (p / "video.mp4").exists()


@ffmpeg
def test_render_rascunho_e_lang(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path, suf=".en")
    cmds = []
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0, cmds=cmds))
    motion.render(p, rascunho=True, lang="en")
    cmd = cmds[0][0]
    assert cmd[cmd.index("-q") + 1] == "draft" and cmd[cmd.index("render") + 1].endswith("motion.en")
    assert (p / "video_rascunho.en.mp4").is_file()


def test_render_falha_mostra_saida(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0, rc=1))
    with pytest.raises(RuntimeError, match="chrome caiu"):
        motion.render(p)
    assert json.loads((p / "ui" / "state.json").read_text(encoding="utf-8"))["render"]["fase"] == "falha"


@ffmpeg
def test_folha(tmp_path):
    p = _montado(tmp_path, dur=4.0)
    _ff("-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=4", "-pix_fmt", "yuv420p", str(p / "video.mp4"))
    r = motion.folha(p)
    assert Path(r["png"]).is_file()
    assert [f["rotulo"] for f in r["frames"]] == ["entrada", "final", "saida", "entrada", "final"]


def test_progresso_estado_ilegivel_nao_sobrescreve(tmp_path):
    p = _montado(tmp_path)
    st = p / "ui" / "state.json"
    st.write_bytes(b'{"aprovacoes": {"x": 1}, ')
    antes = st.read_bytes()
    motion._progresso(p, "render", 10)
    assert st.read_bytes() == antes


def test_render_tmp_velho_nao_vira_video(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)
    (p / ".video.mp4.hf.mp4").write_bytes(b"sobra")
    monkeypatch.setattr(motion, "_executar", lambda cmd, cwd, env, linha: (0, ["ok"]))
    with pytest.raises(RuntimeError, match="falhou"):
        motion.render(p)
    assert not (p / "video.mp4").exists() and not (p / ".video.mp4.hf.mp4").exists()


def test_render_erro_ffmpeg_na_conferencia_marca_falha(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)

    def run(cmd, cwd, env, linha):
        Path(cmd[cmd.index("-o") + 1]).write_bytes(b"x")
        return 0, []

    def probe(_):
        raise subprocess.CalledProcessError(1, "ffprobe")

    monkeypatch.setattr(motion, "_executar", run)
    monkeypatch.setattr(motion, "_probe", probe)
    with pytest.raises(subprocess.CalledProcessError):
        motion.render(p)
    assert json.loads((p / "ui" / "state.json").read_text(encoding="utf-8"))["render"]["fase"] == "falha"
    assert not (p / ".video.mp4.hf.mp4").exists()


def test_validar_endcard_em_lang_exige_textos(tmp_path):
    d = _cenas()
    erros = motion.validar(d, tmp_path, lang="en")
    assert any(e["id"] == "c02" and "cta, tagline e url" in e["motivo"] for e in erros), erros
    d["cenas"][1].update(cta="Try it", tagline="Study smarter", url="anotus.app/en")
    assert motion.validar(d, tmp_path, lang="en") == []
    assert motion.validar(_cenas(), tmp_path) == []          # sem lang: herda do tema


def test_resolver_numero_formato_segue_lang(tmp_path):
    d = _cenas()
    d["cenas"].insert(1, {"id": "c09", "tipo": "numero", "valor": 1250})
    t = motion.carregar_tema("anotus")
    assert motion.resolver(d, t, tmp_path, lang="en")["cenas"][1]["formato"] == "en"
    assert motion.resolver(d, t, tmp_path)["cenas"][1]["formato"] == "pt-BR"


def test_validar_rejeita_infinito_e_id_nao_ascii(tmp_path):
    d = _cenas()
    d["cenas"][0]["dur"] = float("inf")
    assert any(e["id"] == "c01" and "dur" in e["motivo"] for e in motion.validar(d, tmp_path))
    d = _cenas()
    d["cenas"][0]["id"] = "c٠١"
    assert any("id inválido" in e["motivo"] for e in motion.validar(d, tmp_path))


def test_preparar_remove_marcador_por_ultimo(tmp_path, monkeypatch):
    comp = tmp_path / "motion"
    comp.mkdir()
    (comp / ".motion").write_text("x", encoding="utf-8")
    (comp / "a").mkdir()
    (comp / "a" / "f.txt").write_text("x", encoding="utf-8")
    real, vistos = shutil.rmtree, []

    def rm(p, *a, **k):
        vistos.append((Path(p).name, (comp / ".motion").is_file()))
        raise OSError("travado")
    monkeypatch.setattr(shutil, "rmtree", rm)
    with pytest.raises(OSError):
        motion._preparar(comp, tmp_path, {"cenas": []}, motion.carregar_tema("anotus"), motion.MOTION)
    assert vistos == [("a", True)] and (comp / ".motion").is_file()   # marcador sobrevive ao travamento
    monkeypatch.setattr(shutil, "rmtree", real)


def test_render_erro_de_os_marca_falha(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)

    def run(cmd, cwd, env, linha):
        raise FileNotFoundError("npx")
    monkeypatch.setattr(motion, "_executar", run)
    with pytest.raises(OSError):
        motion.render(p)
    r = json.loads((p / "ui" / "state.json").read_text(encoding="utf-8"))["render"]
    assert r["fase"] == "falha" and r["pct"] == 0


def test_render_sem_tempos_remonta(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)
    (p / "motion" / "tempos.json").unlink()
    chamado = []
    monkeypatch.setattr(motion, "montar", lambda *a, **k: chamado.append(a) or {"ok": False, "erros": ["x"]})
    assert motion.render(p)["ok"] is False and chamado


@ffmpeg
def test_folha_usa_o_mais_novo_e_recusa_velho(tmp_path):
    import os
    p = _montado(tmp_path, dur=4.0)
    idx = p / "motion" / "index.html"
    os.utime(idx, (1000, 1000))
    _ff("-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=4", "-pix_fmt", "yuv420p", str(p / "video_rascunho.mp4"))
    (p / "video.mp4").write_bytes(b"lixo")                    # video.mp4 inválido, mas o rascunho é mais novo
    os.utime(p / "video.mp4", (2000, 2000))
    os.utime(p / "video_rascunho.mp4", (3000, 3000))
    assert Path(motion.folha(p)["png"]).is_file()
    os.utime(idx, (4000, 4000))                               # montar depois dos vídeos
    with pytest.raises(ValueError, match="mais velho"):
        motion.folha(p)


def test_validar_aspecto(tmp_path):
    assert motion.validar(_cenas(aspecto="16:9"), tmp_path) == []
    erros = motion.validar(_cenas(aspecto="4:3"), tmp_path)
    assert any(e["id"] == "raiz" and "aspecto" in e["motivo"] for e in erros)


def test_tema_dark_historia_carrega():
    t = motion.carregar_tema("dark-historia")
    assert t["transicao_padrao"]["transicao"] == "fade"


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_montar_16x9_foto_tela_cheia_com_label(tmp_path):
    d = {"marca": "dark-historia", "aspecto": "16:9", "cenas": [
        {"id": "c01", "tipo": "tela", "arquivo": "foto.png", "moldura": "nenhuma", "label": "Sibéria, 1908", "dur": 4.0},
        {"id": "c02", "tipo": "frase", "fundo": "escuro", "linhas": [{"t": "Ninguém viu a explosão."}]}]}
    p = _proj(tmp_path, d)
    _ff("-f", "lavfi", "-i", "testsrc2=s=1600x1000:d=1", "-frames:v", "1", str(p / "foto.png"))
    r = motion.montar(p)
    assert r["ok"], r["erros"]
    html = (p / "motion" / "index.html").read_text(encoding="utf-8")
    assert 'data-width="1920" data-height="1080"' in html and 'data-aspecto="16:9"' in html
    assert json.loads((p / "motion" / "tempos.json").read_text(encoding="utf-8"))["aspecto"] == "16:9"

    def medir(pg):
        pg.evaluate("t => __kit.ir(t)", 3.0)
        return pg.evaluate("""(() => { const r = document.querySelector('#c01 .k-midia-caixa').getBoundingClientRect();
          return [r.left, r.top, r.width, r.height]; })()""")
    assert _abrir(p / "motion" / "index.html", medir, 1920, 1080) == [0, 0, 1920, 1080]


def test_render_16x9_confere_dimensao(tmp_path, sem_hf, monkeypatch):
    p = _montado(tmp_path)
    t = p / "motion" / "tempos.json"
    d = json.loads(t.read_text(encoding="utf-8"))
    d["aspecto"] = "16:9"
    t.write_text(json.dumps(d), encoding="utf-8")
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0, tam="1920x1080"))
    assert motion.render(p)["ok"]
    monkeypatch.setattr(motion, "_executar", _fake_hf(2.0))           # retrato com tempos 16:9 = erro
    with pytest.raises(RuntimeError, match="dimensão 1080x1920"):
        motion.render(p)


@pw
def test_dur_piso_estica_ate_o_minimo(tmp_path):
    d = _cenas()
    d["cenas"][0].update(dur=0.5, dur_piso=True)
    r = motion.montar(_proj(tmp_path, d))
    assert r["ok"], r["erros"]
    assert r["cenas"][0]["dur"] > 0.5


def test_validar_dur_piso_e_ajuste(tmp_path):
    d = _cenas()
    d["cenas"][0]["dur_piso"] = "sim"
    d["cenas"].insert(1, {"id": "c09", "tipo": "tela", "arquivo": "x.png", "ajuste": "esticar"})
    (tmp_path / "x.png").write_bytes(b"\x89PNG")
    motivos = [e["motivo"] for e in motion.validar(d, tmp_path)]
    assert "dur_piso precisa ser true/false" in motivos and any("ajuste inválido" in m for m in motivos)


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_tela_contain_com_fundo_desfocado(tmp_path):
    d = {"marca": "dark-historia", "aspecto": "16:9", "cenas": [
        {"id": "c01", "tipo": "tela", "arquivo": "jornal.png", "moldura": "nenhuma", "ajuste": "contain", "dur": 3.0}]}
    p = _proj(tmp_path, d)
    _ff("-f", "lavfi", "-i", "testsrc2=s=800x1200:d=1", "-frames:v", "1", str(p / "jornal.png"))
    r = motion.montar(p)
    assert r["ok"], r["erros"]

    def medir(pg):
        pg.evaluate("t => __kit.ir(t)", 2.0)
        return pg.evaluate("""(() => { const cx = document.querySelector('#c01 .k-midia-caixa');
          return {fit: getComputedStyle(cx.querySelector('img.k-midia:not(.k-midia-fundo)')).objectFit,
                  fundo: cx.querySelectorAll('img.k-midia-fundo').length}; })()""")
    assert _abrir(p / "motion" / "index.html", medir, 1920, 1080) == {"fit": "contain", "fundo": 1}


def _doc(tmp_path):
    p = tmp_path / "doc"
    (p / "assets").mkdir(parents=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=1600x1200:d=1",
                    "-frames:v", "1", str(p / "assets" / "mapa.png")], check=True)
    d = {"marca": "dark-historia", "aspecto": "16:9", "modo": "doc",
         "mapa": {"arquivo": "assets/mapa.png", "pontos": {"a": [200, 900], "b": [1300, 500]}, "w": 1600, "h": 1200},
         "cenas": [
             {"id": "c01", "tipo": "doc", "fundo": "escuro", "palco": {"tipo": "mapa"}, "beats": [], "dur": 3,
              "dur_piso": True, "saida": {"transicao": "mergulho", "dur": 0.6}},
             {"id": "c02", "tipo": "doc", "fundo": "escuro", "palco": {"tipo": "imagem", "arquivo": "assets/mapa.png"},
              "beats": [], "dur": 3, "dur_piso": True, "saida": {"transicao": "fade", "dur": 0.3}},
             {"id": "c900", "tipo": "vinheta", "fundo": "escuro", "titulo": "Teste", "dur": 4, "dur_piso": True,
              "saida": {"transicao": "fade", "dur": 0.6}},
             {"id": "c901", "tipo": "telafinal", "fundo": "escuro", "dur": 3, "dur_piso": True,
              "textos": {"prox": "Próxima história", "inscreva": "inscreva-se", "video": "próximo vídeo"}}]}
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    return p, d


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_validar_doc(tmp_path):
    p, d = _doc(tmp_path)
    assert motion.validar(d, p) == []
    d["cenas"][0]["palco"] = {"tipo": "imagem", "arquivo": "assets/nao.png"}
    d["modo"] = "zz"
    erros = {x["motivo"] for x in motion.validar(d, p)}
    assert any("modo inválido" in m for m in erros) and any("palco" in m for m in erros)


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_validar_doc_mapa_obrigatorio(tmp_path):
    p, d = _doc(tmp_path)
    d.pop("mapa")
    assert any("mapa" in x["motivo"] for x in motion.validar(d, p))


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_montar_doc_copia_midias_e_carrega_doc_js(tmp_path):
    p, _ = _doc(tmp_path)
    r = motion.montar(p)
    assert r["ok"], r
    comp = p / "motion"
    html = (comp / "index.html").read_text(encoding="utf-8")
    assert '<script src="kit/doc.js"></script>' in html and (comp / "kit" / "doc.js").is_file()
    assert (comp / "assets" / "mapa.png").is_file()
    assert [c["id"] for c in r["cenas"]] == ["c01", "c02", "c900", "c901"]


@pw
def test_montar_sem_modo_doc_nao_carrega_doc_js(tmp_path):
    p = _proj(tmp_path, _cenas())
    assert motion.montar(p)["ok"]
    assert "doc.js" not in (p / "motion" / "index.html").read_text(encoding="utf-8")


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_camera_move_entre_quadros(tmp_path):
    from playwright.sync_api import sync_playwright
    p, d = _doc(tmp_path)
    d["cenas"][0]["beats"] = [{"faz": "camera", "para": "b", "zoom": 2.0, "s": 0.5}]
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    assert motion.montar(p)["ok"]
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        tr = lambda t: pg.evaluate("t => { __kit.ir(t); return document.querySelector('#c01 .d-cam').style.transform; }", t)
        a, m, z = tr(0.1), tr(1.0), tr(2.5)
        b.close()
    assert a != m != z and "scale" in z


BEATS_TODOS = [
    {"faz": "data", "t": "Junho 1629", "s": 0.2},
    {"faz": "rota", "de": "a", "para": "b", "navio": True, "km": 3000, "s": 0.4},
    {"faz": "ponto", "ponto": "b", "rotulo": "Abrolhos", "s": 1.0},
    {"faz": "contador", "valor": 300, "legenda": "sobreviventes", "pontos": True, "s": 1.2},
    {"faz": "rotulo", "nome": "Jeronimus Cornelisz", "papel": "subcomerciante", "s": 1.4},
    {"faz": "palavras", "palavras": ["ilhas", "sem", "água"], "risco": "água", "s": 1.6, "ts": [1.6, 1.8, 2.0]},
    {"faz": "selo", "s": 2.4},
]


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
@pytest.mark.parametrize("com_contador", [False, True])
def test_doc_rotulo_e_palavras_nao_se_sobrepoem(tmp_path, com_contador):
    from playwright.sync_api import sync_playwright
    p, d = _doc(tmp_path)
    beats = [{"faz": "rotulo", "nome": "Kieran Hosty", "papel": "mergulhador", "s": 0.2},
             {"faz": "palavras", "palavras": ["naufrágio", "notável"], "s": 0.3, "ts": [0.3, 0.5]}]
    if com_contador:
        beats.append({"faz": "contador", "valor": 300, "legenda": "sobreviventes", "pontos": True, "s": 0.2})
    d["cenas"][0]["beats"] = beats
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    assert motion.montar(p)["ok"]
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        sels = [".d-rotulo", ".d-palavras"] + ([".d-painel"] if com_contador else [])
        rs = pg.evaluate("""([t, sels]) => { __kit.ir(t); return sels.map(s => {
            const r = document.querySelector('#c01 ' + s).getBoundingClientRect();
            return [r.left, r.top, r.right, r.bottom]; }); }""", [1.0, sels])
        b.close()
    for i, a in enumerate(rs):
        for c in rs[i + 1:]:
            assert a[2] <= c[0] or c[2] <= a[0] or a[3] <= c[1] or c[3] <= a[1], (sels, rs)


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_todos_os_beats_montam_com_cues(tmp_path):
    p, d = _doc(tmp_path)
    d["cenas"][0]["beats"] = BEATS_TODOS
    d["cenas"][1]["beats"] = [
        {"faz": "camera", "area": [0.5, 0.2, 0.3, 0.3], "s": 0.1},
        {"faz": "citacao", "t": "Uma história incrível", "autor": "Kieran Hosty", "s": 0.3},
        {"faz": "lista", "itens": [{"t": "Crânio", "s": 0.6}, {"t": "Clava"}], "s": 0.5},
        {"faz": "linha_tempo", "marcos": [{"data": "1628", "t": "partida"}, {"data": "1629", "t": "naufrágio"}], "s": 1.0},
        {"faz": "inserto", "arquivo": "assets/mapa.png", "s": 1.5}]
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    r = motion.montar(p)
    assert r["ok"], r
    sons = {c["som"] for c in json.loads((p / "cues.json").read_text(encoding="utf-8"))}
    assert {"ping", "whoosh", "tique", "carimbo", "impacto"} <= sons


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_citacao_longa_estoura_safe_area(tmp_path):
    p, d = _doc(tmp_path)
    d["cenas"][1]["beats"] = [{"faz": "citacao", "t": "palavra " * 120, "autor": "x", "s": 0.2}]
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    r = motion.montar(p)
    assert not r["ok"] and any("safe area" in e["motivo"] for e in r["erros"])


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_beats_estado_no_tempo(tmp_path):
    from playwright.sync_api import sync_playwright
    p, d = _doc(tmp_path)
    d["cenas"][0]["beats"] = BEATS_TODOS
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    assert motion.montar(p)["ok"]
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        op = lambda t, sel: float(pg.evaluate(
            "([t, s]) => { __kit.ir(t); return getComputedStyle(document.querySelector('#c01 ' + s)).opacity; }", [t, sel]))
        ano, pal, rota = op(0.3, ".d-data .a"), op(2.4, ".d-palavras"), op(0.3, ".d-rota")
        b.close()
    assert ano == 0 and pal > 0.9 and rota == 0


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_mergulho_aproxima_o_mapa_e_da_clarao(tmp_path):
    from playwright.sync_api import sync_playwright
    p, d = _doc(tmp_path)
    d["cenas"][0]["beats"] = [{"faz": "ponto", "ponto": "b", "s": 0.3}]
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    r = motion.montar(p)
    assert r["ok"], r
    c2 = next(c for c in r["cenas"] if c["id"] == "c02")
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        escala = lambda t: pg.evaluate("t => { __kit.ir(t); const m = document.querySelector('#c01 .d-cam').style.transform;"
                                       " return parseFloat(m.match(/scale\\(([\\d.]+)\\)/)[1]); }", t)
        antes, durante = escala(c2["ini"] - 0.3), escala(c2["ini"] + 0.5)
        flash = pg.evaluate("t => { __kit.ir(t); return +getComputedStyle(document.querySelector('.d-flash')).opacity; }",
                            c2["ini"] + 0.6 * 0.45 + 0.05)
        b.close()
    assert durante > antes * 1.8 and flash > 0.5
    sons = {c["som"] for c in json.loads((p / "cues.json").read_text(encoding="utf-8"))}
    assert "clarao" in sons


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_vinheta_e_tela_final(tmp_path):
    from playwright.sync_api import sync_playwright
    p, _ = _doc(tmp_path)
    r = motion.montar(p)
    assert r["ok"], r
    v = next(c for c in r["cenas"] if c["id"] == "c900")
    f = next(c for c in r["cenas"] if c["id"] == "c901")
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        op = lambda t, sel: pg.evaluate("([t, s]) => { __kit.ir(t); return +getComputedStyle(document.querySelector(s)).opacity; }", [t, sel])
        tit = op(v["ini"] + 2.5, "#c900 .d-titulo")
        zoom = op(v["ini"] + v["dur"] - 0.05, "#c900 .d-palco")
        guias = op(f["ini"] + 2.0, "#c901 .d-guia")
        textos = pg.evaluate("() => [...document.querySelectorAll('#c901 .g')].map(e => e.textContent)")
        b.close()
    assert zoom < 0.5 and tit > 0.9 and guias > 0.9 and textos == ["inscreva-se", "próximo vídeo"]
    sons = {c["som"] for c in json.loads((p / "cues.json").read_text(encoding="utf-8"))}
    assert {"carimbo", "maquina"} <= sons


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_chip_do_ponto_nao_fica_sob_o_painel(tmp_path):
    from playwright.sync_api import sync_playwright
    p, d = _doc(tmp_path)
    d["cenas"][0]["beats"] = BEATS_TODOS
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    assert motion.montar(p)["ok"]
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        r = pg.evaluate("""() => { __kit.ir(2.0);
            const q = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
            const chip = [...document.querySelectorAll('#c01 .d-chip')].find((e) => e.textContent.includes('Abrolhos'));
            return { chip: q(chip), painel: q(document.querySelector('#c01 .d-painel')) }; }""")
        b.close()
    c, q = r["chip"], r["painel"]
    assert c[2] <= q[0] or c[0] >= q[2] or c[3] <= q[1] or c[1] >= q[3], r
    assert q[0] >= 120 and q[2] <= 1800 and q[3] <= 1000, r


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
@pytest.mark.parametrize("rel", ["../doc/assets/mapa.png", "assets/../assets/mapa.png", "ABS"])
def test_validar_doc_recusa_caminho_fora(tmp_path, rel):
    p, d = _doc(tmp_path)
    rel = str((p / "assets" / "mapa.png").resolve()) if rel == "ABS" else rel
    d["cenas"][1]["palco"]["arquivo"] = rel
    d["cenas"][1]["beats"] = [{"faz": "inserto", "arquivo": rel, "s": 0.5}]
    motivos = [x["motivo"] for x in motion.validar(d, p)]
    assert sum("relativo" in m for m in motivos) == 2, motivos
    d = _doc(tmp_path / "b")[1]
    d["mapa"]["arquivo"] = rel
    assert any("relativo" in x["motivo"] for x in motion.validar(d, tmp_path / "b" / "doc"))


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_validar_doc_mapa_presente_exige_arquivo(tmp_path):
    p, d = _doc(tmp_path)
    d["cenas"][0]["palco"] = {"tipo": "escuro"}       # nenhuma cena usa o mapa, mas ele vai para a vinheta/tela final
    d["mapa"]["arquivo"] = "assets/nao.png"
    assert any("mapa" in x["motivo"] for x in motion.validar(d, p))


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_preparar_doc_nao_copia_fora_da_pasta(tmp_path):
    p, d = _doc(tmp_path)
    d["cenas"][1]["palco"]["arquivo"] = "../doc/assets/mapa.png"
    with pytest.raises(ValueError, match="fora"):
        motion._preparar(p / "motion", p, d, motion.carregar_tema("dark-historia"), motion.MOTION)


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_palco_contain_sobre_copia_desfocada(tmp_path):
    p, d = _doc(tmp_path)
    d["cenas"][1]["palco"]["ajuste"] = "contain"
    d["cenas"][1]["beats"] = [{"faz": "inserto", "arquivo": "assets/mapa.png", "ajuste": "contain", "s": 0.5}]
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    r = motion.montar(p)
    assert r["ok"], r

    def medir(pg):
        pg.evaluate("t => __kit.ir(t)", r["cenas"][1]["ini"] + 1.5)
        return pg.evaluate("""(() => [...document.querySelectorAll('#c02 .d-foto')].map((e) => [
          e.parentElement.className, getComputedStyle(e).backgroundSize, getComputedStyle(e).filter.includes('blur')]))()""")
    got = _abrir(p / "motion" / "index.html", medir, 1920, 1080)
    assert sorted(got) == [["d-img", "contain", False], ["d-img", "cover", True],
                           ["d-inserto", "contain", False], ["d-inserto", "cover", True]]


def test_html_carrega_acoes_js_so_com_acao():
    com = {"modo": "doc", "cenas": [{"id": "c01", "tipo": "doc", "beats": [{"faz": "acao", "modelo": "telegrama", "s": 1}]}]}
    sem = {"modo": "doc", "cenas": [{"id": "c01", "tipo": "doc", "beats": [{"faz": "data", "t": "x", "s": 1}]}]}
    assert "kit/acoes.js" in motion._tem_acoes_js(com) and "kit/acoes.js" not in motion._tem_acoes_js(sem)
    assert "kit/doc.js" in motion._tem_acoes_js(sem) and motion._tem_acoes_js({"cenas": []}) == ""


@pw
def test_montar_amostra_acoes_gera_marcas_e_sem_erro_de_js(tmp_path):
    proj = tmp_path / "acoes"
    shutil.copytree(motion.MOTION / "amostras" / "acoes", proj, ignore=shutil.ignore_patterns("motion", "cues.json", "qc"))
    r = motion.montar(proj)
    assert r["ok"], r["erros"]
    tempos = json.loads((proj / "motion" / "tempos.json").read_text(encoding="utf-8"))
    assert {m["rotulo"] for m in tempos["marcas"]} == {"acao olha", "acao fala", "acao telegrama", "acao le",
                                                       "acao aponta", "acao anda", "acao sobe_a_bordo"}


BEATS_TEXTO_LONGO = BEATS_TODOS + [
    {"faz": "rotulo", "nome": "Companhia Holandesa das Índias Orientais", "papel": "empresa que organizou a viagem", "s": 2.6},
    {"faz": "data", "t": "4 de junho de 1629", "s": 2.8},
]


def _doc_v(tmp_path, beats0, beats1=()):
    p, d = _doc(tmp_path)
    d["aspecto"] = "9:16"
    d["cenas"][0]["beats"], d["cenas"][1]["beats"] = list(beats0), list(beats1)
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    return p, d


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_vertical_beats_de_texto_ficam_na_safe_area(tmp_path):
    p, _ = _doc_v(tmp_path, BEATS_TEXTO_LONGO, [
        {"faz": "citacao", "t": "Uma história incrível que ninguém acreditou", "autor": "Kieran Hosty", "s": 0.3},
        {"faz": "lista", "itens": [{"t": "comerciantes", "s": 0.6}, {"t": "Escandinávia"}, {"t": "Ilhas Britânicas"}], "s": 0.5},
        {"faz": "linha_tempo", "marcos": [{"data": "1628", "t": "partida"}, {"data": "1629", "t": "naufrágio"}], "s": 1.0}])
    r = motion.montar(p)
    layout = [e for e in r.get("erros", []) if "safe area" in e["motivo"] or "estoura" in e["motivo"]]
    cenas_doc = [e for e in layout if e["id"] in ("c01", "c02")]
    assert cenas_doc == [], cenas_doc


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_vertical_tela_final_e_chips_do_mapa_dentro_da_safe_area(tmp_path):
    from playwright.sync_api import sync_playwright
    p, d = _doc_v(tmp_path, [
        {"faz": "ponto", "ponto": "a", "rotulo": "Cabo da Boa Esperança", "s": 0.2},
        {"faz": "rota", "de": "a", "para": "b", "km": 3000, "s": 0.4},
        {"faz": "ponto", "ponto": "b", "rotulo": "Abrolhos de Houtman", "s": 1.0}])
    d["cenas"][3]["textos"] = {"prox": "História completa no canal", "inscreva": "inscreva-se", "video": ""}
    d["cenas"][3]["dur"] = 3
    (p / "cenas.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    r = motion.montar(p)
    assert [e for e in r["erros"] if e["id"] == "c901"] == [], r["erros"]
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1080, "height": 1920})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        caixas = pg.evaluate("""() => { __kit.ir(2.0); return [...document.querySelectorAll('#c01 .d-chip')].map(e => {
            const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }); }""")
        b.close()
    assert caixas, "sem chips medidos"
    for x0, y0, x1, y1 in caixas:
        assert 80 <= x0 and x1 <= 1000 and 180 <= y0 and y1 <= 1660, caixas


@pw
@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")
def test_doc_vertical_legenda_cabe_e_troca_de_grupo(tmp_path):
    from playwright.sync_api import sync_playwright
    grupos = [{"t": "EM JUNHO DE", "s": 0.2, "f": 1.0}, {"t": "ANTICONSTITUCIONALISSIMAMENTE GRANDE", "s": 1.0, "f": 2.0}]
    p, _ = _doc_v(tmp_path, [{"faz": "legenda", "s": 0.2, "grupos": grupos}])
    r = motion.montar(p)
    assert [e for e in r["erros"] if e["id"] == "c01" and ("safe" in e["motivo"] or "estoura" in e["motivo"])] == [], r["erros"]
    with sync_playwright() as pw_:
        b = pw_.chromium.launch(args=["--allow-file-access-from-files"])
        pg = b.new_page(viewport={"width": 1080, "height": 1920})
        pg.goto((p / "motion" / "index.html").resolve().as_uri())
        pg.wait_for_function("window.__kit !== undefined")
        op = lambda t: pg.evaluate("""(t) => { __kit.ir(t); return [...document.querySelectorAll('#c01 .d-legenda span')]
            .map(e => parseFloat(getComputedStyle(e).opacity)); }""", t)
        a, c = op(0.6), op(1.5)
        caixa = float(pg.evaluate("""() => { __kit.ir(0.6); return getComputedStyle(document.querySelector('#c01 .d-legenda')).opacity; }"""))
        b.close()
    assert caixa > 0.9, "contêiner da legenda nasce oculto (.d-hud>* opacity 0) e precisa de mostra()"
    assert a[0] > 0.9 and a[1] < 0.1 and c[0] < 0.1 and c[1] > 0.9


# ---------- detalhe e tema (spec 2026-10-15)

def test_html_carrega_icones_e_temas_js_na_ordem():
    det = {"modo": "doc", "cenas": [{"id": "c01", "tipo": "doc", "beats": [{"faz": "detalhe", "modelo": "lupa", "s": 1}]}]}
    tema = {"modo": "doc", "cenas": [{"id": "c01", "tipo": "doc", "beats": [{"faz": "tema", "modelo": "tribunal", "s": 1}]}]}
    sem = {"modo": "doc", "cenas": [{"id": "c01", "tipo": "doc", "beats": [{"faz": "data", "t": "x", "s": 1}]}]}
    h = motion._tem_acoes_js(det)
    assert "kit/icones.js" in h and "kit/temas.js" not in h and "kit/acoes.js" not in h
    h = motion._tem_acoes_js(tema)
    assert h.index("kit/doc.js") < h.index("kit/icones.js") < h.index("kit/temas.js")
    assert "icones.js" not in motion._tem_acoes_js(sem)


def _amostra_temas(tmp_path):
    proj = tmp_path / "temas"
    shutil.copytree(motion.MOTION / "amostras" / "temas", proj, ignore=shutil.ignore_patterns("motion", "cues.json", "qc"))
    shutil.copytree(motion.MOTION / "amostras" / "doc" / "assets", proj / "assets")
    return proj


@pw
def test_montar_amostra_temas_sem_erro_de_js_com_marca_por_beat(tmp_path):
    proj = _amostra_temas(tmp_path)
    r = motion.montar(proj)
    assert r["ok"], r["erros"]
    tempos = json.loads((proj / "motion" / "tempos.json").read_text(encoding="utf-8"))
    rotulos = [m["rotulo"] for m in tempos["marcas"]]
    d = json.loads((proj / "cenas.json").read_text(encoding="utf-8"))
    esperado = [(f"{b['faz']} {b['modelo']}") for c in d["cenas"] for b in c.get("beats", [])
                if b["faz"] in ("detalhe", "tema") and not b.get("continua")]
    assert sorted(rotulos) == sorted(esperado)                     # um quadro de QC por tema/detalhe (a continuação não)


@pw
def test_nomes_dos_icones_e_temas_no_js_batem_com_narrado(tmp_path):
    import narrado
    proj = _amostra_temas(tmp_path)
    assert motion.montar(proj)["ok"]
    js = _abrir(proj / "motion" / "index.html", lambda pg: pg.evaluate(
        "({i: Object.keys(window.__icones).sort(), t: Object.keys(window.__temas).sort()})"), 1920, 1080)
    assert js["i"] == sorted(narrado.ICONES)
    assert js["t"] == sorted(narrado.TEMAS)


@pw
def test_tema_atravessa_cenas_e_detalhe_segue_o_navio(tmp_path):
    proj = _amostra_temas(tmp_path)
    assert motion.montar(proj)["ok"]
    tempos = {c["id"]: c for c in json.loads((proj / "motion" / "tempos.json").read_text(encoding="utf-8"))["cenas"]}

    def medir(pg):
        out = {}
        c2, c3, c1 = tempos["c02"], tempos["c03"], tempos["c01"]
        pg.evaluate("t => __kit.ir(t)", c3["ini"] + 2.0)           # c03 continua o tema de c02, já em andamento
        out["c03_box"] = pg.evaluate("""() => { const b = document.querySelector('#c03 .t-box');
          return b ? [parseFloat(getComputedStyle(b).opacity), b.getBoundingClientRect().width] : null; }""")
        pg.evaluate("t => __kit.ir(t)", c2["ini"] + 2.0)
        out["c02_box"] = pg.evaluate("""() => { const b = document.querySelector('#c02 .t-box');
          return b ? parseFloat(getComputedStyle(b).opacity) : null; }""")
        # detalhe sobre navio (c01, "nuvem_chuva" em s=6.5): caixa posicionada pelo navio, não no canto
        pg.evaluate("t => __kit.ir(t)", c1["ini"] + 0.3 + 6.5 + 1.0)
        out["nuvem"] = pg.evaluate("""() => { const b = [...document.querySelectorAll('#c01 .i-box')].find(
            e => parseFloat(getComputedStyle(e).opacity) > 0.5 && e.querySelector('path[fill="#e8c76a"]'));
          return b ? [parseFloat(b.style.left), parseFloat(b.style.top)] : null; }""")
        return out
    got = _abrir(proj / "motion" / "index.html", medir, 1920, 1080)
    assert got["c03_box"] and got["c03_box"][0] > 0.9 and got["c03_box"][1] > 500, got
    assert got["c02_box"] and got["c02_box"] > 0.9, got
    assert got["nuvem"] and 0 < got["nuvem"][0] < 1920 and got["nuvem"][1] != 620, got        # 620 = posição fixa de `tela`
