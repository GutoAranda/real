# C1: o que a Semana mostra e "Ver como ajeitar" (Rafa)

Código: `web/src/logic.js` (`weekView`, `weekFix`, `setWeekFix`, `FIX_TO`). Testes: `web/src/calmo.test.js` (14).
Cenário dos exemplos: fevereiro de 2027 (28 dias, começa na segunda), renda 1.200,00, sem contas nem metas.
Livre do mês 1.200,00; cada semana vale 1.200,00 ÷ 28 × 7 = **300,00**.

## Conta à mão

| Caso | Conta | A tela mostra |
| --- | --- | --- |
| D1: gastou 219,50, hoje é terça | 300,00 − 219,50 = 80,50. Faltam 6 dias (ter a dom). 80,50 ÷ 6 = 13,41 | "Sobram R$ 80", "dá uns R$ 13 por dia" (13 × 6 = 78 ≤ 80). Na conta da semana: 80,50 |
| Depois gasta 30,00 na terça | 80,50 − 30,00 = 50,50; ÷ 6 = 8,41. Na quarta: ÷ 5 = 10,10 | "Sobram R$ 50", dica 8 (quarta: 10). Nenhum aviso |
| Sobra 80,99 | para baixo | "Sobram R$ 80" (nunca 81) |
| Sobra 0,99 ou 0,01 | menos de R$ 1 | estado `pouco`: "Sobra menos de R$ 1", sem dica |
| Sobra 1,00, terça | 1,00 ÷ 6 = 0,16 | "Sobra R$ 1", sem dica |
| Sobra 5,99 / 6,00, terça | 0,99 / 1,00 por dia | sem dica / dica 1 |
| Sobra 80,50, domingo (último dia) | 1 dia | "Sobram R$ 80", sem dica (`lastDay`) |
| Sobra 80,50, sábado | 80,50 ÷ 2 = 40,25 | dica 40 |
| Renda 493.827,12 | ÷ 28 × 7 = 123.456,78; ÷ 6 = 20.576,13 | "Sobram R$ 123.456", dica 20.576 |
| D2: gastou 320,40 | 300,00 − 320,40 = −20,40 | "Passou R$ 21" (para cima); 20,00 mostra 20; 20,01 mostra 21 |
| D2, "Tirar da semana que vem" | 300,00 − 20,40 = 279,60 | a semana que vem, de R$ 300,00, começa com R$ 279,60 |
| D2, "Deixar assim" | semana que vem 300,00 | o mês termina 20,40 abaixo do planejado |
| Banco: sobra 80,50 e 100,00 a conferir | 80,50 − 100,00 = −19,50 | "Passou R$ 20"; tirar: 300,00 − 19,50 = 280,50 |
| Duas semanas seguidas com "tirar": 320,40 e 290,00 | 2ª: 279,60 − 290,00 = −10,40; 3ª: 300,00 − 10,40 = 289,60 | 3ª semana começa com 289,60 |

## A suposição da D2, conferida

Teste "C1 D2 (suposição da ordem, confirmada)": nas três semanas seguintes a pessoa gasta exatamente o livre que a
tela mostra. Resultado no fim de fevereiro (`monthPace(...).left`, o livre do mês menos o gasto):

- "Deixar assim": **−20,40** (gasto do mês 1.220,40 contra 1.200,00 de livre).
- "Tirar da semana que vem": **0,00** (gasto do mês 1.200,00).

Então a conta da suposição está certa (20,40 de diferença). O texto é que precisa de cuidado: nesse exemplo não havia
nada "que ia sobrar" no fim do mês; o mês fecha 20,40 **abaixo do planejado**, ou seja, o dinheiro sai do que estava
separado para contas e metas (ou do saldo da conta). Sugestão de frase: "As próximas semanas não mudam. O mês fecha
R$ 20,40 abaixo do planejado."

## Formato para a tela (Duda)

```js
import { weekView, weekFix, setWeekFix } from './logic.js';
const L = ofOn() ? filaNaSemana(...) : null;              // como hoje
const v = weekView(ctx(), S.week, today(), { conferir: L?.conferir || 0 });
```

`weekView` devolve:

| Campo | O que é | Uso na tela |
| --- | --- | --- |
| `state` | `'sobra'`, `'pouco'`, `'zero'`, `'passou'` | escolhe a frase; não escolhe cor de alerta |
| `big` | reais inteiros (sobra para baixo; furo para cima) | "Sobram R$ {big} até {dia}" / "Passou R$ {big} nesta semana" |
| `endDow` | dia da semana em que acaba (0 = domingo) | "até domingo" (muda se a semana começa em outro dia) |
| `when` | `'cur'`, `'past'`, `'future'` | "Sobraram", "Semana ainda não começou" |
| `tip` | reais inteiros ou `null` | "dá uns R$ {tip} por dia"; `null` = não mostra nada |
| `lastDay` | hoje é o último dia | "Hoje é o último dia" no lugar da dica |
| `free`, `over` | valores exatos, com centavos | só dentro de "Ver a conta da semana" |
| `fix` | `null` ou `{ to, chosen }` | na semana estourada: qual saída vale e se foi a pessoa que escolheu |
| `dues` | contas que vencem na semana (igual `weekDues`) | o aviso continua, também com a semana estourada |
| `detail` | `{ allow, carry, extra, total, spent, reserved, conferir, free, byDay: [{ d, v }] }` | "Ver a conta da semana", com centavos e gasto por dia |
| `closed`, `start`, `end`, `daysLeft` | como em `weekInfo` | |

`weekFix(ctx, k, today, { conferir })` devolve `null` (não passou) ou:

```js
{ start, end, over: 20.4, big: 21, chosen: null, to: 'zero', suggested: 'next', open: true,
  next: { start: '2027-02-08', end: '2027-02-14' },
  options: [ { to: 'next', week: { before: 300, after: 279.6 }, month: 0 },
             { to: 'zero', week: { before: 300, after: 300 },   month: -20.4 } ] }
```

Gravar a escolha: `const r = setWeekFix(ctx(), S.week, to, today(), { conferir }); if (r) { cfg.over = r.over; save('cfg'); }`.
No fechamento de segunda: `closeWeek(ctx, k, { to: weekFix(ctx, k, today).to, today })`.

## Dado novo

`cfg.over = { 'AAAA-MM-DD' (início da semana): 'next' | 'zero' | null }`. Sem migração: quem não tem o campo segue
igual. `backup.js` confere o campo (data válida; valor `next`, `zero` ou `null`); o que estiver fora sai e o resto do
documento segue. Recusados no teste: texto solto, número, lista, `goal`, HTML, objeto, data impossível (30/02),
chave que não é data, `constructor`. Na sincronização é um mapa como `closes`: união das chaves, vale o lado mais novo.
