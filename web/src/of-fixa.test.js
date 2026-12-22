// OF-04, decisão D4 do PLANO-OPEN-FINANCE.md: a fixa guarda o valor pago e o mês conta o valor pago naquele mês.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payFixed, unpayFixed, fixedIn, paidValue, paidOver, paidFrom, monthPlan, monthPace, weekAllow, weekInfo, weekDays, weekStart, weekDues, dayRate, addDays, mkey, pad, r2 } from './logic.js';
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
  // O dono já tinha marcado com valor do banco (chegado em 13/01); outra linha marca de novo em 20/01; desfazer volta ao dia 13.
  const ja = { ...base(), fixed: payFixed([fixa({ day: 20 })], [{ id: 'f1', ym: '2027-01', d: '2027-01-12', v: 1210, from: '2027-01-13' }]) };
  const dj = decidir(ja, [linha], { today: HOJE }), ej = aplicar(ja, dj, { today: HOJE, agora: 5000 }).estado;
  if (dj[0].destino === 'fixa') { assert.equal(ej.of.visto[linha.of].pf0, '2027-01-13'); assert.equal(desfazer(ej, linha.of).fixed[0].pf['2027-01'], '2027-01-13'); assert.equal(conferirDoc('of', ej.of).fora.length, 0); }
});

// MESMA CAUSA, À MÃO (achado do back-end na ordem OF-R4, espera decisão da Claudia): a regra acima protege a semana que já
// passou do que chega SOZINHO. Quando o dono troca o valor de uma fixa (ou a renda) à mão, a conta refaz todas as semanas
// de todos os meses, inclusive as fechadas e as de meses anteriores: renda 3.000,00 e fixa de 1.200,00 trocada para
// 1.260,00 em 20/01/2027 leva a semana de 04/01 de 406,45 a 392,90 e a de 14/12/2026 também (406,45 a 392,90). Com semanas
// fechadas em "levar para a próxima", a diferença de todas elas desce para o livre de hoje. O teste descreve o que se
// espera se a decisão for a mesma (o valor novo vale da semana aberta em diante) e por isso está pendente: hoje falha.
test('OF-R4 pendente de decisão: trocar à mão o valor da fixa não deveria mudar o valor de semana que já passou', { todo: 'decisão da Claudia: editar a fixa (ou a renda) à mão refaz semanas passadas de todos os meses (406,45 vira 392,90)' }, () => {
  const antes = [fixa()], depois = [fixa({ v: 1260 })]; // o que a folha "Editar fixa" grava hoje: só o valor novo, sem data
  assert.equal(sem(antes, '2027-01-04'), 406.45); assert.equal(sem(depois, '2027-01-04'), 406.45); // hoje dá 392.90
  assert.equal(sem(depois, '2026-12-14'), 406.45); // hoje dá 392.90
});

// MESMA CAUSA EM OUTRA CONTA (achado do back-end na ordem OF-R4, espera decisão da Claudia): a ida ao mercado prevista
// e ainda não lançada acompanha a estimativa (mediana das últimas idas lançadas; applyMarket). Quando o banco fecha
// sozinho outra ida, a mediana muda e a ida de uma semana que JÁ PASSOU, até fechada, muda de valor junto.
// Números (renda 3.000,00, fixa 1.200,00; ida de 13/01 feita no Manga e não lançada, estimada em 300,00; semana de 11/01
// fechada em "levar para a próxima" com sobra de 106,45): entra uma ida de 520,00 em 19/01, a mediana vai a 410,00, a
// ida de 13/01 passa a reservar 410,00, a sobra da semana fechada vira -3,55 e o livre desta semana cai 110,00 a mais
// (de -7,10 para -117,10). O teste descreve o esperado se a decisão for a mesma regra e por isso está pendente.
test('OF-R4 pendente de decisão: a estimativa de mercado não deveria refazer a ida prevista de semana que já passou', { todo: 'decisão da Claudia: ida ao mercado não lançada de semana passada acompanha a mediana (sobra fechada de 106,45 vira -3,55)' }, async () => {
  const { applyMarket, marketEstimate, closeWeek } = await import('./logic.js');
  const hoje = '2027-01-20';
  let c = { cfg: { income: [{ v: 3000 }], ws: 1, closes: {}, market: 0 }, fixed: [fixa()], goals: [], plan: [{ id: 'p1', src: 'manga', ref: '2027-01-13', name: 'Ida ao mercado', d: '2027-01-13', v: 300, g: 'mercado', n: 5, done: true }], entries: [{ id: 'e1', d: '2026-12-10', v: 300, g: 'mercado', t: 'out', plan: 'manga' }] };
  c = { ...c, cfg: { ...c.cfg, closes: closeWeek(c, '2027-01-11', { to: 'next', today: hoje }).closes } };
  assert.equal(weekInfo(c, '2027-01-11', hoje).free, 106.45);
  const entries = [...c.entries, { id: 'e2', d: '2027-01-19', v: 520, g: 'mercado', t: 'out', plan: 'manga' }];
  const depois = { ...c, entries, plan: applyMarket(c.plan, marketEstimate(entries, 0)).items };
  assert.equal(weekInfo(depois, '2027-01-11', hoje).free, 106.45); // hoje dá -3.55
});
