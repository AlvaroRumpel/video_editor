---
etapas: roteiro?=roteiro, transcricao=transcrição, cortes, layouts, producao=produção, render, qc=QC, draft?=draft Publora
---
# Formato: Falado (talking head animado, 9:16 e 16:9)

> Etapas (`python ui/eventos.py etapa <proj> <id> inicio|fim|espera --nota "<pergunta curta>"|pulada|falha [--nota]`):
> roteiro = Fluxo 1 (pular quando é vida/opinião) · transcricao = Fluxo 2 · cortes = Fluxo 3 ·
> layouts = Fluxo 4 (`espera` na folha) · producao = Fluxo 5 · render = Fluxo 6 · qc = Fluxo 7 ·
> draft = Fluxo 8 (só com destino dito pelo usuário).

Ele grava para a câmera; o vídeo trabalha em cima da fala: palavra vira texto, explicação vira
animação, a tela divide para mostrar app, notícia ou diagrama. Uma receita para os dois aspectos
(reel/short 9:16 e longo 16:9). Cada reel é gravação própria, projeto próprio (`edit/shorts/<slug>/`;
longo em `edit/<slug>/`). Tudo roda no kit HyperFrames (modo `falado`, `ui/falado.py`): a câmera
cortada é camada `<video>` da composição, a transição entre layouts é contínua. Sem ação paga além
do Scribe.

## Captação e enquadre

- Webcam C920 horizontal, **OBS em 1920×1080**, ele centralizado, folga acima da cabeça. `ffprobe`
  do bruto com altura < 1080: avisar e restringir C/D ao 16:9 (o `validar` bloqueia ampliação > 2,5×).
- Enquadre fixo por projeto: `camera.rosto = [x, y]` em pixels da fonte (centro do rosto num frame
  representativo). Mostrar o frame escolhido na folha de layouts. Sem rastreio automático.
- No 9:16 a câmera sobe ~1,8×; por isso A, B, E, F são a base e C/D ficam em trechos curtos.

## Layouts

| id | nome | 9:16 (16:9) | uso |
|---|---|---|---|
| `A` | Tela dividida | conteúdo em cima, câmera embaixo (conteúdo à esq. ~60 %, câmera à dir.) | notícia, app, diagrama |
| `B` | Você no canto | gráfico em tela cheia, câmera em bolha redonda azul | explicação densa, fluxo |
| `C` | Texto atrás de você | câmera cheia, palavra gigante entre fundo e corpo (máscara rembg) | gancho, frase de impacto |
| `D` | Tela cheia com chamadas | câmera cheia, chips/números que pulam com o dado dito | opinião, vida |
| `E` | Manchete em destaque | print da notícia com zoom e trecho grifado; câmera embaixo | notícia |
| `F` | App na moldura | gravação de tela em moldura celular/browser; câmera embaixo | mostrar o que construiu |

**Regra-base de proposta** (Claude propõe, usuário aprova na folha): notícia → E e depois A; mostrar
app → F; explicar conceito → B; opinião/vida → D; gancho e frase de impacto → C. Gancho (primeiros
2 s) em C, D ou E. Um layout dura ≤ 6 s no 9:16 e ≤ 12 s no 16:9 (`validar` avisa); dentro de um
trecho longo o conteúdo troca de beat sem trocar de layout. Em cada trecho algo se move; nada cobre o
rosto. A/E/F/B têm zona de legenda própria fora do rosto (já na geometria do kit).

Transição: a caixa da câmera interpola ~0,35 s entre layouts; C entra e sai por corte (câmera cheia nos dois lados).

## Identidade (tema `pessoal`, "M2 · Bloco azul")

Fundo `#070b16`, painel `#0f1a33 → #0a1122` borda `#2a4a8f`, acento `#4D8DFF`, label `#7fb0ff` caixa
alta. Legenda palavra a palavra em **todos** os layouts: branca, caixa alta, Inter 900, contorno
preto; palavra-chave em bloco azul sólido com pop (`destaques` da cena). Marca `pessoal`; sem end
card nem assinatura na v1 (end card do longo só se ele pedir: `padrao-youtube-longo.md` §8). SFX de cue
a −18 dB (memória `reels-padrao-ilustrado`). Texto na tela sem travessão.

## Fluxo

Cada etapa: `eventos.py etapa <proj> <id> inicio` e `fim --nota` (ver "Etapas" do CLAUDE.md).

1. **roteiro** (opcional) — notícia/tecnologia: `padrao-youtube-longo.md` §0.0 (pesquisa com `[F#]`,
   `ui/pesquisa.py validar`, story-scope em audit, aprovação por `waiting_reply`). Vida/opinião vai direto à gravação.
2. **transcricao** — `video-use` (`transcribe.py ... --edit-dir`), estrutura de pastas e renome do
   bruto como no longo §0.1. Orçamento: `budget.py autorizar/registrar elevenlabs_scribe`.
3. **cortes** — regras de corte de fala do longo §2 (silêncio, hesitação, falsa partida; borda sempre
   em limite de palavra; `verify_text.py` antes de renderizar), **sem punch-in** (§4 não entra: o
   zoom vem dos layouts), grade e loudnorm aqui. Saída: `<proj>/corte.mp4` (= `camera.arquivo`, sem
   overlay nem legenda; o `edl.json` do falado não leva `overlays`):
   `python video-use/helpers/render.py <proj>/edl.json -o <proj>/corte.mp4 --no-subtitles`
   (nunca `-o final.mp4`: é a saída do `falado.py render`, que recusa câmera = saída). Depois, o relógio de tudo que vem depois:
   `python ui/clips.py words-out <proj>/edl.json <proj>/transcripts/<fonte>.json <proj>/real_durations.json <proj>/palavras.json`
   (formato `[{"t","e","w"}]` na timeline de saída). `edl.json`, `transcripts/` e `real_durations.json`
   ficam na raiz do projeto, como no longo.
4. **layouts** — dividir a timeline em trechos em limite de frase; para cada um, layout + beats +
   `destaques`. Escrever `<proj>/cenas.json`:
   ```json
   {"marca": "pessoal", "aspecto": "9:16", "modo": "falado",
    "camera": {"arquivo": "corte.mp4", "rosto": [960, 400]}, "palavras": "palavras.json",
    "cenas": [{"id": "c01", "tipo": "falado", "layout": "D", "ini": 0.0, "fim": 3.2,
               "destaques": ["rapido"], "beats": [{"faz": "chip", "s": 0.4, "texto": "3 apps no ar"}]}]}
   ```
   Regras: cenas contínuas a partir de 0 (`ini` = `fim` da anterior), `fim` ≤ duração de
   `corte.mp4`, ids `cNN`, `s` do beat em segundos **dentro da cena** (≤ duração − 0,8) alinhado à
   palavra-chave em `palavras.json`. Beats (`faz`) e campos:

   | `faz` | layouts | campos |
   |---|---|---|
   | `titulo` | A B E F | `texto`, `label` |
   | `numero` | A B E F | `ate`, `de`=0, `prefixo`, `sufixo`, `label` |
   | `barras` | A B | `itens[{rotulo, valor, destaque?}]` (1 a 4), `label` |
   | `fluxo` | A B | `caixas[]`, `destaque` (caixa ou índice), `label` |
   | `lista` | A B | `itens[]`, `label` |
   | `chip` | D | `texto` |
   | `palavra` | C | `texto` (exige `mascara` na cena) |
   | `imagem` | E, B | `arquivo`, `credito`, `grifo` `[x,y,w,h]` em frações da imagem; `rola` (0–1] = imagem alta na largura da caixa, rolando. Trecho em que a pessoa lê a matéria sem olhar pra câmera: layout B + `"sem_camera": true` na cena + `rola` (matéria em tela cheia, sem a bolha) |
   | `video` | F | `arquivo`, `moldura` `celular`/`browser` |

   Com cena C: `python ui/falado.py mascaras <proj>` antes de validar (rembg `u2net_human_seg`, grava
   `mascara` por cena C; o `validar` exige máscara no C com `palavra`). Rodar de novo depois de mudar
   qualquer C (ini/fim ou layout): só refaz as vencidas. `mascara` que sobrar em cena que deixou de ser C
   é ignorada (aviso).
   Validar: `python ui/falado.py validar <proj>` (erros com motivo, exit 1; avisos de layout longo
   demais, exit 0). Corrigir até `ok`.
   Folha: `python ui/falado.py folha <proj>` → `layouts/cNN.png` + `layouts/folha.json` (um quadro
   por trecho: id, letra, texto falado). `waiting_reply` com `"folha": "layouts"`: "layouts: N
   trechos — aprove na aba Aprovação" (+ `espera` da etapa). Resposta `ok` + exceções: `c07:B` troca o
   layout, `c03:não` = sem gráfico (vira D; a folha não tem botão de veto, chega como texto livre
   `c03: não`); aplicar, re-`mascaras` se mexeu em C, re-`validar`, re-`folha` só se algo mudou.
   Layout polêmico ou recorte escolhido entre alternativas reais:
   `python ui/eventos.py decisao <proj> outro "c07 em B" --etapa layouts --alt "c07 em A" --motivo "layout: ..."`.
5. **producao** — insumos por layout, tudo local:
   - E: `python ui/pesquisa.py snapshot <pesquisa.md> <proj>/fontes` guarda a página (.html, registro do
     `[F#]`); a imagem do beat é um PNG da matéria pelo Edge headless (mesmo estilo da "Landing page" do longo §5):
     `msedge --headless=new --window-size=1440,2200 --screenshot=<proj>/fontes/eNN.png <url>` (recortar se
     precisar). `imagem` só aceita .png/.jpg/.jpeg e `video` só .mp4/.webm (o `validar` barra). Crédito
     visível = veículo + data; o fato dito leva `[F#]` oficial/doutrina em `pesquisa.md` (regra de Fontes).
   - F: gravação de tela que ele fornece (em `<proj>/`), ou tela recriada em CSS (regra "B-roll de app" do longo).
   - C: máscaras já feitas no passo 4 (re-rodar `mascaras` se o corte mudou: refaz só as vencidas).
   - B: gráficos do kit (beats da tabela). B-roll de terceiros só via `ui/stock.py`/`ia_video.py` (longo §5.1, §5.1.1).
6. **render** — `python ui/motion.py montar <proj>` (valida, mede, grava `cues.json`), depois
   `python ui/falado.py render <proj> --rascunho` (preview em `final_rascunho.mp4`; progresso em `state.json`) e, aprovado,
   `python ui/falado.py render <proj>` → `final.mp4`: áudio do `corte.mp4` + SFX dos cues a −18 dB +
   loudnorm −14. `state.json.render_s_por_s` registra o custo (piloto: se um longo de 10 min passar
   de ~1 h, avisar o usuário; plano B é a híbrida com `render.py`).
7. **qc** — `python ui/motion.py folha <proj>` + conferir: nada cobre o rosto, legenda sincronizada com
   a fala, volume parecido com reel aprovado. Longo 16:9: `padrao-youtube-longo.md` §8.1 (trilha com
   ducking) e §9; thumbnail por `thumbnail.md`.
8. **draft** (opcional) — só quando ele disser o destino (YouTube Shorts ou Reels; públicos diferem,
   ele avisa antes de cada um). Publora como **draft** (ver `padrao-youtube-shorts.md` Método 7); conta
   pessoal não conectada: pedir pela fila. Nunca agendar sem pedido.

## Entrega

9:16: 1080×1920; 16:9: 1920×1080; H.264, `+faststart`, −14 LUFS (o `render` já faz). Saída em
`Export/falado/<proj>/<nome>.mp4` (copiar do `final.mp4`).
