# Estado da rodada 5

Uma linha por ordem: dono, situação e último commit. Quem fecha uma ordem atualiza a linha dela na hora.
Commit ou envio ao remoto feito por quem orquestra entra na segunda tabela, com autor, hora e motivo.
O quadro de pendências (`PENDENCIAS.md`) continua sendo só da Kaká; aqui fica só onde cada ordem está.

| Ordem | O quê | Dono | Situação | Último commit |
| --- | --- | --- | --- | --- |
| R5-01 | `conferir-tela.cjs` roda todos os passos, lista todas as falhas, `--passo N`, `--fumaca`, resultado com o hash do commit; regras de conta no `npm test` | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (QA) | `f984b25` (evidências em `entregas/rodada-5/backend/R5-01-*`) |
| R5-02 | Roteiro `scripts/tres-apps.cjs` (os três apps juntos em `/real/`, `/treinos/` e `/manga/`) e acerto do `INTEGRACAO.md` | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (segurança e QA) e o Léo confirmar a leitura das duas condições dele. Passa com Aranda `39dd5e5` e Manga `832caa2` | `83f2de5` (evidências em `entregas/rodada-5/backend/R5-02-*`) |
| R5-03 | Meta e livre do mês: guardar a parcela do mês não muda o livre do mês nem o valor da semana (prazo e valor fixo); a folha Guardar não sugere segunda parcela no mesmo mês | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (QA) e a decisão da Claudia sobre o campo "Já guardado" da folha Editar meta (ver relato) | `6533af5` (correção), `c78c672` (teste pendente do "Já guardado"); tela conferida sobre `c78c672` (evidências em `entregas/rodada-5/backend/R5-03-*`) |
| R5-04 | Saída com duas abas: o botão Sair pergunta às outras abas e olha a cópia do aparelho; pendência em outra aba mostra "Sair sem enviar?" | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (Léo: sessão e armazenamento; Bia) e o Theus ler o texto novo do aviso. Tabela de casos não validada antes; um caso fica sem cobertura (aba congelada e cópia regravada). Vizinhos: Aranda tem a mesma causa, não corrigida; Manga não perde, guarda à espera | `2382e06` (evidências em `entregas/rodada-5/backend/R5-04-*`) |
| R5-05 | Extrato: a anotação esconde CPF com espaço ou barra, CNPJ com letras, e-mail e telefone depois de PIX; README diz o que cobre e o que não cobre | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (Léo e Bia). Lista de casos em `web/src/extrato-mascara.test.js`, não validada antes | `cea93ed` (evidência em `entregas/rodada-5/backend/R5-05-npm-test.txt`) |
| R5-06 | Telas sem miudeza: (a) a mensagem de sucesso sai quando o campo seguinte dá erro; (b) o aviso da entrada diz que outra conta descarta o que espera; barra de baixo em 360 px e guarda de toque duplo | Duda | fechada pela Duda em 22/12/2026; falta a revisão do Theus (tela e o texto novo do aviso) e a decisão da Claudia sobre a guarda de toque duplo (proposta: 500 para 350 ms, não aplicada). `npm test` 106 de 107 (1 pendente da R5-03), `conferir-tela.cjs` 22 de 22 | `eb5005c` (evidências em `entregas/rodada-5/frontend/R5-06-*`) |
| R5-07 | Manga e Aranda coexistindo com o Real: (a) endereço estranho, (b) cópia que espera a conta enxuta, com dono, data, prazo de 30 dias (suposição, aguarda o dono) e aviso na entrada, (c) guardião só guarda HTML como página | Duda, cobrindo os vizinhos (revisor: Léo) | feita, aguardando a revisão do Léo; `npm test` passa nos dois (Manga 30, Aranda 133) e `scripts/tres-apps.cjs` passa 6 de 6 sobre estes commits. Prova em `entregas/rodada-5/frontend/` de cada repositório | Manga `integracao-real`: `87af1b1` (a), `fab9523` + `e0db938` (b), `832caa2` (c). Aranda `integracao-real`: `d624aca` + `e85d14e` (b), `8b4ecd2` (c), `39dd5e5` (a) |

## Commits e envios de quem orquestra

| Quando (UTC) | Quem | O quê | Motivo |
| --- | --- | --- | --- |
| 22/12/2026 02:54 | orquestrador | commit `406e56c` em `inicio`, com as mudanças de design do Theus (contorno no cartão do estouro, "Lançar" no meio da barra de baixo sem botão flutuante, tema escuro próprio) | ordem direta do dono; o `DESIGN.md` ainda descreve o desenho antigo |
| 22/12/2026 (hora não registrada) | orquestrador | envios a `origin/inicio` (Real) e a `integracao-real` (Aranda e Manga) | cópia de segurança; o dono foi avisado |

As duas linhas acima foram escritas pelo Rafa a partir do que a distribuição da rodada 5 informou; a hora do commit vem do `git log`.
