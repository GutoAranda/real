// TXT-APAGAR e DIA1-1/DIA1-2: cada frase embaixo de "Apagar esta conta?" bate com o que o mês faz de verdade, e os dois campos novos de cfg passam pelo conferente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setFixed, removeFixed, payFixed, monthPlan } from './logic.js';
import { notaApagar } from './calmo-telas.js';
import { conferirDoc } from './backup.js';

const HOJE = '2027-02-10', FECHOU = { '2027-02-01': { to: 'zero', v: 0, at: '2027-02-08' } }; // quarta; a semana passada já fechou
const caso = ({ closes = FECHOU, criada, paga, banco, off = false, entries = [] }) => {
  const cfg = { income: [{ id: 'i', v: 5600 }], ws: 1, closes }, L = { id: 'l', kind: 'conta', name: 'Luz', v: 280, day: 10, first: '', paid: {}, off: false };
  let f = setFixed({ cfg, fixed: [] }, L, criada); if (paga) f = payFixed(f, [{ id: 'l', ym: '2027-02', d: paga, ...(banco ? { v: 280 } : {}) }]);
  if (off) f = setFixed({ cfg, fixed: f }, { ...f[0], off: true }, HOJE);
  const ctx = { cfg, fixed: f, plan: [], entries }, sai = removeFixed(ctx, 'l', HOJE), livre = (x, ym) => monthPlan({ ...ctx, fixed: x }, ym, '2027-02').free;
  return { nota: notaApagar(ctx, 'l', HOJE), volta: livre(sai, '2027-02') - livre(f, '2027-02'), depois: livre(sai, '2027-03') };
};

test('criada, marcada e apagada na mesma semana: sai de vez, e o valor volta para as semanas', () => {
  const r = caso({ criada: HOJE, paga: HOJE }); assert.match(r.nota, /^Ela entrou e foi paga nesta semana\. Se apagar, sai de vez/); assert.equal(r.volta, 280); assert.equal(r.depois, 5600);
});
test('mais antiga e já paga no mês: o pago continua contando, e nos próximos ela não entra', () => {
  for (const c of [{ criada: '2027-01-06', paga: HOJE }, { criada: '2027-01-06', paga: '2027-02-04' }, { criada: '2027-02-03', paga: HOJE }, { criada: '2027-02-03', paga: '2027-02-04', closes: {} }]) {
    const r = caso(c); assert.equal(r.nota, 'O que já foi pago neste mês continua contando. Nos próximos, ela não entra.'); assert.equal(r.volta, 0); assert.equal(r.depois, 5600);
  }
});
test('não paga: deixa de contar neste mês e nos próximos', () => {
  for (const criada of ['2027-01-06', '2027-02-03', HOJE]) { const r = caso({ criada }); assert.equal(r.nota, 'Ela deixa de contar neste mês e nos próximos.'); assert.equal(r.volta, 280); assert.equal(r.depois, 5600); }
});
test('pausada, sem nada pago: apagar não muda o mês, e a folha não diz nada', () => { const r = caso({ criada: '2027-01-06', off: true }); assert.equal(r.nota, ''); assert.equal(r.volta, 0); });
test('conta que não existe: sem frase', () => assert.equal(notaApagar({ cfg: {}, fixed: [] }, 'x', HOJE), ''));

test('cfg.uso (dia em que o uso começou) e cfg.semc ("Não tenho contas") são aceitos, e fora do formato saem sem derrubar o resto', () => {
  const bom = { income: [], ws: 1, groups: [{ id: 'casa', name: 'Casa', c: '--g1' }], uso: HOJE, semc: 1 }; assert.deepEqual(conferirDoc('cfg', bom).fora, []);
  const r = conferirDoc('cfg', { ...bom, uso: '10/02', semc: 'sim' }); assert.equal(r.fora.length, 2); assert.equal('uso' in r.doc || 'semc' in r.doc, false); assert.equal(r.doc.ws, 1);
});
