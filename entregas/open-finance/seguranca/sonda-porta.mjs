// Sonda do Léo (OF-R1) na função `pluggy`. Uso: node entregas/open-finance/seguranca/sonda-porta.mjs
// Tudo fictício: Supabase e Pluggy de mentira em memória; nenhuma rede. Não altera nada; só imprime.
// O Supabase de mentira daqui imita a ORDEM de conferência de um projeto de verdade como eu a entendo (suposição, não
// verificada contra projeto real): primeiro a chave do projeto (`apikey`), depois o token.
// Sai com 1 se algum caso marcado "esperado" não bater.
import { criar, cortar } from '../../../supabase/functions/pluggy/nucleo.js';

const SB = 'https://projeto.exemplo.test', API = 'https://pluggy.exemplo.test';
const DONO = '11111111-1111-4111-8111-111111111111', OUTRO = '22222222-2222-4222-8222-222222222222';
const T_DONO = 'sessao-ficticia-do-dono-0001', T_OUTRO = 'sessao-ficticia-de-outra-conta-0002', T_LIXO = 'sessao-ficticia-que-nao-existe-0009';
const ANON = 'anon-ficticia-do-ambiente-000000', NOVA = 'sb_publishable_ficticia_0000000000';
const ITEM = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', CONTA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SEGREDO = 'segredo-ficticio-de-teste-nao-e-chave', CHAVE = 'chave-temporaria-ficticia';
const tx = (n, extra = {}) => ({ id: `eeeeeeee-eeee-4eee-8eee-${String(n).padStart(12, '0')}`, description: `COMPRA EXEMPLO ${n}`, currencyCode: 'BRL', amount: -10 - n, date: '2026-12-10T00:00:00.000Z', type: 'DEBIT', status: 'POSTED', createdAt: '2026-12-11T10:00:00.000Z', ...extra });

function mundo({ env = {}, aceitas = [ANON], txs = [tx(1)] } = {}) {
  const amb = { REAL_ORIGEM: 'https://site.exemplo.test', SUPABASE_URL: SB, SUPABASE_ANON_KEY: ANON, REAL_DONO_ID: DONO, API_KEY_PLUGGY: SEGREDO, PLUGGY_CLIENT_ID: '99999999-9999-4999-8999-999999999999', PLUGGY_ITEM_IDS: ITEM, ...env };
  const chamadas = [], linhas = [];
  const json = (status, corpo) => new Response(JSON.stringify(corpo), { status });
  const fetchFalso = async (url, opts = {}) => {
    const u = new URL(url); chamadas.push(`${u.origin === SB ? 'SB' : 'PLUGGY'} ${u.pathname}`);
    if (u.origin === SB) {
      if (!aceitas.includes(opts.headers.apikey)) return json(401, { message: 'Invalid API key', hint: 'texto do Supabase' });
      const t = opts.headers.Authorization; return t === `Bearer ${T_DONO}` ? json(200, { id: DONO }) : t === `Bearer ${T_OUTRO}` ? json(200, { id: OUTRO }) : json(401, { msg: 'invalid JWT' });
    }
    if (u.pathname === '/auth') return json(200, { apiKey: CHAVE });
    if (u.pathname.startsWith('/items/')) return json(200, { id: ITEM, connector: { name: 'Banco Exemplo' }, status: 'UPDATED', executionStatus: 'SUCCESS', lastUpdatedAt: '2026-12-21T09:14:00.000Z' });
    if (u.pathname === '/accounts') return json(200, { totalPages: 1, results: [{ id: CONTA, type: 'BANK', taxNumber: '123.456.789-09' }] });
    if (u.pathname === '/v2/transactions') return json(200, { results: txs, next: null });
    return json(404, {});
  };
  const atender = criar({ env: (n) => amb[n] ?? '', fetch: fetchFalso, agora: () => Date.parse('2026-12-22T12:00:00Z'), log: (l) => linhas.push(l), pluggy: API });
  return { atender, chamadas, linhas };
}
const pedir = (w, { token = T_DONO, apikey, rota = 'estado', corpo = '{}' } = {}) => w.atender(new Request(`${SB}/functions/v1/pluggy/${rota}`, { method: 'POST', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(apikey ? { apikey } : {}), 'Content-Type': 'application/json' }, body: corpo }));

let falhas = 0;
const linha = (id, o_que, esperado, obtido) => { const ok = JSON.stringify(esperado) === JSON.stringify(obtido); if (!ok) falhas++; console.log(`${ok ? 'ok   ' : 'FALHA'} ${id} ${o_que}\n        esperado ${JSON.stringify(esperado)}\n        obtido   ${JSON.stringify(obtido)}`); };
const ver = async (w, p) => { const r = await pedir(w, p), j = await r.json().catch(() => ({})); return [r.status, j.erro || '', w.chamadas.filter((c) => c.startsWith('SB')).length, w.chamadas.filter((c) => c.startsWith('PLUGGY')).length]; };

console.log('== Porta (OF-C16, OF-C17, OF-C18): [HTTP, código, chamadas ao Supabase, chamadas à Pluggy] ==');
// P1 a P4: projeto comum (a chave do ambiente serve). Quem manda uma `apikey` qualquer não pode mudar a resposta.
// P1: desde OF-S01 é uma conferência só: a chave do ambiente serviu e a recusa foi da sessão, então a `apikey` do pedido nem é usada.
linha('P1', 'sem sessão válida + apikey inventada (projeto comum): continua "entre de novo", com uma conferência só', [401, 'sem_sessao', 1, 0], await ver(mundo(), { token: T_LIXO, apikey: 'chave-inventada-por-quem-ataca-000' }));
linha('P2', 'outra conta + apikey inventada: continua fora, sem segunda conferência', [403, 'nao_e_o_dono', 1, 0], await ver(mundo(), { token: T_OUTRO, apikey: 'chave-inventada-por-quem-ataca-000' }));
linha('P3', 'dono + apikey inventada: passa (a do ambiente serviu), uma conferência só', [200, '', 1, 3], await ver(mundo(), { apikey: 'chave-inventada-por-quem-ataca-000' }));
// P5 a P7: projeto com as chaves antigas desligadas (só a NOVA serve).
linha('P5', 'chaves antigas desligadas, dono com a chave nova: passa', [200, '', 2, 3], await ver(mundo({ aceitas: [NOVA] }), { apikey: NOVA }));
linha('P6', 'chaves antigas desligadas, sessão vencida com a chave nova: "entre de novo"', [401, 'sem_sessao', 2, 0], await ver(mundo({ aceitas: [NOVA] }), { token: T_LIXO, apikey: NOVA }));
linha('P7', 'chaves antigas desligadas, outra conta com a chave nova: fora', [403, 'nao_e_o_dono', 2, 0], await ver(mundo({ aceitas: [NOVA] }), { token: T_OUTRO, apikey: NOVA }));
// P8: cabeçalho e caminho.
linha('P8', '"bearer" minúsculo não é aceito (o app manda "Bearer")', [401, 'sem_sessao', 0, 0], await (async () => { const w = mundo(); const r = await w.atender(new Request(`${SB}/functions/v1/pluggy/estado`, { method: 'POST', headers: { Authorization: `bearer ${T_DONO}` }, body: '{}' })); return [r.status, (await r.json()).erro, w.chamadas.length, 0]; })());
linha('P9', 'rota com caminho a mais (/pluggy/x/../estado/) continua sendo só estado ou lancamentos', [200, ''], await (async () => { const w = mundo(); const r = await w.atender(new Request(`${SB}/functions/v1/pluggy/x/estado/`, { method: 'POST', headers: { Authorization: `Bearer ${T_DONO}` }, body: '{}' })); return [r.status, (await r.json()).erro || '']; })());
// P10: corpo hostil no pedido de lançamentos.
for (const [nome, corpo] of [['__proto__ no corpo', '{"inicio":"2026-12-01","__proto__":{"x":1}}'], ['__proto__ em desde', '{"inicio":"2026-12-01","desde":{"__proto__":"2026-12-01T00:00:00Z"}}'], ['cursor com &', '{"inicio":"2026-12-01","cont":{"aaaaaaaaaaaa":"x&accountId=outra"}}'], ['rever com id de outra forma', '{"inicio":"2026-12-01","rever":["eeeeeeee-eeee-4eee-8eee-000000000001,x"]}'], ['corpo de 20.001 caracteres', JSON.stringify({ inicio: '2026-12-01', rever: [], x: 'a'.repeat(20001) })], ['lista no lugar de objeto', '[]'], ['inicio de 13 meses atrás', '{"inicio":"2025-11-01"}'], ['inicio amanhã', '{"inicio":"2026-12-23"}']])
  linha('P10', `lancamentos, ${nome}: recusado antes da Pluggy`, [400, 'pedido_invalido', 1, 0], await ver(mundo(), { rota: 'lancamentos', corpo }));
// P11: cabeçalhos de toda resposta.
{ const w = mundo(); const r = await pedir(w, { token: T_OUTRO }); linha('P11', 'recusa sai sem cache e sem adivinhar tipo', ['no-store', 'nosniff'], [r.headers.get('Cache-Control'), r.headers.get('X-Content-Type-Options')]); }

console.log('\n== Corte do lançamento (OF-C18 "dados a mais"): o que sai quando a descrição vem vazia ou torta ==');
const conta = { tipo: 'conta', doc: '12345678909' };
const d = (extra) => cortar(tx(1, extra), conta)?.desc;
// Achado OF-S02: sem `description`, a função manda o texto bruto do banco (`descriptionRaw`), que o OPEN-FINANCE.md não cita.
linha('C1', 'description vazia: o texto bruto do banco (com agência e conta fictícias) NÃO deveria sair', '', d({ description: '', descriptionRaw: 'TED 0001 98765-4 BELTRANO DE TAL' }));
linha('C2', 'description que não é texto (objeto): vira texto vazio, não "[object Object]"', '', d({ description: { a: 1 }, descriptionRaw: undefined }));
linha('C3', 'description que não é texto (lista com HTML): vira texto vazio', '', d({ description: ['<img src=x onerror=1>'] }));
linha('C4', 'description numérica: vira texto vazio', '', d({ description: 12345678909 }));

console.log(`\nsonda-porta: ${falhas} caso(s) fora do esperado`);
process.exit(falhas ? 1 : 0);
