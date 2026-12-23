// O que a tela do Open Finance mostra e é conta, ordem ou texto (of-tela.js), e o banco fictício da demonstração
// (?demo&banco) passando pelas mesmas funções que a conta de verdade usa (of.js). Só dados inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo, addDays, addMonths, mergeDoc, stampDoc, DEFAULT_GROUPS, payFixed } from './logic.js';
import { conferirResposta, receber, pedido, pergunta, responder, desfazer, filaNaSemana, entrouDesde, placar, emDiaAte } from './of.js';
import { conferirDoc } from './backup.js';
import { livreComFila, difPago, filaAoFechar, fraseAoFechar, problemas, bancoParou, chaveVence, lerErro, fraseErro, avisoBusca, GUIA, ERROS, SEGREDOS, mesclaOf, apagarDoBanco, demoTransacoes, respostaDemo, demoD6, DEMO_ENSINADO, DEMO_REGRAS } from './of-tela.js';

const HOJE = '2026-12-22', YM = '2026-12', SEG = '2026-12-21';
/** A demonstração de sempre (buildDemo, em app.js) no dia 22/12/2026, com o banco ainda sem nada. */
function demo(extra = {}) {
  let n = 0; const g = (d, v, grp, nome = '') => ({ id: `e${++n}`, d: addDays(SEG, d), v, g: grp, n: nome, t: 'out' });
  const cfg = { income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], ws: 1, market: 260, groups: DEFAULT_GROUPS.map((x) => ({ ...x })), closes: {}, rules: { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte', 'farmacia exemplo': 'saude', ...DEMO_REGRAS, ...(extra.rules || {}) }, fixAlias: { 'exemplo fit': 'f4' } };
  const fixed = [
    { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1700, day: 5, first: '', paid: { [YM]: HOJE } }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: 24, first: '', paid: {} },
    { id: 'f3', kind: 'assinatura', name: 'Música', v: 22, day: 8, first: '', paid: { [YM]: HOJE } }, { id: 'f4', kind: 'assinatura', name: 'Academia', v: 120, day: 10, first: '', paid: {} },
    { id: 'f5', kind: 'parcela', name: 'Notebook', v: 310, day: 15, first: addMonths(YM, -3), n: 10, paid: {} },
  ];
  const entries = [g(0, 212.4, 'mercado', 'Compra da semana'), g(0, 23.9, 'transporte'), g(1, 38, 'comida', 'Almoço'), g(1, 19.5, 'transporte'), { id: 'in1', d: addDays(SEG, 1), v: 80, g: '', n: 'Reembolso', t: 'in' },
    g(-7, 42.5, 'comida', 'Almoço'), g(-6, 23.9, 'transporte'), g(-5, 118, 'lazer', 'Show'), g(-4, 187.4, 'casa', 'Conserto da torneira'), g(-3, 89.5, 'saude', 'Farmácia'), g(-2, 130, 'compras', 'Tênis')];
  const plan = [{ id: 'p1', src: 'aranda', ref: 1, name: 'Cinema com a turma', d: addDays(HOJE, 1), v: 70, g: 'lazer' }, { id: 'm1', src: 'manga', ref: addDays(HOJE, 3), name: 'Ida ao mercado', d: addDays(HOJE, 3), v: 260, g: 'mercado' }];
  return { cfg, fixed, goals: [], plan, entries, of: { ini: addDays(HOJE, -30), cur: {}, fila: [], visto: {}, esp: {}, rend: { ...(extra.rend || {}) }, nao: {}, plc: {} } };
}
const buscar = (e, variante) => {
  const conf = conferirResposta(respostaDemo(HOJE, pedido(e, { today: HOJE }), { ws: 1, parcela: e.fixed.find((f) => f.id === 'f5'), variante }), { today: HOJE });
  return { conf, ...receber(e, conf, { today: HOJE, agora: Date.parse(`${HOJE}T12:00:00Z`) }) };
};
const motivos = (e) => e.of.fila.reduce((a, f) => ({ ...a, [f.m]: (a[f.m] || 0) + 1 }), {});

test('banco fictício: a resposta passa inteira pelo validador estrito e nada é recusado', () => {
  const r = buscar(demo());
  assert.equal(r.conf.erro, '');
  assert.deepEqual(r.conf.fora, []);
  assert.equal(r.conf.contas.reduce((a, c) => a + c.itens.length, 0), demoTransacoes(HOJE, { parcela: demo().fixed[4] }).filter((t) => t.lote === 1).length);
});

test('banco fictício, primeira busca: 20 entram sozinhos e 15 esperam; a hora do banco fica guardada', () => {
  const r = buscar(demo()), e = r.estado;
  assert.deepEqual(motivos(e), { entrada: 1, grupo: 11, pessoa: 1, meu: 1, dup: 1 });
  assert.equal(entrouDesde(e).length, 20); assert.deepEqual(placar(e.of, YM), { sozinho: 20, perguntou: 15 });
  assert.equal(e.of.ate, `${HOJE}T09:00:00.000Z`); assert.equal(conferirDoc('of', e.of).fora.length, 0);
});

test('medição da demonstração: 15 lançamentos com dúvida somem com 9 respostas; a mesma dúvida não volta', () => {
  let e = buscar(demo()).estado, respostas = 0;
  const GRUPO = { 'mercado exemplo ltda': 'mercado', 'app transporte exemplo': 'transporte', 'restaurante exemplo': 'comida', 'show de bola pneus': 'transporte' };
  while (e.of.fila.length && respostas < 50) {
    const q = pergunta(e, e.of.fila[0].id, { today: HOJE }), f = q.item;
    const resp = q.m === 'entrada' ? { tipo: 'renda', inc: 'i', modo: 'confirmar' } : q.m === 'meu' ? { tipo: 'nao', k: 'tr' } : q.m === 'dup' ? { tipo: 'mesmo', entry: q.sug.entries[0] }
      : { tipo: 'grupo', g: GRUPO[Object.keys(GRUPO).find((k) => f.n.toLowerCase().startsWith(k))] || 'outros' };
    const r = responder(e, f.id, resp, { today: HOJE, agora: 1 }); assert.ok(r, `resposta aceita para ${q.m}`);
    e = r.estado; respostas++;
  }
  assert.equal(respostas, 9);
  // A conta paga acima do normal guarda o valor pago: "R$ 4,90 acima do normal".
  const f4 = e.fixed.find((f) => f.id === 'f4'); assert.equal(difPago(f4, Object.keys(f4.paid)[0]), 4.9);
  // Segunda busca ("Buscar agora"): a padaria entra sozinha, a livraria e a conta de luz com valor diferente perguntam.
  const r2 = buscar(e);
  assert.deepEqual(motivos(r2.estado), { grupo: 1, fixa_valor: 1 });
  assert.equal(r2.resumo.entrou, 1);
  // Terceira busca: nada novo, nada muda.
  const r3 = buscar(r2.estado);
  assert.equal(r3.resumo.recebidos, 0);
  assert.deepEqual(r3.estado.entries, r2.estado.entries);
  // Descrição com HTML chega como texto, igual ao que o banco mandou (quem põe na tela usa esc).
  assert.ok(r2.estado.entries.some((x) => x.n === '<b>BAR</b> <img src=x onerror=alert(1)> EXEMPLO'));
});

test('banco fictício já ensinado: o que foi ensinado entra sozinho e ficam 5 para conferir', () => {
  const r = buscar(demo({ ...DEMO_ENSINADO })), e = r.estado;
  assert.deepEqual(motivos(e), { grupo: 2, pessoa: 1, meu: 1, dup: 1 });
  const s = r.resumo;
  assert.equal(s.recebidos, 35);
  assert.equal(s.entrou + s.casou + s.fixas + s.planos + s.renda + s.naoGasto + s.estornos, 30);
  assert.deepEqual(placar(e.of, YM), { sozinho: 30, perguntou: 5 });
  // O que entrou aparece para o dono, do mais novo para o mais antigo, e cada item pode ser desfeito.
  const novos = entrouDesde(e);
  assert.ok(novos.length >= 28);
  const um = novos.find((x) => x.tipo === 'fixa'), d = desfazer(e, um.id);
  assert.ok(d.of.fila.some((f) => f.id === um.id && f.m === 'desfeito'));
});

test('banco fictício, autorização vencida: nada é lido, a conexão pede ação e não vira "sem gasto"', () => {
  const r = buscar(demo(), 'vencido');
  assert.equal(r.resumo.recebidos, 0);
  assert.deepEqual(problemas(r.conf.conexoes).map((p) => p.tipo), ['venceu']);
  assert.equal(emDiaAte(r.conf.conexoes), '2026-12-13T09:00:00.000Z', 'o banco segue contado até a última vez que atualizou');
});

test('D6 na demonstração (?demo=d6): livre 155,10, com 114,90 a conferir e 500,00 fora da conta', () => {
  const d = demoD6(HOJE), ctx = { cfg: { income: d.income, ws: 1, closes: {} }, fixed: [], goals: [], plan: d.plan, entries: d.entries };
  const w = weekInfo(ctx, HOJE, HOJE), fq = filaNaSemana(d.of, w.start, w.end, d.plan), L = livreComFila(w, fq);
  assert.deepEqual([w.allow, w.spent, w.reserved, w.free], [700, 310, 120, 270]);
  assert.deepEqual([L.free, L.conferir, L.fora], [155.1, 114.9, 500]);
  assert.equal(L.perDay, Math.round((155.1 / w.daysLeft) * 100) / 100);
  for (const f of d.of.fila) assert.equal(conferirDoc('of', { fila: [f] }).fora.length, 0, 'o item da fila fictícia tem o formato do validador');
});

test('fixa paga com valor diferente: quanto ficou acima ou abaixo do normal', () => {
  const f = { id: 'f', kind: 'conta', name: 'Aluguel', v: 1200, day: 5 };
  assert.equal(difPago(payFixed([f], [{ id: 'f', ym: YM, d: HOJE, v: 1260 }])[0], YM), 60);
  assert.equal(difPago(payFixed([f], [{ id: 'f', ym: YM, d: HOJE, v: 1180.5 }])[0], YM), -19.5);
  assert.equal(difPago(payFixed([f], [{ id: 'f', ym: YM, d: HOJE }])[0], YM), 0);
  assert.equal(difPago({ ...f, pv: { __proto__: 9 } }, 'constructor'), 0);
});

test('situação dos bancos: contado até a atualização mais antiga, inclusive de quem venceu; aviso da chave 30 dias antes', () => {
  const c = (banco, situacao, motivo, em) => ({ con: 'cccccccccccc', banco, situacao, motivo, bancoAtualizouEm: em, consentimentoVence: null, contas: [] });
  assert.equal(emDiaAte([c('A', 'ok', '', '2026-12-21T21:00:00.000Z'), c('B', 'ok', '', '2026-12-20T09:00:00.000Z'), c('C', 'reconectar', 'venceu', '2026-12-01T09:00:00.000Z'), c('D', 'semdado', '', null)]), '2026-12-01T09:00:00.000Z');
  assert.equal(emDiaAte([]), null); assert.equal(emDiaAte(null), null);
  assert.deepEqual(problemas([c('A', 'ok', 'parcial', null), c('B', 'reconectar', 'revogado', null), c('C', 'sumiu', '', null), c('D', 'reconectar', '', null)]).map((p) => p.tipo), ['revogado', 'sumiu', 'reconectar']);
  // Chave gerada depois de 24/11/2026 (a regra dos 180 dias; a das chaves mais antigas tem teste próprio, OF-C07).
  const cv = chaveVence('2026-11-25', '2027-05-18'); assert.deepEqual([cv.em, cv.dias, cv.avisar], ['2027-05-24', 6, true]);
  assert.equal(chaveVence('2026-12-01', HOJE).avisar, false);
  assert.equal(chaveVence(null, HOJE), null);
});

test('erro da função: só código nosso e nome de segredo conhecido chegam à tela; texto de fora nunca', () => {
  const hostil = '<img src=x onerror=alert(1)>';
  assert.deepEqual(lerErro(503, { erro: 'nao_configurado', msg: hostil, falta: ['PLUGGY_CLIENT_ID', hostil, 'OUTRO'], formato: ['API_KEY_PLUGGY', 7] }), { erro: 'nao_configurado', falta: ['PLUGGY_CLIENT_ID'], formato: ['API_KEY_PLUGGY'] });
  assert.equal(fraseErro(lerErro(503, { erro: 'nao_configurado', falta: ['PLUGGY_CLIENT_ID'], formato: ['API_KEY_PLUGGY'] })), `Falta completar a ligação do banco. No guia de ligar o banco, preencha na tabela: item 2. Confira o item 1 da tabela do guia: o valor não serve. ${GUIA}`);
  assert.deepEqual(lerErro(502, { erro: hostil }), { erro: 'pluggy_fora', falta: [], formato: [] });
  assert.deepEqual([0, 401, 403, 404, 429, 500].map((s) => lerErro(s, null).erro), ['sem_rede', 'sem_sessao', 'nao_e_o_dono', 'sem_funcao', 'devagar', 'pluggy_fora']);
  assert.equal(lerErro(400, { erro: 'constructor' }).erro, 'pluggy_fora');
  assert.deepEqual(lerErro(502, { erro: 'chave_vencida', falta: ['REAL_ORIGEM'] }), { erro: 'chave_vencida', falta: [], formato: [] });
  for (const k of Object.keys(ERROS)) assert.ok(!/[<>]/.test(fraseErro({ erro: k })) && fraseErro({ erro: k }).length > 20, k);
  assert.equal(fraseErro({ erro: hostil }), '');
  assert.equal(SEGREDOS.length, 6);
  // F3: nenhuma frase traz termo técnico nem nome de segredo; o número é o do guia (OPEN-FINANCE.md, seção 10).
  const TEC = /supabase|segredo|OPEN-FINANCE|PLUGGY_|API|_|servidor|função|Client/;
  for (const k of Object.keys(ERROS)) assert.doesNotMatch(fraseErro({ erro: k }), TEC, k);
  const f3 = fraseErro(lerErro(503, { erro: 'nao_configurado', falta: ['PLUGGY_ITEM_IDS', 'API_KEY_PLUGGY', 'REAL_ORIGEM'] })); assert.match(f3, /^Falta completar a ligação do banco\. No guia de ligar o banco, preencha na tabela: itens 1, 3 e 5\./); assert.doesNotMatch(f3, TEC);
  for (const tipo of ['venceu', 'revogado', 'reconectar', 'sumiu', 'x']) assert.doesNotMatch(avisoBusca({ contas: 2, lidas: 0, problemas: [{ tipo }] }), TEC, tipo);
});

test('mescla do documento `of`: chave apagada de um mapa não volta da conta; a fila segue a mescla comum', () => {
  const t0 = 1000, id = '00000000-0000-4000-8000-000000000001';
  const conta = stampDoc(undefined, { ini: '2026-12-01', fila: [], visto: { [id]: { d: HOJE, v: 10, k: 'fx', n: 'X', a: 1 } }, esp: {} }, t0);
  // Neste aparelho o dono desfez: a anotação sai e o item vai para a fila.
  const aqui = stampDoc(conta, { ...conta, visto: {}, fila: [{ id, d: HOJE, v: 10, t: 'out', n: 'X', m: 'desfeito', ref: '', tp: 'conta', st: 'ok', fx: 1 }] }, t0 + 5);
  const comum = mergeDoc(aqui, conta);
  assert.ok(Object.hasOwn(comum.visto, id), 'a mescla comum traz a chave de volta (é o defeito)');
  for (const m of [mesclaOf(mergeDoc(aqui, conta), aqui, conta), mesclaOf(mergeDoc(conta, aqui), conta, aqui)]) {
    assert.deepEqual(m.visto, {}, 'com o ajuste, o mapa vale o do lado que mexeu por último');
    assert.equal(m.fila.length, 1);
  }
  // Sem mudança no mapa de nenhum lado (mesmo carimbo), nada muda.
  assert.deepEqual(mesclaOf(mergeDoc(conta, conta), conta, conta), mergeDoc(conta, conta));
  // Mapa que só existe do lado mais novo entra; mapa apagado inteiro do lado mais novo sai.
  const semEsp = stampDoc(aqui, (({ esp, ...r }) => r)(aqui), t0 + 9);
  assert.equal(Object.hasOwn(mesclaOf(mergeDoc(semEsp, conta), semEsp, conta), 'esp'), false);
  assert.equal(mesclaOf(null, aqui, conta), null);
});

test('OF-C04b (era pendente, corrigido em of.js): "é o mesmo que eu lancei" em outro dia não vira "o banco mudou" na busca seguinte', () => {
  let e = buscar(demo({ ...DEMO_ENSINADO })).estado;
  const dup = e.of.fila.find((f) => f.m === 'dup'), q = pergunta(e, dup.id, { today: HOJE });
  e = responder(e, dup.id, { tipo: 'mesmo', entry: q.sug.entries[0] }, { today: HOJE, agora: 5 }).estado;
  assert.equal(buscar(e).estado.of.fila.filter((f) => f.m === 'mudou').length, 0);
});

test('apagar o que veio do banco: sai o que o banco criou, fica o que é do dono, a busca desliga', () => {
  const e0 = demo({ ...DEMO_ENSINADO }), e = buscar(e0).estado, a = apagarDoBanco(e);
  assert.ok(e.entries.some((x) => x.of && !x.ofm) && e.entries.some((x) => x.ofm));
  assert.deepEqual(a.entries, e0.entries, 'os lançamentos voltam a ser só os do dono, sem marca do banco');
  assert.deepEqual([a.of.ini, a.of.ate, a.of.fila, a.of.visto, a.of.cur, a.of.rend, a.of.nao, a.of.plc], ['', '', [], {}, {}, {}, {}, {}]);
  assert.equal(conferirDoc('of', a.of).fora.length, 0);
  assert.ok(a.fixed.some((f) => f.id === 'f4' && Object.keys(f.paid).length), 'fixa paga continua paga');
  assert.equal(JSON.stringify(a).includes('00000000-0000-4000-8000'), false, 'nenhum id de transação do banco sobra');
  // Depois de apagar, o pedido seguinte não leva nada do que foi apagado.
  assert.deepEqual(pedido(a, { today: HOJE }).rever, []);
});

// OF-R6 (decisão 7): antes de fechar a semana, o que veio do banco com data nela e ainda espera o dono.
test('OF-R6: o aviso de antes de fechar conta só a fila da semana e soma saídas e entradas à parte', () => {
  const brl = (n) => `R$ ${n.toFixed(2).replace('.', ',')}`;
  const fila = [
    { id: 'a', d: '2026-12-18', v: 500, t: 'out', m: 'meu' }, { id: 'b', d: '2026-12-20', v: 130, t: 'out', m: 'mesmo' },
    { id: 'c', d: '2026-12-13', v: 64, t: 'out', m: 'grupo' }, { id: 'd', d: '2026-12-21', v: 9, t: 'out', m: 'grupo' }, // fora da semana de 14 a 20
  ];
  const a = filaAoFechar({ fila }, '2026-12-14', '2026-12-20');
  assert.deepEqual(a, { n: 2, nSai: 2, sai: 630, nEntra: 0, entra: 0 });
  assert.equal(fraseAoFechar(a, brl), 'Há 2 lançamentos do banco desta semana para conferir, somando R$ 630,00.');
  // um só; centavos que em ponto flutuante dariam 0,30000000000000004
  const um = filaAoFechar({ fila: [{ id: 'a', d: '2026-12-14', v: 0.1, t: 'out' }, { id: 'b', d: '2026-12-14', v: 0.2, t: 'out' }] }, '2026-12-14', '2026-12-20');
  assert.equal(um.sai, 0.3);
  assert.equal(fraseAoFechar(filaAoFechar({ fila: [fila[1]] }, '2026-12-14', '2026-12-20'), brl), 'Há 1 lançamento do banco desta semana para conferir, de R$ 130,00.');
  // entrada não se soma com saída
  const misto = filaAoFechar({ fila: [{ id: 'a', d: '2026-12-15', v: 84.9, t: 'out', m: 'grupo' }, { id: 'b', d: '2026-12-16', v: 200, t: 'in', m: 'entrada' }] }, '2026-12-14', '2026-12-20');
  assert.deepEqual(misto, { n: 2, nSai: 1, sai: 84.9, nEntra: 1, entra: 200 });
  assert.equal(fraseAoFechar(misto, brl), 'Há 2 lançamentos do banco desta semana para conferir, somando R$ 84,90 em saídas e R$ 200,00 em entradas.');
  assert.equal(fraseAoFechar(filaAoFechar({ fila: [{ id: 'b', d: '2026-12-16', v: 200, t: 'in' }] }, '2026-12-14', '2026-12-20'), brl), 'Há 1 lançamento do banco desta semana para conferir, de R$ 200,00 em entradas.');
  assert.equal(fraseAoFechar(a, brl, false), 'Há 2 lançamentos desta semana para conferir, somando R$ 630,00.'); // só o que o dono lançou: não fala em banco
  // nada na semana, documento vazio ou estragado: sem aviso
  for (const of of [null, {}, { fila: null }, { fila: [null, { d: 'x', v: 1 }, { d: '2026-12-15', v: NaN }, { d: '2026-12-15' }] }, { fila: [fila[2]] }]) {
    const z = filaAoFechar(of, '2026-12-14', '2026-12-20'); assert.equal(z.n, 0); assert.equal(fraseAoFechar(z, brl), '');
  }
});

test('C5-T1 e T4: banco que parou não é o mesmo que banco esperando; a demonstração não lista gasto depois do dia contado', () => {
  for (const [variante, dia, parou] of [['vencido', '2026-12-12', true], ['espera', '2026-12-19', false]]) {
    const e = demo(), pede = (v) => conferirResposta(respostaDemo(HOJE, pedido(e, { today: HOJE }), { ws: 1, variante: v }), { today: HOJE });
    const lote = pede(variante === 'vencido' ? 'antes' : variante), itens = lote.contas.flatMap((c) => c.itens);
    assert.ok(itens.length > 5); assert.ok(itens.every((t) => t.d <= dia), `${variante}: tudo até ${dia}`);
    const c = pede(variante).conexoes; assert.equal(bancoParou(c), parou); assert.equal(emDiaAte(c).slice(0, 10), addDays(dia, 1));
  }
  const con = (situacao, motivo = '') => [{ con: 'x', banco: 'X', situacao, motivo }];
  for (const s of ['atrasado', 'semdado', 'ok', 'atualizando']) assert.equal(bancoParou(con(s)), false, s);
  assert.equal(bancoParou(con('reconectar', 'revogado')), true); assert.equal(bancoParou(null), false);
});
