// DECISAO-1: o plano, ou o custo do Aranda, parecido com uma conta do mês pesa uma vez e pergunta. Dados fictícios.
// Semana de 1.050 = 4.650 / 31 x 7. Luz de 189 criada em 13/01, dia 12: 63 por semana. Esperando 987; "É o mesmo" 987; "É outro" 987 - 189 = 798.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, setFixed, removeFixed, stampDoc } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, jaEntrou, responderJaEntrou, trocaContas } from './of.js';
import { semGemeos, limparApagados, mesclar } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', M = '2027-01', R = { today: H, agora: 9 }, TX = '00000000-0000-4000-8000-000000000001';
const vazio = () => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const rev = (e, h = H) => casarFila(semGemeos(limparApagados(e), h), { today: h }), conta = (e, x = {}, h = H) => rev(trocaContas(e, setFixed(e, { ...(e.fixed.find((f) => f.id === (x.id || 'luz')) || { id: 'luz', kind: 'conta', name: 'Luz', v: 189, day: 12, first: M, off: false, paid: {} }), ...x }, h)), h);
const plano = (e, x = {}) => rev({ ...e, plan: [...e.plan, { id: 'p', src: 'livre', name: 'Vela', d: '2027-01-14', v: 189, g: 'casa', ...x }] });
const sobra = (e, k = H, h = H) => weekInfo({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b) }, k, h).sobra, resp = (e, r, i = 0) => rev(responderJaEntrou(e, jaEntrou(e)[i], r, R));
const inteiro = (e) => { for (const [id, doc] of [['plan', { items: e.plan }], ['fixed', { items: e.fixed }]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };

test('DECISAO-1: plano ou custo do Aranda, antes ou depois da conta: 987, 987 e 798, com uma pergunta', () => {
  for (const x of [{}, { id: 'ar-7', src: 'aranda', ref: 7, name: 'Pagar luz', g: undefined }]) for (const e of [conta(plano(vazio(), x)), plano(conta(vazio()), x)]) {
    const id = x.id || 'p'; assert.deepEqual([sobra(e), jaEntrou(e)], [987, [{ plano: id, conta: 'luz', ym: M, id, d: '2027-01-14', v: 189, n: x.name || 'Vela', g: x.id ? '' : 'casa', dif: 0, meu: 1 }]]);
    const q = jaEntrou(e)[0], m = resp(e, 'mesmo'), o = resp(e, 'outro'); inteiro(m); inteiro(o);
    assert.deepEqual([sobra(m), jaEntrou(m), m.plan[0].skip, m.plan[0].cta], [987, [], true, `luz|${M}`]); assert.deepEqual([sobra(o), jaEntrou(o), o.plan[0].nc], [798, [], ['luz']]);
    assert.equal(responderJaEntrou(m, q, 'mesmo', R), null, 'já respondida'); assert.equal(responderJaEntrou(e, q, 'x', R), null);
  }
});
test('DECISAO-1: a tolerância é a da conta (5%, no mínimo R$ 2, até 5 dias); ida ao mercado não pergunta', () => {
  const n = (x, y = {}) => jaEntrou(plano(conta(vazio(), y), x)).length;
  assert.deepEqual([198.45, 198.46, 179.55, 179.54].map((v) => n({ v })), [1, 0, 1, 0]); assert.deepEqual([['2027-01-17', 12], ['2027-01-18', 12]].map(([d, day]) => n({ d }, { day })), [1, 0]);
  assert.deepEqual([[32, 30], [32.01, 30]].map(([v, c]) => n({ v }, { v: c })), [1, 0]); assert.equal(n({ src: 'manga', ref: '2027-01-14', g: 'mercado' }), 0); assert.deepEqual([n({ skip: true }), n({}, { off: true })], [0, 0]);
  assert.equal(sobra(plano(conta(vazio()), { v: 195 })), 987, 'valores diferentes: pesa a conta');
});
test('DECISAO-1: dois planos e uma conta, uma conta e dois planos: um para um', () => {
  const e = plano(plano(conta(vazio())), { id: 'q' }); assert.deepEqual([sobra(e), jaEntrou(e).length], [798, 1]); const m = resp(e, 'mesmo'); assert.deepEqual([sobra(m), jaEntrou(m)], [798, []]);
  const o = resp(e, 'outro'); assert.deepEqual([sobra(o), jaEntrou(o).length], [798, 1], 'passa ao outro plano'); assert.equal(sobra(resp(o, 'outro')), 609);
  const d = plano(conta(conta(vazio()), { id: 'agua', name: 'Agua', v: 189, day: 13, off: false, paid: {} }), { name: 'Pagar luz' }); assert.equal(jaEntrou(d)[0].conta, 'luz', 'o nome desempata');
});
test('DECISAO-1: a conta sai do mês depois de "É o mesmo", e o plano volta a ficar separado; ela volta, e ele sai', () => {
  const m = resp(plano(conta(vazio())), 'mesmo'), p = conta(m, { off: true }); assert.deepEqual([sobra(p), p.plan[0].skip], [861, undefined]); inteiro(p);
  const v = conta(p, { off: false }); assert.deepEqual([sobra(v), jaEntrou(v)], [987, []]); assert.equal(rev(v), v);
  const a = rev({ ...m, fixed: removeFixed(m, 'luz', H), apagados: new Set(['luz']) }); assert.equal(sobra(a), 861);
  assert.equal(sobra(conta(plano(conta(vazio())), { off: true })), 861, 'sem resposta: o mesmo');
});
test('DECISAO-1: a conta criada nesta semana não mexe no plano da semana passada', () => {
  const e = plano(vazio(), { d: '2027-01-09' }), z = conta(e); assert.deepEqual([sobra(e, '2027-01-06'), sobra(z, '2027-01-06'), jaEntrou(z)], [861, 861, []]);
});
test('DECISAO-1: o plano que "é outro", já gasto: o gasto também não pergunta se é a conta', () => {
  const o = resp(plano(conta(vazio())), 'outro'), g = rev({ ...o, entries: [{ id: 'm', d: H, v: 189, g: 'casa', n: 'Vela', t: 'out', plan: 'livre' }], plan: o.plan.map((p) => ({ ...p, entry: 'm' })) }); assert.deepEqual([sobra(g), jaEntrou(g)], [798, []]);
});
test('DECISAO-1: o banco paga a conta com a pergunta aberta: o plano segue fora até a resposta', () => {
  const e = plano(conta(vazio())), l = { of: TX, d: '2027-01-12', v: 189, dir: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta' }, z = rev(aplicar(e, decidir(e, [l], { today: H }), R).estado);
  let y = z; for (let i = 0; i < 4 && jaEntrou(y).length; i++) { assert.equal(sobra(y), 987); y = resp(y, 'mesmo'); } assert.equal(y.of.fila.length, 0); assert.equal(sobra(y), 987);
});
test('DECISAO-1 em dois aparelhos: "É outro" num e outro valor no outro: a resposta fica', () => {
  const doc = (e, a, t) => stampDoc(a, { ...a, items: e.plan }, t), b = plano(conta(vazio())), d0 = doc(b, undefined, 1000), A = doc(resp(b, 'outro'), d0, 2000), B = doc({ plan: b.plan.map((p) => ({ ...p, v: 190 })) }, d0, 3000);
  for (const [x, y] of [[A, B], [B, A]]) { const j = mesclar('plan', structuredClone(x), structuredClone(y)).items[0]; assert.deepEqual([j.v, j.nc], [190, ['luz']]); }
});
test('DECISAO-1: `nc` e `cta` do plano com formato errado são recusados na cópia', () => {
  for (const x of [{ nc: 'luz' }, { nc: ['<b>'] }, { nc: {} }, { cta: 'luz' }, { cta: 5 }, { cta: 'luz|2027-13' }]) assert.equal(conferirDoc('plan', { items: [{ id: 'p', src: 'livre', name: 'Vela', d: H, v: 1, ...x }] }).fora.length, 1, JSON.stringify(x));
});
