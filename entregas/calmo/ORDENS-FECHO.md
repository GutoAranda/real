# Fecho da rodada "calmo": as 6 ordens

Kaká, 22/12/2026, sobre Real `f25981a` e Aranda `9c8194d`. Decisões da Claudia; revisão e contas minhas.
`npm test` hoje: Real 298 e Aranda 173, sem falha.

**Sequência:** Léo escreve o parecer da C7-02 → F1 → F2 → F4 → F3 → F5 → F6 (conjunto). Cada commit passa pelo revisor antes da ordem seguinte.
F1, F3, F4 e F5 mexem em `web/src/app.js`: nunca duas ao mesmo tempo. A F5 vem depois da F3 e da F4 porque mede as telas prontas.
**Vale para todas:** as regras de `ORDENS.md` (sem push, dados fictícios, um commit por ordem com o id no título, saída colada no relato).
Mudança visual: 390, 820 e 1280 px, claro e escuro. `<porta>` = `npm run build` e `npx vite preview web --port <porta>`, seus; encerre no fim.

## Tabela

| Id | Dono e revisor | Atende | Pronto quando | Comando que prova | Arquivos | Outros apps? |
| --- | --- | --- | --- | --- | --- | --- |
| **F1** | **Rafa**, Real, `calmo`. Bia (conta), Léo (L3, L4) | C7-01, L3, L4, item 23 | (a) Os casos A a I da tabela abaixo estão em `calmo-c7.test.js` e passam. (b) No roteiro, o caso "plano" sai com 1 se não der 460 (hoje só informa). (c) L3: resposta que chega depois de apagar, ou com `ini` diferente do que foi pedido, não grava nada, e o app volta a poder buscar (`OF.busy` falso); teste que executa a regra, não só lê o código. (d) L4: 13 dígitos com zeros à esquerda, CNPJ só com hífens e espaço em volta do hífen saem mascarados; o resto da lista do Léo fica declarado no README e no teste; as duas cópias da máscara iguais. (e) Item 23 respondido no `ESTADO.md` | `npm test && diff web/src/mascara.js supabase/functions/pluggy/mascara.js && node scripts/conferir-conta-depois-do-banco.cjs <porta> && node scripts/conferir-of.cjs <porta> && node scripts/conferir-revisao-c5.cjs <porta>` | `web/src/of.js:355` (sugestão), `:421` e `:477` (guardam `p`), `:492` (`DEPENDE`), `:747` (`filaNaSemana`); `web/src/logic.js:716` (`weekInfo`); `web/src/app.js:1313` (`ofBuscar`), `:1567` (`ofapaga`); `web/src/extrato-mascara.test.js` | Não: regra e máscara só do Real |
| **F2** | **Rafa**, Aranda `custo-na-rotina` (roteiro, rótulo) e Real `calmo` (só documentos). Bia; Léo no texto da D4 | C7-02, C7-03, rótulo | (a) Os dois campos dizem "Quanto custa?" (criar e editar). (b) `conferir-integracao.cjs` sai com 0, aceitando só a diferença esperada, sem apagar conferência. (c) D4 de `ORDENS.md` reescrita **só depois** do parecer escrito do Léo, dizendo o que o Aranda grava e o que nunca toca. (d) R5 do `INTEGRACAO.md` e README do Aranda com o rótulo novo | Aranda: `npm test && node scripts/custo-na-rotina.cjs depois && node scripts/conferir-integracao.cjs <antes> <sem> <com>`. Real: `node scripts/conferir-custo-dois-lados.cjs <build do Real> <build do Aranda>` | Aranda: `web/src/components/Todos.jsx:119` e `:271`, `scripts/conferir-integracao.cjs:77` e `:97`, `README.md:117`. Real: `INTEGRACAO.md:125`, `entregas/calmo/ORDENS.md:61` | É do Aranda. Manga: não se aplica |
| **F3** | **Duda**, Real, `calmo`. Theus (tela), Bia (números), Léo (textos de privacidade) | Item 22, C7-05 (2) | (a) Mês e Ajustes iguais aos protótipos. (b) Nenhum termo técnico na tela, inclusive nas mensagens de erro; o passo a passo técnico fica em `OPEN-FINANCE.md`. (c) Nenhuma função some (lista abaixo). (d) Tabela antes e depois de cada número do Mês em `entregas/calmo/frontend/F3-numeros.md`. (e) Capturas de Mês, Ajustes e Bancos (as duas últimas entram no `capturar-calmo.cjs`, que hoje só tem o Mês), "abri N de N, commit X" | `npm test && node scripts/conferir-tela.cjs <porta> && node scripts/conferir-of.cjs <porta> && node scripts/capturar-calmo.cjs <porta> --c4`; e `grep -n -e Pluggy -e Supabase -e segredo -e OPEN-FINANCE -e PLUGGY_ web/src/app.js web/src/of-tela.js`, explicando o que sobrar | `web/src/app.js:707` (`vMes`), `:1342` a `:1351`, `:1485` a `:1525` (Bancos); `web/src/of-tela.js:97` a `:175`; `prototipos/calmo/mes.html` e `ajustes.html`; `entregas/calmo/design/textos.md`, "Mês e Ajustes" | Não |
| **F4** | **Duda**, Real, `calmo`. Theus | C7-05 (1), L5, textos | (a) Semana: "2 esperam você" (um só: "1 espera você"). (b) Título da lista: "Esperam você". (c) Semana estourada: "Do banco: 2 esperam você" no lugar de "e mais 1"; com outros pedidos na fila, nenhum some. (d) "Ver a conta da semana": menos nas saídas, sem a linha "Do banco" no fim, e a soma das linhas dá o total. (e) "Não é gasto" confirma com "Os próximos iguais ficam fora" só quando o app aprende a regra. (f) "Ver todas as contas": ver a pergunta 2. (g) `textos.md` igual à tela | `npm test && node scripts/conferir-tela.cjs <porta> && node scripts/conferir-of.cjs <porta> && node scripts/capturar-calmo.cjs <porta>`; e `grep -rni -e "falta você" -e "faltam você" -e "faltando você" web/src scripts`, explicando o que sobrar | `web/src/app.js:523`, `:527`, `:535`, `:539`, `:573`, `:686`, `:1464`, `:1465`, `:1480`, `:1493`; `web/src/of-tela.js:117`; `web/src/of.js:805` | Não |
| **F5** | **Duda**, Real, `calmo`. Theus | C7-04, item 18 | (a) O roteiro sai com 0 e mede de verdade a linha de "Contas que vencem" e o foco no primeiro uso (nenhuma medida retirada). (b) Com "Parcelar" preenchido pelo teclado, valor e data à vista em 360x740 e 1280x800, e também com o teclado aberto; a medição entra num roteiro versionado | `npm test && node scripts/medir-achados-360.cjs <porta> && node scripts/conferir-tela.cjs <porta>` | `scripts/medir-achados-360.cjs:28` (onde trava); folha Lançar em `web/src/app.js`; `web/src/styles.css` | Não |
| **F6** | **Bia** (números), **Theus** (telas), **Léo** (privacidade, fila). Auditoria: Kaká | Tudo acima e o que ficou sem revisão | Um veredito por id no `ESTADO.md`, com commit. **Bia:** F1, F2, C7-B1, L2, números da F3 e da F4, correções da C3, C4 e C5. **Theus:** telas da C3, C4 e C5, F3, F4, F5, itens 19, 25 e 26. **Léo:** C7-02 (antes da F2), L1, L2, L3, L4, textos de privacidade da F3. Quem revisa tela abre todas as folhas, inclusive tablet e PC da C3, C4 e C5, que ninguém abriu na conferência final | Os comandos de F1 a F5 no build do commit final, mais `node scripts/conferir-calmo.cjs <depois> <antes> 8da743d`, `node scripts/sync-dois-aparelhos.cjs <porta>` e `ARANDA_DIR=/home/user/gutoaranda/treinos-custo node scripts/tres-apps.cjs --saida entregas/calmo` | `entregas/calmo/frontend/folhas/`, `entregas/calmo/qa/`, `ESTADO.md` | Aranda: F2, L1, L2. Manga: só no `tres-apps` |

## C7-01, conta refeita à mão com outros números

Renda de R$ 3.720,00 em janeiro de 2027: 3.720 ÷ 31 × 7 = **R$ 840,00** por semana. Plano Dentista de R$ 180,00. A sugestão aparece
com diferença de até 5% (mínimo R$ 2,00): aqui, de R$ 171,00 a R$ 189,00. "Hoje" saiu das funções reais (`weekInfo`, `casarFila`, `filaNaSemana`).

| Caso | Gasto do banco | Conta à mão | Esperado | Hoje |
| --- | --- | --- | --- | --- |
| A | 180, igual ao plano | 840 − 180 | **660** | 480 |
| B | 187, um pouco mais | 840 − 187 | **653** | 473 |
| C | 173, um pouco menos | 840 − 173 | **667** | 487 |
| D | 200, sem sugestão | 840 − 180 − 200 | **460** | 460 |
| E | dois de 180 e um plano só | 840 − 180 − 180 | **480** | 300 |
| F | 180, com planos de 180 e 178 (o app não sugere) | 840 − 358 − 180 | **302** | 302 |
| G | 173, grupo já ensinado ("É o plano?") | 840 − 173 | **667** | 660 |
| H | 100, grupo já ensinado ("É o plano?") | 840 − 100 | **740** | 660 |
| I | 180 com outro nome (Padaria); o app sugere só pelo valor | 840 − 180 | **660** | 480 |

- **Prova de que a regra é boa:** responder "É o plano" não muda o número. Rodei: A 660, B 653, C 667, H 740.
- Respondendo outro gasto, os dois contam: A 480, B 473, C 487. Respondendo "Não é gasto", só o plano conta: 660 nos três.
- Os números da Claudia, à mão: 700 − 240 = 460; 700 − 250 = 450. Hoje dão 220 e 210.
- **Armadilha 1 (caso C):** "descontar só o que passa do plano", que é a conta de hoje em `filaNaSemana`, dá 660 e não 667.
- **Armadilha 2 (caso E):** o app sugere o mesmo plano aos dois gastos. Tirar o plano dos dois daria 660 e esconderia R$ 180,00.
- **Armadilha 3:** a dúvida `grupo` não guarda o plano sugerido (`:421`, `:477`) nem é refeita quando o plano muda (`:492`).
- "Ver a conta da semana" tem de somar: "Separado" e "Do banco" não podem mostrar os dois valores no caso A.
- No Mês nada muda: ele não desconta plano, e o gasto pesa inteiro (180, 187, 173).

## Mês e Ajustes: o que não pode sumir (F3)

Não está desenhado no protótipo e existe hoje: "Buscar agora", desde quando buscar, aviso da chave a vencer, situação de cada banco,
"O que o Real sabe do banco" (com apagar), "Baixar os lançamentos em planilha", novo grupo, gasto do banco que espera resposta no Mês,
aviso de contas acima da renda, e na Conta a diferença entre salvo, ainda não enviado e sem conexão ("Está tudo salvo" só quando for verdade).
O que a empresa que liga o banco guarda e como parar o envio é informação de privacidade: pode ficar mais simples, não pode sair. Léo lê.

## Destino da lista inteira

| Achado | Destino |
| --- | --- |
| L1, L2, C7-B1 (item 34) | corrigidos; revisão na F6 |
| L3 (32), L4, C7-01 (27), item 23 | F1 |
| C7-02 (28), C7-03 (29) | F2, com o parecer do Léo antes |
| L5, C7-05 parte 1 (31) | F4 |
| C7-05 parte 2 (22) | F3 |
| C7-04 (30), item 18 | F5 |
| Itens 19, 25, 26 | F6, Theus |
| Item 20 | pode fechar: `conferir-of.cjs` saiu com 0 com a Bia e com o Léo |
| Item 33 | pode fechar: li a lista inteira; depois do L3 há só L4 e L5, nenhum bloqueia |
| Dois aparelhos respondendo "Do banco" ao mesmo tempo (Léo não verificou) | estava sem destino; posto na F6, Bia |
| Folhas de tablet e PC não abertas (Bia) | estava sem destino; posto na F6, Theus |
| `refazer-secao6.mjs` e `sonda-porta.mjs` saem com 1 | **sem dono:** proponho Rafa, junto da F1 (pergunta 3) |
| Descontar o gasto sem resposta também na semana passada e no fechamento (C3, T1 e B2) | **sem resposta:** pergunta 1 |
| Conta, banco e celular de verdade; leitor de tela | depende do dono; segue não verificado |

## Perguntas à Claudia

1. **Dinheiro.** O gasto do banco sem resposta também sai da semana passada e do fechamento? É o que o app faz hoje. Recomendo sim: o mesmo valor em todo lugar.
2. "Ver todas as contas" já existe em Contas desde `b80f237` e abre a lista por tipo. A ordem é aprovar, mudar o texto ou mudar o lugar? Sem resposta, a Duda não mexe e o Theus só confere.
3. Os dois roteiros antigos: o Rafa atualiza para as regras aprovadas, na F1? Recomendo sim: roteiro que falha sempre esconde falha nova.
4. Casos G e H: apliquei a sua frase ao pé da letra, porque "É o plano?" também é sugestão. Muda um número que hoje é 660. Confirma? Recomendo sim, porque responder deixa de mudar o valor.

## O que eu não verifiquei

- Não rodei `conferir-integracao.cjs`, `conferir-tela`, `conferir-of` nem `tres-apps` nesta revisão.
- Rodei `refazer-secao6.mjs` (5 contas fora) e `sonda-porta.mjs` (1 caso fora): saída 1 nos dois. No meu build: `conferir-conta-depois-do-banco` (saída 0, plano em 220) e `medir-achados-360` (saída 1, trava em `.card.hero .btn`).
- L3 e L4: li o código e o relato do Léo; não reproduzi.
