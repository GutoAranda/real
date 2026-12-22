// C4 (rodada calmo): a tela grava conta, renda e meta pelas funções que não refazem semana que já terminou (OF-R4-A1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const APP = readFileSync(new URL('./app.js', import.meta.url), 'utf8').split('/* ---------- demonstração')[0];

test('C4: nenhuma escrita direta em conta, meta ou renda na tela (só setFixed, setGoal, setIncome, remove*, payFixed e desfazer)', () => {
  for (const re of [/S\.(fixed|goals)\.items\.(push|splice|unshift)\(/, /S\.(fixed|goals)\.items\[[^\]]+\]\s*=[^=]/, /(takeOut|putBack)\(S\.(fixed|goals)\.items/, /\.income\s*=\s*SH\.list/]) assert.ok(!re.test(APP), String(re));
  for (const m of APP.matchAll(/S\.(?:fixed|goals)\.items = (\w+)/g)) assert.ok(['setFixed', 'removeFixed', 'setGoal', 'removeGoal', 'payFixed', 'repoe', 'r', 'e'].includes(m[1]), m[0]);
});
