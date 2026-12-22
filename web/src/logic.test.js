import test from 'node:test';
import assert from 'node:assert/strict';
import { paidHint, purchasePair, purchaseLocked, editPurchase, removePurchase, money, parseMoney, moneyField, parseIntIn, parseDay, parseTimes, installmentProblem, MAX_MONEY, isDate, isYm, monthDocId, weekStart, weekDays, fixedIn, installmentNo, installmentLeft, goalMonthly, monthPlan, weekInfo, monthPace, reconcile, pending, marketEstimate, payFixed, stampDoc, mergeDoc, sameDoc, weekDues, installmentPurchase, installmentValue, closeWeek, reopenWeek } from './logic.js';
import { personTransfer, listRules, removeRule, clearRules, tidyRules, RULE_MAX, parseCsv, parseOfx, parseDate, readDate, classify, ruleKey, prepare, matchFixed, fixOptions, importPlan } from './extrato.js';
import { exportarTudo, restaurar } from './backup.js';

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

/* ---------- B1: extrato reconhece fixas ---------- */

// Dados fictícios. A fixa "Academia" (R$ 120, dia 10) já saiu da renda na conta do mês. Se a linha do extrato
// que a paga virar lançamento, o mesmo dinheiro sai duas vezes: uma do mês e outra da semana.
test('extrato: linha que paga uma fixa do mês não entra como gasto da semana', () => {
  const fixed = [{ id: 'f1', kind: 'assinatura', name: 'Academia', v: 120, day: 10, paid: {} }];
  const base = { cfg: { ws: 1, income: [{ v: 3100 }] }, fixed, goals: [] };
  const rows = [
    { d: '2026-12-10', v: 120, dir: 'out', desc: 'DEB AUTOMATICO ACADEMIA CENTRO' },
    { d: '2026-12-10', v: 35.5, dir: 'out', desc: 'Padaria da esquina' },
  ];
  const prep = prepare(rows, [], {}, { fixed });
  // Confirmação como a tela faz: o que está marcado e não é pagamento de fixa vira lançamento.
  const entries = prep.filter((r) => r.on && !r.fix).map((r, i) => ({ id: `e${i}`, d: r.d, v: r.v, g: r.g, t: r.dir === 'in' ? 'in' : 'out' }));
  const w = weekInfo({ ...base, entries }, '2026-12-10', '2026-12-10');
  assert.equal(w.spent, 35.5); // só a padaria; a academia já está nas fixas
  assert.deepEqual(prep.map((r) => r.fix?.id ?? null), ['f1', null]);
});

test('extrato x fixas: confirmar marca a fixa como paga e não mexe no gasto da semana; linha sem par segue igual', () => {
  const fixed = [
    { id: 'f1', kind: 'assinatura', name: 'Academia', v: 120, day: 10, paid: {} },
    { id: 'f2', kind: 'conta', name: 'Aluguel', v: 1700, day: 5, paid: { '2026-12': '2026-12-05' } },
  ];
  const base = { cfg: { ws: 1, income: [{ v: 6200 }] }, goals: [] };
  const rows = [
    { d: '2026-12-10', v: 120, dir: 'out', desc: 'ACADEMIA CENTRO' },
    { d: '2026-12-10', v: 35.5, dir: 'out', desc: 'Padaria da esquina' },
    { d: '2026-12-05', v: 1700, dir: 'out', desc: 'PIX ALUGUEL DEZEMBRO' }, // fixa já marcada como paga
    { d: '2026-12-11', v: 500, dir: 'in', desc: 'Depósito' },
  ];
  const sem = prepare(rows, [], {});
  const com = prepare(rows, [], {}, { fixed });
  assert.deepEqual(com[1], sem[1]); // linha sem par: idêntica ao comportamento anterior
  assert.deepEqual(com[3], sem[3]);
  assert.deepEqual(com.map((r) => [r.on, r.fix?.id ?? null, r.fix?.paid ?? null]), [[true, 'f1', false], [true, null, null], [false, 'f2', true], [false, null, null]]);
  let n = 0;
  const plan = importPlan(com, { groups: ['mercado', 'comida', 'outros'], newId: () => `n${++n}` });
  assert.deepEqual(plan.pay, [{ id: 'f1', ym: '2026-12', d: '2026-12-10' }]);
  assert.deepEqual(plan.entries, [{ id: 'n1', d: '2026-12-10', v: 35.5, g: 'comida', n: 'Padaria da esquina', t: 'out', x: 1 }]);
  const pago = payFixed(fixed, plan.pay);
  assert.equal(pago[0].paid['2026-12'], '2026-12-10');
  assert.deepEqual(fixed[0].paid, {}); // a lista original não é alterada
  assert.equal(pago[1], fixed[1]);
  // O gasto da semana é o mesmo com e sem a linha da academia no arquivo, e a conta do mês não muda ao pagar.
  const semAcademia = importPlan(prepare([rows[1]], [], {}, { fixed }), { groups: ['comida'], newId: () => 'x' });
  const w1 = weekInfo({ ...base, fixed: pago, entries: plan.entries }, '2026-12-10', '2026-12-10');
  const w0 = weekInfo({ ...base, fixed, entries: semAcademia.entries }, '2026-12-10', '2026-12-10');
  assert.equal(w1.spent, 35.5);
  assert.equal(w1.free, w0.free);
  // Recusar a sugestão: sem `fix`, a linha volta a ser lançamento.
  const recusa = com.map((r) => ({ ...r })); delete recusa[0].fix;
  assert.equal(importPlan(recusa, { groups: ['outros'], newId: () => 'y' }).entries.length, 2);
});

test('extrato x fixas: tolerâncias de valor, dia e nome', () => {
  const fx = (o) => [{ id: 'f', kind: 'conta', name: 'Internet Fibra', v: 100, day: 10, paid: {}, ...o }];
  const row = (o) => ({ d: '2026-12-10', v: 100, dir: 'out', desc: 'FIBRA TELECOM', ...o });
  assert.equal(matchFixed(row(), fx()).id, 'f');
  assert.equal(matchFixed(row({ v: 105 }), fx()).id, 'f'); // 5%
  assert.equal(matchFixed(row({ v: 105.01 }), fx()), null);
  assert.equal(matchFixed(row({ v: 22 }), fx({ v: 20 })).id, 'f'); // R$ 2 vale mais que 5% em conta pequena
  assert.equal(matchFixed(row({ v: 22.01 }), fx({ v: 20 })), null);
  assert.equal(matchFixed(row({ d: '2026-12-15' }), fx()).id, 'f'); // 5 dias depois
  assert.equal(matchFixed(row({ d: '2026-12-05' }), fx()).id, 'f'); // 5 dias antes
  assert.equal(matchFixed(row({ d: '2026-12-16' }), fx()), null);
  assert.equal(matchFixed(row({ desc: 'OUTRA EMPRESA' }), fx()), null); // sem palavra em comum
  assert.equal(matchFixed(row({ desc: 'PAGAMENTO DE CONTA' }), fx({ name: 'Conta de luz' })), null); // palavra vaga não conta
  assert.equal(matchFixed(row({ dir: 'in' }), fx()), null);
  assert.equal(matchFixed(row(), fx({ off: true })), null); // pausada não pesa no mês
  // Vencimento no dia 2 pago no fim do mês anterior, e dia 31 em mês de 30 dias.
  assert.deepEqual([matchFixed(row({ d: '2026-11-29' }), fx({ day: 2 })).ym, matchFixed(row({ d: '2026-11-29' }), fx({ day: 2 })).due], ['2026-12', '2026-12-02']);
  assert.equal(matchFixed(row({ d: '2026-11-30' }), fx({ day: 31 })).due, '2026-11-30');
  // Parcela fora do prazo não casa; dentro, casa.
  const parc = { kind: 'parcela', first: '2026-10', n: 2 };
  assert.equal(matchFixed(row(), fx(parc)), null);
  assert.equal(matchFixed(row({ d: '2026-11-10' }), fx(parc)).ym, '2026-11');
  // Duas linhas iguais no mesmo mês: só a primeira paga a fixa; a segunda segue como gasto.
  const dupla = prepare([row(), row()], [], {}, { fixed: fx() });
  assert.deepEqual(dupla.map((r) => !!r.fix), [true, false]);
  // Linha já lançada à mão continua tratada como "já lançada".
  assert.equal(prepare([row()], [{ id: 'e', d: '2026-12-10', v: 100 }], {}, { fixed: fx() })[0].fix, undefined);
  // Ligação feita à mão é lembrada pela descrição e vale no lugar do nome.
  const luz = [{ id: 'l', kind: 'conta', name: 'Luz', v: 180, day: 12, paid: {} }];
  const conta = { d: '2026-12-12', v: 176.4, dir: 'out', desc: 'DISTRIBUIDORA NORTE 12/12' };
  assert.equal(matchFixed(conta, luz), null);
  assert.deepEqual(fixOptions(conta, luz).map((h) => h.id), ['l']);
  const aprendido = importPlan([{ ...conta, on: true, fix: fixOptions(conta, luz)[0], fixTouched: true }], { newId: () => 'z' });
  assert.deepEqual([aprendido.entries.length, aprendido.pay.length], [0, 1]);
  assert.equal(matchFixed({ ...conta, d: '2027-01-11', desc: 'DISTRIBUIDORA NORTE 11/01' }, luz, new Set(), { alias: aprendido.alias }).ym, '2027-01');
});

/* ---------- B2: sincronização entre aparelhos ---------- */

test('sincronização: dois aparelhos no mesmo mês não perdem lançamento nem ressuscitam o apagado', () => {
  const e = (id, v) => ({ id, d: '2026-12-10', v, g: 'outros', t: 'out' });
  const servidor0 = stampDoc(undefined, { entries: [e('a', 10), e('b', 20), e('c', 30)] }, 1000);
  // Os dois aparelhos partem do mesmo mês.
  let cel = servidor0, pc = servidor0;
  // Celular: acrescenta "x" e apaga "b". PC: acrescenta "y" e apaga "c". Nenhum viu o outro ainda.
  cel = stampDoc(cel, { ...cel, entries: [...cel.entries.filter((i) => i.id !== 'b'), e('x', 5)] }, 2000);
  pc = stampDoc(pc, { ...pc, entries: [...pc.entries.filter((i) => i.id !== 'c'), e('y', 7)] }, 2500);
  assert.deepEqual(Object.keys(cel.del), ['b']);
  // Cada um lê a conta, mescla e grava (o celular primeiro).
  let servidor = mergeDoc(cel, servidor0);
  servidor = mergeDoc(pc, servidor);
  assert.deepEqual(servidor.entries.map((i) => i.id).sort(), ['a', 'x', 'y']);
  // O celular, que ainda tem "c", lê a conta de novo: "c" continua apagado, e os dois ficam iguais.
  cel = mergeDoc(cel, servidor); pc = mergeDoc(pc, servidor);
  assert.deepEqual(cel.entries.map((i) => i.id).sort(), ['a', 'x', 'y']);
  assert.ok(sameDoc(cel, pc) && sameDoc(cel, servidor));
  // Hoje (documento inteiro sobrescrito) o último a gravar apagaria "x" e devolveria "b".
  assert.deepEqual(pc.entries.map((i) => i.v).reduce((s, v) => s + v, 0), 22);
});

test('sincronização: a ordem da mescla não muda o resultado, e mesclar de novo não muda nada', () => {
  const base = stampDoc(undefined, { items: [{ id: 1, name: 'Aluguel', v: 1500 }, { id: 2, name: 'Luz', v: 200 }] }, 1000);
  const a = stampDoc(base, { ...base, items: [{ ...base.items[0], v: 1600 }, base.items[1], { id: 3, name: 'Internet', v: 100 }] }, 2000);
  const b = stampDoc(base, { ...base, items: [{ ...base.items[0], v: 1550 }] }, 3000); // edita o 1 depois e apaga o 2
  const ab = mergeDoc(a, b), ba = mergeDoc(b, a);
  assert.ok(sameDoc(ab, ba));
  assert.ok(sameDoc(mergeDoc(ab, a), ab) && sameDoc(mergeDoc(ab, b), ab) && sameDoc(mergeDoc(ab, ab), ab));
  assert.deepEqual(ab.items.map((i) => [i.id, i.v]), [[1, 1550], [3, 100]]); // o mais recente vence por item
  assert.equal(mergeDoc(null, a), a);
  assert.equal(mergeDoc(a, undefined), a);
});

test('sincronização: carimbo só no que mudou; item que volta deixa de estar excluído', () => {
  const d0 = stampDoc(undefined, { entries: [{ id: 'a', v: 1 }, { id: 'b', v: 2 }] }, 1000);
  assert.deepEqual(d0.entries.map((i) => i.u), [1000, 1000]);
  // Mesma coisa regravada sem `u` (a tela recria a linha): nada muda.
  const d1 = stampDoc(d0, { entries: [{ id: 'a', v: 1 }, { id: 'b', v: 2 }] }, 2000);
  assert.ok(sameDoc(d1, d0));
  const d2 = stampDoc(d1, { ...d1, entries: [{ id: 'a', v: 1, u: 1000 }] }, 3000); // apaga b
  assert.equal(d2.del.b, 3000);
  const d3 = stampDoc(d2, { ...d2, entries: [...d2.entries, { id: 'b', v: 2 }] }, 4000); // desfaz
  assert.equal(d3.del, undefined);
  assert.deepEqual(mergeDoc(d3, d2).entries.map((i) => i.id), ['a', 'b']); // a volta vence a exclusão antiga
  // Relógio atrasado: o carimbo nunca anda para trás no mesmo aparelho.
  assert.equal(stampDoc(d3, { ...d3, entries: [{ ...d3.entries[0], v: 9 }, d3.entries[1]] }, 500).entries[0].u, 1001);
  // Item gravado antes desta versão (sem `u`) apagado em outro aparelho continua apagado.
  assert.deepEqual(mergeDoc({ entries: [{ id: 'z', v: 1 }] }, { entries: [], del: { z: 10 }, u: 10 }).entries, []);
});

test('sincronização: configuração mescla campo a campo, listas por id e regras por união', () => {
  const cfg0 = stampDoc(undefined, { ws: 1, market: 0, income: [{ id: 'i1', name: 'Salário', v: 3100 }], groups: [{ id: 'mercado', name: 'Mercado' }, { id: 'lazer', name: 'Lazer' }], rules: { padaria: 'comida' } }, 1000);
  const cel = stampDoc(cfg0, { ...cfg0, ws: 0, rules: { ...cfg0.rules, 'loja xyz': 'casa' }, groups: [cfg0.groups[0]] }, 2000); // muda a semana, aprende regra, apaga grupo
  const pc = stampDoc(cfg0, { ...cfg0, market: 260, income: [{ ...cfg0.income[0], v: 3200 }], rules: { ...cfg0.rules, 'posto abc': 'transporte' } }, 3000);
  const m = mergeDoc(cel, pc);
  assert.deepEqual([m.ws, m.market, m.income[0].v], [0, 260, 3200]);
  assert.deepEqual(m.groups.map((g) => g.id), ['mercado']);
  assert.deepEqual(m.rules, { padaria: 'comida', 'loja xyz': 'casa', 'posto abc': 'transporte' });
  assert.ok(sameDoc(m, mergeDoc(pc, cel)));
  // Documentos de versões diferentes do app: campo que só existe de um lado é mantido.
  assert.equal(mergeDoc({ ws: 1 }, { ws: 1, novo: 'x' }).novo, 'x');
});

/* ---------- B4: vencimentos da semana ---------- */

test('vencimentos da semana: mês curto, semana que cruza dois meses e fixa já paga', () => {
  const fixed = [
    { id: 'a', kind: 'conta', name: 'Aluguel', v: 1500, day: 31, paid: {} },
    { id: 'b', kind: 'assinatura', name: 'Música', v: 22, day: 2, paid: { '2026-12': '2026-12-01' } },
    { id: 'c', kind: 'parcela', name: 'Notebook', v: 310, day: 28, first: '2026-10', n: 3, paid: {} },
    { id: 'd', kind: 'conta', name: 'Pausada', v: 99, day: 30, off: true },
    { id: 'e', kind: 'conta', name: 'Sem dia', v: 10, paid: {} },
  ];
  // Semana de 30/11 a 06/12 (segunda a domingo): novembro tem 30 dias, então o "dia 31" vence em 30/11.
  const w = weekDues(fixed, '2026-12-02', 1);
  assert.deepEqual(w.map((x) => [x.id, x.d, x.ym, x.paid]), [
    ['a', '2026-11-30', '2026-11', false],
    ['e', '2026-12-01', '2026-12', false],
    ['b', '2026-12-02', '2026-12', true],
  ]);
  assert.equal(w[0].v, 1500);
  // Fevereiro de 2027 tem 28 dias: dia 31 vence em 28/02. Em 2028 (bissexto), em 29/02.
  assert.deepEqual(weekDues(fixed, '2027-02-28', 1).map((x) => [x.id, x.d]), [['a', '2027-02-28']]);
  assert.equal(weekDues([fixed[0]], '2028-02-29', 1)[0].d, '2028-02-29');
  // Parcela: só dentro do prazo, com o número dela. Semana de 28/12: a parcela acabou em dezembro (10, 11, 12).
  assert.deepEqual(weekDues(fixed, '2026-11-28', 1).map((x) => [x.id, x.no, x.n]), [['c', 2, 3]]);
  assert.deepEqual(weekDues(fixed, '2027-01-28', 1).map((x) => x.id), ['a']); // 25 a 31/01: parcela encerrada
  // Virada de ano: 28/12 a 03/01 pega o dia 31 de dezembro e os dias 1 e 2 de janeiro.
  assert.deepEqual(weekDues(fixed, '2026-12-30', 1).map((x) => [x.id, x.d, x.paid]), [['c', '2026-12-28', false], ['a', '2026-12-31', false], ['e', '2027-01-01', false], ['b', '2027-01-02', false]]);
  assert.deepEqual(weekDues([], '2026-12-30', 1), []);
  // Semana começando no domingo.
  assert.deepEqual(weekDues(fixed, '2026-11-29', 0).map((x) => x.id), ['a', 'e', 'b']);
});

/* ---------- B5: compra parcelada ---------- */

test('compra parcelada: R$ 100,00 em 3 vezes soma exatamente R$ 100,00 e termina no mês certo', () => {
  let n = 0;
  const { entry, fixed } = installmentPurchase({ total: 100, n: 3, d: '2026-12-21', name: 'Fone', g: 'compras', newId: () => `i${++n}` });
  const valores = [1, 2, 3].map((i) => installmentValue(fixed, i));
  assert.deepEqual(valores, [33.34, 33.33, 33.33]);
  assert.equal(valores.reduce((a, v) => a + Math.round(v * 100), 0), 10000);
  assert.deepEqual([fixed.kind, fixed.n, fixed.first, fixed.day, installmentNo(fixed, '2026-12')], ['parcela', 3, '2026-12', 21, 1]);
  assert.deepEqual(installmentLeft(fixed, '2026-12'), { end: '2027-02', left: 66.66 });
  assert.deepEqual([entry.v, entry.d, entry.g, entry.n, entry.inst], [33.34, '2026-12-21', 'compras', 'Fone (1 de 3)', fixed.id]);
  // Só a primeira parcela conta na semana da compra; ela não pesa de novo nas fixas do mês.
  const base = { cfg: { ws: 1, income: [{ v: 3100 }] }, goals: [] };
  const antes = weekInfo({ ...base, fixed: [], entries: [] }, '2026-12-21', '2026-12-21');
  const depois = weekInfo({ ...base, fixed: [fixed], entries: [entry] }, '2026-12-21', '2026-12-21');
  assert.equal(depois.spent, 33.34);
  assert.equal(depois.allow, antes.allow);
  assert.deepEqual([fixedIn(fixed, '2026-12'), fixedIn(fixed, '2027-01'), fixedIn(fixed, '2027-02'), fixedIn(fixed, '2027-03')], [0, 33.33, 33.33, 0]);
  assert.equal(monthPlan({ ...base, fixed: [fixed] }, '2027-01').fixed, 33.33);
  assert.deepEqual(weekDues([fixed], '2026-12-21', 1), []); // a primeira não aparece como conta a vencer
  assert.equal(weekDues([fixed], '2027-01-21', 1)[0].no, 2);
});

test('compra parcelada: centavos, virada de ano, uma vez só e entradas inválidas', () => {
  const mk = (o) => installmentPurchase({ d: '2026-11-30', name: 'X', newId: () => 'id', ...o });
  const soma = (f) => Array.from({ length: f.n }, (_, i) => Math.round(installmentValue(f, i + 1) * 100)).reduce((a, v) => a + v, 0);
  for (const [total, n] of [[100, 3], [0.1, 3], [999.99, 12], [1000, 7], [59.9, 2], [10, 10], [1234.56, 24]]) {
    const { fixed, entry } = mk({ total, n });
    assert.equal(soma(fixed), Math.round(total * 100), `${total} em ${n}`);
    assert.equal(entry.v, installmentValue(fixed, 1));
    assert.ok(installmentValue(fixed, 1) >= fixed.v);
  }
  assert.equal(mk({ total: 90, n: 3 }).fixed.v1, undefined); // divisão exata: todas iguais
  assert.equal(installmentLeft(mk({ total: 100, n: 3 }).fixed, '2026-11').end, '2027-01'); // novembro, dezembro, janeiro
  assert.equal(mk({ total: 100, n: 3, day: 31 }).fixed.day, 31);
  assert.deepEqual(mk({ total: 50, n: 1 }), { entry: { id: 'id', d: '2026-11-30', v: 50, g: '', n: 'X', t: 'out' }, fixed: null });
  for (const bad of [{ total: 0, n: 3 }, { total: -5, n: 2 }, { total: 100, n: 0 }, { total: 100, n: 2.5 }, { total: 0.02, n: 3 }, { total: NaN, n: 2 }]) assert.equal(mk(bad), null);
  // Fixa antiga, sem v1 nem inWeek, segue igual.
  assert.equal(fixedIn({ kind: 'parcela', v: 200, first: '2026-11', n: 3 }, '2026-11'), 200);
});

/* ---------- B6: sobra e estouro da semana ---------- */

test('fechamento da semana: levar para a próxima, guardar numa meta, zerar e estouro', () => {
  // Renda 3100 em dezembro de 2026 (31 dias): R$ 100 por dia, R$ 700 por semana.
  const goals = [{ id: 'g1', name: 'Reserva', target: 100000, saved: 0, off: true }];
  const base = { cfg: { ws: 1, income: [{ v: 3100 }] }, fixed: [], goals };
  const gasto = (d, v) => ({ id: d + v, d, v, g: 'outros', t: 'out' });
  const sobra = { ...base, entries: [gasto('2026-12-08', 500)] }; // semana de 07 a 13: sobram 200
  const hoje = '2026-12-15';
  const semFechar = weekInfo(sobra, '2026-12-15', hoje);
  assert.deepEqual([semFechar.allow, semFechar.carry, semFechar.free, semFechar.closed], [700, 0, 700, null]);
  assert.equal(weekInfo(sobra, '2026-12-08', hoje).free, 200);

  // 1) Levar para a próxima.
  const levar = closeWeek(sobra, '2026-12-08', { to: 'next', today: hoje });
  assert.deepEqual(levar.closes, { '2026-12-07': { to: 'next', v: 200, at: hoje } });
  const w1 = weekInfo({ ...sobra, cfg: { ...sobra.cfg, closes: levar.closes } }, '2026-12-15', hoje);
  assert.deepEqual([w1.carry, w1.free, w1.allow], [200, 900, 700]);
  assert.equal(w1.perDay, 150); // 900 pelos 6 dias que restam (terça a domingo)
  assert.equal(weekInfo({ ...sobra, cfg: { ...sobra.cfg, closes: levar.closes } }, '2026-12-08', hoje).closed.to, 'next');

  // 2) Guardar numa meta: entra na meta e não passa adiante.
  const guardar = closeWeek(sobra, '2026-12-08', { to: 'goal', goal: 'g1', today: hoje });
  assert.equal(guardar.goals[0].saved, 200);
  assert.deepEqual(guardar.goals[0].log, [{ d: hoje, v: 200, wk: '2026-12-07' }]);
  assert.equal(goals[0].saved, 0); // a lista original não muda
  const ctxG = { ...sobra, goals: guardar.goals, cfg: { ...sobra.cfg, closes: guardar.closes } };
  assert.deepEqual([weekInfo(ctxG, '2026-12-15', hoje).carry, weekInfo(ctxG, '2026-12-15', hoje).free], [0, 700]);
  const reaberta = reopenWeek(ctxG, '2026-12-08');
  assert.deepEqual([reaberta.goals[0].saved, reaberta.goals[0].log, reaberta.closes['2026-12-07']], [0, [], null]);
  assert.equal(weekInfo({ ...ctxG, goals: reaberta.goals, cfg: { ...ctxG.cfg, closes: reaberta.closes } }, '2026-12-08', hoje).closed, null);

  // 3) Zerar: igual a não fechar.
  const zerar = closeWeek(sobra, '2026-12-08', { to: 'zero', today: hoje });
  assert.equal(weekInfo({ ...sobra, cfg: { ...sobra.cfg, closes: zerar.closes } }, '2026-12-15', hoje).free, 700);

  // 4) Estouro: semana de 07 a 13 gastou 950 (250 acima); levado, desconta da seguinte.
  const estouro = { ...base, entries: [gasto('2026-12-08', 950), gasto('2026-12-16', 100)] };
  assert.equal(weekInfo(estouro, '2026-12-15', hoje).free, 600); // sem fechamento: nada muda
  const e = closeWeek(estouro, '2026-12-08', { to: 'next', today: hoje });
  assert.equal(e.v, -250);
  const w2 = weekInfo({ ...estouro, cfg: { ...estouro.cfg, closes: e.closes } }, '2026-12-15', hoje);
  assert.deepEqual([w2.carry, w2.free], [-250, 350]);
  assert.equal(closeWeek(estouro, '2026-12-08', { to: 'goal', goal: 'g1', today: hoje }), null); // estouro não vai para meta

  // Duas semanas seguidas levando: a segunda passa adiante também o que recebeu.
  const cadeia = { ...sobra, cfg: { ...sobra.cfg, closes: { '2026-12-07': { to: 'next' }, '2026-12-14': { to: 'next' } } } };
  assert.equal(weekInfo(cadeia, '2026-12-22', '2026-12-22').carry, 900); // 200 + 700 da semana sem gasto
  assert.equal(weekInfo(cadeia, '2026-12-22', '2026-12-22').free, 1600);

  // Recusas: semana em andamento, já fechada, destino desconhecido, meta inexistente.
  assert.equal(closeWeek(sobra, '2026-12-15', { to: 'next', today: hoje }), null);
  assert.equal(closeWeek({ ...sobra, cfg: { ...sobra.cfg, closes: levar.closes } }, '2026-12-08', { to: 'zero', today: hoje }), null);
  assert.equal(closeWeek(sobra, '2026-12-08', { to: 'outro', today: hoje }), null);
  assert.equal(closeWeek(sobra, '2026-12-08', { to: 'goal', goal: 'nao-existe', today: hoje }), null);
  assert.equal(reopenWeek(sobra, '2026-12-08'), null);
});

/* ---------- data impossível ---------- */

test('datas de verdade: dia e mês conferidos, inclusive fevereiro e ano bissexto', () => {
  for (const k of ['2026-12-31', '2028-02-29', '2026-02-28', '2026-01-01']) assert.equal(isDate(k), true, k);
  for (const k of ['2026-02-31', '2026-02-29', '2026-21-12', '2026-99-45', '2026-00-10', '2026-12-00', '2026-12-32', '2026-12-1', '26-12-01', '', null, 20261231, '2026-12-31T10:00', '<b>']) assert.equal(isDate(k), false, String(k));
  assert.equal(isYm('2026-12'), true); for (const m of ['2026-21', '2026-00', '2026-13', '2026-1', 202612, '']) assert.equal(isYm(m), false, String(m));
  assert.equal(monthDocId('2026-12-31'), 'm-2026-12');
  for (const k of ['2026-21-12', '2026-02-31', '2026-99-45', '', undefined]) assert.equal(monthDocId(k), null, String(k));
  // Leitura da data do extrato: mesmo rigor, e nada de trocar dia por mês.
  assert.deepEqual(readDate('31/12/2026'), { d: '2026-12-31' }); assert.deepEqual(readDate('29/02/2028'), { d: '2028-02-29' });
  for (const t of ['31/02/2026', '45/99/2026', '12/21/2026', '29/02/2026', '00/01/2026', '2026-21-12', '20261232', '31/12/0026']) { assert.equal(parseDate(t), null, t); assert.match(readDate(t).erro, /não existe/, t); }
  assert.match(readDate('amanhã').erro, /não deu para ler/); assert.ok(!/[<>]/.test(readDate('<img src=x>').erro));
  // Compra parcelada com data impossível não sai: não cria lançamento nem fixa num mês que não existe.
  let n = 0; assert.equal(installmentPurchase({ total: 100, n: 3, d: '2026-21-12', name: 'x', newId: () => `i${++n}` }), null);
});

test('extrato com data impossível: nenhuma das três linhas vira lançamento, nenhum mês 21 é criado e a cópia segue restaurável', () => {
  const csv = ['Data;Valor;Descrição', '31/02/2026;-50,00;Padaria Fictícia', '45/99/2026;-20,00;Loja Inventada', '12/21/2026;-30,00;Posto Imaginário', '21/12/2026;-18,50;Lanchonete Exemplo'].join('\n');
  const rows = parseCsv(csv);
  assert.equal(rows.length, 4); // nada some: as três inválidas voltam para a conferência mostrar
  assert.deepEqual(rows.map((r) => [r.d, !!r.invalida]), [[null, true], [null, true], [null, true], ['2026-12-21', false]]);
  assert.match(rows[0].invalida, /não existe: 31\/02\/2026/); assert.equal(rows[2].v, 30);
  const prep = prepare(rows, [], {}, { fixed: [{ id: 'f1', kind: 'conta', name: 'Padaria', v: 50, day: 28 }] });
  assert.deepEqual(prep.map((r) => r.on), [false, false, false, true]);
  assert.equal(prep[0].fix, undefined); // linha inválida não casa com fixa
  // Mesmo que a tela marque as inválidas à força, não entram.
  let n = 0; const plan = importPlan(prep.map((r) => ({ ...r, on: true, touched: true })), { groups: ['outros'], newId: () => `x${++n}` });
  assert.deepEqual(plan.entries.map((e) => [e.d, e.v]), [['2026-12-21', 18.5]]);
  assert.deepEqual(plan.pay, []);
  // O que o app faz com o resultado: um documento por mês, só de data que existe.
  const docs = { cfg: { groups: [{ id: 'outros', name: 'Outros', c: '--g8' }], rules: plan.rules } };
  for (const e of plan.entries) { const id = monthDocId(e.d); assert.ok(id); (docs[id] ||= { entries: [] }).entries.push(e); }
  assert.deepEqual(Object.keys(docs).sort(), ['cfg', 'm-2026-12']);
  const r = restaurar(exportarTudo(docs));
  assert.equal(r.ok, true, r.erro); assert.deepEqual(r.docs, docs);
  // OFX: mesma regra.
  const ofx = '<OFX><STMTTRN><DTPOSTED>20260231<TRNAMT>-10.00<MEMO>Mercado Ficticio</STMTTRN><STMTTRN><DTPOSTED>20261221120000[-3:BRT]<TRNAMT>-12.00<MEMO>Feira Exemplo</STMTTRN></OFX>';
  assert.deepEqual(parseOfx(ofx).map((x) => [x.d, !!x.invalida, x.v]), [[null, true, 10], ['2026-12-21', false, 12]]);
  // Valor ilegível e linha sem valor aparecem como problema; linha de total (sem data) e de saldo seguem ignoradas.
  const v = parseCsv(['Data;Valor;Descrição', '20/12/2026;1,234.56;Formato americano', ';-99,00;Total', '20/12/2026;500,00;Saldo do dia', '20/12/2026;;Sem valor'].join('\n'));
  assert.deepEqual(v.map((x) => [x.d, x.invalida]), [['2026-12-20', 'Valor que não deu para ler'], ['2026-12-20', 'Linha sem valor']]);
});

/* ---------- leitura de valor e de inteiro ---------- */

test('valor digitado: o que é aceito, o que é recusado, o sinal tipográfico e o teto', () => {
  const sim = { '12,5': 12.5, '12.5': 12.5, '1.234,56': 1234.56, '1.234': 1234, 'R$ 40': 40, 'R$40,00': 40, 'r$ 1.500': 1500, ' 7 ': 7, '0,01': 0.01, '1234,5': 1234.5, '1234.56': 1234.56,
    '9.999.999,99': 9999999.99, '9999999.99': 9999999.99, '-12,50': -12.5, '\u2212 12,50': -12.5, '\u221212,50': -12.5, 'R$ -40': -40, '-R$ 40': -40, '+5': 5, '0': 0, '-0': 0, '0,00': 0 };
  for (const [t, v] of Object.entries(sim)) assert.equal(parseMoney(t), v, `"${t}"`);
  assert.ok(Object.is(parseMoney('-0'), 0)); // nunca "menos zero"
  const nao = ['1,234.56', '1e3', '0.1+0.2', '', ' ', 'abc', '12a', '12 34', '1.2.3', '1,2,3', '12,345', '12.3456', '1.23,4', ',5', '.5', '5,', '5.', '--5', '-+5', '+-5', '5-', 'R$', 'US$ 5', '12%', '1/2', '0x10', 'Infinity', 'NaN', '１２', '12,5;', '<b>1</b>', '=1+1', '1 000,00',
    '10.000.000,00', '9.999.999,999', '99999999', '-10000000', null, undefined, {}, [], NaN, Infinity, 1e12];
  for (const t of nao) assert.equal(parseMoney(t), null, `"${String(t)}"`);
  assert.equal(parseMoney(12.345), 12.35); assert.equal(parseMoney(MAX_MONEY), MAX_MONEY); // número pronto também serve, dentro do teto
  // 0.1 + 0.2 em centavos: a soma de valores lidos não acumula erro.
  assert.equal(Math.round((parseMoney('0,1') + parseMoney('0,2')) * 100), 30);
  // money: a versão que devolve 0 (conta de apoio), mesma leitura.
  assert.equal(money('1,234.56'), 0); assert.equal(money('1e3'), 0); assert.equal(money('\u22125'), -5);
});

test('campo de valor das folhas: mensagem certa para vazio, formato, negativo, zero e teto', () => {
  assert.deepEqual(moneyField('12,5'), { v: 12.5, err: '' });
  assert.match(moneyField('').err, /Informe o valor/); assert.match(moneyField('  ').err, /Informe o valor/);
  assert.match(moneyField('1,234.56').err, /Não entendi/); assert.match(moneyField('1e3').err, /Não entendi/); assert.match(moneyField('0.1+0.2').err, /Não entendi/);
  assert.match(moneyField('10.000.000,00').err, /maior valor aceito/); assert.match(moneyField('99999999').err, /maior valor aceito/);
  assert.match(moneyField('-5').err, /negativo/); assert.match(moneyField('\u22125').err, /negativo/);
  assert.match(moneyField('0').err, /maior que zero/);
  // Campo opcional que não aceita negativo (custo de plano, "já guardado", "guardar por mês", valor do mercado).
  const opc = { min: 0, empty: 0 };
  assert.deepEqual(moneyField('', opc), { v: 0, err: '' }); assert.deepEqual(moneyField('0', opc), { v: 0, err: '' }); assert.deepEqual(moneyField('70', opc), { v: 70, err: '' });
  assert.match(moneyField('-70', opc).err, /negativo/); assert.match(moneyField('\u2212 70,00', opc).err, /negativo/); assert.match(moneyField('setenta', opc).err, /Não entendi/);
  // Depósito em meta: aceita retirada (negativo), recusa zero.
  const dep = { min: -MAX_MONEY, zero: false };
  assert.deepEqual(moneyField('\u2212200', dep), { v: -200, err: '' }); assert.deepEqual(moneyField('200', dep), { v: 200, err: '' });
  assert.match(moneyField('0', dep).err, /maior que zero/); assert.match(moneyField('', dep).err, /Informe o valor/);
  for (const r of [moneyField('x'), moneyField(''), moneyField('-1')]) assert.equal(r.v, null); // com erro nunca há valor para gravar por engano
});

test('inteiros: dia de 1 a 31 e parcelas de 2 a 420, sem número quebrado', () => {
  for (const [t, v] of [['1', 1], ['31', 31], [' 5 ', 5], ['05', 5], [15, 15]]) assert.equal(parseDay(t), v, `dia "${t}"`);
  for (const t of ['0', '32', '5,5', '5.5', '1e1', '-5', '+5', '', ' ', 'cinco', null, undefined, 5.5, NaN, '0x1F', '1 0', '3º']) assert.equal(parseDay(t), null, `dia "${String(t)}"`);
  for (const [t, v] of [['2', 2], ['420', 420], ['12', 12]]) assert.equal(parseTimes(t), v);
  for (const t of ['1', '0', '421', '2,5', '2.5', '3.0', '1e2', '-3', '', 'doze', 2.5]) assert.equal(parseTimes(t), null, `parcelas "${String(t)}"`);
  assert.equal(parseIntIn('7', 0, 6), null); assert.equal(parseIntIn('6', 0, 6), 6); assert.equal(parseIntIn('9999999', 0, 1e9), null); // no máximo 6 algarismos
});

test('compra parcelada: cada recusa tem o seu motivo, e parcela menor que um centavo não passa', () => {
  const ok = { total: 100, n: 3, d: '2026-12-21' };
  assert.equal(installmentProblem(ok), null);
  assert.deepEqual(installmentProblem({ ...ok, total: 0.05, n: 6 }), { field: 'v', msg: 'Valor baixo demais para parcelar: cada parcela ficaria menor que R$ 0,01.' });
  assert.equal(installmentProblem({ ...ok, total: 0.06, n: 6 }), null); // seis parcelas de um centavo: passa
  assert.equal(installmentProblem({ ...ok, total: 4.19, n: 420 }).field, 'v'); assert.equal(installmentProblem({ ...ok, total: 4.2, n: 420 }), null);
  for (const n of [1, 0, 421, 2.5, NaN, null, '3']) assert.equal(installmentProblem({ ...ok, n }).field, 'n', String(n));
  for (const total of [0, -10, NaN]) assert.equal(installmentProblem({ ...ok, total }).field, 'v', String(total));
  assert.match(installmentProblem({ ...ok, total: 1e8 }).msg, /maior valor/);
  assert.equal(installmentProblem({ ...ok, d: '2026-02-31' }).field, 'd');
  // O que installmentProblem deixa passar, installmentPurchase lança; o que recusa, não.
  let i = 0; const newId = () => `i${++i}`;
  assert.ok(installmentPurchase({ total: 0.06, n: 6, d: ok.d, name: 'x', newId })); assert.equal(installmentPurchase({ total: 0.05, n: 6, d: ok.d, name: 'x', newId }), null);
});

/* ---------- compra parcelada: os dois lados andam juntos ---------- */

test('compra parcelada: R$ 100,00 em 3 vezes segue somando 100,00 depois de editar a anotação, e apagar por qualquer lado não deixa órfão', () => {
  let i = 0; const newId = () => `i${++i}`;
  const soma = (entry, fx) => Math.round((entry.v + [2, 3].reduce((a, k) => a + installmentValue(fx, k), 0)) * 100) / 100;
  const outro = { id: 'e0', d: '2026-12-20', v: 9, g: 'lazer', n: 'Cinema', t: 'out' }, conta = { id: 'f0', kind: 'conta', name: 'Aluguel', v: 1200, day: 5 };
  const c = installmentPurchase({ total: 100, n: 3, d: '2026-12-21', name: 'Geladeira', g: 'casa', newId });
  assert.ok(c.entry.buy && c.entry.buy === c.fixed.buy); // id comum da compra nos dois lados
  let entries = [outro, c.entry], fixed = [conta, c.fixed];
  assert.equal(soma(c.entry, c.fixed), 100);
  assert.deepEqual(purchasePair(entries, fixed, c.entry), { entry: c.entry, fixed: c.fixed });
  assert.deepEqual(purchasePair(entries, fixed, { ...c.fixed }), { entry: c.entry, fixed: c.fixed }); // serve uma cópia do item (a folha edita uma cópia)
  assert.equal(purchaseLocked(entries, fixed, c.entry), true); assert.equal(purchaseLocked(entries, fixed, c.fixed), true);
  assert.equal(purchaseLocked(entries, fixed, outro), false); assert.equal(purchaseLocked(entries, fixed, conta), false);

  // Editar pelo lançamento: só anotação e grupo passam; valor, data e parcelas pedidos junto são ignorados.
  const antes = JSON.stringify([entries, fixed]);
  const e1 = editPurchase(entries, fixed, c.entry, { name: 'Geladeira nova (1 de 3)', g: 'compras', v: 999, d: '2027-01-01', n: 12, total: 5 });
  assert.equal(JSON.stringify([entries, fixed]), antes); // não altera o que recebeu
  assert.equal(e1.entry.n, 'Geladeira nova (1 de 3)'); assert.equal(e1.entry.g, 'compras'); assert.equal(e1.fixed.name, 'Geladeira nova');
  assert.deepEqual([e1.entry.v, e1.entry.d, e1.fixed.v, e1.fixed.v1, e1.fixed.n, e1.fixed.first, e1.fixed.total], [33.34, '2026-12-21', 33.33, 33.34, 3, '2026-12', 100]);
  assert.equal(soma(e1.entry, e1.fixed), 100);
  entries = entries.map((e) => (e.id === e1.entry.id ? e1.entry : e)); fixed = fixed.map((f) => (f.id === e1.fixed.id ? e1.fixed : f));
  // Editar pela parcela: só nome e dia do vencimento. A soma continua 100,00 e o mês de dezembro continua sem contar a 1ª de novo.
  const e2 = editPurchase(entries, fixed, e1.fixed, { name: 'Geladeira da cozinha', day: 10, v: 1, n: 2, first: '2027-05' });
  assert.equal(e2.entry.n, 'Geladeira da cozinha (1 de 3)'); assert.equal(e2.fixed.day, 10); assert.equal(e2.entry.g, 'compras');
  assert.equal(soma(e2.entry, e2.fixed), 100); assert.equal(fixedIn(e2.fixed, '2026-12'), 0); assert.equal(fixedIn(e2.fixed, '2027-02'), 33.33);
  assert.equal(editPurchase(entries, fixed, e1.fixed, { day: 5.5 }).fixed.day, c.fixed.day); assert.equal(editPurchase(entries, fixed, e1.entry, { name: '  ' }).entry.n, e1.entry.n); // dia quebrado e nome vazio não entram
  assert.equal(editPurchase(entries, fixed, outro, { name: 'x' }), null); assert.equal(editPurchase(entries, fixed, conta, { name: 'x' }), null); // quem não é compra não passa por aqui

  // Apagar por qualquer lado leva o outro; o resto fica; o que saiu volta em `removed` para o desfazer.
  for (const lado of [e1.entry, e1.fixed, { ...e1.fixed }]) {
    const r = removePurchase(entries, fixed, lado);
    assert.deepEqual(r.entries, [outro]); assert.deepEqual(r.fixed, [conta]);
    assert.deepEqual(r.removed, { entry: e1.entry, fixed: e1.fixed });
    assert.deepEqual([[...r.entries, r.removed.entry].length, [...r.fixed, r.removed.fixed].length], [2, 2]); // desfazer devolve os dois
  }
  assert.deepEqual(removePurchase(entries, fixed, outro).removed, { entry: outro, fixed: null }); assert.equal(removePurchase(entries, fixed, outro).fixed.length, 2);
  assert.deepEqual(removePurchase(entries, fixed, conta).removed, { entry: null, fixed: conta }); assert.equal(removePurchase(entries, fixed, conta).entries.length, 2);

  // Compra antiga, sem o id comum: a ligação entry.inst = id da parcela continua valendo.
  const { buy: _b, ...ve } = c.entry, { buy: _f, ...vf } = c.fixed;
  assert.deepEqual(purchasePair([ve], [vf], ve), { entry: ve, fixed: vf }); assert.deepEqual(purchasePair([ve], [vf], vf), { entry: ve, fixed: vf });
  assert.equal(editPurchase([ve], [vf], ve, { name: 'Fogão' }).fixed.name, 'Fogão');
  assert.deepEqual(removePurchase([outro, ve], [conta, vf], vf).removed, { entry: ve, fixed: vf });
  // Lado sozinho (o par já não existe): não trava, vira item comum. Parcela cadastrada à mão em Fixas nunca teve lançamento.
  assert.equal(purchaseLocked([], [vf], vf), false); assert.equal(purchaseLocked([ve], [], ve), false);
  assert.equal(purchaseLocked(entries, [...fixed, { id: 'm1', kind: 'parcela', name: 'Empréstimo', v: 200, n: 10, first: '2026-10' }], { id: 'm1', kind: 'parcela' }), false);
  // Compra à vista (1 vez) não tem parcela nem id de compra.
  const av = installmentPurchase({ total: 50, n: 1, d: '2026-12-21', name: 'Livro', newId }); assert.equal(av.fixed, null); assert.equal(av.entry.buy, undefined);
});

test('Manga: o valor pago (`spent`) dos itens de uma ida é somado e chega ao planejado; sem ele, nada muda', () => {
  let i = 0; const newId = () => `m${++i}`;
  const a = reconcile([], { todos: null, shop: [{ when: '2026-12-23', done: false }, { when: '2026-12-23', done: false }], today: '2026-12-21', est: 260, newId });
  assert.equal(a.items.length, 1); assert.equal('spent' in a.items[0], false);
  const b = reconcile(a.items, { todos: null, shop: [{ when: '2026-12-23', done: true, spent: 0.1 }, { when: '2026-12-23', done: true, spent: 0.2 }, { when: '2026-12-30', done: false, spent: 'x' }], today: '2026-12-23', est: 260, newId });
  const ida = b.items.find((p) => p.ref === '2026-12-23');
  assert.deepEqual([ida.done, ida.spent, ida.v], [true, 0.3, 260]); // soma em centavos; a estimativa continua guardada
  assert.equal('spent' in b.items.find((p) => p.ref === '2026-12-30'), false); // valor que não é número não entra
});

test('Manga: valor pago apagado lá sai da sugestão; lista limpa guarda a última; lançado ou "não gastei" não muda mais', () => {
  let i = 0; const newId = () => `m${++i}`; const dia = '2026-12-23';
  const base = reconcile([], { todos: null, shop: [{ when: dia, done: false }], today: dia, est: 260, newId }).items;
  const pago = reconcile(base, { todos: null, shop: [{ when: dia, done: true, spent: 186.35 }], today: dia, est: 260, newId });
  assert.equal(pago.changed, true); assert.equal(paidHint(pago.items[0]), 186.35);
  // o mesmo de novo não marca alteração (senão o documento seria regravado a cada leitura)
  assert.equal(reconcile(pago.items, { todos: null, shop: [{ when: dia, done: true, spent: 186.35 }], today: dia, est: 260, newId }).changed, false);
  // corrigido no Manga: vale o valor novo; apagado no Manga: a sugestão sai
  assert.equal(reconcile(pago.items, { todos: null, shop: [{ when: dia, done: true, spent: 190 }], today: dia, est: 260, newId }).items[0].spent, 190);
  const sem = reconcile(pago.items, { todos: null, shop: [{ when: dia, done: true }], today: dia, est: 260, newId });
  assert.equal(sem.changed, true); assert.equal('spent' in sem.items[0], false); assert.equal(paidHint(sem.items[0]), 0);
  // a data saiu da lista (lista limpa depois da compra): fica feita e a última sugestão continua
  const limpa = reconcile(pago.items, { todos: null, shop: [], today: dia, est: 260, newId });
  assert.deepEqual([limpa.items[0].done, limpa.items[0].spent], [true, 186.35]);
  // não deu para ler o Manga (shop null): nada muda
  assert.equal(reconcile(pago.items, { todos: null, shop: null, today: dia, est: 260, newId }).changed, false);
  // já lançada ou marcada como "não gastei": o Manga não mexe mais
  for (const fim of [{ entry: 'e1' }, { skip: true }]) {
    const r = reconcile([{ ...base[0], ...fim }], { todos: null, shop: [{ when: dia, done: true, spent: 50 }], today: dia, est: 260, newId });
    assert.equal(r.changed, false); assert.equal('spent' in r.items[0], false); assert.equal(paidHint({ ...pago.items[0], ...fim }), 0);
  }
});

test('Manga: a sugestão de valor pago só vale para ida ao mercado com número maior que zero', () => {
  const ida = { id: 'p', src: 'manga', ref: '2026-12-23', v: 260 };
  assert.equal(paidHint({ ...ida, spent: 0.105 + 0.2 }), 0.31); // arredonda em centavos
  for (const x of [0, -5, NaN, Infinity, '12', null, undefined]) assert.equal(paidHint({ ...ida, spent: x }), 0);
  assert.equal(paidHint({ ...ida, src: 'aranda', spent: 30 }), 0); assert.equal(paidHint({ ...ida, src: undefined, spent: 30 }), 0);
  assert.equal(paidHint(null), 0); assert.equal(paidHint(undefined), 0);
  // zero informado no Manga chega ao planejado, mas não vira sugestão: a folha abre com a estimativa
  const r = reconcile([ida], { todos: null, shop: [{ when: '2026-12-23', done: true, spent: 0 }], today: '2026-12-23', est: 260, newId: () => 'x' });
  assert.equal(r.items[0].spent, 0); assert.equal(paidHint(r.items[0]), 0);
});

/* ---------- regras de importação sob controle ---------- */

test('regras lembradas: PIX para pessoa não ensina, a chave tem no máximo 40 caracteres, e dá para listar e apagar', () => {
  let i = 0; const newId = () => `r${++i}`;
  const linha = (desc, g = 'lazer') => ({ d: '2026-12-21', v: 10, dir: 'out', desc, g, on: true, touched: true });
  const longa = 'COMPRA CARTAO 21/12 LIVRARIA E PAPELARIA IMAGINARIA DO CENTRO DA CIDADE FICTICIA 0042', kl = ruleKey(longa);
  assert.equal(kl, 'compra cartao livraria e papelaria imagi'); assert.equal(kl.length, RULE_MAX); assert.equal(RULE_MAX, 40);
  const p = importPlan([linha('PIX enviado Nome Fictício'), linha('TRANSFERENCIA ENVIADA Pessoa Inventada da Silva'), linha('TED 123 Outra Pessoa'), linha('PIX QRS UBER DO BRA07/10', 'transporte'), linha('Pix Padaria Exemplo Ltda', 'comida'), linha(longa, 'compras'), linha('12/12 0001', 'outros')], { groups: ['lazer', 'transporte', 'comida', 'compras', 'outros'], newId });
  assert.equal(p.entries.length, 7); // todas viram lançamento; só a regra é que não é aprendida
  assert.deepEqual(Object.keys(p.rules).sort(), [kl, 'pix padaria exemplo ltda', 'pix qrs uber do bra']);
  assert.ok(!Object.keys(p.rules).some((k) => /ficticio|inventada|pessoa/.test(k)), 'nenhum nome de pessoa guardado');
  assert.ok(Object.keys(p.rules).every((k) => k.length <= RULE_MAX && k === k.trim() && k === ruleKey(k)));
  assert.equal(ruleKey('ÁÉÍ  Õ-ç 12/03 *x'), 'aei o c x'); assert.equal(ruleKey(`${'a'.repeat(39)} bcd`), 'a'.repeat(39)); // corta e não deixa espaço na ponta
  for (const [d, r] of [['PIX enviado Nome Fictício', true], ['Pix recebido de Fulano Imaginário', true], ['TRANSF. ENTRE CONTAS Beltrana', true], ['DOC 0001 Sicrano', true], ['PIX QRS UBER DO BRA', false], ['PIX Mercado Exemplo', true], ['Padaria Bom Dia', false], ['Pixel Store', false], ['Tedesco Calçados', false]]) assert.equal(personTransfer(d), r, d);
  // A regra cortada continua valendo para a mesma descrição, e a regra antiga (chave longa) também.
  assert.equal(classify(longa, p.rules), 'compras');
  const antiga = { 'compra cartao livraria e papelaria imaginaria do centro da cidade ficticia': 'lazer' };
  assert.equal(classify(longa, antiga), 'lazer');
  // Listar, apagar uma, apagar todas. Apagar tira a chave e deixa só a marca sem texto (ver rodada3.test.js).
  const regras = { ...p.rules }, H = '2026-12-21';
  assert.deepEqual(listRules(regras).map((r) => r.key), [kl, 'pix padaria exemplo ltda', 'pix qrs uber do bra']);
  const sem = removeRule(regras, 'pix qrs uber do bra', H);
  assert.ok(!('pix qrs uber do bra' in sem)); assert.equal(regras['pix qrs uber do bra'], 'transporte'); // não altera o original
  assert.equal(listRules(sem).length, 2); assert.equal(classify('PIX QRS UBER DO BRA07/10', sem), 'transporte'); // sem a regra, vale a palavra conhecida
  assert.equal(classify(longa, removeRule(regras, kl, H)), 'outros');
  assert.deepEqual(removeRule(regras, 'não existe', H), regras);
  const zero = clearRules(regras, H); assert.deepEqual(listRules(zero), []); assert.equal(Object.keys(zero).length, 3); assert.ok(!/pix|livraria/.test(JSON.stringify(zero)));
  assert.deepEqual(listRules({}), []); assert.deepEqual(listRules(undefined), []); assert.deepEqual(clearRules(undefined, H), {});
  // A marca vence na mescla entre aparelhos: a regra apagada aqui não volta pelo outro.
  const t0 = Date.parse('2026-12-21T12:00:00Z'), aqui = stampDoc({ rules: regras, u: 1 }, { rules: sem, u: 1 }, t0), la = { rules: regras, u: 1 };
  assert.ok(!('pix qrs uber do bra' in mergeDoc(aqui, la).rules)); assert.ok(!('pix qrs uber do bra' in mergeDoc(la, aqui).rules));
  assert.equal(restaurar(exportarTudo({ cfg: { groups: [{ id: 'lazer', name: 'Lazer', c: '--g6' }], rules: zero } })).ok, true); // a cópia com marcas é aceita
  // Arrumação do que já estava guardado: chave longa é trocada pela cortada, regra de pessoa sai e o texto antigo não fica.
  const t = tidyRules({ ...antiga, 'pix enviado nome ficticio': 'lazer', 'padaria bom dia': 'comida', apagada: null }, { today: H });
  assert.deepEqual(listRules(t), [{ key: kl, g: 'lazer' }, { key: 'padaria bom dia', g: 'comida' }]);
  assert.ok(!/nome ficticio|apagada|cidade/.test(JSON.stringify(t)));
});
