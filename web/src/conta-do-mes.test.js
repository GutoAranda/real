// RAFA-11 e RAFA-12: o gasto do banco e a conta do mês, com outro nome, com outro valor ou com uma palavra igual à de outra conta. O mesmo dinheiro conta uma vez até a resposta.
// Cada teste é uma linha da tabela "A conta do mês e o nome no banco", em OPEN-FINANCE.md (CM-01 a CM-16). Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { monthPace, setFixed, removeFixed, payFixed, addMonths } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, responder, corrigir, desfazer, pergunta, trocaContas, contasParaEscolher } from './of.js';
import { semGemeos, limparApagados } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', M = '2027-01', tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, op = (h) => ({ today: h, agora: 9 });
const C = (id, name, v, x = {}) => ({ id, kind: 'conta', name, v, day: 12, first: '2026-01', off: false, paid: {}, ...x }), LUZ = C('luz', 'Luz', 187);
const base = (renda, ...fixed) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: renda, day: 5 }], ws: 1, rules: {}, closes: {} }, fixed, goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const rev = (e, h) => casarFila(semGemeos(limparApagados(e), h), { today: h });
const chega = (e, n, v, desc, d = H, x = {}) => rev(aplicar(e, decidir(e, [{ of: tx(n), d, v, dir: 'out', desc, st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x }], { today: d }), op(d)).estado, d);
const marca = (e, ids, h = H, ym = M) => rev({ ...e, fixed: payFixed(e.fixed, ids.map((id) => ({ id, ym, d: h }))) }, h);
const resta = (e, ym = M, h = H) => monthPace({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (m) => bancoNoMes(e, m) }, ym, h).left;
const diz = (e, n, r, h = H) => rev(responder(e, tx(n), r, op(h)).estado, h), fixa = (id, ym = M) => ({ tipo: 'fixa', id, ym }), CASA = { tipo: 'grupo', g: 'casa' };
const duv = (e, n = 1, h = H) => { const P = pergunta(e, tx(n), { today: h }); return P && [P.m, ...(P.sug.fixas ? P.sug.fixas.map((x) => `${x.id}|${x.ym}`) : P.sug.id ? [`${P.sug.id}|${P.sug.ym}`] : [])]; };
const lista = (e, n = 1) => contasParaEscolher(e, tx(n)).map((c) => `${c.id}|${c.ym}`), abertas = (e) => e.of.fila.length + jaEntrou(e).length;
const inteiro = (e) => { for (const [id, doc] of [['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries.filter((x) => x.d < '2027-02') }], ['of', e.of], ['cfg', e.cfg]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };
const muda = (id, x) => (e, h = H) => rev(trocaContas(e, setFixed(e, { ...e.fixed.find((f) => f.id === id), ...x }, h)), h);
/** O que o dono fez com a conta `id`, já marcada. */
const MODOS = (id) => ({ mantida: (e) => e, pausada: muda(id, { off: true }), encerrada: muda(id, { end: '2026-12' }), apagada: (e) => rev({ ...trocaContas(e, removeFixed(e, id, H)), apagados: new Set([id]) }, H) });

test('CM-01: conta não marcada, outro nome no banco: pergunta, 6.013 até a resposta e em "É a conta"', () => {
  for (const rules of [{}, { enel: 'casa' }]) {
    const e0 = base(6200, LUZ), e = chega({ ...e0, cfg: { ...e0.cfg, rules } }, 1, 187, 'ENEL'); assert.deepEqual([duv(e), resta(e)], [['fixa_qual', `luz|${M}`], 6013], 'também com o grupo já ensinado'); inteiro(e);
    const s = diz(e, 1, fixa('luz')); assert.deepEqual([resta(s), abertas(s), s.fixed[0].paid[M], s.entries.length], [6013, 0, H, 0]); inteiro(s);
    assert.equal(resta(diz(e, 1, CASA)), 5826, '"Casa" quer dizer que não é a Luz: os dois contam');
  }
});
test('CM-02: depois de responder "Casa", os dois meses seguintes perguntam de novo e mostram 6.013', () => {
  let e = diz(chega(base(6200, LUZ), 1, 187, 'ENEL'), 1, CASA);
  for (const [n, d] of [[2, '2027-02-13'], [3, '2027-03-13']]) { const ym = d.slice(0, 7); e = chega(e, n, 187, 'ENEL', d); assert.deepEqual([duv(e, n, d), resta(e, ym, d)], [['fixa_qual', `luz|${ym}`], 6013]); e = diz(e, n, CASA, d); }
});
test('CM-03: respondeu "É a conta": o nome fica ensinado, e os meses seguintes entram sozinhos', () => {
  let e = diz(chega(base(6200, LUZ), 1, 187, 'ENEL'), 1, fixa('luz')); for (const [n, d] of [[2, '2027-02-13'], [3, '2027-03-13']]) { e = chega(e, n, 187, 'ENEL', d); assert.deepEqual([abertas(e), resta(e, d.slice(0, 7), d)], [0, 6013]); }
});
test('CM-04: valor muito diferente: pergunta o grupo, e "É uma conta do mês" leva a 5.970 e ensina o nome', () => {
  for (const pronta of [(e) => e, (e) => marca(e, ['luz'])]) {
    const e = chega(pronta(base(6200, LUZ)), 1, 230, 'ENEL'); assert.deepEqual([duv(e), resta(e), lista(e)], [['grupo'], 5783, [`luz|${M}`]], 'até a resposta contam os dois: o app não tem como saber');
    const s = diz(e, 1, fixa('luz')); assert.deepEqual([resta(s), abertas(s)], [5970, 0]); inteiro(s);
    const f = chega(s, 2, 230, 'ENEL', '2027-02-13'); assert.deepEqual([duv(f, 2, '2027-02-13'), resta(f, '2027-02', '2027-02-13')], [['fixa_valor', 'luz|2027-02'], 5970], 'no mês seguinte já reconhece pelo nome');
    assert.equal(resta(rev(desfazer(s, tx(1), { today: H }), H)), 5783, 'desfazer volta ao que era');
  }
});
test('CM-05: o mesmo botão no que já entrou sozinho', () => {
  const e0 = base(6200, LUZ), e = chega({ ...e0, cfg: { ...e0.cfg, rules: { enel: 'casa' } } }, 1, 230, 'ENEL'); assert.deepEqual([abertas(e), e.entries.length, resta(e), lista(e)], [0, 1, 5783, [`luz|${M}`]]);
  const s = rev(corrigir(e, tx(1), fixa('luz'), op(H)).estado, H); assert.deepEqual([resta(s), s.entries.length, s.fixed[0].paid[M]], [5970, 0, H]); inteiro(s);
});
test('CM-06: duas contas com palavra igual, chega a segunda com outro valor: 5.914 com nenhuma, uma ou as duas marcadas', () => {
  const [S, L] = [C('saude', 'Plano saúde', 187), C('cel', 'Plano celular', 90)];
  for (const ids of [[], ['saude'], ['cel'], ['saude', 'cel']]) { const e = chega(marca(base(6200, S, L), ids), 1, 99, 'PLANO CELULAR EXEMPLO'); assert.deepEqual([duv(e), resta(e)], [['fixa_valor', `cel|${M}`], 5914], ids.join() || 'nenhuma'); assert.equal(resta(diz(e, 1, fixa('cel'))), 5914); inteiro(e); }
  const e = chega(marca(base(6200, C('casa', 'Seguro casa', 200), C('carro', 'Seguro carro', 300)), ['casa', 'carro']), 1, 340, 'SEGURO CARRO'); assert.deepEqual([duv(e), resta(e)], [['fixa_valor', `carro|${M}`], 5660]);
});
test('CM-07: a primeira conta marcada e depois mantida, pausada, encerrada ou apagada: o pagamento da outra conta uma vez', () => {
  for (const [modo, faz] of Object.entries(MODOS('a'))) for (const [renda, a, b, chegam, certo] of [
    [7440, C('a', 'Curso violao', 240), C('b', 'Curso ingles', 60), [[66, 'CURSO INGLES']], 7134], [6200, C('a', 'Plano saúde', 187), C('b', 'Plano celular', 90), [[99, 'PLANO CELULAR']], 5914],
    [6200, C('a', 'Seguro casa', 200), C('b', 'Seguro carro', 300), [[340, 'SEGURO CARRO']], 5660]]) {
    let e = faz(marca(base(renda, a, b), ['a'])); chegam.forEach(([v, n], i) => { e = chega(e, i + 1, v, n); }); assert.deepEqual([resta(e), duv(e)], [certo, ['fixa_valor', `b|${M}`]], `${modo}: ${b.name}`); assert.equal(resta(diz(e, 1, fixa('b'))), certo); inteiro(e);
  }
});
test('CM-08: os números do Kaká na tela: 5.359 com a natação marcada, 5.444 com a Ginástica aberta', () => {
  const a = chega(chega(marca(base(5600, C('n', 'Academia natação', 85), C('a', 'Academia', 118)), ['n']), 1, 124.9, 'ACADEMIA'), 2, 30.9, 'ACADEMIA'); assert.equal(Math.round(resta(a)), 5359); // 5.600 - 85 - 124,90 - 30,90
  const g = chega(chega(base(5600, C('g', 'Ginástica', 124.9)), 1, 124.9, 'ACADEMIA'), 2, 30.9, 'ACADEMIA'); assert.equal(Math.round(resta(g)), 5444); assert.deepEqual(duv(g), ['fixa_qual', `g|${M}`]);
});
test('CM-09: apagada e recriada com o mesmo nome: a paga segue contando, e a nova recebe o pagamento seguinte uma vez', () => {
  const a = MODOS('luz').apagada(marca(base(6200, LUZ), ['luz'])), e = chega({ ...a, fixed: [...a.fixed, C('nova', 'Luz', 187, { first: '2027-02' })] }, 1, 187, 'ENEL', '2027-02-13'); assert.deepEqual([resta(e, M, '2027-02-13'), resta(e, '2027-02', '2027-02-13'), duv(e, 1, '2027-02-13')], [6013, 6013, ['fixa_qual', 'nova|2027-02']]);
});
test('CM-10: o banco só diz a palavra em comum: pergunta qual das duas, e conta uma vez', () => {
  for (const ids of [[], ['casa'], ['casa', 'carro']]) { const e = chega(marca(base(6200, C('casa', 'Seguro casa', 200), C('carro', 'Seguro carro', 204)), ids), 1, 204, 'SEGURO EXEMPLO'); assert.equal(duv(e)[0], 'fixa_qual', ids.join()); assert.equal(duv(e).length, 3); assert.ok([5796, 5792].includes(resta(e)), `${ids}: ${resta(e)}`); assert.equal(resta(diz(e, 1, fixa('carro'))), 5796); }
});
test('CM-11: paga com atraso e outro nome: valor igual pergunta até 20 dias depois; valor diferente ou mais tarde, só o grupo', () => {
  for (const [v, d, m, certo] of [[187, '2027-01-25', 'fixa_qual', 6013], [190, '2027-01-25', 'grupo', 5823]]) { const e = chega(base(6200, LUZ), 1, v, 'ENEL', d); assert.deepEqual([duv(e, 1, d)[0], resta(e, M, d)], [m, certo]); assert.equal(resta(diz(e, 1, fixa('luz'), d), M, d), 6200 - v); }
  assert.equal(duv(chega(base(6200, C('luz', 'Luz', 187, { day: 5 })), 1, 187, 'ENEL', '2027-01-27'), 1, '2027-01-27')[0], 'grupo', '22 dias');
});
test('CM-12: virada do mês: a conta do dia 30 paga em 2 de fevereiro é a de janeiro, uma vez', () => {
  const d = '2027-02-02', e = chega(base(6200, C('luz', 'Luz', 187, { day: 30 })), 1, 187, 'ENEL', d); assert.deepEqual([duv(e, 1, d), resta(e, M, d), resta(e, '2027-02', d)], [['fixa_qual', `luz|${M}`], 6013, 6013]);
  const s = diz(e, 1, fixa('luz'), d); assert.deepEqual([resta(s, M, d), resta(s, '2027-02', d), s.fixed[0].paid[M]], [6013, 6013, d]);
});
test('CM-13: conta pausada sem estar paga não pergunta: não tira nada do mês', () => { const e = chega(base(6200, { ...LUZ, off: true }), 1, 187, 'ENEL'); assert.deepEqual([duv(e), resta(e), lista(e)], [['grupo'], 6013, []]); });
test('CM-14: a compra comum parecida com a conta: 7.197 até a resposta e 6.957 se for outro gasto (RAFA-10, aceito)', () => {
  for (const ids of [[], ['luz']]) { const e = chega(marca(base(7440, C('luz', 'Luz', 240)), ids), 1, 243, 'MERCADO EXEMPLO'); assert.equal(resta(e), 7197); assert.equal(resta(diz(e, 1, { tipo: 'grupo', g: 'mercado' })), 6957); }
});
test('CM-15: pagamento a uma pessoa: pergunta pela conta, e o nome nunca fica guardado', () => {
  const e = chega(base(6200, C('alu', 'Aluguel', 1200)), 1, 1200, 'PIX ENVIADO MARIA EXEMPLO'); assert.deepEqual([duv(e), resta(e)], [['fixa_qual', `alu|${M}`], 5000]); const s = diz(e, 1, fixa('alu')); assert.equal(resta(s), 5000); assert.ok(!/maria/i.test(JSON.stringify([s.cfg])));
});
test('CM-16: compra parcelada não é conta do mês: não pergunta por ela, nem depois', () => {
  const e0 = base(6200, LUZ), e = chega({ ...e0, cfg: { ...e0.cfg, rules: { 'loja exemplo': 'compras' } } }, 1, 187, 'LOJA EXEMPLO', H, { parc: { n: 3, de: 10 } }); assert.deepEqual([abertas(e), resta(e)], [0, 5826]);
});
test('a lista de contas: a mais próxima no valor primeiro; fora a que o banco já pagou naquele mês, a apagada sem pagamento e a longe do dia', () => {
  let e = chega(base(6200, LUZ, C('agua', 'Água', 225), C('net', 'Internet', 100, { day: 28 }), C('esc', 'Escola', 900)), 2, 225, 'AGUA EXEMPLO'); e = chega(e, 1, 230, 'ENEL');
  assert.deepEqual(lista(e), ['agua|2026-12', `luz|${M}`, 'net|2026-12', `esc|${M}`]); assert.deepEqual(contasParaEscolher(e, 'nada'), []); assert.equal(addMonths(M, -1), '2026-12');
});
