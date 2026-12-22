// Item 1 (decisão da Claudia, 22/12/2026): o plano, ou o custo do Aranda, que chega DEPOIS de um gasto do banco já lançado pergunta
// "É o que já entrou?". Até a resposta pesa só o gasto. Dados fictícios. Semana de 980: renda 4.340 / 31 x 7.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weekInfo, weekView, weekFix, closeWeek, monthPace, setFixed, reconcile } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, filaNoMes, jaEntrou, responderJaEntrou, responder, desfazer, NB_MAX } from './of.js';
import { apagarDoBanco } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', R = { today: H, agora: 1 }, tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const linha = (n, v, x = {}) => ({ of: tx(n), d: '2027-01-12', v, dir: 'out', desc: 'PADARIA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const base = (renda = 4340, x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: renda, day: 5 }], ws: 1, rules: { 'padaria exemplo': 'comida' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [],
  of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
const chega = (e, ...ls) => aplicar(e, decidir(e, ls, { today: H }), R).estado;
/** O plano chega depois, como na tela: grava e revê a fila. */
const com = (e, ...plan) => casarFila({ ...e, plan }, { today: H });
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => filaNoMes(e.of, ym, e.fixed) });
const sobra = (e, k = H) => weekInfo(ctx(e), k, H).sobra;
const tarefa = (v, x = {}) => ({ id: 'ar-103', src: 'aranda', ref: 103, name: 'Pão', d: '2027-01-14', v, ...x }), livre = (v, x = {}) => ({ id: 'l', src: 'livre', name: 'Lanche', d: '2027-01-14', v, g: 'comida', ...x });
const resp = (e, r, q = jaEntrou(e)[0]) => responderJaEntrou(e, q, r);

test('item 1: os números da Claudia, com custo do Aranda e com plano livre', () => {
  for (const [renda, v, semPlano, outro] of [[4340, 23.7, 956.3, 932.6], [3720, 8.9, 831.1, 822.2]]) for (const p of [tarefa(v), livre(v), livre(v, { g: 'lazer' })]) {
    const e0 = chega(base(renda), linha(1, v)); assert.deepEqual([e0.entries.length, sobra(e0), jaEntrou(e0)], [1, semPlano, []]);
    const e = com(e0, p); assert.equal(sobra(e), semPlano, 'esperando a resposta: só o gasto');
    assert.deepEqual(jaEntrou(e), [{ plan: p.id, id: tx(1), entry: e0.entries[0].id, d: '2027-01-12', v, n: 'PADARIA EXEMPLO', g: 'comida', dif: 0 }]);
    const m = resp(e, 'mesmo'); assert.deepEqual([sobra(m), jaEntrou(m), m.plan[0].entry, m.entries[0].plan, m.entries[0].g], [semPlano, [], e0.entries[0].id, p.src, 'comida']);
    const o = resp(e, 'outro'); assert.deepEqual([sobra(o), jaEntrou(o), o.plan[0].nb, o.entries.length], [outro, [], [tx(1)], 1]);
    for (const x of [e, m, o]) { const D = weekView(ctx(x), H, H).detail; assert.equal(Math.round((D.total - D.spent - D.reserved - D.conferir) * 100) / 100, D.free, 'a conta da semana soma'); assert.equal(conferirDoc('plan', { items: x.plan }).fora.length, 0); assert.equal(monthPace(ctx(x), '2027-01', H).spent, v, 'o Mês conta o gasto uma vez'); }
    assert.equal(sobra(chega(e, linha(1, v))), semPlano, 'buscar de novo não muda nada'); assert.deepEqual([e.plan[0].nb, e.entries], [undefined, e0.entries], 'nada é alterado no que entra');
  }
});
test('item 1: a regra de valor próximo é a de hoje: 5%, no mínimo R$ 2; e a mesma semana', () => {
  const q = (gasto, plano, x) => jaEntrou(com(chega(base(), linha(1, gasto)), tarefa(plano, x))).length;
  assert.deepEqual([[105, 100], [95, 100], [105.01, 100], [94.99, 100], [10.9, 8.9], [10.91, 8.9]].map(([a, b]) => q(a, b)), [1, 1, 0, 0, 1, 0]);
  assert.deepEqual(['2027-01-11', '2027-01-17', '2027-01-10', '2027-01-18'].map((d) => q(50, 50, { d })), [1, 1, 0, 0]);
  const e = com(chega(base(), linha(1, 104)), tarefa(100)); assert.deepEqual([sobra(e), jaEntrou(e)[0].dif, sobra(resp(e, 'mesmo')), sobra(resp(e, 'outro'))], [876, 4, 876, 776]);
  assert.equal(q(50, 0), 0, 'plano sem valor não separa nada, então não pergunta');
});
test('item 1: um gasto explica um plano só, e um plano, um gasto só; "É outro" passa ao par seguinte', () => {
  const p2 = tarefa(61, { id: 'ar-104', ref: 104 }), a = com(chega(base(), linha(1, 60)), tarefa(60), p2);
  assert.deepEqual([jaEntrou(a).map((q) => q.plan), sobra(a)], [['ar-103'], 859], '980 - 60 do gasto - 61 do outro plano');
  const b = resp(a, 'outro'); assert.deepEqual([jaEntrou(b).map((q) => q.plan), sobra(b)], [['ar-104'], 860]); const c = resp(b, 'outro'); assert.deepEqual([jaEntrou(c), sobra(c)], [[], 799]);
  const d = com(chega(base(), linha(1, 60), linha(2, 60, { d: '2027-01-14' })), tarefa(60)); assert.deepEqual([jaEntrou(d).map((q) => q.id), sobra(d)], [[tx(2)], 860], 'o do mesmo dia primeiro; os dois gastos pesam');
  const f = resp(d, 'outro'); assert.deepEqual([jaEntrou(f)[0].id, sobra(f)], [tx(1), 860]); assert.equal(sobra(resp(f, 'outro')), 800); assert.equal(sobra(resp(f, 'mesmo')), 860);
});
test('item 1: semana passada, fechamento, o que passa adiante e "Como ajeitar" usam o mesmo valor', () => {
  const e = com(chega(base(), linha(1, 23.7)), tarefa(23.7)), c = ctx(e), T2 = '2027-01-19'; assert.equal(weekView(c, H, T2).free, 956.3);
  const r = closeWeek(c, H, { to: 'next', today: T2 }); assert.equal(r.v, 956.3); assert.equal(weekInfo({ ...c, cfg: { ...c.cfg, closes: r.closes } }, T2, T2).carry, 956.3);
  const muito = { ...e, entries: [...e.entries, { id: 'x', d: '2027-01-11', v: 970, g: 'casa', t: 'out' }] }; assert.equal(weekFix(ctx(muito), H, H).over, 13.7, '980 - 970 - 23,70');
  const w = weekInfo(c, H, H); assert.deepEqual([w.held.length, w.noBanco.map((p) => p.id)], [0, ['ar-103']]);
});
test('item 1: a fila e a pergunta nova não soltam o mesmo dinheiro duas vezes', () => {
  // Gasto lançado, plano novo, e um segundo gasto igual na fila que também parece o plano: os dois pesam, o plano sai uma vez, uma pergunta só.
  const e = com(chega(base(), linha(1, 60), linha(2, 60, { desc: 'LOJA EXEMPLO' })), tarefa(60)); assert.deepEqual([e.of.fila[0].p, jaEntrou(e), sobra(e)], ['ar-103', [], 860]);
  const r = responder(e, tx(2), { tipo: 'grupo', g: 'compras' }, R).estado; assert.deepEqual([r.plan[0].nb, jaEntrou(r).map((q) => q.id), sobra(r)], [[tx(2)], [tx(1)], 860], 'respondido na fila: não é perguntado de novo; o outro gasto é');
  // "Qual dos planejados?" não pesa porque um plano separa o valor: esse plano continua separado.
  const p2 = tarefa(61, { id: 'ar-104', ref: 104 }), um = com(chega(base(), linha(1, 60)), tarefa(60), p2), dois = chega(um, linha(2, 60)); assert.equal(dois.of.fila[0].m, 'plano_qual');
  assert.deepEqual([jaEntrou(dois).map((q) => q.plan), sobra(dois)], [['ar-104'], 860], '980 - 60 lançado - 60 separado para o da fila');
});
test('item 1: o que o dono já respondeu na fila, ou desfez, não vira pergunta de novo', () => {
  const e = chega({ ...base(), plan: [tarefa(23.7)] }, linha(1, 23.7)); assert.equal(e.of.fila[0].m, 'plano_valor'); const r = responder(e, tx(1), { tipo: 'grupo', g: 'comida' }, R).estado;
  assert.deepEqual([jaEntrou(r), sobra(r)], [[], 932.6]);
  const l = chega({ ...base(), plan: [livre(23.7)] }, linha(1, 23.7)); assert.equal(l.plan[0].entry, l.entries[0].id, 'mesmo grupo: fechou sozinho'); const d = responder(desfazer(l, tx(1)), tx(1), { tipo: 'grupo', g: 'casa' }, R).estado;
  assert.deepEqual([jaEntrou(d), sobra(d)], [[], 932.6], 'desfez a ligação e disse que é outro gasto');
});
test('item 1: pergunta que já não vale não grava nada; sem banco ligado, não há pergunta', () => {
  const e = com(chega(base(), linha(1, 23.7)), tarefa(23.7)), q = jaEntrou(e)[0];
  for (const x of [{ ...e, plan: [] }, { ...e, entries: [] }, { ...e, plan: [tarefa(23.7, { skip: true })] }, resp(e, 'mesmo')]) for (const r of ['mesmo', 'outro']) assert.equal(responderJaEntrou(x, q, r), null);
  assert.equal(responderJaEntrou(e, q, 'xx'), null); assert.equal(responderJaEntrou(e, null, 'mesmo'), null); assert.deepEqual(jaEntrou({ ...e, of: { ...e.of, ini: '' } }), []); assert.deepEqual(jaEntrou({}), []);
  assert.deepEqual(jaEntrou({ ...e, entries: [{ ...e.entries[0], ofm: 1 }] }), [], 'lançamento do dono, ligado ao banco: não entrou sozinho');
  assert.equal(apagarDoBanco(resp(e, 'outro')).plan[0].nb, undefined, 'apagar o que veio do banco leva os ids');
});
test('item 1: `nb` torto é recusado, e guarda no máximo 50', () => {
  const ok = (nb) => conferirDoc('plan', { items: [tarefa(9, { nb })] }).fora.length === 0; assert.equal(ok([tx(1)]), true);
  for (const nb of ['x', {}, 5, [5], [null], ['<b>x</b>'], [tx(1), '__proto__'], Array(NB_MAX + 1).fill(tx(1))]) assert.equal(ok(nb), false, JSON.stringify(nb).slice(0, 40));
  const e = com(chega(base(), linha(99, 23.7)), tarefa(23.7, { nb: Array.from({ length: NB_MAX }, (_, i) => tx(i + 1)) })); assert.equal(resp(e, 'outro').plan[0].nb.length, NB_MAX);
});
test('item 1: ida ao mercado do Manga que aparece depois do gasto: mesma pergunta', () => {
  const e0 = chega({ ...base(), cfg: { ...base().cfg, rules: { 'padaria exemplo': 'mercado' } } }, linha(1, 187.3)); let n = 0;
  const le = (l, est, x) => reconcile(l, { todos: null, shop: [{ when: '2027-01-14', done: false, ...x }], today: H, est, newId: () => `m${++n}` }).items, ida = (est, x) => le(le([], est), est, x);
  const e = com(e0, ...ida(190)); assert.deepEqual([jaEntrou(e).length, sobra(e), sobra(resp(e, 'mesmo')), sobra(resp(e, 'outro'))], [1, 792.7, 792.7, 602.7]); assert.equal(resp(e, 'mesmo').entries[0].plan, 'manga');
  // Estimativa longe do gasto: não combina pela regra de valor. Quando o Manga diz o valor pago, combina.
  assert.deepEqual([jaEntrou(com(e0, ...ida(150))).length, sobra(com(e0, ...ida(150)))], [0, 642.7]); const pago = com(e0, ...ida(150, { spent: 187.3 })); assert.deepEqual([jaEntrou(pago).length, sobra(pago)], [1, 792.7]);
});
test('item 1: na tela, toda conta de semana usa bancoNaSemana', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8'); assert.match(app, /conferir: \(ini, fim\) => \(ofOn\(\) \? bancoNaSemana\(e, ini, fim\) : 0\)/);
});

// MESMA CAUSA, SEM DECISÃO AINDA (Claudia): hoje contam os dois, sem pergunta. Os testes dizem o que seria certo e ficam pendentes.
test('PENDENTE: conta criada depois do gasto já lançado (conta de 240 em janeiro): pesa só uma vez', { todo: 'decisão da Claudia' }, () => {
  const e = chega({ ...base(3100), cfg: { ...base(3100).cfg, rules: { 'luz exemplo': 'casa' } } }, linha(1, 240, { desc: 'LUZ EXEMPLO' })); assert.equal(sobra(e), 460);
  const f = { ...e, fixed: setFixed(e, { id: 'luz', kind: 'conta', name: 'Luz', v: 240, day: 12, first: '2027-01', off: false, paid: {} }, H) }; assert.equal(sobra(f), 620, 'na ordem inversa o app já dá 620 (C7-B1)');
});
test('PENDENTE: gasto lançado à mão depois do mesmo gasto do banco já lançado: pesa só uma vez até a resposta', { todo: 'decisão da Claudia' }, () => {
  const e = chega(base(), linha(1, 23.7)); assert.equal(sobra({ ...e, entries: [...e.entries, { id: 'mao', d: '2027-01-12', v: 23.7, g: 'comida', n: 'Pão', t: 'out' }] }), 956.3);
});
