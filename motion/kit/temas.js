/* Beat "tema": animação longa ligada ao assunto da cena (não à palavra), sobre o fundo com a câmera mais lenta.
   Carregado depois do icones.js. Cada modelo é função pura do tempo absoluto (t0 + deslocamentos), então um tema
   que atravessa cenas é reconstruído na camada de cada cena com os mesmos tempos e não reinicia nada.
   Tudo temporal em ctx.c.tl / KIT.pintor, nunca onUpdate. */
(() => {
  "use strict";
  const { el, svg, BEATS, V, clamp, easeIO, fmt, caminho } = window.__doc;
  const K = window.__tinta, ICONES = window.__icones;
  const { TINTA, PRETO, ACENTO, LUZ, G, P, C, R, TX, HACH, oc, ori, vis, traco, defs } = K;
  let uid = 0;

  const CSS = `
.t-box{position:absolute;background:radial-gradient(ellipse at 50% 55%,rgba(11,10,8,.72),rgba(11,10,8,0) 74%)}
.t-box.cheio{background:rgba(11,10,8,.74)}
.t-box svg{position:absolute;inset:0;overflow:visible}`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));

  const BOX = V ? { esq: [80, 380, 920, 690], dir: [80, 380, 920, 690], centro: [80, 380, 920, 690], cheio: [0, 0, 1080, 1920] }
                : { esq: [60, 190, 860, 645], dir: [1000, 190, 860, 645], centro: [380, 150, 1160, 870], cheio: [0, 0, 1920, 1080] };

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
      const barco = G(g, `translate(${x0} ${y - 18}) scale(0.45)`);
      K.desenhaNavio(barco, { cor: ACENTO });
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
      const { tl, g, b } = S, rot = b.rotulos || [];
      const bal = G(g, "translate(400 235) scale(2.4)");
      const { pe, pd } = ICONES.balanca(bal, { tl, t: S.t0 + 0.4, d: 6 }, {});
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
      [[256, 430, 0], [544, 430, 1]].forEach(([x, y, i]) => {
        if (!rot[i]) return;
        const r = TX(g, x, y, String(rot[i]).toUpperCase(), 22, { cor: i ? ACENTO : TINTA, peso: 700, sp: 2 });
        oc(r);
        vis(tl, r, S.at(1.2 + i * 0.8), 0.4);
      });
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
