// Casos da revisão do Open Finance (QA, segurança e design), um bloco por achado, com o id da ordem de correção.
// É o "arquivo de casos" que a revisão pediu (web/src/of-casos.js): roda no `npm test`. Só dados fictícios.
// Os casos de tela (toque, folha, captura) estão em entregas/open-finance/qa/reproduzir.cjs e scripts/conferir-of.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidir, aplicar, responder, filaNaSemana, proximosFicamFora } from './of.js';
import { conferirDoc } from './backup.js';

export const HOJE = '2027-01-20', CONTA = 'aaaaaaaaaaa1', POUPANCA = 'aaaaaaaaaaa2', CARTAO = 'bbbbbbbbbbb1';
export const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let seq = 50000;
/** Uma linha de banco fictícia. */
export const L = (d, v, desc, x = {}) => ({ of: x.id || uuid(seq++), d, v, dir: x.dir || 'out', desc, st: x.st || 'ok', op: x.op || '', parc: x.parc || null, meu: !!x.meu, amb: !!x.amb, ref: x.ref || CONTA, tipo: x.tipo || ((x.ref || CONTA) === CARTAO ? 'cartao' : 'conta') });
export const base = (extra = {}) => ({
  cfg: { income: [{ id: 'i1', name: 'Salário', v: 7000, day: 5 }], rules: { 'mercado exemplo ltda': 'mercado', 'padaria exemplo': 'mercado' }, fixAlias: {}, ws: 1, closes: {} },
  fixed: [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200, day: 5, first: '', paid: {} }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: 22, first: '', paid: {} }],
  goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...extra,
});
export const roda = (e, rows, opts = {}) => aplicar(e, decidir(e, rows, { today: HOJE, ...opts }), { today: HOJE, agora: 5000, ...opts });
const SEM = ['2027-01-18', '2027-01-24'];

/* ---------- OF-C01 (B1): fixa com valor diferente, na fila, não sai inteira do Livre ---------- */

test('OF-C01 (B1): fixa de R$ 240,00 que chega a R$ 296,40 pesa só R$ 56,40 enquanto espera na fila', () => {
  const e = roda(base(), [L('2027-01-20', 296.4, 'CONTA LUZ E INTERNET EXEMPLO', { op: 'BOLETO' })]).estado;
  assert.deepEqual([e.of.fila[0].m, e.of.fila[0].fi], ['fixa_valor', 'f2']);
  assert.equal(conferirDoc('of', e.of).fora.length, 0, 'o item com a fixa anotada passa pelo validador do documento');
  assert.deepEqual(filaNaSemana(e.of, ...SEM, e.plan, e.fixed), { conferir: 56.4, fora: 0, n: 1 }, 'os R$ 240,00 já saíram do mês em Fixas');
  // Invariante: o que pesa antes da resposta é o mesmo que a resposta "É, só neste mês" tira do mês (o valor pago menos a fixa).
  const r = responder(e, e.of.fila[0].id, { tipo: 'fixa', id: 'f2', ym: '2027-01' }, { today: HOJE }).estado;
  assert.equal(r.fixed[1].pv['2027-01'], 296.4); assert.equal(Math.round((r.fixed[1].pv['2027-01'] - r.fixed[1].v) * 100), 5640);
  assert.deepEqual(filaNaSemana(r.of, ...SEM, r.plan, r.fixed), { conferir: 0, fora: 0, n: 0 });
});

test('OF-C01 (B1): bordas: abaixo do valor não pesa; fixa que sumiu pesa inteira; "qual das fixas?" não pesa', () => {
  const menos = roda(base(), [L('2027-01-20', 150, 'CONTA LUZ E INTERNET EXEMPLO')]).estado;
  assert.equal(menos.of.fila[0].m, 'fixa_valor');
  assert.equal(filaNaSemana(menos.of, ...SEM, [], menos.fixed).conferir, 0, 'veio abaixo: nada a descontar além do que Fixas já tirou');
  const e = roda(base(), [L('2027-01-20', 296.4, 'CONTA LUZ E INTERNET EXEMPLO')]).estado;
  assert.equal(filaNaSemana(e.of, ...SEM, [], []).conferir, 296.4, 'fixa apagada: o valor inteiro é gasto que espera resposta');
  assert.equal(filaNaSemana(e.of, ...SEM, [], [{ ...e.fixed[1], off: true }]).conferir, 296.4, 'fixa desligada não tira nada do mês');
  const duas = base(); duas.fixed = [{ id: 'a', kind: 'conta', name: 'Seguro carro', v: 100, day: 20, first: '', paid: {} }, { id: 'b', kind: 'conta', name: 'Seguro casa', v: 100, day: 20, first: '', paid: {} }];
  const q = roda(duas, [L('2027-01-20', 100, 'SEGURO EXEMPLO SA')]).estado;
  assert.equal(q.of.fila[0].m, 'fixa_qual');
  assert.deepEqual(filaNaSemana(q.of, ...SEM, [], q.fixed), { conferir: 0, fora: 0, n: 1 }, 'o valor está dentro do que uma das duas já tirou do mês');
});

/* ---------- OF-C03 (B2): o arquivo do mesmo período, com o banco ligado ---------- */

test('OF-C03 (B2): o arquivo não marca para lançar o que o banco já anotou como não gasto nem o que está na fila; só o gasto novo entra', async () => {
  const { prepare, importPlan } = await import('./extrato.js');
  const { marcarDoBanco, JA_NO_BANCO } = await import('./of.js');
  // O banco trouxe: transferência entre contas (R$ 800,00, as duas pontas), fatura (R$ 1.830,55, com o crédito no cartão) e uma loja sem grupo (R$ 320,00, fila).
  const e = roda(base(), [
    L('2027-01-16', 800, 'PIX ENVIADO MESMA TITULARIDADE', { op: 'PIX' }), L('2027-01-16', 800, 'PIX RECEBIDO MESMA TITULARIDADE', { dir: 'in', op: 'PIX', ref: POUPANCA }),
    L('2027-01-13', 1830.55, 'PAGAMENTO FATURA CARTAO EXEMPLO'), L('2027-01-12', 1830.55, 'PAGAMENTO RECEBIDO', { dir: 'in', ref: CARTAO, op: 'PAGAMENTO_FATURA' }),
    L('2027-01-08', 320, 'SHOW DE BOLA PNEUS', { ref: CARTAO }), L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { ref: CARTAO }),
  ]).estado;
  assert.deepEqual([e.entries.length, e.of.fila.length, Object.keys(e.of.visto).length], [1, 1, 4]);
  const arq = [['2027-01-20', 12, 'CAFE NOVO EXEMPLO'], ['2027-01-19', 8.9, 'PADARIA EXEMPLO'], ['2027-01-16', 800, 'PIX ENVIADO MESMA TITULARIDADE'], ['2027-01-13', 1830.55, 'PAGAMENTO FATURA CARTAO EXEMPLO'], ['2027-01-08', 320, 'SHOW DE BOLA PNEUS']].map(([d, v, desc]) => ({ d, v, dir: 'out', desc }));
  const prep = prepare(arq, e.entries, e.cfg.rules, { fixed: e.fixed, today: HOJE });
  assert.equal(prep.filter((r) => r.on).reduce((a, r) => a + Math.round(r.v * 100), 0), 296255, 'antes: R$ 2.962,55 marcados, R$ 2.950,55 que não são gasto novo');
  const rows = marcarDoBanco(prep, e.of);
  assert.deepEqual(rows.map((r) => [r.on, r.dup, r.banco || '']), [[true, false, ''], [false, true, ''], [false, false, 'tr'], [false, false, 'fa'], [false, false, 'fila']]);
  const plano = importPlan(rows, { groups: ['mercado', 'outros'], newId: () => 'novo', today: HOJE });
  assert.deepEqual(plano.entries.map((x) => [x.v, x.n]), [[12, 'CAFE NOVO EXEMPLO']], 'só o café de R$ 12,00 vira lançamento');
  for (const r of rows) if (r.banco) assert.ok(JA_NO_BANCO[r.banco], 'toda marca tem a frase que explica');
  assert.deepEqual(prep.map((r) => r.on), [true, false, true, true, true], 'a lista recebida não foi alterada');
});

test('OF-C03 (B2): bordas: cada registro do banco casa com uma linha só; 4 dias de diferença não casa; sem banco nada muda; entrada não casa com anotação só de saída', async () => {
  const { marcarDoBanco } = await import('./of.js');
  const of = { fila: [{ id: uuid(1), d: '2027-01-10', v: 50, t: 'out', n: 'LOJA', m: 'grupo' }], visto: { [uuid(2)]: { d: '2027-01-10', v: 70, k: 'ec', n: 'X' }, [uuid(3)]: { d: '2027-01-10', v: 33, k: 'lixo' } } };
  const r = (d, v, dir = 'out') => ({ d, v, dir, desc: 'X', on: dir === 'out', dup: false, g: 'outros' });
  const out = marcarDoBanco([r('2027-01-10', 50), r('2027-01-11', 50), r('2027-01-14', 50), r('2027-01-10', 70, 'in'), r('2027-01-10', 70), r('2027-01-10', 33), { ...r('2027-01-10', 50), invalida: 'x' }], of);
  assert.deepEqual(out.map((x) => x.banco || ''), ['fila', '', '', '', 'ec', '', '']);
  assert.deepEqual(marcarDoBanco([r('2027-01-10', 50)], null).map((x) => [x.on, x.banco]), [[true, undefined]]);
  assert.deepEqual(marcarDoBanco(null, of), []);
});

/* ---------- OF-C04 (B3): a fila revê o que o dono lançou depois que o item chegou ---------- */

test('OF-C04 (B3): item na fila + o mesmo gasto lançado depois pelo dono: a pergunta vira "é o mesmo?", sai do Livre e não entra duas vezes', async () => {
  const { casarFila, pergunta } = await import('./of.js');
  const e0 = roda(base(), [L('2027-01-19', 320, 'SHOW DE BOLA PNEUS', { id: uuid(7), ref: CARTAO })]).estado;
  assert.deepEqual([e0.of.fila[0].m, filaNaSemana(e0.of, ...SEM).conferir], ['grupo', 320]);
  assert.equal(casarFila(e0, { today: HOJE }), e0, 'sem lançamento novo, devolve o mesmo estado');
  const comMao = { ...e0, entries: [{ id: 'mao1', d: '2027-01-19', v: 320, g: 'lazer', n: 'SHOW DE BOLA PNEUS', t: 'out', x: 1 }] };
  // Mesmo antes de a tela chamar casarFila, a pergunta já não é "em que grupo entra?".
  assert.deepEqual([pergunta(comMao, uuid(7), { today: HOJE }).m, pergunta(comMao, uuid(7), { today: HOJE }).sug.entries], ['dup', ['mao1']]);
  const e = casarFila(comMao, { today: HOJE });
  assert.equal(e.of.fila[0].m, 'dup');
  assert.deepEqual(filaNaSemana(e.of, ...SEM), { conferir: 0, fora: 320, n: 1 }, 'os R$ 320,00 já estão no gasto: não descontam de novo');
  assert.equal(conferirDoc('of', e.of).fora.length, 0);
  const total = (x) => Math.round(x.entries.filter((y) => y.t !== 'in').reduce((a, y) => a + y.v, 0) * 100);
  const mesmo = responder(e, uuid(7), { tipo: 'mesmo', entry: 'mao1' }, { today: HOJE, agora: 9 }).estado;
  assert.deepEqual([total(mesmo), mesmo.entries.length, mesmo.entries[0].of, mesmo.of.fila.length], [32000, 1, uuid(7), 0], 'R$ 320,00 uma vez só');
  // "Não, é outro gasto": aí sim volta a pergunta do grupo, e a resposta lança o segundo.
  const outro = responder(e, uuid(7), { tipo: 'outro' }, { today: HOJE }).estado;
  assert.deepEqual([outro.of.fila[0].m, outro.of.fila[0].nd, casarFila(outro, { today: HOJE })], ['grupo', 1, outro], 'respondido "é outro": não volta a ser duplicado');
  // O dono apaga o lançamento à mão: o item volta a ser dúvida de grupo e a pesar no Livre.
  const apagou = casarFila({ ...e, entries: [] }, { today: HOJE });
  assert.deepEqual([apagou.of.fila[0].m, filaNaSemana(apagou.of, ...SEM).conferir], ['grupo', 320]);
});

test('OF-C04 (B3): item fixado não muda; valor diferente em 1 centavo ou 4 dias de distância não casa: pergunta (DECISAO-2)', async () => {
  const { casarFila } = await import('./of.js');
  const fila = [{ id: uuid(1), d: '2027-01-19', v: 50, t: 'out', n: 'A', m: 'desfeito', fx: 1, ref: '', tp: 'conta', st: 'ok' }, { id: uuid(3), d: '2027-01-19', v: 70, t: 'out', n: 'LOJA B', m: 'grupo', ref: CARTAO, tp: 'cartao', st: 'ok' }, { id: uuid(4), d: '2027-01-19', v: 80, t: 'out', n: 'LOJA C', m: 'grupo', ref: CARTAO, tp: 'cartao', st: 'ok' }];
  const e = base({ entries: [50, 70.01].map((v, i) => ({ id: `m${i}`, d: '2027-01-19', v, g: 'outros', n: '', t: 'out' })).concat({ id: 'm9', d: '2027-01-15', v: 80, g: 'outros', n: '', t: 'out' }) });
  e.of.fila = fila;
  assert.deepEqual(casarFila(e, { today: HOJE }).of.fila.map((f) => f.m), ['desfeito', 'dup', 'dup']); assert.equal(casarFila(e, { today: HOJE }).entries, e.entries, 'nada casa sozinho');
  const longe = { ...e, entries: [{ ...e.entries[1], v: 73.51 }, { ...e.entries[2], d: '2027-01-13' }] }; assert.equal(casarFila(longe, { today: HOJE }), longe, 'fora de 5% ou de 5 dias');
});

/* ---------- OF-C06 (bloqueio 1 da segurança): o casamento de transferências não trava com milhares de PIX ---------- */

const { receber, conferirResposta, linhas: emLinhas, casarFila: casar } = await import('./of.js');
const { addDays, dayDiff } = await import('./logic.js');
const { norm } = await import('./mascara.js');
/** O casamento de transferências como era antes da OF-C06 (cada saída varre a lista inteira duas vezes): a referência do "mesmo resultado". */
function paresDeAntes(vivas, outras = []) {
  const par = new Map(), TRANSF_OP = ['PIX', 'TED', 'DOC', 'TRANSFERENCIA_MESMA_INSTITUICAO'], TRANSF = /\b(pix|ted|doc|tev|transf\w*)\b/;
  for (const s of vivas.filter((r) => r.dir === 'out' && (r.meu || TRANSF_OP.includes(r.op) || TRANSF.test(norm(r.desc))))) {
    const cands = [...vivas, ...outras].filter((e) => e.dir === 'in' && e.ref !== s.ref && Math.abs(e.v - s.v) < 0.005 && Math.abs(dayDiff(s.d, e.d)) <= 1 && !par.has(e.of));
    const rivais = [...vivas, ...outras].filter((x) => x.dir === 'out' && x.of !== s.of && Math.abs(x.v - s.v) < 0.005 && Math.abs(dayDiff(s.d, x.d)) <= 1 && x.ref === s.ref);
    if (cands.length === 1 && !rivais.length) { par.set(s.of, cands[0].of); par.set(cands[0].of, s.of); }
  }
  return par;
}
const item = (i, d, v, t, x = {}) => ({ id: uuid(i), d, v, t, desc: x.desc ?? (t === 'out' ? 'PIX ENVIADO' : 'PIX RECEBIDO'), st: 'ok', op: x.op ?? 'PIX', parc: null, meu: !!x.meu, amb: false });
const conta = (ref, itens, tipo = 'conta') => ({ ref, con: 'cccccccccccc', tipo, itens, fora: 0, mais: false, cont: null, desde: null, lida: true });
const resp = (contas) => { const c = conferirResposta({ contas, revistos: [], sumiram: [], reverCompleto: true, conexoes: [], chaveGeradaEm: null }, { today: HOJE }); assert.equal(c.erro, ''); assert.equal(c.fora.length, 0); return c; };
const zerado = () => ({ cfg: { income: [], rules: {}, fixAlias: {}, ws: 1, closes: {} }, fixed: [], plan: [], entries: [], of: { ini: '2026-01-25', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
const paresDe = (ds) => new Map(ds.filter((d) => d.destino === 'visto' && d.k === 'tr' && d.par).map((d) => [d.linha.of, d.par]));
const medir = (fn) => { const t = performance.now(), r = fn(); return [r, performance.now() - t]; };

test('OF-C06 (a): 2.500 saídas PIX de R$ 50,00 numa conta e 2.500 entradas iguais em outra: receber e uma resposta em menos de 300 ms cada', () => {
  // Um ano de PIX de R$ 50,00, uns 7 por dia de cada lado: nenhum par é único, então nada casa e os 5.000 vão para a fila (antes: 8,1 s e 8,2 s).
  const dia = (i) => addDays(HOJE, -(i % 340) - 1);
  const conf = resp([conta(CONTA, Array.from({ length: 2500 }, (_, i) => item(i, dia(i), 50, 'out'))), conta(POUPANCA, Array.from({ length: 2500 }, (_, i) => item(100000 + i, dia(i), 50, 'in')))]);
  {
    const [r, t1] = medir(() => receber(zerado(), conf, { today: HOJE, agora: 1 }));
    assert.deepEqual([r.estado.of.fila.length, Object.keys(r.estado.of.visto).length, r.estado.entries.length], [5000, 0, 0], 'o mesmo de antes: tudo na fila, nenhum par');
    assert.deepEqual(r.estado.of.fila.reduce((a, f) => ({ ...a, [f.m]: (a[f.m] || 0) + 1 }), {}), { pessoa: 2500, entrada: 2500 });
    const f = r.estado.of.fila.find((x) => x.t === 'out');
    const [x, t2] = medir(() => responder(r.estado, f.id, { tipo: 'grupo', g: 'outros' }, { today: HOJE, agora: 2 }));
    assert.equal(x.estado.of.fila.filter((y) => y.id === f.id ).length, 0, 'a resposta resolve a dúvida');
    const [, t3] = medir(() => casar({ ...r.estado, entries: [{ id: 'mao', d: HOJE, v: 1, g: 'outros', n: '', t: 'out' }] }, { today: HOJE }));
    assert.ok(t1 < 300 && t2 < 300 && t3 < 300, `receber ${t1.toFixed(0)} ms, resposta ${t2.toFixed(0)} ms, rever a fila ${t3.toFixed(0)} ms (limite: 300 ms cada)`);
  }
});

test('OF-C06 (b): 500 pares de transferência: os mesmos pares do casamento de antes, e os 1.000 ficam anotados como não gasto', () => {
  const dia = (i) => addDays(HOJE, -(i % 340) - 1);
  const conf = resp([conta(CONTA, Array.from({ length: 500 }, (_, i) => item(i, dia(i), 50 + i, 'out'))), conta(POUPANCA, Array.from({ length: 500 }, (_, i) => item(100000 + i, dia(i), 50 + i, 'in')))]);
  const rows = emLinhas(conf.contas), antes = paresDeAntes(rows);
  assert.equal(antes.size, 1000);
  assert.deepEqual(paresDe(decidir(zerado(), rows, { today: HOJE })), antes);
  const r = receber(zerado(), conf, { today: HOJE, agora: 1 });
  assert.deepEqual([r.estado.of.fila.length, Object.keys(r.estado.of.visto).length, r.resumo.naoGasto], [0, 1000, 1000]);
  assert.equal(r.resumo.centavos.recebido, r.resumo.centavos.naoGasto, 'cada centavo que chegou está anotado, nenhum virou gasto');
});

test('OF-C06: conjunto misturado (valores repetidos, véspera e dia seguinte, três contas, rivais, pontas já na fila): os pares são os de antes', () => {
  let s = 20270120; const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 65536) % n; }; // sorteio com semente: o conjunto é sempre o mesmo
  const refs = [CONTA, POUPANCA, 'aaaaaaaaaaa3'], vals = [50, 50, 50, 120.5, 999.99, 0.01, 33.33, ...Array.from({ length: 14 }, (_, i) => 10 + i * 7.25)];
  const mk = (i) => item(i, addDays(HOJE, -1 - rnd(40)), vals[rnd(vals.length)], rnd(2) ? 'out' : 'in', rnd(5) ? {} : { desc: 'COMPRA LOJA', op: '' });
  const porRef = refs.map(() => []); for (let i = 0; i < 400; i++) porRef[rnd(3)].push(mk(i));
  const conf = resp(refs.map((r, i) => conta(r, porRef[i])));
  // 40 pontas que chegaram antes e esperam na fila (a outra ponta pode chegar agora).
  const naFila = Array.from({ length: 40 }, (_, i) => { const it = mk(5000 + i); return { id: it.id, d: it.d, v: it.v, t: it.t, n: it.desc, m: it.t === 'in' ? 'entrada' : 'pessoa', ref: refs[rnd(3)], tp: 'conta', st: 'ok', op: 'PIX' }; });
  const e = zerado(); e.of.fila = naFila;
  const rows = emLinhas(conf.contas), outras = naFila.map((f) => ({ of: f.id, d: f.d, v: f.v, dir: f.t, desc: f.n, ref: f.ref, tipo: 'conta', op: f.op, meu: false }));
  const antes = paresDeAntes(rows, outras), agora = paresDe(decidir(e, rows, { today: HOJE }));
  assert.ok(antes.size > 10, `o conjunto tem pares de verdade (${antes.size / 2})`);
  // decidir só devolve as linhas novas: da referência, tiro as pontas que estão na fila (elas saem da fila em `aplicar`).
  const novas = new Set(rows.map((r) => r.of));
  assert.deepEqual(agora, new Map([...antes].filter(([k]) => novas.has(k))));
  const r = receber(e, conf, { today: HOJE, agora: 1 });
  for (const [k, v] of antes) { assert.equal(r.estado.of.visto[k]?.k, 'tr'); assert.equal(r.estado.of.visto[v]?.k, 'tr'); assert.ok(!r.estado.of.fila.some((f) => f.id === k)); }
});

/* ---------- OF-C07 (bloqueio 2 da segurança): o aviso de vencimento da chave ---------- */

test('OF-C07: chave gerada antes de 24/11/2026 vence em 24/11/2027 [doc], não em 180 dias; de 24/11/2026 em diante, 180 dias', async () => {
  const { chaveVence } = await import('./of-tela.js');
  // Gerada em 01/07/2026: pela conta antiga o app avisaria "vence em 28 dez" em 22/12/2026. Pela documentação, vale até 24/11/2027.
  assert.deepEqual(chaveVence('2026-07-01', '2026-12-22'), { em: '2027-11-24', dias: 337, avisar: false, antiga: true });
  assert.deepEqual(chaveVence('2026-11-23', '2027-10-25'), { em: '2027-11-24', dias: 30, avisar: true, antiga: true }, 'avisa 30 dias antes');
  assert.deepEqual(chaveVence('2026-11-23', '2027-11-25'), { em: '2027-11-24', dias: -1, avisar: true, antiga: true }, 'depois de vencer continua avisando');
  assert.deepEqual(chaveVence('2026-11-24', '2026-12-22'), { em: '2027-05-23', dias: 152, avisar: false, antiga: false }, 'no dia do corte já vale a regra nova');
  assert.equal(chaveVence('2026-02-30', '2026-12-22'), null); assert.equal(chaveVence('2026-07-01', 'hoje'), null);
});

/* ---------- OF-C09 (B5): desfazer o reconhecimento de uma fixa devolve a fixa ao que era antes do banco ---------- */

test('OF-C09 (B5): fixa que o dono já tinha marcado como paga continua paga depois do Desfazer; a que o banco pagou sozinho volta a não paga', async () => {
  const { desfazer } = await import('./of.js');
  const { payFixed } = await import('./logic.js');
  const e0 = base(); e0.fixed = payFixed(e0.fixed, [{ id: 'f1', ym: '2027-01', d: '2027-01-04', v: 1210 }]); // o dono marcou o Aluguel à mão, dia 4, com R$ 1.210,00 pagos
  const pago = (e) => Math.round(e.fixed.reduce((a, f) => a + (f.paid['2027-01'] ? (f.pv?.['2027-01'] ?? f.v) : 0), 0) * 100);
  assert.equal(pago(e0), 121000);
  const e = roda(e0, [L('2027-01-05', 1200, 'ALUGUEL IMOBILIARIA EXEMPLO', { id: uuid(1) }), L('2027-01-20', 240, 'CONTA LUZ E INTERNET EXEMPLO', { id: uuid(2) })]).estado;
  assert.deepEqual([e.of.visto[uuid(1)].pa, e.of.visto[uuid(1)].pv0, e.of.visto[uuid(2)].pa], ['2027-01-04', 1210, undefined]);
  assert.equal(conferirDoc('of', e.of).fora.length, 0, 'a anotação com o estado de antes passa pelo validador');
  assert.equal(pago(e), 144000, 'com o banco: aluguel pelo valor do banco (1.200,00) e luz (240,00)');
  const d1 = desfazer(e, uuid(1));
  assert.deepEqual([d1.fixed[0].paid['2027-01'], d1.fixed[0].pv['2027-01']], ['2027-01-04', 1210], 'volta ao dia e ao valor que o dono tinha posto');
  const d2 = desfazer(d1, uuid(2));
  assert.deepEqual([d2.fixed[1].paid['2027-01'], d2.fixed[1].pv], [undefined, undefined], 'a que só o banco pagou volta a não paga');
  assert.equal(pago(d2), pago(e0), 'desfazer tudo devolve o "pago" de antes do banco, no centavo');
  assert.deepEqual(d2.of.fila.map((f) => [f.m, f.fx]), [['desfeito', 1], ['desfeito', 1]]);
  // A resposta "é a fixa" da fila guarda o mesmo retrato.
  const q = roda(e0, [L('2027-01-06', 1500, 'ALUGUEL IMOBILIARIA EXEMPLO', { id: uuid(3) })]).estado;
  const resp = responder(q, uuid(3), { tipo: 'fixa', id: 'f1', ym: '2027-01', atualizar: true }, { today: HOJE, agora: 2 }).estado;
  assert.deepEqual([resp.of.visto[uuid(3)].pa, resp.of.visto[uuid(3)].pv0], ['2027-01-04', 1210]);
  assert.deepEqual(desfazer(resp, uuid(3)).fixed[0].paid, { '2027-01': '2027-01-04' });
});

/* ---------- OF-C10 (A1): "Buscar agora" não diz "nada novo" quando o banco não foi lido ---------- */

test('OF-C10 (A1): autorização vencida: o aviso diz que o banco não foi lido, por quê e o que fazer', async () => {
  const { avisoBusca, problemas, respostaDemo } = await import('./of-tela.js');
  const conf = conferirResposta(respostaDemo('2026-12-22', {}, { variante: 'vencido' }), { today: '2026-12-22' });
  assert.deepEqual([conf.contas.length, conf.contas.filter((c) => c.lida).length], [3, 0], 'o banco fictício vencido não lê conta nenhuma');
  const zero = { recebidos: 0, sozinho: 0, fila: 0 };
  const txt = avisoBusca({ ...zero, contas: 3, lidas: 0, problemas: problemas(conf.conexoes) });
  assert.equal(txt, 'O banco não foi lido: a ligação venceu. Renove no Meu Pluggy e confirme no app do banco. Até lá, lance os gastos à mão.');
  assert.ok(!/Nada novo/.test(txt));
  for (const tipo of ['revogado', 'reconectar', 'sumiu', 'atrasado', 'semdado']) assert.match(avisoBusca({ ...zero, contas: 2, lidas: 0, problemas: [{ tipo, banco: '<b>x</b>' }] }), /^O banco não foi lido: [^<]+$/, tipo);
  assert.match(avisoBusca({ ...zero, contas: 0, lidas: 0, problemas: [] }), /^O banco não foi lido/, 'nenhuma conta listada também não é "nada novo"');
  // Lido de verdade: as frases de sempre. Lido em parte: diz o que faltou.
  assert.equal(avisoBusca({ ...zero, contas: 3, lidas: 3, problemas: [] }), 'Nada novo no banco.');
  assert.equal(avisoBusca({ ...zero, contas: 3, lidas: 2, problemas: [] }), 'Nada novo nas contas lidas. 1 conta não foi lida: veja em Bancos.');
  assert.equal(avisoBusca({ recebidos: 3, sozinho: 1, fila: 2, contas: 3, lidas: 3 }), '1 entrou sozinho\u00a0· 2 esperam você');
});

/* ---------- OF-C11 (A2 e suspeita 1 do QA): editar e apagar um lançamento que veio do banco ---------- */

test('OF-C11 (A2): a edição guarda a ligação com o banco; trocar o grupo de um lançamento criado pelo banco ensina a descrição', async () => {
  const { camposDoBanco, grupoEnsinado, entrouDesde } = await import('./of.js');
  const e = roda(base(), [L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { id: uuid(1), ref: CARTAO, st: 'pend' })]).estado, x = e.entries[0];
  assert.deepEqual(camposDoBanco(x), { of: uuid(1), ofa: 5000, ofp: 1, ofc: CARTAO });
  // O que a folha de edição monta (id, data, valor, grupo, anotação, tipo) mais os campos do banco: segue "do banco" e "pendente".
  const editado = { id: x.id, d: x.d, v: x.v, g: 'comida', n: x.n, t: 'out', ...camposDoBanco(x) };
  assert.equal(entrouDesde({ ...e, entries: [editado] }).length, 1, 'continua na lista "Do banco", com o Desfazer');
  assert.equal(conferirDoc('m-2027-01', { entries: [editado] }).fora.length, 0);
  assert.deepEqual(grupoEnsinado(x, editado), { k: 'padaria exemplo', g: 'comida' });
  // Não ensina: grupo igual, descrição reescrita, entrada, lançamento do dono ligado ao banco, pagamento a pessoa, lançamento sem banco.
  assert.equal(grupoEnsinado(x, { ...editado, g: x.g }), null);
  assert.equal(grupoEnsinado(x, { ...editado, n: 'Pão' }), null);
  assert.equal(grupoEnsinado({ ...x, t: 'in' }, editado), null);
  assert.equal(grupoEnsinado({ ...x, ofm: 1 }, editado), null);
  assert.equal(grupoEnsinado({ ...x, n: 'PIX ENVIADO FULANO DE TAL' }, { ...editado, n: 'PIX ENVIADO FULANO DE TAL' }), null, 'nome de gente não vira regra');
  assert.equal(grupoEnsinado({ id: 'a', d: x.d, v: 1, g: 'mercado', n: 'x', t: 'out' }, { g: 'comida', n: 'x', t: 'out' }), null);
  // Campo hostil não passa: id do banco fora do formato não leva nada junto.
  assert.deepEqual(camposDoBanco({ of: '<b>', ofa: 1, ofp: 1 }), {}); assert.deepEqual(camposDoBanco(null), {});
});

test('OF-C11 (suspeita 1): lançamento do banco apagado à mão não volta quando o banco reenvia o mesmo id; o Desfazer do aviso devolve tudo', async () => {
  const { apagadoPeloDono } = await import('./of.js');
  const linha = () => L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { id: uuid(1), ref: CARTAO });
  const e = roda(base(), [linha()]).estado, x = e.entries[0];
  // Antes da correção: apagar só tirava o lançamento, e o reenvio o trazia de volta.
  assert.equal(roda({ ...e, entries: [] }, [linha()]).estado.entries.length, 1, 'sem a anotação, volta (era o defeito)');
  const of = apagadoPeloDono(e.of, x, { agora: 9 });
  assert.deepEqual(of.visto[uuid(1)], { d: '2027-01-19', v: 8.9, k: 'ap', a: 9 });
  assert.equal(conferirDoc('of', of).fora.length, 0);
  const de_novo = roda({ ...e, entries: [], of }, [linha()]);
  assert.deepEqual([de_novo.estado.entries.length, de_novo.resumo.ignorados, de_novo.estado.of.fila.length], [0, 1, 0], 'o banco reenviou e nada voltou');
  assert.equal(apagadoPeloDono(of, x, { desfaz: true }).visto[uuid(1)], undefined, 'desfazer o apagar tira a anotação');
  assert.equal(apagadoPeloDono(e.of, { id: 'mao', d: '2027-01-19', v: 5 }, { agora: 9 }), e.of, 'lançamento sem banco não anota nada');
  const fx = { ...e.of, visto: { [uuid(1)]: { d: x.d, v: x.v, k: 'fx', r: 'f1|2027-01' } } };
  assert.equal(apagadoPeloDono(fx, x, { desfaz: true }), fx, 'desfazer não apaga anotação que não é a dele');
});

/* ---------- OF-C12 (A3): o segundo toque de um toque duplo não responde a pergunta seguinte ---------- */

test('OF-C12 (A3): toque no mesmo lugar, menos de meio segundo depois de a folha mudar, é ignorado; o resto vale', async () => {
  const { toqueRepetido } = await import('./of-tela.js');
  const g = { t: 1000, x: 195, y: 780 };
  assert.equal(toqueRepetido(g, 196, 782, 1120), true, 'o segundo toque do toque duplo');
  assert.equal(toqueRepetido(g, 195, 780, 1499), true);
  assert.equal(toqueRepetido(g, 195, 780, 1500), false, 'meio segundo depois já é resposta de quem leu');
  assert.equal(toqueRepetido(g, 195, 740, 1100), false, 'outro botão (a mais de 30 px) vale na hora');
  assert.equal(toqueRepetido(null, 195, 780, 1100), false, 'resposta pelo teclado não arma a guarda');
  assert.equal(toqueRepetido(g, 195, 780, 900), false);
});

/* ---------- OF-C13 (cosméticos do QA e achado médio do design): uma contagem só ---------- */

test('OF-C13: o cartão "Do banco" e o placar do mês contam a mesma coisa (estorno e compra desfeita são 2 nos dois); o placar diz quantos viraram lançamento', async () => {
  const { entrouDesde, placar, placarPartes, desfazer } = await import('./of.js');
  const e = roda(base(), [L('2027-01-10', 239.9, 'PADARIA EXEMPLO', { id: uuid(1), ref: CARTAO }), L('2027-01-12', 239.9, 'ESTORNO PADARIA EXEMPLO', { id: uuid(2), ref: CARTAO, dir: 'in', op: 'ESTORNO' }),
    L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { id: uuid(3), ref: CARTAO }), L('2027-01-05', 1200, 'ALUGUEL IMOBILIARIA EXEMPLO', { id: uuid(4) })], { today: HOJE }).estado;
  const novos = entrouDesde(e), pl = placar(e.of, '2027-01');
  assert.deepEqual(novos.map((x) => x.tipo).sort(), ['cancelada', 'entra', 'estorno', 'fixa']);
  assert.equal(novos.length, pl.sozinho, 'antes: 3 no cartão e 4 no placar');
  assert.deepEqual(placarPartes(e.of, '2027-01'), { lanc: 1, anotados: 3 }, '1 virou lançamento (a padaria); 3 só anotados (a compra desfeita, o estorno e a fixa)');
  assert.equal(e.entries.filter((x) => x.of).length, 1, 'e é o que existe: um lançamento criado pelo banco');
  assert.equal(desfazer(e, uuid(1)), null, 'a compra desfeita não tem Desfazer próprio: volta desfazendo o estorno');
  // Mês contado antes de a divisão existir (dois números): a tela não inventa a divisão, e a conta segue com dois.
  const velho = roda({ ...base(), of: { ...base().of, plc: { '2027-01': [7, 2] } } }, [L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { id: uuid(3), ref: CARTAO })], { today: HOJE }).estado;
  assert.deepEqual([velho.of.plc['2027-01'], placarPartes(velho.of, '2027-01')], [[8, 2], null]);
  assert.equal(conferirDoc('of', e.of).fora.length + conferirDoc('of', velho.of).fora.length, 0);
});

test('OF-C13 (cosmético 4): lançamento recusado pelo validador é dito com data e valor, nunca com a descrição', async () => {
  const { avisoRecusados, respostaDemo } = await import('./of-tela.js');
  const resp = respostaDemo('2026-12-22', {}, {}), conta = resp.contas.find((c) => c.itens.filter((i) => i.t === 'out').length >= 3), [a, b, c] = conta.itens.filter((i) => i.t === 'out');
  a.desc = '<img src=x onerror=alert(1)>'.padEnd(201, 'x'); a.d = '2026-12-10'; a.v = 57.3;   // descrição de 201 letras
  b.v = 12.345; b.d = '2026-12-12';                                                             // valor com 3 casas
  c.d = '2026-02-31'; c.v = -5;                                                                 // nem data nem valor servem
  const conf = conferirResposta(resp, { today: '2026-12-22' }), rec = conf.fora.filter((f) => f.onde === 'itens');
  assert.deepEqual(rec.map(({ motivo, ...r }) => r), [{ onde: 'itens', d: '2026-12-10', v: 57.3, dir: 'out' }, { onde: 'itens', d: '2026-12-12', v: 12.35, aprox: true, dir: 'out' }, { onde: 'itens', dir: 'out' }]);
  assert.ok(!JSON.stringify(conf.fora).includes('onerror'), 'o texto recusado não é copiado');
  const fmt = { dia: (d) => d.slice(8) + '/' + d.slice(5, 7), brl: (v) => `R$ ${v.toFixed(2).replace('.', ',')}` };
  assert.equal(avisoRecusados(rec, fmt), '3 lançamentos do banco vieram com defeito e não entraram: 10/12, R$ 57,30; 12/12, cerca de R$ 12,35 (1 sem data ou valor legível). Confira no app do banco e lance à mão.');
  assert.equal(avisoRecusados([{ d: '2026-12-10', v: 9, dir: 'in' }], fmt), '1 lançamento do banco veio com defeito e não entrou: 10/12, entrada de R$ 9,00. Confira no app do banco e lance à mão.');
  assert.equal(avisoRecusados([{}], fmt), '1 lançamento do banco veio com defeito e não entrou. Confira no app do banco e lance à mão.');
  assert.equal(avisoRecusados([], fmt), '');
});

/* ---------- OF-C15 (segurança, baixa; suspeita 2 do QA): caracteres invisíveis ---------- */

test('OF-C15: o validador do app recusa descrição e nome de banco com caractere invisível; o arquivo importado sai limpo; a tela tira a virada de direção', async () => {
  const { respostaDemo } = await import('./of-tela.js');
  const { semInvisivel, semVirada, INVISIVEL } = await import('./mascara.js');
  const { parseStatement } = await import('./extrato.js');
  for (const ruim of ['LOJA\u202EOLEP', 'MER\u200BCADO', 'A\u2066B', 'A\uFEFFB', 'A\u00ADB', 'A\u200FB']) {
    const resp = respostaDemo('2026-12-22', {}, {}); resp.contas[0].itens[0].desc = ruim;
    const conf = conferirResposta(resp, { today: '2026-12-22' });
    assert.equal(conf.fora.filter((f) => f.onde === 'itens').length, 1, JSON.stringify(ruim));
    const b = respostaDemo('2026-12-22', {}, {}); b.conexoes[0].banco = ruim;
    assert.equal(conferirResposta(b, { today: '2026-12-22' }).fora.filter((f) => f.onde === 'conexoes').length, 1, `banco ${JSON.stringify(ruim)}`);
  }
  assert.equal(conferirResposta(respostaDemo('2026-12-22', {}, {}), { today: '2026-12-22' }).fora.length, 0, 'acento e cedilha não são invisíveis: a resposta de exemplo passa inteira');
  assert.ok(!INVISIVEL.test('Pão de açúcar ção ÀÉÎÕÜ 1ª 2º R$ €'));
  assert.equal(semInvisivel('MER\u200BCADO'), 'MERCADO');
  // A tela (esc, em app.js) tira só as viradas: o juntador de emoji que o dono escreveu numa anotação fica.
  assert.equal(semVirada('LOJA\u202EOLEP'), 'LOJAOLEP'); assert.equal(semVirada('família \u{1F468}\u200D\u{1F469}'), 'família \u{1F468}\u200D\u{1F469}');
  // Mesma causa no arquivo de extrato (texto de fora que vai para a tela e para a regra lembrada).
  const linhas = parseStatement('Data;Descrição;Valor\n10/12/2026;LOJA\u202EOLEP MER\u200BCADO;-12,00\n');
  assert.deepEqual(linhas.map((r) => r.desc), ['LOJAOLEP MERCADO']);
});

/* ---------- ordem C8: achados das revisões do banco ---------- */

const { desfazer, apagadoPeloDono, arrumar, entrouDesde, conferirItem } = await import('./of.js');
const { maskDocs: mascara, semInvisivel: limpa } = await import('./mascara.js');
const { personTransfer: ehPessoa } = await import('./extrato.js');
const REG = () => ({ ...base().cfg, rules: { 'livraria exemplo': 'lazer', 'mercado exemplo': 'mercado' } });

test('OF-R2-03: estorno só desfaz sozinho a compra da MESMA conta; noutra conta, ou compra de antes de o Real guardar a conta, pergunta', () => {
  const compra = (ref) => roda(base({ cfg: REG() }), [L('2027-01-18', 199.9, 'LIVRARIA EXEMPLO', { ref })]).estado;
  const est = (ref) => L('2027-01-20', 199.9, 'ESTORNO LIVRARIA EXEMPLO', { dir: 'in', op: 'ESTORNO', ref });
  const e = compra(CARTAO); assert.equal(e.entries[0].ofc, CARTAO); assert.equal(conferirDoc('m-2027-01', { entries: e.entries }).fora.length, 0);
  assert.equal(conferirDoc('m-2027-01', { entries: [{ ...e.entries[0], ofc: '<b>' }] }).fora.length, 1);
  assert.equal(decidir(e, [est(CARTAO)], { today: HOJE })[0].destino, 'estorno');
  const o = decidir(e, [est(CONTA)], { today: HOJE })[0]; assert.deepEqual([o.destino, o.m, o.sug.entries], ['fila', 'estorno', [e.entries[0].id]], 'a pergunta já traz a compra');
  const { ofc, ...velha } = e.entries[0]; assert.equal(decidir({ ...e, entries: [velha] }, [est(CARTAO)], { today: HOJE })[0].destino, 'fila');
  // Compra e estorno no mesmo lote, em contas diferentes: também pergunta, e a compra fica.
  const j = roda(base({ cfg: REG() }), [L('2027-01-18', 199.9, 'LIVRARIA EXEMPLO', { ref: CARTAO }), est(CONTA)]).estado; assert.deepEqual([j.entries.length, j.of.fila[0].m], [1, 'estorno']);
});

test('OF-R2-07: "reembolso" ou "estorno" que pode vir de pessoa pergunta, em vez de desfazer a compra de mesmo valor', () => {
  const e = roda(base({ cfg: REG() }), [L('2027-01-18', 80, 'LIVRARIA EXEMPLO')]).estado;
  for (const [desc, op] of [['REEMBOLSO FULANO DE TAL', 'PIX'], ['PIX RECEBIDO FULANO DE TAL REEMBOLSO', 'PIX'], ['REEMBOLSO FULANO DE TAL', ''], ['DEVOLUCAO TED BELTRANO', 'TED'], ['ESTORNO FULANO DE TAL ***.***.***-**', 'ESTORNO'], ['REEMBOLSO EXEMPLO', 'OUTROS']]) {
    const r = roda(e, [L('2027-01-20', 80, desc, { dir: 'in', op })]).estado;
    assert.deepEqual([r.entries.length, r.of.fila[0]?.m], [1, 'estorno'], desc); assert.deepEqual(filaNaSemana(r.of, ...SEM), { conferir: 0, fora: 0, n: 1 }, 'não soma nem desconta');
  }
  assert.equal(roda(e, [L('2027-01-20', 80, 'ESTORNO LIVRARIA EXEMPLO', { dir: 'in', op: 'ESTORNO' })]).estado.entries.length, 0, 'o banco disse que é estorno: desfaz');
});

test('OF-R2-04: CPF que a função já escondeu continua sendo pessoa: fila sempre, e o nome nunca vira regra; CNPJ escondido é empresa', () => {
  for (const cpf of ['123.456.789-00', '123 456 789 00', '12345678900', '000012345678900', '***.456.789-**']) {
    const d = mascara(`FULANO DE TAL ${cpf}`), e = roda(base(), [L('2027-01-19', 70, d)]).estado;
    assert.ok(!/456/.test(d) || cpf.startsWith('*'), d); assert.equal(ehPessoa(d), true, d); assert.equal(e.of.fila[0]?.m, 'pessoa', d);
    const r = responder(e, e.of.fila[0].id, { tipo: 'grupo', g: 'lazer' }, { today: HOJE, agora: 1 }).estado;
    assert.deepEqual(r.cfg.rules, base().cfg.rules, d); assert.equal(decidir(r, [L('2027-01-20', 90, d)], { today: HOJE })[0].m, 'pessoa');
    assert.equal(decidir(r, [L('2027-01-20', 250, d)], { today: HOJE })[0].m, 'fixa_qual', 'perto do valor e do dia da Luz: pergunta se é ela (RAFA-11)');
  }
  const regra = { ...base(), cfg: REG() };
  assert.equal(decidir(regra, [L('2027-01-19', 70, mascara('MERCADO EXEMPLO 123.456.789-00'))], { today: HOJE })[0].m, 'pessoa', 'loja ensinada com CPF na descrição');
  for (const d of [mascara('MERCADO EXEMPLO 12.345.678/0001-90'), 'MERCADO EXEMPLO **** **** **** 1234', 'MERCADO EXEMPLO ****']) assert.equal(ehPessoa(d), false, d);
});

test('OF-S03: nenhum caractere que não se vê, forma larga ou algarismo de outra escrita leva um CPF para fora da máscara; o validador recusa o que não veio limpo', () => {
  const faixa = { min: '2021-01-01', max: '2027-12-31' }, item = (desc) => ({ id: uuid(1), d: HOJE, v: 1, t: 'out', desc, st: 'ok', op: '', parc: null, meu: false, amb: false });
  const familia = /[\p{Default_Ignorable_Code_Point}\p{Bidi_Control}\p{Cf}]/u; let n = 0;
  for (let cp = 0x80; cp <= 0xE0FFF; cp++) {
    if (cp >= 0xD800 && cp <= 0xDFFF) continue; const ch = String.fromCodePoint(cp); if (!familia.test(ch)) continue; n++;
    const t = `PIX 123.4${ch}56.789-00 FULANO`; if (mascara(limpa(t)) !== 'PIX ***.***.***-** FULANO' || conferirItem(item(t), faixa) === '') assert.fail(`U+${cp.toString(16)}`);
  }
  assert.ok(n > 4000);
  const larga = (s) => s.replace(/\d/g, (d) => String.fromCodePoint(0xFF10 + +d)), arabe = (s) => s.replace(/\d/g, (d) => String.fromCodePoint(0x0660 + +d)), negrito = (s) => s.replace(/\d/g, (d) => String.fromCodePoint(0x1D7CE + +d));
  for (const t of [larga('123.456.789-00'), arabe('123.456.789-00'), negrito('123.456.789-00'), '123.456.789\u201100', '123\u00A0456\u00A0789\u00A000', '12\u03013.456.789-00', '123\u2800.456.789-00']) {
    assert.equal(mascara(limpa(`FULANO ${t}`)).replace(/[^*]/g, '').length, 11, escape(t)); assert.notEqual(conferirItem(item(`FULANO ${t}`), faixa), '', escape(t));
  }
  for (const t of ['PÃO DE AÇÚCAR ÇÃO ÀÉÎÕÜ R$ 10', 'LOJA – EXEMPLO', '']) { assert.equal(limpa(t), t); assert.equal(conferirItem(item(t), faixa), ''); }
  assert.equal(limpa(limpa('ﬁ ﷺ １２ x²')), limpa('ﬁ ﷺ １２ x²'), 'rodar duas vezes dá o mesmo');
});

test('OF-S06: do lançamento do banco que o dono apagou à mão fica só id, dia e valor; o que versão anterior gravou é limpo', () => {
  const e = roda(base(), [L('2027-01-19', 8.9, 'PADARIA EXEMPLO', { id: uuid(1) })]).estado, of = apagadoPeloDono(e.of, e.entries[0], { agora: 9 });
  assert.deepEqual(Object.keys(of.visto[uuid(1)]).sort(), ['a', 'd', 'k', 'v']);
  assert.equal(conferirDoc('of', of).fora.length, 0);
  const velho = { ...of, visto: { [uuid(1)]: { ...of.visto[uuid(1)], n: 'FULANO' }, [uuid(2)]: { d: HOJE, v: 1, k: 'ig', n: 'LOJA', a: 1 } } };
  assert.deepEqual(arrumar(velho, HOJE).visto, { [uuid(1)]: of.visto[uuid(1)], [uuid(2)]: velho.visto[uuid(2)] }); assert.equal(velho.visto[uuid(1)].n, 'FULANO');
});

test('C8, sentido do que não é gasto: a lista "Do banco" sabe o que é crédito, e desfazer um crédito não vira gasto na fila', () => {
  const s = L('2027-01-19', 800, 'PIX ENVIADO CONTA EXEMPLO', { op: 'PIX', id: uuid(1) }), c = L('2027-01-19', 800, 'PIX RECEBIDO CONTA EXEMPLO', { op: 'PIX', dir: 'in', ref: POUPANCA, id: uuid(2) });
  const e = roda(base(), [s, c]).estado; assert.equal(conferirDoc('of', e.of).fora.length, 0);
  assert.deepEqual(entrouDesde(e).map((x) => [x.id, x.dir]).sort(), [[uuid(1), 'out'], [uuid(2), 'in']]);
  const u = desfazer(e, uuid(2)); assert.equal(u.of.fila[0].t, 'in'); assert.equal(filaNaSemana(u.of, ...SEM).conferir, 0, 'antes: os R$ 800,00 que entraram saíam do Livre');
  assert.equal(desfazer(e, uuid(1)).of.fila[0].t, 'out');
});

/* ---------- C5: "Do banco": o dono corrige o que entrou sozinho e o dia da compra ---------- */

const { corrigir, trocarGrupo, mudarDia, antesDoDono, entrouDesde: listaSozinho } = await import('./of.js');
const O5 = { today: HOJE, agora: 6000 };
/** A mesma linha chegando de novo na busca seguinte. */
const denovo = (e, rows) => roda(e, rows, { agora: 9000 }).estado;

test('C5: "Não é gasto" em um gasto que entrou sozinho tira da conta e ensina; escolher um grupo depois traz de volta e desensina', () => {
  const linha = L('2027-01-19', 40, 'PADARIA EXEMPLO'), e0 = roda(base(), [linha]).estado;
  assert.equal(e0.entries.length, 1);
  const e1 = corrigir(e0, linha.of, { tipo: 'nao', k: 'ig' }, O5).estado;
  assert.equal(e1.entries.length, 0); assert.equal(e1.of.fila.length, 0); assert.deepEqual(listaSozinho(e1).map((x) => [x.tipo, x.dir]), [['nao', 'out']]);
  const outra = L('2027-01-20', 12, 'PADARIA EXEMPLO'), e2 = roda(e1, [outra]).estado;
  assert.equal(e2.entries.length, 0, 'a próxima igual também não é gasto'); assert.equal(e2.of.fila.length, 0);
  const e3 = corrigir(e2, outra.of, { tipo: 'grupo', g: 'comida' }, O5).estado;
  assert.deepEqual(e3.entries.map((x) => [x.v, x.g]), [[12, 'comida']]); assert.deepEqual(Object.keys(e3.of.nao), [], 'esqueceu o "não é gasto"');
  assert.equal(roda(e3, [L('2027-01-20', 7, 'PADARIA EXEMPLO')]).estado.entries.at(-1).g, 'comida');
  for (const e of [e1, e3]) assert.equal(conferirDoc('of', e.of).fora.length, 0);
});

test('C5: trocar o grupo do que entrou ensina; do lançamento que é do dono ("você lançou, o banco confirmou") não ensina', () => {
  const linha = L('2027-01-19', 40, 'PADARIA EXEMPLO'), e0 = roda(base(), [linha]).estado, r = trocarGrupo(e0, linha.of, 'comida', O5).estado;
  assert.equal(r.entries[0].g, 'comida'); assert.equal(r.cfg.rules['padaria exemplo'], 'comida');
  assert.equal(trocarGrupo(e0, linha.of, 'nao_existe', O5), null); assert.equal(trocarGrupo(e0, uuid(1), 'comida', O5), null);
  const meu = { id: 'm1', d: '2027-01-19', v: 40, g: 'mercado', n: 'Pão', t: 'out' }, c = roda(base({ entries: [meu] }), [linha]).estado;
  assert.equal(c.entries.length, 1); assert.equal(listaSozinho(c)[0].tipo, 'casa');
  const t = trocarGrupo(c, linha.of, 'lazer', O5).estado; assert.equal(t.entries[0].g, 'lazer'); assert.equal(t.cfg.rules['padaria exemplo'], 'mercado');
});

test('C5: o dono muda o dia (e o valor) e a busca seguinte não acha que "o banco mudou"; quando o banco muda mesmo, pergunta', () => {
  const linha = L('2027-01-18', 40, 'PADARIA EXEMPLO'), e0 = roda(base(), [linha]).estado, e1 = mudarDia(e0, linha.of, '2027-01-17', { today: HOJE });
  assert.deepEqual([e1.entries[0].d, e1.entries[0].ofd], ['2027-01-17', '2027-01-18']); assert.equal(conferirDoc('m-2027-01', { entries: e1.entries }).fora.length, 0);
  assert.equal(listaSozinho(e1)[0].o, '2027-01-18', 'a ordem da lista é a do dia do banco: a linha não pula');
  const e2 = denovo(e1, [linha]); assert.equal(e2.of.fila.length, 0); assert.equal(e2.entries[0].d, '2027-01-17');
  const y = { ...e1.entries[0], v: 35 }, e3 = { ...e1, entries: [{ ...y, ...antesDoDono(e1.entries[0], y) }] };
  assert.deepEqual([e3.entries[0].ofd, e3.entries[0].ofv], ['2027-01-18', 40]); assert.equal(denovo(e3, [linha]).of.fila.length, 0);
  assert.equal(mudarDia(e0, linha.of, '2027-01-21', { today: HOJE }), null, 'dia que ainda não chegou');
  assert.equal(mudarDia(e0, uuid(1), '2027-01-17', { today: HOJE }), null);
});

test('C5: o dia mudado enquanto falta o grupo vale na semana certa e no lançamento criado pela resposta', () => {
  const linha = L('2027-01-18', 64, 'LOJA NOVA EXEMPLO'), e0 = roda(base(), [linha]).estado, e1 = mudarDia(e0, linha.of, '2027-01-17', { today: HOJE });
  assert.deepEqual([e1.of.fila[0].d, e1.of.fila[0].bd], ['2027-01-17', '2027-01-18']); assert.equal(conferirDoc('of', e1.of).fora.length, 0);
  assert.equal(filaNaSemana(e1.of, ...SEM).conferir, 0); assert.equal(filaNaSemana(e1.of, '2027-01-11', '2027-01-17').conferir, 64);
  const e2 = responder(e1, linha.of, { tipo: 'grupo', g: 'compras' }, O5).estado;
  assert.deepEqual([e2.entries[0].d, e2.entries[0].ofd], ['2027-01-17', '2027-01-18']); assert.equal(denovo(e2, [linha]).of.fila.length, 0);
});

/* ---------- C5, revisão da Bia: o dia trocado não some com o gasto (B1) e refaz o peso da dúvida (B2) ---------- */

test('C5-B1: gasto com o dia trocado para antes do início da busca fica em "Esperam você": responder outra linha e a busca seguinte não o apagam', () => {
  const a = L('2027-01-11', 50, 'LOJA A EXEMPLO'), b = L('2027-01-12', 30, 'LOJA B EXEMPLO'), ini = { ...base().of, ini: '2027-01-11' };
  const e0 = roda(base({ of: ini }), [a, b]).estado, e1 = mudarDia(e0, a.of, '2027-01-10', { today: HOJE });
  const depois = responder(e1, b.of, { tipo: 'grupo', g: 'compras' }, O5).estado;
  assert.deepEqual(depois.of.fila.map((f) => [f.id, f.d, f.v]), [[a.of, '2027-01-10', 50]]);
  const vazia = { contas: [], revistos: [], sumiram: [], completo: true, conexoes: [], chaveGeradaEm: null, fora: [] };
  const busca = receber(depois, vazia, { today: HOJE, agora: 9000 }).estado;
  assert.deepEqual(busca.of.fila.map((f) => f.id), [a.of]);
  assert.deepEqual(responder(busca, a.of, { tipo: 'grupo', g: 'compras' }, O5).estado.entries.map((x) => x.v).sort(), [30, 50], 'a resposta vira lançamento');
  assert.equal(roda(base({ of: ini }), [L('2027-01-10', 9, 'LOJA A EXEMPLO')]).estado.of.fila.length, 0, 'o que CHEGA de antes do início segue de fora');
});

test('C5-B2: trocar o dia refaz a dúvida e o peso: sai de possível duplicado, entra em possível duplicado', () => {
  const meu = { id: 'm1', d: '2027-01-14', v: 50, g: 'compras', n: 'Loja', t: 'out' }, x = L('2027-01-17', 50, 'LOJA D EXEMPLO');
  const e0 = roda(base({ entries: [meu] }), [x]).estado; assert.equal(e0.of.fila[0].m, 'dup');
  const e1 = mudarDia(e0, x.of, '2027-01-20', { today: HOJE }); // 6 dias: até 5 ainda pergunta (DECISAO-2)
  assert.equal(e1.of.fila[0].m, 'grupo'); assert.deepEqual(filaNaSemana(e1.of, ...SEM), { conferir: 50, fora: 0, n: 1 });
  const e2 = mudarDia(e1, x.of, '2027-01-14', { today: HOJE });
  assert.equal(e2.of.fila[0].m, 'dup', 'no mesmo dia do lançamento do dono: pergunta, não casa em silêncio'); assert.deepEqual(filaNaSemana(e2.of, '2027-01-11', '2027-01-17'), { conferir: 0, fora: 50, n: 1 });
  for (const e of [e1, e2]) assert.equal(conferirDoc('of', e.of).fora.length, 0);
});

test('C5-B2, a mesma causa: plano, conta e semana fechada também dependem do dia', async () => {
  const { pergunta } = await import('./of.js'), igual = (e, id) => assert.equal(e.of.fila[0].m, pergunta(e, id, { today: HOJE }).m, 'o peso guardado é o da pergunta do painel');
  // Plano de R$ 100,00 nesta semana, gasto de R$ 130,00: pesa o gasto e o plano deixa de ser separado (C7-01). No domingo anterior não há plano: pesa só o gasto, e o plano volta a ser separado.
  const p = L('2027-01-18', 130, 'MERCADO EXEMPLO LTDA'), eP = roda(base({ plan: [{ id: 'p1', src: 'livre', name: 'Mercado', d: '2027-01-19', v: 100, g: 'mercado' }] }), [p]).estado;
  const plano = { conferir: 130, fora: 0, n: 1, planos: ['p1'] }; assert.deepEqual(filaNaSemana(eP.of, ...SEM, eP.plan), plano);
  const eP1 = mudarDia(eP, p.of, '2027-01-17', { today: HOJE }); igual(eP1, p.of); assert.deepEqual(filaNaSemana(eP1.of, '2027-01-11', '2027-01-17', eP1.plan), { conferir: 130, fora: 0, n: 1 }); assert.equal(filaNaSemana(eP1.of, ...SEM, eP1.plan).planos, undefined);
  const eP2 = mudarDia(eP1, p.of, '2027-01-18', { today: HOJE }); igual(eP2, p.of); assert.deepEqual(filaNaSemana(eP2.of, ...SEM, eP2.plan), plano, 'voltou o dia, voltou o peso');
  // Conta de R$ 240,00 que vence dia 22: longe do vencimento é gasto comum; perto, só pesa o que passa dela.
  for (const [v, peso] of [[296.4, 56.4], [240, 0], [245, 5]]) {
    const f = L('2027-01-15', v, 'CONTA LUZ E INTERNET EXEMPLO'), eF = roda(base(), [f]).estado; assert.equal(filaNaSemana(eF.of, '2027-01-11', '2027-01-17', [], eF.fixed).conferir, v);
    const eF1 = mudarDia(eF, f.of, '2027-01-20', { today: HOJE }); igual(eF1, f.of); assert.equal(filaNaSemana(eF1.of, ...SEM, [], eF1.fixed).conferir, peso); assert.equal(conferirDoc('of', eF1.of).fora.length, 0);
  }
  // Semana fechada: com o dia numa semana aberta, o gasto de grupo já ensinado volta a pesar.
  const c = base(); c.cfg.closes = { '2027-01-11': { to: 'zero', at: '2027-01-18', v: 0 } };
  const g = L('2027-01-17', 40, 'PADARIA EXEMPLO'), eG = roda(c, [g]).estado; assert.equal(eG.of.fila[0].m, 'fechada');
  const eG1 = mudarDia(eG, g.of, '2027-01-18', { today: HOJE }); igual(eG1, g.of); assert.equal(filaNaSemana(eG1.of, ...SEM).conferir, 40);
});

/* ---------- L5 (rodada calmo, F4): "Os próximos iguais ficam fora" só quando é verdade ---------- */

test('L5: a promessa de "Não é gasto" é a regra gravada: o próximo igual não vira gasto nem pergunta; onde não há regra, não promete', () => {
  const caso = (desc, k, x = {}) => {
    const e = roda(base(), [L('2027-01-19', 12, desc, x)]).estado, item = e.of.fila[0]; assert.ok(item, `${desc}: vai para a fila`);
    const s = responder(e, item.id, { tipo: 'nao', k }, { today: HOJE, agora: 6000 }).estado, promete = proximosFicamFora(s.of, item);
    const d = roda(s, [L('2027-01-20', 30, desc, x)]).estado; // a "próxima igual", com outro valor
    return [promete, d.of.fila.length === 0 && d.entries.length === s.entries.length];
  };
  assert.deepEqual(caso('BANCA EXEMPLO CENTRO', 'ig'), [true, true]);
  assert.deepEqual(caso('TED CONTA EXEMPLO', 'tr', { meu: true }), [true, true]);
  assert.deepEqual(caso('PIX ENVIADO FULANO DE TAL', 'ig', { op: 'PIX' }), [false, false], 'pagamento a pessoa não ensina');
  assert.deepEqual(caso('PAGAMENTO DE FATURA EXEMPLO', 'fa'), [false, false], 'fatura sem cartão ligado volta a perguntar');
  assert.equal(proximosFicamFora(null, null), false);
});
