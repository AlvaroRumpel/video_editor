"""Quadro do kit montado: python ui/kitframe.py <proj> <t> <dst.png> [--lang pt]
Roda motion.montar, abre motion/index.html, vai ao instante t (s) e salva o PNG."""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import motion  # noqa: E402


# Fora do HyperFrames nada posiciona os <video>: cada um vai a t - data-start e espera o seeked
# (com teto de 5 s: arquivo quebrado não trava o quadro).
SEEK_JS = """async t => {
  const vs = [...document.querySelectorAll('video.clip')].filter(v => {
    const i = parseFloat(v.dataset.start), d = parseFloat(v.dataset.duration);
    return t >= i && t < i + d;
  });
  await Promise.all(vs.map(v => new Promise(ok => {
    const fim = setTimeout(ok, 5000);
    v.addEventListener('seeked', () => { clearTimeout(fim); ok(); }, { once: true });
    v.currentTime = t - parseFloat(v.dataset.start);
  })));
}"""


def quadros(proj: Path, itens: list, lang: str | None = None) -> list:
    """itens = [(t, dst)] (ou f(resultado do montar) -> itens). Monta uma vez e abre o navegador uma vez;
    viewport do aspecto do tempos.json."""
    r = motion.montar(proj, lang)
    if not r["ok"]:
        raise RuntimeError(json.dumps(r["erros"], ensure_ascii=False))
    if callable(itens):
        itens = itens(r)
    asp = json.loads((Path(r["index"]).parent / "tempos.json").read_text(encoding="utf-8")).get("aspecto", "9:16")
    a = motion.ASPECTOS[asp]
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        try:
            pg = b.new_page(viewport={"width": a["w"], "height": a["h"]})
            pg.goto(Path(r["index"]).resolve().as_uri())
            pg.wait_for_function("window.__kit !== undefined", timeout=20000)
            pg.evaluate("document.fonts.ready.then(() => true)")
            for t, dst in itens:
                pg.evaluate("t => __kit.ir(t)", t)
                pg.evaluate(SEEK_JS, t)
                pg.screenshot(path=str(dst))
        finally:
            b.close()
    return [Path(d) for _, d in itens]


def quadro(proj: Path, t: float, dst: Path, lang: str | None = None) -> Path:
    return quadros(proj, [(t, dst)], lang)[0]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("proj"); ap.add_argument("t", type=float); ap.add_argument("dst"); ap.add_argument("--lang")
    ns = ap.parse_args()
    print(quadro(Path(ns.proj), ns.t, Path(ns.dst), ns.lang))
