# F3: cada número do Mês, antes e depois

Antes: `8da743d` (o app publicado antes da rodada). Depois: ordem F3. Cenário inventado de `entregas/calmo/qa/cenario-calmo.json`, quarta, 13/01/2027. Gerado por
`node scripts/conferir-calmo.cjs <porta depois> <porta antes> 8da743d`, que falha se um valor não bater. Regra dos centavos, a mesma da C4: o que sai sobe para o
real inteiro; o que entra, sobra ou resta desce. O valor exato fica em "Mudar o que entra", em "Editar" de cada conta e meta, e em "Ver a conta da semana".

| Valor | Antes | Depois | Onde está agora | Conta à mão |
| --- | --- | --- | --- | --- |
| Quanto entra no mês | "Renda" R$ 6.200,00 | "Entra no mês" R$ 6.200 | primeiro cartão e título "O que entra" | salário de 6.200 |
| Contas | "Fixas" − R$ 1.953,00 | − R$ 1.953 | primeiro cartão | 1.550 + 93 + 186 + 124 |
| Metas | − R$ 372,00 | − R$ 372 | primeiro cartão | 310 + 62 |
| Livre no mês | R$ 3.875,00 | "Fica para as semanas" R$ 3.875 | frase do alto e total do cartão | 6.200 − 1.953 − 372 |
| Média por semana | R$ 875,00 | "Dá uns R$ 875 por semana." | embaixo do total; some se o livre é zero ou negativo | 3.875 / 31 × 7 |
| Gasto até hoje | R$ 254,70 | R$ 348 | "Como o mês está indo" | 294,70 + 92,40 do banco − 40 de entrada extra = 347,10 |
| Do banco sem resposta, dentro do gasto | não era descontado | R$ 93 | linha embaixo do ritmo | 27,50 + 64,90 = 92,40 |
| Entrada extra, já descontada do gasto | não era dita | R$ 40 | linha embaixo do ritmo | 40 |
| Diferença para o previsto até hoje | R$ 1.370,30 a menos | R$ 1.277 a menos, "para o dia 13" | "Como o mês está indo" | 13 × 125 = 1.625; 1.625 − 347,10 = 1.277,90 |
| Quanto resta | R$ 3.620,30 | R$ 3.527 | "Como o mês está indo" | 3.875 − 347,10 = 3.527,90 |
| Barra | gasto sobre o livre (6,6%) | gasto sobre o livre (9%) | "Como o mês está indo"; sem vermelho quando passa | 347,10 / 3.875 |
| Cada renda e o dia | R$ 6.200,00, "Cai dia 5" | R$ 6.200, "cai no dia 5" | "O que entra" | |

O gasto, a diferença e o que resta mudaram na C4 (T2), e não aqui: o banco sem resposta já sai do dinheiro, como na Semana. A F3 não mexeu em nenhuma conta, só no texto.

## Quando o mês não é o comum (passo 15 de `conferir-tela.cjs`, dia 22/12/2026, com 3.100 por mês)

| Situação | A tela diz |
| --- | --- |
| Gastou 3.150,40 | "Até hoje você gastou R$ 3.151. São R$ 951 a mais do que o previsto para o dia 22. Passou R$ 51 do que ficou para as semanas." |
| Gastou 3.100 | "O dinheiro das semanas acabou, sem passar." |
| Contas de 3.300,50 | "As contas passam do que entra em R$ 201 neste mês." e "Falta R$ 201"; sem média, sem barra e sem previsto |
| Contas de 3.100 | "não sobra nada para as semanas" e "Fica para as semanas R$ 0" |
| Só entrou 50 extra | "Até hoje entraram R$ 50 a mais do que saíram." |
| Sem renda | "Diga quanto entra por mês" e o botão "Dizer quanto entra" |

## O que mudou de lugar

| Função | Antes | Depois |
| --- | --- | --- |
| Buscar agora, situação de cada banco, chave a vencer, desde quando buscar | cartão "Bancos", no Mês | tela Bancos: Ajustes → "Ligar o banco", ou Do banco → "conexão e ajustes" |
| O que o Real sabe do banco, com apagar; quem guarda o quê | cartão "Bancos" | tela Bancos |
| Conferir com arquivo, grupos e grupo novo, dia da semana, cópia, planilha | cartões no Mês | Ajustes, um toque abre a linha |
| Grupos lembrados | cartão no Mês | Ajustes → "O que o Real aprendeu" |
| Aparência, Conta, Abrir o Aranda e o Manga, Sair | cartões no Mês | Ajustes, à vista |
