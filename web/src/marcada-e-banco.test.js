// RAFA-5b, RAFA-8 e RAFA-9: a conta que o dono marcou (ou lançou) à mão, em uso, pausada, encerrada ou apagada, e o banco com outro valor ou outro nome. O mesmo dinheiro conta uma vez até a resposta. Dados fictícios.
// Renda 6.200, 1.400 por semana em janeiro. Luz de 310, dia 12: com ela paga, o mês é 5.890 e a semana 1.330. Banco de 340: 5.860. Contado duas vezes: 5.550.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, monthPace, setFixed, removeFixed, payFixed } from './logic.js';
import { aplicar, decidir, casarFila, bancoNaSemana, bancoNoMes, jaEntrou, responderJaEntrou, responder, desfazer, pergunta, trocaContas } from './of.js';
import { semGemeos, limparApagados } from './of-tela.js';
import { conferirDoc } from './backup.js';

const S1 = '2027-01-13', S2 = '2027-01-20', M = '2027-01', TX = '00000000-0000-4000-8000-000000000001', TX2 = TX.replace(/1$/, '2');
const LUZ = { id: 'luz', kind: 'conta', name: 'Luz', v: 310, day: 12, first: '2026-01', off: false, paid: {} };
const base = (...f) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], ws: 1, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: f.length ? f : [LUZ], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const rev = (e, h) => casarFila(semGemeos(limparApagados(e), h), { today: h }), op = (h) => ({ today: h, agora: 9 });
const linha = (x) => ({ of: TX, d: S1, v: 340, dir: 'out', desc: 'LUZ EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta', ...x });
const chega = (e, h, ...l) => rev(aplicar(e, decidir(e, l.map(linha), { today: h }), op(h)).estado, h);
const marca = (e, d = S1) => ({ ...e, fixed: payFixed(e.fixed, [{ id: 'luz', ym: M, d }]) });
const lanca = (e) => { const x = { ...e, entries: [{ id: 'm1', d: S1, v: 310, g: 'casa', n: 'Luz', t: 'out' }] }; return rev(responderJaEntrou(x, jaEntrou(x)[0], 'mesmo', op(S1)), S1); };
const muda = (x) => (e, h) => rev(trocaContas(e, setFixed(e, { ...e.fixed[0], ...x }, h)), h);
const MODOS = { mantida: (e) => e, pausada: muda({ off: true }), encerrada: muda({ end: '2026-12' }), apagada: (e, h) => rev({ ...trocaContas(e, removeFixed(e, 'luz', h)), apagados: new Set(['luz']) }, h) };
const ctx = (e) => ({ ...e, conferir: (a, b) => bancoNaSemana(e, a, b), conferirMes: (ym) => bancoNoMes(e, ym) }), resta = (e, h = S1) => monthPace(ctx(e), M, h).left, semana = (e, k, h = k) => weekInfo(ctx(e), k, h).sobra;
const inteiro = (e) => { for (const [id, doc] of [['fixed', { items: e.fixed }], ['m-2027-01', { entries: e.entries }], ['of', e.of], ['cfg', e.cfg]]) { const r = conferirDoc(id, doc); assert.deepEqual([r.erro, r.fora], ['', []], id); } };
const FIXA = { tipo: 'fixa', id: 'luz', ym: M }, abertas = (e) => e.of.fila.length + jaEntrou(e).length;

for (const [modo, faz] of Object.entries(MODOS)) for (const h of [S1, S2]) test(`conta marcada à mão e ${modo} em ${h}: o banco com outro valor ou outro nome conta uma vez e pergunta`, () => {
  const antes = faz(marca(base()), h); assert.equal(resta(antes, h), 5890);
  for (const [x, espera, m, sim] of [[{ v: 340 }, 5860, 'fixa_valor', 5860], [{ v: 250 }, 5890, 'fixa_valor', 5950], [{ v: 310, desc: 'ENEL EXEMPLO' }, 5890, 'fixa_qual', 5890], [{ v: 318, desc: 'ENEL EXEMPLO' }, 5882, 'fixa_qual', 5882], [{ v: 310, desc: 'PIX ENVIADO MARIA EXEMPLO' }, 5890, 'fixa_qual', 5890]]) for (const rules of [{}, { 'enel exemplo': 'casa', 'luz exemplo': 'casa' }]) {
    const nome = JSON.stringify(x), e = chega({ ...antes, cfg: { ...antes.cfg, rules } }, h, x), { sug } = pergunta(e, TX, { today: h });
    assert.deepEqual([resta(e, h), e.of.fila.map((f) => f.m)], [espera, [m]], nome); assert.equal(sug.id || sug.fixas[0].id, 'luz'); inteiro(e); assert.equal(rev(e, h), e, 'não muda ao abrir de novo');
    if (h === S2) assert.equal(semana(e, S1, h), semana(antes, S1, h) - Math.max(0, x.v - 310), 'a semana do gasto leva só o que passa');
    const s = rev(responder(e, TX, FIXA, op(h)).estado, h); assert.deepEqual([resta(s, h), abertas(s)], [sim, 0], `${nome}: é ela`); inteiro(s); assert.ok(!s.fixed.some((f) => f.nm), 'o nome da apagada sai com a resposta');
    const o = rev(responder(e, TX, { tipo: 'grupo', g: 'casa' }, op(h)).estado, h); assert.deepEqual([resta(o, h), abertas(o)], [5890 - x.v, 0], `${nome}: é outro, e não pergunta de novo`);
    assert.equal(resta(rev(desfazer(s, TX, { today: h }), h), h), 5890 - x.v, 'desfazer: não é ela, e os dois contam');
  }
});
for (const modo of ['pausada', 'encerrada', 'apagada']) test(`mesma causa: conta lançada à mão, "é o mesmo" e ${modo} na mesma semana: o banco com outro valor pergunta se é o lançamento`, () => {
  const antes = MODOS[modo](lanca(base()), S1); assert.equal(resta(antes), 5890);
  for (const x of [{ v: 340 }, { v: 250 }, { v: 318, desc: 'ENEL EXEMPLO' }]) {
    const e = chega(antes, S1, x); assert.deepEqual([resta(e), e.of.fila.map((f) => f.m)], [6200 - x.v, ['dup']], 'pergunta, e conta uma vez');
    assert.equal(resta(rev(responder(e, TX, { tipo: 'mesmo', entry: 'm1' }, op(S1)).estado, S1)), 6200 - x.v); const o = rev(responder(e, TX, { tipo: 'outro' }, op(S1)).estado, S1); assert.equal(resta(o), 5890 - x.v); inteiro(o);
  }
});
test('RAFA-8: o banco traz ENEL e só depois o dono marca a Luz como paga: já lançado ou na fila, conta uma vez e pergunta', () => {
  // `dentro`: respondido antes de a conta existir. Com a conta cadastrada o app pergunta por ela (RAFA-11), e "Casa" quer dizer que não é a Luz.
  const naFila = chega(base(), S1, { v: 310, desc: 'ENEL EXEMPLO' }), dentro = { ...rev(responder(chega({ ...base(), fixed: [] }, S1, { v: 310, desc: 'ENEL EXEMPLO' }), TX, { tipo: 'grupo', g: 'casa' }, op(S1)).estado, S1), fixed: base().fixed };
  const casa = rev(responder(naFila, TX, { tipo: 'grupo', g: 'casa' }, op(S1)).estado, S1); assert.equal(resta(rev(marca(casa), S1)), 5580);
  assert.equal(resta(rev(marca(naFila), S1)), 5890); const e = rev(marca(dentro), S1); assert.equal(resta(e), 5890); const [q] = jaEntrou(e); assert.equal(q.conta, 'luz');
  assert.equal(resta(rev(responderJaEntrou(e, q, 'mesmo', op(S1)), S1)), 5890); assert.equal(resta(rev(responderJaEntrou(e, q, 'outro', op(S1)), S1)), 5580);
});
test('RAFA-8: paga com atraso, o dia em que o dono marcou também vale para o gasto com o nome dela; sem o nome, só com o valor igual no centavo', () => {
  const e = marca(base(), S2); for (const [x, certo] of [[{ v: 310 }, 5890], [{ v: 340 }, 5860], [{ v: 310, desc: 'ENEL EXEMPLO' }, 5890], [{ v: 312, desc: 'ENEL EXEMPLO' }, 5578]]) assert.equal(resta(chega(e, S2, { d: S2, ...x }), S2), certo, JSON.stringify(x));
});
test('o que não é a conta: já paga pelo banco, valor longe sem o nome, e outra linha da mesma leitura com o nome dela', () => {
  const paga = chega(base(), S1, { v: 310 }); assert.equal(resta(paga), 5890);
  for (const faz of Object.values(MODOS)) { const antes = faz(paga, S1), e = chega(antes, S1, { of: TX2, v: 310, desc: 'ENEL EXEMPLO' }); assert.equal(resta(e), resta(antes) - 310, 'o banco já pagou: é outro gasto'); }
  assert.equal(resta(chega(marca(base()), S1, { v: 200, desc: 'LOJA EXEMPLO' })), 5690);
  const dois = chega(marca(base()), S1, { of: TX2, v: 312, desc: 'LOJA EXEMPLO' }, { v: 310 }); assert.deepEqual([resta(dois), dois.of.fila.map((f) => [f.id, f.m])], [5578, [[TX2, 'grupo']]], 'a linha com o nome paga a conta, e a da loja não pergunta por ela');
});
test('duas contas marcadas, de valores próximos: o nome vale mais do que o valor da outra', () => {
  const e0 = base(LUZ, { ...LUZ, id: 'agua', name: 'Água', v: 338, day: 14 }), e = { ...e0, fixed: payFixed(e0.fixed, ['luz', 'agua'].map((id) => ({ id, ym: M, d: S1 }))) }, x = chega(e, S1, { v: 340 });
  assert.equal(pergunta(x, TX, { today: S1 }).sug.id, 'luz'); assert.equal(resta(x), 5522); // 6.200 - 338 - 340
});
test('RAFA-9: o nome da conta apagada fica só enquanto serve: não na paga pelo banco, e sai no fim do mês seguinte', () => {
  const a = MODOS.apagada(marca(base()), S1), [f] = a.fixed; assert.deepEqual([f.name, f.nm], ['Conta apagada', 'Luz']); inteiro(a);
  assert.equal(MODOS.apagada(base(), S1).fixed[0].nm, undefined, 'não paga'); assert.equal(MODOS.apagada(chega(base(), S1, { v: 310 }), S2).fixed[0].nm, undefined, 'o banco já pagou');
  assert.equal(rev(a, '2027-02-28').fixed[0].nm, 'Luz'); const b = rev(a, '2027-03-01'); assert.equal(b.fixed[0].nm, undefined); assert.equal(rev(b, '2027-03-01'), b); assert.equal(resta(b), 5890);
  for (const nm of [5, {}, 'x'.repeat(2000)]) assert.equal(conferirDoc('fixed', { items: [{ ...f, nm }] }).fora.length, 1, 'nome fora do formato é recusado');
});
test('mudar só o vencimento da conta pausada que o banco pagou não mexe em semana nenhuma', () => {
  const p = MODOS.pausada(marca(base()), S2), e = rev(responder(chega(p, S2, { d: S2 }), TX, FIXA, op(S2)).estado, S2), d = muda({ day: 6 })(e, S2), v = (y) => [S1, S2, '2027-01-27'].map((k) => semana(y, k, S2));
  assert.deepEqual([v(d), resta(d, S2), d.entries], [v(e), resta(e, S2), []]);
});
test('SORTEIO-4: o lançamento que o dono disse que era a Escola, encerrada e depois apagada, não vira pergunta sobre a Água, e a semana terminada não muda', () => {
  const E = { ...LUZ, name: 'Escola', v: 273.07, day: 16 }, e0 = { ...base(E, { ...LUZ, id: 'agua', name: 'Água', v: 261.12, day: 17 }), entries: [{ id: 'm1', d: S1, v: 273.07, g: 'casa', n: 'Escola', t: 'out' }] }, q = jaEntrou(e0)[0]; assert.equal(q.conta, 'luz');
  const e = MODOS.encerrada(rev(responderJaEntrou(e0, q, 'mesmo', op(S1)), S1), S1), F = '2027-02-03', x = MODOS.apagada(e, F); assert.deepEqual([semana(x, S1, F), resta(x, F), jaEntrou(x)], [semana(e, S1, F), resta(e, F), []]); assert.equal(resta(x, F), 5665.81); // 6.200 - 261,12 - 273,07
});
