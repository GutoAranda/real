// LEO-17: sem internet, sair pode levar meio minuto. O que outra aba guarda nesse tempo não estava no aviso e não se perde.
// Regras puras (logic.js). No navegador, com os três apps: node scripts/tres-apps.cjs --so saida (casos LEO-17).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TAB_COPY, retratoDaSaida, semOsAceitos, separaPelaHora } from './logic.js';

const AGORA = Date.UTC(2026, 11, 23), JAN = 'm-2027-01';
const mes = (...ids) => ({ entries: ids.map((id) => ({ id, d: '2027-01-05', v: 12.34, g: 'x', t: 'out' })) });
const fila = (n, docs, at = AGORA) => [TAB_COPY + n, { uid: 'u-a', at, pend: Object.keys(docs), docs }];
const copia = (pend, months, o = {}) => ({ uid: 'u-a', pend, cfg: { ws: 1 }, months, ...o });

test('LEO-17: nada mudou desde o aviso: tudo some, também quando a ordem dos campos mudou', () => {
  const c = copia([JAN], { '2027-01': mes('visto') }), f = [fila('b', { [JAN]: mes('visto') })], visto = retratoDaSaida(c, f, 'u-a', AGORA);
  assert.deepEqual(semOsAceitos(c, f, visto, AGORA), { copy: null, items: [[`${TAB_COPY}b`, null]] });
  const outra = [fila('b', { [JAN]: { entries: [{ t: 'out', g: 'x', v: 12.34, d: '2027-01-05', id: 'visto' }] } })]; assert.deepEqual(semOsAceitos(null, outra, visto, AGORA).items, [[`${TAB_COPY}b`, null]]);
});
test('LEO-17: lançamento novo na outra aba durante a saída fica; o que a conta já tem e o que foi visto saem', () => {
  const antes = copia(['plan'], {}, { plan: { items: [{ id: 'p' }] } }), visto = retratoDaSaida(antes, [], 'u-a', AGORA);
  const depois = copia(['plan', JAN], { '2027-01': mes('novo'), '2026-12': mes('ja-na-conta') }, { plan: { items: [{ id: 'p' }] } });
  const r = semOsAceitos(depois, [fila('b', { plan: { items: [{ id: 'p' }] }, [JAN]: mes('novo') }), fila('c', { [JAN]: mes('novo') })], visto, AGORA);
  assert.deepEqual(r.copy, { uid: 'u-a', pend: [JAN], wait: 1, at: AGORA, months: { '2027-01': mes('novo') } });
  assert.deepEqual(r.items, [[`${TAB_COPY}b`, { uid: 'u-a', at: AGORA, pend: [JAN], docs: { [JAN]: mes('novo') } }]], 'a fila só com coisa nova não é mexida');
});
test('LEO-17: o mesmo mês com um lançamento a mais não é o que o aviso mostrou: o mês fica inteiro', () => {
  const visto = retratoDaSaida(null, [fila('b', { [JAN]: mes('visto') })], 'u-a', AGORA);
  assert.deepEqual(semOsAceitos(null, [fila('b', { [JAN]: mes('visto', 'novo') })], visto, AGORA), { copy: null, items: [] });
});
test('LEO-17: retrato vazio não apaga nada do que espera; outra conta não entra; fila torta ou vencida sai; nada é alterado', () => {
  const c = copia([JAN], { '2027-01': mes('a') }), f = [fila('b', { [JAN]: mes('a') }), [`${TAB_COPY}t`, 'torta'], fila('v', { [JAN]: mes('a') }, AGORA - 31 * 864e5)], era = JSON.stringify([c, f]);
  const r = semOsAceitos(c, f, [], AGORA); assert.deepEqual(r.copy.pend, [JAN]); assert.deepEqual(r.items, [[`${TAB_COPY}t`, null], [`${TAB_COPY}v`, null]]); assert.equal(JSON.stringify([c, f]), era);
  assert.deepEqual(retratoDaSaida(c, f, 'u-b', AGORA), []); assert.deepEqual(retratoDaSaida(c, f, '', AGORA), []); assert.deepEqual(semOsAceitos(null, null, null, AGORA), { copy: null, items: [] });
});
test('LEO-17: a aba que sai porque outra apertou Sair separa a própria fila pela hora do aviso; sem hora, fica', () => {
  assert.deepEqual(separaPelaHora(['cfg', 'plan', JAN, 'of'], new Map([['cfg', 100], ['plan', 200], [JAN, 201]]), 200), { antes: ['cfg', 'plan'], depois: [JAN, 'of'] });
  assert.deepEqual(separaPelaHora(['cfg'], new Map([['cfg', 1]]), undefined), { antes: [], depois: ['cfg'] });
});
test('LEO-17: no app, o retrato é tirado antes de contar, e o documento a caminho da conta segue contando como não enviado', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /const ret = retrato\(\);[^\n]*\n\s*const fora = await pendingInOtherTabs\(before\)/); assert.match(app, /return signOut\(shown\.ret\);/);
  assert.match(app, /dirty\.delete\(id\); sending = id;/); assert.match(app, /pend: \[\.\.\.porEnviar\(\)\]/); assert.match(app, /n: porEnviar\(\)\.size \}/);
});
