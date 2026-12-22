import test from 'node:test';
import assert from 'node:assert/strict';
import { exportarTudo, restaurar, aplicarCopia, lancamentosCsv, conferirDoc, FORMATO } from './backup.js';

// Dados fictícios.
const docs = () => ({
  cfg: { ws: 1, market: 260, income: [{ id: 'i1', name: 'Salário', v: 3100, day: 5 }], groups: [{ id: 'mercado', name: 'Mercado', c: '--g1' }, { id: 'lazer', name: 'Lazer', c: '--g6' }], rules: { 'padaria bom dia': 'mercado' }, fu: { market: 1000 } },
  fixed: { items: [{ id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200.5, day: 5, paid: { '2026-12': '2026-12-05' }, u: 1000 }], del: { f0: 900 }, u: 1000 },
  goals: { items: [{ id: 'g1', name: 'Reserva', target: 6000, saved: 1250.75, pm: 300, log: [{ d: '2026-12-01', v: 300 }] }] },
  plan: { items: [] },
  'm-2026-11': { entries: [{ id: 'a', d: '2026-11-30', v: 0.1, g: 'mercado', n: '', t: 'out' }] },
  'm-2026-12': { entries: [{ id: 'b', d: '2026-12-01', v: 0.2, g: 'lazer', n: 'Cinema; sessão "das 8"', t: 'out' }, { id: 'c', d: '2026-12-02', v: 80, g: '', n: 'Reembolso', t: 'in' }] },
});

test('cópia: ida e volta devolve documentos idênticos', () => {
  const texto = exportarTudo(docs(), { quando: '2026-12-21T12:00:00.000Z' });
  const r = restaurar(texto);
  assert.equal(r.ok, true);
  assert.deepEqual(r.docs, docs());
  assert.equal(r.feito, '2026-12-21T12:00:00.000Z');
  assert.equal(JSON.parse(texto).formato, FORMATO);
  assert.equal(exportarTudo(r.docs, { quando: '2026-12-21T12:00:00.000Z' }), texto); // estável
  // Documento vazio fica de fora; restaurar sobre o mesmo estado não tem nada a gravar.
  assert.deepEqual(Object.keys(JSON.parse(exportarTudo({ cfg: null, plan: { items: [] } })).docs), ['plan']);
  assert.deepEqual(aplicarCopia(docs(), r.docs), {});
});

test('cópia: arquivo estranho é recusado com mensagem e sem alterar o estado', () => {
  const estado = docs(), antes = JSON.stringify(estado);
  const ok = JSON.parse(exportarTudo(docs()));
  const casos = [
    'isto não é json', '', '[]', '{"app":"outro","formato":1,"docs":{}}',
    JSON.stringify({ ...ok, formato: FORMATO + 1 }), JSON.stringify({ ...ok, formato: 'um' }), JSON.stringify({ ...ok, docs: null }), JSON.stringify({ ...ok, docs: {} }),
    JSON.stringify({ ...ok, docs: { ...ok.docs, senha: { items: [] } } }),
    JSON.stringify({ ...ok, docs: { ...ok.docs, fixed: { items: 'x' } } }),
    JSON.stringify({ ...ok, docs: { ...ok.docs, fixed: { items: [{ name: 'sem id' }] } } }),
    JSON.stringify({ ...ok, docs: { ...ok.docs, 'm-2026-12': { entries: [{ id: 'z', d: '2026-11-30', v: 1 }] } } }), // data fora do mês
    JSON.stringify({ ...ok, docs: { ...ok.docs, 'm-2026-12': { entries: [{ id: 'z', d: '2026-12-30', v: 'dez' }] } } }),
    JSON.stringify({ ...ok, docs: { ...ok.docs, 'm-2026-13': { entries: [] } } }),
  ];
  for (const c of casos) {
    const r = restaurar(c);
    assert.equal(r.ok, false, c.slice(0, 60));
    assert.ok(r.erro.length > 20 && !/undefined|\[object/.test(r.erro), r.erro);
    // O que a tela faz: só aplica se ok. O estado segue igual.
    const novo = r.ok ? aplicarCopia(estado, r.docs) : {};
    assert.deepEqual(novo, {});
  }
  assert.match(restaurar(JSON.stringify({ ...ok, formato: FORMATO + 1 })).erro, /versão mais nova/);
  assert.equal(JSON.stringify(estado), antes);
});

test('cópia: restaurar substitui o que mudou e esvazia o mês que não existia na cópia', () => {
  const copia = restaurar(exportarTudo(docs())).docs;
  const hoje = docs();
  hoje['m-2026-12'].entries.pop(); // apagou um lançamento depois da cópia
  hoje['m-2027-01'] = { entries: [{ id: 'n', d: '2027-01-02', v: 9, g: 'lazer', t: 'out' }] }; // mês novo depois da cópia
  const antes = JSON.stringify(hoje);
  const gravar = aplicarCopia(hoje, copia);
  assert.deepEqual(Object.keys(gravar).sort(), ['m-2026-12', 'm-2027-01']);
  assert.equal(gravar['m-2026-12'].entries.length, 2);
  assert.deepEqual(gravar['m-2027-01'], { entries: [] });
  assert.equal(JSON.stringify(hoje), antes);
});

test('CSV dos lançamentos de um período', () => {
  const d = docs(), entries = [...d['m-2026-11'].entries, ...d['m-2026-12'].entries, { id: 'd', d: '2026-12-03', v: 1234.5, g: 'sumiu', n: '=SOMA(A1)', t: 'out', x: 1 }];
  const csv = lancamentosCsv(entries, { de: '2026-12-01', ate: '2026-12-31', grupos: d.cfg.groups });
  assert.deepEqual(csv.replace('\uFEFF', '').trim().split('\r\n'), [
    'data;tipo;valor;grupo;anotação;origem',
    '2026-12-01;gasto;0,20;Lazer;"Cinema; sessão ""das 8""";manual',
    '2026-12-02;entrada;80,00;;Reembolso;manual',
    "2026-12-03;gasto;1234,50;sumiu;'=SOMA(A1);extrato",
  ]);
  assert.equal(lancamentosCsv(entries).trim().split('\r\n').length, 5); // sem período: tudo
  assert.equal(lancamentosCsv([], {}).trim(), '\uFEFFdata;tipo;valor;grupo;anotação;origem'.trim());
});

/* ---------- validação estrita do que entra ---------- */

// Uma cópia válida com um pouco de tudo que o app grava (dados fictícios).
const cheia = () => ({
  ...docs(),
  cfg: { ...docs().cfg, closes: { '2026-12-07': { to: 'goal', v: 12.5, at: '2026-12-14', goal: 'g1' }, '2026-11-30': null }, fixAlias: { 'enel distribuicao': 'f1' }, rules: { 'padaria bom dia': 'mercado', 'regra apagada': null } },
  fixed: { items: [
    { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1200.5, day: 5, first: '', paid: { '2026-12': '2026-12-05' }, task: { '2026-12': 4521 }, off: false, u: 1000 },
    { id: 'f2', kind: 'parcela', name: 'Geladeira', v: 33.33, v1: 33.34, total: 100, n: 3, first: '2026-12', day: 21, inWeek: true, buy: 'c1', paid: {} },
  ], del: { f0: 900 }, u: 1000 },
  plan: { items: [{ id: 'p1', src: 'aranda', ref: 4522, name: 'Cinema', d: '2026-12-23', v: 70, g: 'lazer' }, { id: 'p2', src: 'manga', ref: '2026-12-26', name: 'Ida ao mercado', d: '2026-12-26', v: 260, g: 'mercado', n: 12, done: false }, { id: 'p3', src: 'livre', name: 'Presente', d: '2026-12-24', v: 0, g: 'lazer' }] },
});
const recusa = (muda) => { const d = cheia(); muda(d); return restaurar(exportarTudo(d)); };

test('validação: a cópia válida com tudo que o app grava passa e volta idêntica', () => {
  const r = restaurar(exportarTudo(cheia()));
  assert.equal(r.ok, true, r.erro);
  assert.deepEqual(r.docs, cheia());
  for (const [id, d] of Object.entries(cheia())) { const c = conferirDoc(id, d); assert.deepEqual([c.erro, c.fora], ['', []], id); assert.equal(c.doc, d); } // certo: devolve o próprio documento
});

test('validação: os cinco casos da auditoria são recusados com mensagem', () => {
  const casos = {
    'a) HTML no id': (d) => { d.fixed.items[0].id = '"><img src=x onerror=alert(1)>'; },
    'b) first numérico': (d) => { d.fixed.items[1].first = 202612; },
    'c) cfg.groups vazio': (d) => { d.cfg.groups = []; },
    'd) day com HTML': (d) => { d.fixed.items[0].day = '<b>5</b>'; },
  };
  for (const [nome, muda] of Object.entries(casos)) {
    const r = recusa(muda);
    assert.equal(r.ok, false, nome);
    assert.match(r.erro, /Nada foi alterado/, nome);
    assert.ok(!/[<>]|undefined|\[object/.test(r.erro), `${nome}: ${r.erro}`); // a mensagem nunca repete o conteúdo ruim
  }
  // e) documento m-2026-21 (mês que não existe)
  const o = JSON.parse(exportarTudo(cheia())); o.docs['m-2026-21'] = { entries: [{ id: 'z', d: '2026-21-12', v: 1 }] };
  const r = restaurar(JSON.stringify(o));
  assert.equal(r.ok, false); assert.match(r.erro, /não conhece/);
  const h = JSON.parse(exportarTudo(cheia())); h.docs['<script>'] = { items: [] };
  assert.ok(!/[<>]/.test(restaurar(JSON.stringify(h)).erro));
});

test('validação: cada campo tem formato fechado', () => {
  const ruins = [
    (d) => { d['m-2026-12'].entries[0].id = 'a b'; }, (d) => { d['m-2026-12'].entries[0].id = 'x'.repeat(41); }, (d) => { d['m-2026-12'].entries[0].id = 7; },
    (d) => { d['m-2026-12'].entries[0].d = '2026-12-32'; }, (d) => { d['m-2026-11'].entries[0].d = '2026-11-31'; }, // dia que não existe
    (d) => { d['m-2026-12'].entries[0].v = 1e12; }, (d) => { d['m-2026-12'].entries[0].v = -1; }, (d) => { d['m-2026-12'].entries[0].v = '12'; },
    (d) => { d['m-2026-12'].entries[0].n = 'x'.repeat(201); }, (d) => { d['m-2026-12'].entries[0].g = '<i>'; }, (d) => { d['m-2026-12'].entries[0].t = 'saida'; },
    (d) => { d['m-2026-12'].entries[1].id = 'b'; }, // id repetido
    (d) => { d.fixed.items[0].kind = 'boleto'; }, (d) => { d.fixed.items[0].day = 32; }, (d) => { d.fixed.items[0].day = 0; }, (d) => { d.fixed.items[1].n = 421; }, (d) => { d.fixed.items[1].n = '3'; },
    (d) => { d.fixed.items[1].first = '2026-13'; }, (d) => { d.fixed.items[0].paid = { '2026-12-05': '2026-12-05' }; }, (d) => { d.fixed.items[0].paid = { '2026-12': '<b>' }; },
    (d) => { d.fixed.items[0].task = { '2026-12': 'a b' }; }, (d) => { d.fixed.items[0].task = { dezembro: 1 }; }, (d) => { d.fixed.items[1].total = -1; }, (d) => { d.fixed.items[1].v1 = '33,34'; },
    (d) => { d.fixed.items[0].name = 'x'.repeat(201); }, (d) => { d.fixed.items[0].name = { toString: 1 }; },
    (d) => { d.goals.items[0].target = NaN; }, (d) => { d.goals.items[0].saved = -5; }, (d) => { d.goals.items[0].pm = '300'; }, (d) => { d.goals.items[0].due = '2026-02-30'; }, (d) => { d.goals.items[0].log = [{ d: 'ontem', v: 1 }]; },
    (d) => { d.plan.items[0].ref = '<x>'; }, (d) => { d.plan.items[1].ref = 12; }, (d) => { d.plan.items[0].d = '2026-12'; }, (d) => { d.plan.items[0].v = -70; }, (d) => { d.plan.items[0].src = 'outro'; }, (d) => { d.plan.items[1].n = 1e9; },
    (d) => { d.cfg.ws = 7; }, (d) => { d.cfg.ws = '1'; }, (d) => { d.cfg.market = -1; }, (d) => { d.cfg.groups[0].c = 'red;background:url(x)'; }, (d) => { d.cfg.groups = [{ id: '<b>', name: 'x' }]; },
    (d) => { d.cfg.income[0].day = 40; }, (d) => { d.cfg.income[0].v = '3100'; }, (d) => { d.cfg.rules = { ok: '<b>' }; }, (d) => { d.cfg.closes = { '2026-12-07': { to: 'longe' } }; }, (d) => { d.cfg.closes = { hoje: null }; },
    (d) => { d.fixed.del = { '<b>': 1 }; }, (d) => { d.fixed.u = 'agora'; }, (d) => { d.cfg.fu = { market: 'x' }; },
  ];
  ruins.forEach((muda, i) => { const r = recusa(muda); assert.equal(r.ok, false, `caso ${i}: ${muda}`); assert.ok(r.erro.length > 20 && !/undefined|\[object/.test(r.erro), r.erro); });
  // Limites que servem: dia 31, 420 parcelas, teto do valor, id com 40 caracteres, tarefa com id de texto, campo desconhecido.
  const bons = [(d) => { d.fixed.items[0].day = 31; }, (d) => { d.fixed.items[1].n = 420; }, (d) => { d['m-2026-12'].entries[0].v = 9999999.99; }, (d) => { d['m-2026-12'].entries[0].id = 'x'.repeat(40); },
    (d) => { d.fixed.items[0].task = { '2026-12': 'a1b2-c3' }; }, (d) => { d.goals.items[0].novo = { qualquer: ['coisa'] }; }, (d) => { delete d.cfg.groups; }, (d) => { d['m-2028-02'] = { entries: [{ id: 'bi', d: '2028-02-29', v: 1 }] }; }];
  bons.forEach((muda, i) => assert.equal(recusa(muda).ok, true, `bom ${i}`));
});

test('validação ao ler a conta e o aparelho: o item ruim sai, o resto fica e nada trava', () => {
  const d = cheia();
  d.fixed.items.push({ id: '<img src=x>', kind: 'conta', name: 'Ruim', v: 1 }, { id: 'f9', kind: 'conta', name: 'Dia ruim', v: 10, day: '<b>' });
  const c = conferirDoc('fixed', d.fixed);
  assert.equal(c.erro, '');
  assert.deepEqual(c.doc.items.map((f) => f.id), ['f1', 'f2']);
  assert.deepEqual(c.fora.map((f) => [f.onde, f.id]), [['items', ''], ['items', 'f9']]); // o id ruim não é repetido
  assert.equal(d.fixed.items.length, 4); // não altera o que recebeu
  assert.deepEqual(c.doc.del, { f0: 900 });
  // cfg: grupos vazios, campo e registros ruins saem; o resto fica. Quem lê usa os grupos de fábrica.
  const g = conferirDoc('cfg', { ...d.cfg, groups: [], ws: 9, rules: { boa: 'mercado', ruim: 5 }, market: 260 });
  assert.equal(g.erro, ''); assert.equal('groups' in g.doc, false); assert.equal('ws' in g.doc, false);
  assert.deepEqual(g.doc.rules, { boa: 'mercado' }); assert.equal(g.doc.market, 260); assert.equal(g.fora.length, 3);
  // mês: lançamento com data impossível sai; documento inteiro que não serve dá erro, sem exceção.
  const m = conferirDoc('m-2026-02', { entries: [{ id: 'a', d: '2026-02-28', v: 1 }, { id: 'b', d: '2026-02-31', v: 1 }] });
  assert.deepEqual(m.doc.entries.map((e) => e.id), ['a']);
  for (const [id, x] of [['m-2026-21', { entries: [] }], ['fixed', null], ['fixed', []], ['fixed', { items: 'x' }], ['m-2026-12', {}], [null, {}], ['__proto__', {}], ['cfg', 'texto']]) {
    const r = conferirDoc(id, x); assert.ok(r.erro, String(id)); assert.equal(r.doc, null);
  }
});

test('cópia: dois grupos com o mesmo nome são recusados (sem diferenciar maiúsculas nem espaços)', () => {
  const com = (groups) => exportarTudo({ ...docs(), cfg: { ...docs().cfg, groups } }, { quando: '2026-12-21T12:00:00.000Z' });
  const r = restaurar(com([{ id: 'mercado', name: 'Mercado', c: '--g1' }, { id: 'x1', name: ' mercado ', c: '--g2' }]));
  assert.equal(r.ok, false); assert.match(r.erro, /dois grupos de gasto com o mesmo nome/);
  assert.equal(restaurar(com([{ id: 'mercado', name: 'Mercado', c: '--g1' }, { id: 'x1', name: 'Mercado 2', c: '--g2' }])).ok, true);
  // Cópia sem cfg continua valendo: a configuração atual é mantida (aplicarCopia).
  const { cfg, ...semCfg } = docs(); assert.equal(restaurar(exportarTudo(semCfg)).ok, true);
});
