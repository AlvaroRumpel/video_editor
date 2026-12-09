/* Modo falado (talking head): câmera que troca de layout (A–F) com morph, legenda palavra a palavra
   com palavra-chave em bloco azul, painel de conteúdo e beats sincronizados à fala.
   Carregado depois do kit.js quando o cenas.json traz "modo": "falado". As cenas seguem o relógio da
   fala (ini/fim), não a duração das animações. Tudo que depende do tempo é pintor (KIT.pintor).
   Camadas: fundo → painel → câmera → (C) palavra gigante → (C) máscara → legenda. */
(() => {
  "use strict";
  const MORPH = 0.35, PAINEL = 0.3, SAI = 0.25, BORDA_B = 12, DB = -18;
  const easeIO = gsap.parseEase("power2.inOut");
  const easeOut = gsap.parseEase("power3.out");
  const pula = gsap.parseEase("back.out(2.2)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const prog = (t, t0, d) => clamp((t - t0) / d, 0, 1);
  const lerp = (a, b, p) => a + (b - a) * p;
  const fmt = new Intl.NumberFormat("pt-BR");
  const el = (tag, cls, txt) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  const texto = (e) => { e.dataset.kTexto = ""; return e; };
  const px = (e, r) => Object.assign(e.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });

  const CSS = `
#f-painel{position:absolute;z-index:1;border:10px solid #2a4a8f;border-radius:60px;background:linear-gradient(160deg,#0f1a33,#0a1122);opacity:0}
#f-cam{position:absolute;z-index:2;overflow:hidden;background:#000}
#f-cam-v{position:absolute;left:0;top:0;max-width:none}
.f-z1{position:absolute;z-index:1}
.f-beat{position:absolute;z-index:1;display:flex;flex-direction:column;justify-content:center;gap:28px;opacity:0;
  font-family:var(--k-punch-familia);color:#F4F4F6}
.f-lbl{font:900 48px var(--k-punch-familia);letter-spacing:.1em;color:#7fb0ff;text-transform:uppercase}
.f-tit{font:900 104px/1.02 var(--k-punch-familia);letter-spacing:-.02em}
.f-carimbo{position:absolute;left:50%;top:62%;font:900 130px/1 var(--k-punch-familia);letter-spacing:.04em;padding:14px 40px;
  border:14px solid currentColor;border-radius:28px;white-space:nowrap;width:max-content;opacity:0;color:#ff4d5e;background:rgba(7,11,22,.55)}
.f-carimbo.v{color:#3ddc84}
.f-num{font:900 200px/1 var(--k-punch-familia);letter-spacing:-.03em;white-space:nowrap}
.f-num span{display:inline-block;border-radius:30px;padding:0 .12em}
.f-barra{display:flex;flex-direction:column;gap:10px}
.f-barra b{font:700 40px var(--k-punch-familia)}
.f-barra i{display:block;height:60px;border-radius:30px;background:#1f2b47;transform-origin:left}
.f-barra.d i{background:#4D8DFF}
.f-fluxo{display:flex;flex-wrap:wrap;align-items:center;gap:20px}
.f-cx{font:800 52px var(--k-punch-familia);padding:18px 30px;border:4px solid #4D8DFF;border-radius:24px}
.f-cx.d{background:#4D8DFF;padding:18px 30px}
.f-seta{font:900 56px var(--k-punch-familia);color:#4D8DFF}
.f-item{font:800 60px/1.1 var(--k-punch-familia);padding-left:44px;position:relative}
.f-item:before{content:"";position:absolute;left:0;top:.38em;width:22px;height:22px;border-radius:50%;background:#4D8DFF}
.f-chip{position:absolute;z-index:5;padding:22px 44px;border-radius:999px;background:#4D8DFF;color:#fff;white-space:nowrap;
  font:800 52px var(--k-punch-familia);opacity:0;box-shadow:0 12px 0 rgba(0,0,0,.35)}
.f-palavra{position:absolute;z-index:3;text-align:center;white-space:nowrap;font:900 300px/1 var(--k-punch-familia);
  letter-spacing:-.03em;color:#4D8DFF;text-transform:uppercase;opacity:0}
.f-img{position:relative;flex:1;min-height:0;overflow:hidden;border-radius:24px;display:flex;align-items:center;justify-content:center}
.f-img>div{position:relative;max-width:100%;max-height:100%}
.f-img img{display:block;max-width:100%;max-height:100%}
.f-grifo{position:absolute;background:rgba(77,141,255,.55);transform-origin:left;mix-blend-mode:multiply}
.f-cred{font:700 30px var(--k-punch-familia);color:#7fb0ff;text-transform:uppercase;letter-spacing:.08em}
.f-leg{position:absolute;z-index:5;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;column-gap:.25em;
  font-family:var(--k-punch-familia);font-weight:900;line-height:1.05;color:#fff;text-transform:uppercase;letter-spacing:-.01em;opacity:0}
.f-leg span{display:inline-block;-webkit-text-stroke:.09em #000;paint-order:stroke fill;text-shadow:0 .14em 0 #000;opacity:0}
.f-leg span.f-chave{background:#4D8DFF;border-radius:.3em;padding:0 .2em;-webkit-text-stroke:0;text-shadow:none}`;
  document.head.appendChild(el("style", null, CSS));

  let G = null;   // estado global: montado na primeira cena

  // ---------- geometria: em que cena/transição está o instante t
  function iniciar() {
    if (G) return G;
    const D = window.__KIT_DADOS, f = D.falado;
    const cenas = D.cenas, geo = (i) => f.geometria[cenas[i].layout];
    const ehC = (i) => cenas[i].layout === "C";
    const idx = (t) => { let i = 0; while (i < cenas.length - 1 && t >= cenas[i + 1].ini) i++; return i; };
    // [i, j, p]: entre a cena i e a j com progresso p (morph de 0,35 s centrado na fronteira; C é troca seca)
    const fase = (t) => {
      const i = idx(t);
      for (const k of [i - 1, i]) {
        if (k < 0 || k + 1 >= cenas.length) continue;
        const b = cenas[k + 1].ini;
        if (cenas[k].layout !== cenas[k + 1].layout && !ehC(k) && !ehC(k + 1) && Math.abs(t - b) < MORPH / 2)
          return [k, k + 1, easeIO((t - b + MORPH / 2) / MORPH)];
      }
      return [i, i, 0];
    };
    const mix = (a, b, p) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k] ?? 0, p); return o; };
    const box = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, raio: r.raio || 0, borda: r.raio ? BORDA_B : 0 });
    const caixa = (t) => { const [i, j, p] = fase(t); return mix(box(geo(i).camera), box(geo(j).camera), p); };

    const root = document.getElementById("root");
    const cam = document.getElementById("f-cam"), vid = document.getElementById("f-cam-v");
    const painel = el("div");
    painel.id = "f-painel";
    root.insertBefore(painel, root.firstChild);
    const [fw, fh] = f.fonte;
    // início da sequência de cenas seguidas com painel: a deriva conta dali (sem salto entre A→A, E→A...)
    const run = cenas.map((c) => c.ini);
    for (let k = 1; k < cenas.length; k++) if (geo(k).painel && geo(k - 1).painel) run[k] = run[k - 1];
    KIT.pintor((t) => {
      const [i, j, p] = fase(t), c = caixa(t), q = mix(cenas[i].camera_px, cenas[j].camera_px, p);
      px(cam, c);
      cam.style.opacity = cenas[idx(t)].sem_camera ? 0 : 1;   // trecho lido: só a matéria na tela
      cam.style.borderRadius = `${c.raio}px`;
      cam.style.boxShadow = c.borda ? `0 0 0 ${c.borda}px #4D8DFF` : "none";
      Object.assign(vid.style, { left: `${q.x}px`, top: `${q.y}px`, width: `${fw * q.escala}px`, height: `${fh * q.escala}px` });
      // painel: morph entre layouts com painel; entra/sai deslizando 24 px quando um dos lados não tem
      const a = geo(i).painel, b = geo(j).painel, k = idx(t), g = geo(k).painel;
      if (g) {
        px(painel, a && b ? mix(a, b, p) : g);
        let o = 1, y = 0;
        const ant = k > 0 && geo(k - 1).painel, prox = k + 1 < cenas.length ? geo(k + 1).painel : g;
        if (!ant && k > 0) { const e = easeOut(prog(t, cenas[k].ini, PAINEL)); o = e; y = 24 * (1 - e); }
        if (!prox) { const e = prog(t, cenas[k].fim - PAINEL, PAINEL); o *= 1 - e; y += 24 * e; }
        // painel parado > 2 s: deriva lenta 1 → 1,03 (no painel, não no texto: escala no texto quebra a checagem de largura)
        const dv = 1 + 0.03 * easeIO(prog(t, run[k] + 2, 4));
        Object.assign(painel.style, { opacity: o, transform: `translateY(${y}px) scale(${dv})` });
      } else painel.style.opacity = 0;
    });
    // máscara do C: mesmo enquadre da câmera da cena, acima da palavra gigante
    cenas.forEach((c, i) => {
      if (!c.mascara || c.layout !== "C") return;   // fora do C o recorte vazaria da caixa da câmera
      const m = document.getElementById(`f-m-${c.id}`), cb = geo(i).camera, q = c.camera_px;
      Object.assign(m.style, { position: "absolute", zIndex: 4, maxWidth: "none", left: `${cb.x + q.x}px`, top: `${cb.y + q.y}px`,
                               width: `${fw * q.escala}px`, height: `${fh * q.escala}px` });
    });
    // vídeos extras (máscara, beat de vídeo): fora do HyperFrames ninguém esconde o clipe fora do seu intervalo
    const clips = [...root.querySelectorAll(":scope > video.clip")];
    KIT.pintor((t) => {
      for (const v of clips) {
        const s = +v.dataset.start, d = +v.dataset.duration;
        v.style.visibility = t >= s && t < s + d ? "" : "hidden";
      }
    });
    cenas.forEach((c, k) => {
      if (k > 0 && c.layout !== cenas[k - 1].layout) KIT.cue(ehC(k) || ehC(k - 1) ? c.ini : c.ini - MORPH / 2, "whoosh", DB);
    });
    window.__falado = { caixa: (t) => { const c = caixa(t); return { x: c.x, y: c.y, w: c.w, h: c.h, raio: c.raio }; } };
    G = { safe: f.safe, geo: f.geometria, W: D.largura, H: D.altura };
    return G;
  }

  // área útil do painel: dentro da borda, da safe area e acima da câmera/legenda que estiverem embaixo
  function area(g, semCam) {
    const p = g.painel, [x0, y0, x1, y1] = G.safe;
    const L = Math.max(p.x + 70, x0), T = Math.max(p.y + 70, y0), R = Math.min(p.x + p.w - 70, x1);
    let B = Math.min(p.y + p.h - 70, y1);
    for (const o of semCam ? [g.legenda] : [g.camera, g.legenda]) if (o.x < R && o.x + o.w > L && o.y > T) B = Math.min(B, o.y - 40);
    return { x: L, y: T, w: R - L, h: B - T };
  }

  // grupo cabe na zona: fonte desce de 0,45·h até o piso (0,2·h); no piso, palavra que ainda estoura quebra
  // no meio. Mede com a fonte do kit já carregada (antes disso a métrica é de fallback: refaz no próximo quadro)
  function caber(div, ws, L) {
    const cabe = () => div.scrollWidth <= div.clientWidth + 1 && div.scrollHeight <= div.clientHeight + 1;
    for (const w of ws) w.s.style.transform = "none";   // o pop (scale) não entra na medida
    let fs = Math.round(L.h * 0.45);
    const piso = Math.round(L.h * 0.2);
    div.style.fontSize = `${fs}px`;
    for (const w of ws) { w.s.style.wordBreak = ""; w.s.style.maxWidth = ""; }
    while (!cabe() && fs > piso) div.style.fontSize = `${(fs = Math.max(piso, fs - 3))}px`;
    if (!cabe()) for (const w of ws) Object.assign(w.s.style, { wordBreak: "break-all", maxWidth: "100%" });
    return document.fonts.check(`900 ${fs}px ${getComputedStyle(div).fontFamily}`);
  }

  // ---------- legenda: grupo visível de t0 a t1, palavra entra no seu t, chave em bloco azul com pop
  function legenda(c, cena) {
    const L = G.geo[cena.layout].legenda;   // falado.GEOMETRIA garante a zona dentro da safe area
    for (const g of cena.legendas) {
      const div = texto(el("div", "f-leg"));
      px(div, L);
      const ws = g.pal.map((w) => {
        const s = el("span", w.chave ? "f-chave" : null, w.w);
        div.appendChild(s);
        return { s, t: w.t, chave: w.chave };
      });
      c.layer.appendChild(div);
      let medido = false;
      KIT.pintor((t) => {
        if (!medido) medido = caber(div, ws, L);
        div.style.opacity = t >= g.t0 && t < g.t1 ? 1 : 0;
        for (const w of ws) {
          const p = prog(t, w.t, 0.12);
          let tr = `translateY(${8 * (1 - easeOut(p))}px)`;
          if (w.chave) {
            const q = prog(t, w.t, 0.35);
            const s = q < 0.4 ? 1 + 0.25 * easeOut(q / 0.4) : 1 + 0.25 * (1 - easeIO((q - 0.4) / 0.6));
            tr += ` scale(${s}) rotate(${-3 * (1 - easeOut(q))}deg)`;
          }
          w.s.style.opacity = p;
          w.s.style.transform = tr;
        }
      });
    }
  }

  // ---------- beats: (ctx, b, caixa) -> monta o conteúdo; ctx.anim(fn) registra animação interna (t relativo ao beat)
  const rotulo = (b) => (b.label ? texto(el("div", "f-lbl", b.label)) : null);
  const BEATS = {
    titulo: (x, b, w) => {
      w.append(...[rotulo(b), texto(el("div", "f-tit", b.texto))].filter(Boolean));
      if (!b.carimbo) return;
      // carimbo MITO/VERDADE batendo em cima da afirmação; carimbo_s = segundos na cena (como s)
      const txt = String(b.carimbo), st = el("div", "f-carimbo" + (/^verdade/i.test(txt) ? " v" : ""), txt.toUpperCase());   // sem texto(): o medidor pegaria o scale/rotate da entrada
      w.appendChild(st);
      const dt = (b.carimbo_s ?? b.s) - b.s;
      x.anim((r) => {
        const p = prog(r, dt, 0.22);
        st.style.opacity = r >= dt ? 1 : 0;
        st.style.transform = `translate(-50%,-50%) rotate(-9deg) scale(${lerp(2.4, 1, easeOut(p))})`;
      });
    },
    numero: (x, b, w) => {
      const n = texto(el("div", "f-num")), s = el("span");
      n.appendChild(s);
      w.append(...[rotulo(b), n].filter(Boolean));
      const de = b.de || 0, pre = b.prefixo || "", suf = b.sufixo || "";
      x.anim((r) => {
        const p = easeOut(prog(r, 0.15, 0.9)), f = prog(r, 1.05, 0.35);
        s.textContent = `${pre}${fmt.format(Math.round(lerp(de, b.ate, p)))}${suf}`;
        s.style.background = f > 0 ? "#4D8DFF" : "transparent";
        s.style.transform = `scale(${1 + 0.12 * Math.sin(Math.PI * f)})`;
      });
    },
    barras: (x, b, w) => {
      const its = (b.itens || []).slice(0, 4), max = Math.max(...its.map((i) => i.valor), 1e-9);
      const r = rotulo(b);
      if (r) w.appendChild(r);
      its.forEach((it, k) => {
        const row = el("div", `f-barra${it.destaque ? " d" : ""}`), bar = el("i");
        row.append(texto(el("b", null, it.rotulo)), bar);
        bar.style.width = `${(100 * it.valor) / max}%`;
        w.appendChild(row);
        x.anim((r) => { bar.style.transform = `scaleX(${easeOut(prog(r, 0.2 + 0.3 * k, 0.6))})`; });
      });
    },
    fluxo: (x, b, w) => {
      const r = rotulo(b), fl = el("div", "f-fluxo");
      if (r) w.appendChild(r);
      w.appendChild(fl);
      (b.caixas || []).forEach((txt, k) => {
        const parte = [];
        if (k) parte.push(el("span", "f-seta", "→"));
        const cx = texto(el("span", `f-cx${txt === b.destaque || k === b.destaque ? " d" : ""}`));
        cx.appendChild(el("span", "k-txt", txt));   // a checagem de largura mede o .k-txt (a borda não conta)
        parte.push(cx);
        fl.append(...parte);
        x.anim((r) => { const p = easeOut(prog(r, 0.2 * k, 0.35)); for (const e of parte) Object.assign(e.style, { opacity: p, transform: `translateX(${-16 * (1 - p)}px)` }); });
      });
    },
    lista: (x, b, w) => {
      const r = rotulo(b);
      if (r) w.appendChild(r);
      (b.itens || []).forEach((txt, k) => {
        const it = texto(el("div", "f-item", txt));
        w.appendChild(it);
        x.anim((r) => { const p = easeOut(prog(r, 0.2 * k, 0.35)); Object.assign(it.style, { opacity: p, transform: `translateX(${-24 * (1 - p)}px)` }); });
      });
    },
    imagem: (x, b, w) => {
      const cx = el("div", "f-img"), mold = el("div"), img = el("img");
      img.src = b.arquivo;
      img.alt = "";
      mold.appendChild(img);
      cx.appendChild(mold);
      w.append(cx, texto(el("div", "f-cred", b.credito)));
      w.style.justifyContent = "flex-start";
      const [gx, gy, gw, gh] = b.grifo || [0.1, 0.4, 0.8, 0.12];   // frações da imagem
      const gr = el("i", "f-grifo");
      Object.assign(gr.style, { left: `${gx * 100}%`, top: `${gy * 100}%`, width: `${gw * 100}%`, height: `${gh * 100}%` });
      mold.appendChild(gr);
      if (b.rola && !b.grifo) gr.remove();
      if (b.rola) {   // matéria rolando: imagem na largura da caixa, sobe rola × (o que sobra embaixo) durante o beat
        cx.style.alignItems = "flex-start";
        for (const e of [mold, img]) Object.assign(e.style, { maxHeight: "none", width: "100%" });
        x.anim((r) => {
          const sobra = Math.max(0, mold.offsetHeight - cx.clientHeight);
          mold.style.transform = `translateY(${-sobra * b.rola * prog(r, 0.6, Math.max(0.1, x.dur - 1.2))}px)`;
          gr.style.transform = `scaleX(${easeOut(prog(r, 0.9, 0.6))})`;
        });
        return;
      }
      // zoom em direção ao grifo sem tirá-lo da imagem: escala cabe o grifo; origem = centro, puxada para o
      // intervalo em que o grifo escalado fica dentro de [0, 1] (no limite, a borda do grifo encosta na da imagem)
      const zs = Math.max(1, Math.min(1.35, 1 / gw, 1 / gh));
      const orig = (g0, gl) => (zs === 1 ? g0 : clamp(g0 + gl / 2, ((g0 + gl) * zs - 1) / (zs - 1), (g0 * zs) / (zs - 1)));
      mold.style.transformOrigin = `${orig(gx, gw) * 100}% ${orig(gy, gh) * 100}%`;
      x.anim((r) => {
        mold.style.transform = `scale(${lerp(1, zs, easeIO(prog(r, 0.4, 1.6)))})`;
        gr.style.transform = `scaleX(${easeOut(prog(r, 0.9, 0.6))})`;
      });
    },
    video: (x, b, w, c, n) => {
      const v = document.getElementById(`f-b-${c.cena.id}-${n}`), a = x.area;
      const browser = b.moldura === "browser";
      let r;
      if (browser) {
        const j = el("div", "k-moldura k-janela f-z1");
        px(j, { x: 0, y: 0, w: a.w, h: a.h });   // dentro do .f-beat, que já está na área
        const barra = el("div", "k-barra-janela");
        for (const cor of ["#A32D14", "#E8CE9A", "#6D8B5C"]) { const o = el("i", "k-bolinha"); o.style.background = cor; barra.appendChild(o); }
        j.appendChild(barra);
        w.appendChild(j);
        r = { x: a.x, y: a.y + 56, w: a.w, h: a.h - 56 };
      } else {
        const h = a.h, cw = Math.round(h * 0.5), f = el("div", "k-moldura k-celular f-z1");
        px(f, { x: (a.w - cw) / 2, y: 0, w: cw, h });
        w.appendChild(f);
        r = { x: a.x + (a.w - cw) / 2 + 8, y: a.y + 8, w: cw - 16, h: h - 16 };
      }
      px(v, r);
      Object.assign(v.style, { position: "absolute", zIndex: 1, objectFit: "cover", borderRadius: browser ? "0 0 24px 24px" : "36px" });
      x.extra.push(v);   // o <video> fica fora da camada da cena: some/entra junto com o beat
    },
    chip: (x, b, w, c, n) => {
      const ch = texto(el("div", "f-chip", b.texto)), [x0, y0, x1] = G.safe;
      const k = x.ordem;
      ch.style.top = `${y0 + 80 + (k % 2) * 170}px`;
      if (k % 2) ch.style.right = `${G.W - x1}px`; else ch.style.left = `${x0}px`;
      c.layer.appendChild(ch);
      x.alvo = ch;
      x.anim((r) => { const p = prog(r, 0, 0.45); Object.assign(ch.style, { transform: `translateY(${-40 * (1 - p)}px) scale(${lerp(0.6, 1, pula(p))})` }); });
    },
    palavra: (x, b, w, c) => {
      const [x0, , x1] = G.safe, txt = String(b.texto), pw = el("div", "f-palavra", txt);
      texto(pw);
      const tam = Math.floor(Math.min(G.H * 0.16, (x1 - x0) / (txt.length * 0.72)));
      Object.assign(pw.style, { left: `${x0}px`, width: `${x1 - x0}px`, top: `${Math.round(G.H * 0.17)}px`, fontSize: `${tam}px` });
      c.layer.appendChild(pw);
      x.alvo = pw;
      x.anim((r) => { pw.style.transform = `scale(${lerp(0.85, 1, easeOut(prog(r, 0, 0.3)))})`; });
    },
  };

  function beats(c, cena) {
    const bs = (cena.beats || []).map((b, n) => ({ b, n, t: cena.ini + b.s })).sort((p, q) => p.t - q.t);
    let chips = 0;
    bs.forEach(({ b, n, t }, k) => {
      const prox = bs.slice(k + 1).find((o) => o.b.faz !== "chip");   // chips se acumulam (esquerda/direita)
      const ate = b.faz === "chip" || !prox ? cena.fim : prox.t;
      const g = G.geo[cena.layout];
      const x = { anims: [], extra: [], alvo: null, ordem: b.faz === "chip" ? chips++ : 0, area: g.painel ? area(g, cena.sem_camera) : null, dur: ate - t,
                  anim(fn) { this.anims.push(fn); } };
      const w = el("div", "f-beat");
      if (x.area) px(w, x.area);
      c.layer.appendChild(w);
      BEATS[b.faz](x, b, w, c, n);
      if (b.faz === "titulo" && b.carimbo) KIT.cue(cena.ini + (b.carimbo_s ?? b.s) + 0.05, "carimbo", DB);
      const alvo = x.alvo || w, mexe = !x.alvo && b.faz !== "video";   // vídeo: o <video> de fora não acompanharia o translate
      KIT.cue(t, "pop", DB);
      KIT.pintor((tt) => {
        const e = easeOut(prog(tt, t, 0.3)), o = e * (1 - prog(tt, ate - SAI, SAI));
        alvo.style.opacity = o;
        if (mexe) w.style.transform = `translateY(${24 * (1 - e)}px)`;
        for (const v of x.extra) v.style.opacity = o;
        for (const fn of x.anims) fn(tt - t);
      });
    });
  }

  KIT.tipo("falado", (c, cena) => {
    iniciar();
    legenda(c, cena);
    beats(c, cena);
    // a cena dura o trecho de fala (cena.dur); devolver ini - 0,8 zera o mínimo de animação do kit
    return c.ini - 0.8;
  });
})();
