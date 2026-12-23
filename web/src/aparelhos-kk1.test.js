// Dois aparelhos e a pergunta "É o que já entrou?" (LEO-8 e LEO-9). Cada um grava com carimbo e os dois se juntam, nas duas ordens, como o app faz. Dados fictícios.
// Semana de 1.050 = 4.650 / 31 x 7. Um gasto de 189: 861. Conta de 189 criada em 13/01: 189 / 21 x 7 = 63 por semana, 987.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, setFixed, removeFixed, stampDoc } from './logic.js';
import { aplicar, decidir, receber, casarFila, bancoNaSemana, jaEntrou, responderJaEntrou, responder, apagadoPeloDono, camposDoBanco } from './of.js';
import { mesclar, semGemeos, limparApagados } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', D = '2027-01-12', V = 189, R = { today: H, agora: 9 }, TX = '00000000-0000-4000-8000-000000000001', IDS = ['cfg', 'fixed', 'plan', 'of', 'm-2027-01'];
const linha = (x = {}) => ({ of: TX, d: D, v: V, dir: 'out', desc: 'LOJA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const vazio = () => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: { 'loja exemplo': 'casa', 'luz exemplo': 'casa' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const rev = (e) => casarFila(e, { today: H }), chega = (e, x) => rev(aplicar(e, decidir(e, [linha(x)], { today: H }), R).estado), lanca = (e, x) => rev({ ...e, entries: [...e.entries, { d: D, v: V, g: 'casa', n: '', t: 'out', ...x }] });
const conta = (e) => rev({ ...e, fixed: setFixed(e, { id: 'luz', kind: 'conta', name: 'Luz', v: V, day: 12, first: '2027-01', off: false, paid: {} }, H) });
const sobra = (e) => weekInfo({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b) }, H, H).sobra, ja = (e, r, i = 0) => responderJaEntrou(e, jaEntrou(e)[i], r, R);
const docs = (e) => ({ cfg: e.cfg, fixed: { items: e.fixed }, plan: { items: e.plan }, of: e.of, 'm-2027-01': { entries: e.entries } }), est = (d) => ({ cfg: d.cfg, fixed: d.fixed.items, goals: [], plan: d.plan.items, entries: d['m-2027-01'].entries, of: d.of, apagados: new Set([...Object.keys(d.fixed.del || {}), ...Object.keys(d['m-2027-01'].del || {})]) });
const grava = (antes, e, t) => { const n = docs(e); return Object.fromEntries(IDS.map((id) => [id, stampDoc(antes[id], { ...antes[id], ...n[id] }, t)])); };
const junta = (a, b) => { const d = Object.fromEntries(IDS.map((id) => [id, mesclar(id, structuredClone(a[id]), structuredClone(b[id]))])); return grava(d, rev(semGemeos(limparApagados(est(d)), H)), 9000); };
/** O dono apaga na tela (delentry, em app.js): o do banco fica anotado e não volta. */
const apaga = (e, id) => { const x = e.entries.find((y) => y.id === id); return { ...e, entries: e.entries.filter((y) => y !== x), of: x.of ? apagadoPeloDono(e.of, x, { agora: 9 }) : e.of }; };
const busca = (d) => receber(est(d), { contas: [{ ref: 'aaaaaaaaaaa1', tipo: 'conta', itens: [{ id: TX, d: D, v: V, t: 'out', desc: 'LOJA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false }], lida: true, mais: false, desde: null }], conexoes: [], revistos: [], sumiram: [] }, R).estado;
const certo = (d) => { for (const id of IDS) { const r = conferirDoc(id, d[id]); assert.deepEqual([r.erro, r.fora], ['', []], id); } };
/** B responde em t=2, A age em t=3 (ou ao contrário). Junta nas duas ordens e de novo: o número é o mesmo. */
function dois(base, noA, noB, espera, { ta = 3000, tb = 2000 } = {}) {
  const b0 = grava(Object.fromEntries(IDS.map((id) => [id, undefined])), base, 1000), A = grava(b0, noA(est(b0)), ta), B = grava(b0, noB(est(b0)), tb), out = [];
  for (const [x, y] of [[A, B], [B, A]]) { const j = junta(x, y); certo(j); assert.equal(sobra(est(j)), espera); for (const z of [A, B, j]) assert.equal(sobra(est(junta(j, z))), espera, 'juntar de novo não muda'); assert.equal(sobra(busca(j)), espera, 'nem buscar de novo'); out.push(j); }
  assert.deepEqual(est(out[0]).entries.map((e) => e.id).sort(), est(out[1]).entries.map((e) => e.id).sort()); return out[0];
}

test('LEO-8 (S16): B diz "É o mesmo", A apaga depois o feito à mão: o gasto do banco volta, 861', () => {
  const base = lanca(chega(vazio()), { id: 'm', d: '2027-01-11' }); assert.equal(sobra(base), 861); assert.equal(jaEntrou(base)[0].mao, 'm');
  const j = dois(base, (e) => apaga(e, 'm'), (e) => ja(e, 'mesmo'), 861), x = est(j).entries; assert.deepEqual([x.length, x[0].of, x[0].ofm, x[0].n, x[0].d], [1, TX, undefined, 'LOJA EXEMPLO', D]);
  // Apagar o que voltou é de vez, também contra o aparelho que ficou para trás.
  const B = grava(j, est(j), 2000), fim = grava(j, apaga(est(j), x[0].id), 9500); for (const [p, q] of [[fim, j], [j, fim], [fim, B]]) assert.equal(sobra(est(junta(p, q))), 1050);
});
test('LEO-8 (S16f): o mesmo, com a pergunta de duplicado na fila: 861', () => {
  const base = chega(lanca(vazio(), { id: 'm', d: '2027-01-11', n: 'Vela', g: 'lazer' })); assert.equal(base.of.fila[0].m, 'dup'); assert.equal(sobra(base), 861);
  const j = dois(base, (e) => rev(apaga(e, 'm')), (e) => responder(e, TX, { tipo: 'mesmo', entry: 'm' }, R).estado, 861); assert.deepEqual([est(j).entries.map((x) => x.of), j.of.fila], [[TX], []]);
});
test('LEO-8: apagar o lançamento JÁ ligado ao banco, no mesmo aparelho ou no outro que já sabia, não traz nada de volta', () => {
  const base = ja(lanca(chega(vazio()), { id: 'm' }), 'mesmo'); assert.deepEqual([base.entries.length, base.entries[0].ofm], [1, 1]);
  dois(base, (e) => apaga(e, 'm'), (e) => e, 1050); dois(base, (e) => apaga(e, 'm'), (e) => ({ ...e, entries: e.entries.map((x) => ({ ...x, n: 'nota' })) }), 1050);
  const antes = lanca(chega(vazio()), { id: 'm' }), b0 = grava(Object.fromEntries(IDS.map((id) => [id, undefined])), antes, 1000), B1 = grava(b0, ja(est(b0), 'mesmo'), 2000), B2 = grava(B1, apaga(est(B1), 'm'), 3000);
  for (const [x, y] of [[b0, B2], [B2, b0], [B1, B2], [B2, B1]]) assert.equal(sobra(est(junta(x, y))), 1050, 'respondeu e depois apagou, no mesmo aparelho');
  const volta = grava(B2, est(B1), 4000); assert.equal(sobra(est(junta(volta, B2))), 861, 'e o Desfazer da exclusão devolve');
});
test('LEO-8: o lançamento apagado já era também a conta: o do banco volta ligado a ela, 987', () => {
  const base = conta(lanca(chega(vazio()), { id: 'm' })); assert.equal(sobra(base), 987);
  dois(base, (e) => apaga(e, 'm'), (e) => { let y = e; for (let i = 0; i < 4 && jaEntrou(y).length; i++) y = ja(y, 'mesmo'); return y; }, 987);
});

/** A mesma conta, lançada em cada aparelho, com "É o mesmo" nos dois. */
const S11 = (va = V, vb = V, espera = 987, h = {}) => dois(conta(vazio()), (e) => ja(lanca(e, { id: 'a', v: va }), 'mesmo'), (e) => ja(lanca(e, { id: 'b', v: vb }), 'mesmo'), espera, h);
test('LEO-9 (S11): a mesma conta lançada nos dois aparelhos pesa uma vez e pergunta: 987; "É o mesmo" 987; "É outro" 798', () => {
  const j = S11(), e = est(j); assert.deepEqual(jaEntrou(e).map((q) => [q.conta, q.entry]), [['luz', 'b']]);
  const m = ja(e, 'mesmo'), o = ja(e, 'outro'); assert.deepEqual([sobra(m), jaEntrou(m), m.entries.length], [987, [], 2]); assert.deepEqual([sobra(o), jaEntrou(o), o.entries.find((x) => x.id === 'b').cta], [798, [], undefined]);
  for (const x of [m, o]) { const g = grava(j, x, 9500); certo(g); for (const [p, q] of [[g, j], [j, g]]) assert.deepEqual([sobra(est(junta(p, q))), jaEntrou(est(junta(p, q)))], [sobra(x), []]); }
  assert.equal(camposDoBanco(m.entries.find((x) => x.rep)).rep, 1, 'editar não perde a resposta');
  assert.equal(sobra({ ...m, entries: m.entries.filter((x) => x.id !== 'a') }), 987, 'apagado o primeiro, o outro é a conta'); assert.equal(conferirDoc('m-2027-01', { entries: [{ ...m.entries[0], rep: 'x' }] }).fora.length, 1);
});
test('LEO-9: com valores diferentes, "É outro" deixa a conta com o valor do primeiro', () => {
  for (const [h, espera] of [[{ ta: 2000, tb: 3000 }, 985], [{}, 981]]) { const e = est(S11(189, 195, espera, h)), o = ja(e, 'outro'); assert.equal(o.fixed[0].pv['2027-01'], 189); assert.equal(sobra(o), 1050 - 63 - 195); assert.equal(sobra(ja(e, 'mesmo')), espera, 'responder não muda o número'); }
});

const plano = (e) => rev({ ...e, plan: [{ id: 'p', src: 'livre', name: 'x', d: '2027-01-14', v: V }] }), LUZ = { desc: 'LUZ EXEMPLO' };
test('mesma causa da LEO-8, no plano: B diz que o gasto era o plano, A apaga o gasto: o plano volta a ficar separado, 861', () => {
  for (const base of [plano(chega(vazio())), plano(lanca(vazio(), { id: 'm' }))]) { assert.equal(sobra(base), 861); const e = est(dois(base, (x) => apaga(x, x.entries[0].id), (x) => ja(x, 'mesmo'), 861)); assert.deepEqual([e.entries, e.plan[0].entry], [[], undefined]); }
});
test('mesma causa da LEO-8, na conta: B diz que o gasto do banco era a conta, A apaga a conta: o gasto volta como pergunta, 861', () => {
  const j = dois(conta(chega(vazio(), LUZ)), (e) => ({ ...e, fixed: removeFixed(e, 'luz', H) }), (e) => ja(e, 'mesmo'), 861); assert.deepEqual([j.of.fila.map((f) => [f.id, f.m]), Object.keys(j.of.visto)], [[[TX, 'desfeito']], []]);
  // No mesmo aparelho também: antes, apagar a conta que o banco pagou levava o gasto junto (1.050). A do lançamento à mão já voltava a pesar.
  const m = ja(conta(chega(vazio(), LUZ)), 'mesmo'), x = { ...m, fixed: removeFixed(m, 'luz', H) }; assert.equal(sobra(semGemeos({ ...x, apagados: new Set(['luz']) }, H)), 861);
  assert.equal(semGemeos(x, H), x, 'conta que ainda não chegou de outro aparelho não é conta apagada'); assert.equal(semGemeos({ ...x, apagados: new Set(['luz']) }, '2027-01-20').of.fila.length, 0, 'semana que terminou não muda');
});
test('KK1-A em dois aparelhos: num, o banco pagou a conta (189,90); no outro, foi o de 190 à mão: vale o do banco, 986,70', () => {
  const base = conta(vazio()), A = (e) => ja(lanca(e, { id: 'm', v: 190 }), 'mesmo'), B = (e) => chega(e, { ...LUZ, v: 189.9 }), b0 = grava(Object.fromEntries(IDS.map((id) => [id, undefined])), base, 1000);
  for (const [ta, tb] of [[2000, 3000], [3000, 2000]]) { const a = grava(b0, A(est(b0)), ta), b = grava(b0, B(est(b0)), tb); for (const [x, y] of [[a, b], [b, a]]) { const e = est(junta(x, y)); assert.deepEqual([sobra(e), jaEntrou(e), e.fixed[0].pv['2027-01']], [986.7, [], 189.9]); } }
});
