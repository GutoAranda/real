# R5-04: tabela de casos da saída com duas abas

Tabela escrita antes do código (lição 5). **Não validada** pela Claudia, pela Bia nem pelo Léo antes de eu começar: não tenho como falar com eles no meio da tarefa.

Regra: o botão Sair só sai sem perguntar quando não há alteração por enviar em lugar nenhum do aparelho. "Lugar nenhum" = fila desta aba, fila das outras abas abertas na mesma conta (pergunta pelo canal `real:saida`, espera de 400 ms) e a cópia do aparelho (`real:v1`, campo `pend`, lida antes de esta aba regravar). A função pura é `pendingElsewhere` (web/src/logic.js).

| # | Aba do botão | Outra aba | Cópia do aparelho (`pend`) | Esperado | Onde é provado |
| --- | --- | --- | --- | --- | --- |
| 1 | sem pendência | não existe | vazia | sai sem perguntar | troca-de-conta caso 10 (fim) |
| 2 | com pendência | não existe | a desta aba | "Sair sem enviar?" (texto de antes, com a contagem) | troca-de-conta casos 10 e 11 |
| 3 | sem pendência | aberta, sem pendência | vazia | sai sem perguntar; a outra aba sai junto | troca-de-conta 18a |
| 4 | sem pendência | acordada, com pendência | vazia (a aba do botão gravou por último) | "Sair sem enviar?" dizendo que é em outra aba; "Ficar" não perde nada e o lançamento sobe | troca-de-conta 18b |
| 5 | sem pendência | dormindo (não responde em 400 ms), com pendência | tem a pendência dela | "Sair sem enviar?" pela cópia; "Sair mesmo assim" perde o que o aviso disse e não deixa cópia | troca-de-conta 18c |
| 6 | sem pendência | fechada antes de enviar | tem a pendência dela | "Sair sem enviar?" pela cópia | npm test (R5-04), não rodado no navegador |
| 7 | com pendência | com pendência | qualquer | "Sair sem enviar?" dizendo "nesta aba e em outra aba" | troca-de-conta caso 14 (aviso aparece; texto novo não conferido lá) |
| 8 | sem pendência | dormindo, com pendência | vazia (a aba do botão gravou por último) | **não coberto**: sai sem perguntar | ver "O que não cobre" |
| 9 | navegador sem BroadcastChannel | com pendência | tem a pendência dela | "Sair sem enviar?" pela cópia | npm test (respostas vazias), não rodado no navegador |
| 10 | qualquer | cópia de outra conta, sem dono, `pend` torto, resposta que não é inteiro positivo | | não inventa nem esconde pendência, não quebra | npm test (R5-04, entrada hostil) |
| 11 | saída por fora chega durante os 400 ms da pergunta | | | a aba do botão não faz mais nada (a saída por fora guarda a cópia à espera, casos 6 e 16) | leitura do código, não rodado |

## O que não cobre

- Caso 8: a outra aba está congelada pelo navegador (não responde em 400 ms) **e** a aba do botão regravou a cópia do aparelho depois dela (qualquer gravação nesta aba faz isso). Aí nenhum dos dois sinais existe e a saída acontece sem aviso. A causa de fundo é que as abas dividem uma cópia só (`real:v1`) e a última que grava vence. Correção possível: cada aba gravar a própria lista de pendências numa chave separada. É mudança de modelo de armazenamento, fica como proposta.
- Formulário aberto e ainda não salvo em outra aba (texto digitado numa folha): não é "alteração por enviar", não entra no aviso.
- Todo Sair pelo botão ficou 0,4 s mais lento (a espera das respostas), quando o navegador tem BroadcastChannel.
