# Estado da rodada 5

Uma linha por ordem: dono, situação e último commit. Quem fecha uma ordem atualiza a linha dela na hora.
Commit ou envio ao remoto feito por quem orquestra entra na segunda tabela, com autor, hora e motivo.
O quadro de pendências (`PENDENCIAS.md`) continua sendo só da Kaká; aqui fica só onde cada ordem está.

| Ordem | O quê | Dono | Situação | Último commit |
| --- | --- | --- | --- | --- |
| R5-01 | `conferir-tela.cjs` roda todos os passos, lista todas as falhas, `--passo N`, `--fumaca`, resultado com o hash do commit; regras de conta no `npm test` | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (QA) | `f984b25` (evidências em `entregas/rodada-5/backend/R5-01-*`) |
| R5-02 | Roteiro `scripts/tres-apps.cjs` (os três apps juntos em `/real/`, `/treinos/` e `/manga/`) e acerto do `INTEGRACAO.md` | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (segurança e QA) e o Léo confirmar a leitura das duas condições dele. Passa com Aranda `39dd5e5` e Manga `832caa2` | `83f2de5` (evidências em `entregas/rodada-5/backend/R5-02-*`) |
| R5-03 | (o texto desta ordem não chegou ao Rafa; quem distribui preenche) | | | |
| R5-04 | (idem) | | | |
| R5-05 | (idem) | | | |
| R5-06 | (idem) | | | |
| R5-07 | Correções no Manga e no Aranda que o roteiro dos três apps espera (endereço estranho no Manga e as demais do "O que ainda falta", itens 7 a 9 do RELATORIO-CEO.md); o texto completo não chegou ao Rafa | (quem distribui preenche) | | |

## Commits e envios de quem orquestra

| Quando (UTC) | Quem | O quê | Motivo |
| --- | --- | --- | --- |
| 22/12/2026 02:54 | orquestrador | commit `406e56c` em `inicio`, com as mudanças de design do Theus (contorno no cartão do estouro, "Lançar" no meio da barra de baixo sem botão flutuante, tema escuro próprio) | ordem direta do dono; o `DESIGN.md` ainda descreve o desenho antigo |
| 22/12/2026 (hora não registrada) | orquestrador | envios a `origin/inicio` (Real) e a `integracao-real` (Aranda e Manga) | cópia de segurança; o dono foi avisado |

As duas linhas acima foram escritas pelo Rafa a partir do que a distribuição da rodada 5 informou; a hora do commit vem do `git log`.
