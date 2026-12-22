# Pendências do Real

## Fecho da rodada 4 (Claudia, 22/12/2026)

Decisão: **Real não aprovado; teste do dono com a conta real liberado com dois cuidados; bloqueio de publicar os três
apps no mesmo endereço mantido.** O motivo e o que foi e não foi verificado estão no RELATORIO-CEO.md. As ordens P1 a
P8 e D1 a D8 foram entregues e conferidas por mim (`npm test` 82 de 82, build, `conferir-tela.cjs` com 60 conferências,
`troca-de-conta`, `abre-sem-rede` na raiz e em `/real/`, `sync-dois-aparelhos`, `conferir-compra-parcelada`, `csp-hash`).

Ordens abertas para a próxima rodada (só correção):

| # | Onde | Ordem | Dono | Pronto quando |
|---|---|---|---|---|
| 1 | Real | Guardar numa meta não pode aumentar o livre do mês nem o valor da semana (`goalMonthly`, `monthPlan`). Renda 3.000, meta 1.000 até fev/27: livre 2.666,66 vira 2.777,78 depois de guardar 333,34 e 3.000,00 depois de guardar tudo | back-end | teste: guardar a parcela não muda o livre; a folha Guardar não sugere segunda parcela no mês |
| 2 | Real | Duas abas: a aba do botão Sair pergunta às outras se há alteração por enviar antes de sair sem aviso | back-end | caso novo no `troca-de-conta.cjs` |
| 3 | Real | Contorno no cartão da semana estourada (`.card.hero.neg`), A2 do Theus | front-end | capturas em 390, 820 e 1280, claro e escuro |
| 4 | Real | "Lançar" na barra de baixo até 899 px, sem botão flutuante (B1 do Theus) | front-end, Theus confere | nenhum valor nem "Feito" coberto; capturas antes e depois |
| 5 | Real | Mensagem de sucesso some quando a validação seguinte falha; aviso da entrada diz que outra conta descarta o que espera | front-end | passo no `conferir-tela.cjs` |
| 6 | Real | Extrato: CPF com espaço ou barra, CNPJ com letras, e-mail e telefone depois de PIX saem mascarados; README diz o que a máscara cobre | back-end | testes com exemplos fictícios |
| 7 | Manga | `Object.hasOwn` em `VIEWS` e `ACT` (`web/src/app.js` 333, 469, 489, 519) | vizinhos | roteiro abre `#constructor`, `#__proto__`, `#valueOf`, `#toString` e cai em Hoje |
| 8 | Manga, Aranda | Cópia à espera enxuta: só o que falta enviar, com dono, data e prazo, e aviso na entrada | vizinhos | caso no `troca-de-conta.cjs` de cada um |
| 9 | Manga, Aranda | Guardião só guarda `text/html` como página (`web/public/sw.js`) | vizinhos | `abre-sem-rede.cjs` de cada um navega ao manifesto |
| 10 | Real | Roteiro versionado que serve os três apps juntos, a partir do rascunho do Léo | back-end | passa antes de qualquer publicação conjunta |
| 11 | Real | INTEGRACAO.md: tabela do aparelho com o Manga e o Aranda como estão hoje; A1 e A2 como feitos nos branches; condição "nenhum outro site no mesmo endereço e nenhum código de terceiros"; leitura de `todos` pelo Aranda sem `user_id` como diferença conhecida | back-end | no mesmo commit das ordens 8 e 9 |

O bloqueio cai com 2, 7, 8, 9 e 10 fechados e revisão do Léo.

Anotado, sem ordem: opção do `.seg` com 36 px num trilho de 44; texto repetido no cartão do estouro; capturas
`final-manga-*` com a mensagem "Valor guardado" por cima do conteúdo e `r4-d6-*` com "Gasto registrado." (refazer na
próxima captura); design não conferiu o separador por CSS depois de pronto; campo de data não visto em aparelho.

Depende do dono: aprovação visual; tema escuro (B2 do Theus); teste com a conta real; regras de acesso das três
tabelas; se há outro site no mesmo endereço; prazo do dado de saúde não enviado; publicação; agente de integração.

## Rodada 4, relato do back-end (Rafa, 22/12/2026)

Ordens P1 a P8 do arquivo de ordens da CEO. Conferido com `npm test` (81 de 81), no modo demonstração (`?demo`, dados
fictícios) e com servidor de mentira, sobre build próprio (fora de `web/dist`). Nada foi conferido na conta real.

| Ordem | Status | Evidência |
|---|---|---|
| P1 Endereço com nome interno (`#__proto__`, `#constructor`...) | Feito | Passo 20 do `conferir-tela.cjs`; no build anterior, tela quebrada e 9 erros no console. Mesma causa achada e corrigida em `weekInfo` (grupo com id `constructor`), `stampDoc`/`mergeDoc`, `ACT`, `FORMS` e `readIncome`; 3 testes em `rodada4.test.js`. |
| P2 Meta com prazo | Feito | Parcela arredondada para cima no centavo; "chega em" igual ao prazo nos dois casos da ordem; regra do mês corrente escrita em `goalEta` e no README; 2 testes. |
| P3 Valor típico do mercado | Feito no back-end | A estimativa é refeita quando o histórico muda; valor digitado vale mais que o histórico; zero e vazio recusados; 3 testes. Falta o botão de apagar o valor (ação `mkclear` pronta, sem botão: ordem D3 do front-end). |
| P4 Cópia à espera da conta | Feito | Caso 16 do `troca-de-conta.cjs`: só os documentos pendentes, sem `ext`, com data; some com o relógio 31 dias à frente. Tabela do INTEGRACAO.md atualizada. |
| P5 Nome e documento no extrato | Feito, com um limite | 3 testes; 8 exemplos fictícios montados por mim a partir das brechas da ordem (não achei a lista original do Léo). Limite que continua: nome sozinho, sem outra chave de pagamento da mesma pessoa, não é distinguido de nome de loja. |
| P6 Quatro acertos | Feito | 4 testes; `abre-sem-rede.cjs` navega até `manifest.webmanifest` e `icon.svg` (falhava no build anterior); caso 15 do `troca-de-conta.cjs` (o servidor de mentira recusa pedido a `todos` e `manga_docs` sem `user_id`). |
| P7 Duas abas | Reproduz só com a outra aba atrasada; corrigido | Caso 14: com as duas abas ativas não reproduz; com a aba 2 recebendo os avisos 1,5 s depois (aba em segundo plano), a cópia era regravada. Aviso entre abas pelo canal `real:saida`. |
| P8 Fecho | Feito | INTEGRACAO.md (pasta própria, A1 e A2 como pré-requisito), README (a marca não é segredo), este arquivo. Nenhum push. |

Fica para decidir ou para outra pessoa:

1. **Botão de apagar o valor típico** (D3, front-end): a ação `mkclear` existe e foi testada pela tela só por chamada direta.
2. **Texto morto em Metas**: "dá menos de um centavo por mês..." não aparece mais (a parcela mínima agora é R$ 0,01). Sobrou no `app.js`; é texto de tela, do front-end.
3. **Meta com prazo depois de guardar no mês**: a parcela é refeita sobre o que falta, então a reserva do mês diminui depois do depósito (ex.: 300 vira 262,50). Não mudei; precisa de decisão.
4. **Regras já aprendidas com "qrs" ou "loja" depois de PIX** (ex.: `pix qrs uber do bra`) saem na próxima abertura, porque passaram a ser tratadas como pagamento a pessoa. A pessoa terá de escolher o grupo de novo nessas linhas.
5. **Prazo de 30 dias da cópia à espera** só é conferido quando o Real é aberto. Vale o relógio do aparelho.
6. **A1 e A2** (guardião de arquivos do Aranda e do Manga; cópia `manga:v1` sem dono) são pré-requisito para publicar os três no mesmo endereço. São mudanças nos vizinhos, fora destas ordens.
7. Não verificado: conta e banco de verdade (inclusive `user_id` em `todos` e `manga_docs` contra o Supabase real), evento de saída entre abas em navegador que não seja o Chromium do roteiro, endereço publicado, celular.

## Auditoria da rodada 3 (Kaká, 22/12/2026)

Conferido por mim sobre o commit `59df5fe` do branch `inicio`, no modo demonstração (`?demo`, dados fictícios) e com
servidor de mentira, no build que já estava em `web/dist` (não refiz o build), servido na porta 4183.

O que eu mesmo rodei:

- `npm test`: 62 de 62 passam.
- `scripts/conferir-tela.cjs`: 55 conferências passam, nenhum erro no console (com o relógio fixado em 21/12/2026).
- `conferir-compra-parcelada.cjs`, `troca-de-conta.cjs`, `sync-dois-aparelhos.cjs`: passam.
- `abre-sem-rede.cjs` na raiz e na subpasta `/real/`: passa nos dois; `aranda-x` e `manga-x` sobrevivem, sobra só `real-v3`, 15 arquivos guardados, todos dentro da pasta.
- `scripts/csp-hash.cjs`: "Política em dia."
- Roteiro meu, independente: 5 telas, 3 tamanhos (390, 820, 1280 px), 2 temas. Sem rolagem lateral, nenhum erro no console, menor texto 12 px, só Jost e Figtree, nenhum trecho de segunda linha partido, nada gravado no aparelho no `?demo`. Cabeçalho de Fixas com 56 px em 390 px. Endereço: `#fixas` e `#metas` trocam a tela, "voltar" vai para Fixas e depois Semana. Atalho na demonstração avisa e não sai do Real; na tela de entrada sem `?demo` não há atalho.
- Abri a olho 4 capturas minhas: Fixas no celular claro e no tablet claro, "Mês e ajustes" no PC escuro e no celular escuro. Ordem dos cartões confere com a ordem F1.
- Contei as capturas: 90 `r3-antes-*`, 90 `r3-depois-*`, 6 `r3-f4-atalhos-*`, 10 `r3-f5-*`, 2 `r3-f6-*`.
- `git status` limpo antes desta edição; `origin/inicio` segue em `7248f4c` (último envio em 21/12 às 22:56 UTC, antes dos commits da rodada 3, que começam às 23:41). Nenhum push nesta rodada.

Não verificado, por falta de acesso à conta: entrada com senha, Supabase de verdade (inclusive a segunda trava `.eq('user_id')` contra o banco real), Aranda e Manga reais, instalação no celular, leitor de tela. `npm run build` não rodei (ordem desta auditoria); vale o relato de quem fez. O arquivo do build contém o texto do atalho da demonstração, então é posterior ao F4.

### Diferença entre relato e realidade (topo)

1. **Servidores de preview não foram encerrados.** Os dois relatos dizem que fecharam as portas 4871, 4872 e 4901. Os três processos seguem vivos (ids 11471, 11824 e 14064, iniciados às 23:40, 23:42 e 23:56 de 21/12). Provável causa: encerraram o processo de fora (`npm exec`) e o `node` de dentro ficou. Não mexi: não são meus. Há também um mais antigo, na porta 4471 (id 977).
2. **"Outro dia como segundo argumento" não funciona no `conferir-tela.cjs`.** Com `2026-12-22` ele para na 8ª conferência (`61.93 !== 39.43`, linha 123). O roteiro só prova o app com o relógio em 21/12/2026. Serve como prova, mas a frase do relato promete mais do que entrega.
3. **F4 cumpre o critério de pronto, não o pedido do dono.** Capturas e passo existem, mas na conta de verdade nenhum atalho aparece: o `base` dos três apps é `'./'`. O dono segue sem chegar ao Aranda e ao Manga com um toque.
4. **F5, rótulo do gráfico:** a ordem pedia separador de milhar; de 100 mil para cima virou "20 mi". Desvio declarado pela Duda. Falta o CEO aceitar ou reverter.
5. **B4, limite declarado:** descrição que é só um nome, sem "PIX" nem "Pagamento" na frente, ainda vira regra (menos "… MEI"). Os testes cobrem os cinco nomes com o tipo de movimento na frente. Cumpre a letra do critério; o risco de guardar nome de pessoa não zerou.
6. **F6:** "falha do signOut sem rede" não existe como a ordem supunha: sem rede, o app sai (caso 12). A falha de verdade foi provada com armazenamento com defeito (caso 13). Aceito como cumprido, com a ressalva escrita.

### Ordens da rodada 3

| Ordem | Status | Evidência |
|---|---|---|
| B1 Sessão e saída no mesmo endereço | Feito, só com servidor de mentira | `troca-de-conta.cjs` passa, casos 6 a 9 cobrem (a), (b), (c) e (d); `dropIdleCopy`, `leave`, `loadLocal` no código; tabela situação por situação no INTEGRACAO.md, sem a frase antiga. |
| B2 Service worker em endereço compartilhado | Feito | `sw.js` só apaga `real-*`; `abre-sem-rede.cjs` passa na raiz e em `/real/` (rodei os dois). |
| B3 Extrato | Feito | 6 testes em `rodada3.test.js` (faixa, sem cabeçalho, Débito e Crédito, descartadas, 10 MB) passam; passo F5 (c) do roteiro mostra as 4 linhas na contagem. Só arquivos fictícios. |
| B4 Grupos lembrados | Feito, com um limite | Testes do hash, dos 90 dias, dos nomes fictícios e de `constructor` passam. Limite: item 5 acima. |
| B5 Segunda trava | Feito, só com servidor de mentira | `.eq('user_id', user)` em `all`, `read` e `write`; os dois roteiros passam. |
| B6 Metas | Feito | 2 testes (estado `far` e depósito acima do teto) passam. |
| B7 Fecho do back-end | Feito, com uma falha | Testes, commits locais e nenhum push conferidos. Falha: servidores não encerrados (item 1). |
| F1 Ajustes do design | Feito, falta aprovar | Passo 15 do roteiro e minha medição: nenhum trecho partido, cabeçalho de Fixas com 56 px, ordem de "Mês e ajustes". DESIGN.md seções 10 e 13 alteradas no commit. No tablet a parcela ocupa 3 linhas: o design precisa olhar. |
| F2 Valor típico do mercado | Feito | Passo 16 passa (260 para 300; reservado 385 para 425; vazio recusado). |
| F3 A tela segue o endereço | Feito | Passo 17 passa; conferi à parte endereço e "voltar". |
| F4 Atalhos entre os apps | Parcial | Feito na demonstração (passo 18, 6 capturas). Desligado na conta: falta a pasta de cada app (item 3). |
| F5 Textos e casos de borda | Feito, com um desvio | Passo 19 (a) a (d) passa; 10 capturas. Desvio: "20 mi" (item 4). |
| F6 Sair com servidor de mentira | Feito | Casos 10 a 13 do `troca-de-conta.cjs` passam e estão em commit. |
| F7 MERCADO.md | Feito | Em commit; 15 marcas "Fonte:" e 23 "Suposição"; não achei linha de tabela sem marca. As fontes são páginas de divulgação; não abri os endereços para conferir. |
| F8 Fecho do front-end | Feito, com duas ressalvas | Tudo roda e passa; PENDENCIAS.md no commit; `?demo` funciona; nenhum push. Ressalvas: itens 1 e 2. |

## Rodada 3, relato do front-end (Duda, 22/12/2026)

Estado depois das ordens F1 a F8, conferido no modo demonstração (`?demo`, dados fictícios) e, para sessão e saída, com
servidor de mentira (`troca-de-conta.cjs`), sobre o build de produção em `web/dist`. Nada foi conferido na conta real.
O bloco seguinte (auditoria da rodada 2) fica como a Kaká escreveu.

| Ordem | Status | Evidência |
|---|---|---|
| F1 Ajustes do design | Feito | Passo 15 do `conferir-tela.cjs`: 246 trechos de segunda linha, nenhum partido (5 telas, 3 tamanhos, 2 temas); cabeçalho de Fixas com 56 px em 390 px nos 12 meses; ordem de "Mês e ajustes"; caixa desativada; menores. DESIGN.md, seções 10 e 13. Capturas `r3-antes-*` e `r3-depois-*`. |
| F2 Valor típico do mercado | Feito | Passo 16: 260 para 300 muda a ida não ajustada e o Reservado (385 para 425); vazio recusado embaixo do campo. |
| F3 A tela segue o endereço | Feito | Passo 17: endereço digitado, Semana > Fixas > Metas > voltar, folha aberta, recarregar com folha aberta. |
| F4 Atalhos entre os apps | Feito na demonstração; desligado na conta | Passo 18 e capturas `r3-f4-atalhos-*`. O `base` do Aranda e do Manga é `'./'`: sem caminho definido, o atalho não aparece na conta (conferido em `troca-de-conta.cjs`). |
| F5 Textos e casos de borda | Feito | Passo 19, um trecho por item, e capturas `r3-f5-*`. |
| F6 Sair | Feito, com servidor de mentira | `troca-de-conta.cjs`, casos 10 a 13. |
| F7 MERCADO.md | Feito | Cada linha com "Fonte:" (endereço, data, trecho) ou "Suposição:". 11 páginas abertas em 22/12/2026. |
| F8 Fecho | Feito | Testes, build, os seis roteiros e as capturas; nenhum push meu. |

O que esta rodada descobriu ou deixou aberto:

1. **Atalhos esperam uma decisão do dono.** Falta dizer em que pasta do endereço comum fica cada app. Com isso, o `base`
   de cada `vite.config.js` vira caminho absoluto e o valor é copiado para `web/src/irmaos.js`. Até lá o atalho só existe
   na demonstração. Dono: o dono; depois, front-end.
2. **Sair sem rede não falha: sai.** A biblioteca do Supabase encerra a sessão deste aparelho mesmo sem internet (caso 12
   do roteiro). A mensagem "Não foi possível sair agora…" só aparece se o aparelho não conseguir apagar a sessão (caso
   13, com armazenamento de mentira com defeito). O texto da seção 14 do DESIGN.md continua certo, mas é mais raro do que
   parecia.
3. **O roteiro `conferir-tela.cjs` só passava no dia em que foi escrito** (valores exatos que dependem de "hoje"). Agora
   ele fixa o relógio do navegador em 21/12/2026. (Rodada 4: a promessa de aceitar outro dia como segundo argumento saiu;
   os valores conferidos dependem desse dia, e o roteiro recusa o argumento dizendo isso.)
4. **Valor típico do mercado x histórico.** Com idas ao mercado já lançadas, a estimativa é a mediana das últimas
   (`marketEstimate`), e o campo "valor típico" só vale enquanto não há histórico. A tela não explica isso. Dono: design.
5. **Ida ajustada à mão antes desta versão** não tem a marca nova (`adj`) e acompanha o valor típico uma vez. Só vale
   para dados antigos; hoje não há uso real.
6. **Cópia com dois grupos de mesmo nome é recusada.** Uma conta que já tivesse dois grupos iguais (criados antes da
   trava da rodada 2) não conseguiria restaurar a própria cópia sem renomear um deles antes de exportar.
7. **Grupo apagado e "Outros".** Lançamento de grupo apagado aparece com o nome "Outros", mas em "Por grupo" não soma
   com o grupo Outros de verdade: pode haver duas linhas "Outros". Não é desta rodada; ficou anotado. Dono: back-end.
8. **Em 320 px** um trecho da segunda linha pode ser cortado com reticências (nunca partido), e o título de Fixas quebra
   de linha. Fora dos três tamanhos pedidos.
9. **Aranda e Manga seguem sem alteração** (não era desta ordem).
10. **Fontes do mercado:** só páginas de divulgação, lidas por ferramenta; nenhuma central de ajuda brasileira.

## Auditoria da rodada 2 (Kaká, 21/12/2026)

Conferido por mim sobre o commit `e1308c1` do branch `inicio`, no modo demonstração (`?demo`), com dados fictícios,
no build de produção que já estava em `web/dist` (não refiz o build), servido na porta 4183.

O que eu mesmo rodei:

- `npm test`: 46 de 46 passam.
- `scripts/conferir-tela.cjs`: 42 conferências passam, nenhuma falha, nenhum erro no console.
- `conferir-compra-parcelada.cjs`, `abre-sem-rede.cjs` (15 arquivos guardados), `troca-de-conta.cjs` e `sync-dois-aparelhos.cjs`: os quatro passam.
- `scripts/csp-hash.cjs`: "Política em dia".
- Roteiro meu, independente: 5 telas, 3 tamanhos (390, 820, 1280 px), 2 temas. Sem rolagem lateral, sem erro no console, menor texto 12 px, só Jost e Figtree, nada gravado no aparelho no `?demo`.
- Abri a olho 4 capturas: Semana no celular claro e no PC escuro, Fechamento no tablet claro, Grupos lembrados no PC escuro.
- `git status` limpo. `npm run build` não rodei (ordem desta auditoria); vale o relato de quem fez.

Não verificado, por falta de acesso à conta: entrada com senha, Supabase de verdade, leitura e escrita reais no Aranda e no Manga, instalação no celular, leitor de tela.

### Diferença entre relato e realidade (topo)

1. **Houve mais um envio ao GitHub.** `git reflog show origin/inicio` mostra 5 envios; o quinto levou o commit `7248f4c` (trabalho parcial do front-end, mais os 8 commits do back-end e o roteiro de Open Finance). A regra da rodada era nenhum push. Back-end e front-end dizem que não foram eles; quem enviou não está verificado. O `main` não foi tocado e os 4 commits mais novos estão só no aparelho.
2. **Decisão do dono escrita, mas não implementada.** O INTEGRACAO.md (commit `5b97383`) diz que, com os três apps no mesmo endereço, sair de um limpa as chaves dos outros dois e há atalhos entre eles. No código do Real, `leave` apaga só `real:v1`, e não existe atalho para Aranda nem Manga. O contrato descreve o que ainda não roda.
3. **Os vizinhos não foram tocados.** Aranda segue em `main` (`9d3ca8d`) e Manga em `claude/manga-inicial` (`e4b5c66`), sem branch novo e sem alteração. O pedido 5 do dono continua em aberto.
4. **MERCADO.md não tem fonte.** O arquivo existe e está em commit, mas toda linha é "suposição". Cumpre a letra da ordem, não o espírito de "avaliar o mercado".
5. **Commits que não são das equipes.** `71cd074`, `3b69c75` e `5554128` (roteiro de Open Finance em `.claude/workflows/`) e `5b97383` entraram no meio da rodada, sem ordem correspondente e sem revisão.

### Ordens da rodada 2

| Ordem | Status | Evidência |
|---|---|---|
| B1 Validação estrita | Feito | 4 testes novos em `backup.test.js` (os cinco casos, formato fechado, ida e volta, item ruim descartado) passam. |
| B2 Data impossível no extrato | Feito | Teste das três linhas passa; passo F4h do roteiro mostra as linhas travadas e com o motivo. |
| B3 Leitura única de valor e inteiro | Feito | 4 testes em `logic.test.js`; passo F4c recusa em 10 campos. |
| B4 Compra parcelada consistente | Feito | Teste dos R$ 100,00 em 3 vezes e `conferir-compra-parcelada.cjs` passam. |
| B5 Cópia local ligada à conta | Feito, só com servidor de mentira | `troca-de-conta.cjs` passa (nada de A em B; lista do Manga sem nome de item). Evento de saída do Supabase real não verificado. |
| B6 Regras de importação | Feito | Teste do PIX, da chave de 40 e do apagar passa. Regra apagada pode voltar pelo outro aparelho (não corrigido). |
| B7 Higiene | Feito | Abre sem rede depois de uma visita; `sw.js` sem `push`; `.gitignore` com `*.local`; comentário do `web/.env` aponta para `supabase/2026-12-21-real.sql`, que existe. Build não refeito por mim. |
| B8 INTEGRACAO.md | Feito, com um furo | Em commit; conferi 20 funções citadas, todas existem. Furo: a seção da decisão do dono (item 2 acima) não aponta função porque não há. |
| Regra "nenhum push" (back e front) | Não cumprida | Item 1 acima. |
| D1 DESIGN.md | Feito | Seções 12 e 13 novas e 14 com o que a implementação decidiu. A seção 14 ainda não passou pelo design. |
| F1 Segurança na tela | Feito | Passos de cópia maliciosa e de política de conteúdo passam; `csp.test.js` passa; `connect-src` do build só com o site e o projeto Supabase. |
| F2 Impacto | Feito, falta aprovar | Medição do fim da rolagem em celular e tablet passa; pílula escura e símbolo com borda vistos nas capturas. |
| F3 Acabamento | Feito, falta aprovar | Passo F3 do roteiro passa. |
| F4 Defeitos do QA (a a h) | Feito | Um passo por item, todos passam. |
| F5 Telas novas e Sair | Parcial | Fechamento e Grupos lembrados: passos passam, 90 capturas `r2-depois-*` (15 telas e folhas x 3 tamanhos x 2 temas). "Sair" com alteração não enviada e erro do `signOut` sem rede: sem prova, só leitura de código. |
| F6 Cosméticos | Feito | Contraste 6,43:1 (claro) e 5,97:1 (escuro); sinal "− R$" num formato só; demais itens no roteiro. |
| F7 MERCADO.md e pendências | Parcial | Em commit e `git status` limpo, mas sem nenhuma fonte conferida. |
| F8 Conferência final | Parcial | Roteiros, testes e capturas ok (78 `r2-antes-*`, 90 `r2-depois-*`). Falha no "nenhum push". Aprovação do dono pendente. |

## Auditoria da rodada 1 (histórico)

Auditoria da rodada 1, feita em 21/12/2026 no modo demonstração (`?demo`), sobre o commit `d620d29` do branch `inicio`.

O que eu mesmo rodei:

- `npm test`: 31 de 31 passam.
- Build de produção já pronto em `web/dist` (não refiz), servido na porta 4183.
- `scripts/conferir-tela.cjs`: 21 conferências passam, sem erro no console.
- `scripts/sync-dois-aparelhos.cjs`: passa (11 gravações, 1 recusada por `updated_at`).
- Roteiro meu, independente: 5 telas, 3 tamanhos (390, 820, 1280 px), 2 temas. Sem rolagem lateral, sem erro no console, menor texto 12 px, nenhum alvo de toque abaixo de 44 x 44.
- Teste da contagem dupla (B1) contra o código anterior: falha com 155,50 no lugar de 35,50. No código atual, passa.

Não verificado, por falta de acesso à conta: entrada com senha, Supabase de verdade, leitura e escrita reais no Aranda e no Manga, instalação no celular, leitor de tela.

### Rodada 1: diferença entre relato e realidade

1. **Houve envio ao GitHub.** Os relatos dizem "nada publicado", mas o registro do git mostra 4 envios para `origin/inicio`, o último às 18:15 UTC, até o commit `6b0bda0`. Isso inclui B1, B2 e B3. O `main` não foi tocado e os 3 commits mais novos (B4 a B7 e todo o front-end) estão só no aparelho. Quem enviou e com que autorização: não verificado. O dono precisa confirmar se foi a pedido dele.
2. **Captura do valor de seis dígitos está coberta.** Em `conferir-seis-digitos-nome-longo-cel.png` a mensagem "Gasto registrado." fica em cima do número. O roteiro mede e passa, mas a imagem não serve de prova. Refazer a captura depois que a mensagem sumir.
3. **"R$" do cartão principal está em Jost 400.** A ordem F2 pede Jost sempre em 500. Diferença pequena.

### Ordens da rodada 1

| Ordem | Status | Evidência |
|---|---|---|
| B1 Extrato reconhece fixas | Feito | Teste falha antes (155,50) e passa depois; no demo, linha casada marca a fixa e o livre só desce R$ 18,50. |
| B2 Sincronização segura | Feito, sem prova no servidor real | Teste dos dois aparelhos passa; simulação em navegador passa; sem SQL novo. Filtro por `updated_at` no Supabase de verdade não verificado. |
| B3 Cópia de segurança | Feito | 4 testes em `backup.test.js`: ida e volta idêntica, arquivo estranho recusado, CSV. |
| B4 Vencimentos da semana | Feito | Teste cobre mês curto, semana em dois meses e fixa paga. |
| B5 Compra parcelada | Feito | R$ 100,00 em 3 vezes soma 100,00; no demo, 33,34 sai da semana. |
| B6 Sobra e estouro (só a conta) | Feito | Teste cobre os três destinos e o estouro; os 16 testes antigos seguem passando. Tela fica para a rodada 2. |
| B7 Higiene | Feito | `git status` limpo; `shots/` ignorada; este arquivo em commit. |
| F1 Marca Real | Feito | Nenhum "Tost" nem moeda com "T" no código; SVG iguais aos do DESIGN.md; 4 PNG nos tamanhos certos; `shots/marca-tamanhos.png`. |
| F2 Variáveis, fontes e escala | Feito, com um desvio | Sem cor fora das variáveis; menor texto 12 px; botões em Figtree. Desvio: "R$" em Jost 400. |
| F3 Estrutura e navegação | Feito | Barra de baixo com 4 destinos até 899 px; barra lateral de 248 px a partir de 900; `aria-current` no ativo; sem `#scroll`. |
| F4 Componentes | Feito | Alvos de 44 x 44 medidos por dois roteiros; folha de 560 px centralizada no PC; capturas das folhas nos 3 tamanhos e 2 temas. |
| F5 Telas e microtextos | Feito, com uma prova fraca | Roteiro acha os textos da tabela; estourada, primeiro uso e vazios capturados. Captura dos seis dígitos coberta (item 2 acima). |
| F6 "Feito" só conclui ao salvar | Feito | Roteiro: fechar a folha deixa a tarefa aberta; salvar e "Não gastei" concluem. |
| F7 Desfazer e confirmação | Feito | Roteiro nos 4 tipos; "Desfazer" visível depois de 6 s; item volta idêntico. |
| F8 Acessibilidade das folhas | Feito | `role="dialog"` com título, foco no primeiro campo, Tab preso, Esc e fundo fecham, foco volta. Leitor de tela real não verificado. |
| F9 Recursos do mercado (a, b, c, d) | Feito | Os quatro exercitados no demo em 390 e 1280 px, com o livre conferido. |
| F10 Conferência final | Parcial | 114 capturas `depois-*`, testes e build ok. A parte "sem push" não se sustenta (item 1 acima). |

## Pedido original do dono (estado depois da rodada 3)

| Pedido | Status | Evidência ou o que falta |
|---|---|---|
| 1. Nome Real, com marca, símbolo e ícone | Feito, falta aprovar | Símbolo em todo lugar. Falta o dono aprovar e ver o ícone instalado no celular. |
| 2. Revisar todo o design, bem parecido com o Aranda | Feito, falta aprovar | Três rodadas; 3 tamanhos e 2 temas conferidos. Falta comparação lado a lado com o Aranda aberto (ele exige conta) e a aprovação pelas capturas `r3-depois-*`. |
| 3. Melhorias de front-end, back-end, design e projeto | Feito no que dá para provar sem a conta | Sessão, extrato, regras, metas, endereço, textos. Falta tudo que depende da conta real. |
| 4. Recursos de apps similares | Feito, com fonte fraca | MERCADO.md com fonte ou "suposição" linha a linha. Só páginas de divulgação. |
| 5. Mudanças no Aranda e no Manga | Faltando | Aranda segue em `main` (`9d3ca8d`) e Manga em `claude/manga-inicial` (`e4b5c66`), sem branch novo e sem alteração. Não houve ordem para isso em nenhuma das três rodadas. |
| Aranda: atividade na rotina com custo | Parcial | Funciona no demo. Escrita real em `todos` não verificada. O Aranda não mostra o custo. |
| Integração com o Manga | Parcial | Real lê a lista e aceita `spent`; o Manga ainda não grava `spent` nem mostra o reservado. |
| Três apps no mesmo endereço (decisão de 21/12) | Parcial | Lado do Real pronto: sessão, cache e subpasta provados com servidor de mentira. Falta: a pasta de cada app, os atalhos na conta, e o Manga ligar a cópia à conta e limpar em saída por fora. |
| Planejar por semana, lançar na hora, importar extrato | Feito | Telas e testes. Extrato só com arquivos fictícios. |
| Fixas, assinaturas, parcelas | Feito | Compra parcelada ligada pelos dois lados. |
| Dívidas | Parcial | Dívida com juros e fatura de cartão não são tratadas. |
| Metas de reserva | Feito | Com "Guardar", "Retirar", recusa acima do teto e previsão com frase inteira. |

## Backlog (em ordem)

Precisa:

1. Mudanças no Aranda e no Manga (pedido 5 do dono, três rodadas em aberto). Dono: CEO dá a ordem; front-end executa em branch novo de cada um. Aceite: Aranda mostra o custo da tarefa (R1 e R2 do INTEGRACAO.md); Manga mostra o reservado e grava `spent` (R3 e R4); testes dos dois passam.
2. Pasta de cada app no endereço comum. Dono: o dono decide; front-end põe o `base` absoluto nos três `vite.config.js` e copia para `web/src/irmaos.js`. Aceite: atalho aparece fora do `?demo` e um roteiro prova o link.
3. Manga no mesmo endereço: cópia `manga:v1` ligada à conta e limpa em saída por fora. Dono: back-end, em branch novo do Manga. Aceite: roteiro de troca de conta no Manga.
4. Aprovação visual. Dono: o dono. Aceite: símbolo, paleta e layout aprovados pelas capturas `r3-depois-*`; design olha a parcela em 3 linhas no tablet.
5. Dono confirma os 5 envios antigos para `origin/inicio` (rodadas 1 e 2). Aceite: resposta registrada aqui.
6. CEO decide os três desvios: rótulo "20 mi"; PIX para loja sem sinal de empresa não ensina; aluguel por PIX a pessoa não é lembrado.
7. Encerrar os servidores de preview esquecidos (portas 4471, 4871, 4872, 4901). Dono: quem abriu. Aceite: nenhum `vite preview` sobrando.
8. `conferir-tela.cjs` em qualquer dia: ou os valores saem da data, ou tira-se a promessa do segundo argumento. Dono: front-end.
9. Grupo apagado e "Outros" somam numa linha só em "Por grupo". Dono: back-end.
10. Tela explica quando o "valor típico" do mercado deixa de valer (há histórico). Dono: design.
11. Concluir tarefa pelo Real grava também a data, e leitura de tarefas abertas com mais de 45 dias (achados 1 e 2 do INTEGRACAO.md). Dono: back-end.
12. Sincronização: duas edições do mesmo item em dois aparelhos (depósitos na mesma meta). Dono: back-end.
13. Revisão dos commits de Open Finance (`.claude/workflows/open-finance.js`) antes de rodar essa etapa. Dono: CEO e segurança.

Seria bom (decisão do CEO):

14. Aviso neutro na tela de entrada quando há cópia esperando a conta (`copyPending`).
15. Aviso de conta a vencer por notificação.
16. Dívida com juros e fatura de cartão.
17. Tarefas repetidas do Aranda com custo.
18. Histórico, comparação entre semanas e busca de lançamentos.
19. Tirar o `style-src 'unsafe-inline'` da política de conteúdo.
20. Nome puro de pessoa (sem "PIX" na frente) não virar regra lembrada.
21. Ajuste para 320 px (trecho com reticências, título de Fixas quebrando).

Resolvidos na rodada 3 (saíram do backlog): "Sair" com servidor de mentira; fontes do MERCADO.md; regra apagada não volta pelo outro aparelho (até 90 dias); poda das marcas de exclusão das regras.

## Riscos

- Tudo que toca a conta real segue sem verificação. O primeiro uso pode revelar erro de permissão, principalmente ao criar tarefa no Aranda.
- Mesmo endereço: o Real se protege, mas o Manga ainda não liga a cópia à conta. Trocar de conta no mesmo aparelho pode mostrar dado do Manga de outra conta.
- Outra conta entrando no aparelho descarta o que a primeira não enviou, e a tela de entrada não avisa que há algo esperando.
- Item fora do formato na conta é descartado da memória e some na gravação seguinte. As faixas não foram conferidas contra dados reais.
- A sincronização confia no relógio de cada aparelho e nunca rodou contra o Supabase de verdade.
- Mudar o Aranda e o Manga é mexer em apps em uso: exige branch, testes dos próprios apps e aprovação.
- Importação só testada com arquivos fictícios; o formato do banco do dono pode não ser lido. Linhas de valor zero agora aparecem como "com problema" e podem gerar muito aviso.
- A marca de regra esquecida é um hash de 32 bits: não é legível, mas não resiste a teste por dicionário.
- O que foi enviado ao GitHub nas rodadas 1 e 2 sem autorização registrada inclui código parcial.

## Depende do dono

- Dizer em que pasta do endereço comum fica cada app (destrava os atalhos).
- Autorizar as mudanças no Aranda e no Manga.
- Aprovar por capturas: símbolo e ícone, paleta, layout, telas novas.
- Dizer se os envios antigos para `origin/inicio` foram a pedido dele.
- Rodar `supabase/2026-12-21-real.sql`, se ainda não rodou. Não há SQL novo na rodada 3.
- Testar com a conta real em dois aparelhos, e um extrato do próprio banco, sem enviar o arquivo a ninguém.
- Dizer se cartão de crédito e dívida com juros entram, e se a etapa de Open Finance segue.

## Rodada 4, front-end (22/12/2026)

Resolvidos nesta rodada (itens da lista "Precisa" acima): 2 (pastas `/treinos/`, `/manga/` e `/real/`, vindas de
`web/.env` nos três apps; roteiro `troca-de-conta.cjs` prova o link fora do `?demo`), 8 (`conferir-tela.cjs` não promete
mais outro dia) e 10 (o cartão Mercado diz de onde vem a estimativa).

Continua aberto:

1. Aprovação visual do dono: capturas `final-real-*`, `final-aranda-*` e `final-manga-*` em `shots/`. No Aranda, os
   atalhos saíram da barra de baixo (celular e tablet) e foram para uma linha "Outros apps" no fim das telas da Rotina e
   dos Ajustes; a comparação é `aranda-r3-barra-com-atalhos-*` (como estava) x `final-aranda-*-atalhos` (como ficou).
2. Publicação: cada app precisa ir para a pasta combinada no mesmo endereço. O `base` dos três continua `'./'`; os
   atalhos só funcionam se as pastas publicadas forem exatamente as de `web/.env`. Nada disso foi conferido no endereço
   publicado.
3. O "CSS que o Theus testou" para o separador não foi encontrado em nenhum arquivo; o CSS do separador é do front-end e
   está descrito na seção 10 do DESIGN.md. Design confere.
4. Opções do seletor de duas escolhas (`.seg`) têm 36 px de altura dentro de um trilho de 44 px. Já era assim; design
   decide se a opção deve ocupar os 44.
5. Campo de data nas capturas aparece como mês/dia/ano: é o navegador sem tela usado nos roteiros, que ignora o idioma
   pedido nesse campo. No aparelho do dono ele segue o idioma do aparelho. Não conferido em aparelho de verdade.
## Diretrizes do dono para as próximas etapas (22/12/2026)

1. **Open Finance é prioridade e serve à automação.** Palavras do dono: "a ideia é dar o máximo de automação no processo de lançamento, com o user agindo mais como um copiloto do que um preenchedor de dados o tempo todo". O detalhe está no roteiro `.claude/workflows/open-finance.js`.
2. **O Real também é conselheiro.** Palavras do dono: "o app também precisa considerar feedbacks importantes para o user no processo de educação financeira, como um conselheiro, ele pode eventualmente considerar dados do aranda e do manga para isso, como variações de humor alimentação etc". Etapa posterior ao Open Finance (depende de lançamentos chegando sozinhos). A definir pela Claudia com a equipe, com estes limites desde já:
   - observação com base no que o próprio dono registrou, dita com clareza e sem culpar; é educação financeira, não recomendação de investimento nem diagnóstico de saúde;
   - humor e alimentação são dados sensíveis de saúde: o cruzamento é opcional, ligado pelo dono, calculado no aparelho, e o Real não guarda cópia desses dados (lê do Aranda e do Manga pelo contrato do INTEGRACAO.md);
   - correlação não é causa: só afirmar padrão com volume de dados suficiente, e dizer quando não há;
   - poucas observações e úteis: o lugar normal é o fechamento da semana. Ajuste do dono: "o aviso pode acontecer fora do bloco semanal, desde que haja uma razão considerável". Fora do fechamento, só com motivo forte e dito na hora (ex.: ritmo de gasto que estoura a semana antes de quinta, conta fixa sem saldo previsto, padrão que se repete e ainda dá tempo de agir). A equipe define os gatilhos e o limite de frequência.
3. **Tutorial de primeiro acesso.** Palavras do dono: "vou precisar que esse app tenha um tutorial de primeiro acesso, ele é muito amplo e como usuário final vou precisar entender como funciona antes de começar, meu papel, etc". A definir pela Claudia com o Theus e a Duda, com estes pontos de partida:
   - explica o método (a semana, o "livre"), o que o app faz sozinho e qual é o papel do dono como copiloto (conferir dúvidas, fechar a semana, decidir);
   - curto, pulável e reabrível depois em "Mês e ajustes"; usa os dados fictícios do modo demonstração para mostrar o app cheio antes de a pessoa preencher o seu;
   - termina na configuração inicial (renda, fixas, conectar banco), para o primeiro acesso já sair com o app funcionando;
   - deve ser escrito depois do Open Finance e do conselheiro estarem definidos, para descrever o app como ele ficou, e vale para os três tamanhos e os dois temas.
