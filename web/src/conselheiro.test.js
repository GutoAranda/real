// Avisos do Real (DESIGN.md, seção 16): o que dispara, o que quase dispara e o silêncio. Dados fictícios.
// Dezembro de 2026 e janeiro de 2027 têm 31 dias: com renda de 3.100 cada semana vale 700. A que fecha é a de 4 a 10/01; hoje é segunda, 11/01.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays, closeWeek, reopenWeek, weekView, monthPace, stampDoc, sameDoc } from './logic.js';
import { conferirDoc, exportarTudo, restaurar } from './backup.js';
import { mesclar as mescla } from './of-tela.js';
import { inteiro } from './fila.js';
import { custo } from './calmo-telas.js';
import { AVISOS, avisoAoFechar, avisoDaSemana, avisosEmAjustes, mostrouAviso, entendiAviso, desligaAviso, voltaAviso, religaAviso } from './conselheiro.js';

const W = '2027-01-04', H = '2027-01-11', ANTES = [1, 2, 3, 4].map((i) => addDays(W, -7 * i)), nb = (s) => s.replace(/R\$ /g, 'R$\u00a0');
const e = (d, v, g = 'casa', x = {}) => ({ id: `e${d}${g}${v}`.replace(/\W/g, ''), d, v, g, t: 'out', n: '', ...x });
/** gastos: o que saiu na semana que fecha e nas 4 anteriores, da mais nova para a mais antiga. */
const base = (gastos = [], m = {}) => ({ cfg: { income: [{ id: 'i', name: 'Renda', v: 3100, day: 5 }], ws: 1, groups: [{ id: 'comida', name: 'Comer fora' }, { id: 'casa', name: 'Casa' }], closes: Object.fromEntries(ANTES.map((k) => [k, { to: 'zero', v: 0, at: addDays(k, 7) }])), ...m.cfg },
  fixed: m.fixed || [], goals: m.goals || [], plan: m.plan || [], entries: [...gastos.flatMap((v, i) => (v ? [e(addDays(W, -7 * i), v)] : [])), ...(m.entries || [])] });
const fecha = (c, o = {}, k = W) => avisoAoFechar(c, k, { today: H, ...o }), dura = (c, o = {}) => avisoDaSemana(c, { today: H, ...o });
const com = (c, avisos) => ({ ...c, cfg: { ...c.cfg, avisos } });
const META = { id: 'm1', name: 'Viagem', target: 2000, saved: 250, pm: 0 };
const conta = (id, name, v, day, x = {}) => ({ id, kind: 'conta', name, v, day, first: '2026-01', off: false, paid: {}, ...x });

test('semanas apertadas: 3 ou 4 das últimas 4 disparam; 2, ou valor exato, não; a quinta não conta', () => {
  assert.equal(fecha(base([800, 800, 0, 700.01, 0])).texto, 'Três das últimas quatro semanas passaram do valor. Quer rever as contas e as metas do mês?');
  assert.equal(fecha(base([800, 800, 800, 800, 0])).texto, 'As últimas quatro semanas passaram do valor. Quer rever as contas e as metas do mês?');
  const so = (c, o) => fecha(com(c, [{ id: 'x-grupo', off: 1 }]), o); // sem o aviso de grupo, que também valeria aqui
  assert.ok(so(base([800, 800, 0, 700.01, 0]))); assert.equal(so(base([800, 800, 0, 700, 0])), null, '700 de 700 não passou');
  assert.equal(so(base([700, 800, 800, 0, 800])), null, 'a terceira que passou é a quinta semana');
});

const comida = (v, ...eram) => base([], { entries: [e(W, v, 'comida'), ...eram.flatMap((x, i) => (x ? [e(ANTES[i], x, 'comida')] : []))] });
test('gasto acima do costume: precisa de 30% E de R$ 40; mostra só o de maior diferença', () => {
  const a = fecha(comida(210, 140, 140, 140, 140)); assert.equal(a.tipo, 'grupo'); assert.equal(a.texto, nb('Comer fora: R$ 210 na semana passada. Nas quatro anteriores, a média foi R$ 140.'));
  assert.equal(fecha(comida(182, 140, 140, 140, 140)).dados.v, 182, '30% exatos'); assert.equal(fecha(comida(181.99, 140, 140, 140, 140)), null);
  assert.ok(fecha(comida(140, 100, 100, 100, 100)), 'R$ 40 exatos'); assert.equal(fecha(comida(139.99, 100, 100, 100, 100)), null);
  assert.equal(fecha(comida(249, 200, 200, 200, 200)), null, 'R$ 49 acima, mas só 24,5%');
  assert.equal(fecha(comida(40.5)).texto, nb('Comer fora: R$ 41 na semana passada. Nas quatro anteriores, não houve gasto nesse grupo.'));
  assert.match(fecha(comida(60, 1)).texto, /a média foi menos de R\$\u00a01\.$/);
  const dois = comida(210, 140, 140, 140, 140); dois.entries.push(e(W, 90, 'casa'), e(W, 500, 'casa', { t: 'in', id: 'extra' })); assert.equal(fecha(dois).dados.grupo, 'casa', '90 acima ganha de 70; entrada extra não é gasto');
  const sumido = comida(210); sumido.cfg.groups = []; assert.match(fecha(sumido).texto, /^Outros: /);
});
test('gasto acima do costume numa semana mais antiga: diz o período; e "últimas quatro" não é dito dela', () => {
  const o = { today: '2027-01-20', periodo: () => '4 a 10 jan' };
  assert.match(fecha(comida(210, 140, 140, 140, 140), o).texto, /^Comer fora: R\$\u00a0210 na semana de 4 a 10 jan\. /);
  assert.equal(fecha(com(base([800, 800, 800, 800, 0]), [{ id: 'x-grupo', off: 1 }]), o), null);
});

test('sobra seguida: 3 com sobra e meta aberta; 2, menos de R$ 1 ou meta cheia não', () => {
  const m = { goals: [{ ...META, id: 'm0', name: 'Cheia', saved: 2000 }, META] }, s = (...g) => base([612.5, ...g], m);
  const a = fecha(s(600, 600, 700, 700)); assert.equal(a.texto, nb('Terceira semana seguida com sobra. Se guardar estes R$ 87 na meta Viagem, faltam R$ 1.663.'));
  assert.equal(a.dados.v, weekView(s(600, 600, 700, 700), W, H).big);
  assert.equal(fecha(s(600, 700, 600, 600)), null); assert.equal(fecha(s(600, 699.5, 600, 600)), null, 'sobrou menos de R$ 1');
  assert.equal(fecha(base([612.5, 600, 600, 700, 700])), null, 'sem meta'); assert.equal(fecha(base([612.5, 600, 600, 700, 700], { goals: [{ ...META, x: 1 }] })), null, 'meta apagada');
  assert.match(fecha(s(600, 600, 600, 700)).texto, /^Já são 4 semanas seguidas com sobra\./);
  const longa = s(600, 600, 600, 600); for (let i = 5; i < 9; i++) longa.cfg.closes[addDays(W, -7 * i)] = { to: 'zero', v: i < 7 ? 5 : 0, at: W }; assert.equal(fecha(longa).dados.n, 7);
  assert.match(fecha(base([612.5, 600, 600, 700, 700], { goals: [{ ...META, target: 330 }] })).texto, /na meta Viagem, ela fica completa\.$/);
  assert.match(fecha(base([612.5, 600, 600, 700, 700], { goals: [{ ...META, target: 338.5 }] })).texto, /falta R\$\u00a01\.$/);
});
test('ao fechar: prioridade, no máximo um, e o desligado dá a vez ao seguinte', () => {
  const c = base([800, 800, 800, 0, 0], { entries: [e(W, 300, 'comida')] }); assert.equal(fecha(c).tipo, 'aperto');
  assert.equal(fecha(com(c, [{ id: 'x-aperto', off: 1 }])).tipo, 'grupo');
});
test('ao fechar, silêncio: menos de 4 semanas fechadas, resposta faltando, banco atrasado, já fechada, reaberta ou ainda não acabou', () => {
  const c = base([800, 800, 800, 800, 0]); assert.ok(fecha(c));
  for (const k of ANTES) { const x = structuredClone(c); delete x.cfg.closes[k]; assert.equal(fecha(x), null, k); }
  assert.equal(fecha(c, { esperam: 1 }), null);
  const b = { ini: '2026-11-01', ate: '2027-01-10' }; assert.ok(fecha(c, b)); assert.equal(fecha(c, { ...b, ate: '2027-01-09' }), null, 'falta o domingo'); assert.equal(fecha(c, { ...b, ate: null }), null); assert.equal(fecha(c, { ...b, ruim: true }), null);
  assert.equal(fecha(c, { today: '2027-01-10' }), null);
  const r = closeWeek(c, W, { to: 'zero', today: H }), f = { ...c, cfg: { ...c.cfg, closes: r.closes } }; assert.equal(fecha(f), null);
  assert.equal(fecha({ ...f, cfg: { ...f.cfg, closes: reopenWeek(f, W).closes } }), null, 'fechar conta como visto');
  assert.equal(fecha(base([100, 100, 700, 100, 100])), null, 'sem motivo, nada');
});

test('contas do mês: o que resta do mês, igual ao da tela Mês, e a próxima conta', () => {
  const G = conta('g', 'Geladeira', 150, 12), L = conta('l', 'Luz', 50, 20), c = (gasto, ...f) => base([], { fixed: f, entries: [e(W, gasto)] });
  const a = c(3020, G, L), r = dura(a); assert.equal(r.tipo, 'contas'); assert.equal(r.texto, nb('Faltam R$ 120 para fechar as contas do mês. A próxima é Geladeira, R$ 150, amanhã.'));
  assert.equal(r.dados.falta, custo(-monthPace(a, '2027-01', H).left));
  assert.equal(dura(c(2900, G, L)), null, 'resta zero'); assert.match(dura(c(2900.01, G, L)).texto, /^Falta R\$\u00a01 para/);
  assert.equal(dura(c(3020, { ...G, paid: { '2027-01': '2027-01-10' } }, { ...L, paid: { '2027-01': '2027-01-10' } })), null, 'tudo pago');
  const fim = (day, today = H) => dura(c(3020, conta('g', 'Geladeira', 150, day), { ...L, paid: { '2027-01': '2027-01-05' } }), { today }).texto.split('mês. ')[1];
  assert.equal(fim(11), nb('Falta pagar Geladeira, R$ 150, hoje.')); assert.equal(fim(14), nb('Falta pagar Geladeira, R$ 150, na quinta.')); assert.equal(fim(17), nb('Falta pagar Geladeira, R$ 150, no domingo.'));
  assert.equal(fim(18), nb('Falta pagar Geladeira, R$ 150, no dia 18.')); assert.equal(fim(10), nb('Falta pagar Geladeira, R$ 150, que venceu ontem.')); assert.equal(fim(5), nb('Falta pagar Geladeira, R$ 150, que venceu no dia 5.'));
});

test('semana indo rápido: 80% até o terceiro dia; os números são os do cartão de cima', () => {
  const c = (v, m = {}) => base([], { ...m, entries: [e(H, v)] }), a = c(560), r = dura(a), v = weekView(a, H, H);
  assert.equal(r.texto, nb('Já foram R$ 560 dos R$ 700 da semana. Restam R$ 140 até domingo, uns R$ 20 por dia.')); assert.deepEqual([r.dados.restam, r.dados.porDia], [v.big, v.tip]);
  assert.equal(dura(c(559.99)), null); assert.ok(dura(a, { today: '2027-01-13' })); assert.equal(dura(a, { today: '2027-01-14' }), null, 'quarto dia');
  assert.equal(dura(c(700)), null, 'não sobra nada'); assert.equal(dura(c(699.5)), null, 'menos de R$ 1'); assert.equal(dura(c(800)), null, 'passou');
  const p = dura(c(560.4, { plan: [{ id: 'p', d: '2027-01-15', v: 100.2, name: 'Cinema', src: 'livre' }] })); assert.equal(p.texto, nb('Já foram R$ 560 dos R$ 700 da semana, e R$ 101 estão separados para planos. Restam R$ 39 até domingo, uns R$ 5 por dia.'));
  assert.equal(p.dados.foram + p.dados.separado + p.dados.restam, p.dados.total);
  assert.equal(dura(c(698.5)).texto, nb('Já foram R$ 699 dos R$ 700 da semana. Resta R$ 1 até domingo.'));
  assert.ok(dura({ ...a, cfg: { ...a.cfg, closes: {} } }), 'não é comparação: vale sem semana fechada');
});
test('durante a semana: prioridade e silêncio; com pedido à vista espera sem gastar o limite', () => {
  const a = base([], { fixed: [conta('g', 'Geladeira', 150, 12)], entries: [e(H, 560), e(W, 2500)] }); assert.equal(dura(a).tipo, 'contas');
  assert.equal(dura(com(a, [{ id: 'x-contas', off: 1 }])).tipo, 'rapida');
  assert.equal(dura(a, { pedido: true }), null); assert.ok(dura(a, { pedido: false })); assert.equal(dura(a, { esperam: 2 }), null);
  const b = { ini: '2027-01-01', ate: '2027-01-09' }; assert.ok(dura(a, b)); assert.equal(dura(a, { ...b, ate: '2027-01-08' }), null); assert.equal(dura(a, { ...b, ruim: true }), null);
  assert.equal(dura(base()), null);
});

const RUIM = () => base([], { fixed: [conta('g', 'Geladeira', 150, 12)], entries: [e(H, 560), e(W, 2500)] });
test('limite da semana: mostrado não troca por outro; visto ou desligado não abre outro; na semana seguinte volta', () => {
  let c = RUIM(); const a = dura(c); c = com(c, mostrouAviso(c.cfg, a)); assert.equal(mostrouAviso(c.cfg, a), null, 'desenhar de novo não grava'); assert.equal(dura(c).tipo, 'contas');
  const pago = { ...c, fixed: [], entries: [e(H, 560)] }; assert.equal(dura(pago), null, 'o motivo acabou: some, e o outro não entra no lugar'); assert.equal(dura(com(pago, [])).tipo, 'rapida');
  assert.equal(dura(com(c, entendiAviso(c.cfg, a))), null);
  const off = com(c, desligaAviso(c.cfg, a)); assert.equal(dura(off), null); assert.ok(sameDoc(dura(com(off, voltaAviso(off.cfg, a))), a), 'Desfazer');
  assert.equal(dura(com(off, religaAviso(off.cfg, 'contas'))), null, 'religado em Ajustes: só na próxima semana'); assert.equal(religaAviso(c.cfg, 'contas'), null);
  const prox = (x) => dura({ ...x, entries: [...x.entries, e('2027-01-18', 560)] }, { today: '2027-01-18' });
  assert.equal(prox(com(c, entendiAviso(c.cfg, a))).tipo, 'contas'); assert.equal(prox(off).tipo, 'rapida');
  const dom = com(c, entendiAviso(c.cfg, a)); dom.cfg.ws = 0; assert.equal(dura(dom), null, 'trocar o dia em que a semana começa não abre outro');
});
test('a lista de marcas não cresce, não guarda texto nem valor, e as semanas vizinhas não se confundem', () => {
  let cfg = { avisos: [] };
  for (let i = 0; i < 120; i++) for (const [lugar, tipo] of [['s', 'rapida'], ['f', 'grupo']]) { const a = { lugar, tipo, k: addDays(W, 7 * i), texto: 'Comer fora', dados: { v: 210 } }; cfg = { avisos: entendiAviso(cfg, a) }; }
  assert.equal(cfg.avisos.length, 32); for (const a of AVISOS) cfg = { avisos: desligaAviso(cfg, { ...a, k: W }) || cfg.avisos }; assert.equal(cfg.avisos.length, 37);
  assert.doesNotMatch(JSON.stringify(cfg), /Comer|210|texto|dados/); assert.deepEqual(conferirDoc('cfg', cfg).fora, []);
});

test('dois aparelhos: visto, desligado e religado valem nos dois, em qualquer ordem; quem só mostrou não apaga o visto', () => {
  const c = RUIM(), zero = stampDoc(undefined, { ...c.cfg, avisos: [] }, 1000), grava = (d, l, t) => stampDoc(d, { ...d, avisos: l }, t), em = (cfg) => dura({ ...c, cfg });
  const junta = (a, b) => { const x = mescla('cfg', a, b); assert.ok(sameDoc(x, mescla('cfg', b, a))); return x; };
  const a = em(zero), outro = { ...a, tipo: 'rapida' };
  const A = grava(zero, entendiAviso(zero, a), 2000), B = grava(zero, mostrouAviso(zero, outro), 9000); assert.ok(em(B)); assert.equal(em(junta(A, B)), null, 'o que mostrou depois não reabre');
  const mA = grava(zero, mostrouAviso(zero, a), 2000), m = junta(mA, B); assert.equal(em(m).tipo, 'rapida', 'cada um mostrou um, sem rede: os dois ficam com o mesmo');
  const D = grava(mA, desligaAviso(mA, a), 3000), semc = { ...stampDoc(zero, { ...zero, semc: 1 }, 9500) }; assert.equal(em(junta(D, semc)), null); assert.equal(avisosEmAjustes(junta(D, semc), H).apoio, '1 desligado');
  const E = grava(zero, desligaAviso(zero, { ...outro }), 4000), DE = junta(D, E); assert.equal(avisosEmAjustes(DE, H).apoio, '2 desligados', 'um em cada aparelho');
  const R = grava(D, religaAviso(D, 'contas'), 5000), velho = stampDoc(D, { ...D, semc: 1 }, 9900); assert.equal(avisosEmAjustes(junta(R, velho), H).apoio, 'todos ligados', 'o atrasado não desliga de novo');
  const V = grava(D, voltaAviso(D, a), 5000), ent = grava(D, entendiAviso(D, a), 6000); assert.ok(em(V)); assert.equal(em(junta(V, ent)), null);
});

test('Ajustes: nome, apoio, ligado e se ainda faltam semanas', () => {
  const c = base(), x = avisosEmAjustes(c.cfg, H); assert.deepEqual([x.apoio, x.faltam], ['todos ligados', false]); assert.deepEqual(x.avisos.map((a) => a.nome), ['Semanas apertadas', 'Gasto acima do costume', 'Sobra seguida', 'Contas do mês', 'Semana indo rápido']);
  assert.equal(avisosEmAjustes({ ...c.cfg, closes: {} }, H).faltam, true); assert.equal(avisosEmAjustes(null, H).faltam, true);
  assert.equal(avisosEmAjustes({ ...c.cfg, avisos: AVISOS.map((a) => ({ id: `x-${a.tipo}`, off: 1 })) }, H).apoio, 'todos desligados');
});
test('entrada hostil: marca fora do formato sai, o resto fica; a cópia de segurança leva as marcas', () => {
  const boas = [{ id: 'x-aperto', off: 1 }, { id: 's3', k: W, t: 'rapida', u: 5 }, { id: 'f3v', k: W, v: 1 }];
  const mas = [{ id: 'x-humor', off: 1 }, { id: 'x-grupo', off: '1' }, { id: 's9', k: W, t: 'rapida' }, { id: 's1', k: '2027-02-31', t: 'rapida' }, { id: 's1', k: W, t: 'grupo' }, { id: 'f1', k: W, t: '<img src=x>' }, { id: 'f1v', k: W, v: 3 }, { id: 'f2', k: W, t: 'grupo', texto: 'Comer fora' }, { id: 7, off: 1 }, null, 'x', []];
  const r = conferirDoc('cfg', { avisos: [...boas, ...mas] }); assert.equal(r.erro, ''); assert.deepEqual(r.doc.avisos, boas); assert.equal(r.fora.length, mas.length);
  for (const v of ['x', 3, {}]) { const q = conferirDoc('cfg', { ws: 1, avisos: v }); assert.equal(q.fora.length, 1); assert.ok(!('avisos' in q.doc)); assert.equal(dura(com(RUIM(), v)).tipo, 'contas', 'e a conta não quebra'); }
  const cfg = { ...base().cfg, avisos: boas }, t = exportarTudo({ cfg }), volta = restaurar(typeof t === 'string' ? t : t.texto); assert.equal(volta.ok, true); assert.deepEqual(volta.docs.cfg.avisos, boas);
  assert.equal(avisoAoFechar(base(), 'x', { today: H }), null); assert.equal(avisoDaSemana(base(), { today: '' }), null);
});
test('não lê humor, alimentação nem os vizinhos, e não usa a rede', () => {
  const s = readFileSync(new URL('./conselheiro.js', import.meta.url), 'utf8'), de = [...s.matchAll(/from '(.+?)'/g)].map((m) => m[1]);
  assert.deepEqual(de, ['./logic.js', './fila.js', './calmo-telas.js']); assert.doesNotMatch(s, /fetch\(|supabase|localStorage|import\(/);
});
