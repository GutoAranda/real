# Plano do Open Finance no Real

Claudia (CEO), 22/12/2026. Branch `open-finance`, sobre o projeto do Rafa (`d781f7a`, OPEN-FINANCE.md), o brainstorm de
Kaká, Theus, Duda, Léo e Bia e a pesquisa de mercado (MERCADO.md, seção "Etapa Open Finance").

## Topo

- **Decisão:** as 10 sugestões do dono entram no plano; nenhuma foi recusada. Elas saem em cinco etapas (A a E). A etapa A, que é esta, entrega o copiloto: o banco chega sozinho, o que é certo entra sozinho, a dúvida vai para uma fila curta.
- **Dinheiro, decidido aqui (seção 2):** salário confirma a renda e não soma de novo (R$ 1.580,65 continuaria R$ 1.580,65, e não R$ 8.580,65); palpite por palavra não entra sozinho; casar com lançamento à mão ficou mais estrito; a fixa guarda o valor pago; a fila desconta do Livre só o que é gasto certo.
- **Restrição da fonte que o dono precisa aceitar:** o lançamento chega com até um dia de atraso e a ligação é configurada fora do app (Passport e 5 ou 6 segredos no Supabase). Nenhum app do mercado que eu li trabalha assim; é o preço do modo pessoal gratuito.
- **Antes de construir:** as correções 1 e 6 da rodada 4 (meta que aumenta o livre; máscara de CPF) precisam estar neste branch. A etapa A mexe na mesma conta e no mesmo código.
- **Não verifiquei:** nada contra a Pluggy nem contra o Supabase do dono; nenhuma tela (não existe build desta etapa); o número de lançamentos do mês fictício que pedem ação (a função ainda não existe; é a ordem OF-05).
- **Rodei:** `npm test` no branch, 82 de 82 (saída no relato).
- **Além do pedido:** medir a fila em **dois** meses fictícios seguidos (o segundo já com as respostas do primeiro), para o dono ver em número quanto o app aprende, e não só quanto pergunta no primeiro dia.

---

## 1. O que a etapa A entrega ao dono

Frase do dono que guia tudo: "dar o máximo de automação no processo de lançamento, com o user agindo mais como um
copiloto do que um preenchedor de dados o tempo todo".

1. O Real busca o banco sozinho ao abrir e ao voltar para a tela (no máximo uma vez a cada 30 minutos).
2. Entra sozinho, no grupo certo e marcado "do banco": gasto com grupo que o dono já ensinou, conta fixa reconhecida (marca como paga e guarda o valor pago), parcela conhecida, plano da semana e ida ao mercado que casam em valor e data, salário que confere com a renda cadastrada.
3. Vai para a fila "N para conferir": o que não tem grupo ensinado, possível duplicado, valor que não casa, pagamento a pessoa, o que caiu em semana já fechada. Cada resposta ensina; a mesma dúvida não volta.
4. Não vira gasto: transferência entre contas do dono, estorno, pagamento de fatura de cartão conectado.
5. Nada entra em silêncio: a Semana ganha um cartão "Do banco" com "12 entraram sozinhos · 3 para conferir · banco em dia até ontem, 21h", com desfazer por item e edição a um toque.
6. Na primeira vez, o Real começa **observando**: mostra o que faria, o dono confere o dia de 5 lançamentos e aprova o primeiro lote; a partir daí a automação liga.
7. A importação por arquivo (CSV e OFX) e o "+ Lançar" continuam como estão.

O que fica guardado do banco continua sendo só data, valor, descrição e o id da transação. A etapa A **não amplia** a regra de guardar o mínimo: saldo, fatura e investimento não são guardados nem pedidos.

---

## 2. Decisões que a equipe pediu (todas respondidas)

### Dinheiro, com a conta refeita

| # | Quem levantou | Decisão | Exemplo |
|---|---|---|---|
| D1 | Duda, Bia | **Salário confirma a renda cadastrada (`cfg.income`), como uma fixa paga; não vira entrada.** Só vira "entrada extra" o que não é renda cadastrada, e a primeira vez de qualquer entrada passa pela fila | Renda cadastrada R$ 7.000,00; chega salário de R$ 7.000,00: o livre da semana continua R$ 1.580,65 (sonda da Bia; como entrada viraria R$ 8.580,65). Chega R$ 7.180,00: fila, "veio R$ 180,00 acima da renda cadastrada", com três respostas: atualizar a renda, entrada extra só deste mês, ignorar |
| D2 | Bia | **Só regra ensinada pelo dono entra sozinha.** `classify` (`web/src/extrato.js:149`) nunca diz "não sei": cai nas palavras de `HINTS` (linha 135) ou em "outros". O palpite vai para a fila já preenchido | "SHOW DE BOLA PNEUS" sai como lazer pela palavra "show": vai para a fila com "Lazer?" no botão, não entra sozinho |
| D3 | Bia | **Casar sozinho com lançamento à mão:** valor igual no centavo, mesmo sentido, um candidato só e (mesmo dia, **ou** até 3 dias com grupo ensinado igual ao do lançamento à mão). Fora disso, fila com "é o mesmo que você lançou em dd/mm?" | Almoço de R$ 50,00 em dinheiro no dia 14 e posto de R$ 50,00 no dia 16: pela regra de hoje (`findDup`, `extrato.js:260`) o posto some e a semana mostra R$ 50,00 de gasto; pela regra nova não casa, e a semana mostra R$ 100,00 |
| D4 | Bia, Duda | **A fixa guarda o valor pago** (hoje `payFixed`, `web/src/logic.js:280`, guarda só a data) e o mês passa a contar o valor pago naquele mês. O valor da fixa para os outros meses só muda se o dono tocar em "atualizar valor" | Renda R$ 3.000,00 e uma fixa de R$ 1.200,00: livre do mês R$ 1.800,00. Paga a R$ 1.260,00 (dentro dos 5%): marca como paga, mostra "R$ 60,00 acima do normal" e o livre do mês vira R$ 1.740,00 |
| D5 | Duda (pediu marcar e avisar), Rafa (fila) | **Fixa acima da tolerância (5% ou R$ 2, `FIX_TOL`, `extrato.js:272`) vai para a fila**, com a resposta pronta num toque ("É a Luz, veio R$ X acima"). Fico com a fila: acima da tolerância o casamento é só pelo nome, e o dono mandou "na dúvida, fila" | Fixa "Luz" de R$ 180,00 e débito "ENEL" de R$ 236,40: fila, "É a Luz? Veio R$ 56,40 acima" |
| D6 | Theus | **A fila desconta do Livre só o gasto certo.** Saída cuja dúvida é "qual grupo?" ou "valor não casa" entra na fatia "A conferir". Saída cuja dúvida é "isto é gasto?" (possível duplicado, transferência sua, fatura, estorno) fica fora da conta, numa linha própria, até a resposta. Entrada na fila não soma | Valor da semana R$ 700,00, gasto R$ 310,00, reservado R$ 120,00. Fila: dois gastos sem grupo (R$ 84,90 e R$ 30,00) e uma possível transferência sua de R$ 500,00. Livre = 700 − 310 − 120 − 114,90 = **R$ 155,10**, com "A conferir R$ 114,90" e "R$ 500,00 esperando sua resposta, fora da conta". Sem descontar nada mostraria R$ 270,00 (otimista em R$ 114,90); descontando tudo, −R$ 344,90 (estouro falso) |
| D7 | Bia | **Lançamento que cai em semana já fechada vai para a fila** com o efeito em reais. Fechada com "levar para a próxima": a semana seguinte se recalcula. Fechada com "guardar numa meta": o app oferece "retirar R$ X da meta" | Semana fechou guardando R$ 80,00 de sobra na meta; na segunda chega compra de sábado de R$ 35,00: fila, "a sobra de verdade foi R$ 45,00; retirar R$ 35,00 da meta?" |

A Bia confere D1 a D7 na tabela de casos antes da construção (ordem OF-02). Se a conta dela divergir de algum exemplo acima, a ordem para e volta para mim.

### As outras decisões

| Quem levantou | Pedido | Decisão |
|---|---|---|
| Rafa | Segredo `REAL_DONO_ID`, e a função fecha se ele faltar | **Sim.** O projeto Supabase serve três apps; sem a trava, outra conta do projeto leria o banco do dono |
| Rafa | Saldo, fatura e investimento fora do contrato | **Sim na etapa A.** O saldo entra na etapa B, pela rota `estado`, usado só em memória (proposta do Léo), se o dono aprovar |
| Rafa | Data à meia-noite UTC tratada como "só o dia" | **Aceita como regra de partida**, não como fato. O modo observar (abaixo) põe 5 lançamentos na frente do dono antes de qualquer coisa entrar sozinha |
| Kaká | Fatiar em etapas A, B e C | **Sim**, com D (conselheiro) e E (tutorial) depois. Não dou prazo: nada foi testado contra a Pluggy |
| Kaká | Fechar as ordens 1 e 6 da rodada 4 antes | **Sim**, é condição de início (seção 4) |
| Kaká, Léo, Bia | Primeira semana em modo sombra | **Sim, por confirmação e não por calendário:** o Real observa até o dono conferir o dia de 5 lançamentos e aprovar o primeiro lote. Sete dias fixos atrasariam a automação sem motivo se o primeiro lote já estiver certo. O dono pode voltar a "só observar" em Bancos |
| Theus | Primeira sincronização como "ensine o Real" | **Sim**, é a tela do modo observar: até 10 perguntas, agrupadas por descrição, da mais frequente para a menos; o resto fica na fila normal |
| Theus, Duda | Resposta em lote e palpite de grupo | **Sim**, na fila (OF-09). É o que mantém a fila curta |
| Kaká, Theus, Duda | Placar de automação | **Sim:** no `?demo` e em Bancos, "neste mês o Real lançou N sozinho e perguntou K". Só contagem, nenhum dado novo |
| Duda | Um cartão só, "Do banco", na Semana | **Sim.** Em 390 px a Semana já empilha muita coisa antes dos lançamentos |
| Theus, Bia | "Banco em dia até dd/mm, hh:mm" junto do Livre | **Sim.** Com conexão vencida ou atrasada, a mesma linha vira o aviso de reconectar |
| Léo | Tela "o que o Real sabe do banco", com apagar | **Sim**, dentro de Bancos (OF-11) |
| Léo | Condição 1: a fila fica ou não no aparelho? | **Fica, como os lançamentos já ficam** (`real:v1`, `web/src/app.js:64` e `cacheLocal`, linha 89), sob as mesmas regras de saída. O OPEN-FINANCE.md, seção 4, diz "no aparelho, nada da Pluggy": está errado e o Rafa corrige em OF-02. Teste novo: sair da conta e conferir que `real:v1` não tem o documento `of` |
| Léo | Condição 2: descrição do banco é texto de terceiro | **Sim:** caso com HTML na descrição em toda tela nova, na fila e na regra aprendida (OF-01, OF-03, OF-08, OF-09) |
| Léo | Condição 3: cruzamento com humor e alimentação | Vale para a etapa D e fica registrado: desligado por padrão, no aparelho, sem guardar a conclusão. Dado de saúde pede orientação do encarregado de privacidade ou jurídica antes de a etapa D começar; a equipe não dá parecer |
| Theus | DESIGN.md seção 9 ("não julga nem aconselha") contra a diretriz do conselheiro | Reescrita na etapa D. Na etapa A todo texto novo é fato com número, sem adjetivo ("veio R$ 60,00 acima do normal") |
| Kaká | Aprendizado retroativo (ler 60 a 90 dias só para aprender) | **Etapa B**, com revisão do Léo e pergunta ao dono: lê mais do que guarda |
| Léo | Modo discreto (olho que esconde valores) | Etapa B. Na A o cartão "Do banco" já abre recolhido, só com a contagem |
| Bia | Conferência semanal de um toque ("entraram N, somando R$ X; confere com o banco?") | Etapa B, no fechamento da semana |

---

## 3. As 10 sugestões do dono

| # | Sugestão | Decisão | Onde | Motivo |
|---|---|---|---|---|
| 1 | Saldo previsto até o fim do mês | **Entra em duas partes** | A: "ainda vai cair neste mês: R$ X" (fixas, parcelas e planos não pagos), sem saldo e sem dado novo. B: saldo previsto com o saldo real | A fonte entrega o saldo da última atualização (até 24 h). A parte B mostra saldo: amplia o que o Real **lê**; a proposta é não guardar (só memória, com a hora ao lado). Fatura aberta não vem da fonte, então a previsão com cartão depende da etapa B do item 2 |
| 2 | Cartão com fatura | **Entra em duas partes** | A: a compra entra na semana em que foi feita; pagamento de fatura não vira gasto; parcela "n de N" casa com a parcela conhecida. B: fatura aberta estimada (soma das compras pendentes) e parcelas futuras projetadas | A fonte não entrega fatura aberta nem data de fechamento; valor total da compra parcelada não vem. Dúvida 2 em aberto: se a compra só chegar com a fatura fechada, o cartão atrasa até 30 dias e o dono precisa saber |
| | Pergunta antiga: "cartão com fatura e dívida com juros entram?" | **Cartão: sim, pelas compras. Dívida com juros: a fonte não entrega** (empréstimo está indisponível no conector pessoal, pela documentação). Segue como fixa digitada. Plano de quitação é pergunta ao dono (seção 7) | | |
| 3 | Caça-assinaturas | **Etapa B** | Sugestão na fila ("Spotify se repete, virar fixa?"), no máximo uma por semana; aumento comparado com o último valor pago; "duplicada" só como pergunta | Precisa de 2 a 3 meses de lançamentos, ou do aprendizado retroativo. No mercado, a detecção é padrão; aviso de aumento e de duplicada eu não achei anunciado (MERCADO.md). Na A, o aumento de **fixa já cadastrada** sai do item 4 |
| 4 | Fixas que se conferem sozinhas | **Etapa A** | OF-04, OF-08 | É o que mais automatiza pelo menor custo: `matchFixed` (`extrato.js:285`) já existe. Depende de D4 |
| 5 | Entradas reconhecidas | **Etapa A** | OF-04 | Com D1. O valor da semana só se recalcula quando o dono responde "atualizar a renda" ou "entrada extra"; a tela mostra "valor da semana: de R$ X para R$ Y" |
| 6 | Metas com saldo de verdade | **Etapa C, reduzida** | Primeiro passo: meta ligada pelo dono a uma conta dedicada à reserva, mostrando a diferença para o registrado, sem sobrescrever. Investimento só depois | É o item que mais amplia o que se guarda (patrimônio), e a entrega de investimentos pelo acesso pessoal não está confirmada. Conta que mistura reserva e dinheiro do mês faria a meta parecer cumprida (Bia) |
| 7 | Vizinhos | **Entra em duas partes** | A: compra no mercado fecha a ida prevista com o valor pago, no próprio Real (duas idas na mesma semana: fila). B: gravar o valor pago no Manga e casar mensalidade com atividade do Aranda | A parte B muda o contrato do INTEGRACAO.md e esbarra no bloqueio dos vizinhos (ordens 7 a 9 da rodada 4). Na A o Real continua sem escrever nada novo nos vizinhos |
| 8 | Fechamento do mês pronto | **Etapa C** | Três linhas de diferença contra o mês anterior, em reais; só fecha com "banco em dia" e fila vazia | Precisa de um mês inteiro vindo do banco para comparar, senão é número fraco com cara de conclusão |
| 9 | Conselheiro | **Etapa D** | Lugar: fechamento da semana; fora dele, no máximo um aviso por semana, com o motivo e "não mostrar mais este tipo"; não fala com fila aberta nem banco atrasado | O dono já pôs depois do Open Finance. Depende de lançamentos chegando sozinhos e da orientação de privacidade para dado de saúde |
| 10 | Tutorial de primeiro acesso | **Etapa E** | Quatro telas, pulável, sobre o `?demo`, com uma tela "o que o Real busca, o que guarda e como desligar" | Escrito antes, descreveria um app que ainda muda. Na A entra só o necessário: o estado vazio "ligar o banco", o passo a passo e uma frase sobre o papel de copiloto na primeira fila |

---

## 4. Etapa A: ordens

**Dono do conjunto dos apps nesta etapa:** Rafa. A etapa A não muda o contrato com Aranda e Manga; o fecho exige
`scripts/valor-pago-manga.cjs` e `scripts/troca-de-conta.cjs` passando no build do último commit.

**Condição de início (não é ordem desta etapa):** as correções 1 e 6 da rodada 4 (PENDENCIAS.md, "Ordens abertas")
entram no branch `open-finance` pelo Rafa antes de OF-04 e OF-06. Elas pertencem à rodada 5, que roda em outra frente;
se a rodada 5 não fechar essas duas, o Rafa para em OF-03 e me devolve o impedimento.

Todas as ordens: repositório `/home/user/real-of`, branch `open-finance`, sem push, `npm test` antes do commit, um
commit por ordem com o id no título, só dados fictícios. São duas rodadas, porque passam de 8 ordens: A1 (regra e
servidor) e A2 (tela). A2 só começa com A1 fechada e revisada. Os arquivos marcados "a criar" ainda não existem.

### Rodada A1: regra, servidor e sincronização

| Id | Dono | Pedido do dono que atende | Pronto quando | Comando que prova | Referência | Vale para os outros apps? |
|---|---|---|---|---|---|---|
| OF-01 | Léo | "Tudo que chega de fora passa pelo validador estrito e por esc()"; guardar o mínimo | Existem, no repositório: as 10 linhas de ameaça desta integração; um arquivo de casos fictícios hostis (descrição com HTML, com CPF e CNPJ, com 500 caracteres, valor zero, negativo e gigante, data impossível, id repetido, campo a mais); o roteiro de 5 minutos que o dono roda no primeiro dia. Nenhum dado real | `ls entregas/open-finance/seguranca/` e `node -e "import('./web/src/of-casos.js').then(m=>console.log(m.CASOS.length))"` | OPEN-FINANCE.md seções 3 a 5; `web/src/of-casos.js` (a criar) | Não |
| OF-02 | Rafa (Bia e Léo validam) | "Na dúvida, fila"; "lançamento feito à mão que depois chega pelo banco é casado, não duplicado" | A tabela da seção 6 do OPEN-FINANCE.md está reescrita com D1 a D7 e com os casos da Bia (00:00Z, 02:59Z e 03:00Z em domingo e segunda, virada de mês e de ano, mesma busca duas vezes, dois aparelhos, estorno parcial, estorno em semana fechada, pendente que muda de valor e que some, parcela 2 com a 1 na fila, duas fixas de valor igual, duas idas ao mercado na semana). Cada linha tem entrada, destino e o efeito em reais. A seção 4 corrige "no aparelho" (decisão do Léo, seção 2). Bia e Léo assinam com "refiz N de N linhas à mão" | `git show --stat HEAD` e `cat entregas/open-finance/qa/tabela-conferida.md` | OPEN-FINANCE.md seção 6; decisões D1 a D7 deste plano | Não |
| OF-03 | Rafa (revisa: Bia) | "O que o app reconhece com segurança entra sozinho... Só o que é dúvida vai para uma fila curta" | Função pura `decidir` cobre: já visto, antes do início, transferência entre contas ligadas, `meu` sem a outra ponta, estorno, pagamento de fatura, casar com o lançado à mão (D3), grupo ensinado (D2), pagamento a pessoa, semana fechada (D7) e "qualquer outra coisa: fila". Um teste por linha da tabela e os quatro invariantes: um destino só por transação; rodar duas vezes não muda nada; entrou + fila + descartado = recebido, no centavo; transferência própria não muda o livre | `npm test` (arquivo `web/src/of.test.js`) | `web/src/of.js` (a criar); `web/src/extrato.js:149` (`classify`), `:260` (`findDup`), `:132` (`ruleKey`) | Não |
| OF-04 | Rafa (revisa: Bia) | "Conta fixa reconhecida (marca a fixa como paga), parcela conhecida, plano da semana ou ida ao mercado que casa em valor e data"; sugestões 4, 5 e 7 | `decidir` cobre fixa (D4, D5), parcela "n de N", plano e ida ao mercado (duas na semana: fila), salário e entradas (D1), rendimento e resgate. A fixa guarda o valor pago e `monthPlan` conta o valor pago no mês: teste "1.200 paga a 1.260 → livre do mês cai 60,00"; teste "salário de 7.000 com renda 7.000 → livre da semana não muda"; dado antigo (fixa paga só com data) continua válido | `npm test` | `web/src/logic.js:280` (`payFixed`), `:365` (`monthPlan`), `:149` (`fixedIn`); `web/src/extrato.js:285` (`matchFixed`). Suposição, confirme antes de começar: que `fixedIn` é o único ponto onde o valor da fixa entra na conta do mês | Não |
| OF-05 | Rafa (revisa: Bia) | "Meça no ?demo quantos lançamentos de um mês fictício exigem ação do dono e informe o número" | Existe um conjunto fictício versionado de **dois meses seguidos** (conta e cartão; inclui salário, fixas, parcelas, mercado, PIX a pessoa, transferência própria, estorno, fatura, pendente que muda) e um medidor que imprime, por mês: recebidos, entraram sozinhos, casados, não viraram gasto, fila. O mês 2 roda com as regras que as respostas do mês 1 ensinaram (respostas fixas, no roteiro). O resultado é gravado com o hash do commit. O número vai ao dono como saiu, sem meta prometida antes | `node scripts/medir-of.mjs` | `scripts/medir-of.mjs` e `web/src/of-demo.js` (a criar) | Não |
| OF-06 | Rafa (revisa: Léo) | "A função de servidor só atende usuário autenticado do Supabase (confere o JWT) e só devolve dados para o dono da sessão"; a chave secreta "vive só como segredo de uma função de servidor" | A função `pluggy` existe com as rotas `estado` e `lancamentos` do contrato; lê `API_KEY_PLUGGY`, `PLUGGY_CLIENT_ID`, `PLUGGY_ITEM_IDS`, `REAL_DONO_ID`, `REAL_ORIGEM` e o opcional `PLUGGY_CHAVE_DESDE`; fecha com 503 se faltar segredo e lista só os nomes. Com uma Pluggy de mentira (servidor local do teste), passam: sem token 401; token de outra conta 403; corpo fora do contrato 400; a resposta não contém saldo, número de conta, `paymentData` nem `itemId`; CPF e CNPJ saem mascarados; texto de erro da Pluggy não é repassado; o registro não tem token, chave, descrição nem valor. **Só provável com servidor de mentira: entra em "não verificado" contra a Pluggy e o Supabase reais** | `npm test` (o roteiro de teste passa a incluir `supabase/functions/pluggy/*.test.js`) e `git grep -n -i "pluggy_sk_\|client_secret *[:=] *['\"]"` sem resultado | `supabase/functions/pluggy/` (a criar); OPEN-FINANCE.md seção 3; `web/src/extrato.js:177` (`maskDocs`). Suposição, confirme antes de começar: que a função (Deno) consegue importar o mesmo módulo de corte e máscara que o `node --test` importa | Não |
| OF-07 | Rafa (revisa: Léo; Bia na conta) | "O app busca os lançamentos do banco sozinho (ao abrir e ao voltar para a tela, com limite de frequência), sem o dono pedir" | O app chama a função ao abrir e ao voltar para a frente, no máximo a cada 30 min; cada item passa pelo validador (casos de OF-01 todos recusados sem quebrar a tela); `decidir` grava lançamentos com `of`, o documento `of` (carimbos, fila, vistos, início, modo observar) e o desfazer por item; relê por id os últimos 10 dias e os pendentes; dois aparelhos com a mesma busca terminam com um lançamento só. No `?demo`, a mesma rotina roda sobre o conjunto de OF-05, sem rede. Busca que chega com folha aberta não redesenha a tela. Sair da conta: `real:v1` sem `of`. **Na conta de verdade só o dono prova; aqui vale o `?demo` e o servidor de mentira** | `npm test`, `node scripts/sync-dois-aparelhos.cjs <porta>` e `node scripts/troca-de-conta.cjs <porta>` com os casos novos | `web/src/app.js:1048` (volta para a tela, já tem a guarda `!SH`), `:213` (`pull`), `:89` (`cacheLocal`), `:60` (`DEMO`); `web/src/backup.js:103` (`conferirDoc`) | Não |

### Rodada A2: tela (só depois de A1 fechada)

Vale para 390, 820 e 1280 px, claro e escuro, pelo DESIGN.md; texto do banco sempre por `esc()` (`web/src/app.js:18`).
O Theus confere cada ordem depois de pronta, sobre o build do commit, com captura que falha se houver aviso por cima.

| Id | Dono | Pedido do dono que atende | Pronto quando | Comando que prova | Referência | Vale para os outros apps? |
|---|---|---|---|---|---|---|
| OF-08 | Duda (revisa: Theus; Bia nos números) | "Nunca entra em silêncio: a Semana mostra o que entrou sozinho desde a última visita"; "com desfazer e com edição a um toque" | A Semana tem um cartão "Do banco", recolhido: "N entraram sozinhos · K para conferir · banco em dia até dd/mm, hh:mm". Aberto: a lista do que entrou desde a última visita, com a marca "do banco" (ícone e texto, não só cor), "pendente" quando for o caso, Desfazer que fica em cada item e toque para editar. O Livre mostra a fatia "A conferir" e a linha "fora da conta" conforme D6, com os números do exemplo de D6 reproduzidos no `?demo`. Fixa paga mostra "R$ X acima do normal" (D4). Linha "ainda vai cair neste mês: R$ X" (sugestão 1, parte A). Conexão vencida vira uma linha no mesmo cartão. **No uso real o dono vê isto depois de ligar o banco; aqui a prova é no `?demo`** | `node scripts/conferir-of.cjs <porta>` (a criar: 3 tamanhos, 2 temas, falha com aviso por cima, grava com o hash) | `web/src/app.js:512` (`render`), `:559` (`toast`), `:564` (`undo`, hoje temporário e de uma ação só); DESIGN.md seção 7 | Não |
| OF-09 | Duda (revisa: Theus; Léo no texto de terceiro) | "Só o que é dúvida vai para uma fila curta de conferência ('3 para conferir')... Cada resposta do dono ensina o app, para a mesma dúvida não voltar" | A fila abre uma pergunta por vez, sem modal, com a resposta sugerida no botão principal ("É Mercado" / "Outro grupo"; "É o mesmo que você lançou em dd/mm?" sim ou não; "Transferência entre contas suas?"). Dúvidas iguais viram uma pergunta ("4 lançamentos 'PADARIA EXEMPLO' são Mercado?") e a resposta resolve todas. Depois de respondida, a mesma descrição não volta à fila no mês 2 do `?demo`. Pagamento a pessoa nunca vira regra com nome. Descrição com HTML aparece como texto | `node scripts/conferir-of.cjs <porta>` e `npm test` | `web/src/app.js:798` (`drawImport`, base da conferência de hoje); `web/src/extrato.js:230` (`learnAll`) | Não |
| OF-10 | Duda (revisa: Theus e Bia) | "Com o user agindo mais como um copiloto"; a data errada põe o gasto na semana errada (dúvida 1) | Na primeira sincronização o Real fica em "só observar": nada entra sozinho. A tela "Ensine o Real" começa com "Estes 5 caíram no dia certo?" (se o dono disser não, a automação não liga e a tela diz o que avisar à equipe), segue com até 10 perguntas agrupadas e termina com "o Real teria lançado N assim: aprovar". Aprovado, a automação liga. Uma frase diz o papel do dono. Em Bancos dá para voltar a "só observar" | `node scripts/conferir-of.cjs <porta>` | OPEN-FINANCE.md seção 9, dúvidas 1 a 3 | Não |
| OF-11 | Duda (revisa: Léo e Theus) | "Guarde o mínimo"; a chave vence e o dono precisa saber | "Mês e ajustes" ganha "Bancos": cada conexão com a situação e a hora da última atualização; estado vazio com o passo a passo de ligar (sem prometer "um toque"); cada erro do contrato com a frase dele (`nao_configurado` lista só nomes de segredo); aviso 30 dias antes de a chave vencer; "o que o Real sabe do banco" (os quatro campos, a hora da última busca) com "apagar o que veio do banco" e o caminho para revogar no Passport; o placar "neste mês o Real lançou N sozinho e perguntou K"; "buscar agora" | `node scripts/conferir-of.cjs <porta>` | OPEN-FINANCE.md seções 3 (erros), 7 e 10 | Não |
| OF-12 | Rafa, dono do conjunto (auditoria: Kaká) | "Diga no relato, sem enfeite, o que foi verificado e o que não foi" | No build do último commit passam: `npm test`, `medir-of`, `conferir-of`, `conferir-tela`, `troca-de-conta`, `sync-dois-aparelhos`, `valor-pago-manga`, `abre-sem-rede`, `csp-hash`. O OPEN-FINANCE.md descreve o que foi construído (tabela final, passo a passo, o que não foi verificado). O relato traz os dois números de OF-05 e a lista do que só a conta real prova | os nove comandos, com a saída gravada em `entregas/open-finance/fecho/` | `scripts/` | Não |

O que a etapa A **não** prova, por construção: qualquer coisa contra a Pluggy ou o Supabase do dono; o comportamento
da data, do cartão e do sinal com banco de verdade; o passo a passo em tela do Passport e do Supabase.

---

## 5. Etapas seguintes, em ordem

Cada uma só abre com plano próprio, até 8 ordens por rodada. A ordem abaixo é a de dependência.

| Etapa | Começa quando | O que entrega | Sugestões | Amplia o que se guarda? |
|---|---|---|---|---|
| **B0. Primeiro dia com a conta real** | O dono publicou a função, criou os segredos e ligou os bancos | O roteiro de 5 minutos do Léo e o modo observar respondem as dúvidas 1 a 9 e 11. As regras da etapa A são corrigidas pelo que aparecer (data, sinal, cartão) | base de tudo | Não |
| **B1. Cartão: fatura e parcelas** | Dúvidas 2 e 4 respondidas | Fatura aberta estimada pela soma das compras pendentes, com o dia de vencimento que o dono digita uma vez; parcelas futuras projetadas | 2 (parte B) | Um número por cartão (dia do vencimento, digitado). Limite e `/bills` não são pedidos |
| **B2. Saldo previsto** | B1 pronto e o dono aprovar ver o saldo | Saldo previsto até o fim do mês = saldo real − fixas, parcelas, planos e fatura que ainda vão cair, com "saldo de dd/mm, hh:mm" ao lado, na tela do Mês | 1 (parte B) | **Amplia o que o Real lê** (saldo por conta). Proposta: só em memória, sem gravar, sem histórico. Revisão do Léo antes |
| **B3. Caça-assinaturas** | Dois meses de lançamentos do banco, ou o dono aprovar o aprendizado retroativo | Sugestão de fixa na fila, aumento de preço, pergunta de duplicada; conferência semanal de um toque; modo discreto | 3 | O aprendizado retroativo **lê** 60 a 90 dias para trás sem guardar as transações. Revisão do Léo antes |
| **B4. Vizinhos** | Bloqueio dos vizinhos resolvido (ordens 7 a 9 da rodada 4) | Valor pago gravado no Manga; mensalidade casada com atividade do Aranda, como sugestão | 7 (parte B) | Não no Real; muda o contrato do INTEGRACAO.md |
| **C1. Fechamento do mês** | Um mês inteiro vindo do banco | Três linhas do que mudou contra o mês anterior; só fecha com banco em dia e fila vazia | 8 | Não |
| **C2. Metas com saldo real** | Dúvida 4 respondida e o dono disser se há conta dedicada à reserva | Meta ligada a uma conta, mostrando a diferença para o registrado. Investimento só depois, um total por meta | 6 | **Sim, é o que mais amplia.** Item por item com o Léo e dito ao dono antes |
| **D. Conselheiro** | B e C em uso; orientação de privacidade sobre dado de saúde | Observações no fechamento da semana, gatilhos e limite de frequência; DESIGN.md seção 9 reescrita | 9 | Não guarda humor, alimentação nem a conclusão do cruzamento |
| **E. Tutorial de primeiro acesso** | D definido | Quatro telas sobre o `?demo`, pulável e reabrível, terminando na configuração inicial | 10 | Uma marca "já vi" |

---

## 6. Recusado, com o motivo

Nenhuma sugestão do dono foi recusada. Estas ideias surgiram no levantamento e na pesquisa e ficam de fora:

| O quê | De onde veio | Por que não |
|---|---|---|
| Webhook da Pluggy (aviso na hora) | Documentação da Pluggy | Exige endereço aberto na internet; a regra da etapa é "nada de endpoint aberto". O app relê por id os últimos 10 dias |
| Janela de "conectar banco" dentro do Real | O que a equipe imaginava; é o padrão dos apps do mercado | O modo pessoal não tem: a conexão é feita no site da Pluggy. Menos código e nenhuma senha de banco passando pelo Real |
| Mandar o banco atualizar na hora | Pedido natural de quem acabou de comprar | A documentação diz que o modo pessoal não permite. Lançar à mão segue sendo o caminho para o Livre do dia, e o banco casa depois |
| Guardar histórico de saldo, limite do cartão, fatura (`/bills`), cadastro (`/identity`) | A fonte entrega | Não servem a nenhuma sugestão desta etapa e ampliam o dado guardado |
| Categoria e dado de loja prontos da Pluggy | Padrão do mercado (MERCADO.md) | Só em plano pago. Os grupos são regra ensinada pelo dono |
| Mandar descrições do banco a um serviço de IA para categorizar | Padrão do mercado | Levaria dado financeiro do dono a mais um terceiro. Fica a regra ensinada |
| Cancelar assinatura pelo app | Rocket Money anuncia | Ação fora do Real, em nome do dono, com terceiros. O Real mostra; quem cancela é o dono |
| Notificação fora do app (compra nova, conta a vencer) | Organizze anuncia | Precisa de servidor que envia. Continua no backlog do MERCADO.md, não recusado para sempre |
| Regra aprendida por nome de pessoa (PIX) | Aumentaria a automação | Guardaria nome de terceiro. Regra que já existe no extrato e continua |
| Sete dias fixos de modo sombra | Léo e Bia | Troquei por confirmação do dono (seção 2): mesma proteção, sem atraso obrigatório |

---

## 7. Perguntas que só o dono responde

Em ordem. As três primeiras travam o **uso real**; nenhuma trava a construção da etapa A, que é toda provada no `?demo`.

1. **Você aceita as duas restrições do modo pessoal?** O lançamento chega com até um dia de atraso, e a ligação é feita fora do app: conta no Passport, 5 segredos no Supabase (6 com o aviso de vencimento) e a troca da chave a cada seis meses, se o prazo da documentação valer. Minha recomendação: sim; é gratuito, não passa senha de banco pelo Real e o app avisa de tudo.
2. **O segredo `API_KEY_PLUGGY` que você criou contém o Client Secret?** Na Pluggy, "API key" é outra coisa (uma chave temporária de 2 horas). Não nos diga o valor; só confira. E falta criar `PLUGGY_CLIENT_ID`, `PLUGGY_ITEM_IDS`, `REAL_DONO_ID` e `REAL_ORIGEM` (o que cada um contém está no OPEN-FINANCE.md, seções 4 e 10).
3. **Qual caminho a Pluggy mostra para você hoje?** A documentação que o Rafa leu descreve o "Acesso via API" dentro do Passport. A documentação de outro app pessoal (Actual Budget) descreve um caminho pelo Dashboard, com período de teste, e avisa que só dá para ligar conta nova enquanto o teste está ativo. Não sabemos qual vale. É a dúvida 11, e só a sua tela responde.
4. **Você usa cartão de crédito no dia a dia? Vai ligar todos os cartões e contas?** Com as duas pontas ligadas, transferência e pagamento de fatura se resolvem sozinhos; sem isso, viram pergunta na fila.
5. **A partir de que dia o Real deve buscar lançamentos?** Recomendo o dia 1º do mês em que você ligar.
6. **Começar em "só observar"** (você confere 5 datas e aprova o primeiro lote, uma vez) **ou ligar direto?** Recomendo observar: são minutos e evitam gasto na semana errada.
7. **Etapa B: o Real pode mostrar o seu saldo sem guardá-lo?** É o que o saldo previsto precisa. E pode ler 60 a 90 dias para trás, sem guardar as transações, para achar assinaturas mais cedo?
8. **Etapa C: existe uma conta ou aplicação só da reserva?** Sem isso, meta com saldo real mostra número enganoso.
9. **Dívida com juros:** a fonte não entrega. Quer um plano de quitação digitado (valor, juros, parcelas), como YNAB e PocketGuard anunciam, ou a fixa de hoje basta?
10. **Conselheiro com humor e alimentação (etapa D):** é dado de saúde. Antes de começar, vale ouvir o encarregado de privacidade ou orientação jurídica; a equipe não dá parecer sobre isso.

### Dúvidas que só a conta real responde

As 10 do OPEN-FINANCE.md, seção 9 (a principal: data à meia-noite UTC, que pode pôr o gasto na semana errada), mais:

11. Qual é o caminho de acesso pessoal em vigor (pergunta 3) e se ele depende de período de teste.

---

## 8. O que foi e o que não foi verificado neste plano

- **Verificado por mim:** li inteiros o OPEN-FINANCE.md e o MERCADO.md; do PENDENCIAS.md, o fecho da rodada 4, as ordens abertas e as "Diretrizes do dono"; do INTEGRACAO.md, só as linhas achadas por busca; **não li o README.md nem o DESIGN.md** (usei o que Theus e Duda relataram deles); conferi no código cada arquivo e linha citados nas ordens (`grep -n` em `web/src/`); rodei `npm test`.
- **Pesquisa de mercado:** 13 páginas abertas em 22/12/2026, listadas no MERCADO.md com o trecho citado. São páginas de divulgação e de ajuda, lidas por ferramenta; ninguém usou os apps.
- **Não verificado:** nada contra a Pluggy nem contra o Supabase; os números das sondas da Bia (R$ 1.580,65 e R$ 8.580,65) eu não rodei de novo, só refiz à mão os exemplos de D4 e D6; nenhuma tela; o número de lançamentos que pedem ação.
- **Suposição minha, não fato:** que nenhum app do mercado decide por regra ensinada e manda só a dúvida para a fila (não achei anunciado, o que não prova que não exista).
- Não escrevi no PENDENCIAS.md. Não abri processo. Nenhum push.
