// ARQUIVO GERADO por npm run build:function. Cole inteiro no editor de Edge Functions do Supabase, na função pluggy.
// @ts-nocheck

// supabase/functions/pluggy/mascara.js
var norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
var fullKey = (desc) => norm(desc).replace(/[\d/.*#-]+/g, " ").replace(/\s+/g, " ").trim();
var MOVE = /\b(pix(?!el|ar\b|ie\b)\w*|p i x|ted|doc|tev|tran[sz]?f\w*|pagamento|pagto|pgto|pag|rem|remet\w*|remessa|envio|envi[ao]d[oa]s?|resgate\w*)\b/;
var D = "[\\d*•]";
var TR = "\\-–—";
var FIM = ` ?[${TR}] (?=${D}{2}(?![/.,]\\d))`;
var SOLTO = ` [${TR}] `;
var ENTRE = ` {0,3}[.${TR}]? {0,3}`;
var FIM_SOLTO = ` {0,3}[.${TR}/]? {0,3}${D}{2}(?! ?[/.,:]\\d)`;
var UM = `(?<!(?<!${D})${D} )${D}(?: ${D})`;
var SO_UM = `(?! ${D}(?!${D})|[/.,:]${D})`;
var CPF_SOLTO = `${D}{3}${ENTRE}${D}{3}${ENTRE}${D}{3}${FIM_SOLTO}|${UM}{10}${SO_UM}`;
var CNPJ_SOLTO = `${D}{2}${ENTRE}${D}{3}${ENTRE}${D}{3} {0,3}[/.${TR}]? {0,3}${D}{4}${FIM_SOLTO}|${UM}{13}${SO_UM}`;
var DOC_NUM = new RegExp(`(?<![\\d*•])(?:${D}{2}${SOLTO}${D}{3}${SOLTO}${D}{3}${SOLTO}${D}{4}${FIM}${D}{2}|${D}{3}${SOLTO}${D}{3}${SOLTO}${D}{3}${FIM}${D}{2}|${D}{2}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?: ?/ ?|[ ${TR}])?${D}{4}(?:${FIM}|[.${TR} ])?${D}{2}|${D}{3}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?:${FIM}| ?[${TR}/.]| )?${D}{2}|${CNPJ_SOLTO}|${CPF_SOLTO})(?![\\d*•])`, "g");
var DOC_ZERO = /(?<![\d*•])(?:0\d{14}|00\d{11})(?![\d*•])/g;
var DOC_DEZ = /(?<![\d*•])\d{10}(?![\d*•])(?![.,]\d)/g;
var A = "[A-Za-z\\d]";
var FORA = "[A-Za-z\\d*•]";
var CNPJ_ALFA = new RegExp(`(?<!${FORA})${A}{2}\\.?${A}{3}\\.?${A}{3}/${A}{4}-?\\d{2}(?!${FORA})`, "g");
var CNPJ_ALFA_JUNTO = new RegExp(`(?<!${FORA})${A}{12}\\d{2}(?!${FORA})`, "g");
var nDig = (m) => m.replace(/\D/g, "").length;
var SO_CPF = /(?<!\d)00(?:00)?\d{11}(?!\d)|(?<!\d)\d{3}(?: [\-–—] |[. \-–—]?)\d{3}(?: [\-–—] |[. \-–—]?)\d{3}(?: ?[\-–—] (?=\d{2}(?![/.,]\d))| ?[\-–—/.]| )?\d{2}(?!\d)/;
var CPF = new RegExp(`${SO_CPF.source}|(?<![\\d*•])(?:${CPF_SOLTO.replaceAll(D, "\\d")})(?!\\d)`);
var CPF_ESCONDIDO = new RegExp(`(?<![\\d*•])(?=[^*•]*[*•])(?:${D}{3}${SOLTO}${D}{3}${SOLTO}${D}{3}${FIM}${D}{2}|${D}{3}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?:${FIM}| ?[${TR}/.]| )?${D}{2}|${D}{15}|${D}{13}|${CPF_SOLTO})(?![\\d*•])`);
var EMAIL = /[\p{L}\p{N}._%+*'-]{1,64}(?:@[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){0,4}| @[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){1,4})/gu;
var PIX = /\bpix(?!el|ar\b|ie\b)|\bp i x\b/i;
var FONE = /(?<![\d•/])(?<![\d*•]\*)(?<!\d[-.])(?:\+?55[ .-]?)?\(?0?\d{2}\)?[ .-]?(?:9[ .-]?)?\d{4}[ .\-–—]?\d{4}(?![\d*•])(?![.,]\d)/g;
var estrelas = (m) => m.replace(/[\p{L}\p{N}•]/gu, "*");
function maskDocs(s) {
  let t = String(s ?? "").replace(EMAIL, estrelas);
  if (PIX.test(t)) t = t.replace(FONE, estrelas);
  if (MOVE.test(fullKey(t))) t = t.replace(DOC_DEZ, estrelas);
  return t.replace(DOC_ZERO, estrelas).replace(CNPJ_ALFA, (m) => nDig(m) >= 4 && /\d/.test(m.replace(/\./g, "").slice(0, 8)) ? estrelas(m) : m).replace(CNPJ_ALFA_JUNTO, (m) => nDig(m) >= 6 && /[A-Za-z]/.test(m) ? estrelas(m) : m).replace(DOC_NUM, (m) => /\d{3}/.test(m.replace(/\D/g, "")) ? m.replace(/[\d•]/g, "*") : m);
}
var INVISIVEL = /[\p{Default_Ignorable_Code_Point}\p{Bidi_Control}\p{Cf}\u2800]/u;
var INVISIVEIS = new RegExp(INVISIVEL.source, "gu");
var algarismo = (ch) => {
  const c = ch.codePointAt(0);
  let n = 0;
  while (n < 200 && /\p{Nd}/u.test(String.fromCodePoint(c - n - 1))) n++;
  return String(n % 10);
};
var semInvisivel = (s) => String(s ?? "").replace(INVISIVEIS, "").normalize("NFKC").replace(INVISIVEIS, "").replace(/(?![0-9])\p{Nd}/gu, algarismo).replace(/(?<=\d)\p{M}+/gu, "").replace(/[\u2010-\u2012\u2015\u2212]/g, "-");

// supabase/functions/pluggy/nucleo.js
var OPS = [
  // conta
  "PIX",
  "TED",
  "DOC",
  "TRANSFERENCIA_MESMA_INSTITUICAO",
  "BOLETO",
  "CONVENIO_ARRECADACAO",
  "PACOTE_TARIFA_SERVICOS",
  "TARIFA_SERVICOS_AVULSOS",
  "FOLHA_PAGAMENTO",
  "PORTABILIDADE_SALARIO",
  "DEPOSITO",
  "SAQUE",
  "CARTAO",
  "ENCARGOS_JUROS_CHEQUE_ESPECIAL",
  "RENDIMENTO_APLIC_FINANCEIRA",
  "RESGATE_APLIC_FINANCEIRA",
  "OPERACAO_CREDITO",
  "OUTROS",
  // cartão
  "PAGAMENTO",
  "PAGAMENTO_FATURA",
  "TARIFA",
  "OPERACOES_CREDITO_CONTRATADAS_CARTAO",
  "ESTORNO",
  "CASHBACK"
];
var MSG = {
  sem_sessao: "Entre de novo na sua conta.",
  nao_e_o_dono: "Esta conta não tem banco ligado.",
  pedido_invalido: "Pedido fora do formato.",
  metodo: "Só aceito POST.",
  rota: "Rota desconhecida.",
  nao_configurado: "Falta configurar a ligação com o banco.",
  sessao_fora: "Não consegui conferir a sua sessão agora. Tento de novo depois.",
  chave_do_projeto: "O Supabase recusou a chave pública do projeto ao conferir a sessão. Não é a sua senha: é configuração do servidor.",
  chave_recusada: "A Pluggy recusou a chave. Confira se API_KEY_PLUGGY tem o Client Secret e PLUGGY_CLIENT_ID o Client ID, os dois do mesmo acesso.",
  chave_vencida: "A chave da Pluggy venceu. Gere outra no Passport e troque o segredo API_KEY_PLUGGY.",
  acesso_desligado: "O acesso via API foi desligado no Passport.",
  ip_recusado: "A Pluggy recusou o endereço do servidor. Tire a lista de IPs permitidos do acesso no Passport.",
  pluggy_fora: "Não consegui falar com o banco agora. Tento de novo depois.",
  devagar: "Muitas buscas em pouco tempo. Tento de novo depois."
};
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
var REF = /^[0-9a-f]{12}$/;
var DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
var ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/;
var CURSOR = /^[A-Za-z0-9+/=_-]{1,400}$/;
var ORIGEM = /^(https:\/\/[a-z0-9.-]{1,200}|http:\/\/localhost)(:\d{1,5})?$/;
var CHAVE_PUBLICA = /^[A-Za-z0-9._-]{20,600}$/;
var MAX_CORPO = 2e4;
var MAX_VALOR = 999999999e-2;
var ESPERA_MS = 1e4;
var CHAVE_MS = 90 * 6e4;
var PREFIXO_SEGREDO = new RegExp(`^${"pluggy"}_${"sk"}_`, "i");
var PAGINAS = 5;
var isObj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
var soChaves = (o, permitidas) => Object.keys(o).every((k) => permitidas.includes(k));
var diaReal = (s) => typeof s === "string" && DIA.test(s) && (/* @__PURE__ */ new Date(`${s}T12:00:00Z`)).toISOString().slice(0, 10) === s;
var instante = (s) => typeof s === "string" && ISO.test(s) && Number.isFinite(Date.parse(s)) ? new Date(Date.parse(s)).toISOString() : null;
var digitos = (s) => String(s ?? "").replace(/\D/g, "");
var limpo = (s, max) => semInvisivel(typeof s === "string" ? s : "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
var Falha = class extends Error {
  constructor(http, erro, extra = {}) {
    super(erro);
    this.http = http;
    this.erro = erro;
    this.extra = extra;
  }
};
async function ref12(texto) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(texto))));
  return [...h.slice(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function diaDeBrasilia(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2}))?$/.test(s)) return null;
  if (s.length === 10) return diaReal(s) ? s : null;
  const ms = Date.parse(s);
  if (!Number.isFinite(ms) || !diaReal(s.slice(0, 10))) return null;
  if (/T00:00(:00(\.0+)?)?Z$/.test(s)) return s.slice(0, 10);
  return new Date(ms - 3 * 36e5).toISOString().slice(0, 10);
}
function cortar(tx, conta) {
  if (!isObj(tx)) return null;
  const id = typeof tx.id === "string" ? tx.id.toLowerCase() : "";
  if (!UUID.test(id)) return null;
  const bruto = tx.currencyCode && tx.currencyCode !== "BRL" ? tx.amountInAccountCurrency : tx.amount;
  if (typeof bruto !== "number" || !Number.isFinite(bruto)) return null;
  const v = Math.round((Math.abs(bruto) + Number.EPSILON) * 100) / 100;
  if (!(v > 0) || v > MAX_VALOR) return null;
  const d = diaDeBrasilia(tx.date);
  if (!d) return null;
  const tipoOk = tx.type === "DEBIT" || tx.type === "CREDIT";
  const saidaPeloSinal = conta.tipo === "cartao" ? bruto > 0 : bruto < 0;
  const t = tipoOk ? tx.type === "DEBIT" ? "out" : "in" : saidaPeloSinal ? "out" : "in";
  const amb = !tipoOk || t === "out" !== saidaPeloSinal;
  const desc = maskDocs(limpo(tx.description, 400)).slice(0, 200);
  const st = tx.status == null || tx.status === "POSTED" ? "ok" : "pend";
  const op = typeof tx.operationType === "string" && OPS.includes(tx.operationType) ? tx.operationType : "";
  const m = isObj(tx.creditCardMetadata) ? tx.creditCardMetadata : {};
  const [n, de] = [m.installmentNumber, m.totalInstallments];
  const parc = Number.isInteger(n) && Number.isInteger(de) && de >= 2 && n >= 1 && n <= de && de <= 420 ? { n, de } : null;
  const p = isObj(tx.paymentData) ? tx.paymentData : {};
  const [pag, rec] = [digitos(p.payer?.documentNumber?.value), digitos(p.receiver?.documentNumber?.value)];
  const outra = t === "out" ? rec : pag;
  const meu = pag.length >= 11 && pag === rec || outra.length >= 11 && outra === conta.doc;
  return { id, d, v, t, desc, st, op, parc, meu, amb };
}
function lerPedido(corpo, hoje) {
  if (!isObj(corpo) || !soChaves(corpo, ["inicio", "desde", "rever", "cont"])) return null;
  const { inicio, desde = {}, rever = [], cont = {} } = corpo;
  const min = `${+hoje.slice(0, 4) - 1}-${hoje.slice(5)}`;
  if (!diaReal(inicio) || inicio > hoje || inicio < min) return null;
  if (!isObj(desde) || Object.keys(desde).length > 50 || !Object.entries(desde).every(([k, v]) => REF.test(k) && instante(v))) return null;
  if (!isObj(cont) || Object.keys(cont).length > 50 || !Object.entries(cont).every(([k, v]) => REF.test(k) && typeof v === "string" && CURSOR.test(v))) return null;
  if (!Array.isArray(rever) || rever.length > 500 || !rever.every((x) => typeof x === "string" && UUID.test(x))) return null;
  return { inicio, desde: Object.fromEntries(Object.entries(desde).map(([k, v]) => [k, instante(v)])), cont: { ...cont }, rever: [...new Set(rever)] };
}
var SITUACAO = { UPDATED: "ok", UPDATING: "atualizando", LOGIN_ERROR: "reconectar", WAITING_USER_INPUT: "reconectar", OUTDATED: "atrasado" };
var MOTIVO = { USER_AUTHORIZATION_EXPIRED: "venceu", USER_AUTHORIZATION_NOT_GRANTED: "venceu", USER_AUTHORIZATION_REVOKED: "revogado", PARTIAL_SUCCESS: "parcial" };
function criar({ env, fetch: buscar, agora = Date.now, log = console.log, pluggy = "https://api.pluggy.ai" }) {
  let chave = null;
  async function chamar(url, opts = {}) {
    let r;
    try {
      r = await buscar(url, { ...opts, signal: AbortSignal.timeout(ESPERA_MS) });
    } catch (e) {
      throw new Falha(502, "pluggy_fora");
    }
    let json = null;
    try {
      json = await r.json();
    } catch (e) {
    }
    return { status: r.status, json, espera: r.headers?.get?.("retry-after") };
  }
  const devagar = (espera) => {
    const s = parseInt(espera, 10);
    return new Falha(429, "devagar", { esperar: s >= 1 && s <= 3600 ? s : 60 });
  };
  async function pegarChave() {
    if (chave && chave.ate > agora()) return chave.valor;
    chave = null;
    const r = await chamar(`${pluggy}/auth`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: env("PLUGGY_CLIENT_ID").trim(), clientSecret: env("API_KEY_PLUGGY").trim() }) });
    if (r.status === 200 && typeof r.json?.apiKey === "string" && r.json.apiKey) {
      chave = { valor: r.json.apiKey, ate: agora() + CHAVE_MS };
      return chave.valor;
    }
    if (r.status === 429) throw devagar(r.espera);
    const cod = typeof r.json?.codeDescription === "string" ? r.json.codeDescription : "";
    if (cod === "CLIENT_SECRET_EXPIRED") throw new Falha(502, "chave_vencida");
    if (cod === "CLIENT_DISABLED") throw new Falha(502, "acesso_desligado");
    if (cod === "CLIENT_IP_NOT_ALLOWED") throw new Falha(502, "ip_recusado");
    if (r.status === 401 || r.status === 403 || r.status === 400) throw new Falha(502, "chave_recusada");
    throw new Falha(502, "pluggy_fora");
  }
  async function ler(caminho) {
    for (let vez = 0; ; vez++) {
      const r = await chamar(`${pluggy}${caminho}`, { headers: { "X-API-KEY": await pegarChave() } });
      if (r.status === 429) throw devagar(r.espera);
      if (r.status >= 500) throw new Falha(502, "pluggy_fora");
      if (r.status === 401 || r.status === 403) {
        if (r.json?.codeDescription === "CLIENT_IP_NOT_ALLOWED") throw new Falha(502, "ip_recusado");
        chave = null;
        if (vez === 0) continue;
      }
      return r;
    }
  }
  async function conexao(itemId) {
    const con = await ref12(itemId);
    const base = { con, banco: "", situacao: "semdado", motivo: "", bancoAtualizouEm: null, consentimentoVence: null, contas: [] };
    const r = await ler(`/items/${itemId}`);
    if (r.status === 404) return { pub: { ...base, situacao: "sumiu" }, interno: [] };
    if (r.status === 200 && isObj(r.json)) {
      const it = r.json;
      base.banco = limpo(it.connector?.name, 60);
      base.situacao = SITUACAO[it.status] || "semdado";
      base.motivo = MOTIVO[it.executionStatus] || "";
      base.bancoAtualizouEm = instante(it.lastUpdatedAt);
      base.consentimentoVence = instante(it.consentExpiresAt);
      if (base.consentimentoVence && Date.parse(base.consentimentoVence) <= agora()) {
        base.situacao = "reconectar";
        base.motivo = "venceu";
      }
    }
    const interno = [];
    for (let pag = 1; pag <= 5; pag++) {
      const a = await ler(`/accounts?itemId=${itemId}&pageSize=100&page=${pag}`);
      if (a.status !== 200 || !Array.isArray(a.json?.results)) {
        if (base.situacao === "ok") base.situacao = "semdado";
        break;
      }
      for (const c of a.json.results) {
        if (!isObj(c) || typeof c.id !== "string" || !UUID.test(c.id.toLowerCase()) || c.type !== "BANK" && c.type !== "CREDIT") continue;
        const conta = { ref: await ref12(c.id.toLowerCase()), tipo: c.type === "CREDIT" ? "cartao" : "conta" };
        base.contas.push(conta);
        interno.push({ ...conta, con, id: c.id.toLowerCase(), doc: digitos(c.taxNumber) });
      }
      if (!(a.json.totalPages > pag)) break;
    }
    return { pub: base, interno };
  }
  const parou = (c) => c.situacao === "sumiu" || c.situacao === "reconectar";
  async function estado(itens) {
    const cs = [];
    for (const id of itens) cs.push(await conexao(id));
    return cs;
  }
  async function paginas(query, after, max) {
    const txs = [];
    for (let i = 0; i < max; i++) {
      const r = await ler(`/v2/transactions?${query}${after ? `&after=${encodeURIComponent(after)}` : ""}`);
      if (r.status !== 200 || !Array.isArray(r.json?.results)) throw new Falha(502, "pluggy_fora");
      txs.push(...r.json.results);
      const next = r.json.next;
      if (next == null || next === "") return { txs, after: null };
      const a = typeof next === "string" ? new URLSearchParams(next.replace(/^\?/, "")).get("after") : null;
      if (!a || !CURSOR.test(a)) throw new Falha(502, "pluggy_fora");
      after = a;
    }
    return { txs, after };
  }
  async function lancamentos(itens, ped, cont) {
    const cs = await estado(itens), contas = [], achados = /* @__PURE__ */ new Map();
    let completo = true;
    for (const { pub, interno } of cs) {
      if (pub.situacao !== "ok" && pub.situacao !== "atualizando" && pub.situacao !== "atrasado") completo = false;
      for (const c of interno) {
        const saida = { ref: c.ref, con: c.con, tipo: c.tipo, itens: [], fora: 0, mais: false, cont: null, desde: ped.desde[c.ref] ?? null, lida: false };
        contas.push(saida);
        if (parou(pub)) continue;
        const filtro = ped.desde[c.ref] ? `createdAtFrom=${encodeURIComponent(ped.desde[c.ref])}` : `dateFrom=${ped.inicio}`;
        const { txs, after } = await paginas(`accountId=${c.id}&${filtro}`, ped.cont[c.ref] || null, PAGINAS);
        saida.lida = true;
        saida.mais = !!after;
        saida.cont = after;
        for (const tx of txs) {
          const it = cortar(tx, c);
          if (!it) {
            saida.fora++;
            continue;
          }
          saida.itens.push(it);
          const criado = instante(tx.createdAt);
          if (criado && (!saida.desde || criado > saida.desde)) saida.desde = criado;
        }
        cont.itens += saida.itens.length;
        cont.fora += saida.fora;
        for (let i = 0; i < ped.rever.length; i += 100) {
          const r = await paginas(`accountId=${c.id}&ids=${ped.rever.slice(i, i + 100).join(",")}`, null, 3);
          if (r.after) completo = false;
          for (const tx of r.txs) {
            const id = isObj(tx) && typeof tx.id === "string" ? tx.id.toLowerCase() : "";
            if (!ped.rever.includes(id)) continue;
            const it = cortar(tx, c);
            if (it) achados.set(id, { ...it, ref: c.ref });
            else if (!achados.has(id)) achados.set(id, null);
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
    const origem = env("REAL_ORIGEM").trim().replace(/\/+$/, "");
    const cors = ORIGEM.test(origem) ? { "Access-Control-Allow-Origin": origem, Vary: "Origin" } : {};
    let rota = "";
    const responde = (http, corpo) => {
      log(JSON.stringify({ fn: "pluggy", rota, http, erro: corpo.erro || "", ...cont, ms: agora() - t0 }));
      return new Response(JSON.stringify(corpo), { status: http, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    };
    const erro = (http, cod, extra = {}) => responde(http, { erro: cod, msg: MSG[cod], ...extra });
    try {
      const seg = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
      rota = seg === "estado" || seg === "lancamentos" ? seg : "?";
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Max-Age": "600" } });
      if (req.method !== "POST") return erro(405, "metodo");
      const token = (req.headers.get("authorization") || "").match(/^Bearer ([A-Za-z0-9._~+/=-]{20,8192})$/)?.[1];
      if (!token) return erro(401, "sem_sessao");
      const doPedido = (req.headers.get("apikey") || "").trim();
      const [sbUrl, sbAnon] = [env("SUPABASE_URL").trim().replace(/\/+$/, ""), env("SUPABASE_ANON_KEY").trim() || (CHAVE_PUBLICA.test(doPedido) ? doPedido : "")];
      if (!sbUrl || !sbAnon) return erro(503, "nao_configurado");
      const quem = (chave2) => buscar(`${sbUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: chave2 }, signal: AbortSignal.timeout(ESPERA_MS) });
      const daChave = async (r) => {
        if (r.status !== 401 && r.status !== 403) return false;
        let txt = "";
        try {
          txt = (await r.text()).slice(0, 2e3);
        } catch (e) {
          txt = "";
        }
        return /api[ _-]?key/i.test(txt);
      };
      let u, chaveRuim;
      try {
        u = await quem(sbAnon);
        chaveRuim = await daChave(u);
        if (chaveRuim && CHAVE_PUBLICA.test(doPedido) && doPedido !== sbAnon) {
          u = await quem(doPedido);
          chaveRuim = await daChave(u);
        }
      } catch (e) {
        return erro(503, "sessao_fora");
      }
      if (u.status >= 500) return erro(503, "sessao_fora");
      let uid = "";
      if (u.status === 200) {
        try {
          const j = await u.json();
          uid = typeof j?.id === "string" ? j.id.toLowerCase() : "";
        } catch (e) {
          uid = "";
        }
      } else if (chaveRuim) return erro(503, "chave_do_projeto");
      if (!UUID.test(uid)) return erro(401, "sem_sessao");
      const dono = env("REAL_DONO_ID").trim().toLowerCase();
      if (!UUID.test(dono)) {
        cont.falta = "REAL_DONO_ID";
        return erro(503, "nao_configurado");
      }
      if (uid !== dono) return erro(403, "nao_e_o_dono");
      const itens = env("PLUGGY_ITEM_IDS").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      const falta = ["API_KEY_PLUGGY", "PLUGGY_CLIENT_ID", "PLUGGY_ITEM_IDS", "REAL_ORIGEM"].filter((n) => !env(n).trim());
      const formato = [];
      if (itens.length && (itens.length > 20 || !itens.every((i) => UUID.test(i)))) formato.push("PLUGGY_ITEM_IDS");
      const segredo = env("API_KEY_PLUGGY").trim(), cliente = env("PLUGGY_CLIENT_ID").trim();
      if (cliente && (/^eyJ/.test(cliente) || PREFIXO_SEGREDO.test(cliente))) formato.push("PLUGGY_CLIENT_ID");
      if (segredo && (/^eyJ/.test(segredo) || segredo.toLowerCase() === cliente.toLowerCase())) formato.push("API_KEY_PLUGGY");
      if (origem && !ORIGEM.test(origem)) formato.push("REAL_ORIGEM");
      if (falta.length || formato.length) return erro(503, "nao_configurado", { falta, formato });
      if (rota === "?") return erro(404, "rota");
      const texto = await req.text();
      if (texto.length > MAX_CORPO) return erro(400, "pedido_invalido");
      let corpo;
      try {
        corpo = JSON.parse(texto || "{}");
      } catch (e) {
        return erro(400, "pedido_invalido");
      }
      const desdeChave = env("PLUGGY_CHAVE_DESDE").trim(), chaveGeradaEm = diaReal(desdeChave) ? desdeChave : null;
      if (rota === "estado") {
        if (!isObj(corpo) || Object.keys(corpo).length) return erro(400, "pedido_invalido");
        const cs = await estado(itens);
        cont.contas = cs.reduce((a, c) => a + c.pub.contas.length, 0);
        return responde(200, { conexoes: cs.map((c) => c.pub), chaveGeradaEm });
      }
      const ped = lerPedido(corpo, new Date(agora()).toISOString().slice(0, 10));
      if (!ped) return erro(400, "pedido_invalido");
      return responde(200, { ...await lancamentos(itens, ped, cont), chaveGeradaEm });
    } catch (e) {
      if (e instanceof Falha) return erro(e.http, e.erro, e.extra);
      return erro(502, "pluggy_fora");
    }
  };
}

// supabase/functions/pluggy/index.ts
Deno.serve(criar({
  env: (nome) => Deno.env.get(nome) ?? "",
  fetch: (url, opts) => fetch(url, opts)
}));
