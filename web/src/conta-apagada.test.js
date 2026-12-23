// RAFA-5: a conta marcada como paga à mão, e só depois o banco traz o pagamento, com a conta mantida ou já apagada. O mesmo dinheiro conta uma vez até a resposta. Dados fictícios.
// Semana de 1.050 = 4.650 / 31 x 7; mês de 4.650. Conta de 189, dia 12, desde 2026: livre de 4.461 com ela paga. RAFA-7: a dica de "Editar conta" conta o mesmo que salvar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, monthPace, setFixed, removeFixed, payFixed, installmentNo } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, responderJaEntrou, responder, desfazer, pergunta, trocaContas } from './of.js';
import { semGemeos, limparApagados } from './of-tela.js';
import { mudaSemanas } from './calmo-telas.js';
import { conferirDoc } from './backup.js';

const S1 = '2027-01-13', S2 = '2027-01-20', M = '2027-01', TX = '00000000-0000-4000-8000-000000000001';
const conta = { id: 'luz', kind: 'conta', name: 'Luz', v: 189, day: 12, first: '2026-01', off: false, paid: {} }, parcela = { ...conta, kind: 'parcela', first: '2026-11', n: 3 };
const base = (f) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 4650, day: 5 }], ws: 1, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [f], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const rev = (e, h) => casarFila(semGemeos(limparApagados(e), h), { today: h }), linha = (x) => ({ of: TX, d: S1, v: 189, dir: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const chega = (e, h, x = {}) => rev(aplicar(e, decidir(e, [linha(x)], { today: h }), { today: h, agora: 9 }).estado, h), marca = (e) => ({ ...e, fixed: payFixed(e.fixed, [{ id: 'luz', ym: M, d: S1 }]) });
const apaga = (e, h) => rev({ ...trocaContas(e, removeFixed(e, 'luz', h)), apagados: new Set(['luz']) }, h), resp = (e, r, h) => rev(responder(e, TX, r, { today: h, agora: 9 }).estado, h);
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) }), resta = (e, h) => monthPace(ctx(e), M, h).left, semana = (e, k, h = k) => weekInfo(ctx(e), k, h).sobra;
const inteiro = (e) => { for (const [id, doc] of [['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries }], ['of', e.of], ['cfg', e.cfg]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };
const FIXA = { tipo: 'fixa', id: 'luz', ym: M };

for (const [nome, f, x] of [['conta', conta, {}], ['parcela, sem número na linha do banco', parcela, {}], ['parcela, com o número', parcela, { parc: { n: installmentNo(parcela, M), de: 3 } }]]) for (const h of [S1, S2]) test(`RAFA-5: ${nome}, marcada, apagada em ${h}, e o banco chega depois: pergunta e conta uma vez só`, () => {
  const antes = apaga(marca(base(f)), h), n = [semana(antes, S1, h), semana(antes, h), resta(antes, h)]; assert.equal(n[2], 4461);
  for (const regra of [0, 1]) for (const desc of ['LUZ EXEMPLO', 'PIX ENVIADO MARIA EXEMPLO']) { // descrição já ensinada como gasto da casa, ou não; paga por pix a uma pessoa
    const e = chega({ ...antes, cfg: { ...antes.cfg, rules: regra ? { 'luz exemplo': 'casa' } : {} } }, h, { ...x, desc }), v = (y) => [semana(y, S1, h), semana(y, h), resta(y, h)];
    assert.deepEqual(v(e), n, 'esperando'); assert.deepEqual([e.of.fila.map((y) => y.m), pergunta(e, TX, { today: h }).sug.fixas], [['fixa_qual'], [{ id: 'luz', ym: M }]]); inteiro(e); assert.equal(rev(e, h), e, 'não muda ao abrir de novo');
    const s = resp(e, FIXA, h); assert.deepEqual([v(s), s.of.fila, jaEntrou(s), s.entries], [n, [], [], []], 'é ela'); inteiro(s); assert.equal(s.cfg.fixAlias, undefined, 'conta apagada não ensina nome');
    const o = resp(e, { tipo: 'grupo', g: 'casa' }, h); assert.deepEqual([resta(o, h), o.of.fila, jaEntrou(o)], [4272, [], []], 'é outro gasto: os dois contam, e não pergunta de novo'); inteiro(o);
    const d = rev(desfazer(s, TX, { today: h }), h); assert.equal(d.fixed[0].paid[M], S1, 'desfazer devolve a marca do dono');
  }
});
test('RAFA-5: o que já tinha entrado como gasto antes desta regra, ou veio do arquivo do banco, também pergunta e conta uma vez', () => {
  const a = apaga(marca(base(conta)), S1), l = { id: 'of-1', d: S1, v: 189, g: 'casa', n: 'LUZ EXEMPLO', t: 'out' };
  for (const x of [{ ...l, of: TX, ofa: 1 }, l]) { const e = rev({ ...a, entries: [x] }, S1); assert.equal(resta(e, S1), 4461); const [q] = jaEntrou(e); assert.equal(q.conta, 'luz'); const s = rev(responderJaEntrou(e, q, 'mesmo', { today: S1, agora: 9 }), S1), o = rev(responderJaEntrou(e, q, 'outro', { today: S1, agora: 9 }), S1); assert.deepEqual([resta(s, S1), jaEntrou(s), resta(o, S1), jaEntrou(o)], [4461, [], 4272, []]); inteiro(s); inteiro(o); }
});
test('RAFA-5: outro valor sem o nome dela, outro dia ou outro pagamento não é a conta apagada', () => {
  const a = apaga(marca(base(conta)), S1); for (const [x, certo] of [[{ v: 230, desc: 'LOJA EXEMPLO' }, 4231], [{ v: 198.45 }, 4451.55], [{ v: 198.46, desc: 'LOJA EXEMPLO' }, 4262.54]]) assert.equal(resta(chega(a, S1, x), S1), certo, JSON.stringify(x));
  const s = resp(chega(a, S1), FIXA, S1), dois = rev(aplicar(s, decidir(s, [linha({ of: TX.replace(/1$/, '2') })], { today: S1 }), { today: S1, agora: 9 }).estado, S1); assert.equal(resta(dois, S1), 4272, 'o segundo pagamento é outro gasto'); assert.equal(dois.of.fila[0].m, 'grupo');
  const p = apaga(marca(base(parcela)), S1), outra = chega(p, S1, { parc: { n: 1, de: 12 } }); assert.equal(resta(outra, S1), 4272, 'parcela 1 de 12 é de outra compra');
});
test('RAFA-5, mesma causa: conta mantida e marcada à mão, e o banco traz outro valor: pesa só o que passa, e pergunta', () => {
  for (const [v, espera, sim] of [[230, 4420, 4420], [150, 4461, 4500]]) {
    const e = chega(marca(base(conta)), S1, { v }); assert.deepEqual([resta(e, S1), e.of.fila[0].m], [espera, 'fixa_valor'], `${v}`); inteiro(e);
    assert.equal(resta(resp(e, FIXA, S1), S1), sim); assert.equal(resta(resp(e, { tipo: 'grupo', g: 'casa' }, S1), S1), 4461 - v, 'é outro');
  }
});
test('RAFA-7: ao pausar ou retomar a conta que o banco pagou nesta semana, a dica conta o que acontece ao salvar', () => {
  const Z = { ...conta, first: M }, novo = (e, x, h = S1) => rev(trocaContas(e, setFixed(e, { ...e.fixed[0], ...x }, h)), h), e0 = base(Z); e0.fixed = setFixed({ ...e0, fixed: [] }, Z, S1);
  const e = chega(e0, S1), p = novo(e, { off: true }); assert.deepEqual([semana(e, S1), semana(p, S1)], [987, 861]);
  const m = mudaSemanas(ctx(e), ctx(p), S1, M); assert.equal(m.agora, 126, 'esta semana diminui 126'); assert.deepEqual(m.trechos.map((x) => x.v), [-63, -47.25]);
  assert.equal(mudaSemanas(ctx(p), ctx(novo(p, { off: false })), S1, M).agora, -126, 'e retomar devolve');
  const s = novo(e, { off: true }, S2); assert.deepEqual([mudaSemanas(ctx(e), ctx(s), S2, M).agora, mudaSemanas(ctx(e), ctx(s), S2, M).trechos[0].v], [0, 0], 'paga na semana passada: janeiro não muda');
});
