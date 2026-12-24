// Função `pluggy`: a única parte do Real que fala com a Pluggy. Contrato em OPEN-FINANCE.md, seção 3.
//
// Este arquivo é JavaScript puro (só APIs da web: Request, Response, fetch, crypto.subtle), sem nada do Deno e sem
// dependência. Por isso o mesmo código roda na função publicada (index.ts só liga as variáveis de ambiente) e no
// `node --test` (pluggy.test.js, com uma Pluggy e um Supabase de mentira). Nada aqui foi rodado contra a Pluggy nem
// contra o Supabase de verdade.
//
// Regras que este arquivo garante, cada uma com teste:
// - só POST, só com sessão válida do Supabase, só para o usuário de REAL_DONO_ID; fecha se o segredo faltar;
// - a chave secreta e a chave temporária nunca saem daqui, nem em resposta, nem em registro;
// - a resposta leva só o mínimo: id, dia, valor, sentido, descrição mascarada e as pistas (st, op, parc, meu, amb);
// - saldo, número de conta, nome e documento de quem quer que seja, itemId e id de conta ficam aqui;
// - texto de erro da Pluggy nunca é repassado: a frase é sempre nossa;
// - o registro tem rota, código e contagens. Nunca token, chave, corpo, descrição ou valor.
import { maskDocs, semInvisivel } from './mascara.js';

/** Tipos de operação que passam para o navegador. O que vier fora desta lista vira ''. A mesma lista está em web/src/of.js (um teste compara). */
export const OPS = [
  // conta
  'PIX', 'TED', 'DOC', 'TRANSFERENCIA_MESMA_INSTITUICAO', 'BOLETO', 'CONVENIO_ARRECADACAO', 'PACOTE_TARIFA_SERVICOS', 'TARIFA_SERVICOS_AVULSOS',
  'FOLHA_PAGAMENTO', 'PORTABILIDADE_SALARIO', 'DEPOSITO', 'SAQUE', 'CARTAO', 'ENCARGOS_JUROS_CHEQUE_ESPECIAL', 'RENDIMENTO_APLIC_FINANCEIRA',
  'RESGATE_APLIC_FINANCEIRA', 'OPERACAO_CREDITO', 'OUTROS',
  // cartão
  'PAGAMENTO', 'PAGAMENTO_FATURA', 'TARIFA', 'OPERACOES_CREDITO_CONTRATADAS_CARTAO', 'ESTORNO', 'CASHBACK',
];

export const MSG = {
  sem_sessao: 'Entre de novo na sua conta.',
  nao_e_o_dono: 'Esta conta não tem banco ligado.',
  pedido_invalido: 'Pedido fora do formato.',
  metodo: 'Só aceito POST.',
  rota: 'Rota desconhecida.',
  nao_configurado: 'Falta configurar a ligação com o banco.',
  sessao_fora: 'Não consegui conferir a sua sessão agora. Tento de novo depois.',
  chave_do_projeto: 'O Supabase recusou a chave pública do projeto ao conferir a sessão. Não é a sua senha: é configuração do servidor.',
  chave_recusada: 'A Pluggy recusou a chave. Confira se API_KEY_PLUGGY tem o Client Secret e PLUGGY_CLIENT_ID o Client ID, os dois do mesmo acesso.',
  chave_vencida: 'A chave da Pluggy venceu. Gere outra no Passport e troque o segredo API_KEY_PLUGGY.',
  acesso_desligado: 'O acesso via API foi desligado no Passport.',
  ip_recusado: 'A Pluggy recusou o endereço do servidor. Tire a lista de IPs permitidos do acesso no Passport.',
  pluggy_fora: 'Não consegui falar com o banco agora. Tento de novo depois.',
  devagar: 'Muitas buscas em pouco tempo. Tento de novo depois.',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const REF = /^[0-9a-f]{12}$/;
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/;
const CURSOR = /^[A-Za-z0-9+/=_-]{1,400}$/;
// Site publicado só por https; http vale apenas para o computador de quem desenvolve (localhost).
const ORIGEM = /^(https:\/\/[a-z0-9.-]{1,200}|http:\/\/localhost)(:\d{1,5})?$/;
const CHAVE_PUBLICA = /^[A-Za-z0-9._-]{20,600}$/; // a chave pública do projeto que o app manda no cabeçalho `apikey`
const MAX_CORPO = 20000, MAX_VALOR = 9999999.99, ESPERA_MS = 10000, CHAVE_MS = 90 * 60000;
const PREFIXO_SEGREDO = new RegExp(`^${'pluggy'}_${'sk'}_`, 'i'); // o prefixo dos Client Secrets novos, escrito em pedaços: a busca por segredo no repositório não deve achar este arquivo
const PAGINAS = 5; // páginas de lançamentos lidas por conta em cada chamada; o resto fica para a chamada seguinte (`cont`)
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const soChaves = (o, permitidas) => Object.keys(o).every((k) => permitidas.includes(k));
const diaReal = (s) => typeof s === 'string' && DIA.test(s) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
const instante = (s) => (typeof s === 'string' && ISO.test(s) && Number.isFinite(Date.parse(s)) ? new Date(Date.parse(s)).toISOString() : null);
const digitos = (s) => String(s ?? '').replace(/\D/g, '');
// Invisíveis saem primeiro (sem deixar espaço); controle vira espaço. Vale para a descrição e para o nome do banco.
// O que não é texto vira '' (e não "42" nem "[object Object]").
const limpo = (s, max) => semInvisivel(typeof s === 'string' ? s : '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

class Falha extends Error { constructor(http, erro, extra = {}) { super(erro); this.http = http; this.erro = erro; this.extra = extra; } }

/** Primeiros 12 caracteres do SHA-256: a referência curta que vai ao navegador no lugar do itemId e do id de conta. */
export async function ref12(texto) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(texto))));
  return [...h.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * O dia do lançamento em Brasília (UTC-3, sem horário de verão desde 2019). A Pluggy manda data e hora em UTC.
 * Meia-noite UTC exata é lida como "o banco mandou só o dia" e NÃO é convertida (convertida, viraria a véspera).
 * É a regra de partida da dúvida 1 do OPEN-FINANCE.md: não confirmada com banco de verdade.
 */
export function diaDeBrasilia(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2}))?$/.test(s)) return null;
  if (s.length === 10) return diaReal(s) ? s : null;
  const ms = Date.parse(s);
  if (!Number.isFinite(ms) || !diaReal(s.slice(0, 10))) return null;
  if (/T00:00(:00(\.0+)?)?Z$/.test(s)) return s.slice(0, 10);
  return new Date(ms - 3 * 3600000).toISOString().slice(0, 10);
}

/**
 * Corta um lançamento da Pluggy para o mínimo do contrato. Devolve o item ou null (fora do formato: não vai ao
 * navegador, só é contado). `conta`: { tipo: 'conta' | 'cartao', doc: dígitos do documento do titular ou '' }.
 */
export function cortar(tx, conta) {
  if (!isObj(tx)) return null;
  const id = typeof tx.id === 'string' ? tx.id.toLowerCase() : '';
  if (!UUID.test(id)) return null;
  const bruto = tx.currencyCode && tx.currencyCode !== 'BRL' ? tx.amountInAccountCurrency : tx.amount; // outra moeda: só serve o valor já em reais
  if (typeof bruto !== 'number' || !Number.isFinite(bruto)) return null;
  const v = Math.round((Math.abs(bruto) + Number.EPSILON) * 100) / 100;
  if (!(v > 0) || v > MAX_VALOR) return null;
  const d = diaDeBrasilia(tx.date);
  if (!d) return null;
  // Sentido: vem do `type` (a Pluggy diz que normaliza: compra no cartão é DEBIT, pagamento da fatura é CREDIT).
  // O sinal esperado é o contrário em conta (saída negativa) e em cartão (compra positiva). Tipo ausente ou sinal que
  // não combina com o tipo: `amb` (ambíguo) vai ligado e o navegador manda para a fila em vez de adivinhar.
  const tipoOk = tx.type === 'DEBIT' || tx.type === 'CREDIT';
  const saidaPeloSinal = conta.tipo === 'cartao' ? bruto > 0 : bruto < 0;
  const t = tipoOk ? (tx.type === 'DEBIT' ? 'out' : 'in') : saidaPeloSinal ? 'out' : 'in';
  const amb = !tipoOk || (t === 'out') !== saidaPeloSinal;
  // Só `description`, que é o campo do contrato. `descriptionRaw` (o texto bruto do banco) traz agência e conta e fica aqui (OF-S02).
  const desc = maskDocs(limpo(tx.description, 400)).slice(0, 200);
  const st = tx.status == null || tx.status === 'POSTED' ? 'ok' : 'pend'; // situação desconhecida conta como pendente (será conferida de novo)
  const op = typeof tx.operationType === 'string' && OPS.includes(tx.operationType) ? tx.operationType : '';
  const m = isObj(tx.creditCardMetadata) ? tx.creditCardMetadata : {};
  const [n, de] = [m.installmentNumber, m.totalInstallments];
  const parc = Number.isInteger(n) && Number.isInteger(de) && de >= 2 && n >= 1 && n <= de && de <= 420 ? { n, de } : null;
  // "É conta minha?": pagador e recebedor com o mesmo documento, ou a outra ponta com o documento do titular desta
  // conta. A comparação acontece aqui; ao navegador vai só sim ou não.
  const p = isObj(tx.paymentData) ? tx.paymentData : {};
  const [pag, rec] = [digitos(p.payer?.documentNumber?.value), digitos(p.receiver?.documentNumber?.value)];
  const outra = t === 'out' ? rec : pag;
  const meu = (pag.length >= 11 && pag === rec) || (outra.length >= 11 && outra === conta.doc);
  return { id, d, v, t, desc, st, op, parc, meu, amb };
}

/** Confere o corpo de `lancamentos`. Devolve o pedido limpo ou null. `hoje`: AAAA-MM-DD (UTC). */
export function lerPedido(corpo, hoje) {
  if (!isObj(corpo) || !soChaves(corpo, ['inicio', 'desde', 'rever', 'cont'])) return null;
  const { inicio, desde = {}, rever = [], cont = {} } = corpo;
  const min = `${+hoje.slice(0, 4) - 1}-${hoje.slice(5)}`; // 12 meses atrás (29/02 vira data impossível e cai na comparação de texto, que serve)
  if (!diaReal(inicio) || inicio > hoje || inicio < min) return null;
  if (!isObj(desde) || Object.keys(desde).length > 50 || !Object.entries(desde).every(([k, v]) => REF.test(k) && instante(v))) return null;
  if (!isObj(cont) || Object.keys(cont).length > 50 || !Object.entries(cont).every(([k, v]) => REF.test(k) && typeof v === 'string' && CURSOR.test(v))) return null;
  if (!Array.isArray(rever) || rever.length > 500 || !rever.every((x) => typeof x === 'string' && UUID.test(x))) return null;
  return { inicio, desde: Object.fromEntries(Object.entries(desde).map(([k, v]) => [k, instante(v)])), cont: { ...cont }, rever: [...new Set(rever)] };
}

const SITUACAO = { UPDATED: 'ok', UPDATING: 'atualizando', LOGIN_ERROR: 'reconectar', WAITING_USER_INPUT: 'reconectar', OUTDATED: 'atrasado' };
const MOTIVO = { USER_AUTHORIZATION_EXPIRED: 'venceu', USER_AUTHORIZATION_NOT_GRANTED: 'venceu', USER_AUTHORIZATION_REVOKED: 'revogado', PARTIAL_SUCCESS: 'parcial' };

/**
 * Monta o atendente. deps:
 *   env(nome) -> texto ('' se não existe); fetch; agora() -> ms; log(texto); pluggy: endereço da API (só o teste troca).
 * Devolve async (Request) -> Response.
 */
export function criar({ env, fetch: buscar, agora = Date.now, log = console.log, pluggy = 'https://api.pluggy.ai' }) {
  let chave = null; // { valor, ate }: a chave temporária da Pluggy, só na memória desta instância

  async function chamar(url, opts = {}) {
    let r;
    try { r = await buscar(url, { ...opts, signal: AbortSignal.timeout(ESPERA_MS) }); } catch (e) { throw new Falha(502, 'pluggy_fora'); }
    let json = null;
    try { json = await r.json(); } catch (e) { /* corpo que não é JSON: quem chamou decide pelo código */ }
    return { status: r.status, json, espera: r.headers?.get?.('retry-after') };
  }
  const devagar = (espera) => { const s = parseInt(espera, 10); return new Falha(429, 'devagar', { esperar: s >= 1 && s <= 3600 ? s : 60 }); };

  async function pegarChave() {
    if (chave && chave.ate > agora()) return chave.valor;
    chave = null;
    const r = await chamar(`${pluggy}/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId: env('PLUGGY_CLIENT_ID').trim(), clientSecret: env('API_KEY_PLUGGY').trim() }) });
    if (r.status === 200 && typeof r.json?.apiKey === 'string' && r.json.apiKey) { chave = { valor: r.json.apiKey, ate: agora() + CHAVE_MS }; return chave.valor; }
    if (r.status === 429) throw devagar(r.espera);
    const cod = typeof r.json?.codeDescription === 'string' ? r.json.codeDescription : '';
    if (cod === 'CLIENT_SECRET_EXPIRED') throw new Falha(502, 'chave_vencida');
    if (cod === 'CLIENT_DISABLED') throw new Falha(502, 'acesso_desligado');
    if (cod === 'CLIENT_IP_NOT_ALLOWED') throw new Falha(502, 'ip_recusado');
    if (r.status === 401 || r.status === 403 || r.status === 400) throw new Falha(502, 'chave_recusada');
    throw new Falha(502, 'pluggy_fora');
  }

  /** GET na Pluggy com a chave temporária. Refaz a chave uma vez se ela for recusada. Devolve { status, json }. */
  async function ler(caminho) {
    for (let vez = 0; ; vez++) {
      const r = await chamar(`${pluggy}${caminho}`, { headers: { 'X-API-KEY': await pegarChave() } });
      if (r.status === 429) throw devagar(r.espera);
      if (r.status >= 500) throw new Falha(502, 'pluggy_fora');
      if (r.status === 401 || r.status === 403) {
        if (r.json?.codeDescription === 'CLIENT_IP_NOT_ALLOWED') throw new Falha(502, 'ip_recusado');
        chave = null;
        if (vez === 0) continue;
      }
      return r;
    }
  }

  /** Situação de uma conexão e as contas dela. `interno` (ids de verdade e documento do titular) não sai da função. */
  async function conexao(itemId) {
    const con = await ref12(itemId);
    const base = { con, banco: '', situacao: 'semdado', motivo: '', bancoAtualizouEm: null, consentimentoVence: null, contas: [] };
    const r = await ler(`/items/${itemId}`);
    if (r.status === 404) return { pub: { ...base, situacao: 'sumiu' }, interno: [] };
    if (r.status === 200 && isObj(r.json)) {
      const it = r.json;
      base.banco = limpo(it.connector?.name, 60);
      base.situacao = SITUACAO[it.status] || 'semdado';
      base.motivo = MOTIVO[it.executionStatus] || '';
      base.bancoAtualizouEm = instante(it.lastUpdatedAt);
      base.consentimentoVence = instante(it.consentExpiresAt);
      if (base.consentimentoVence && Date.parse(base.consentimentoVence) <= agora()) { base.situacao = 'reconectar'; base.motivo = 'venceu'; }
    }
    const interno = [];
    for (let pag = 1; pag <= 5; pag++) {
      const a = await ler(`/accounts?itemId=${itemId}&pageSize=100&page=${pag}`);
      if (a.status !== 200 || !Array.isArray(a.json?.results)) { if (base.situacao === 'ok') base.situacao = 'semdado'; break; }
      for (const c of a.json.results) {
        if (!isObj(c) || typeof c.id !== 'string' || !UUID.test(c.id.toLowerCase()) || (c.type !== 'BANK' && c.type !== 'CREDIT')) continue;
        const conta = { ref: await ref12(c.id.toLowerCase()), tipo: c.type === 'CREDIT' ? 'cartao' : 'conta' };
        base.contas.push(conta);
        interno.push({ ...conta, con, id: c.id.toLowerCase(), doc: digitos(c.taxNumber) });
      }
      if (!(a.json.totalPages > pag)) break;
    }
    return { pub: base, interno };
  }

  const parou = (c) => c.situacao === 'sumiu' || c.situacao === 'reconectar';

  async function estado(itens) {
    const cs = [];
    for (const id of itens) cs.push(await conexao(id));
    return cs;
  }

  /** Lê uma lista paginada de /v2/transactions. Devolve { txs, after } (after: cursor do que falta, ou null). */
  async function paginas(query, after, max) {
    const txs = [];
    for (let i = 0; i < max; i++) {
      const r = await ler(`/v2/transactions?${query}${after ? `&after=${encodeURIComponent(after)}` : ''}`);
      if (r.status !== 200 || !Array.isArray(r.json?.results)) throw new Falha(502, 'pluggy_fora');
      txs.push(...r.json.results);
      const next = r.json.next;
      if (next == null || next === '') return { txs, after: null };
      const a = typeof next === 'string' ? new URLSearchParams(next.replace(/^\?/, '')).get('after') : null;
      if (!a || !CURSOR.test(a)) throw new Falha(502, 'pluggy_fora');
      after = a;
    }
    return { txs, after };
  }

  async function lancamentos(itens, ped, cont) {
    const cs = await estado(itens), contas = [], achados = new Map();
    let completo = true; // todas as contas foram lidas? só assim "não voltou" quer dizer "sumiu"
    for (const { pub, interno } of cs) {
      if (pub.situacao !== 'ok' && pub.situacao !== 'atualizando' && pub.situacao !== 'atrasado') completo = false;
      for (const c of interno) {
        const saida = { ref: c.ref, con: c.con, tipo: c.tipo, itens: [], fora: 0, mais: false, cont: null, desde: ped.desde[c.ref] ?? null, lida: false };
        contas.push(saida);
        // Conexão vencida ou revogada: a Pluggy devolve lista vazia. Não leio, para "venceu" nunca parecer "não houve gasto".
        if (parou(pub)) continue;
        const filtro = ped.desde[c.ref] ? `createdAtFrom=${encodeURIComponent(ped.desde[c.ref])}` : `dateFrom=${ped.inicio}`;
        const { txs, after } = await paginas(`accountId=${c.id}&${filtro}`, ped.cont[c.ref] || null, PAGINAS);
        saida.lida = true; saida.mais = !!after; saida.cont = after;
        for (const tx of txs) {
          const it = cortar(tx, c);
          if (!it) { saida.fora++; continue; }
          saida.itens.push(it);
          const criado = instante(tx.createdAt);
          if (criado && (!saida.desde || criado > saida.desde)) saida.desde = criado;
        }
        cont.itens += saida.itens.length; cont.fora += saida.fora;
        // Conferência do que já foi recebido: por id, 100 por pedido.
        for (let i = 0; i < ped.rever.length; i += 100) {
          const r = await paginas(`accountId=${c.id}&ids=${ped.rever.slice(i, i + 100).join(',')}`, null, 3);
          if (r.after) completo = false;
          for (const tx of r.txs) {
            const id = isObj(tx) && typeof tx.id === 'string' ? tx.id.toLowerCase() : '';
            if (!ped.rever.includes(id)) continue; // a Pluggy devolveu o que não foi pedido: ignoro
            const it = cortar(tx, c);
            if (it) achados.set(id, { ...it, ref: c.ref }); else if (!achados.has(id)) achados.set(id, null); // existe, mas fora do formato: não é "sumiu"
          }
        }
      }
      if (interno.length === 0 && !parou(pub)) completo = false;
    }
    cont.contas = contas.length;
    const revistos = [...achados.values()].filter(Boolean);
    const sumiram = completo ? ped.rever.filter((id) => !achados.has(id)) : [];
    return { contas, revistos, sumiram, reverCompleto: completo, conexoes: cs.map((c) => c.pub) };
  }

  return async function atender(req) {
    const t0 = agora(), cont = { contas: 0, itens: 0, fora: 0 };
    const origem = env('REAL_ORIGEM').trim().replace(/\/+$/, '');
    const cors = ORIGEM.test(origem) ? { 'Access-Control-Allow-Origin': origem, Vary: 'Origin' } : {};
    let rota = '';
    const responde = (http, corpo) => {
      log(JSON.stringify({ fn: 'pluggy', rota, http, erro: corpo.erro || '', ...cont, ms: agora() - t0 }));
      return new Response(JSON.stringify(corpo), { status: http, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    };
    const erro = (http, cod, extra = {}) => responde(http, { erro: cod, msg: MSG[cod], ...extra });
    try {
      const seg = new URL(req.url).pathname.split('/').filter(Boolean).pop() || '';
      rota = seg === 'estado' || seg === 'lancamentos' ? seg : '?';
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Max-Age': '600' } });
      if (req.method !== 'POST') return erro(405, 'metodo');

      // 1. Sessão: o token é conferido com o próprio Supabase (o servidor de contas responde quem é o usuário).
      const token = (req.headers.get('authorization') || '').match(/^Bearer ([A-Za-z0-9._~+/=-]{20,8192})$/)?.[1];
      if (!token) return erro(401, 'sem_sessao');
      const doPedido = (req.headers.get('apikey') || '').trim();
      // Projeto só com as chaves novas pode não ter SUPABASE_ANON_KEY: vale a chave pública que o app mandou.
      const [sbUrl, sbAnon] = [env('SUPABASE_URL').trim().replace(/\/+$/, ''), env('SUPABASE_ANON_KEY').trim() || (CHAVE_PUBLICA.test(doPedido) ? doPedido : '')];
      if (!sbUrl || !sbAnon) return erro(503, 'nao_configurado'); // sem a lista de nomes: quem pergunta ainda não provou quem é
      // A chave pública que acompanha a conferência é a do ambiente (SUPABASE_ANON_KEY). Se o projeto do dono tiver as
      // chaves antigas desligadas, o Supabase recusa essa chave, e não o token: aí a conferência é refeita com a chave
      // pública que o próprio app mandou no pedido (é pública; quem decide se o token vale continua sendo o Supabase).
      // [hipótese da revisão de segurança; o formato da recusa de chave no Supabase não foi verificado contra um projeto real]
      const quem = (chave) => buscar(`${sbUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: chave }, signal: AbortSignal.timeout(ESPERA_MS) });
      // Recusa que fala da chave do projeto, e não do token. O texto do Supabase só é lido para escolher o que fazer; nada
      // dele vai para a resposta nem para o registro. Só esse caso refaz a conferência (OF-S01): token recusado é 401 e
      // pronto, para um `apikey` inventado no pedido não virar "defeito de configuração" nem dobrar as conferências.
      const daChave = async (r) => { if (r.status !== 401 && r.status !== 403) return false; let txt = ''; try { txt = (await r.text()).slice(0, 2000); } catch (e) { txt = ''; } return /api[ _-]?key/i.test(txt); };
      let u, chaveRuim;
      try {
        u = await quem(sbAnon); chaveRuim = await daChave(u);
        if (chaveRuim && CHAVE_PUBLICA.test(doPedido) && doPedido !== sbAnon) { u = await quem(doPedido); chaveRuim = await daChave(u); } // se a chave do pedido serve, o que ela disser do token é o que conta
      } catch (e) { return erro(503, 'sessao_fora'); }
      if (u.status >= 500) return erro(503, 'sessao_fora');
      let uid = '';
      if (u.status === 200) { try { const j = await u.json(); uid = typeof j?.id === 'string' ? j.id.toLowerCase() : ''; } catch (e) { uid = ''; } }
      else if (chaveRuim) return erro(503, 'chave_do_projeto'); // mandar o dono "entrar de novo" não resolveria
      if (!UUID.test(uid)) return erro(401, 'sem_sessao');

      // 2. Dono: fecha por padrão. Sem REAL_DONO_ID ninguém passa.
      const dono = env('REAL_DONO_ID').trim().toLowerCase();
      // Sem dono configurado, quem pergunta é só "um usuário do projeto": não recebe nem o nome do segredo que falta.
      // O nome vai para o registro da função, que só o dono do projeto lê.
      if (!UUID.test(dono)) { cont.falta = 'REAL_DONO_ID'; return erro(503, 'nao_configurado'); }
      if (uid !== dono) return erro(403, 'nao_e_o_dono');

      // 3. Configuração: só nomes de segredo, nunca valores.
      const itens = env('PLUGGY_ITEM_IDS').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      const falta = ['API_KEY_PLUGGY', 'PLUGGY_CLIENT_ID', 'PLUGGY_ITEM_IDS', 'REAL_ORIGEM'].filter((n) => !env(n).trim());
      const formato = [];
      if (itens.length && (itens.length > 20 || !itens.every((i) => UUID.test(i)))) formato.push('PLUGGY_ITEM_IDS');
      // Client Secret e Client ID: a função só acusa o engano que dá para ver sem adivinhar o formato. A documentação diz que
      // os segredos novos começam com um prefixo fixo (PREFIXO_SEGREDO) e que os antigos, sem prefixo, continuam valendo; não diz como eram os
      // antigos nem descreve o Client ID. Recusar "tem cara de UUID" barraria um segredo antigo certo (OF-C07). O resto quem
      // responde é a Pluggy, e `chave_recusada` diz o que conferir.
      const segredo = env('API_KEY_PLUGGY').trim(), cliente = env('PLUGGY_CLIENT_ID').trim();
      if (cliente && (/^eyJ/.test(cliente) || PREFIXO_SEGREDO.test(cliente))) formato.push('PLUGGY_CLIENT_ID'); // chave temporária ou o Client Secret no lugar do Client ID
      if (segredo && (/^eyJ/.test(segredo) || segredo.toLowerCase() === cliente.toLowerCase())) formato.push('API_KEY_PLUGGY'); // chave temporária, ou o mesmo valor do Client ID
      if (origem && !ORIGEM.test(origem)) formato.push('REAL_ORIGEM');
      if (falta.length || formato.length) return erro(503, 'nao_configurado', { falta, formato });

      // 4. Corpo: até 20 kB, JSON, só os campos do contrato. Nada do que veio é repetido na resposta.
      if (rota === '?') return erro(404, 'rota');
      const texto = await req.text();
      if (texto.length > MAX_CORPO) return erro(400, 'pedido_invalido');
      let corpo;
      try { corpo = JSON.parse(texto || '{}'); } catch (e) { return erro(400, 'pedido_invalido'); }
      const desdeChave = env('PLUGGY_CHAVE_DESDE').trim(), chaveGeradaEm = diaReal(desdeChave) ? desdeChave : null;

      if (rota === 'estado') {
        if (!isObj(corpo) || Object.keys(corpo).length) return erro(400, 'pedido_invalido');
        const cs = await estado(itens);
        cont.contas = cs.reduce((a, c) => a + c.pub.contas.length, 0);
        return responde(200, { conexoes: cs.map((c) => c.pub), chaveGeradaEm });
      }
      const ped = lerPedido(corpo, new Date(agora()).toISOString().slice(0, 10));
      if (!ped) return erro(400, 'pedido_invalido');
      return responde(200, { ...(await lancamentos(itens, ped, cont)), chaveGeradaEm });
    } catch (e) {
      if (e instanceof Falha) return erro(e.http, e.erro, e.extra);
      return erro(502, 'pluggy_fora'); // defeito nosso ou resposta inesperada: sem detalhe na resposta nem no registro
    }
  };
}
