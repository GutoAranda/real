// OF-04, decisão D4 do PLANO-OPEN-FINANCE.md: a fixa guarda o valor pago e o mês conta o valor pago naquele mês.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payFixed, unpayFixed, fixedIn, paidValue, paidOver, paidFrom, monthPlan, monthPace, weekAllow, weekInfo, weekDays, weekStart, weekDues, dayRate, addDays, mkey, pad, r2, setFixed, removeFixed, setIncome, setGoal, removeGoal, alive, closeWeek, applyMarket, marketEstimate } from './logic.js';
import { decidir, aplicar, responder, desfazer, filaNaSemana } from './of.js';
import { semanaQueMuda } from './of-tela.js';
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

// ORDEM OF-R4 (decisão 1 da Claudia, entregas/open-finance/ceo/anexo.md): VALOR DE SEMANA QUE JÁ PASSOU NÃO MUDA SOZINHO.
// A anomalia (achado do back-end): o valor pago entrava na conta do MÊS e cada semana era o livre do mês repartido pelos
// dias; pagar a fixa acima do normal no dia 20 baixava também as semanas de 4 a 10 e de 11 a 17, já passadas (406,45
// virava 392,90). Agora a fixa guarda o dia em que o pagamento chegou (`pf`) e a diferença cai só do começo da semana
// desse dia até o fim do mês. Este teste era o pendente (`todo`); o corpo é o mesmo de antes da decisão.
test('OF-04 D4 / OF-R4: pagar a fixa acima do normal não muda o valor de semana que já passou', () => {
  const antes = [fixa()], depois = payFixed(antes, [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260 }]);
  const semana = (fixed) => weekAllow(ctx(fixed), weekDays('2027-01-04', 1), '2027-01');
  assert.equal(semana(antes), 406.45);
  assert.equal(semana(depois), 406.45); // antes da regra dava 392.90
});

const sem = (fixed, k, c = ctx(fixed)) => weekAllow({ ...c, fixed }, weekDays(k, c.cfg.ws ?? 1), mkey(k));
const JAN = ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'];

test('OF-R4 exemplo da Claudia: renda 3.000, fixa 1.200 paga a 1.260 em 20/01/2027: 406,45 nas semanas que passaram, 376,45 nas abertas; o mês soma 1.740,00', () => {
  const antes = [fixa()], depois = payFixed(antes, [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260, from: '2027-01-20' }]);
  assert.deepEqual(JAN.map((k) => sem(antes, k)), [406.45, 406.45, 406.45, 406.45]);
  assert.deepEqual(JAN.map((k) => sem(depois, k)), [406.45, 406.45, 376.45, 376.45]);
  assert.equal(depois[0].pf['2027-01'], '2027-01-20'); assert.equal(paidFrom(depois[0], '2027-01', 1), 18);
  assert.equal(monthPlan(ctx(depois), '2027-01').free, 1740, 'o livre do mês continua sendo renda menos o pago');
  // Conta à mão: 17 dias x 1.800/31 + 14 dias x (1.800/31 - 60/14) = 987,0968 + 752,9032 = 1.740,00.
  const dias = Array.from({ length: 31 }, (_, i) => `2027-01-${pad(i + 1)}`);
  assert.equal(r2(dias.reduce((a, d) => a + dayRate(ctx(depois), d, '2027-01'), 0)), 1740);
  assert.equal(r2(dayRate(ctx(depois), '2027-01-17', '2027-01') * 100), 5806.45); assert.equal(r2(dayRate(ctx(depois), '2027-01-18', '2027-01') * 100), 5377.88);
  // A semana que começou em dezembro (28/12 a 03/01) também não muda: 4 x 1.800/31 + 3 x 1.800/31.
  assert.equal(sem(depois, '2026-12-28'), sem(antes, '2026-12-28'));
  // A tela diz de quanto para quanto, só nas semanas que mudaram.
  const info = (k) => weekInfo({ ...ctx(depois), plan: [], entries: [] }, k, '2027-01-20').moved;
  assert.equal(info('2027-01-04'), null); assert.equal(info('2027-01-11'), null);
  assert.deepEqual(info('2027-01-18'), { de: 406.45, para: 376.45, fixas: [{ id: 'f1', name: 'Aluguel', dif: 60 }] });
  assert.deepEqual(info('2027-01-25'), { de: 406.45, para: 376.45, fixas: [{ id: 'f1', name: 'Aluguel', dif: 60 }] });
});

test('OF-R4: vale o dia em que o pagamento CHEGOU, não o dia do pagamento (o banco chega com até um dia de atraso)', () => {
  // Pago no domingo 24/01, chegou na segunda 25/01: a semana de 18 a 24 já passou e fica; os 60,00 caem todos em 25 a 31.
  const depois = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-24', v: 1260, from: '2027-01-25' }]);
  assert.deepEqual(JAN.map((k) => sem(depois, k)), [406.45, 406.45, 406.45, 346.45]);
  // Sem `from` (quem chama não sabe o dia de hoje), vale a semana do próprio pagamento.
  const semFrom = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-24', v: 1260 }]);
  assert.deepEqual(JAN.map((k) => sem(semFrom, k)), [406.45, 406.45, 376.45, 376.45]);
  // Chegou na semana que começou em dezembro (sábado 02/01): todas as semanas de janeiro ainda estão abertas, mês inteiro.
  const cedo = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-02', v: 1260, from: '2027-01-02' }]);
  assert.equal(paidFrom(cedo[0], '2027-01', 1), 1); assert.deepEqual(JAN.map((k) => sem(cedo, k)), [392.9, 392.9, 392.9, 392.9]);
  assert.deepEqual(weekInfo({ ...ctx(cedo), plan: [], entries: [] }, '2027-01-04', '2027-01-04').moved, { de: 406.45, para: 392.9, fixas: [{ id: 'f1', name: 'Aluguel', dif: 60 }] });
  // Chegou depois que o mês acabou (só com a confirmação do dono, ver of.js): cai na última semana do mês.
  const tarde = payFixed([fixa({ day: 30 })], [{ id: 'f1', ym: '2027-01', d: '2027-02-02', v: 1260, from: '2027-02-02' }]);
  assert.equal(paidFrom(tarde[0], '2027-01', 1), 25); assert.deepEqual(JAN.map((k) => sem(tarde, k)), [406.45, 406.45, 406.45, 346.45]);
  assert.equal(sem(tarde, '2027-02-01'), 450, 'fevereiro não leva nada de janeiro: 1.800/28 x 7');
  // Semana que começa no domingo (cfg.ws = 0): a semana aberta em 20/01 começou em 17/01; os 60,00 caem em 15 dias.
  const dom = { ...ctx([]), cfg: { ...ctx([]).cfg, ws: 0 } }, pago = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260, from: '2027-01-20' }]);
  assert.equal(paidFrom(pago[0], '2027-01', 0), 17);
  assert.equal(sem(pago, '2027-01-10', dom), 406.45); assert.equal(sem(pago, '2027-01-17', dom), 378.45); // 406,4516 - 7 x 60/15
});

test('OF-R4: paga abaixo do normal, duas fixas em semanas diferentes e fixa pausada ou fora do prazo', () => {
  // 1.180,50 (19,50 a menos) chegando em 20/01: as abertas sobem 9,75 cada; as que passaram ficam.
  const menos = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1180.5, from: '2027-01-20' }]);
  assert.deepEqual(JAN.map((k) => sem(menos, k)), [406.45, 406.45, 416.2, 416.2]);
  // Aluguel +60,00 chegando em 13/01 (21 dias: 11 a 31) e Luz -7,00 chegando em 27/01 (7 dias: 25 a 31).
  const duas = payFixed([fixa(), fixa({ id: 'f2', name: 'Luz', v: 180, day: 12 })], [{ id: 'f1', ym: '2027-01', d: '2027-01-12', v: 1260, from: '2027-01-13' }, { id: 'f2', ym: '2027-01', d: '2027-01-26', v: 173, from: '2027-01-27' }]);
  // Livre normal 1.620,00: 365,81 por semana. De 11/01: -20,00 por semana. De 25/01: +7,00.
  assert.deepEqual(JAN.map((k) => sem(duas, k)), [365.81, 345.81, 345.81, 352.81]);
  assert.equal(monthPlan(ctx(duas), '2027-01').free, 1567);
  assert.deepEqual(weekInfo({ ...ctx(duas), plan: [], entries: [] }, '2027-01-25', '2027-01-27').moved, { de: 365.81, para: 352.81, fixas: [{ id: 'f1', name: 'Aluguel', dif: 60 }, { id: 'f2', name: 'Luz', dif: -7 }] });
  // Pausada: não pesa nada, e a diferença também não. Fora do prazo (`end`): idem.
  for (const extra of [{ off: true }, { end: '2026-12' }]) {
    const f = payFixed([fixa(extra)], [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260, from: '2027-01-20' }]);
    assert.deepEqual(JAN.map((k) => sem(f, k)), [677.42, 677.42, 677.42, 677.42]); assert.equal(weekInfo({ ...ctx(f), plan: [], entries: [] }, '2027-01-18', '2027-01-20').moved, null);
  }
});

test('OF-R4 invariante: para qualquer dia de chegada e qualquer valor pago, as semanas antes da semana da chegada não mudam, os dias do mês somam o livre do mês e nenhuma semana perde centavo', () => {
  const dias = (ym, n) => Array.from({ length: n }, (_, i) => `${ym}-${pad(i + 1)}`);
  for (const [ym, n] of [['2027-01', 31], ['2027-02', 28], ['2027-04', 30], ['2028-02', 29]]) for (const ws of [0, 1, 6]) for (const pago of [1260, 1200.01, 1199.99, 1333.33, 0.01, 2999.99, 3500]) for (let dia = 1; dia <= n; dia += 3) {
    const c = { ...ctx([]), cfg: { ...ctx([]).cfg, ws } }, chegou = `${ym}-${pad(dia)}`;
    const antes = [fixa()], depois = payFixed(antes, [{ id: 'f1', ym, d: chegou, v: pago, from: chegou }]);
    const aberta = weekStart(chegou, ws);
    // 1. Toda semana que terminou antes da semana da chegada vale o mesmo que valia.
    for (let k = weekStart(`${ym}-01`, ws); k < aberta; k = addDays(k, 7)) assert.equal(sem(depois, k, c), sem(antes, k, c), `${ym} ws ${ws} pago ${pago} chegou ${chegou}: semana de ${k} mudou`);
    // 2. Os dias do mês somam o livre do mês (em centavos, sem perder nada).
    const livre = monthPlan({ ...c, fixed: depois }, ym).free;
    assert.equal(livre, r2(3000 - pago));
    assert.ok(Math.abs(dias(ym, n).reduce((a, d) => a + dayRate({ ...c, fixed: depois }, d, ym), 0) - livre) < 1e-6, `${ym} ${chegou} ${pago}: dias não somam o mês`);
    // 3. O mês repartido em pedaços (os dias antes da semana aberta, e dela até o fim) soma o livre no centavo exato.
    const ate = dias(ym, n).filter((d) => d < aberta), desde = dias(ym, n).filter((d) => d >= aberta);
    const parte = (l) => (l.length ? weekAllow({ ...c, fixed: depois }, l, ym) : 0);
    assert.ok(Math.abs(r2(parte(ate) + parte(desde)) - livre) <= 0.01 + 1e-9, `${ym} ${chegou} ${pago}: ${parte(ate)} + ${parte(desde)} != ${livre}`);
    assert.equal(parte(ate), ate.length ? weekAllow({ ...c, fixed: antes }, ate, ym) : 0);
    // 4. Outros meses não mudam.
    for (const outro of [addDays(`${ym}-01`, -20), addDays(`${ym}-01`, 45)]) if (mkey(weekStart(outro, ws)) !== ym && mkey(addDays(weekStart(outro, ws), 6)) !== ym) assert.equal(sem(depois, weekStart(outro, ws), c), sem(antes, weekStart(outro, ws), c));
  }
});

test('OF-R4 ritmo do mês: o previsto até hoje também não é refeito para trás (monthPace)', () => {
  const c = (fixed) => ({ ...ctx(fixed), entries: [] });
  const antes = [fixa()], depois = payFixed(antes, [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260, from: '2027-01-20' }]);
  // Até 17/01 o previsto é o mesmo com ou sem o pagamento: 17 x 1.800/31 = 987,10 (antes da regra virava 954,19).
  assert.equal(monthPace(c(antes), '2027-01', '2027-01-17').expected, 987.1); assert.equal(monthPace(c(depois), '2027-01', '2027-01-17').expected, 987.1);
  // Até 20/01: 987,0968 + 3 x 53,7788 = 1.148,43. No fim do mês, o livre inteiro.
  assert.equal(monthPace(c(depois), '2027-01', '2027-01-20').expected, 1148.43);
  assert.equal(monthPace(c(depois), '2027-01', '2027-01-31').expected, 1740); assert.equal(monthPace(c(depois), '2027-01', '2027-02-10').expected, 1740);
  assert.equal(monthPace(c(depois), '2027-01', '2026-12-31').expected, 0);
});

test('OF-R4 dado e desfazer: desmarcar e marcar à mão tiram o dia da chegada; dado antigo (sem `pf`) vale o mês inteiro; o validador recusa `pf` torto', () => {
  const paga = payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260, from: '2027-01-21' }]);
  assert.deepEqual(paga[0].pf, { '2027-01': '2027-01-21' });
  assert.deepEqual(unpayFixed(paga, [{ id: 'f1', ym: '2027-01' }])[0], fixa());
  const aMao = payFixed(paga, [{ id: 'f1', ym: '2027-01', d: '2027-01-22' }]);
  assert.equal(aMao[0].pf, undefined); assert.equal(aMao[0].pv, undefined);
  assert.deepEqual(paga[0].pf, { '2027-01': '2027-01-21' }, 'payFixed e unpayFixed não alteram o que recebem');
  // Outro mês pago depois não mexe no `pf` deste.
  const dois = payFixed(paga, [{ id: 'f1', ym: '2027-02', d: '2027-02-05', v: 1210, from: '2027-02-05' }]);
  assert.deepEqual(dois[0].pf, { '2027-01': '2027-01-21', '2027-02': '2027-02-05' });
  // Dado antigo: valor pago sem o dia da chegada. Mês inteiro, como era (392,90 em todas).
  const antiga = [fixa({ paid: { '2027-01': '2027-01-20' }, pv: { '2027-01': 1260 } })];
  assert.equal(paidFrom(antiga[0], '2027-01', 1), 1); assert.deepEqual(JAN.map((k) => sem(antiga, k)), [392.9, 392.9, 392.9, 392.9]);
  // Parcela não guarda valor pago nem dia de chegada.
  const parcela = payFixed([{ id: 'p1', kind: 'parcela', name: 'Notebook', v: 310, n: 10, first: '2026-10', day: 15, paid: {} }], [{ id: 'p1', ym: '2027-01', d: '2027-01-15', v: 312, from: '2027-01-15' }]);
  assert.equal(parcela[0].pf, undefined);
  // Entrada hostil em `pf`: a conta ignora (mês inteiro) e o validador tira a fixa.
  const ok = conferirDoc('fixed', { items: paga });
  assert.equal(ok.erro, ''); assert.equal(ok.fora.length, 0);
  for (const pf of [{ '2027-01': '2027-02-30' }, { '2027-01': 20 }, { '2027-01': '<b>20</b>' }, { '2027-13': '2027-01-20' }, { '<img>': '2027-01-20' }, { '2027-01': null }, [], 'x', 7]) {
    const f = fixa({ paid: { '2027-01': '2027-01-20' }, pv: { '2027-01': 1260 }, pf });
    assert.equal(paidFrom(f, '2027-01', 1), 1, JSON.stringify(pf)); assert.equal(sem([f], '2027-01-04'), 392.9);
    assert.equal(conferirDoc('fixed', { items: [f] }).fora.length, 1, JSON.stringify(pf));
  }
  assert.equal(paidFrom(fixa({ pf: { __proto__: null, constructor: '2027-01-20' } }), 'constructor', 1), 1);
  for (const from of ['2027-02-30', 20, null, {}, '<b>']) assert.equal(payFixed([fixa()], [{ id: 'f1', ym: '2027-01', d: '2027-01-20', v: 1260, from }])[0].pf['2027-01'], '2027-01-20', `from ${JSON.stringify(from)}: vale o dia do pagamento`);
});

test('OF-R4 no caminho do banco: entra sozinho com o dia de hoje; mês sem semana aberta vai para a fila; a resposta do dono muda só a última semana; desfazer devolve', () => {
  const HOJE = '2027-01-20', uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const L = (id, d, v, desc) => ({ of: uuid(id), d, v, dir: 'out', desc, st: 'ok', op: 'BOLETO', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta' });
  const base = () => ({ cfg: { income: [{ id: 'i1', name: 'Salário', v: 3000, day: 5 }], rules: {}, fixAlias: {}, ws: 1, closes: {} }, fixed: [fixa({ day: 20 })], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', obs: false, cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
  const semanas = (e) => JAN.map((k) => sem(e.fixed, k, e));
  // 1. Chega em 20/01 o pagamento de 19/01, R$ 1.230,00 (dentro da tolerância): entra sozinho, e só as semanas abertas mudam.
  const linha = L(1, '2027-01-19', 1230, 'ALUGUEL IMOBILIARIA EXEMPLO');
  const d1 = decidir(base(), [linha], { today: HOJE });
  assert.equal(d1[0].destino, 'fixa'); assert.equal(d1[0].dif, 30);
  const e1 = aplicar(base(), d1, { today: HOJE, agora: 5000 }).estado;
  assert.equal(e1.fixed[0].pf['2027-01'], HOJE); assert.deepEqual(semanas(e1), [406.45, 406.45, 391.45, 391.45]);
  // 2. O mesmo pagamento chegando em 01/02 (segunda): janeiro não tem mais semana aberta. Fila, e nada muda sozinho.
  const d2 = decidir(base(), [linha], { today: '2027-02-01' });
  assert.equal(d2[0].destino, 'fila'); assert.equal(d2[0].m, 'fixa_fechada'); assert.deepEqual(d2[0].sug, { id: 'f1', ym: '2027-01', dif: 30 });
  const e2 = aplicar(base(), d2, { today: '2027-02-01', agora: 5000 }).estado;
  assert.equal(e2.fixed[0].paid['2027-01'], undefined); assert.deepEqual(semanas(e2), [406.45, 406.45, 406.45, 406.45]);
  assert.equal(conferirDoc('of', e2.of).erro, ''); assert.equal(conferirDoc('of', e2.of).fora.length, 0);
  assert.deepEqual(filaNaSemana(e2.of, '2027-01-18', '2027-01-24', [], e2.fixed), { conferir: 0, fora: 0, aprovar: 0, n: 1 }, 'enquanto espera, não pesa no livre de semana nenhuma');
  // Em 31/01 (domingo) a semana de 25 a 31 ainda está aberta: entra sozinho, e só ela muda.
  assert.equal(decidir(base(), [linha], { today: '2027-01-31' })[0].destino, 'fixa');
  assert.deepEqual(semanas(aplicar(base(), decidir(base(), [linha], { today: '2027-01-31' }), { today: '2027-01-31', agora: 5000 }).estado), [406.45, 406.45, 406.45, 376.45]);
  // Com o valor normal (sem diferença) não há o que proteger: entra sozinho mesmo com o mês passado.
  assert.equal(decidir(base(), [L(2, '2027-01-19', 1200, 'ALUGUEL IMOBILIARIA EXEMPLO')], { today: '2027-02-01' })[0].destino, 'fixa');
  // 3. O dono responde "é, marcar como paga": a diferença cai na semana do pagamento em diante (18 a 31), com ele avisado do efeito.
  const antes = semanaQueMuda({ cfg: e2.cfg, fixed: e2.fixed, goals: [] }, { id: 'f1', ym: '2027-01', v: 1230, d: '2027-01-19' }, '2027-02-01');
  assert.deepEqual(antes, { k: '2027-01-18', de: 406.45, para: 391.45 });
  const r3 = responder(e2, e2.of.fila[0].id, { tipo: 'fixa', id: 'f1', ym: '2027-01' }, { today: '2027-02-01', agora: 6000 });
  assert.equal(r3.estado.fixed[0].pf['2027-01'], '2027-01-19'); assert.deepEqual(semanas(r3.estado), [406.45, 406.45, 391.45, 391.45]);
  assert.equal(sem(r3.estado.fixed, '2027-02-01', r3.estado), 450, 'a semana de hoje, em fevereiro, não muda');
  // 4. Desfazer devolve a fixa a "não paga" e as semanas ao que eram.
  const u = desfazer(r3.estado, e2.of.fila[0].id);
  assert.equal(u.fixed[0].pf, undefined); assert.deepEqual(semanas(u), [406.45, 406.45, 406.45, 406.45]);
  // O banco já tinha pago (chegou em 13/01) e chega outro pagamento da mesma conta: pergunta, em vez de trocar o valor pago (ordem C8).
  const ja = { ...base(), fixed: payFixed([fixa({ day: 20 })], [{ id: 'f1', ym: '2027-01', d: '2027-01-12', v: 1210, from: '2027-01-13' }]), of: { ...base().of, visto: { '00000000-0000-4000-8000-0000000000aa': { d: '2027-01-12', v: 1210, k: 'fx', r: 'f1|2027-01', n: 'ALUGUEL', a: 1 } } } };
  const dj = decidir(ja, [linha], { today: HOJE }), ej = aplicar(ja, dj, { today: HOJE, agora: 5000 }).estado;
  assert.deepEqual([dj[0].destino, dj[0].m], ['fila', 'grupo']); assert.deepEqual(ej.fixed, ja.fixed);
  assert.equal(filaNaSemana(ej.of, '2027-01-18', '2027-01-24', [], ej.fixed).conferir, 1230);
  // Se o dono responde que é ela mesmo, o Desfazer volta ao dia 13.
  const rj = responder(ej, linha.of, { tipo: 'fixa', id: 'f1', ym: '2027-01' }, { today: HOJE, agora: 6000 }).estado;
  assert.equal(rj.of.visto[linha.of].pf0, '2027-01-13'); assert.equal(desfazer(rj, linha.of).fixed[0].pf['2027-01'], '2027-01-13'); assert.equal(conferirDoc('of', rj.of).fora.length, 0);
});

// OF-R4-A1 e A2 (ordem C8): a mesma regra para o que muda À MÃO e para a ida ao mercado. "Valor de semana que já terminou
// não muda sozinho." Os dois testes eram pendentes (`todo`); o de A1 passou a gravar por setFixed, porque só o valor novo,
// sem a data da troca, não diz o que valia antes. Números esperados feitos à mão, com renda 3.000,00 e conta de 1.200,00.
const HJ = '2027-01-20';
const troca = (c, fixed) => ({ ...c, fixed });
const semanas = (c, now = '2027-01') => JAN.map((k) => weekAllow(c, weekDays(k, 1), now));
const usado = () => { const c = ctx([fixa()]); c.cfg.closes = { '2027-01-11': { to: 'next', v: 0, at: '2027-01-18' } }; return c; };

test('OF-R4-A1: trocar à mão o valor da conta não muda semana que já terminou, deste mês nem dos outros; a diferença cai da semana aberta em diante', () => {
  const c = ctx([fixa()]), d = troca(c, setFixed(c, { ...fixa(), v: 1260 }, HJ));
  assert.deepEqual(semanas(d), [406.45, 406.45, 376.45, 376.45]); // 60,00 em 14 dias
  assert.equal(weekAllow(d, weekDays('2026-12-14', 1), '2027-01'), 406.45);
  assert.equal(monthPlan(d, '2026-12').free, 1800); assert.equal(monthPlan(d, '2027-01').free, 1740); assert.equal(monthPlan(d, '2027-02').free, 1740);
  assert.equal(weekAllow(d, weekDays('2027-02-08', 1), '2027-01'), 435, 'fevereiro inteiro no valor novo: 1.740 / 4');
  assert.equal(c.fixed[0].was, undefined, 'não altera o que recebe');
  assert.equal(conferirDoc('fixed', { items: d.fixed }).fora.length, 0);
  // Na mesma semana: errar e corrigir conta como uma troca só; voltar ao que era apaga a história.
  const e = troca(d, setFixed(d, { ...d.fixed[0], v: 1250 }, '2027-01-22')); assert.equal(e.fixed[0].was.length, 1); assert.deepEqual(semanas(e), [406.45, 406.45, 381.45, 381.45]);
  assert.deepEqual(setFixed(e, { ...e.fixed[0], v: 1200 }, '2027-01-24')[0], fixa());
  // Trocar só o nome ou o dia não é troca de valor.
  assert.equal(setFixed(c, { ...fixa(), name: 'Casa', day: 7 }, HJ)[0].was, undefined);
  // Duas trocas em semanas diferentes: +60,00 de 11/01 (21 dias: -20,00 por semana) e +14,00 de 25/01 (7 dias: -14,00).
  const f1 = troca(c, setFixed(c, fixa({ v: 1260 }), '2027-01-13')), f2 = troca(f1, setFixed(f1, fixa({ v: 1274 }), '2027-01-27'));
  assert.deepEqual(semanas(f2), [406.45, 386.45, 386.45, 372.45]);
});

test('OF-R4-A1: renda trocada, renda apagada e primeira renda', () => {
  const c = ctx([fixa()]), r = (l, hoje = HJ) => ({ ...c, cfg: { ...c.cfg, income: setIncome(c, l, hoje) } });
  const mais = r([{ ...c.cfg.income[0], v: 3140 }]); // +140,00 em 14 dias: +70,00 por semana
  assert.deepEqual(semanas(mais), [406.45, 406.45, 476.45, 476.45]); assert.equal(weekAllow(mais, weekDays('2026-12-14', 1), '2027-01'), 406.45);
  const sem1 = r([]); assert.deepEqual(alive(sem1.cfg.income), []); assert.equal(sem1.cfg.income[0].name, 'Renda apagada');
  assert.equal(monthPlan(sem1, '2026-12').income, 3000); assert.equal(monthPlan(sem1, '2027-01').income, 0); assert.deepEqual(semanas(sem1).slice(0, 2), [406.45, 406.45]);
  assert.equal(conferirDoc('cfg', { ...sem1.cfg, groups: [{ id: 'a', name: 'A' }] }).fora.length, 0);
  const vazio = { cfg: { income: [], closes: {} } };
  assert.deepEqual(setIncome(vazio, [{ id: 'i1', name: 'Salário', v: 3000 }], HJ), [{ id: 'i1', name: 'Salário', v: 3000 }], 'primeira configuração: vale para o mês inteiro');
});

test('OF-R4-A1: pausar, apagar e criar conta; o que foi apagado não aparece na semana, não casa com o banco e não guarda o nome', () => {
  const c = usado(), pausa = troca(c, setFixed(c, fixa({ off: true }), HJ)); // +1.200,00 em 14 dias: +600,00 por semana
  assert.deepEqual(semanas(pausa), [406.45, 406.45, 1006.45, 1006.45]); assert.equal(monthPlan(pausa, '2027-01').free, 3000);
  const fora = troca(c, removeFixed(c, 'f1', HJ));
  assert.deepEqual(semanas(fora), semanas(pausa)); assert.deepEqual(alive(fora.fixed), []); assert.ok(!JSON.stringify(fora.fixed).includes('Aluguel'));
  assert.deepEqual(weekDues(fora.fixed, '2027-01-05', 1), []); assert.equal(matchFixed({ d: '2026-12-05', v: 1200, dir: 'out', desc: 'CONTA APAGADA' }, fora.fixed), null);
  assert.equal(conferirDoc('fixed', { items: fora.fixed }).fora.length, 0);
  // Conta nova com o app em uso: 140,00 em 14 dias, -70,00 por semana. Sem semana fechada (primeira configuração): mês inteiro.
  const nova = fixa({ id: 'f2', name: 'Luz', v: 140 }), com = troca(c, setFixed(c, nova, HJ));
  assert.deepEqual(semanas(com), [406.45, 406.45, 336.45, 336.45]);
  assert.equal(removeFixed(com, 'f2', '2027-01-21').length, 1, 'criada e apagada na mesma semana: sai de vez');
  assert.deepEqual(setFixed(ctx([]), nova, HJ), [nova]);
});

test('OF-R4-A1: meta trocada, pausada e apagada também não refaz semana que já terminou', () => {
  const g = { id: 'g1', name: 'Viagem', target: 9000, saved: 0, pm: 310, due: '', off: false, log: [] }, c = { ...usado(), goals: [g] };
  assert.deepEqual(semanas(c), [336.45, 336.45, 336.45, 336.45]); // (1.800 - 310) x 7 / 31
  for (const [goals, ultima] of [[setGoal(c, { ...g, pm: 450 }, HJ), 266.45], [setGoal(c, { ...g, off: true }, HJ), 491.45], [removeGoal(c, 'g1', HJ), 491.45]]) {
    const d = { ...c, goals }; assert.deepEqual(semanas(d), [336.45, 336.45, ultima, ultima]); assert.equal(weekAllow(d, weekDays('2026-12-14', 1), '2027-01'), 336.45);
    assert.equal(conferirDoc('goals', { items: goals }).fora.length, 0);
  }
});

test('OF-R4-A1 invariante: qualquer mistura de trocas e pagamentos: semana que terminou não muda e os dias do mês somam o livre do mês', () => {
  let s = 7; const ale = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (let caso = 0; caso < 300; caso++) {
    const ws = [0, 1, 6][ale(3)]; let c = { cfg: { ws, income: [{ id: 'i1', name: 'R', v: 3000 }], closes: { '2026-12-07': { to: 'zero' } } }, fixed: [fixa(), fixa({ id: 'f2', name: 'Luz', v: 180 })], goals: [{ id: 'g1', name: 'M', target: 50000, saved: 0, pm: 200, log: [] }] };
    let dia = addDays('2026-12-10', ale(8));
    for (let i = 0; i < 6; i++) {
      dia = addDays(dia, ale(13)); const ym = mkey(dia), aberta = weekStart(dia, ws), id = ale(2) ? 'f1' : 'f2', f = c.fixed.find((x) => x.id === id), v = 1 + ale(200000) / 100;
      const passadas = Array.from({ length: 9 }, (_, n) => addDays(aberta, -7 * (n + 1))), antes = passadas.map((k) => weekAllow(c, weekDays(k, ws), ym));
      const q = ale(7);
      if (q === 0 && f && !f.x) c = { ...c, fixed: setFixed(c, { ...f, v }, dia) };
      else if (q === 1 && f && !f.x) c = { ...c, fixed: setFixed(c, { ...f, off: !f.off }, dia) };
      else if (q === 2 && f && !f.x && !f.paid[ym]) c = { ...c, fixed: payFixed(c.fixed, [{ id, ym, d: dia, v, from: dia }]) };
      else if (q === 3) c = { ...c, cfg: { ...c.cfg, income: setIncome(c, [{ ...c.cfg.income[0], v: 1000 + v }], dia) } };
      else if (q === 4) c = { ...c, goals: setGoal(c, { ...c.goals[0], pm: v }, dia) };
      else if (q === 5 && f) c = { ...c, fixed: removeFixed(c, id, dia) };
      else c = { ...c, fixed: setFixed(c, fixa({ id: `n${caso}-${i}`, v }), dia) };
      const quando = `caso ${caso}, passo ${i}, ação ${q}, dia ${dia}, ws ${ws}`;
      assert.deepEqual(passadas.map((k) => weekAllow(c, weekDays(k, ws), ym)), antes, quando);
      for (const m of new Set(['2026-12', ym])) { const dias = Array.from({ length: 31 }, (_, n) => `${m}-${pad(n + 1)}`).filter((d) => mkey(addDays(d, 0)) === m); assert.ok(Math.abs(dias.reduce((a, d) => a + dayRate(c, d, ym), 0) - monthPlan(c, m, ym).free) < 1e-6, `${quando}: os dias de ${m} não somam o mês`); }
      assert.equal(conferirDoc('fixed', { items: c.fixed }).fora.length, 0, quando);
    }
  }
});

test('OF-R4-A1 pela fila do banco: "o valor passa a ser este" (conta e renda) não refaz semana que já terminou; entrada hostil em `was` é recusada', () => {
  const id = '00000000-0000-4000-8000-000000000001', f = (x) => ({ id, d: '2027-01-19', v: 1400, t: 'out', n: 'ALUGUEL IMOBILIARIA EXEMPLO', m: 'fixa_valor', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok', ...x });
  const base = (item) => ({ ...ctx([fixa({ day: 20 })]), plan: [], entries: [], of: { ini: '2027-01-01', fila: [item] } });
  const c = responder(base(f()), id, { tipo: 'fixa', id: 'f1', ym: '2027-01', atualizar: true }, { today: HJ, agora: 1 }).estado;
  assert.equal(c.fixed[0].v, 1400); assert.deepEqual(semanas(c), [406.45, 406.45, 306.45, 306.45]); // 200,00 em 14 dias
  assert.equal(weekAllow(c, weekDays('2026-12-14', 1), '2027-01'), 406.45);
  const r = responder(base(f({ t: 'in', v: 3140, n: 'EMPRESA EXEMPLO LTDA', m: 'renda_valor' })), id, { tipo: 'renda', inc: 'i1', modo: 'atualizar' }, { today: HJ, agora: 1 }).estado;
  assert.equal(r.cfg.income[0].v, 3140); assert.deepEqual(semanas(r), [406.45, 406.45, 476.45, 476.45]);
  for (const was of ['x', {}, [1], [{ d: '2027-02-30', v: 1 }], [{ d: HJ, v: '1200' }], [{ d: HJ, v: -1 }], [{ d: HJ, v: 1, z: 1 }], [{ d: HJ, first: '<b>' }], Array(61).fill({ d: HJ, v: 1 })]) assert.equal(conferirDoc('fixed', { items: [fixa({ was })] }).fora.length, 1, JSON.stringify(was).slice(0, 60));
  assert.equal(conferirDoc('fixed', { items: [fixa({ x: 'sim' })] }).fora.length, 1);
});

test('OF-R4-A2: a estimativa de mercado não refaz a ida prevista de semana que já terminou; a desta semana em diante acompanha', () => {
  let c = { cfg: { income: [{ v: 3000 }], ws: 1, closes: {}, market: 0 }, fixed: [fixa()], goals: [], plan: [{ id: 'p1', src: 'manga', ref: '2027-01-13', name: 'Ida ao mercado', d: '2027-01-13', v: 300, g: 'mercado', n: 5, done: true }, { id: 'p2', src: 'manga', ref: '2027-01-18', name: 'Ida ao mercado', d: '2027-01-18', v: 300, g: 'mercado', n: 2, done: false }], entries: [{ id: 'e1', d: '2026-12-10', v: 300, g: 'mercado', t: 'out', plan: 'manga' }] };
  c = { ...c, cfg: { ...c.cfg, closes: closeWeek(c, '2027-01-11', { to: 'next', today: HJ }).closes } };
  assert.equal(weekInfo(c, '2027-01-11', HJ).free, 106.45);
  const entries = [...c.entries, { id: 'e2', d: '2027-01-19', v: 520, g: 'mercado', t: 'out', plan: 'manga' }];
  const m = applyMarket(c.plan, marketEstimate(entries, 0), { today: HJ, ws: 1 }), depois = { ...c, entries, plan: m.items };
  assert.deepEqual([m.n, ...m.items.map((p) => p.v)], [1, 300, 410]);
  assert.equal(weekInfo(depois, '2027-01-11', HJ).free, 106.45); // antes da regra: -3,55
  // Semana que começa no domingo: o domingo 17/01 já é da semana aberta; com segunda, é da que terminou.
  const dom = [{ ...c.plan[0], d: '2027-01-17' }];
  assert.equal(applyMarket(dom, 410, { today: HJ, ws: 0 }).n, 1); assert.equal(applyMarket(dom, 410, { today: HJ, ws: 1 }).n, 0);
});
