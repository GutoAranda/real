// C7-B1: conta (ou plano) criada, editada ou apagada DEPOIS que o gasto dela já espera em "Falta você" não conta duas vezes nem some.
// Na tela: scripts/conferir-conta-depois-do-banco.cjs. Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weekInfo, setFixed, removeFixed } from './logic.js';
import { casarFila, filaNaSemana, pergunta, responder } from './of.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', ID = '00000000-0000-4000-8000-000000000001';
const item = (x = {}) => ({ id: ID, d: '2027-01-12', v: 240, t: 'out', n: 'LUZ EXEMPLO', m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok', ...x });
const base = (fila = [item()], x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3100, day: 5 }], ws: 1, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [],
  of: { ini: '2027-01-01', cur: {}, fila, visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
const luz = (x = {}) => ({ id: 'luz', kind: 'conta', name: 'Luz', v: 240, day: 12, first: '2027-01', off: false, paid: {}, ...x });
const poe = (e, f) => casarFila({ ...e, fixed: setFixed(e, f, H) }, { today: H });
/** O que a Semana mostra: o que sobra, com o gasto do banco sem resposta já descontado. */
const sobra = (e) => Math.round(weekInfo({ ...e, conferir: (a, b) => filaNaSemana(e.of, a, b, e.plan, e.fixed).conferir }, H, H).sobra * 100) / 100;
const duv = (e) => [e.of.fila[0].m, e.of.fila[0].fi, e.of.fila[0].p];

test('C7-B1: conta criada depois do gasto do banco: sobram R$ 620, e não R$ 380; é a pergunta que a tela já fazia', () => {
  const e0 = base(); assert.equal(sobra(e0), 460);
  assert.equal(sobra({ ...e0, fixed: setFixed(e0, luz(), H) }), 380, 'sem rever a fila, os mesmos R$ 240 saem duas vezes');
  const e = poe(e0, luz()); assert.equal(sobra(e), 620); assert.deepEqual(duv(e), ['fixa_qual', undefined, undefined]);
  assert.deepEqual(pergunta(e, ID, { today: H }).sug.fixas, [{ id: 'luz', ym: '2027-01' }]);
  assert.equal(casarFila(e, { today: H }), e, 'rever de novo não muda nada'); assert.equal(conferirDoc('of', e.of).fora.length, 0);
  const r = responder(e, ID, { tipo: 'fixa', id: 'luz', ym: '2027-01' }, { today: H, agora: 1 }).estado; assert.equal(sobra(r), 620, 'confirmar que é a Luz não muda o número');
  const g = responder(e, ID, { tipo: 'grupo', g: 'casa' }, { today: H, agora: 1 }).estado; assert.equal(sobra(g), 380, 'dizer que é outro gasto desconta os dois, por escolha do dono');
});

test('C7-B1: conta editada: nome ou valor que passa a servir tira a contagem em dobro; que deixa de servir, devolve o peso', () => {
  const outra = poe(base(), luz({ name: 'Academia' })); assert.equal(sobra(outra), 380, 'conta sem relação com o gasto: são dois gastos');
  assert.equal(sobra(poe(outra, luz())), 620, 'o nome virou Luz');
  const menor = poe(base(), luz({ v: 180 })); assert.deepEqual(duv(menor), ['fixa_valor', 'luz', undefined]); assert.equal(sobra(menor), 580, '700 - 180/3 - os 60 que passam');
  const certa = poe(menor, luz()); assert.deepEqual(duv(certa), ['fixa_qual', undefined, undefined]); assert.equal(sobra(certa), 620);
  assert.equal(sobra(poe(certa, luz({ name: 'Academia' }))), 380); assert.equal(sobra(poe(certa, luz({ off: true }))), 460, 'pausada: só o gasto pesa');
});

test('C7-B1: conta apagada: o gasto volta a pesar inteiro, também em semana já fechada com o grupo ensinado', () => {
  const e = poe(base(), luz()), a = casarFila({ ...e, fixed: removeFixed(e, 'luz', H) }, { today: H });
  assert.deepEqual([duv(a)[0], sobra(a)], ['grupo', 460]);
  const f = base([item({ d: '2027-01-06', m: 'fixa_qual' })]); f.cfg.rules = { 'luz exemplo': 'casa' };
  const g = casarFila(f, { today: H }); assert.equal(filaNaSemana(g.of, '2027-01-04', '2027-01-10').conferir, 240, 'o gasto não some da semana fechada');
});

test('C7-B1: item a que o dono disse "é outro" também revê a conta, e item fixado não', () => {
  assert.equal(sobra(poe(base([item({ nd: 1 })]), luz())), 620); const fx = base([item({ m: 'desfeito', fx: 1 })]); assert.equal(casarFila({ ...fx, fixed: [luz()] }, { today: H }).of.fila[0].m, 'desfeito');
});

test('C7-B1: dois gastos iguais e uma conta só: a conta explica um, o outro segue pesando', () => {
  const e = poe(base([item(), item({ id: ID.replace(/1$/, '2') })]), luz()); assert.equal(sobra(e), 380); assert.deepEqual(e.of.fila.map((f) => f.m).sort(), ['fixa_qual', 'grupo']);
});

test('C7-B1: plano com grupo ensinado, criado e apagado depois do gasto: pesa só o que passa dele, e o peso volta', () => {
  const e = base([item({ n: 'CINEMA EXEMPLO', v: 60 })]); e.cfg.rules = { 'cinema exemplo': 'lazer' }; const p = { id: 'p', src: 'livre', name: 'Cinema', d: '2027-01-14', v: 50, g: 'lazer' };
  assert.equal(sobra(e), 640); const c = casarFila({ ...e, plan: [p] }, { today: H }); assert.deepEqual(duv(c), ['plano_valor', undefined, 'p']); assert.equal(sobra(c), 640, '50 separados e os 10 que passam');
  const s = casarFila({ ...c, plan: [] }, { today: H }); assert.deepEqual([duv(s), sobra(s)], [['grupo', undefined, undefined], 640]);
});

test('C7-B1: na tela, gravar conta ou plano, e receber de outro aparelho, sempre revê a fila', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /function save\(\.\.\.ids\) \{[^}]*ids\.includes\('fixed'\) \|\| ids\.includes\('plan'\)\) ofRever\(\)/);
  assert.match(app, /if \(redraw\) ofRever\(\)/); assert.equal((app.match(/tidyCfg\(\); ofRever\(\);/g) || []).length, 3, 'ao abrir do aparelho, ao entrar na conta e ao voltar para o app');
});
