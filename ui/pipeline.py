"""Leitura dos artefatos do pipeline video-use. Sem dependência de FastAPI."""
import json
import os
import re
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SKIP_DIRS = {"video-use", "ui", "bruto", "Export", "assets", "docs",
             "Formatos", ".git"}


def read_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default


def atomic_write_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1),
                   encoding="utf-8")
    for n in range(20):   # Windows: replace falha com PermissionError enquanto outro processo lê o destino
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            if n == 19:
                raise
            time.sleep(0.05)


def find_projects(root: Path) -> list[dict]:
    # started = tem edl.json OU já produziu preview/final (ads/motion não
    # usa EDL). Sem nada disso mas com ui/ = "não iniciado". transcripts/
    # NÃO conta sozinho: em shorts é compartilhado/agregado.
    # Profundidade 4 cobre edit/shorts/<brand>/<projeto>.
    found = {}  # rel -> started(bool)
    for depth in ("*", "*/*", "*/*/*", "*/*/*/*"):
        for d in sorted(root.glob(depth)):
            if not d.is_dir():
                continue
            rel = d.relative_to(root).as_posix()
            if rel.split("/")[0] in SKIP_DIRS:
                continue
            if (d / "edl.json").exists() or (d / "preview.mp4").exists() \
                    or (d / "final.mp4").exists():
                found[rel] = True
            elif rel not in found and (d / "ui").is_dir():
                found[rel] = False
    out = []
    for rel in sorted(found):
        proj = root / rel
        parts = rel.split("/")
        name = "/".join(parts[-2:]) if len(parts) >= 3 else proj.name
        out.append({
            "id": rel,
            "name": name,
            "has_preview": (proj / "preview.mp4").exists(),
            "has_final": (proj / "final.mp4").exists(),
            "started": found[rel],
        })
    return out


def project_dir(root: Path, pid: str) -> Path:
    p = (root / pid).resolve()
    if root.resolve() not in p.parents:
        raise ValueError(f"id inválido: {pid}")
    return p


def phrases_from_transcript(tr: dict, gap: float = 0.5) -> list[dict]:
    words = [w for w in tr.get("words", []) if w.get("type") == "word"]
    phrases, cur = [], []
    for w in words:
        if cur and w["start"] - cur[-1]["end"] >= gap:
            phrases.append(cur)
            cur = []
        cur.append(w)
    if cur:
        phrases.append(cur)
    return [{"start": ph[0]["start"], "end": ph[-1]["end"],
             "text": " ".join(w["text"].strip() for w in ph)} for ph in phrases]


_SRT_TIME = re.compile(
    r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)")


def parse_srt(text: str) -> list[dict]:
    subs = []
    for block in re.split(r"\n\s*\n", text.strip()):
        lines = block.strip().splitlines()
        for i, line in enumerate(lines):
            m = _SRT_TIME.search(line)
            if m:
                g = [int(x) for x in m.groups()]
                subs.append({
                    "start": g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000,
                    "end": g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000,
                    "text": "\n".join(lines[i + 1:]).strip(),
                })
                break
    return subs


def claude_online(proj: Path) -> bool:
    hb = proj / "ui" / "heartbeat"
    try:
        return time.time() - hb.stat().st_mtime < 10
    except OSError:
        return False


def _load_transcript(proj: Path, edl: dict) -> dict:
    tdir = proj / "transcripts"
    if not tdir.is_dir():
        return {}
    main = edl.get("sources", {}).get("MAIN", "")
    stem = Path(main).stem if main else ""
    cand = tdir / f"{stem}.json"
    files = [cand] if cand.exists() else sorted(tdir.glob("*.json"))
    return read_json(files[0], {}) if files else {}


def load_project(root: Path, pid: str) -> dict:
    proj = project_dir(root, pid)
    edl = read_json(proj / "edl.json", {"ranges": [], "sources": {},
                                       "overlays": []})
    tr = _load_transcript(proj, edl)
    srt_path = proj / "master.srt"
    srt = parse_srt(srt_path.read_text(encoding="utf-8")) \
        if srt_path.exists() else []
    ranges = edl.get("ranges", [])
    source_duration = max(
        [tr.get("audio_duration_secs", 0.0)] +
        [r["end"] for r in ranges] or [0.0])
    import budget  # import local: budget.py importa pipeline
    b = budget.ler_budget(root)
    return {
        "id": pid,
        "edl": edl,
        "zooms": read_json(proj / "zooms.json", []),
        "phrases": phrases_from_transcript(tr) if tr else [],
        "srt": srt,
        "state": read_json(proj / "ui" / "state.json", {}),
        "queue": read_json(proj / "ui" / "queue.json", []),
        "claude_online": claude_online(proj),
        "source_duration": source_duration,
        "has_preview": (proj / "preview.mp4").exists(),
        "has_final": (proj / "final.mp4").exists(),
        "has_edl": (proj / "edl.json").exists(),
        "custos": budget.gasto_projeto(proj),
        "teto_projeto": float(b["tetos_projeto"].get(pid, b["teto_projeto_usd"])),
    }
