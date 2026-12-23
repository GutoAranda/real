// MARCAR-VALOR: "Marcar como paga" ao lançar e pelo extrato guarda o valor pago de verdade, e não o normal da conta. Dados fictícios.
// Janeiro de 2027. Renda 6.228. Academia de 109, dia 12: mês 6.119 em aberto; paga com 113,60: 6.114,40.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weekInfo, monthPace, setFixed, removeFixed, payFixed, unpayFixed, pagaComGasto } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, desfazer, chegouEm } from './of.js';
import { semGemeos, limparApagados } from './of-tela.js';
import { prepare, importPlan } from './extrato.js';
import { conferirDoc } from './backup.js';

const S0 = '2027-01-06', H = '2027-01-13', S2 = '2027-01-20', M = '2027-01', TX = '00000000-0000-4000-8000-000000000001';
const ACAD = { id: 'ac', kind: 'conta', name: 'Academia', v: 109, day: 12, first: '2026-01', off: false, paid: {} };
const base = (...f) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 6228, day: 5 }], ws: 1, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: f.length ? f : [ACAD], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) });
const mes = (e, h = H) => monthPace(ctx(e), M, h).left, semana = (e, k, h = H) => weekInfo(ctx(e), k, h).sobra;
/** O mesmo que aMao, em app.js. */
const paga = (e, pay, h = H) => ({ ...e, fixed: payFixed(e.fixed, pay.map((p) => ({ ...p, from: chegouEm(e.cfg, p.ym, p.d, h), mao: 1 }))) });
const marca = (e, v, id = 'ac', h = H) => paga(e, [{ id, ym: M, d: h, v }], h);
const rev = (e, h = H) => casarFila(semGemeos(limparApagados(e), h), { today: h });
const chega = (e, x, h = H) => rev(aplicar(e, decidir(e, [{ of: TX, d: h, v: 113.6, dir: 'out', desc: 'ACADEMIA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x }], { today: h }), { today: h, agora: 9 }).estado, h);
const inteiro = (e) => assert.deepEqual(conferirDoc('fixed', { items: e.fixed }).fora, []);

test('conta de 109 marcada como paga com 113,60: o mês dá 6.114,40, a semana que passou não muda e o valor normal continua 109', () => {
  const a = base(), e = marca(a, 113.6); assert.deepEqual([mes(a), mes(e)], [6119, 6114.4]);
  assert.equal(semana(e, S0), semana(a, S0)); assert.equal(e.fixed[0].v, 109); assert.equal(monthPace(ctx(e), '2027-02', H).left, 6119); inteiro(e);
  assert.equal(mes(marca(a, 104)), 6124, 'a menos também vale'); assert.deepEqual(marca(a, 109).fixed[0], { ...ACAD, paid: { [M]: H } }, 'valor igual: só a data');
});
test('pelo extrato: a linha que paga a conta leva o valor dela e não vira lançamento', () => {
  const a = base(), rows = prepare([{ d: '2027-01-12', v: 113.6, dir: 'out', desc: 'ACADEMIA EXEMPLO' }], [], {}, { fixed: a.fixed, today: H }), r = importPlan(rows, { groups: ['outros'], newId: () => 'x', today: H });
  assert.deepEqual([r.entries, r.pay], [[], [{ id: 'ac', ym: M, d: '2027-01-12', v: 113.6 }]]); assert.equal(mes(paga(a, r.pay)), 6114.4);
});
test('parcela continua com o valor fixo', () => {
  const p = { id: 'p', kind: 'parcela', name: 'Curso', v: 109, n: 10, first: '2026-10', day: 12, off: false, paid: {} }, e = marca(base(p), 113.6, 'p');
  assert.deepEqual(e.fixed[0], { ...p, paid: { [M]: H } }); assert.equal(mes(e), 6119);
});
test('o banco traz depois o mesmo pagamento, com o mesmo valor ou outro: conta uma vez só; desfazer devolve o que o dono marcou', () => {
  const a = marca(base(), 113.6); for (const [v, certo] of [[113.6, 6114.4], [109, 6119], [110, 6118]]) {
    const e = chega(a, { v }); assert.deepEqual([mes(e), e.entries.length, e.of.fila.length], [certo, 0, 0], String(v)); assert.equal(pagaComGasto(e.fixed[0], M), v !== 109 || e.fixed[0].pv?.[M] != null); inteiro(e);
    const d = desfazer(e, TX, { today: H }); assert.deepEqual(d.fixed[0], a.fixed[0], 'volta ao marcado à mão');
  }
  const longe = chega(a, { v: 150 }); assert.deepEqual([longe.of.fila.map((f) => f.m), mes(longe)], [['fixa_valor'], 6078], 'valor longe: pergunta, e conta uma vez');
});
test('pausar, apagar ou mudar o valor depois de marcada, na mesma semana ou na outra: o que foi pago continua contando, como na marcada com o valor normal', () => {
  for (const h of [H, S2]) for (const muda of [(e) => setFixed(e, { ...e.fixed[0], off: true }, h), (e) => removeFixed(e, 'ac', h)]) for (const v of [109, 113.6]) { const a = marca(base(), v), e = rev({ ...a, fixed: muda(a) }, h); assert.equal(mes(e, h), 6228 - v, `${h} ${v} ${muda}`); inteiro(e); }
  const a = marca(base(), 113.6); assert.equal(mes({ ...a, fixed: setFixed(a, { ...a.fixed[0], v: 120 }, H) }), 6114.4);
});
test('desmarcar tira o valor pago e a marca; lançar de novo com o mesmo valor pergunta e conta uma vez', () => {
  const a = marca(base(), 113.6); assert.deepEqual(unpayFixed(a.fixed, [{ id: 'ac', ym: M }]), [ACAD]);
  const e = { ...a, entries: [{ id: 'm', d: H, v: 113.6, g: 'casa', n: 'Academia', t: 'out' }] }; assert.deepEqual([mes(e), jaEntrou(e).length], [6114.4, 1]);
});
test('as duas portas da tela passam o valor: o botão da folha de lançar e o extrato', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /fixpay: [\s\S]{0,500}aMao\(\[\{ id: h\.id, ym: h\.ym, d: e\.d, v: a\.v \}\]\)/); assert.match(app, /aMao\(r\.pay\)/);
  for (const m of app.matchAll(/\bpayFixed\(S\.fixed\.items, (\w+)/g)) assert.equal(m[1], 'aMao', 'nenhuma marcação da tela sem o valor pago');
});
