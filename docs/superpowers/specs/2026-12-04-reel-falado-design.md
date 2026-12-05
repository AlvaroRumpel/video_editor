# Formato "falado" (talking head animado) — design

Data: 2026-12-04. Formato novo para o perfil pessoal do Alvaro (YouTube + Instagram): ele fala para a
câmera e o vídeo trabalha em cima da fala — palavra dita vira texto na tela, explicação vira animação,
tela divide para mostrar app/notícia/diagrama. Vale para reel/short (9:16) e vídeo longo (16:9).

## Por quê

Conteúdo de quem constrói: apps que ele fez, o que anda fazendo, tecnologia e notícia com olhar
técnico, um pouco de vida. Estilo rápido e preciso que está viralizando. Referências escolhidas por ele:
Varun Mayya (tela dividida + manchete, corte rápido), Jeff Su (talking head limpo + callouts), mano
deyvin (notícia com energia), Marc Lou (mostra o que construiu), Ali Abdaal (texto/animação sobre a
fala). Mescla delas, "animação bem fluida, bem constante, sempre chamando a atenção".

## Objetivos

- Um formato (`Formatos/padrao-falado.md`) que transforma uma gravação de webcam horizontal em vídeo
  editado com layouts que trocam por trecho, legenda palavra a palavra e animação sincronizada à fala.
- Mesmo formato para 9:16 (reel/short) e 16:9 (longo); só muda o aspecto.
- Transições contínuas entre layouts (a câmera encolhe/desliza para o novo lugar), nunca corte seco
  entre layouts.

## Não-objetivos

- Tirar shorts do longo (Clip Factory). Cada short/reel é gravação própria, projeto próprio.
- Narração TTS. A voz é a gravação dele.
- Rastreio automático de rosto. Enquadre fixo por projeto (ele grava centralizado).
- Publicar/agendar. Entrega para em draft no Publora, como os shorts.

## Anti-objetivos (falhou mesmo se funcionar)

- Sequência de slides só de texto, SFX alto (memória `reels-padrao-ilustrado`): SFX de cue a −18 dB.
- Gráfico ou legenda cobrindo o rosto.
- Rosto mole/ampliado demais por muito tempo no vertical (ver Enquadre).
- Fato de notícia sem `[F#]` (regra de Fontes do CLAUDE.md).
- Tela parada: em cada trecho algo se move (beat na palavra-chave, número subindo, cursor, zoom).

## Abordagens consideradas

1. **Tudo dentro do kit HyperFrames (escolhida).** A gravação cortada vira camada `<video>` da
   composição; layout, transição, legenda e gráficos num HTML, um render. A favor: transição contínua
   de verdade, reaproveita temas/ícones/ações/`alinhar.py`/folha de QC, motor escolhido no spike de
   2026-10-08. Contra: render mais lento (~38 s por 5 s de reel no spike) — risco no longo.
2. Kit gera só gráficos com alpha, ffmpeg (`render.py`) compõe recorte + overlays + legenda ASS. Render
   rápido, mas transição entre layouts vira corte/crossfade e a legenda animada fica limitada.
   Descartada: perde a fluidez, que é o diferencial.
3. Híbrida (reel na 1, longo na 2). Dois caminhos, visual diverge. Fica como saída de emergência se o
   piloto mostrar render do longo inviável — os dados (trechos, layouts) servem às duas.

Escolha do usuário: 1.

## Layouts (vocabulário, escolha por trecho)

Todos aprovados pelo usuário; o uso é contextual. 9:16 descrito; 16:9 entre parênteses.

| id | nome | 9:16 (16:9) | uso típico |
|---|---|---|---|
| `A` | Tela dividida | conteúdo em cima, câmera embaixo (conteúdo à esquerda ~60 %, câmera à direita) | notícia, app, diagrama sem perder o rosto |
| `B` | Você no canto | gráfico em tela cheia, câmera em bolha redonda com borda azul no canto inferior | explicação densa, diagrama, fluxo |
| `C` | Texto atrás de você | câmera em tela cheia, palavra gigante entre fundo e corpo (recorte rembg) | gancho, frase de impacto |
| `D` | Tela cheia com chamadas | câmera em tela cheia, chips/números que pulam com o dado dito | opinião, vida, conversa |
| `E` | Manchete em destaque | print da notícia entra com zoom, trecho grifado, fonte visível; câmera embaixo | notícia |
| `F` | App na moldura | gravação de tela do app em moldura de celular/navegador, zoom no clique; câmera embaixo | mostrar o que construiu |

Regra-base de proposta (o Claude propõe, o usuário aprova na folha): notícia → E e depois A; mostrar app
→ F; explicar conceito → B; opinião/vida → D; gancho e frase de impacto → C. Duração de um layout:
≤ 6 s no 9:16, ≤ 12 s no 16:9 (dentro de um trecho longo, o conteúdo troca de beat sem trocar layout).
Gancho (primeiros 2 s) em C, D ou E.

Legenda palavra a palavra em **todos** os layouts (proposto e não contestado na conversa). Cada layout
define sua zona de legenda fora do rosto e fora do painel: A/E/F sobre a parte de baixo da câmera
(acima do queixo nunca), B no rodapé da tela cheia ao lado da bolha, C/D no terço inferior. A zona entra
na checagem "nada cobre o rosto" do QC. **Chamada minha** para as zonas.

Transição entre layouts: a caixa da câmera (posição, tamanho, raio da borda) interpola de um layout
para o outro (~0,35 s, ease in-out); o painel de conteúdo entra/saí deslizando. C entra/sai por corte
dentro da mesma posição de câmera (tela cheia), sem morph.

## Identidade visual (escolhida: "M2 · Bloco azul")

Mistura de "atual refinado" com "alto impacto":
- Fundo azul-marinho profundo `#070b16`; painel em gradiente `#0f1a33 → #0a1122`, borda `#2a4a8f`,
  raio 12 px @ 216 px de largura (escalar).
- Acento `#4D8DFF`; label do painel em azul claro `#7fb0ff`, caixa alta, peso 900.
- Legenda: branca, caixa alta, peso 900, contorno preto fino + sombra dura; palavras entram uma a uma
  no tempo da fala; **palavra-chave dentro de bloco azul sólido** (`#4D8DFF`, texto branco, sem contorno)
  com pop (escala ~1,25 e leve rotação, volta em ~0,35 s). Mesmo bloco destaca números no painel.
- Fonte: Inter 900 (já em `motion/kit/fonts/`; Segoe é remapeada em silêncio pelo HyperFrames — ver
  memória `spike-motores-motion`). **Chamada minha.**
- Protótipo de referência visual: `.superpowers/brainstorm/9339-1796438524/content/identidade-v2.html`
  (cartão M2) e `layouts.html`.
- Entra como tema novo do kit, marca `pessoal` (**chamada minha**). Sem end card de CTA nem assinatura
  na v1: o usuário não busca crescer público no Instagram, YouTube é o canal que importa. Campos
  obrigatórios do tema (endcard, assinatura) ficam vazios/desligados; `endcard` do longo segue a §8 da
  receita longa quando ele pedir.

## Captação e enquadre

- Webcam Logitech C920, horizontal, **gravada pelo OBS em 1920×1080** (confirmado pelo usuário; regra
  do formato). `ffprobe` do bruto < 1080 de altura → avisar e restringir C/D ao 16:9. Ele grava
  centralizado, com folga acima da cabeça.
- Do frame 16:9 saem dois recortes fixos por projeto, escolhidos pelo Claude num frame e mostrados na
  folha: **faixa vertical** (608×1080 → tela cheia 9:16, ~1,8× de ampliação) e **janela da metade de
  baixo** (~1215×1080 → 1080×~960, sem ampliação). Bolha usa recorte quadrado do rosto.
- Por causa da ampliação, no 9:16 os layouts A, B, E, F são a base e C/D ficam em trechos curtos.
  No 16:9 todos saem nítidos.

## Fluxo (etapas da receita)

`etapas: roteiro?=roteiro, transcricao=transcrição, cortes, layouts, producao=produção, render, qc=QC, draft?=draft Publora`

1. **roteiro** (opcional) — notícia/tecnologia: pesquisa com `[F#]` e roteiro curto pela §0.0 do longo
   (story-scope em audit antes da aprovação). Vida/opinião pode ir direto à gravação.
2. **transcricao** — `video-use` (Scribe; registrar `elevenlabs_scribe` no orçamento como hoje).
3. **cortes** — corte de fala pelas regras de `padrao-youtube-longo.md` §2 (silêncio, erro, repetição;
   limites de palavra), saída: vídeo cortado sem overlays nem legenda + palavras na timeline de saída
   (`clips.words_out` já faz esse mapeamento) — esse é o relógio de tudo que vem depois. Grade e
   loudnorm aplicados aqui. Punch-in do longo não entra: o zoom vem dos layouts.
4. **layouts** — Claude divide a timeline em trechos (limites de frase), dá a cada um layout + conteúdo
   (o que o painel mostra e em qual palavra cada beat dispara) e as palavras-chave da legenda. Grava no
   `cenas.json` do projeto. Folha visual: um quadro por trecho (via `kitframe.py`) com id `tNN`, letra do
   layout e conteúdo; resposta `ok` + exceções (`t07:B`, `t03:não` = sem gráfico, fica D). Decisões
   com alternativa real (layout polêmico, recorte) vão para `eventos.py decisao` (`assunto` layout →
   `outro` com motivo, ou `overlay`).
5. **producao** — insumos por layout: E = print da manchete capturado da fonte (snapshot em `fontes/`,
   crédito visível); F = gravação de tela que ele fornece, ou tela recriada em CSS (regra "B-roll de
   app" do longo); C = máscara rembg (`u2net_human_seg`, como `edit/cutout.py`) só dos quadros dos
   trechos C; B = gráficos do kit (tipos existentes + `custom`). Tudo local, sem custo.
6. **render** — kit monta (mudo) e renderiza; áudio final = áudio do vídeo cortado (já normalizado) +
   SFX dos cues medidos a −18 dB, mixado no ffmpeg como `narrado.py` faz com a voz. Progresso em
   `state.json`.
7. **qc** — folha de QC do kit (`motion.folha`) + checagem: nada cobre o rosto, sincronia legenda/fala,
   volume contra reel aprovado.
8. **draft** (opcional) — só quando ele disser o destino do vídeo (YouTube Shorts ou Reels; públicos
   podem diferir, ele avisa antes de cada um). Publora como draft (regra do CLAUDE.md); se a conta
   pessoal não estiver conectada, pedir pela fila.

## Dados (proposta)

`cenas.json` ganha `"modo": "falado"` (ao lado de `doc`), carregado por um módulo novo `motion/kit/falado.js`
(mesmo padrão de `doc.js`: tudo que depende do tempo é pintor, nunca `onUpdate`). Raiz:
`camera: {arquivo, recortes: {vertical, metade, bolha}}`, `palavras` (arquivo da timeline de saída).
Cada cena = um trecho: `id tNN`, `ini`/`fim` (s, timeline de saída), `layout` A–F, `conteudo` (reusa os
tipos/beats do kit: frase, numero, lista, tela, doc, custom), `destaques` (palavras em bloco azul).
A forma exata é do builder, desde que valide no `motion.validar` e falhe com motivo legível.

Folha nova `layouts` em `ui/folha.py` (`TIPOS`) + aba na UI + linha no CLAUDE.md (lista de folhas).

## Restrições

- Sem ação paga além do Scribe (já orçado). rembg, whisper, HyperFrames: locais.
- `edl.json` só o Claude edita; UI só lê.
- Upgrade do hyperframes só com `MOTION_GOLDEN=1` passando.
- Texto sem travessão (regra do repo) nas telas.

## Piloto (critério de pronto da v1)

Um reel 9:16 de 30–60 s gravado por ele, com os 6 layouts aparecendo ao menos uma vez, aprovado por ele.
Medir no piloto: tempo de render por segundo de vídeo; extrapolar para um longo de 10 min. Se passar de
~1 h de render, registrar e propor a abordagem 3 para o longo (decisão dele). Depois, um longo 16:9 curto.

## Escopo da v1 e o longo

**Chamada minha:** `padrao-falado.md` é uma receita para os dois aspectos (não duas receitas). Para o
longo 16:9, ela remete às seções do `padrao-youtube-longo.md` que continuam valendo sem duplicar:
b-roll (§5.1/5.1.1, `creditos.md`), trilha com ducking (§8.1), end card (§8), thumbnail
(`thumbnail.md`), roteiro §0.0. Render em blocos/paralelo **não** entra na v1: só se o piloto medir
tempo inviável (ver Piloto).

## Deixado ao builder

Forma exata do `cenas.json` modo falado; como a câmera é recortada (CSS `object-position`/escala no
`<video>` vs. pré-recorte ffmpeg); formato da máscara do C (sequência PNG vs. vídeo de matte); nome dos
cues de SFX; testes no padrão `ui/test_motion.py` (validação) + um golden curto.
