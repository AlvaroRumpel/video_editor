"""Áudio: denoise, trilha com ducking, SFX por cues, geração ElevenLabs.
Sem FastAPI. ffmpeg por subprocess; HTTP por urllib (_fetch injetável)."""
import json
import os
import re
import subprocess
import tempfile
import sys
import urllib.error
import urllib.request
from pathlib import Path

import budget
import pipeline

FFMPEG = "ffmpeg"  # exige ffmpeg >= 7: mix_sfx usa -/filter_complex <arquivo>
FFPROBE = "ffprobe"
ROOT = pipeline.ROOT

# SFX sintetizados (lavfi): sem custo nem licença. Volume baixo: o mix aplica ganho_db de cada cue.
SONS = {
    "whoosh": "anoisesrc=d=0.6:c=pink:a=0.6,highpass=f=300,lowpass=f=2800,afade=t=in:d=0.25,afade=t=out:st=0.3:d=0.3",
    "impacto": "sine=f=55:d=0.6,volume=1.6,afade=t=out:st=0.05:d=0.55",
    "ping": "sine=f=1320:d=0.8,volume=0.5,afade=t=out:st=0.02:d=0.78:curve=exp",
    "tique": "sine=f=2000:d=0.03,volume=0.5,afade=t=out:st=0.005:d=0.025",
    "maquina": "anoisesrc=d=0.04:c=white:a=0.8,highpass=f=2000,afade=t=out:st=0.005:d=0.035",
    "carimbo": "anoisesrc=d=0.25:c=brown:a=1,lowpass=f=400,volume=2,afade=t=out:st=0.02:d=0.23",
    "morse": "sine=f=820:d=1.2,volume=0.35,apulsator=mode=square:hz=6:amount=1,afade=t=out:st=1.0:d=0.2",
    "clarao": "anoisesrc=d=0.5:c=white:a=0.4,highpass=f=4000,afade=t=in:d=0.05,afade=t=out:st=0.1:d=0.4",
}
ALIASES = {"tick": "tique", "rise": "whoosh", "whoosh-reveal": "whoosh", "pop-dourado": "ping", "pop": "ping",
           "click-pill": "maquina", "sting-endcard": "impacto"}   # cues dos tipos antigos do kit


def sfx_kit(dst: Path) -> list[Path]:
    dst = Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    feitos = []
    for nome, grafo in SONS.items():
        p = dst / f"{nome}.wav"
        _ff(["-f", "lavfi", "-i", grafo, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(p)])
        feitos.append(p)
    for nome, origem in ALIASES.items():
        p = dst / f"{nome}.wav"
        p.write_bytes((dst / f"{origem}.wav").read_bytes())
        feitos.append(p)
    return feitos


def _ff(args: list[str]) -> str:
    r = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-y", *args],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(f"ffmpeg falhou ({r.returncode}): {r.stderr[-800:]}")
    return r.stderr


def duracao(path: Path) -> float:
    r = subprocess.run([FFPROBE, "-v", "error", "-show_entries", "format=duration",
                        "-of", "json", str(path)], capture_output=True, text=True, check=True)
    return float(json.loads(r.stdout)["format"]["duration"])


def rms_db(path: Path, inicio: float, fim: float, filtro: str = "", track: int = 0) -> float:
    """RMS geral (dB) da janela [inicio, fim) da faixa de áudio `track`. `filtro` entra antes do astats."""
    cadeia = (filtro + "," if filtro else "") + "astats=measure_perchannel=none:measure_overall=RMS_level"
    err = _ff(["-vn", "-ss", f"{inicio}", "-t", f"{fim - inicio}", "-i", str(path),
               "-map", f"0:a:{track}", "-af", cadeia, "-f", "null", "-"])
    m = re.search(r"RMS level dB:\s*(-?[\d.]+|-inf)", err)
    if not m:
        raise RuntimeError("astats sem RMS: " + err[-400:])
    return -120.0 if m.group(1) == "-inf" else float(m.group(1))


def medir_ruido(src: Path, track: int = 0) -> float:
    """RMS (dB) do primeiro trecho silencioso (< -40 dB por >= 0.4 s, nos 2 primeiros min); sem silêncio, 0-0.5 s."""
    err = _ff(["-vn", "-t", "120", "-i", str(src), "-map", f"0:a:{track}",
               "-af", "silencedetect=n=-40dB:d=0.4", "-f", "null", "-"])
    m = re.search(r"silence_start:\s*([\d.]+)", err)
    ini = float(m.group(1)) if m else 0.0
    return rms_db(src, ini, ini + 0.4 if m else 0.5, track=track)


def denoise(src: Path, dst: Path, forte: bool = False, track: int = 0) -> Path:
    if forte:
        modelo = ROOT / "assets" / "rnnoise" / "std.rnnn"
        if not modelo.exists():
            raise FileNotFoundError(f"modelo RNNoise ausente: {modelo}")
        # Escapar ':' e envolver em quotes para ffmpeg aceitar de qualquer cwd
        af = f"arnndn=m='{modelo.as_posix().replace(':', r'\:')}'"
    else:
        af = "afftdn=nf=-25:nt=w"
    dst.parent.mkdir(parents=True, exist_ok=True)
    _ff(["-i", str(src), "-map", f"0:a:{track}", "-af", af, "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(dst)])
    return dst


def _atomico(dst: Path, args: list[str]) -> Path:
    """Encoda em dst.tmp e troca por dst; falha não toca no dst existente."""
    tmp = dst.with_name(dst.stem + ".tmp" + dst.suffix)
    dst.parent.mkdir(parents=True, exist_ok=True)
    try:
        _ff([*args, str(tmp)])
        os.replace(tmp, dst)
    except BaseException:
        tmp.unlink(missing_ok=True)
        raise
    return dst


AAC = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]


def _ratio(duck_db: float) -> float:
    # ponytail: assume voz ~12 dB acima do threshold; ratio dá o duck pedido nesse caso.
    d = min(abs(duck_db), 11.0)
    return 12.0 / (12.0 - d)


def mix_trilha(video: Path, trilha: Path, dst: Path, nivel_db: float = -18.0,
               duck_db: float = -8.0, fade_s: float = 1.5, realces=(), realce_db: float = 8.0) -> Path:
    dur = duracao(video)
    fmt = "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo"
    realce = ""
    if realces:   # trilha sobe nos trechos sem fala (vinheta, tela final)
        expr = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b in realces)
        realce = f",volume=volume='if({expr},{10 ** (realce_db / 20):.4f},1)':eval=frame"
    graph = (
        f"[0:a]{fmt},asplit=2[voz][sc];"
        f"[1:a]aloop=loop=-1:size=2000000000,atrim=0:{dur:.3f},asetpts=PTS-STARTPTS,{fmt},"
        f"volume={nivel_db}dB{realce},afade=t=in:d={fade_s},afade=t=out:st={max(dur - fade_s, 0):.3f}:d={fade_s}[tr];"
        f"[tr][sc]sidechaincompress=threshold=0.05:ratio={_ratio(duck_db):.3f}:attack=200:release=800[duck];"
        f"[voz][duck]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1:LRA=11[out]"
    )
    return _atomico(dst, ["-i", str(video), "-i", str(trilha), "-filter_complex", graph,
                          "-map", "0:v", "-map", "[out]", "-c:v", "copy", *AAC, "-movflags", "+faststart"])


def _tem_audio(path: Path) -> bool:
    r = subprocess.run([FFPROBE, "-v", "error", "-select_streams", "a", "-show_entries",
                        "stream=index", "-of", "csv=p=0", str(path)], capture_output=True, text=True)
    return bool(r.stdout.strip())


def mix_sfx(video: Path, cues, sfx_dir: Path, dst: Path) -> Path:
    if isinstance(cues, (str, Path)):
        cues = json.loads(Path(cues).read_text(encoding="utf-8"))
    if not cues:
        raise ValueError("cues vazio")
    entradas = []
    for c in cues:
        if "t" not in c or "som" not in c:
            raise ValueError(f"cue sem chave 't' ou 'som': {c}")
        if float(c["t"]) < 0:
            raise ValueError(f"cue com t negativo: {c}")
        p = sfx_dir / f"{c['som']}.wav"
        if not p.exists():
            raise ValueError(f"SFX não encontrado: {c['som']} ({p})")
        entradas.append((p, float(c["t"]), float(c.get("ganho_db", 0))))
    dur = duracao(video)
    fmt = "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo"
    args = ["-i", str(video)]
    n_inputs = 1
    partes = []
    if _tem_audio(video):
        partes.append(f"[0:a]{fmt}[base]")
    else:
        args += ["-f", "lavfi", "-t", f"{dur:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
        n_inputs += 1
        partes.append(f"[1:a]{fmt}[base]")
    por_som: dict[Path, list[tuple[float, float]]] = {}
    for p, t, g in entradas:
        por_som.setdefault(p, []).append((t, g))
    rotulos = ["[base]"]
    i = 0
    for p, lista in por_som.items():
        args += ["-i", str(p)]
        k = len(lista)
        if k == 1:
            fontes = [f"[{n_inputs}:a]"]
        else:
            fontes = [f"[x{n_inputs}_{j}]" for j in range(k)]
            partes.append(f"[{n_inputs}:a]{fmt},asplit={k}{''.join(fontes)}")
        for src, (t, g) in zip(fontes, lista):
            ms = int(round(t * 1000))
            pre = "" if k > 1 else f"{fmt},"
            partes.append(f"{src}{pre}adelay={ms}|{ms},volume={g}dB[s{i}]")
            rotulos.append(f"[s{i}]")
            i += 1
        n_inputs += 1
    # ponytail: amix único (testado com 300 entradas); em lotes de 64 se o ffmpeg reclamar.
    partes.append("".join(rotulos) + f"amix=inputs={len(rotulos)}:duration=first:normalize=0[out]")
    fd, nome = tempfile.mkstemp(suffix=".txt")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(";".join(partes))
        return _atomico(dst, [*args, "-/filter_complex", nome, "-map", "0:v", "-map", "[out]",
                              "-c:v", "copy", *AAC, "-movflags", "+faststart"])
    finally:
        Path(nome).unlink(missing_ok=True)


ELEVEN_SFX_URL = "https://api.elevenlabs.io/v1/sound-generation"
ELEVEN_MUSIC_URL = "https://api.elevenlabs.io/v1/music"


def _fetch_elevenlabs(key: str, url: str, body: dict) -> bytes:
    req = urllib.request.Request(
        url, data=json.dumps(body).encode("utf-8"),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"ElevenLabs HTTP {e.code}: {e.read()[:300]!r}") from e
    except (urllib.error.URLError, TimeoutError) as e:
        raise RuntimeError(f"ElevenLabs inacessível: {e}") from e


def _gerar(root: Path, proj: Path, provedor: str, url: str, body: dict, dst: Path,
           prompt: str, aprovacao, _fetch) -> dict:
    budget._existe(proj)
    d = budget.autorizar(root, proj, provedor, 1, aprovacao=aprovacao)
    if d["status"] != "ok":
        return d
    key = budget._chave_elevenlabs()
    if not key:
        raise RuntimeError("ELEVENLABS_API_KEY ausente")
    dados = (_fetch or _fetch_elevenlabs)(key, url, body)
    # fetch ok = créditos já consumidos: registrar antes de converter
    bruto = dst.with_suffix(dst.suffix + ".bin")
    dst.parent.mkdir(parents=True, exist_ok=True)
    bruto.write_bytes(dados)       # bytes pagos nunca se perdem, mesmo se registrar falhar
    # se registrar falhar, o .bin pago fica no disco (não entra no try/finally abaixo)
    budget.registrar(proj, provedor, 1, aprovacao=aprovacao, nota=prompt[:80], root=root)
    try:
        _ff(["-i", str(bruto), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(dst)])
    except Exception:
        dst.unlink(missing_ok=True)
        raise
    finally:
        bruto.unlink(missing_ok=True)
    return {"status": "ok", "path": str(dst), "estimativa": d["estimativa"]}


def gerar_sfx(root: Path, proj: Path, prompt: str, dur_s: float, dst: Path,
              aprovacao=None, _fetch=None) -> dict:
    return _gerar(root, proj, "elevenlabs_sfx", ELEVEN_SFX_URL,
                  {"text": prompt, "duration_seconds": float(dur_s)}, dst, prompt, aprovacao, _fetch)


def gerar_musica(root: Path, proj: Path, prompt: str, dur_s: float, dst: Path,
                 aprovacao=None, _fetch=None) -> dict:
    return _gerar(root, proj, "elevenlabs_music", ELEVEN_MUSIC_URL,
                  {"prompt": prompt, "music_length_ms": int(round(dur_s * 1000))},
                  dst, prompt, aprovacao, _fetch)


EXIT = {"ok": 0, "precisa_aprovacao": 2, "bloqueado": 3}


def _cli(ns, root: Path):
    if ns.cmd == "medir-ruido":
        return {"ruido_db": medir_ruido(Path(ns.src), track=ns.track)}, 0
    if ns.cmd == "denoise":
        return {"path": str(denoise(Path(ns.src), Path(ns.dst), forte=ns.forte, track=ns.track))}, 0
    if ns.cmd == "mix-trilha":
        return {"path": str(mix_trilha(Path(ns.video), Path(ns.trilha), Path(ns.dst),
                                       nivel_db=ns.nivel, duck_db=ns.duck))}, 0
    if ns.cmd == "sfx-kit":
        return {"sons": [str(x) for x in sfx_kit(Path(ns.dst))]}, 0
    if ns.cmd == "mix-sfx":
        return {"path": str(mix_sfx(Path(ns.video), Path(ns.cues), Path(ns.sfx_dir), Path(ns.dst)))}, 0
    fn = gerar_sfx if ns.cmd == "gerar-sfx" else gerar_musica
    d = fn(root, Path(ns.proj), ns.prompt, ns.dur, Path(ns.dst), aprovacao=ns.aprovacao)
    return d, EXIT[d["status"]]


if __name__ == "__main__":
    import argparse
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="áudio do video_editor")
    ap.add_argument("--root", default=str(ROOT))
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("medir-ruido"); p.add_argument("src"); p.add_argument("--track", type=int, default=0)
    p = sub.add_parser("denoise"); p.add_argument("src"); p.add_argument("dst"); p.add_argument("--forte", action="store_true"); p.add_argument("--track", type=int, default=0)
    p = sub.add_parser("mix-trilha"); p.add_argument("video"); p.add_argument("trilha"); p.add_argument("dst")
    p.add_argument("--nivel", type=float, default=-18.0); p.add_argument("--duck", type=float, default=-8.0)
    p = sub.add_parser("mix-sfx"); p.add_argument("video"); p.add_argument("cues"); p.add_argument("sfx_dir"); p.add_argument("dst")
    p = sub.add_parser("sfx-kit"); p.add_argument("dst", nargs="?", default=str(ROOT / "motion" / "sfx"))
    for nome in ("gerar-sfx", "gerar-musica"):
        p = sub.add_parser(nome); p.add_argument("proj"); p.add_argument("prompt")
        p.add_argument("dur", type=float); p.add_argument("dst"); p.add_argument("--aprovacao", type=int)
    ns = ap.parse_args()
    try:
        out, code = _cli(ns, Path(ns.root))
    except KeyError as e:
        print(json.dumps({"erro": f"cue sem chave: {e}"}, ensure_ascii=False)); sys.exit(1)
    except (ValueError, FileNotFoundError, RuntimeError, OSError, subprocess.CalledProcessError) as e:
        print(json.dumps({"erro": str(e)}, ensure_ascii=False)); sys.exit(1)
    print(json.dumps(out, ensure_ascii=False)); sys.exit(code)
