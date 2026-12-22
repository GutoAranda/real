# Bia (QA), ordem OF-R2: veredito das correções OF-C01 a OF-C13 e a tabela da seção 6 refeita à mão

**Nenhuma das 13 correções foi reprovada e nenhuma mostra número de dinheiro errado na tela; refiz 25 de 25 linhas da tabela e as contas batem todas. A etapa continua não aprovada para ligar o banco de verdade:** a anomalia D4 segue aberta (semana já passada cai de R$ 406,45 para R$ 392,90 sozinha; é a ordem OF-R4) e achei um caso em que o Real aprende o nome de uma pessoa como regra e passa a lançar sozinho os pagamentos seguintes a ela (OF-R2-04), que só existe com a função de servidor de verdade.

- **Decisão que preciso (Claudia):** OF-R2-04, quem corrige e quando. Recomendo: antes de ligar o banco, com o Léo, porque é nome de pessoa guardado. Para OF-R2-01, 02 e 03 a pergunta é uma só: acerta-se o texto da tabela ou o código? Recomendo o texto em 01 (o código é mais cuidadoso que a tabela) e o código em 02 e 03 (o código entra sozinho onde a tabela promete fila).
- **Saiu diferente da ordem:** além de `reproduzir.cjs`, escrevi dois roteiros (um refaz a tabela, o outro segue cada correção até Livre, gasto do mês e Fixas em sequência de ações). Não alterei código de produção.
- **Não verifiquei:** Pluggy, Supabase e sessão de verdade; os três tamanhos e os dois temas (rodei tudo em 390 px, claro; a tela é do Theus na OF-R3); duas abas e sessão encerrada por fora (a demonstração não guarda nada); leitor de tela e celular de verdade; o mérito de segurança da OF-C05 e da OF-C07 (é do Léo, OF-R1; não combinei com ele, não tive como); o cosmético 4 da OF-C13 (recusado dito com data e valor) e a OF-C04b na tela (só no `npm test`); os parágrafos "Pendente, mudança e sumiço" da seção 6 à mão (só o sumiço do agendamento). Aranda e Manga não têm fluxo de banco: não se aplica.
- **Aviso de ambiente:** enquanto eu trabalhava, alguém alterava `web/src` sem commit na mesma pasta (6 arquivos). Tudo o que está aqui foi rodado sobre o código commitado em `c53b9e5` (igual a `071a81e` no código: o commit do meio só mexe no `DESIGN.md`): o build foi feito com a pasta limpa e os roteiros de conta rodaram numa cópia exportada do commit.
- **Além do pedido:** `refazer-secao6.mjs` sai com 0 quando a tabela e o código disserem a mesma coisa; hoje sai com 2 e aponta as 4 divergências. Serve de "pronto quando" para quem corrigir.

## Comandos e saídas

| Comando | Saída |
|---|---|
| `npm test` (cópia do commit `c53b9e5`) | `# tests 222  # pass 221  # fail 0  # todo 1` |
| `node entregas/open-finance/qa/reproduzir.cjs 4991` | `reproduzir: 0 de 8 casos com defeito; código conferido: c53b9e5`; console sem erro. Gravado em `reproduzir-c53b9e5.txt` |
| `node entregas/open-finance/qa/refazer-secao6.mjs` | `refiz 25 de 25 linhas da tabela, mais o exemplo do D6 e a anomalia D4; 117 conferências` e `contas que não bateram com a minha: 0; trechos em que a tabela diz uma coisa e o código faz outra: OF-R2-03, OF-R2-02, OF-R2-01, OF-R2-04`. Gravado em `refazer-secao6-c53b9e5.txt` |
| `node entregas/open-finance/qa/conferir-r2.cjs 4991` | `conferir-r2: 1 conferências com defeito` (21 passam; a que falha é o OF-R2-06); console sem erro nem aviso. Gravado em `conferir-r2-c53b9e5.txt` |
| `node scripts/medir-of.mjs` | janeiro 50 recebidos, 31 sozinhos (62%), 19 na fila (38%), 21 respostas; fevereiro 53, 43 (81%), 10 (19%), 10: igual à tabela da seção 6 |
| `node entregas/open-finance/backend/correcoes/desempenho.mjs` | 2.500 iguais: receber 50 ms, resposta 21 ms; os 5 resumos iguais aos gravados em `desempenho.txt` |

Capturas: abri 2 de 2 que tirei (390 px, claro: só observando, e depois de apagar e buscar), só para conferir o número com a conta. Não são para aprovação.

## Veredito por id

| Id | Veredito | O que vi (conta à mão e tela) |
|---|---|---|
| OF-C01 | aprovada | Depois de "Buscar agora": A conferir R$ 146,30 = 89,90 + 56,40 (antes 386,30); Livre − R$ 90,18. Com os meus números (Luz de 200,00 cobrada a 260,00): 745,16 − 60,00 = 685,16. "Qual das fixas?" não pesa (1.083,87 antes e depois) |
| OF-C02 | aprovada (decisão 3 da Claudia) | Sem banco R$ 80,43; só observando R$ 80,43 e "R$ 8,90 do banco esperando você aprovar, fora da conta"; gasto do mês R$ 805,10 nos dois. Aprovando sem responder: R$ 70,42 e R$ 1.034,20 (805,10 + padaria 44,90 + posto 150,00 + farmácia 34,20) |
| OF-C03 | aprovada | Arquivo com 5 linhas: "Lançar 1 item · R$ 12,00", gasto do mês 1.608,35 → 1.620,35. A linha que está na fila vem desmarcada, com o motivo |
| OF-C04 | aprovada | Pelo arquivo e pelo "+ Lançar": a pergunta vira "É o mesmo que você lançou em 8 dez?" e o gasto fica em R$ 1.928,35. Apagando o lançamento à mão antes de responder, volta a R$ 1.608,35 e à pergunta do grupo; respondida, entra uma vez. OF-C04b: só no `npm test` |
| OF-C05 | texto conferido; mérito com o Léo | "Bancos" e "O que o Real sabe do banco" dizem que a Pluggy é empresa de fora e guarda saldo e dados da conta, que apagar aqui não apaga lá e que o nome do Pix fica guardado |
| OF-C06 | aprovada | 2.500 lançamentos: 50 ms para receber e 21 ms por resposta (eram 8 a 17 s); mesmos resumos do resultado gravado |
| OF-C07 | sem veredito meu (função de servidor: Léo, OF-R1) | Os testes passam. Refiz só a conta do prazo: gerada em 02/12/2026, vence em 31/05/2027 (180 dias); gerada em 01/07/2026, vence em 24/11/2027 |
| OF-C08 | aprovada (decisão 4 da Claudia) | "Anotado: Transporte. 4 esperam a sua aprovação; nada entrou ainda."; Desfazer volta à pergunta 1 de 9; com 3 respostas e nada aprovado, R$ 80,43 e R$ 805,10. Aprovado: R$ 70,42, gasto do mês R$ 1.608,35 (1.034,20 + 70,30 + 376,95 + 126,90) e semana passada − R$ 160,48 |
| OF-C09 | aprovada | Aluguel e Música (pagos à mão antes) seguem pagos depois do Desfazer. Academia (paga só pelo banco) volta a não paga: Pago 2.156,90 → 2.032,00, falta 240,00 → 360,00, Livre 70,42 → 71,53 |
| OF-C10 | aprovada | "O banco não foi lido: a autorização venceu. Renove a conexão no Meu Pluggy..." |
| OF-C11 | aprovada | Editar o grupo mantém "do banco", "pendente" e o cartão em 30. Padaria de 8,90 apagada à mão: 70,42 → 79,32; depois de "Buscar agora" não volta: − R$ 81,28 (79,32 − 14,30 − 89,90 − 56,40) |
| OF-C12 | aprovada com ressalva | O toque duplo não responde mais a pergunta seguinte. Em "Deixar para depois" ainda pula duas (OF-R2-06) |
| OF-C13 | aprovada com ressalva | Cartão e placar: 30 e 30 (18 lançamentos + 12 anotados), perguntou 5; o contador vai de 1 de 5 para 2 de 5. O placar conta diferente conforme o caminho (OF-R2-05). Recusado com data e valor: só no `npm test` |

Para a OF-R4, visto de novo na tela: com a semana passada fechada levando R$ 160,48, responder a fixa de R$ 296,40 muda "Valor da semana" de R$ 598 para R$ 572 e a semana fechada passa a dizer R$ 173,22. E um efeito da mesma causa: enquanto a fixa espera na fila pesa R$ 56,40 na semana (Livre − R$ 90,18); respondida, o Livre sobe para − R$ 46,52, porque os 56,40 passam a ser repartidos pelo mês (12,74 nesta semana).

## Achados

| Id | Gravidade | O que acontece | Deveria | Pronto quando | Onde mais | Dono sugerido |
|---|---|---|---|---|---|---|
| OF-R2-04 | atrapalha (e é dado pessoal: Léo) | A função de servidor mascara o documento antes de mandar (`supabase/functions/pluggy/nucleo.js`, linha 106). O app recebe "FULANO DE TAL \*\*\*.\*\*\*.\*\*\*-\*\*", não vê CPF nenhum e trata como loja: fila de grupo, a resposta grava a regra "fulano de tal" e o pagamento seguinte, de R$ 250,00, entra sozinho. Loja já ensinada com documento na descrição também entra sozinha | Linha 14 da tabela: fila (pessoa) sempre, e nome de pessoa nunca vira regra | `refazer-secao6.mjs` sem OF-R2-04 na saída | Só no caminho do banco. No arquivo o CPF chega à vista e a regra funciona. Descrição com a palavra PIX, TED etc. já vai para pessoa. Não reproduzível na demonstração (o banco de exemplo não tem esse caso) | Rafa, com o Léo antes |
| OF-R2-03 | atrapalha | Compra de R$ 199,90 no cartão e crédito de estorno de R$ 199,90 na conta corrente: o Real desfaz a compra sozinho (Livre 545,26 → 745,16). O lançamento não guarda de que conta veio, então a regra "na mesma conta" não tem como ser conferida | Linha 5 da tabela: "na mesma conta"; em outra conta, fila | idem, sem OF-R2-03 | Tem Desfazer e aparece em "Do banco" | Claudia decide (guardar a conta ou mudar a tabela); Rafa |
| OF-R2-02 | cosmético (texto) | Débito da fatura 5 dias antes do crédito no cartão: sai como "não é gasto" sozinho. O código aceita até 5 dias | Linha 6 da tabela: "até 3 dias" | idem, sem OF-R2-02 | | Rafa |
| OF-R2-01 | cosmético (texto) | Salário de R$ 5.001,50 (ou 5.200,00) com renda cadastrada de R$ 5.000,00: vai para a fila ("R$ 1,50 acima"). O código só confirma sozinho com o valor igual no centavo | Linha 10 da tabela: "até 5% ou R$ 2" confirma a renda. O código é o lado mais cuidadoso: recomendo acertar a tabela (linhas 10 e 10b) | idem, sem OF-R2-01 | | Rafa |
| OF-R2-05 | cosmético | Os mesmos 4 lançamentos iguais, uma resposta: com a automação ligada o placar diz "0 sozinho, perguntou 4"; por "só observar" e aprovar, "3 sozinho, perguntou 1". Na demonstração: "resolveu 26 sozinho e perguntou 9" onde o outro caminho daria 20 e 15 | Uma contagem só (é o que a OF-C13 pediu) | Os dois caminhos dão o mesmo placar, com teste | `aprovar` e `aplicar`, em `web/src/of.js` | Rafa |
| OF-R2-06 | cosmético | Toque duplo em "Deixar para depois": Pergunta 1 de 5 → 3 de 5. Nada é respondido nem lançado; a pergunta pulada volta depois | Avança uma | `conferir-r2.cjs` sai com 0 | `ofpula` não arma a guarda (`web/src/app.js`, linha 1316) | Duda |

Suspeita que virou pergunta com dono (não montei o caso até o fim): entrada com a palavra "reembolso" ou "estorno" vinda de uma **pessoa** é tratada como estorno antes de ser tratada como pessoa, e pode desfazer sozinha uma compra de mesmo valor dos últimos 60 dias. Pergunta para a Claudia: é o que se quer?

## A tabela refeita (resumo; a conta de cada número está no roteiro e na saída gravada)

Cenário meu, diferente do dos testes: renda 5.000,00; Aluguel 1.500,00 (dia 5); Luz 200,00 (dia 12). Livre de janeiro/2027: 3.300,00. Semana de 18 a 24/01: 3.300 × 7 / 31 = 745,16.

| Linha | Meu exemplo | Resultado |
|---|---|---|
| 1 | id repetido de R$ 30,00: 715,16 antes e depois | bate |
| 2 | 09/01 com início em 10/01: ignorado, id não guardado | bate |
| 2b | pendente para 25/01: espera; some sem pergunta | bate |
| 2c | R$ 77,30 com sinal trocado: Livre 745,16, 77,30 à parte | bate |
| 3 | R$ 650,00 entre contas: 745,16 antes e depois; 2 dias, cartão ou dois candidatos não casam | bate |
| 4 | almoço e posto de R$ 42,00: pergunta; "é outro" dá gasto de 84,00 e Livre 661,16; mesmo dia casa (703,16) | bate |
| 5 | compra de R$ 199,90 estornada: 545,26 → 745,16; parcial, duas compras, semana fechada e 61 dias vão para a fila | bate, com OF-R2-03 |
| 6 | fatura de R$ 1.234,56 nas duas pontas: nenhum lançamento | bate, com OF-R2-02 |
| 7 | R$ 980,00 com cara de fatura: 745,16 e 980,00 à parte; ensinada, só vale com cartão ligado | bate |
| 8 | rendimento de R$ 12,34 e resgate de R$ 900,00: nada entra | bate |
| 9 | R$ 500,00 "conta minha": Livre 745,16; a resposta vale para os seguintes, sem nome | bate |
| 10 | salário de R$ 5.000,00: 745,16 antes e depois | bate, com OF-R2-01 |
| 10b | veio R$ 5.300,00: "300,00 acima"; atualizar dá livre do mês 3.600,00 e semana 812,90 | bate |
| 10c | entrada nova: não soma (745,16); como extra de R$ 150,00, 895,16 | bate |
| 11 | parcela 3 de 10 de R$ 150,00: marcada; semana 711,29 antes e depois | bate |
| 11b | parcelas desconhecidas de R$ 89,90 e R$ 60,00: Livre 595,26 | bate |
| 12 | Aluguel pago a R$ 1.560,00: livre do mês 3.300,00 → 3.240,00; semana 745,16 → 731,61 | bate |
| 12b | Luz a R$ 260,00: "60,00 acima"; pesa 60,00 (685,16) | bate |
| 12c | duas fixas de R$ 100,00: pergunta, sem pesar (1.083,87) | bate |
| 13 | ida de R$ 300,00 paga a R$ 309,90: 445,16 → 435,26 | bate |
| 13b | R$ 380,00 contra 300,00: pesa 80,00 (365,16); R$ 140,00 não é o plano (305,16); dois planos: 145,16 | bate |
| 14 | Pix de R$ 70,00 a pessoa: fila, pesa (675,16), não ensina | bate, com OF-R2-04 |
| 15 | mercado de R$ 64,20 em 13/01: 680,96 na semana da compra | bate |
| 15b | o mesmo com a semana fechada: fila, nada muda | bate |
| 16 | R$ 84,90 e R$ 30,00 sem regra: 630,26; uma resposta resolve os dois | bate |
| D6 | 700 − 310 − 120 − 84,90 − 30,00 = 155,10; 500,00 à parte | bate |
| D4 | 1.800 × 7 / 31 = 406,45; 1.740 × 7 / 31 = 392,90; com a semana fechada também muda | bate (defeito aberto, OF-R4) |

Processos: abri um `vite preview` na porta 4991 e encerrei. Ficaram no ar, de outras frentes: o da porta 4873 e os que já estavam.
