# UI glow-up — design

Data: 2026-12-08. Escopo: só a interface (`ui/static/`, rotas de apoio em `ui/server.py`, protocolo no `CLAUDE.md`).

## Por quê

No último vídeo longo (`edit/demissao-mercado-tech`) o usuário teve que voltar ao chat do Claude para quase
tudo: ver as 3 thumbnails, ouvir trilha, ver o render, aprovar, pedir mudança em doc. Objetivo: **fazer um
vídeo inteiro, do roteiro à thumbnail, sem sair da aplicação**, numa tela agradável de usar.

## Abordagens

- **A — só a tela (escolhida pelo usuário).** A fila e a sessão do Claude que a escuta continuam como hoje.
- B — servidor chama `claude -p` sozinho, uma conversa persistente por projeto. Resolveria o rearme do
  listener, mas o usuário preferiu manter o fluxo atual. Fora de escopo.

## Não-objetivos

- Mudar quem executa os pedidos (listener/Monitor).
- UI editar `edl.json` (regra do CLAUDE.md continua).
- Framework/bundler: continua JS puro, um arquivo por área, sem dependência nova.

## O que muda

Layout do projeto: conteúdo à esquerda (abas), **conversa do projeto à direita** (320–440px).
Abas: Visão (ex-Board) · Edição · Aprovação (só com folha) · Mídia (nova) · Docs · Custos · Histórico (ex-Linha do tempo).

| Área | Arquivo | O que entrega |
|---|---|---|
| Conversa | `chat.js` `chat.css` | No projeto: só os pedidos daquele projeto (+ o pedido global que o criou), ordem cronológica, formato de chat (pedido → Claude → você), `historico` de rodadas, **anexos** (imagem/vídeo/áudio inline, clique abre lightbox) e **opções** (botões que respondem). Pergunta aberta em destaque. Título da aba do navegador avisa quando o Claude espera resposta. Na biblioteca: caixa de entrada (fila global + pendências de todos os projetos, com link pro projeto). |
| Visão + Mídia | `midia.js` `midia.css` | Hero no topo da Visão: player do `final.mp4`/`preview.mp4`, thumbnail escolhida, render detalhado (fase, seg X/Y, ETA, última linha do log). Aba Mídia: tudo que o projeto tem (vídeos, imagens, áudios por pasta) + trilhas de `assets/music` tocáveis. Lightbox global `openLightbox(itens, i)`. |
| Docs | `docs.js` `docs.css` | Ler, **editar e salvar** `.md`; selecionar trecho → "pedir mudança" (vira `instrucao` com `target: {doc, trecho}`). |
| Home + Novo vídeo | `library.js` `novo.js` `home.css` | Projetos vazios ("sem formato/sem etapas") escondidos por padrão, agrupados por marca, "esperando você" primeiro. Novo vídeo começa por cartões de intenção (roteiro do zero / tenho o bruto / ad / pauta / referência) em vez de dropdown. |
| Visual | `style.css` + os css acima | Passada final: tipografia, espaçamento, hierarquia, estados. |

## Contratos (servidor — já implementados, testes em `ui/test_server_midia.py`)

- `GET /api/media?id=<pid>&path=<rel>` — serve mídia de dentro do projeto. `id=_assets` → `assets/`, `id=_export` → `Export/`.
  Extensões: mp4 webm mov mp3 wav m4a ogg png jpg jpeg webp gif.
- `GET /api/midia?id=<pid>` → `{arquivos: [{path, tipo: video|image|audio, pasta, mtime, bytes}], thumbnail: path|null, principal: "final.mp4"|"preview.mp4"|null, trilhas: [{path,...}]}` (trilhas relativas a `assets/music`, servir com `id=_assets&path=music/<path>`).
- `GET /api/doc` devolve também `raw`; `PUT /api/doc?id=&name=` body `{content}` salva `.md` existente.
- `POST /api/reply` acrescenta `historico: [{de: "claude"|"voce", texto, ts, anexos?}]` no pedido e remove `anexos`/`opcoes`.

## Contratos (pedido da fila — o Claude escreve, a UI mostra)

- `anexos: [{path, legenda?}]` — `path` relativo ao projeto (ou `assets/...`). Só na fila do projeto.
- `opcoes: ["A", "B", ...]` — botões; clique responde com o texto do botão.
- `state.json.render`: além de `fase/pct/eta`, opcionais `seg`, `total`, `log` (última linha).
- `state.json.thumbnail`: caminho da thumbnail escolhida (ex.: `thumbs/c.png`).
- `instrucao` com `target: {doc, trecho}` = pedido de mudança num doc.

## Restrições de implementação

- Globais compartilhados (definidos em `app.js`): `S`, `el`, `api`, `getJSON`, `postJSON`, `putJSON`, `escapeHtml`,
  `loadProject`, `goTab`, `closeModal`, `fmtUSD`, `fmtMSS`, `STATUS_LABEL`. `sendReply(qid, text, scope)` em `chat.js`.
- Ids usados por testes existentes ficam: `#queue-panel`, `.queue-reply-input`, `.queue-reply-send`,
  `#instr-text`, `#instr-send`, `#activity-box`, `#lib-grid`, `.lib-card`, `#lib-chips`, `#lib-busca`, `#btn-new`.
- Redesenho não pode perder rascunho nem foco de textarea (SSE recarrega o projeto a cada mudança).
- Todo texto vindo de arquivo passa por `escapeHtml`.
- Teste de fumaça novo por área em arquivo próprio (`ui/test_ui_<area>.py`), reusando as fixtures de `test_ui_smoke.py`.
