import test from 'node:test';
import assert from 'node:assert/strict';
import { money, weekStart, weekDays, fixedIn, installmentNo, installmentLeft, goalMonthly, monthPlan, weekInfo, monthPace, reconcile, pending, marketEstimate } from './logic.js';
import { parseCsv, parseOfx, parseDate, classify, ruleKey, prepare } from './extrato.js';

const ctx = {
  cfg: { ws: 1, income: [{ v: 6000 }] },
  fixed: [
    { kind: 'conta', v: 1500 },
    { kind: 'assinatura', v: 50, first: '2026-12' },
    { kind: 'parcela', v: 200, first: '2026-11', n: 3 },
  ],
  goals: [{ target: 3000, saved: 0, pm: 250 }],
};

test('valores digitados', () => {
  assert.equal(money('1.234,56'), 1234.56);
  assert.equal(money('1234.56'), 1234.56);
  assert.equal(money('R$ 40'), 40);
  assert.equal(money('12,5'), 12.5);
  assert.equal(money('1.500'), 1500);
  assert.equal(money(''), 0);
});

test('semana começa no dia escolhido', () => {
  assert.equal(weekStart('2026-12-23', 1), '2026-12-21'); // quarta -> segunda
  assert.equal(weekStart('2026-12-21', 1), '2026-12-21');
  assert.equal(weekStart('2026-12-27', 1), '2026-12-21'); // domingo fecha a semana
  assert.equal(weekStart('2026-12-23', 0), '2026-12-20');
  assert.equal(weekDays('2026-12-30', 1).at(-1), '2027-01-03');
});

test('parcela vale só nos seus meses; assinatura, a partir do início', () => {
  const [, sub, inst] = ctx.fixed;
  assert.equal(installmentNo(inst, '2026-10'), 0);
  assert.equal(installmentNo(inst, '2026-11'), 1);
  assert.equal(installmentNo(inst, '2027-01'), 3);
  assert.equal(fixedIn(inst, '2027-02'), 0);
  assert.equal(fixedIn(sub, '2026-11'), 0);
  assert.equal(fixedIn(sub, '2027-03'), 50);
  assert.deepEqual(installmentLeft(inst, '2026-12'), { end: '2027-01', left: 400 });
  assert.deepEqual(installmentLeft({ ...inst, paid: { '2026-12': true } }, '2026-12'), { end: '2027-01', left: 200 });
});

test('meta: valor fixo por mês ou o que falta até a data', () => {
  assert.equal(goalMonthly({ target: 1200, saved: 0, due: '2027-03-31' }, '2026-12'), 300);
  assert.equal(goalMonthly({ target: 1200, saved: 1100, pm: 250 }, '2026-12'), 100);
  assert.equal(goalMonthly({ target: 1200, saved: 1200, pm: 250 }, '2026-12'), 0);
  assert.equal(goalMonthly({ target: 1200, saved: 0, due: '2026-10-01' }, '2026-12'), 1200); // data vencida: tudo agora
});

test('conta do mês: renda - fixas - metas', () => {
  assert.deepEqual(monthPlan(ctx, '2026-12'), { income: 6000, fixed: 1750, goals: 250, free: 4000 });
  assert.equal(monthPlan(ctx, '2027-02').fixed, 1550);
});

test('semana: valor da semana, gasto, reservado e livre', () => {
  const entries = [
    { d: '2026-12-21', v: 100, g: 'mercado' },
    { d: '2026-12-22', v: 50.5, g: 'comida' },
    { d: '2026-12-23', v: 30, t: 'in' },
    { d: '2026-12-28', v: 999, g: 'lazer' }, // outra semana
  ];
  const plan = [
    { d: '2026-12-26', v: 120 },
    { d: '2026-12-26', v: 80, entry: 'x' }, // já lançado
    { d: '2026-12-27', v: 40, skip: true },
    { d: '2026-12-29', v: 500 },
  ];
  const w = weekInfo({ ...ctx, entries, plan }, '2026-12-23', '2026-12-23');
  assert.equal(w.start, '2026-12-21');
  assert.equal(w.allow, 903.23); // 4000 / 31 * 7
  assert.equal(w.spent, 150.5);
  assert.equal(w.extra, 30);
  assert.equal(w.reserved, 120);
  assert.equal(w.free, 662.73);
  assert.equal(w.daysLeft, 5);
  assert.equal(w.perDay, 132.55);
  assert.equal(w.byDay['2026-12-21'], 100);
  assert.equal(w.byGroup.comida, 50.5);
});

test('semana que cruza o mês usa o valor por dia de cada mês', () => {
  const w = weekInfo(ctx, '2026-12-30', '2026-12-30'); // 28/12 a 03/01
  const jan = monthPlan(ctx, '2027-01').free;
  assert.equal(w.allow, Math.round(((4000 / 31) * 4 + (jan / 31) * 3) * 100) / 100);
});

test('ritmo do mês', () => {
  const p = monthPace({ ...ctx, entries: [{ d: '2026-12-05', v: 1000 }, { d: '2026-11-30', v: 500 }] }, '2026-12', '2026-12-10');
  assert.equal(p.spent, 1000);
  assert.equal(p.expected, 1290.32);
  assert.equal(p.left, 3000);
});

test('Aranda: o planejado segue a tarefa e marca o que foi feito ou sumiu', () => {
  const items = [
    { id: 'a', src: 'aranda', ref: 1, name: 'Cinema', d: '2026-12-22', v: 60 },
    { id: 'b', src: 'aranda', ref: 2, name: 'Barbeiro', d: '2026-12-23', v: 50 },
    { id: 'c', src: 'aranda', ref: 3, name: 'Lançado', d: '2026-12-20', v: 10, entry: 'e1' },
    { id: 'd', src: 'livre', name: 'Presente', d: '2026-12-24', v: 100 },
  ];
  const todos = [{ id: 1, date: '2026-12-26', text: 'Cinema com a turma', done: false }, { id: 3, date: '2026-12-30', text: 'Outro', done: false }];
  const { items: out, changed } = reconcile(items, { todos, shop: null, today: '2026-12-23' });
  assert.equal(changed, true);
  assert.deepEqual([out[0].d, out[0].name], ['2026-12-26', 'Cinema com a turma']);
  assert.equal(out[1].gone, true);
  assert.equal(out[2].d, '2026-12-20'); // o que já virou lançamento não muda mais
  assert.deepEqual(pending(out, '2026-12-23').map((p) => p.id), ['b']);
  assert.equal(reconcile(out, { todos, shop: null, today: '2026-12-23' }).changed, false);
});

test('Manga: cada data da lista de compras vira uma ida ao mercado com valor estimado', () => {
  let n = 0;
  const shop = [{ when: '2026-12-26', done: false }, { when: '2026-12-26', done: true }, { when: '2026-12-20', done: false }, { when: '', done: false }];
  const a = reconcile([], { todos: null, shop, today: '2026-12-23', est: 280, newId: () => `n${++n}` });
  assert.equal(a.items.length, 2);
  assert.deepEqual(a.items.map((p) => [p.ref, p.d, p.v, p.n]), [['2026-12-26', '2026-12-26', 280, 2], ['2026-12-20', '2026-12-23', 280, 1]]);
  // Tudo comprado e lista limpa: as idas pedem o valor real.
  const b = reconcile(a.items, { todos: null, shop: [{ when: '2026-12-26', done: true }, { when: '2026-12-26', done: true }], today: '2026-12-26', est: 280, newId: () => 'x' });
  assert.deepEqual(b.items.map((p) => p.done), [true, true]);
  assert.equal(pending(b.items, '2026-12-26').length, 2);
});

test('estimativa de mercado: mediana das últimas idas', () => {
  assert.equal(marketEstimate([], 250), 250);
  assert.equal(marketEstimate([{ plan: 'manga', v: 200, d: '2026-12-01' }, { plan: 'manga', v: 300, d: '2026-12-08' }, { plan: 'manga', v: 900, d: '2026-12-15' }, { v: 50, d: '2026-12-16' }], 0), 300);
});

test('extrato: datas', () => {
  assert.equal(parseDate('07/10/2026'), '2026-10-07');
  assert.equal(parseDate('2026-10-07T12:00'), '2026-10-07');
  assert.equal(parseDate('20261007120000[-3:BRT]'), '2026-10-07');
  assert.equal(parseDate('7/1/26'), '2026-01-07');
  assert.equal(parseDate('texto'), null);
});

test('extrato CSV de conta: negativo é saída; saldo é ignorado', () => {
  const rows = parseCsv('Data,Valor,Identificador,Descrição\n07/10/2026,-22.94,abc,Compra no débito - APP TRANSPORTE\n08/10/2026,1500.00,def,Transferência recebida\n08/10/2026,10.00,x,Saldo do dia\n');
  assert.deepEqual(rows, [
    { d: '2026-10-07', v: 22.94, dir: 'out', desc: 'Compra no débito - APP TRANSPORTE' },
    { d: '2026-10-08', v: 1500, dir: 'in', desc: 'Transferência recebida' },
  ]);
});

test('extrato CSV de cartão e com ponto e vírgula', () => {
  assert.deepEqual(parseCsv('date,title,amount\n2026-10-07,Padaria,18.5\n2026-10-09,Pagamento recebido,-300\n').map((r) => [r.dir, r.v]), [['out', 18.5], ['in', 300]]);
  assert.deepEqual(parseCsv('data;lançamento;valor (R$)\n07/10/2026;"MERCADO; LOJA 2";-1.234,56\n'), [{ d: '2026-10-07', v: 1234.56, dir: 'out', desc: 'MERCADO; LOJA 2' }]);
  assert.deepEqual(parseCsv('nada aqui'), []);
});

test('extrato OFX', () => {
  const ofx = '<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261007100000[-03:EST]<TRNAMT>-25.95<MEMO>PIX QRS TRANSPORTE</STMTTRN><STMTTRN><DTPOSTED>20261008<TRNAMT>100,00<NAME>DEPOSITO</STMTTRN></OFX>';
  assert.deepEqual(parseOfx(ofx), [{ d: '2026-10-07', v: 25.95, dir: 'out', desc: 'PIX QRS TRANSPORTE' }, { d: '2026-10-08', v: 100, dir: 'in', desc: 'DEPOSITO' }]);
});

test('extrato: grupo sugerido, regra aprendida e linha já lançada', () => {
  assert.equal(ruleKey('PIX QRS UBER DO BRA07/10'), 'pix qrs uber do bra');
  assert.equal(classify('PIX QRS UBER DO BRA07/10'), 'transporte');
  assert.equal(classify('Supermercado Central'), 'mercado');
  assert.equal(classify('LOJA XYZ 12/10', { 'loja xyz': 'casa' }), 'casa');
  assert.equal(classify('qualquer coisa'), 'outros');
  const rows = [{ d: '2026-10-07', v: 20, dir: 'out', desc: 'Padaria' }, { d: '2026-10-07', v: 20, dir: 'out', desc: 'Padaria' }, { d: '2026-10-08', v: 500, dir: 'in', desc: 'Depósito' }];
  const out = prepare(rows, [{ id: 'e', d: '2026-10-06', v: 20 }]);
  assert.deepEqual(out.map((r) => [r.dup, r.on, r.g]), [[true, false, 'comida'], [false, true, 'comida'], [false, false, 'outros']]);
});
