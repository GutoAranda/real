// KK-1: o mesmo dinheiro conta uma vez só, venha de onde vier. A tabela completa: cada par de origens, nas duas ordens de chegada, com o banco ligado e
// desligado. Dados fictícios. Semana de 1.050 = 4.650 / 31 x 7. Conta de 189 criada em 13/01, dia 12: cai nos 21 dias de 11 a 31, 189 / 21 x 7 = 63 por semana.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, weekView, monthPace, setFixed, removeFixed, closeWeek, installmentPurchase } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, contasEsperando, responderJaEntrou, responder, desfazer, corrigir, camposDoBanco, contaSegue, naConta, mudarDia } from './of.js';
import { mesclar, apagarDoBanco, semGemeos } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', D = '2027-01-12', R = { today: H, agora: 9 }, tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, V = 189;
const vazio = (x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: { 'luz exemplo': 'casa' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [],
  of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
const linha = (n, x = {}) => ({ of: tx(n), d: D, v: V, dir: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const rev = (e) => casarFila(e, { today: H }), chega = (e, ...l) => rev(aplicar(e, decidir(e, l, { today: H }), R).estado);
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) }), sobra = (e, k = H) => weekInfo(ctx(e), k, H).sobra;
const lanca = (e, x) => rev({ ...e, entries: [...e.entries, { d: D, v: V, g: 'casa', n: '', t: 'out', ...x }] }), plano = (e, x) => rev({ ...e, plan: [...e.plan, { d: '2027-01-14', v: V, ...x }] });
const conta = (e, x = {}) => rev({ ...e, fixed: setFixed(e, { id: 'luz', kind: 'conta', name: 'Luz', v: V, day: 12, first: '2027-01', off: false, paid: {}, ...x }, H) });
const inteiro = (e) => { const d = weekView(ctx(e), H, H).detail; assert.equal(Math.round((d.total - d.spent - d.reserved - d.conferir) * 100) / 100, d.free); for (const [id, doc] of [['plan', { items: e.plan }], ['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries }], ['of', e.of], ['cfg', e.cfg]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };

/** Põe a origem no estado; `n` (1 ou 2) separa as duas do par. A nota do lançamento à mão fica vazia: ela é opcional, e o nome não ajuda. */
const POE = {
  banco: (e, n) => chega(e, linha(n)),
  mao: (e, n) => lanca(e, { id: `mao${n}` }),
  confirmado: (e, n) => { const x = lanca(e, { id: `mao${n}` }); return rev({ ...x, entries: x.entries.map((y) => (y.id === `mao${n}` ? { ...y, of: tx(n), ofa: 1, ofm: 1, ofc: 'aaaaaaaaaaa1' } : y)) }); },
  plano: (e, n) => plano(e, { id: `p${n}`, src: 'livre', name: `Plano ${n}`, g: 'lazer' }),
  aranda: (e, n) => plano(e, { id: `ar-${n}`, src: 'aranda', ref: n, name: `Tarefa ${n}` }),
  conta: (e) => conta(e, !e.fixed.length ? {} : { id: 'agua', name: 'Agua' }),
  extra: (e, n) => lanca(e, { id: `mao${n}`, t: 'in', g: '' }),
  extraBanco: (e, n) => { const x = chega(e, linha(n, { dir: 'in', desc: 'PIX RECEBIDO MARIA EXEMPLO', op: 'PIX' })); return x.of.fila.some((f) => f.id === tx(n) && f.m === 'entrada') ? responder(x, tx(n), { tipo: 'renda', modo: 'extra' }, R).estado : x; },
};
/** Responde tudo o que o app pergunta, na fila e em "É o que já entrou?", sempre igual. O que o app resolveu sozinho, em 'outro', o dono corrige. */
function responde(e, r) {
  for (let i = 0; i < 12; i++) {
    const f = e.of.fila[0], q = jaEntrou(e)[0]; let y;
    if (!f && !q) return e;
    if (!f) y = responderJaEntrou(e, q, r, R);
    else if (r === 'outro') y = responder(e, f.id, f.m === 'dup' ? { tipo: 'outro' } : f.t === 'in' ? { tipo: 'renda', modo: 'extra' } : { tipo: 'grupo', g: 'casa' }, R).estado;
    else y = responder(e, f.id, f.m === 'dup' ? { tipo: 'mesmo', entry: e.entries.find((x) => !x.of).id } : { tipo: 'plano', plan: e.plan.find((p) => !p.entry).id, g: 'casa' }, R).estado;
    assert.ok(y, 'resposta aceita'); e = y; inteiro(e);
  }
  assert.fail('pergunta sem fim');
}
const naoEra = (e) => { for (const n of [1, 2]) if (e.of.visto[tx(n)]?.k === 'fx' || (e.entries.some((x) => x.of === tx(n) && x.ofm) && e.entries.length === 1)) { const x = e.entries.find((y) => y.of === tx(n)); return corrigir(e, tx(n), x?.t === 'in' ? { tipo: 'renda', modo: 'extra' } : { tipo: 'grupo', g: 'casa' }, R).estado; } return e; };

// [um, outro, esperando, "É o mesmo", "É outro", o app pergunta?]. Sem pergunta, são duas coisas: contam as duas, e o número é um só.
const G = 1050 - V, C = 1050 - 63, CG = C - V, GG = G - V; // um gasto (ou plano): 861; a conta: 987; a conta e um gasto: 798; dois gastos: 672
const TABELA = [
  ['banco', 'banco', GG, GG, GG, 0], ['banco', 'mao', G, G, GG, 1], ['banco', 'confirmado', GG, GG, GG, 0], ['banco', 'plano', G, G, GG, 1], ['banco', 'aranda', G, G, GG, 1], ['banco', 'conta', C, C, CG, 1],
  ['mao', 'mao', GG, GG, GG, 0], ['mao', 'confirmado', GG, GG, GG, 0], ['mao', 'plano', G, G, GG, 1], ['mao', 'aranda', G, G, GG, 1], ['mao', 'conta', C, C, CG, 1],
  ['confirmado', 'confirmado', GG, GG, GG, 0], ['confirmado', 'plano', G, G, GG, 1], ['confirmado', 'aranda', G, G, GG, 1], ['confirmado', 'conta', C, C, CG, 1],
  ['plano', 'plano', GG, GG, GG, 0], ['plano', 'aranda', GG, GG, GG, 0], ['plano', 'conta', CG, CG, CG, 0], ['aranda', 'aranda', GG, GG, GG, 0], ['aranda', 'conta', CG, CG, CG, 0], ['conta', 'conta', 1050 - 126, 1050 - 126, 1050 - 126, 0],
  ...['banco', 'mao', 'confirmado', 'plano', 'aranda'].flatMap((o) => [['extra', o, 1050, 1050, 1050, 0], ['extraBanco', o, 1050, 1050, 1050, 0]]), ['extra', 'conta', C + V, C + V, C + V, 0], ['extraBanco', 'conta', C + V, C + V, C + V, 0],
  ['extra', 'extra', 1050 + 2 * V, 1050 + 2 * V, 1050 + 2 * V, 0], ['extraBanco', 'extraBanco', 1050 + 2 * V, 1050 + 2 * V, 1050 + 2 * V, 0], ['extra', 'extraBanco', 1050 + V, 1050 + V, 1050 + 2 * V, 1],
];
test('a tabela tem todos os pares das 8 origens, uma vez cada', () => {
  const o = Object.keys(POE), pares = new Set(TABELA.map(([a, b]) => [a, b].sort().join('+'))); assert.equal(TABELA.length, (o.length * (o.length + 1)) / 2); assert.equal(pares.size, TABELA.length);
});
for (const [a, b, espera, mesmo, outro, pergunta] of TABELA) for (const [x, y] of a === b ? [[a, b]] : [[a, b], [b, a]]) test(`${x} e depois ${y}: ${espera} esperando, ${mesmo} "É o mesmo", ${outro} "É outro"`, () => {
  const e = POE[y](POE[x](vazio(), 1), 2), n = e.of.fila.length + jaEntrou(e).length, sozinho = Object.keys(e.of.visto).length + e.entries.filter((z) => z.ofm && z.id === 'mao1' && y !== 'confirmado' && x !== 'confirmado').length;
  assert.equal(sobra(e), espera, 'esperando'); inteiro(e); assert.equal(n + sozinho > 0, !!pergunta, 'pergunta, ou resolveu sozinho');
  assert.equal(sobra(responde(e, 'mesmo')), mesmo, 'É o mesmo'); assert.equal(sobra(responde(n ? e : naoEra(e), 'outro')), outro, 'É outro');
  // Banco desligado: o que já está gravado pesa igual, com a mesma pergunta. O que ainda esperava na fila some com ela (apagarDoBanco).
  if (!e.of.fila.length) { const off = { ...e, of: { ...e.of, ini: '' } }; assert.deepEqual([sobra(off), jaEntrou(off)], [espera, jaEntrou(e)], 'banco desligado'); assert.equal(sobra(responde(off, 'mesmo')), mesmo); if (n) assert.equal(sobra(responde(off, 'outro')), outro); }
  // Sem nunca ter ligado o banco: só o que não vem dele.
  if (![a, b].some((o) => /banco|confirmado/i.test(o))) { const nunca = { ...vazio(), of: null }, z = POE[y](POE[x]({ ...nunca, of: undefined }, 1), 2); assert.equal(sobra({ ...z, of: null }), espera); assert.equal(jaEntrou({ ...z, of: null }).length, pergunta); for (const [r, certo] of [['mesmo', mesmo], ['outro', outro]]) { let w = { ...z, of: {} }; for (const q of jaEntrou(w)) w = responderJaEntrou(w, q, r, R); assert.deepEqual([sobra(w), jaEntrou(w), w.of], [certo, [], {}], 'e não cria documento do banco'); } }
});

test('KK-1, os 4 casos do roteiro do Kaká, conta criada antes e depois, banco ligado e desligado: 987, 987 e 798', () => {
  for (const x of [{ n: 'Luz' }, { n: '' }, { n: 'Padaria' }]) for (const banco of [{}, { of: tx(1), ofa: 1, ofm: 1 }]) for (const ini of ['2027-01-01', '']) for (const antes of [true, false]) {
    const v = vazio(); v.of.ini = ini; const e = antes ? lanca(conta(v), { id: 'm', ...x, ...banco }) : conta(lanca(v, { id: 'm', ...x, ...banco })); assert.equal(sobra(e), 987);
    assert.deepEqual(jaEntrou(e), [{ conta: 'luz', ym: '2027-01', id: banco.of || 'm', entry: 'm', d: D, v: V, n: x.n, g: 'casa', dif: 0, meu: 1 }]);
    const q = jaEntrou(e)[0], m = responderJaEntrou(e, q, 'mesmo', R), o = responderJaEntrou(e, q, 'outro', R); inteiro(m); inteiro(o);
    assert.deepEqual([sobra(m), jaEntrou(m), m.fixed[0].paid['2027-01'], m.entries[0].cta, m.entries.length], [987, [], D, 'luz|2027-01', 1], 'o que o dono lançou não some'); assert.deepEqual([sobra(o), jaEntrou(o), o.entries[0].nb], [798, [], ['luz']]);
    assert.deepEqual([m, o].map((y) => monthPace(ctx(y), '2027-01', H).spent), [0, V]); assert.equal(responderJaEntrou(m, q, 'mesmo', R), null, 'já respondida');
    for (const y of [m, o]) { const s = y.entries[0], editado = { ...y, entries: [{ id: s.id, d: s.d, v: s.v, g: s.g, n: 'outra nota', t: 'out', ...camposDoBanco(s) }] }; assert.deepEqual([sobra(editado), jaEntrou(editado)], [sobra(y), []], 'editar não perde a resposta'); }
  }
});
test('KK-1: a tolerância é a de hoje: 5%, no mínimo R$ 2, e 5 dias; com o mesmo nome, outro valor também pergunta', () => {
  const n = (x, y = {}) => jaEntrou(conta(lanca(vazio(), { id: 'm', ...x }), y)).length;
  assert.deepEqual([198.45, 198.46, 179.55, 179.54].map((v) => n({ v })), [1, 0, 1, 0]); assert.deepEqual([['2027-01-07', 12], ['2027-01-06', 12], [D, 17], [D, 18]].map(([d, day]) => n({ d }, { day })), [1, 0, 1, 0]);
  assert.deepEqual([[32, 30], [32.01, 30]].map(([v, c]) => n({ v }, { v: c })), [1, 0]); assert.deepEqual([n({ v: 236.4, n: 'Luz' }), n({ v: 236.4 }), n({ t: 'in' })], [1, 0, 0]);
  const e = conta(lanca(vazio(), { id: 'm', v: 195 })), m = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.equal(sobra(e), 981, 'pesa só o que passa da conta'); assert.equal(m.fixed[0].pv['2027-01'], 195); assert.equal(sobra(m), 985, '1.050 - 195 / 21 x 7: a conta inteira passa a ser do mês');
});
test('KK-1: um lançamento explica uma conta só, e uma conta, um lançamento só', () => {
  const e = conta(lanca(lanca(vazio(), { id: 'a' }), { id: 'b' })); assert.deepEqual([sobra(e), jaEntrou(e).length], [798, 1]); const m = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.deepEqual([sobra(m), jaEntrou(m)], [798, []]);
  const c = conta(conta(lanca(vazio(), { id: 'a' })), { id: 'agua', name: 'Agua' }); assert.deepEqual([sobra(c), jaEntrou(c).length], [924, 1]); const o = responderJaEntrou(c, jaEntrou(c)[0], 'outro', R); assert.deepEqual([sobra(o), jaEntrou(o).length], [924, 1], '"É outro" passa à outra conta'); assert.equal(sobra(responderJaEntrou(o, jaEntrou(o)[0], 'outro', R)), 735);
});
test('KK-1: banco, à mão e conta, os três do mesmo dinheiro, em toda ordem: 987 até o fim; e com dois pagamentos de verdade, os dois pesam', () => {
  const P = { b: (e) => chega(e, linha(1)), m: (e) => lanca(e, { id: 'mao1' }), c: (e) => conta(e) };
  for (const dia of [D, '2027-01-11']) for (const desc of ['LUZ EXEMPLO', 'LOJA EXEMPLO']) for (const o of ['bmc', 'bcm', 'mbc', 'mcb', 'cbm', 'cmb']) {
    let e = vazio(); for (const k of o) e = k === 'b' ? chega(e, linha(1, { d: dia, desc })) : P[k](e);
    if (e.of.fila[0]?.m === 'grupo') continue; assert.equal(sobra(e), 987, `${o} ${desc}`); inteiro(e);
    for (let i = 0; i < 6 && (e.of.fila.length || jaEntrou(e).length); i++) { const f = e.of.fila[0]; e = f ? responder(e, f.id, { tipo: 'mesmo', entry: 'mao1' }, R).estado : responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.equal(sobra(e), 987, `${o} ${desc}, resposta ${i}`); inteiro(e); }
    assert.deepEqual([e.of.fila, jaEntrou(e)], [[], []]); const dois = chega(e, linha(2, { d: D })); assert.equal(sobra(dois), 798, `${o} ${desc}: o segundo pagamento do banco não some`);
  }
});
test('KK-1: "não é o que lancei à mão" e "a conta é o que lancei": o do banco pesa, e a pergunta não volta', () => {
  const e = lanca(conta(vazio()), { id: 'mao1', d: '2027-01-11', g: 'comida' }), m = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R), b = chega(m, linha(1)); assert.deepEqual([b.of.fila[0].m, sobra(b)], ['dup', 987]);
  const o = responder(b, tx(1), { tipo: 'outro' }, R).estado; assert.equal(sobra(o), 798); const g = responder(o, tx(1), { tipo: 'grupo', g: 'casa' }, R).estado; assert.deepEqual([sobra(g), jaEntrou(g)], [798, []]); inteiro(g);
  // Ao contrário: a conta é o do banco, e o do dono é outro gasto.
  const x = chega(lanca(conta(vazio()), { id: 'mao1', d: '2027-01-11', g: 'comida' }), linha(1)), y = responder(x, tx(1), { tipo: 'outro' }, R).estado; assert.deepEqual([sobra(y), y.of.visto[tx(1)].k, y.entries[0].nb, jaEntrou(y)], [798, 'fx', ['luz'], []]);
});
test('KK-1: a conta muda depois da resposta: desmarcada, continua uma vez; apagada, o lançamento volta a pesar, e semana que terminou não muda', () => {
  const e = conta(lanca(vazio(), { id: 'm' })), m = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.equal(sobra({ ...m, fixed: m.fixed.map((f) => ({ ...f, paid: {}, pv: {} })) }), 987);
  const a = { ...m, fixed: removeFixed(m, 'luz', H) }; assert.equal(sobra(a), 861); const T2 = '2027-01-20', antes = weekInfo(ctx(m), D, T2).sobra, d = { ...m, fixed: removeFixed(m, 'luz', T2) }; assert.equal(weekInfo(ctx(d), D, T2).sobra, antes);
  const paga = conta(lanca(vazio(), { id: 'm', v: 185 }), { paid: { '2027-01': D } }), p = responderJaEntrou(paga, jaEntrou(paga)[0], 'mesmo', R); assert.deepEqual([sobra(paga), sobra(p), p.fixed], [987, 987, paga.fixed], 'já estava paga: fica como estava');
});
test('KK-1: a compra parcelada não pergunta: o lançamento "(1 de N)" e a parcela já andam juntos', () => {
  let k = 0; const c = installmentPurchase({ total: 600, n: 3, d: D, name: 'Tênis', g: 'compras', newId: () => `c${++k}` }), v = vazio(), e = { ...v, entries: [c.entry], fixed: setFixed(v, c.fixed, H) }; assert.deepEqual([jaEntrou(e), sobra(e)], [[], 850]);
  const f = conta(e, { v: 200 }); assert.deepEqual(jaEntrou(f), []); assert.deepEqual(jaEntrou(plano(e, { id: 'p', src: 'livre', name: 'x', v: 200 })), []);
});
test('KK-1: fechamento e semana passada usam o mesmo número; "Apagar o que veio do banco" não leva as respostas do dono', () => {
  const e = conta(lanca(vazio(), { id: 'm', of: tx(1), ofa: 1, ofm: 1 })), T2 = '2027-01-19'; assert.equal(closeWeek(ctx(e), H, { to: 'zero', today: T2 }).v, 987); assert.equal(weekInfo(ctx(e), H, T2).sobra, 987);
  for (const [r, certo] of [['mesmo', 987], ['outro', 798]]) { const a = apagarDoBanco(responderJaEntrou(e, jaEntrou(e)[0], r, R), 5); assert.deepEqual([a.entries[0].of, sobra(a), jaEntrou(a)], [undefined, certo, []], r); inteiro(a); }
  const p = plano(lanca(vazio(), { id: 'm' }), { id: 'p', src: 'livre', name: 'x' }), o = apagarDoBanco(responderJaEntrou(p, jaEntrou(p)[0], 'outro', R), 5); assert.deepEqual([sobra(o), jaEntrou(o)], [672, []]);
  const s = desfazer(responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R), tx(1)); assert.equal(sobra(s), 798, 'separado do banco: o lançamento segue sendo a conta, e o do banco pesa');
});
test('KK-1: ligação torta é recusada; conta que não existe não esconde o gasto', () => {
  for (const cta of [5, '', 'luz', 'luz|2027', 'luz|2027-13', '<b>|2027-01', 'luz|2027-01|x', {}]) assert.equal(conferirDoc('m-2027-01', { entries: [{ id: 'm', d: D, v: 1, t: 'out', cta }] }).fora.length, 1, String(cta));
  assert.equal(sobra(lanca(vazio(), { id: 'm', cta: 'sumiu|2027-01' })), 861);
});
test('KK-1: num aparelho o do banco virou a conta, no outro se ligou ao lançamento à mão: fica o do dono, como a conta, e a transação num lugar só', () => {
  const b = chega(conta(vazio()), linha(1)), e = { ...b, entries: [{ id: 'm', d: D, v: V, g: 'casa', n: '', t: 'out', of: tx(1), ofa: 1, ofm: 1 }] }; assert.equal(b.of.visto[tx(1)].k, 'fx');
  const j = semGemeos(e); assert.deepEqual([j.entries[0].cta, Object.keys(j.of.visto), sobra(e), sobra(j), jaEntrou(j)], ['luz|2027-01', [], 987, 987, []]); assert.equal(semGemeos(j), j); inteiro(j);
});
test('KK-1: a leitura de três anos de lançamentos com vinte contas não trava a tela', () => {
  const v = vazio(), dia = (i) => new Date(Date.UTC(2025, 0, 1 + (i % 740))).toISOString().slice(0, 10), e = { ...v, fixed: Array.from({ length: 20 }, (_, i) => ({ id: `c${i}`, kind: 'conta', name: `Conta ${i}`, v: 50 + i * 37, day: 1 + i, first: '2025-01', paid: {} })), entries: Array.from({ length: 3000 }, (_, i) => ({ id: `m${i}`, d: dia(i), v: 10 + (i * 7.31) % 700, g: 'casa', n: '', t: 'out' })) };
  const t = performance.now(); jaEntrou(e); const ms = performance.now() - t; assert.ok(ms < 1500, `${ms.toFixed(0)} ms`);
});
test('KK-1: enquanto a pergunta espera, a conta não aparece como vencida; depois de "É outro", volta; em "É o mesmo", está paga', () => {
  const nomes = (e) => [...contasEsperando(e).keys()], e = conta(lanca(vazio(), { id: 'm' })), sem = conta(vazio()); assert.deepEqual([nomes(sem), nomes(e)], [[], ['luz|2027-01']]);
  assert.deepEqual(nomes(responderJaEntrou(e, jaEntrou(e)[0], 'outro', R)), []); const m = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.deepEqual([nomes(m), m.fixed[0].paid], [[], { '2027-01': D }]);
  const duas = conta(e, { id: 'agua', name: 'Agua', v: 60 }); assert.deepEqual(nomes(duas), ['luz|2027-01'], 'a outra conta vencida continua avisando');
  const f = chega(conta(vazio()), linha(1, { v: 220 })); assert.equal(f.of.fila[0].m, 'fixa_valor'); assert.deepEqual(nomes(f), ['luz|2027-01'], 'na fila, "É a conta Luz?"');
});

/** Responde tudo com "É o mesmo" (a fila: o duplicado é o à mão; o resto é a conta) e confere o número a cada resposta. */
const ateOFim = (e, certo, quem) => { for (let i = 0; i < 6 && (e.of.fila.length || jaEntrou(e).length); i++) { const f = e.of.fila[0]; e = rev(f ? responder(e, f.id, f.m === 'dup' ? { tipo: 'mesmo', entry: 'm' } : { tipo: 'fixa', id: 'luz', ym: '2027-01' }, R).estado : responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R)); inteiro(e); assert.ok(Math.abs(sobra(e) - certo) <= 0.7, `${quem}, resposta ${i}: ${sobra(e)}`); } assert.deepEqual([e.of.fila, jaEntrou(e)], [[], []], quem); return e; };
test('KK1-A: o banco paga a conta com outro valor, ou em outro dia, que o lançado à mão: pesa uma vez e pergunta, nas 6 ordens e com a resposta no meio', () => {
  // [à mão, banco, dia à mão, dia do banco, no fim]: 1.050 - banco / 3
  for (const [vm, vb, dm, db, certo] of [[190, 189.9, D, D, 986.7], [189, 189, '2027-01-09', '2027-01-13', 987], [180, 198, D, D, 984], [198, 180, D, '2027-01-11', 990]]) for (const nome of ['', 'Luz']) for (const cedo of [false, true]) for (const o of ['bmc', 'bcm', 'mbc', 'mcb', 'cbm', 'cmb']) {
    const quem = `${o} ${vm} ${vb} "${nome}" ${cedo}`; let e = vazio(); for (const k of o) { e = k === 'b' ? chega(e, linha(1, { d: db, v: vb })) : k === 'm' ? lanca(e, { id: 'm', v: vm, d: dm, n: nome }) : conta(e); if (cedo && jaEntrou(e)[0]?.conta) e = rev(responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R)); }
    inteiro(e); const antes = sobra(e); assert.ok(antes >= 972 && antes <= 990.01, `${quem}: ${antes}`); assert.ok(e.of.fila.length + jaEntrou(e).length <= 1, `${quem}: uma pergunta por vez`);
    if (!cedo) { let x = e; for (let i = 0; i < 6 && jaEntrou(x).length; i++) x = rev(responderJaEntrou(x, jaEntrou(x)[0], 'mesmo', R)); assert.equal(e.of.fila.length ? certo : sobra(x), certo, quem); assert.ok(e.of.fila.length + jaEntrou(e).length === 1, `${quem}: pergunta`); }
    let z = e; for (let i = 0; i < 6 && (z.of.fila.length || jaEntrou(z).length); i++) { const f = z.of.fila[0]; z = rev(f ? responder(z, f.id, f.m === 'dup' ? { tipo: 'mesmo', entry: 'm' } : { tipo: 'fixa', id: 'luz', ym: '2027-01' }, R).estado : responderJaEntrou(z, jaEntrou(z)[0], 'mesmo', R)); inteiro(z); } assert.equal(sobra(z), certo, `${quem}: no fim`);
  }
  const e = chega(conta(lanca(vazio(), { id: 'm', v: 190 })), linha(1, { v: 189.9 })), o = responderJaEntrou(e, jaEntrou(e)[0], 'outro', R); assert.deepEqual([sobra(e), sobra(o), jaEntrou(o)], [986.7, 796.7, []], '"É outro": são dois gastos');
});
test('KK1-A: o que o dono lançou e repete OUTRO gasto do banco fica com ele, e não com a conta já paga', () => {
  const e = lanca(chega(conta(vazio()), linha(1, { v: 189.9 }), linha(2, { desc: 'LOJA EXEMPLO', v: 190 })), { id: 'm', v: 190, d: '2027-01-11' }); assert.equal(e.of.fila[0].m, 'dup'); assert.equal(sobra(e), 796.7); assert.deepEqual(jaEntrou(e), []);
});
test('KK1-A: sem grupo ensinado, o banco com outro valor pergunta pela conta que o dono já disse que é o lançamento dele', () => {
  const m = conta(lanca(vazio(), { id: 'm', v: 180 }), { name: 'Agua' }), e = chega(responderJaEntrou(m, jaEntrou(m)[0], 'mesmo', R), linha(1, { v: 198, desc: 'AGUA EXEMPLO' })); assert.deepEqual(e.of.fila.map((f) => [f.m, f.fi]), [['fixa_valor', 'luz']]);
  assert.equal(sobra(e), 1050 - 60 - 18, 'pesa só o que passa'); assert.equal(sobra(responder(e, tx(1), { tipo: 'fixa', id: 'luz', ym: '2027-01' }, R).estado), 984);
});
test('KK1-B: banco e à mão iguais, acima da conta: 980 esperando, com uma pergunta por vez, e 984,67 no fim', () => {
  for (const o of ['bmc', 'bcm']) { let e = vazio(); for (const k of o) e = k === 'b' ? chega(e, linha(1, { v: 196 })) : k === 'm' ? lanca(e, { id: 'm', v: 196, d: '2027-01-11' }) : conta(e); assert.deepEqual([sobra(e), jaEntrou(e).length + e.of.fila.length], [980, 1], o); inteiro(e);
    const a = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.deepEqual([sobra(a), jaEntrou(a).length], [984.67, 1]); const b = responderJaEntrou(a, jaEntrou(a)[0], 'mesmo', R); assert.deepEqual([sobra(b), jaEntrou(b)], [984.67, []]); assert.equal(sobra(responderJaEntrou(a, jaEntrou(a)[0], 'outro', R)), 788.67); }
});
test('KK1-C: corrigir o lançamento depois de "É o mesmo" corrige a conta paga: valor para mais e para menos, dia, e exclusão', () => {
  const base = (v, x = {}) => { const e = conta(lanca(vazio(), { id: 'm', v, ...x })); return responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); }, edita = (e, y) => { const x = e.entries[0], n = { ...x, ...y }; return { ...e, fixed: contaSegue(e, x, n), entries: [n] }; };
  for (const banco of [{}, { of: tx(1), ofa: 1, ofm: 1 }]) { assert.equal(sobra(base(198, banco)), 984); assert.deepEqual([[198, 189, 987], [189, 198, 984], [196, 100, 1016.67], [196, 300, 950]].map(([a, b]) => sobra(edita(base(a, banco), { v: b }))), [987, 984, 1016.67, 950]); }
  const d = edita(base(198), { d: '2027-01-11' }); assert.deepEqual([sobra(d), d.fixed[0].paid['2027-01'], sobra(edita(d, { v: 189 }))], [984, '2027-01-11', 987], 'mudou o dia e depois o valor'); inteiro(d);
  const m = mudarDia(base(198, { of: tx(1), ofa: 1, ofm: 1 }), tx(1), '2027-01-11', { today: H }); assert.deepEqual([m.fixed[0].paid['2027-01'], sobra(m)], ['2027-01-11', 984]);
  const apagado = { ...base(198), entries: [] }; assert.equal(sobra(apagado), 984, 'apagado: a conta segue paga com o valor que ele disse; desmarca em Contas');
  // A conta que não foi paga por este lançamento não muda: o banco a pagou, ou o dono a marcou em outro dia.
  const b = chega(base(190), linha(1, { v: 189.9 })); assert.equal(contaSegue(b, b.entries[0], { ...b.entries[0], v: 100 }), b.fixed); assert.equal(sobra(edita(b, { v: 100 })), 986.7);
  const p = conta(lanca(vazio(), { id: 'm' }), { paid: { '2027-01': '2027-01-10' } }), q = responderJaEntrou(p, jaEntrou(p)[0], 'mesmo', R); assert.equal(contaSegue(q, q.entries[0], { ...q.entries[0], v: 100 }), q.fixed);
  // O banco mudou o valor e o dono aceitou.
  const r1 = base(198, { of: tx(1), ofa: 1, ofm: 1 }), mudou = { ...r1, of: { ...r1.of, fila: [{ id: tx(1), d: D, v: 189, t: 'out', n: 'LUZ EXEMPLO', m: 'mudou', ref: '', tp: 'conta', st: 'ok', fx: 1 }] } }; assert.equal(sobra(responder(mudou, tx(1), { tipo: 'atualizar' }, R).estado), 987);
});
test('KK1-D: a conta fica com o lançamento mais parecido, e não com o que o banco já confirmou como outra compra', () => {
  let e = lanca(vazio(), { id: 'farm', v: 157.04, g: 'saude' }); e = chega(e, linha(1, { v: 157.04, desc: 'FARMACIA EXEMPLO' })); assert.equal(e.entries[0].ofm, 1); e = chega(e, linha(2, { v: 160.65, desc: 'AGUA EXEMPLO', d: '2027-01-11' }));
  e = lanca(conta(e, { id: 'agua', name: 'Agua', v: 161.09 }), { id: 'm', v: 160.65, d: '2027-01-11' }); assert.equal(sobra(e), 839.26); assert.ok(!jaEntrou(e).some((q) => q.entry === 'farm')); inteiro(e);
  const z = ateOFim(e, 839.41, 'agua'); assert.equal(sobra(z), 839.41);
});
test('naConta: o rótulo "já está em Contas" só vale quando a conta existe e explica o gasto', () => {
  const e = conta(lanca(vazio(), { id: 'm' })), m = responderJaEntrou(e, jaEntrou(e)[0], 'mesmo', R); assert.deepEqual([[...naConta(e)], [...naConta(m)], [...naConta({ ...m, fixed: removeFixed(m, 'luz', H) })]], [[], ['m'], []]);
});
test('BIA-R2: banco e à mão de 189, e a conta depois: "É outro" para o do banco dá 798, "É o mesmo" que o lançado à mão segue em 798, e a pergunta da conta não volta', () => {
  for (const o of ['bm', 'mb']) { let e = vazio(); for (const k of o) e = k === 'b' ? chega(e, linha(1)) : lanca(e, { id: 'm', d: '2027-01-11' }); if (e.of.fila.length || e.entries.some((x) => x.ofm)) continue; // o app já juntou os dois ao chegar
    e = conta(e); assert.deepEqual([sobra(e), jaEntrou(e)[0].conta], [987, 'luz']); const x = responderJaEntrou(e, jaEntrou(e)[0], 'outro', R); assert.deepEqual([sobra(x), jaEntrou(x)[0].mao], [798, 'm']); inteiro(x);
    const m = responderJaEntrou(x, jaEntrou(x)[0], 'mesmo', R); assert.deepEqual([sobra(m), jaEntrou(m)], [798, []]); inteiro(m); }
});
