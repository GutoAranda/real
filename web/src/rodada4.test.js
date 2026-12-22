// Rodada 4 (correções): uma regra por teste, cada uma escrita antes da correção e vista falhar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { conferirDoc } from './backup.js';
import { personTransfer, importPlan, tidyRules, listRules, maskDocs, parseCsv, prepare, ruleKey, personNames } from './extrato.js';
import { weekInfo, stampDoc, mergeDoc, goalMonthly, goalEta, goalDeposit, monthPlan, r2, addMonths, marketEstimate, marketInfo, marketField, applyMarket, reconcile, waitingCopy, COPY_WAIT_DAYS, isDocId, weekDues, dueDate, dueDay } from './logic.js';

/* ---------- P1: mapa lido com chave que vem de fora ---------- */

const NOMES = ['__proto__', 'constructor', 'valueOf', 'toString', 'hasOwnProperty'];

test('P1: grupo com nome interno do JavaScript soma certo em "Por grupo"', () => {
  // O id do grupo vem dos dados (conta, aparelho, cópia restaurada). Num objeto comum, byGroup['constructor'] já existe.
  const ctx = { cfg: { income: [{ v: 3100 }] }, entries: NOMES.flatMap((g) => [{ d: '2026-12-22', v: 10, g, t: 'out' }, { d: '2026-12-23', v: 2.5, g, t: 'out' }]) };
  const w = weekInfo(ctx, '2026-12-22', '2026-12-22');
  assert.deepEqual(Object.entries(w.byGroup).sort(), NOMES.map((g) => [g, 12.5]).sort());
  assert.equal(w.spent, 62.5);
});

test('P1: item com id de nome interno é carimbado, excluído e mesclado como qualquer outro', () => {
  for (const id of NOMES) {
    const a = stampDoc(undefined, { items: [{ id, v: 1 }, { id: 'x', v: 2 }] }, 1000);
    assert.deepEqual(a.items.map((i) => [i.id, i.u]), [[id, 1000], ['x', 1000]], id);
    const b = stampDoc(a, { items: [{ id: 'x', v: 2, u: 1000 }] }, 2000); // apagou o item
    assert.deepEqual(Object.entries(b.del), [[id, 2000]], id);
    assert.equal(JSON.parse(JSON.stringify(b)).del[id], 2000, `${id}: a marca sobrevive a ir e voltar da conta`);
    // O outro aparelho ainda tem o item: a marca vence e ele não volta, nas duas ordens.
    for (const m of [mergeDoc(a, b), mergeDoc(b, a), mergeDoc(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(a)))]) {
      assert.deepEqual(m.items.map((i) => i.id), ['x'], id);
      assert.deepEqual(Object.entries(m.del), [[id, 2000]], id);
    }
    // Desfazer: o item volta com carimbo mais novo que a marca, e a marca sai.
    const c = stampDoc(b, { ...b, items: [...b.items, { id, v: 1 }] }, 2000);
    assert.equal(c.items.find((i) => i.id === id).u, 2001, id);
    assert.equal(c.del, undefined, id);
  }
});

test('P1: campo solto com nome interno segue a regra do mais recente', () => {
  for (const k of NOMES.filter((n) => n !== '__proto__')) { // "__proto__" como campo de documento não sobrevive nem ao JSON.parse do banco
    const a = stampDoc({ items: [], [k]: 1 }, { items: [], [k]: 2 }, 1000), b = stampDoc({ items: [], [k]: 1 }, { items: [], [k]: 3 }, 2000);
    assert.equal(a.fu[k], 1000, k); assert.equal(Object.hasOwn(a.fu, k), true);
    assert.equal(mergeDoc(a, b)[k], 3, k); assert.equal(mergeDoc(b, a)[k], 3, k);
    assert.equal(mergeDoc(a, b).fu[k], 2000, k);
  }
});

/* ---------- P2: meta com prazo, e o mês atual quando já houve depósito ---------- */

test('P2: meta com prazo chega no prazo, nunca depois (arredondamento para cima no centavo)', () => {
  const ym = '2026-12'; // relógio em 22/12/2026
  // R$ 1.000,00 até fev/27: 3 meses. 333,33 por mês não fecha (faltaria 1 centavo e a previsão ia para mar/27).
  const curto = { target: 1000, saved: 0, due: '2027-02-28' };
  assert.equal(goalMonthly(curto, ym), 333.34);
  assert.deepEqual(goalEta(curto, ym), { state: 'ym', ym: '2027-02', months: 3 });
  // R$ 1.000,00 até dez/56: 361 meses. 2,77 por mês só fecharia em jan/57.
  const longo = { target: 1000, saved: 0, due: '2056-12-31' };
  assert.equal(goalMonthly(longo, ym), 2.78);
  assert.deepEqual(goalEta(longo, ym), { state: 'ym', ym: '2056-12', months: 361 });
  // Quem segue a parcela mês a mês (ela é refeita a cada mês com o que falta) fecha exatamente no mês do prazo.
  for (const g0 of [curto, longo, { target: 100, saved: 0.01, due: '2029-07-15' }, { target: 9999999.99, saved: 0, due: '2056-12-31' }]) {
    let g = { ...g0 }, m = ym, n = 0;
    while (g.saved < g.target) { const v = goalMonthly(g, m); assert.ok(v > 0 && v <= r2(g.target - g.saved)); g = { ...g, saved: r2(g.saved + v) }; if (g.saved < g.target) m = addMonths(m, 1); assert.ok(++n < 700); }
    assert.equal(m, g0.due.slice(0, 7), JSON.stringify(g0)); assert.equal(g.saved, g0.target);
    assert.equal(goalEta(g0, ym).ym, g0.due.slice(0, 7));
  }
  // A parcela nunca passa do que falta, e a divisão exata continua exata.
  assert.equal(goalMonthly({ target: 1200, saved: 0, due: '2027-03-31' }, ym), 300);
  assert.equal(goalMonthly({ target: 0.01, saved: 0, due: '2027-03-31' }, ym), 0.01);
  assert.equal(goalMonthly({ target: 1000, saved: 0, due: '2026-10-01' }, ym), 1000); // prazo vencido: tudo agora
  assert.deepEqual(goalEta({ target: 1000, saved: 0, due: '2026-10-01' }, ym), { state: 'ym', ym: '2026-12', months: 1 });
  // Falta menos de um centavo por mês: um centavo por mês, e chega antes do prazo (nunca depois).
  assert.equal(goalMonthly({ target: 0.05, saved: 0, due: '2027-12-31' }, ym), 0.01);
  assert.deepEqual(goalEta({ target: 0.05, saved: 0, due: '2027-12-31' }, ym), { state: 'ym', ym: '2027-04', months: 5 });
  // A conta do mês usa a parcela arredondada para cima: R$ 3.100,00 de renda menos 333,34.
  assert.equal(monthPlan({ cfg: { income: [{ v: 3100 }] }, goals: [curto] }, ym).free, 2766.66);
});

test('P2: o mês atual conta na previsão só enquanto a parcela dele não foi guardada', () => {
  const ym = '2026-12';
  // A Reserva da demonstração: R$ 12.000,00, guardados 3.400,00, 500,00 por mês.
  const reserva = { id: 'g1', name: 'Reserva de emergência', target: 12000, saved: 3400, pm: 500, due: '' };
  // Sem depósito em dezembro: dezembro é o primeiro dos 18 meses (17 de 500 e um de 100) e a meta chega em mai/28.
  assert.deepEqual(goalEta({ ...reserva, log: [{ d: '2026-11-02', v: 500 }] }, ym), { state: 'ym', ym: '2028-05', months: 18 });
  assert.deepEqual(goalEta(reserva, ym), { state: 'ym', ym: '2028-05', months: 18 });
  // Como na demonstração: os 500 de dezembro já foram guardados (dia 2). Faltam 8.600: 18 meses A PARTIR DE JANEIRO, jun/28.
  assert.deepEqual(goalEta({ ...reserva, log: [{ d: '2026-12-02', v: 500 }] }, ym), { state: 'ym', ym: '2028-06', months: 19 });
  // Guardou só parte da parcela do mês (200 de 500): os 300 que faltam ainda contam em dezembro.
  assert.deepEqual(goalEta({ ...reserva, log: [{ d: '2026-12-02', v: 200 }] }, ym), { state: 'ym', ym: '2028-05', months: 18 });
  // Guardou e retirou no mesmo mês: vale o saldo do mês. Retirada maior que o depósito não vira "parcela negativa".
  assert.equal(goalEta({ ...reserva, log: [{ d: '2026-12-02', v: 500 }, { d: '2026-12-10', v: -500 }] }, ym).ym, '2028-05');
  assert.equal(goalEta({ ...reserva, log: [{ d: '2026-12-10', v: -900 }] }, ym).ym, '2028-05');
  // Pelo caminho de verdade (goalDeposit), partindo de 2.900 guardados: depois de guardar 500 em 02/12, a previsão é jun/28.
  const antes = { ...reserva, saved: 2900 }, depois = goalDeposit(antes, 500, '2026-12-02').goal;
  assert.equal(goalEta(antes, ym).ym, '2028-06'); // 9.100 em parcelas de 500: 19 meses contando dezembro
  assert.equal(goalEta(depois, ym).ym, '2028-06'); // guardar a parcela do mês não adianta nem atrasa a previsão
  // Falta menos que uma parcela e a do mês já foi guardada: fecha no mês que vem.
  assert.deepEqual(goalEta({ target: 1200, saved: 1100, pm: 250, log: [{ d: '2026-12-05', v: 250 }] }, ym), { state: 'ym', ym: '2027-01', months: 2 });
  // Meta com prazo: a parcela é refeita todo mês com o que falta, então o depósito do mês não muda a chegada (o prazo).
  assert.equal(goalEta({ target: 3000, saved: 900, due: '2027-07-01', log: [{ d: '2026-12-03', v: 300 }] }, ym).ym, '2027-07');
  // O que sai da renda no mês (goalMonthly) não muda com o depósito: a regra do mês atual é só da previsão.
  assert.equal(goalMonthly({ ...reserva, log: [{ d: '2026-12-02', v: 500 }] }, ym), 500);
});

/* ---------- P3: valor típico do mercado ---------- */

test('P3: o valor que a pessoa definiu vale sobre o histórico, e a ida prevista acompanha', () => {
  // Uma ida lançada em R$ 180,00 (histórico) e o valor típico definido em R$ 300,00: a ida prevista vale 300.
  const hist = [{ id: 'e1', d: '2026-12-15', v: 180, g: 'mercado', t: 'out', plan: 'manga' }];
  assert.equal(marketEstimate(hist, 300), 300);
  assert.deepEqual(marketInfo(hist, 300), { v: 300, src: 'definido', hist: 180 });
  const plan = [
    { id: 'p1', src: 'manga', ref: '2026-12-28', name: 'Ida ao mercado', d: '2026-12-28', v: 180, g: 'mercado', n: 2 }, // prevista, ninguém ajustou
    { id: 'p2', src: 'manga', ref: '2027-01-04', name: 'Ida ao mercado', d: '2027-01-04', v: 111, g: 'mercado', adj: 1 }, // ajustada à mão
    { id: 'p3', src: 'manga', ref: '2026-12-15', name: 'Ida ao mercado', d: '2026-12-15', v: 260, g: 'mercado', entry: 'e1' }, // já lançada
    { id: 'p4', src: 'manga', ref: '2026-12-20', name: 'Ida ao mercado', d: '2026-12-20', v: 260, g: 'mercado', skip: true }, // "não gastei"
    { id: 'p5', src: 'aranda', ref: 7, name: 'Cinema', d: '2026-12-28', v: 70, g: 'lazer' },
  ];
  const r = applyMarket(plan, marketEstimate(hist, 300), { today: '2026-12-21' });
  assert.deepEqual(r.items.map((p) => p.v), [300, 111, 260, 260, 70]);
  assert.equal(r.n, 1); assert.equal(r.changed, true);
  assert.equal(plan[0].v, 180, 'não altera a lista recebida');
  assert.deepEqual(applyMarket(r.items, 300, { today: '2026-12-21' }), { items: r.items, changed: false, n: 0 });
});

test('P3: sem valor definido, a estimativa é a do histórico e muda quando o histórico muda', () => {
  const ida = (id, d, v) => ({ id, d, v, g: 'mercado', t: 'out', plan: 'manga' });
  const plan = [{ id: 'p1', src: 'manga', ref: '2026-12-28', name: 'Ida ao mercado', d: '2026-12-28', v: 0, g: 'mercado', n: 2 }];
  let hist = [ida('e1', '2026-12-01', 180)];
  assert.deepEqual(marketInfo(hist, 0), { v: 180, src: 'historico', hist: 180 });
  let r = applyMarket(plan, marketEstimate(hist, 0), { today: '2026-12-21' }); assert.equal(r.items[0].v, 180);
  // Lançou mais uma ida (R$ 220,00): a mediana vai a 200 e a ida prevista acompanha, sem ninguém salvar o campo.
  hist = [...hist, ida('e2', '2026-12-08', 220)];
  r = applyMarket(r.items, marketEstimate(hist, 0), { today: '2026-12-21' }); assert.equal(r.items[0].v, 200); assert.equal(r.n, 1);
  // Apagou as duas: sem histórico e sem valor definido, a ida fica sem valor.
  assert.deepEqual(marketInfo([], 0), { v: 0, src: 'nenhum', hist: 0 });
  assert.equal(applyMarket(r.items, marketEstimate([], 0), { today: '2026-12-21' }).items[0].v, 0);
  // Valor definido e depois apagado (cfg.market volta a 0): volta a valer o histórico.
  assert.equal(marketEstimate(hist, 300), 300); assert.equal(marketEstimate(hist, 0), 200);
  // Ida nova que chega do Manga já nasce com a estimativa que vale.
  const novo = reconcile([], { todos: null, shop: [{ when: '2026-12-30', done: false }], today: '2026-12-22', est: marketEstimate(hist, 300), newId: () => 'n1' });
  assert.equal(novo.items[0].v, 300);
  // Histórico: só gasto ligado a uma ida do Manga, com valor; lançamento comum de mercado não entra.
  assert.equal(marketInfo([{ id: 'x', d: '2026-12-01', v: 999, g: 'mercado', t: 'out' }], 0).src, 'nenhum');
});

test('P3: campo do valor típico: zero e vazio são recusados com "Informe o valor."', () => {
  for (const t of ['0', '0,00', 'R$ 0', '', '   ']) assert.deepEqual(marketField(t), { v: null, err: 'Informe o valor.' }, JSON.stringify(t));
  assert.deepEqual(marketField('300'), { v: 300, err: '' });
  assert.deepEqual(marketField('1.234,56'), { v: 1234.56, err: '' });
  assert.equal(marketField('abc').err, 'Não entendi esse valor. Escreva como 1.234,56.');
  assert.equal(marketField('-5').err, 'O valor não pode ser negativo.');
  assert.equal(marketField('99999999').err, 'O maior valor aceito é R$ 9.999.999,99.');
});

/* ---------- P4: a cópia que espera a conta voltar ---------- */

test('P4: cópia à espera guarda só os documentos pendentes, sem dados dos vizinhos, com a data', () => {
  const DIA = 864e5, agora = Date.UTC(2026, 11, 22, 12);
  const cheia = { uid: 'u-a', pend: ['m-2026-12', 'goals', 'm-2026-12', 'lixo', 'm-2026-13', 7], cfg: { income: [{ id: 'i', name: 'Renda fictícia', v: 3100 }] }, fixed: { items: [{ id: 'f1' }] }, goals: { items: [{ id: 'g1' }] }, plan: { items: [] },
    months: { '2026-11': { entries: [{ id: 'a', v: 10 }] }, '2026-12': { entries: [{ id: 'b', v: 33 }] } }, ext: { todos: [{ id: 1, date: '2026-12-22', text: 'Tarefa fictícia', done: false }], shop: [{ when: '2026-12-28', done: false }] } };
  const w = waitingCopy(cheia, agora);
  assert.deepEqual(w, { uid: 'u-a', pend: ['m-2026-12', 'goals'], wait: 1, at: agora, months: { '2026-12': { entries: [{ id: 'b', v: 33 }] } }, goals: { items: [{ id: 'g1' }] } });
  assert.ok(!('ext' in w) && !('cfg' in w) && !('fixed' in w) && !('plan' in w) && !('2026-11' in w.months));
  assert.ok(!/Tarefa fictícia|Renda fictícia|3100/.test(JSON.stringify(w)), 'nada do que não está pendente fica no aparelho');
  assert.ok('ext' in cheia, 'não altera o que recebe');
  // A data é a de quando a espera começou: reler a cópia depois não renova o prazo.
  assert.equal(waitingCopy(w, agora + 10 * DIA).at, agora);
  assert.deepEqual(waitingCopy(w, agora + COPY_WAIT_DAYS * DIA), w, 'no 30º dia ainda espera');
  assert.equal(waitingCopy(w, agora + 31 * DIA), null, 'com 31 dias é descartada');
  assert.equal(waitingCopy(w, agora + COPY_WAIT_DAYS * DIA + 1), null);
  // Relógio do aparelho voltou para antes da data gravada: a espera recomeça de agora (nunca fica eterna por data futura).
  assert.equal(waitingCopy(w, agora - 5 * DIA).at, agora - 5 * DIA);
  // Cópia em uso (sem a marca `wait`), mesmo com um `at` antigo perdido nela, começa a esperar agora.
  assert.equal(waitingCopy({ ...cheia, at: 1 }, agora).at, agora);
});

test('P4: sem dono, sem pendência ou com pendência que não existe, não há o que esperar', () => {
  const agora = Date.UTC(2026, 11, 22), doc = { items: [] };
  assert.equal(waitingCopy(null, agora), null);
  assert.equal(waitingCopy('x', agora), null);
  assert.equal(waitingCopy({ pend: ['goals'], goals: doc }, agora), null, 'sem uid');
  assert.equal(waitingCopy({ uid: '', pend: ['goals'], goals: doc }, agora), null);
  assert.equal(waitingCopy({ uid: 'u', pend: [], goals: doc }, agora), null, 'nada pendente');
  assert.equal(waitingCopy({ uid: 'u', pend: 'goals', goals: doc }, agora), null);
  assert.equal(waitingCopy({ uid: 'u', pend: ['goals', 'm-2026-12'], months: {} }, agora), null, 'pendente sem conteúdo não segura a cópia');
  assert.equal(waitingCopy({ uid: 'u', pend: ['constructor', '__proto__', 'months'], months: {} }, agora), null);
  assert.deepEqual([isDocId('cfg'), isDocId('m-2026-12'), isDocId('m-2026-13'), isDocId('constructor'), isDocId(null)], [true, true, false, false, false]);
});

/* ---------- P6: quatro acertos pequenos ---------- */

test('P6: o guardião de arquivos só guarda como página a resposta que é HTML', async () => {
  // Roda o sw.js de verdade com um navegador de mentira: Cache Storage em memória e uma rede que responde o que o teste manda.
  const guardado = new Map(), ouvintes = {}, rede = new Map();
  const cache = { put: async (k, r) => { guardado.set(typeof k === 'string' ? k : k.url, r); }, match: async (k) => guardado.get(typeof k === 'string' ? k : k.url)?.clone() };
  const resp = (tipo, corpo, status = 200) => new Response(corpo, { status, headers: tipo ? { 'content-type': tipo } : {} });
  const self = { location: { origin: 'https://site.exemplo' }, registration: { scope: 'https://site.exemplo/real/' }, skipWaiting() {}, clients: { claim: async () => {} }, addEventListener: (t, fn) => { ouvintes[t] = fn; } };
  vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, caches: { open: async () => cache, keys: async () => [], delete: async () => true }, fetch: async (req) => { const r = rede.get(typeof req === 'string' ? req : req.url); if (!r) throw new Error('sem rede'); return r(); }, URL, Response, Promise, setTimeout, Error, Set, RegExp });
  const navegar = async (url) => { let saida; ouvintes.fetch({ request: { url, method: 'GET', mode: 'navigate' }, respondWith: (p) => { saida = p; } }); const r = await saida; await new Promise((ok) => setTimeout(ok, 5)); return r; };
  const texto = async () => (guardado.get('./') ? guardado.get('./').clone().text() : null);

  rede.set('https://site.exemplo/real/', () => resp('text/html; charset=utf-8', '<!doctype html><title>Real</title>'));
  rede.set('https://site.exemplo/real/manifest.webmanifest', () => resp('application/manifest+json', '{"name":"Real"}'));
  rede.set('https://site.exemplo/real/icon.svg', () => resp('image/svg+xml', '<svg/>'));
  rede.set('https://site.exemplo/real/sem-tipo', () => resp('', 'bytes'));
  rede.set('https://site.exemplo/real/falta', () => resp('text/html', '<h1>404</h1>', 404));

  assert.equal(await (await navegar('https://site.exemplo/real/')).text(), '<!doctype html><title>Real</title>');
  assert.equal(await texto(), '<!doctype html><title>Real</title>', 'a página HTML é guardada');
  // Abrir o manifesto, um ícone ou um arquivo sem tipo como se fosse página: a resposta segue para quem pediu, mas NÃO
  // toma o lugar da página guardada (antes tomava, e o app abria sem rede mostrando o JSON do manifesto).
  for (const [u, corpo] of [['manifest.webmanifest', '{"name":"Real"}'], ['icon.svg', '<svg/>'], ['sem-tipo', 'bytes'], ['falta', '<h1>404</h1>']]) {
    assert.equal(await (await navegar(`https://site.exemplo/real/${u}`)).text(), corpo, u);
    assert.equal(await texto(), '<!doctype html><title>Real</title>', `${u} não trocou a página guardada`);
  }
  // Sem rede, qualquer navegação dentro da pasta recebe a página guardada, que continua sendo a do app.
  rede.clear();
  assert.equal(await (await navegar('https://site.exemplo/real/?demo')).text(), '<!doctype html><title>Real</title>');
  assert.equal(await texto(), '<!doctype html><title>Real</title>');
});

test('P6: toda leitura e alteração de linha no banco leva o id da conta', () => {
  // A tela não roda em teste de unidade; a regra é travada no texto do app.js: cada chamada ao banco que lê ou altera
  // linha existente (select, update, delete) tem .eq('user_id', ...). Na linha nova (insert, upsert) o id vai na linha ou vem do banco.
  const src = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const chamadas = [...src.matchAll(/(?:supabase\.from\('[a-z_]+'\)|\bt\(\))\.(select|update|delete|insert|upsert)\([^;\n]*/g)].map((m) => ({ op: m[1], txt: m[0] }));
  const porTabela = (t) => chamadas.filter((c) => c.txt.includes(`from('${t}')`));
  assert.ok(porTabela('todos').length >= 3 && porTabela('manga_docs').length >= 1 && chamadas.filter((c) => c.txt.startsWith('t()')).length >= 5, 'achou as chamadas ao banco');
  for (const c of chamadas) if (['select', 'update', 'delete'].includes(c.op)) assert.match(c.txt, /\.eq\('user_id', (USER|user)\)/, `sem o id da conta: ${c.txt.slice(0, 90)}`);
  assert.ok(!/supabase\s*\.\s*(rpc|storage|channel)\b/.test(src), 'nenhum outro caminho até o banco');
});

test('P6: a marca de ida ajustada à mão (adj) só entra como 1 ou true', () => {
  const plano = (adj) => ({ items: [{ id: 'p1', src: 'manga', ref: '2026-12-28', name: 'Ida ao mercado', d: '2026-12-28', v: 111, g: 'mercado', ...(adj === undefined ? {} : { adj }) }] });
  for (const ok of [undefined, null, 1, true]) assert.deepEqual(conferirDoc('plan', plano(ok)).fora, [], `adj ${String(ok)} serve`);
  for (const ruim of [0, false, 2, -1, '1', 'true', 'sim', {}, [], 1.5, NaN]) {
    const c = conferirDoc('plan', plano(ruim));
    assert.deepEqual(c.fora, [{ onde: 'items', id: 'p1', motivo: 'há planejado com marca de ajuste à mão fora do formato' }], `adj ${JSON.stringify(ruim)}`);
    assert.deepEqual(c.doc.items, []);
  }
});

test('P6: fixa com dia 31 vence no último dia do mês curto, em Fixas e em "Vence nesta semana"', () => {
  const f = { id: 'a', kind: 'conta', name: 'Conta fictícia', v: 100, day: 31, first: '', paid: {} };
  // O dia que a tela de Fixas escreve ("Vence dia 28") é o mesmo da data usada na Semana e na tarefa "Pagar X".
  for (const [ym, dia] of [['2027-02', 28], ['2028-02', 29], ['2027-04', 30], ['2027-06', 30], ['2027-09', 30], ['2027-11', 30], ['2027-01', 31], ['2026-12', 31]]) {
    assert.equal(dueDay(f, ym), dia, ym); assert.equal(dueDate(f, ym), `${ym}-${String(dia).padStart(2, '0')}`);
    const w = weekDues([f], dueDate(f, ym), 1); // a semana que contém o último dia do mês
    assert.deepEqual(w.filter((x) => x.ym === ym).map((x) => x.d), [dueDate(f, ym)], `Vence nesta semana em ${ym}`);
  }
  // Dias 29 e 30 em fevereiro, e o que não é dia nenhum (0, vazio, texto) vale dia 1, como já era.
  assert.deepEqual([29, 30].map((day) => dueDay({ ...f, day }, '2027-02')), [28, 28]);
  assert.deepEqual([0, undefined, 'x', 15.9, 99].map((day) => dueDay({ ...f, day }, '2027-02')), [1, 1, 1, 15, 28]);
  // Semana de 1º a 7 de março de 2027: a conta de fevereiro (venceu em 28/02) não aparece nela, e a de março só em 31/03.
  assert.deepEqual(weekDues([f], '2027-03-01', 1), []);
  assert.deepEqual(weekDues([f], '2027-03-31', 1).map((x) => x.d), ['2027-03-31']);
});

/* ---------- P5: nome de pessoa e número de documento no extrato ---------- */

// Oito descrições fictícias, uma para cada brecha da ordem: "rem", "envio", "resgate", "tranferencia" (com erro de
// digitação), "pix" colado no nome, "qrs" e "loja" depois de PIX, e descrição com CPF.
const OITO = ['REM: FULANO DE TAL 21/12', 'ENVIO BELTRANA DA SILVA', 'Resgate/Envio Fulano', 'Tranferencia Fulano', 'PIXFULANO DE TAL', 'PIX QRS FULANO DE TAL', 'PIX LOJA DA BELTRANA', 'Fulano de Tal - CPF 123.456.789-00'];

test('P5: os oito exemplos de pagamento a pessoa não ensinam regra nem fixa reconhecida', () => {
  for (const d of OITO) assert.equal(personTransfer(d), true, d);
  // Passando pelo caminho inteiro: arquivo, conferência com o grupo escolhido à mão, confirmação.
  const csv = ['Data;Descrição;Valor', ...OITO.map((d) => `21/12/2026;${d};-50,00`)].join('\n');
  const rows = prepare(parseCsv(csv), [], {}, { today: '2026-12-22' }).map((r) => ({ ...r, on: true, touched: true, g: 'lazer' }));
  assert.equal(rows.length, 8);
  const p = importPlan(rows, { groups: ['lazer'], newId: (() => { let i = 0; return () => `n${++i}`; })(), today: '2026-12-22' });
  assert.equal(p.entries.length, 8, 'as oito viram lançamento'); assert.deepEqual(p.rules, {}, 'nenhuma vira regra lembrada');
  const fix = { id: 'f1', ym: '2026-12', name: 'Aluguel', due: '2026-12-21', v: 50, paid: false };
  const a = importPlan(rows.map((r) => ({ ...r, fix, fixTouched: true })), { groups: ['lazer'], newId: () => 'n', today: '2026-12-22' });
  assert.equal(a.pay.length, 8); assert.deepEqual(a.alias, {}, 'nenhuma vira fixa reconhecida');
  // O que já estava guardado com essas descrições sai na arrumação; fica só a marca, sem texto.
  const sujo = Object.fromEntries(OITO.map((d) => [ruleKey(d), 'lazer'])), limpo = tidyRules({ ...sujo, 'padaria exemplo': 'comida' }, { today: '2026-12-22' });
  assert.deepEqual(listRules(limpo), [{ key: 'padaria exemplo', g: 'comida' }]);
  assert.ok(!/fulano|beltrana|silva/.test(JSON.stringify(limpo)), JSON.stringify(limpo));
  // Empresa continua ensinando, inclusive por PIX com sinal claro; e palavra que só começa com "pix" não é PIX.
  for (const d of ['Pix Padaria Exemplo Ltda', 'TED Comercio Inventado', 'Pagamento Farmacia Exemplo', 'Padaria Bom Dia', 'Pixel Store', 'Tedesco Calçados', 'Remo Esportes', 'Loja Inventada', 'Supermercado Central', 'ENVIO PIX FULANO COMERCIAL']) assert.equal(personTransfer(d), false, d);
  // "loja" e "qrs" deixaram de liberar: depois de PIX, TED ou transferência não dizem que é empresa.
  for (const d of ['PIX QRS UBER DO BRA07/10', 'TED LOJA DO SICRANO', 'TRANSF QRS BELTRANA']) assert.equal(personTransfer(d), true, d);
});

test('P5: chave guardada que é só o nome de uma pessoa sai junto com a chave do pagamento', () => {
  // De versões antigas: a mesma pessoa aparece com "pix" na frente e só com o nome. As duas saem; a loja fica.
  const antes = { 'pix enviado fulano claro': 'casa', 'fulano claro': 'casa', 'beltrana feira mei': 'mercado', 'padaria exemplo': 'comida', 'feira exemplo': 'mercado' };
  assert.deepEqual([...personNames(antes)].sort(), ['beltrana feira', 'fulano claro']);
  const t = tidyRules(antes, { today: '2026-12-22' });
  assert.deepEqual(listRules(t), [{ key: 'feira exemplo', g: 'mercado' }, { key: 'padaria exemplo', g: 'comida' }]);
  assert.ok(!/fulano|beltrana/.test(JSON.stringify(t)));
  assert.deepEqual(tidyRules(t, { today: '2026-12-22' }), t, 'arrumar duas vezes dá o mesmo');
  // O nome conhecido num mapa vale para o outro (regras e fixas reconhecidas são arrumadas juntas).
  const fixas = tidyRules({ 'fulano claro': 'f1', 'enel distribuicao': 'f2' }, { today: '2026-12-22', alias: true, nomes: personNames(antes) });
  assert.deepEqual(listRules(fixas), [{ key: 'enel distribuicao', g: 'f2' }]);
  // Limite declarado: nome sozinho, sem nenhuma chave de pagamento da mesma pessoa ao lado, não dá para distinguir de nome de loja.
  assert.deepEqual(listRules(tidyRules({ 'fulano claro': 'casa' }, { today: '2026-12-22' })), [{ key: 'fulano claro', g: 'casa' }]);
});

test('P5: CPF e CNPJ não ficam na anotação do lançamento importado', () => {
  const casos = [
    ['PIX ENVIADO FULANO DE TAL CPF 123.456.789-00', 'PIX ENVIADO FULANO DE TAL CPF ***.***.***-**'],
    ['Fulano de Tal - CPF 123.456.789-00', 'Fulano de Tal - CPF ***.***.***-**'],
    ['PIX FULANO 12345678900', 'PIX FULANO ***********'],
    ['TED BELTRANA ***.456.789-**', 'TED BELTRANA ***.***.***-**'], // já veio meio escondido pelo banco: o que sobrou também sai
    ['PAGTO EMPRESA EXEMPLO LTDA 12.345.678/0001-90', 'PAGTO EMPRESA EXEMPLO LTDA **.***.***/****-**'],
    ['BOLETO 12345678000190 EXEMPLO', 'BOLETO ************** EXEMPLO'],
    ['DOC 123.456.789-00 e 987.654.321-00', 'DOC ***.***.***-** e ***.***.***-**'],
  ];
  for (const [desc, quer] of casos) assert.equal(maskDocs(desc), quer, desc);
  // O que não tem formato de documento fica como está: data, valor, número curto, código longo.
  for (const d of ['COMPRA 21/12/2026 PADARIA EXEMPLO', 'UBER *TRIP 1234', 'PARCELA 03/10 LOJA', 'NSU 123456789012345678901234', 'R$ 1.234.567,89', '']) assert.equal(maskDocs(d), d, d);
  // No caminho inteiro: a anotação gravada (e que vai para a conta) sai sem os números.
  const rows = prepare(parseCsv(['Data;Descrição;Valor', ...casos.map(([d]) => `21/12/2026;${d};-50,00`)].join('\n')), [], {}, { today: '2026-12-22' });
  const p = importPlan(rows, { groups: ['outros'], newId: (() => { let i = 0; return () => `n${++i}`; })(), today: '2026-12-22' });
  assert.deepEqual(p.entries.map((e) => e.n), casos.map(([, quer]) => quer));
  assert.ok(!/\d{3}\.\d{3}\.\d{3}|\d{11}|0001-90/.test(JSON.stringify(p)), 'nenhum número de documento no que é gravado');
  // A anotação continua cabendo em 80 caracteres, com a máscara aplicada antes do corte.
  const longa = `${'A'.repeat(70)} 123.456.789-00`; assert.equal(importPlan([{ d: '2026-12-21', v: 1, dir: 'out', desc: longa, g: 'outros', on: true }], { groups: ['outros'], newId: () => 'x', today: '2026-12-22' }).entries[0].n, `${'A'.repeat(70)} ***.***.*`);
});
