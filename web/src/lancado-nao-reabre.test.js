// Item 7: lançar o item no Real, sem enviar, e mudar o valor no Aranda soltava a ligação com o lançamento: a semana descontava o gasto E o plano.
// Dados fictícios. Semana de 980 (4.340 / 31 x 7). O item do Aranda é montado como aplicarCustos grava lá: só `v` e `u` mudam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stampDoc, weekInfo, sameDoc } from './logic.js';
import { mesclar } from './of-tela.js';
import { conferirDoc } from './backup.js';

const T = 1_800_000_000_000, H = '2027-01-13', P = { id: 'ar-55', src: 'aranda', ref: 55, name: 'Pão', d: '2027-01-14', v: 23.7, u: T }, conta = { items: [P], u: T };
const muda = (doc, t, x) => stampDoc(doc, { ...doc, items: doc.items.map((p) => { const q = { ...p, ...x }; for (const k of Object.keys(q)) if (q[k] === undefined) delete q[k]; return q; }) }, t);
const aranda = (doc, t, v) => ({ ...doc, items: doc.items.map((p) => ({ ...p, v, u: t })), u: t });
const sobra = (doc, lancou = true) => weekInfo({ cfg: { income: [{ id: 'i', v: 4340, day: 5 }], ws: 1, closes: {} }, fixed: [], goals: [], plan: doc.items, entries: lancou ? [{ id: 'x1', d: H, v: 23.7, g: 'comida', t: 'out', plan: 'aranda' }] : [] }, H, H).sobra;
/** Nas duas ordens dá o mesmo, e mesclar de novo com qualquer dos lados não muda nada. */
const junta = (a, b) => { const m = mesclar('plan', a, b); assert.ok(sameDoc(m.items, mesclar('plan', b, a).items), 'ordem'); for (const x of [a, b]) assert.ok(sameDoc(mesclar('plan', m, x).items, m.items), 'de novo'); assert.equal(conferirDoc('plan', m).fora.length, 0); return m; };

test('item 7: lançado no Real sem enviar, valor mudado no Aranda depois: segue lançado, e a semana conta uma vez só', () => {
  const m = junta(muda(conta, T + 100, { entry: 'x1' }), aranda(conta, T + 200, 30)); assert.deepEqual([m.items[0].entry, sobra(m)], ['x1', 956.3], 'antes: solto, e 926,30');
  const antes = junta(muda(conta, T + 300, { entry: 'x1' }), aranda(conta, T + 200, 30)); assert.deepEqual([antes.items[0].entry, sobra(antes)], ['x1', 956.3]);
});
test('item 7: "não gastei" também não reabre', () => {
  const m = junta(muda(conta, T + 100, { skip: true }), aranda(conta, T + 200, 30)); assert.deepEqual([m.items[0].skip, sobra(m, false)], [true, 980]);
});
test('item 7: quem apaga o lançamento, ou desfaz o "não gastei", solta de verdade, e isso chega ao outro aparelho', () => {
  for (const [x, volta] of [[{ entry: 'x1' }, { entry: undefined }], [{ skip: true }, { skip: undefined }]]) {
    const feito = muda(conta, T + 100, x), solto = muda(feito, T + 200, volta), m = junta(feito, solto); assert.deepEqual([m.items[0].entry, m.items[0].skip, m.items[0].so, sobra(m, false)], [undefined, undefined, x.entry || 'skip', 956.3]);
    const n = junta(m, aranda(solto, T + 300, 30)); assert.equal(sobra(n, false), 950, 'o Aranda, que viu solto, volta a mandar no valor');
    const de = junta(muda(m, T + 400, { entry: 'x2' }), aranda(m, T + 500, 40)); assert.equal(de.items[0].entry, 'x2', 'lançado de novo: não reabre');
  }
});
test('item 7: em aberto dos dois lados, vale o mexido por último, como antes; documento torto não quebra', () => {
  assert.equal(junta(muda(conta, T + 100, { v: 50 }), aranda(conta, T + 200, 30)).items[0].v, 30); assert.equal(junta(muda(conta, T + 300, { v: 50 }), aranda(conta, T + 200, 30)).items[0].v, 50);
  assert.deepEqual(mesclar('plan', null, conta), conta); assert.deepEqual(mesclar('plan', conta, null), conta);
  for (const so of [5, {}, '<b>', '']) assert.equal(conferirDoc('plan', { items: [{ ...P, so }] }).fora.length, 1, JSON.stringify(so));
});

// LEO-7b: a marca de quem se soltou (`so`) dizia só o id. Religado ao MESMO lançamento (apagar e Desfazer), a marca antiga reabria o plano.
test('LEO-7b: lançado, solto e religado ao mesmo lançamento, com o Aranda mudando o valor depois: segue lançado, 956,30', () => {
  const feito = muda(conta, T + 100, { entry: 'x1' }), solto = muda(feito, T + 200, { entry: undefined }), de = muda(solto, T + 300, { entry: 'x1' });
  for (const visto of [conta, feito, solto]) for (const t of [T + 250, T + 400]) { const m = junta(de, aranda(visto, t, 30)); assert.deepEqual([m.items[0].entry, sobra(m)], ['x1', 956.3], `Aranda viu ${visto.items[0].entry || visto.items[0].so || 'aberto'}`); }
  // Solto de novo depois disso: aí solta de verdade.
  const outra = junta(muda(de, T + 500, { entry: undefined }), de); assert.deepEqual([outra.items[0].entry, sobra(outra, false)], [undefined, 956.3]);
});
test('LEO-7b: o mesmo com "não gastei": 980', () => {
  const feito = muda(conta, T + 100, { skip: true }), solto = muda(feito, T + 200, { skip: undefined }), de = muda(solto, T + 300, { skip: true });
  for (const visto of [conta, feito, solto]) for (const t of [T + 250, T + 400]) { const m = junta(de, aranda(visto, t, 30)); assert.deepEqual([m.items[0].skip, sobra(m, false)], [true, 980]); }
});
test('LEO-7b: dado gravado pela versão anterior (sem as horas) segue como era: solto continua solto', () => {
  const velho = { items: [{ ...P, entry: 'x1', u: T + 100 }], u: T + 100 }, solto = { items: [{ ...P, so: 'x1', u: T + 200 }], u: T + 200 }; assert.equal(junta(velho, solto).items[0].entry, undefined);
  const de = muda(solto, T + 300, { entry: 'x1' }); assert.equal(junta(de, aranda(solto, T + 400, 30)).items[0].entry, 'x1', 'religado na versão nova: vale a ligação nova');
});
