# Ícones e temas de sítio — design

Data: 2026-11-16. Origem: episódio de Hinterkaifeck (Baviera, 1922) do canal Kryvantis. Estende
`2026-11-09-tema-neve-design.md`: mesmos beats `detalhe` e `tema`, mesmo kit.

## Regra de conteúdo

Sem corpos, ferimentos, rostos ou arma. Pessoas aparecem só como pegadas, luz de lanterna ou passos ouvidos.

## Ícones novos (beat `detalhe`)

| ícone | desenho |
|---|---|
| `chamine` | casa de fazenda com janela acesa tremulando e fumaça subindo da chaminé |
| `vaca` | vaca de perfil, cabeça e rabo balançando, mugido em arcos |
| `cao` | cão farejando de um lado para o outro; "?" no fim (sem rastro) |
| `corda` | viga com corda grossa pendurada balançando, palha no chão |
| `telha` | telhado; uma telha escorrega e o vão acende |
| `sino` | sino de igreja balançando com ondas de som |
| `aviao` | bombardeiro cruzando sobre uma cidade; 3 bombas caem e clarões no chão |

Total: 49 ícones.

## Temas novos (beat `tema`)

| modelo | `var` (1ª = padrão) | o que mostra |
|---|---|---|
| `sitio_noite` | `pegadas`, `fumaca`, `sotao` | sítio à noite (galpão + casa, bosque, lua). `pegadas`: trilha do bosque até a porta do galpão, nenhuma volta. `fumaca`: chaminé fumega, janelas acesas, luz acende e apaga no bosque. `sotao`: corte da casa com o sótão: palha com marca de corpo deitado (sem corpo), corda descendo, duas telhas fora com luz, lanterna procurando e passos que acendem no piso |
| `paredes_som` | — | corte do estábulo e do quarto: ondas de som saem do estábulo e morrem na parede grossa; do outro lado, vela parada e reticências |

Peças compartilhadas em `window.__tinta`: `desenhaCasa`, `desenhaVaca`, `desenhaCao`.

## Testes

`test_narrado.py`: 49 ícones. Validação dos temas novos vem da tabela `TEMAS` (variantes recusadas como os demais).
