// A fila "um pedido por vez" (DESIGN.md, seção 15) e os números sem centavos do visual calmo. Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { filaDaSemana, inteiro, paraDepois, contadoAte, podeFechar } from './fila.js';
import { weekView, setWeekFix } from './logic.js';

const V = (o = {}) => ({ when: 'cur', state: 'sobra', fix: null, closed: null, ...o });
const P = V({ when: 'past' });
const tipos = (r) => [r.topo ? 'topo' : r.pedido?.tipo ?? null, r.resto.map((x) => x.tipo)];

test('fila: a ordem é estourada, fechar, plano (o mais antigo antes) e banco; um só à vista', () => {
  const pend = [{ id: 'b', d: '2026-12-21' }, { id: 'a', d: '2026-12-15' }];
  const r = filaDaSemana({ v: V(), past: P, pend, banco: 5 });
  assert.deepEqual(tipos(r), ['fechar', ['plano', 'plano', 'banco']]);
  assert.deepEqual(r.resto.slice(0, 2).map((x) => x.p.id), ['a', 'b']);
  assert.equal(pend[0].id, 'b', 'a lista de quem chamou não muda de ordem');
  const e = filaDaSemana({ v: V({ state: 'passou', fix: { to: 'zero', chosen: false } }), past: P, pend, banco: 5 });
  assert.deepEqual(tipos(e), ['topo', ['fechar', 'plano', 'plano', 'banco']], 'estourada: o cartão de cima é o pedido e o resto espera');
  assert.deepEqual(tipos(filaDaSemana({ v: V(), banco: 5 })), ['banco', []]);
  assert.deepEqual(tipos(filaDaSemana({ v: V() })), [null, []]);
});

test('fila: semana já fechada não pede; a escolha feita tira o pedido e ele não volta quando o gasto aumenta', () => {
  assert.deepEqual(tipos(filaDaSemana({ v: V(), past: { ...P, closed: { to: 'zero' } } })), [null, []]);
  const hoje = '2026-12-22', c = (v, over) => ({ cfg: { ws: 1, income: [{ id: 'i', v: 3100, day: 5 }], over }, fixed: [], goals: [], plan: [], entries: [{ id: 'x', d: '2026-12-21', v, g: 'casa', t: 'out' }] });
  assert.equal(filaDaSemana({ v: weekView(c(750.4), hoje, hoje) }).topo, true);
  const over = setWeekFix(c(750.4), hoje, 'zero', hoje).over;
  assert.equal(filaDaSemana({ v: weekView(c(750.4, over), hoje, hoje) }).topo, false);
  assert.equal(filaDaSemana({ v: weekView(c(990, over), hoje, hoje) }).topo, false);
});

test('números sem centavos: sobra para baixo, falta para cima, igual ao `big` de weekView', () => {
  assert.deepEqual([87.93, 80.5, 0.99, 0, -20.4, -241.9, -0.01, 517.94, 0.29 * 100].map(inteiro), [87, 80, 0, 0, -21, -242, -1, 517, 29]);
});

test('"Para depois" mostra a primeira conta não paga e quantas mais', () => {
  assert.equal(paraDepois([]), null); assert.equal(paraDepois([{ id: 1, paid: true }]), null);
  assert.deepEqual(paraDepois([{ id: 1, paid: true }, { id: 2 }, { id: 3 }]), { f: { id: 2 }, mais: 1 });
});

test('banco contado até: a véspera da atualização, no máximo ontem', () => {
  assert.equal(contadoAte(new Date(2026, 11, 22, 9).toISOString(), '2026-12-22'), '2026-12-21');
  assert.equal(contadoAte(new Date(2026, 11, 21, 18).toISOString(), '2026-12-22'), '2026-12-20', 'sem atualização nova o texto não anda sozinho');
  assert.equal(contadoAte(new Date(2026, 11, 13, 18).toISOString(), '2026-12-22'), '2026-12-12');
  assert.equal(contadoAte(null, '2026-12-22'), null); assert.equal(contadoAte('x', '2026-12-22'), null);
});

test('fechar (D3): só na segunda, depois de o banco trazer o domingo; 24 h sem atualização liberam "Fechar assim mesmo"', () => {
  const fim = '2026-12-27', ini = '2026-11-22', em = (dia, h) => new Date(2026, 11, dia, h).toISOString();
  const sit = (today, quando) => podeFechar({ ini, ate: contadoAte(quando, today), fim, today });
  assert.equal(sit('2026-12-28', em(28, 6)), 'pode', 'segunda, atualizado hoje cedo: o domingo já veio');
  assert.equal(sit('2026-12-28', em(27, 23)), 'espera', 'segunda, atualizado no domingo à noite: o domingo ainda não fechou');
  assert.equal(sit('2026-12-28', null), 'espera');
  assert.equal(sit('2026-12-29', em(27, 23)), 'atraso', 'terça sem atualização nova');
  assert.equal(sit('2026-12-29', em(29, 6)), 'pode');
  assert.equal(sit('2027-01-05', em(20, 6)), 'atraso', 'banco parado há semanas não trava para sempre');
});

test('fechar: sem banco, e semana de antes de o banco ser ligado, fecham como sempre, sem espera', () => {
  assert.equal(podeFechar({ ini: '', ate: null, fim: '2026-12-27', today: '2026-12-28' }), 'pode');
  assert.equal(podeFechar({ ini: undefined, ate: null, fim: '2026-12-27', today: '2026-12-28' }), 'pode');
  assert.equal(podeFechar({ ini: '2026-12-28', ate: null, fim: '2026-12-27', today: '2026-12-28' }), 'pode');
  assert.equal(podeFechar({ ini: '2026-12-27', ate: null, fim: '2026-12-27', today: '2026-12-28' }), 'espera');
});

test('fila: "Esperar mais" manda o pedido de fechar para "e mais N", mesmo quando ele é o único', () => {
  assert.deepEqual(tipos(filaDaSemana({ v: V(), past: P, adiado: true })), [null, ['fechar']]);
  assert.deepEqual(tipos(filaDaSemana({ v: V(), past: P, banco: 2, pend: [{ id: 'a', d: '2026-12-15' }], adiado: true })), ['plano', ['banco', 'fechar']]);
});
