# Beats `detalhe` e `tema` — design (subprojeto 12)

Data: 2026-10-15. Origem: pedido do usuário do canal Kryvantis para quebrar a monotonia
do 003 (Mary Celeste; plano em `dark_videos/episodios/003-mary-celeste/animacoes.md`).
Depende de: motion documental (`motion/kit/doc.js`), ações ilustradas (`acoes.js`),
`narrado.py`, `alinhar.py`.

## Problema

Foto + zoom sem nada acontecendo por mais de ~4 s cansa. `acao` cobre diálogo e gesto de
gente; faltam (1) pequenos desenhos presos a uma **palavra** (nuvem de chuva em "tempestade")
e (2) uma animação longa ligada ao **assunto** da cena (rota no mapa, corte do navio, balança
do tribunal), com a câmera de fundo mais lenta.

## Decisões

- SVG feito à mão no kit (sem IA, sem imagem paga, custo zero). Estilo do `acao`: tinta sobre
  fundo escuro, contorno creme, hachura, tremor de gravura a 12 fps, acento (`--k-acento`) só
  no elemento narrativo, silhuetas sem rosto, nada de violência.
- Dois arquivos novos, carregados depois do `doc.js` só quando o `cenas.json` usa os beats:
  `motion/kit/icones.js` (biblioteca + beat `detalhe`) e `motion/kit/temas.js` (beat `tema`).
- Tudo temporal em `ctx.c.tl` / `KIT.pintor`, nunca `onUpdate`; `immediateRender: false`.
- `ritmo`: `tema` e `detalhe` contam como cobertura; limite de 4 s sem nada quando o episódio
  usa algum deles (6 s nos episódios antigos, que não mudam).

## Beat `detalhe`

```json
{"em": "tempestade", "faz": "detalhe", "modelo": "nuvem_chuva", "sobre": "navio", "dur": 2.5}
```

| campo | regra |
|---|---|
| `modelo` | um dos 24 ícones (abaixo) |
| `em` | palavra do texto da cena (`água#2` = 2ª ocorrência); alinhada por `alinhar.py` |
| `dur` | 1,5 a 3 s (padrão 2,5); entra em 0,25 s, sai em 0,3 s e some sozinho |
| `sobre` | `tela` (padrão), `navio` (segue o navio do `tema` da cena; `alvo`: índice, padrão 0) ou `mapa` (+ `ponto` do `mapa.pontos`, fundo mapa) |
| `lado` | só com `sobre: tela`: `esq` (padrão) \| `centro` \| `dir` |
| `escala` | 0,6 a 1,6 |
| `texto` | até 24 caracteres; usado por `carimbo`, `regua`, `calendario`, `bandeira`, `jornal`, `relogio` |

Ícones (`window.__icones`): `nuvem_chuva`, `relampago`, `ondas`, `vento`, `caveira`, `carimbo`,
`calendario`, `regua`, `lupa`, `balanca`, `martelo`, `telegrama`, `bandeira`, `bussola`,
`ampulheta`, `interrogacao`, `moeda`, `barril`, `mala`, `jornal`, `relogio`, `navio`, `check`,
`cadeado`. `nuvem_chuva` já inclui o relâmpago; todos balançam/animam por dentro da `dur`.

## Beat `tema`

```json
{"de": "cena", "ate": "fim", "faz": "tema", "modelo": "corte_brigue", "var": "luzes", "lado": "dir"}
```

| campo | regra |
|---|---|
| `modelo` | `rota_mapa`, `corte_brigue`, `linha_tempo`, `tribunal`, `seguro`, `barris_contador` (+ alias `tempestade_rota`) |
| `var` | variante do modelo (ex.: `corte_brigue`: `luzes` \| `agua` \| `segundo_conves`) |
| `de` | `cena` (entra 0,5 s depois do início da fala, padrão) ou palavra do texto |
| `ate` | `fim` (fim da cena), palavra do texto da cena, ou `cNN` (fim de uma cena posterior: atravessa as cenas do meio) |
| `lado` | `dir` (padrão) \| `esq` \| `centro` \| `cheio`; `rota_mapa` desenha no mapa e ignora `lado` |

Duração total de 6 a 25 s (conferida no render, onde os tempos existem). Campos por modelo:
`rota_mapa` `trajetos` [{`de`, `para`, `via`, `navio`, `ate` (0–1), `rotulo`}]; `linha_tempo`
`marcos` [{`data`, `t`, `em`}]; `barris_contador` `valor`, `colunas`, `destaque`; `seguro`
`valor` (texto), `fatias`; `corte_brigue` `rotulos` (cabine, alojamentos, despensa; `agua`: régua) opcionais; `tribunal` `rotulos`.

- Entra na hora, sai 0,4 s antes do fim. Fica *atrás* dos beats de texto (palavras, contador).
- Câmera da cena: deriva 0,0025/s (em vez de 0,006) e sem zoom inicial extra; em fundo mapa
  enquadra os pontos de `trajetos`.
- Atravessar cenas: o motor emite um beat `tema` com `continua` em cada cena coberta; o kit
  reconstrói o modelo na camada de cada cena com os mesmos tempos absolutos, então a troca de
  cena (corte/dissolve) não reinicia nada. Evitar `mergulho`/`recuo` no meio de um tema.
- `ritmo`: um tema cobre só os 6 primeiros segundos; o resto do trecho precisa de `detalhe`
  ou outro beat a cada 4 s. Os modelos têm movimento ocioso (deriva leve) para não congelar.

## Validação (`narrado.validar`)

Modelo/ícone inexistente (lista no erro), `em`/`de`/`ate` palavra fora do texto, `ate` antes de
`de`, `cNN` inexistente ou anterior, `dur`/`escala` fora da faixa, `sobre: mapa` sem fundo mapa
ou ponto, `sobre: navio` sem `tema` com navio na cena, `var`/campos obrigatórios do modelo, texto
> 24 caracteres, `lado` inválido. Render: tema fora de 6–25 s é erro; `detalhe`/`acao`/`tema`
sobrepostos no mesmo lado geram aviso (como `sobrepostas`).

## QC e testes

- Folha de QC: um quadro por `detalhe` (meio da duração) e por `tema` (`tema <modelo>`, 3 s depois da entrada)
  via `window.__marcas`.
- `test_narrado.py`: validador, resolução de `em`/`de`/`ate`, atravessar cenas, ritmo, sobreposição.
- `test_motion.py`: montar `motion/amostras/temas` sem erro de JS; nomes JS = nomes Python.
- Golden (`test_motion_golden.py`, opt-in): quadro de cada ícone e de cada modelo de tema.

## Fora de escopo (v1)

Temas restantes do 003 (`dez_pontos`, `lousa`, `manchete`, ... — ver `animacoes.md`), shorts 9:16
refinados (funciona, layout simples), sincronia labial, rostos, IA.
