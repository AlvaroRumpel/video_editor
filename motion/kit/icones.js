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
    d.append(pat, f);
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

  // ---------- ícones: (g, T = {tl, t, d}, o = {texto}) → desenha em g e agenda a animação em T.tl
  const ICONES = {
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
  window.__tinta = { TINTA, PRETO, ACENTO, VERM, LUZ, CREME, A, G, P, C, R, TX, HACH, oc, ori, vis, some, traco, rep, NUM, defs, desenhaNavio };
})();
