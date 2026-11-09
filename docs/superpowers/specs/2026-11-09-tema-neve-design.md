# Ícones e temas de neve e montanha — design

Data: 2026-11-09. Origem: episódio do Passo Dyatlov (Montes Urais, 1959) do canal Kryvantis. Estende
`2026-10-15-tema-detalhe-design.md` e `2026-10-18-tema-noir-design.md`: mesmos beats `detalhe` e `tema`, mesmo kit.

## Regra de conteúdo

Sem corpos, ferimentos ou rostos. Pessoas aparecem só como pegadas, luz de lanterna ou barraca acesa.

## Ícones novos (beat `detalhe`)

| ícone | desenho |
|---|---|
| `barraca` | barraca de cumeeira com luz interna pulsando, aba batendo e neve caindo |
| `floco` | floco de 6 braços girando, flocos pequenos caindo |
| `lanterna` | lanterna que liga (clique) e projeta um cone de luz que oscila |
| `pegadas` | 8 pegadas descendo em diagonal (descalço, meia, bota), acendem em sequência |
| `arvore` | conífera com neve nos galhos balançando, neve caindo |
| `fogueira` | toras cruzadas, chama tremulando, faíscas subindo |
| `radiacao` | trevo de radiação girando com anel pulsando |
| `termometro` | coluna desce; `texto` opcional ao lado (ex. "-25°") |
| `camera` | câmera de caixão com flash (início e fim) |
| `telefone` | telefone de disco tocando (fone pula, ondas de som) |

Total: 42 ícones.

## Temas novos (beat `tema`)

| modelo | `var` (1ª = padrão) | campos | o que mostra |
|---|---|---|---|
| `encosta_noite` | `calma`, `vazia` | — | cordilheira, lua, encosta com barraca e floresta embaixo, vento e neve. `vazia`: aba batendo, rasgo em acento e pegadas descendo até a floresta |
| `trilha_busca` | — | `rotulos` [alto, cedro, ravina] | perfil da encosta; luz de lanterna desce a trilha; marcos piscam nos 3 pontos |
| `placa_neve` | `queda`, `corte` | `rotulos` [ângulo, horas] | corte na encosta com a barraca, camada fraca tracejada e ângulo. `corte`: o corte é cavado e a barraca aparece. `queda`: vento deposita cunhas de neve, contador de horas sobe até `rotulos[1]`, racha e a placa desliza sobre a barraca 4,5 s antes do fim do tema (mín. 7 s) |
| `bolas_fogo` | — | — | céu noturno sobre a serra, 3 esferas brilhando e derivando, um objeto em chamas com cauda e faíscas cruzando a cada 8 s |

Peças compartilhadas em `window.__tinta`: `nevar`, `desenhaBarraca`, `desenhaPinheiro`, `desenhaChama`, `trefolio`.

## Testes

Amostra `motion/amostras/temas/cenas.json` c16–c20. `test_narrado.py`: 42 ícones; temas de neve validam com
variantes e `rotulos`, variante inexistente é recusada.
