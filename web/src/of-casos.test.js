// Casos da revisão do Open Finance (QA, segurança e design), um bloco por achado, com o id da ordem de correção.
// É o "arquivo de casos" que a revisão pediu (web/src/of-casos.js): roda no `npm test`. Só dados fictícios.
// Os casos de tela (toque, folha, captura) estão em entregas/open-finance/qa/reproduzir.cjs e scripts/conferir-of.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidir, aplicar, responder, filaNaSemana } from './of.js';
import { conferirDoc } from './backup.js';

export const HOJE = '2027-01-20', CONTA = 'aaaaaaaaaaa1', POUPANCA = 'aaaaaaaaaaa2', CARTAO = 'bbbbbbbbbbb1';
export const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let seq = 50000;
/** Uma linha de banco fictícia. */
export const L = (d, v, desc, x = {}) => ({ of: x.id || uuid(seq++), d, v, dir: x.dir || 'out', desc, st: x.st || 'ok', op: x.op || '', parc: x.parc || null, meu: !!x.meu, amb: !!x.amb, ref: x.ref || CONTA, tipo: x.tipo || ((x.ref || CONTA) === CARTAO ? 'cartao' : 'conta') });
export const base = (extra = {}) => ({
  cfg: { income: [{ id: 'i1', name: 'Salário', v: 7000, day: 5 }], rules: { 'mercado exemplo ltda': 'mercado', 'padaria exemplo': 'mercado' }, fixAlias: {}, ws: 1, closes: {} },
  fixed: [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200, day: 5, first: '', paid: {} }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: 22, first: '', paid: {} }],
  goals: [], plan: [], entries: [], of: { ini: '2027-01-01', obs: false, cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...extra,
});
export const roda = (e, rows, opts = {}) => aplicar(e, decidir(e, rows, { today: HOJE, ...opts }), { today: HOJE, agora: 5000, ...opts });
const SEM = ['2027-01-18', '2027-01-24'];

/* ---------- OF-C01 (B1): fixa com valor diferente, na fila, não sai inteira do Livre ---------- */

test('OF-C01 (B1): fixa de R$ 240,00 que chega a R$ 296,40 pesa só R$ 56,40 enquanto espera na fila', () => {
  const e = roda(base(), [L('2027-01-20', 296.4, 'CONTA LUZ E INTERNET EXEMPLO', { op: 'BOLETO' })]).estado;
  assert.deepEqual([e.of.fila[0].m, e.of.fila[0].fi], ['fixa_valor', 'f2']);
  assert.equal(conferirDoc('of', e.of).fora.length, 0, 'o item com a fixa anotada passa pelo validador do documento');
  assert.deepEqual(filaNaSemana(e.of, ...SEM, e.plan, e.fixed), { conferir: 56.4, fora: 0, aprovar: 0, n: 1 }, 'os R$ 240,00 já saíram do mês em Fixas');
  // Invariante: o que pesa antes da resposta é o mesmo que a resposta "É, só neste mês" tira do mês (o valor pago menos a fixa).
  const r = responder(e, e.of.fila[0].id, { tipo: 'fixa', id: 'f2', ym: '2027-01' }, { today: HOJE }).estado;
  assert.equal(r.fixed[1].pv['2027-01'], 296.4); assert.equal(Math.round((r.fixed[1].pv['2027-01'] - r.fixed[1].v) * 100), 5640);
  assert.deepEqual(filaNaSemana(r.of, ...SEM, r.plan, r.fixed), { conferir: 0, fora: 0, aprovar: 0, n: 0 });
});

test('OF-C01 (B1): bordas: abaixo do valor não pesa; fixa que sumiu pesa inteira; "qual das fixas?" não pesa', () => {
  const menos = roda(base(), [L('2027-01-20', 150, 'CONTA LUZ E INTERNET EXEMPLO')]).estado;
  assert.equal(menos.of.fila[0].m, 'fixa_valor');
  assert.equal(filaNaSemana(menos.of, ...SEM, [], menos.fixed).conferir, 0, 'veio abaixo: nada a descontar além do que Fixas já tirou');
  const e = roda(base(), [L('2027-01-20', 296.4, 'CONTA LUZ E INTERNET EXEMPLO')]).estado;
  assert.equal(filaNaSemana(e.of, ...SEM, [], []).conferir, 296.4, 'fixa apagada: o valor inteiro é gasto que espera resposta');
  assert.equal(filaNaSemana(e.of, ...SEM, [], [{ ...e.fixed[1], off: true }]).conferir, 296.4, 'fixa desligada não tira nada do mês');
  const duas = base(); duas.fixed = [{ id: 'a', kind: 'conta', name: 'Seguro carro', v: 100, day: 20, first: '', paid: {} }, { id: 'b', kind: 'conta', name: 'Seguro casa', v: 100, day: 20, first: '', paid: {} }];
  const q = roda(duas, [L('2027-01-20', 100, 'SEGURO EXEMPLO SA')]).estado;
  assert.equal(q.of.fila[0].m, 'fixa_qual');
  assert.deepEqual(filaNaSemana(q.of, ...SEM, [], q.fixed), { conferir: 0, fora: 0, aprovar: 0, n: 1 }, 'o valor está dentro do que uma das duas já tirou do mês');
});

/* ---------- OF-C02: em "só observar" a fila não desconta do Livre ---------- */

test('OF-C02: só observando, o gasto que o Real lançaria (R$ 8,90) espera a aprovação fora da conta; com a automação ligada, o mesmo item já entrou', () => {
  const linhas = () => [L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { id: uuid(1) }), L('2027-01-19', 84.9, 'LOJA SEM REGRA', { id: uuid(2) }), L('2027-01-20', 500, 'TED MESMA TITULARIDADE', { id: uuid(3), meu: true })];
  const obs = base(); obs.of.obs = true;
  const o = roda(obs, linhas()).estado;
  assert.equal(o.entries.length, 0, 'nada entrou');
  assert.deepEqual(filaNaSemana(o.of, ...SEM, o.plan, o.fixed), { conferir: 0, fora: 584.9, aprovar: 8.9, n: 3 }, 'nenhum centavo sai do Livre antes de aprovar');
  const lig = roda(base(), linhas()).estado;
  assert.equal(lig.entries.length, 1, 'a padaria entrou e já conta como gasto');
  assert.deepEqual(filaNaSemana(lig.of, ...SEM, lig.plan, lig.fixed), { conferir: 84.9, fora: 500, aprovar: 0, n: 2 });
  // Invariante: nos dois modos, cada centavo de saída que chegou está em exatamente um lugar (lançado, a conferir, a aprovar ou fora).
  const soma = (e) => { const f = filaNaSemana(e.of, ...SEM, e.plan, e.fixed); return Math.round((e.entries.reduce((a, x) => a + x.v, 0) + f.conferir + f.fora + f.aprovar) * 100); };
  assert.equal(soma(o), 59380); assert.equal(soma(lig), 59380);
});
