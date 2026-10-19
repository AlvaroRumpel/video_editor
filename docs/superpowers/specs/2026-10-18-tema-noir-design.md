# Ícones e temas noir (true crime histórico) — design

Data: 2026-10-18. Origem: episódio do assassino de Nova Orleans (1918–1919: mercearias italianas, carta "do Inferno"
ao jornal, jazz, tribunal) do canal Kryvantis. Estende `2026-10-15-tema-detalhe-design.md`: mesmos beats `detalhe`
e `tema`, mesmo kit (`motion/kit/icones.js`, `motion/kit/temas.js`) e mesma validação (`ui/narrado.py`).

## Problema

`linha_tempo` e `tribunal` desenham um veleiro e moedas de salvamento (herança do Mary Celeste), o que não serve
para uma história de rua. Faltam ícones e temas com o assunto: carta, mercearia, porta dos fundos, noite, música.

## Regra de conteúdo

Nada de violência: sem machado, arma, sangue, corpo ou ferida. A ameaça é sugerida por sombra, porta, relógio,
carta e noite. Silhuetas e vultos **sem rosto**. Estilo do kit: tinta sobre fundo escuro, contorno creme, hachura,
tremor de gravura; acento (`--k-acento`) e luz (`LUZ`) só no elemento narrativo.

## Ícones novos (beat `detalhe`, caixa -80..80, laços com `rep` dentro de `T.d`)

| ícone | desenho |
|---|---|
| `carta` | envelope que abre, folha sobe, lacre de cera em acento; linhas de escrita se desenham |
| `loja` | fachada de mercearia de esquina: toldo listrado, vitrine e janelas que acendem, placa balançando |
| `porta` | porta de fundos com painel inferior; fresta de luz embaixo cresce; sombras de pés cruzam a luz |
| `lua` | lua crescente com halo e estrelas piscando |
| `notas` | notas musicais subindo e balançando, em laço |
| `trompete` | trompete (válvulas se mexem, ondas de som em acento) com notas saindo da campânula |
| `distintivo` | estrela de distintivo (5 pontas com bolinhas) com brilho varrendo e cintilações |
| `vela` | vela com chama tremulando, halo e gota de cera crescendo |

Total: 32 ícones (`narrado.ICONES` = `window.__icones`).

## Temas novos (beat `tema`, caixa 800x600, funções puras do tempo absoluto)

Entrada de 0,2–1,5 s e movimento ocioso depois (laços que cobrem os 25 s máximos). Duração: 6–25 s (regra geral).

| modelo | `var` (1ª = padrão) | campos opcionais | recomendado |
|---|---|---|---|
| `carta_aberta` | — | `cabecalho` (texto até 24 car., título manuscrito, ex. "Inferno"); `linhas` (inteiro 3 a 10, padrão 6) | ≥ 8 s |
| `relogio_meia_noite` | `quinze` | `rotulo` (texto até 24 car., ex. "00:15") | ≥ 6 s |
| `bairro_noite` | `calmo`, `vigia` | — | ≥ 8 s |
| `noite_jazz` | — | — | ≥ 7 s |
| `tribunal` | `justica` (sem `var` = o desenho antigo, idêntico) | `rotulos` (esquerda/direita) | ≥ 6 s |
| `linha_tempo` | — | `marcador`: `navio` (padrão) \| `ponto` \| `lua` | ≥ 6 s |

- `carta_aberta`: a folha se desdobra em três faixas; o título é revelado da esquerda para a direita; as linhas de
  manuscrito se desenham uma a uma (`min(0,7; 4,2 / linhas)` s cada); lacre de cera em acento no topo; a folha oscila.
- `relogio_meia_noite`: mostrador com lua; os ponteiros andam 45 min em passos (tique a cada 5 min) das 23:30 até
  00:15 e tremem ao chegar; o `rotulo` aparece embaixo.
- `bairro_noite`: 5 mercearias de esquina em silhueta sob lua e poste de luz; 20 janelas acendem uma a uma.
  `calmo`: cada janela acende e apaga devagar, em ciclos próprios. `vigia`: todas acendem e ficam acesas; 5 janelas
  ganham vulto de vigia (cabeça e ombros, sem rosto) que balança.
- `noite_jazz`: três fachadas com janelas que acendem em ordem embaralhada (algumas piscam), letreiro "JAZZ",
  silhuetas de pianista, trompetista e banjoísta (sem rosto) e notas flutuando para cima.
- `tribunal` + `justica`: balança + martelo de juiz batendo em pares + `rotulos`; sem navio, lupa nem moedas.
- `linha_tempo` + `marcador`: `ponto` = losango em acento com anel que pulsa; `lua` = crescente claro; ambos
  deslizam entre os marcos como o navio.

## Validação (`narrado.validar`)

`modelo`/`var` conforme `TEMAS` (mensagem lista as variantes); `cabecalho` e `rotulo` com 1 a 24 caracteres;
`linhas` inteiro de 3 a 10; `marcador` em `navio|ponto|lua`. Cada campo novo só vale no seu modelo
(`cabecalho`/`linhas` em `carta_aberta`, `rotulo` em `relogio_meia_noite`, `marcador` em `linha_tempo`), para
pegar erro de digitação. Os temas noir não usam fundo mapa e não têm navio (`detalhe sobre: navio` cai no centro).

## QC e testes

- Amostra `motion/amostras/temas/cenas.json` (c08–c15): todos os ícones e temas novos e as variantes.
- `test_motion.py`: monta a amostra sem erro de JS, uma marca por beat; `narrado.ICONES`/`TEMAS` = `window.__icones`/`__temas`.
- `test_narrado.py`: validador (modelo, var, campos inválidos, valores limite) e os temas noir válidos.
- Prévia manual: capturas 1920x1080 de cada ícone (meio da duração) e de cada tema/variante (1,5 s e ~5 s depois da
  entrada) em `motion/amostras/temas/previa/` (não versionada).

## Fora de escopo

Rostos, violência, IA; temas noir em fundo mapa; mais de 5 prédios no `bairro_noite`.
