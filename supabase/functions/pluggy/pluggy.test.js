// Testes da função `pluggy` com uma Pluggy e um Supabase de mentira (nenhuma rede, nenhum dado real).
// Tudo aqui é fictício: ids, nomes, documentos e valores foram inventados para o teste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criar, cortar, diaDeBrasilia, lerPedido, ref12, OPS, MSG } from './nucleo.js';

const SB = 'https://projeto.exemplo.test', API = 'https://pluggy.exemplo.test';
const DONO = '11111111-1111-4111-8111-111111111111', OUTRO = '22222222-2222-4222-8222-222222222222';
const T_DONO = 'sessao-ficticia-do-dono-0001', T_OUTRO = 'sessao-ficticia-de-outra-conta-0002';
const ITEM = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', ITEM2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CONTA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', CARTAO = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SEGREDO = 'segredo-ficticio-de-teste-nao-e-chave', CHAVE = 'chave-temporaria-ficticia';
const CPF_TITULAR = '123.456.789-09', NOME_TITULAR = 'Titular Ficticio da Silva';
const tx = (n, extra = {}) => ({
  id: `eeeeeeee-eeee-4eee-8eee-${String(n).padStart(12, '0')}`, description: `COMPRA EXEMPLO ${n}`, currencyCode: 'BRL', amount: -10 - n, date: '2026-12-10T00:00:00.000Z',
  type: 'DEBIT', status: 'POSTED', balance: 4321.09, accountId: CONTA, providerCode: 'NSU777', category: 'Categoria Paga', merchant: { name: 'Loja Paga', cnpj: '12345678000190' },
  createdAt: `2026-12-11T10:00:${String(n % 60).padStart(2, '0')}.000Z`, updatedAt: '2026-12-11T10:00:00.000Z', ...extra,
});

/** Monta um mundo de mentira. `m` troca respostas; devolve { atender, chamadas, linhas }. */
function mundo(m = {}) {
  const amb = { REAL_ORIGEM: 'https://site.exemplo.test', SUPABASE_URL: SB, SUPABASE_ANON_KEY: 'anon-ficticia', REAL_DONO_ID: DONO, API_KEY_PLUGGY: SEGREDO, PLUGGY_CLIENT_ID: '99999999-9999-4999-8999-999999999999', PLUGGY_ITEM_IDS: ITEM, PLUGGY_CHAVE_DESDE: '2026-12-01', ...(m.env || {}) };
  const chamadas = [], linhas = [];
  const json = (status, corpo, headers = {}) => new Response(JSON.stringify(corpo), { status, headers });
  const txs = m.txs || { [CONTA]: [tx(1), tx(2)], [CARTAO]: [] };
  const fetchFalso = async (url, opts = {}) => {
    const u = new URL(url); chamadas.push(`${opts.method || 'GET'} ${u.origin === API ? '' : 'SB'}${u.pathname}${u.search}`);
    if (m.rede) return m.rede(u, opts, json);
    if (u.origin === SB) { const t = opts.headers.Authorization; return t === `Bearer ${T_DONO}` ? json(200, { id: DONO, email: 'dono@exemplo.test' }) : t === `Bearer ${T_OUTRO}` ? json(200, { id: OUTRO }) : json(401, { msg: 'invalid JWT' }); }
    if (u.pathname === '/auth') { const b = JSON.parse(opts.body); if (m.auth) return m.auth(json); return b.clientSecret === amb.API_KEY_PLUGGY ? json(200, { apiKey: CHAVE }) : json(401, { code: 401, codeDescription: 'CLIENT_KEYS_UNAUTHORIZED', message: 'Client keys are invalid' }); }
    if (opts.headers['X-API-KEY'] !== CHAVE) return json(403, { code: 403, message: 'Missing or invalid authorization token' });
    if (m.dados) { const r = m.dados(u, json); if (r) return r; }
    if (u.pathname.startsWith('/items/')) return u.pathname.endsWith(ITEM) ? json(200, { id: ITEM, connector: { name: 'Banco <b>Exemplo</b>' }, status: 'UPDATED', executionStatus: 'SUCCESS', lastUpdatedAt: '2026-12-21T09:14:00.000Z', consentExpiresAt: null, parameter: { cpf: CPF_TITULAR } }) : json(404, { code: 404, codeDescription: 'ITEM_NOT_FOUND', message: 'item not found' });
    if (u.pathname === '/accounts') return json(200, { page: 1, total: 2, totalPages: 1, results: [
      { id: CONTA, type: 'BANK', subtype: 'CHECKING_ACCOUNT', number: '0001/98765-4', name: 'Conta Corrente', balance: 98765.43, itemId: ITEM, taxNumber: CPF_TITULAR, owner: NOME_TITULAR, bankData: { transferNumber: '0001/98765-4', closingBalance: 98765.43 } },
      { id: CARTAO, type: 'CREDIT', subtype: 'CREDIT_CARD', number: 'xxxx4242', name: 'Cartão Exemplo', balance: 1500.55, itemId: ITEM, taxNumber: CPF_TITULAR, owner: NOME_TITULAR, creditData: { creditLimit: 20000 } }] });
    if (u.pathname === '/v2/transactions') {
      const todos = txs[u.searchParams.get('accountId')] || [], ids = u.searchParams.get('ids');
      if (ids) return json(200, { results: todos.filter((t) => ids.split(',').includes(t.id)), next: null });
      return json(200, { results: todos, next: null });
    }
    return json(404, {});
  };
  const atender = criar({ env: (n) => amb[n] ?? '', fetch: fetchFalso, agora: m.agora || (() => Date.parse('2026-12-22T12:00:00Z')), log: (l) => linhas.push(l), pluggy: API });
  return { atender, chamadas, linhas, amb };
}
const pedir = (w, rota, corpo, { token = T_DONO, metodo = 'POST', cru } = {}) => w.atender(new Request(`${SB}/functions/v1/pluggy/${rota}`, { method: metodo, headers: token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : {}, ...(metodo === 'POST' ? { body: cru ?? JSON.stringify(corpo) } : {}) }));
const LANC = { inicio: '2026-12-01' };

test('OF-06 porta fechada: sem token, token inválido, outra conta, método errado; nada disso chega à Pluggy', async () => {
  const w = mundo();
  for (const [opts, http, erro] of [[{ token: '' }, 401, 'sem_sessao'], [{ token: 'curto' }, 401, 'sem_sessao'], [{ token: 'sessao-ficticia-que-nao-existe-0009' }, 401, 'sem_sessao'], [{ token: T_OUTRO }, 403, 'nao_e_o_dono'], [{ metodo: 'GET' }, 405, 'metodo'], [{ metodo: 'DELETE' }, 405, 'metodo']]) {
    for (const rota of ['estado', 'lancamentos']) {
      const r = await pedir(w, rota, LANC, opts), j = await r.json();
      assert.equal(r.status, http, `${rota} ${JSON.stringify(opts)}`); assert.equal(j.erro, erro); assert.equal(j.msg, MSG[erro]);
      assert.deepEqual(Object.keys(j).sort(), ['erro', 'msg']);
    }
  }
  assert.equal(w.chamadas.filter((c) => !c.includes('SB/')).length, 0, 'nenhuma chamada à Pluggy para quem não é o dono');
});

test('OF-06 fecha por padrão: sem REAL_DONO_ID ninguém passa, nem o dono; a resposta lista só o nome do segredo', async () => {
  for (const id of ['', 'nao-e-uuid']) {
    const w = mundo({ env: { REAL_DONO_ID: id } }), r = await pedir(w, 'lancamentos', LANC), j = await r.json();
    assert.equal(r.status, 503); assert.equal(j.erro, 'nao_configurado'); // o que vai na lista `falta` neste caso mudou na ordem OF-C17 e é conferido no caso dela
    assert.equal(w.chamadas.filter((c) => !c.includes('SB/')).length, 0);
  }
  // Sem as variáveis da plataforma não dá para conferir a sessão: 503 sem lista nenhuma (quem pergunta ainda é anônimo).
  const s = mundo({ env: { SUPABASE_URL: '' } }), rs = await pedir(s, 'estado', {});
  assert.equal(rs.status, 503); assert.deepEqual(Object.keys(await rs.json()).sort(), ['erro', 'msg']);
});

test('OF-06 segredo que falta ou está trocado: 503 com NOMES, nunca valores; sem chamar a Pluggy', async () => {
  const w = mundo({ env: { API_KEY_PLUGGY: '', PLUGGY_ITEM_IDS: '' } }), r = await pedir(w, 'estado', {}), txt = await r.text();
  assert.equal(r.status, 503); assert.deepEqual(JSON.parse(txt).falta, ['API_KEY_PLUGGY', 'PLUGGY_ITEM_IDS']);
  // Client Secret trocado pela chave temporária (JWT); Client ID com o Client Secret dentro; itemId que não é UUID; origem com caminho.
  const e = { API_KEY_PLUGGY: 'eyJhbGciOi.ficticio.ficticio', PLUGGY_ITEM_IDS: 'meu-banco', PLUGGY_CLIENT_ID: `${'pluggy'}_${'sk'}_ficticio_no_lugar_errado`, REAL_ORIGEM: 'https://site.exemplo.test/real' };
  const w2 = mundo({ env: e }), r2 = await pedir(w2, 'estado', {}), t2 = await r2.text();
  assert.deepEqual(JSON.parse(t2).formato.sort(), ['API_KEY_PLUGGY', 'PLUGGY_CLIENT_ID', 'PLUGGY_ITEM_IDS', 'REAL_ORIGEM']);
  for (const v of Object.values(e)) assert.ok(!t2.includes(v), 'valor de segredo na resposta');
  assert.equal([...w.chamadas, ...w2.chamadas].filter((c) => !c.includes('SB/')).length, 0);
  assert.equal(r2.headers.get('access-control-allow-origin'), null, 'origem fora do formato não vira cabeçalho');
});

test('OF-06 corpo fora do contrato: 400, sem eco do que veio', async () => {
  const w = mundo(), uuid = tx(1).id;
  const ruins = [
    ['{', 'JSON quebrado'], ['[]', 'lista'], ['null', 'nulo'], ['"<script>alert(1)</script>"', 'texto'], [JSON.stringify({}), 'sem inicio'],
    [JSON.stringify({ inicio: '2026-02-31' }), 'data impossível'], [JSON.stringify({ inicio: '2027-01-01' }), 'futuro'], [JSON.stringify({ inicio: '2025-12-21' }), 'mais de 12 meses'],
    [JSON.stringify({ inicio: 20261201 }), 'número'], [JSON.stringify({ ...LANC, extra: 1 }), 'campo a mais'], [JSON.stringify({ ...LANC, __proto__x: 1 }), 'campo estranho'],
    [JSON.stringify({ ...LANC, desde: { 'nao-e-ref': '2026-12-01T00:00:00.000Z' } }), 'ref ruim'], [JSON.stringify({ ...LANC, desde: { aaaaaaaaaaaa: 'ontem' } }), 'carimbo ruim'],
    [JSON.stringify({ ...LANC, desde: [] }), 'desde lista'], [JSON.stringify({ ...LANC, rever: ['1; DROP TABLE'] }), 'id ruim'], [JSON.stringify({ ...LANC, rever: uuid }), 'rever texto'],
    [JSON.stringify({ ...LANC, rever: Array.from({ length: 501 }, () => uuid) }), '501 ids'], [JSON.stringify({ ...LANC, cont: { aaaaaaaaaaaa: 'a b&accountId=outra' } }), 'cursor com injeção'],
    [JSON.stringify({ ...LANC, x: 'A'.repeat(21000) }), 'grande demais'],
  ];
  for (const [cru, nome] of ruins) {
    const r = await pedir(w, 'lancamentos', null, { cru }), t = await r.text();
    assert.equal(r.status, 400, nome); assert.equal(t, JSON.stringify({ erro: 'pedido_invalido', msg: MSG.pedido_invalido }), nome);
  }
  assert.equal((await pedir(w, 'estado', { a: 1 })).status, 400, 'estado só aceita {}');
  assert.equal((await pedir(w, 'outra', {})).status, 404);
  assert.equal(w.chamadas.filter((c) => !c.includes('SB/')).length, 0, 'pedido ruim não chega à Pluggy');
});

test('OF-06 resposta mínima: sem saldo, número de conta, nome, documento, paymentData, itemId nem id de conta', async () => {
  const hostil = tx(3, { description: '<img src=x onerror=alert(1)> PIX ENVIADO FULANO DE TAL 123.456.789-00 fulano@exemplo.test\u0000\n\u2028 fim', paymentData: { payer: { name: 'Titular Ficticio', documentNumber: { type: 'CPF', value: CPF_TITULAR }, accountNumber: '98765-4', branchNumber: '0001' }, receiver: { name: 'Fulano de Tal Recebedor', documentNumber: { type: 'CPF', value: '987.654.321-00' }, accountNumber: '55555-5' }, paymentMethod: 'PIX' }, operationType: 'PIX' });
  const w = mundo({ txs: { [CONTA]: [tx(1), hostil], [CARTAO]: [tx(4, { accountId: CARTAO, amount: 120, creditCardMetadata: { installmentNumber: 2, totalInstallments: 6, cardNumber: '4242', billId: 'fatura-1', totalAmount: 720 } })] } });
  const r = await pedir(w, 'lancamentos', LANC), t = await r.text(), j = JSON.parse(t);
  assert.equal(r.status, 200);
  for (const proibido of ['98765', '4321.09', '1500.55', '20000', NOME_TITULAR, 'Titular', CPF_TITULAR, '12345678909', '987.654.321', 'Recebedor', '55555', ITEM, CONTA, CARTAO, CHAVE, SEGREDO, 'paymentData', 'balance', 'merchant', 'Loja Paga', 'Categoria Paga', 'NSU777', '4242', 'fatura-1', 'fulano@exemplo', 'dono@exemplo'])
    assert.ok(!t.includes(proibido), `a resposta traz "${proibido}"`);
  assert.deepEqual(Object.keys(j).sort(), ['chaveGeradaEm', 'conexoes', 'contas', 'reverCompleto', 'revistos', 'sumiram']);
  const [conta, cartao] = j.contas;
  assert.deepEqual(Object.keys(conta).sort(), ['con', 'cont', 'desde', 'fora', 'itens', 'lida', 'mais', 'ref', 'tipo']);
  assert.equal(conta.ref, await ref12(CONTA)); assert.equal(conta.con, await ref12(ITEM)); assert.equal(conta.tipo, 'conta'); assert.equal(cartao.tipo, 'cartao');
  for (const it of [...conta.itens, ...cartao.itens]) assert.deepEqual(Object.keys(it).sort(), ['amb', 'd', 'desc', 'id', 'meu', 'op', 'parc', 'st', 't', 'v']);
  const h = conta.itens[1];
  assert.equal(h.desc, '<img src=x onerror=alert(1)> PIX ENVIADO FULANO DE TAL ***.***.***-** ******@*******.**** fim'); // HTML segue como texto (quem mostra usa esc); documento e e-mail mascarados; caractere de controle vira espaço
  assert.equal(h.meu, false); assert.equal(h.op, 'PIX'); assert.equal(h.v, 13); assert.equal(h.t, 'out'); assert.equal(h.d, '2026-12-10');
  assert.deepEqual(cartao.itens[0].parc, { n: 2, de: 6 }); assert.equal(cartao.itens[0].t, 'out'); assert.equal(cartao.itens[0].amb, false);
  assert.equal(j.conexoes[0].banco, 'Banco <b>Exemplo</b>'); assert.equal(j.conexoes[0].situacao, 'ok'); assert.equal(j.chaveGeradaEm, '2026-12-01');
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://site.exemplo.test'); assert.equal(r.headers.get('cache-control'), 'no-store');
});

test('OF-06 registro: só rota, código e contagens; nunca token, chave, descrição ou valor', async () => {
  const w = mundo({ txs: { [CONTA]: [tx(1, { description: 'DESCRICAO SECRETA', amount: -777.77 })] } });
  await pedir(w, 'lancamentos', LANC); await pedir(w, 'estado', {}, { token: T_OUTRO }); await pedir(w, 'lancamentos', null, { cru: '{"segredo":"NAO REGISTRAR"}' });
  assert.equal(w.linhas.length, 3);
  for (const l of w.linhas) {
    assert.deepEqual(Object.keys(JSON.parse(l)).sort(), ['contas', 'erro', 'fn', 'fora', 'http', 'itens', 'ms', 'rota']);
    for (const p of [T_DONO, T_OUTRO, CHAVE, SEGREDO, 'DESCRICAO', '777', 'NAO REGISTRAR', DONO, OUTRO, ITEM, CONTA]) assert.ok(!l.includes(p), `o registro traz "${p}"`);
  }
  assert.deepEqual(w.linhas.map((l) => [JSON.parse(l).http, JSON.parse(l).erro, JSON.parse(l).itens]), [[200, '', 1], [403, 'nao_e_o_dono', 0], [400, 'pedido_invalido', 0]]);
});

test('OF-06 erros da Pluggy viram frase nossa; o texto dela nunca é repassado', async () => {
  const casos = [['CLIENT_KEYS_UNAUTHORIZED', 401, 502, 'chave_recusada'], ['CLIENT_SECRET_EXPIRED', 401, 502, 'chave_vencida'], ['CLIENT_DISABLED', 401, 502, 'acesso_desligado'], ['CLIENT_IP_NOT_ALLOWED', 403, 502, 'ip_recusado'], ['INTERNAL_SERVER_ERROR', 500, 502, 'pluggy_fora']];
  for (const [cod, st, http, erro] of casos) {
    const w = mundo({ auth: (json) => json(st, { code: st, codeDescription: cod, message: 'TEXTO DA PLUGGY <script>' }) }), r = await pedir(w, 'lancamentos', LANC), t = await r.text();
    assert.equal(r.status, http, cod); assert.equal(JSON.parse(t).erro, erro); assert.ok(!t.includes('TEXTO DA PLUGGY') && !t.includes(cod), cod);
  }
  const lento = mundo({ dados: (u, json) => json(429, { message: 'too many' }, { 'retry-after': '17' }) }), rl = await pedir(lento, 'estado', {});
  assert.equal(rl.status, 429); assert.deepEqual(await rl.json(), { erro: 'devagar', msg: MSG.devagar, esperar: 17 });
  const fora = mundo({ dados: (u, json) => (u.pathname === '/v2/transactions' ? json(200, { results: 'não é lista' }) : null) });
  assert.equal((await (await pedir(fora, 'lancamentos', LANC)).json()).erro, 'pluggy_fora');
  const caiu = mundo({ rede: async (u, o, json) => { if (u.origin === SB) return json(200, { id: DONO }); throw new Error('rede caiu com detalhe interno'); } }), rc = await pedir(caiu, 'estado', {}), tc = await rc.text();
  assert.equal(rc.status, 502); assert.ok(!tc.includes('detalhe'));
  const semSb = mundo({ rede: async () => { throw new Error('x'); } });
  assert.equal((await pedir(semSb, 'estado', {})).status, 503, 'servidor de contas fora do ar não vira "entre de novo"');
});

test('OF-06 chave temporária: pedida uma vez, guardada na memória, refeita se a Pluggy recusar; vence em 90 min', async () => {
  let agora = Date.parse('2026-12-22T12:00:00Z'), recusa = 0;
  const w = mundo({ agora: () => agora, dados: (u, json) => (recusa-- > 0 ? json(401, { code: 401, message: 'expired' }) : null) });
  await pedir(w, 'estado', {}); await pedir(w, 'estado', {});
  const auths = () => w.chamadas.filter((c) => c.startsWith('POST /auth')).length;
  assert.equal(auths(), 1);
  recusa = 1; assert.equal((await pedir(w, 'estado', {})).status, 200); assert.equal(auths(), 2, 'recusada no meio: pede outra e repete a leitura');
  agora += 91 * 60000; await pedir(w, 'estado', {}); assert.equal(auths(), 3);
  recusa = 99; const r = await pedir(w, 'estado', {}); assert.equal(r.status, 200); assert.equal((await r.json()).conexoes[0].situacao, 'semdado', 'recusa que não passa: situação desconhecida, sem laço infinito');
});

test('OF-06 busca: primeira vez por data, depois por "criado desde"; nunca os dois; cursor e continuação', async () => {
  const ref = await ref12(CONTA);
  const pags = { '': { results: [tx(1), tx(2)], next: `?accountId=${CONTA}&after=Y3Vyc29yMQ%3D%3D` }, 'Y3Vyc29yMQ==': { results: [tx(3)], next: null } };
  const w = mundo({ dados: (u, json) => (u.pathname === '/v2/transactions' && u.searchParams.get('accountId') === CONTA && !u.searchParams.get('ids') ? json(200, pags[u.searchParams.get('after') || '']) : null) });
  const j = await (await pedir(w, 'lancamentos', LANC)).json(), c = j.contas[0];
  assert.equal(c.itens.length, 3); assert.equal(c.mais, false); assert.equal(c.cont, null); assert.equal(c.desde, '2026-12-11T10:00:03.000Z', 'o carimbo é o maior "criado em" lido');
  const lidas = w.chamadas.filter((x) => x.includes(`accountId=${CONTA}`));
  assert.ok(lidas.every((x) => x.includes('dateFrom=2026-12-01') && !x.includes('createdAtFrom')));
  w.chamadas.length = 0;
  await pedir(w, 'lancamentos', { ...LANC, desde: { [ref]: c.desde } });
  const depois = w.chamadas.filter((x) => x.includes(`accountId=${CONTA}`));
  assert.ok(depois.every((x) => x.includes('createdAtFrom=2026-12-11T10%3A00%3A03.000Z') && !x.includes('dateFrom')));
  // Mais páginas do que o limite por chamada: devolve `mais` e o cursor; o carimbo só anda com o que foi lido.
  const semFim = mundo({ dados: (u, json) => (u.pathname === '/v2/transactions' && u.searchParams.get('accountId') === CONTA ? json(200, { results: [tx(+(u.searchParams.get('after') || 'p0').slice(1))], next: `?after=p${+(u.searchParams.get('after') || 'p0').slice(1) + 1}` }) : null) });
  const s1 = (await (await pedir(semFim, 'lancamentos', LANC)).json()).contas[0];
  assert.equal(s1.itens.length, 5); assert.equal(s1.mais, true); assert.equal(s1.cont, 'p5');
  const s2 = (await (await pedir(semFim, 'lancamentos', { ...LANC, cont: { [ref]: s1.cont } })).json()).contas[0];
  assert.deepEqual(s2.itens.map((i) => i.id), [5, 6, 7, 8, 9].map((n) => tx(n).id)); assert.equal(s2.cont, 'p10');
  // Sem nada novo, o carimbo não é inventado: fica o que veio.
  const vazio = mundo({ txs: {} }), v = (await (await pedir(vazio, 'lancamentos', LANC)).json()).contas[0];
  assert.equal(v.desde, null); assert.equal(v.lida, true);
});

test('OF-06 conexão vencida não é erro da chamada nem "não houve gasto": não é lida, e nada "sumiu"', async () => {
  const w = mundo({ env: { PLUGGY_ITEM_IDS: `${ITEM},${ITEM2}` }, dados: (u, json) => (u.pathname === `/items/${ITEM}` ? json(200, { connector: { name: 'Banco Exemplo' }, status: 'LOGIN_ERROR', executionStatus: 'USER_AUTHORIZATION_REVOKED', lastUpdatedAt: '2026-12-01T10:00:00.000Z' }) : null) });
  const r = await pedir(w, 'lancamentos', { ...LANC, rever: [tx(1).id] }), j = await r.json();
  assert.equal(r.status, 200);
  assert.deepEqual(j.conexoes.map((c) => [c.situacao, c.motivo]), [['reconectar', 'revogado'], ['sumiu', '']]);
  assert.ok(j.contas.every((c) => c.lida === false && c.itens.length === 0));
  assert.deepEqual(j.sumiram, []); assert.equal(j.reverCompleto, false);
  assert.equal(w.chamadas.filter((c) => c.includes('/v2/transactions')).length, 0);
  // Consentimento com data de vencimento já passada: mesma coisa, mesmo que a situação ainda diga "atualizado".
  const venc = mundo({ dados: (u, json) => (u.pathname === `/items/${ITEM}` ? json(200, { status: 'UPDATED', consentExpiresAt: '2026-12-20T00:00:00.000Z' }) : null) });
  assert.deepEqual((await (await pedir(venc, 'estado', {})).json()).conexoes.map((c) => [c.situacao, c.motivo]), [['reconectar', 'venceu']]);
});

test('OF-06 conferir de novo por id: o que mudou volta em `revistos`; o que a Pluggy não tem mais, em `sumiram`', async () => {
  const sumido = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const w = mundo({ txs: { [CONTA]: [tx(1, { amount: -55.5, status: 'POSTED' }), tx(2)], [CARTAO]: [] } });
  const j = await (await pedir(w, 'lancamentos', { ...LANC, rever: [tx(1).id, sumido, tx(1).id] })).json();
  assert.deepEqual(j.revistos.map((r) => [r.id, r.v, r.st, r.ref]), [[tx(1).id, 55.5, 'ok', await ref12(CONTA)]]);
  assert.deepEqual(j.sumiram, [sumido]); assert.equal(j.reverCompleto, true);
});

test('OF-06 CORS só para a origem configurada', async () => {
  const w = mundo(), r = await pedir(w, 'estado', null, { metodo: 'OPTIONS', token: '' });
  assert.equal(r.status, 204); assert.equal(r.headers.get('access-control-allow-origin'), 'https://site.exemplo.test'); assert.equal(r.headers.get('access-control-allow-methods'), 'POST, OPTIONS');
  const s = mundo({ env: { REAL_ORIGEM: '' } }), rs = await pedir(s, 'estado', null, { metodo: 'OPTIONS', token: '' });
  assert.equal(rs.headers.get('access-control-allow-origin'), null, 'sem origem configurada, nenhum site é liberado (nunca "*")');
  assert.equal(w.chamadas.length + s.chamadas.length, 0);
});

test('OF-06 data: meia-noite UTC é "só o dia"; qualquer outra hora vira o dia de Brasília (dúvida 1, regra de partida)', () => {
  const casos = [
    ['2026-12-21T00:00:00.000Z', '2026-12-21'], ['2026-12-21T00:00:00Z', '2026-12-21'], ['2026-12-21', '2026-12-21'],
    ['2026-12-21T02:59:59.000Z', '2026-12-20'], ['2026-12-21T03:00:00.000Z', '2026-12-21'], // domingo 20/12 x segunda 21/12: semanas diferentes
    ['2026-12-20T02:59:00.000Z', '2026-12-19'], ['2027-01-01T02:00:00.000Z', '2026-12-31'], ['2027-01-01T00:00:00.000Z', '2027-01-01'], // virada de ano
    ['2026-03-01T01:30:00.000Z', '2026-02-28'], ['2028-03-01T01:30:00.000Z', '2028-02-29'], ['2026-12-21T23:59:59-03:00', '2026-12-21'],
    ['2026-02-31T00:00:00.000Z', null], ['2026-13-01T00:00:00.000Z', null], ['21/12/2026', null], ['', null], [null, null], [20261221, null], ['2026-12-21T25:00:00.000Z', null],
  ];
  for (const [e, s] of casos) assert.equal(diaDeBrasilia(e), s, String(e));
});

test('OF-06 corte de um lançamento: campo por campo, com entrada hostil', () => {
  const conta = { tipo: 'conta', doc: '12345678909' }, cartao = { tipo: 'cartao', doc: '12345678909' }, b = tx(1);
  const c = (extra, onde = conta) => cortar({ ...b, ...extra }, onde);
  // id
  for (const id of [null, 7, '', 'x', `${b.id}0`, '<b>']) assert.equal(c({ id }), null, `id ${id}`);
  assert.equal(c({ id: b.id.toUpperCase() }).id, b.id);
  // valor: número de verdade, maior que zero, até o teto do app; sempre positivo e no centavo
  for (const amount of ['10', null, NaN, Infinity, 0, 0.004, 1e12, -1e12, {}]) assert.equal(c({ amount }), null, `valor ${amount}`);
  assert.equal(c({ amount: -0.005 }).v, 0.01); assert.equal(c({ amount: -1.005 }).v, 1.01); assert.equal(c({ amount: -9999999.99 }).v, 9999999.99);
  assert.equal(c({ currencyCode: 'USD', amount: -10 }), null, 'outra moeda sem o valor em reais não entra');
  assert.equal(c({ currencyCode: 'USD', amount: -10, amountInAccountCurrency: -54.32 }).v, 54.32);
  // sentido e ambiguidade
  assert.deepEqual([c({}).t, c({}).amb], ['out', false]);
  assert.deepEqual([c({ type: 'CREDIT', amount: 50 }).t, c({ type: 'CREDIT', amount: 50 }).amb], ['in', false]);
  assert.deepEqual([c({ type: 'DEBIT', amount: 50 }).t, c({ type: 'DEBIT', amount: 50 }).amb], ['out', true], 'conta: saída com sinal de entrada é dúvida');
  assert.deepEqual([c({ type: undefined, amount: -50 }).t, c({ type: undefined, amount: -50 }).amb], ['out', true], 'sem tipo: vale o sinal, e é dúvida');
  assert.deepEqual([c({ type: 'DEBIT', amount: 50 }, cartao).t, c({ type: 'DEBIT', amount: 50 }, cartao).amb], ['out', false], 'cartão: compra é positiva');
  assert.deepEqual([c({ type: 'CREDIT', amount: -50 }, cartao).t, c({ type: 'CREDIT', amount: -50 }, cartao).amb], ['in', false]);
  assert.equal(c({ type: 'CREDIT', amount: 50 }, cartao).amb, true);
  // descrição: sempre texto, até 200, sem caractere de controle, com documento mascarado
  assert.equal(c({ description: 'A'.repeat(500) }).desc.length, 200);
  assert.equal(c({ description: 42 }).desc, ''); assert.equal(c({ description: null, descriptionRaw: null }).desc, ''); assert.equal(c({ description: { a: 1 } }).desc, '');
  assert.equal(c({ description: 'TED 12.345.678/0001-90 EXEMPLO LTDA' }).desc, 'TED **.***.***/****-** EXEMPLO LTDA');
  assert.equal(c({ description: `${'X'.repeat(190)} 123.456.789-00` }).desc.includes('123'), false, 'o documento é mascarado antes do corte');
  // situação, operação, parcela
  assert.equal(c({ status: 'PENDING' }).st, 'pend'); assert.equal(c({ status: 'QUALQUER' }).st, 'pend'); assert.equal(c({ status: undefined }).st, 'ok');
  assert.equal(c({ operationType: 'ESTORNO' }).op, 'ESTORNO'); assert.equal(c({ operationType: '<script>' }).op, ''); assert.equal(c({ operationType: 7 }).op, '');
  for (const m of [{ installmentNumber: 0, totalInstallments: 3 }, { installmentNumber: 4, totalInstallments: 3 }, { installmentNumber: 1.5, totalInstallments: 3 }, { installmentNumber: 1, totalInstallments: 421 }, { installmentNumber: '1', totalInstallments: '3' }, { installmentNumber: 1, totalInstallments: 1 }, 'x'])
    assert.equal(c({ creditCardMetadata: m }, cartao).parc, null, JSON.stringify(m));
  // "é conta minha": só sim ou não
  const doc = (v) => ({ documentNumber: { type: 'CPF', value: v } });
  assert.equal(c({ paymentData: { payer: doc('123.456.789-09'), receiver: doc('12345678909') } }).meu, true);
  assert.equal(c({ paymentData: { receiver: doc('123.456.789-09') } }).meu, true, 'saída para o documento do titular da conta');
  assert.equal(c({ paymentData: { payer: doc('123.456.789-09'), receiver: doc('987.654.321-00') } }).meu, false);
  assert.equal(c({ paymentData: { payer: doc(''), receiver: doc('') } }).meu, false, 'dois documentos vazios não são "o mesmo"');
  assert.equal(c({ paymentData: 'x' }).meu, false); assert.equal(c({ paymentData: null }).meu, false);
  for (const ruim of [null, undefined, 'x', 7, [], [b]]) assert.equal(cortar(ruim, conta), null);
});

test('OF-06 pedido: o que passa volta limpo (carimbo normalizado, ids sem repetição)', () => {
  const p = lerPedido({ inicio: '2026-12-01', desde: { aaaaaaaaaaaa: '2026-12-21T09:14:00Z' }, rever: [tx(1).id, tx(1).id] }, '2026-12-22');
  assert.deepEqual(p, { inicio: '2026-12-01', desde: { aaaaaaaaaaaa: '2026-12-21T09:14:00.000Z' }, cont: {}, rever: [tx(1).id] });
  assert.ok(lerPedido({ inicio: '2025-12-22' }, '2026-12-22')); assert.equal(lerPedido({ inicio: '2025-12-21' }, '2026-12-22'), null);
});

test('OF-06 a máscara da função é a mesma do app (cópia idêntica) e nenhum arquivo da função traz chave', () => {
  const ler = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  assert.equal(ler('./mascara.js'), ler('../../../web/src/mascara.js'), 'rode: cp web/src/mascara.js supabase/functions/pluggy/');
  const cara = new RegExp(`${'pluggy'}_${'sk'}_|client_?secret\\s*[:=]\\s*['"]`, 'i'); // o prefixo dos segredos da Pluggy, escrito em pedaços para a busca do repositório não achar este teste
  for (const f of ['./nucleo.js', './index.ts', './mascara.js']) assert.ok(!cara.test(ler(f)), f);
  assert.ok(!/Deno|process\.env/.test(ler('./nucleo.js').replace(/\/\/.*$/gm, '')), 'nucleo.js não lê ambiente por conta própria');
  assert.equal(new Set(OPS).size, OPS.length);
});

/* ---------- Casos da revisão de segurança (ordens OF-C07 em diante). Tudo fictício. ---------- */

test('OF-C07 o Client Secret não precisa ter formato conhecido: antigo com cara de UUID segue para a Pluggy; igual ao Client ID e chave temporária param antes', async () => {
  const CLIENTE = '99999999-9999-4999-8999-999999999999', novo = `${'pluggy'}_${'sk'}_${'f'.repeat(46)}`; // 56 caracteres, como a documentação descreve os novos
  const auth = (w) => w.chamadas.filter((c) => c === 'POST /auth').length;
  // Seguem para /auth (quem diz se a chave vale é a Pluggy): segredo antigo com cara de UUID, segredo novo, texto qualquer.
  for (const seg of ['12345678-1234-4234-8234-123456789012', novo, 'segredo antigo sem prefixo 123']) {
    const w = mundo({ env: { API_KEY_PLUGGY: seg } }), r = await pedir(w, 'estado', {});
    assert.equal(r.status, 200, `segredo ${seg.slice(0, 6)}…`); assert.equal(auth(w), 1);
  }
  // Param antes, sem chamar a Pluggy: o mesmo valor do Client ID (também em maiúsculas) e a chave temporária.
  for (const seg of [CLIENTE, CLIENTE.toUpperCase(), 'eyJhbGciOi.ficticio.ficticio']) {
    const w = mundo({ env: { API_KEY_PLUGGY: seg } }), r = await pedir(w, 'estado', {}), t = await r.text();
    assert.equal(r.status, 503); assert.deepEqual(JSON.parse(t).formato, ['API_KEY_PLUGGY']); assert.equal(auth(w), 0); assert.ok(!t.includes(seg));
  }
  // Client ID: a documentação não descreve o formato. Passa o que não é engano visível; param a chave temporária e o segredo no lugar errado.
  const livre = mundo({ env: { PLUGGY_CLIENT_ID: 'cliente-ficticio-sem-formato-de-uuid' } });
  assert.equal((await pedir(livre, 'estado', {})).status, 200);
  for (const cid of [novo, 'eyJhbGciOi.ficticio.ficticio']) {
    const w = mundo({ env: { PLUGGY_CLIENT_ID: cid } }), r = await pedir(w, 'estado', {});
    assert.equal(r.status, 503); assert.deepEqual((await r.json()).formato, ['PLUGGY_CLIENT_ID']); assert.equal(auth(w), 0);
  }
  // Segredo errado que passa pela conferência de forma: a Pluggy recusa e a frase diz o que conferir, sem repetir nada do que veio.
  const w = mundo({ auth: (json) => json(401, { code: 401, codeDescription: 'CLIENT_KEYS_UNAUTHORIZED', message: 'texto da Pluggy que não pode vazar' }) }), r = await pedir(w, 'estado', {}), t = await r.text();
  assert.equal(r.status, 502); assert.equal(JSON.parse(t).erro, 'chave_recusada'); assert.ok(!t.includes('vazar'));
});

test('OF-C15 caracteres invisíveis: a função tira largura zero e viradas de direção da descrição e do nome do banco', async () => {
  const { cortar } = await import('./nucleo.js');
  const conta = { tipo: 'conta', doc: '12345678909' }, c = (description) => cortar(tx(1, { description }), conta).desc;
  assert.equal(c('LOJA\u202EOLEP'), 'LOJAOLEP', 'sem a virada, o texto é lido na ordem em que foi escrito');
  assert.equal(c('MER\u200BCADO EXEMPLO'), 'MERCADO EXEMPLO', 'largura zero sai sem deixar espaço: a regra de "mercado" continua valendo');
  assert.equal(c('\uFEFFA\u200C\u200D\u200E\u200F\u202A\u202B\u202C\u202D\u2060\u2066\u2067\u2068\u2069\u00ADB'), 'AB');
  assert.equal(c('PIX\u200B 123.456.789\u200B-00 FULANO'), 'PIX ***.***.***-** FULANO', 'invisível no meio do CPF não esconde o CPF da máscara');
  // O nome do banco passa pela mesma limpeza.
  const w = mundo({ dados: (u, json) => (u.pathname === `/items/${ITEM}` ? json(200, { id: ITEM, connector: { name: 'Banco\u202E olpmexE\u200B' }, status: 'UPDATED', executionStatus: 'SUCCESS', lastUpdatedAt: '2026-12-21T09:14:00.000Z' }) : null) });
  const j = await (await pedir(w, 'estado', {})).json();
  assert.equal(j.conexoes[0].banco, 'Banco olpmexE');
});

test('OF-C16 chave pública do projeto: recusada a do ambiente, a função confere a sessão com a que o app mandou; a dúvida que sobra tem erro próprio', async () => {
  const NOVA = 'sb_publishable_ficticia_0000000000', ANTIGA = 'anon-ficticia';
  // Projeto fictício com as chaves antigas desligadas: só a chave nova serve; com a antiga o Supabase responde 401 falando da chave.
  const projeto = (aceita) => (u, opts, json) => {
    if (u.origin !== SB) return json(200, { apiKey: CHAVE });
    if (!aceita.includes(opts.headers.apikey)) return json(401, { message: 'Invalid API key', hint: 'texto do Supabase que não pode vazar' });
    const t = opts.headers.Authorization; return t === `Bearer ${T_DONO}` ? json(200, { id: DONO }) : t === `Bearer ${T_OUTRO}` ? json(200, { id: OUTRO }) : json(401, { msg: 'invalid JWT' });
  };
  const com = (w, token, apikey) => w.atender(new Request(`${SB}/functions/v1/pluggy/estado`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(apikey ? { apikey } : {}) }, body: '{}' }));
  const sb = (w) => w.chamadas.filter((c) => c.startsWith('GET SB/auth/v1/user')).length;
  let w = mundo({ rede: projeto([NOVA]) }), r = await com(w, T_DONO, NOVA);
  assert.notEqual(r.status, 401, 'o dono, com a chave nova no pedido, passa da porta'); assert.equal(sb(w), 2, 'uma tentativa com a chave do ambiente, outra com a do pedido');
  w = mundo({ rede: projeto([NOVA]) }); r = await com(w, T_OUTRO, NOVA);
  assert.deepEqual([r.status, (await r.json()).erro], [403, 'nao_e_o_dono'], 'a segunda chave não abre nada: quem não é o dono continua fora');
  w = mundo({ rede: projeto([NOVA]) }); r = await com(w, 'sessao-ficticia-que-nao-existe-0009', NOVA);
  assert.deepEqual([r.status, (await r.json()).erro], [401, 'sem_sessao'], 'token inválido com chave válida: é a sessão mesmo');
  // Nenhuma chave serve (ou o pedido veio sem `apikey`): erro próprio, que não manda "entrar de novo", e nada do texto do Supabase.
  for (const apikey of ['', ANTIGA, 'chave com espaço e <b>', 'x'.repeat(601)]) {
    w = mundo({ rede: projeto([NOVA]) }); r = await com(w, T_DONO, apikey); const t = await r.text();
    assert.deepEqual([r.status, JSON.parse(t).erro], [503, 'chave_do_projeto'], `apikey ${apikey.slice(0, 12)}`);
    assert.ok(!/vazar|Invalid/.test(t + w.linhas.join('')), 'o texto do Supabase não vai para a resposta nem para o registro');
    assert.equal(w.chamadas.filter((c) => !c.includes('SB/')).length, 0, 'nada chega à Pluggy');
  }
  // Projeto em que a chave do ambiente serve: nada muda, uma chamada só.
  w = mundo(); r = await com(w, T_DONO, NOVA); assert.equal(r.status, 200); assert.equal(sb(w), 1);
  w = mundo(); r = await com(w, 'sessao-ficticia-que-nao-existe-0009', NOVA); assert.deepEqual([r.status, (await r.json()).erro, sb(w)], [401, 'sem_sessao', 1], 'OF-S01: recusa do token não refaz a conferência com a chave do pedido');
});

test('OF-C17 observações da segurança: origem só https (ou localhost); sem dono configurado, nem o nome do segredo sai na resposta', async () => {
  // (1) REAL_ORIGEM
  for (const [origem, ok] of [['https://site.exemplo.test', true], ['https://site.exemplo.test:8443', true], ['http://localhost:5173', true], ['http://localhost', true],
    ['http://site.exemplo.test', false], ['http://localhost.exemplo.test', false], ['http://127.0.0.1:5173', false], ['https://site.exemplo.test/caminho', false], ['*', false]]) {
    const w = mundo({ env: { REAL_ORIGEM: origem } }), r = await pedir(w, 'estado', {});
    assert.equal(r.status, ok ? 200 : 503, origem); assert.equal(r.headers.get('Access-Control-Allow-Origin'), ok ? origem : null, origem);
    if (!ok) assert.deepEqual((await r.json()).formato, ['REAL_ORIGEM']);
  }
  // (2) sem REAL_DONO_ID: o dono e o estranho recebem a mesma resposta, sem lista; o nome fica no registro da função
  for (const token of [T_DONO, T_OUTRO]) {
    const w = mundo({ env: { REAL_DONO_ID: '' } }), r = await pedir(w, 'estado', {}, { token }), j = await r.json();
    assert.equal(r.status, 503); assert.deepEqual(Object.keys(j).sort(), ['erro', 'msg']); assert.equal(j.erro, 'nao_configurado');
    assert.equal(JSON.parse(w.linhas.at(-1)).falta, 'REAL_DONO_ID');
  }
  // com o dono configurado, só ele vê o que falta
  const w = mundo({ env: { PLUGGY_CLIENT_ID: '' } });
  assert.deepEqual((await (await pedir(w, 'estado', {})).json()).falta, ['PLUGGY_CLIENT_ID']);
  assert.deepEqual(Object.keys(await (await pedir(w, 'estado', {}, { token: T_OUTRO })).json()).sort(), ['erro', 'msg']);
});

/* ---------- OF-C18: os casos da revisão de segurança num lugar só (escritos pelo back-end; tabela NÃO validada pelo Léo) ---------- */

const NAO_PODE_SAIR = [SEGREDO, CHAVE, '99999999-9999-4999-8999-999999999999', T_DONO, T_OUTRO, 'dono@exemplo.test', CPF_TITULAR, '12345678909', NOME_TITULAR, 'Titular', '98765', '0001/', 'xxxx4242', '4242', '20000', '1500.55', '4321.09',
  'Categoria Paga', 'Loja Paga', '12345678000190', 'NSU777', ITEM, CONTA, CARTAO, 'anon-ficticia', 'texto da Pluggy', 'invalid JWT'];
const limpoDe = (texto, onde) => { for (const p of NAO_PODE_SAIR) assert.ok(!texto.includes(p), `${onde} traz "${p}"`); };

test('OF-C18 matriz da porta: 10 pedidos, a resposta de cada um e quantas chamadas chegam à Pluggy', async () => {
  const cru = (w, { metodo = 'POST', token = T_DONO, rota = 'estado', corpo = '{}' } = {}) => w.atender(new Request(`${SB}/functions/v1/pluggy/${rota}`, { method: metodo, headers: token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : {}, ...(metodo === 'POST' ? { body: corpo } : {}) }));
  const MATRIZ = [
    // nº, pedido, ambiente, HTTP esperado, código esperado, chamadas à Pluggy
    [1, { token: '' }, {}, 401, 'sem_sessao', 0],
    [2, { token: 'curto' }, {}, 401, 'sem_sessao', 0],
    [3, { token: 'sessao-ficticia-que-nao-existe-0009' }, {}, 401, 'sem_sessao', 0],
    [4, { token: T_OUTRO, rota: 'lancamentos', corpo: JSON.stringify(LANC) }, {}, 403, 'nao_e_o_dono', 0],
    [5, { metodo: 'GET' }, {}, 405, 'metodo', 0],
    [6, { metodo: 'OPTIONS', token: '' }, {}, 204, '', 0],
    [7, { rota: 'saldo' }, {}, 404, 'rota', 0],
    [8, { rota: 'lancamentos', corpo: JSON.stringify({ ...LANC, itemId: ITEM2, url: 'https://outro.exemplo.test' }) }, {}, 400, 'pedido_invalido', 0],
    [9, {}, { REAL_DONO_ID: '' }, 503, 'nao_configurado', 0],
    [10, {}, {}, 200, '', 3],
  ];
  for (const [n, pedido, env, http, cod, pluggy] of MATRIZ) {
    const w = mundo({ env }), r = await cru(w, pedido), t = await r.text();
    assert.equal(r.status, http, `pedido ${n}: HTTP`);
    if (http !== 204) assert.equal(JSON.parse(t).erro || '', cod, `pedido ${n}: código`); else assert.equal(t, '', `pedido ${n}: sem corpo`);
    assert.equal(w.chamadas.filter((c) => !c.includes('SB/')).length, pluggy, `pedido ${n}: chamadas à Pluggy (${w.chamadas.join(' | ')})`);
    limpoDe(t + w.linhas.join('\n'), `pedido ${n}`);
    if (http >= 400) assert.deepEqual(Object.keys(JSON.parse(t)).sort(), ['erro', 'msg'], `pedido ${n}: a recusa traz só código e frase`);
  }
  // Quem não é o dono recebe a MESMA resposta com o servidor inteiro, pela metade ou sem configuração: não descobre o que falta nem que rota existe.
  const vistas = new Set();
  for (const env of [{}, { API_KEY_PLUGGY: '' }, { PLUGGY_ITEM_IDS: 'x' }, { REAL_ORIGEM: '' }]) for (const rota of ['estado', 'lancamentos', 'saldo']) vistas.add(await (await cru(mundo({ env }), { token: T_OUTRO, rota })).text());
  assert.equal(vistas.size, 1);
});

test('OF-C18 cinco casos de vazamento: o que a Pluggy e o Supabase sabem e não pode aparecer na resposta nem no registro', async () => {
  const tudo = async (w, rota, corpo) => { const r = await pedir(w, rota, corpo); return (await r.text()) + '\n' + w.linhas.join('\n'); };
  // 1. busca completa, com conta, cartão e lançamentos cheios de dado a mais
  limpoDe(await tudo(mundo(), 'lancamentos', LANC), 'caso 1 (busca)');
  // 2. estado das conexões (a Pluggy devolve o CPF do titular em `parameter` e o número da conta)
  limpoDe(await tudo(mundo(), 'estado', {}), 'caso 2 (estado)');
  // 3. a Pluggy responde erro com texto e com eco da chave
  for (const status of [400, 401, 403, 404, 429, 500]) {
    const w = mundo({ dados: (u, json) => json(status, { code: status, message: `texto da Pluggy ${SEGREDO} ${CHAVE}`, details: { cpf: CPF_TITULAR } }) });
    limpoDe(await tudo(w, 'lancamentos', LANC), `caso 3 (erro ${status} da Pluggy)`);
  }
  // 4. o login na Pluggy falha devolvendo o que recebeu
  limpoDe(await tudo(mundo({ auth: (json) => json(401, { message: `Client keys are invalid: ${SEGREDO}`, clientId: '99999999-9999-4999-8999-999999999999' }) }), 'estado', {}), 'caso 4 (login recusado)');
  // 5. a rede cai com uma exceção que carrega o endereço e a chave
  const w5 = mundo({ rede: (u, opts, json) => { if (u.origin === SB) return json(200, { id: DONO, email: 'dono@exemplo.test' }); throw new Error(`falha ao chamar ${u.href} com ${SEGREDO} ${opts.headers?.['X-API-KEY'] || ''}`); } });
  const t5 = await tudo(w5, 'lancamentos', LANC); limpoDe(t5, 'caso 5 (exceção da rede)'); assert.ok(!t5.includes('pluggy.exemplo.test'), 'nem o endereço chamado');
});

test('OF-C18 transação com dados a mais: do lançamento saem só os dez campos do contrato', async () => {
  const cheia = tx(7, { description: 'PIX ENVIADO BELTRANO DE TAL 987.654.321-00', descriptionRaw: 'bruto com conta 0001/98765-4', amountInAccountCurrency: -17, balance: 4321.09, category: 'Categoria Paga', categoryId: '05000000',
    paymentData: { payer: { name: NOME_TITULAR, documentNumber: { type: 'CPF', value: CPF_TITULAR }, accountNumber: '98765-4', branchNumber: '0001', routingNumber: '001' }, receiver: { name: 'Beltrano de Tal', documentNumber: { type: 'CPF', value: '987.654.321-00' }, accountNumber: '11111-1' }, paymentMethod: 'PIX', referenceNumber: 'E123', reason: 'texto livre' },
    creditCardMetadata: { cardNumber: 'xxxx4242', billId: 'fatura-ficticia', totalInstallments: 3, installmentNumber: 1, payeeMCC: 5411 }, merchant: { name: 'Loja Paga', businessName: 'Loja Paga LTDA', cnpj: '12345678000190', cnae: '4711' },
    acquirerData: { nsu: 'NSU777' }, operationType: 'PIX', providerId: 'id-do-banco', __proto__: { herdado: 1 }, extra: { qualquer: 'coisa' } });
  const j = await (await pedir(mundo({ txs: { [CONTA]: [cheia], [CARTAO]: [] } }), 'lancamentos', LANC)).json();
  const it = j.contas.flatMap((c) => c.itens)[0];
  assert.deepEqual(Object.keys(it).sort(), ['amb', 'd', 'desc', 'id', 'meu', 'op', 'parc', 'st', 't', 'v']);
  assert.deepEqual([it.d, it.v, it.t, it.op, it.parc], ['2026-12-10', 17, 'out', 'PIX', { n: 1, de: 3 }]);
  assert.equal(it.desc, 'PIX ENVIADO BELTRANO DE TAL ***.***.***-**', 'o nome que o banco escreveu fica; o CPF sai');
  const t = JSON.stringify(j); limpoDe(t, 'a resposta'); for (const p of ['Beltrano de Tal', '987', '11111-1', 'E123', 'texto livre', 'fatura-ficticia', '5411', '4711', 'herdado', 'qualquer', 'bruto']) assert.ok(!t.includes(p), `a resposta traz "${p}"`);
});

test('OF-S01: sessão inválida com um `apikey` inventado é 401, com uma conferência só; o erro da chave só aparece quando a recusa fala da chave', async () => {
  const w = mundo(), conta = () => w.chamadas.filter((c) => c.includes('SB/')).length;
  const r = await w.atender(new Request('https://projeto.exemplo.test/functions/v1/pluggy/estado', { method: 'POST', headers: { Authorization: 'Bearer sessao-ficticia-que-nao-existe-0009', apikey: 'chave-inventada-por-quem-pede-0001' }, body: '{}' }));
  assert.deepEqual([r.status, (await r.json()).erro, conta()], [401, 'sem_sessao', 1]);
});

test('OF-S02: o texto bruto do banco nunca sai, nem com a descrição vazia ou torta', () => {
  const t = (x) => cortar({ id: 'eeeeeeee-eeee-4eee-8eee-000000000001', currencyCode: 'BRL', amount: -10, date: '2026-12-10', type: 'DEBIT', status: 'POSTED', descriptionRaw: 'TED 0001 98765-4 BELTRANO DE TAL', ...x }, { tipo: 'conta', doc: '' }).desc;
  for (const description of [undefined, null, '', 42, {}, ['<b>'], true]) assert.equal(t({ description }), '', JSON.stringify(description));
  assert.equal(t({ description: 'PADARIA EXEMPLO' }), 'PADARIA EXEMPLO');
});

test('projeto sem SUPABASE_ANON_KEY (só chaves novas): vale a chave pública do pedido; sem nenhuma, fecha', async () => {
  const w = mundo({ env: { SUPABASE_ANON_KEY: '' } }), com = (apikey) => w.atender(new Request(`${SB}/functions/v1/pluggy/estado`, { method: 'POST', headers: { Authorization: `Bearer ${T_DONO}`, 'Content-Type': 'application/json', ...(apikey ? { apikey } : {}) }, body: '{}' }));
  assert.equal((await com('sb_publishable_ficticia_0000000000')).status, 200);
  assert.deepEqual([(await com('')).status, w.chamadas.filter((c) => c.startsWith('GET SB')).length], [503, 1]);
});

test('o arquivo de colar no painel é o mesmo código da pasta (rode npm run build:function depois de mexer)', async () => {
  const { buildSync } = await import('esbuild'), { readFileSync } = await import('node:fs'), aqui = (f) => new URL(f, import.meta.url).pathname;
  const novo = buildSync({ entryPoints: [aqui('./index.ts')], bundle: true, format: 'esm', charset: 'utf8', write: false }).outputFiles[0].text, corpo = (t) => t.slice(t.indexOf('var '));
  assert.equal(corpo(readFileSync(aqui('../pluggy.bundle.ts'), 'utf8')), corpo(novo));
});
