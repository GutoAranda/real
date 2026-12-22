# R5-03: a conta dos dois exemplos, refeita à mão

Regra nova: a parcela da meta no mês é decidida com o que havia guardado **no começo do mês** e não muda dentro dele.
Livre do mês = renda − fixas − parcelas das metas. Valor da semana = soma, dia a dia, de (livre do mês ÷ dias do mês).
Saída do programa (antes e depois da correção): `R5-03-conta.txt`, gerada por `R5-03-conta.mjs`. Teste: `web/src/rodada5.test.js`.

## Exemplo 1 (o da ordem): meta com prazo

Entrada: renda 3.000,00; sem fixas; meta de 1.000,00 até fev/27, nada guardado; hoje 22/12/2026; guarda 333,34.

| Passo | Conta à mão | Esperado | Obtido antes da correção | Obtido depois |
| --- | --- | --- | --- | --- |
| Parcela de dezembro | 1.000,00 ÷ 3 meses (dez, jan, fev) = 333,333…, para cima no centavo | 333,34 | 333,34 | 333,34 |
| Livre de dezembro | 3.000,00 − 333,34 | 2.666,66 | 2.666,66 | 2.666,66 |
| Semana 21 a 27/12 | 2.666,66 ÷ 31 × 7 = 602,149… | 602,15 | 602,15 | 602,15 |
| Parcela depois de guardar 333,34 | a mesma: o começo do mês não mudou | 333,34 | **222,22** (666,66 ÷ 3) | 333,34 |
| Livre depois de guardar | 3.000,00 − 333,34 | 2.666,66 | **2.777,78** | 2.666,66 |
| Semana depois de guardar | 2.666,66 ÷ 31 × 7 | 602,15 | **627,24** | 602,15 |
| Folha Guardar, segunda vez no mês | 333,34 − 333,34 já guardados | vazia | 222,22 | vazia |
| Semana 28/12 a 03/01 | 4 × 2.666,66 ÷ 31 + 3 × 2.666,67 ÷ 31 = 344,0852 + 258,0648 | 602,15 | não medi | 602,15, com ou sem o depósito |
| Janeiro e fevereiro | faltam 666,66 em 2 meses = 333,33 cada; 333,34 + 333,33 + 333,33 | 1.000,00 | — | 1.000,00 |

## Exemplo 2 (outros números): meta com valor fixo por mês

Entrada: renda 4.250,00; uma fixa de 1.200,00; meta de 5.000,00 com 4.400,00 guardados, 450,00 por mês; hoje 10/03/2027; guarda 450,00.

| Passo | Conta à mão | Esperado | Obtido antes da correção | Obtido depois |
| --- | --- | --- | --- | --- |
| Parcela de março | o menor entre 450,00 e o que falta (600,00) | 450,00 | 450,00 | 450,00 |
| Livre de março | 4.250,00 − 1.200,00 − 450,00 | 2.600,00 | 2.600,00 | 2.600,00 |
| Semana 08 a 14/03 | 2.600,00 ÷ 31 × 7 = 587,096… | 587,10 | 587,10 | 587,10 |
| Parcela depois de guardar 450,00 | a mesma | 450,00 | **150,00** (só faltam 150) | 450,00 |
| Livre depois de guardar | 4.250,00 − 1.200,00 − 450,00 | 2.600,00 | **2.900,00** | 2.600,00 |
| Semana depois de guardar | 2.600,00 ÷ 31 × 7 | 587,10 | **654,84** | 587,10 |
| Folha Guardar, segunda vez no mês | 450,00 − 450,00 já guardados | vazia | 150,00 | vazia |
| Abril | faltam 150,00: parcela 150,00, livre 4.250 − 1.200 − 150 | 2.900,00 | — | 2.900,00 |

Na meta de valor fixo o erro antigo só aparecia quando faltava menos de duas parcelas; na meta com prazo, em todo depósito.

## Casos de borda no teste

Guardar a parcela inteira, a metade, a mais (parcela + 123,45 e 1.000.000,00), 0,01, retirar 0,01, 50,00 e tudo; dois
movimentos no mês; sobra de semana mandada para a meta e reaberta; meta já cumprida com retirada; prazo vencido; meta de
5 centavos; meta pausada; mês passado, mês seguinte e virada de ano; histórico com lixo (nulo, número, texto, data
impossível, HTML na data, valor em texto, NaN, infinito): a linha é ignorada.

## O que a regra nova muda além do pedido (para a revisão saber)

- Mês futuro (semana que atravessa a virada): a conta supõe a parcela de cada mês guardada inteira. Quando o mês vira,
  vale o guardado de verdade; quem guardou a mais vê a parcela cair só na virada.
- Mês passado: usa o guardado do começo daquele mês, pelo histórico (últimos 60 movimentos da meta).
- Sobra de semana mandada para a meta não conta como "parcela do mês guardada" (nem na folha, nem na previsão).
- Meta cumprida no meio do mês continua reservando a parcela até o mês virar (o dinheiro saiu mesmo).
