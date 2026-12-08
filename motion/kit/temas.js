/* Beat "tema": animação longa ligada ao assunto da cena (não à palavra), sobre o fundo com a câmera mais lenta.
   Carregado depois do icones.js. Cada modelo é função pura do tempo absoluto (t0 + deslocamentos), então um tema
   que atravessa cenas é reconstruído na camada de cada cena com os mesmos tempos e não reinicia nada.
   Tudo temporal em ctx.c.tl / KIT.pintor, nunca onUpdate. */
(() => {
  "use strict";
  const { el, svg, BEATS, V, clamp, easeIO, fmt, caminho } = window.__doc;
  const K = window.__tinta, ICONES = window.__icones;
  const { TINTA, PRETO, ACENTO, LUZ, CREME, G, P, C, R, TX, HACH, oc, ori, vis, traco, defs } = K;
  let uid = 0;

  const CSS = `
.t-box{position:absolute;background:radial-gradient(ellipse at 50% 55%,rgba(11,10,8,.72),rgba(11,10,8,0) 74%)}
.t-box.cheio{background:rgba(11,10,8,.74)}
.t-box svg{position:absolute;inset:0;overflow:visible}`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));

  const BOX = V ? { esq: [80, 380, 920, 690], dir: [80, 380, 920, 690], centro: [80, 380, 920, 690], cheio: [0, 0, 1080, 1920] }
                : { esq: [60, 190, 860, 645], dir: [1000, 190, 860, 645], centro: [380, 150, 1160, 870], cheio: [0, 0, 1920, 1080] };

  const { rnd } = K;
  const NUM_ = (s, padrao) => { const n = parseInt(String(s == null ? "" : s).replace(/\D/g, ""), 10); return Number.isFinite(n) && n > 0 ? n : padrao; };
  const LOOP = (ciclo) => Math.ceil(27 / ciclo);               // repetições de um laço que cobrem os 25 s máximos de um tema
  const estrelas = (S, g, pts) => pts.forEach(([x, y, r], i) => {   // céu: estrelas de 4 pontas que cintilam em ritmos diferentes
    const e = K.brilho(g, x, y, r, { fill: i % 3 ? TINTA : LUZ });
    ori(e, x, y);
    S.tl.fromTo(e, { scale: 0.3, opacity: 0.35 }, { scale: 1, opacity: 1, duration: 0.6 + rnd(i) * 0.8, yoyo: true, repeat: LOOP(0.6), ease: "sine.inOut", immediateRender: false },
      S.at(0.1 + rnd(i + 9) * 1.2));
  });
  const luaGrande = (S, g, x, y, esc) => {                      // lua crescente com halo em acento
    const halo = C(g, x, y, esc * 100, { fill: "url(#k-halo)", stroke: null });
    halo.setAttribute("opacity", 0);
    const m = G(g, `translate(${x} ${y}) scale(${esc})`);
    K.desenhaLua(m);
    oc(m);
    vis(S.tl, m, S.at(0.3), 0.7);
    S.tl.fromTo(halo, { opacity: 0.25 }, { opacity: 0.55, duration: 1.3, yoyo: true, repeat: LOOP(1.3), ease: "sine.inOut", immediateRender: false }, S.at(0.3));
  };
  const janela = (g, x, y, w, h) => {                           // moldura + vidro aceso (nasce apagado) + vulto sem rosto (nasce oculto) + caixilho
    R(g, x, y, w, h, { fill: "#0f0d0a", w: 1.6 });
    const luz = R(g, x + 2, y + 2, w - 4, h - 4, { fill: LUZ, stroke: null });
    oc(luz);
    const fig = G(g), cx = x + w / 2;
    C(fig, cx, y + h * 0.4, 5.4, { fill: PRETO, stroke: null });
    P(fig, `M${cx - 10} ${y + h - 2}Q${cx - 10} ${y + h * 0.62} ${cx} ${y + h * 0.62}Q${cx + 10} ${y + h * 0.62} ${cx + 10} ${y + h - 2}Z`, { fill: PRETO, stroke: null });
    oc(fig);
    P(g, `M${cx} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}`, { w: 1, op: 0.7 });
    return { luz, fig };
  };

  const sitioSotao = (S) => {                                                        // corte do sótão: palha marcada, corda, telhas fora, luz de lanterna procurando, passos
      const { tl, g } = S;
      R(g, 96, 480, 608, 110, { fill: PRETO, w: 2.4 });                 // a casa embaixo do sótão
      HACH(g, "M400 480H704V590H400Z");
      for (const x of [150, 300, 470, 620]) R(g, x, 508, 40, 46, { fill: "#0f0d0a", w: 1.6 });
      R(g, 560, 120, 34, 120, { fill: PRETO, w: 2.4 });                  // chaminé
      P(g, "M60 480L400 110L740 480Z", { fill: "#14110d", w: 3 });
      P(g, "M120 480L400 176L680 480", { w: 1.2, op: 0.4 });
      for (let i = 1; i < 12; i++) {                                     // fiadas de telha nas duas águas
        const f = i / 12, y = 110 + 370 * f;
        P(g, `M${400 - 340 * f} ${y}l-18 -6M${400 + 340 * f} ${y}l18 -6`, { stroke: CREME, w: 2, op: 0.5 });
      }
      P(g, "M40 480H760", { w: 6 });
      HACH(g, "M40 480H760V500H40Z");
      for (const x of [230, 400, 570]) P(g, `M${x} 480V${x === 400 ? 116 : 300}`, { w: 2, op: 0.5 });
      const telhas = [[560, 286], [610, 340]].map(([x, y], i) => {          // duas telhas fora do lugar
        const vao = P(g, `M${x - 14} ${y - 15}L${x + 14} ${y + 15}`, { stroke: LUZ, w: 9 });
        oc(vao);
        vis(tl, vao, S.at(2.2 + i * 1.4), 0.4);
        return vao;
      });
      void telhas;
      g.appendChild(svg("ellipse", { cx: 190, cy: 468, rx: 110, ry: 20, fill: "#52432f", stroke: TINTA, "stroke-width": 1.6 }));
      HACH(g, "M80 468H300V488H80Z");
      const marca = g.appendChild(svg("ellipse", { cx: 196, cy: 462, rx: 52, ry: 8, fill: "#1c1812", stroke: null }));
      oc(marca);
      vis(tl, marca, S.at(1.2), 0.6);
      const corda = G(g);
      P(corda, "M500 300Q508 390 500 480V560", { w: 6, stroke: "#52432f" });
      ori(corda, 500, 300);
      tl.fromTo(corda, { rotation: -3 }, { rotation: 3, duration: 1.6, yoyo: true, repeat: LOOP(1.6), ease: "sine.inOut", immediateRender: false }, S.at(0.4));
      R(g, 470, 478, 60, 6, { fill: "#0b0a08", stroke: null });
      const luz = G(g);
      C(luz, 0, 0, 70, { fill: "url(#k-halo)", stroke: null }).setAttribute("opacity", 0.75);
      C(luz, 0, 0, 6, { fill: LUZ, stroke: ACENTO, w: 1.6 });
      oc(luz);
      vis(tl, luz, S.at(0.8), 0.4);
      tl.fromTo(luz, { x: 330, y: 470 }, { keyframes: { x: [330, 330, 180, 600, 330], y: [470, 420, 410, 420, 470], easeEach: "sine.inOut" }, duration: 9.6, repeat: LOOP(9.6), immediateRender: false }, S.at(0.8));
      for (let i = 0; i < 6; i++) {                                         // passos ouvidos (marcas que acendem e somem)
        const x = 640 - i * 70, p = P(g, `M${x - 10} 456Q${x} 444 ${x + 10} 456`, { stroke: ACENTO, w: 2.4 });
        oc(p);
        tl.fromTo(p, { opacity: 0 }, { keyframes: { opacity: [0, 1, 0], easeEach: "none" }, duration: 1.2, repeat: LOOP(6), repeatDelay: 4.8, immediateRender: false }, S.at(1.6 + i * 0.6));
      }
      S.navio = () => S.pos(400, 300);
    };

  // ---------- modelos: (S) => void. S.g = <g> em 800x600; S.at(rel) = t0 + rel; S.pos(x, y) = ponto da caixa em px de tela
  const MODELOS = {
    corte_brigue(S) {
      const { tl, g, b } = S, v = b.var || "luzes";
      const mar = P(g, "M60 392H740", { w: 1.4, op: 0.5 });
      mar.setAttribute("stroke-dasharray", "10 8");
      // mastros e velas
      for (const x of [300, 540]) P(g, `M${x} 292V70`, { w: 3 });
      for (const [x, y0, y1] of [[300, 90, 190], [300, 200, 280], [540, 100, 195], [540, 205, 285]]) {
        P(g, `M${x - 78} ${y0}Q${x} ${y0 + 18} ${x + 78} ${y0}V${y1}Q${x} ${y1 + 16} ${x - 78} ${y1}Z`, { fill: PRETO, w: 2 });
        HACH(g, `M${x} ${y0 + 9}Q${x + 40} ${y0 + 12} ${x + 78} ${y0}V${y1}Q${x + 40} ${y1 + 10} ${x} ${y1 + 16}Z`);
      }
      P(g, "M700 292L760 262M300 70V58M540 70V58", { w: 2.4 });
      // casco
      P(g, "M110 292H690Q725 292 760 262L704 428Q690 470 640 470H190Q140 470 130 428Z", { fill: PRETO, w: 3.4 });
      HACH(g, "M400 292H690Q725 292 760 262L704 428Q690 470 640 470H400Z");
      // compartimentos (cabine à popa, alojamentos, despensa; porão embaixo)
      const comp = [[132, 252], [252, 478], [478, 692]];
      P(g, "M252 292V384M478 292V384M120 384H712", { w: 2 });
      // bote no convés (some em `agua`)
      const bote = G(g);
      P(bote, "M382 290Q420 268 470 290Z", { fill: "#2a251c", w: 2.4 });
      P(bote, "M392 282H462", { w: 1.4 });
      P(g, "M376 292V262Q376 252 388 252M476 292V262Q476 252 464 252", { w: 2.6 });
      const cabos = [[388, 252], [464, 252]].map(([x, y]) => {
        const c = P(g, `M${x} ${y}Q${x + 4} ${y + 14} ${x} ${y + 26}`, { w: 1.6 });
        ori(c, x, y);
        tl.fromTo(c, { rotation: -10 }, { rotation: 10, duration: 0.9, yoyo: true, repeat: 40, ease: "sine.inOut", immediateRender: false }, S.at(0.4));
        oc(c);
        return c;
      });
      // luzes dos compartimentos
      const luzes = comp.map(([x0, x1]) => {
        const l = R(g, x0 + 5, 298, x1 - x0 - 10, 80, { fill: LUZ, stroke: null });
        l.setAttribute("opacity", 0);
        return l;
      });
      const nomes = b.rotulos || [];
      comp.forEach(([x0, x1], i) => {
        const r = TX(g, (x0 + x1) / 2, 352, String(nomes[i] || "").toUpperCase(), 17, { cor: PRETO, peso: 700, sp: 1 });
        oc(r);
        r.dataset.l = i;
      });
      const rotulos = [...g.querySelectorAll("text[data-l]")];
      if (v === "luzes") {
        luzes.forEach((l, i) => {
          tl.fromTo(l, { opacity: 0 }, { opacity: 0.55, duration: 0.5, immediateRender: false }, S.at(1.2 + i * 1.1));
          tl.fromTo(rotulos[i], { opacity: 0 }, { opacity: 1, duration: 0.4, immediateRender: false }, S.at(1.4 + i * 1.1));
          KIT.cue(S.at(1.2 + i * 1.1), "tique", -10);
        });
      }
      if (v === "agua") {
        luzes.forEach((l) => tl.set(l, { opacity: 0.2 }, S.at(0.1)));
        const id = `kw${++uid}`;
        const cp = svg("clipPath", { id });
        cp.appendChild(svg("rect", { x: 134, y: 386, width: 566, height: 82 }));
        g.appendChild(cp);
        const agua = G(g);
        agua.setAttribute("clip-path", `url(#${id})`);
        const onda = G(agua);
        R(onda, 100, 0, 640, 120, { fill: ACENTO, stroke: null }).setAttribute("opacity", 0.3);
        P(onda, "M80 0q15 -10 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0", { w: 3, stroke: ACENTO });
        const subida = 72;
        gsap.set(onda, { y: 466 });
        tl.fromTo(onda, { y: 466 }, { y: 466 - subida, duration: 3.2, ease: "power2.out", immediateRender: false }, S.at(1.0));
        tl.fromTo(onda.children[1], { x: 0 }, { x: -30, duration: 1.1, repeat: 60, ease: "none", immediateRender: false }, S.at(1.0));
        // régua de 1 m ao lado da água
        const rg = G(g);
        P(rg, "M150 470V398", { w: 2.4, stroke: ACENTO });
        for (let i = 0; i <= 5; i++) P(rg, `M144 ${470 - i * 14.4}H156`, { w: 1.6, stroke: ACENTO });
        if (nomes[0]) TX(rg, 128, 440, String(nomes[0]), 20, { cor: ACENTO, peso: 700, ancora: "end" });
        oc(rg);
        vis(tl, rg, S.at(1.4), 0.4);
        // bote some: fica o suporte vazio, com os cabos soltos
        tl.to(bote, { opacity: 0, y: -10, duration: 0.7 }, S.at(3.4));
        cabos.forEach((c) => vis(tl, c, S.at(3.6), 0.3));
      } else {
        cabos.forEach((c) => c.setAttribute("opacity", 1));
      }
      if (v === "segundo_conves") {
        const l2 = P(g, "M126 337H706", { w: 3.4, stroke: ACENTO });
        traco(tl, l2, S.at(1.0), 1.2);
        const faixa = R(g, 134, 337, 566, 47, { fill: ACENTO, stroke: null });
        faixa.setAttribute("opacity", 0);
        tl.fromTo(faixa, { opacity: 0 }, { opacity: 0.18, duration: 0.6, immediateRender: false }, S.at(2.0));
        if (nomes[0]) {
          const r = TX(g, 410, 322, String(nomes[0]), 20, { cor: ACENTO, peso: 700, sp: 2 });
          oc(r);
          vis(tl, r, S.at(2.2), 0.4);
        }
        luzes.forEach((l, i) => tl.fromTo(l, { opacity: 0 }, { opacity: 0.35, duration: 0.5, immediateRender: false }, S.at(2.4 + i * 0.3)));
        KIT.cue(S.at(1.0), "tique", -10);
      }
      S.navio = () => S.pos(400, 200);
    },

    linha_tempo(S) {
      const { tl, g, b } = S, ms = b.marcos || [], n = ms.length;
      const y = 310, x0 = 90, x1 = 710;
      const lin = P(g, `M${x0 - 30} ${y}H${x1 + 30}`, { w: 3.4 });
      traco(tl, lin, S.at(0.2), 0.9);
      const mkr = b.marcador || "navio";                    // navio (padrão) | ponto (losango) | lua (crescente)
      const barco = G(g, mkr === "navio" ? `translate(${x0} ${y - 18}) scale(0.45)` : mkr === "lua" ? `translate(${x0} ${y - 28}) scale(0.4)` : `translate(${x0} ${y - 30})`);
      if (mkr === "navio") K.desenhaNavio(barco, { cor: ACENTO });
      else if (mkr === "lua") K.desenhaLua(barco, { fill: LUZ, w: 3.4 });
      else {
        const anel = C(barco, 0, 0, 12, { fill: "none", stroke: ACENTO, w: 2 });
        tl.fromTo(anel, { attr: { r: 12 }, opacity: 0.8 }, { attr: { r: 30 }, opacity: 0, duration: 1.1, repeat: LOOP(1.1), ease: "power2.out", immediateRender: false }, S.at(0.9));
        P(barco, "M0 -15L15 0L0 15L-15 0Z", { fill: ACENTO, stroke: TINTA, w: 2.4 });
      }
      oc(barco);
      vis(tl, barco, S.at(0.6), 0.3);
      ms.forEach((m, i) => {
        const x = n === 1 ? 400 : x0 + (i / (n - 1)) * (x1 - x0), at = m.at != null ? m.at : S.at(1.2 + i * 1.3);
        const mk = G(g, `translate(${x} ${y})`);
        const anel = C(mk, 0, 0, 13, { fill: PRETO, stroke: ACENTO, w: 3 });
        const d = TX(mk, 0, -56, String(m.data), 44, { cor: "#efe6cf", peso: 700 });
        const l = TX(mk, 0, 52, String(m.t || ""), 22, { cor: "#cdbf9f", peso: 400, fonte: "var(--k-display-familia)" });
        l.setAttribute("font-style", "italic");
        [anel, d, l].forEach((e) => { oc(e); });
        tl.fromTo(anel, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(3)", immediateRender: false }, at);
        ori(anel, 0, 0);
        vis(tl, d, at + 0.05, 0.3);
        vis(tl, l, at + 0.2, 0.3);
        tl.to(barco, { x, duration: 0.7, ease: "power2.inOut" }, Math.max(S.t0, at - 0.45));
        if (i < n - 1) tl.to([d, l], { opacity: 0.5, duration: 0.4 }, S.at(1.2 + (i + 1) * 1.3));
        KIT.cue(at, "tique", -10);
      });
      S.navio = () => S.pos(x0, y - 40);
    },

    tribunal(S) {
      const { tl, g, b } = S, rot = b.rotulos || [], justica = b.var === "justica";    // sem var: balança + moedas + navio + lupa (episódio Mary Celeste)
      const bal = G(g, justica ? "translate(400 200) scale(2)" : "translate(400 235) scale(2.4)");
      const { pe, pd } = ICONES.balanca(bal, { tl, t: S.t0 + 0.4, d: 6 }, {});
      if (!justica) {
        // moedas na bandeja da esquerda (pagamento); "?" na da direita (suspeita)
        [0, 1, 2].forEach((i) => {
          const m = C(pe, -8 + i * 8, 14, 5.2, { fill: LUZ, stroke: PRETO, w: 0.8 });
          oc(m);
          tl.fromTo(m, { opacity: 0, y: -40 }, { opacity: 1, y: 0, duration: 0.35, ease: "bounce.out", immediateRender: false }, S.at(1.0 + i * 0.5));
          KIT.cue(S.at(1.0 + i * 0.5), "tique", -10);
        });
        const q = TX(pd, 0, 24, "?", 30, { cor: ACENTO, peso: 700, fonte: "var(--k-display-familia)" });
        oc(q);
        vis(tl, q, S.at(2.0), 0.4);
      }
      [[256, justica ? 270 : 430, 0], [544, justica ? 270 : 430, 1]].forEach(([x, y, i]) => {
        if (!rot[i]) return;
        const r = TX(g, x, y, String(rot[i]).toUpperCase(), 22, { cor: i ? ACENTO : TINTA, peso: 700, sp: 2 });
        oc(r);
        vis(tl, r, S.at(1.2 + i * 0.8), 0.4);
      });
      if (justica) {
        // balança oscila de leve; martelo de juiz bate em pares, de tempos em tempos
        ori(bal, 400, 200);
        tl.fromTo(bal, { rotation: -0.8 }, { rotation: 0.8, duration: 2.6, yoyo: true, repeat: LOOP(2.6), ease: "sine.inOut", immediateRender: false }, S.at(2.4));
        const mz = G(g, "translate(430 478) scale(1.9)");
        R(mz, -44, 34, 88, 14, { rx: 2 });
        P(mz, "M-30 34V30M30 34V30", { w: 1.6 });
        const m = G(mz, "translate(-6 6)");
        P(m, "M0 0L-6 -46", { w: 5 });
        R(m, -30, -62, 44, 24, { rx: 3, fill: "#2a251c" });
        HACH(m, "M-30 -50H14V-38H-30Z");
        ori(m, 0, 0);
        gsap.set(m, { rotation: -50 });
        const fx = P(mz, "M-46 30L-58 24M-46 36L-60 38M46 30L58 24M46 36L60 38", { stroke: ACENTO, w: 2 });
        oc(fx);
        oc(mz);
        vis(tl, mz, S.at(0.6), 0.4);
        for (let k = 0; k < 9; k++) {
          for (const d of [0, 0.5]) {
            const at = S.at(1.4 + k * 2.8 + d);
            tl.fromTo(m, { rotation: -50 }, { rotation: 8, duration: 0.18, ease: "power3.in", immediateRender: false }, at);
            tl.to(m, { rotation: -50, duration: 0.3, ease: "power2.out" }, at + 0.2);
            tl.fromTo(fx, { opacity: 1 }, { opacity: 0, duration: 0.3, immediateRender: false }, at + 0.18);
            if (k < 2) KIT.cue(at + 0.18, "impacto", -8);
          }
        }
        return;
      }
      // lupa do procurador varrendo o navio
      const nav = G(g, "translate(400 540) scale(1.2)");
      ICONES.navio(nav, { tl, t: S.t0 + 0.2, d: 8 }, {});
      const lupa = G(g, "translate(250 520) scale(1.5)");
      ICONES.lupa(lupa, { tl, t: S.t0 + 2.4, d: 5 }, {});
      oc(lupa);
      vis(tl, lupa, S.at(2.2), 0.3);
      S.navio = () => S.pos(400, 500);
    },

    seguro(S) {
      const { tl, g, b } = S, n = clamp(b.fatias || 6, 2, 12), acesas = clamp(b.acesas || 1, 1, n - 1), rot = b.rotulos || [];
      const x0 = 70, w = 660, y0 = 265, h = 96, fw = w / n;
      const valor = TX(g, 400, 222, String(b.valor || ""), 54, { cor: "#efe6cf", peso: 700 });
      oc(valor);
      vis(tl, valor, S.at(0.2), 0.5);
      const barra = R(g, x0, y0, w, h, { fill: "#1c1812", w: 3 });
      HACH(g, `M${x0 + w / 2} ${y0}H${x0 + w}V${y0 + h}H${x0 + w / 2}Z`);
      barra.style.transformBox = "fill-box";
      tl.fromTo(barra, { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, S.at(0.1));
      const fatias = [];
      for (let i = 0; i < n; i++) {
        const x = x0 + i * fw, f = G(g);
        const r = R(f, x + 2, y0 + 2, fw - 4, h - 4, { fill: i < acesas ? ACENTO : "#2a251c", stroke: i < acesas ? TINTA : "none", w: 2 });
        r.setAttribute("opacity", 0);
        if (i >= acesas) TX(f, x + fw / 2, y0 + h / 2 + 15, "?", 44, { cor: "#8a8068", peso: 700, fonte: "var(--k-display-familia)" });
        if (i > 0) P(g, `M${x} ${y0 - 12}V${y0 + h + 12}`, { w: 2 }).setAttribute("opacity", 0.8);
        fatias.push({ f, r });
        oc(f);
        tl.fromTo(f, { opacity: 0, y: -26 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: false }, S.at(1.4 + i * 0.14));
        tl.fromTo(r, { opacity: 0 }, { opacity: i < acesas ? 0.92 : 0.7, duration: 0.3, immediateRender: false }, S.at(1.4 + i * 0.14));
        KIT.cue(S.at(1.4 + i * 0.14), "tique", -12);
      }
      for (let i = 0; i < acesas; i++) tl.to(fatias[i].f, { y: -16, duration: 0.5, ease: "power2.out" }, S.at(2.8));
      for (let i = acesas; i < n; i++) tl.to(fatias[i].f, { opacity: 0.55, y: 8, duration: 0.6 }, S.at(2.8));
      const lab = (txt, x, cor, at) => {
        const r = TX(g, x, y0 + h + 62, String(txt).toUpperCase(), 22, { cor, peso: 700, sp: 2 });
        oc(r);
        vis(tl, r, at, 0.4);
      };
      if (rot[0]) lab(rot[0], x0 + (acesas * fw) / 2, ACENTO, S.at(3.0));
      if (rot[1]) lab(rot[1], x0 + (acesas * fw + w) / 2, "#8a8068", S.at(3.3));
      S.navio = () => S.pos(400, 180);
    },

    barris_contador(S) {
      const { tl, g, b } = S, N = clamp(Math.round(b.valor || 0), 1, 5000), cols = clamp(b.colunas || 85, 5, 200);
      const rows = Math.ceil(N / cols), cs = Math.min(660 / cols, 230 / rows), gw = cols * cs, gh = rows * cs;
      const gx = 400 - gw / 2, gy = 470 - gh;
      R(g, gx - 14, gy - 14, gw + 28, gh + 28, { fill: "#14110d", w: 2.4 });
      HACH(g, `M${gx - 14} ${gy - 14}h${gw + 28}v12h-${gw + 28}Z`);
      const lado = Math.max(1.2, cs * 0.78);
      const cel = (i) => `M${(gx + (i % cols) * cs + (cs - lado) / 2).toFixed(2)} ${(gy + gh - (Math.floor(i / cols) + 1) * cs + (cs - lado) / 2).toFixed(2)}h${lado.toFixed(2)}v${lado.toFixed(2)}h-${lado.toFixed(2)}Z`;
      let d = "";
      for (let i = 0; i < N; i++) d += cel(i);
      const id = `kb${++uid}`, cp = svg("clipPath", { id });
      const cr = svg("rect", { x: gx - 2, y: gy + gh, width: gw + 4, height: 0 });
      cp.appendChild(cr);
      g.appendChild(cp);
      const todos = P(g, d, { fill: TINTA, stroke: null, op: 0.9 });
      todos.setAttribute("clip-path", `url(#${id})`);
      const DUR = 4.6, ease = gsap.parseEase("power1.inOut");
      const prog = (t) => ease(clamp((t - S.at(0.9)) / DUR, 0, 1));
      KIT.pintor((t) => {
        if (t < S.t0 - 0.1 || t > S.t1 + 0.1) return;
        const p = prog(t), alt = (gh + 2) * p;
        cr.setAttribute("y", (gy + gh - alt).toFixed(2));
        cr.setAttribute("height", alt.toFixed(2));
        num.textContent = fmt.format(Math.round(N * p));
      });
      const num = TX(g, 400, 152, fmt.format(N), 96, { cor: "#efe6cf", peso: 600 });
      TX(g, 400, 196, String(b.legenda || ""), 26, { cor: "#cdbf9f", peso: 400, fonte: "var(--k-display-familia)" }).setAttribute("font-style", "italic");
      if (b.destaque) {                                  // n barris em acento, espalhados pela grade, piscam depois da pilha
        const n = clamp(Math.round(b.destaque), 1, N), passo = Math.max(1, Math.floor(N / n));
        let dd = "";
        for (let k = 0; k < n; k++) dd += cel(Math.min(N - 1, k * passo + Math.floor(passo / 2)));
        const hi = P(g, dd, { fill: ACENTO, stroke: ACENTO, w: Math.max(1.5, cs * 0.5) });
        oc(hi);
        for (let r = 0; r < 4; r++) tl.fromTo(hi, { opacity: 0 }, { opacity: 1, duration: 0.2, yoyo: true, repeat: 1, immediateRender: false }, S.at(6.0 + r * 0.9));
        KIT.cue(S.at(6.0), "ping", -10);
      }
      KIT.cue(S.at(0.9), "whoosh", -12);
      S.navio = () => S.pos(400, 250);
    },

    // ---------- noir (spec 2026-10-18): a ameaça é sugerida por carta, relógio, janelas e música; nada de violência
    carta_aberta(S) {
      const { tl, g, b } = S, cab = b.cabecalho ? String(b.cabecalho) : "", n = clamp(Math.round(b.linhas || 6), 3, 10);
      const X0 = 200, X1 = 600, Y0 = 60, H = 160, PAPEL = "#d9cdb0", TINTA_P = "#2b1d14";
      const folha = G(g);
      const seg = (i, sombra) => {                              // 3 faixas de papel; a de cima e a de baixo se desdobram sobre a do meio
        const y = Y0 + i * H, s = G(folha);
        R(s, X0, y, X1 - X0, H, { fill: PAPEL, stroke: TINTA, w: 2 });
        if (sombra) R(s, X0 + 1, sombra > 0 ? y + H - 12 : y + 1, X1 - X0 - 2, 11, { fill: PRETO, stroke: null }).setAttribute("opacity", 0.09);
        return s;
      };
      const A = seg(0, 1), B = seg(1, 0), Cc = seg(2, -1);
      ori(A, 400, Y0 + H);
      ori(Cc, 400, Y0 + 2 * H);
      tl.fromTo(B, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", immediateRender: false }, S.at(0.1));
      tl.fromTo(A, { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.6, ease: "power2.out", immediateRender: false }, S.at(0.45));
      tl.fromTo(Cc, { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.6, ease: "power2.out", immediateRender: false }, S.at(0.85));
      KIT.cue(S.at(0.45), "whoosh", -14);
      // cabeçalho manuscrito (revelado da esquerda para a direita)
      let ys = 176;
      if (cab) {
        const len = [...cab].length, fs = Math.min(64, 340 / (len * 0.52));
        const tt = TX(folha, 400, 196, cab, fs, { cor: TINTA_P, peso: 600, fonte: "var(--k-display-familia)" });
        tt.setAttribute("font-style", "italic");
        const id = `kt${++uid}`, cp = svg("clipPath", { id }), cr = svg("rect", { x: 200, y: 130, width: 0, height: 90 });
        cp.appendChild(cr);
        g.appendChild(cp);
        tt.setAttribute("clip-path", `url(#${id})`);
        tl.fromTo(cr, { attr: { width: 0 } }, { attr: { width: 400 }, duration: 0.9, ease: "power1.inOut", immediateRender: false }, S.at(2.0));
        const hw = Math.min(150, len * fs * 0.27);
        traco(tl, P(folha, `M${400 - hw} 212q${hw / 2} -7 ${hw} 0t${hw} 0`, { stroke: TINTA_P, w: 2.2 }), S.at(2.9), 0.5);
        ys = 246;
      }
      // linhas de manuscrito: uma a uma, rabisco com tremor
      const sp = Math.min(46, (505 - ys) / n), dur = Math.min(0.7, 4.2 / n), t1 = S.at(cab ? 3.1 : 2.2);
      for (let i = 0; i < n; i++) {
        const y = ys + i * sp, xf = i === n - 1 ? 240 + 0.45 * 320 : 240 + 320 * (0.82 + 0.18 * rnd(i + 5));
        let d = `M240 ${y}`, x = 240, k = i * 31, pal = 0;
        while (x < xf) {                                       // palavras = sequências de arcos; arcos altos imitam letras com haste
          const dx = 5 + rnd(k++) * 4, h = rnd(k++) > 0.78 ? 10 : 4.5;
          const x2 = Math.min(xf, x + dx);
          d += `Q${((x + x2) / 2).toFixed(1)} ${(y - h).toFixed(1)} ${x2.toFixed(1)} ${y}`;
          x = x2;
          if (++pal > 2 + rnd(k++) * 4) { pal = 0; x = Math.min(xf, x + 10); d += `M${x.toFixed(1)} ${y}`; }
        }
        traco(tl, P(folha, d, { stroke: TINTA_P, w: 2, op: 0.9 }), t1 + i * dur, dur * 0.9, "none");
      }
      // lacre de cera no topo
      const lacre = G(folha, "translate(400 100)");
      let pd = "";
      for (let k = 0; k < 18; k++) {
        const a = (k * Math.PI * 2) / 18, r = 29 + rnd(k + 40) * 3.5;
        pd += `${k ? "L" : "M"}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
      }
      P(lacre, pd + "Z", { fill: ACENTO, stroke: PRETO, w: 1.6 });
      C(lacre, 0, 0, 19, { fill: "none", stroke: PRETO, w: 1.6 }).setAttribute("opacity", 0.55);
      P(lacre, "M-10 0H10M0 -10V10M-7 -7L7 7M-7 7L7 -7", { stroke: PRETO, w: 2, op: 0.5 });
      oc(lacre);
      ori(lacre, 0, 0);
      tl.fromTo(lacre, { opacity: 0, scale: 1.9 }, { opacity: 1, scale: 1, duration: 0.14, ease: "power4.in", immediateRender: false }, S.at(1.6));
      tl.to(lacre, { scale: 1.05, duration: 0.9, yoyo: true, repeat: LOOP(0.9), ease: "sine.inOut" }, S.at(1.8));
      KIT.cue(S.at(1.6), "carimbo", -8);
      ori(folha, 400, 300);
      tl.fromTo(folha, { rotation: 0 }, { rotation: 0.7, duration: 2.4, yoyo: true, repeat: LOOP(2.4), ease: "sine.inOut", immediateRender: false }, S.at(1.7));
    },

    relogio_meia_noite(S) {
      const { tl, g, b } = S, cx = 370, cy = 300, R0 = 186;
      estrelas(S, g, [[60, 60, 6], [140, 120, 4], [70, 250, 5], [60, 420, 4], [130, 520, 6], [610, 40, 4], [740, 280, 5], [730, 420, 6], [690, 520, 4], [250, 40, 5], [40, 150, 4]]);
      luaGrande(S, g, 665, 130, 1.0);
      C(g, cx, cy, R0 + 14, { fill: "#2a251c", w: 4 });
      const aro = C(g, cx, cy, R0 + 4, { fill: "#1c1812", w: 2 });
      HACH(g, `M${cx} ${cy - R0}A${R0} ${R0} 0 0 1 ${cx} ${cy + R0}Z`);
      let mi = "", ho = "";
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30, c = Math.sin(a), s = -Math.cos(a), r0 = i % 5 === 0 ? R0 - 34 : R0 - 16;
        const d = `M${(cx + c * r0).toFixed(1)} ${(cy + s * r0).toFixed(1)}L${(cx + c * (R0 - 4)).toFixed(1)} ${(cy + s * (R0 - 4)).toFixed(1)}`;
        if (i % 5 === 0) ho += d; else mi += d;
      }
      P(g, mi, { w: 1.4, op: 0.7 });
      P(g, ho, { w: 4 });
      [["XII", 0, -1, ACENTO], ["III", 1, 0, "#efe6cf"], ["VI", 0, 1, "#efe6cf"], ["IX", -1, 0, "#efe6cf"]].forEach(([s, dx, dy, cor]) => {
        const e = TX(g, cx + dx * (R0 - 66), cy + dy * (R0 - 66) + 13, s, 38, { cor, peso: 600, fonte: "var(--k-display-familia)" });
        e.setAttribute("font-style", "italic");
        if (dy === -1) { ori(e, cx, cy - R0 + 66); tl.to(e, { scale: 1.12, duration: 0.8, yoyo: true, repeat: LOOP(0.8), ease: "sine.inOut" }, S.at(4.2)); }
      });
      const mk = (d, fill) => { const h = G(g, `translate(${cx} ${cy})`), i = G(h); P(i, d, { fill, stroke: PRETO, w: 1.2 }); ori(i, 0, 0); return i; };
      const hor = mk("M0 18L-8 0L0 -104L8 0Z", TINTA), min = mk("M0 22L-5.5 0L0 -150L5.5 0Z", ACENTO);
      C(g, cx, cy, 10, { fill: TINTA, w: 1.4 });
      C(g, cx, cy, 4, { fill: PRETO, stroke: null });
      gsap.set(min, { rotation: 180 });                          // começa às 23:30 e anda 45 min até 00:15
      gsap.set(hor, { rotation: 345 });
      const D = 3.0, A0 = S.at(0.9);
      tl.fromTo(min, { rotation: 180 }, { rotation: 450, duration: D, ease: "steps(45)", immediateRender: false }, A0);
      tl.fromTo(hor, { rotation: 345 }, { rotation: 367.5, duration: D, ease: "none", immediateRender: false }, A0);
      for (let k = 1; k <= 9; k++) KIT.cue(A0 + (k * D) / 9, "tique", -14);
      tl.fromTo(min, { rotation: 450 }, { rotation: 453, duration: 0.07, yoyo: true, repeat: 5, immediateRender: false }, A0 + D);
      tl.fromTo(min, { rotation: 450 }, { rotation: 451.2, duration: 0.9, yoyo: true, repeat: LOOP(0.9), ease: "sine.inOut", immediateRender: false }, A0 + D + 0.6);
      KIT.cue(A0 + D, "impacto", -12);
      tl.fromTo(aro, { attr: { r: R0 + 4 } }, { attr: { r: R0 + 1 }, duration: 0.07, yoyo: true, repeat: 5, immediateRender: false }, A0 + D);
      if (b.rotulo) {
        const r = TX(g, cx, 568, String(b.rotulo), 46, { cor: ACENTO, peso: 700, sp: 6 });
        oc(r);
        vis(tl, r, A0 + D + 0.2, 0.5);
      }
      S.navio = () => S.pos(cx, cy - 120);
    },

    bairro_noite(S) {
      const { tl, g, b } = S, vigia = b.var === "vigia", base = 466;
      estrelas(S, g, [[40, 30, 4], [180, 50, 5], [300, 24, 4], [420, 60, 5], [520, 28, 4], [640, 56, 5], [720, 30, 4], [250, 110, 4], [560, 120, 4], [690, 150, 5]]);
      luaGrande(S, g, 110, 96, 0.8);
      P(g, `M0 ${base}H800`, { w: 3 });
      P(g, `M0 ${base + 34}H800`, { w: 1.4, op: 0.5 });
      P(g, "M20 510H90M150 510H230M300 510H360M430 510H520M580 510H650M710 510H780", { w: 1.4, op: 0.35 });
      const jan = [];
      [[30, 138, 254], [172, 128, 234], [304, 142, 274], [450, 126, 242], [580, 134, 252]].forEach(([x, w, h]) => {
        const top = base - h;
        R(g, x, top, w, h, { fill: "#14110d", w: 2.4 });
        HACH(g, `M${x + w * 0.62} ${top}H${x + w}V${base}H${x + w * 0.62}Z`);
        R(g, x - 4, top - 9, w + 8, 10, { fill: "#2a251c", w: 1.8 });
        const cw = 30, ch = 38, gp = (w - 2 * cw) / 3;
        for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) jan.push(janela(g, x + gp + c * (cw + gp), top + 26 + r * 64, cw, ch));
        R(g, x + 8, base - 46, w * 0.44, 34, { fill: "#0f0d0a", w: 1.8 });                  // vitrine da mercearia
        P(g, `M${x + 8 + w * 0.22} ${base - 46}V${base - 12}`, { w: 1, op: 0.6 });
        R(g, x + w * 0.64, base - 50, w * 0.26, 50, { fill: "#1c1812", w: 1.8 });             // porta
        R(g, x + w * 0.12, base - 98, w * 0.76, 16, { fill: "#2a251c", w: 1.6 });             // placa da mercearia (letras = traços)
        P(g, `M${x + w * 0.2} ${base - 90}H${x + w * 0.42}M${x + w * 0.48} ${base - 90}H${x + w * 0.62}M${x + w * 0.68} ${base - 90}H${x + w * 0.8}`, { w: 2.4, op: 0.75 });
        R(g, x + w * 0.5, base - 14, 14, 14, { fill: "#2a251c", w: 1.4 });                    // caixote na calçada
        P(g, `M${x + w * 0.5} ${base - 7}H${x + w * 0.5 + 14}`, { w: 1, op: 0.7 });
        const toldo = G(g);
        const nl = Math.round(w / 14), lw = (w + 4) / nl;
        for (let i = 0; i < nl; i++) {
          const xx = x - 2 + i * lw;
          P(toldo, `M${xx} ${base - 74}H${xx + lw}V${base - 56}Q${xx + lw * 0.75} ${base - 50} ${xx + lw / 2} ${base - 56}Q${xx + lw * 0.25} ${base - 50} ${xx} ${base - 56}Z`, { fill: i % 2 ? "#2a251c" : "#52432f", w: 1.4 });
        }
      });
      // poste de luz
      const lx = 752;
      P(g, `M${lx} ${base}V318Q${lx} 300 ${lx - 18} 300`, { w: 5 });
      P(g, `M${lx - 40} ${base}H${lx + 20}`, { w: 2.4 });
      const cone = P(g, `M${lx - 22} 308L${lx - 70} ${base}H${lx + 16}L${lx - 12} 308Z`, { fill: LUZ, stroke: null });
      cone.setAttribute("opacity", 0.12);
      C(g, lx - 20, 306, 8, { fill: LUZ, stroke: ACENTO, w: 2 });
      tl.fromTo(cone, { opacity: 0.08 }, { opacity: 0.2, duration: 1.1, yoyo: true, repeat: LOOP(1.1), ease: "sine.inOut", immediateRender: false }, S.at(0.2));
      // as janelas acendem uma a uma (famílias acordadas)
      const ord = jan.map((_, i) => i).sort((a, c) => rnd(a + 3) - rnd(c + 3));
      ord.forEach((i, k) => {
        const l = jan[i].luz;
        if (vigia) {
          const at = S.at(1.0 + k * 0.2);
          tl.fromTo(l, { opacity: 0 }, { opacity: 0.92, duration: 0.45, immediateRender: false }, at);
          if (k < 4) KIT.cue(at, "tique", -16);
          if ([1, 6, 10, 13, 18].includes(i)) {                        // vulto de vigia na janela (sem rosto)
            const f = jan[i].fig;
            oc(f);
            vis(tl, f, at + 0.8, 0.5);
            tl.fromTo(f, { x: -2 }, { x: 2, duration: 1.2 + rnd(i) * 0.8, yoyo: true, repeat: LOOP(1.2), ease: "sine.inOut", immediateRender: false }, at + 0.8);
          }
        } else {
          const at = S.at(1.0 + k * 0.32), hold = 2.5 + rnd(i) * 3.5, ciclo = 2 * (1.0 + hold);
          tl.fromTo(l, { opacity: 0 }, { opacity: 0.9, duration: 1.0, yoyo: true, repeat: 2 * Math.ceil(27 / ciclo) + 1, repeatDelay: hold, ease: "sine.inOut", immediateRender: false }, at);
          if (k < 4) KIT.cue(at, "tique", -16);
        }
      });
      S.navio = () => S.pos(400, 200);
    },

    noite_jazz(S) {
      const { tl, g } = S, base = 548;
      estrelas(S, g, [[30, 24, 4], [250, 20, 4], [520, 18, 5], [780, 30, 4]]);
      const jan = [];
      [[20, 90], [280, 62], [540, 112]].forEach(([x, top]) => {
        R(g, x, top, 240, base - top, { fill: "#14110d", w: 2.4 });
        HACH(g, `M${x + 150} ${top}H${x + 240}V${base}H${x + 150}Z`);
        R(g, x - 4, top - 9, 248, 10, { fill: "#2a251c", w: 1.8 });
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) jan.push(janela(g, x + 34 + c * 68 - 0, top + 24 + r * 80, 34, 44));
      });
      const brilhoSala = svg("path", { d: `M40 ${base}A360 120 0 0 1 760 ${base}Z`, fill: LUZ, opacity: 0.16 });
      g.appendChild(brilhoSala);
      tl.fromTo(brilhoSala, { opacity: 0.1 }, { opacity: 0.22, duration: 0.5, yoyo: true, repeat: LOOP(0.5), ease: "sine.inOut", immediateRender: false }, S.at(0.8));
      R(g, 345, 420, 110, base - 420, { fill: LUZ, stroke: null }).setAttribute("opacity", 0.16);
      const sinal = TX(g, 400, 366, "JAZZ", 40, { cor: ACENTO, peso: 700, sp: 10 });
      oc(sinal);
      tl.fromTo(sinal, { opacity: 0 }, { opacity: 1, duration: 0.4, immediateRender: false }, S.at(1.0));
      tl.to(sinal, { keyframes: { opacity: [1, 1, 0.35, 1, 0.65, 1, 1, 1], easeEach: "none" }, duration: 2.6, repeat: LOOP(2.6) }, S.at(1.4));
      P(g, `M0 ${base}H800`, { w: 3 });
      // janelas acendem em ordem embaralhada; algumas continuam piscando
      const ord = jan.map((_, i) => i).sort((a, c) => rnd(a + 7) - rnd(c + 7));
      ord.forEach((i, k) => {
        const l = jan[i].luz, at = S.at(0.8 + k * 0.2);
        tl.fromTo(l, { opacity: 0 }, { opacity: 0.9, duration: 0.35, immediateRender: false }, at);
        if (i % 3 === 0) tl.to(l, { opacity: 0.4, duration: 1.0 + rnd(i) * 1.2, yoyo: true, repeat: LOOP(1.0), ease: "sine.inOut" }, at + 0.8);
      });
      KIT.cue(S.at(0.8), "tique", -16);
      // músicos: silhuetas sem rosto
      const corpo = (pai, X, y0) => {
        P(pai, `M${X - 17} ${base}L${X - 15} ${y0 + 44}Q${X - 20} ${y0 + 12} ${X - 8} ${y0}H${X + 8}Q${X + 20} ${y0 + 12} ${X + 15} ${y0 + 44}L${X + 17} ${base}H${X + 4}L${X} ${y0 + 66}L${X - 4} ${base}Z`, { fill: PRETO, w: 2.2 });
        return cabeca(pai, X, y0 - 20);
      };
      const cabeca = (pai, X, y) => {
        C(pai, X, y, 13.5, { fill: PRETO, w: 2.2 });
        P(pai, `M${X - 13} ${y - 8}Q${X - 13} ${y - 24} ${X} ${y - 24}Q${X + 13} ${y - 24} ${X + 13} ${y - 8}Z`, { fill: PRETO, w: 2 });      // chapéu
        P(pai, `M${X - 22} ${y - 7}H${X + 22}`, { w: 3.6 });
      };
      const membro = (pai, d, w = 9) => { P(pai, d, { w: w + 3.2, stroke: TINTA }); P(pai, d, { w, stroke: PRETO }); };
      const bate = (e, per, amp, ini) => { tl.fromTo(e, { y: 0 }, { y: -amp, duration: per, yoyo: true, repeat: LOOP(per), ease: "sine.inOut", immediateRender: false }, S.at(ini)); };
      // pianista (esquerda)
      R(g, 56, 430, 122, base - 430, { fill: PRETO, w: 2.4 });
      R(g, 50, 420, 134, 11, { fill: "#2a251c", w: 2 });
      HACH(g, "M117 431H178V548H117Z");
      R(g, 178, 470, 38, 8, { fill: CREME, w: 1.6 });
      P(g, "M186 470V478M194 470V478M202 470V478M210 470V478", { w: 1.2, stroke: PRETO });
      R(g, 66, 440, 44, 50, { fill: "none", w: 1.4 });                      // painéis da frente, pedais e estante de partitura
      R(g, 118, 440, 52, 50, { fill: "none", w: 1.4 });
      P(g, `M84 ${base}V${base - 12}M150 ${base}V${base - 12}M164 ${base}H178`, { w: 3 });
      R(g, 150, 438, 24, 26, { fill: "#d9cdb0", stroke: PRETO, w: 1.2 }).setAttribute("opacity", 0.9);
      P(g, "M154 446H170M154 452H170M154 458H166", { stroke: PRETO, w: 1, op: 0.7 });
      const pia = G(g), XP = 268;
      R(pia, XP - 22, 504, 44, 8, { fill: "#2a251c", w: 1.8 });
      membro(pia, `M${XP} 500L${XP - 34} 504L${XP - 32} ${base}`, 11);
      P(pia, `M${XP - 14} 504L${XP - 18} 470Q${XP - 20} 444 ${XP - 4} 440H${XP + 8}Q${XP + 18} 448 ${XP + 14} 478L${XP + 16} 504Z`, { fill: PRETO, w: 2.2 });
      cabeca(pia, XP - 4, 420);
      const bracoP = G(pia);
      membro(bracoP, `M${XP - 4} 456L${XP - 22} 482L${XP - 50} 472`, 8);
      tl.fromTo(bracoP, { y: 0 }, { y: 4, duration: 0.25, yoyo: true, repeat: LOOP(0.25), ease: "sine.inOut", immediateRender: false }, S.at(1.0));
      bate(pia, 0.5, 3, 1.0);
      // trompetista (centro)
      const trm = G(g), XT = 410;
      corpo(trm, XT, 440);
      membro(trm, `M${XT + 4} 456L${XT + 22} 480L${XT + 40} 438`, 8);
      const tp = G(trm, `translate(${XT + 6} 424) rotate(-16) scale(0.5)`);
      K.desenhaTrompete(G(tp, "translate(74 0)"));
      bate(trm, 0.5, 4, 1.2);
      // banjoísta (direita)
      const ban = G(g), XB = 640;
      corpo(ban, XB, 440);
      const bj = G(ban);
      P(bj, `M${XB + 26} 494L${XB - 34} 440`, { w: 5 });
      P(bj, `M${XB - 38} 436L${XB - 28} 432`, { w: 5 });
      C(bj, XB + 28, 496, 22, { fill: "#2a251c", w: 3 });
      C(bj, XB + 28, 496, 16, { fill: CREME, w: 1.4 }).setAttribute("opacity", 0.85);
      membro(bj, `M${XB - 8} 456L${XB - 24} 476L${XB - 28} 452`, 8);
      const maoB = G(bj);
      membro(maoB, `M${XB + 6} 456L${XB + 22} 480L${XB + 28} 494`, 8);
      tl.fromTo(maoB, { y: -3 }, { y: 4, duration: 0.22, yoyo: true, repeat: LOOP(0.22), ease: "sine.inOut", immediateRender: false }, S.at(1.0));
      bate(ban, 0.5, 3, 1.3);
      // notas flutuando para cima
      [[470, 0, 1, ACENTO], [330, 0.9, 0, TINTA], [560, 1.8, 2, TINTA], [220, 2.7, 1, TINTA], [680, 3.6, 0, ACENTO], [420, 4.5, 2, TINTA]].forEach(([x, at, tipo, cor]) => {
        K.flutua({ tl, t: S.t0, d: 27 }, g, x, S.at(1.2 + at), { y0: 400, y1: 90, ciclo: 5.4, sway: 16, tipo, cor, esc: 1.5 });
      });
      S.navio = () => S.pos(400, 300);
    },

    // ---------- neve e montanha (spec 2026-11-09): sem corpos, sem rostos; pessoas só como pegadas e luz de lanterna
    encosta_noite(S) {
      const { tl, g, b } = S, vazia = b.var === "vazia";
      estrelas(S, g, [[40, 40, 4], [150, 70, 5], [260, 30, 4], [380, 80, 5], [470, 40, 4], [560, 110, 4], [760, 60, 5], [320, 140, 4], [90, 160, 4]]);
      luaGrande(S, g, 670, 96, 0.62);
      P(g, "M0 300L90 236L170 282L262 204L360 268L452 214L540 262L640 196L740 250L800 232V600H0Z", { fill: "#14110d", stroke: null });
      P(g, "M0 300L90 236L170 282L262 204L360 268L452 214L540 262L640 196L740 250L800 232", { w: 1.4 });
      P(g, "M70 250L90 236L110 248M240 218L262 204L284 220M430 226L452 214L474 228M618 210L640 196L664 212", { stroke: CREME, w: 2.4, op: 0.7 });
      const enc = "M0 330Q200 338 380 418Q560 498 800 556V600H0Z";
      P(g, enc, { fill: "#1c1812", stroke: null });
      P(g, "M0 330Q200 338 380 418Q560 498 800 556", { stroke: CREME, w: 3 });
      HACH(g, "M380 418Q560 498 800 556V600H380Z");
      [[560, 506, 0.42], [610, 522, 0.5], [660, 532, 0.38], [700, 546, 0.55], [750, 552, 0.44], [520, 494, 0.34]].forEach(([x, y, h]) => {
        K.desenhaPinheiro(G(g, `translate(${x} ${y})`), h);
      });
      const bar = G(g, "translate(176 338) scale(0.62)");
      const { luz, aba } = K.desenhaBarraca(bar);
      ori(aba, 0, -40);
      oc(bar);
      vis(tl, bar, S.at(0.5), 0.5);
      if (vazia) {
        tl.fromTo(aba, { rotation: -6 }, { rotation: 22, duration: 0.3, yoyo: true, repeat: LOOP(0.3), ease: "sine.inOut", immediateRender: false }, S.at(0.6));
        const rasgo = P(bar, "M-22 -44L-30 -6", { stroke: ACENTO, w: 3.4 });
        traco(tl, rasgo, S.at(1.0), 0.5);
        const trilha = svg("path", { d: "M200 344Q400 404 560 494" });
        g.appendChild(trilha);
        const L = trilha.getTotalLength();
        for (let i = 0; i < 16; i++) {
          const q = trilha.getPointAtLength((i / 15) * L), lado = i % 2 ? 5 : -5;
          const p = g.appendChild(svg("ellipse", { cx: q.x, cy: q.y + lado, rx: 4.4, ry: 2.6, fill: "#0b0a08", stroke: CREME, "stroke-width": 1.2 }));
          oc(p);
          vis(tl, p, S.at(1.6 + i * 0.32), 0.2);
        }
        KIT.cue(S.at(1.0), "whoosh", -12);
      } else {
        tl.fromTo(luz, { opacity: 0.25 }, { opacity: 0.7, duration: 0.9, yoyo: true, repeat: LOOP(0.9), ease: "sine.inOut", immediateRender: false }, S.at(0.8));
      }
      [[120, 0], [260, 0.7], [420, 1.4], [200, 2.1], [340, 2.8]].forEach(([y, at], i) => {   // rajadas de vento
        const p = P(g, `M${800} ${y}Q${600} ${y - 14} ${400} ${y}T0 ${y}`, { stroke: TINTA, w: 1.6, op: 0.55 });
        const Lp = p.getTotalLength();
        p.setAttribute("stroke-dasharray", `${Lp * 0.18} ${Lp}`);
        tl.fromTo(p, { attr: { "stroke-dashoffset": 0 } }, { attr: { "stroke-dashoffset": -Lp * 1.18 }, duration: 2.2, repeat: LOOP(2.2), ease: "none", immediateRender: false }, S.at(0.4 + at));
        void i;
      });
      K.nevar(tl, g, S.at(0.2), S.at(27), { x0: 40, x1: 820, y0: 0, y1: 560, n: 34, r: 2.6, ciclo: 4.5, deriva: -120, sem: 3 });
      S.navio = () => S.pos(176, 300);
    },

    trilha_busca(S) {
      const { tl, g, b } = S, nomes = b.rotulos || [];
      K.nevar(tl, g, S.at(0.2), S.at(27), { x0: 20, x1: 800, y0: 0, y1: 560, n: 26, r: 2.2, ciclo: 5, deriva: -40, sem: 5 });
      const chao = "M0 132Q130 142 250 206Q420 298 560 418Q620 448 652 452Q676 506 712 504Q732 470 760 456H800V600H0Z";
      P(g, chao, { fill: "#1c1812", stroke: null });
      P(g, chao.replace("H800V600H0Z", "H800"), { stroke: CREME, w: 3 });
      HACH(g, "M560 418Q620 448 652 452Q676 506 712 504Q732 470 760 456H800V600H560Z");
      [[500, 384, 0.5], [536, 408, 0.42], [620, 446, 0.5], [752, 458, 0.46], [784, 456, 0.38], [470, 360, 0.36]].forEach(([x, y, h]) => K.desenhaPinheiro(G(g, `translate(${x} ${y})`), h));
      K.desenhaPinheiro(G(g, "translate(590 432)"), 0.95, { fill: "#2a251c" });   // o cedro
      const bar = G(g, "translate(116 142) scale(0.5)");
      K.desenhaBarraca(bar);
      const trilha = P(g, "M132 150Q330 236 470 330Q540 380 584 428Q640 460 686 492", { stroke: ACENTO, w: 3.4 });
      trilha.setAttribute("stroke-dasharray", "2 9");
      const L = trilha.getTotalLength(), fimCedro = 0.8;
      const ini = S.at(0.8), dur = 4.0;
      const busca = G(g);
      C(busca, 0, 0, 26, { fill: "url(#k-halo)", stroke: null }).setAttribute("opacity", 0.8);
      C(busca, 0, 0, 5, { fill: LUZ, stroke: ACENTO, w: 1.6 });
      oc(busca);
      vis(tl, busca, ini, 0.3);
      KIT.pintor((t) => {
        if (t < S.t0 - 0.1 || t > S.t1 + 0.1) return;
        const p = clamp((t - ini) / dur, 0, 1), q = trilha.getPointAtLength(easeIO(p) * L);
        busca.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
        trilha.setAttribute("opacity", (0.25 + 0.75 * Math.min(1, p * 1.2)).toFixed(2));
      });
      const marca = (x, y, txt, at, dy) => {
        const m = G(g, `translate(${x} ${y})`);
        const anel = C(m, 0, 0, 10, { fill: "none", stroke: ACENTO, w: 2.6 });
        tl.fromTo(anel, { attr: { r: 10 }, opacity: 0.9 }, { attr: { r: 30 }, opacity: 0, duration: 1.2, repeat: LOOP(1.2), ease: "power2.out", immediateRender: false }, at);
        const pt = C(m, 0, 0, 6, { fill: ACENTO, stroke: CREME, w: 1.6 });
        oc(pt);
        vis(tl, pt, at, 0.2);
        if (txt) {
          const tx = TX(m, 0, dy, String(txt).toUpperCase(), 22, { cor: CREME, peso: 700, sp: 1.5 });
          oc(tx);
          vis(tl, tx, at + 0.1, 0.3);
        }
        KIT.cue(at, "tique", -12);
      };
      marca(132, 150, nomes[0], S.at(0.6), -44);
      marca(590, 430, nomes[1], ini + dur * fimCedro, -150);
      marca(686, 492, nomes[2], ini + dur + 0.2, 44);
      S.navio = () => S.pos(400, 260);
    },

    placa_neve(S) {
      const { tl, g, b } = S, corte = b.var === "corte", r = b.rotulos || [];
      const yg = (x) => 560 - 0.473 * (x - 20), H = 44, s = (x) => yg(x) - H, wl = (x) => yg(x) - 8;
      const f1 = (n) => n.toFixed(1);
      K.nevar(tl, g, S.at(0.2), S.at(27), { x0: 40, x1: 820, y0: 0, y1: 540, n: 22, r: 2.2, ciclo: 4, deriva: -90, sem: 6 });
      P(g, `M20 ${f1(yg(20))}L780 ${f1(yg(780))}V600H20Z`, { fill: "#1c1812", stroke: null });
      P(g, `M20 ${f1(yg(20))}L780 ${f1(yg(780))}`, { w: 3 });
      HACH(g, `M20 ${f1(yg(20))}L780 ${f1(yg(780))}V600H20Z`);
      P(g, `M560 ${f1(s(560) - 2)}Q640 ${f1(s(640) - 34)} 780 ${f1(s(780) - 30)}`, { stroke: TINTA, w: 1.6, op: 0.5 });   // o ressalto acima
      const camada = P(g, `M330 ${f1(wl(330))}L770 ${f1(wl(770))}`, { stroke: ACENTO, w: 2, op: 0.7 });
      camada.setAttribute("stroke-dasharray", "8 7");
      const neveInteira = P(g, `M20 ${f1(s(20))}L780 ${f1(s(780))}L780 ${f1(yg(780))}L20 ${f1(yg(20))}Z`, { fill: "#cfc4a8", stroke: CREME, w: 2.4 });
      neveInteira.setAttribute("fill-opacity", 0.16);
      const A = `M20 ${f1(s(20))}L240 ${f1(s(240))}L240 420L310 420L310 ${f1(wl(310))}L430 ${f1(wl(430))}L430 ${f1(s(430))}L780 ${f1(s(780))}L780 ${f1(yg(780))}L20 ${f1(yg(20))}Z`;
      const corpo = P(g, A, { fill: "#cfc4a8", stroke: CREME, w: 2.4 });
      corpo.setAttribute("fill-opacity", 0.16);
      const placa = G(g);
      const pl = P(placa, `M310 ${f1(s(310))}L430 ${f1(s(430))}L430 ${f1(wl(430))}L310 ${f1(wl(310))}Z`, { fill: "#cfc4a8", stroke: CREME, w: 1.4, op: 0.8 });
      pl.setAttribute("fill-opacity", 0.22);
      const barW = G(g), bar = G(barW, "translate(275 420) scale(0.5)");
      const { luz } = K.desenhaBarraca(bar);
      luz.setAttribute("opacity", 0.35);
      if (corte) {                                                       // o grupo cava o corte e monta a barraca
        oc(corpo); oc(placa); oc(barW);
        tl.to(neveInteira, { opacity: 0, duration: 0.6 }, S.at(1.0));
        vis(tl, corpo, S.at(1.0), 0.6);
        vis(tl, placa, S.at(1.0), 0.6);
        tl.fromTo(barW, { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.5, ease: "back.out(2)", immediateRender: false }, S.at(1.9));
        KIT.cue(S.at(1.0), "whoosh", -14);
      } else neveInteira.setAttribute("opacity", 0);
      if (r[0]) {                                                         // ângulo da camada fraca
        const ang = G(g);
        P(ang, `M600 ${f1(yg(600))}H700M690 ${f1(yg(600))}A90 90 0 0 0 683 ${f1(yg(600) - 39)}`, { stroke: ACENTO, w: 2.4 });
        TX(ang, 720, yg(600) - 14, String(r[0]), 30, { cor: CREME, peso: 700, ancora: "start" });
        oc(ang);
        vis(tl, ang, S.at(corte ? 2.8 : 0.6), 0.4);
      }
      if (corte) { S.navio = () => S.pos(275, 380); return; }
      // vento catabático: desce a encosta trazendo neve; cunhas de neve depositada acima do corte
      [[0, 0], [16, 0.6], [32, 1.2], [-14, 1.8]].forEach(([dy, at]) => {
        const p = P(g, `M800 ${f1(s(780) - 40 + dy)}L320 ${f1(s(320) - 30 + dy)}`, { stroke: TINTA, w: 1.8, op: 0.6 });
        const Lp = p.getTotalLength();
        p.setAttribute("stroke-dasharray", `${f1(Lp * 0.16)} ${f1(Lp)}`);
        tl.fromTo(p, { attr: { "stroke-dashoffset": 0 } }, { attr: { "stroke-dashoffset": -Lp * 1.16 }, duration: 1.6, repeat: LOOP(1.6), ease: "none", immediateRender: false }, S.at(0.3 + at));
      });
      const queda = Math.max(S.at(7), S.t1 - 4.5);
      const cunhas = [1, 2, 3, 4].map((k) => {
        const c = P(placa, `M310 ${f1(s(310))}L310 ${f1(s(310) - 8 * k)}L${560} ${f1(s(560))}Z`, { fill: CREME, stroke: CREME, w: 1.2 });
        c.setAttribute("fill-opacity", 0.12 + 0.04 * k);
        oc(c);
        vis(tl, c, S.at(1) + ((queda - 1.5 - S.at(1)) * (k - 1)) / 3, 0.6);
        return c;
      });
      void cunhas;
      const horas = NUM_(r[1], 13), rel = TX(g, 70, 90, "0 h", 48, { cor: CREME, peso: 700, ancora: "start" });
      KIT.pintor((t) => {
        if (t < S.t0 - 0.1 || t > S.t1 + 0.1) return;
        const p = clamp((t - S.at(1)) / Math.max(0.5, queda - S.at(1)), 0, 1);
        rel.textContent = `${Math.round(p * horas)} h`;
      });
      const racha = P(g, `M310 ${f1(wl(310))}L430 ${f1(wl(430))}L430 ${f1(s(430))}`, { stroke: "#C0392B", w: 3.2 });
      traco(tl, racha, queda - 0.7, 0.5, "power1.in");
      ori(placa, 370, 360);
      tl.to(placa, { x: -70, y: 30, rotation: -4, duration: 0.45, ease: "power3.in" }, queda);
      tl.to(racha, { opacity: 0, duration: 0.3 }, queda + 0.5);
      ori(bar, 0, 0);
      tl.to(bar, { scaleY: 0.32 * 0.5, duration: 0.18, ease: "power2.in" }, queda + 0.32);
      tl.to(luz, { opacity: 0, duration: 0.1 }, queda + 0.35);
      KIT.cue(queda + 0.35, "impacto", -8);
      S.navio = () => S.pos(275, 380);
    },

    bolas_fogo(S) {
      const { tl, g } = S;
      estrelas(S, g, [[40, 40, 4], [130, 90, 4], [230, 30, 5], [330, 120, 4], [440, 50, 4], [520, 140, 5], [620, 40, 4], [720, 110, 5], [770, 30, 4], [280, 200, 4], [600, 220, 4]]);
      P(g, "M0 470L80 418L150 452L240 376L330 440L420 398L520 452L600 388L700 440L800 408V600H0Z", { fill: "#14110d", stroke: null });
      P(g, "M0 470L80 418L150 452L240 376L330 440L420 398L520 452L600 388L700 440L800 408", { w: 2 });
      P(g, "M220 394L240 376L262 392M580 404L600 388L622 402M400 412L420 398L440 410", { stroke: CREME, w: 2.4, op: 0.7 });
      HACH(g, "M420 398L520 452L600 388L700 440L800 408V600H420Z");
      const esfera = (x, y, r, at, dx, dy, dur) => {
        const e = G(G(g, `translate(${x} ${y})`)), d = G(e);
        C(d, 0, 0, r * 3.2, { fill: "url(#k-halo)", stroke: null }).setAttribute("opacity", 0.8);
        C(d, 0, 0, r, { fill: LUZ, stroke: ACENTO, w: 2 });
        C(d, -r * 0.3, -r * 0.3, r * 0.35, { fill: CREME, stroke: null });
        oc(d);
        tl.fromTo(d, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 1.0, ease: "power2.out", immediateRender: false }, at);
        ori(d, 0, 0);
        tl.to(d, { scale: 1.15, duration: 0.7, yoyo: true, repeat: LOOP(0.7), ease: "sine.inOut" }, at + 1.0);
        tl.fromTo(e, { x: 0, y: 0 }, { x: dx, y: dy, duration: dur, ease: "sine.inOut", immediateRender: false }, at);
        KIT.cue(at, "ping", -16);
      };
      esfera(180, 220, 14, S.at(0.6), 90, -40, 22);
      esfera(470, 160, 11, S.at(1.6), -60, 30, 20);
      esfera(640, 260, 9, S.at(2.6), 50, -60, 18);
      const cometa = G(g);                                                // o objeto em chamas: largo na frente, cauda, faíscas
      P(cometa, "M0 0Q-6 -14 -24 -10L-150 -2Q-160 0 -150 2L-24 10Q-6 14 0 0Z", { fill: LUZ, stroke: ACENTO, w: 1.6 });
      C(cometa, -4, 0, 10, { fill: CREME, stroke: ACENTO, w: 1.6 });
      [-60, -90, -120].forEach((x, i) => C(cometa, x, (i - 1) * 9, 2.4, { fill: LUZ, stroke: null }));
      oc(cometa);
      const ciclo = 8;
      tl.fromTo(cometa, { x: -40, y: 120, rotation: 8, opacity: 0 }, { keyframes: { x: [-40, 300, 640, 900], y: [120, 150, 190, 230], opacity: [0, 1, 1, 0] },
        duration: 3.4, repeat: Math.ceil(27 / ciclo), repeatDelay: ciclo - 3.4, ease: "none", immediateRender: false }, S.at(3.0));
      KIT.cue(S.at(3.0), "whoosh", -12);
      S.navio = () => S.pos(400, 200);
    },

    // mapa: desenha direto no palco (ctx.g) para as linhas grudarem nos pontos do mapa com a câmera lenta
    rota_mapa: { mapa: true, build(S) {
      const { ctx, tl, b } = S, pts = ctx.pts, k = 1 / ctx.base, sc = (n) => n * k;
      const gm = svg("g");
      ctx.g.appendChild(gm);
      gm.setAttribute("opacity", 0);
      const tempestade = (b.var || "") === "tempestade";
      const trs = b.trajetos || [];
      const mover = [];
      trs.forEach((tr, j) => {
        const nomes = [tr.de, ...(tr.via || []), tr.para], PP = nomes.map((n) => pts[n]);
        const base = svg("path", { d: caminho(PP), fill: "none" });
        gm.appendChild(base);
        const L0 = base.getTotalLength();
        let d = base.getAttribute("d"), amostra = null;
        if (tempestade) {                         // ondas fortes na rota: polilinha com deslocamento perpendicular
          const N = 120, pt = [];
          for (let i = 0; i <= N; i++) {
            const q = base.getPointAtLength((i / N) * L0), r = base.getPointAtLength(Math.min(L0, (i / N) * L0 + 2));
            const dx = r.x - q.x, dy = r.y - q.y, m = Math.hypot(dx, dy) || 1;
            const o = Math.sin((i / N) * Math.PI * 2 * 6) * sc(34) * Math.sin(Math.PI * (i / N));
            pt.push([q.x - (dy / m) * o, q.y + (dx / m) * o]);
          }
          d = "M" + pt.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L");
        }
        base.setAttribute("d", d);
        base.setAttribute("stroke", TINTA);
        base.setAttribute("stroke-width", sc(3));
        base.setAttribute("opacity", 0.32);
        base.setAttribute("stroke-dasharray", `${sc(10)} ${sc(9)}`);
        const L = base.getTotalLength();
        const solido = svg("path", { d, fill: "none", stroke: j === 0 ? "var(--k-acento)" : "#efe6cf", "stroke-width": sc(5.5),
          "stroke-linecap": "round", "stroke-linejoin": "round" });
        gm.appendChild(solido);
        const navio = svg("g");
        gm.appendChild(navio);
        const esc = sc(1.3);
        const fim = tr.ate == null ? 1 : clamp(tr.ate, 0.05, 1);
        const dx = PP[PP.length - 1][0] - PP[0][0];
        const inner = svg("g");
        navio.appendChild(inner);
        K.desenhaNavio(inner, { cor: j === 0 ? "var(--k-acento)" : "#efe6cf" });
        const ping = svg("circle", { r: 0, fill: "none", stroke: "#C0392B", "stroke-width": sc(4), opacity: 0 });
        gm.appendChild(ping);
        for (const [i, n] of [nomes[0], nomes[nomes.length - 1]].entries()) {
          const [x, y] = pts[n];
          gm.appendChild(svg("circle", { cx: x, cy: y, r: sc(i ? 7 : 9), fill: i ? "none" : "#0b0a08", stroke: "#efe6cf", "stroke-width": sc(3) }));
        }
        const t1 = S.at(0.6 + j * 0.5), dur = tr.dur || 4.0;
        const pos = (p) => base.getPointAtLength(clamp(p, 0, 1) * L);
        const p_t = (t) => fim * easeIO(clamp((t - t1) / dur, 0, 1));
        mover.push((t) => {
          const p = p_t(t), q = pos(p);
          solido.setAttribute("stroke-dasharray", `${(p * L).toFixed(1)} ${L.toFixed(1)}`);
          const ang = tempestade ? Math.sin(t * 5.2) * 7 : 0;
          navio.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
          inner.setAttribute("transform", `scale(${dx < 0 ? -esc : esc} ${esc}) translate(0 -22) rotate(${ang.toFixed(1)})`);
          navio.setAttribute("opacity", t >= t1 - 0.05 ? 1 : 0);
          if (fim < 1 && t >= t1 + dur) {              // parou no meio do mar: pisca e emite anel
            const f = ((t - t1 - dur) * 0.9) % 1;
            ping.setAttribute("cx", q.x);
            ping.setAttribute("cy", q.y);
            ping.setAttribute("r", (sc(14) + sc(52) * f).toFixed(1));
            ping.setAttribute("opacity", (1 - f).toFixed(2));
            navio.setAttribute("opacity", Math.floor((t - t1 - dur) * 3) % 2 ? 0.45 : 1);
          } else ping.setAttribute("opacity", 0);
        });
        ctx.navios.push((t) => { const q = pos(p_t(t)); return ctx.tela(q.x, q.y - sc(40), t); });
        if (tr.rotulo) {
          const chip = el("div", "d-chip t", String(tr.rotulo));
          ctx.hud.appendChild(chip);
          const q = pos(fim);
          ctx.ancoras.push([chip, q.x, q.y, 24, j % 2 ? 26 : -64]);   // chips de trajetos vizinhos não se sobrepõem
          tl.fromTo(chip, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.4, immediateRender: false }, t1 + dur * 0.7);
          tl.to(chip, { opacity: 0, duration: 0.4 }, S.t1 - 0.4);
        }
        KIT.cue(t1, "whoosh", -12);
      });
      KIT.pintor((t) => { if (t >= S.t0 - 0.1 && t <= S.t1 + 0.1) for (const f of mover) f(t); });
      tl.fromTo(gm, { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, S.t0);
      if (S.final) tl.to(gm, { opacity: 0, duration: 0.4 }, S.t1 - 0.4);
    } },
    // ---------- sítio (spec 2026-11-16): sem corpos, sem rostos, sem arma; pessoas só como pegadas e luz de lanterna
    sitio_noite(S) {
      const { tl, g, b } = S, v = b.var || "pegadas";
      if (v === "sotao") return sitioSotao(S);
      estrelas(S, g, [[40, 50, 4], [160, 90, 5], [300, 40, 4], [420, 110, 4], [560, 60, 5], [740, 100, 4], [250, 150, 4]]);
      luaGrande(S, g, 690, 90, 0.5);
      P(g, "M0 420Q400 396 800 424", { stroke: CREME, w: 3 });
      [[60, 470, 90], [240, 500, 120], [470, 470, 80], [600, 520, 140], [120, 550, 100], [380, 560, 110]].forEach(([x, y, w]) =>
        P(g, `M${x} ${y}Q${x + w / 2} ${y - 8} ${x + w} ${y}`, { stroke: CREME, w: 1.4, op: 0.4 }));   // neve no campo
      [[40, 424, 0.7], [92, 418, 0.9], [140, 422, 0.62], [186, 416, 0.8], [18, 430, 0.5]].forEach(([x, y, h]) => K.desenhaPinheiro(G(g, `translate(${x} ${y})`), h));
      // galpão (com a porta do celeiro) colado à casa
      P(g, "M300 412V318H470V412Z", { fill: PRETO, w: 2.4 });
      HACH(g, "M300 318H470V412H300Z");
      P(g, "M288 322L384 268L482 300V322Z", { fill: "#2a251c", w: 2.4 });
      R(g, 352, 352, 52, 60, { fill: "#0f0d0a", w: 2 });
      P(g, "M352 352L404 412M404 352L352 412", { w: 1.4, op: 0.6 });
      const casa = G(g, "translate(560 412) scale(1.25)");
      const { jan } = K.desenhaCasa(casa);
      if (v === "pegadas") {
        const trilha = svg("path", { d: "M150 520Q260 470 378 414" });
        g.appendChild(trilha);
        const L = trilha.getTotalLength();
        for (let i = 0; i < 14; i++) {
          const q = trilha.getPointAtLength((i / 13) * L), lado = i % 2 ? 5 : -5;
          const p = g.appendChild(svg("ellipse", { cx: q.x, cy: q.y + lado, rx: 5, ry: 2.8, fill: "#0b0a08", stroke: CREME, "stroke-width": 1.2 }));
          oc(p);
          vis(tl, p, S.at(1.0 + i * 0.36), 0.2);
        }
        const fim = P(g, "M378 404V384", { stroke: ACENTO, w: 3 });    // pegadas param na porta
        oc(fim);
        vis(tl, fim, S.at(1.0 + 14 * 0.36), 0.3);
        KIT.cue(S.at(1.0), "tique", -16);
        K.nevar(tl, g, S.at(0.2), S.at(27), { x0: 20, x1: 800, y0: 0, y1: 580, n: 22, r: 2.2, ciclo: 5, deriva: -30, sem: 7 });
      } else {                                                              // fumaca: chaminé fumega, forno aceso, luz no bosque
        jan.forEach((l, i) => {
          vis(tl, l, S.at(0.6 + i * 0.4), 0.4);
          tl.fromTo(l, { opacity: 0.5 }, { opacity: 0.95, duration: 0.27 + i * 0.1, yoyo: true, repeat: LOOP(0.27), ease: "sine.inOut", immediateRender: false }, S.at(1.0 + i * 0.4));
        });
        const [cx, cy] = [560 + 37 * 1.25, 412 - 126 * 1.25];
        for (let i = 0; i < 6; i++) {
          const f = C(g, cx, cy, 9, { fill: "#52432f", stroke: TINTA, w: 1.4 });
          oc(f);
          tl.fromTo(f, { x: 0, y: 0, scale: 0.6, opacity: 0.85 }, { x: -60 - i * 6, y: -90, scale: 2.6, opacity: 0, duration: 3.2, repeat: LOOP(3.2), ease: "power1.out", immediateRender: false }, S.at(0.4 + i * 0.53));
        }
        const lan = G(g);
        C(lan, 120, 380, 30, { fill: "url(#k-halo)", stroke: null }).setAttribute("opacity", 0.9);
        C(lan, 120, 380, 5, { fill: LUZ, stroke: ACENTO, w: 1.6 });
        oc(lan);
        for (let k = 0; k < 4; k++) {                                       // luz acende e apaga no bosque
          const at = S.at(2.5 + k * 5.5);
          tl.fromTo(lan, { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, at);
          tl.to(lan, { opacity: 0, duration: 0.3 }, at + 1.6);
        }
      }
      S.navio = () => S.pos(378, 380);
    },


    paredes_som(S) {                                                        // teste dos gritos: som no estábulo não atravessa a parede grossa
      const { tl, g } = S;
      P(g, "M40 470H760", { w: 4 });
      P(g, "M40 470V170H760V470", { w: 2.4 });
      P(g, "M20 176L400 70L780 176", { w: 2.6 });
      R(g, 400, 170, 70, 300, { fill: "#2a251c", w: 2.4 });               // parede grossa
      HACH(g, "M400 170H470V470H400Z");
      const v = G(g, "translate(220 470) scale(1.3)");
      K.desenhaVaca(v);
      P(g, "M560 470V420H720V470M570 420V400H630V420", { w: 2.2, fill: PRETO });   // cama no quarto da empregada
      const vela = G(g, "translate(690 386)");
      R(vela, -5, 0, 10, 30, { fill: CREME, stroke: null });
      const { ext } = K.desenhaChama(vela, 0.7);
      ori(ext, 0, 0);
      tl.fromTo(ext, { skewX: -2 }, { skewX: 2, duration: 0.9, yoyo: true, repeat: LOOP(0.9), ease: "sine.inOut", immediateRender: false }, S.at(0.3));
      for (let i = 0; i < 4; i++) {                                         // ondas saem do estábulo e morrem na parede
        const o = P(g, "M0 -70Q36 0 0 70", { stroke: ACENTO, w: 3 });
        oc(o);
        tl.fromTo(o, { x: 260, y: 330, opacity: 1, scale: 0.4 }, { x: 392, opacity: 0, scale: 1.4, duration: 1.6, repeat: LOOP(6.4), repeatDelay: 4.8, ease: "power1.out", immediateRender: false }, S.at(0.8 + i * 1.6));
      }
      const pts = [0, 1, 2].map((i) => {                                     // do outro lado: silêncio
        const c = C(g, 600 + i * 22, 300, 4, { fill: TINTA, stroke: null });
        oc(c);
        vis(tl, c, S.at(2.0 + i * 0.4), 0.3);
        return c;
      });
      void pts;
      KIT.cue(S.at(0.8), "whoosh", -14);
      S.navio = () => S.pos(435, 300);
    },
  };
  const ALIAS = { tempestade_rota: ["rota_mapa", "tempestade"] };

  BEATS.tema = (ctx, b0) => {
    const [nome, var0] = ALIAS[b0.modelo] || [b0.modelo];
    const b = ALIAS[b0.modelo] ? { ...b0, modelo: nome, var: b0.var || var0 } : b0;
    const M = MODELOS[nome];
    if (!M) throw new Error(`tema: modelo sem implementação: ${b0.modelo}`);
    defs();
    const { tl } = ctx.c, reg = (window.__temaReg = window.__temaReg || {});
    let t0 = b.at;
    if (b.continua) {
      if (!reg[b.continua]) throw new Error(`tema: continuação sem origem: ${b.continua}`);
      t0 = reg[b.continua].t0;
    } else if (b.tid) reg[b.tid] = { t0 };
    const t1 = b.fim != null ? ctx.c.fala + b.fim : ctx.fim;
    const final = !b.segue;
    const S = { ctx, b, tl, t0, t1, final, at: (r) => t0 + r, box: null, g: null, navio: null,
      pos: (x, y) => [x, y] };
    const fn = M.build || M;
    if (M.mapa) {
      fn(S);
    } else {
      const [l, t, w, h] = BOX[b.lado || "dir"] || BOX.dir;
      const box = el("div", "t-box" + (b.lado === "cheio" ? " cheio" : ""));
      Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
      const s = svg("svg", { viewBox: "0 0 800 600", width: "100%", height: "100%", preserveAspectRatio: "xMidYMid meet" });
      s.style.filter = "url(#k-tremor)";
      box.appendChild(s);
      ctx.hud.prepend(box);                    // atrás dos beats de texto
      S.box = box;
      S.g = G(s);
      const sc = Math.min(w / 800, h / 600);
      S.pos = (x, y) => [l + w / 2 + (x - 400) * sc, t + h / 2 + (y - 300) * sc];
      fn(S);
      tl.fromTo(box, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", immediateRender: false }, t0);
      tl.fromTo(box, { scale: 1 }, { scale: 1.03, duration: Math.max(1, t1 - t0), ease: "none", immediateRender: false }, t0);
      if (final) tl.to(box, { opacity: 0, duration: 0.4 }, t1 - 0.4);
    }
    if (S.navio) ctx.navios.push(S.navio);
    if (!b.continua) (window.__marcas = window.__marcas || []).push({ id: ctx.cena.id, rotulo: `tema ${b0.modelo}`, t: Math.min(t0 + 3, t1 - 0.2) });
    return b.continua ? ctx.c.t0 : t0 + 0.6;
  };

  window.__temas = MODELOS;
})();
