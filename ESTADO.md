# Estado da rodada 5

Uma linha por ordem: dono, situação e último commit. Quem fecha uma ordem atualiza a linha dela na hora.
Commit ou envio ao remoto feito por quem orquestra entra na segunda tabela, com autor, hora e motivo.
O quadro de pendências (`PENDENCIAS.md`) continua sendo só do Kaká; aqui fica só onde cada ordem está.

| Ordem | O quê | Dono | Situação | Último commit |
| --- | --- | --- | --- | --- |
| R5-01 | `conferir-tela.cjs` roda todos os passos, lista todas as falhas, `--passo N`, `--fumaca`, resultado com o hash do commit; regras de conta no `npm test` | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (QA) | `f984b25` (evidências em `entregas/rodada-5/backend/R5-01-*`) |
| R5-02 | Roteiro `scripts/tres-apps.cjs` (os três apps juntos em `/real/`, `/treinos/` e `/manga/`) e acerto do `INTEGRACAO.md` | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (segurança e QA) e o Léo confirmar a leitura das duas condições dele. Passa com Aranda `39dd5e5` e Manga `832caa2` **Revisão do Léo (22/12/2026, sobre `83f4443`): aprovada.** Roteiro rodado de novo, 6 de 6 (`entregas/rodada-5/tres-apps-83f4443.json`); leitura das duas condições confirmada. Falta a Bia. | `83f2de5` (evidências em `entregas/rodada-5/backend/R5-02-*`) |
| R5-03 | Meta e livre do mês: guardar a parcela do mês não muda o livre do mês nem o valor da semana (prazo e valor fixo); a folha Guardar não sugere segunda parcela no mesmo mês | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (QA) e a decisão da Claudia sobre o campo "Já guardado" da folha Editar meta (ver relato) | `6533af5` (correção), `c78c672` (teste pendente do "Já guardado"); tela conferida sobre `c78c672` (evidências em `entregas/rodada-5/backend/R5-03-*`) |
| R5-04 | Saída com duas abas: o botão Sair pergunta às outras abas e olha a cópia do aparelho; pendência em outra aba mostra "Sair sem enviar?" | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (Léo: sessão e armazenamento; Bia) e o Theus ler o texto novo do aviso. Tabela de casos não validada antes; um caso fica sem cobertura (aba congelada e cópia regravada). Vizinhos: Aranda tem a mesma causa, não corrigida; Manga não perde, guarda à espera **Revisão do Léo (22/12/2026, sobre `83f4443`): o commit fica, a ordem não fecha.** Com teste: quando a outra aba não responde em 0,4 s, o aviso não aparece se a aba do botão voltou ao foco antes (ela regrava a cópia do aparelho sem a pendência), e 1 lançamento some sem aviso. A mesma regravação perde o lançamento de uma aba fechada sem enviar, sem ninguém tocar em Sair (defeito de antes da ordem). Pede ordem nova (cópia do aparelho por aba). Casos e saída em `entregas/rodada-5/seguranca-privacidade/R5-04-*`. | `2382e06` (evidências em `entregas/rodada-5/backend/R5-04-*`) |
| R5-05 | Extrato: a anotação esconde CPF com espaço ou barra, CNPJ com letras, e-mail e telefone depois de PIX; README diz o que cobre e o que não cobre | Rafa | fechada pelo Rafa em 22/12/2026; falta a revisão (Léo e Bia). Lista de casos em `web/src/extrato-mascara.test.js`, não validada antes **Revisão do Léo (22/12/2026, sobre `83f4443`): aprovada com ressalva.** O que a ordem pediu está coberto; 24 casos novos falham (20 formatos que passam sem máscara, 4 que são mascarados sem dever) e pedem ordem nova: `entregas/rodada-5/seguranca-privacidade/R5-05-casos-leo.json`. Falta a Bia. | `cea93ed` (evidência em `entregas/rodada-5/backend/R5-05-npm-test.txt`) |
| R5-06 | Telas sem miudeza: (a) a mensagem de sucesso sai quando o campo seguinte dá erro; (b) o aviso da entrada diz que outra conta descarta o que espera; barra de baixo em 360 px e guarda de toque duplo | Duda | fechada pela Duda em 22/12/2026; falta a revisão do Theus (tela e o texto novo do aviso) e a decisão da Claudia sobre a guarda de toque duplo (proposta: 500 para 350 ms, não aplicada). `npm test` 106 de 107 (1 pendente da R5-03), `conferir-tela.cjs` 22 de 22 **Revisão do Theus (22/12/2026, sobre `37c43ed`): aprovada na tela e no texto do aviso;** continua faltando a decisão da Claudia sobre a guarda. Achados de design para ordem nova do front-end (não são do R5-06): anel de foco some no cartão verde (1,00:1 claro, 2,53:1 escuro); mensagem rápida cobre título e botões no celular em conta de verdade; em 360 px o cabeçalho da Semana quebra e a data de "Vence nesta semana" é cortada. `DESIGN.md` atualizado para o desenho atual. Não verificado: aparelho de verdade, conta de verdade, leitor de tela | `eb5005c`; revisão e `DESIGN.md` no commit do Theus com "R5-06" no título (`entregas/rodada-5/design/`) |
| R5-07 | Manga e Aranda coexistindo com o Real: (a) endereço estranho, (b) cópia que espera a conta enxuta, com dono, data, prazo de 30 dias (suposição, aguarda o dono) e aviso na entrada, (c) guardião só guarda HTML como página | Duda, cobrindo os vizinhos (revisor: Léo) | feita, aguardando a revisão do Léo; `npm test` passa nos dois (Manga 30, Aranda 133) e `scripts/tres-apps.cjs` passa 6 de 6 sobre estes commits. Prova em `entregas/rodada-5/frontend/` de cada repositório. **Revisão do Léo (22/12/2026): Aranda aprovado; Manga (a) e (c) aprovados; Manga (b) volta para correção**: conta lenta depois da volta regrava documento inteiro (1 de 11 pesos fictícios sobra). Teste e casos em `entregas/rodada-5/seguranca-privacidade/` (R5-07-relato.md) | Manga `integracao-real`: `87af1b1` (a), `fab9523` + `e0db938` (b), `832caa2` (c). Aranda `integracao-real`: `d624aca` + `e85d14e` (b), `8b4ecd2` (c), `39dd5e5` (a) |

## Correções da revisão (segunda passada da rodada 5, 22/12/2026)

Achados da Bia, do Léo e do Theus sobre as ordens acima, corrigidos pelo Rafa (com a parte de tela que cabia à Duda).
Um commit por achado. Falta a revisão de cada um (Bia: R5-03a a d; Léo: R5-04a, R5-04b, R5-05a, R5-05b, R5-02a, R5-02b, R5-07d, R5-07e; Theus: R5-06c a e).
Fecho rodado sobre `ffd547d` (Real), `d39f9a1` (Manga) e `f56f487` (Aranda): `entregas/rodada-5/backend/R5-fecho-roteiros.txt`.

| Ordem | O quê | Dono | Situação | Commit |
| --- | --- | --- | --- | --- |
| R5-03a | Trocar o "Já guardado" na folha Editar meta grava a diferença no histórico; o livre e a semana não mudam (57,93 antes e depois, na tela) | Rafa | corrigida; falta a Bia. Decisão que fica com a Claudia: meta nova já com valor guardado segue sem linha no histórico | `78f3f12`, `9d8cc44` (teste pendente saiu do `todo`) |
| R5-03b | Semana que atravessa a virada do mês muda no dia 1 para quem não guardou a parcela exata | Rafa | **corrigida na ordem OF-R4 (branch `open-finance`), pela decisão 2 da Claudia:** a semana guarda o valor com que começou (675,45 e 491,13 não mudam no dia 1) e a diferença cai nas semanas seguintes (657,53; 547,38; 472,38). Falta a Bia refazer à mão os números das semanas seguintes | `48bcfd0` (teste antigo), commit da OF-R4 com "virada do mês" no título |
| R5-03c | Reabrir em janeiro fechamento de dezembro refaz a parcela de janeiro | Rafa | regra escrita no README, com teste (2.130,37 → 2.100,00) | `6408fd1` |
| R5-03d | Meio centavo no valor da semana (672,625 dá 672,63) | Rafa | corrigida | `62ac087` |
| R5-04a | Fila por aba no aparelho (`real:pend:<aba>`), adoção ao abrir e ao voltar ao foco, "Sair mesmo assim" pergunta de novo, marca de saída no lugar da janela de 15 s | Rafa | corrigida no Real (S2, S8, S9, S10 em `scripts/abas-saida.cjs`); ameaças e casos não validados pelo Léo antes. **Manga e Aranda: mesma causa, não corrigida** **Revisão do Léo (22/12/2026, sobre `f1b7c80`): aprovada.** `abas-saida.cjs` 8 de 8 e sonda própria com saída 0; limite medido: sem espaço no aparelho para a chave da aba, o lançamento da aba fechada se perde (OF-S04). `entregas/open-finance/seguranca/relato.md` | `3ce0d11`, `4160dc6` (caso 18c) |
| R5-04b | Teto de 500 na resposta das outras abas (S7) | Rafa | corrigida **Revisão do Léo (22/12/2026, sobre `f1b7c80`): aprovada** | `8a005fc` |
| R5-05a | Máscara do extrato: os 24 casos do Léo | Rafa | corrigida (24 de 24). Decisão tomada pelo Rafa, para a Claudia confirmar: CPF de 10 dígitos é escondido só em linha de transferência | `9ee3fb6` |
| R5-05b | E-mails fictícios só em `exemplo.test` | Rafa | corrigida (testes e 2 roteiros) | `f6d0a41`, `145ae2a` (conserto de um assert que quebrei no primeiro) |
| R5-02a | Condição 2 do `INTEGRACAO.md`: link com `noopener` não é código de terceiros | Rafa | corrigida | `9af579b` |
| R5-02b | `tres-apps.cjs`: conferências `barras` e `abas` | Rafa | feita; `abas` cobre só o Real | `10d567c` |
| R5-06c | Anel de foco no cartão verde (5,04:1) | Rafa, na parte da Duda | corrigida; falta o Theus | `5e273f4` |
| R5-06d | Cabeçalho da Semana em uma linha em 360 px | Rafa, na parte da Duda | corrigida só na semana de hoje (em outra semana, com "Esta semana", uma linha cortava o título); falta o Theus | `0f3f427` |
| R5-06e | "+ Tarefa" na segunda linha abaixo de 390 px, data sem reticências | Rafa, na parte da Duda | corrigida; falta o Theus | `fb1abd3` |
| R5-07d | Manga: alteração feita antes de a conta responder é somada ao documento da conta | Rafa (repositório do Manga, `integracao-real`) | corrigida pela alternativa do Léo (mescla), porque o roteiro dele exige 11 pesos e 8 itens; roteiro sai com 0 com e sem `PRIMEIRO=1`. Casos 3 e 4 do Léo não rodados na tela **Revisão do Léo (22/12/2026, sobre Manga `d39f9a1`): aprovada.** Os 4 casos com saída 0, os casos 3 e 4 rodados na tela (`entregas/open-finance/seguranca/R5-07d-saida-manga-d39f9a1.txt`) | Manga `4b8fd03` |
| R5-07e | Relógio atrasado renova o prazo de 30 dias | Rafa | limite aceito e registrado nos três | Real `ffd547d`, Manga `d39f9a1`, Aranda `f56f487` |

Não corrigidos, à espera de decisão (Claudia ou dono): guardar além do alvo da meta; mensagem rápida que cobre o título no
celular (mudança visual, pede aprovação do dono); "Guardar" como botão principal em meta alcançada; guarda de toque duplo
(500 ou 350 ms); Aranda manter ou descartar a fila da outra conta; enxugamento da cópia só quando o próprio app abre.

## Open Finance: ordens da revisão (anexo da Claudia, `entregas/open-finance/ceo/anexo.md`)

| Ordem | O quê | Dono | Situação | Commit |
| --- | --- | --- | --- | --- |
| OF-R4 | Valor de semana que já começou não muda sozinho: fixa paga pelo banco fora do normal (406,45 nas que passaram, 376,45 nas abertas) e virada do mês (675,45 e 491,13 não mudam no dia 1) | Rafa (revisa: Bia) | feita pelo Rafa em 22/12/2026; falta a Bia (conta, e refazer à mão as semanas seguintes da virada), o Theus e a aprovação do dono para a frase nova no cartão da semana e na fila (mudança visual), e a decisão da Claudia sobre dois achados da mesma causa (testes pendentes em `web/src/of-fixa.test.js`) | `aafbfd7` (fixa) e o commit seguinte, "OF-R4 (dinheiro, virada do mês)" |
| OF-R5 | `OPEN-FINANCE.md` sem as duas frases velhas da seção 4; `troca-de-conta.cjs` 20 vezes | Rafa | frases trocadas (grep vazio). **Roteiro: 14 de 20; as 6 falhas têm a mesma causa, achada e não corrigida** (a fila de envio não para antes de `supabase.auth.signOut()`: uma leitura de `real_docs` sai sem sessão, com a chave pública). Mexe em sessão: pede ordem nova, com o Léo antes | commit "OF-R5"; saídas e causa em `entregas/open-finance/backend/OF-R5-troca-de-conta-20x.txt` |
| OF-R6 | Fechar a semana com item dela na fila do banco avisa antes (decisão 7): quantos são e quanto somam, com "Conferir antes"; cenas 23 a 25 no `conferir-of.cjs` e conferência da frase "de X para Y" do cartão da semana | Duda (revisam: Theus e Bia) | feita pela Duda em 22/12/2026; falta o Theus (texto e tela do aviso), a Bia (soma) e a aprovação do dono (mudança visual). Só provada na demonstração. Achado OF-R6-A1 (dinheiro, média) para a Claudia: a folha de fechamento e o aviso "A semana passada terminou com..." não descontam o "A conferir" que o cartão da mesma semana desconta | commit "OF-R6"; folhas em `entregas/open-finance/frontend/OF-R6-contato-{cel,tab,pc}.jpg` |

## Commits e envios de quem orquestra

| Quando (UTC) | Quem | O quê | Motivo |
| --- | --- | --- | --- |
| 22/12/2026 02:54 | orquestrador | commit `406e56c` em `inicio`, com as mudanças de design do Theus (contorno no cartão do estouro, "Lançar" no meio da barra de baixo sem botão flutuante, tema escuro próprio) | ordem direta do dono; o `DESIGN.md` ainda descreve o desenho antigo |
| 22/12/2026 (hora não registrada) | orquestrador | envios a `origin/inicio` (Real) e a `integracao-real` (Aranda e Manga) | cópia de segurança; o dono foi avisado |
| 22/12/2026 09:08 | orquestrador | envio de `dba8772` a `origin/inicio` | cópia de segurança; autorização do dono em conversa ("pode"), segundo o orquestrador. Não foi para `main` |
| 22/12/2026 09:08 | orquestrador | envio de `864c4e3` a `origin/open-finance` | cópia de segurança; autorização do dono em conversa ("pode"), segundo o orquestrador. Não foi para `main` |
| 22/12/2026 10:15 | orquestrador | envio de `8da743d` a `origin/open-finance` | cópia de segurança; autorização do dono em conversa ("pode"), segundo o orquestrador. Não foi para `main` |

Conferência do Kaká (23/12/2026): os três envios batem. `git branch -r --contains` dá só `origin/inicio` para `dba8772` e só `origin/open-finance` para `864c4e3` e `8da743d`. O histórico local de envios marca 09:08:05, 09:08:09 e 10:15:58 UTC. Li o registro local, sem consultar o GitHub; não vi a conversa da autorização.

Conferência do Kaká no fecho (22/12/2026): o histórico local do Real mostra os envios a `origin/inicio` em 22/12 às 03:19:16 UTC (`406e56c`) e 03:29:58 UTC (`d074576`). No remoto, `integracao-real` está em `7159e5e` (Aranda) e `2807c74` (Manga); a hora desses dois envios não está registrada em lugar nenhum. (**Corrigido em 23/12/2026:** os clones não confirmam essa frase; ver a linha seguinte.) Nenhum commit da rodada 5 foi enviado.

Item 18, resposta do orquestrador (23/12/2026): nos clones do Aranda e do Manga não existe branch remoto `integracao-real` nem `custo-na-rotina`; só `origin/main` (Aranda) e `origin/claude/manga-inicial` (Manga). (**Corrigido em 23/12/2026, com consulta ao GitHub:** `integracao-real` existe lá, em `7159e5e` no Aranda e `2807c74` no Manga; os clones daqui é que estão desatualizados.) Conferi com `git branch -a`: `7159e5e` e `2807c74` estão só em branches locais, e o registro local não mostra envio nem busca depois da clonagem de 21/12. Isso é o que os clones mostram; não prova o que há no GitHub, que não consultei. A linha da tabela acima sobre envios a `integracao-real` fica, portanto, sem confirmação.

Correção do Theus (22/12/2026): as mudanças de design estão no commit `08d1f78`; o `406e56c` só altera `scripts/conferir-tela.cjs`. O `DESIGN.md` já descreve o desenho atual.

As duas linhas acima foram escritas pelo Rafa a partir do que a distribuição da rodada 5 informou; a hora do commit vem do `git log`.

## Auditoria de fecho (Kaká, 22/12/2026)

Build próprio, em clones separados: Real `e238692`, Aranda `f56f487`, Manga `d39f9a1`. `npm test` 125, 133 e 32, sem falha.
`conferir-tela.cjs` 22 de 22 (69 conferências); `tres-apps.cjs` 8 de 8; `troca-de-conta`, `abas-saida` (8) e `conferir-guardar` (10) passam.
Anexo: `entregas/rodada-5/projetos/auditoria-de-fecho.md`. O que está aberto: `PENDENCIAS.md`.

**O bloqueio de publicar os três apps juntos não cai ainda.** Roteiro dos três: passa. R5-04 e R5-07: não fechadas.

| Ordem | Situação no fecho | O que falta |
| --- | --- | --- |
| R5-01 | feita, sem revisão | Bia |
| R5-02 | feita; Léo aprovou a primeira entrega | Léo na R5-02a e b; Bia |
| R5-03 | aberta | Claudia decide a regra da virada do mês (R5-03b); Bia revê a, c, d |
| R5-04 | **não fechada** | Léo revê a R5-04a e b; a mesma causa no Manga e no Aranda sem correção |
| R5-05 | feita; Léo aprovou com ressalva | Léo na R5-05a e b; Bia; Claudia confirma o CPF de 10 dígitos |
| R5-06 | feita; Theus aprovou | Theus na R5-06c, d, e e nos dois textos novos da saída; Claudia decide a guarda de toque duplo |
| R5-07 | **não fechada** | Léo revê a R5-07d (Manga); casos 3 e 4 dele rodados |

Processos sem dono no fecho: ids 794 (porta 4741) e 9209 (porta 4742). Quem encerra: o orquestrador.

## Rodada calmo (branch `calmo`)

| Ordem | O quê | Dono | Situação | Último commit |
| --- | --- | --- | --- | --- |
| C3 | Semana (sobra, estourada, "Ver a conta da semana", fila "um pedido por vez", "Como ajeitar", fechar a semana) e Lançar no visual calmo; roteiros de tela atualizados | Duda | feita; falta a revisão (Theus: tela; Bia: números). Provisório até a C5: tela "Do banco" (cartão antigo dentro da nova moldura), espera do banco na segunda (D3) e `conferir-of.cjs`, que ainda procura a Semana antiga. Até a C4 a barra diz "Fixas" e Lançar já diz "Contas". Teclado do celular conferido só por imitação | ver `git log --grep '^C3'` |
| C3, correção da revisão | C3-T1, T2, B1, B2 e B3 (o gasto do banco sem resposta sai do que sobra em toda conta de semana, no fechamento e no que passa adiante), T3 (mensagem embaixo), T4 (textos) e T5 (barra lateral). C3-B4 em `PENDENCIAS.md`, item 18 | Duda | feita; falta a Bia (números; mexeu em `logic.js`, que é do Rafa) e o Theus (tela) | commit "C3 (correção da revisão)" |
| C4 | Contas (ex-Fixas), Planos, Metas e primeiro uso no visual calmo; OF-R4-A1 ligado na folha de conta, renda e meta (a parte que estava na C5); números em `entregas/calmo/frontend/C4-numeros.md` | Duda | feita; falta a revisão (Theus: tela; Bia: números). Mês e Ajustes só trocaram o nome e os centavos: o visual calmo deles não está em nenhuma ordem | ver `git log --grep '^C4'` |
| C4, correção da revisão | T1 (altura das folhas no PC), T2 (o Mês desconta o gasto do banco sem resposta), T4, T5, B1 (frase do efeito nas semanas), B2 (plano de outra semana) e B3 (contas acima da renda, no Mês e na Semana). T3 em `PENDENCIAS.md`, item 22. A lista de achados chegou cortada à Duda no meio do B3: conferir se havia outro depois dele | Duda | feita; falta a Bia (números; mexeu em `monthPace`, de `logic.js`, e em `of.js`, que são do Rafa) e o Theus (textos e tela) | commit "C4 (correção da revisão)" |
| C5 | "Do banco" no visual calmo (Falta você, Entrou sozinho, trocar grupo e dia, "Não é gasto"), até quando o banco está contado, fechar a semana só depois de o banco trazer o domingo (D3); saem "só observando", "Ensine o Real" e a aprovação em lote; OF-D01 a D04, R2-05 e R2-06; `conferir-of.cjs` refeito | Duda | feita; falta a revisão (Theus: tela; Bia: regra da segunda e `of.js`, que é do Rafa; Léo: `backup.js`, campos novos). Nunca rodou com o banco de verdade | ver `git log --grep '^C5'` |
| C5, correção da revisão | B1 (gasto com o dia trocado sumia), B2 (peso da dúvida depois de trocar o dia; também plano, conta e semana fechada), T1 a T6. Cenário novo `?demo&banco=espera`. A lista de achados chegou cortada à Duda no meio do B2: conferir se havia outro depois dele | Duda | feita; falta a Bia (mexeu em `of.js`, que é do Rafa) e o Theus (tela). Abertos: `PENDENCIAS.md`, 24 a 26 | commit "C5 (correção da revisão)" |
| C8 | Achados do banco de regra e de servidor (S01, S02, S03, S05, S06, R2-01 a R2-04, R2-07, A1, A2, D4, R5-01) | Rafa | feita; falta a revisão (Bia: números; Léo: máscara, sessão e `was`). A1 só some da folha de editar quando a Duda ligar `setFixed`, `setIncome` e `setGoal` na C5: ver `entregas/calmo/ACHADOS-BANCO.md` | `af0f016`, `7b70c59` (testes antigos) |
| C7, correção dos achados finais | C7-B1 (Real: conta criada, editada ou apagada refaz a dúvida do gasto do banco que espera), L2 e L1 (Aranda: custo digitado sem rede não passa por cima do que mudou no Real depois; sem espaço no aparelho, o custo não some). O resto em `PENDENCIAS.md`, 27 a 34. A lista de achados chegou cortada no L3 | Rafa | feita; falta a Bia (números) e o Léo (fila de custos) | Real `e16273a`; Aranda `2b17510`, `9c8194d` |
| F1 | C7-01 (plano que o app sugere: pesa só o gasto do banco até a resposta), L3 (resposta que chega depois de apagar não grava nada e a busca volta a funcionar) e L4 (13 dígitos com zeros, CNPJ só com hífens, espaço em volta do hífen). Roteiro novo `conferir-resposta-atrasada.cjs`; o caso "plano" de `conferir-conta-depois-do-banco.cjs` agora falha se der errado. Testes antigos com o peso velho ("só o que passa do plano") trocados no mesmo commit: `calmo-c4`, `calmo-c7`, `of`, `of-casos` e a linha do hífen em `extrato-mascara`. A função `pluggy` leva a máscara nova só quando for publicada de novo | Rafa | feita; falta a Bia (conta) e o Léo (L3, L4). Casos G e H aplicados como na tabela do Kaká, à espera da confirmação da Claudia | ver `git log --grep '^F1'` |
| F2 | Rótulo "Quanto custa?" nos dois campos do Aranda, no README dele e no R5 do `INTEGRACAO.md`; `conferir-integracao.cjs` volta a sair com 0 (17 conferências), aceitando só o botão do custo como diferença do `main` | Rafa | **aberta: falta a D4.** Ela não foi reescrita porque o parecer escrito do Léo sobre a C7-02 não está no repositório. Falta também a Bia | Aranda `61029f8`; Real: ver `git log --grep '^F2'` |
| F3 | Mês e Ajustes iguais ao protótipo, com a tela Bancos à parte; nenhum termo técnico na tela nem nos erros (o app diz "item N da tabela do guia", e a tabela está em `OPEN-FINANCE.md`, seção 10); números em `entregas/calmo/frontend/F3-numeros.md`; `capturar-calmo.cjs`, `conferir-calmo.cjs` e `conferir-of.cjs` cobrem as três telas | Duda | feita; falta o Theus (tela e textos), a Bia (números) e o Léo (o texto de quem guarda os dados e de como parar) | ver `git log --grep '^F3'` |
| F4 | "2 esperam você" (Semana, Do banco, avisos), "Do banco: 2 esperam você" na semana estourada, sinal de menos no que sai e sem a linha "Do banco" no fim da conta da semana, "Os próximos iguais ficam fora." só quando a regra foi gravada (`proximosFicamFora`, em `of.js`, com teste). "Ver todas as contas" não foi tocado: a pergunta 2 do Kaká segue sem resposta | Duda | feita; falta o Theus (textos) e a Bia (L5) | ver `git log --grep '^F4'` |
| F5 | `medir-achados-360.cjs` volta a sair com 0, medindo a linha de "Vence nesta semana" (demonstração e nome de 39 letras) e o anel de foco nos 3 controles do primeiro uso; item 18: valor e data presos no alto de Lançar, medidos com "Parcelar" preenchido pelo teclado, sem e com teclado aberto | Duda | feita; falta o Theus | ver `git log --grep '^F5'` |

**Pendência 23, resposta do Rafa (22/12/2026): a regra está certa, fica como está.** Conta nova já nasce com "Vale a partir de" no mês de hoje e não aparece antes dele. Só com o campo vazio ela vale em todos os meses, inclusive nos de antes de a pessoa usar o app: vazio quer dizer "sempre existiu". Conferido nas funções (conta de R$ 240,00, hoje em janeiro de 2027): com 2027-01, novembro e dezembro ficam em R$ 0,00; vazio, R$ 240,00 em todos. O Real não sabe quando a pessoa começou a usar, e inventar uma data mudaria o valor de meses e semanas que já passaram. "Nada foi marcado neste mês." continua verdade. Quem não quer a conta no passado preenche o campo.

## Auditoria final da rodada calmo (Kaká, 22/12/2026)

Build próprio, em clones: Real `19a7234` (`calmo`), Aranda `eba55f5` (`custo-na-rotina`), Manga `47779a7`. Contas minhas, com números que ninguém tinha usado, e todas as saídas: `entregas/calmo/projetos/G-fecho-roteiros.txt`.

**A rodada não fecha ainda: sobrou um caso de dinheiro (KK-1, item 1 do quadro).** Os 9 bloqueios das releituras (BIA-1 a BIA-6, D-1, D-2 e LEO-7b) estão corrigidos.
D-1 é a BIA-2 e D-2 é a BIA-1. A Bia, o Léo e o Theus revisaram o Real em `3fd45e7`, antes da correção; ninguém além de mim revisou `758e5cd` a `19a7234`.

| Id | Veredito de quem revisou | Commit da correção | Minha conferência em `19a7234` (esperado = obtido) |
| --- | --- | --- | --- |
| B1, B2 | Bia: fechados | `3e024c4` | refeitos no sorteio dela |
| B3 | Bia: **sem veredito**, a descrição do achado não está no repositório (BIA-8) | `c9c83bb` | não verificado |
| B4 | Bia: fechado | `c9c83bb` | `medir-achados-360` passa |
| Item 1 | Bia: certo; Theus: aprovado | `6b8e195` | gasto e custo de 31,90: 1.158,10 esperando; 1.158,10 em "É o mesmo"; 1.126,20 em "É outro" |
| L1, L2 | Léo: aprovados | Aranda `9c8194d`, `2b17510` | testes da suíte |
| F6-L1, F6-L2 | Léo: aprovados | Real `84e62a2`, Aranda `e8a2771` | `conferir-custo-dois-lados` passa |
| F6-L3 (item 4) | Léo: aprovado | `7ba8caa`, `2dd2783` | `apagar-dois-aparelhos` passa |
| CPF, dois formatos (item 6) | Léo: aprovado; sobram outras escritas (LEO-6b) | `ca0385d` | 4 das escritas da LEO-6b ainda passam sem máscara |
| D4, R5 (item 2) | Léo: acesso aprovado, preso à LEO-7b | `1d4e945` | texto da D4 trocado; LEO-7b corrigida |
| T-1 a T-8 | Theus: aprovados. A lista original não está no repositório: ele a refez pelos commits | `c9c83bb`, Aranda `8c2e95e` | abri as 6 montagens novas, 6 de 6, com 3 tamanhos e 2 temas |
| BIA-1 (D-2) | Bia: bloqueava | `5500e2c` | conta de 189: 987; 987; 798 em "É outro" |
| BIA-2 (D-1) | Bia e Theus: bloqueava | `5500e2c` | 64,30: 1.125,70; 1.125,70; 1.061,40. Também com dois navegadores |
| BIA-3 | Bia: bloqueava | `5500e2c`, `1e62e9e` | pix e plano de 145: 1.045 antes e depois de "É o plano" |
| BIA-4 | Bia: bloqueava | `5500e2c`, `aeb65ba` | dois planos e um gasto de 75: 1.040 |
| BIA-5 | Bia: bloqueava | `5500e2c` | dois planos de 42 e três gastos: 1.064 |
| BIA-6 | Bia: bloqueava | `5500e2c` | 93,40 em dois navegadores: 1.306,60 nos dois (antes, 1.213,20) |
| BIA-7 | Bia: menor | `5500e2c` | no limite de 5%, 285,39 e plano de 271,80: 904,61; com 285,40: 632,80 |
| LEO-7b | Léo: bloqueava | `758e5cd` | com os dois apps no navegador: 539,67 (antes, 509,67); "não gastei": 1.190 |
| LEO-1b | Léo: menor | `758e5cd` | 1.116,80 nas duas ordens |
| **KK-1** | **Kaká: bloqueia** | aberto | conta criada depois de um gasto lançado à mão sem anotação, já confirmado pelo banco: a tela diz 798, o certo é 987, sem pergunta |

O commit `5500e2c` sozinho não passa nos testes, segundo o Rafa; só com o seguinte, `0ffd10a`.

**Decisões da Claudia nesta rodada:** (1) plano ou custo que combina com um gasto do banco já lançado pergunta "É o que já entrou?", e até a resposta pesa só o gasto. (2) Gasto sem resposta sai também da semana passada e do fechamento. (3) Casos G e H, 667 e 740: confirmados. (4) "Ver todas as contas" fica como está. (5) D4 com o texto do Léo. (6) No Aranda, "+ Quanto custa?".
Conferi (2) com 88,15 na semana passada, 1.101,85 na semana e no fechamento; e (3) com outros valores, 987 e 1.070.

**Falta o aval dela** para a mesma regra em conta, lançamento à mão e pix, e para o caso F, que muda de 302 para 482 (item 2 do quadro).

Resposta dela: sim para os três, e o KK-1 vira ordem. Ver a seção seguinte.

## Bloqueios da revisão de 23/12/2026 (Rafa)

Feitos, à espera da revisão. `npm test`: Real 527, Aranda 195, Manga 57, sem falha. `tres-apps.cjs` com os três commits: 9 de 9 (`entregas/rodada-5/tres-apps-8844536.json`).

| Id | Commit | Contra a versão de antes |
| --- | --- | --- |
| RAFA-5, RAFA-7 | Real `0ab9531` | sorteio "Contas que mudam", semente 77, 20.000: 311 erros antes; 0 em 60.000 nas sementes 77, 5, 90417 e 442115 |
| LEO-17 | Real `214725c` e `8844536`, Manga `50c42a3` e `0afa9ed`, Aranda `1498ba8` | os 5 casos de alteração durante a saída lenta falham nos commits de antes, nos três apps |
| MANGA-1, MANGA-2 | Manga `50c42a3` | o mesmo roteiro dá 39 erros antes, 0 agora |

## Conta paga à mão e o banco com outro valor ou outro nome (Rafa, 23/12/2026)

RAFA-5b, RAFA-8, RAFA-9 e SORTEIO-4: Real `0720716`, à espera da revisão. Aranda e Manga não mudaram. A causa era uma só: cada estado da conta (em uso, pausada, encerrada, apagada) tinha a sua regra para reconhecer o pagamento. Agora é uma: conta já paga que segue tirando do mês, e que o banco não pagou, conta uma vez e pergunta.

| Conferência | Antes (`2f78689`) | Agora |
| --- | --- | --- |
| 192 combinações (marcada ou lançada; mantida, pausada, encerrada, apagada; duas semanas; as duas ordens; 6 pagamentos) | 86 erradas (`c45ad5f`: 63) | 0 |
| Tela, 390, 820 e 1280, claro e escuro, `conferir-conta-marcada-e-banco.cjs` | 4.214 e 4.199 | 4.324 nos 36 casos, esperando e em "É a conta" |
| `sorteio-semanas.mjs --n 20000 --contas 40000 --pares 20000`, sementes 77, 5 e 231237 | sem o passo da conta pausada | 0 erros |
| O mesmo, semente 4 | 2 erros em "Contas que mudam" e 1 de dois aparelhos | 0 e 1 (RAFA-3, antigo) |

O sorteio mudou em três pontos: "depois" cobre a conta pausada, encerrada e com outro nome; ele conhece a pergunta nova e confere se ela cabia; e "fevereiro", "janeiro" e "fim" sem mudança nenhuma deixam de contar como passo.

## Conta não marcada, nomes parecidos e "É uma conta do mês" (Rafa, 23/12/2026)

- **RAFA-11 e RAFA-12:** o gasto do banco parecido com uma conta conta uma vez até a resposta, com a conta marcada ou não, com outro nome, ou com uma palavra igual à de outra conta. Tabela com os números e um teste por linha: `OPEN-FINANCE.md`, CM-01 a CM-16.
- **Botão "É uma conta do mês"** em toda pergunta de grupo e em "Entrou sozinho". **RAFA-6:** a folha avisa que apagar a conta paga à mão tira o valor do mês.
- **Causa:** a leitura do banco só procurava conta de outro nome entre as já marcadas, e parava na primeira conta com qualquer palavra igual, sem comparar os nomes.
- **Testes antigos mudados, porque guardavam a regra de antes:** C7-B1 (conta editada), dois da RAFA-8, OF-R2-04, BIA-1 (valor diferente) e os números do OF-05 (uma pergunta a mais por mês inventado).
- **Custo:** a compra comum parecida com uma conta aberta também pesa a menos até a resposta (RAFA-10, aceito), e o app pergunta um pouco mais.
- **Já existia:** `sorteio-semanas.mjs --semente 11` sai com 1 aqui e em `a96d2db`, no mesmo sorteio (11002563, RAFA-3).
- **Não verificado:** banco e celular de verdade, leitor de tela, Safari e Firefox, dois aparelhos na tela.

## Auditoria do KK-1 (Kaká, 23/12/2026)

Build próprio, em clones: Real `c45ad5f` (`calmo`), Aranda `8d9fe30` (`custo-na-rotina`), Manga `47779a7`. `npm test`: Real 472 de 472, Aranda 180 de 180. Os dois builds saem com 0.

**O KK-1 está pronto nos casos pedidos. A rodada não fecha: o RAFA-4 é dinheiro errado na tela.**

**Conta minha.** Renda 5.425 / 31 x 7 = 1.225. Conta Gás de 231, dia 12, criada em 13/01: 231 / 21 x 7 = 77 por semana. Na tela, em 390, 820 e 1280 px, claro e escuro, com três lançamentos à mão (confirmado pelo banco sem nome, outro nome, banco desligado) e a conta criada antes e depois: 270 conferências, saída 0.

| Entrada | Esperado | Obtido |
| --- | --- | --- |
| 231 à mão, sem resposta | 1.225 - 77 = 1.148, com a pergunta | 1.148,00, pergunta nos 36 casos |
| "É o mesmo" | 1.148 | 1.148,00 |
| "É outro" | 1.148 - 231 = 917 | 917,00 |
| 237 à mão: "É o mesmo"; "É outro" | 1.148 - 6 / 3 = 1.146; 1.148 - 237 = 911 | 1.146,00; 911,00. Esperando: 1.142,00 (KAKA-1 no quadro) |
| "Gás venceu" na Semana | some na pergunta, volta em "É outro" | assim nos 36 casos |
| Mesmo roteiro na versão de antes, `19a7234` | tem de falhar | falha: 917,00 sem pergunta |
| **Conta de 231 paga pelo banco na semana passada, pausada ou apagada nesta** | **semana 1.148; mês 5.194** | **1.263,50 e 5.425 (RAFA-4)** |

Abri as 72 capturas minhas, em 3 folhas, e 1 das 3 montagens do Aranda (celular): sem tela quebrada. Meu roteiro ficou fora do repositório, porque a ordem era commitar só este arquivo e o quadro.

| Comando | Saída |
| --- | --- |
| `G-fecho-conta-e-mao.cjs`, `kk1-respostas.cjs`, `kk1-tela.cjs`, `G-fecho-dois-aparelhos.cjs` | 0, `PASSOU` |
| `kk1-semana-passada.cjs` | **1, `FALHOU: 24`** |
| `sorteio-semanas.mjs --n 20000`, sementes 231237 (nova) e 91357 | 0, `PASSOU` |
| `kk1-oraculo.mjs 20000 5425` | 0, 145.984 conferências |
| Aranda, `texto-cinza-nos-campos.cjs` | 0, menor contraste no escuro 4,61:1 |
| `tres-apps.cjs`, com os três commits acima | 0 |

### Vereditos por id

| Id | Veredito | Commit |
| --- | --- | --- |
| KK-1 | Pronto nos 4 casos e com o banco desligado (Bia e Kaká) | `08a9270` a `f5dc45d`, `4660dc3`, `aa52482` |
| KK1-A, B, C, D | Bia: corrigidos | `4660dc3` |
| LEO-8, LEO-9 | Bia: corrigidos, com dois navegadores. Falta o Léo reler | `4660dc3` |
| BIA-R1, BIA-R2, RAFA-1 | Bia: corrigidos. `kk1-respostas.cjs` passou também comigo | `aa52482` |
| Regra do sorteio para plano negado | Bia: concorda | `5264ce9` |
| **RAFA-4** | **Bia e Kaká: bloqueia.** Depois desta auditoria: corrigido pelo Rafa, sem revisão ainda | `4c56ef1` |
| LEO-7b, LEO-1b | Léo releu `758e5cd` a `f5dc45d` e não citou os dois. Vale a minha conferência em `19a7234` | `758e5cd` |
| Telas e textos do KK-1 | Theus: aprovados em `f5dc45d`, com T-1 a T-6 abertos. Telas de `4660dc3` e `aa52482`: não viu (T-7) | `f5dc45d` |
| "Luz venceu na terça" (item 9) | Fechado | `f5dc45d` |
| V-1 (item 6) | Fechado: Theus aprovou, e medi de novo | Aranda `8d9fe30` |

### Respostas da Claudia

| Item | Resposta | Situação |
| --- | --- | --- |
| 1 (KK-1) | Pergunta "É o que já entrou?" com a tolerância de hoje, sem depender do nome, da ordem de criação ou do banco ligado. Pesa uma vez até a resposta | fechado |
| 2 | Sim: a regra vale para conta, lançamento à mão e pix; o caso F muda de 302 para 482; "De qual plano é?" pesa como gasto do banco | fechado |
| 8, hoje 11 | Limites do `INTEGRACAO.md` aceitos. Vira ordem só se acontecer no uso | sai do quadro |
| 16, hoje 15 | Manga diz "Buscando seus dados" | feito pelo Rafa em 23/12/2026 (Manga `f78cd24`); falta a revisão |
| 17, hoje 16 | Toque duplo em 350 ms nas duas guardas, se o teste passar | aberto; hoje 500 |
| 17, hoje 16 | Meta nova com valor já guardado fica sem linha no histórico | vale como está |
| 17, hoje 16 | CPF de 10 dígitos escondido só em transferência, com o limite no README | fechado: está no README, linhas 148 e 155 |
| 17, hoje 16 | Guardar além do alvo é permitido | vale como está |
| 17, hoje 16 | "Guardar" vira botão comum em meta alcançada | aberto; hoje é o principal |
| 18, hoje 17 | Sair por um app enxuga a cópia dos outros dois. Rafa, com parecer do Léo antes. Obrigatório antes de publicar os três | feito em 23/12/2026 (Real `a38dc2b`, Aranda `d2c6c11` e `20a1c32`, Manga `f72e743` e `ebdf4f9`); falta a revisão do Léo e da Bia |
| 21, hoje 19 | Nada agora. Ordem: duas edições do mesmo item; data ao concluir tarefa e leitura de 45 dias; valor da conta paga no Aranda; grupo apagado e "Outros" | aberto, sem ordem |
| 21, hoje 19 | Tirar de meta para cobrir a semana | sai da lista |

### Textos do Theus à espera da Duda (T-1 a T-3)

Ainda não vistos na tela. Os textos já aprovados na tela entram em `textos.md` (T-6).

- **Contas, frase do alto, com pergunta aberta.** Uma conta: "Parece que ela já foi paga. Falta a sua resposta." Várias, nenhuma paga: "{N} das {total} esperam a sua resposta." (uma: "1 das {total} espera a sua resposta."). Com paga: "{n} de {total} já estão pagas. {N} esperam a sua resposta." (singular: "já está paga", "1 espera").
- **Contas, título da lista, com pergunta aberta:** "Falta pagar ou conferir", com o mesmo valor.
- **Gasto sem anotação.** Cartão: "Um gasto em {grupo} parece a conta “{conta}”." ou "Um gasto em {grupo} parece o plano “{plano}”." Na lista: "Gasto em {grupo}". Resposta: "Gasto em {grupo}: era a conta “{conta}”." e "Gasto em {grupo}: é outro. Os dois contam." Em Planos: "Parece um gasto em {grupo} que você já lançou. O valor só fica separado se for outro gasto." Entrada extra: "Uma entrada extra" no cartão, "Entrada extra" na lista.
- **Fechar a semana:** "Há 1 lançamento dessa semana para conferir, de R$ {v}. O valor pode mudar quando você responder." e "Há {n} lançamentos dessa semana para conferir, somando R$ {v}. O valor pode mudar quando você responder." Com banco: "lançamento do banco dessa semana", "lançamentos do banco dessa semana".
- **Só se a DECISAO-1 for sim:** "É a mesma coisa? O plano “{plano}” e a conta “{conta}” têm valores parecidos." Botões "É a mesma" e "São duas". Nota: "Se for a mesma, conta uma vez só. Se forem duas, as duas contam."

**Não verificado:** conta, banco e celular de verdade; Safari; leitor de tela; endereço publicado; GitHub consultado direto.

## Auditoria dos bloqueios e das decisões (Kaká, 23/12/2026)

Build próprio, em clones: Real `3c2b4c4`, Aranda `fe6a92f`, Manga `0afa9ed`. `npm test`: 545, 195 e 57, sem falha. Os três builds saem com 0.

**A rodada não fecha.** RAFA-4, DECISAO-1, DECISAO-2 e a saída nos três estão certos. O RAFA-12, que a Bia achou, eu confirmei: é dinheiro errado, e em parte nasceu na última correção.

**Contas minhas.** Janeiro: renda 7.440 / 31 x 7 = 1.680 por semana. Conta de 273 criada em 13/01: 273 / 3 = 91 por semana.

| Entrada | Esperado | Obtido |
| --- | --- | --- |
| RAFA-4: 273 paga pelo banco, marcada ou lançada à mão; pausada, retomada ou apagada em 20/01 e em 27/01 (funções) | 1.680 - 91 = 1.589 nas três semanas; mês 7.440 - 273 = 7.167 | igual nos 21 casos |
| RAFA-4 na tela: paga pelo banco, pausada ou apagada em 20/01; 3 tamanhos, 2 temas | 1.589,00 e 7.167 | igual |
| DECISAO-1: conta de 273, plano ou custo do Aranda de 280 (funções nas duas ordens, e tela) | esperando 1.589; "É o mesmo" 1.589; "É outro" 1.589 - 280 = 1.309 | igual |
| DECISAO-2: 87,60 do banco e 90 à mão, sem conta (o mesmo) | 1.592,40; 1.592,40; 1.502,40 | igual |
| RAFA-5, 5b, 8, 9, em fevereiro: conta de 240 marcada; banco com 240 ou 262, outro nome, pausada ou apagada (funções) | 7.200 com 240; 7.178 com 262 | igual |
| **RAFA-12**: "Curso violao" 240 marcada, "Curso ingles" 60 aberta, banco traz CURSO INGLES 66 (funções) | 7.440 - 240 - 66 = 7.134 | **7.074** mantida, pausada, encerrada e apagada. Em `2f78689`: 7.134 nas três últimas, 7.074 na mantida |
| **RAFA-12 na tela**: renda 5.600, "Academia natação" 85 marcada, "Academia" 118 aberta, banco 124,90 e 30,90 | 5.359 | **5.241**, só com a pergunta do grupo; mantida, pausada e apagada, 390, 820 e 1280 |
| **RAFA-11 na tela**: "Ginástica" 124,90 não marcada, banco ACADEMIA 124,90 e 30,90 | 5.444 | **5.319**; 390, 820 e 1280 |

| Comando | Saída |
| --- | --- |
| `tres-apps.cjs`, com os três commits | 0, 9 de 9. Na saída: com e sem rede, acesso vencido, aba fechada no meio, saída que falha, e outra aba gravando durante a saída (LEO-17), nos três |
| `kk1-semana-passada.cjs`, `kk1-conta-apagada.cjs`, `conferir-conta-marcada-e-banco.cjs`, `conferir-conta-paga-e-muda.cjs` | 0, `PASSOU` |
| Manga, `conferir-hoje-e-saida.cjs` | 0, `PASSOU` |
| `sorteio-semanas.mjs --n 20000`, semente 90417 | 1: 2 erros de dois aparelhos (RAFA-3) |
| `sorteio-semanas.mjs --n 20000`, semente 6403 (nova) | 0, `PASSOU` |
| `kk1-oraculo.mjs 20000 7440` | 0, 146.772 conferências |
| `conferir-revisao-c5.cjs` | 1, só o caso 3 (BIA-S2) |

Abri 2 das 6 montagens minhas (celular, DECISAO-1 e DECISAO-2) e 1 captura do RAFA-12. Não é aprovação visual. Meus roteiros ficaram fora do repositório, porque a ordem era commitar só este arquivo e o quadro.

### Vereditos por id

| Id | Veredito | Commit |
| --- | --- | --- |
| RAFA-4 | Bia e Kaká: aprovado | `4c56ef1` |
| DECISAO-1, DECISAO-2 | Bia e Kaká: números certos. Theus: tela aprovada | `f9a3d6f`, `65d2c26` |
| RAFA-5 | Bia e Kaká: aprovado no caso relatado | `0ab9531` |
| RAFA-7 | Bia: aprovado; roteiro passou comigo. Texto novo sem o Theus | `0ab9531` |
| RAFA-5b, RAFA-8, RAFA-9 | Bia e Kaká: corrigidos nos casos pedidos. RAFA-8 e RAFA-9 esperam a Claudia. **A mesma correção trouxe o RAFA-12** | `0720716` |
| **RAFA-12, RAFA-11** | **Bia e Kaká: bloqueiam** | abertos |
| SORTEIO-4 | Bia: corrigido (semente 4) | `0720716` |
| SORTEIO-2 | Bia: cobre os casos novos, mas não sorteia nomes com palavra igual. Isso foi para o RAFA-12 | `4c56ef1`, `0720716` |
| Item 17 (saída) | Léo: limpeza dos vizinhos aprovada (18 casos); reprovou pelo LEO-17. Bia e Kaká: passa nos três | `a38dc2b`; Aranda `d2c6c11`; Manga `f72e743` |
| LEO-16 | Léo: fechado | o mesmo |
| LEO-17 | Bia: aprovado, também com três abas. Kaká: passa. **Falta o Léo reler** | Real `214725c`, `8844536`; Manga `50c42a3`, `0afa9ed`; Aranda `1498ba8` |
| MANGA-1, MANGA-2 | Bia: aprovados (12,25:1 no escuro). Roteiro passou comigo | Manga `50c42a3` |
| Item 15 | Theus: textos aprovados. O que sobrou é o MANGA-BUSCANDO | Manga `f78cd24` |
| V-1, T-7 | Theus: aprovados | Aranda `8d9fe30` |

### Decisões da Claudia

| Id | Decisão |
| --- | --- |
| RAFA-4 | A semana que terminou não muda; o que falta do gasto sai das semanas seguintes. 189 em 3 semanas: 987 em cada, mês 4.461 |
| DECISAO-1 | Plano ou custo do Aranda parecido com uma conta do mês também pergunta: 987, 987 em "É o mesmo", 798 em "É outro" |
| DECISAO-2 | Banco e lançamento à mão, sem conta, usam a tolerância da conta: 116,37 e 118 contam uma vez até a resposta |
| SORTEIO-1 | Só medir, sem mudar a regra. Medida do Rafa, em 60.000 semanas inventadas: o app fechou o plano sozinho 314 vezes, 96 com o gasto errado; esperando a resposta, ficou com um só em 13.874 planos, 4.300 com o errado. O número da semana não muda. Não é a taxa do uso real |
| RAFA-1, LEO-9, KK1-C, KAKA-1 | Aceitos como estão |
| Saída | Sair por um app enxuga a cópia dos outros dois neste aparelho. Obrigatório antes de publicar os três. Nada não enviado se perde sem aviso |

**Não verificado:** conta, banco e celular de verdade; Safari, Firefox e leitor de tela; endereço publicado; GitHub consultado direto; conta apagada com o nome guardado entre dois aparelhos; a semente 9311 (só a Bia rodou).

## Fecho do escopo (Kaká, 23/12/2026)

**Decisão do dono (23/12/2026):** vai esperar o app completo, **com o banco**. Não haverá versão antecipada sem banco. Palavras dele: "esquece a primeira versão sem banco, vou esperar terminarem". Ele também disse que as rodadas viraram "um loop infinito". Por isso o escopo está fechado: RAFA-11, RAFA-12, SB-1 a SB-3, LEO-6b, LEO-12, LEO-14 e os textos do Theus.

**O escopo está feito e aprovado, mas os três ainda não podem ser publicados.** Consultei o GitHub pela primeira vez: a equipe trabalhou sobre um Manga antigo, e o que está no ar tem 16 commits a mais (PUB-5).

### O que rodei

Clones e builds meus, de Real `8c3f550`, Aranda `750d6dc` e Manga `4fb8522`, com banco fictício.

| Comando | Saída |
| --- | --- |
| `npm test` | 583, 202 e 64; 0 falhas |
| `npm run build` | 0 nos três |
| `tres-apps.cjs --so atalho,politica` | 0, 2 de 2. O inteiro (10 de 10) é da Bia, nos mesmos commits; li o registro |
| `mao.cjs` da Bia, com os meus valores (renda 6.300, fevereiro de 2027) | tabela abaixo |
| `tempo2.cjs` da Bia (SB-3) | 1.320 nas duas vezes em que abre o Real. Os cinco tempos curtos são do `custo.cjs`, que não rodei |
| `cleanDoc('kitchen', …)` do Manga `4fb8522`, com um documento no formato do que está no ar | sobram só receitas, estoque, produtos e dias; somem `plano`, `meals`, `corpo`, `fdel` e `rt.buy` (PUB-5). Li em `app.js` que a gravação na conta passa por aí; não vi na tela |

| Caso, lançado à mão | Esperado no mês | Obtido |
| --- | --- | --- |
| SB-1: Luz de 163, lança 212 "Luz" | 6.300 − 212 = 6.088 | 6.088, e pergunta |
| SB-1: Plano saúde 214 e celular 76, lança 91 "Plano celular" | 6.300 − 214 − 91 = 5.995 | 5.995, e pergunta |
| SB-1: Seguros de 205 e 310 já pagos, lança 352 "Seguro carro" | 6.300 − 205 − 352 = 5.743 | 5.743, e pergunta |
| SB-2: Luz de 163 vence dia 25, lança 163 dia 10 | 6.137; semana 1.534,25 | 6.137; 1.534,25, e pergunta |
| SB-3: custo de 80 no Aranda e atalho em seguida | 700 − 80 = 620 | 620, nos três momentos |
| Academia de 109, lança 113,60 e aceita "Marcar como paga" | 6.114,40 | **6.119** (MARCAR-VALOR, no quadro) |

### Vereditos

| Id | Veredito | Commit |
| --- | --- | --- |
| RAFA-11, RAFA-12 | Bia: aprovados, com banco fictício e dois meses inteiros na tela. Não refiz | `bcf2ee1`, `77b8af9`, `7d81e29` |
| SB-1, SB-2 | Bia e Kaká: aprovados | `c492363` |
| SB-3 | Bia e Kaká: aprovado pelo atalho. Sem o atalho, SB-3-FORA | `0d11a86`; Aranda `750d6dc`; Manga `4fb8522` |
| LEO-6b, LEO-12, LEO-14 | Léo: aprovados | `471c426`, `8c3f550` |
| Item 3 (releitura) | Léo: aprovado | `4660dc3`, `aa52482` |
| LEO-17, item 17 | Léo: aprovado nos três; sobra rara no LEO-19. Lido em Real `a96d2db`, Aranda `fe6a92f` e Manga `0afa9ed` | os mesmos |
| RAFA-9 | Léo: aprovado; ficam RAFA-9-a e RAFA-9-b | `0720716` |
| Textos e telas | Theus: aprovado. As montagens de `shots/versao-completa/` valem para `8c3f550`. Aranda só por capturas que já existiam; Manga fora | `0d11a86` |

### Ordem para publicar os três

Substituída pela ordem da etapa final, logo abaixo. A antiga: `git show 3a7db6b:ESTADO.md`.

## Etapa final (Kaká, 23/12/2026)

O dono aprovou o visual e a construção. **Tudo o que a ordem da Claudia pedia está feito e nada segura o app, mas ainda não dá para publicar:** a conferência dos três apps juntos não passa (roteiro desatualizado) e faltam os passos do dono.

### Provas

Clones e builds meus: Real `3a7db6b`, Aranda `ed58914`, Manga `6c8eb70`.

| Conferência | Resultado |
| --- | --- |
| `npm test` | 609, 203 e 86; 0 falhas |
| `npm run build` | 0 nos três |
| `git ls-remote origin` | `main` do Aranda em `5a0417f` e do Manga em `6299acd`, os mesmos da junção e já contidos nos ramos. O Real não tem `main` |
| `tres-apps.cjs` inteiro (Bia e Léo; li o registro da Bia) | **saída 1, 5 de 10.** Em cópia ajustada da Bia: 60 linhas ok, 2 falhas |
| Envio e volta atrás do Aranda e do Manga, contra uma cópia local do GitHub | o envio entra sem forçar; depois da volta, os arquivos ficam iguais aos de `5a0417f` e `6299acd` |

| Item | Veredito | Commit |
| --- | --- | --- |
| PUB-5 | Bia e Léo: aprovado, com o Manga no ar e o novo na mesma conta; nada se perdeu nos dois sentidos | Manga `2844aa2`, `6c8eb70` |
| PUB-6 | Bia: aprovado | Aranda `ed58914` |
| MARCAR-VALOR | Bia: aprovado, 22 de 22; o caso da ordem deu 6.114. Não refiz a conta | `87512e1` |
| LEO-20 | Léo: resolvido | `bdd9aa5` |
| Conselheiro | Bia (números), Léo (guarda só marcas) e Theus (telas): aprovado | `392a199`, `74ca51c` |
| Tutorial | Bia (29 de 29), Léo (textos, com a ressalva LEO-24) e Theus: aprovado | `3a7db6b` |
| 10, 12, 13 | Encerrados por decisão da Claudia: o visual calmo os substituiu | |

### Ordem para publicar os três

**Só com a autorização do dono.** Quem envia é o orquestrador. Cada envio a `main` publica sozinho.

| | Real | Aranda | Manga |
| --- | --- | --- | --- |
| Pasta | `/home/user/real-calmo` | `/home/user/gutoaranda/treinos-custo` | `/home/user/gutoaranda/manga` |
| Sai de | `calmo` | `custo-na-rotina` | `integracao-real` |
| No ar hoje | nada | `5a0417f` | `6299acd` |
| Commit a enviar | `3a7db6b` mais os seguintes de documentos e roteiro | `ed58914` | `6c8eb70` |

Se algum conserto mudar um dos apps, os commits mudam e os passos 1 e 2 valem para os novos.

1. **Equipe:** acertar o roteiro e rodar `ARANDA_DIR=<Aranda> MANGA_DIR=<Manga> node scripts/tres-apps.cjs` inteiro, com saída 0. Anotar aqui os commits.
2. **Equipe, na hora de publicar:** `git ls-remote origin main` no Aranda e no Manga. Tem de dar `5a0417f` e `6299acd`. Se mudou, parar e juntar de novo. Nas duas pastas, `git fetch --unshallow origin` (os clones têm histórico cortado).
3. **Dono, antes do primeiro envio:** PUB-1, PUB-2 e PUB-3 do quadro. No repositório do Real: Settings, Pages, fonte "GitHub Actions". Abrir o Manga e o Aranda em cada aparelho, com rede, para enviar o que estiver pendente, e baixar uma cópia dos dados.
4. **Real primeiro**, senão os atalhos dos outros dois abrem página inexistente: `git push origin calmo:main`. Esperar ficar verde em Actions. Se o GitHub recusar por causa do branch, tornar `main` o branch padrão e rodar de novo.
5. **Aranda:** `git push origin custo-na-rotina:main`. **Manga**, em seguida: `git push origin integracao-real:main`. Se o GitHub recusar, alguém publicou no meio: parar, nunca forçar.
6. Esperar os dois ficarem verdes. Até lá, não usar nem sair de nenhum app. Depois, fechar e abrir cada um: entrar, ir e voltar pelos atalhos, conferir plano, refeições, medidas e fotos no Manga, pôr um custo no Aranda e ver no Real, sair por um e ver os três fora.
7. **Banco, por último:** `OPEN-FINANCE.md`, seção do passo a passo, passos 3 a 7: segredos direto no Supabase, publicar a função a partir de `main`, "Conferir a ligação", "Começar" e comparar 5 lançamentos com o app do banco.

### Como voltar atrás

1. **Aranda e Manga**, em clone novo de cada um, sem apagar histórico: `git checkout --detach origin/main && git read-tree -u --reset <antigo> && git commit -m "Volta ao <antigo>" && git push origin HEAD:main`, com `5a0417f` no Aranda e `6299acd` no Manga.
2. **Real:** não há versão anterior. Em Settings, Pages, despublicar.
3. **Voltar os três juntos:** a versão antiga de um vizinho não limpa a cópia dos outros na saída.
4. **Banco, se já estiver ligado:** no Passport, revogar o acesso. Os lançamentos já gravados ficam.
5. **Para publicar de novo depois:** desfazer o commit da volta com `git revert`, juntar no ramo e enviar. O envio direto do ramo seria recusado.

Voltar o código não desfaz dado gravado. A Bia viu o Manga antigo ler o que o novo gravou, com dados inventados; o Aranda antigo não foi testado. Por isso a cópia do passo 3. A tabela `real_docs` pode ficar.

**Não verifiquei:** Supabase, Pluggy, Pages e celular de verdade; o envio ao GitHub real. Não abri as telas novas nem rodei de novo os roteiros da Bia, do Léo e do Theus.

### Publicação de 24/12/2026

O dono autorizou publicar os três. O primeiro envio do Real a `main` (`bbdbd44`) montou, mas o GitHub recusou a publicação: o ambiente `github-pages` só aceitava o ramo `inicio`. O dono liberou o ambiente ("No restriction") e a publicação foi disparada de novo com este commit. Aranda e Manga só saem depois do Real no ar.
