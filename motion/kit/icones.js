/* Biblioteca de ícones animados (beat "detalhe"): pequenos desenhos de gravura presos a uma palavra da fala.
   Carregado depois do doc.js quando o cenas.json traz beats "detalhe" ou "tema". Tudo temporal é timeline GSAP
   (ctx.c.tl) ou KIT.pintor, nunca onUpdate. Cada ícone desenha numa caixa -80..80 e anima dentro de T.d segundos. */
(() => {
  "use strict";
  const { el, svg, BEATS } = window.__doc;
  const TINTA = "#d9cdb0", PRETO = "#15120f", ACENTO = "var(--k-acento)", VERM = "#C0392B", LUZ = "#e8c76a", CREME = "#efe6cf";
  const SW = 2.2;
  let uid = 0;

  const CSS = `
.i-box{position:absolute;pointer-events:none}
.i-box svg{position:absolute;inset:0;overflow:visible}`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));

  // ---------- primitivas de desenho
  const A = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); return e; };
  const G = (pai, tr) => { const g = svg("g"); if (tr) g.setAttribute("transform", tr); pai.appendChild(g); return g; };
  const P = (pai, d, o = {}) => {
    const p = svg("path", { d, fill: o.fill || "none", "stroke-width": o.w || SW, "stroke-linecap": "round", "stroke-linejoin": "round" });
    if (o.stroke !== null) p.setAttribute("stroke", o.stroke || TINTA);
    if (o.op != null) p.setAttribute("opacity", o.op);
    pai.appendChild(p);
    return p;
  };
  const C = (pai, cx, cy, r, o = {}) => {
    const c = svg("circle", { cx, cy, r, fill: o.fill || PRETO, "stroke-width": o.w || SW });
    c.setAttribute("stroke", o.stroke === null ? "none" : o.stroke || TINTA);
    pai.appendChild(c);
    return c;
  };
  const R = (pai, x, y, w, h, o = {}) => {
    const r = svg("rect", { x, y, width: w, height: h, rx: o.rx || 0, fill: o.fill || PRETO, "stroke-width": o.w || SW });
    r.setAttribute("stroke", o.stroke === null ? "none" : o.stroke || TINTA);
    pai.appendChild(r);
    return r;
  };
  const TX = (pai, x, y, s, tam, o = {}) => {
    const t = svg("text", { x, y, "text-anchor": o.ancora || "middle", fill: o.cor || TINTA, "font-size": tam,
      "font-weight": o.peso || 600, "font-family": o.fonte || "var(--k-mono-familia)" });
    if (o.sp) t.setAttribute("letter-spacing", o.sp);
    t.textContent = s;
    pai.appendChild(t);
    return t;
  };
  const HACH = (pai, d) => P(pai, d, { fill: "url(#k-hach)", stroke: null });
  const oc = (e) => { e.setAttribute("opacity", 0); return e; };      // nasce oculto: só a timeline revela
  // transformOrigin do GSAP em SVG parte do canto do bbox: converte para o ponto (x, y) do espaço local
  const ori = (e, x = 0, y = 0) => { const bb = e.getBBox(); gsap.set(e, { transformOrigin: `${x - bb.x}px ${y - bb.y}px` }); return e; };
  const vis = (tl, e, t, d = 0.2) => tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: d, immediateRender: false }, t);
  const some = (tl, e, t, d = 0.2) => tl.to(e, { opacity: 0, duration: d }, t);
  const traco = (tl, p, t, d, ease = "power2.inOut") => {   // desenha o caminho da ponta ao fim
    const L = p.getTotalLength();
    p.setAttribute("stroke-dasharray", L);
    p.setAttribute("stroke-dashoffset", L);
    tl.fromTo(p, { attr: { "stroke-dashoffset": L } }, { attr: { "stroke-dashoffset": 0 }, duration: d, ease, immediateRender: false }, t);
    return p;
  };
  const rep = (T, ciclo, t = 0) => Math.max(0, Math.ceil((T.d - t) / ciclo) - 1);   // quantas repetições cabem em T.d
  const NUM = (s, padrao) => { const n = parseInt(String(s || "").replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : padrao; };

  // ---------- defs globais: hachura e filtro de tremor de gravura (um só, trocado a 12 fps)
  let defsOk = false;
  function defs() {
    if (defsOk) return;
    defsOk = true;
    const s = svg("svg", { width: 0, height: 0, style: "position:absolute;width:0;height:0;overflow:hidden" });
    const d = svg("defs");
    const pat = svg("pattern", { id: "k-hach", width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    pat.appendChild(svg("line", { x1: 0, y1: 0, x2: 0, y2: 5, stroke: TINTA, "stroke-width": 0.8, opacity: 0.45 }));
    const turb = svg("feTurbulence", { type: "fractalNoise", baseFrequency: 0.03, numOctaves: 1, seed: 1 });
    const f = svg("filter", { id: "k-tremor", x: "-5%", y: "-5%", width: "110%", height: "110%" });
    f.append(turb, svg("feDisplacementMap", { in: "SourceGraphic", scale: 1.6 }));
    const rg = svg("radialGradient", { id: "k-halo" });           // halo suave em acento (lua, vela)
    rg.append(svg("stop", { offset: "0%", style: "stop-color:var(--k-acento);stop-opacity:1" }),
      svg("stop", { offset: "100%", style: "stop-color:var(--k-acento);stop-opacity:0" }));
    d.append(pat, f, rg);
    s.appendChild(d);
    document.body.appendChild(s);
    KIT.pintor((t) => turb.setAttribute("seed", String(Math.floor(t * 12) % 9)));
  }

  // ---------- a nave de cena: casco + 2 mastros + velas (também usada pelos temas)
  function desenhaNavio(g, o = {}) {
    const cor = o.cor || TINTA;
    P(g, "M-52 14L52 14L40 34L-40 34Z", { fill: PRETO, stroke: cor });
    HACH(g, "M-52 14L0 14L0 34L-40 34Z");
    P(g, "M-14 14V-48M26 14V-30", { stroke: cor });
    const v1 = P(g, "M-14 -46Q-44 -26 -42 6L-14 6Z", { fill: PRETO, stroke: cor });
    const v2 = P(g, "M-14 -46Q16 -26 14 6L-14 6Z", { fill: PRETO, stroke: cor });
    const v3 = P(g, "M26 -28Q50 -14 48 6L26 6Z", { fill: PRETO, stroke: cor });
    HACH(g, "M-14 -46Q-44 -26 -42 6L-14 6Z");
    P(g, "M52 14L70 4M-14 -50L-14 -56", { stroke: cor });
    return { v1, v2, v3 };
  }

  // ---------- peças compartilhadas com os temas noir (spec 2026-10-18)
  const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };   // pseudo-aleatório fixo por semente
  const brilho = (pai, x, y, r, o = {}) => P(pai, `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`,
    { fill: o.fill || TINTA, stroke: null });                               // estrela de 4 pontas (cintilar)
  function desenhaLua(g, o = {}) {                                        // crescente de raio ~50 centrada em 0,0
    const l = P(g, "M18 -46A50 50 0 1 0 18 46A60 60 0 0 1 18 -46Z", { fill: o.fill || "#2a251c", stroke: o.cor || ACENTO, w: o.w || 2.6 });
    HACH(g, "M18 -46A50 50 0 1 0 18 46A60 60 0 0 1 18 -46Z");
    if (!o.fill) P(g, "M12 -40.8A43 43 0 1 0 12 40.8", { stroke: LUZ, w: 2.4, op: 0.85 });      // aro claro, concêntrico à borda de fora
    return l;
  }
  function nota(g, tipo = 0, cor = TINTA) {                               // 0 colcheia, 1 par ligado, 2 semínima
    const cab = (x, y) => g.appendChild(svg("ellipse", { cx: x, cy: y, rx: 8, ry: 5.6, fill: cor, transform: `rotate(-20 ${x} ${y})` }));
    if (tipo === 1) {
      cab(0, 0); cab(20, -5);
      P(g, "M7 -2V-34M27 -7V-39", { stroke: cor, w: 2.4 });
      P(g, "M7 -34L27 -39", { stroke: cor, w: 5 });
    } else {
      cab(0, 0);
      P(g, "M7 -2V-34", { stroke: cor, w: 2.4 });
      if (tipo === 0) P(g, "M7 -34Q19 -30 17 -16", { stroke: cor, w: 2.6 });
    }
    return g;
  }
  // grupo que sobe de y0 a y1 em laço, balançando e com fade; começa em `at` e dura até o fim de T.d
  function flutua(T, pai, x, at, o = {}) {
    const { tl, t } = T, { y0 = 50, y1 = -60, ciclo = 2.6, sway = 8, tipo = 0, cor = TINTA, esc = 1 } = o;
    const a = G(pai), b = G(a), c = G(b, `scale(${esc})`);
    nota(c, tipo, cor);
    oc(b);
    const n = rep(T, ciclo, at - t);
    tl.fromTo(a, { x: x - sway }, { x: x + sway, duration: ciclo / 2, yoyo: true, repeat: 2 * n + 1, ease: "sine.inOut", immediateRender: false }, at);
    tl.fromTo(b, { y: y0 }, { y: y1, duration: ciclo, repeat: n, ease: "none", immediateRender: false }, at);
    tl.to(b, { keyframes: { opacity: [0, 1, 1, 0], easeEach: "none" }, duration: ciclo, repeat: n }, at);
    return a;
  }
  const tubo = (g, d, w = 8) => { P(g, d, { w }); P(g, d, { w: w - 4, stroke: PRETO }); };      // tubo oco: contorno creme, miolo escuro
  function desenhaTrompete(g) {                                             // trompete na horizontal, bocal à esquerda (-74) e campânula à direita (+84)
    tubo(g, "M-66 -2H34");
    tubo(g, "M-28 -2Q-46 -2 -46 14Q-46 28 -28 28H18Q32 28 32 14Q32 -2 18 -2", 7);
    P(g, "M34 -9L74 -32Q84 0 74 32L34 9Z", { fill: PRETO });
    HACH(g, "M54 -20L74 -32Q84 0 74 32L54 20Z");
    P(g, "M74 -32Q84 0 74 32", { w: 3 });
    P(g, "M-74 -2H-64", { w: 6 });
    const botoes = [-20, -4, 12].map((x) => {
      R(g, x - 4.5, -16, 9, 14, { fill: PRETO, w: 1.8 });
      const bt = G(g);
      P(bt, `M${x} -17V-24`, { w: 2 });
      C(bt, x, -26, 3.8, { fill: ACENTO, stroke: TINTA, w: 1.2 });
      return bt;
    });
    return { botoes };
  }

  // ---------- peças de neve e montanha (spec 2026-11-09)
  // flocos caindo em laço dentro de [x0,x1] x [y0,y1]; `de` = início absoluto, `ate` = fim absoluto da cobertura
  function nevar(tl, g, de, ate, o = {}) {
    const { x0 = -70, x1 = 70, y0 = -70, y1 = 70, n = 9, r = 2.4, ciclo = 2.4, deriva = 10, sem = 1 } = o;
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * rnd(i * 3 + sem), cic = ciclo * (0.75 + rnd(i + 7 * sem) * 0.5), at = de + rnd(i * 5 + sem) * cic;
      const f = C(g, x, y0, r * (0.6 + rnd(i + 11 * sem) * 0.7), { fill: CREME, stroke: null });
      oc(f);
      const k = Math.max(0, Math.ceil((ate - at) / cic) - 1);
      tl.fromTo(f, { y: 0, x: 0, opacity: 0.9 }, { y: y1 - y0, x: deriva * (rnd(i + 3) - 0.3), opacity: 0.15, duration: cic, repeat: k, ease: "none", immediateRender: false }, at);
    }
  }
  function desenhaBarraca(g, o = {}) {                                     // barraca de cumeeira, vista de frente, base em y=0, largura ~120
    P(g, "M-60 0L-30 -58H30L60 0Z", { fill: o.fill || PRETO, w: 2.6 });
    HACH(g, "M0 -58H30L60 0H0Z");
    const luz = P(g, "M-16 0L0 -40L16 0Z", { fill: LUZ, stroke: null });
    luz.setAttribute("opacity", 0);
    P(g, "M0 -40L-16 0M0 -40L16 0", { w: 1.8 });
    P(g, "M-30 -58V-70M30 -58V-70", { w: 2.4 });
    P(g, "M-30 -70L-52 -40M30 -70L52 -40", { w: 1, op: 0.55 });             // estais
    const aba = P(g, "M16 0L0 -40L26 -6Z", { fill: "#2a251c", w: 1.6 });
    return { luz, aba };
  }
  function desenhaPinheiro(g, h = 1, o = {}) {                             // conífera de 3 andares com neve no topo, base em y=0
    P(g, `M0 0V${-14 * h}`, { w: 4 });
    [[-14, 52, 40], [-44, 42, 36], [-72, 30, 32]].forEach(([y, w, alt]) => {
      P(g, `M${-w * h} ${y * h}L0 ${(y - alt) * h}L${w * h} ${y * h}Z`, { fill: o.fill || PRETO, w: 2 });
      HACH(g, `M0 ${(y - alt) * h}L${w * h} ${y * h}H0Z`);
      P(g, `M${-w * h * 0.45} ${(y - alt * 0.55) * h}L0 ${(y - alt) * h}L${w * h * 0.45} ${(y - alt * 0.55) * h}`, { stroke: CREME, w: 3 });
    });
  }
  function desenhaChama(g, esc = 1) {                                      // chama em gota com miolo claro (base em 0,0)
    const ext = G(g, `scale(${esc})`);
    P(ext, "M0 -38Q12 -20 8 -8Q5 0 0 0Q-5 0 -8 -8Q-12 -20 0 -38Z", { fill: LUZ, stroke: ACENTO, w: 1.6 });
    const int = G(ext);
    P(int, "M0 -22Q5 -12 3 -6Q0 -2 -3 -6Q-5 -12 0 -22Z", { fill: CREME, stroke: null });
    return { ext, int };
  }
  function trefolio(g, r0 = 12, r1 = 46) {                                 // símbolo de radiação: 3 setores + centro
    for (let i = 0; i < 3; i++) {
      const a0 = (i * 120 - 30) * Math.PI / 180, a1 = (i * 120 + 30) * Math.PI / 180;
      const p = (r, a) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
      P(g, `M${p(r0 + 4, a0)}L${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0 + 4, a1)}A${r0 + 4} ${r0 + 4} 0 0 0 ${p(r0 + 4, a0)}Z`, { fill: ACENTO, stroke: PRETO, w: 1.6 });
    }
    C(g, 0, 0, r0, { fill: ACENTO, stroke: PRETO, w: 1.6 });
  }

  // ---------- peças de sítio e casa rural (spec 2026-11-16)
  function desenhaCasa(g, o = {}) {                                         // casa de fazenda com chaminé (base em y=0, largura ~124, centro x=0)
    P(g, "M-62 0V-58H62V0Z", { fill: o.fill || PRETO, w: 2.4 });
    HACH(g, "M0 -58H62V0H0Z");
    P(g, "M-74 -54L0 -118L74 -54Z", { fill: "#2a251c", w: 2.6 });
    P(g, "M-60 -66L0 -108L60 -66", { stroke: CREME, w: 2.4, op: 0.55 });    // neve no telhado
    const cham = R(g, 30, -124, 14, 46, { fill: PRETO, w: 2 });
    const jan = [-34, 14].map((x) => {
      R(g, x, -44, 22, 24, { fill: "#0f0d0a", w: 1.6 });
      const l = R(g, x + 2, -42, 18, 20, { fill: LUZ, stroke: null });
      oc(l);
      P(g, `M${x + 11} -44V-20M${x} -32H${x + 22}`, { w: 1, op: 0.7 });
      return l;
    });
    return { cham, jan, topo: [37, -126] };
  }
  function desenhaVaca(g, o = {}) {                                         // vaca de perfil virada à esquerda, base em y=0, largura ~110
    const cor = o.fill || PRETO;
    P(g, "M-34 -20V0M-22 -20V0M24 -20V0M36 -20V0", { w: 5 });
    g.appendChild(svg("ellipse", { cx: 0, cy: -36, rx: 46, ry: 20, fill: cor, stroke: TINTA, "stroke-width": SW }));
    HACH(g, "M8 -54Q30 -50 34 -36Q22 -26 6 -30Z");
    P(g, "M44 -42Q58 -36 54 -14", { w: 2 });
    const rabo = G(g);
    P(rabo, "M54 -14L56 -8", { w: 4 });
    const cab = G(g);
    P(cab, "M-40 -48L-62 -44Q-72 -36 -68 -26L-52 -24Q-44 -30 -40 -36Z", { fill: cor, w: SW });
    P(cab, "M-46 -50L-50 -60M-40 -48L-38 -58", { w: 2.4 });
    C(cab, -56, -40, 2, { fill: TINTA, stroke: null });
    return { cab, rabo };
  }
  function desenhaCao(g) {                                                   // cão de perfil virado à direita, focinho baixo, base em y=0
    P(g, "M-22 -14V0M-12 -14V0M14 -14V0M22 -14V0", { w: 4 });
    g.appendChild(svg("ellipse", { cx: 0, cy: -22, rx: 28, ry: 11, fill: PRETO, stroke: TINTA, "stroke-width": SW }));
    const rabo = P(g, "M-26 -26Q-38 -38 -34 -48", { w: 3 });
    const cab = G(g);
    P(cab, "M22 -28Q34 -32 40 -20L50 -6Q46 0 38 -4L26 -12Z", { fill: PRETO, w: SW });
    P(cab, "M30 -26Q26 -14 32 -12", { w: 2, op: 0.8 });
    C(cab, 49, -6, 2.6, { fill: TINTA, stroke: null });
    return { cab, rabo };
  }

  // ---------- ícones: (g, T = {tl, t, d}, o = {texto}) → desenha em g e agenda a animação em T.tl
  const ICONES = {
    barraca(g, T) {
      const { tl, t } = T;
      P(g, "M-76 44H76", { w: 1.6, op: 0.6 });
      P(g, "M-70 44Q-40 36 -10 44M10 44Q44 34 74 44", { w: 1.2, op: 0.4 });
      const b = G(g, "translate(0 44)");
      const { luz, aba } = desenhaBarraca(b);
      ori(aba, 0, -40);
      tl.fromTo(aba, { rotation: -4 }, { rotation: 10, duration: 0.35, yoyo: true, repeat: rep(T, 0.35), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(luz, { opacity: 0.15 }, { opacity: 0.55, duration: 0.6, yoyo: true, repeat: rep(T, 0.6), ease: "sine.inOut", immediateRender: false }, t);
      nevar(tl, g, t, t + T.d, { y0: -78, y1: 44, n: 10, deriva: -18 });
    },
    floco(g, T) {
      const { tl, t } = T;
      const f = G(g);
      for (let i = 0; i < 6; i++) {
        const a = G(f, `rotate(${i * 60})`);
        P(a, "M0 0V-50", { w: 3, stroke: i % 2 ? TINTA : CREME });
        P(a, "M0 -22L-12 -34M0 -22L12 -34M0 -36L-8 -45M0 -36L8 -45", { w: 2.2 });
      }
      C(f, 0, 0, 6, { fill: ACENTO, stroke: CREME, w: 1.6 });
      ori(f, 0, 0);
      tl.fromTo(f, { rotation: 0, scale: 0.5, opacity: 0 }, { rotation: 30, scale: 1, opacity: 1, duration: 0.6, ease: "back.out(1.6)", immediateRender: false }, t);
      tl.to(f, { rotation: 30 + 40 * T.d, duration: T.d - 0.6, ease: "none" }, t + 0.6);
      nevar(tl, g, t + 0.2, t + T.d, { n: 8, r: 2, deriva: 14, sem: 4 });
    },
    lanterna(g, T) {
      const { tl, t } = T;
      const raio = P(g, "M-6 -14L74 -58Q86 -20 74 6L-6 2Z", { fill: LUZ, stroke: null });
      raio.setAttribute("opacity", 0);
      const corpo = G(g, "rotate(-14)");
      R(corpo, -74, -12, 56, 24, { fill: "#2a251c", rx: 4, w: 2.4 });
      HACH(corpo, "M-74 0H-18V12H-74Z");
      P(corpo, "M-18 -16H-2V16H-18Z", { fill: PRETO, w: 2.4 });
      const lente = R(corpo, -3, -14, 5, 28, { fill: "#3a3326", stroke: null });
      const bot = R(corpo, -54, -18, 10, 6, { fill: ACENTO, w: 1.2 });
      tl.fromTo(bot, { y: 0 }, { y: 3, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, t + 0.35);
      tl.fromTo(raio, { opacity: 0 }, { opacity: 0.55, duration: 0.08, immediateRender: false }, t + 0.45);
      tl.set(lente, { attr: { fill: LUZ } }, t + 0.45);
      tl.to(raio, { opacity: 0.35, duration: 0.07, yoyo: true, repeat: 3 }, t + 0.6);
      tl.fromTo(raio, { opacity: 0.45 }, { opacity: 0.62, duration: 0.7, yoyo: true, repeat: rep(T, 0.7, 1.0), ease: "sine.inOut", immediateRender: false }, t + 1.0);
      KIT.cue(t + 0.4, "tique", -10);
    },
    pegadas(g, T) {
      const { tl, t } = T;
      P(g, "M-76 62Q0 40 76 62", { w: 1.2, op: 0.4 });
      const pe = (x, y, esq, tipo) => {                                    // 0 bota, 1 meia, 2 descalço
        const p = G(g, `translate(${x} ${y}) rotate(${esq ? 24 : 34})`);
        if (tipo === 0) P(p, "M-6 -12Q-7 -20 0 -21Q7 -20 6 -12L5 8Q4 14 0 14Q-4 14 -5 8Z", { fill: "#2a251c", w: 1.6 });
        else P(p, "M-6 -10Q-6 -17 0 -17Q6 -17 6 -10L5 9Q4 14 0 14Q-4 14 -5 9Z", { fill: tipo === 1 ? "#52432f" : "#2a251c", w: 1.4 });
        if (tipo === 2) [[-5, -22], [-2, -24], [1, -24], [4, -23], [6, -20]].forEach(([a, b2]) => C(p, a, b2, 1.6, { fill: TINTA, stroke: null }));
        oc(p);
        return p;
      };
      const ps = [];
      for (let i = 0; i < 8; i++) ps.push(pe(-58 + i * 16, -54 + i * 15 + (i % 2 ? 7 : -7), i % 2 === 0, [2, 1, 0, 1, 2, 2, 1, 0][i]));
      const ciclo = 2.6;
      ps.forEach((p, i) => {
        tl.fromTo(p, { opacity: 0 }, { keyframes: { opacity: [0, 1, 1, 0.15], easeEach: "none" }, duration: ciclo, repeat: rep(T, ciclo, i * 0.18), immediateRender: false }, t + i * 0.18);
      });
      KIT.cue(t + 0.2, "tique", -16);
    },
    arvore(g, T) {
      const { tl, t } = T;
      P(g, "M-76 62H76", { w: 1.6, op: 0.6 });
      const a = G(g, "translate(0 62)");
      desenhaPinheiro(a, 1.25);
      ori(a, 0, 0);
      tl.fromTo(a, { rotation: -2.5 }, { rotation: 2.5, duration: 1.1, yoyo: true, repeat: rep(T, 1.1), ease: "sine.inOut", immediateRender: false }, t);
      nevar(tl, g, t, t + T.d, { y0: -80, y1: 62, n: 9, deriva: -14, sem: 2 });
    },
    fogueira(g, T) {
      const { tl, t } = T;
      const halo = C(g, 0, 10, 70, { fill: "url(#k-halo)", stroke: null });
      halo.setAttribute("opacity", 0.3);
      P(g, "M-46 52L40 30M-40 30L46 52", { w: 9 });
      P(g, "M-46 52L40 30M-40 30L46 52", { w: 5, stroke: "#52432f" });
      const ch = G(g, "translate(0 40)");
      const { ext, int } = desenhaChama(ch, 1.6);
      ori(ext, 0, 0);
      ori(int, 0, 0);
      tl.fromTo(ext, { skewX: -6, scaleY: 0.9 }, { skewX: 6, scaleY: 1.08, duration: 0.21, yoyo: true, repeat: rep(T, 0.21), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(int, { scaleY: 0.85 }, { scaleY: 1.12, duration: 0.29, yoyo: true, repeat: rep(T, 0.29), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(halo, { opacity: 0.22 }, { opacity: 0.5, duration: 0.33, yoyo: true, repeat: rep(T, 0.33), ease: "sine.inOut", immediateRender: false }, t);
      [-14, 6, 18, -4].forEach((x, i) => {                                 // faíscas subindo
        const f = C(g, x, -24, 2.2, { fill: LUZ, stroke: null });
        oc(f);
        tl.fromTo(f, { y: 0, x: 0, opacity: 1 }, { y: -50, x: (i % 2 ? 1 : -1) * 10, opacity: 0, duration: 1.1, repeat: rep(T, 1.1, i * 0.27), ease: "power1.out", immediateRender: false }, t + i * 0.27);
      });
    },
    radiacao(g, T) {
      const { tl, t } = T;
      const anel = C(g, 0, 0, 52, { fill: "none", stroke: ACENTO, w: 2 });
      tl.fromTo(anel, { attr: { r: 50 }, opacity: 0.8 }, { attr: { r: 76 }, opacity: 0, duration: 1.0, repeat: rep(T, 1.0, 0.3), ease: "power2.out", immediateRender: false }, t + 0.3);
      C(g, 0, 0, 52, { fill: PRETO, stroke: TINTA, w: 3 });
      const tr = G(g);
      trefolio(tr);
      ori(tr, 0, 0);
      tl.fromTo(tr, { rotation: 0, scale: 0.5, opacity: 0 }, { rotation: 20, scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)", immediateRender: false }, t);
      tl.to(tr, { rotation: 20 + 25 * T.d, duration: T.d - 0.5, ease: "none" }, t + 0.5);
      KIT.cue(t + 0.3, "ping", -14);
    },
    termometro(g, T, o) {
      const { tl, t } = T, id = `kc${++uid}`;
      R(g, -12, -66, 24, 104, { fill: "#1c1812", rx: 12, w: 2.6 });
      C(g, 0, 50, 20, { fill: "#1c1812", w: 2.6 });
      for (let i = 0; i < 8; i++) P(g, `M14 ${-54 + i * 12}H${i % 2 ? 22 : 28}`, { w: 1.6 });
      const cp = svg("clipPath", { id });
      cp.appendChild(svg("rect", { x: -6, y: -60, width: 12, height: 110 }));
      g.appendChild(cp);
      const col = G(g);
      col.setAttribute("clip-path", `url(#${id})`);
      const merc = R(col, -6, -60, 12, 120, { fill: ACENTO, stroke: null });
      C(g, 0, 50, 14, { fill: ACENTO, stroke: null });
      tl.fromTo(merc, { y: 0 }, { y: 72, duration: Math.min(1.8, T.d * 0.6), ease: "power2.inOut", immediateRender: false }, t + 0.2);
      const txt = o.texto || "";
      if (txt) {
        const tx = TX(g, -32, 0, String(txt), 26, { cor: CREME, peso: 700, ancora: "end" });
        oc(tx);
        vis(tl, tx, t + 0.9, 0.3);
      }
      const fl = G(g, "translate(46 -40) scale(0.32)");
      for (let i = 0; i < 6; i++) P(G(fl, `rotate(${i * 60})`), "M0 0V-40M0 -18L-10 -28M0 -18L10 -28", { w: 6, stroke: CREME });
      ori(fl, 0, 0);
      tl.fromTo(fl, { rotation: 0 }, { rotation: 90, duration: T.d, ease: "none", immediateRender: false }, t);
      KIT.cue(t + 0.2, "whoosh", -16);
    },
    camera(g, T) {
      const { tl, t } = T;
      const halo = C(g, 30, -46, 60, { fill: "url(#k-halo)", stroke: null });
      halo.setAttribute("opacity", 0);
      R(g, -62, -30, 124, 76, { fill: "#2a251c", rx: 6, w: 2.6 });
      HACH(g, "M20 -30H62V46H20Z");
      R(g, -44, -44, 34, 14, { fill: PRETO, w: 2 });
      C(g, 0, 8, 28, { fill: PRETO, w: 3 });
      C(g, 0, 8, 17, { fill: "#3a3326", w: 2 });
      C(g, -6, 2, 5, { fill: CREME, stroke: null });
      const fl = G(g, "translate(30 -46)");
      R(fl, -10, -8, 20, 14, { fill: PRETO, w: 2 });
      const bulbo = C(fl, 0, -1, 5, { fill: "#3a3326", w: 1.4 });
      for (const at of [0.5, Math.max(1.4, T.d - 0.9)]) {
        tl.fromTo(halo, { opacity: 0 }, { opacity: 0.9, duration: 0.05, immediateRender: false }, t + at);
        tl.to(halo, { opacity: 0, duration: 0.5 }, t + at + 0.08);
        tl.set(bulbo, { attr: { fill: LUZ } }, t + at);
        tl.set(bulbo, { attr: { fill: "#3a3326" } }, t + at + 0.3);
        KIT.cue(t + at, "impacto", -16);
      }
    },
    telefone(g, T) {
      const { tl, t } = T;
      P(g, "M-56 54L-40 4H40L56 54Z", { fill: "#2a251c", w: 2.6 });
      HACH(g, "M0 4H40L56 54H0Z");
      C(g, 0, 32, 18, { fill: PRETO, w: 2 });
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 5 - 2.2; C(g, Math.cos(a) * 11, 32 + Math.sin(a) * 11, 2.4, { fill: TINTA, stroke: null }); }
      const fone = G(g);
      P(fone, "M-58 -8Q-60 -26 -44 -26H44Q60 -26 58 -8L44 -4Q42 -14 30 -14H-30Q-42 -14 -44 -4Z", { fill: PRETO, w: 2.6 });
      ori(fone, 0, -10);
      tl.fromTo(fone, { rotation: -5, y: 0 }, { rotation: 5, y: -4, duration: 0.07, yoyo: true, repeat: 9, immediateRender: false }, t + 0.1);
      tl.fromTo(fone, { rotation: -5, y: 0 }, { rotation: 5, y: -4, duration: 0.07, yoyo: true, repeat: 9, immediateRender: false }, t + 1.3);
      [0, 1].forEach((i) => [-1, 1].forEach((s) => {
        const a = P(g, `M${s * (64 + i * 10)} -30Q${s * (72 + i * 10)} -14 ${s * (64 + i * 10)} 2`, { stroke: ACENTO, w: 2.2 });
        oc(a);
        for (const at of [0.1, 1.3]) { tl.fromTo(a, { opacity: 0 }, { opacity: 1, duration: 0.12, yoyo: true, repeat: 5, immediateRender: false }, t + at + i * 0.08); }
      }));
      KIT.cue(t + 0.1, "tique", -12);
      KIT.cue(t + 1.3, "tique", -12);
    },
    nuvem_chuva(g, T, o) {
      const { tl, t } = T;
      const nuv = G(g, "translate(0 -22)");
      const forma = "M-46 8Q-64 8 -60 -8Q-56 -26 -38 -24Q-34 -44 -10 -42Q10 -54 26 -34Q52 -36 54 -14Q66 -6 56 8Z";
      P(nuv, forma, { fill: PRETO });
      HACH(nuv, "M-10 -42Q10 -54 26 -34Q52 -36 54 -14Q66 -6 56 8L-10 8Z");
      ori(nuv, 0, 0);
      tl.fromTo(nuv, { rotation: -3 }, { rotation: 3, duration: 0.9, yoyo: true, repeat: rep(T, 0.9), ease: "sine.inOut", immediateRender: false }, t);
      [-34, -14, 6, 26, 44].forEach((x, i) => {
        const gota = P(g, `M${x} 0l-4 11`, { w: 2.4 });
        oc(gota);
        tl.fromTo(gota, { opacity: 0.95, y: 0 }, { opacity: 0, y: 46, duration: 0.55, repeat: rep(T, 0.55), ease: "none", immediateRender: false },
          t + 0.15 + i * 0.11);
      });
      const raio = P(g, "M8 -6L-6 22L3 22L-6 50L16 16L6 16L14 -6Z", { fill: LUZ, stroke: ACENTO, w: 1.6 });
      oc(raio);
      for (const x of [0.5, 1.15, 1.7]) {
        tl.fromTo(raio, { opacity: 0 }, { opacity: 1, duration: 0.06, immediateRender: false }, t + x);
        tl.to(raio, { opacity: 0.1, duration: 0.1 }, t + x + 0.1);
        tl.to(raio, { opacity: 0, duration: 0.2 }, t + x + 0.25);
        KIT.cue(t + x, "impacto", -14);
      }
    },
    relampago(g, T) {
      const { tl, t } = T;
      const halo = C(g, 0, 0, 44, { fill: ACENTO, stroke: null });
      halo.setAttribute("opacity", 0);
      const raio = P(g, "M14 -58L-18 6L0 6L-14 58L26 -8L6 -8Z", { fill: LUZ, stroke: ACENTO, w: 2 });
      oc(raio);
      [0.1, 0.55, 1.0, 1.55].forEach((x) => {
        tl.fromTo(raio, { opacity: 0 }, { opacity: 1, duration: 0.05, immediateRender: false }, t + x);
        tl.fromTo(halo, { opacity: 0 }, { opacity: 0.22, duration: 0.05, immediateRender: false }, t + x);
        tl.to(raio, { opacity: 0.25, duration: 0.12 }, t + x + 0.08);
        tl.to(raio, { opacity: 0, duration: 0.25 }, t + x + 0.22);
        tl.to(halo, { opacity: 0, duration: 0.3 }, t + x + 0.06);
        KIT.cue(t + x, "impacto", -12);
      });
    },
    ondas(g, T) {
      const { tl, t } = T, id = `kc${++uid}`;
      const cp = svg("clipPath", { id });
      cp.appendChild(svg("rect", { x: -64, y: -40, width: 128, height: 100 }));
      g.appendChild(cp);
      const caixa = G(g);
      caixa.setAttribute("clip-path", `url(#${id})`);
      [[-22, 0], [0, 12], [22, 0]].forEach(([y, off], i) => {
        const l = G(caixa);
        P(l, `M${-96 + off} ${y}q12 -14 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0`, { w: i === 1 ? 2.8 : 2.2, stroke: i === 1 ? ACENTO : TINTA });
        tl.fromTo(l, { x: 0 }, { x: i % 2 ? 24 : -24, duration: 1.4, repeat: rep(T, 1.4), ease: "none", immediateRender: false }, t);
      });
      P(g, "M-52 40H52", { w: 1.2, op: 0.5 });
    },
    vento(g, T) {
      const { tl, t } = T;
      [["M-62 -28H18a14 14 0 1 0 -14 -14", 0], ["M-62 0H40a16 16 0 1 1 -16 16", 0.2], ["M-62 28H-2a12 12 0 1 0 -12 12", 0.4]].forEach(([d, at], i) => {
        const p = P(g, d, { stroke: i === 1 ? ACENTO : TINTA, w: 2.4 });
        const L = p.getTotalLength();
        p.setAttribute("stroke-dasharray", `${L * 0.45} ${L * 0.55}`);
        tl.fromTo(p, { attr: { "stroke-dashoffset": L } }, { attr: { "stroke-dashoffset": 0 }, duration: 1.2, repeat: rep(T, 1.2), ease: "none",
          immediateRender: false }, t + at);
      });
    },
    caveira(g, T) {
      const { tl, t } = T;
      const todo = G(g);
      P(todo, "M-34 -4A36 34 0 1 1 34 -4L26 14V30H-26V14Z", { fill: "#2a251c" });
      HACH(todo, "M0 -38A36 34 0 0 1 34 -4L26 14V30H0Z");
      C(todo, -14, -6, 9);
      C(todo, 14, -6, 9);
      P(todo, "M0 6L-5 18H5Z", { fill: PRETO, w: 1.6 });
      const mand = G(todo);
      for (const x of [-14, -5, 5, 14]) P(mand, `M${x} 18V30`, { w: 1.4 });
      P(mand, "M-18 30H18", { w: 1.6 });
      P(todo, "M-26 14H26", { w: 1.2, op: 0 });
      ori(todo, 0, 30);
      ori(mand, 0, 18);
      tl.fromTo(todo, { rotation: -5 }, { rotation: 5, duration: 0.6, yoyo: true, repeat: rep(T, 0.6), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(mand, { y: 0 }, { y: 3, duration: 0.25, yoyo: true, repeat: rep(T, 0.25, 0.4), ease: "sine.inOut", immediateRender: false }, t + 0.4);
    },
    carimbo(g, T, o) {
      const { tl, t } = T, txt = String(o.texto || "CARIMBO").toUpperCase();
      const w = Math.max(70, Math.min(150, txt.length * 11 + 24));
      const pap = R(g, -w / 2 - 6, 8, w + 12, 54, { fill: "#d9cdb0", stroke: null });
      pap.setAttribute("opacity", 0.9);
      const marca = G(g, "translate(0 36) rotate(-7)");
      R(marca, -w / 2, -17, w, 34, { fill: "none", stroke: VERM, w: 3 });
      R(marca, -w / 2 + 4, -13, w - 8, 26, { fill: "none", stroke: VERM, w: 1.2 });
      TX(marca, 0, 7, txt, 17, { cor: VERM, peso: 700, sp: 2 });
      oc(marca);
      const mao = G(g, "translate(0 -30)");
      R(mao, -16, -34, 32, 10, { rx: 4 });
      P(mao, "M-4 -24V-4M4 -24V-4", { w: 3 });
      R(mao, -w / 2 + 6, -4, w - 12, 12, { rx: 2 });
      tl.fromTo(mao, { y: -34 }, { y: 28, duration: 0.3, ease: "power3.in", immediateRender: false }, t + 0.25);
      tl.to(mao, { y: -34, duration: 0.45, ease: "power2.out" }, t + 0.65);
      tl.fromTo(marca, { opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1, duration: 0.12, ease: "power4.in", immediateRender: false }, t + 0.58);
      tl.fromTo(g, { x: -2 }, { x: 2, duration: 0.05, repeat: 3, yoyo: true, immediateRender: false }, t + 0.58);
      tl.set(g, { x: 0 }, t + 0.8);
      KIT.cue(t + 0.58, "carimbo", -8);
    },
    calendario(g, T, o) {
      const { tl, t } = T, n = NUM(o.texto, 3);
      R(g, -44, -50, 88, 100, { rx: 5 });
      R(g, -44, -50, 88, 22, { rx: 5, fill: ACENTO });
      for (const x of [-24, 24]) P(g, `M${x} -58V-42`, { w: 3.5 });
      // folhas empilhadas: n-2 embaixo (fica), n em cima (cai primeiro)
      const folhas = [n - 2, n - 1, n].map((v, i) => {
        const f = G(g);
        R(f, -38, -24, 76, 68, { rx: 2, fill: i === 2 ? "#e4d9bd" : "#cfc4a6", stroke: PRETO, w: 1.4 });
        TX(f, 0, 24, String(Math.max(1, v)), 44, { cor: PRETO, peso: 700 });
        ori(f, 0, -24);
        return f;
      });
      [folhas[2], folhas[1]].forEach((f, i) => {
        tl.to(f, { y: 110, rotation: i ? 22 : -18, x: i ? 26 : -22, opacity: 0, duration: 0.55, ease: "power2.in" }, t + 0.5 + i * 0.5);
        KIT.cue(t + 0.5 + i * 0.5, "tique", -12);
      });
    },
    regua(g, T, o) {
      const { tl, t } = T, w = 120;
      const corpo = G(g, "translate(0 6)");
      R(corpo, -w / 2, -10, w, 20, { fill: "#2a251c" });
      for (let i = 0; i <= 12; i++) P(corpo, `M${-w / 2 + (i * w) / 12} -10V${i % 4 === 0 ? 2 : -3}`, { w: 1.4 });
      P(g, `M${-w / 2} -22V-8M${w / 2} -22V-8`, { stroke: ACENTO, w: 2.4 });
      const seta = P(g, `M${-w / 2} -16H${w / 2}`, { stroke: ACENTO, w: 2 });
      traco(tl, seta, t + 0.2, 0.8);
      ori(corpo, -w / 2, 0);
      tl.fromTo(corpo, { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: "power3.out", immediateRender: false }, t);
      if (o.texto) {
        const r = TX(g, 0, 46, String(o.texto), 20, { cor: ACENTO, peso: 700 });
        oc(r);
        vis(tl, r, t + 0.7, 0.3);
      }
      KIT.cue(t + 0.1, "tique", -10);
    },
    lupa(g, T) {
      const { tl, t } = T;
      const m = G(g);
      C(m, 0, 0, 26, { fill: "rgba(217,205,176,.08)", w: 3 });
      P(m, "M-14 -14A20 20 0 0 1 8 -18", { w: 2, op: 0.7 });
      P(m, "M19 19L48 48", { w: 7 });
      P(m, "M19 19L48 48", { w: 3, stroke: PRETO });
      ori(m, 0, 0);
      gsap.set(m, { x: -30, y: -10 });
      tl.to(m, { x: 30, y: 8, rotation: 8, duration: T.d * 0.45, ease: "sine.inOut" }, t + 0.15);
      tl.to(m, { x: -6, y: -8, rotation: -6, duration: T.d * 0.35, ease: "sine.inOut" }, t + 0.15 + T.d * 0.45);
    },
    balanca(g, T) {
      const { tl, t } = T;
      P(g, "M0 -52V52M-26 52H26", { w: 3.4 });
      P(g, "M-18 52L0 36L18 52", { w: 2 });
      C(g, 0, -52, 5, { fill: ACENTO, stroke: TINTA });
      const viga = G(g, "translate(0 -52)");
      P(viga, "M-60 0H60", { w: 3.4 });
      ori(viga, 0, 0);
      const mk = (x) => {
        const p = G(g, `translate(${x} -52)`);
        P(p, "M0 0L-18 28M0 0L18 28", { w: 1.4 });
        P(p, "M-24 28Q0 46 24 28Z", { fill: PRETO, w: 2.4 });
        return p;
      };
      const pe = mk(-60), pd = mk(60);
      const inclina = (graus, d, at, ease) => {      // viga gira; as bandejas acompanham as pontas
        const r = (graus * Math.PI) / 180;
        tl.to(viga, { rotation: graus, duration: d, ease }, at);
        tl.to(pe, { x: -60 * Math.cos(r), y: -52 - 60 * Math.sin(r), duration: d, ease }, at);   // x/y absolutos do translate
        tl.to(pd, { x: 60 * Math.cos(r), y: -52 + 60 * Math.sin(r), duration: d, ease }, at);
      };
      inclina(11, 0.9, t + 0.3, "power2.inOut");
      inclina(6, 0.7, t + 1.4, "sine.inOut");
      return { pe, pd };
    },
    martelo(g, T) {
      const { tl, t } = T;
      R(g, -44, 34, 88, 14, { rx: 2 });
      P(g, "M-30 34V30M30 34V30", { w: 1.6 });
      const m = G(g, "translate(-6 6)");
      P(m, "M0 0L-6 -46", { w: 5 });
      R(m, -30, -62, 44, 24, { rx: 3, fill: "#2a251c" });
      HACH(m, "M-30 -50H14V-38H-30Z");
      ori(m, 0, 0);
      const bate = (x) => {
        tl.fromTo(m, { rotation: -50 }, { rotation: 8, duration: 0.18, ease: "power3.in", immediateRender: false }, t + x);
        tl.to(m, { rotation: -50, duration: 0.3, ease: "power2.out" }, t + x + 0.2);
        KIT.cue(t + x + 0.18, "impacto", -8);
      };
      gsap.set(m, { rotation: -50 });
      [0.3, 0.95].forEach(bate);
      const fx = P(g, "M-46 30L-58 24M-46 36L-60 38M46 30L58 24M46 36L60 38", { stroke: ACENTO, w: 2 });
      oc(fx);
      [0.48, 1.13].forEach((x) => { tl.fromTo(fx, { opacity: 1 }, { opacity: 0, duration: 0.3, immediateRender: false }, t + x); });
    },
    telegrama(g, T) {
      const { tl, t } = T;
      [14, 26, 38].forEach((r, i) => {
        const a = P(g, `M${-46 + r * 0.7} ${-r * 0.7}A${r} ${r} 0 0 1 ${-46 + r * 0.7} ${r * 0.7}`, { stroke: ACENTO, w: 2.2 });
        oc(a);
        tl.fromTo(a, { opacity: 0 }, { opacity: 1, duration: 0.18, yoyo: true, repeat: rep(T, 0.36), immediateRender: false }, t + 0.2 + i * 0.16);
      });
      C(g, -46, 0, 3.5, { fill: TINTA });
      const env = G(g, "translate(14 0)");
      R(env, -28, -18, 56, 36, { fill: "#d9cdb0", stroke: PRETO, w: 1.6 });
      P(env, "M-28 -18L0 4L28 -18", { stroke: PRETO, w: 2 });
      P(env, "M-28 18L-8 -2M28 18L8 -2", { stroke: PRETO, w: 1, op: 0.6 });
      ori(env, 0, 0);
      tl.fromTo(env, { x: -20, opacity: 0 }, { x: 14, opacity: 1, duration: 0.5, ease: "power2.out", immediateRender: false }, t + 0.4);
      tl.to(env, { y: -4, duration: 0.5, yoyo: true, repeat: rep(T, 0.5, 0.9), ease: "sine.inOut" }, t + 0.9);
      KIT.cue(t + 0.2, "morse", -12);
    },
    bandeira(g, T, o) {
      const { tl, t } = T, tipo = String(o.texto || "").toLowerCase();
      P(g, "M-36 62V-60", { w: 4 });
      C(g, -36, -62, 4, { fill: TINTA });
      const fl = G(g, "translate(-34 -52)");
      const forma = "M0 0Q28 -8 56 0T112 0V62Q84 70 56 62T0 62Z";
      P(fl, forma, { fill: tipo.includes("pirata") ? "#0c0a08" : PRETO });
      if (tipo.includes("pirata")) {
        C(fl, 56, 26, 14, { fill: "#2a251c", w: 1.8 });
        P(fl, "M26 52L86 4M86 52L26 4", { w: 2.4 });
      } else if (/eua|americ|usa/.test(tipo)) {
        for (let i = 0; i < 6; i++) P(fl, `M0 ${i * 11 + 4}H112`, { w: 2, stroke: i % 2 ? TINTA : VERM });
        R(fl, 0, 0, 46, 36, { fill: "#1d2a44", stroke: TINTA, w: 1.4 });
        for (const [x, y] of [[10, 10], [24, 10], [38, 10], [17, 22], [31, 22]]) C(fl, x, y, 1.8, { fill: CREME, stroke: null });
      } else if (/brit|uk|ingl/.test(tipo)) {
        R(fl, 0, 0, 112, 62, { fill: "#1d2a44", stroke: TINTA, w: 1.4 });
        P(fl, "M0 0L112 62M112 0L0 62", { w: 5, stroke: CREME });
        P(fl, "M56 0V62M0 31H112", { w: 10, stroke: CREME });
        P(fl, "M56 0V62M0 31H112", { w: 5, stroke: VERM });
      } else {
        P(fl, "M12 20H100M12 34H80", { stroke: ACENTO, w: 3 });
      }
      ori(fl, 0, 0);
      const alt = 12;
      gsap.set(fl, { y: alt });
      tl.fromTo(fl, { y: alt, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power2.out", immediateRender: false }, t + 0.1);
      tl.fromTo(fl, { skewY: -4 }, { skewY: 5, duration: 0.45, yoyo: true, repeat: rep(T, 0.45, 0.8), ease: "sine.inOut", immediateRender: false }, t + 0.8);
      if (tipo.includes("pirata")) {
        const x = P(g, "M-40 -50L84 60M84 -50L-40 60", { stroke: VERM, w: 4 });
        traco(tl, x, t + T.d * 0.55, 0.35, "power2.out");
        KIT.cue(t + T.d * 0.55, "tique", -10);
      }
    },
    bussola(g, T) {
      const { tl, t } = T;
      C(g, 0, 0, 52, { fill: "#1c1812", w: 3 });
      C(g, 0, 0, 44, { fill: "none", w: 1.2 });
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8, r1 = i % 4 === 0 ? 34 : 40;
        P(g, `M${Math.sin(a) * r1} ${-Math.cos(a) * r1}L${Math.sin(a) * 44} ${-Math.cos(a) * 44}`, { w: 1.4 });
      }
      TX(g, 0, -26, "N", 15, { cor: ACENTO, peso: 700 });
      const ag = G(g);
      P(ag, "M0 -38L7 0L0 38L-7 0Z", { fill: PRETO, w: 1.8 });
      P(ag, "M0 -38L7 0L-7 0Z", { fill: ACENTO, stroke: ACENTO, w: 1 });
      C(ag, 0, 0, 3.4, { fill: TINTA });
      ori(ag, 0, 0);
      tl.fromTo(ag, { rotation: 130 }, { rotation: 0, duration: 1.4, ease: "elastic.out(1,0.35)", immediateRender: false }, t + 0.1);
      tl.to(ag, { rotation: 6, duration: 0.7, yoyo: true, repeat: rep(T, 0.7, 1.6), ease: "sine.inOut" }, t + 1.6);
    },
    ampulheta(g, T) {
      const { tl, t } = T;
      const giro = G(g);
      P(giro, "M-34 -58H34M-34 58H34", { w: 4 });
      P(giro, "M-28 -58Q-28 -14 0 0Q-28 14 -28 58M28 -58Q28 -14 0 0Q28 14 28 58", { w: 2.4 });
      const cima = P(giro, "M-22 -52H22Q22 -26 3 -4H-3Q-22 -26 -22 -52Z", { fill: ACENTO, stroke: null, op: 0.9 });
      const baixo = P(giro, "M-24 52H24Q20 30 0 20Q-20 30 -24 52Z", { fill: ACENTO, stroke: null, op: 0.9 });
      const fio = P(giro, "M0 -2V46", { stroke: ACENTO, w: 2 });
      ori(giro, 0, 0);
      ori(cima, 0, -4);
      ori(baixo, 0, 52);
      tl.set(cima, { scaleY: 0 }, t);
      tl.set(baixo, { scaleY: 1 }, t);
      tl.to(giro, { rotation: 180, duration: 0.55, ease: "power2.inOut" }, t + 0.1);
      tl.set(giro, { rotation: 0 }, t + 0.66);      // ampulheta é simétrica: 180° = 0° com a areia trocada
      tl.set(cima, { scaleY: 1 }, t + 0.66);
      tl.set(baixo, { scaleY: 0.05 }, t + 0.66);
      tl.to(cima, { scaleY: 0.04, duration: Math.max(1, T.d - 0.9), ease: "none" }, t + 0.7);
      tl.to(baixo, { scaleY: 1, duration: Math.max(1, T.d - 0.9), ease: "none" }, t + 0.7);
      oc(fio);
      tl.fromTo(fio, { opacity: 0 }, { opacity: 1, duration: 0.1, immediateRender: false }, t + 0.7);
    },
    interrogacao(g, T) {
      const { tl, t } = T;
      const q = TX(g, 0, 36, "?", 130, { cor: ACENTO, peso: 700, fonte: "var(--k-display-familia)" });
      const halo = C(g, 0, 0, 40, { fill: "none", stroke: ACENTO, w: 1.4 });
      halo.setAttribute("opacity", 0.5);
      ori(q, 0, 36);
      tl.fromTo(q, { scale: 0.2, rotation: -12 }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(2.4)", immediateRender: false }, t);
      tl.to(q, { y: -6, duration: 0.7, yoyo: true, repeat: rep(T, 0.7, 0.6), ease: "sine.inOut" }, t + 0.6);
      tl.fromTo(halo, { attr: { r: 20 }, opacity: 0.7 }, { attr: { r: 62 }, opacity: 0, duration: 1.0, repeat: rep(T, 1.0), ease: "power2.out",
        immediateRender: false }, t + 0.2);
      KIT.cue(t, "ping", -10);
    },
    moeda(g, T, o) {
      const { tl, t } = T;
      const m = G(g);
      const e = svg("ellipse", { cx: 0, cy: 0, rx: 40, ry: 40, fill: "#2a251c", stroke: TINTA, "stroke-width": 3 });
      m.appendChild(e);
      C(m, 0, 0, 31, { fill: "none", w: 1.4 });
      TX(m, 0, 13, "$", 44, { cor: LUZ, peso: 700, fonte: "var(--k-display-familia)" });
      ori(m, 0, 0);
      tl.fromTo(m, { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "bounce.out", immediateRender: false }, t);
      tl.fromTo(m, { scaleX: 1 }, { scaleX: 0.12, duration: 0.3, yoyo: true, repeat: rep(T, 0.6, 0.5), ease: "sine.inOut", immediateRender: false }, t + 0.5);
      if (o.texto) {
        const r = TX(g, 0, 70, String(o.texto), 20, { cor: ACENTO, peso: 700 });
        oc(r);
        vis(tl, r, t + 0.5, 0.3);
      }
      KIT.cue(t + 0.3, "tique", -10);
    },
    barril(g, T) {
      const { tl, t } = T;
      const b = G(g);
      P(b, "M-30 -46Q-42 0 -30 46H30Q42 0 30 -46Z", { fill: "#2a251c" });
      HACH(b, "M0 -46V46H30Q42 0 30 -46Z");
      P(b, "M-34 -26Q0 -18 34 -26M-38 0Q0 8 38 0M-34 26Q0 34 34 26", { w: 2.4 });
      P(b, "M-30 -46Q0 -54 30 -46", { w: 2 });
      ori(b, 0, 46);
      tl.fromTo(b, { rotation: -4 }, { rotation: 4, duration: 0.5, yoyo: true, repeat: rep(T, 0.5), ease: "sine.inOut", immediateRender: false }, t);
      const gota = P(g, "M34 4q4 6 0 10q-4 -4 0 -10Z", { fill: ACENTO, stroke: ACENTO, w: 1 });
      oc(gota);
      tl.fromTo(gota, { opacity: 1, y: 0 }, { opacity: 0, y: 44, duration: 0.8, repeat: rep(T, 0.8, 0.4), ease: "power1.in", immediateRender: false }, t + 0.4);
    },
    mala(g, T) {
      const { tl, t } = T;
      const m = G(g, "translate(0 6)");
      P(m, "M-14 -30V-42Q-14 -48 -8 -48H8Q14 -48 14 -42V-30", { w: 3 });
      R(m, -46, -30, 92, 62, { rx: 8, fill: "#2a251c" });
      HACH(m, "M0 -30H46V32H0Z");
      P(m, "M-46 -4H46M-20 -30V32M20 -30V32", { w: 1.6, op: 0.8 });
      R(m, -8, -10, 16, 14, { rx: 2, fill: ACENTO, stroke: TINTA, w: 1.4 });
      ori(m, 0, 32);
      tl.fromTo(m, { y: -50, opacity: 0, rotation: -10 }, { y: 0, opacity: 1, rotation: 0, duration: 0.5, ease: "bounce.out", immediateRender: false }, t);
      tl.to(m, { rotation: 2.5, duration: 0.4, yoyo: true, repeat: rep(T, 0.4, 0.6), ease: "sine.inOut" }, t + 0.6);
      KIT.cue(t + 0.3, "tique", -10);
    },
    jornal(g, T, o) {
      const { tl, t } = T;
      const jn = G(g, "rotate(-4)");
      R(jn, -50, -56, 100, 112, { fill: "#d9cdb0", stroke: PRETO, w: 1.6 });
      R(jn, -46, -52, 92, 104, { fill: "none", stroke: PRETO, w: 1 });
      P(jn, "M-40 -38H40", { stroke: PRETO, w: 4 });
      TX(jn, 0, -42, String(o.texto || "EXTRA").toUpperCase().slice(0, 14), 11, { cor: PRETO, peso: 700, sp: 1 });
      for (let i = 0; i < 5; i++) P(jn, `M-40 ${-20 + i * 11}H${i === 0 ? 40 : -6}M${6} ${-9 + i * 11}H40`, { stroke: PRETO, w: 1.3, op: 0.8 });
      R(jn, -40, -24, 38, 28, { fill: "url(#k-hach)", stroke: PRETO, w: 1 });
      ori(jn, 0, 0);
      tl.fromTo(jn, { scale: 0.2, rotation: -50, opacity: 0 }, { scale: 1, rotation: -4, opacity: 1, duration: 0.5, ease: "back.out(1.6)", immediateRender: false }, t);
      tl.to(jn, { y: -4, duration: 0.8, yoyo: true, repeat: rep(T, 0.8, 0.6), ease: "sine.inOut" }, t + 0.6);
      KIT.cue(t, "whoosh", -12);
    },
    relogio(g, T) {
      const { tl, t } = T;
      C(g, 0, 0, 50, { fill: "#1c1812", w: 3.4 });
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6, r = i % 3 === 0 ? 36 : 42;
        P(g, `M${Math.sin(a) * r} ${-Math.cos(a) * r}L${Math.sin(a) * 46} ${-Math.cos(a) * 46}`, { w: 1.6 });
      }
      const h = G(g), m = G(g);
      P(h, "M0 4V-26", { w: 4 });
      P(m, "M0 6V-38", { w: 2.6, stroke: ACENTO });
      C(g, 0, 0, 3.6, { fill: TINTA });
      ori(h, 0, 0);
      ori(m, 0, 0);
      tl.fromTo(m, { rotation: 0 }, { rotation: 300, duration: T.d, ease: "none", immediateRender: false }, t);
      tl.fromTo(h, { rotation: 20 }, { rotation: 45, duration: T.d, ease: "none", immediateRender: false }, t);
      tl.to(g, { rotation: 1.5, duration: 0.08, yoyo: true, repeat: 5, immediateRender: false }, t + T.d * 0.72);   // ponteiro/relógio treme ao final
    },
    navio(g, T) {
      const { tl, t } = T;
      const n = G(g, "translate(0 -6)");
      const v = desenhaNavio(n);
      ori(n, 0, 34);
      tl.fromTo(n, { rotation: -5, y: 0 }, { rotation: 5, y: 3, duration: 1.0, yoyo: true, repeat: rep(T, 1.0), ease: "sine.inOut", immediateRender: false }, t);
      for (const [i, s] of [v.v1, v.v2, v.v3].entries()) {
        ori(s, i === 2 ? 26 : -14, -46);
        tl.fromTo(s, { skewY: -2 }, { skewY: 3, duration: 0.5, yoyo: true, repeat: rep(T, 0.5), ease: "sine.inOut", immediateRender: false }, t + i * 0.1);
      }
      P(g, "M-64 44Q-48 36 -32 44T0 44T32 44T64 44", { w: 1.8, op: 0.8 });
    },
    check(g, T) {
      const { tl, t } = T;
      const c = C(g, 0, 0, 40, { fill: "none", stroke: ACENTO, w: 3 });
      const v = P(g, "M-20 2L-6 18L22 -18", { stroke: ACENTO, w: 7 });
      traco(tl, c, t, 0.4);
      traco(tl, v, t + 0.35, 0.4, "power3.out");
      tl.fromTo(g, { scale: 1 }, { scale: 1.08, duration: 0.25, yoyo: true, repeat: 1, immediateRender: false }, t + 0.7);
      KIT.cue(t + 0.4, "ping", -10);
    },
    cadeado(g, T) {
      const { tl, t } = T;
      const arco = G(g);
      P(arco, "M-20 -4V-26Q-20 -46 0 -46Q20 -46 20 -26V-4", { w: 6 });
      ori(arco, 20, -4);
      R(g, -34, -6, 68, 54, { rx: 6, fill: "#2a251c", w: 3 });
      HACH(g, "M0 -6H34V48H0Z");
      C(g, 0, 16, 6, { fill: ACENTO, stroke: TINTA, w: 1.4 });
      P(g, "M0 20V32", { w: 3.4 });
      tl.fromTo(arco, { y: -14 }, { y: 0, duration: 0.3, ease: "power3.in", immediateRender: false }, t + 0.4);
      tl.fromTo(arco, { rotation: -12 }, { rotation: 0, duration: 0.3, ease: "power3.in", immediateRender: false }, t + 0.4);
      tl.fromTo(g, { x: -2 }, { x: 2, duration: 0.05, repeat: 3, yoyo: true, immediateRender: false }, t + 0.7);
      tl.set(g, { x: 0 }, t + 0.95);
      KIT.cue(t + 0.7, "impacto", -12);
    },
    // ---------- noir (spec 2026-10-18): sem violência; a ameaça vem da carta, da porta, da noite
    carta(g, T) {
      const { tl, t } = T;
      R(g, -50, -10, 100, 62, { fill: "#2a251c" });
      const aba = G(g);                                                    // fechada aponta p/ baixo; scaleY -1 abre p/ cima
      P(aba, "M-50 -10L50 -10L0 28Z", { fill: PRETO });
      HACH(aba, "M0 -10L50 -10L0 28Z");
      const lacre = G(aba, "translate(0 22)");
      P(lacre, "M-8 -9Q0 -14 8 -9Q13 0 8 9Q0 14 -8 9Q-13 0 -8 -9Z", { fill: ACENTO, stroke: PRETO, w: 1.4 });
      P(lacre, "M-4 0H4M0 -4V4", { stroke: PRETO, w: 1.4, op: 0.6 });
      ori(aba, 0, -10);
      const lac2 = G(g, "translate(24 -2)");                               // o lacre rompido fica na folha
      P(lac2, "M-7 -8Q0 -12 7 -8Q11 0 7 8Q0 12 -7 8Q-11 0 -7 -8Z", { fill: ACENTO, stroke: PRETO, w: 1.2 });
      P(lac2, "M-3 0H3M0 -3V3", { stroke: PRETO, w: 1.2, op: 0.6 });
      oc(lac2);
      const fol = G(g);
      R(fol, -38, -40, 76, 52, { fill: "#d9cdb0", stroke: PRETO, w: 1.4 });
      [-30, -20, -10, 0].forEach((y, i) => traco(tl, P(fol, `M-28 ${y}Q-14 ${y - 3} 0 ${y}T${i % 2 ? 18 : 28} ${y}`, { stroke: PRETO, w: 1.6 }), t + 1.1 + i * 0.22, 0.3));
      oc(fol);
      fol.appendChild(lac2);
      P(g, "M-50 -10L0 28L50 -10V52H-50Z", { fill: "#1c1812" });
      HACH(g, "M0 28L50 -10V52H0Z");
      tl.fromTo(aba, { scaleY: 1 }, { scaleY: -1, duration: 0.5, ease: "power2.inOut", immediateRender: false }, t + 0.15);
      tl.fromTo(fol, { opacity: 0, y: 34 }, { opacity: 1, y: -18, duration: 0.65, ease: "power2.out", immediateRender: false }, t + 0.5);
      tl.to(fol, { y: -23, duration: 0.9, yoyo: true, repeat: rep(T, 0.9, 1.2), ease: "sine.inOut" }, t + 1.2);
      tl.to(lacre, { opacity: 0, duration: 0.15 }, t + 0.2);                // o lacre da aba some ao abrir; o da folha aparece
      ori(lac2, 0, 0);
      vis(tl, lac2, t + 0.9, 0.25);
      tl.to(lac2, { scale: 1.15, duration: 0.6, yoyo: true, repeat: rep(T, 0.6, 1.2), ease: "sine.inOut" }, t + 1.2);
      KIT.cue(t + 0.15, "whoosh", -14);
    },
    loja(g, T) {
      const { tl, t } = T;
      R(g, -58, -36, 88, 96, { fill: "#1c1812" });
      HACH(g, "M-14 -36H30V60H-14Z");
      R(g, -62, -48, 96, 14, { fill: "#2a251c", w: 2 });
      const luzes = [-50, -12].map((x) => {
        R(g, x, -26, 26, 22, { fill: "#0f0d0a", w: 1.8 });
        const l = R(g, x + 2, -24, 22, 18, { fill: LUZ, stroke: null });
        oc(l);
        P(g, `M${x + 13} -26V-4M${x} -15H${x + 26}`, { w: 1.2, op: 0.8 });
        return l;
      });
      R(g, -50, 24, 40, 36, { fill: "#0f0d0a", w: 1.8 });                  // vitrine
      const vit = R(g, -48, 26, 36, 32, { fill: LUZ, stroke: null });
      oc(vit);
      P(g, "M-48 42H-12M-30 26V58", { w: 1, op: 0.7 });
      R(g, -2, 24, 26, 36, { fill: "#2a251c", w: 1.8 });                   // porta
      C(g, 17, 44, 2, { fill: TINTA, stroke: null });
      const toldo = G(g);                                                  // toldo listrado
      for (let i = 0; i < 6; i++) {
        const x = -62 + i * 16;
        P(toldo, `M${x} 0H${x + 16}V14Q${x + 12} 20 ${x + 8} 14Q${x + 4} 20 ${x} 14Z`, { fill: i % 2 ? PRETO : ACENTO, w: 1.6 });
      }
      ori(toldo, -14, 0);
      const placa = G(g);
      P(placa, "M30 -10H72", { w: 3 });
      const sin = G(placa, "translate(56 -10)");
      P(sin, "M-12 0L-12 8M12 0L12 8", { w: 1.2 });
      R(sin, -18, 8, 36, 26, { fill: "#2a251c", w: 2 });
      TX(sin, 0, 28, "M", 20, { cor: ACENTO, peso: 700 });
      ori(sin, 0, 0);
      P(g, "M-70 60H80", { w: 1.6, op: 0.6 });
      tl.fromTo(luzes[0], { opacity: 0 }, { opacity: 0.85, duration: 0.5, immediateRender: false }, t + 0.5);
      tl.fromTo(luzes[1], { opacity: 0 }, { opacity: 0.85, duration: 0.5, immediateRender: false }, t + 1.1);
      tl.fromTo(vit, { opacity: 0 }, { opacity: 0.6, duration: 0.3, immediateRender: false }, t + 0.2);
      tl.to(vit, { opacity: 0.35, duration: 0.7, yoyo: true, repeat: rep(T, 0.7, 0.6), ease: "sine.inOut" }, t + 0.5);
      tl.fromTo(sin, { rotation: -9 }, { rotation: 9, duration: 0.8, yoyo: true, repeat: rep(T, 0.8), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(toldo, { skewX: -1.5 }, { skewX: 1.5, duration: 1.1, yoyo: true, repeat: rep(T, 1.1), ease: "sine.inOut", immediateRender: false }, t);
    },
    porta(g, T) {
      const { tl, t } = T;
      P(g, "M-70 60H70", { w: 2, op: 0.7 });
      const leque = P(g, "M-33 60L33 60L62 78H-62Z", { fill: LUZ, stroke: null });   // luz que vaza no chão
      oc(leque);
      R(g, -42, -64, 84, 124, { fill: "#1c1812" });
      R(g, -34, -56, 68, 112, { fill: "#2a251c", w: 1.6 });                // folha da porta (acaba a 4 px do chão)
      R(g, -24, -48, 48, 44, { fill: PRETO, w: 1.6 });
      HACH(g, "M0 -48H24V-4H0Z");
      R(g, -24, 6, 48, 42, { fill: PRETO, w: 1.6 });
      P(g, "M-18 14H18M-18 40H18", { w: 1, op: 0.5 });
      P(g, "M-34 -36H-38M-34 30H-38", { w: 3 });
      const macaneta = G(g);
      C(macaneta, 22, -2, 4.5, { fill: TINTA, stroke: PRETO, w: 1 });
      P(macaneta, "M22 -2H14", { w: 3 });
      ori(macaneta, 22, -2);
      const fresta = R(g, -33, 56, 66, 4, { fill: LUZ, stroke: null });
      oc(fresta);
      const pes = G(g);                                                    // sombras de pés cortando a luz
      R(pes, -16, 56, 10, 4, { fill: PRETO, stroke: null });
      R(pes, 6, 56, 10, 4, { fill: PRETO, stroke: null });
      oc(pes);
      ori(fresta, 0, 58);
      tl.fromTo(fresta, { opacity: 0, scaleX: 0.15 }, { opacity: 1, scaleX: 1, duration: 1.3, ease: "power2.out", immediateRender: false }, t + 0.3);
      tl.fromTo(leque, { opacity: 0 }, { opacity: 0.38, duration: 1.3, ease: "power2.out", immediateRender: false }, t + 0.3);
      tl.fromTo(macaneta, { rotation: 0 }, { rotation: 22, duration: 0.2, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }, t + 1.9);
      const pisca = (at) => { tl.fromTo(pes, { opacity: 0 }, { opacity: 1, duration: 0.08, immediateRender: false }, at); tl.to(pes, { opacity: 0, duration: 0.08 }, at + 0.7); };
      pisca(t + 1.3);
      pisca(t + 2.4);
      KIT.cue(t + 0.3, "tique", -12);
    },
    lua(g, T) {
      const { tl, t } = T;
      const halo = C(g, -8, 0, 80, { fill: "url(#k-halo)", stroke: null });
      halo.setAttribute("opacity", 0.3);
      const m = G(g, "translate(-10 0)");
      desenhaLua(m, {});
      ori(m, 0, 0);
      tl.fromTo(m, { rotation: -4, opacity: 0 }, { rotation: 4, opacity: 1, duration: 1.4, ease: "sine.inOut", yoyo: true, repeat: rep(T, 1.4), immediateRender: false }, t);
      tl.to(halo, { opacity: 0.6, duration: 0.9, yoyo: true, repeat: rep(T, 0.9), ease: "sine.inOut" }, t);
      [[44, -42, 9, 0.5], [60, 6, 7, 0.9], [36, 46, 6, 0.7], [-62, -52, 6, 0.6]].forEach(([x, y, r, per], i) => {
        const e = brilho(g, x, y, r, { fill: i === 0 ? LUZ : TINTA });
        ori(e, x, y);
        tl.fromTo(e, { scale: 0.25, opacity: 0.4 }, { scale: 1, opacity: 1, duration: per, yoyo: true, repeat: rep(T, per, 0.2 + i * 0.25), ease: "sine.inOut", immediateRender: false }, t + 0.2 + i * 0.25);
      });
    },
    notas(g, T) {
      const { t } = T;
      P(g, "M-70 66H70", { w: 1.2, op: 0.4 });
      [[-44, 0, 0, TINTA], [-14, 0.65, 1, ACENTO], [16, 1.3, 2, TINTA], [46, 1.95, 0, TINTA]].forEach(([x, at, tipo, cor]) => {
        flutua(T, g, x, t + at, { y0: 56, y1: -64, ciclo: 2.6, sway: 8, tipo, cor, esc: 1.15 });
      });
    },
    trompete(g, T) {
      const { tl, t } = T;
      const tr = G(g, "translate(-20 14) scale(0.78)");
      const { botoes } = desenhaTrompete(tr);
      ori(tr, 0, 10);
      tl.fromTo(tr, { rotation: -3 }, { rotation: 3, duration: 0.7, yoyo: true, repeat: rep(T, 0.7), ease: "sine.inOut", immediateRender: false }, t);
      botoes.forEach((b, i) => tl.fromTo(b, { y: 0 }, { y: 4, duration: 0.14 + i * 0.05, yoyo: true, repeat: rep(T, 0.14 + i * 0.05, 0.3), ease: "none", immediateRender: false }, t + 0.3 + i * 0.12));
      [0, 1, 2].forEach((i) => {                                           // ondas de som saindo da campânula
        const a = P(g, `M${46 + i * 10} -12Q${52 + i * 10} 0 ${46 + i * 10} 12`, { stroke: ACENTO, w: 2.2 });
        oc(a);
        tl.fromTo(a, { opacity: 0 }, { opacity: 1, duration: 0.3, yoyo: true, repeat: rep(T, 0.6, 0.2 + i * 0.2), immediateRender: false }, t + 0.2 + i * 0.2);
      });
      [[50, 0, 1, TINTA], [58, 0.8, 0, ACENTO], [44, 1.6, 2, TINTA]].forEach(([x, at, tipo, cor]) => {
        flutua(T, g, x, t + 0.3 + at, { y0: 10, y1: -64, ciclo: 2.4, sway: 6, tipo, cor, esc: 0.8 });
      });
      KIT.cue(t + 0.3, "ping", -14);
    },
    distintivo(g, T) {
      const { tl, t } = T, id = `kc${++uid}`;
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 24 : 56;
        pts.push(`${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`);
      }
      const forma = `M${pts.join("L")}Z`;
      const cp = svg("clipPath", { id });
      cp.appendChild(svg("path", { d: forma }));
      g.appendChild(cp);
      const b = G(g, "translate(0 4)");
      P(b, forma, { fill: "#2a251c", w: 3 });
      HACH(b, forma);
      for (let i = 0; i < 10; i += 2) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        C(b, Math.cos(a) * 56, Math.sin(a) * 56, 5.5, { fill: TINTA, w: 1.4 });
      }
      C(b, 0, 0, 17, { fill: PRETO, w: 2 });
      C(b, 0, 0, 11, { fill: "none", stroke: ACENTO, w: 1.6 });
      brilho(b, 0, 0, 8, { fill: ACENTO });
      const faixa = G(b);                                                  // brilho que varre a estrela (recortado nela)
      faixa.setAttribute("clip-path", `url(#${id})`);
      const luz = G(faixa, "rotate(25)");
      R(luz, -9, -90, 18, 180, { fill: LUZ, stroke: null }).setAttribute("opacity", 0.6);
      R(luz, 12, -90, 5, 180, { fill: LUZ, stroke: null }).setAttribute("opacity", 0.4);
      tl.fromTo(luz, { x: -90 }, { x: 90, duration: 1.1, ease: "power1.inOut", repeat: rep(T, 1.7, 0.4), repeatDelay: 0.6, immediateRender: false }, t + 0.4);
      ori(b, 0, 0);
      tl.fromTo(b, { rotation: -6, scale: 0.4, opacity: 0 }, { rotation: 0, scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)", immediateRender: false }, t);
      tl.to(b, { rotation: 4, duration: 1.0, yoyo: true, repeat: rep(T, 1.0, 0.6), ease: "sine.inOut" }, t + 0.6);
      [[0, -62, 7], [-54, -18, 5], [54, -18, 5]].forEach(([x, y, r], i) => {
        const e = brilho(g, x, y + 4, r, { fill: LUZ });
        ori(e, x, y + 4);
        tl.fromTo(e, { scale: 0.2, opacity: 0.3 }, { scale: 1, opacity: 1, duration: 0.45, yoyo: true, repeat: rep(T, 0.9, 0.5 + i * 0.3), ease: "sine.inOut", immediateRender: false }, t + 0.5 + i * 0.3);
      });
      KIT.cue(t + 0.4, "ping", -12);
    },
    vela(g, T) {
      const { tl, t } = T;
      const halo = C(g, 0, -26, 70, { fill: "url(#k-halo)", stroke: null });
      halo.setAttribute("opacity", 0.3);
      P(g, "M-36 68Q-36 58 -22 58H22Q36 58 36 68Z", { fill: "#2a251c" });
      P(g, "M-15 4Q-15 -2 -9 -2H9Q15 -2 15 4V58H-15Z", { fill: "#d9cdb0", stroke: TINTA });
      HACH(g, "M2 -2H9Q15 -2 15 4V58H2Z");
      const gota = P(g, "M-8 -1Q-8 14 -11 20Q-6 25 -4 18Q-3 8 -2 -1Z", { fill: "#d9cdb0", stroke: TINTA, w: 1.4 });
      ori(gota, -5, -1);
      tl.fromTo(gota, { scaleY: 0.45 }, { scaleY: 1, duration: Math.max(1.5, T.d - 0.4), ease: "sine.inOut", immediateRender: false }, t);
      P(g, "M0 -2V-10", { w: 2.2 });
      const ch = G(g, "translate(0 -10)");
      const ext = G(ch);
      P(ext, "M0 -38Q12 -20 8 -8Q5 0 0 0Q-5 0 -8 -8Q-12 -20 0 -38Z", { fill: LUZ, stroke: ACENTO, w: 1.6 });
      const int = G(ext);
      P(int, "M0 -22Q5 -12 3 -6Q0 -2 -3 -6Q-5 -12 0 -22Z", { fill: CREME, stroke: null });
      ori(ext, 0, 0);
      ori(int, 0, 0);
      tl.fromTo(ext, { skewX: -5, scaleY: 0.94 }, { skewX: 5, scaleY: 1.06, duration: 0.23, yoyo: true, repeat: rep(T, 0.23), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(int, { scaleY: 0.85, scaleX: 1.1 }, { scaleY: 1.1, scaleX: 0.9, duration: 0.31, yoyo: true, repeat: rep(T, 0.31), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(halo, { opacity: 0.25 }, { opacity: 0.55, duration: 0.37, yoyo: true, repeat: rep(T, 0.37), ease: "sine.inOut", immediateRender: false }, t);
    },
    // ---------- sítio (spec 2026-11-16)
    chamine(g, T) {
      const { tl, t } = T;
      P(g, "M-78 66H78", { w: 1.6, op: 0.6 });
      const casa = G(g, "translate(-6 66) scale(0.92)");
      const { jan } = desenhaCasa(casa);
      vis(tl, jan[1], t + 0.3, 0.3);
      tl.fromTo(jan[1], { opacity: 0.55 }, { opacity: 1, duration: 0.23, yoyo: true, repeat: rep(T, 0.23, 0.6), ease: "sine.inOut", immediateRender: false }, t + 0.6);
      for (let i = 0; i < 5; i++) {                                         // fumaça subindo da chaminé
        const f = C(g, 28, -50, 6, { fill: "#52432f", stroke: TINTA, w: 1.2 });
        oc(f);
        tl.fromTo(f, { x: 0, y: 0, scale: 0.6, opacity: 0.9 }, { x: -26 - i * 3, y: -34, scale: 2.1, opacity: 0, duration: 1.8, repeat: rep(T, 1.8, i * 0.36), ease: "power1.out", immediateRender: false }, t + i * 0.36);
      }
    },
    vaca(g, T) {
      const { tl, t } = T;
      P(g, "M-78 56H78", { w: 1.6, op: 0.6 });
      P(g, "M-60 56Q-50 44 -40 56M30 56Q42 46 52 56", { w: 1.2, op: 0.5 });    // feno no chão
      const v = G(g, "translate(10 56)");
      const { cab, rabo } = desenhaVaca(v);
      ori(cab, -42, -42);
      ori(rabo, 54, -14);
      tl.fromTo(cab, { rotation: -4 }, { rotation: 7, duration: 0.8, yoyo: true, repeat: rep(T, 0.8), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(rabo, { rotation: -16 }, { rotation: 16, duration: 0.5, yoyo: true, repeat: rep(T, 0.5), ease: "sine.inOut", immediateRender: false }, t);
      [0, 1, 2].forEach((i) => {                                            // mugido baixo
        const a = P(g, `M${-62 - i * 8} ${-4 - i * 6}Q${-70 - i * 9} ${8} ${-62 - i * 8} ${20 + i * 6}`, { stroke: ACENTO, w: 2 });
        oc(a);
        tl.fromTo(a, { opacity: 0 }, { keyframes: { opacity: [0, 0.8, 0], easeEach: "none" }, duration: 1.4, repeat: rep(T, 1.4, 0.4 + i * 0.2), immediateRender: false }, t + 0.4 + i * 0.2);
      });
    },
    cao(g, T) {
      const { tl, t } = T;
      P(g, "M-78 50H78", { w: 1.6, op: 0.6 });
      const mov = G(g), c = G(mov, "translate(-20 50)");
      const { cab, rabo } = desenhaCao(c);
      ori(cab, 24, -20);
      ori(rabo, -26, -26);
      tl.fromTo(mov, { x: -14 }, { x: 22, duration: 1.2, yoyo: true, repeat: rep(T, 1.2), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(cab, { rotation: -4 }, { rotation: 8, duration: 0.18, yoyo: true, repeat: rep(T, 0.18), ease: "sine.inOut", immediateRender: false }, t);
      tl.fromTo(rabo, { rotation: -10 }, { rotation: 10, duration: 0.3, yoyo: true, repeat: rep(T, 0.3), ease: "sine.inOut", immediateRender: false }, t);
      const q = TX(g, 46, -26, "?", 40, { cor: ACENTO });
      oc(q);
      vis(tl, q, t + Math.min(1.2, T.d * 0.5), 0.3);
    },
    corda(g, T) {
      const { tl, t } = T;
      R(g, -74, -72, 148, 14, { fill: "#2a251c", w: 2 });
      HACH(g, "M-74 -72H74V-58H-74Z");
      const r = G(g);
      P(r, "M0 -58Q6 -20 0 10Q-6 36 0 58", { w: 6, stroke: "#52432f" });
      const tr = P(r, "M0 -58Q6 -20 0 10Q-6 36 0 58", { w: 2, stroke: TINTA });
      tr.setAttribute("stroke-dasharray", "4 5");
      C(r, 0, 60, 6, { fill: "#52432f", stroke: TINTA, w: 1.6 });
      ori(r, 0, -58);
      tl.fromTo(r, { rotation: -7 }, { rotation: 7, duration: 1.3, yoyo: true, repeat: rep(T, 1.3), ease: "sine.inOut", immediateRender: false }, t);
      P(g, "M-60 74Q-20 66 20 72Q50 76 70 70", { w: 1.4, op: 0.5 });       // palha no chão
    },
    telha(g, T) {
      const { tl, t } = T;
      const luz = R(g, -14, -10, 28, 20, { fill: LUZ, stroke: null });
      oc(luz);
      let solta = null;
      for (let lin = 0; lin < 5; lin++) for (let col = 0; col < 5; col++) {
        const x = -70 + col * 28 + (lin % 2 ? 14 : 0), y = -50 + lin * 20;
        if (x > 60) continue;
        const tg = G(g);
        P(tg, `M${x} ${y}H${x + 28}V${y + 16}Q${x + 14} ${y + 24} ${x} ${y + 16}Z`, { fill: lin === 2 && col === 2 ? "#52432f" : "#2a251c", w: 1.6 });
        if (lin === 2 && col === 2) solta = tg;
      }
      ori(solta, 0, 0);
      tl.fromTo(solta, { x: 0, y: 0, rotation: 0 }, { x: 18, y: 26, rotation: 14, duration: 0.7, ease: "power2.inOut", immediateRender: false }, t + 0.5);
      vis(tl, luz, t + 0.7, 0.3);
      tl.fromTo(luz, { opacity: 0.6 }, { opacity: 1, duration: 0.5, yoyo: true, repeat: rep(T, 0.5, 1.1), ease: "sine.inOut", immediateRender: false }, t + 1.1);
      KIT.cue(t + 0.5, "tique", -12);
    },
    sino(g, T) {
      const { tl, t } = T;
      P(g, "M-40 -66H40", { w: 4 });
      const s = G(g);
      P(s, "M0 -66V-56", { w: 3 });
      P(s, "M-10 -56Q-30 -52 -32 -10Q-34 14 -48 22H48Q34 14 32 -10Q30 -52 10 -56Z", { fill: "#2a251c", w: 2.4 });
      HACH(s, "M0 -56Q30 -52 32 -10Q34 14 48 22H0Z");
      const bad = C(s, 0, 30, 7, { fill: ACENTO, stroke: TINTA, w: 1.4 });
      void bad;
      ori(s, 0, -66);
      tl.fromTo(s, { rotation: -16 }, { rotation: 16, duration: 0.7, yoyo: true, repeat: rep(T, 0.7), ease: "sine.inOut", immediateRender: false }, t);
      [-1, 1].forEach((lado) => [0, 1].forEach((i) => {
        const a = P(g, `M${lado * (56 + i * 10)} ${-20}Q${lado * (66 + i * 12)} ${0} ${lado * (56 + i * 10)} ${20}`, { stroke: ACENTO, w: 2 });
        oc(a);
        tl.fromTo(a, { opacity: 0 }, { keyframes: { opacity: [0, 0.9, 0], easeEach: "none" }, duration: 1.4, repeat: rep(T, 1.4, 0.35 + i * 0.15), immediateRender: false }, t + 0.35 + i * 0.15 + (lado > 0 ? 0.7 : 0));
      }));
      KIT.cue(t + 0.35, "ping", -14);
    },
    aviao(g, T) {
      const { tl, t } = T;
      P(g, "M-78 64H-54V44H-40V64H-20V36H-4V64H16V48H34V64H52V40H64V64H78", { w: 1.8, fill: PRETO });
      const a = G(g);
      P(a, "M-30 0H30L40 -4L30 -8H-22L-34 -18H-40L-34 -4Z", { fill: "#2a251c", w: 2 });
      P(a, "M-6 -4L-20 10H-12L6 -4Z", { fill: "#2a251c", w: 1.6 });
      tl.fromTo(a, { x: -120, y: -48 }, { x: 120, y: -54, duration: T.d, ease: "none", immediateRender: false }, t);
      [0.25, 0.45, 0.65].forEach((f, i) => {
        const x0 = -120 + 240 * f;
        const bo = R(g, x0 - 2, -46, 4, 9, { fill: TINTA, stroke: null });
        oc(bo);
        tl.fromTo(bo, { opacity: 1, y: 0 }, { y: 96, duration: 0.7, ease: "power1.in", immediateRender: false }, t + T.d * f);
        tl.set(bo, { opacity: 0 }, t + T.d * f + 0.7);
        const fl = C(g, x0, 56, 6, { fill: LUZ, stroke: ACENTO, w: 1.6 });
        oc(fl);
        tl.fromTo(fl, { opacity: 0.9, attr: { r: 4 } }, { opacity: 0, attr: { r: 26 }, duration: 0.6, ease: "power2.out", immediateRender: false }, t + T.d * f + 0.7);
        void i;
      });
      KIT.cue(t + 0.1, "whoosh", -12);
    },
  };

  // ---------- beat detalhe: caixa HUD com o ícone; fixo na tela, no ponto do mapa ou preso ao navio do tema
  const V = document.documentElement.dataset.aspecto === "9:16";
  const TAM = 360, DUR_PADRAO = 2.5;
  const LADO = V ? { esq: 360, centro: 360, dir: 360 } : { esq: 120, centro: (1920 - TAM) / 2, dir: 1920 - 120 - TAM };

  BEATS.detalhe = (ctx, b) => {
    const f = ICONES[b.modelo];
    if (!f) throw new Error(`detalhe: ícone sem implementação: ${b.modelo}`);
    defs();
    const { tl } = ctx.c, d = b.dur || DUR_PADRAO, esc = b.escala || 1, S = TAM * esc;
    const box = el("div", "i-box");
    Object.assign(box.style, { width: `${S}px`, height: `${S}px` });
    const s = svg("svg", { viewBox: "-80 -80 160 160", width: "100%", height: "100%" });
    s.style.filter = "url(#k-tremor)";
    box.appendChild(s);
    ctx.hud.appendChild(box);
    f(G(s), { tl, t: b.at, d }, { texto: b.texto });
    const sobre = b.sobre || "tela";
    if (sobre === "mapa" && ctx.pts[b.ponto]) {
      const [x, y] = ctx.pts[b.ponto];
      ctx.ancoras.push([box, x, y, -S / 2, -S * 0.62]);
    } else if (sobre === "navio") {
      const i = b.alvo || 0;
      KIT.pintor((t) => {
        if (t < b.at - 0.1 || t > b.at + d + 0.1) return;
        const n = ctx.navios && ctx.navios[i], q = n ? n(t) : [W2(), 330];
        box.style.left = `${(q[0] - S / 2).toFixed(1)}px`;
        box.style.top = `${(q[1] - S * 0.62).toFixed(1)}px`;
      });
    } else {
      const lado = b.lado || "esq";
      Object.assign(box.style, { left: `${(V ? (1080 - S) / 2 : LADO[lado] - (S - TAM) / 2)}px`, top: `${V ? 1050 - (S - TAM) / 2 : 1080 - S - 100}px` });
    }
    tl.fromTo(box, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(1.8)", immediateRender: false }, b.at);
    tl.to(box, { opacity: 0, scale: 0.9, duration: 0.3 }, b.at + d - 0.3);
    (window.__marcas = window.__marcas || []).push({ id: ctx.cena.id, rotulo: `detalhe ${b.modelo}`, t: b.at + d * 0.5 });
    return b.at + d;
  };
  const W2 = () => (V ? 540 : 960);

  window.__icones = ICONES;
  window.__tinta = { TINTA, PRETO, ACENTO, VERM, LUZ, CREME, A, G, P, C, R, TX, HACH, oc, ori, vis, some, traco, rep, NUM, defs, desenhaNavio, desenhaLua, desenhaTrompete, nota, flutua, brilho, rnd,
    nevar, desenhaBarraca, desenhaPinheiro, desenhaChama, trefolio, desenhaCasa, desenhaVaca, desenhaCao };
})();
