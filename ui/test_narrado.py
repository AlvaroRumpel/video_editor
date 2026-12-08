import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
from PIL import Image

import audio
import budget
import motion
import narrado
import pipeline

ACHADO = ("- [F1] Explosão de 1908 derrubou 80 milhões de árvores — fonte: Smithsonian Magazine (secundaria)"
          " — https://www.smithsonianmag.com/x — acesso 2026-10-08\n  > trecho\n")


def _ep():
    return {"id": "001-teste", "marca": "dark-historia", "titulo": {"pt": "O mistério de Tunguska"},
            "cenas": [
                {"id": "c01", "texto": {"pt": "Em 1908, algo explodiu sobre a Sibéria."}, "fontes": ["F1"],
                 "visual": {"tipo": "arquivo", "src": "assets/foto.png",
                            "fonte_url": "https://commons.wikimedia.org/wiki/File:X.jpg",
                            "licenca": "Public domain", "credito": "Leonid Kulik, 1927"},
                 "overlay": {"pt": "Sibéria, 1908"}},
                {"id": "c02", "texto": {"pt": "Ninguém viu a explosão de perto."}, "fontes": [],
                 "visual": {"tipo": "motion", "cena": {"tipo": "frase", "fundo": "escuro",
                                                      "linhas": [{"t": {"pt": "Ninguém viu."}, "estilo": "punch"}]}}}]}


def _proj(tmp_path, ep=None):
    p = tmp_path / "001-teste"
    (p / "assets").mkdir(parents=True)
    Image.new("RGB", (1600, 1000), "gray").save(p / "assets" / "foto.png")
    (p / "pesquisa.md").write_text("## Achados\n\n" + ACHADO, encoding="utf-8")
    (p / "episodio.json").write_text(json.dumps(ep or _ep(), ensure_ascii=False), encoding="utf-8")
    return p


def test_validar_ok(tmp_path):
    p = _proj(tmp_path)
    assert narrado.validar(narrado.ler(p), p, "pt") == []


@pytest.mark.parametrize("s, ok", [
    ("Public domain", True), ("PD-US", True), ("CC0", True), ("CC BY 2.0", True), ("CC BY-SA 4.0", True),
    ("http://creativecommons.org/publicdomain/mark/1.0/", True),
    ("https://creativecommons.org/licenses/by-sa/4.0/", True),
    ("CC BY-NC 4.0", False), ("CC BY-ND 2.0", False),
    ("https://creativecommons.org/licenses/by-nc/4.0/", False), ("ver página", False), ("", False), (None, False)])
def test_licenca_ok(s, ok):
    assert narrado.licenca_ok(s) is ok


@pytest.mark.parametrize("mut, cid, trecho", [
    (lambda e: e["cenas"][0].update(id="cena1"), "#0", "id inválido"),
    (lambda e: e["cenas"][1].update(id="c01"), "c01", "id duplicado"),
    (lambda e: e["cenas"][0]["texto"].update(pt="  "), "c01", "falta texto.pt"),
    (lambda e: e["cenas"][0]["texto"].update(pt="a" * 5001), "c01", "5000"),
    (lambda e: e["cenas"][0].update(fontes=["F9"]), "c01", "[F9] não existe"),
    (lambda e: e["cenas"][0].pop("fontes"), "c01", "fontes precisa ser lista"),
    (lambda e: e["cenas"][0]["visual"].update(licenca="CC BY-NC 4.0"), "c01", "licença não aceita"),
    (lambda e: e["cenas"][0]["visual"].update(src="assets/nada.png"), "c01", "src não encontrado"),
    (lambda e: e["cenas"][0]["visual"].pop("credito"), "c01", "fonte_url e credito"),
    (lambda e: e["cenas"][1]["visual"].pop("cena"), "c02", "motion precisa de cena"),
    (lambda e: e["cenas"][1]["visual"].update(tipo="video"), "c02", "visual.tipo inválido"),
    (lambda e: e.pop("marca"), "raiz", "falta marca"),
    (lambda e: e["titulo"].pop("pt"), "raiz", "falta titulo.pt"),
])
def test_validar_erros(tmp_path, mut, cid, trecho):
    ep = _ep()
    mut(ep)
    p = _proj(tmp_path, ep)
    erros = narrado.validar(narrado.ler(p), p, "pt")
    assert any(e["id"] == cid and trecho in e["motivo"] for e in erros), erros


def test_validar_sem_pesquisa(tmp_path):
    p = _proj(tmp_path)
    (p / "pesquisa.md").unlink()
    assert any(e["motivo"] == "falta pesquisa.md" for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_ler_ausente(tmp_path):
    with pytest.raises(ValueError, match="episodio.json"):
        narrado.ler(tmp_path)


def test_loc():
    v = {"tipo": "frase", "linhas": [{"t": {"pt": "Oi", "en": "Hi"}, "em": 1.0}]}
    assert narrado._loc(v, "en") == {"tipo": "frase", "linhas": [{"t": "Hi", "em": 1.0}]}
    assert narrado._loc({"pt": "x"}, "en") is None


def test_cenas_motion_duracoes_e_tipos():
    tema = motion.carregar_tema("dark-historia")          # fade 0.45
    d = narrado.cenas_motion(_ep(), "pt", {"c01": 3.0, "c02": 2.0}, tema)
    assert d["marca"] == "dark-historia" and d["aspecto"] == "16:9"
    c1, c2 = d["cenas"]
    assert c1 == {"id": "c01", "tipo": "tela", "arquivo": "assets/foto.png", "moldura": "nenhuma",
                  "kenburns": True, "label": "Sibéria, 1908", "dur": 3.85, "dur_piso": True}     # 0 + 3.0 + 0.4 + 0.45
    assert c2["tipo"] == "frase" and c2["linhas"][0]["t"] == "Ninguém viu."
    assert c2["dur"] == 2.85                                                    # 0.45 + 2.0 + 0.4 + 0


def test_cenas_motion_valida_no_kit(tmp_path):
    p = _proj(tmp_path)
    d = narrado.cenas_motion(narrado.ler(p), "pt", {"c01": 3.0, "c02": 2.0}, motion.carregar_tema("dark-historia"))
    assert motion.validar(d, p, "pt") == []


ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="sem ffmpeg")


@pytest.fixture(scope="module")
def mp3(tmp_path_factory):
    p = tmp_path_factory.mktemp("a") / "s.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=220:d=1.5",
                    "-c:a", "libmp3lame", str(p)], check=True)
    return p.read_bytes()


@pytest.fixture
def root(tmp_path, monkeypatch):
    r = tmp_path / "ve"
    (r / "ui").mkdir(parents=True)
    shutil.copy(Path(narrado.__file__).parent / "precos.json", r / "ui" / "precos.json")
    monkeypatch.setenv("ELEVENLABS_API_KEY", "teste")
    monkeypatch.setattr(budget, "saldo_elevenlabs", lambda root, **k: {"usados": 0, "limite": 10**6,
                                                                        "restante": 10**6, "reset_ts": 0})
    return r


def _fetch(mp3, chamadas):
    def f(key, url, body):
        chamadas.append(body["text"])
        return mp3
    return f


@ffmpeg
def test_tts_gera_cacheia_e_registra(tmp_path, root, mp3):
    p, ch = _proj(tmp_path), []
    r = narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, ch))
    assert r["status"] == "ok" and r["geradas"] == ["c01", "c02"] and len(ch) == 2
    st = narrado.estado(p, "pt")
    assert st["c01"]["audio"] == "pt/audio/c01.mp3" and abs(st["c01"]["dur"] - 1.5) < 0.1
    assert budget.gasto_projeto(p)["creditos"] == r["caracteres"]
    assert narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, ch))["geradas"] == []   # cache
    assert len(ch) == 2


@ffmpeg
def test_tts_regenera_so_a_cena_editada(tmp_path, root, mp3):
    p, ch = _proj(tmp_path), []
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, ch))
    ep = narrado.ler(p)
    ep["cenas"][1]["texto"]["pt"] = "Ninguém, de fato, viu a explosão."
    (p / "episodio.json").write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
    r = narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, ch))
    assert r["geradas"] == ["c02"] and ch[-1] == "Ninguém, de fato, viu a explosão."


def test_tts_invalido_nao_gasta(tmp_path, root, mp3):
    ep = _ep()
    ep["cenas"][0]["fontes"] = ["F9"]                       # erro de texto/fonte bloqueia TTS
    p, ch = _proj(tmp_path, ep), []
    r = narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, ch))
    assert r["status"] == "invalido" and ch == []


def test_tts_orcamento_bloqueado_nao_gasta(tmp_path, root, mp3, monkeypatch):
    p, ch = _proj(tmp_path), []
    monkeypatch.setattr(budget, "autorizar", lambda *a, **k: {"status": "bloqueado", "motivo": "teto"})
    r = narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, ch))
    assert r["status"] == "bloqueado" and ch == []


@ffmpeg
def test_tts_falha_no_meio_registra_o_gasto(tmp_path, root, mp3):
    p = _proj(tmp_path)
    n = []

    def f(key, url, body):
        n.append(1)
        if len(n) == 2:
            raise RuntimeError("ElevenLabs HTTP 500")
        return mp3
    with pytest.raises(RuntimeError, match="após 1 cenas"):
        narrado.tts(p, "pt", "voz1", root=root, _fetch=f)
    assert list(narrado.estado(p, "pt")) == ["c01"] and budget.gasto_projeto(p)["creditos"] > 0


def _tempos():
    return {"duracao": 6.4, "aspecto": "16:9", "cenas": [
        {"id": "c01", "ini": 0.0, "dur": 4.0, "min": 1, "saida": 0.6},
        {"id": "c02", "ini": 3.4, "dur": 3.0, "min": 1, "saida": 0}]}


def test_offsets_comecam_depois_da_transicao():
    assert narrado.offsets(_tempos()) == {"c01": 0.0, "c02": 4.0}


def test_srt_divide_texto_no_tempo_da_fala_utf8():
    ep = _ep()
    ep["cenas"][1]["texto"]["pt"] = ("Ninguém viu a explosão — nem os caçadores evenques, "
                                    "que só falariam dela anos depois, \"com medo\".")
    st = {"c01": {"dur": 2.0}, "c02": {"dur": 3.0}}
    s = narrado.srt(ep, "pt", _tempos(), st)
    blocos = [b for b in s.strip().split("\n\n")]
    assert blocos[0].startswith("1\n00:00:00,000 --> 00:00:02,000\nEm 1908")
    assert "\n00:00:04,000 --> " in blocos[1] and "caçadores" in s and "\"com medo\"" in s
    assert blocos[-1].split("\n")[1].endswith("00:00:07,000")             # 4.0 + 3.0
    assert all(len(l) <= 42 for b in blocos for l in b.split("\n")[2:])


def test_escrever_cenas_exige_tts_de_todas(tmp_path):
    p = _proj(tmp_path)
    (p / "pt").mkdir()
    (p / "pt" / "narracao.json").write_text(json.dumps({"c01": {"dur": 2.0, "audio": "pt/audio/c01.mp3"}}),
                                            encoding="utf-8")
    with pytest.raises(ValueError, match="rode tts.*c02"):
        narrado.escrever_cenas(p, "pt")


def _fake_render(proj, rascunho=False, lang=None, motion_dir=None):
    d = json.loads((proj / f"cenas.{lang}.json").read_text(encoding="utf-8"))
    ini, cenas = 0.0, []
    for k, c in enumerate(d["cenas"]):
        s = 0.6 if k < len(d["cenas"]) - 1 else 0
        cenas.append({"id": c["id"], "ini": round(ini, 3), "dur": c["dur"], "min": 1, "saida": s})
        ini += c["dur"] - s
    pipeline.atomic_write_json(proj / f"motion.{lang}" / "tempos.json",
                               {"duracao": round(ini, 3), "aspecto": "16:9", "cenas": cenas})
    v = proj / f"video{'_rascunho' if rascunho else ''}.{lang}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=gray:s=1920x1080:r=30:d={ini:.3f}",
                    "-pix_fmt", "yuv420p", str(v)], check=True)
    return {"ok": True, "video": str(v), "duracao": round(ini, 3)}


@ffmpeg
def test_render_mixa_voz_e_gera_srt(tmp_path, root, mp3, monkeypatch):
    p = _proj(tmp_path)
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    monkeypatch.setattr(motion, "render", _fake_render)
    r = narrado.render(p, "pt")
    assert r["ok"] and Path(r["video"]) == p / "pt" / "final.mp4"
    tempos = json.loads((p / "motion.pt" / "tempos.json").read_text(encoding="utf-8"))
    assert abs(audio.duracao(Path(r["video"])) - tempos["duracao"]) < 0.1
    streams = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height",
                              "-of", "json", r["video"]], capture_output=True, text=True, check=True).stdout
    s = json.loads(streams)["streams"]
    assert {x["codec_type"] for x in s} == {"video", "audio"}
    assert any(x.get("width") == 1920 and x.get("height") == 1080 for x in s)
    assert (p / "pt" / "final.srt").read_text(encoding="utf-8").startswith("1\n00:00:00,000")


@ffmpeg
def test_render_rascunho_nao_sobrescreve_final(tmp_path, root, mp3, monkeypatch):
    p = _proj(tmp_path)
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    monkeypatch.setattr(motion, "render", _fake_render)
    r = narrado.render(p, "pt", rascunho=True)
    assert Path(r["video"]).name == "final_rascunho.mp4" and not (p / "pt" / "final.mp4").exists()


def test_thumb_1280x720_com_acentos(tmp_path):
    ep = _ep()
    ep["thumb_texto"] = {"pt": "A explosão que ninguém viu — Sibéria, 1908"}
    p = _proj(tmp_path, ep)
    r = narrado.thumb(p, "pt", "assets/foto.png")
    im = Image.open(r["png"])
    assert im.size == (1280, 720) and len(r["linhas"]) <= 3


def test_thumb_imagem_fora_do_projeto(tmp_path):
    p = _proj(tmp_path)
    with pytest.raises(ValueError, match="imagem"):
        narrado.thumb(p, "pt", "../fora.png")


def test_descricao_fontes_creditos_e_ia(tmp_path):
    ep = _ep()
    ep["descricao"] = {"pt": "Em 1908, uma explosão derrubou uma floresta inteira."}
    ep["cenas"].append({"id": "c03", "texto": {"pt": "Imagine a cena."}, "fontes": ["F1"],
                        "visual": {"tipo": "ia", "src": "assets/ia.png", "prompt": "floresta caída"}})
    p = _proj(tmp_path, ep)
    Image.new("RGB", (1600, 1000)).save(p / "assets" / "ia.png")
    r = narrado.descricao(p, "pt")
    md = (p / "pt" / "descricao.md").read_text(encoding="utf-8")
    assert r == {"fontes": 1, "creditos": 1, "ia": True}
    assert md.startswith("Em 1908") and "[F1] Smithsonian Magazine — https://www.smithsonianmag.com/x" in md
    assert "Leonid Kulik, 1927 (Public domain) — https://commons.wikimedia.org/wiki/File:X.jpg" in md
    assert "Conteúdo alterado ou sintético" in md


def test_descricao_en_titulos_e_trilha(tmp_path):
    ep = _ep()
    ep["cenas"].append({"id": "c03", "texto": {"pt": "x", "en": "x"}, "fontes": ["F1"],
                        "visual": {"tipo": "ia", "src": "assets/ia.png", "prompt": "p"}})
    p = _proj(tmp_path, ep)
    Image.new("RGB", (1600, 1000)).save(p / "assets" / "ia.png")
    tr = tmp_path / "trilhas.json"
    tr.write_text('{"faixas": [{"arquivo": "a.mp3", "licenca": "CC BY 4.0", "atribuicao": "Track by Kevin"}, '
                  '{"arquivo": "b.mp3"}]}', encoding="utf-8")
    narrado.descricao(p, "en", tr)
    md = (p / "en" / "descricao.md").read_text(encoding="utf-8")
    assert "Sources:\n" in md and "Images:\n" in md and "Music:\nTrack by Kevin" in md
    assert "Fontes:" not in md and "AI-generated images" in md
    narrado.descricao(p, "pt")
    assert "Música:" not in (p / "pt" / "descricao.md").read_text(encoding="utf-8")


def test_ids_compactos():
    assert narrado._ids(["F1", "F2", "F3", "F7", "F9", "F10"]) == "F1–F3, F7, F9–F10"
    assert narrado._ids(["F4"]) == "F4"


def test_descricao_agrupa_fontes_sem_licenca_duplicada_e_cabe_no_youtube(tmp_path, monkeypatch):
    ep = _ep()
    ep["cenas"][0]["fontes"] = ["F1", "F2", "F3", "F5"]
    for k in range(25):
        ep["cenas"].append({"id": f"x{k}", "texto": {"pt": "x"}, "fontes": [], "visual": {
            "tipo": "arquivo", "src": "assets/foto.png", "licenca": "CC BY-SA 4.0",
            "fonte_url": f"https://commons.wikimedia.org/wiki/File:Um_nome_bem_comprido_de_arquivo_{k}_Batavia_wreck.jpg",
            "credito": "Guy de la Bedoyere — CC BY-SA 4.0" if k % 2 else "Vunz"}})
    p = _proj(tmp_path, ep)
    a = lambda i: {"id": f"F{i}", "fonte": "Smithsonian", "url": "https://s/x"}
    monkeypatch.setattr(narrado.pesquisa, "parse_pesquisa", lambda _t: {"achados": [a(i) for i in (1, 2, 3, 5)]})
    narrado.descricao(p, "pt")
    md = (p / "pt" / "descricao.md").read_text(encoding="utf-8")
    assert md.count("https://s/x") == 1 and "[F1–F3, F5] Smithsonian — https://s/x" in md
    assert "CC BY-SA 4.0 — CC BY-SA 4.0" not in md and "(CC BY-SA 4.0) — " in md   # Vunz: licença só 1x
    assert "Guy de la Bedoyere — CC BY-SA 4.0 — " in md and "CC BY-SA 4.0 (CC BY-SA 4.0)" not in md
    assert len(md.encode("utf-8")) < 5000


def test_cli_validar_codigo_de_saida(tmp_path):
    ep = _ep()
    ep["cenas"][0]["visual"]["licenca"] = "ver página"
    p = _proj(tmp_path, ep)
    script = Path(narrado.__file__)
    r = subprocess.run([sys.executable, str(script), "validar", str(p)], capture_output=True, text=True,
                       encoding="utf-8")
    assert r.returncode == 1 and "licença não aceita" in r.stdout


# --- revisão final ---

@ffmpeg
def test_tts_antes_dos_visuais(tmp_path, root, mp3):
    ep = _ep()
    ep["cenas"][0]["visual"] = {"tipo": "arquivo"}          # só sugestão: imagem ainda não escolhida
    p = _proj(tmp_path, ep)
    r = narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    assert r["status"] == "ok" and r["geradas"] == ["c01", "c02"]


@ffmpeg
def test_render_recusa_audio_velho_apos_editar_texto(tmp_path, root, mp3):
    p = _proj(tmp_path)
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    ep = narrado.ler(p)
    ep["cenas"][1]["texto"]["pt"] = "Texto novo depois do gate."
    (p / "episodio.json").write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(ValueError, match="rode tts.*c02"):
        narrado.escrever_cenas(p, "pt")


@ffmpeg
def test_render_revalida_visuais(tmp_path, root, mp3):
    p = _proj(tmp_path)
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    ep = narrado.ler(p)
    ep["cenas"][0]["visual"]["licenca"] = "CC BY-NC 4.0"
    (p / "episodio.json").write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(ValueError, match="licença não aceita"):
        narrado.escrever_cenas(p, "pt")


@ffmpeg
def test_escrever_cenas_retrato_usa_contain(tmp_path, root, mp3):
    p = _proj(tmp_path)
    Image.new("RGB", (800, 1200), "gray").save(p / "assets" / "foto.png")      # jornal em pé
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    d = json.loads(narrado.escrever_cenas(p, "pt").read_text(encoding="utf-8"))
    assert d["cenas"][0]["ajuste"] == "contain" and d["cenas"][0]["dur_piso"] is True
    Image.new("RGB", (1600, 1000), "gray").save(p / "assets" / "foto.png")     # paisagem
    d = json.loads(narrado.escrever_cenas(p, "pt").read_text(encoding="utf-8"))
    assert "ajuste" not in d["cenas"][0]


# --- Google Cloud TTS ---

VOZ_G = "pt-BR-Chirp3-HD-Charon"


def _fetch_g(mp3, chamadas):
    def f(key, url, body):
        chamadas.append((key, url, body))
        return mp3
    return f


@ffmpeg
def test_tts_google_envia_voz_registra_e_renderiza(tmp_path, root, mp3, monkeypatch):
    monkeypatch.setenv("GOOGLE_TTS_API_KEY", "gkey")
    p, ch = _proj(tmp_path), []
    r = narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, ch), provedor="google")
    assert r["status"] == "ok" and r["geradas"] == ["c01", "c02"]
    key, url, body = ch[0]
    assert key == "gkey" and url == narrado.GOOGLE_URL
    assert body["voice"] == {"languageCode": "pt-BR", "name": VOZ_G}
    assert body["input"] == {"text": "Em 1908, algo explodiu sobre a Sibéria."}
    assert body["audioConfig"]["audioEncoding"] == "MP3"
    assert narrado.estado(p, "pt")["c01"]["voz"] == f"google:{VOZ_G}"
    custos = [json.loads(l) for l in (p / "ui" / "costs.jsonl").read_text(encoding="utf-8").splitlines()]
    assert custos[-1]["provedor"] == "google_tts" and custos[-1]["usd"] > 0
    narrado.escrever_cenas(p, "pt")                     # hash com provedor bate na hora do render


def test_tts_google_recusa_cena_acima_de_5000_bytes(tmp_path, root, mp3, monkeypatch):
    monkeypatch.setenv("GOOGLE_TTS_API_KEY", "gkey")
    ep = _ep()
    ep["cenas"][0]["texto"]["pt"] = "ã" * 2600            # 2.600 caracteres, 5.200 bytes
    p, ch = _proj(tmp_path, ep), []
    r = narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, ch), provedor="google")
    assert r["status"] == "invalido" and ch == []
    assert any(e["id"] == "c01" and "5000 bytes" in e["motivo"] for e in r["erros"])


@ffmpeg
def test_tts_trocar_provedor_regenera(tmp_path, root, mp3, monkeypatch):
    monkeypatch.setenv("GOOGLE_TTS_API_KEY", "gkey")
    p = _proj(tmp_path)
    narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch(mp3, []))
    r = narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, []), provedor="google")
    assert r["geradas"] == ["c01", "c02"]


def test_tts_google_sem_chave(tmp_path, root, mp3, monkeypatch):
    monkeypatch.delenv("GOOGLE_TTS_API_KEY", raising=False)
    monkeypatch.setattr(narrado, "ENV_FILE", tmp_path / "nada.env")
    p = _proj(tmp_path)
    with pytest.raises(RuntimeError, match="GOOGLE_TTS_API_KEY"):
        narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, []), provedor="google")


def test_tts_provedor_desconhecido(tmp_path, root):
    with pytest.raises(ValueError, match="provedor"):
        narrado.tts(_proj(tmp_path), "pt", "x", root=root, provedor="polly")


def test_fetch_google_usa_header_e_decodifica(monkeypatch):
    import base64
    import io
    visto = {}

    def urlopen(req, timeout):
        visto["req"] = req
        return io.BytesIO(json.dumps({"audioContent": base64.b64encode(b"ID3audio").decode()}).encode())
    monkeypatch.setattr(narrado.urllib.request, "urlopen", urlopen)
    out = narrado._fetch_google("gkey", narrado.GOOGLE_URL, {"input": {"text": "oi"}})
    req = visto["req"]
    assert out == b"ID3audio" and req.get_header("X-goog-api-key") == "gkey" and "gkey" not in req.full_url


# --- velocidade e tratamento de voz ---

TRAT = {"tom": -1, "graves_db": 2, "agudos_db": -3}


def test_filtro_tratamento():
    f = narrado._filtro(TRAT)
    assert "asetrate=48000*" in f and "atempo=" in f and "bass=g=2" in f and "treble=g=-3" in f
    assert "acompressor" in f
    assert "asetrate" not in narrado._filtro({"graves_db": 2})          # tom 0: não mexe no pitch


@pytest.mark.parametrize("tr, trecho", [({"eco": 1}, "eco"), ({"tom": 9}, "tom"), ({"graves_db": "x"}, "graves_db")])
def test_tratamento_invalido(tmp_path, root, tr, trecho):
    with pytest.raises(ValueError, match=trecho):
        narrado.tts(_proj(tmp_path), "pt", VOZ_G, root=root, provedor="google", tratamento=tr)


@ffmpeg
def test_tts_google_velocidade_e_tratamento(tmp_path, root, mp3, monkeypatch):
    monkeypatch.setenv("GOOGLE_TTS_API_KEY", "gkey")
    p, ch = _proj(tmp_path), []
    r = narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, ch), provedor="google",
                    velocidade=0.95, tratamento=TRAT)
    assert r["status"] == "ok" and ch[0][2]["audioConfig"]["speakingRate"] == 0.95
    st = narrado.estado(p, "pt")
    out = p / st["c01"]["audio"]
    assert out.read_bytes() != mp3                                        # passou pelo ffmpeg
    assert abs(st["c01"]["dur"] - 1.5) < 0.1                              # tom não muda a duração
    assert not list((p / "pt" / "audio").glob("*.cru.*"))                 # sem sobra do bruto
    narrado.escrever_cenas(p, "pt")


@ffmpeg
def test_tts_mudar_tratamento_regenera(tmp_path, root, mp3, monkeypatch):
    monkeypatch.setenv("GOOGLE_TTS_API_KEY", "gkey")
    p = _proj(tmp_path)
    narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, []), provedor="google", tratamento=TRAT)
    r = narrado.tts(p, "pt", VOZ_G, root=root, _fetch=_fetch_g(mp3, []), provedor="google",
                    tratamento={**TRAT, "tom": -2})
    assert r["geradas"] == ["c01", "c02"]


def test_velocidade_so_no_google(tmp_path, root):
    with pytest.raises(ValueError, match="velocidade"):
        narrado.tts(_proj(tmp_path), "pt", "v", root=root, velocidade=0.9)


def test_perfil_le_idioma_do_canal(tmp_path):
    f = tmp_path / "idiomas.json"
    f.write_text(json.dumps({"pt": {"provedor": "google", "voz": VOZ_G, "velocidade": 0.95, "tratamento": TRAT,
                                    "handle": "@x"}}), encoding="utf-8")
    assert narrado.perfil(f, "pt") == {"voice_id": VOZ_G, "provedor": "google", "velocidade": 0.95, "tratamento": TRAT}
    with pytest.raises(ValueError, match="en"):
        narrado.perfil(f, "en")


def _ep_doc():
    ep = _ep()
    ep["mapa"] = {"src": "assets/foto.png", "fonte_url": "https://commons.wikimedia.org/wiki/File:M.jpg",
                  "licenca": "CC0", "credito": "Blaeu, 1650", "pontos": {"cabo": [100, 900], "abrolhos": [1300, 700]}}
    ep["vinheta_apos"] = "c01"
    ep["cenas"][0]["texto"]["pt"] = "Em junho de 1629, cerca de trezentas pessoas chegaram. Não havia água. Nem água doce."
    ep["cenas"][0]["fundo"] = {"tipo": "mapa"}
    ep["cenas"][0]["beats"] = [
        {"em": "junho", "faz": "data", "t": {"pt": "Junho 1629"}},
        {"faz": "rota", "de": "cabo", "para": "abrolhos", "navio": True},
        {"em": "trezentas", "faz": "contador", "valor": 300, "legenda": {"pt": "sobreviventes"}, "pontos": True},
        {"faz": "palavras", "palavras": ["não", "havia", "água"], "risco": "água"},
        {"em": "água#2", "faz": "ponto", "ponto": "abrolhos", "rotulo": {"pt": "Abrolhos"}}]
    return ep


def _palavras(ep, lang="pt"):
    """palavras.json falso: token k começa em k * 0.5 s."""
    import alinhar
    out = {}
    for c in ep["cenas"]:
        n = len(alinhar.tokens(narrado._loc(c["texto"], lang)))
        out[c["id"]] = {"hash": "h", "palavras": [{"w": "x", "s": k * 0.5, "e": k * 0.5 + 0.4} for k in range(n)]}
    return out


def test_validar_doc_ok(tmp_path):
    p = _proj(tmp_path, _ep_doc())
    assert narrado.validar(narrado.ler(p), p, "pt") == []


@pytest.mark.parametrize("mut, trecho", [
    (lambda e: e["cenas"][0]["beats"].append({"faz": "explodir"}), "faz desconhecido"),
    (lambda e: e["cenas"][0]["beats"].append({"faz": "ponto", "ponto": "batavia"}), "ponto 'batavia' não existe"),
    (lambda e: e["cenas"][0]["beats"].append({"em": "baleia", "faz": "data", "t": {"pt": "x"}}), "palavra 'baleia'"),
    (lambda e: e["cenas"][0]["beats"].append({"faz": "contador", "valor": 9000, "pontos": True}), "pontos só com valor"),
    (lambda e: e["cenas"][0]["beats"].append({"faz": "rota", "de": "cabo"}), "rota precisa de para"),
    (lambda e: e.pop("mapa"), "fundo mapa sem 'mapa'"),
    (lambda e: e.__setitem__("vinheta_apos", "c77"), "vinheta_apos"),
    (lambda e: e["cenas"][0].__setitem__("fundo", {"tipo": "video"}), "fundo.tipo inválido"),
    (lambda e: e["mapa"].__setitem__("licenca", "CC BY-NC"), "licença não aceita"),
])
def test_validar_doc_erros(tmp_path, mut, trecho):
    ep = _ep_doc()
    mut(ep)
    p = _proj(tmp_path, ep)
    erros = narrado.validar(narrado.ler(p), p, "pt")
    assert any(trecho in e["motivo"] for e in erros), erros


def test_resolver_beats_em_frase_palavras_e_ocorrencia():
    ep = _ep_doc()
    b = narrado.resolver_beats(ep["cenas"][0], "pt", _palavras(ep))
    # tokens: em junho de 1629 cerca de 300 pessoas chegaram | nao havia agua | nem agua doce
    assert b[0]["s"] == 0.5 and b[0]["t"] == "Junho 1629"            # "junho" = token 1, texto localizado
    assert b[1]["s"] == 4.5                                           # sem em: início da frase seguinte (token 9)
    assert b[2]["s"] == 3.0 and b[2]["legenda"] == "sobreviventes"   # "trezentas" → "300" = token 6
    assert b[3]["s"] == 4.5 and b[3]["ts"] == [4.5, 5.0, 5.5]        # frase seguinte (token 9) e cada palavra
    assert b[4]["s"] == 6.5                                           # "água#2" = token 13


def test_ritmo_aponta_trecho_parado():
    assert narrado.ritmo("c01", [{"s": 1.0}, {"s": 3.0}], 12.0) == ["c01: 3.0–12.0 s sem beat"]
    assert narrado.ritmo("c01", [{"s": 1.0, "ts": [4.0, 7.0]}], 10.0) == []


def test_validar_palavras_fora_de_ordem(tmp_path):
    ep = _ep_doc()
    ep["cenas"][0]["beats"].append({"faz": "palavras", "palavras": ["água", "havia"]})
    p = _proj(tmp_path, ep)
    assert any("na ordem do beat" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def _ep_doc_en(pal_en):
    ep = _ep_doc()
    ep["titulo"]["en"] = "The Tunguska mystery"
    ep["cenas"][0]["texto"]["en"] = "In June 1629, about 300 people arrived. There was no water. Not even fresh water."
    ep["cenas"][1]["texto"]["en"] = "Nobody saw the explosion up close."
    ep["cenas"][0]["beats"] = [{"faz": "palavras", "palavras": {"pt": ["não", "havia", "água"], "en": pal_en},
                                "risco": {"pt": "água", "en": "water"}}]
    return ep


def test_validar_palavras_localizadas(tmp_path):
    p = _proj(tmp_path, _ep_doc_en(["no", "water"]))
    ep = narrado.ler(p)
    assert narrado.validar(ep, p, "pt") == []
    assert narrado.validar(ep, p, "en") == []
    b = narrado.resolver_beats(ep["cenas"][0], "en", _palavras(ep, "en"))[0]
    assert b["palavras"] == ["no", "water"] and b["risco"] == "water"


def test_validar_palavras_localizadas_ausente_em_en(tmp_path):
    p = _proj(tmp_path, _ep_doc_en(["no", "baleia"]))
    erros = narrado.validar(narrado.ler(p), p, "en")
    assert any("'baleia'" in e["motivo"] for e in erros)


def test_resolver_beats_palavra_ausente_levanta():
    ep = _ep_doc()
    ep["cenas"][0]["beats"] = [{"em": "baleia", "faz": "data", "t": {"pt": "x"}}]
    with pytest.raises(ValueError, match="não encontrada"):
        narrado.resolver_beats(ep["cenas"][0], "pt", _palavras(ep))


def test_validar_palavras_sem_em_usa_inicio_da_frase(tmp_path):
    ep = _ep_doc()
    ep["cenas"][0]["beats"] = [{"em": "junho", "faz": "data", "t": {"pt": "x"}},
                               {"faz": "palavras", "palavras": ["chegaram"]}]
    p = _proj(tmp_path, ep)
    assert any("na ordem do beat" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_cenas_motion_doc_vinheta_telafinal_transicoes():
    ep = _ep_doc()
    ep["cenas"][1]["fundo"] = {"tipo": "imagem", "src": "assets/foto.png", "fonte_url": "https://x", "licenca": "CC0",
                               "credito": "x"}
    ep["cenas"][1]["beats"] = [{"faz": "rotulo", "nome": {"pt": "Pelsaert"}}]
    tema = motion.carregar_tema("dark-historia")
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, _palavras(ep))
    assert d["modo"] == "doc" and d["mapa"] == {"arquivo": "assets/foto.png", "pontos": ep["mapa"]["pontos"]}
    assert [c["id"] for c in d["cenas"]] == ["c01", "c900", "c02", "c901"]
    c01, vin, c02, fim = d["cenas"]
    assert c01["tipo"] == "doc" and c01["palco"] == {"tipo": "mapa"} and c01["beats"][2]["s"] == 3.0
    assert vin["tipo"] == "vinheta" and vin["titulo"] == ep["titulo"]["pt"]
    assert c02["palco"] == {"tipo": "imagem", "arquivo": "assets/foto.png"}
    assert fim["tipo"] == "telafinal" and fim["textos"]["inscreva"] == "inscreva-se" and "saida" not in fim
    assert c01["saida"]["transicao"] == "fade" and vin["saida"] == {"transicao": "fade", "dur": 0.6}
    assert c01["dur"] == round(9.0 + narrado.PAUSA + 0.3, 3)               # sem entrada, saída 0.3
    assert vin["dur"] == round(0.3 + narrado.VINHETA_DUR + 0.6, 3) and fim["dur"] == round(0.3 + narrado.TELAFINAL_DUR, 3)


def test_transicao_automatica():
    k = lambda t: {"tipo": "doc", "palco": {"tipo": t}}
    assert narrado._transicao(k("mapa"), k("imagem"))["transicao"] == "mergulho"
    assert narrado._transicao(k("imagem"), k("mapa"))["transicao"] == "recuo"
    assert narrado._transicao(k("imagem"), k("imagem"))["transicao"] == "corte"
    assert narrado._transicao(k("escuro"), {"tipo": "vinheta"})["transicao"] == "fade"
    assert narrado._transicao({"tipo": "vinheta"}, k("imagem")) == {"transicao": "fade", "dur": 0.6}


def test_cenas_motion_doc_sem_vinheta_nem_mapa():
    ep = _ep_doc()
    ep.pop("vinheta_apos")
    ep.pop("mapa")
    ep["cenas"][0]["fundo"] = {"tipo": "escuro"}
    ep["cenas"][0]["beats"] = [{"faz": "rotulo", "nome": {"pt": "x"}}]
    d = narrado.cenas_motion(ep, "pt", {"c01": 2.0, "c02": 2.0}, motion.carregar_tema("dark-historia"), _palavras(ep))
    assert [c["id"] for c in d["cenas"]] == ["c01", "c02", "c901"] and "mapa" not in d


def test_cena_motion_antiga_segue_no_modo_doc():
    ep = _ep_doc()
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, motion.carregar_tema("dark-historia"), _palavras(ep))
    c02 = next(c for c in d["cenas"] if c["id"] == "c02")
    assert c02["tipo"] == "frase"           # cena motion antiga, sem beats, segue como era


def test_escrever_cenas_doc_exige_alinhar_em_dia(tmp_path, root, mp3):
    p = _proj(tmp_path, _ep_doc())
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    with pytest.raises(ValueError, match="rode alinhar"):
        narrado.escrever_cenas(p, "pt")
    st = narrado.estado(p, "pt")
    pal = _palavras(narrado.ler(p))
    for cid in pal:
        pal[cid]["hash"] = st[cid]["hash"]
    pal["c02"]["hash"] = "velho"                       # texto mudou depois do alinhar
    (p / "pt" / "palavras.json").write_text(json.dumps(pal), encoding="utf-8")
    with pytest.raises(ValueError, match="rode alinhar.*c02"):
        narrado.escrever_cenas(p, "pt")


def _alinhado(p):
    st = narrado.estado(p, "pt")
    pal = _palavras(narrado.ler(p))
    for cid in pal:
        pal[cid]["hash"] = st[cid]["hash"]
    (p / "pt" / "palavras.json").write_text(json.dumps(pal), encoding="utf-8")


@ffmpeg
def test_render_doc_sfx_trilha_realces_e_ritmo(tmp_path, root, mp3, monkeypatch):
    p = _proj(tmp_path, _ep_doc())
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    _alinhado(p)
    chamadas = {}

    def fake_render(proj, rascunho=False, lang=None, motion_dir=None):
        r = _fake_render(proj, rascunho, lang, motion_dir)
        (proj / f"cues.{lang}.json").write_text(json.dumps([{"t": 0.5, "som": "ping", "ganho_db": -6}]), encoding="utf-8")
        return r
    monkeypatch.setattr(motion, "render", fake_render)
    monkeypatch.setattr(audio, "sfx_kit", lambda d: [], raising=False)   # existe só após o Task 9
    monkeypatch.setattr(audio, "mix_sfx", lambda v, cues, d, dst: (chamadas.setdefault("sfx", cues), shutil.copy2(v, dst))[1])
    monkeypatch.setattr(audio, "mix_trilha", lambda v, t, dst, realces=(): (chamadas.setdefault("realces", realces),
                                                                            shutil.copy2(v, dst))[1])
    with pytest.raises(ValueError, match="trilha"):
        narrado.render(p, "pt")                                   # final sem trilha
    r = narrado.render(p, "pt", rascunho=True)
    assert r["ok"] and Path(chamadas["sfx"]).name == "cues.pt.json" and "rascunho sem trilha" in r["avisos"]
    tempos = json.loads((p / "motion.pt" / "tempos.json").read_text(encoding="utf-8"))
    esperado = [(c["ini"], round(c["ini"] + c["dur"], 3)) for c in tempos["cenas"] if c["id"] in ("c900", "c901")]
    trilha = tmp_path / "t.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=100:d=2", str(trilha)], check=True)
    r = narrado.render(p, "pt", rascunho=True, trilha=trilha)
    assert chamadas["realces"] == esperado
    assert all("sem beat" in a or "palavras soltas" in a for a in r["avisos"])   # c02 sem beats → aviso, não erro


def test_descricao_inclui_creditos_de_mapa_fundo_e_inserto(tmp_path):
    ep = _ep_doc()
    ep["cenas"][1]["beats"] = [{"faz": "inserto", "src": "assets/foto.png", "fonte_url": "https://ins",
                                "licenca": "CC BY 4.0", "credito": "Museu"}]
    p = _proj(tmp_path, ep)
    narrado.descricao(p, "pt")
    txt = (p / "pt" / "descricao.md").read_text(encoding="utf-8")
    assert "Blaeu, 1650" in txt and "Museu (CC BY 4.0) — https://ins" in txt


@ffmpeg
def test_render_nao_doc_com_trilha_real(tmp_path, root, mp3, monkeypatch):
    p = _proj(tmp_path)
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    monkeypatch.setattr(motion, "render", _fake_render)
    trilha = tmp_path / "t.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=100:d=2", str(trilha)], check=True)
    r = narrado.render(p, "pt", trilha=trilha)
    assert r["ok"] and Path(r["video"]).is_file()


def test_render_doc_sem_tts_pede_tts(tmp_path):
    p = _proj(tmp_path, _ep_doc())
    with pytest.raises(ValueError, match="rode tts"):
        narrado.render(p, "pt", rascunho=True)


# --- correções da revisão final ---

@ffmpeg
def test_render_doc_valida_antes_de_resolver_beats(tmp_path, root, mp3):
    p = _proj(tmp_path, _ep_doc())
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    _alinhado(p)
    ep = narrado.ler(p)
    ep["cenas"][0]["beats"].append({"em": "junho"})                  # beat sem faz: antes era KeyError
    (p / "episodio.json").write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
    with pytest.raises(ValueError, match="episódio inválido"):
        narrado.render(p, "pt", rascunho=True)


@pytest.mark.parametrize("beat", [
    {"faz": "ponto", "ponto": "abrolhos"},
    {"faz": "rota", "de": "cabo", "para": "abrolhos"},
    {"faz": "camera", "para": "abrolhos"},
])
def test_validar_ponto_rota_camera_so_em_fundo_mapa(tmp_path, beat):
    ep = _ep_doc()
    ep["cenas"][1]["beats"] = [beat]
    p = _proj(tmp_path, ep)
    erros = narrado.validar(narrado.ler(p), p, "pt")
    assert any(e["id"].startswith("c02") and f"{beat['faz']} só em cena com fundo mapa" in e["motivo"]
               for e in erros), erros


def test_validar_camera_area_fora_do_mapa_ok(tmp_path):
    ep = _ep_doc()
    ep["cenas"][1]["beats"] = [{"faz": "camera", "area": [0.1, 0.1, 0.3, 0.3]}]
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []


@pytest.mark.parametrize("mut", [
    lambda e: e["cenas"][1].__setitem__("fundo", {"tipo": "imagem", "src": "../001-teste/assets/foto.png",
                                                  "fonte_url": "https://x", "licenca": "CC0", "credito": "x"}),
    lambda e: e["mapa"].__setitem__("src", "assets/../assets/foto.png"),
])
def test_validar_doc_recusa_caminho_com_ponto_ponto(tmp_path, mut):
    ep = _ep_doc()
    mut(ep)
    p = _proj(tmp_path, ep)
    assert any("relativo" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_render_trilha_inexistente_falha_antes_do_motion(tmp_path, monkeypatch):
    p = _proj(tmp_path, _ep_doc())
    monkeypatch.setattr(motion, "render", lambda *a, **k: pytest.fail("render não devia rodar"))
    with pytest.raises(ValueError, match="trilha não encontrada"):
        narrado.render(p, "pt", rascunho=True, trilha=tmp_path / "nao.wav")


def test_ritmo_conta_itens_e_marcos():
    beats = [{"s": 0.0, "itens": [{"s": 4.0}, {"s": 8.0}]}, {"s": 9.0, "marcos": [{"s": 13.0}]}]
    assert narrado.ritmo("c01", beats, 15.0) == []


@ffmpeg
def test_escrever_cenas_doc_palco_e_inserto_retrato_usam_contain(tmp_path, root, mp3):
    ep = _ep_doc()
    arq = {"fonte_url": "https://x", "licenca": "CC0", "credito": "x"}
    ep["cenas"][1]["fundo"] = {"tipo": "imagem", "src": "assets/jornal.png", **arq}
    ep["cenas"][1]["beats"] = [{"faz": "inserto", "src": "assets/jornal.png", **arq},
                               {"faz": "inserto", "src": "assets/foto.png", **arq}]
    p = _proj(tmp_path, ep)
    Image.new("RGB", (800, 1200), "gray").save(p / "assets" / "jornal.png")
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    _alinhado(p)
    d = json.loads(narrado.escrever_cenas(p, "pt").read_text(encoding="utf-8"))
    c02 = next(c for c in d["cenas"] if c["id"] == "c02")
    assert c02["palco"]["ajuste"] == "contain"
    assert c02["beats"][0]["ajuste"] == "contain" and "ajuste" not in c02["beats"][1]


@pytest.mark.parametrize("beat", [
    {"faz": "lista", "itens": "abc"},
    {"faz": "linha_tempo", "marcos": 5},
    {"faz": "ponto", "ponto": ["x"]},
    {"faz": "rota", "de": "cabo", "para": "abrolhos", "via": 5},
    {"faz": "palavras", "palavras": "não havia"},
    {"faz": "palavras", "palavras": [3]},
    {"faz": "lista", "itens": [3]},
])
def test_validar_beat_com_tipo_errado_reporta_erro(tmp_path, beat):
    ep = _ep_doc()
    ep["cenas"][0]["beats"].append(beat)
    p = _proj(tmp_path, ep)
    assert any(e["id"] == "c01 beat 6" for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_validar_em_localizado_em_itens(tmp_path):
    ep = _ep_doc()
    ep["cenas"][0]["beats"].append({"faz": "lista", "itens": [{"t": "a", "em": {"pt": "doce"}}],
                                    "marcos": []})
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []
    b = narrado.resolver_beats(ep["cenas"][0], "pt", _palavras(ep))
    assert b[-1]["itens"][0]["s"] == 7.0                            # "doce" = token 14


def _ep_acoes():
    ep = _ep_doc()
    ep["atores"] = {"kendall": {"traje": "capitao", "nome": {"pt": "Capitão Kendall"}},
                    "casal": {"traje": ["medico", "menino"]}}
    ep["cenas"][0]["beats"].append(
        {"em": "chegaram", "faz": "acao", "modelo": "olha", "ator": "kendall", "alvo": "casal"})
    return ep


def test_validar_acao_ok(tmp_path):
    p = _proj(tmp_path, _ep_acoes())
    assert narrado.validar(narrado.ler(p), p, "pt") == []


@pytest.mark.parametrize("mut, trecho", [
    (lambda b: b.update(modelo="explodir"), "modelo desconhecido"),
    (lambda b: b.update(ator="fulano"), "ator 'fulano' não existe em atores"),
    (lambda b: b.pop("alvo"), "olha precisa de alvo"),
    (lambda b: b.update(lado="cima"), "lado"),
    (lambda b: b.update(escala=2), "escala"),
    (lambda b: b.update(dur=20), "dur"),
    (lambda b: b.update(texto={"pt": "x" * 41}), "40 caracteres"),
])
def test_validar_acao_erros(tmp_path, mut, trecho):
    ep = _ep_acoes()
    mut(ep["cenas"][0]["beats"][-1])
    p = _proj(tmp_path, ep)
    assert any(trecho in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_validar_acao_sem_atores_no_episodio(tmp_path):
    ep = _ep_acoes()
    del ep["atores"]
    p = _proj(tmp_path, ep)
    assert any("ator 'kendall' não existe em atores" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_validar_anda_de_igual_a_para(tmp_path):
    ep = _ep_acoes()
    ep["cenas"][0]["beats"][-1].update(modelo="anda", de="esq", para="esq")
    del ep["cenas"][0]["beats"][-1]["alvo"]
    p = _proj(tmp_path, ep)
    assert any("de e para iguais" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


@pytest.mark.parametrize("traje", ["pirata", [], ["civil"] * 4, 7])
def test_validar_atores_traje_invalido(tmp_path, traje):
    ep = _ep_acoes()
    ep["atores"]["kendall"]["traje"] = traje
    p = _proj(tmp_path, ep)
    assert any("traje" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def _com_beat(ep, beat):
    ep["cenas"][0]["beats"].append(beat)
    return ep


def test_frase_valida_e_resolve(tmp_path):
    ep = _com_beat(_ep_doc(), {"em": "não", "faz": "palavras", "frase": "Não havia água.", "risco": "água"})
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []
    b = narrado.resolver_beats(ep["cenas"][0], "pt", _palavras(ep))[-1]
    assert b["palavras"] == ["Não", "havia", "água."] and len(b["ts"]) == 3 and b["ts"] == sorted(b["ts"])


def test_frase_com_pontuacao_e_caixa_casa_tokens(tmp_path):
    ep = _com_beat(_ep_doc(), {"em": "Em", "faz": "palavras", "frase": "EM junho, de 1629"})
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []


@pytest.mark.parametrize("frase, trecho", [
    ("junho 1629 chegaram", "contígu"),
    ("não havia ouro", "não está no texto"),
    (" ".join(["havia"] * 11), "mais de 10 palavras"),
])
def test_frase_erros(tmp_path, frase, trecho):
    ep = _com_beat(_ep_doc(), {"em": "junho", "faz": "palavras", "frase": frase})
    p = _proj(tmp_path, ep)
    assert any(trecho in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_frase_localizada(tmp_path):
    ep = _ep_doc_en(["no", "water"])
    ep["cenas"][0]["beats"][0] = {"faz": "palavras", "frase": {"pt": "Não havia água", "en": "There was no water"}}
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []
    assert narrado.validar(narrado.ler(p), p, "en") == []
    b = narrado.resolver_beats(ep["cenas"][0], "en", _palavras(ep, "en"))[0]
    assert b["palavras"] == ["There", "was", "no", "water"]


def test_aviso_palavras_soltas():
    ep = _com_beat(_ep_doc(), {"faz": "palavras", "palavras": ["água"]})   # _ep_doc já traz 3 palavras soltas
    assert len(narrado.avisos_direcao(ep, "pt")) == 2
    ok = _com_beat(_ep_doc(), {"faz": "palavras", "frase": "Não havia água"})
    assert len(narrado.avisos_direcao(ok, "pt")) == 1                      # só a lista original


def test_cenas_doc_leva_atores_localizados():
    ep = _ep_acoes()
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, motion.carregar_tema("dark-historia"), _palavras(ep))
    assert d["atores"]["kendall"]["nome"] == "Capitão Kendall" and d["atores"]["casal"]["traje"] == ["medico", "menino"]
    assert any(b["faz"] == "acao" for b in d["cenas"][0]["beats"])


def test_frase_sem_em_com_artigo_repetido_e_contigua(tmp_path):
    ep = _ep_doc()
    ep["cenas"][0]["texto"]["pt"] = "O capitão viu o navio afundar. Ninguém falou."
    ep["cenas"][0]["beats"] = [{"faz": "palavras", "frase": "o navio afundar"}]
    ep["cenas"][0].pop("fundo", None)
    ep["cenas"][0]["fundo"] = {"tipo": "escuro"}
    ep.pop("mapa", None)
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []
    b = narrado.resolver_beats(ep["cenas"][0], "pt", _palavras(ep))[0]
    assert b["ts"] == [1.5, 2.0, 2.5]                      # tokens 3, 4, 5 (o, navio, afundar), não o "O" inicial


def test_anda_sem_de_usa_esq_como_padrao(tmp_path):
    ep = _ep_acoes()
    ep["cenas"][0]["beats"][-1].update(modelo="anda", para="esq")
    del ep["cenas"][0]["beats"][-1]["alvo"]
    p = _proj(tmp_path, ep)
    assert any("de e para iguais" in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


@pytest.mark.parametrize("modelo, dur, trecho", [("sobe_a_bordo", 1.5, "dur mínima"), ("anda", 1.0, "dur mínima")])
def test_acao_dur_minima_por_modelo(tmp_path, modelo, dur, trecho):
    ep = _ep_acoes()
    b = ep["cenas"][0]["beats"][-1]
    b.update(modelo=modelo, dur=dur, para="dir")
    b.pop("alvo")
    p = _proj(tmp_path, ep)
    assert any(trecho in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_acoes_sobrepostas_no_mesmo_lado_geram_aviso():
    beats = [{"faz": "acao", "modelo": "olha", "s": 1.0}, {"faz": "acao", "modelo": "fala", "s": 2.5, "lado": "dir"},
             {"faz": "acao", "modelo": "le", "s": 2.6, "lado": "esq"}]
    av = narrado.sobrepostas("c01", beats)
    assert len(av) == 1 and "c01" in av[0] and "olha" in av[0] and "fala" in av[0]
    assert narrado.sobrepostas("c01", [beats[0], {**beats[1], "s": 5.0}]) == []


def test_cenas_motion_doc_aspecto_padrao_e_vertical_com_tela_final_curta():
    tema = motion.carregar_tema("dark-historia")
    ep = _ep_doc()
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, _palavras(ep))
    assert d["aspecto"] == "16:9" and d["cenas"][-1]["dur"] == round(0.3 + narrado.TELAFINAL_DUR, 3)
    ep["aspecto"], ep["tela_final_dur"] = "9:16", 3.0
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, _palavras(ep))
    assert d["aspecto"] == "9:16" and d["cenas"][-1]["dur"] == round(0.3 + 3.0, 3)


@pytest.mark.parametrize("mut, trecho", [
    (lambda e: e.__setitem__("aspecto", "4:3"), "aspecto inválido"),
    (lambda e: e.__setitem__("tela_final_dur", 0.2), "tela_final_dur inválido"),
    (lambda e: e.__setitem__("tela_final_dur", 99), "tela_final_dur inválido"),
    (lambda e: e.__setitem__("tela_final_dur", "3"), "tela_final_dur inválido"),
])
def test_validar_aspecto_e_tela_final(tmp_path, mut, trecho):
    ep = _ep_doc()
    mut(ep)
    p = _proj(tmp_path, ep)
    assert any(trecho in e["motivo"] for e in narrado.validar(narrado.ler(p), p, "pt"))


def test_validar_vertical_ok(tmp_path):
    ep = _ep_doc()
    ep["aspecto"], ep["tela_final_dur"] = "9:16", 3.0
    p = _proj(tmp_path, ep)
    assert narrado.validar(narrado.ler(p), p, "pt") == []


def test_cenas_doc_vertical_usa_texto_de_tela_final_de_short():
    tema = motion.carregar_tema("dark-historia")
    ep = _ep_doc()
    ep["aspecto"], ep["tela_final_dur"] = "9:16", 3.0
    fim = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, _palavras(ep))["cenas"][-1]
    assert fim["textos"] == narrado.TEXTOS_FIM_SHORT["pt"]
    ep["aspecto"] = "16:9"
    fim = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, _palavras(ep))["cenas"][-1]
    assert fim["textos"] == narrado.TEXTOS_FIM["pt"]


def test_legenda_beat_agrupa_em_tres_e_encadeia_tempos():
    pal = [{"w": w, "s": s, "e": s + 0.3} for w, s in
           [("em", 0.0), ("junho", 0.4), ("de", 0.8), ("1629", 1.2), ("cerca", 1.8)]]
    b = narrado.legenda_beat(pal)
    assert b == {"faz": "legenda", "s": 0.0, "grupos": [
        {"t": "EM JUNHO DE", "s": 0.0, "f": 1.2}, {"t": "1629 CERCA", "s": 1.2, "f": 2.1}]}
    assert narrado.legenda_beat([]) is None


def test_cenas_doc_vertical_ganha_legenda_e_16x9_nao():
    tema = motion.carregar_tema("dark-historia")
    ep = _ep_doc()
    pal = _palavras(ep)
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, pal)
    assert not any(b["faz"] == "legenda" for c in d["cenas"] for b in c.get("beats", []))
    ep["aspecto"], ep["tela_final_dur"] = "9:16", 3.0
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, tema, pal)
    c01 = d["cenas"][0]
    assert [b["faz"] for b in c01["beats"]].count("legenda") == 1 and c01["beats"][-1]["faz"] == "legenda"


def test_legenda_beat_usa_palavras_do_texto_com_acento_e_cai_no_token_se_nao_bate():
    pal = [{"w": w, "s": s, "e": s + 0.3} for w, s in [("elas", 0.0), ("nao", 0.4), ("morreram", 0.8)]]
    b = narrado.legenda_beat(pal, "Elas não morreram.")
    assert b["grupos"][0]["t"] == "ELAS NÃO MORRERAM"
    b = narrado.legenda_beat(pal, "Elas não morreram de sede")        # contagem diferente: acentua pelo dicionário do texto
    assert b["grupos"][0]["t"] == "ELAS NÃO MORRERAM"
    assert narrado.legenda_beat(pal, "")["grupos"][0]["t"] == "ELAS NAO MORRERAM"      # sem texto: tokens crus


def test_ritmo_conta_o_fim_da_acao():
    beats = [{"faz": "acao", "modelo": "telegrama", "s": 0.3}]          # anima até 4.1 s
    assert narrado.ritmo("c01", beats, 8.0) == []
    assert narrado.ritmo("c01", [{"faz": "data", "s": 0.3}], 8.0) == ["c01: 0.3–8.0 s sem beat"]


# ---------- beats `detalhe` e `tema` (spec 2026-10-15)

def _ep_tema():
    """c01 (mapa, 9 s) e c02 (escuro): tokens de c01 em 0,5 s cada, como em _ep_doc."""
    ep = _ep_doc()
    ep["cenas"][0]["beats"] = [
        {"faz": "tema", "modelo": "rota_mapa", "de": "cena", "ate": "fim",
         "trajetos": [{"de": "cabo", "para": "abrolhos", "ate": 0.7, "rotulo": {"pt": "Mary Celeste"}}]},
        {"em": "chegaram", "faz": "detalhe", "modelo": "nuvem_chuva", "sobre": "navio", "dur": 2.5},
        {"em": "trezentas", "faz": "detalhe", "modelo": "regua", "texto": {"pt": "300"}, "sobre": "mapa", "ponto": "abrolhos"}]
    ep["cenas"][1]["texto"]["pt"] = "Ninguém viu a explosão de perto."
    ep["cenas"][1]["fundo"] = {"tipo": "escuro"}
    ep["cenas"][1]["beats"] = [{"em": "explosão", "faz": "detalhe", "modelo": "relampago", "lado": "dir"}]
    return ep


_N_ERROS = iter(range(10_000))


def _erros(tmp_path, ep, lang="pt"):
    p = _proj(tmp_path / f"e{next(_N_ERROS)}", ep)
    return [e["motivo"] for e in narrado.validar(narrado.ler(p), p, lang)]


def test_validar_tema_e_detalhe_ok(tmp_path):
    assert _erros(tmp_path, _ep_tema()) == []


def test_icones_do_python_sao_os_49_do_spec():
    assert len(narrado.ICONES) == 49 and len(set(narrado.ICONES)) == 49
    for nome in ("nuvem_chuva", "relampago", "ondas", "vento", "caveira", "carimbo", "calendario", "regua", "lupa", "balanca",
                 "martelo", "telegrama", "bandeira", "bussola", "ampulheta", "interrogacao", "moeda", "barril", "mala",
                 "jornal", "relogio",
                 "carta", "loja", "porta", "lua", "notas", "trompete", "distintivo", "vela",      # noir (spec 2026-10-18)
                 "chamine", "vaca", "cao", "corda", "telha", "sino", "aviao"):                    # sítio (spec 2026-11-16)
        assert nome in narrado.ICONES


@pytest.mark.parametrize("mut, trecho", [
    (lambda b: b.update(modelo="tsunami"), "ícone desconhecido: 'tsunami'"),
    (lambda b: b.update(em="baleia"), "palavra 'baleia' não está no texto"),
    (lambda b: b.update(dur=5), "dur precisa estar entre 1,5 e 3 s"),
    (lambda b: b.update(dur=1), "dur precisa estar entre 1,5 e 3 s"),
    (lambda b: b.update(sobre="ceu"), "sobre inválido"),
    (lambda b: b.update(lado="cima"), "lado inválido"),
    (lambda b: b.update(escala=3), "escala precisa estar entre 0,6 e 1,6"),
    (lambda b: b.update(texto={"pt": "x" * 25}), "texto do detalhe"),
    (lambda b: b.update(sobre="mapa"), "sobre mapa precisa de ponto"),
    (lambda b: b.update(sobre="mapa", ponto="ilha"), "ponto 'ilha' não existe no mapa"),
    (lambda b: b.update(alvo=9), "alvo precisa ser índice"),
])
def test_validar_detalhe_erros(tmp_path, mut, trecho):
    ep = _ep_tema()
    mut(ep["cenas"][0]["beats"][1])
    assert any(trecho in m for m in _erros(tmp_path, ep)), _erros(tmp_path, ep)


def test_validar_detalhe_sobre_mapa_exige_fundo_mapa(tmp_path):
    ep = _ep_tema()
    ep["cenas"][0]["fundo"] = {"tipo": "escuro"}
    erros = _erros(tmp_path, ep)
    assert any("sobre mapa só em cena com fundo mapa" in m for m in erros)
    assert any("rota_mapa só em cena com fundo mapa" in m for m in erros)


def test_validar_detalhe_sobre_navio_exige_tema_na_cena(tmp_path):
    ep = _ep_tema()
    ep["cenas"][1]["beats"][0].update(sobre="navio")
    assert any("sobre navio exige um tema" in m for m in _erros(tmp_path, ep))
    ep["cenas"][0]["beats"][0]["ate"] = "c02"                   # o tema atravessa c02: agora há navio lá
    assert not any("sobre navio" in m for m in _erros(tmp_path, ep))


@pytest.mark.parametrize("mut, trecho", [
    (lambda b: b.update(modelo="furacao"), "modelo de tema desconhecido: 'furacao'"),
    (lambda b: b.update(modelo="tribunal", var="x"), "var 'x' inválida para tribunal"),
    (lambda b: b.update(lado="topo"), "lado inválido"),
    (lambda b: b.update(de="baleia"), "de: palavra 'baleia'"),
    (lambda b: b.update(ate="baleia"), "ate: palavra 'baleia'"),
    (lambda b: b.update(de="chegaram", ate="junho"), "ate: palavra 'junho'"),            # antes do `de`
    (lambda b: b.update(ate="c09"), "ate: cena 'c09' não existe"),
    (lambda b: b.update(ate="c01"), "ate: c01 precisa ser uma cena posterior"),
    (lambda b: b.update(trajetos=[{"de": "cabo", "para": "ilha"}]), "trajeto: ponto 'ilha'"),
    (lambda b: b.update(trajetos=[{"de": "cabo", "para": "abrolhos", "ate": 2}]), "trajeto.ate"),
    (lambda b: b.pop("trajetos"), "rota_mapa precisa de trajetos"),
    (lambda b: b.update(modelo="linha_tempo", trajetos=None), "linha_tempo precisa de marcos"),
    (lambda b: b.update(modelo="linha_tempo", marcos=[{"data": "1872"}]), "marcos precisa ser lista de 2 a 6"),
    (lambda b: b.update(modelo="barris_contador", valor=0), "valor dos barris"),
    (lambda b: b.update(modelo="barris_contador", valor=9, destaque=20), "destaque precisa ser inteiro"),
    (lambda b: b.update(modelo="seguro", valor="x" * 30), "valor do seguro"),
    (lambda b: b.update(modelo="seguro", valor="US$ 1", fatias=1), "fatias precisa ser inteiro entre 2 e 12"),
    (lambda b: b.update(modelo="tribunal", rotulos=["a", "b", "c", "d"]), "rotulos precisa ser lista de até 3"),
    # noir (spec 2026-10-18)
    (lambda b: b.update(modelo="relogio_meia_noite", var="meia"), "var 'meia' inválida para relogio_meia_noite (quinze)"),
    (lambda b: b.update(modelo="bairro_noite", var="x"), "var 'x' inválida para bairro_noite (calmo|vigia)"),
    (lambda b: b.update(modelo="carta_aberta", var="x"), "var 'x' inválida para carta_aberta (sem variantes)"),
    (lambda b: b.update(modelo="carta_aberta", cabecalho="x" * 25), "cabecalho do tema com 1 a 24 caracteres"),
    (lambda b: b.update(modelo="carta_aberta", cabecalho=""), "cabecalho do tema com 1 a 24 caracteres"),
    (lambda b: b.update(modelo="carta_aberta", linhas=2), "linhas precisa ser inteiro entre 3 e 10"),
    (lambda b: b.update(modelo="carta_aberta", linhas=11), "linhas precisa ser inteiro entre 3 e 10"),
    (lambda b: b.update(modelo="carta_aberta", linhas="6"), "linhas precisa ser inteiro entre 3 e 10"),
    (lambda b: b.update(modelo="carta_aberta", linhas=True), "linhas precisa ser inteiro entre 3 e 10"),
    (lambda b: b.update(modelo="relogio_meia_noite", rotulo="x" * 25), "rotulo do tema com 1 a 24 caracteres"),
    (lambda b: b.update(modelo="linha_tempo", marcos=[{"data": "1"}, {"data": "2"}], marcador="barco"), "marcador inválido: 'barco' (navio|ponto|lua)"),
    (lambda b: b.update(modelo="tribunal", marcador="lua"), "marcador só vale em linha_tempo"),
    (lambda b: b.update(modelo="tribunal", cabecalho="x"), "cabecalho só vale em carta_aberta"),
    (lambda b: b.update(modelo="carta_aberta", rotulo="x"), "rotulo só vale em relogio_meia_noite"),
])
def test_validar_tema_erros(tmp_path, mut, trecho):
    ep = _ep_tema()
    mut(ep["cenas"][0]["beats"][0])
    assert any(trecho in m for m in _erros(tmp_path, ep)), _erros(tmp_path, ep)


def test_validar_tema_alias_e_variantes(tmp_path):
    ep = _ep_tema()
    ep["cenas"][0]["beats"][0]["modelo"] = "tempestade_rota"
    assert _erros(tmp_path, ep) == []
    ep = _ep_tema()
    ep["cenas"][1]["beats"].append({"faz": "tema", "modelo": "corte_brigue", "var": "agua", "lado": "esq"})
    assert _erros(tmp_path, ep) == []


@pytest.mark.parametrize("beat", [
    {"modelo": "tribunal"},                                                         # padrão (sem var) segue válido
    {"modelo": "tribunal", "var": "justica", "rotulos": ["esquerda", "direita"]},
    {"modelo": "carta_aberta"},
    {"modelo": "carta_aberta", "cabecalho": {"pt": "Inferno"}, "linhas": 3},
    {"modelo": "carta_aberta", "cabecalho": "x" * 24, "linhas": 10},
    {"modelo": "relogio_meia_noite", "var": "quinze", "rotulo": "00:15"},
    {"modelo": "relogio_meia_noite"},
    {"modelo": "bairro_noite"},
    {"modelo": "bairro_noite", "var": "calmo"},
    {"modelo": "bairro_noite", "var": "vigia"},
    {"modelo": "noite_jazz"},
    {"modelo": "linha_tempo", "marcos": [{"data": "1918", "t": "a"}, {"data": "1919", "t": "b"}]},
    {"modelo": "linha_tempo", "marcador": "navio", "marcos": [{"data": "1918"}, {"data": "1919"}]},
    {"modelo": "linha_tempo", "marcador": "ponto", "marcos": [{"data": "1918"}, {"data": "1919"}]},
    {"modelo": "linha_tempo", "marcador": "lua", "marcos": [{"data": "1918"}, {"data": "1919"}]},
])
def test_validar_temas_noir_e_variantes_ok(tmp_path, beat):
    ep = _ep_tema()
    ep["cenas"][1]["beats"].append({"faz": "tema", "lado": "esq", **beat})
    assert _erros(tmp_path, ep) == []


def test_validar_tema_de_e_ate_por_palavra(tmp_path):
    ep = _ep_tema()
    ep["cenas"][0]["beats"][0].update(de="junho", ate="chegaram")
    assert _erros(tmp_path, ep) == []


def test_resolver_tema_de_cena_de_palavra_e_ate_palavra():
    ep = _ep_tema()
    c = ep["cenas"][0]
    b = narrado.resolver_beats(c, "pt", _palavras(ep))
    assert b[0]["s"] == narrado.TEMA_ENTRA and "fim" not in b[0] and b[0]["tid"] == "c01-t0"
    assert b[1]["s"] == 4.0 and b[2]["s"] == 3.0            # "chegaram" = token 8, "trezentas" = 6
    c["beats"][0].update(de="junho", ate="chegaram")
    b = narrado.resolver_beats(c, "pt", _palavras(ep))
    assert b[0]["s"] == 0.5 and b[0]["fim"] == 4.4          # fim = fim da palavra "chegaram" (token 8: 4.0 + 0.4)


def test_tema_sem_de_nao_desloca_o_inicio_dos_beats_sem_em():
    ep = _ep_doc()
    ep["cenas"][0]["beats"] = [{"faz": "tema", "modelo": "tribunal"}, {"faz": "data", "t": {"pt": "x"}}]
    b = narrado.resolver_beats(ep["cenas"][0], "pt", _palavras(ep))
    assert b[1]["s"] == 0.0                                  # 1º beat com início implícito: início da fala


def test_expandir_temas_atravessa_cenas():
    ep = _ep_tema()
    ep["cenas"][0]["beats"][0]["ate"] = "c02"
    pal = _palavras(ep)
    res = {c["id"]: narrado.resolver_beats(c, "pt", pal) if c.get("beats") else [] for c in ep["cenas"]}
    assert narrado.expandir_temas(ep, "pt", res, {"c01": 9.0, "c02": 3.0}) == []     # 8,9 + 3,4 s
    assert res["c01"][0]["segue"] is True
    cont = [b for b in res["c02"] if b["faz"] == "tema"]
    assert len(cont) == 1 and cont[0]["continua"] == "c01-t0" and cont[0]["s"] == 0.0 and cont[0]["segue"] is False
    assert cont[0]["trajetos"] == res["c01"][0]["trajetos"] and "fim" not in cont[0]


def test_expandir_temas_duracao_fora_de_6_a_25_s():
    ep = _ep_tema()
    pal = _palavras(ep)
    res = {c["id"]: narrado.resolver_beats(c, "pt", pal) if c.get("beats") else [] for c in ep["cenas"]}
    assert narrado.expandir_temas(ep, "pt", res, {"c01": 4.0, "c02": 3.0})[0].startswith("c01: tema rota_mapa dura 3.9 s")
    assert "precisa de 6 a 25 s" in narrado.expandir_temas(ep, "pt", res, {"c01": 40.0, "c02": 3.0})[0]
    assert narrado.expandir_temas(ep, "pt", res, {"c01": 9.0, "c02": 3.0}) == []


def test_cenas_motion_emite_tema_com_continuacao_sem_de_e_ate():
    ep = _ep_tema()
    ep["cenas"][0]["beats"][0]["ate"] = "c02"
    d = narrado.cenas_motion(ep, "pt", {"c01": 9.0, "c02": 3.0}, motion.carregar_tema("dark-historia"), _palavras(ep))
    assert [c["id"] for c in d["cenas"]][:3] == ["c01", "c900", "c02"]
    t1 = next(b for b in d["cenas"][0]["beats"] if b["faz"] == "tema")
    t2 = next(b for b in d["cenas"][2]["beats"] if b["faz"] == "tema")
    assert "de" not in t1 and "ate" not in t1 and t1["segue"] is True and t1["tid"] == "c01-t0" and t1["s"] == 0.5
    assert t2["continua"] == "c01-t0" and t2["modelo"] == "rota_mapa" and t2["segue"] is False


def test_ritmo_detalhe_e_tema_contam_como_cobertura():
    assert narrado.ritmo("c01", [], 12.0, 4.0) == ["c01: 0.0–12.0 s sem beat"]
    det = lambda s: {"faz": "detalhe", "modelo": "lupa", "s": s}
    assert narrado.ritmo("c01", [det(0.5), det(4.0), det(8.0)], 11.0, 4.0) == []
    assert narrado.ritmo("c01", [det(0.5), det(9.0)], 11.0, 4.0) == ["c01: 3.0–9.0 s sem beat"]
    assert narrado.ritmo("c01", [det(0.5), det(9.0)], 11.0) == []                   # limite antigo de 6 s


def test_ritmo_tema_cobre_so_o_movimento_proprio():
    tema = {"faz": "tema", "modelo": "tribunal", "s": 0.5}
    assert narrado.ritmo("c01", [tema], 12.0, 4.0) == ["c01: 6.5–12.0 s sem beat"]
    cont = {"faz": "tema", "modelo": "tribunal", "continua": "c00-t0", "s": 0.0}
    assert narrado.ritmo("c02", [cont], 5.0, 4.0) == ["c02: 0.0–5.0 s sem beat"]     # continuação não cobre de novo


def test_usa_tema_escolhe_o_limite():
    assert narrado.usa_tema(_ep_tema()) and not narrado.usa_tema(_ep_doc()) and not narrado.usa_tema({"cenas": []})


def test_sobrepostas_detalhe_e_tema_no_mesmo_lado():
    tema = {"faz": "tema", "modelo": "tribunal", "s": 0.5, "lado": "dir"}
    d1 = {"faz": "detalhe", "modelo": "lupa", "s": 2.0, "lado": "dir"}
    d2 = {"faz": "detalhe", "modelo": "lupa", "s": 2.0}                        # padrão esq: não conflita
    d3 = {"faz": "detalhe", "modelo": "moeda", "s": 3.0, "sobre": "navio"}      # sobre navio não ocupa lado
    av = narrado.sobrepostas("c01", [tema, d1, d2, d3])
    assert len(av) == 1 and "tema tribunal" in av[0] and "detalhe lupa" in av[0]
    acao = {"faz": "acao", "modelo": "olha", "s": 1.0, "lado": "esq"}
    assert len(narrado.sobrepostas("c01", [{**tema, "lado": "cheio"}, acao])) == 1


@ffmpeg
def test_render_tema_confere_duracao_e_usa_ritmo_de_4_s(tmp_path, root, mp3, monkeypatch):
    p = _proj(tmp_path, _ep_tema())
    narrado.tts(p, "pt", "voz1", root=root, _fetch=_fetch(mp3, []))
    _alinhado(p)
    monkeypatch.setattr(motion, "render", _fake_render)
    with pytest.raises(ValueError, match="tema: c01: tema rota_mapa dura"):
        narrado.render(p, "pt", rascunho=True)                        # fala de ~2 s: menos de 6 s de tema
    st = narrado.estado(p, "pt")
    st["c01"]["dur"], st["c02"]["dur"] = 9.0, 3.0
    (p / "pt" / "narracao.json").write_text(json.dumps(st), encoding="utf-8")
    r = narrado.render(p, "pt", rascunho=True)
    assert r["ok"] and not any("sem beat" in a for a in r["avisos"]), r["avisos"]
    ep = narrado.ler(p)
    ep["cenas"][0]["beats"] = ep["cenas"][0]["beats"][:1]            # só o tema: 6,5–9 s fica parado (> ... 2,5 s) 
    ep["cenas"][0]["beats"][0].update(de="junho", ate="fim")
    (p / "episodio.json").write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
    st["c01"]["dur"] = 14.0
    (p / "pt" / "narracao.json").write_text(json.dumps(st), encoding="utf-8")
    pal = _palavras(ep)
    for cid in pal:
        pal[cid]["hash"] = st[cid]["hash"]
    (p / "pt" / "palavras.json").write_text(json.dumps(pal), encoding="utf-8")
    with pytest.raises(ValueError, match="ritmo: c01: 6.5–14.0 s sem beat"):
        narrado.render(p, "pt", trilha=None)                          # final: recusa trecho > 4 s


def test_temas_de_neve_validam_rotulos_e_variantes(tmp_path):
    ep = _ep_tema()
    beats = ep["cenas"][0]["beats"]
    t = next(b for b in beats if b["faz"] == "tema")
    for modelo, extra in (("encosta_noite", {"var": "vazia"}), ("trilha_busca", {"rotulos": ["barraca", "cedro", "ravina"]}),
                          ("placa_neve", {"var": "corte", "rotulos": ["28°"]}), ("bolas_fogo", {})):
        for k in ("var", "rotulos", "marcos", "trajetos", "marcador", "valor"):
            t.pop(k, None)
        t.update({"modelo": modelo, **extra})
        assert _erros(tmp_path, ep) == [], modelo
    t.update({"modelo": "placa_neve", "var": "avalanche"})
    assert any("var" in e or "variante" in e for e in _erros(tmp_path, ep))
