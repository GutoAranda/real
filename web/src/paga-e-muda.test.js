// RAFA-4: a conta já paga que o dono pausa, apaga, muda ou retoma. A semana que terminou não muda, e o que falta do gasto sai das semanas seguintes. Dados fictícios.
// Semana de 1.050 = 4.650 / 31 x 7. Luz de 189 criada em 13/01, dia 12: 189 em 3 semanas (11 a 31) = 63 por semana, 987 em cada; mês: 4.650 - 189 = 4.461.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, monthPlan, monthPace, weekMoved, weekDays, setFixed, removeFixed, payFixed, unpayFixed, stampDoc, alive } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, responderJaEntrou, corrigir, trocaContas, naConta } from './of.js';
import { semGemeos, limparApagados, mesclar } from './of-tela.js';
import { conferirDoc } from './backup.js';

const S1 = '2027-01-13', S2 = '2027-01-20', S3 = '2027-01-27', D = '2027-01-12', M = '2027-01', tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, TX = tx(1);
const vazio = () => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: { 'luz exemplo': 'casa' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const linha = (n, x = {}) => ({ of: tx(n), d: D, v: 189, dir: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const rev = (e, h) => casarFila(semGemeos(limparApagados(e), h), { today: h }), chega = (e, h, ...l) => rev(aplicar(e, decidir(e, l, { today: h }), { today: h, agora: 9 }).estado, h);
const luz = { id: 'luz', kind: 'conta', name: 'Luz', v: 189, day: 12, first: M, off: false, paid: {} };
const poe = (e, x, h) => rev(trocaContas(e, setFixed(e, { ...(e.fixed.find((f) => f.id === (x.id || 'luz')) || luz), ...x }, h)), h);
const apaga = (e, h) => rev({ ...trocaContas(e, removeFixed(e, 'luz', h)), apagados: new Set(['luz']) }, h);
const mao = (e, x = {}) => rev({ ...e, entries: [...e.entries, { id: 'm', d: D, v: 189, g: 'casa', n: '', t: 'out', ...x }] }, S1);
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) });
/** As três semanas de 11 a 31, o livre do mês e o que sobra dele depois do gasto. */
const nums = (e, h) => [...[S1, S2, S3].map((k) => weekInfo(ctx(e), k, h).sobra), monthPlan(e, M).free, monthPace(ctx(e), M, h).left];
const inteiro = (e) => { for (const [id, doc] of [['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries }], ['of', e.of]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };
const PAGA = {
  'pelo banco': () => chega(poe(vazio(), {}, S1), S1, linha(1)),
  'marcada à mão': () => { const e = poe(vazio(), {}, S1); return rev({ ...e, fixed: payFixed(e.fixed, [{ id: 'luz', ym: M, d: D }]) }, S1); },
  'lançada à mão': () => { const e = mao(poe(vazio(), {}, S1)); return rev(responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', { today: S1, agora: 9 }), S1); },
};
const CERTO = [987, 987, 987, 4461, 4461];
const MUDA = { pausar: { off: true }, 'mudar o valor': { v: 250 }, 'baixar o valor': { v: 90 }, 'mudar o vencimento': { day: 28 }, 'começar em fevereiro': { first: '2027-02' }, 'acabar em dezembro': { end: '2026-12' }, 'virar parcela': { kind: 'parcela', n: 3, first: '2027-02', pv: undefined, pf: undefined } };

for (const [como, paga] of Object.entries(PAGA)) test(`RAFA-4, conta ${como} na semana passada: pausar, apagar ou mudar nesta não mexe em janeiro, e retomar devolve os números`, () => {
  const e = paga(); assert.deepEqual(nums(e, S1), CERTO);
  for (const h of [S2, S3]) {
    for (const [q, x] of Object.entries(MUDA)) {
      const z = poe(e, x, h); assert.deepEqual(nums(z, h), CERTO, `${q} em ${h}`); inteiro(z); assert.equal(rev(z, h), z, 'e não muda ao abrir de novo');
      assert.deepEqual([z.of.fila, jaEntrou(z)], [[], []], 'nenhuma pergunta nova');
      const v = poe(z, { ...luz, paid: z.fixed[0].paid, end: undefined, n: undefined, ...(e.fixed[0].pv ? { pv: e.fixed[0].pv, pf: e.fixed[0].pf } : {}) }, h); assert.deepEqual(nums(v, h), CERTO, `${q}, e voltar atrás`); assert.deepEqual(v.fixed[0].was, e.fixed[0].was, 'sem deixar rastro');
      assert.deepEqual(nums(poe(z, { off: true }, S3), S3), CERTO, `${q}, e pausar na outra semana`); assert.deepEqual(nums(apaga(z, S3), S3), CERTO, `${q}, e apagar na outra semana`);
    }
    const a = apaga(e, h); assert.deepEqual(nums(a, h), CERTO, `apagar em ${h}`); assert.deepEqual(alive(a.fixed), []); inteiro(a); assert.equal(rev(a, h), a);
    assert.equal(monthPlan(a, '2027-02').free, 4650, 'fevereiro sem ela');
  }
  assert.deepEqual(nums(poe(poe(e, { off: true }, S2), { off: false }, S3), S3), CERTO, 'pausada numa semana, retomada na outra');
  assert.equal(monthPlan(poe(e, { v: 250 }, S2), '2027-02').free, 4400, 'o valor novo vale de fevereiro em diante');
});
test('RAFA-4: conta paga com outro valor: a diferença também segue, e "de X para Y" não muda', () => {
  const e = chega(poe(vazio(), {}, S1), S1, linha(1, { v: 196 })), n = nums(e, S1); assert.deepEqual(n, [984.67, 984.67, 984.67, 4454, 4454]);
  for (const x of [{ off: true }, { v: 250 }]) { const z = poe(e, x, S2); assert.deepEqual(nums(z, S2), n); assert.deepEqual(weekMoved(ctx(z), weekDays(S2), M), weekMoved(ctx(e), weekDays(S2), M)); }
});
test('RAFA-4 na mesma semana: a marcada à mão segue no mês; a do banco pesa como gasto (RAFA-1), e retomar na semana seguinte não mexe na que passou', () => {
  const m = PAGA['marcada à mão'](); assert.deepEqual(nums(poe(m, { off: true }, S1), S1), CERTO); assert.equal(nums(poe(m, { v: 210 }, S1), S1)[0], 980, 'na mesma semana, corrigir o valor vale');
  for (const como of ['pelo banco', 'lançada à mão']) {
    const p = poe(PAGA[como](), { off: true }, S1), n = [861, 1050, 1050, 4650, 4461]; assert.deepEqual(nums(p, S1), n, como);
    const v = poe(p, { off: false }, S2); assert.deepEqual(nums(v, S2), n, `${como}: retomada na semana seguinte`); assert.equal(monthPlan(v, '2027-02').free, 4461); inteiro(v); assert.deepEqual(jaEntrou(v), []);
    assert.deepEqual(nums(poe(v, { off: true }, S3), S3), n, 'e pausada de novo'); assert.deepEqual(nums(apaga(v, S3), S3), n, 'ou apagada');
    assert.deepEqual(nums(poe(p, { off: false }, S1), S1), CERTO, 'retomada na mesma semana: os números de antes');
  }
});
test('RAFA-4 na virada do mês: paga em 30/03, mudada em 01/04 (mesma semana) ou depois: março não muda, e abril segue o que o dono disse', () => {
  const H = '2027-03-30', conta = { ...luz, first: '2026-01', day: 30 };
  for (const banco of [1, 0]) {
    const b = { ...vazio(), fixed: [conta] }, e = banco ? chega(b, H, linha(1, { d: H })) : { ...b, fixed: payFixed(b.fixed, [{ id: 'luz', ym: '2027-03', d: H }]) }; assert.equal(monthPlan(e, '2027-03').free, 4461);
    const antes = weekInfo(ctx(e), H, H); for (const h of ['2027-04-01', '2027-04-07']) for (const sai of [(x) => poe(x, { off: true }, h), (x) => apaga(x, h)]) {
      const z = sai(e); assert.deepEqual([monthPlan(z, '2027-03').free, monthPlan(z, '2027-04').free, z.entries.length], [4461, 4650, 0]);
      const dif = weekInfo(ctx(z), H, h).sobra - antes.sobra; assert.ok(h === '2027-04-07' ? dif === 0 : Math.abs(dif - 189 * 4 / 30) < 0.011, `${h}: ${dif}`); inteiro(z);
    }
  }
});
test('RAFA-4: parcela paga e depois apagada, pausada ou com menos parcelas: a deste mês segue, e as outras saem', () => {
  const e = { ...vazio(), fixed: payFixed([{ id: 'luz', kind: 'parcela', name: 'Curso', v: 189, n: 5, first: '2026-11', day: 12, off: false, paid: {} }], [{ id: 'luz', ym: M, d: D }]) }, n = nums(e, S1);
  for (const z of [poe(e, { off: true }, S2), poe(e, { n: 2 }, S2), apaga(e, S2)]) { assert.deepEqual(nums(z, S2), n); assert.equal(monthPlan(z, '2027-02').free, 4650); inteiro(z); }
});
test('RAFA-4: "não era esta conta" depois de pausar: o pagamento sai dela, e o gasto pesa na semana dele', () => {
  const z = poe(PAGA['pelo banco'](), { off: true }, S2), x = rev(corrigir(z, TX, { tipo: 'grupo', g: 'lazer' }, { today: S2, agora: 9 }).estado, S2);
  assert.deepEqual([x.fixed[0].paid, x.fixed[0].fica], [{}, undefined]); assert.equal(monthPace(ctx(x), M, S2).left, 4461); assert.deepEqual([S1, S2, S3].map((k) => weekInfo(ctx(x), k, S2).sobra), [798, 1081.5, 1081.5]); inteiro(x); // a passada tinha levado 63 pela conta: eles voltam nas duas seguintes
  assert.equal(monthPlan({ ...z, fixed: unpayFixed(z.fixed, [{ id: 'luz', ym: M }]) }, M).free, 4650, 'desmarcada: não tira mais nada');
});
test('RAFA-4: o banco e o lançado à mão, ainda sem resposta, e a conta sai na semana seguinte: uma vez só, com a pergunta de antes', () => {
  const e = mao(PAGA['pelo banco'](), { v: 190 }), n = nums(e, S1); assert.deepEqual(n, CERTO);
  for (const z of [poe(e, { off: true }, S2), apaga(e, S2)]) {
    assert.deepEqual([nums(z, S2), jaEntrou(z).map((q) => [q.conta, q.entry])], [n, [['luz', 'm']]]); inteiro(z);
    const s = responderJaEntrou(z, jaEntrou(z)[0], 'mesmo', { today: S2, agora: 9 }); assert.deepEqual([nums(s, S2), jaEntrou(s), [...naConta(s)]], [n, [], ['m']]);
    assert.equal(nums(responderJaEntrou(z, jaEntrou(z)[0], 'outro', { today: S2, agora: 9 }), S2)[4], 4271);
  }
});
test('RAFA-4: marcada à mão e pausada; o banco traz o pagamento depois: é o dela, e conta uma vez', () => {
  const p = poe(PAGA['marcada à mão'](), { off: true }, S2), e = chega(p, S2, linha(1)); assert.deepEqual(nums(e, S2), CERTO); assert.deepEqual([e.of.visto[TX]?.r, jaEntrou(e), e.of.fila], [`luz|${M}`, [], []]);
});
test('RAFA-4: o que foi gravado antes desta regra, ou veio de outro aparelho sem saber do pagamento, é reparado', () => {
  for (const como of ['pelo banco', 'lançada à mão']) for (const x of [{ off: true }, { off: true, x: 1 }]) for (const pago of [1, 0]) {
    const e = PAGA[como](), f = e.fixed[0], { paid, pv, pf, ...sem } = f, velho = { ...e, fixed: [{ ...(pago ? f : { ...sem, paid: {} }), ...x, was: [...f.was, { d: S2, v: 189, kind: 'conta', first: M }] }] };
    const z = rev(velho, S2); assert.deepEqual(nums(z, S2), CERTO, `${como} ${JSON.stringify(x)} ${pago}`); inteiro(z); assert.equal(rev(z, S2), z);
  }
  const { entries, ...resto } = PAGA['lançada à mão'](), so = rev({ ...resto, entries: [], fixed: resto.fixed }, S1); assert.deepEqual(nums(poe(so, { off: true }, S1), S1), CERTO, 'lançamento apagado antes: a conta paga segue');
});
test('RAFA-4 em dois aparelhos: um pausa ou apaga sem saber que o banco pagou, o outro sabe: uma vez só, nas duas ordens', () => {
  const IDS = ['cfg', 'fixed', 'plan', 'of', 'm-2027-01'], docs = (e) => ({ cfg: e.cfg, fixed: { items: e.fixed }, plan: { items: e.plan }, of: e.of, 'm-2027-01': { entries: e.entries } }), est = (d) => ({ cfg: d.cfg, fixed: d.fixed.items, goals: [], plan: d.plan.items, entries: d['m-2027-01'].entries, of: d.of, apagados: new Set(Object.keys(d.fixed.del || {})) });
  const grava = (a, e, t) => { const n = docs(e); return Object.fromEntries(IDS.map((id) => [id, stampDoc(a[id], { ...a[id], ...n[id] }, t)])); };
  const b0 = grava(Object.fromEntries(IDS.map((id) => [id, undefined])), poe(vazio(), {}, S1), 1000), B = grava(b0, chega(est(b0), S1, linha(1)), 2000);
  for (const sai of [(e) => poe(e, { off: true }, S2), (e) => apaga(e, S2)]) { const A = grava(b0, sai(est(b0)), 3000); for (const [x, y] of [[A, B], [B, A]]) { const j = Object.fromEntries(IDS.map((id) => [id, mesclar(id, structuredClone(x[id]), structuredClone(y[id]))])), z = rev(est(j), S2); assert.deepEqual(nums(z, S2), CERTO); inteiro(z); } }
});
test('RAFA-4: `fica` com formato errado é recusado na cópia', () => {
  for (const fica of [5, { x: 1 }, { [M]: '<b>' }, { [M]: -1 }, []]) if (!(Array.isArray(fica) && !fica.length)) for (const f of [{ ...luz, fica }, { ...luz, was: [{ d: D, v: 1, fica }] }]) assert.equal(conferirDoc('fixed', { items: [f] }).fora.length, 1, JSON.stringify(fica));
});
test('RAFA-4, achados do sorteio: criada, marcada e pausada numa semana, e apagada em outra; desmarcada depois de pausada; e o lançado que era a Luz não vira a Água', () => {
  const p = poe(PAGA['marcada à mão'](), { off: true }, S1); assert.deepEqual(nums(apaga(p, S3), S3), CERTO, 'apagada duas semanas depois');
  const d = { ...p, fixed: unpayFixed(p.fixed, [{ id: 'luz', ym: M }], S2, 1) }; assert.deepEqual(nums(d, S2), [987, 1081.5, 1081.5, 4650, 4650], 'desmarcada: a passada fica, e os 63 dela voltam nas seguintes'); inteiro(d);
  const l = poe(poe(PAGA['lançada à mão'](), { id: 'agua', name: 'Água', v: 185, day: 14, off: false, paid: {} }, S1), { off: true }, S1); assert.deepEqual(jaEntrou(l), []); assert.equal(monthPace(ctx(l), M, S1).left, 4650 - 185 - 189);
});
