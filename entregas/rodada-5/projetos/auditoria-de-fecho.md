# Auditoria de fecho da rodada 5 (Kaká, 22/12/2026)

Conclusão: o bloqueio de publicar os três apps juntos **não cai ainda**. O roteiro dos três passa (8 de 8) e nada do que
rodei falhou, mas a R5-04 e a R5-07 receberam correção depois da revisão do Léo e ele não viu a correção; e a causa da
R5-04 segue sem correção no Manga e no Aranda.

## Meu build (clones novos em pasta separada, nada escrito nos repositórios)

| Repositório | Branch | Commit | Arquivos em `web/dist` | Hash do build (sha256 da lista de sha256, 16 primeiros) |
| --- | --- | --- | --- | --- |
| Real | `inicio` | `e238692` | 15 | `727d27dbeb4af4df` |
| Aranda | `integracao-real` | `f56f487` | 1791 | `aa94f18041945bac` |
| Manga | `integracao-real` | `d39f9a1` | 16 | `4677c048bf5b881c` |

Comando do hash: `find web/dist -type f | sort | xargs sha256sum | sha256sum`. Os três `npm run build` saíram com 0.

## O que rodei (tudo sobre o meu build)

| Comando | Resultado | Saída gravada |
| --- | --- | --- |
| `npm test` no Real | 125 testes, 125 passam, 0 falham, 0 pendentes | (abaixo) |
| `npm test` no Aranda | 133 de 133 | (abaixo) |
| `npm test` no Manga | 32 de 32 | (abaixo) |
| `node scripts/conferir-tela.cjs 4633` | 22 de 22 passos, 69 conferências, 127,61 s, nenhum erro no console, saída 0 | `fecho-conferir-tela.txt`, `conferir-tela-e238692-completo.json` |
| `node scripts/tres-apps.cjs` (vizinhos apontando para os meus clones) | 8 de 8 conferências, 111,8 s, saída 0 | `fecho-tres-apps.txt`, `tres-apps-e238692.json` |
| `node scripts/troca-de-conta.cjs 4633` | ok, saída 0 | `fecho-roteiros-do-real.txt` |
| `node scripts/abas-saida.cjs 4633` | 8 cenários passam, saída 0 | `fecho-roteiros-do-real.txt` |
| `node scripts/conferir-guardar.cjs 4633` | 10 conferências passam, saída 0 | `fecho-roteiros-do-real.txt` |
| Roteiro do Léo `R5-07-manga-conta-lenta.cjs` sobre o Manga `d39f9a1`, com e sem `PRIMEIRO=1` | saída 0 nos dois: 11 pesos, 8 itens, 2 receitas, metas 2000 | `fecho-manga-conta-lenta.txt` |
| `node entregas/rodada-5/projetos/conta-da-kaka.mjs web/src/logic.js` | 16 números iguais ao esperado; no `logic.js` de antes (`d547387`) os 3 de "depois de guardar" saem errados | `conta-da-kaka.txt` |

```
== real e238692     # tests 125  # pass 125  # fail 0  # todo 0
== treinos f56f487  # tests 133  # pass 133  # fail 0  # todo 0
== manga d39f9a1    # tests 32   # pass 32   # fail 0  # todo 0
```

## Conta à mão, com números meus (lição 2)

| Cenário | Número | Esperado (à mão) | Obtido antes de guardar | Depois de guardar | Depois de trocar o "Já guardado" |
| --- | --- | --- | --- | --- | --- |
| K1: renda 4.100,00; fixa 1.275,30; meta 1.900,00 com 250,00, até abr/27; hoje 14/01/2027; guarda 412,50; depois "Já guardado" de 662,50 para 800,00 | reserva (1.650 ÷ 4) | 412,50 | 412,50 | 412,50 | 412,50 |
| | livre (4.100 − 1.275,30 − 412,50) | 2.412,20 | 2.412,20 | 2.412,20 | 2.412,20 |
| | semana 11 a 17/01 (2.412,20 ÷ 31 × 7) | 544,69 | 544,69 | 544,69 | 544,69 |
| K2: renda 2.950,02; meta 6.000,00 com 5.890,00, 180,00 por mês; hoje 17/02/2027; guarda 110,00 | reserva (menor entre 180 e 110) | 110,00 | 110,00 | 110,00 | não se aplica |
| | livre | 2.840,02 | 2.840,02 | 2.840,02 | |
| | semana 15 a 21/02 (2.840,02 ÷ 28 × 7 = 710,005) | 710,01 | 710,01 | 710,01 | |

No código de antes da R5-03 (`d547387`), K1 depois de guardar dava reserva 309,38, livre 2.515,32 e semana 567,98.
Não refiz à mão a virada do mês (R5-03b) nem a reabertura (R5-03c): os números delas são os da Bia, fixados em teste.

## Ordem por ordem

| Ordem | "Pronto quando" provado? | Pedido do dono atendido? | Revisão | Situação |
| --- | --- | --- | --- | --- |
| R5-01 | Sim: 22 passos isolados, lista todas as falhas, resultado gravado com o commit; 128 s no meu build | Sim | Bia: não houve | Feita, sem revisão |
| R5-02 | Sim: `tres-apps.cjs` versionado, 8 de 8; `INTEGRACAO.md` com as duas condições, confirmadas pelo Léo | Sim | Léo aprovou a primeira entrega; R5-02a e b sem segunda revisão; Bia: não houve | Feita; falta revisão das correções |
| R5-03 | Sim, incluindo o "Já guardado" (R5-03a), que a Bia tinha reprovado; conta à mão acima | Sim no que o dono pediu (guardar não faz o livre subir). Sobra a semana da virada do mês, que muda sozinha no dia 1 (R5-03b) | Bia reprovou a primeira; não viu a, c, d | Aberta: decisão da regra e segunda revisão |
| R5-04 | No Real, sim: aviso com outra aba, caso 18 no `troca-de-conta.cjs`, S2, S8, S9 e S10 passam | No Real, sim por roteiro. No Manga e no Aranda a mesma causa segue | Léo reprovou a primeira; **não viu a R5-04a nem a b** | **Não fechada** |
| R5-05 | Sim: lista de casos no `npm test`, README com o que cobre e não cobre; 24 casos do Léo (resultado do Rafa, não rodei de novo) | Sim | Léo aprovou com ressalva; não viu a e b; Bia: não houve | Feita; falta segunda revisão |
| R5-06 | Sim: passo 22 do `conferir-tela.cjs`; abri 4 de 4 folhas (22 capturas), sem mensagem por cima | Sim | Theus aprovou; não viu c, d, e | Feita; falta revisão dos três acertos e a decisão da guarda |
| R5-07 | (a) e (c) sim nos dois; (b) sim no Aranda; (b) no Manga corrigido pela R5-07d, casos 1 e 2 passam no meu build | Sim por roteiro; casos 3 e 4 do Léo nunca rodados | Léo aprovou Aranda e Manga (a), (c); **reprovou Manga (b) e não viu a R5-07d** | **Não fechada** |

Commits: os 33 de `inicio` depois de `d074576` têm o id da ordem no título; nos vizinhos, 6 no Manga e 5 no Aranda depois de
`2807c74` e `7159e5e`. Caminhos citados nos relatos que conferi existem.

## Capturas (lição 7)

Abri, uma a uma: 4 de 4 folhas da R5-06 (22 capturas, commit `eb5005c`); 2 de 2 folhas dos vizinhos (12 capturas cada,
Manga `fab9523`, Aranda `d624aca`); 1 de 1 captura do aviso da R5-04 (só PC, tema claro); 8 de 8 capturas de
`frontend/R5-06-achados-theus/`. Nenhuma com mensagem por cima nem texto cortado.
**Não abri** as 91 folhas do Theus em `design/folhas/` (desenho novo, commit `37c43ed`): para elas vale a frase dele.
O aviso "Sair sem enviar?" da outra aba só tem captura em PC claro: faltam celular, tablet e tema escuro.

## Envios ao remoto (lição 1)

```
$ git reflog show origin/inicio --date=iso        (Real)
d074576 origin/inicio@{2026-12-22 03:29:58 +0000}: update by push
406e56c origin/inicio@{2026-12-22 03:19:16 +0000}: update by push
31e80a8 origin/inicio@{2026-12-22 01:02:31 +0000}: update by push
7248f4c origin/inicio@{2026-12-21 22:56:22 +0000}: update by push
(mais 4, de 21/12, entre 17:58 e 18:15)
$ git status -sb          ## inicio...origin/inicio [ahead 33]
$ git ls-remote --heads origin        (hoje)
Real    d074576  refs/heads/inicio
Aranda  7159e5e  refs/heads/integracao-real      9d3ca8d  refs/heads/main
Manga   2807c74  refs/heads/integracao-real      6299acd  refs/heads/main
```
Os envios de 22/12 (03:19 e 03:29) e os de `integracao-real` dos vizinhos são do orquestrador, como cópia de segurança,
com o dono avisado (informação da distribuição da rodada; não tenho como provar o autor pelo git). Os repositórios
locais dos vizinhos não têm `origin/integracao-real`, então a hora desses dois envios não está em lugar nenhum.
Nenhum commit da rodada 5 foi enviado. O envio de `31e80a8` (01:02) e os de 21/12 são de antes desta rodada.

## Perguntas fechadas à Claudia (lição 8)

1. A cópia à espera do Real, no roteiro dos três, passou de 253 caracteres (`83f2de5`) para 511 (`e238692`). A renda
   saiu e a conferência passa. É a fila por aba guardando a pendência duas vezes? Quem responde: Léo, na revisão da R5-04a.
   Não abri o conteúdo.
2. Os avisos de entrada do Manga e do Aranda dizem "até 20/01/2027"; o do Real não diz data. Fica assim até o dono
   decidir o prazo?

## Processos

```
$ pgrep -af "vite|chrom|playwright"       (depois de eu encerrar os meus dois, portas 4633 e 4634)
794  node /home/user/real-theus/node_modules/.bin/vite preview web --port 4741
9209 node /tmp/claude-0/s/179487659774/scratchpad/antes/node_modules/.bin/vite preview web --port 4742
```
Os dois não são meus e não mexi. Dono proposto para encerrar: o orquestrador.

## Não verifiquei

Conta e banco de verdade; endereço publicado; aparelho de verdade e leitor de tela; aba congelada em navegador real;
os roteiros próprios do Manga e do Aranda (`troca-de-conta`, `abre-sem-rede`, `enderecos-estranhos`: li o resultado
gravado); `R5-05-casos-leo.mjs`, `medir-achados-360.cjs`, `extrato-na-tela.cjs`, `sync-dois-aparelhos.cjs` e
`abre-sem-rede.cjs` do Real; as 91 folhas do Theus; o backlog antigo que a rodada não tocou.
Os roteiros do Real rodaram com o `web/.env` do repositório e banco de mentira por interceptação, como os dos colegas.
