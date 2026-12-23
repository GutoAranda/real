// O que o Aranda e o Manga fazem com a cópia do Real (vizinhos.js) é o que o próprio Real faria (waitingCopy). Fictício.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COPY_WAIT_DAYS, waitingCopy } from './logic.js';
import { DIAS_DE_ESPERA, decidirCopia } from './vizinhos.js';

test('a cópia do Real enxugada por um vizinho é igual à que o Real enxuga', () => {
  assert.equal(DIAS_DE_ESPERA, COPY_WAIT_DAYS);
  const agora = Date.UTC(2026, 11, 23, 12), DIA = 864e5;
  const cheia = { uid: 'u-a', cfg: { a: 1 }, fixed: { items: [] }, goals: { items: [1] }, plan: null, of: { gem: {} }, months: { '2026-11': { entries: [] }, '2026-12': { entries: [1] } }, ext: { todos: [1] } };
  const filas = [[], ['cfg'], ['cfg', 'cfg', 'fixed'], ['plan'], ['plan', 'goals'], ['of', 'm-2026-12'], ['m-2025-01'], ['cfg', 'fixed', 'goals', 'plan', 'of', 'm-2026-11', 'm-2026-12']];
  const datas = [{}, { wait: 1, at: agora - 5 * DIA }, { wait: 1, at: agora - 30 * DIA }, { wait: 1, at: agora + DIA }, { wait: 1 }, { at: 5 }];
  for (const pend of filas) for (const d of datas) {
    const o = { ...cheia, ...d, pend }, dono = waitingCopy(o, agora), v = decidirCopia('real', JSON.stringify(o), agora);
    if (dono) assert.deepEqual(JSON.parse(v.faz === 'fica' ? JSON.stringify(o) : v.texto), dono); else assert.equal(v.faz, 'apaga');
    if (dono) assert.deepEqual(decidirCopia('real', JSON.stringify(dono), agora + DIA), { faz: 'fica' }, 'cópia já enxuta não é regravada');
  }
});
