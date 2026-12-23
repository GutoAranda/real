// O mesmo dinheiro conta uma vez só, em qualquer ordem de chegada e com dois aparelhos (BIA-1 a BIA-7 e LEO-1b). Dados fictícios.
// Semanas: 4.340 / 31 x 7 = 980; 3.100 / 31 x 7 = 700. Conta de 240 criada em 13/01 cai nos 21 dias de 11 a 31: 240 / 21 x 7 = 80 por semana.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, weekView, monthPace, setFixed, stampDoc, sameDoc, closeWeek } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, contasEsperando, responderJaEntrou, responder, desfazer, gastoDoPlano, camposDoBanco, pergunta, receber, NB_MAX } from './of.js';
import { mesclar, semGemeos, umPorTx, apagarDoBanco } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', D = '2027-01-12', R = { today: H, agora: 9 }, tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const linha = (n, v, x = {}) => ({ of: tx(n), d: D, v, dir: 'out', desc: 'PADARIA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const LOJA = { desc: 'LOJA EXEMPLO' }, LUZ = { desc: 'LUZ EXEMPLO' }, PIX = { desc: 'PIX ENVIADO MARIA EXEMPLO', op: 'PIX' };
const base = (renda = 4340, x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: renda, day: 5 }], ws: 1, rules: { 'padaria exemplo': 'comida', 'luz exemplo': 'casa' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [],
  of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
const chega = (e, ...ls) => aplicar(e, decidir(e, ls, { today: H }), R).estado, rev = (e) => casarFila(e, { today: H });
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) }), sobra = (e, k = H) => weekInfo(ctx(e), k, H).sobra;
const mao = (v, x = {}) => ({ id: 'mao', d: D, v, g: 'comida', n: 'Pão', t: 'out', ...x }), lanca = (e, ...l) => rev({ ...e, entries: [...e.entries, ...l] });
const livre = (id, v, x = {}) => ({ id, src: 'livre', name: id, d: '2027-01-14', v, g: 'lazer', ...x }), com = (e, ...p) => rev({ ...e, plan: [...e.plan, ...p] });
const conta = (e, x = {}) => rev({ ...e, fixed: setFixed(e, { id: 'luz', kind: 'conta', name: 'Luz', v: 240, day: 12, first: '2027-01', off: false, paid: {}, ...x }, H) });
const resp = (e, r, q = jaEntrou(e)[0]) => responderJaEntrou(e, q, r, R);
/** A conta da semana soma, e tudo o que foi gravado passa no conferente. */
const inteiro = (e) => { const d = weekView(ctx(e), H, H).detail; assert.equal(Math.round((d.total - d.spent - d.reserved - d.conferir) * 100) / 100, d.free, 'a conta da semana soma'); assert.equal(Math.round(d.byDay.reduce((a, x) => a + x.v, 0) * 100), Math.round(d.spent * 100)); for (const [id, doc] of [['plan', { items: e.plan }], ['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries }], ['of', e.of], ['cfg', e.cfg]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };

test('BIA-1: conta criada depois do gasto dela: 620 esperando e em "É o mesmo"; 380 em "É outro"', () => {
  const e0 = chega(base(3100), linha(1, 240, LUZ)); assert.equal(sobra(e0), 460); const e = conta(e0); assert.equal(sobra(e), 620); inteiro(e);
  assert.deepEqual(jaEntrou(e), [{ conta: 'luz', ym: '2027-01', id: tx(1), entry: e0.entries[0].id, d: D, v: 240, n: 'LUZ EXEMPLO', g: 'casa', dif: 0 }]);
  const m = resp(e, 'mesmo'); assert.deepEqual([sobra(m), m.entries, m.fixed[0].paid['2027-01'], m.of.visto[tx(1)].k, jaEntrou(m), m.of.fila], [620, [], D, 'fx', [], []]); inteiro(m);
  assert.equal(sobra(receber(m, { contas: [{ ref: 'aaaaaaaaaaa1', tipo: 'conta', itens: [{ id: tx(1), d: D, v: 240, t: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false }], lida: true, mais: false, desde: null }], conexoes: [], revistos: [], sumiram: [] }, R).estado), 620, 'buscar de novo não muda');
  const o = resp(e, 'outro'); assert.deepEqual([sobra(o), jaEntrou(o), o.entries[0].nb], [380, [], ['luz']]); inteiro(o);
  assert.equal(monthPace(ctx(e), '2027-01', H).spent, 0, 'no Mês a conta já saiu em Contas');
});
test('BIA-1: valor diferente: pesa só o que passa da conta, como na ordem inversa; conta já marcada como paga à mão também pergunta', () => {
  for (const [v, pesa] of [[250, 10], [296.4, 56.4], [200, 0]]) { const e = conta(chega(base(3100), linha(1, v, LUZ))); assert.equal(sobra(e), Math.round((620 - pesa) * 100) / 100, String(v)); inteiro(e); }
  const inversa = chega(conta(base(3100)), linha(1, 296.4, LUZ)); assert.equal(sobra(inversa), 563.6);
  const paga = conta(chega(base(3100), linha(1, 240, LUZ)), { paid: { '2027-01': D } }); assert.deepEqual([sobra(paga), jaEntrou(paga).length, sobra(resp(paga, 'mesmo'))], [620, 1, 620]);
  // Longe do vencimento, ou de outro nome e outro valor: não é a conta. De outro nome, com o valor e o dia dela, pergunta (RAFA-11).
  assert.deepEqual([conta(chega(base(3100), linha(1, 240, LUZ)), { day: 25 }), conta(chega(base(3100), linha(1, 200))), conta(chega(base(3100), linha(1, 240)))].map((e) => jaEntrou(e).length), [0, 0, 1]);
});
test('BIA-1: dois pagamentos e uma conta: um está na conta, o outro pesa inteiro (lançados e na fila)', () => {
  const e = conta(chega(base(3100), linha(1, 240, LUZ), linha(2, 240, LUZ))); assert.deepEqual([sobra(e), jaEntrou(e).length], [380, 1]); assert.equal(sobra(resp(e, 'mesmo')), 380);
  const f = chega(conta(base(3100)), linha(1, 296.4, LUZ), linha(2, 296.4, LUZ)); assert.deepEqual([f.of.fila.map((x) => x.m), sobra(f)], [['fixa_valor', 'fixa_valor'], 267.2], '620 - 56,40 - 296,40; antes, 507,20');
});
test('BIA-1: a conta criada num aparelho, o gasto lançado no outro', () => {
  const doc = (e, u) => ({ plan: { items: e.plan }, fixed: { items: e.fixed.map((x) => ({ ...x, u })), u }, m: { entries: e.entries.map((x) => ({ ...x, u })), u }, of: { ...e.of, u, fu: { visto: u } } });
  const junto = (a, b) => { const f = (x, y) => ({ ...base(3100), plan: [], fixed: mesclar('fixed', x.fixed, y.fixed).items, entries: mesclar('m-2027-01', x.m, y.m).entries, of: mesclar('of', x.of, y.of) }); const r = semGemeos(f(a, b)); assert.equal(sobra(r), sobra(semGemeos(f(b, a)))); assert.equal(semGemeos(r), r); return r; };
  const gasto = chega(base(3100), linha(1, 240, LUZ)); assert.equal(sobra(junto(doc(conta(base(3100)), 5), doc(gasto, 6))), 620);
  // O primeiro também recebeu o gasto, e marcou a conta como paga: a mesma transação nos dois lugares. Vale a conta, sem pergunta.
  const pagou = chega(conta(base(3100)), linha(1, 240, LUZ)); for (const [a, b] of [[5, 6], [6, 5]]) { const r = junto(doc(pagou, a), doc(gasto, b)); assert.deepEqual([sobra(r), r.of.visto[tx(1)] ? r.entries.length : 0, r.of.visto[tx(1)] ? jaEntrou(r).length : 0], [620, 0, 0]); }
});
test('BIA-1: o gasto da conta tinha fechado um plano: "É o mesmo" resolve os três, sem mudar o número', () => {
  const e = conta(chega({ ...base(3100), plan: [livre('p', 240, { g: 'casa' })] }, linha(1, 240, LUZ))); assert.equal(e.plan[0].entry, e.entries[0].id); assert.equal(sobra(e), 620); const m = resp(e, 'mesmo'); assert.deepEqual([sobra(m), m.plan[0].skip, m.plan[0].entry], [620, true, undefined]); inteiro(m);
});
test('BIA-1: "não é esta conta", dito na fila ou ao corrigir, não volta como pergunta', () => {
  const f = chega(conta(base(3100)), linha(1, 296.4, LUZ)), r = responder(f, tx(1), { tipo: 'grupo', g: 'casa' }, R).estado; assert.deepEqual([r.entries[0].nb, jaEntrou(r), sobra(r)], [['luz'], [], 323.6]);
  const p = chega(conta(base(3100)), linha(1, 240, LUZ)), d = desfazer(p, tx(1)); assert.equal(sobra(d), 380); const g = responder(d, tx(1), { tipo: 'grupo', g: 'casa' }, R).estado; assert.deepEqual([jaEntrou(g), sobra(g)], [[], 380]); inteiro(g);
});

test('BIA-2: lançado à mão depois do mesmo gasto do banco: 956,30 esperando e em "É o mesmo"; 932,60 em "É outro"', () => {
  const e0 = chega(base(), linha(1, 23.7)), e = lanca(e0, mao(23.7)); assert.equal(sobra(e), 956.3); inteiro(e); assert.deepEqual(jaEntrou(e), [{ mao: 'mao', id: tx(1), entry: e0.entries[0].id, d: D, v: 23.7, n: 'PADARIA EXEMPLO', g: 'comida', dif: 0 }]);
  const m = resp(e, 'mesmo'); assert.deepEqual([sobra(m), m.entries.map((x) => [x.id, x.n, x.of, x.ofm]), jaEntrou(m)], [956.3, [['mao', 'Pão', tx(1), 1]], []]); inteiro(m); assert.equal(sobra(chega(m, linha(1, 23.7))), 956.3, 'buscar de novo não traz');
  const o = resp(e, 'outro'); assert.deepEqual([sobra(o), jaEntrou(o), o.entries.length], [932.6, [], 2]); inteiro(o); assert.deepEqual(camposDoBanco(o.entries[0]).nb, ['mao'], 'editar não perde a resposta');
  assert.equal(monthPace(ctx(e), '2027-01', H).spent, 23.7); assert.equal(closeWeek(ctx(e), H, { to: 'zero', today: '2027-01-19' }).v, 956.3, 'fechamento');
});
test('BIA-2 e DECISAO-2: a regra é a da conta: 5% ou R$ 2, até 5 dias; na virada da semana, responder não muda o número', () => {
  const n = (v, x) => jaEntrou(lanca(chega(base(), linha(1, 80)), mao(v, x))).length; assert.deepEqual([n(80), n(84), n(84.01), n(76), n(75.99), n(80, { d: '2027-01-07' }), n(80, { d: '2027-01-06' }), n(80, { t: 'in' })], [1, 1, 0, 1, 0, 1, 0, 0]);
  const e = lanca(chega(base(), linha(1, 80, { d: '2027-01-11' })), mao(80, { d: '2027-01-10' })), m = resp(e, 'mesmo'); for (const x of [e, m]) assert.deepEqual([sobra(x), sobra(x, '2027-01-10')], [980, 900]);
});
test('BIA-2: um lançamento à mão explica um gasto só: dois gastos iguais do banco, lançados ou na fila', () => {
  const e = lanca(chega(base(), linha(1, 80), linha(2, 80)), mao(80)); assert.deepEqual([sobra(e), jaEntrou(e).length], [820, 1]); assert.equal(sobra(resp(e, 'mesmo')), 820);
  const f = chega({ ...base(), entries: [mao(80, { d: '2027-01-11' })] }, linha(1, 80, LOJA), linha(2, 80, LOJA)); assert.deepEqual([f.of.fila.map((x) => x.m), sobra(f)], [['dup', 'dup'], 820], 'antes, 900: um dos dois sumia');
});
test('BIA-2: "É outro" na fila vale só para o que a pergunta mostrava; "não é o mesmo" não volta', () => {
  const f = chega({ ...base(), entries: [mao(80, { d: '2027-01-11' })] }, linha(1, 80, LOJA)), o = responder(f, tx(1), { tipo: 'outro' }, R).estado; assert.equal(sobra(o), 820); const g = responder(o, tx(1), { tipo: 'grupo', g: 'compras' }, R).estado; assert.deepEqual([jaEntrou(g), sobra(g)], [[], 820]); inteiro(o); inteiro(g);
  const dois = lanca(o, mao(80, { id: 'mao2' })); assert.deepEqual([pergunta(dois, tx(1), R).sug.entries, sobra(dois)], [['mao2'], 820], 'um lançamento novo ainda pode ser este gasto');
  const c = chega({ ...base(), entries: [mao(80)] }, linha(1, 80)); assert.equal(c.entries[0].ofm, 1); const s = desfazer(c, tx(1)); assert.equal(sobra(s), 820); const t = responder(s, tx(1), { tipo: 'grupo', g: 'comida' }, R).estado; assert.deepEqual([jaEntrou(t), sobra(t), t.entries.length], [[], 820, 2]); inteiro(s); inteiro(t);
});
test('BIA-2: entrada extra lançada à mão e a mesma vinda do banco: soma uma vez (senão a tela promete dinheiro que não existe)', () => {
  const e = lanca(responder(chega(base(), linha(1, 200, { dir: 'in', desc: 'PIX RECEBIDO MARIA EXEMPLO', op: 'PIX' })), tx(1), { tipo: 'renda', modo: 'extra' }, R).estado, mao(200, { t: 'in', g: '' })); assert.deepEqual([sobra(e), sobra(resp(e, 'mesmo')), sobra(resp(e, 'outro'))], [1180, 1180, 1380]); assert.equal(monthPace(ctx(e), '2027-01', H).spent, -200);
});
test('BIA-2: o gasto do banco tinha fechado um plano: em "É o mesmo" o plano passa para o lançamento do dono', () => {
  const e = lanca(chega({ ...base(), plan: [livre('p', 80, { g: 'comida' })] }, linha(1, 80)), mao(80)), m = resp(e, 'mesmo'); assert.deepEqual([sobra(e), sobra(m), m.plan[0].entry, m.entries[0].plan], [900, 900, 'mao', 'livre']); inteiro(m);
});

test('BIA-3: pix a uma pessoa na fila e plano do mesmo valor, em qualquer ordem: 860 antes e depois de "É o plano"', () => {
  for (const e of [chega({ ...base(), plan: [livre('Aula', 120)] }, linha(1, 120, PIX)), com(chega(base(), linha(1, 120, PIX)), livre('Aula', 120))]) {
    assert.deepEqual([e.of.fila[0].m, e.of.fila[0].p, sobra(e), pergunta(e, tx(1), R).sug.plan, gastoDoPlano(e, 'Aula').id], ['pessoa', 'Aula', 860, 'Aula', tx(1)]); inteiro(e);
    assert.equal(sobra(responder(e, tx(1), { tipo: 'plano', plan: 'Aula', g: 'lazer' }, R).estado), 860); const o = responder(e, tx(1), { tipo: 'grupo', g: 'lazer' }, R).estado; assert.deepEqual([sobra(o), jaEntrou(o)], [740, []]); assert.equal(o.cfg.rules[Object.keys(o.cfg.rules).find((k) => /maria/.test(k))], undefined, 'não aprende o nome');
    const sem = rev({ ...e, plan: [] }); assert.deepEqual([sem.of.fila[0].p, sobra(sem)], [undefined, 860]);
  }
  const semGrupo = chega({ ...base(), plan: [{ id: 'ar-1', src: 'aranda', ref: 1, name: 'Aula', d: D, v: 120 }] }, linha(1, 120, PIX)); assert.equal(sobra(responder(semGrupo, tx(1), { tipo: 'plano', plan: 'ar-1' }, R).estado), 860, 'custo do Aranda nasce sem grupo');
});
test('BIA-4: dois planos parecidos e um gasto na fila: sai um plano só; valores em cadeia também', () => {
  const e0 = chega({ ...base(), plan: [livre('Cinema', 50)] }, linha(1, 50, LOJA)); assert.equal(sobra(e0), 930); const e = com(e0, livre('Lanche', 50, { g: 'comida' })); assert.equal(sobra(e), 880); assert.equal(e.of.fila[0].m, 'plano_qual'); inteiro(e);
  for (const plan of ['Cinema', 'Lanche']) assert.equal(sobra(responder(e, tx(1), { tipo: 'plano', plan }, R).estado), 880); const o = responder(e, tx(1), { tipo: 'grupo', g: 'compras' }, R).estado; assert.deepEqual([sobra(o), jaEntrou(o)], [830, []]);
  // 104 serve para os dois planos (100 e 108); 96 só para o de 100. O par mais próximo de 104 é qualquer um deles; os dois gastos têm de caber.
  for (const ls of [[linha(1, 104, LOJA), linha(2, 96, LOJA)], [linha(1, 104), linha(2, 96)], [linha(1, 104), linha(2, 96, LOJA)]]) for (const g of ['lazer', 'comida']) { const c = com(chega(base(), ...ls), livre('a', 100, { g }), livre('b', 108, { g })); assert.equal(sobra(c), 780, '980 - 104 - 96'); }
});
test('BIA-4: gasto ensinado e um plano do mesmo grupo, mas outro plano combina melhor com o valor: pergunta, em vez de ligar ao errado', () => {
  const ar = (v) => ({ id: 'ar-1', src: 'aranda', ref: 1, name: 'Remédio', d: '2027-01-15', v }), e = com(chega({ ...base(), plan: [livre('b', 72.53, { g: 'comida' }), ar(72.83)] }, linha(1, 72.83))); assert.deepEqual([e.of.fila[0].m, pergunta(e, tx(1), R).sug.planos, sobra(e)], ['plano_qual', ['b', 'ar-1'], 834.64], '980 - 72,83 - 72,53'); inteiro(e);
  assert.equal(sobra(responder(e, tx(1), { tipo: 'plano', plan: 'ar-1', g: 'comida' }, R).estado), 834.64); assert.equal(sobra(responder(e, tx(1), { tipo: 'plano', plan: 'b', g: 'comida' }, R).estado), 834.34);
  for (const v of [72, 60]) { const s = chega({ ...base(), plan: [livre('b', 72.83, { g: 'comida' }), ar(v)] }, linha(1, 72.83)); assert.deepEqual([s.of.fila, s.plan[0].entry], [[], s.entries[0].id], 'o do mesmo grupo é o mais próximo: entra sozinho, como antes'); }
  const l = chega({ ...base(), plan: [livre('b', 100, { g: 'comida' }), ar(72.83)] }, linha(1, 72.83)); assert.deepEqual([l.of.fila[0].m, sobra(l)], ['plano_qual', 807.17], '980 - 72,83 - 100: sai da conta o de 72,83');
});
test('BIA-5: mais gastos do que planos: cada um pesa, e só sai da conta o plano que tem um gasto para ele', () => {
  const p = [livre('a', 30, { g: 'comida' }), livre('b', 30, { g: 'comida' })]; for (const [n, certo] of [[1, 920], [2, 920], [3, 890], [4, 860]]) { const e = chega({ ...base(), plan: p }, ...Array.from({ length: n }, (_, i) => linha(i + 1, 30))); assert.equal(sobra(e), certo, `${n} gastos`); inteiro(e); }
  let e = chega({ ...base(), plan: p }, linha(1, 30), linha(2, 30), linha(3, 30)); for (const plan of ['a', 'b']) { if (!e.of.fila.length) break; e = responder(e, e.of.fila[0].id, { tipo: 'plano', plan, g: 'comida' }, R).estado; assert.equal(sobra(e), 890, plan); }
  assert.deepEqual([e.plan.filter((x) => x.entry).length, sobra(e)], [2, 890]);
  const tarefas = [1, 2].map((i) => ({ id: `ar-${i}`, src: 'aranda', ref: i, name: 'Almoço', d: D, v: 30 })); assert.equal(sobra(chega({ ...base(), plan: tarefas }, linha(1, 30), linha(2, 30), linha(3, 30))), 890, 'almoços iguais do Aranda');
});

test('BIA-6: a mesma transação em dois lançamentos: fica o feito à mão, em qualquer ordem da mescla', () => {
  const cel = chega({ ...base(), entries: [mao(80)] }, linha(1, 80)), pc = chega(base(), linha(1, 80)), d = (e, u) => ({ entries: e.entries.map((x) => ({ ...x, u })), u });
  for (const [a, b] of [[5, 6], [6, 5], [5, 5]]) { const x = d(cel, a), y = d(pc, b), m = mesclar('m-2027-01', x, y); assert.ok(sameDoc(m, mesclar('m-2027-01', y, x)), 'ordem'); assert.deepEqual(m.entries.map((z) => z.id), ['mao']); for (const z of [x, y]) assert.ok(sameDoc(mesclar('m-2027-01', m, z).entries, m.entries), 'de novo'); assert.equal(sobra({ ...cel, entries: m.entries }), 900); assert.equal(conferirDoc('m-2027-01', m).fora.length, 0); }
});
test('BIA-6: em meses diferentes, e o plano que o repetido fechava', () => {
  const v = (e) => ({ ...e, of: tx(1), ofa: 1 }), a = v(mao(80, { d: '2027-01-31', ofm: 1 })), b = v({ id: `of-${tx(1).replace(/-/g, '')}`, d: '2027-02-01', v: 80, g: 'comida', t: 'out', plan: 'livre' }), e = { ...base(), entries: [a, b], plan: [livre('p', 80, { entry: b.id })] };
  const r = semGemeos(e); assert.deepEqual([r.entries.map((x) => x.id), r.plan[0].entry, r.entries[0].plan], [['mao'], 'mao', 'livre']); assert.equal(semGemeos(r), r); const s = semGemeos({ ...e, entries: [a] }); assert.equal(s.plan[0].entry, 'mao', 'a mescla do mês já tinha tirado o repetido'); assert.equal(semGemeos(base()).entries.length, 0);
});
test('BIA-6: um feito à mão em cada aparelho, ligados à mesma transação: nada é apagado, e a pergunta decide', () => {
  const um = (id) => ({ entries: [{ ...mao(80, { id }), of: tx(1), ofa: 1, ofm: 1, u: 5 }], u: 5 }), m = umPorTx(mesclar('m-2027-01', um('m1'), um('m2'))); assert.ok(sameDoc(m, mesclar('m-2027-01', um('m2'), um('m1')))); assert.deepEqual(m.entries.map((x) => [x.id, x.of || '', x.gem || '']).sort(), [['m1', tx(1), ''], ['m2', '', tx(1)]]);
  const e = { ...base(), entries: m.entries }; assert.deepEqual([sobra(e), jaEntrou(e)[0].mao, sobra(resp(e, 'mesmo')), resp(e, 'mesmo').entries.map((x) => x.id), sobra(resp(e, 'outro')), jaEntrou(resp(e, 'outro'))], [900, 'm2', 900, ['m1'], 820, []]); inteiro(e);
});

test('BIA-7: no centavo exato do limite de 5%, combina (305,32 e 290,78: diferença de 14,54)', () => { assert.deepEqual([305.32, 305.33].map((v) => jaEntrou(com(chega(base(), linha(1, v)), livre('p', 290.78))).length), [1, 0]); });
test('LEO-1b: "É outro" sem rede sobrevive à mudança de valor no Aranda, e o Desfazer da resposta também', () => {
  const T = 1_800_000_000_000, p = { id: 'ar-7', src: 'aranda', ref: 7, name: 'Pão', d: '2027-01-14', v: 23.7, u: T }, doc = { items: [p], u: T }, e = { ...chega(base(), linha(1, 23.7)), plan: [p] }; assert.equal(sobra(e), 956.3);
  const real = stampDoc(doc, { ...doc, items: resp(e, 'outro').plan }, T + 100), ar = { items: [{ ...p, v: 24, u: T + 200 }], u: T + 200 };
  for (const m of [mesclar('plan', real, ar), mesclar('plan', ar, real)]) { const x = { ...e, plan: m.items }; assert.deepEqual([m.items[0].v, jaEntrou(x), sobra(x)], [24, [], 932.3], '980 - 23,70 - 24'); assert.equal(conferirDoc('plan', m).fora.length, 0); }
  const volta = stampDoc(real, { ...real, items: [p] }, T + 300); for (const m of [mesclar('plan', real, volta), mesclar('plan', volta, real)]) assert.deepEqual([m.items[0].nb, sobra({ ...e, plan: m.items })], [undefined, 956.3], 'desfeito aqui, não volta da conta');
});
test('listas de "é outro" tortas são recusadas; "Apagar o que veio do banco" não deixa rastro', () => {
  for (const nb of ['x', {}, [5], ['<b>'], Array(NB_MAX + 1).fill('a')]) { assert.equal(conferirDoc('m-2027-01', { entries: [mao(1, { nb })] }).fora.length, 1); const f = chega(base(), linha(1, 9, LOJA)).of; assert.equal(conferirDoc('of', { ...f, fila: [{ ...f.fila[0], nb }] }).fora.length, 1); }
  for (const x of [{ gem: 'x' }, { nbu: 'x' }]) assert.equal(conferirDoc('m-2027-01', { entries: [mao(1, x)] }).fora.length, 1); for (const x of [{ fe: 'x' }, { se: {} }, { nbu: -1 }]) assert.equal(conferirDoc('plan', { items: [livre('p', 1, x)] }).fora.length, 1);
  const a = apagarDoBanco(resp(lanca(chega(base(), linha(1, 23.7)), mao(23.7)), 'outro')); assert.deepEqual(a.entries, [mao(23.7)]);
});
test('pergunta que já não vale não grava nada; com o banco desligado a pergunta é a mesma (KK-1)', () => {
  const m = lanca(chega(base(), linha(1, 23.7)), mao(23.7)), c = conta(chega(base(3100), linha(1, 240, LUZ)));
  for (const [e, x] of [[m, { entries: m.entries.slice(0, 1) }], [m, { entries: m.entries.slice(1) }], [c, { fixed: [] }], [c, { entries: [] }]]) for (const r of ['mesmo', 'outro']) assert.equal(responderJaEntrou({ ...e, ...x }, jaEntrou(e)[0], r, R), null);
  for (const e of [m, c]) { assert.equal(resp(e, 'xx'), null); assert.deepEqual(jaEntrou({ ...e, of: { ...e.of, ini: '' } }), jaEntrou(e)); }
});

test('sorteio com valores repetidos: cada gasto do banco pesa ao menos uma vez, responder "É o mesmo" não muda a semana, e a ordem das listas também não', () => {
  let s = 7; const rnd = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; }; let perguntas = 0;
  for (let k = 0; k < 1500; k++) {
    let e = base(4340), n = 0; const gastos = [], passos = 3 + rnd(6), val = () => [30, 30, 31, 32, 240][rnd(5)];
    for (let i = 0; i < passos; i++) { const v = val(), q = rnd(6), d = `2027-01-1${1 + rnd(3)}`; n++;
      if (q < 3) { const x = [{}, LOJA, PIX, LUZ][rnd(4)]; gastos.push([n, v, x]); e = rev(chega(e, linha(n, v, { ...x, d }))); } else if (q === 3) e = com(e, livre(`p${n}`, v, { d, g: ['comida', 'lazer', undefined][rnd(3)] })); else if (q === 4) e = lanca(e, mao(v, { id: `m${n}`, d })); else e = conta(e); }
    const cents = (x) => Math.round(x * 100), W = weekInfo(ctx(e), H, H), a = cents(W.sobra), noConta = new Set([...jaEntrou(e).filter((q) => q.conta).map((q) => q.id), ...e.of.fila.filter((f) => f.fi).map((f) => f.id)]); inteiro(e);
    // KK-1: o do banco que repete um lançamento à mão que parece a conta: é o mesmo dinheiro visto três vezes, e pesa na conta.
    const naConta = new Set(jaEntrou(e).filter((q) => q.meu && q.conta).map((q) => q.entry)); for (const q of jaEntrou(e)) if (naConta.has(q.mao)) noConta.add(q.id); for (const f of e.of.fila) if (f.m === 'dup' && pergunta(e, f.id, R).sug.entries.some((x) => naConta.has(x))) noConta.add(f.id); for (const id of contasEsperando(e).values()) noConta.add(id); // KK1-B: com os três, a pergunta é uma por vez
    const minimo = gastos.filter(([i]) => !noConta.has(tx(i)) && e.of.visto[tx(i)]?.k !== 'fx').reduce((t, [, v]) => t + cents(v), 0) ; assert.ok(cents(W.allow) - a >= minimo, `sorteio ${k}: some dinheiro (${cents(W.allow) - a} < ${minimo})`);
    assert.equal(cents(sobra({ ...e, entries: [...e.entries].reverse(), plan: [...e.plan].reverse(), of: { ...e.of, fila: [...e.of.fila].reverse() } })), a, `sorteio ${k}: ordem`);
    for (let g = 0; g < 20; g++) { const q = jaEntrou(e).find((x) => !x.dif && !x.conta); if (!q) break; perguntas++; const y = resp(e, 'mesmo', q); assert.ok(y, `sorteio ${k}: recusada`); e = y; assert.equal(cents(sobra(e)), a, `sorteio ${k}: "É o mesmo" mudou o número`); }
  }
  assert.ok(perguntas > 100, String(perguntas));
});
