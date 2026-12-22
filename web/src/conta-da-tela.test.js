// Rodada 5 (R5-01): as regras de conta que o roteiro de tela (scripts/conferir-tela.cjs) conferia com número fixo
// passam a morar aqui, em função pura, e rodam no `npm test` em milissegundos. O cenário é o da demonstração (?demo)
// no dia em que o roteiro fixa o relógio (segunda, 21/12/2026), com os mesmos números que a tela mostra:
// livre de R$ 57,93, sobra de R$ 87,93 na semana passada, "Pago R$ 1.722,00 · falta R$ 670,00".
// O roteiro de tela ficou só com o que é da tela: o valor mostrado muda do tanto que a pessoa lançou.
// Se a demonstração (buildDemo, em app.js) mudar de números, este cenário muda junto: é a mesma tabela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, monthPlan, closeWeek, reopenWeek, installmentPurchase, installmentValue, fixedIn, payFixed, goalDeposit, goalMonthly, applyMarket, addDays, addMonths, r2, MAX_MONEY } from './logic.js';

const HOJE = '2026-12-21', YM = '2026-12', SEG = '2026-12-21', PASSADA = '2026-12-14';
let seq = 0; const newId = () => `id${++seq}`;
const gasto = (d, v, g, n = '') => ({ id: newId(), d, v, g, n, t: 'out' });
/** O cenário da demonstração, montado como buildDemo monta em 21/12/2026 (lançamentos só até hoje). */
function demo() {
  const cfg = { income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], ws: 1, market: 260, closes: {} };
  const fixed = [
    { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1700, day: 5, first: '', paid: { [YM]: HOJE } }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: 23, first: '', paid: {} },
    { id: 'f3', kind: 'assinatura', name: 'Música', v: 22, day: 8, first: '', paid: { [YM]: HOJE } }, { id: 'f4', kind: 'assinatura', name: 'Academia', v: 120, day: 10, first: '', paid: {} },
    { id: 'f5', kind: 'parcela', name: 'Notebook', v: 310, day: 15, first: addMonths(YM, -3), n: 10, paid: {} },
  ];
  const goals = [{ id: 'g1', name: 'Reserva de emergência', target: 12000, saved: 3400, pm: 500, due: '', log: [{ d: addDays(HOJE, -20), v: 500 }] }, { id: 'g2', name: 'Viagem de julho', target: 3000, saved: 600, pm: 0, due: `${addMonths(YM, 7)}-01` }];
  const entries = [gasto(SEG, 212.4, 'mercado', 'Compra da semana'), gasto(SEG, 23.9, 'transporte'),
    gasto(addDays(SEG, -7), 42.5, 'comida', 'Almoço'), gasto(addDays(SEG, -6), 23.9, 'transporte'), gasto(addDays(SEG, -5), 118, 'lazer', 'Show'), gasto(addDays(SEG, -4), 187.4, 'casa', 'Conserto da torneira'), gasto(addDays(SEG, -3), 89.5, 'saude', 'Farmácia'), gasto(addDays(SEG, -2), 130, 'compras', 'Tênis')];
  const plan = [{ id: 'p1', src: 'aranda', ref: 1, name: 'Cinema com a turma', d: addDays(HOJE, 1), v: 70, g: 'lazer' }, { id: 'p2', src: 'aranda', ref: 2, name: 'Cortar o cabelo', d: addDays(HOJE, 2), v: 55, g: 'compras' }, { id: 'p3', src: 'aranda', ref: 3, name: 'Presente de aniversário', d: addDays(HOJE, 9), v: 150, g: 'compras' },
    { id: 'm1', src: 'manga', ref: addDays(HOJE, 3), name: 'Ida ao mercado', d: addDays(HOJE, 3), v: 260, g: 'mercado', n: 3 }, { id: 'm2', src: 'manga', ref: addDays(HOJE, 10), name: 'Ida ao mercado', d: addDays(HOJE, 10), v: 260, g: 'mercado', n: 1 }];
  return { cfg, fixed, goals, plan, entries };
}
const livre = (ctx, k = HOJE) => weekInfo(ctx, k, HOJE).free;
const com = (ctx, ...novos) => ({ ...ctx, entries: [...ctx.entries, ...novos] });

test('demonstração em 21/12/2026: a conta do mês e o livre da semana são os da tela (57,93)', () => {
  const ctx = demo(), m = monthPlan(ctx, YM), w = weekInfo(ctx, HOJE, HOJE);
  assert.deepEqual(m, { income: 6200, fixed: 2392, goals: 800, free: 3008 });
  assert.equal(r2(m.income - m.fixed - m.goals), m.free, 'renda - fixas - metas = livre do mês');
  // "Pago R$ 1.722,00 · falta R$ 670,00"
  const pago = r2(ctx.fixed.filter((f) => f.paid[YM]).reduce((a, f) => a + fixedIn(f, YM), 0));
  assert.deepEqual([pago, r2(m.fixed - pago)], [1722, 670]);
  assert.deepEqual([w.allow, w.spent, w.reserved, w.free], [679.23, 236.3, 385, 57.93]);
  assert.equal(r2(w.allow + w.extra + w.carry - w.spent - w.reserved), w.free, 'valor da semana + extra + o que veio - gasto - reservado = livre');
  assert.equal(livre(ctx, PASSADA), 87.93, 'sobra da semana passada');
});

test('extrato x fixa: o gasto de 18,50 tira 18,50 do livre (39,43); marcar a Academia como paga não tira nada', () => {
  const ctx = demo(), f0 = livre(ctx);
  const depois = { ...com(ctx, gasto(HOJE, 18.5, 'comida', 'PADARIA EXEMPLO')), fixed: payFixed(ctx.fixed, [{ id: 'f4', ym: YM, d: '2026-12-10' }]) };
  assert.equal(livre(depois), 39.43); assert.equal(livre(depois), r2(f0 - 18.5));
  assert.equal(livre({ ...ctx, fixed: depois.fixed }), f0, 'pagar uma fixa não mexe no livre da semana');
  assert.equal(monthPlan(depois, YM).free, monthPlan(ctx, YM).free, 'nem no livre do mês: a fixa já estava na conta');
});

test('parcelar R$ 100,00 em 3: 33,34 + 33,33 + 33,33 = 100,00; só a 1ª sai da semana (24,59) e ela não conta de novo no mês', () => {
  const ctx = demo(), f0 = livre(ctx);
  const c = installmentPurchase({ total: 100, n: 3, d: HOJE, name: 'Fone de ouvido', g: 'compras', newId });
  const parcelas = [1, 2, 3].map((i) => installmentValue(c.fixed, i));
  assert.deepEqual(parcelas, [33.34, 33.33, 33.33]); assert.equal(r2(parcelas.reduce((a, v) => a + v, 0)), 100);
  assert.equal(c.entry.v, 33.34); assert.equal(c.entry.n, 'Fone de ouvido (1 de 3)');
  const depois = { ...com(ctx, c.entry), fixed: [...ctx.fixed, c.fixed] };
  assert.equal(livre(depois), 24.59); assert.equal(livre(depois), r2(f0 - 33.34));
  assert.equal(fixedIn(c.fixed, YM), 0, 'a 1ª parcela saiu da semana da compra; não pesa de novo nas fixas do mês');
  assert.deepEqual([fixedIn(c.fixed, addMonths(YM, 1)), fixedIn(c.fixed, addMonths(YM, 2)), fixedIn(c.fixed, addMonths(YM, 3))], [33.33, 33.33, 0]);
  // invariante: em qualquer divisão, a soma das parcelas é o total, sem centavo a mais nem a menos
  for (const [total, n] of [[100, 3], [100, 2], [0.07, 7], [1000, 7], [9999999.99, 420], [10, 3], [1234.56, 11]]) {
    const x = installmentPurchase({ total, n, d: HOJE, newId }); let cents = 0; for (let i = 1; i <= n; i++) cents += Math.round(installmentValue(x.fixed, i) * 100);
    assert.equal(cents, Math.round(total * 100), `${total} em ${n}`);
  }
});

test('semana estourada: R$ 300,00 a mais leva o livre de 57,93 para −242,07, e nada mais muda', () => {
  const ctx = demo(), a = weekInfo(ctx, HOJE, HOJE), d = weekInfo(com(ctx, gasto(HOJE, 300, 'transporte', 'Conserto do carro')), HOJE, HOJE);
  assert.equal(d.free, -242.07); assert.equal(d.free, r2(a.free - 300));
  assert.deepEqual([d.allow, d.reserved], [a.allow, a.reserved]);
});

test('fechamento da semana passada (sobra de 87,93): levar soma nesta, guardar vai para a meta, não levar não muda nada; reabrir desfaz', () => {
  const ctx = demo(), f0 = livre(ctx), sobra = livre(ctx, PASSADA), fecha = (to, goal) => { const r = closeWeek(ctx, PASSADA, { to, goal, today: HOJE }); return { r, ctx: { ...ctx, cfg: { ...ctx.cfg, closes: r.closes }, goals: r.goals } }; };
  const leva = fecha('next'); assert.equal(leva.r.v, sobra); assert.equal(livre(leva.ctx), r2(f0 + sobra)); assert.equal(livre(leva.ctx), 145.86);
  const guarda = fecha('goal', 'g1'), g1 = guarda.ctx.goals.find((g) => g.id === 'g1');
  assert.equal(g1.saved, 3487.93, 'a sobra entrou no guardado'); assert.equal(livre(guarda.ctx), f0, 'guardar numa meta de valor mensal fixo não muda o livre desta semana');
  assert.equal(r2(guarda.ctx.goals.reduce((a, g) => a + g.saved, 0)), r2(ctx.goals.reduce((a, g) => a + g.saved, 0) + sobra), 'guardar não cria nem some com dinheiro');
  const zera = fecha('zero'); assert.equal(livre(zera.ctx), f0); assert.deepEqual(zera.ctx.goals, ctx.goals);
  for (const x of [leva, guarda, zera]) { const r = reopenWeek(x.ctx, PASSADA), volta = { ...x.ctx, cfg: { ...x.ctx.cfg, closes: r.closes }, goals: r.goals };
    assert.equal(livre(volta), f0, 'reabrir devolve o livre'); assert.equal(volta.goals.find((g) => g.id === 'g1').saved, 3400, 'reabrir tira da meta o que tinha ido'); }
  // estouro na semana passada: R$ 200,00 a mais dão −112,07; levar desconta desta; não pode ir para meta
  const est = com(ctx, gasto(PASSADA, 200, 'casa', 'Conserto fictício')), v = livre(est, PASSADA); assert.equal(v, -112.07); assert.equal(v, r2(sobra - 200));
  assert.equal(closeWeek(est, PASSADA, { to: 'goal', goal: 'g1', today: HOJE }), null, 'estouro não vai para meta');
  const r = closeWeek(est, PASSADA, { to: 'next', today: HOJE }); assert.equal(livre({ ...est, cfg: { ...est.cfg, closes: r.closes } }), r2(f0 + v));
});

test('valor típico do mercado de 260 para 300: a ida não ajustada acompanha e o Reservado sobe 40; a ajustada à mão fica', () => {
  const ctx = demo(), r0 = weekInfo(ctx, HOJE, HOJE).reserved;
  const plan = ctx.plan.map((p) => (p.id === 'm2' ? { ...p, v: 111, adj: true } : p)), a = applyMarket(plan, 300, { today: HOJE });
  assert.equal(a.n, 1); assert.deepEqual(a.items.filter((p) => p.src === 'manga').map((p) => p.v), [300, 111]);
  const w = weekInfo({ ...ctx, plan: a.items }, HOJE, HOJE); assert.equal(w.reserved, r0 + 40); assert.equal(w.free, r2(livre(ctx) - 40));
  assert.equal(applyMarket(a.items, 300, { today: HOJE }).changed, false, 'salvar o mesmo valor não muda nada');
});

test('metas: retirada não passa do guardado, depósito não passa do teto (cabem 9,99), e o que entra é o que foi pedido', () => {
  const g1 = demo().goals[0];
  assert.equal(goalDeposit(g1, -5000, HOJE).err, 'Só há R$ 3.400,00 guardados nesta meta.');
  const menos = goalDeposit(g1, -400, HOJE).goal, mais = goalDeposit(menos, 100, HOJE).goal; assert.deepEqual([menos.saved, mais.saved], [3000, 3100]);
  const teto = { id: 'gt', name: 'Meta no teto', target: MAX_MONEY, saved: 9999990, pm: 1, due: '' };
  assert.equal(goalDeposit(teto, 100, HOJE).err, 'Com esse valor o guardado passaria de R$ 9.999.999,99, o maior valor aceito. Cabem mais R$ 9,99.');
  assert.equal(goalDeposit(teto, 9.99, HOJE).goal.saved, MAX_MONEY);
  assert.deepEqual(demo().goals.map((g) => goalMonthly(g, YM)), [500, 300], '"R$ 300,00 por mês" da Viagem de julho: 2.400 em 8 meses');
});
