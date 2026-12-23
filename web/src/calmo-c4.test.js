// C4 (rodada calmo): a tela grava conta, renda e meta pelas funções que não refazem semana que já terminou (OF-R4-A1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const APP = readFileSync(new URL('./app.js', import.meta.url), 'utf8').split('/* ---------- demonstração')[0];

test('C4: nenhuma escrita direta em conta, meta ou renda na tela (só setFixed, setGoal, setIncome, remove*, payFixed, unpayFixed, contaSegue e desfazer)', () => {
  for (const re of [/S\.(fixed|goals)\.items\.(push|splice|unshift)\(/, /S\.(fixed|goals)\.items\[[^\]]+\]\s*=[^=]/, /(takeOut|putBack)\(S\.(fixed|goals)\.items/, /\.income\s*=\s*SH\.list/]) assert.ok(!re.test(APP), String(re));
  for (const m of APP.matchAll(/S\.(?:fixed|goals)\.items = (\w+)/g)) assert.ok(['setFixed', 'removeFixed', 'setGoal', 'removeGoal', 'payFixed', 'unpayFixed', 'contaSegue', 'repoe', 'r', 'e'].includes(m[1]), m[0]);
});

/* ---------- contas de apoio das telas ---------- */
import { custo, fechaSoma, mudaSemanas } from './calmo-telas.js';
import { setFixed, setGoal, weekInfo, monthPace } from './logic.js';
import { filaNaSemana, filaNoMes } from './of.js';

test('C4: o que sai arredonda para cima, sem erro de ponto flutuante', () => {
  assert.deepEqual([39.9, 40, 0.01, 0, 1234.005, 240.1 + 0.2, undefined].map(custo), [40, 40, 1, 0, 1235, 241, 0]);
  assert.ok(!Object.is(custo(0), -0));
  assert.equal(fechaSoma([40, 34], 74), true); assert.equal(fechaSoma([34, 34], 67), false);
});

const cfg = { income: [{ id: 'i', v: 3100 }], ws: 1, closes: { '2026-12-07': { to: 'zero', at: '2026-12-14' } } }, base = { cfg, fixed: [], goals: [], plan: [], entries: [] }, H = '2026-12-22';
const fx = (o) => ({ id: 'f', kind: 'conta', name: 'x', v: 320, day: 15, first: '2026-12', off: false, paid: {}, ...o });
const troca = (a, o, hoje) => ({ ...a, fixed: setFixed(a, fx(o), hoje) });
/** Quanto cada semana muda de verdade, pela mesma conta que a Semana mostra. */
const real = (a, b, hoje, k) => Math.round((weekInfo(a, k, hoje).allow - weekInfo(b, k, hoje).allow) * 100) / 100;

test('C4: o efeito diz a verdade da semana de hoje, do resto do mês e dos meses seguintes', () => {
  const b = troca(base, {}, H), m = mudaSemanas(base, b, H, '2026-12');
  assert.equal(m.agora, 203.64, '320 nos 11 dias de 21 a 31/12, 7 deles nesta semana'); assert.equal(m.agora, real(base, b, H, H), 'é o que a Semana mostra');
  assert.equal(m.so, false, 'a semana de 28/12 ainda toca dezembro'); assert.deepEqual(m.trechos, [{ ym: '2026-12', ate: '2026-12', v: 203.64 }, { ym: '2027-01', ate: null, v: 72.26 }], '320 x 7 / 31');
  assert.equal(custo(m.trechos[1].v), 73);
  const novo = { ...base, cfg: { ...cfg, closes: {} } };
  assert.equal(mudaSemanas(novo, troca(novo, {}, H), H).agora, 72.26, 'na primeira configuração vale para o mês inteiro');
  const g = { ...base, goals: setGoal(base, { id: 'g', name: 'y', target: 1800, saved: 0, pm: 150, due: '', log: [], ini: '2026-12' }, H) };
  assert.equal(custo(mudaSemanas(base, g, H).trechos[1].v), 34, '150 x 7 / 31');
  const mar = mudaSemanas(base, troca(base, { first: '2027-03' }, H), H, '2027-03').trechos;
  assert.deepEqual(mar.map((x) => [x.ym, x.ate, x.v]), [['2026-12', '2026-12', 0], ['2027-01', '2027-02', 0], ['2027-03', null, 72.26]], 'conta que só começa em março');
});

test('C4-B1: as outras semanas do mês e os meses até a conta começar entram no efeito', () => {
  const Q = '2027-01-13', c = { ...base, cfg: { ...cfg, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11' } } } }, v = (m) => m.trechos.map((x) => x.v), J = ['2027-01-11', '2027-01-18', '2027-01-25'];
  const uma = troca(c, { kind: 'parcela', v: 310, day: 20, first: '2027-01', n: 1 }, Q);
  assert.deepEqual(J.map((k) => real(c, uma, Q, k)), [103.33, 103.33, 103.33]); assert.deepEqual(v(mudaSemanas(c, uma, Q, '2027-01')), [103.33, 0]);
  const era = { ...c, fixed: [fx({ v: 310, first: '' })] }, abril = troca(era, { v: 310, first: '2027-04' }, Q), m = mudaSemanas(era, abril, Q, '2027-04');
  assert.deepEqual(m.trechos, [{ ym: '2027-01', ate: '2027-01', v: -103.33 }, { ym: '2027-02', ate: '2027-03', v: -77.5 }, { ym: '2027-04', ate: null, v: 0 }]);
  assert.equal(real(era, abril, Q, '2027-02-08'), -77.5); assert.equal(real(era, abril, Q, '2027-04-05'), 0);
  const dez = { ...c, fixed: [fx({ kind: 'parcela', v: 310, first: '2026-12', n: 2 })] };
  assert.deepEqual(v(mudaSemanas(dez, troca(dez, { kind: 'parcela', v: 620, first: '2026-12', n: 2 }, Q), Q, '2026-12')), [103.33, 0]);
  const meta = { ...c, goals: setGoal(c, { id: 'g', name: 'y', target: 300, saved: 0, pm: 300, due: '', log: [], ini: '2027-01' }, Q) };
  assert.deepEqual(v(mudaSemanas(c, meta, Q)), [100, 0]);
  // Só o fim muda (de 3 para 6 parcelas): nada até lá, e o primeiro mês em que muda aparece.
  const tres = { ...c, fixed: [fx({ kind: 'parcela', first: '2027-01', n: 3 })] }, seis = mudaSemanas(tres, troca(tres, { kind: 'parcela', first: '2027-01', n: 6 }, Q), Q, '2027-07').trechos;
  assert.deepEqual(seis.map((x) => [x.ym, x.ate, x.v > 0]), [['2027-01', '2027-01', false], ['2027-02', '2027-03', false], ['2027-04', '2027-06', true], ['2027-07', null, false]]);
  assert.equal(mudaSemanas(c, uma, '2027-01-27', '2027-01').so, true, 'última semana de janeiro');
});

test('C4-T2: o Mês desconta o gasto do banco sem resposta, como a Semana', () => {
  const Q = '2027-01-13', q = (o) => ({ id: 'q', d: '2027-01-08', t: 'out', v: 100, m: 'grupo', ...o }), of = (...fila) => ({ fila }), c = { ...base, entries: [{ d: '2027-01-05', v: 50, t: 'out' }] };
  const p = monthPace({ ...c, conferirMes: (ym) => filaNoMes(of(q({ v: 114.9 }), q({ m: 'meu', v: 999 }), q({ t: 'in', v: 500 }), q({ d: '2026-12-30' })), ym) }, '2027-01', Q), sem = monthPace(c, '2027-01', Q);
  assert.deepEqual([p.conferir, p.spent, p.left], [114.9, 164.9, 2935.1]); assert.equal(sem.conferir, 0);
  assert.equal(Math.round((sem.ahead - p.ahead) * 100), 11490);
  // Plano (C7-01): o gasto pesa inteiro, na semana e no Mês; na semana, o plano sugerido deixa de ser separado até a resposta.
  const plan = [{ id: 'p', d: '2027-01-08', v: 60 }], o = of(q({ m: 'plano_valor', p: 'p' }));
  assert.deepEqual(filaNaSemana(o, '2027-01-04', '2027-01-10', plan), { conferir: 100, fora: 0, n: 1, planos: ['p'] }); assert.equal(filaNoMes(o, '2027-01'), 100); assert.equal(filaNoMes(of(q({ m: 'plano_qual' })), '2027-01'), 100);
  // Conta: o valor normal já saiu do mês.
  assert.equal(filaNoMes(of(q({ m: 'fixa_valor', fi: 'f' })), '2027-01', [fx({ v: 80 })]), 20);
});
