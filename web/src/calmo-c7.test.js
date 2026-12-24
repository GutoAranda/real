// C7-B1: conta (ou plano) criada, editada ou apagada DEPOIS que o gasto dela já espera em "Esperam você" não conta duas vezes nem some.
// Na tela: scripts/conferir-conta-depois-do-banco.cjs. Dados fictícios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weekInfo, weekView, weekFix, closeWeek, setFixed, removeFixed } from './logic.js';
import { aplicar, decidir, casarFila, filaNaSemana, filaNoMes, pergunta, responder, receber, conferirResposta, buscarPaginas, respostaAtrasada, mudarDia } from './of.js';
import { apagarDoBanco, respostaDemo } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', ID = '00000000-0000-4000-8000-000000000001';
const item = (x = {}) => ({ id: ID, d: '2027-01-12', v: 240, t: 'out', n: 'LUZ EXEMPLO', m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok', ...x });
const base = (fila = [item()], x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3100, day: 5 }], ws: 1, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [],
  of: { ini: '2027-01-01', cur: {}, fila, visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
const luz = (x = {}) => ({ id: 'luz', kind: 'conta', name: 'Luz', v: 240, day: 12, first: '2027-01', off: false, paid: {}, ...x });
const poe = (e, f) => casarFila({ ...e, fixed: setFixed(e, f, H) }, { today: H });
/** O que a Semana mostra: o que sobra, com o gasto do banco sem resposta já descontado. */
const sobra = (e) => Math.round(weekInfo({ ...e, conferir: (a, b) => filaNaSemana(e.of, a, b, e.plan, e.fixed) }, H, H).sobra * 100) / 100;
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
  const longe = poe(base(), luz({ name: 'Academia', v: 180 })); assert.equal(sobra(longe), 400, 'conta sem relação com o gasto (outro nome e outro valor): são dois gastos');
  // RAFA-11: outro nome, com o valor e o dia da conta, também pergunta e pesa uma vez.
  const outra = poe(base(), luz({ name: 'Academia' })); assert.deepEqual(duv(outra), ['fixa_qual', undefined, undefined]); assert.equal(sobra(outra), 620);
  assert.equal(sobra(poe(outra, luz())), 620, 'o nome virou Luz');
  const menor = poe(base(), luz({ v: 180 })); assert.deepEqual(duv(menor), ['fixa_valor', 'luz', undefined]); assert.equal(sobra(menor), 580, '700 - 180/3 - os 60 que passam');
  const certa = poe(menor, luz()); assert.deepEqual(duv(certa), ['fixa_qual', undefined, undefined]); assert.equal(sobra(certa), 620);
  assert.equal(sobra(poe(certa, luz({ name: 'Academia', v: 180 }))), 400); assert.equal(sobra(poe(certa, luz({ off: true }))), 460, 'pausada: só o gasto pesa');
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

test('C7-B1: plano com grupo ensinado, criado e apagado depois do gasto: pesa só o gasto, e o plano não é separado', () => {
  const e = base([item({ n: 'CINEMA EXEMPLO', v: 60 })]); e.cfg.rules = { 'cinema exemplo': 'lazer' }; const p = { id: 'p', src: 'livre', name: 'Cinema', d: '2027-01-14', v: 50, g: 'lazer' };
  assert.equal(sobra(e), 640); const c = casarFila({ ...e, plan: [p] }, { today: H }); assert.deepEqual(duv(c), ['plano_valor', undefined, 'p']); assert.equal(sobra(c), 640, 'só os 60 do banco');
  const s = casarFila({ ...c, plan: [] }, { today: H }); assert.deepEqual([duv(s), sobra(s)], [['grupo', undefined, undefined], 640]);
});

test('C7-B1: na tela, gravar conta ou plano, e receber de outro aparelho, sempre revê a fila', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /function save\(\.\.\.ids\) \{[^}]*ids\.includes\('fixed'\) \|\| ids\.includes\('plan'\)\) ofRever\(\)/);
  assert.match(app, /if \(redraw\) ofRever\(\)/); assert.equal((app.match(/tidyCfg\(\); ofRever\(\);/g) || []).length, 4, 'ao abrir do aparelho, ao entrar na conta, ao voltar para o app e quando chega novidade com ele aberto');
});

// C7-01 (decisão da Claudia; contas refeitas à mão pelo Kaká em entregas/calmo/ORDENS-FECHO.md): quando o app sugere que o gasto do banco é um
// plano, pesa só o gasto do banco até o dono responder. Renda de 3.720 em janeiro: 3.720 / 31 x 7 = 840 por semana. Plano Dentista de 180.
const DENT = { id: 'd', src: 'livre', name: 'Dentista', d: '2027-01-14', v: 180, g: 'saude' }, ID2 = ID.replace(/1$/, '2');
const cen = (gastos, { plan = [DENT], ensinado = false, n = 'DENTISTA EXEMPLO', renda = 3720 } = {}) => {
  const e = base(gastos.map((v, i) => item({ id: i ? ID2 : ID, v, n })), { plan }); e.cfg.income[0].v = renda; if (ensinado) e.cfg.rules = { [n.toLowerCase()]: 'saude' };
  return casarFila(e, { today: H });
};
const ctxDe = (e) => ({ ...e, conferir: (a, b) => filaNaSemana(e.of, a, b, e.plan, e.fixed) }), R = { today: H, agora: 1 };
const CASOS = [ // [caso, gastos, opções, sobra esperada, separado, do banco]
  ['A igual ao plano', [180], {}, 660, 0, 180], ['B um pouco mais', [187], {}, 653, 0, 187], ['C um pouco menos', [173], {}, 667, 0, 173],
  ['D sem sugestão', [200], {}, 460, 180, 200], ['E dois gastos e um plano só', [180, 180], {}, 480, 0, 360],
  ['F dois planos, sem sugestão', [180], { plan: [DENT, { ...DENT, id: 'd2', v: 178 }] }, 482, 178, 180], // BIA-4: um gasto só tira da conta um plano só; o outro segue separado
  ['G grupo ensinado, 173', [173], { ensinado: true }, 667, 0, 173], ['H grupo ensinado, 100', [100], { ensinado: true }, 740, 0, 100],
  ['I outro nome, só pelo valor', [180], { n: 'PADARIA EXEMPLO' }, 660, 0, 180],
];
test('C7-01: os casos A a I do Kaká, e "Ver a conta da semana" soma em todos', () => {
  for (const [nome, gastos, o, certo, separado, banco] of CASOS) {
    const e = cen(gastos, o), D = weekView(ctxDe(e), H, H).detail; assert.equal(sobra(e), certo, nome);
    assert.deepEqual([D.total, D.spent, D.reserved, D.conferir, D.free], [840, 0, separado, banco, certo], nome); assert.equal(D.total - D.spent - D.reserved - D.conferir, D.free, nome);
    assert.equal(filaNoMes(e.of, '2027-01'), gastos.reduce((a, b) => a + b), `${nome}: o Mês conta o gasto inteiro`); assert.equal(conferirDoc('of', e.of).fora.length, 0, nome);
  }
});
test('C7-01: os números da Claudia: 700 - 240 = 460 e 700 - 250 = 450', () => {
  const p = [{ ...DENT, v: 240 }]; assert.equal(sobra(cen([240], { plan: p, renda: 3100 })), 460); assert.equal(sobra(cen([250], { plan: p, renda: 3100 })), 450);
});
test('C7-01: responder "É o plano" não muda o número; outra coisa conta os dois; "Não é gasto" deixa só o plano', () => {
  for (const [v, ensinado] of [[180], [187], [173], [173, true], [100, true]]) {
    const e = cen([v], { ensinado }), r = (x) => sobra(responder(e, ID, x, R).estado);
    assert.equal(r({ tipo: 'plano', plan: 'd', g: 'saude' }), sobra(e), `${v}: é o plano`); assert.equal(r({ tipo: 'grupo', g: 'casa' }), Math.round((840 - 180 - v) * 100) / 100, `${v}: outro gasto`); assert.equal(r({ tipo: 'nao', k: 'ig' }), 660, `${v}: não é gasto`);
  }
  // Dois gastos: um é o plano, o outro segue pesando.
  const d = cen([180, 180]), um = responder(d, ID, { tipo: 'plano', plan: 'd', g: 'saude' }, { ...R, semReexame: true }).estado; assert.equal(sobra(um), 480);
});
test('C7-01: plano criado, mudado, movido, descartado ou apagado depois do gasto: a sugestão guardada acompanha', () => {
  const sem = cen([180], { plan: [] }); assert.deepEqual([sobra(sem), duv(sem)[2]], [660, undefined]);
  const com = (e, plan) => casarFila({ ...e, plan }, { today: H }), c = com(sem, [DENT]); assert.deepEqual([sobra(c), duv(c)], [660, ['grupo', undefined, 'd']]); assert.equal(casarFila(c, { today: H }), c, 'rever de novo não muda nada');
  assert.equal(sobra(com(c, [{ ...DENT, v: 400 }])), 260, 'mudou para 400: já não é o mesmo, contam os dois');
  assert.equal(sobra(com(c, [{ ...DENT, d: '2027-01-20' }])), 660, 'foi para a semana seguinte'); assert.equal(weekInfo(ctxDe(com(c, [{ ...DENT, d: '2027-01-20' }])), '2027-01-20', H).reserved, 180);
  assert.equal(sobra(com(c, [{ ...DENT, skip: true }])), 660); assert.deepEqual([sobra(com(c, [])), duv(com(c, []))[2]], [660, undefined]);
  assert.equal(filaNaSemana(c.of, '2027-01-11', '2027-01-17', []).planos, undefined, 'plano que não existe não solta nada, mesmo antes de rever');
  const outro = mudarDia(c, ID, '2027-01-08', { today: H }); assert.equal(sobra(outro), 660, 'o gasto foi para a semana anterior: aqui fica só o plano'); assert.equal(duv(outro)[2], undefined);
});
test('C7-01: vale igual na semana passada, no fechamento, no que passa adiante e em "Como ajeitar"', () => {
  const e = cen([180]), c = ctxDe(e), T2 = '2027-01-19'; assert.equal(weekView(c, H, T2).free, 660);
  const r = closeWeek(c, H, { to: 'next', today: T2 }); assert.equal(r.v, 660); assert.equal(weekInfo({ ...c, cfg: { ...c.cfg, closes: r.closes } }, T2, T2).carry, 660);
  const muito = { ...c, entries: [{ id: 'x', d: '2027-01-11', v: 700, g: 'casa', t: 'out' }] }; assert.equal(weekFix(muito, H, H).over, 40, '840 - 700 - 180, e não 220');
  const w = weekInfo(c, H, H); assert.deepEqual([w.held.length, w.noBanco.map((p) => p.id)], [0, ['d']], 'o plano não some: volta em noBanco, para as listas');
});

// L3: a resposta que chega depois de "Apagar o que veio do banco" não grava nada. Roda a busca de verdade (buscarPaginas), com o banco fictício.
const buscaCom = async (durante) => {
  let e = { ...base([]), entries: [{ id: 'meu', d: '2027-01-12', v: 20, g: 'casa', t: 'out' }] }, gravou = 0, viu = 0, n = 0; e.of = { ...e.of, ini: '2026-12-20' };
  const o = { estado: () => e, adota: (x) => { gravou++; e = x; }, viu: () => { viu++; }, today: () => H, agora: () => 1, chamar: async (ped) => { const j = respostaDemo(H, ped, { ws: 1 }); await null; e = durante(e, n++) || e; return { j }; } };
  const r = await buscarPaginas(o); return { r, e, gravou, viu, o, de: () => e };
};
test('L3: resposta que chega depois de apagar não traz nada de volta', async () => {
  const bom = await buscaCom(() => null); assert.deepEqual([bom.r.fim, bom.r.erro, bom.gravou], ['', null, 1]); assert.ok(bom.r.tot.recebidos > 0 && bom.e.entries.length + bom.e.of.fila.length > 1, 'sem apagar, a mesma resposta entra');
  const x = await buscaCom((e) => apagarDoBanco(e)); assert.deepEqual([x.r.fim, x.gravou, x.viu], ['atrasada', 0, 0]);
  assert.deepEqual(x.e.entries.map((y) => y.id), ['meu']); assert.deepEqual([x.e.of.ini, x.e.of.fila, x.e.of.visto, x.e.of.cur], ['', [], {}, {}]);
  // a função `receber`, sozinha, gravaria: é a busca que barra
  const e0 = apagarDoBanco(bom.e), conf = conferirResposta(respostaDemo(H, { inicio: '2026-12-20', desde: {}, rever: [] }, { ws: 1 }), { today: H }); assert.ok(receber(e0, conf, R).estado.of.fila.length > e0.of.fila.length);
});
test('L3: começo da busca mudado, ou banco apagado e religado com a mesma data, também descarta; depois a busca volta a funcionar', async () => {
  const x = await buscaCom((e, n) => (n ? null : { ...e, of: { ...e.of, ini: '2027-01-10' } })); assert.deepEqual([x.r.fim, x.gravou], ['atrasada', 0]);
  const r2 = await buscarPaginas(x.o); assert.equal(r2.fim, ''); assert.equal(x.de().of.bus, 1, 'a busca seguinte grava');
  const ped = { inicio: '2027-01-01', desde: { aaaaaaaaaaa1: '2027-01-05T00:00:00.000Z' }, cont: { bbbbbbbbbbb1: 'x' } }, of = { ini: '2027-01-01', cur: ped.desde, cont: ped.cont };
  assert.equal(respostaAtrasada(of, ped), false); assert.equal(respostaAtrasada({ ...of, cur: { ...ped.desde, bbbbbbbbbbb1: 'y' }, cont: {} }, ped), false, 'outro aparelho terminou de ler: ainda vale');
  assert.equal(respostaAtrasada({ ini: '2027-01-01', cur: {}, cont: ped.cont }, ped), true, 'apagado e religado: os carimbos sumiram'); assert.equal(respostaAtrasada({ ...of, cont: {} }, ped), true);
  assert.equal(respostaAtrasada({ ...of, ini: '' }, ped), true); assert.equal(respostaAtrasada(undefined, ped), true);
});
test('L3: erro que chega depois de apagar não vira aviso, e troca de conta não toca em nada', async () => {
  let e = base([]); const o = { estado: () => e, adota: () => assert.fail('gravou'), today: () => H, agora: () => 1 };
  assert.deepEqual((({ fim, erro }) => [fim, erro])(await buscarPaginas({ ...o, chamar: async () => { e = apagarDoBanco(e); return { erro: { erro: 'pluggy_fora' } }; } })), ['atrasada', null]);
  e = base([]); assert.equal((await buscarPaginas({ ...o, valeAinda: () => false, chamar: async () => ({ j: {} }) })).fim, 'conta'); assert.equal((await buscarPaginas({ ...o, chamar: async () => ({ erro: { erro: 'x' } }) })).erro.erro, 'x');
});
test('L3: na tela, a busca atrasada solta a trava, e não há outro caminho para gravar a resposta', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(fim === 'atrasada'\) \{ OF\.busy = false;/); assert.doesNotMatch(app, /\breceber\(/);
});

// F6-B1 e F6-B2: grupo ensinado e plano de OUTRO grupo ou sem grupo. O gasto não entra sozinho: vira "É o plano?", e o valor não conta duas vezes.
const semG = (p) => { const { g, ...r } = p; return r; }, OUTRO = { ...DENT, g: 'lazer' };
test('F6-B1: responder um gasto não faz o outro, que parecia o plano, contar duas vezes: 610 antes e depois', () => {
  for (const [nome, plano] of [['outro grupo', OUTRO], ['sem grupo', semG(DENT)], ['mesmo grupo', DENT]]) {
    const e = cen([50, 180], { plan: [plano], n: 'CLINICA EXEMPLO' }); assert.equal(sobra(e), 610, nome);
    const r = responder(e, ID, { tipo: 'grupo', g: 'saude' }, R).estado; assert.equal(sobra(r), 610, `${nome}: depois de responder os 50`);
    if (nome === 'mesmo grupo') { assert.equal(r.of.fila.length, 0); continue; } // aqui fecha o plano sozinho, como sempre
    assert.deepEqual(duv(r), ['plano_valor', undefined, 'd'], nome); assert.deepEqual(pergunta(r, ID2, { today: H }).sug, { plan: 'd', g: 'saude', dif: 0 });
    assert.equal(sobra(responder(r, ID2, { tipo: 'plano', plan: 'd', g: 'saude' }, R).estado), 610, `${nome}: é o plano`);
    assert.equal(sobra(responder(r, ID2, { tipo: 'grupo', g: 'saude' }, R).estado), 430, `${nome}: é outra coisa, por escolha do dono`);
  }
});
test('F6-B2: gasto que chega da busca com o grupo já ensinado e plano sem grupo (custo do Aranda) pergunta em vez de contar os dois', () => {
  const linha = (v) => ({ of: ID, d: '2027-01-12', v, dir: 'out', desc: 'PADARIA EXEMPLO', st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta' });
  const chega = (v, plan) => { const e = base([], { plan }); e.cfg.income[0].v = 3720; e.cfg.rules = { 'padaria exemplo': 'comida' }; return aplicar(e, decidir(e, [linha(v)], { today: H }), R).estado; };
  const tarefa = (v, x = {}) => ({ id: 'ar-103', src: 'aranda', ref: 103, name: 'Pão', d: '2027-01-14', v, ...x });
  const a = chega(8.9, [tarefa(8.9)]); assert.deepEqual([sobra(a), a.entries.length, duv(a)], [831.1, 0, ['plano_valor', undefined, 'ar-103']]);
  assert.equal(sobra(chega(60, [tarefa(60)])), 780); assert.equal(sobra(chega(60, [tarefa(60, { g: 'lazer' })])), 780, 'plano de outro grupo');
  const longe = chega(60, [tarefa(100)]); assert.deepEqual([sobra(longe), longe.entries.length], [680, 1], 'valor diferente: são dois gastos, e o ensinado entra sozinho');
  const fora = chega(60, [tarefa(60, { d: '2027-01-20' })]); assert.deepEqual([sobra(fora), fora.entries.length], [780, 1], 'plano de outra semana não segura o gasto');
  const dois = chega(60, [tarefa(60), tarefa(61, { id: 'ar-104', ref: 104 })]); assert.deepEqual([sobra(dois), dois.of.fila[0].m], [719, 'plano_qual'], 'dois planos servem: os 60 estão num deles');
});
