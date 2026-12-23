// DECISAO-2: o que o banco trouxe e o que o dono lançou à mão, sem conta, com a tolerância da conta (5% ou R$ 2, até 5 dias). Dados fictícios.
// Semana de 1.050 = 4.650 / 31 x 7. Banco 116,37, à mão 118: esperando e "É o mesmo", 1.050 - 116,37 = 933,63; "É outro", 1.050 - 234,37 = 815,63.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, monthPace, closeWeek } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, responderJaEntrou, responder, pergunta } from './of.js';
import { semGemeos, limparApagados } from './of-tela.js';

const H = '2027-01-13', D = '2027-01-12', R = { today: H, agora: 9 }, tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const vazio = (x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: { 'padaria exemplo': 'comida' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
const rev = (e) => casarFila(semGemeos(limparApagados(e), H), { today: H }), ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (m) => bancoNoMes(e, m) });
const chega = (e, n = 1, x = {}) => rev(aplicar(e, decidir(e, [{ of: tx(n), d: D, v: 116.37, dir: 'out', desc: 'LOJA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x }], { today: H }), R).estado);
const lanca = (e, x = {}) => rev({ ...e, entries: [...e.entries, { id: 'm', d: D, v: 118, g: 'compras', n: '', t: 'out', ...x }] }), sobra = (e) => weekInfo(ctx(e), H, H).sobra;
const responde = (e, r) => { for (let i = 0; i < 6; i++) { const f = e.of.fila[0], q = jaEntrou(e)[0]; if (!f && !q) return e; e = f ? rev(responder(e, f.id, f.m !== 'dup' ? (f.t === 'in' ? { tipo: 'renda', modo: 'extra' } : { tipo: 'grupo', g: 'compras' }) : r === 'mesmo' ? { tipo: 'mesmo', entry: pergunta(e, f.id, R).sug.entries[0] } : { tipo: 'outro' }, R).estado) : rev(responderJaEntrou(e, q, r, R)); } assert.fail('pergunta sem fim'); };

test('DECISAO-2: 116,37 do banco e 118 à mão contam uma vez até a resposta, nas duas ordens, com ou sem grupo ensinado', () => {
  for (const desc of ['LOJA EXEMPLO', 'PADARIA EXEMPLO']) for (const o of ['bm', 'mb']) {
    const e = o === 'bm' ? lanca(chega(vazio(), 1, { desc })) : chega(lanca(vazio()), 1, { desc }), q = `${desc} ${o}`;
    assert.deepEqual([sobra(e), e.of.fila.length + jaEntrou(e).length, e.entries.filter((x) => x.of && x.ofm).length], [933.63, 1, 0], q); assert.equal(monthPace(ctx(e), '2027-01', H).spent, 116.37, q); assert.equal(closeWeek(ctx(e), H, { to: 'zero', today: '2027-01-19' }).v, 933.63, q);
    const m = responde(e, 'mesmo'), x = responde(e, 'outro'); assert.deepEqual([sobra(m), m.entries.map((y) => [y.id, y.v, y.of])], [933.63, [['m', 116.37, tx(1)]]], q); assert.deepEqual([sobra(x), x.entries.length], [815.63, 2], q);
  }
});
test('DECISAO-2: os limites: 5% ou R$ 2 do valor do banco, até 5 dias, mesmo sentido', () => {
  const n = (v, m, x = {}) => { const e = lanca(chega(vazio(), 1, { v }), { v: m, ...x }); return e.of.fila.filter((f) => f.m === 'dup').length + jaEntrou(e).length; };
  assert.deepEqual([[100, 105], [100, 105.01], [100, 95], [100, 94.99], [30, 32], [30, 32.01], [30, 28], [30, 27.99]].map(([v, m]) => n(v, m)), [1, 0, 1, 0, 1, 0, 1, 0]);
  assert.deepEqual([n(100, 104, { d: '2027-01-07' }), n(100, 104, { d: '2027-01-06' }), n(100, 104, { t: 'in' })], [1, 0, 0]);
});
test('DECISAO-2: um para um, e o de valor igual ganha do parecido', () => {
  const e = chega(chega(lanca(vazio()), 1), 2, { v: 118, d: '2027-01-11' }); assert.equal(sobra(e), 1050 - 118 - 116.37); assert.equal(sobra(responde(e, 'outro')), 1050 - 118 - 118 - 116.37);
});
test('DECISAO-2: a entrada à mão e a do banco: uma vez até a resposta', () => {
  const e = chega(lanca(vazio(), { t: 'in', g: '' }), 1, { dir: 'in', op: 'PIX', desc: 'PIX RECEBIDO MARIA EXEMPLO' }); assert.deepEqual([sobra(e), e.of.fila[0].m], [1168, 'dup']); assert.equal(sobra(responde(e, 'mesmo')), 1166.37); assert.equal(sobra(responde(e, 'outro')), 1284.37);
});
test('DECISAO-2: a conta que o banco pagou continua entrando sozinha, e o plano fica com um gasto só', () => {
  const luz = vazio({ fixed: [{ id: 'luz', kind: 'conta', name: 'Luz', v: 116, day: 12, first: '2026-01', off: false, paid: {} }] }), e = chega(lanca(luz), 1, { desc: 'LUZ EXEMPLO' }); assert.equal(e.of.visto[tx(1)].k, 'fx'); assert.equal(jaEntrou(e).length, 1);
  const p = vazio({ plan: [{ id: 'p', src: 'livre', name: 'Loja', d: D, v: 116.37, g: 'comida' }] }), z = chega(lanca(p), 1, { desc: 'PADARIA EXEMPLO' }); assert.equal(sobra(z), 933.63); assert.equal(sobra(responde(z, 'mesmo')), 933.63);
});
