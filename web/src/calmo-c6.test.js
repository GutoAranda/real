// Ordem C6 (rodada "calmo"): o Aranda passa a gravar no documento `plan` o custo que a pessoa digita na tarefa
// (INTEGRACAO.md, item R5). Aqui fica travado o lado do Real: o item que o Aranda grava é aceito como está, entra na
// conta da semana, e a mescla entre aparelhos não o perde, não o duplica e não o ressuscita depois de apagado.
// Os documentos abaixo são, campo por campo, o que `aplicarCustos` do Aranda produz (web/src/data/real.js de lá, travado
// em web/src/data/real-custo.test.js). Dados fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferirDoc } from './backup.js';
import { holds, idDaTarefa, mergeDoc, pending, reconcile, stampDoc, umPorRef } from './logic.js';

const T0 = 1_800_000_000_000;
// Como o Aranda grava um custo novo: sem grupo (`g`), `ref` numérico (o id da tarefa), `u` = hora da gravação.
const DO_ARANDA = { id: 'amj1x2y3abc123', src: 'aranda', ref: 4503599627370001, name: 'Cortar o cabelo', d: '2026-12-23', v: 60, u: T0 };
const DO_REAL = { id: 'p1', src: 'livre', name: 'Feira', d: '2026-12-22', v: 33, g: 'mercado', u: T0 - 500 };

test('C6: o item de custo criado pelo Aranda passa na conferência do Real sem nada retirado', () => {
  const doc = { items: [DO_REAL, DO_ARANDA], u: T0 };
  const c = conferirDoc('plan', doc);
  assert.equal(c.erro, ''); assert.deepEqual(c.fora, []); assert.equal(c.doc, doc);
  // documento criado pelo Aranda numa conta em que o Real nunca foi aberto
  const novo = conferirDoc('plan', { items: [DO_ARANDA], u: T0 });
  assert.equal(novo.erro, ''); assert.deepEqual(novo.fora, []);
  // e com a marca de exclusão que o Aranda deixa ao apagar um custo
  const apagado = conferirDoc('plan', { items: [DO_REAL], del: { [DO_ARANDA.id]: T0 + 1 }, u: T0 + 1 });
  assert.equal(apagado.erro, ''); assert.deepEqual(apagado.fora, []);
});

test('C6: entrada hostil no item vindo do Aranda é recusada item a item, sem derrubar o plano', () => {
  const ruins = [{ ...DO_ARANDA, v: -1 }, { ...DO_ARANDA, v: '60' }, { ...DO_ARANDA, v: 1e9 }, { ...DO_ARANDA, d: '2026-02-30' }, { ...DO_ARANDA, d: '' }, { ...DO_ARANDA, id: '<b>x</b>' },
    { ...DO_ARANDA, ref: '<img src=x>' }, { ...DO_ARANDA, ref: -3 }, { ...DO_ARANDA, ref: 1.5 }, { ...DO_ARANDA, name: 'a'.repeat(201) }, { ...DO_ARANDA, name: 7 }, { ...DO_ARANDA, src: 'outro' }, { ...DO_ARANDA, u: 'ontem' }];
  for (const r of ruins) {
    const c = conferirDoc('plan', { items: [DO_REAL, r] });
    assert.equal(c.erro, ''); assert.equal(c.fora.length, 1, JSON.stringify(r)); assert.deepEqual(c.doc.items, [DO_REAL]);
  }
  // nome com HTML é texto: fica (a tela escapa ao mostrar), mas não passa do tamanho
  assert.deepEqual(conferirDoc('plan', { items: [{ ...DO_ARANDA, name: '<img src=x onerror=alert(1)>' }] }).fora, []);
});

test('C6: o custo do Aranda reserva dinheiro na semana e segue a tarefa (nome, data, feita, sumiu)', () => {
  assert.equal(holds(DO_ARANDA), true, 'conta como reservado');
  const todos = [{ id: 4503599627370001, date: '2026-12-24', text: 'Cortar o cabelo e a barba', done: false }];
  const r = reconcile([DO_ARANDA], { todos, shop: null, today: '2026-12-22', newId: () => 'x' });
  assert.deepEqual(r.items, [{ ...DO_ARANDA, name: 'Cortar o cabelo e a barba', d: '2026-12-24', done: false, gone: false }]);
  assert.equal(r.items[0].v, 60, 'o valor não muda ao acertar com a tarefa');
  const feita = reconcile(r.items, { todos: [{ ...todos[0], done: true }], shop: null, today: '2026-12-22', newId: () => 'x' });
  assert.deepEqual(pending(feita.items, '2026-12-22').map((p) => p.id), [DO_ARANDA.id], 'tarefa feita lá: o Real pede o valor');
  assert.equal(reconcile(r.items, { todos: [], shop: null, today: '2026-12-22', newId: () => 'x' }).items[0].gone, true);
});

test('C6: aparelho do Real com cópia antiga não perde nem duplica o custo gravado pelo Aranda', () => {
  const antigo = { items: [DO_REAL], u: T0 - 500 };               // o que o Real tem no aparelho
  const naConta = { items: [DO_REAL, DO_ARANDA], u: T0 };          // o que o Aranda gravou
  for (const m of [mergeDoc(antigo, naConta), mergeDoc(naConta, antigo)]) assert.deepEqual(m.items, [DO_REAL, DO_ARANDA]);
  // o Real mexe em outra coisa sem ter visto o custo: os dois ficam
  const mexido = stampDoc(antigo, { ...antigo, items: [{ ...DO_REAL, v: 40 }] }, T0 + 10);
  const m = mergeDoc(mexido, naConta);
  assert.deepEqual(m.items.map((x) => [x.id, x.v]).sort(), [[DO_ARANDA.id, 60], ['p1', 40]]);
  assert.equal(m.items.filter((x) => x.src === 'aranda').length, 1);
});

test('C6: valor mudado no Aranda vence a cópia antiga do Real; valor mudado depois no Real vence o do Aranda', () => {
  const noReal = { items: [{ ...DO_ARANDA, g: 'lazer', u: T0 }], u: T0 };
  const doAranda = { items: [{ ...DO_ARANDA, g: 'lazer', v: 80, u: T0 + 5 }], u: T0 + 5 }; // só `v` e `u` mudam; o grupo fica
  assert.deepEqual(mergeDoc(noReal, doAranda).items, doAranda.items);
  const depois = stampDoc(doAranda, { ...doAranda, items: [{ ...doAranda.items[0], v: 95 }] }, T0 + 9);
  assert.equal(mergeDoc(depois, doAranda).items[0].v, 95);
  assert.equal(mergeDoc(doAranda, depois).items[0].v, 95);
});

test('C6: custo apagado no Aranda não volta pela cópia antiga do Real; lançado depois no Real, o lançamento vence', () => {
  const noReal = { items: [DO_REAL, DO_ARANDA], u: T0 };
  const apagado = { items: [DO_REAL], del: { [DO_ARANDA.id]: T0 + 1 }, u: T0 + 1 }; // como o Aranda grava ao apagar: u do item + 1, no mínimo
  for (const m of [mergeDoc(noReal, apagado), mergeDoc(apagado, noReal)]) { assert.deepEqual(m.items, [DO_REAL]); assert.equal(m.del[DO_ARANDA.id], T0 + 1); }
  // o Real lança o gasto DEPOIS da exclusão, sem tê-la visto: o item volta, já lançado (dinheiro lançado não some)
  const lancado = stampDoc(noReal, { ...noReal, items: [DO_REAL, { ...DO_ARANDA, entry: 'e1' }] }, T0 + 50);
  const m = mergeDoc(lancado, apagado);
  assert.equal(m.items.find((x) => x.id === DO_ARANDA.id).entry, 'e1'); assert.equal(m.del, undefined);
});

test('C6 invariante: mesclar em qualquer ordem dá o mesmo plano e a mesma soma em centavos', () => {
  const cent = (d) => d.items.reduce((a, x) => a + Math.round(x.v * 100), 0);
  const a = { items: [DO_REAL, { ...DO_ARANDA, v: 0.1, u: T0 }, { ...DO_ARANDA, id: 'a2', ref: 7, v: 0.2, u: T0 }], u: T0 };
  const b = { items: [DO_REAL, { ...DO_ARANDA, v: 19.99, u: T0 + 3 }, { ...DO_ARANDA, id: 'a3', ref: 8, v: 0.7, u: T0 + 3 }], del: { a2: T0 + 3 }, u: T0 + 3 };
  const ab = mergeDoc(a, b), ba = mergeDoc(b, a);
  assert.deepEqual(ab, ba);
  assert.equal(cent(ab), 3300 + 1999 + 70);
});

// F6-L1 e F6-L2: uma tarefa, um item. Os dois apps usam o mesmo id (idDaTarefa aqui, idDoCusto no Aranda); o que já existe em dobro vira um.
const T = (id, v, u, x = {}) => ({ id, src: 'aranda', ref: 103, name: 'Regar as plantas', d: '2026-12-23', v, u, ...x });
const mescla = (a, b) => umPorRef(mergeDoc(a, b)), valores = (d) => d.items.map((x) => x.v);
test('F6-L1: custo posto nos dois apps sem um ver o outro: um item só, o mexido por último, em qualquer ordem', () => {
  assert.equal(idDaTarefa(103), 'ar-103'); assert.equal(idDaTarefa('103'), 'ar-103'); assert.equal(idDaTarefa('a'.repeat(38)), ''); assert.equal(idDaTarefa('<b>'), '');
  assert.equal(idDaTarefa(Number.MAX_SAFE_INTEGER).length <= 40, true); assert.deepEqual(conferirDoc('plan', { items: [T(idDaTarefa(103), 60, T0)] }).fora, []);
  const doAranda = { items: [DO_REAL, T('ar-103', 45, T0)], u: T0 }, doReal = stampDoc({ items: [DO_REAL], u: 1 }, { items: [DO_REAL, T('ar-103', 60)] }, T0 + 9);
  for (const m of [mescla(doAranda, doReal), mescla(doReal, doAranda)]) assert.deepEqual(valores(m), [33, 60]);
});
test('F6-L1: itens antigos com id sorteado, em dobro, viram um; lançado e "não gastei" respondem pela tarefa; nada volta depois', () => {
  const a = { items: [T('velho1', 45, T0)], u: T0 }, b = { items: [T('velho2', 60, T0 + 5)], u: T0 + 5 }, ab = mescla(a, b), ba = mescla(b, a);
  assert.deepEqual(ab, ba); assert.deepEqual([valores(ab), ab.del], [[60], { velho1: T0 }]); assert.deepEqual(valores(mescla(ab, a)), [60]); assert.equal(conferirDoc('plan', ab).fora.length, 0);
  for (const x of [{ entry: 'e1' }, { skip: true }]) assert.deepEqual(mescla({ items: [T('velho1', 45, T0, x)], u: T0 }, b).items.map((y) => y.id), ['velho1']);
  const dois = { items: [T('x1', 45, T0, { entry: 'e1' }), T('x2', 60, T0, { entry: 'e2' })] }; assert.equal(umPorRef(dois), dois, 'lançado nunca sai');
  const outras = { items: [DO_REAL, { ...DO_REAL, id: 'p2' }, T('x1', 1, T0), T('x2', 2, T0, { ref: 104 })] }; assert.equal(umPorRef(outras), outras); assert.equal(umPorRef(null), null);
});
test('F6-L1, mesma causa no Manga: dois aparelhos criam a mesma ida ao mercado: fica uma, a ajustada à mão', () => {
  const ida = (id, v, u, x = {}) => ({ id, src: 'manga', ref: '2026-12-23', name: 'Ida ao mercado', d: '2026-12-23', v, u, ...x });
  const a = { items: [ida('m1', 300, T0, { adj: 1 })], u: T0 }, b = { items: [ida('m2', 260, T0 + 5)], u: T0 + 5 }; assert.deepEqual(mescla(a, b), mescla(b, a)); assert.deepEqual(valores(mescla(a, b)), [300]);
});
test('F6-L2: custo tirado no Real deixa marca no id fixo, e o item reenviado com a hora antiga não volta; posto de novo, vale', () => {
  const com = { items: [T('ar-103', 45, T0)], u: T0 }, sem = stampDoc(com, { items: [] }, T0 + 9); assert.equal(sem.del['ar-103'], T0 + 9);
  assert.deepEqual(mescla(sem, com).items, []); assert.deepEqual(valores(stampDoc(sem, { ...sem, items: [T('ar-103', 70)] }, T0 + 20)), [70]);
});
