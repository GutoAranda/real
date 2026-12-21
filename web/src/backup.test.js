import test from 'node:test';
import assert from 'node:assert/strict';
import { exportarTudo, restaurar, aplicarCopia, lancamentosCsv, FORMATO } from './backup.js';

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
