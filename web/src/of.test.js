// Open Finance: validador, linhas, decisão "entra sozinho x fila", aplicação, respostas e desfazer.
// Tudo fictício. A tabela de casos está no OPEN-FINANCE.md, seção 6; cada teste diz a linha ou a decisão (D1 a D7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OPS, conferirResposta, conferirItem, linhas, decidir, aplicar, receber, responder, desfazer, reexaminar, aprovar, pergunta, pedido, podeBuscar, filaNaSemana, entrouDesde, placar, arrumar, ensinado, BUSCA_MS } from './of.js';
import { OPS as OPS_FUNCAO } from '../../supabase/functions/pluggy/nucleo.js';
import { conferirDoc } from './backup.js';
import { weekInfo, monthPlan, mergeDoc, r2, mkey, dateRange } from './logic.js';
import { parseCsv, prepare, importPlan } from './extrato.js';

const HOJE = '2027-01-20', FAIXA = dateRange(HOJE, 1);
const CONTA = 'aaaaaaaaaaa1', POUPANCA = 'aaaaaaaaaaa2', CARTAO = 'bbbbbbbbbbb1'; // referências fictícias de conta, poupança e cartão
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let seq = 1000;
/** Uma linha de banco fictícia. */
const L = (d, v, desc, x = {}) => ({ of: x.id || uuid(seq++), d, v, dir: x.dir || 'out', desc, st: x.st || 'ok', op: x.op || '', parc: x.parc || null, meu: !!x.meu, amb: !!x.amb, ref: x.ref || CONTA, tipo: x.tipo || ((x.ref || CONTA) === CARTAO ? 'cartao' : 'conta') });
const base = (extra = {}) => ({
  cfg: { income: [{ id: 'i1', name: 'Salário', v: 7000, day: 5 }], rules: { 'mercado exemplo': 'mercado', 'mercado exemplo ltda': 'mercado', 'padaria exemplo': 'mercado', 'posto exemplo': 'transporte' }, fixAlias: {}, ws: 1, closes: {} },
  fixed: [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200, day: 5, first: '', paid: {} }, { id: 'f2', kind: 'conta', name: 'Luz', v: 180, day: 12, first: '', paid: {} }],
  goals: [], plan: [], entries: [], of: { ini: '2027-01-01', obs: false, cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...extra,
});
const um = (e, row, opts = {}) => decidir(e, [row], { today: HOJE, ...opts })[0];
const roda = (e, rows, opts = {}) => aplicar(e, decidir(e, rows, { today: HOJE, ...opts }), { today: HOJE, agora: 5000, ...opts });
const livre = (e, k = HOJE) => weekInfo({ cfg: e.cfg, fixed: e.fixed, goals: e.goals, plan: e.plan, entries: e.entries }, k, HOJE).free;
const itemOk = (x = {}) => ({ id: uuid(1), d: '2027-01-10', v: 84.9, t: 'out', desc: 'MERCADO EXEMPLO LTDA', st: 'ok', op: '', parc: null, meu: false, amb: false, ...x });
const resposta = (itens, x = {}) => ({ contas: [{ ref: CONTA, con: 'cccccccccccc', tipo: 'conta', itens, fora: 0, mais: false, cont: null, desde: '2027-01-11T09:00:00.000Z', lida: true }], revistos: [], sumiram: [], reverCompleto: true, conexoes: [{ con: 'cccccccccccc', banco: 'Banco Exemplo', situacao: 'ok', motivo: '', bancoAtualizouEm: '2027-01-11T09:00:00.000Z', consentimentoVence: null, contas: [{ ref: CONTA, tipo: 'conta' }] }], chaveGeradaEm: null, ...x });

/* ---------- porta de entrada: o validador ---------- */

test('OF validador: a lista de operações do app é a mesma da função', () => { assert.deepEqual([...OPS].sort(), [...OPS_FUNCAO].sort()); });

test('OF validador: item hostil é recusado campo por campo, sem quebrar e sem copiar o texto recusado', () => {
  const ruins = [
    ['id', null], ['id', 7], ['id', 'abc'], ['id', '<script>'], ['id', `${uuid(1)} `], ['id', 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA'],
    ['d', '2027-02-30'], ['d', '2027-13-01'], ['d', '10/01/2027'], ['d', 20270110], ['d', null], ['d', '1989-01-01'], ['d', '2029-01-01'], ['d', '2027-01-10T00:00:00Z'],
    ['v', '84.90'], ['v', 0], ['v', -84.9], ['v', NaN], ['v', Infinity], ['v', 1e12], ['v', 84.901], ['v', null], ['v', [84.9]],
    ['t', 'IN'], ['t', ''], ['t', 1], ['t', 'saida'],
    ['desc', 42], ['desc', null], ['desc', 'A'.repeat(201)], ['desc', 'linha\nquebrada'], ['desc', 'nulo\u0000'], ['desc', ['x']],
    ['st', 'POSTED'], ['st', ''], ['st', null], ['op', 'QUALQUER'], ['op', null], ['op', 7],
    ['parc', { n: 0, de: 3 }], ['parc', { n: 4, de: 3 }], ['parc', { n: 1, de: 1 }], ['parc', { n: 1, de: 421 }], ['parc', { n: 1.5, de: 3 }], ['parc', { n: '1', de: '3' }], ['parc', { n: 1, de: 3, x: 1 }], ['parc', 'x'], ['parc', []], ['parc', undefined],
    ['meu', 'sim'], ['meu', 1], ['meu', null], ['amb', 0], ['amb', 'false'],
  ];
  for (const [campo, v] of ruins) assert.notEqual(conferirItem(itemOk({ [campo]: v }), FAIXA), '', `${campo} = ${JSON.stringify(v)}`);
  assert.equal(conferirItem(itemOk(), FAIXA), '');
  assert.notEqual(conferirItem(itemOk({ saldo: 1000 }), FAIXA), '', 'campo a mais');
  const { amb, ...semAmb } = itemOk(); assert.notEqual(conferirItem(semAmb, FAIXA), '', 'campo a menos');
  for (const lixo of [null, undefined, 'x', 7, [], [itemOk()], () => 1]) assert.notEqual(conferirItem(lixo, FAIXA), '');
  // Na resposta inteira: os ruins ficam de fora, contados; o bom entra; o motivo nunca traz o texto que veio.
  const veneno = '<img src=x onerror=alert(1)>';
  const c = conferirResposta(resposta([itemOk(), itemOk({ id: uuid(2), desc: 7 }), itemOk({ id: veneno }), itemOk({ id: uuid(1) }), itemOk({ id: uuid(3), [veneno]: 1 }), null, veneno]), { today: HOJE });
  assert.equal(c.erro, ''); assert.equal(c.contas[0].itens.length, 1); assert.equal(c.fora.length, 6);
  assert.ok(!JSON.stringify(c.fora).includes('onerror'));
  assert.deepEqual(c.fora.map((f) => f.motivo)[2], 'id repetido');
  // Descrição com HTML é texto válido: passa como veio (quem põe na tela usa esc) e nunca vira chave de regra perigosa.
  const html = conferirResposta(resposta([itemOk({ desc: `${veneno} EXEMPLO` })]), { today: HOJE });
  assert.equal(html.contas[0].itens[0].desc, `${veneno} EXEMPLO`);
});

test('OF validador: resposta malformada não derruba nada', () => {
  for (const j of [null, undefined, 'texto', 7, [], { erro: 'pluggy_fora', msg: 'x' }, { conexoes: 'x' }, { conexoes: [], contas: {} }, { conexoes: [], extra: 1 }, { conexoes: [], revistos: 'x' }, { conexoes: Array.from({ length: 21 }, () => ({})) }]) {
    const c = conferirResposta(j, { today: HOJE });
    assert.notEqual(c.erro, '', JSON.stringify(j)); assert.deepEqual([c.contas, c.revistos, c.sumiram, c.conexoes], [[], [], [], []]);
  }
  const ruim = (x) => conferirResposta(resposta([itemOk()], x), { today: HOJE });
  const conta = (x) => ({ contas: [{ ...resposta([itemOk()]).contas[0], ...x }] });
  for (const x of [conta({ ref: 'XYZ' }), conta({ tipo: 'poupanca' }), conta({ itens: 'x' }), conta({ mais: 'sim' }), conta({ mais: true }), conta({ cont: 'a b' }), conta({ desde: 'ontem' }), conta({ fora: -1 }), conta({ saldo: 1 }), { contas: [null] }])
    assert.equal(ruim(x).contas.length, 0, JSON.stringify(x).slice(0, 60));
  for (const con of [{ con: 'x' }, { banco: 7 }, { banco: 'B'.repeat(61) }, { situacao: 'otima' }, { motivo: 'x' }, { bancoAtualizouEm: 'ontem' }, { contas: [{ ref: CONTA, tipo: 'x' }] }, { itemId: 'vazou' }])
    assert.equal(ruim({ conexoes: [{ ...resposta([]).conexoes[0], ...con }] }).conexoes.length, 0, JSON.stringify(con));
  // "Sumiu" só vale quando a função garante que leu tudo.
  assert.deepEqual(ruim({ sumiram: [uuid(9)], reverCompleto: false }).sumiram, []);
  assert.deepEqual(ruim({ sumiram: [uuid(9), 'x'], reverCompleto: true }).sumiram, [uuid(9)]);
  // Revisto de conta que a resposta não trouxe: fora.
  assert.equal(ruim({ revistos: [{ ...itemOk({ id: uuid(5) }), ref: 'ffffffffffff' }] }).revistos.length, 0);
  assert.equal(ruim({ revistos: [{ ...itemOk({ id: uuid(5) }), ref: CONTA }] }).revistos.length, 1);
});

test('OF validador do documento `of` e dos campos novos do lançamento (conferirDoc)', () => {
  const e = roda(base(), [L('2027-01-10', 84.9, 'MERCADO EXEMPLO LTDA'), L('2027-01-11', 30, 'LOJA QUALQUER'), L('2027-01-05', 1200, 'ALUGUEL IMOBILIARIA'), L('2027-01-12', 50, 'CINEMA', { st: 'pend' })]).estado;
  assert.equal(conferirDoc('of', e.of).fora.length, 0); assert.equal(conferirDoc('of', e.of).erro, '');
  assert.equal(conferirDoc('m-2027-01', { entries: e.entries }).fora.length, 0);
  assert.equal(conferirDoc('fixed', { items: e.fixed }).fora.length, 0);
  const f = e.of.fila[0];
  for (const x of [{ id: 'x' }, { d: '2027-02-31' }, { v: -1 }, { v: '30' }, { t: 'x' }, { n: 7 }, { n: 'A'.repeat(201) }, { m: 'inventado' }, { m: '__proto__' }, { ref: 'XYZ' }, { tp: 'x' }, { st: 'x' }, { op: 'x' }, { pn: 2 }, { pn: 4, pd: 3 }, { meu: 'sim' }, { a: 'apagar_tudo' }, { p: '<b>' }])
    assert.equal(conferirDoc('of', { ...e.of, fila: [{ ...f, ...x }] }).doc.fila.length, 0, JSON.stringify(x));
  for (const [campo, v] of [['ini', '2027-02-31'], ['obs', 'sim'], ['bus', -1], ['cur', { XYZ: '2027-01-01T00:00:00.000Z' }], ['cur', { [CONTA]: 'ontem' }], ['cur', []], ['cont', { [CONTA]: 'a b' }], ['visto', { x: { d: '2027-01-01', v: 1, k: 'tr' } }], ['visto', { [uuid(1)]: { d: '2027-01-01', v: 1, k: 'zz' } }], ['visto', { [uuid(1)]: { d: 'x', v: 1, k: 'tr' } }], ['visto', { [uuid(1)]: { d: '2027-01-01', v: 1, k: 'tr', n: 'A'.repeat(81) } }], ['esp', { [uuid(1)]: 'x' }], ['rend', { 'salario exemplo': '<b>' }], ['nao', { 'x y': 'gasto' }], ['plc', { '2027-01': [1] }], ['plc', { '2027-13': [1, 1] }], ['fila', 'x']]) {
    const c = conferirDoc('of', { ...e.of, [campo]: v });
    assert.equal(c.erro, ''); assert.equal(c.fora.length, 1, `${campo} ${JSON.stringify(v)}`);
  }
  assert.equal(conferirDoc('of', { ...e.of, nao: JSON.parse('{"__proto__":"tr","constructor":"tr"}') }).fora.length, 1, 'chave interna do JavaScript não entra');
  for (const x of [{ of: 'x' }, { of: 7 }, { ofa: -1 }, { ofp: 'sim' }, { ofm: 2 }, { ofx: [] }]) assert.equal(conferirDoc('m-2027-01', { entries: [{ ...e.entries[0], ...x }] }).fora.length, 1, JSON.stringify(x));
});

/* ---------- as linhas e o extrato ---------- */

test('OF linhas: mesma forma do extrato (d, v, dir, desc) e ordem fixa; prepare e importPlan do extrato aceitam', () => {
  const conf = conferirResposta(resposta([itemOk({ id: uuid(2), d: '2027-01-12' }), itemOk({ id: uuid(1), d: '2027-01-10', t: 'in', desc: 'PIX RECEBIDO' }), itemOk({ id: uuid(3), d: '2027-01-10' })]), { today: HOJE });
  const ls = linhas(conf.contas);
  assert.deepEqual(ls.map((l) => [l.of, l.d, l.dir]), [[uuid(3), '2027-01-10', 'out'], [uuid(1), '2027-01-10', 'in'], [uuid(2), '2027-01-12', 'out']]);
  const prontas = prepare(ls, [], base().cfg.rules, { fixed: base().fixed, today: HOJE });
  assert.deepEqual(prontas.map((p) => [p.g, p.on, p.dup]), [['mercado', true, false], ['outros', false, false], ['mercado', true, false]]);
  assert.equal(importPlan(prontas, { groups: ['mercado', 'outros'], newId: () => 'x', today: HOJE }).entries.length, 2);
});

test('OF duplicado entre banco e arquivo: o que entrou por CSV e depois chega pelo banco é casado, não duplicado', () => {
  const csv = parseCsv('Data;Descrição;Valor\n10/01/2027;MERCADO EXEMPLO LTDA;-84,90\n11/01/2027;FARMACIA EXEMPLO;-30,00');
  const doArquivo = importPlan(prepare(csv, [], {}, { today: HOJE }), { groups: ['mercado', 'saude', 'outros'], newId: (() => { let i = 0; return () => `arq${++i}`; })(), today: HOJE }).entries;
  assert.equal(doArquivo.length, 2);
  const r = roda(base({ entries: doArquivo }), [L('2027-01-10', 84.9, 'MERCADO EXEMPLO LTDA'), L('2027-01-11', 30, 'FARMACIA EXEMPLO')]);
  assert.equal(r.estado.entries.length, 2, 'nenhum lançamento novo'); assert.equal(r.resumo.casou, 2);
  assert.ok(r.estado.entries.every((x) => x.of && x.ofm === 1 && x.id.startsWith('arq')));
  // E o contrário: o banco já lançou, o arquivo chega depois. O extrato reconhece pelo valor e pela data (findDup).
  const doBanco = roda(base(), [L('2027-01-10', 84.9, 'MERCADO EXEMPLO LTDA')]).estado.entries;
  assert.deepEqual(prepare(csv, doBanco, {}, { today: HOJE }).map((p) => [p.dup, p.on]), [[true, false], [false, true]]);
});

/* ---------- a tabela "entra sozinho x fila" ---------- */

test('OF linha 1, já visto: mesma busca duas vezes não muda nada (lançamento, fila, não-gasto e agendamento)', () => {
  const rows = [L('2027-01-10', 84.9, 'MERCADO EXEMPLO LTDA'), L('2027-01-11', 30, 'LOJA QUALQUER'), L('2027-01-05', 1200, 'ALUGUEL IMOBILIARIA'), L('2027-02-15', 99, 'AGENDADO', { st: 'pend' }), L('2027-01-09', 500, 'PIX MESMA TITULARIDADE', { meu: true }), L('2026-12-31', 10, 'ANTES DO INICIO')];
  const a = roda(base(), rows), b = roda(a.estado, rows);
  assert.deepEqual(b.estado, a.estado); assert.equal(b.resumo.ignorados, 6); assert.equal(b.resumo.espera, 0);
  assert.deepEqual([a.resumo.entrou, a.resumo.fila, a.resumo.fixas, a.resumo.espera, a.resumo.ignorados], [1, 2, 1, 1, 1]);
  // O mesmo id duas vezes no mesmo lote: um destino só.
  const dupla = L('2027-01-10', 20, 'PADARIA EXEMPLO'), r = roda(base(), [dupla, { ...dupla }]);
  assert.equal(r.estado.entries.length, 1); assert.equal(r.resumo.ignorados, 1);
});

test('OF invariantes: um destino por transação; entrou + fila + descartado = recebido, no centavo; nada é alterado no que entra', () => {
  const e0 = base({ entries: [{ id: 'm1', d: '2027-01-10', v: 61.89, g: 'saude', n: 'Farmácia', t: 'out' }], plan: [{ id: 'p1', src: 'manga', ref: '2027-01-16', name: 'Ida ao mercado', d: '2027-01-16', v: 400, g: 'mercado' }] });
  const rows = [L('2027-01-10', 0.01, 'MERCADO EXEMPLO'), L('2027-01-10', 61.89, 'FARMACIA EXEMPLO'), L('2027-01-12', 187.4, 'CONTA DE LUZ ENEL'), L('2027-01-16', 412.3, 'MERCADO EXEMPLO'), L('2027-01-05', 7000, 'SALARIO', { dir: 'in' }),
    L('2027-01-06', 800.1, 'PIX ENVIADO MESMA TITULARIDADE', { meu: true, op: 'PIX' }), L('2027-01-06', 800.1, 'PIX RECEBIDO', { dir: 'in', ref: POUPANCA }), L('2027-01-13', 33.33, 'LOJA SEM REGRA'), L('2027-01-14', 0.1, 'PIX ENVIADO FULANO DE TAL'),
    L('2027-02-20', 55.55, 'AGENDAMENTO', { st: 'pend' }), L('2026-12-30', 10.1, 'ANTIGO'), L('2027-01-15', 9999999.99, 'PADARIA EXEMPLO'), L('2027-01-18', 0.2, 'X', { amb: true }), L('2027-01-19', 0.3, 'RENDIMENTO', { dir: 'in', op: 'RENDIMENTO_APLIC_FINANCEIRA' })];
  const copia = JSON.parse(JSON.stringify(e0)), ds = decidir(e0, rows, { today: HOJE }), r = aplicar(e0, ds, { today: HOJE, agora: 1 }), c = r.resumo.centavos;
  assert.deepEqual(e0, copia, 'decidir e aplicar não alteram o estado recebido');
  assert.equal(ds.length, rows.length); assert.ok(ds.every((d) => typeof d.destino === 'string'));
  assert.equal(c.recebido, rows.reduce((a, x) => a + Math.round(x.v * 100), 0));
  assert.equal(c.entrou + c.casou + c.fixas + c.renda + c.naoGasto + c.estornos + c.fila + c.ignorado + c.espera, c.recebido, 'soma das partes = recebido');
  // Cada id está em exatamente um lugar do estado (ou em nenhum, se foi ignorado por ser antigo).
  for (const x of rows) {
    const lugares = [r.estado.entries.some((y) => y.of === x.of), r.estado.of.fila.some((y) => y.id === x.of), Object.hasOwn(r.estado.of.visto, x.of), Object.hasOwn(r.estado.of.esp, x.of)].filter(Boolean).length;
    assert.equal(lugares, x.d < '2027-01-01' ? 0 : 1, x.desc);
  }
});

test('OF linha 3, transferência entre contas ligadas: os dois lados saem, e o livre da semana não muda', () => {
  const e0 = base(), antes = livre(e0, '2027-01-06');
  const rows = [L('2027-01-06', 800, 'PIX ENVIADO MESMA TITULARIDADE', { op: 'PIX' }), L('2027-01-07', 800, 'PIX RECEBIDO', { dir: 'in', ref: POUPANCA })];
  const r = roda(e0, rows);
  assert.equal(r.resumo.naoGasto, 2); assert.equal(r.estado.entries.length, 0); assert.equal(r.estado.of.fila.length, 0);
  assert.equal(livre(r.estado, '2027-01-06'), antes);
  // Sem a outra ponta, com dois candidatos, ou em 2 dias: não casa sozinho.
  assert.equal(um(base(), rows[0]).destino, 'fila');
  assert.notEqual(decidir(base(), [rows[0], rows[1], L('2027-01-06', 800, 'DEPOSITO', { dir: 'in', ref: POUPANCA })], { today: HOJE })[0].destino, 'visto');
  assert.notEqual(decidir(base(), [rows[0], L('2027-01-08', 800, 'PIX RECEBIDO', { dir: 'in', ref: POUPANCA })], { today: HOJE })[0].destino, 'visto');
  // Compra de R$ 800 no cartão e depósito de R$ 800 no mesmo dia não são transferência.
  assert.notEqual(decidir(base(), [L('2027-01-06', 800, 'LOJA EXEMPLO', { ref: CARTAO }), rows[1]], { today: HOJE })[1].destino, 'visto');
  // A outra ponta chega um dia depois, com a primeira já na fila: receber resolve as duas.
  const dia1 = receber(base(), conferirResposta(resposta([itemOk({ id: uuid(70), d: '2027-01-06', v: 800, desc: 'TED MESMA TITULARIDADE', op: 'TED' })]), { today: HOJE }), { today: HOJE }).estado;
  assert.equal(dia1.of.fila.length, 1);
  const r2a = resposta([]); r2a.contas.push({ ...r2a.contas[0], ref: POUPANCA, itens: [itemOk({ id: uuid(71), d: '2027-01-07', v: 800, t: 'in', desc: 'TED RECEBIDA' })] }); r2a.conexoes[0].contas.push({ ref: POUPANCA, tipo: 'conta' });
  const dia2 = receber(dia1, conferirResposta(r2a, { today: HOJE }), { today: HOJE }).estado;
  assert.equal(dia2.of.fila.length, 0); assert.deepEqual([dia2.of.visto[uuid(70)].k, dia2.of.visto[uuid(71)].k], ['tr', 'tr']); assert.equal(dia2.entries.length, 0);
});

test('OF linha 4, "é conta minha" sem a outra ponta: fila; a resposta ensina sem guardar nome nenhum', () => {
  const r = roda(base(), [L('2027-01-09', 500, 'TED FULANO DE TAL TITULAR', { meu: true, op: 'TED' })]);
  assert.equal(r.estado.of.fila[0].m, 'meu');
  const s = responder(r.estado, r.estado.of.fila[0].id, { tipo: 'nao', k: 'tr' }, { today: HOJE }).estado;
  assert.deepEqual(s.of.nao, { '#meu': 'tr' }); assert.ok(!JSON.stringify([s.of.nao, s.cfg.rules]).includes('fulano'));
  assert.equal(um(s, L('2027-01-19', 300, 'TED FULANO DE TAL TITULAR', { meu: true })).destino, 'visto', 'a mesma dúvida não volta');
});

test('OF linhas 5 e 6, estorno e fatura: não viram gasto nem entrada', () => {
  // Estorno de compra que veio do banco: a compra sai, e o gasto da semana volta ao que era.
  const comprado = roda(base(), [L('2027-01-13', 239.9, 'PADARIA EXEMPLO', { ref: CARTAO })]).estado;
  const antes = livre(base(), '2027-01-13');
  assert.equal(livre(comprado, '2027-01-13'), r2(antes - 239.9));
  const est = roda(comprado, [L('2027-01-17', 239.9, 'ESTORNO PADARIA EXEMPLO', { dir: 'in', ref: CARTAO, op: 'ESTORNO' })]);
  assert.equal(est.resumo.estornos, 1); assert.equal(est.estado.entries.length, 0); assert.equal(livre(est.estado, '2027-01-13'), antes);
  assert.ok(est.estado.entries.every((x) => x.t !== 'in'), 'estorno nunca vira entrada');
  // Estorno parcial (valor diferente), estorno sem compra e dois candidatos: fila.
  assert.equal(um(comprado, L('2027-01-17', 100, 'ESTORNO PARCIAL', { dir: 'in', ref: CARTAO, op: 'ESTORNO' })).m, 'estorno');
  assert.equal(um(base(), L('2027-01-17', 239.9, 'REEMBOLSO LOJA', { dir: 'in' })).m, 'estorno');
  const duas = roda(comprado, [L('2027-01-14', 239.9, 'PADARIA EXEMPLO', { ref: CARTAO })]).estado;
  assert.equal(um(duas, L('2027-01-17', 239.9, 'ESTORNO', { dir: 'in', ref: CARTAO, op: 'ESTORNO' })).m, 'estorno');
  // Estorno em semana fechada (D7): não mexe sozinho.
  const fechado = { ...comprado, cfg: { ...comprado.cfg, closes: { '2027-01-11': { to: 'goal', v: 80, at: '2027-01-18', goal: 'g1' } } } };
  assert.equal(um(fechado, L('2027-01-19', 239.9, 'ESTORNO PADARIA', { dir: 'in', ref: CARTAO, op: 'ESTORNO' })).m, 'estorno');
  // Compra e estorno no mesmo lote.
  const lote = roda(base(), [L('2027-01-13', 20, 'PADARIA EXEMPLO', { ref: CARTAO }), L('2027-01-13', 20, 'ESTORNO PADARIA EXEMPLO', { dir: 'in', ref: CARTAO, op: 'ESTORNO' })]);
  assert.equal(lote.estado.entries.length, 0); assert.equal(lote.resumo.estornos, 1);
  // Fatura: crédito no cartão e débito de mesmo valor na conta. Nenhum dos dois é gasto (as compras já entraram).
  const fat = roda(base(), [L('2027-01-10', 1830.55, 'PAGAMENTO FATURA CARTAO EXEMPLO'), L('2027-01-11', 1830.55, 'PAGAMENTO RECEBIDO', { dir: 'in', ref: CARTAO, op: 'PAGAMENTO_FATURA' })]);
  assert.equal(fat.resumo.naoGasto, 2); assert.equal(fat.estado.entries.length, 0);
  // Linha 7: débito com cara de fatura sem o crédito do cartão (ou sem cartão ligado): pergunta, não adivinha.
  const so = um(base(), L('2027-01-10', 1830.55, 'PAGAMENTO FATURA CARTAO EXEMPLO'));
  assert.deepEqual([so.destino, so.m, so.sug.cartaoLigado], ['fila', 'fatura', false]);
  const comCartao = { ...base(), of: { ...base().of, car: 1 } }, perg = roda(comCartao, [L('2027-01-10', 900, 'PAGAMENTO FATURA CARTAO EXEMPLO')]).estado;
  const ens = responder(perg, perg.of.fila[0].id, { tipo: 'nao', k: 'fa' }, { today: HOJE }).estado;
  assert.equal(um(ens, L('2027-02-10', 950, 'PAGAMENTO FATURA CARTAO EXEMPLO'), { today: '2027-02-11' }).destino, 'visto', 'ensinado: a mesma dúvida não volta');
});

test('OF D3, casar com lançamento à mão: só com um candidato e (mesmo dia, ou até 3 dias com o mesmo grupo ensinado)', () => {
  const mao = (d, v, g = 'comida') => ({ id: `m${d}`, d, v, g, n: 'à mão', t: 'out' });
  // O exemplo do plano: almoço de R$ 50 no dia 14 (dinheiro) e posto de R$ 50 no dia 16. Não casa: pergunta.
  const e = base({ entries: [mao('2027-01-14', 50)] }), q = um(e, L('2027-01-16', 50, 'POSTO EXEMPLO', { ref: CARTAO }));
  assert.deepEqual([q.destino, q.m, q.sug.entries], ['fila', 'dup', ['m2027-01-14']]);
  const fila = roda(e, [q.linha]).estado, nao = responder(fila, q.linha.of, { tipo: 'outro' }, { today: HOJE, agora: 9 }).estado;
  assert.equal(nao.entries.length, 2); assert.equal(weekInfo({ ...nao }, '2027-01-14', HOJE).spent, 100, 'a semana mostra R$ 100,00, não R$ 50,00');
  const sim = responder(fila, q.linha.of, { tipo: 'mesmo', entry: 'm2027-01-14' }, { today: HOJE }).estado;
  assert.equal(sim.entries.length, 1); assert.equal(weekInfo({ ...sim }, '2027-01-14', HOJE).spent, 50);
  // Mesmo dia, um candidato: casa. O lançamento do dono fica como estava (id, grupo, anotação) e ganha a ligação.
  const c = roda(base({ entries: [mao('2027-01-16', 50)] }), [L('2027-01-16', 50, 'POSTO EXEMPLO')]);
  assert.equal(c.resumo.casou, 1); assert.deepEqual(c.estado.entries.map((x) => [x.id, x.g, x.n, x.ofm]), [['m2027-01-16', 'comida', 'à mão', 1]]);
  // Até 3 dias com o grupo ensinado igual ao do lançamento: casa. Grupo diferente, 4 dias, 1 centavo, sentido contrário: não.
  assert.equal(um(base({ entries: [mao('2027-01-14', 50, 'transporte')] }), L('2027-01-16', 50, 'POSTO EXEMPLO')).destino, 'casa');
  assert.equal(um(base({ entries: [mao('2027-01-12', 50, 'transporte')] }), L('2027-01-16', 50, 'POSTO EXEMPLO')).destino, 'entra');
  assert.equal(um(base({ entries: [mao('2027-01-16', 50.01)] }), L('2027-01-16', 50, 'POSTO EXEMPLO')).destino, 'entra');
  assert.equal(um(base({ entries: [{ ...mao('2027-01-16', 50), t: 'in' }] }), L('2027-01-16', 50, 'POSTO EXEMPLO')).destino, 'entra');
  // Dois candidatos no mesmo dia: pergunta. Duas linhas iguais do banco e um lançamento à mão: a segunda não casa com o mesmo.
  assert.equal(um(base({ entries: [mao('2027-01-16', 50), { ...mao('2027-01-16', 50), id: 'outro' }] }), L('2027-01-16', 50, 'POSTO EXEMPLO')).m, 'dup');
  const dois = decidir(base({ entries: [mao('2027-01-16', 50)] }), [L('2027-01-16', 50, 'POSTO EXEMPLO'), L('2027-01-16', 50, 'POSTO EXEMPLO')], { today: HOJE });
  assert.deepEqual(dois.map((d) => d.destino), ['casa', 'entra']);
  // Lançamento que já veio do banco nunca é candidato.
  const jaDoBanco = roda(base(), [L('2027-01-16', 50, 'POSTO EXEMPLO')]).estado;
  assert.equal(um(jaDoBanco, L('2027-01-16', 50, 'POSTO EXEMPLO')).destino, 'entra', 'duas compras iguais de verdade são duas compras');
});

test('OF D4 e D5, conta fixa: reconhecida marca como paga com o valor pago; fora da tolerância pergunta; duas iguais pergunta', () => {
  const ctx = (e) => ({ cfg: { income: [{ v: 3000 }] }, fixed: e.fixed, goals: [] });
  const r = roda(base(), [L('2027-01-05', 1260, 'ALUGUEL IMOBILIARIA EXEMPLO')]);
  assert.equal(r.resumo.fixas, 1); assert.equal(r.estado.entries.length, 0, 'fixa paga não vira lançamento (já saiu da renda na conta do mês)');
  assert.deepEqual([r.estado.fixed[0].paid['2027-01'], r.estado.fixed[0].pv['2027-01'], r.estado.fixed[0].v], ['2027-01-05', 1260, 1200]);
  assert.equal(monthPlan(ctx(base()), '2027-01').free, 1620); assert.equal(monthPlan(ctx(r.estado), '2027-01').free, 1560, 'R$ 60,00 acima: o livre do mês cai R$ 60,00');
  assert.equal(decidir(base(), [L('2027-01-05', 1260, 'ALUGUEL IMOBILIARIA EXEMPLO')], { today: HOJE })[0].dif, 60);
  // A mesma fixa não é paga duas vezes no mesmo mês pelo mesmo lote.
  const duas = decidir(base(), [L('2027-01-05', 1200, 'ALUGUEL IMOBILIARIA'), L('2027-01-06', 1200, 'ALUGUEL IMOBILIARIA')], { today: HOJE });
  assert.deepEqual(duas.map((d) => [d.destino, d.fix?.ym]), [['fixa', '2027-01'], ['fixa', '2027-02']].slice(0, 1).concat([[duas[1].destino, duas[1].fix?.ym]]));
  assert.notDeepEqual([duas[1].destino, duas[1].fix?.ym], ['fixa', '2027-01']);
  // Fixa já marcada à mão: o banco confirma, guarda o valor pago e não cria gasto.
  const aMao = base(); aMao.fixed[0].paid = { '2027-01': '2027-01-04' };
  const conf = roda(aMao, [L('2027-01-05', 1210, 'ALUGUEL IMOBILIARIA')]);
  assert.equal(conf.resumo.fixas, 1); assert.equal(conf.estado.fixed[0].pv['2027-01'], 1210); assert.equal(conf.estado.entries.length, 0);
  // D5: "Luz" de R$ 180,00 e débito "ENEL" de R$ 236,40. Sem apelido não há nome em comum: fila de grupo.
  assert.equal(um(base(), L('2027-01-12', 236.4, 'DEB AUT ENEL DISTRIBUICAO')).m, 'grupo');
  const comApelido = base(); comApelido.cfg.fixAlias = { 'enel distribuicao': 'f2' };
  const q = um(comApelido, L('2027-01-12', 236.4, 'DEB AUT ENEL DISTRIBUICAO'));
  assert.deepEqual([q.destino, q.m, q.sug.id, q.sug.dif], ['fila', 'fixa_valor', 'f2', 56.4], '"É a Luz? Veio R$ 56,40 acima"');
  assert.equal(um(comApelido, L('2027-01-12', 187.4, 'DEB AUT ENEL DISTRIBUICAO')).destino, 'fixa', 'dentro de 5%: entra');
  // A resposta ensina o apelido; no mês seguinte a conta de luz entra sozinha.
  const naFila = roda(base(), [L('2027-01-12', 187.4, 'DEB AUT ENEL DISTRIBUICAO')]).estado;
  const ens = responder(naFila, naFila.of.fila[0].id, { tipo: 'fixa', id: 'f2', ym: '2027-01' }, { today: HOJE }).estado;
  assert.deepEqual(ens.cfg.fixAlias, { 'enel distribuicao': 'f2' }); assert.equal(ens.fixed[1].pv['2027-01'], 187.4);
  assert.equal(um(ens, L('2027-02-12', 183, 'DEB AUT ENEL DISTRIBUICAO'), { today: '2027-02-13' }).destino, 'fixa');
  // Duas fixas de valor igual e nome parecido: pergunta qual.
  const gemeas = base(); gemeas.fixed = [{ id: 'a', kind: 'conta', name: 'Escola Ana', v: 900, day: 10, first: '', paid: {} }, { id: 'b', kind: 'conta', name: 'Escola Bia', v: 900, day: 10, first: '', paid: {} }];
  const qual = um(gemeas, L('2027-01-10', 900, 'BOLETO ESCOLA EXEMPLO'));
  assert.deepEqual([qual.m, qual.sug.fixas.map((f) => f.id).sort()], ['fixa_qual', ['a', 'b']]);
  // Aluguel pago por PIX a uma pessoa: sem apelido ensinado não marca sozinho (o nome não é guardado).
  assert.equal(um(base(), L('2027-01-05', 1200, 'PIX ENVIADO FULANO ALUGUEL DE TAL')).destino, 'fila');
});

test('OF linha 10, parcela "n de N": casa com a parcela conhecida; desconhecida pergunta; a 2 com a 1 na fila se resolve junto', () => {
  const e = base(); e.fixed.push({ id: 'f6', kind: 'parcela', name: 'Notebook', v: 310, n: 10, first: '2026-10', day: 15, paid: {} });
  const r = roda(e, [L('2027-01-15', 310, 'LOJA QUALQUER 04/10', { ref: CARTAO, parc: { n: 4, de: 10 } })]);
  assert.equal(r.resumo.fixas, 1); assert.equal(r.estado.fixed[2].paid['2027-01'], '2027-01-15'); assert.equal(r.estado.fixed[2].pv, undefined, 'parcela não guarda valor pago');
  assert.equal(um(e, L('2027-01-15', 310, 'LOJA', { ref: CARTAO, parc: { n: 5, de: 10 } })).destino, 'fila', 'número da parcela não bate com o mês');
  assert.equal(um(e, L('2027-01-15', 310, 'LOJA', { ref: CARTAO, parc: { n: 4, de: 12 } })).m, 'parcela');
  assert.equal(um(e, L('2027-01-15', 150, 'LOJA MOVEIS', { ref: CARTAO, parc: { n: 1, de: 3 } })).m, 'parcelar');
  // Parcela 1 e parcela 2 da mesma loja na fila: responder a primeira resolve a segunda.
  const fila = roda(base(), [L('2027-01-15', 150, 'LOJA MOVEIS EXEMPLO', { ref: CARTAO, parc: { n: 1, de: 3 } }), L('2027-01-16', 150, 'LOJA MOVEIS EXEMPLO', { ref: CARTAO, parc: { n: 2, de: 3 } })]).estado;
  assert.deepEqual(fila.of.fila.map((f) => f.m), ['parcelar', 'parcela']);
  const resp = responder(fila, fila.of.fila[0].id, { tipo: 'grupo', g: 'casa' }, { today: HOJE, agora: 3 }).estado;
  assert.equal(resp.of.fila.length, 0); assert.equal(resp.entries.length, 2); assert.ok(resp.entries.every((x) => x.g === 'casa'));
});

test('OF linha 12, planejado e ida ao mercado: grupo ensinado, mesma semana e valor dentro da tolerância fecha o plano', () => {
  const ida = (id, d, v = 400) => ({ id, src: 'manga', ref: d, name: 'Ida ao mercado', d, v, g: 'mercado' });
  const e = base({ plan: [ida('p1', '2027-01-16')] }), antes = weekInfo({ ...e }, '2027-01-16', HOJE);
  assert.equal(antes.reserved, 400);
  const r = roda(e, [L('2027-01-15', 412.3, 'MERCADO EXEMPLO LTDA', { ref: CARTAO })]), depois = weekInfo({ ...r.estado }, '2027-01-16', HOJE);
  assert.equal(r.resumo.planos, 1); assert.deepEqual([r.estado.plan[0].entry, r.estado.entries[0].plan], [r.estado.entries[0].id, 'manga']);
  assert.deepEqual([depois.reserved, depois.spent, r2(antes.free - depois.free)], [0, 412.3, 12.3], 'o reservado vira gasto: o livre cai só a diferença');
  // Valor fora da tolerância (5% ou R$ 2): pergunta se for pelo menos metade do planejado; senão é só uma compra pequena.
  assert.equal(um(e, L('2027-01-15', 470, 'MERCADO EXEMPLO LTDA')).m, 'plano_valor');
  assert.equal(um(e, L('2027-01-15', 12.5, 'PADARIA EXEMPLO')).destino, 'entra');
  // Duas idas na mesma semana: pergunta qual. Outra semana: não fecha. Grupo não ensinado: fila de grupo, com a sugestão.
  assert.equal(um(base({ plan: [ida('p1', '2027-01-16'), ida('p2', '2027-01-13')] }), L('2027-01-15', 405, 'MERCADO EXEMPLO LTDA')).m, 'plano_qual');
  assert.equal(um(e, L('2027-01-08', 400, 'MERCADO EXEMPLO LTDA')).destino, 'entra');
  const semRegra = um(e, L('2027-01-15', 400, 'EMPORIO NOVO'));
  assert.deepEqual([semRegra.m, semRegra.sug.plan], ['grupo', 'p1']);
  // O Manga informou o valor pago: é com ele que o banco é comparado.
  assert.equal(um(base({ plan: [{ ...ida('p1', '2027-01-16'), spent: 470 }] }), L('2027-01-15', 470, 'MERCADO EXEMPLO LTDA')).destino, 'plano');
});

test('OF D2, só regra ensinada entra sozinha: palpite por palavra vai para a fila já preenchido', () => {
  // "SHOW DE BOLA PNEUS" sai como lazer pela palavra "show": não entra sozinho.
  const q = um(base(), L('2027-01-10', 320, 'SHOW DE BOLA PNEUS', { ref: CARTAO }));
  assert.deepEqual([q.destino, q.m, q.sug.g], ['fila', 'grupo', 'lazer']);
  assert.equal(ensinado('SHOW DE BOLA PNEUS', base().cfg), ''); assert.equal(ensinado('MERCADO EXEMPLO 0042', base().cfg), 'mercado');
  // Regra para grupo que não existe mais, regra apagada e chave interna do JavaScript não contam como ensinadas.
  assert.equal(ensinado('MERCADO EXEMPLO', { rules: { 'mercado exemplo': 'grupo-apagado' } }), '');
  assert.equal(ensinado('MERCADO EXEMPLO', { rules: { 'mercado exemplo': null } }), '');
  assert.equal(ensinado('constructor', { rules: {} }), ''); assert.equal(ensinado('__proto__', { rules: {} }), '');
  // A resposta ensina, e as dúvidas iguais se resolvem de uma vez (resposta em lote).
  const fila = roda(base(), [1, 2, 3, 4].map((i) => L(`2027-01-1${i}`, 10 + i, 'CAFETERIA NOVA 00' + i, { ref: CARTAO }))).estado;
  assert.equal(fila.of.fila.length, 4);
  const r = responder(fila, fila.of.fila[0].id, { tipo: 'grupo', g: 'comida' }, { today: HOJE, agora: 7 });
  assert.equal(r.estado.of.fila.length, 0); assert.equal(r.estado.entries.length, 4); assert.equal(r.estado.cfg.rules['cafeteria nova'], 'comida');
  assert.equal(um(r.estado, L('2027-01-19', 9, 'CAFETERIA NOVA 777')).destino, 'entra', 'a mesma dúvida não volta');
  assert.equal(responder(fila, fila.of.fila[0].id, { tipo: 'grupo', g: 'nao-existe' }, { today: HOJE }), null);
});

test('OF linha 16, pagamento a pessoa: sempre fila, nunca vira regra, e o nome não é guardado em lugar nenhum de regra', () => {
  const e = roda(base(), [L('2027-01-09', 80, 'PIX ENVIADO FULANO DE TAL', { op: 'PIX' })]).estado;
  assert.equal(e.of.fila[0].m, 'pessoa');
  const r = responder(e, e.of.fila[0].id, { tipo: 'grupo', g: 'lazer' }, { today: HOJE }).estado;
  assert.equal(r.entries.length, 1); assert.deepEqual(r.cfg.rules, base().cfg.rules);
  assert.ok(!JSON.stringify([r.cfg.rules, r.cfg.fixAlias, r.of.nao, r.of.rend]).includes('fulano'));
  assert.equal(um(r, L('2027-01-19', 80, 'PIX ENVIADO FULANO DE TAL')).m, 'pessoa', 'pergunta de novo: o mesmo nome não diz o grupo');
  // Documento que escapou da máscara do servidor é mascarado de novo antes de virar anotação.
  const comDoc = roda(base(), [L('2027-01-10', 20, 'PADARIA EXEMPLO 123.456.789-00 fulano@exemplo.test')]).estado;
  assert.equal(comDoc.of.fila[0].m, 'pessoa', 'descrição com CPF ou e-mail é tratada como pessoa');
  assert.equal(responder(comDoc, comDoc.of.fila[0].id, { tipo: 'grupo', g: 'mercado' }, { today: HOJE }).estado.entries[0].n, 'PADARIA EXEMPLO ***.***.***-** ******@*******.****');
});

test('OF D1, salário confirma a renda cadastrada e não soma de novo; diferença vira pergunta', () => {
  const e0 = base(), antes = livre(e0, '2027-01-05');
  const sal = L('2027-01-05', 7000, 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { dir: 'in', op: 'FOLHA_PAGAMENTO' });
  // Primeira vez: toda entrada passa pela fila, já com a sugestão "é a sua renda".
  const q = um(e0, sal); assert.deepEqual([q.destino, q.m, q.sug.inc, q.sug.dif], ['fila', 'entrada', 'i1', 0]);
  const fila = roda(e0, [sal]).estado; assert.equal(livre(fila, '2027-01-05'), antes, 'entrada na fila não soma');
  const conf = responder(fila, sal.of, { tipo: 'renda', inc: 'i1', modo: 'confirmar' }, { today: HOJE }).estado;
  assert.equal(conf.entries.length, 0); assert.equal(livre(conf, '2027-01-05'), antes, 'confirmar a renda não muda o livre da semana');
  // Como entrada, somaria o salário inteiro de novo (o erro que a decisão D1 evita).
  const errado = responder(fila, sal.of, { tipo: 'renda', modo: 'extra' }, { today: HOJE }).estado;
  assert.equal(livre(errado, '2027-01-05'), r2(antes + 7000));
  // Mês seguinte: entra sozinho como "renda confirmada", sem lançamento e sem mudar o livre.
  const fev = L('2027-02-05', 7000, 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { dir: 'in' }), r = roda(conf, [fev], { today: '2027-02-06' });
  assert.equal(r.resumo.renda, 1); assert.equal(r.estado.entries.length, 0); assert.equal(livre(r.estado, '2027-02-05'), livre(conf, '2027-02-05'));
  // Veio R$ 180,00 acima: fila, com a diferença. Segunda entrada do mesmo pagador no mês: fila.
  const acima = um(conf, L('2027-02-05', 7180, 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { dir: 'in' }), { today: '2027-02-06' });
  assert.deepEqual([acima.m, acima.sug.dif], ['renda_valor', 180]);
  assert.equal(um(r.estado, L('2027-02-20', 7000, 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { dir: 'in' }), { today: '2027-02-21' }).m, 'entrada');
  assert.deepEqual(decidir(conf, [fev, { ...fev, of: uuid(99999) }], { today: '2027-02-06' }).map((d) => d.destino), ['renda', 'fila']);
  // "Atualizar a renda": a renda cadastrada passa a ser o valor novo.
  const f2 = roda(conf, [L('2027-02-05', 7180, 'PAGTO SALARIO EMPRESA EXEMPLO LTDA', { dir: 'in' })], { today: '2027-02-06' }).estado;
  assert.equal(responder(f2, f2.of.fila[0].id, { tipo: 'renda', inc: 'i1', modo: 'atualizar' }, { today: '2027-02-06' }).estado.cfg.income[0].v, 7180);
  // Entrada de pessoa nunca é ensinada; rendimento e resgate não são entrada.
  const pix = roda(base(), [L('2027-01-25', 200, 'PIX RECEBIDO CICLANO EXEMPLO', { dir: 'in' })]).estado;
  assert.deepEqual(responder(pix, pix.of.fila[0].id, { tipo: 'renda', inc: 'i1', modo: 'confirmar' }, { today: HOJE }).estado.of.rend, {});
  assert.equal(um(base(), L('2027-01-28', 3.21, 'RENDIMENTO', { dir: 'in', op: 'RENDIMENTO_APLIC_FINANCEIRA' })).destino, 'visto');
});

test('OF D6, a fila desconta do Livre só o gasto certo: o exemplo do plano dá R$ 155,10', () => {
  // Valor da semana R$ 700,00, gasto R$ 310,00, reservado R$ 120,00; na fila, dois gastos sem grupo (84,90 e 30,00) e uma
  // possível transferência sua de R$ 500,00.
  const e = roda(base(), [L('2027-01-19', 84.9, 'LOJA SEM REGRA UM'), L('2027-01-20', 30, 'LOJA SEM REGRA DOIS'), L('2027-01-20', 500, 'TED MESMA TITULARIDADE', { meu: true }), L('2027-01-20', 250, 'PIX RECEBIDO DE ALGUEM', { dir: 'in' })]).estado;
  const f = filaNaSemana(e.of, '2027-01-18', '2027-01-24');
  const tres = ({ conferir, fora, n }) => ({ conferir, fora, n }); // só os três campos de D6 (a função ganhou `aprovar`, do modo "só observar")
  assert.deepEqual(tres(f), { conferir: 114.9, fora: 500, n: 4 });
  assert.equal(r2(700 - 310 - 120 - f.conferir), 155.1);
  assert.equal(r2(700 - 310 - 120), 270, 'sem descontar nada: otimista em R$ 114,90');
  assert.equal(r2(700 - 310 - 120 - f.conferir - f.fora), -344.9, 'descontando tudo: estouro falso');
  assert.deepEqual(tres(filaNaSemana(e.of, '2027-01-11', '2027-01-17')), { conferir: 0, fora: 0, n: 0 }, 'outra semana não é afetada');
  // Planejado que já reserva: "é a ida ao mercado, com outro valor?" pesa só o que passa do reservado.
  const ida = { id: 'p1', src: 'manga', ref: '2027-01-19', name: 'Ida ao mercado', d: '2027-01-19', v: 400, g: 'mercado' };
  const p = roda(base({ plan: [ida] }), [L('2027-01-19', 470, 'MERCADO EXEMPLO LTDA')]).estado;
  assert.deepEqual(tres(filaNaSemana(p.of, '2027-01-18', '2027-01-24', p.plan)), { conferir: 70, fora: 0, n: 1 });
});

test('OF D7, semana fechada: o que mexeria numa semana já fechada vai para a fila, não entra sozinho', () => {
  const e = base(); e.cfg.closes = { '2027-01-11': { to: 'goal', v: 80, at: '2027-01-18', goal: 'g1' } };
  const q = um(e, L('2027-01-16', 35, 'PADARIA EXEMPLO'));
  assert.deepEqual([q.destino, q.m, q.sug.g], ['fila', 'fechada', 'mercado']);
  assert.equal(um(e, L('2027-01-18', 35, 'PADARIA EXEMPLO')).destino, 'entra', 'semana aberta: entra');
  assert.equal(um({ ...e, cfg: { ...e.cfg, closes: { '2027-01-11': null } } }, L('2027-01-16', 35, 'PADARIA EXEMPLO')).destino, 'entra', 'semana reaberta: entra');
  // A resposta do dono lança mesmo assim (a decisão é dele); a pergunta não volta.
  const fila = roda(e, [q.linha]).estado, r = responder(fila, q.linha.of, { tipo: 'grupo', g: 'mercado' }, { today: HOJE }).estado;
  assert.equal(r.entries.length, 1); assert.equal(r.of.fila.length, 0);
  // Fixa paga em semana fechada continua marcando: a fixa não entra na conta da semana, entra na do mês.
  assert.equal(um(e, L('2027-01-12', 180, 'CONTA DE LUZ')).destino, 'fixa');
});

test('OF sinal e tipo que não combinam: fila, nunca adivinha', () => {
  const q = um(base(), L('2027-01-10', 20, 'PADARIA EXEMPLO', { amb: true }));
  assert.deepEqual([q.destino, q.m], ['fila', 'sinal']);
});

/* ---------- pendente, mudou, sumiu ---------- */

test('OF transação pendente: entra na semana da compra, marcada; confirma igual sem perguntar; valor que muda pergunta; a que some pergunta', () => {
  const id = uuid(500), pend = itemOk({ id, d: '2027-01-18', v: 88, desc: 'PADARIA EXEMPLO', st: 'pend' });
  const e1 = receber(base(), conferirResposta(resposta([pend]), { today: HOJE }), { today: HOJE, agora: 1 }).estado;
  assert.deepEqual(e1.entries.map((x) => [x.d, x.v, x.ofp]), [['2027-01-18', 88, 1]]);
  assert.ok(pedido(e1, { today: HOJE }).rever.includes(id), 'o app pede de novo o que está pendente');
  // Confirmou igual: perde a marca, sem pergunta.
  const igual = receber(e1, conferirResposta(resposta([], { revistos: [{ ...pend, st: 'ok', ref: CONTA }] }), { today: HOJE }), { today: HOJE }).estado;
  assert.equal(igual.entries[0].ofp, undefined); assert.equal(igual.of.fila.length, 0);
  // Confirmou com outro valor (gorjeta): não muda sozinho, pergunta; "atualizar" troca o valor; "manter" não pergunta de novo.
  const outro = conferirResposta(resposta([], { revistos: [{ ...pend, v: 96.8, st: 'ok', ref: CONTA }] }), { today: HOJE });
  const e2 = receber(e1, outro, { today: HOJE }).estado;
  assert.equal(e2.entries[0].v, 88); assert.deepEqual(e2.of.fila.map((f) => [f.m, f.v, f.fx]), [['mudou', 96.8, 1]]);
  assert.deepEqual(receber(e2, outro, { today: HOJE }).estado.of.fila.length, 1, 'a mesma mudança não entra duas vezes na fila');
  const at = responder(e2, id, { tipo: 'atualizar' }, { today: HOJE }).estado;
  assert.deepEqual([at.entries[0].v, at.entries[0].ofp, at.of.fila.length], [96.8, undefined, 0]);
  const man = responder(e2, id, { tipo: 'manter' }, { today: HOJE }).estado;
  assert.equal(man.entries[0].v, 88); assert.equal(receber(man, outro, { today: HOJE }).estado.of.fila.length, 0, 'mantido: a mesma dúvida não volta');
  // Sumiu do banco (compra cancelada): pergunta antes de apagar. Só vale com leitura completa.
  const sumiu = receber(e1, conferirResposta(resposta([], { sumiram: [id] }), { today: HOJE }), { today: HOJE }).estado;
  assert.deepEqual(sumiu.of.fila.map((f) => f.m), ['sumiu']); assert.equal(sumiu.entries.length, 1);
  assert.equal(responder(sumiu, id, { tipo: 'apagar' }, { today: HOJE }).estado.entries.length, 0);
  const fica = responder(sumiu, id, { tipo: 'manter' }, { today: HOJE }).estado;
  assert.deepEqual([fica.entries.length, fica.entries[0].of], [1, undefined]);
  assert.equal(receber(e1, conferirResposta(resposta([], { sumiram: [id], reverCompleto: false }), { today: HOJE }), { today: HOJE }).estado.of.fila.length, 0, 'conexão vencida não é compra cancelada');
  // Agendamento (pendente com data futura) espera; quando chega o dia e confirma, é decidido como qualquer outro.
  const ag = itemOk({ id: uuid(501), d: '2027-02-10', v: 20, desc: 'PADARIA EXEMPLO', st: 'pend' });
  const e3 = receber(base(), conferirResposta(resposta([ag]), { today: HOJE }), { today: HOJE }).estado;
  assert.deepEqual([e3.entries.length, e3.of.fila.length, e3.of.esp], [0, 0, { [uuid(501)]: '2027-02-10' }]);
  const e4 = receber(e3, conferirResposta(resposta([], { revistos: [{ ...ag, st: 'ok', ref: CONTA }] }), { today: '2027-02-11' }), { today: '2027-02-11' }).estado;
  assert.deepEqual([e4.entries.length, e4.of.esp], [1, {}]);
  assert.deepEqual(receber(e3, conferirResposta(resposta([], { sumiram: [uuid(501)] }), { today: HOJE }), { today: HOJE }).estado.of.esp, {}, 'agendamento cancelado some');
});

/* ---------- valor de entrada e de saída, virada de mês e de ano ---------- */

test('OF entrada e saída: o valor é sempre positivo, o sentido vem em `t`; entrada nunca vira gasto e vice-versa', () => {
  const r = roda(base(), [L('2027-01-10', 84.9, 'MERCADO EXEMPLO'), L('2027-01-10', 84.9, 'PIX RECEBIDO LOJA EXEMPLO LTDA', { dir: 'in' })]);
  assert.deepEqual(r.estado.entries.map((x) => [x.t, x.v, x.g]), [['out', 84.9, 'mercado']]);
  const ex = responder(r.estado, r.estado.of.fila[0].id, { tipo: 'renda', modo: 'extra' }, { today: HOJE }).estado;
  assert.deepEqual(ex.entries.map((x) => [x.t, x.v, x.g]), [['out', 84.9, 'mercado'], ['in', 84.9, '']]);
  assert.equal(responder(r.estado, r.estado.of.fila[0].id, { tipo: 'grupo', g: 'mercado' }, { today: HOJE }), null, 'entrada não vira gasto por engano');
});

test('OF virada de mês e de ano: o lançamento cai no dia que veio; a fixa de dezembro paga em janeiro é a de dezembro ou a de janeiro pela data', () => {
  const e = base(); e.of.ini = '2026-12-01';
  const r = roda(e, [L('2026-12-31', 20, 'PADARIA EXEMPLO'), L('2027-01-01', 21, 'PADARIA EXEMPLO')], { today: '2027-01-02' });
  assert.deepEqual(r.estado.entries.map((x) => [x.d, mkey(x.d)]), [['2026-12-31', '2026-12'], ['2027-01-01', '2027-01']]);
  // Luz vence dia 12; paga em 02/01 está a mais de 5 dias dos dois vencimentos: não marca sozinha.
  assert.notEqual(um(e, L('2027-01-02', 180, 'CONTA DE LUZ'), { today: '2027-01-03' }).destino, 'fixa');
  // Aluguel vence dia 5; pago em 31/12 é o de janeiro (5 dias antes).
  assert.equal(um(e, L('2026-12-31', 1200, 'ALUGUEL IMOBILIARIA'), { today: '2027-01-02' }).fix.ym, '2027-01');
});

/* ---------- sincronização: carimbos, dois aparelhos, limite de frequência ---------- */

test('OF receber: carimbo só anda com a conta lida até o fim; conta não lida não mexe em nada; mesma resposta duas vezes é igual', () => {
  const conf = conferirResposta(resposta([itemOk()]), { today: HOJE });
  const a = receber(base(), conf, { today: HOJE, agora: 1000 }), b = receber(a.estado, conf, { today: HOJE, agora: 1000 });
  assert.equal(a.estado.of.cur[CONTA], '2027-01-11T09:00:00.000Z'); assert.equal(a.repetir, false);
  assert.deepEqual(b.estado, a.estado, 'rodar duas vezes não muda nada');
  const meio = resposta([itemOk({ id: uuid(2) })]); Object.assign(meio.contas[0], { mais: true, cont: 'Y3Vyc29y', desde: '2027-01-12T10:00:00.000Z' });
  const m = receber(a.estado, conferirResposta(meio, { today: HOJE }), { today: HOJE });
  assert.equal(m.repetir, true); assert.equal(m.estado.of.cur[CONTA], '2027-01-11T09:00:00.000Z', 'no meio da leitura o carimbo fica onde estava');
  assert.deepEqual(pedido(m.estado, { today: HOJE }).cont, { [CONTA]: 'Y3Vyc29y' });
  const fim = resposta([itemOk({ id: uuid(3) })]); fim.contas[0].desde = '2027-01-11T23:00:00.000Z';
  const f = receber(m.estado, conferirResposta(fim, { today: HOJE }), { today: HOJE });
  assert.equal(f.estado.of.cur[CONTA], '2027-01-12T10:00:00.000Z', 'vale o maior carimbo visto em toda a leitura'); assert.equal(pedido(f.estado, { today: HOJE }).cont, undefined);
  const parada = resposta([]); Object.assign(parada.contas[0], { lida: false, desde: null });
  assert.equal(receber(a.estado, conferirResposta(parada, { today: HOJE }), { today: HOJE }).estado.of.cur[CONTA], '2027-01-11T09:00:00.000Z');
  // O pedido do app passa no validador da função (mesmos formatos).
  const p = pedido(a.estado, { today: HOJE });
  assert.deepEqual(Object.keys(p).sort(), ['desde', 'inicio', 'rever']); assert.equal(p.inicio, '2027-01-01');
});

test('OF dois aparelhos com a mesma busca terminam com um lançamento só (o id vem do id da transação)', () => {
  const conf = conferirResposta(resposta([itemOk(), itemOk({ id: uuid(2), v: 12.5, desc: 'PADARIA EXEMPLO' })]), { today: HOJE });
  const a = receber(base(), conf, { today: HOJE, agora: 1000 }).estado, b = receber(base(), conf, { today: HOJE, agora: 2000 }).estado;
  assert.deepEqual(a.entries.map((x) => x.id), b.entries.map((x) => x.id));
  const junto = mergeDoc({ entries: a.entries.map((x) => ({ ...x, u: 1000 })) }, { entries: b.entries.map((x) => ({ ...x, u: 2000 })) });
  assert.equal(junto.entries.length, 2); assert.equal(r2(junto.entries.reduce((s, x) => s + x.v, 0)), 97.4);
  assert.match(a.entries[0].id, /^of-[0-9a-f]{32}$/);
});

test('OF limite de frequência: uma busca a cada 30 minutos; sem data de início não busca', () => {
  const t = Date.parse('2027-01-20T12:00:00Z');
  assert.equal(podeBuscar({ ini: '2027-01-01' }, t), true); assert.equal(podeBuscar({ ini: '' }, t), false); assert.equal(podeBuscar(undefined, t), false);
  assert.equal(podeBuscar({ ini: '2027-01-01', bus: t - BUSCA_MS + 1 }, t), false); assert.equal(podeBuscar({ ini: '2027-01-01', bus: t - BUSCA_MS }, t), true);
  assert.equal(podeBuscar({ ini: '2027-01-01', bus: t + 99999 }, t), true, 'relógio que andou para trás não trava a busca para sempre');
});

/* ---------- desfazer, observar, o que a tela lê ---------- */

test('OF desfazer: cada coisa que entrou sozinha volta atrás e vai para a fila, sem entrar de novo sozinha', () => {
  const e0 = base({ entries: [{ id: 'm1', d: '2027-01-16', v: 50, g: 'comida', n: 'Almoço', t: 'out' }], plan: [{ id: 'p1', src: 'manga', ref: '2027-01-16', name: 'Ida ao mercado', d: '2027-01-16', v: 400, g: 'mercado' }] });
  const rows = [L('2027-01-10', 84.9, 'MERCADO EXEMPLO'), L('2027-01-16', 50, 'RESTAURANTE'), L('2027-01-05', 1260, 'ALUGUEL IMOBILIARIA'), L('2027-01-15', 400, 'MERCADO EXEMPLO'), L('2027-01-28', 3, 'RENDIMENTO', { dir: 'in', op: 'RENDIMENTO_APLIC_FINANCEIRA' })];
  const e = roda(e0, rows).estado;
  assert.deepEqual(entrouDesde(e, 0).map((x) => x.tipo).sort(), ['casa', 'entra', 'entra', 'fixa', 'nao']);
  assert.deepEqual(entrouDesde(e, 5000), [], 'nada novo desde a última visita');
  let d = e;
  for (const r of rows) { d = desfazer(d, r.of); assert.ok(d, r.desc); }
  assert.deepEqual(d.entries, e0.entries, 'o lançamento do dono fica, sem a ligação; os outros saem');
  assert.deepEqual(d.fixed, e0.fixed); assert.deepEqual(d.plan, e0.plan); assert.deepEqual(d.of.visto, {});
  assert.deepEqual(d.of.fila.map((f) => [f.m, f.fx]), rows.map(() => ['desfeito', 1]));
  assert.deepEqual(reexaminar(d, { today: HOJE }).estado.of.fila.length, 5, 'o desfeito não entra de novo sozinho');
  assert.equal(roda(d, rows).resumo.ignorados, 5);
  assert.equal(desfazer(e, uuid(424242)), null);
  // Desfazer o estorno traz a compra de volta.
  const comprado = roda(base(), [L('2027-01-13', 239.9, 'PADARIA EXEMPLO', { ref: CARTAO })]).estado, est = L('2027-01-17', 239.9, 'ESTORNO PADARIA', { dir: 'in', ref: CARTAO, op: 'ESTORNO' });
  const volta = desfazer(roda(comprado, [est]).estado, est.of);
  assert.deepEqual(volta.entries.map((x) => [x.d, x.v, x.g]), [['2027-01-13', 239.9, 'mercado']]);
});

test('OF só observar: nada entra sozinho até o dono aprovar; aprovado, o lote entra e a automação liga', () => {
  const e0 = base(); e0.of.obs = true;
  const rows = [L('2027-01-10', 84.9, 'MERCADO EXEMPLO'), L('2027-01-05', 1200, 'ALUGUEL IMOBILIARIA'), L('2027-01-11', 30, 'LOJA SEM REGRA')];
  const o = roda(e0, rows);
  assert.equal(o.estado.entries.length, 0); assert.deepEqual(o.estado.fixed, e0.fixed);
  assert.deepEqual(o.estado.of.fila.map((f) => [f.m, f.a]), [['auto', 'entra'], ['auto', 'fixa'], ['grupo', undefined]]);
  assert.deepEqual(placar(o.estado.of, '2027-01'), { sozinho: 0, perguntou: 0 });
  assert.equal(conferirDoc('of', o.estado.of).fora.length, 0);
  const a = aprovar(o.estado, { today: HOJE, agora: 9 });
  assert.equal(a.estado.of.obs, false); assert.equal(a.estado.entries.length, 1); assert.equal(a.estado.fixed[0].paid['2027-01'], '2027-01-05');
  assert.deepEqual(a.estado.of.fila.map((f) => f.m), ['grupo']); assert.deepEqual(placar(a.estado.of, '2027-01'), { sozinho: 2, perguntou: 1 });
});

test('OF pergunta: a sugestão é recalculada com o que o app sabe agora; item que não existe devolve null', () => {
  const e = roda(base({ entries: [{ id: 'm1', d: '2027-01-14', v: 50, g: 'comida', n: 'Almoço', t: 'out' }] }), [L('2027-01-16', 50, 'POSTO NOVO', { id: uuid(800) })]).estado;
  assert.deepEqual(pergunta(e, uuid(800), { today: HOJE }).sug, { entries: ['m1'] });
  assert.equal(pergunta(e, uuid(801)), null); assert.equal(responder(e, uuid(801), { tipo: 'outro' }), null); assert.equal(responder(e, uuid(800), null), null);
  assert.equal(responder(e, uuid(800), { tipo: 'inventado' }), null); assert.equal(responder(e, uuid(800), { tipo: 'mesmo', entry: 'nao-existe' }), null);
});

test('OF arrumar: anotação de "não é gasto" com mais de 400 dias sai; o resto fica', () => {
  const of = { ...base().of, visto: { [uuid(1)]: { d: '2025-12-01', v: 1, k: 'tr' }, [uuid(2)]: { d: '2026-12-20', v: 1, k: 'tr' }, [uuid(3)]: 'lixo' } };
  assert.deepEqual(Object.keys(arrumar(of, HOJE).visto), [uuid(2)]);
});
