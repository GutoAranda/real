// OF-04, decisão D4 do PLANO-OPEN-FINANCE.md: a fixa guarda o valor pago e o mês conta o valor pago naquele mês.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payFixed, unpayFixed, fixedIn, paidValue, paidOver, monthPlan, weekAllow, weekDays, weekDues, r2 } from './logic.js';
import { matchFixed } from './extrato.js';
import { conferirDoc } from './backup.js';

const fixa = (extra = {}) => ({ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200, day: 5, first: '', paid: {}, ...extra });
const ctx = (fixed) => ({ cfg: { income: [{ id: 'i1', name: 'Salário', v: 3000, day: 5 }] }, fixed, goals: [] });

test('OF-04 D4: fixa de 1.200 paga a 1.260 → livre do mês cai 60,00; os outros meses não mudam', () => {
  const antes = [fixa()];
  assert.equal(monthPlan(ctx(antes), '2027-01').free, 1800);
  const depois = payFixed(antes, [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1260 }]);
  assert.equal(monthPlan(ctx(depois), '2027-01').free, 1740);
  assert.equal(monthPlan(ctx(depois), '2027-02').free, 1800); assert.equal(monthPlan(ctx(depois), '2026-12').free, 1800);
  assert.equal(depois[0].v, 1200, 'o valor normal da fixa não muda');
  assert.equal(paidOver(depois[0], '2027-01'), 60); assert.equal(paidOver(depois[0], '2027-02'), 0);
  assert.equal(antes[0].pv, undefined, 'payFixed não altera o que recebe');
  // Paga a menos também vale: 1.180,50 → livre sobe 19,50.
  const menos = payFixed(antes, [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1180.5 }]);
  assert.equal(monthPlan(ctx(menos), '2027-01').free, 1819.5); assert.equal(paidOver(menos[0], '2027-01'), -19.5);
});

test('OF-04 D4 invariante: a soma das quatro semanas de um mês inteiro acompanha o livre do mês (cada semana arredonda no centavo: até 2 centavos no total)', () => {
  // Fevereiro de 2027 começa numa segunda e tem 28 dias: quatro semanas inteiras dentro do mês.
  const semanas = ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22'];
  const soma = (fixed) => r2(semanas.reduce((a, k) => a + weekAllow(ctx(fixed), weekDays(k, 1), '2027-02'), 0));
  for (const pago of [1260, 1200.01, 1199.99, 1333.33, 0.01]) {
    const antes = [fixa()], depois = payFixed(antes, [{ id: 'f1', ym: '2027-02', d: '2027-02-05', v: pago }]);
    assert.equal(soma(antes), 1800);
    assert.ok(Math.abs(soma(depois) - r2(3000 - pago)) <= 0.02 + 1e-9, `pago ${pago}: semanas ${soma(depois)}, mês ${r2(3000 - pago)}`);
    if (Math.round(pago * 100) % 4 === 0) assert.equal(soma(depois), r2(3000 - pago), `pago ${pago}: divisão exata, soma exata`);
  }
});

test('OF-04 D4 dado antigo: fixa paga só com a data continua valendo o valor normal', () => {
  const antiga = [fixa({ paid: { '2027-01': '2027-01-05' } })];
  assert.equal(fixedIn(antiga[0], '2027-01'), 1200); assert.equal(paidValue(antiga[0], '2027-01'), null); assert.equal(monthPlan(ctx(antiga), '2027-01').free, 1800);
  assert.equal(conferirDoc('fixed', { items: antiga }).fora.length, 0);
  // Marcar à mão (sem valor) um mês que tinha valor pago: volta ao normal, não fica com o número antigo.
  const comValor = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1260 }]);
  const aMao = payFixed(comValor, [{ id: 'f1', ym: '2027-01', d: '2027-01-06' }]);
  assert.equal(fixedIn(aMao[0], '2027-01'), 1200); assert.equal(aMao[0].pv, undefined);
});

test('OF-04 D4 desmarcar: sem a marca de pago o valor pago não conta; unpayFixed tira os dois', () => {
  const paga = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1260 }]);
  const solta = [{ ...paga[0], paid: {} }]; // a tela apagou só a data
  assert.equal(fixedIn(solta[0], '2027-01'), 1200);
  const desfeita = unpayFixed(paga, [{ id: 'f1', ym: '2027-01' }]);
  assert.deepEqual(desfeita[0], fixa()); assert.equal(paga[0].pv['2027-01'], 1260, 'unpayFixed não altera o que recebe');
  assert.equal(monthPlan(ctx(desfeita), '2027-01').free, 1800);
});

test('OF-04 D4 bordas: parcela não guarda valor pago; pausa e fim continuam mandando; valor estranho é ignorado', () => {
  const parcela = [{ id: 'p1', kind: 'parcela', name: 'Notebook', v: 310, n: 10, first: '2026-10', day: 15, paid: {} }];
  const pp = payFixed(parcela, [{ id: 'p1', ym: '2027-01', d: '2027-01-15', v: 312 }]);
  assert.equal(pp[0].pv, undefined); assert.equal(fixedIn(pp[0], '2027-01'), 310);
  const pausada = payFixed([fixa({ off: true })], [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1260 }]);
  assert.equal(fixedIn(pausada[0], '2027-01'), 0);
  for (const v of ['1260', NaN, Infinity, -5, 0, 1e9, null, {}]) {
    assert.equal(payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v }])[0].pv, undefined, `payFixed ${v}`);
    assert.equal(fixedIn(fixa({ paid: { '2027-01': '2027-01-05' }, pv: { '2027-01': v } }), '2027-01'), v === 0 ? 0 : 1200, `fixedIn ${v}`);
  }
  assert.equal(fixedIn(fixa({ paid: { '2027-01': '2027-01-05' }, pv: { __proto__: null, constructor: 5 } }), 'constructor'), 1200);
  assert.equal(weekDues(payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1260 }]), '2027-01-05', 1)[0].v, 1260, 'a Semana mostra o valor pago');
});

test('OF-04 D4 validador: valor pago fora do formato tira a fixa (como qualquer campo ruim)', () => {
  const ok = conferirDoc('fixed', { items: [fixa({ paid: { '2027-01': '2027-01-05' }, pv: { '2027-01': 1260 } })] });
  assert.equal(ok.erro, ''); assert.equal(ok.fora.length, 0);
  for (const pv of [{ '2027-01': '1260' }, { '2027-13': 10 }, { '2027-01': -1 }, { '2027-01': 1e9 }, { '<b>': 1 }, [], 'x', 7])
    assert.equal(conferirDoc('fixed', { items: [fixa({ pv })] }).fora.length, 1, JSON.stringify(pv));
});

test('OF-04 D4 e o extrato: linha de arquivo que paga a mesma fixa já paga pelo banco é reconhecida, não vira gasto', () => {
  const paga = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-05', v: 1260 }]);
  const hit = matchFixed({ d: '2027-01-05', v: 1260, dir: 'out', desc: 'PAGAMENTO ALUGUEL' }, paga);
  assert.equal(hit?.id, 'f1'); assert.equal(hit.paid, true); assert.equal(hit.v, 1260);
});

// ANOMALIA DE DINHEIRO (achado do back-end, espera decisão da Claudia): o valor pago entra na conta do MÊS, e o valor de
// cada semana sai do livre do mês dividido pelos dias. Então pagar a fixa acima do normal no dia 20 baixa também o valor
// das semanas de 4 a 10 e de 11 a 17, que já passaram e podem estar fechadas. Hoje isso já acontece quando o dono edita
// o valor de uma fixa à mão; a novidade é acontecer sozinho, quando o banco chega.
// Números (renda 3.000,00; fixa 1.200,00 paga a 1.260,00 em 20/01/2027): a semana de 04/01 valia 406,45 e passa a valer
// 392,90 (13,55 a menos por semana cheia do mês). O teste abaixo descreve o que se espera DEPOIS da decisão (semana
// fechada não muda sozinha) e por isso está marcado como pendente: hoje ele falha.
test('OF-04 D4 pendente de decisão: pagar a fixa acima do normal não deveria mudar o valor de semana já fechada', { todo: 'decisão da Claudia: o valor pago muda semanas já fechadas do mesmo mês (406,45 vira 392,90)' }, () => {
  const antes = [fixa()], depois = payFixed(antes, [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260 }]);
  const semana = (fixed) => weekAllow(ctx(fixed), weekDays('2027-01-04', 1), '2027-01');
  assert.equal(semana(antes), 406.45);
  assert.equal(semana(depois), 406.45); // hoje dá 392.90
});
