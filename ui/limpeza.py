"""Disco do projeto: o que ocupa espaço, o que dá para regenerar, e mandar para a Lixeira.

Lógica pura (sem FastAPI). Regras levantadas das receitas (Formatos/) e dos scripts que geram
arquivos (video-use/helpers/render.py, edit/*.py, ui/motion.py, ui/falado.py, ui/folha.py, ui/audio.py).
Conservador: o que não bate em regra é `desconhecido` e nunca é apagável.
"""
import ctypes
import fnmatch
import json
import os
import sys
from pathlib import Path

import eventos
import pipeline

MANTER, INTER, VELHA, DESC = "manter", "intermediario", "versao_antiga", "desconhecido"
APAGAVEIS = {INTER, VELHA}
ABRIR = {"falado"}   # pastas listadas por dentro (conteúdo com classificação diferente)
NAO_SUGERIR = {"final.mp4"}   # apagável quando há cópia em Export/, mas nunca pré-marcado


def _marcador_motion(p, proj, root):
    return p.is_dir() and (p / ".motion").is_file()   # motion.py MARCADOR_DIR


def _tem_cenas(p, proj, root):
    return any(proj.glob("cenas*.json"))


def _bruto_existe(p, proj, root):
    """Fontes do edl.json no disco: dá para re-extrair do bruto."""
    srcs = pipeline.read_json(proj / "edl.json", {}).get("sources") or {}
    return bool(srcs) and all(isinstance(s, str) and (proj / s).is_file() for s in srcs.values())


def _tem_final(p, proj, root):
    return (proj / "final.mp4").is_file()


def _copia_em_export(p, proj, root):
    try:
        alvo = p.stat().st_size
    except OSError:
        return False
    for d, _, arqs in os.walk(root / "Export"):
        for a in arqs:
            if a.lower().endswith(".mp4"):
                try:
                    if os.stat(os.path.join(d, a)).st_size == alvo:
                        return True
                except OSError:
                    pass
    return False


def _narracao(p, proj, root):
    return p.is_dir() and ((p / "narracao.json").is_file() or (p / "audio").is_dir())   # narrado.py _dir(proj, lang)


def _overlays_soltos(p, proj, root):
    """overlays/ do folha.py só é lixo se nenhum overlay do edl.json apontar para lá."""
    ovs = pipeline.read_json(proj / "edl.json", {}).get("overlays") or []
    return not any("overlays/" in str(o.get("file", "")).replace("\\", "/") for o in ovs if isinstance(o, dict))


TEXTO = ("*.json", "*.md", "*.srt", "*.vtt", "*.py", "*.txt", "*.html", "*.css", "*.js", "*.sh", "*.ps1")

# (globs no caminho relativo em minúsculas, categoria, motivo, condição opcional). A 1ª que bate vence;
# condição falsa = cai para a próxima regra.
REGRAS = [
    # --- manter: fonte de verdade ou custou dinheiro/tempo humano
    (("ui",), MANTER, "fila, estado, eventos e custos do projeto (a UI lê daqui)", None),
    (("transcripts",), MANTER, "transcrição Scribe (paga); a receita manda nunca re-transcrever", None),
    (("fontes",), MANTER, "snapshots das fontes [F#] da pesquisa (registro do fato)", None),
    (("prints",), MANTER, "prints das matérias usados nas cenas; a página pode mudar ou sair do ar", None),
    (("thumbs", "thumbnail*"), MANTER, "thumbnails geradas e a escolhida", None),
    (("broll",), MANTER, "b-roll: candidatos de IA (pagos), licenças e créditos", None),
    (("dub",), MANTER, "dublagem: tradução aprovada e TTS pago", None),
    (("clips",), MANTER, "plano do Clip Factory (clips.json); os clipes renderizados ficam em Export/", None),
    (("cenas",), MANTER, "cenas custom em HTML (escritas à mão)", None),
    (("ref", "refs"), MANTER, "vídeo de referência e análise", None),
    (("trilha_gerada*",), MANTER, "trilha gerada por IA (paga)", None),
    (("[a-z][a-z]",), MANTER, "narração deste idioma (TTS pago)", _narracao),
    # --- intermediários: gerados por script, regeneráveis só com tempo de máquina
    (("clips_zoom", "clips_graded", "clips_preview", "clips_draft"), INTER,
     "segmentos extraídos do bruto, um por corte; refaz com extract.py/rezoom.py ou video-use render.py", _bruto_existe),
    (("clips_zoom", "clips_graded", "clips_preview", "clips_draft"), MANTER,
     "segmentos por corte; o bruto do edl.json não está no disco, então não se regeneram", None),
    (("base.mp4", "base_final.mp4", "base_preview.mp4", "base_draft.mp4"), INTER,
     "concat dos segmentos (render.py/rezoom.py; base_final = + end card do build_outro.py)", None),
    (("_scratch",), INTER, "temporários do composite (finish.py composite)", None),
    (("_concat.txt",), INTER, "lista de concat do render.py", None),
    (("motion", "motion.[a-z][a-z]"), INTER,
     "composição HyperFrames gerada (kit + cópias da câmera e mídia); refaz com python ui/motion.py montar", _marcador_motion),
    (("motion", "motion.[a-z][a-z]"), DESC, "pasta motion sem o marcador .motion: não foi gerada pelo motion.py", None),
    (("video.mp4", "video.[a-z][a-z].mp4"), INTER,
     "render mudo do kit; refaz com python ui/motion.py render (o final já tem o áudio)", _tem_cenas),
    (("video_rascunho*.mp4", "*_rascunho.mp4", "*_rascunho.[a-z][a-z].mp4"), VELHA,
     "rascunho (render --rascunho) superado pelo render final", None),
    (("final_v[0-9]*.mp4",), VELHA, "versão anterior do final", None),
    (("final_sem_trilha.mp4",), INTER,
     "final antes da trilha (longo §8.1); sem ele, trocar a trilha obriga a renderizar de novo", None),
    (("corte.mp4",), INTER,
     "corte da câmera sem legenda; refaz com video-use/helpers/render.py edl.json -o corte.mp4 --no-subtitles",
     _bruto_existe),
    (("corte.mp4",), MANTER, "corte da câmera; o bruto do edl.json não está no disco, então não se regenera", None),
    (("voz_limpa.wav",), INTER, "voz sem ruído; refaz com python ui/audio.py denoise do bruto (local)", _bruto_existe),
    (("com_sfx*.mp4",), INTER, "vídeo mudo + SFX; refaz com python ui/audio.py mix-sfx", None),
    (("outro.mp4",), INTER, "end card; refaz com build_outro.py / finish.py outro", None),
    (("falado/mascaras",), INTER, "recortes da pessoa (rembg local); refaz com python ui/falado.py mascaras", None),
    (("layouts",), INTER, "folha de aprovação dos layouts; refaz com python ui/falado.py folha", None),
    (("overlays",), INTER, "folha de aprovação dos overlays (quadros tirados do vídeo pelo folha.py)", _overlays_soltos),
    (("qc",), INTER, "folha de QC; refaz com python ui/motion.py folha", None),
    ((".*.hf.mp4",), INTER, "sobra de render do HyperFrames interrompido", None),
    # --- versões superadas
    (("amostra",), VELHA, "amostra/piloto renderizado antes do vídeo inteiro", None),
    (("preview.mp4",), VELHA, "preview superado pelo final.mp4", _tem_final),
    (("preview.mp4",), MANTER, "preview é o vídeo em revisão (nos ads, é a entrega)", None),
    (("final.mp4",), VELHA, "já entregue: há cópia do mesmo tamanho em Export/", _copia_em_export),
    (("final.mp4",), MANTER, "vídeo final; ainda sem cópia em Export/", None),
    # --- texto é pequeno e é a fonte de verdade (edl, cenas, roteiro, legenda, scripts, creditos.md)
    (TEXTO, MANTER, "texto do projeto (plano, roteiro, legenda, script): pequeno e é a fonte de verdade", None),
]


def classificar(proj: Path, root: Path, rel: str) -> tuple[str, str]:
    p = proj / rel
    nome = rel.lower()
    for globs, cat, motivo, cond in REGRAS:
        if any(fnmatch.fnmatchcase(nome, g) for g in globs) and (cond is None or cond(p, proj, root)):
            return cat, motivo
    return DESC, "não bate em nenhuma regra conhecida: não apagar sem olhar"


def entradas(proj: Path) -> list[str]:
    """Caminhos relativos (posix) listados: 1º nível, abrindo as pastas de ABRIR."""
    out = []
    for e in sorted(os.scandir(proj), key=lambda e: e.name):
        if e.name in ABRIR and e.is_dir(follow_symlinks=False):
            out += [f"{e.name}/{f.name}" for f in sorted(os.scandir(e.path), key=lambda f: f.name)]
        else:
            out.append(e.name)
    return out


def tamanho(p: Path) -> tuple[int, int]:
    """(bytes, arquivos), recursivo, sem seguir links."""
    try:
        if not p.is_dir() or p.is_symlink():
            return p.lstat().st_size, 1
    except OSError:
        return 0, 0
    total = n = 0
    pilha = [str(p)]
    while pilha:
        try:
            it = os.scandir(pilha.pop())
        except OSError:
            continue
        with it:
            for e in it:
                try:
                    if e.is_dir(follow_symlinks=False):
                        pilha.append(e.path)
                    else:
                        total += e.stat(follow_symlinks=False).st_size
                        n += 1
                except OSError:
                    pass
    return total, n


def entregue(proj: Path) -> bool:
    """Último evento da etapa `entrega` é `fim`."""
    evs = [e for e in eventos.ler(proj) if e.get("etapa") == "entrega"]
    return bool(evs) and evs[-1]["status"] == "fim"


def ocupado(proj: Path) -> str | None:
    """Motivo para não mexer no disco agora (render ou pedido em execução), ou None."""
    st = pipeline.read_json(proj / "ui" / "state.json", {})
    r = st.get("render") if isinstance(st, dict) else None
    if isinstance(r, dict) and r.get("fase") not in ("pronto", "falha"):
        pct = r.get("pct")
        if not isinstance(pct, (int, float)) or pct < 100:
            return "render em andamento"
    q = pipeline.read_json(proj / "ui" / "queue.json", [])
    if isinstance(q, list) and any(isinstance(e, dict) and e.get("status") == "executing" for e in q):
        return "o Claude está executando um pedido deste projeto"
    return None


def listar(proj: Path, root: Path) -> dict:
    ent = entregue(proj)
    itens = []
    for rel in entradas(proj):
        cat, motivo = classificar(proj, root, rel)
        b, n = tamanho(proj / rel)
        itens.append({"path": rel, "bytes": b, "arquivos": n, "categoria": cat, "motivo": motivo,
                      "sugerido": ent and cat in APAGAVEIS and rel not in NAO_SUGERIR})
    itens.sort(key=lambda i: i["bytes"], reverse=True)
    return {"total_bytes": sum(i["bytes"] for i in itens), "entregue": ent, "itens": itens}


def validar(proj: Path, root: Path, paths) -> list[str]:
    """Caminhos relativos normalizados, ou ValueError: a lista inteira é recusada se um item falhar."""
    if not isinstance(paths, list) or not paths or not all(isinstance(x, str) and x for x in paths):
        raise ValueError("paths deve ser lista de caminhos")
    base = proj.resolve()
    validos = set(entradas(proj))
    out = []
    for x in paths:
        alvo = (proj / x).resolve()
        if not alvo.is_relative_to(base) or alvo == base:
            raise ValueError(f"{x}: fora do projeto")
        if not alvo.exists():
            raise ValueError(f"{x}: não existe")
        rel = alvo.relative_to(base).as_posix()
        if rel not in validos:
            raise ValueError(f"{x}: não é um item da lista do disco")
        cat, _ = classificar(proj, root, rel)
        if cat not in APAGAVEIS:
            raise ValueError(f"{x}: categoria {cat} não pode ser apagada")
        if rel not in out:
            out.append(rel)
    return out


def apagar(proj: Path, rels: list[str]) -> dict:
    apagados, falhas, total = [], [], 0
    for rel in rels:
        b, _ = tamanho(proj / rel)
        try:
            para_lixeira((proj / rel).resolve())
        except Exception as e:  # noqa: BLE001 — falha de um item não derruba os outros
            falhas.append({"path": rel, "erro": str(e)})
            continue
        apagados.append(rel)
        total += b
    return {"apagados": apagados, "bytes": total, "falhas": falhas}


FO_DELETE = 3
FOF_SILENT, FOF_NOCONFIRMATION, FOF_ALLOWUNDO, FOF_NOERRORUI = 0x4, 0x10, 0x40, 0x400
FOF_WANTNUKEWARNING = 0x4000   # item grande demais para a Lixeira: pergunta em vez de apagar em definitivo


def para_lixeira(path: Path) -> None:
    """Manda para a Lixeira do Windows (recuperável). Nunca apaga em definitivo. Injetável nos testes."""
    if sys.platform != "win32":
        raise OSError("Lixeira só no Windows: nada foi apagado")
    from ctypes import wintypes

    class SHFILEOPSTRUCTW(ctypes.Structure):
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT),
                    ("pFrom", ctypes.c_void_p), ("pTo", ctypes.c_void_p),
                    ("fFlags", ctypes.c_ushort), ("fAnyOperationsAborted", wintypes.BOOL),
                    ("hNameMappings", ctypes.c_void_p), ("lpszProgressTitle", ctypes.c_void_p)]

    path = Path(os.path.abspath(path))
    buf = ctypes.create_unicode_buffer(str(path) + "\0")   # + o NUL do buffer = duplo NUL
    op = SHFILEOPSTRUCTW(wFunc=FO_DELETE, pFrom=ctypes.addressof(buf),
                         fFlags=FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT | FOF_NOERRORUI | FOF_WANTNUKEWARNING)
    rc = ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
    if rc != 0:
        raise OSError(f"SHFileOperation falhou (código {rc:#x})")
    if op.fAnyOperationsAborted:
        raise OSError("operação cancelada")
    if os.path.lexists(path):
        raise OSError("continua no disco depois de mandar para a Lixeira")
