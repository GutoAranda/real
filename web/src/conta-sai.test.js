// A conta sai do mês depois de o dinheiro já ter saído: apagada, pausada ou valendo em outros meses (BIA-R1 e RAFA-1), e "É outro" que muda o número (BIA-R2).
// Dados fictícios. Semana de 1.050 = 4.650 / 31 x 7. Luz de 189 criada em 13/01, dia 12: 189 / 21 x 7 = 63 por semana; paga por 189,90, 63,30.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, weekView, setFixed, removeFixed, stampDoc } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, jaEntrou, responderJaEntrou, responder, desfazer, corrigir, trocaContas, repetidos, naConta, entrouDesde, pergunta, camposDoBanco, receber } from './of.js';
import { semGemeos, limparApagados, mesclar, apagarDoBanco } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', D = '2027-01-12', R = { today: H, agora: 9 }, tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, TX = tx(1), ORDENS = ['bmc', 'bcm', 'mbc', 'mcb', 'cbm', 'cmb'];
const vazio = () => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: { 'luz exemplo': 'casa' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const linha = (n, x = {}) => ({ of: tx(n), d: D, v: 189.9, dir: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
/** O que o app faz depois de cada mudança (ofRever, em app.js). */
const rev = (e) => casarFila(semGemeos(limparApagados(e), H), { today: H });
const chega = (e, ...l) => rev(aplicar(e, decidir(e, l, { today: H }), R).estado), lanca = (e, x) => rev({ ...e, entries: [...e.entries, { id: 'm', d: D, v: 190, g: 'casa', n: '', t: 'out', ...x }] });
const conta = (e, x = {}) => rev({ ...e, fixed: setFixed(e, { id: 'luz', kind: 'conta', name: 'Luz', v: 189, day: 12, first: '2027-01', off: false, paid: {}, ...x }, H) });
const sobra = (e, k = H) => weekInfo({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b) }, k, H).sobra;
const inteiro = (e) => { const d = weekView({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b) }, H, H).detail; assert.equal(Math.round((d.total - d.spent - d.reserved - d.conferir) * 100) / 100, d.free); for (const [id, doc] of [['plan', { items: e.plan }], ['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries }], ['of', e.of], ['cfg', e.cfg]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };
/** A conta apagada e mudada como na tela: os pares sem resposta ficam anotados antes. */
const apaga = (e) => rev({ ...trocaContas(e, removeFixed(e, 'luz', H)), apagados: new Set(['luz']) }), muda = (e, x) => rev(trocaContas(e, setFixed(e, { ...e.fixed.find((f) => f.id === 'luz'), ...x }, H)));
const ja = (e, r, i = 0) => rev(responderJaEntrou(e, jaEntrou(e)[i], r, R)), dup = (e, r) => rev(responder(e, TX, r === 'mesmo' ? { tipo: 'mesmo', entry: 'm' } : { tipo: 'outro' }, R).estado);
const monta = (o, vb, vm, x = {}) => { let e = vazio(); for (const k of o) e = k === 'b' ? chega(e, linha(1, { v: vb })) : k === 'm' ? lanca(e, { v: vm, ...x }) : conta(e); return e; };
/** "É o mesmo" à primeira pergunta. Desde a DECISAO-2 o do banco parecido com o lançado à mão espera na fila. */
const sim1 = (e) => (e.of.fila[0] ? (e.of.fila[0].m === 'dup' ? dup(e, 'mesmo') : rev(responder(e, TX, { tipo: 'fixa', id: 'luz', ym: '2027-01' }, R).estado)) : ja(e, 'mesmo'));
const responde = (e, r = 'mesmo') => { for (let i = 0; i < 6 && (e.of.fila.length || jaEntrou(e).length); i++) { const f = e.of.fila[0]; e = f ? (f.m === 'dup' ? dup(e, r) : rev(responder(e, TX, r === 'mesmo' ? { tipo: 'fixa', id: 'luz', ym: '2027-01' } : { tipo: 'grupo', g: 'casa' }, R).estado)) : ja(e, r); inteiro(e); } assert.deepEqual([e.of.fila, jaEntrou(e)], [[], []]); return e; };
const perto = (a, b, q) => assert.ok(Math.abs(a - b) < 0.011, `${q}: ${a}, certo ${b}`);
const SAI = { apagada: apaga, pausada: (e) => muda(e, { off: true }), 'começo em fevereiro': (e) => muda(e, { first: '2027-02' }), 'fim em dezembro': (e) => muda(e, { end: '2026-12' }) }, VOLTA = { pausada: { off: false }, 'começo em fevereiro': { first: '2027-01' }, 'fim em dezembro': { end: undefined } };

for (const [como, sai] of Object.entries(SAI)) test(`BIA-R1, conta ${como}: o do banco e o à mão pesam uma vez, nas 6 ordens, com a pergunta respondida e aberta`, () => {
  for (const [vb, vm] of [[189.9, 190], [196, 196], [198, 180], [180, 198]]) for (const n of ['', 'Luz']) for (const o of ORDENS) {
    const q = `${o} ${vb} ${vm} "${n}"`, e = monta(o, vb, vm, { n }), uma = 1050 - vb, conta1 = 1050 - vb / 3;
    const r = responde(e); perto(sobra(r), conta1, `${q}: respondida`);
    const s = sai(r); perto(sobra(s), uma, `${q}: respondida e ${como}`); inteiro(s); assert.deepEqual([s.of.fila, jaEntrou(s)], [[], []], `${q}: sem pergunta de novo`); assert.equal(rev(s), s, 'e não muda ao abrir de novo');
    const a = sai(e); perto(sobra(a), uma, `${q}: aberta e ${como}`); inteiro(a); const junto = e.entries.some((x) => x.ofm) ? 1 : 0; assert.equal(a.of.fila.length + jaEntrou(a).length, 1 - junto, `${q}: uma pergunta`); // `junto`: o banco já tinha confirmado o lançamento à mão if (a.of.fila[0]) assert.deepEqual([a.of.fila[0].m, pergunta(a, TX, R).sug.entries], ['dup', ['m']], `${q}: "é o mesmo?"`);
    const m = responde(a); perto(sobra(m), uma, `${q}: "É o mesmo" depois`); assert.equal(m.entries.length, 1); const x = responde(a, 'outro'); perto(sobra(x), 1050 - vb - (junto ? 0 : vm), `${q}: "É outro" depois`);
    if (VOLTA[como]) { perto(sobra(muda(s, VOLTA[como])), sobra(r), `${q}: volta, respondida`); perto(sobra(muda(a, VOLTA[como])), sobra(e), `${q}: volta, aberta`); }
  }
});
test('RAFA-1: conta paga só pelo banco e pausada, ou valendo em outros meses: 860,10 sem pergunta; ao voltar, 986,70', () => {
  const e = chega(conta(vazio()), linha(1)); assert.equal(sobra(e), 986.7);
  for (const como of Object.keys(VOLTA)) {
    const s = SAI[como](e); assert.deepEqual([sobra(s), s.of.fila, jaEntrou(s), s.entries.map((x) => [x.v, x.g, x.n, x.cta])], [860.1, [], [], [[189.9, 'casa', 'LUZ EXEMPLO', 'luz|2027-01']]], como); inteiro(s);
    const v = muda(s, VOLTA[como]); assert.deepEqual([sobra(v), [...naConta(v)], entrouDesde(v).map((x) => [x.tipo, x.r])], [986.7, [s.entries[0].id], [['fixa', 'luz|2027-01']]], como); inteiro(v); assert.equal(sobra(SAI[como](v)), 860.1, 'e pausar de novo');
    assert.equal(sobra(chega(s, linha(1))), 860.1, 'buscar de novo não traz outro'); assert.equal(sobra(chega(v, linha(2))), 796.8, 'outro pagamento do banco é outro gasto');
    const x = rev(corrigir(v, TX, { tipo: 'grupo', g: 'lazer' }, R).estado); assert.equal(sobra(x), 797.1, 'não era a conta: ela volta a 63, e o gasto pesa'); assert.deepEqual([x.fixed[0].paid, x.fixed[0].pv ?? {}, jaEntrou(x)], [{}, {}, []]); inteiro(x);
    assert.equal(sobra(apaga(s)), 860.1, 'pausada e depois apagada');
  }
  const depois = '2027-01-20', p = { ...e, fixed: setFixed(e, { ...e.fixed[0], off: true }, depois) }; assert.equal(semGemeos(p, depois), p, 'semana que terminou não muda');
  for (const k of [H, depois, '2027-01-27']) assert.equal(weekInfo(p, k, depois).sobra, 986.7, 'e o que falta do gasto sai das seguintes (RAFA-4): antes, 1.050 em cada uma');
  const parc = conta(vazio(), { id: 'p', kind: 'parcela', name: 'Curso', n: 3, inWeek: true }), i = { ...parc, of: { ...parc.of, visto: { [TX]: { d: D, v: 189, k: 'fx', n: 'CURSO', a: 1, r: 'p|2027-01' } } } }; assert.equal(semGemeos(i, H), i, 'a 1ª parcela da compra já pesa no lançamento dela');
});
test('BIA-R1: dois lançamentos à mão ligados à mesma conta (um em cada aparelho), e a conta sai: pesam uma vez, com a resposta dada ou não', () => {
  const b = { ...conta(vazio()), entries: ['a', 'b'].map((id) => ({ id, d: D, v: 189, g: 'casa', n: '', t: 'out', cta: 'luz|2027-01' })) }; assert.equal(sobra(b), 987);
  for (const sai of Object.values(SAI)) {
    const s = sai(ja(b, 'mesmo')); assert.deepEqual([sobra(s), jaEntrou(s), [...repetidos(s)]], [861, [], ['b']]); inteiro(s);
    const a = sai(b); assert.deepEqual([sobra(a), jaEntrou(a).map((q) => [q.mao, q.entry])], [861, [['a', 'b']]]); assert.deepEqual([sobra(ja(a, 'mesmo')), jaEntrou(ja(a, 'mesmo'))], [861, []]); assert.deepEqual([sobra(ja(a, 'outro')), jaEntrou(ja(a, 'outro'))], [672, []]); inteiro(ja(a, 'outro'));
  }
});
test('BIA-R1: pausada com a pergunta aberta, "É outro", e a conta volta: o do banco é a conta, o do dono pesa, sem perguntar de novo', () => {
  for (const o of ['cbm', 'mcb', 'cmb']) { const x = responde(SAI.pausada(monta(o, 189.9, 190)), 'outro'), v = muda(x, { off: false }); assert.deepEqual([sobra(x), sobra(v), jaEntrou(v)], [670.1, 796.7, []], o); inteiro(v); }
});
test('BIA-R1: lançamentos sem relação com a conta apagada não entram na pergunta, e editar o lançamento não perde o par', () => {
  const b = lanca(chega(conta(vazio()), linha(1)), { v: 120 }), s = apaga(b); assert.deepEqual([s.of.fila[0].m, sobra(s)], ['desfeito', 740.1]);
  const a = apaga(monta('bmc', 189.9, 190)), m = a.entries.find((x) => x.id === 'm'); assert.deepEqual([m.pm, camposDoBanco(m).pm], [[TX], [TX]]); assert.ok(!JSON.stringify(apagarDoBanco(a, 5)).includes(TX), '"Apagar o que veio do banco" não deixa o id'); for (const pm of ['x', ['x'], [5], {}]) assert.equal(conferirDoc('m-2027-01', { entries: [{ ...m, pm }] }).fora.length, 1);
});
test('BIA-R1 em dois aparelhos: A apaga ou pausa a conta, B responde "É o mesmo": uma vez só, nas duas ordens', () => {
  const IDS = ['cfg', 'fixed', 'plan', 'of', 'm-2027-01'], docs = (e) => ({ cfg: e.cfg, fixed: { items: e.fixed }, plan: { items: e.plan }, of: e.of, 'm-2027-01': { entries: e.entries } }), est = (d) => ({ cfg: d.cfg, fixed: d.fixed.items, goals: [], plan: d.plan.items, entries: d['m-2027-01'].entries, of: d.of, apagados: new Set([...Object.keys(d.fixed.del || {}), ...Object.keys(d['m-2027-01'].del || {})]) });
  const grava = (a, e, t) => { const n = docs(e); return Object.fromEntries(IDS.map((id) => [id, stampDoc(a[id], { ...a[id], ...n[id] }, t)])); }, junta = (a, b, t = 9000) => { const d = Object.fromEntries(IDS.map((id) => [id, mesclar(id, structuredClone(a[id]), structuredClone(b[id]))])); return grava(d, rev(est(d)), t); };
  for (const o of ORDENS) for (const como of ['apagada', 'pausada']) for (const [ta, tb] of [[2000, 3000], [3000, 2000]]) {
    const b0 = grava(Object.fromEntries(IDS.map((id) => [id, undefined])), monta(o, 189.9, 190), 1000), A = grava(b0, SAI[como](est(b0)), ta), B = grava(b0, sim1(est(b0)), tb);
    // Resposta mais nova que a exclusão traz a conta de volta: 986,70.
    for (const [x, y] of [[A, B], [B, A]]) { const j = junta(x, y), q = `${o} ${como} ${ta}`; for (const id of IDS) assert.deepEqual(conferirDoc(id, j[id]).fora, []); const s = sobra(est(j)), f = est(j).fixed.find((z) => z.id === 'luz' && !z.x && !z.off), certo = f ? 986.7 : 860.1; assert.ok(Math.abs(s - certo) < 0.05, `${q}: ${s}, certo ${certo}`); assert.equal(sobra(est(junta(j, x, 9500))), s, q); assert.equal(sobra(responde(est(j))), certo, q); }
  }
});

test('BIA-R2: "É outro" para o do banco já muda o número, nas 6 ordens; as respostas seguintes não o mudam nem repetem a pergunta', () => {
  for (const [v, certo, passa, fim] of [[189, 798, 798, 798], [196, 791, 784, 788.67]]) for (const o of ORDENS) {
    let e = monta(o, v, v); if (e.entries.some((x) => x.ofm)) continue; // o app juntou os dois ao chegar
    if (e.of.visto[TX]) e = rev(responder(desfazer(e, TX), TX, { tipo: 'grupo', g: 'casa' }, R).estado); // o banco pagou a conta sozinho: o dono corrige
    else if (e.of.fila.length) continue; else { assert.equal(jaEntrou(e)[0].conta, 'luz'); e = ja(e, 'outro'); }
    assert.equal(sobra(e), certo, `${o} ${v}: "É outro"`); assert.equal(jaEntrou(e)[0].mao, 'm'); inteiro(e);
    const m = ja(e, 'mesmo'); assert.deepEqual([sobra(m), jaEntrou(m), m.entries.length, m.entries[0].nb], [certo, [], 1, ['luz']], `${o} ${v}: "É o mesmo"`); inteiro(m);
    const x = ja(e, 'outro'); assert.deepEqual([sobra(x), jaEntrou(x).map((q) => [q.conta, q.entry])], [passa, [['luz', 'm']]], 'dois gastos: o do dono ainda pode ser a conta, e pesa o que passa dela'); assert.deepEqual([sobra(ja(x, 'mesmo')), sobra(ja(x, 'outro'))], [fim, 1050 - 63 - 2 * v]);
  }
});
test('BIA-R2: com o que o dono lançou já dito como a conta, ou com dois lançados à mão, o que o banco trouxe e não é a conta pesa', () => {
  const e = ja(monta('bmc', 189, 189), 'outro'), dito = rev({ ...e, entries: e.entries.map((x) => (x.id === 'm' ? { ...x, cta: 'luz|2027-01' } : x)) }); assert.deepEqual([sobra(dito), jaEntrou(dito)], [798, []]);
  const dois = lanca(e, { id: 'm2', v: 189 }); assert.equal(sobra(dois), 798); assert.deepEqual(jaEntrou(dois).map((q) => q.mao || q.conta).sort(), ['luz', 'm2'].sort()); inteiro(dois);
});
test('BIA-R2, mesma causa no plano: o gasto do banco não é o plano, e o dono lança o mesmo gasto à mão: o plano segue separado', () => {
  const p = rev({ ...chega(vazio(), linha(1, { v: 189 })), plan: [{ id: 'p', src: 'livre', name: 'Vela', d: '2027-01-14', v: 189, g: 'lazer' }] }), o = ja(p, 'outro'); assert.deepEqual([sobra(p), sobra(o)], [861, 672]);
  const e = lanca(o, { v: 189 }); assert.equal(sobra(e), 672, 'lançar à mão o que já entrou não aumenta a semana'); inteiro(e); const m = ja(e, 'mesmo'); assert.deepEqual([sobra(m), jaEntrou(m)], [672, []]); assert.equal(sobra(ja(e, 'outro')), 672);
});
