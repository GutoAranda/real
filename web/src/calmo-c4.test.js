// C4 (rodada calmo): a tela grava conta, renda e meta pelas funções que não refazem semana que já terminou (OF-R4-A1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const APP = readFileSync(new URL('./app.js', import.meta.url), 'utf8').split('/* ---------- demonstração')[0];

test('C4: nenhuma escrita direta em conta, meta ou renda na tela (só setFixed, setGoal, setIncome, remove*, payFixed e desfazer)', () => {
  for (const re of [/S\.(fixed|goals)\.items\.(push|splice|unshift)\(/, /S\.(fixed|goals)\.items\[[^\]]+\]\s*=[^=]/, /(takeOut|putBack)\(S\.(fixed|goals)\.items/, /\.income\s*=\s*SH\.list/]) assert.ok(!re.test(APP), String(re));
  for (const m of APP.matchAll(/S\.(?:fixed|goals)\.items = (\w+)/g)) assert.ok(['setFixed', 'removeFixed', 'setGoal', 'removeGoal', 'payFixed', 'repoe', 'r', 'e'].includes(m[1]), m[0]);
});

/* ---------- contas de apoio das telas ---------- */
import { custo, fechaSoma, mudaSemanas } from './calmo-telas.js';
import { setFixed, setGoal, weekInfo } from './logic.js';

test('C4: o que sai arredonda para cima, sem erro de ponto flutuante', () => {
  assert.deepEqual([39.9, 40, 0.01, 0, 1234.005, 240.1 + 0.2, undefined].map(custo), [40, 40, 1, 0, 1235, 241, 0]);
  assert.ok(!Object.is(custo(0), -0));
  assert.equal(fechaSoma([40, 34], 74), true); assert.equal(fechaSoma([34, 34], 67), false);
});

test('C4: "diminui por semana" diz a verdade da semana de hoje, que pesa mais, e a das semanas seguintes', () => {
  const cfg = { income: [{ id: 'i', v: 3100 }], ws: 1, closes: { '2026-12-07': { to: 'zero', at: '2026-12-14' } } }, a = { cfg, fixed: [], goals: [], plan: [], entries: [] }, H = '2026-12-22';
  const b = { ...a, fixed: setFixed(a, { id: 'f', kind: 'conta', name: 'x', v: 320, day: 15, first: '2026-12', off: false, paid: {} }, H) }, m = mudaSemanas(a, b, H, '2026-12');
  assert.equal(m.agora, 203.64, '320 nos 11 dias de 21 a 31/12, 7 deles nesta semana'); assert.equal(m.agora, Math.round((weekInfo(a, H, H).allow - weekInfo(b, H, H).allow) * 100) / 100, 'é o que a Semana mostra');
  assert.deepEqual([m.depois, custo(m.depois), m.ym], [72.26, 73, '2027-01'], '320 x 7 / 31');
  const novo = { ...a, cfg: { ...cfg, closes: {} } }, c = { ...novo, fixed: setFixed(novo, b.fixed[0], H) };
  assert.equal(mudaSemanas(novo, { ...c, fixed: c.fixed.map(({ was, ...f }) => f) }, H).agora, 72.26, 'na primeira configuração vale para o mês inteiro');
  const g = { ...a, goals: setGoal(a, { id: 'g', name: 'y', target: 1800, saved: 0, pm: 150, due: '', log: [], ini: '2026-12' }, H) };
  assert.equal(custo(mudaSemanas(a, g, H).depois), 34, '150 x 7 / 31');
  assert.equal(mudaSemanas(a, { ...a, fixed: [{ id: 'f', kind: 'conta', v: 320, day: 1, first: '2027-03' }] }, H, '2027-03').ym, '2027-03', 'conta que só começa em março');
});
