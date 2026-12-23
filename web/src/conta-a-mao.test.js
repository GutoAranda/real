// SB-1 e SB-2: o que o dono lança à mão com o nome de uma conta do mês, com o banco desligado. O mesmo dinheiro conta uma vez até a resposta. Dados fictícios.
// Fevereiro de 2027: 28 dias, de segunda 1 a domingo 28. Renda 5.600 = 200 por dia; a semana é um quarto do mês. Hoje, quarta 10.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, monthPace } from './logic.js';
import { bancoNaSemana, bancoNoMes, jaEntrou, responderJaEntrou } from './of.js';
import { conferirDoc } from './backup.js';

const H = '2027-02-10', M = '2027-02', c = (v) => Math.round(v * 100) / 100;
const conta = (id, name, v, day, x = {}) => ({ id, kind: 'conta', name, v, day, first: '2026-01', off: false, paid: { '2027-01': `2027-01-${String(day).padStart(2, '0')}` }, ...x }), marcada = (f, d = H) => ({ ...f, paid: { ...f.paid, [M]: d } });
const mundo = (fixed, v, n, x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 5600, day: 5 }], ws: 1, rules: {}, closes: {} }, fixed, goals: [], plan: [], entries: [{ id: 'm', d: H, v, g: 'casa', n, t: 'out', ...x }], of: {} });
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) }), mes = (e, ym = M) => c(monthPace(ctx(e), ym, H).left), semana = (e) => c(weekInfo(ctx(e), H, H).sobra);
const resp = (e, r) => { const s = responderJaEntrou(e, jaEntrou(e)[0], r, { today: H, agora: 9 }); assert.ok(s); for (const [id, d] of [['fixed', { items: s.fixed }], [`m-${M}`, { entries: s.entries }]]) assert.deepEqual(conferirDoc(id, d).fora, []); return s; };
/** Pergunta por `id`, com `certo` no mês; "É o mesmo" não muda o número e paga a conta; "É outro" desconta os dois (`outro`) e não pergunta mais. */
const confere = (e, id, certo, outro, ym = M) => {
  const q = jaEntrou(e); assert.deepEqual([q.map((x) => [x.conta, x.ym]), mes(e)], [[[id, ym]], certo]);
  const s = resp(e, 'mesmo'); assert.deepEqual([mes(s), jaEntrou(s), !!s.fixed.find((f) => f.id === id).paid[ym]], [certo, [], true]); if (!q[0].dif) assert.equal(semana(s), semana(e)); // com valor diferente, a diferença passa da semana para o resto do mês (já era assim)
  let o = resp(e, 'outro'); assert.equal(jaEntrou(o).some((x) => x.conta === id), false); if (jaEntrou(o).length) o = resp(o, 'outro'); assert.deepEqual([mes(o), jaEntrou(o)], [outro, []]);
};

test('SB-1: duas contas com uma palavra igual e o lançamento com o nome de uma, com outro valor: conta uma vez e pergunta por ela, sem banco', () => {
  const plano = [conta('s', 'Plano saúde', 187, 10), conta('c', 'Plano celular', 90, 10)];
  confere(mundo(plano, 99, 'Plano celular'), 'c', 5314, 5224); // 5.600 - 187 - 99
  confere(mundo([marcada(conta('n', 'Academia natação', 85, 10)), conta('a', 'Academia', 118, 10)], 124.9, 'Academia'), 'a', 5390.1, 5272.1); // 5.600 - 85 - 124,90
  confere(mundo([marcada(conta('s', 'Seguro casa', 200, 10)), marcada(conta('c', 'Seguro carro', 300, 10))], 340, 'Seguro carro'), 'c', 5060, 4760); // 5.600 - 200 - 340
  for (const l of [plano, [...plano].reverse()]) assert.equal(jaEntrou(mundo(l, 99, 'Plano celular'))[0].conta, 'c', 'a ordem das contas não muda');
  confere(mundo([conta('s', 'Saúde', 187, 10), conta('c', 'Celular', 90, 10)], 99, 'Celular'), 'c', 5314, 5224); // o controle da Bia
  confere(mundo(plano, 90, 'Plano celular'), 'c', 5323, 5233); // valor igual
});
test('SB-1: o nome vale mais do que o valor de outra conta com a mesma palavra; e só a palavra em comum pergunta pela de valor mais perto', () => {
  assert.equal(jaEntrou(mundo([conta('s', 'Seguro casa', 340, 10), conta('c', 'Seguro carro', 300, 10)], 340, 'Seguro carro'))[0].conta, 'c');
  assert.equal(jaEntrou(mundo([conta('s', 'Seguro casa', 200, 10), conta('c', 'Seguro carro', 300, 10)], 340, 'Seguro'))[0].conta, 'c');
  const e = mundo([conta('s', 'Plano saúde', 187, 10), conta('c', 'Plano celular', 90, 10)], 99, 'Plano celular'); e.entries.push({ id: 'o', d: H, v: 195.9, g: 'saude', n: 'Plano saúde', t: 'out' });
  assert.deepEqual([jaEntrou(e).map((q) => q.conta).sort(), mes(e)], [['c', 's'], 5305.1], 'os dois lançados: 5.600 - 99 - 195,90');
});
test('SB-1: palavra a mais é outra compra, como antes; o nome do mês não conta como palavra', () => {
  const seg = [conta('s', 'Seguro casa', 200, 10), conta('c', 'Seguro carro', 300, 10)]; for (const n of ['Seguro casa vistoria', 'Seguro acessório']) { const e = mundo(seg, 80, n); assert.deepEqual([jaEntrou(e), mes(e)], [[], 5020], n); }
  confere(mundo(seg, 340, 'Seguro carro fevereiro'), 'c', 5060, 4760);
});
test('SB-2: conta em aberto no mês e lançamento com o nome dela: pergunta em qualquer dia, vencida ou adiantada; a semana e o mês contam uma vez', () => {
  for (let dia = 1; dia <= 28; dia++) { const e = mundo([conta('l', 'Luz', 187, dia)], 187, 'Luz'); confere(e, 'l', 5413, 5226); assert.equal(semana(e), 1353.25, `vence dia ${dia}`); }
  for (const dia of [3, 16, 25]) { confere(mundo([conta('l', 'Luz', 187, dia)], 230, 'Conta de luz'), 'l', 5370, 5183); confere(mundo([conta('s', 'Plano saúde', 187, dia), conta('c', 'Plano celular', 90, dia)], 99, 'Plano celular'), 'c', 5314, 5224); }
});
test('SB-2: paga com atraso depois da virada pergunta pela do mês passado; marcada à mão no dia em que foi lançada também conta uma vez', () => {
  const e = mundo([conta('l', 'Luz', 187, 28, { paid: {} })], 187, 'Luz', { d: '2027-02-02' }); assert.deepEqual([jaEntrou(e).map((q) => q.ym), mes(e)], [['2027-01'], 5413]);
  const v = mundo([conta('l', 'Luz', 187, 25, { paid: {} })], 187, 'Luz', { d: '2027-02-04' }); assert.deepEqual([jaEntrou(v).map((q) => q.ym), mes(v)], [['2027-01'], 5413]);
  confere(mundo([marcada(conta('l', 'Luz', 187, 3))], 187, 'Luz'), 'l', 5413, 5226);
});
test('SB-2: longe do vencimento, o que não tem o nome da conta, ou tem palavra a mais e outro valor, segue sendo gasto, sem pergunta', () => {
  const luz = [conta('l', 'Luz', 187, 25)], sai = (e, v) => assert.deepEqual([jaEntrou(e), mes(e)], [[], c(5413 - v)]);
  sai(mundo(luz, 187, 'Mercado'), 187); sai(mundo(luz, 187, ''), 187); sai(mundo(luz, 30, 'Luz de leitura'), 30); sai(mundo(luz, 190, 'Luz de leitura'), 190);
  sai(mundo([marcada(conta('l', 'Luz', 187, 25), '2027-02-01')], 187, 'Luz'), 187); // já paga, em outro dia: é outro gasto
  sai(mundo(luz, 187, 'Luz', { inst: 'x' }), 187); // compra parcelada já anda com a parcela
});
