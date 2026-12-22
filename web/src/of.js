// Open Finance no Real, sem tela e sem rede (testado em of.test.js). Contrato e tabela de casos: OPEN-FINANCE.md.
//
// O caminho de um lançamento que vem do banco:
//   resposta da função `pluggy`  ->  conferirResposta (validador estrito; o que não serve fica de fora, contado)
//                                ->  linhas          (as mesmas linhas que o extrato usa: d, v, dir, desc)
//                                ->  decidir         (função pura: um destino por lançamento; na dúvida, fila)
//                                ->  aplicar         (estado novo: lançamentos, fixas pagas, planos, documento `of`)
// `receber` faz o caminho inteiro. `responder` aplica a resposta do dono a um item da fila e ENSINA: a regra aprendida
// reexamina o resto da fila, e a mesma dúvida não volta. `desfazer` devolve à fila o que entrou sozinho.
//
// Do banco ficam guardados só o id da transação, a data, o valor e a descrição (com documento, e-mail e telefone de
// terceiros já escondidos). As pistas (situação, tipo de operação, parcela, "é conta minha") só acompanham o item
// enquanto ele espera na fila e somem quando ele é resolvido.
import { r2, mkey, isDate, addDays, addMonths, dayDiff, weekStart, daysInMonth, dateRange, MAX_MONEY, DEFAULT_GROUPS, dueDate, installmentNo, installmentValue, payFixed, unpayFixed, setFixed, setIncome, alive, normalIn, holds, paidHint, reservedKey, isTomb, purchaseLocked } from './logic.js';
import { classify, ruleKey, aliasKey, matchFixed, personTransfer, words, FIX_TOL, setRule, removeRule } from './extrato.js';
import { maskDocs, norm, INVISIVEL, semInvisivel } from './mascara.js';

/** Tipos de operação aceitos. A mesma lista está na função (supabase/functions/pluggy/nucleo.js); um teste compara. */
export const OPS = [
  'PIX', 'TED', 'DOC', 'TRANSFERENCIA_MESMA_INSTITUICAO', 'BOLETO', 'CONVENIO_ARRECADACAO', 'PACOTE_TARIFA_SERVICOS', 'TARIFA_SERVICOS_AVULSOS',
  'FOLHA_PAGAMENTO', 'PORTABILIDADE_SALARIO', 'DEPOSITO', 'SAQUE', 'CARTAO', 'ENCARGOS_JUROS_CHEQUE_ESPECIAL', 'RENDIMENTO_APLIC_FINANCEIRA',
  'RESGATE_APLIC_FINANCEIRA', 'OPERACAO_CREDITO', 'OUTROS',
  'PAGAMENTO', 'PAGAMENTO_FATURA', 'TARIFA', 'OPERACOES_CREDITO_CONTRATADAS_CARTAO', 'ESTORNO', 'CASHBACK',
];
export const SITUACOES = ['ok', 'atualizando', 'reconectar', 'atrasado', 'sumiu', 'semdado'];
export const MOTIVOS_CONEXAO = ['', 'venceu', 'revogado', 'parcial'];
/** De quanto em quanto tempo o app busca sozinho (ms). A Pluggy só renova os dados uma vez por dia. */
export const BUSCA_MS = 30 * 60000;
/** Por quantos dias um lançamento recebido é conferido de novo por id (pendente que confirma, compra que some). */
export const REVER_DIAS = 10;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const REF = /^[0-9a-f]{12}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const CURSOR = /^[A-Za-z0-9+/=_-]{1,400}$/;
// Controle e invisíveis (largura zero, viradas de direção: ver mascara.js). A função já os tira; se chegarem aqui, a
// resposta não veio da função como ela é, e o registro é recusado. O mesmo vale para forma larga, algarismo de outra escrita
// e hífen especial (`torto`): com eles um CPF passa pela máscara.
const CONTROLE = new RegExp(`[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]|${INVISIVEL.source}`, 'u');
const torto = (s) => CONTROLE.test(s) || semInvisivel(s) !== s;
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const so = (o, chaves) => Object.keys(o).every((k) => chaves.includes(k));
const todas = (o, chaves) => chaves.every((k) => Object.hasOwn(o, k));
const iso = (v) => typeof v === 'string' && ISO.test(v) && Number.isFinite(Date.parse(v));
const own = (m, k) => (isObj(m) && typeof k === 'string' && k && !reservedKey(k) && Object.hasOwn(m, k) ? m[k] : undefined);
export const ehUuid = (v) => typeof v === 'string' && UUID.test(v);

/* ---------- 1. validador da resposta da função ---------- */

const CAMPOS_ITEM = ['id', 'd', 'v', 't', 'desc', 'st', 'op', 'parc', 'meu', 'amb'];
/**
 * Confere um lançamento vindo da função. Devolve o motivo da recusa ou ''. Campo a mais, campo a menos e tipo errado
 * recusam o item inteiro: aqui não se conserta nada. `faixa`: { min, max } de datas aceitas.
 */
export function conferirItem(it, faixa, comRef = false) {
  if (!isObj(it)) return 'não é um objeto';
  const campos = comRef ? [...CAMPOS_ITEM, 'ref'] : CAMPOS_ITEM;
  if (!so(it, campos)) return 'campo desconhecido';
  if (!todas(it, campos)) return 'campo faltando';
  if (!ehUuid(it.id)) return 'id fora do formato';
  if (!isDate(it.d) || it.d < faixa.min || it.d > faixa.max) return 'data que não existe ou fora da faixa';
  if (typeof it.v !== 'number' || !Number.isFinite(it.v) || !(it.v > 0) || it.v > MAX_MONEY || r2(it.v) !== it.v) return 'valor que não é número, é zero, negativo, grande demais ou tem mais de duas casas';
  if (it.t !== 'in' && it.t !== 'out') return 'sentido desconhecido';
  if (typeof it.desc !== 'string' || it.desc.length > 200 || torto(it.desc)) return 'descrição que não é texto, é longa demais ou tem caractere de controle';
  if (it.st !== 'ok' && it.st !== 'pend') return 'situação desconhecida';
  if (it.op !== '' && !OPS.includes(it.op)) return 'tipo de operação desconhecido';
  if (it.parc !== null && !(isObj(it.parc) && so(it.parc, ['n', 'de']) && Number.isInteger(it.parc.n) && Number.isInteger(it.parc.de) && it.parc.n >= 1 && it.parc.de >= 2 && it.parc.n <= it.parc.de && it.parc.de <= 420)) return 'parcela fora do formato';
  if (typeof it.meu !== 'boolean' || typeof it.amb !== 'boolean') return 'marca que não é sim ou não';
  if (comRef && !REF.test(String(it.ref))) return 'conta fora do formato';
  return '';
}

function conferirConexao(c) {
  if (!isObj(c) || !so(c, ['con', 'banco', 'situacao', 'motivo', 'bancoAtualizouEm', 'consentimentoVence', 'contas'])) return null;
  if (!REF.test(String(c.con)) || typeof c.banco !== 'string' || c.banco.length > 60 || torto(c.banco)) return null;
  if (!SITUACOES.includes(c.situacao) || !MOTIVOS_CONEXAO.includes(c.motivo)) return null;
  if (!(c.bancoAtualizouEm === null || iso(c.bancoAtualizouEm)) || !(c.consentimentoVence === null || iso(c.consentimentoVence))) return null;
  if (!Array.isArray(c.contas) || c.contas.length > 50 || !c.contas.every((a) => isObj(a) && so(a, ['ref', 'tipo']) && REF.test(String(a.ref)) && (a.tipo === 'conta' || a.tipo === 'cartao'))) return null;
  return { con: c.con, banco: c.banco, situacao: c.situacao, motivo: c.motivo, bancoAtualizouEm: c.bancoAtualizouEm, consentimentoVence: c.consentimentoVence, contas: c.contas.map((a) => ({ ref: a.ref, tipo: a.tipo })) };
}

/**
 * O que dá para dizer ao dono de um lançamento recusado, para ele achar no app do banco e lançar à mão: a data e o
 * valor, e só quando cada um é, sozinho, um dado bem formado (data que existe e está na faixa; número positivo dentro do
 * limite, arredondado ao centavo). A descrição nunca: é texto de fora que não passou pelo validador.
 */
function pista(it, faixa) {
  const out = {};
  if (!isObj(it)) return out;
  if (isDate(it.d) && it.d >= faixa.min && it.d <= faixa.max) out.d = it.d;
  if (typeof it.v === 'number' && Number.isFinite(it.v) && it.v > 0 && it.v <= 1e7) { out.v = Math.round(it.v * 100) / 100; if (Math.abs(out.v - it.v) > 1e-9) out.aprox = true; }
  if (it.t === 'in' || it.t === 'out') out.dir = it.t;
  return out;
}

/**
 * Confere a resposta da rota `lancamentos` (ou `estado`, que só tem `conexoes` e `chaveGeradaEm`).
 * Devolve { erro, contas, revistos, sumiram, completo, conexoes, chaveGeradaEm, fora }:
 * - erro: por que a resposta inteira não serve ('' = serve). Com erro, as listas vêm vazias.
 * - contas: [{ ref, con, tipo, itens (só os que passaram), desde, mais, cont, lida }];
 * - fora: [{ onde, motivo, d?, v?, aprox?, dir? }] com cada coisa recusada (o texto recusado NÃO é copiado: pode ser
 *   hostil; de um lançamento recusado vão só a data e o valor, quando são dados bem formados: ver `pista`).
 * O mesmo id duas vezes na resposta: vale o primeiro, o outro é recusado.
 * `today` (AAAA-MM-DD): a faixa de datas é a do extrato para trás (5 anos) e 1 ano para a frente (agendamento).
 */
export function conferirResposta(j, { today }) {
  const vazio = { contas: [], revistos: [], sumiram: [], completo: false, conexoes: [], chaveGeradaEm: null, fora: [] };
  if (!isObj(j)) return { ...vazio, erro: 'a resposta não é um objeto' };
  if (typeof j.erro === 'string') return { ...vazio, erro: 'a função respondeu com erro' };
  if (!so(j, ['contas', 'revistos', 'sumiram', 'reverCompleto', 'conexoes', 'chaveGeradaEm'])) return { ...vazio, erro: 'a resposta tem campo desconhecido' };
  if (!Array.isArray(j.conexoes) || j.conexoes.length > 20) return { ...vazio, erro: 'a lista de conexões está fora do formato' };
  for (const k of ['contas', 'revistos', 'sumiram']) if (j[k] !== undefined && !Array.isArray(j[k])) return { ...vazio, erro: 'uma lista da resposta está fora do formato' };
  const faixa = dateRange(today, 1), fora = [], vistos = new Set(), out = { ...vazio, erro: '', fora };
  for (const c of j.conexoes) { const ok = conferirConexao(c); if (ok) out.conexoes.push(ok); else fora.push({ onde: 'conexoes', motivo: 'conexão fora do formato' }); }
  out.chaveGeradaEm = isDate(j.chaveGeradaEm) ? j.chaveGeradaEm : null;
  for (const c of (j.contas || []).slice(0, 50)) {
    const okConta = isObj(c) && so(c, ['ref', 'con', 'tipo', 'itens', 'fora', 'mais', 'cont', 'desde', 'lida']) && REF.test(String(c.ref)) && REF.test(String(c.con)) && (c.tipo === 'conta' || c.tipo === 'cartao')
      && Array.isArray(c.itens) && c.itens.length <= 5000 && typeof c.mais === 'boolean' && typeof c.lida === 'boolean' && (c.cont === null || (typeof c.cont === 'string' && CURSOR.test(c.cont))) && (c.desde === null || iso(c.desde))
      && Number.isInteger(c.fora) && c.fora >= 0 && c.mais === (c.cont !== null);
    if (!okConta) { fora.push({ onde: 'contas', motivo: 'conta fora do formato' }); continue; }
    const itens = [];
    for (const it of c.itens) {
      const motivo = conferirItem(it, faixa) || (vistos.has(it.id) ? 'id repetido' : '');
      if (motivo) { fora.push({ onde: 'itens', motivo, ...pista(it, faixa) }); continue; }
      vistos.add(it.id); itens.push({ ...it, parc: it.parc ? { n: it.parc.n, de: it.parc.de } : null });
    }
    for (let i = 0; i < c.fora; i++) fora.push({ onde: 'itens', motivo: 'recusado na função' });
    out.contas.push({ ref: c.ref, con: c.con, tipo: c.tipo, itens, desde: c.desde, mais: c.mais, cont: c.cont, lida: c.lida });
  }
  const tipoDe = new Map(out.contas.map((c) => [c.ref, c.tipo])), revVistos = new Set();
  for (const it of (j.revistos || []).slice(0, 500)) {
    const motivo = conferirItem(it, faixa, true) || (revVistos.has(it.id) ? 'id repetido' : '') || (tipoDe.has(it.ref) ? '' : 'conta desconhecida');
    if (motivo) { fora.push({ onde: 'revistos', motivo }); continue; }
    revVistos.add(it.id); out.revistos.push({ ...it, parc: it.parc ? { n: it.parc.n, de: it.parc.de } : null, tipo: tipoDe.get(it.ref) });
  }
  out.completo = j.reverCompleto === true;
  // "Sumiu" só vale se a função garantiu que leu tudo; senão conexão vencida pareceria compra cancelada.
  if (out.completo) for (const id of (j.sumiram || []).slice(0, 500)) { if (ehUuid(id) && !revVistos.has(id)) out.sumiram.push(id); else fora.push({ onde: 'sumiram', motivo: 'id fora do formato' }); }
  return out;
}

/* ---------- 2. as linhas, no formato do extrato ---------- */

const ordem = (a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : a.dir !== b.dir ? (a.dir === 'out' ? -1 : 1) : a.of < b.of ? -1 : a.of > b.of ? 1 : 0);
/**
 * Transforma as contas conferidas nas linhas que o extrato já usa ({ d, v, dir, desc }), com o id da transação (`of`)
 * e as pistas (st, op, parc, meu, amb, ref, tipo). Ordem fixa: data, saída antes de entrada, id.
 */
export function linhas(contas) {
  const out = [];
  for (const c of contas || []) for (const it of c.itens || []) out.push({ of: it.id, d: it.d, v: it.v, dir: it.t, desc: it.desc, st: it.st, op: it.op, parc: it.parc, meu: it.meu, amb: it.amb, ref: c.ref, tipo: c.tipo });
  return out.sort(ordem);
}
/** Item guardado na fila -> linha. */
export const linhaDe = (f) => ({ of: f.id, d: f.d, v: f.v, dir: f.t, desc: f.n || '', st: f.st || 'ok', op: f.op || '', parc: f.pn ? { n: f.pn, de: f.pd } : null, meu: !!f.meu, amb: !!f.amb, ref: f.ref || '', tipo: f.tp || 'conta', ...(f.nd ? { nd: 1 } : {}), ...(f.bd ? { bd: f.bd } : {}) });
/** Linha -> item da fila. `m`: motivo da dúvida. */
const itemDe = (row, m, extra = {}) => ({ id: row.of, d: row.d, v: row.v, t: row.dir, n: row.desc, m, ref: row.ref, tp: row.tipo, st: row.st, ...(row.op ? { op: row.op } : {}), ...(row.parc ? { pn: row.parc.n, pd: row.parc.de } : {}), ...(row.meu ? { meu: 1 } : {}), ...(row.amb ? { amb: 1 } : {}), ...(row.nd ? { nd: 1 } : {}), ...(row.bd ? { bd: row.bd } : {}), ...extra });

/* ---------- 3. entra sozinho ou vai para a fila ---------- */

/** Motivos de fila. `conta`: como o item pesa no Livre enquanto espera (decisão D6): 'conferir', 'fora' ou 'nada'. */
export const MOTIVOS = {
  grupo: 'conferir', pessoa: 'conferir', fixa_valor: 'conferir', fixa_qual: 'nada', parcela: 'conferir', parcelar: 'conferir', plano_valor: 'conferir', desfeito: 'conferir',
  dup: 'fora', meu: 'fora', fatura: 'fora', sinal: 'fora', plano_qual: 'nada', fixa_fechada: 'nada', estorno: 'nada', entrada: 'nada', renda_valor: 'nada', fechada: 'nada', mudou: 'nada', sumiu: 'nada',
};
/** Tipos de anotação em `of.visto`: transferência sua, fatura, rendimento, estorno, compra estornada, ignorado, fixa paga, salário. */
export const VISTOS = ['tr', 'fa', 'rd', 'es', 'ec', 'ig', 'fx', 'sal', 'ap']; // 'ap': lançamento do banco que o dono apagou à mão (não volta na busca seguinte)

const ESTORNO = /\b(estorno|estornad[oa]|reembolso|devolucao|devolvid[oa]|cancelamento de compra|chargeback)\b/;
const FATURA = /\b(fatura|pagamento recebido|pagamento de cartao|pagamento cartao|pgto cartao|pagto cartao|cartao de credito)\b/;
const TRANSF_OP = ['PIX', 'TED', 'DOC', 'TRANSFERENCIA_MESMA_INSTITUICAO'];
const TRANSF = /\b(pix|ted|doc|tev|transf\w*)\b/;
const grupos = (cfg) => (cfg?.groups?.length ? cfg.groups : DEFAULT_GROUPS).map((g) => g.id);
/** O grupo que o DONO ensinou para esta descrição, ou ''. Palpite por palavra (classify) não conta: decisão D2. */
export function ensinado(desc, cfg) {
  const k = ruleKey(desc), g = own(cfg?.rules, k);
  return typeof g === 'string' && g && !isTomb(k) && grupos(cfg).includes(g) ? g : '';
}
const docOf = (of) => ({ ini: '', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, ...(isObj(of) ? of : {}) });
/** O valor do gasto é o do plano? É a única regra de "valor próximo": 5%, no mínimo R$ 2, do valor pago que o Manga informou ou do planejado. */
const alvoDoPlano = (p) => paidHint(p) || p.v;
const valorDoPlano = (v, p) => Math.abs(v - alvoDoPlano(p)) <= r2(Math.max(alvoDoPlano(p) * FIX_TOL.pct, FIX_TOL.abs));
const idLanc = (id) => `of-${id.replace(/-/g, '')}`;
const fechada = (cfg, d) => !!cfg?.closes?.[weekStart(d, cfg?.ws ?? 1)]?.to;
/**
 * O mês `ym` já não tem semana aberta em `today`: a semana de hoje começou depois do último dia dele. Fixa desse mês que
 * o banco traz com valor diferente do normal não tem onde pôr a diferença sem mexer em semana que já passou (ordem
 * OF-R4, decisão 1 da Claudia): vai para a fila (`fixa_fechada`) em vez de entrar sozinha. Sem `today`, não sabe: falso.
 */
export const semSemanaAberta = (cfg, ym, today) => isDate(today) && /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym)) && weekStart(today, cfg?.ws ?? 1) > `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`;
/**
 * O dia que payFixed guarda como "chegou em" (`from`): hoje, enquanto o mês da fixa tem semana aberta; senão (o dono
 * confirmou na fila um pagamento de mês que já passou), o dia do próprio pagamento. Ver paidFrom (logic.js).
 */
const chegouEm = (cfg, ym, d, today) => (isDate(today) && !semSemanaAberta(cfg, ym, today) ? today : d);

/**
 * Decide o destino de cada linha. NÃO altera nada: devolve [{ linha, destino, ... }], na ordem das linhas, com
 * exatamente um destino por linha:
 *   'ignora' (já vista ou antes da data de início), 'espera' (agendamento: pendente com data futura),
 *   'entra' (gasto com grupo ensinado), 'casa' (é o lançamento que o dono fez à mão), 'fixa' (marca fixa ou parcela
 *   como paga, com o valor pago), 'plano' (fecha um planejado), 'renda' (salário que confirma a renda cadastrada),
 *   'visto' (não é gasto: transferência sua, pagamento de fatura, rendimento), 'estorno' (desfaz a compra) e
 *   'fila' (dúvida: `m` diz qual, `sug` traz a resposta sugerida).
 * A tabela completa, com exemplo em reais por linha, está no OPEN-FINANCE.md, seção 6. Na dúvida, fila.
 * estado: { cfg, fixed, plan, entries, of }. opts.today: AAAA-MM-DD. opts.daFila: as linhas vieram da própria fila.
 */
export function decidir(estado, rows, opts = {}) {
  const cfg = estado.cfg || {}, of = docOf(estado.of), today = opts.today, ws = cfg.ws ?? 1;
  const entries = estado.entries || [], fixed = estado.fixed || [], plan = estado.plan || [];
  const conhecidos = new Set([...entries.filter((e) => e.of).map((e) => e.of), ...Object.keys(of.visto), ...(opts.daFila ? [] : of.fila.map((f) => f.id)), ...(opts.reexame ? [] : Object.keys(of.esp))]);
  const temCartao = !!of.car || rows.some((r) => r.tipo === 'cartao');
  const usados = new Set(), usadosFix = new Set(), usadosPlano = new Set(), rendaNoLote = new Set();
  const novos = []; // lançamentos que este lote vai criar: servem de alvo para estorno do mesmo lote
  const out = [], vistoNoLote = new Set();
  const fila = (linha, m, sug = {}) => ({ linha, destino: 'fila', m, sug });

  // Transferência entre contas ligadas: saída numa conta e entrada em outra, mesmo valor, até 1 dia, par único.
  const vivas = rows.filter((r) => !conhecidos.has(r.of) && !r.amb && r.tipo === 'conta' && (opts.daFila || !of.ini || r.d >= of.ini));
  const outras = opts.daFila ? [] : of.fila.filter((f) => f.tp === 'conta' && !f.fx).map(linhaDe); // a outra ponta pode ter chegado antes e estar na fila
  // As pontas são indexadas por valor em centavos e dia (OF-C06): cada saída olha só as de mesmo valor na véspera, no dia
  // e no dia seguinte, e para de procurar assim que deixa de ser "par único". Antes cada saída varria a lista inteira duas
  // vezes, e 2.500 PIX de um ano travavam a tela por 8 segundos a cada resposta. O resultado é o mesmo de antes.
  const par = new Map(), cent = (v) => Math.round(v * 100), idx = new Map(), dias = new Map();
  const tres = (d) => { if (!dias.has(d)) dias.set(d, [addDays(d, -1), d, addDays(d, 1)]); return dias.get(d); };
  for (const x of [...vivas, ...outras]) { const k = `${cent(x.v)}|${x.d}`; if (!idx.has(k)) idx.set(k, { in: [], out: [] }); if (x.dir === 'in' || x.dir === 'out') idx.get(k)[x.dir].push(x); }
  for (const s of vivas) {
    if (s.dir !== 'out' || !(s.meu || TRANSF_OP.includes(s.op) || TRANSF.test(norm(s.desc))) || !isDate(s.d)) continue;
    const c = cent(s.v); let cand = null, n = 0, rival = false;
    for (const d of tres(s.d)) {
      const b = idx.get(`${c}|${d}`); if (!b) continue;
      if (b.out.some((x) => x.of !== s.of && x.ref === s.ref)) { rival = true; break; }
      for (const e of b.in) { if (e.ref !== s.ref && !par.has(e.of)) { cand = e; if (++n > 1) break; } }
      if (n > 1) break;
    }
    if (!rival && n === 1) { par.set(s.of, cand.of); par.set(cand.of, s.of); }
  }

  for (const r of rows) {
    const d = decidirUma(r);
    if (d.destino === 'entra' || d.destino === 'plano') novos.push({ id: idLanc(r.of), of: r.of, d: r.d, v: r.v, t: r.dir, ofc: r.ref });
    out.push(d);
  }
  return out;

  function decidirUma(r) {
    if (conhecidos.has(r.of) || vistoNoLote.has(r.of)) return { linha: r, destino: 'ignora', porque: 'visto' };
    vistoNoLote.add(r.of);
    // O início da busca só vale para o que chega: quem já está na fila espera a resposta do dono, mesmo com o dia trocado para antes dele (C5-B1).
    if (!opts.daFila && of.ini && r.d < of.ini) return { linha: r, destino: 'ignora', porque: 'antes' };
    if (r.st === 'pend' && today && r.d > today) return { linha: r, destino: 'espera' };
    if (r.amb) return fila(r, 'sinal');
    if (par.has(r.of)) return { linha: r, destino: 'visto', k: 'tr', par: par.get(r.of) };

    // Possível duplicado de lançamento feito à mão ou importado de arquivo (decisão D3).
    if (!r.nd) {
      const cands = entries.filter((e) => !e.of && !usados.has(e.id) && (e.t === 'in') === (r.dir === 'in') && Math.abs(e.v - r.v) < 0.005 && Math.abs(dayDiff(e.d, r.d)) <= 3);
      if (cands.length === 1 && (cands[0].d === r.d || (ensinado(r.desc, cfg) && ensinado(r.desc, cfg) === cands[0].g))) { usados.add(cands[0].id); return { linha: r, destino: 'casa', entry: cands[0].id }; }
      if (cands.length) return fila(r, 'dup', { entries: cands.map((e) => e.id) });
    }
    return r.dir === 'in' ? entrada(r) : saida(r);
  }

  function estorno(r) {
    const cands = [...entries.filter((e) => e.of), ...novos].filter((e) => e.t !== 'in' && !usados.has(e.id) && Math.abs(e.v - r.v) < 0.005 && dayDiff(e.d, r.d) >= 0 && dayDiff(e.d, r.d) <= 60);
    // Desfaz sozinho só com certeza (OF-R2-03 e OF-R2-07): a compra é da MESMA conta (lançamento de antes de o Real guardar
    // a conta, `ofc`, não prova isso) e quem diz que é estorno é o banco, no cartão ou no tipo da operação. A palavra
    // "reembolso" num crédito de pessoa, num PIX ou numa conta sem tipo pode ser alguém devolvendo outra coisa: pergunta.
    const certo = (r.tipo === 'cartao' || r.op === 'ESTORNO' || r.op === 'CARTAO') && !personTransfer(r.desc);
    if (certo && cands.length === 1 && cands[0].ofc && cands[0].ofc === r.ref && !fechada(cfg, cands[0].d)) { usados.add(cands[0].id); return { linha: r, destino: 'estorno', alvo: cands[0].id }; }
    return fila(r, 'estorno', { entries: cands.map((e) => e.id) });
  }

  function entrada(r) {
    const txt = norm(r.desc), k = ruleKey(r.desc), pessoa = personTransfer(r.desc);
    if (r.op === 'ESTORNO' || ESTORNO.test(txt)) return estorno(r);
    if (r.tipo === 'cartao') return r.op === 'PAGAMENTO' || r.op === 'PAGAMENTO_FATURA' || FATURA.test(txt) ? { linha: r, destino: 'visto', k: 'fa' } : fila(r, 'entrada');
    if (r.op === 'RENDIMENTO_APLIC_FINANCEIRA' || r.op === 'RESGATE_APLIC_FINANCEIRA') return { linha: r, destino: 'visto', k: 'rd' };
    if (r.meu) return own(of.nao, '#meu') === 'tr' ? { linha: r, destino: 'visto', k: 'tr' } : fila(r, 'meu');
    const nao = pessoa ? undefined : own(of.nao, k);
    if (nao === 'tr' || nao === 'ig') return { linha: r, destino: 'visto', k: nao };
    // Salário e renda cadastrada (decisão D1): confirma a renda, não soma de novo. Só descrição já ensinada entra sozinha.
    const rendas = (cfg.income || []).filter((i) => i?.id && i.v > 0), ym = mkey(r.d);
    const inc = pessoa ? null : rendas.find((i) => i.id === own(of.rend, k));
    if (inc) {
      const marca = `${inc.id}|${ym}`, ja = rendaNoLote.has(marca) || Object.values(of.visto).some((v) => v?.k === 'sal' && v.r === marca);
      if (ja) return fila(r, 'entrada', { inc: inc.id, repetida: true });
      if (Math.abs(r.v - inc.v) < 0.005) { rendaNoLote.add(marca); return { linha: r, destino: 'renda', inc: inc.id }; }
      return fila(r, 'renda_valor', { inc: inc.id, dif: r2(r.v - inc.v) });
    }
    const palpite = rendas.find((i) => Math.abs(i.v - r.v) < 0.005) || (['FOLHA_PAGAMENTO', 'PORTABILIDADE_SALARIO'].includes(r.op) && rendas.length === 1 ? rendas[0] : null);
    return fila(r, 'entrada', palpite ? { inc: palpite.id, dif: r2(r.v - palpite.v) } : {});
  }

  function saida(r) {
    const txt = norm(r.desc), k = ruleKey(r.desc), pessoa = personTransfer(r.desc), g = ensinado(r.desc, cfg);
    if (r.meu) return own(of.nao, '#meu') === 'tr' ? { linha: r, destino: 'visto', k: 'tr' } : fila(r, 'meu');
    const nao = pessoa ? undefined : own(of.nao, k);
    if (nao === 'tr' || nao === 'ig') return { linha: r, destino: 'visto', k: nao };
    // Pagamento da fatura: com o cartão ligado as compras já entraram uma a uma. Entra sozinho só se o dono já disse
    // que esta descrição é fatura de cartão ligado, ou se o crédito de mesmo valor aparece do lado do cartão.
    if (r.tipo === 'conta' && FATURA.test(txt)) {
      const doCartao = rows.some((x) => x.tipo === 'cartao' && x.dir === 'in' && Math.abs(x.v - r.v) < 0.005 && Math.abs(dayDiff(x.d, r.d)) <= 5) || Object.values(of.visto).some((v) => v?.k === 'fa' && v.c === 1 && Math.abs(v.v - r.v) < 0.005 && Math.abs(dayDiff(v.d, r.d)) <= 5);
      // A descrição de fatura traz o nome do banco ou do cartão, não o de uma pessoa: aqui a resposta ensinada vale mesmo
      // quando a linha tem a palavra "pagamento" (que, fora daqui, é tratada como pagamento a pessoa).
      if (temCartao && (own(of.nao, k) === 'fa' || doCartao)) return { linha: r, destino: 'visto', k: 'fa' };
      return fila(r, 'fatura', { cartaoLigado: temCartao });
    }
    // Parcela "n de N" de compra parcelada conhecida.
    if (r.parc) {
      const cands = [];
      for (const f of fixed) {
        if (f?.kind !== 'parcela' || f.off || f.n !== r.parc.de) continue;
        for (const ym of [mkey(r.d)]) { // só o mês da própria linha: marcar a parcela de outro mês seria adivinhar
          if (installmentNo(f, ym) !== r.parc.n || usadosFix.has(`${f.id}|${ym}`) || Math.abs(installmentValue(f, r.parc.n) - r.v) > 0.05 || (r.parc.n === 1 && f.inWeek)) continue;
          cands.push({ id: f.id, ym, name: f.name, v: installmentValue(f, r.parc.n), paid: !!f.paid?.[ym], kind: 'parcela' });
        }
      }
      const abertas = cands.filter((c) => !c.paid), esc = abertas.length ? abertas : cands;
      if (esc.length === 1) { usadosFix.add(`${esc[0].id}|${esc[0].ym}`); return { linha: r, destino: 'fixa', fix: esc[0], dif: 0 }; }
      if (esc.length > 1) return fila(r, 'fixa_qual', { fixas: esc.map((c) => ({ id: c.id, ym: c.ym })) });
      // Parcela de compra que o Real não conhece. Se o dono já disse o grupo desta descrição, entra como gasto do mês
      // (a mesma pergunta não volta a cada parcela); senão, fila.
      if (g && !pessoa) return fechada(cfg, r.d) ? fila(r, 'fechada', { g }) : { linha: r, destino: 'entra', g };
      return fila(r, r.parc.n === 1 ? 'parcelar' : 'parcela', { g: classify(r.desc, cfg.rules) });
    }
    // Conta fixa (decisões D4 e D5): nome ou apelido, valor dentro de 5% ou R$ 2, até 5 dias do vencimento.
    const alias = cfg.fixAlias || {};
    const hit = pessoa && !own(alias, aliasKey(r.desc)) ? null : matchFixed(r, fixed, usadosFix, { alias });
    if (hit) {
      const outra = matchFixed(r, fixed, new Set([...usadosFix, ...[addMonths(hit.ym, -1), hit.ym, addMonths(hit.ym, 1)].map((m) => `${hit.id}|${m}`)]), { alias });
      if (outra && outra.id !== hit.id && outra.paid === hit.paid) return fila(r, 'fixa_qual', { fixas: [hit, outra].map((c) => ({ id: c.id, ym: c.ym })) });
      usadosFix.add(`${hit.id}|${hit.ym}`);
      const f = fixed.find((x) => x.id === hit.id);
      // Um pagamento do banco já marcou esta conta neste mês (está em `visto`) e chegou outro pagamento: pode ser outra coisa ou pago em
      // dobro. Marcar de novo trocaria o valor pago e esconderia um dos dois: pergunta, pesando como gasto.
      if (hit.paid && Object.values(of.visto || {}).some((v) => v.k === 'fx' && v.r === `${hit.id}|${hit.ym}`)) return fila(r, pessoa ? 'pessoa' : 'grupo', { g: classify(r.desc, cfg.rules) });
      // Valor diferente do normal num mês que já não tem semana aberta: a diferença só caberia em semana que já passou.
      const normal = f?.kind === 'parcela' ? hit.v : normalIn(f, hit.ym) || hit.v, difFixa = f?.kind === 'parcela' ? 0 : r2(r.v - normal);
      if (difFixa && semSemanaAberta(cfg, hit.ym, today)) return fila(r, 'fixa_fechada', { id: hit.id, ym: hit.ym, dif: difFixa });
      return { linha: r, destino: 'fixa', fix: { id: hit.id, ym: hit.ym, name: hit.name, v: normal, paid: hit.paid, kind: f?.kind }, dif: difFixa };
    }
    const perto = fixaForaDoValor(r, alias);
    if (perto) return fila(r, 'fixa_valor', perto);
    // Planejado da semana e ida ao mercado: mesmo grupo ENSINADO, mesma semana, valor dentro da tolerância.
    if (g) {
      const semana = weekStart(r.d, ws);
      const cands = plan.filter((p) => holds(p) && !usadosPlano.has(p.id) && isDate(p.d) && weekStart(p.d, ws) === semana && (p.g || (p.src === 'manga' ? 'mercado' : '')) === g);
      const alvo = alvoDoPlano, dentro = (p) => valorDoPlano(r.v, p);
      if (cands.length === 1 && dentro(cands[0])) { if (fechada(cfg, r.d)) return fila(r, 'fechada', { g }); usadosPlano.add(cands[0].id); return { linha: r, destino: 'plano', plan: cands[0].id, g }; }
      if (cands.length > 1 && cands.some(dentro)) return fila(r, 'plano_qual', { planos: cands.map((p) => p.id), g });
      if (cands.length === 1 && r.v >= alvo(cands[0]) / 2) return fila(r, 'plano_valor', { plan: cands[0].id, g, dif: r2(r.v - alvo(cands[0])) });
    }
    if (pessoa) return fila(r, 'pessoa'); // pagamento a pessoa nunca entra sozinho nem ensina regra: a chave guardaria o nome de alguém
    const sem = weekStart(r.d, ws), pl = plan.filter((p) => holds(p) && !usadosPlano.has(p.id) && isDate(p.d) && weekStart(p.d, ws) === sem && valorDoPlano(r.v, p));
    if (g) {
      if (fechada(cfg, r.d)) return fila(r, 'fechada', { g });
      // Grupo ensinado, mas há plano da semana com este valor em OUTRO grupo ou sem grupo (o custo digitado no Aranda nasce sem): entrar
      // sozinho contaria o gasto e o plano, sem ninguém perguntar (F6-B1 e F6-B2). Pergunta, com o peso de sempre.
      if (pl.length > 1) return fila(r, 'plano_qual', { planos: pl.map((p) => p.id), g });
      return pl.length ? fila(r, 'plano_valor', { plan: pl[0].id, g, dif: r2(r.v - alvoDoPlano(pl[0])) }) : { linha: r, destino: 'entra', g };
    }
    // Sem grupo ensinado: fila, com o palpite por palavra já no botão (D2) e, se houver um só planejado da semana com
    // esse valor, a sugestão de fechá-lo.
    return fila(r, 'grupo', { g: classify(r.desc, cfg.rules), ...(pl.length === 1 ? { plan: pl[0].id } : {}) });
  }

  /** Fixa com o mesmo nome (ou apelido) e perto do vencimento, mas com valor fora da tolerância: vira pergunta (D5). */
  function fixaForaDoValor(r, alias) {
    const ws2 = new Set(words(r.desc)), aliasId = own(alias, aliasKey(r.desc)), cands = [];
    for (const f of fixed) {
      if (!f?.id || f.off || f.kind === 'parcela' || !(aliasId === f.id || words(f.name).some((w) => ws2.has(w)))) continue;
      for (const ym of [mkey(r.d), addMonths(mkey(r.d), -1), addMonths(mkey(r.d), 1)]) {
        if ((f.first && ym < f.first) || (f.end && ym > f.end) || f.paid?.[ym] || usadosFix.has(`${f.id}|${ym}`) || !(f.v > 0)) continue;
        if (Math.abs(dayDiff(dueDate(f, ym), r.d)) <= FIX_TOL.days) cands.push({ id: f.id, ym, name: f.name, dif: r2(r.v - normalIn(f, ym)) });
      }
    }
    return cands.length === 1 ? cands[0] : null;
  }
}

/* ---------- 4. aplicar ---------- */

/** A conta (referência curta) de onde a transação veio: fica no lançamento para o estorno só desfazer compra da mesma conta. */
const daConta = (r) => (REF.test(String(r.ref)) ? { ofc: r.ref } : {});
/**
 * A vez do banco em que este lançamento entrou. "Apagar o que veio do banco" abre uma vez nova (`of.apg`, a hora em que o dono apagou); o
 * que entra depois leva a hora dela em `ofg`. Lançamento de uma vez anterior foi apagado, mesmo que outro aparelho, sem saber, o tenha
 * trazido depois (F6-L3; limparApagados, em of-tela.js). Quem nunca apagou não tem nenhum dos dois campos.
 */
const geracao = (of) => (of?.apg > 0 ? { ofg: of.apg } : {});
const novoLanc = (r, g, agora, of, extra = {}) => ({ id: idLanc(r.of), d: r.d, v: r.v, g: r.dir === 'in' ? '' : g, n: maskDocs(r.desc || '').slice(0, 80), t: r.dir === 'in' ? 'in' : 'out', of: r.of, ofa: agora, ...daConta(r), ...geracao(of), ...(r.st === 'pend' ? { ofp: 1 } : {}), ...(r.bd ? { ofd: r.bd } : {}), ...extra });
const visto = (r, k, agora, extra = {}) => ({ d: r.d, v: r.v, k, n: maskDocs(r.desc || '').slice(0, 80), a: agora, ...(r.tipo === 'cartao' ? { c: 1 } : {}), ...(r.dir === 'in' ? { e: 1 } : {}), ...extra });
/** O sentido de uma anotação de `visto`. `e` = entrada; anotação de antes desse campo: o tipo diz, e transferência sem ele conta como saída. */
const sentido = (v) => (v.e || ['sal', 'es', 'rd'].includes(v.k) || (v.k === 'fa' && v.c) ? 'in' : 'out');
const semId = (lista, id) => lista.filter((x) => x.id !== id);
/** O plano (`p`) ou a conta (`fi`) de que o peso de uma dúvida depende, para guardar no item da fila. `p`: o plano que o app sugere. */
const ligado = ({ m, sug }) => (['plano_valor', 'grupo'].includes(m) && sug?.plan ? { p: sug.plan } : m === 'fixa_valor' && sug?.id ? { fi: sug.id } : {});
/** Como a fixa estava no mês antes de o banco marcá-la: { pa: dia em que o dono a marcou como paga, pv0: valor pago que ele anotou, pf0: o dia em que esse valor chegou }, ou {} se não estava paga. */
function pagaAntes(fixed, id, ym) {
  const f = fixed.find((x) => x?.id === id), dia = isObj(f?.paid) && Object.hasOwn(f.paid, ym) ? f.paid[ym] : null;
  if (!isDate(dia)) return {};
  const pv = isObj(f.pv) && Object.hasOwn(f.pv, ym) ? f.pv[ym] : null;
  const pf = isObj(f.pf) && Object.hasOwn(f.pf, ym) ? f.pf[ym] : null;
  return { pa: dia, ...(typeof pv === 'number' && Number.isFinite(pv) && pv > 0 ? { pv0: pv, ...(isDate(pf) ? { pf0: pf } : {}) } : {}) };
}
// O placar do mês: [resolvidos sozinho, perguntas, dos resolvidos quantos viraram lançamento]. O terceiro número veio
// depois (ordem OF-C13): mês anotado antes dele segue com dois, e a tela não mostra a divisão que não sabe.
const conta = (of, today, auto, perg, lanc = 0) => {
  if (!isDate(today)) return;
  const ym = mkey(today), p = own(of.plc, ym), [a, q] = Array.isArray(p) ? p : [0, 0], tem = !Array.isArray(p) || p.length === 3 || !(a + q);
  of.plc = { ...of.plc, [ym]: tem ? [a + auto, q + perg, Math.max(0, (Array.isArray(p) && p[2] || 0) + lanc)] : [a + auto, q + perg] };
};

/**
 * Aplica as decisões ao estado. Não altera o que recebe; devolve { estado, resumo }.
 * resumo: { recebidos, entrou, casou, fixas, planos, renda, naoGasto, estornos, fila, ignorados, espera } (contagens) e
 * `centavos`: { recebido, entrou, casou, fixas, renda, naoGasto, estornos, fila, ignorado, espera } para o invariante
 * "tudo o que chegou está em exatamente um lugar, no centavo".
 * opts: { agora (ms), today (AAAA-MM-DD), daFila }.
 */
export function aplicar(estado, decisoes, opts = {}) {
  const agora = opts.agora || 0;
  const e = { ...estado, cfg: estado.cfg, entries: [...(estado.entries || [])], fixed: [...(estado.fixed || [])], plan: [...(estado.plan || [])], of: docOf(estado.of) };
  e.of = { ...e.of, fila: [...e.of.fila], visto: { ...e.of.visto }, esp: { ...e.of.esp } };
  const c = (v) => Math.round(v * 100);
  const n = { recebidos: 0, entrou: 0, casou: 0, fixas: 0, planos: 0, renda: 0, naoGasto: 0, estornos: 0, fila: 0, ignorados: 0, espera: 0 };
  const cv = { recebido: 0, entrou: 0, casou: 0, fixas: 0, renda: 0, naoGasto: 0, estornos: 0, fila: 0, ignorado: 0, espera: 0 };
  // A fila é mexida num Map (id -> item) e volta a ser lista no fim: tirar e pôr um a um numa lista custava n² (OF-C06).
  const fila = new Map(e.of.fila.map((f) => [f.id, f]));
  const paraFila = (r, m, extra) => { fila.delete(r.of); fila.set(r.of, itemDe(r, m, extra)); n.fila++; cv.fila += c(r.v); };
  for (const d of decisoes) {
    const r = d.linha; n.recebidos++; cv.recebido += c(r.v);
    if (opts.daFila && d.destino !== 'fila') fila.delete(r.of);
    if (d.destino === 'ignora') { n.ignorados++; cv.ignorado += c(r.v); continue; }
    delete e.of.esp[r.of];
    if (d.destino === 'espera') { e.of.esp[r.of] = r.d; n.espera++; cv.espera += c(r.v); continue; }
    if (d.destino === 'fila') { paraFila(r, d.m, ligado(d)); continue; }
    if (d.destino === 'entra') { e.entries.push(novoLanc(r, d.g, agora, e.of)); n.entrou++; cv.entrou += c(r.v); }
    else if (d.destino === 'plano') {
      const p = e.plan.find((x) => x.id === d.plan);
      if (!p || !holds(p)) { paraFila(r, 'grupo'); continue; }
      const l = novoLanc(r, d.g, agora, e.of, { plan: p.src || 'livre' });
      e.entries.push(l); e.plan = e.plan.map((x) => (x.id === p.id ? { ...x, entry: l.id } : x)); n.planos++; cv.entrou += c(r.v);
    } else if (d.destino === 'casa') {
      const i = e.entries.findIndex((x) => x.id === d.entry && !x.of);
      if (i < 0) { paraFila(r, 'grupo'); continue; }
      e.entries[i] = { ...e.entries[i], of: r.of, ofa: agora, ofm: 1, ...daConta(r), ...geracao(e.of), ...(r.st === 'pend' ? { ofp: 1 } : {}) }; n.casou++; cv.casou += c(r.v);
    } else if (d.destino === 'fixa') {
      const era = pagaAntes(e.fixed, d.fix.id, d.fix.ym);
      e.fixed = payFixed(e.fixed, [{ id: d.fix.id, ym: d.fix.ym, d: r.d, v: r.v, from: chegouEm(e.cfg, d.fix.ym, r.d, opts.today) }]);
      e.of.visto[r.of] = visto(r, 'fx', agora, { r: `${d.fix.id}|${d.fix.ym}`, ...era }); n.fixas++; cv.fixas += c(r.v);
    } else if (d.destino === 'renda') {
      e.of.visto[r.of] = visto(r, 'sal', agora, { r: `${d.inc}|${mkey(r.d)}` }); n.renda++; cv.renda += c(r.v);
    } else if (d.destino === 'visto') {
      e.of.visto[r.of] = visto(r, d.k, agora); n.naoGasto++; cv.naoGasto += c(r.v);
      if (d.par && fila.has(d.par)) { const f = fila.get(d.par); fila.delete(d.par); e.of.visto[d.par] = visto(linhaDe(f), 'tr', agora); }
    } else if (d.destino === 'estorno') {
      const alvo = e.entries.find((x) => x.id === d.alvo);
      if (!alvo) { paraFila(r, 'estorno'); continue; }
      e.entries = semId(e.entries, alvo.id); e.plan = e.plan.map((p) => (p.entry === alvo.id ? (({ entry, ...resto }) => resto)(p) : p));
      // A compra estornada sai dos lançamentos e fica anotada (para o desfazer e para não entrar de novo).
      if (alvo.of) e.of.visto[alvo.of] = { d: alvo.d, v: alvo.v, k: 'ec', n: alvo.n || '', a: agora, g: alvo.g || '', r: r.of };
      e.of.visto[r.of] = visto(r, 'es', agora, { r: alvo.of || '' }); n.estornos++; cv.estornos += c(r.v);
    }
  }
  e.of.fila = [...fila.values()];
  if (!opts.daFila) conta(e.of, opts.today, n.entrou + n.casou + n.fixas + n.planos + n.renda + n.naoGasto + n.estornos, n.fila, n.entrou + n.casou + n.planos - n.estornos); // a compra que um estorno desfez deixa de ser lançamento: os dois ficam só anotados
  return { estado: e, resumo: { ...n, centavos: cv } };
}

/** Reexamina a fila com o que o app sabe agora (regra recém-ensinada, parcela recém-criada). Item fixado (`fx`) não se mexe. */
export function reexaminar(estado, opts = {}) {
  const of = docOf(estado.of), soltos = of.fila.filter((f) => !f.fx);
  if (!soltos.length) return { estado: { ...estado, of }, resumo: null };
  return aplicar({ ...estado, of }, decidir({ ...estado, of }, soltos.map(linhaDe).sort(ordem), { today: opts.today, daFila: true }), { ...opts, daFila: true });
}

/**
 * A dúvida { m, sug } de um item que já está na fila, a partir do destino que `decidir` daria a ele. Quem está na fila não entra
 * sozinho enquanto o dono olha: o destino certo vira a pergunta equivalente, com o mesmo peso na semana (a conta que já saiu do
 * mês e o plano que já separou o dinheiro não descontam de novo). Item sem dúvida nova fica com o motivo que tinha.
 */
function duvida(d, item) {
  if (d.destino === 'fila') return { m: d.m, sug: d.sug };
  if (d.destino === 'casa') return { m: 'dup', sug: { entries: [d.entry] } }; // lançamento igual feito pelo dono DEPOIS de o item chegar (achado B3): "é o mesmo?"
  if (d.destino === 'entra') return { m: 'grupo', sug: { g: d.g } };
  if (d.destino === 'plano') return { m: 'plano_valor', sug: { plan: d.plan, g: d.g, dif: 0 } };
  if (d.destino === 'fixa') return d.dif ? { m: 'fixa_valor', sug: { id: d.fix.id, ym: d.fix.ym, dif: d.dif } } : { m: 'fixa_qual', sug: { fixas: [{ id: d.fix.id, ym: d.fix.ym }] } };
  const m = item.m !== 'dup' ? item.m : item.t === 'in' ? 'entrada' : d.k === 'fa' ? 'fatura' : 'meu';
  return { m, sug: { destino: d.destino } };
}
/** O item da fila com a dúvida `q`, guardando o plano ou a conta de que o peso dele depende. */
const comDuvida = ({ p, fi, ...f }, q) => ({ ...f, m: q.m, ...ligado(q) });

/**
 * A pergunta de um item da fila, com a resposta sugerida: { item, m, sug } ou null. `sug` é recalculado na hora com o
 * que o app sabe agora (candidatos a duplicado, fixa provável, palpite de grupo), e por isso não fica guardado.
 */
export function pergunta(estado, id, opts = {}) {
  const of = docOf(estado.of), item = of.fila.find((f) => f.id === id);
  if (!item) return null;
  if (item.fx) return { item, m: item.m, sug: {} };
  const d = decidir({ ...estado, of: { ...of, fila: [item] } }, [linhaDe(item)], { today: opts.today, daFila: true })[0];
  return { item, ...duvida(d, item) };
}

/** Dúvidas cujo peso na semana depende de um lançamento, de uma conta ou de um plano: são as que casarFila refaz. */
const DEPENDE = ['dup', 'fixa_valor', 'fixa_qual', 'fixa_fechada', 'plano_valor', 'plano_qual'];
/**
 * Atualiza as DÚVIDAS da fila com o que o dono mexeu depois que elas chegaram, sem lançar nem resolver nada:
 * - lançamento igual feito à mão (achado B3): a dúvida vira "possível duplicado" (`dup`), fora da conta do Livre; apagado o
 *   lançamento, volta à dúvida que seria;
 * - conta ou plano criado, editado ou apagado (achado C7-B1): a dúvida vira a pergunta da conta ou do plano, com o peso dela. A
 *   conta já tira o dinheiro do mês, e o gasto do banco que a paga não desconta de novo; sem a conta, volta a pesar inteiro.
 * As outras dúvidas ficam como estão. Item fixado não muda; "não é o mesmo", dito pelo dono, continua valendo (`nd`).
 * A tela chama depois de mexer em lançamento, conta ou plano, e depois de receber isso de outro aparelho.
 * Devolve o MESMO estado quando nada muda (dá para comparar por identidade).
 */
export function casarFila(estado, opts = {}) {
  const of = docOf(estado.of), soltos = of.fila.filter((f) => !f.fx);
  if (!soltos.length) return estado;
  const novo = new Map(), porId = new Map(soltos.map((f) => [f.id, f]));
  for (const d of decidir({ ...estado, of }, soltos.map(linhaDe).sort(ordem), { today: opts.today, daFila: true })) {
    const f = porId.get(d.linha.of); let q = duvida(d, f);
    // "De que grupo é?" depende do plano sugerido (C7-01): criado, mudado ou apagado o plano, o item passa a guardar o de agora.
    const sugere = !!f.p || (f.m === 'grupo' && q.m === 'grupo');
    if (!DEPENDE.includes(q.m) && !DEPENDE.includes(f.m) && !sugere) continue;
    // A conta ou o plano sumiu e a semana do gasto já fechou: "fechada" não pesa, e o gasto deixaria de contar em qualquer lugar.
    if (q.m === 'fechada' && f.m !== 'dup') q = { m: 'grupo', sug: q.sug };
    const y = comDuvida(f, q);
    if (y.m !== f.m || y.p !== f.p || y.fi !== f.fi) novo.set(f.id, y);
  }
  return novo.size ? { ...estado, of: { ...of, fila: of.fila.map((f) => novo.get(f.id) || f) } } : estado;
}

/**
 * Recebe uma resposta já conferida (conferirResposta) e faz tudo: lança o que é certo, põe a dúvida na fila, anda os
 * carimbos, confere de novo o que mudou (`revistos`) e o que sumiu. Não altera o que recebe.
 * Devolve { estado, resumo, repetir }: `repetir` = alguma conta ainda tem página para ler (chame a função de novo).
 * Rodar duas vezes com a mesma resposta não muda nada (os ids já estão conhecidos).
 */
export function receber(estado, conf, opts = {}) {
  let of = docOf(estado.of);
  if (conf.conexoes?.some((c) => c.contas.some((a) => a.tipo === 'cartao'))) of = { ...of, car: 1 };
  const r = aplicar({ ...estado, of }, decidir({ ...estado, of }, linhas(conf.contas), opts), opts);
  let e = r.estado;
  of = { ...e.of, cur: { ...e.of.cur }, topo: { ...(e.of.topo || {}) }, cont: { ...(e.of.cont || {}) } };
  let repetir = false;
  for (const c of conf.contas) {
    if (!c.lida) continue;
    const maior = [c.desde, of.topo[c.ref], of.cur[c.ref]].filter(Boolean).sort().pop() || null;
    if (c.mais) { repetir = true; of.cont[c.ref] = c.cont; if (maior) of.topo[c.ref] = maior; continue; } // só anda o carimbo quando a conta foi lida até o fim
    delete of.cont[c.ref]; delete of.topo[c.ref];
    if (maior) of.cur[c.ref] = maior;
  }
  if (opts.agora) of.bus = opts.agora;
  const ate = emDiaAte(conf.conexoes); if (ate) of.ate = ate; // vale depois de recarregar e sem rede
  e = { ...e, of };
  // O que já estava no app e o banco mostra diferente.
  const fila = [...of.fila], esp = { ...of.esp }, reex = [];
  e.entries = e.entries.map((x) => {
    const rv = x.of && !x.ofx && conf.revistos.find((v) => v.id === x.of);
    if (!rv) return x;
    // `ofd` e `ofv`: o que o banco dizia antes de o dono corrigir. Se o banco segue dizendo o mesmo, quem mudou foi o dono: não há o que perguntar.
    const igual = Math.abs(rv.v - (x.ofv ?? x.v)) < 0.005 && (rv.d === (x.ofd || x.d) || !!x.ofm); // lançamento do dono ligado ao banco: o dia é o que o dono escreveu, e o dono já disse que é o mesmo
    if (igual && rv.st === 'ok' && x.ofp) { const { ofp, ...resto } = x; return resto; } // pendente que confirmou igual: só perde a marca
    if (!igual && !fila.some((f) => f.id === rv.id)) fila.push(itemDe({ of: rv.id, d: rv.d, v: rv.v, dir: rv.t, desc: rv.desc, st: rv.st, op: '', parc: null, meu: false, amb: false, ref: rv.ref, tipo: rv.tipo }, 'mudou', { fx: 1 }));
    return x;
  });
  for (const rv of conf.revistos) {
    const i = fila.findIndex((f) => f.id === rv.id && !f.fx);
    if (i >= 0) fila[i] = { ...fila[i], ...(fila[i].bd ? { bd: rv.d } : { d: rv.d }), v: rv.v, st: rv.st }; // o dia que o dono corrigiu fica
    if (Object.hasOwn(esp, rv.id)) reex.push({ of: rv.id, d: rv.d, v: rv.v, dir: rv.t, desc: rv.desc, st: rv.st, op: rv.op, parc: rv.parc, meu: rv.meu, amb: rv.amb, ref: rv.ref, tipo: rv.tipo });
  }
  for (const id of conf.sumiram) {
    delete esp[id]; // agendamento cancelado
    const i = fila.findIndex((f) => f.id === id);
    if (i >= 0 && fila[i].st === 'pend' && !fila[i].fx) fila.splice(i, 1);
    const x = e.entries.find((y) => y.of === id && !y.ofx);
    if (x && !fila.some((f) => f.id === id)) fila.push({ id, d: x.d, v: x.v, t: x.t === 'in' ? 'in' : 'out', n: x.n || '', m: 'sumiu', ref: '', tp: 'conta', st: 'ok', fx: 1 });
  }
  e = { ...e, of: { ...of, fila, esp } };
  if (reex.length) e = aplicar(e, decidir(e, reex.sort(ordem), { ...opts, reexame: true }), opts).estado;
  // O que chegou agora pode resolver o que esperava na fila (a outra ponta de uma transferência, o crédito da fatura).
  if (e.of.fila.length) e = reexaminar(e, opts).estado;
  return { estado: e, resumo: r.resumo, repetir };
}

/** O corpo do pedido à rota `lancamentos`: data de início, carimbos, continuação e os ids a conferir de novo (até 500). */
export function pedido(estado, { today }) {
  const of = docOf(estado.of), limite = isDate(today) ? today : '9999-12-31';
  const recentes = (estado.entries || []).filter((x) => x.of && !x.ofx && (x.ofp || dayDiff(x.d, limite) <= REVER_DIAS)).sort((a, b) => (a.d < b.d ? 1 : -1)).map((x) => x.of);
  const rever = [...new Set([...Object.keys(of.esp), ...of.fila.filter((f) => f.st === 'pend').map((f) => f.id), ...recentes])].filter(ehUuid).slice(0, 500);
  return { inicio: of.ini, desde: { ...of.cur }, ...(Object.keys(of.cont || {}).length ? { cont: { ...of.cont } } : {}), rever };
}
/**
 * A resposta chegou tarde demais (achado L3)? Sim, se enquanto ela vinha o dono apagou o que veio do banco, desligou a busca ou mudou
 * a data de início: aplicá-la traria de volta o que foi apagado. `ped` é o pedido que foi enviado. Além da data de início, confere os
 * carimbos: se algum sumiu, o banco foi apagado e religado com a mesma data, e a resposta não traz o que veio antes do carimbo.
 */
export function respostaAtrasada(of, ped) {
  const d = docOf(of), tem = (m, ref) => own(m, ref) != null;
  return !d.ini || d.ini !== ped.inicio || Object.keys(ped.desde || {}).some((ref) => !tem(d.cur, ref)) || Object.keys(ped.cont || {}).some((ref) => !tem(d.cont, ref) && !tem(d.cur, ref));
}
/**
 * A busca inteira, página por página, sem tela nem rede próprias:
 *   estado(): o estado de agora     chamar(corpo): Promise de { j } ou { erro }     adota(estado): guarda o estado novo
 *   valeAinda(): falso se a conta do app trocou     viu(conf): situação das conexões e recusados, antes de aplicar
 * Devolve { fim, erro, tot: { recebidos, sozinho, fila }, contas, lidas }. `fim`: '' (terminou, com ou sem `erro`), 'conta' (trocou de
 * conta) ou 'atrasada' (ver respostaAtrasada). Nesses dois, a resposta que chegou não grava nada.
 */
export async function buscarPaginas({ estado, chamar, adota, today, agora, valeAinda = () => true, viu = () => {} }) {
  const tot = { recebidos: 0, sozinho: 0, fila: 0 }, vistas = new Set(), lidas = new Set(), fim = (f, erro = null) => ({ fim: f, erro, tot, contas: vistas.size, lidas: lidas.size });
  for (let i = 0; i < 8; i++) { // cada volta lê uma página por conta; o limite evita laço sem fim se o servidor insistir em "tem mais"
    const ped = pedido(estado(), { today: today() }), vez = docOf(estado().of).apg || 0, r = await chamar(ped);
    if (!valeAinda()) return fim('conta');
    if (respostaAtrasada(estado().of, ped) || (docOf(estado().of).apg || 0) !== vez) return fim('atrasada');
    if (r.erro) return fim('', r.erro);
    const conf = conferirResposta(r.j, { today: today() });
    if (conf.erro) return fim('', { erro: 'formato', falta: [], formato: [] });
    viu(conf); conf.contas.forEach((c) => { vistas.add(c.ref); if (c.lida) lidas.add(c.ref); });
    const x = receber(estado(), conf, { today: today(), agora: agora() }), s = x.resumo; adota(x.estado);
    if (s) { tot.recebidos += s.recebidos; tot.fila += s.fila; tot.sozinho += s.entrou + s.casou + s.fixas + s.planos + s.renda + s.naoGasto + s.estornos; }
    if (!x.repetir) break;
  }
  return fim('');
}
/** Já dá para buscar de novo? Uma busca a cada 30 minutos, no máximo; relógio que andou para trás não trava. */
export const podeBuscar = (of, agora) => !!docOf(of).ini && (!(docOf(of).bus > 0) || agora - docOf(of).bus >= BUSCA_MS || agora < docOf(of).bus);

/* ---------- 5. respostas do dono (cada uma ensina) e desfazer ---------- */

/**
 * Aplica a resposta do dono a um item da fila. Devolve { estado, resumo } ou null se a resposta não serve para o item.
 * Depois de aplicar, a fila é reexaminada: o que a resposta ensinou resolve as dúvidas iguais de uma vez.
 * resp:
 *   { tipo: 'grupo', g }                    é gasto deste grupo (ensina a descrição; pagamento a pessoa não ensina)
 *   { tipo: 'mesmo', entry }                é o lançamento que eu fiz à mão      { tipo: 'outro' }  não é: segue
 *   { tipo: 'fixa', id, ym, atualizar? }    paga esta fixa (ensina o apelido); atualizar: o valor da fixa passa a ser este
 *   { tipo: 'plano', plan, g? }             fecha este planejado (ensina o grupo da descrição)
 *   { tipo: 'nao', k: 'tr'|'fa'|'ig' }      não é gasto: transferência minha, fatura de cartão ligado, ignorar (ensina)
 *   { tipo: 'renda', inc, modo }            modo: 'confirmar' | 'atualizar' (a renda passa a ser este valor) | 'extra' | 'ignorar'
 *   { tipo: 'estorno', entry }              desfaz esta compra
 *   { tipo: 'atualizar' } | { tipo: 'manter' } | { tipo: 'apagar' }   para "o banco mudou o valor" e "o banco não mostra mais"
 */
export function responder(estado, id, resp, opts = {}) {
  const of0 = docOf(estado.of), f = of0.fila.find((x) => x.id === id);
  if (!f || !isObj(resp)) return null;
  const agora = opts.agora || 0, r = linhaDe(f), pessoa = personTransfer(r.desc), k = ruleKey(r.desc);
  let e = { ...estado, entries: [...(estado.entries || [])], fixed: [...(estado.fixed || [])], plan: [...(estado.plan || [])], cfg: { ...(estado.cfg || {}) }, of: { ...of0, fila: semId(of0.fila, id), visto: { ...of0.visto } } };
  const ensinaGrupo = (g) => { if (r.dir === 'out' && !pessoa && k && !reservedKey(k)) { e.cfg.rules = setRule(e.cfg.rules || {}, k, g); e.of.nao = semChave(e.of.nao, k); } }; // é gasto: "não é gasto", dito antes, deixa de valer
  const t = resp.tipo;
  if (f.m === 'mudou' || f.m === 'sumiu') {
    const i = e.entries.findIndex((x) => x.of === id);
    if (i < 0) return { estado: e, resumo: null }; // o lançamento já não existe: a pergunta só sai da fila
    if (t === 'manter' && f.m === 'mudou') e.entries[i] = { ...e.entries[i], ofx: 1 }; // fica como o dono deixou, e o app não pergunta de novo
    else if (t === 'manter') { const { of: _o, ofa, ofm, ofp, ofc, ofd, ofv, ofg, ...resto } = e.entries[i]; e.entries[i] = resto; e.of.visto[id] = { d: f.d, v: f.v, k: 'ig', n: (f.n || '').slice(0, 80), a: agora, ...(f.t === 'in' ? { e: 1 } : {}) }; } // o banco não o conhece mais: vira lançamento do dono
    else if (t === 'atualizar' && f.m === 'mudou') { const { ofp, ofd, ofv, ...resto } = e.entries[i]; e.entries[i] = { ...resto, d: f.d, v: f.v, ...(f.st === 'pend' ? { ofp: 1 } : {}) }; }
    else if (t === 'apagar') { const x = e.entries[i]; e.entries.splice(i, 1); e.plan = e.plan.map((p) => (p.entry === x.id ? (({ entry, ...resto }) => resto)(p) : p)); e.of.visto[id] = { d: x.d, v: x.v, k: 'ig', n: (x.n || '').slice(0, 80), a: agora, ...(x.t === 'in' ? { e: 1 } : {}) }; }
    else return null;
    return { estado: e, resumo: null };
  }
  if (t === 'grupo') {
    if (r.dir !== 'out' || !grupos(e.cfg).includes(resp.g)) return null;
    const { sug } = pergunta(estado, id, opts); // o plano que a pergunta mostrava, e o dono disse que é outro gasto: não volta como "É o que já entrou?"
    e.plan = naoEh(e.plan, [sug.plan, ...(sug.planos || [])], id);
    e.entries.push(novoLanc(r, resp.g, agora, e.of)); ensinaGrupo(resp.g);
  } else if (t === 'mesmo') {
    const i = e.entries.findIndex((x) => x.id === resp.entry && !x.of);
    if (i < 0) return null;
    e.entries[i] = { ...e.entries[i], of: r.of, ofa: agora, ofm: 1, ...daConta(r), ...geracao(e.of), ...(r.st === 'pend' ? { ofp: 1 } : {}) };
  } else if (t === 'outro') {
    e.of.fila = [...e.of.fila, { ...f, nd: 1 }]; // não é duplicado: volta para a decisão sem a pergunta
  } else if (t === 'fixa') {
    const fx = alive(e.fixed).find((x) => x.id === resp.id);
    if (r.dir !== 'out' || !fx || !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(resp.ym))) return null;
    const era = pagaAntes(e.fixed, fx.id, resp.ym);
    if (resp.atualizar && fx.kind !== 'parcela') e.fixed = setFixed(e, { ...fx, v: r.v }, isDate(opts.today) ? opts.today : r.d); // o valor novo não refaz semana que já terminou
    e.fixed = payFixed(e.fixed, [{ id: fx.id, ym: resp.ym, d: r.d, v: r.v, from: chegouEm(e.cfg, resp.ym, r.d, opts.today) }]);
    e.of.visto[id] = visto(r, 'fx', agora, { r: `${fx.id}|${resp.ym}`, ...era });
    const ak = aliasKey(r.desc);
    if (!pessoa && ak && !reservedKey(ak)) e.cfg.fixAlias = setRule(e.cfg.fixAlias || {}, ak, fx.id);
  } else if (t === 'plano') {
    const p = e.plan.find((x) => x.id === resp.plan), g = resp.g || p?.g || (p?.src === 'manga' ? 'mercado' : '');
    if (r.dir !== 'out' || !p || !holds(p) || !grupos(e.cfg).includes(g)) return null;
    const l = novoLanc(r, g, agora, e.of, { plan: p.src || 'livre' });
    e.entries.push(l); e.plan = e.plan.map((x) => (x.id === p.id ? { ...x, entry: l.id } : x)); ensinaGrupo(g);
  } else if (t === 'nao') {
    if (!['tr', 'fa', 'ig'].includes(resp.k)) return null;
    e.of.visto[id] = visto(r, resp.k, agora);
    if (r.meu && resp.k === 'tr') e.of.nao = { ...e.of.nao, '#meu': 'tr' }; // "é conta minha" passa a valer sem perguntar; nenhum nome é guardado
    else if ((!pessoa || (resp.k === 'fa' && FATURA.test(norm(r.desc)))) && k && !reservedKey(k)) e.of.nao = { ...e.of.nao, [k]: resp.k };
  } else if (t === 'renda') {
    const inc = alive(e.cfg.income).find((i) => i.id === resp.inc);
    if (r.dir !== 'in') return null;
    if (resp.modo === 'extra') e.entries.push(novoLanc(r, '', agora, e.of));
    else if (resp.modo === 'ignorar') { e.of.visto[id] = visto(r, 'ig', agora); if (!pessoa && k && !reservedKey(k) && resp.sempre) e.of.nao = { ...e.of.nao, [k]: 'ig' }; }
    else if ((resp.modo === 'confirmar' || resp.modo === 'atualizar') && inc) {
      if (resp.modo === 'atualizar') e.cfg.income = setIncome(e, alive(e.cfg.income).map((i) => (i.id === inc.id ? { ...i, v: r.v } : i)), isDate(opts.today) ? opts.today : r.d);
      e.of.visto[id] = visto(r, 'sal', agora, { r: `${inc.id}|${mkey(r.d)}` });
      if (!pessoa && k && !reservedKey(k)) e.of.rend = { ...e.of.rend, [k]: inc.id };
    } else return null;
  } else if (t === 'estorno') {
    const alvo = e.entries.find((x) => x.id === resp.entry);
    if (r.dir !== 'in' || !alvo || alvo.t === 'in') return null;
    e.entries = semId(e.entries, alvo.id); e.plan = e.plan.map((p) => (p.entry === alvo.id ? (({ entry, ...resto }) => resto)(p) : p));
    if (alvo.of) e.of.visto[alvo.of] = { d: alvo.d, v: alvo.v, k: 'ec', n: alvo.n || '', a: agora, g: alvo.g || '', r: id };
    e.of.visto[id] = visto(r, 'es', agora, { r: alvo.of || '' });
  } else return null;
  return opts.semReexame ? { estado: e, resumo: null } : reexaminar(e, opts);
}

/**
 * Desfaz o que entrou sozinho para a transação `id`: o lançamento sai (ou perde a ligação, se era um lançamento à mão),
 * a fixa volta a não paga, a compra estornada volta. A transação vai para a fila, fixada, para o dono dizer o que é.
 * Devolve o estado novo, ou null se não há o que desfazer. Regra já ensinada não é desfeita aqui.
 */
export function desfazer(estado, id) {
  const of = docOf(estado.of), e = { ...estado, entries: [...(estado.entries || [])], fixed: [...(estado.fixed || [])], plan: [...(estado.plan || [])], of: { ...of, fila: [...of.fila], visto: { ...of.visto } } };
  const naFila = (x) => { e.of.fila = [...semId(e.of.fila, id), { id, d: x.d, v: x.v, t: x.t === 'in' ? 'in' : 'out', n: x.n || '', m: 'desfeito', ref: '', tp: x.c ? 'cartao' : 'conta', st: x.ofp ? 'pend' : 'ok', fx: 1, ...(x.ofd && !x.ofm ? { bd: x.ofd } : {}) }]; };
  const i = e.entries.findIndex((x) => x.of === id);
  if (i >= 0) {
    const x = e.entries[i];
    if (x.ofm) { const { of: _o, ofa, ofm, ofp, ofc, ofd, ofv, ofg, ...resto } = x; e.entries[i] = resto; } // era do dono: fica, sem a ligação
    else { e.entries.splice(i, 1); const era = e.plan.filter((p) => p.entry === x.id).map((p) => p.id); e.plan = naoEh(e.plan.map((p) => (p.entry === x.id ? (({ entry, ...resto }) => resto)(p) : p)), era, id); }
    naFila(x); return e;
  }
  const v = own(of.visto, id);
  if (!v) return null;
  // A fixa volta ao que era ANTES do banco (achado B5): se o dono já a tinha marcado como paga, continua paga, no dia e
  // com o valor que ele tinha posto; só volta a "não paga" a que o banco pagou sozinho.
  if (v.k === 'fx' && typeof v.r === 'string') { const [fid, ym] = v.r.split('|'); e.fixed = isDate(v.pa) ? payFixed(e.fixed, [{ id: fid, ym, d: v.pa, v: v.pv0, from: v.pf0 }]) : unpayFixed(e.fixed, [{ id: fid, ym }]); }
  if (v.k === 'es' && v.r) { const c = own(of.visto, v.r); if (c?.k === 'ec') { e.entries.push({ id: idLanc(v.r), d: c.d, v: c.v, g: c.g || '', n: c.n || '', t: 'out', of: v.r, ofa: c.a || 0, ...geracao(e.of) }); delete e.of.visto[v.r]; } }
  if (v.k === 'ec') return null; // a compra estornada volta desfazendo o estorno
  delete e.of.visto[id];
  naFila({ d: v.d, v: v.v, t: sentido(v), n: v.n, c: v.c });
  return e;
}

const semChave = (m, k) => { if (!isObj(m) || !Object.hasOwn(m, k)) return m; const { [k]: _, ...resto } = m; return resto; };
/**
 * O dono corrige o que entrou sozinho: desfaz, esquece o que levou ao engano (a descrição que valia como "não é gasto",
 * como renda ou como pagamento de uma conta) e aplica a resposta certa, que ensina. `resp`: a mesma de `responder`.
 * Devolve { estado, resumo } ou null se não há o que corrigir ou se a resposta não serve.
 */
export function corrigir(estado, id, resp, opts = {}) {
  const v = own(docOf(estado.of).visto, id), e = desfazer(estado, id); if (!e) return null;
  if (v) {
    const k = ruleKey(v.n || ''), a = aliasKey(v.n || '');
    if (v.k === 'fx' && own(e.cfg?.fixAlias, a) === String(v.r).split('|')[0]) e.cfg = { ...e.cfg, fixAlias: removeRule(e.cfg.fixAlias, a) };
    e.of.rend = v.k === 'sal' ? semChave(e.of.rend, k) : e.of.rend; e.of.nao = semChave(e.of.nao, k);
  }
  return responder(e, id, resp, opts);
}
/**
 * Depois de "Não é gasto": o próximo lançamento igual fica fora sozinho? É a mesma leitura que `saida` faz da regra: pagamento a pessoa
 * não ensina e conta do próprio dono vale por '#meu'. Fatura depende de o cartão estar ligado: não promete. `of`: o documento já com a
 * resposta; `item`: o da fila (ou { n }, a descrição, quando já tinha entrado).
 */
export function proximosFicamFora(of, item) {
  const nao = docOf(of).nao, desc = item?.n || '';
  if (item?.meu) return own(nao, '#meu') === 'tr';
  const k = ruleKey(desc), v = k ? own(nao, k) : undefined;
  return !personTransfer(desc) && (v === 'tr' || v === 'ig');
}
/** O dono troca o grupo de um lançamento do banco que já entrou. Ensina se foi o banco que o criou (grupoEnsinado). null se não serve. */
export function trocarGrupo(estado, id, g, opts = {}) {
  const x = (estado.entries || []).find((y) => y.of === id); if (!x || x.t === 'in' || !grupos(estado.cfg).includes(g)) return null;
  const y = { ...x, g }, en = grupoEnsinado(x, y), e = { ...estado, entries: estado.entries.map((z) => (z === x ? y : z)) };
  if (!en) return { estado: e, resumo: null };
  return reexaminar({ ...e, cfg: { ...e.cfg, rules: setRule(e.cfg.rules || {}, en.k, en.g) }, of: { ...docOf(e.of), nao: semChave(docOf(e.of).nao, en.k) } }, opts);
}
/** O que o banco dizia do dia e do valor que o dono acabou de mudar em um lançamento do banco: { ofd?, ofv? }. */
export const antesDoDono = (antes, depois) => (!isObj(antes) || !antes.of || antes.ofm ? {} : { ...(antes.d !== depois.d && !antes.ofd ? { ofd: antes.d } : {}), ...(Math.abs(antes.v - depois.v) >= 0.005 && antes.ofv == null ? { ofv: antes.v } : {}) });
/**
 * O dono corrige o dia de um lançamento do banco, já lançado ou ainda esperando resposta. O dia que o banco deu fica guardado
 * (`ofd` no lançamento, `bd` no item da fila), para a busca seguinte não achar que "o banco mudou". null se não dá para mudar.
 * No item da fila, a dúvida é refeita com o dia novo: possível duplicado, plano, conta e semana fechada dependem do dia, e o
 * peso na semana tem de ser o da pergunta que o painel mostra (C5-B2).
 */
export function mudarDia(estado, id, d, { today } = {}) {
  const of = docOf(estado.of), f = of.fila.find((x) => x.id === id);
  if (!isDate(d) || (isDate(today) && d > today)) return null;
  if (f) {
    if (f.m === 'mudou' || f.m === 'sumiu') return null;
    const troca = (y) => ({ ...estado, of: { ...of, fila: of.fila.map((x) => (x === f ? y : x)) } }), y = { ...f, d, bd: f.bd || f.d };
    return troca(f.fx ? y : comDuvida(y, pergunta(troca(y), id, { today })));
  }
  const x = (estado.entries || []).find((y) => y.of === id); if (!x || purchaseLocked(estado.entries, estado.fixed || [], x)) return null; // compra parcelada: o dia é o das parcelas
  return { ...estado, entries: estado.entries.map((y) => (y === x ? { ...x, ...antesDoDono(x, { d, v: x.v }), d } : y)) };
}

/* ---------- "É o que já entrou?": o plano que chegou depois do gasto ---------- */

/** Anota nos planos `ids` que a transação `tx` NÃO é deles (`nb`, no próprio plano: viaja com ele para o outro aparelho). */
const naoEh = (plan, ids, tx) => plan.map((p) => (ids.includes(p.id) && !(p.nb || []).includes(tx) ? { ...p, nb: [...(p.nb || []), tx].slice(-NB_MAX) } : p));
/** Quantas transações um plano guarda como "é outro". */
export const NB_MAX = 50;
/**
 * O plano (livre, custo do Aranda ou ida do Manga) chegou DEPOIS de um gasto do banco já lançado sozinho, sem plano ligado, na mesma
 * semana e com o valor próximo (valorDoPlano). Pode ser o mesmo dinheiro ou outro: o app pergunta "É o que já entrou?" e, até a
 * resposta, pesa só o gasto (bancoNaSemana). Devolve as perguntas da semana de `start` a `end`, uma por plano:
 *   { plan: id do plano, id: transação, entry: id do lançamento, d, v, n: dia, valor e descrição do gasto, g: grupo do gasto, dif: gasto menos plano }
 * Cada gasto explica um plano só e cada plano, um gasto só: o par de valor mais próximo, depois o de dia mais próximo. "É outro" (`nb`)
 * passa ao par seguinte, se houver. Plano que já está numa pergunta da fila não ganha a segunda.
 * A resposta é responderJaEntrou. Com o banco desligado não há pergunta.
 */
export function jaEntrouNaSemana(estado, start, end) {
  const of = docOf(estado.of), plan = estado.plan || [], dentro = (d) => isDate(d) && d >= start && d <= end;
  const planos = of.ini ? plan.filter((p) => holds(p) && dentro(p.d)) : [];
  if (!planos.length) return [];
  const usados = new Set(), dist = (v, p) => Math.round(Math.abs(v - alvoDoPlano(p)) * 100);
  for (const f of of.fila) if (f.t === 'out' && f.p && dentro(f.d) && MOTIVOS[f.m] === 'conferir') usados.add(f.p);
  // "Qual dos planejados?" não pesa porque um deles já separa o valor: esse um tem de continuar separado.
  for (const f of of.fila) if (f.t === 'out' && f.m === 'plano_qual' && dentro(f.d)) { const p = planos.filter((x) => !usados.has(x.id) && valorDoPlano(f.v, x)).sort((a, b) => dist(f.v, a) - dist(f.v, b) || (a.id < b.id ? -1 : 1))[0]; if (p) usados.add(p.id); }
  const ligados = new Set(plan.map((p) => p.entry).filter(Boolean)), pares = [];
  for (const x of estado.entries || []) {
    if (!x.of || x.ofm || x.plan || x.t === 'in' || !dentro(x.d) || ligados.has(x.id)) continue;
    for (const p of planos) if (!usados.has(p.id) && valorDoPlano(x.v, p) && !(p.nb || []).includes(x.of)) pares.push({ x, p, c: dist(x.v, p), dias: Math.abs(dayDiff(x.d, p.d)) });
  }
  pares.sort((a, b) => a.c - b.c || a.dias - b.dias || (a.x.of !== b.x.of ? (a.x.of < b.x.of ? -1 : 1) : a.p.id < b.p.id ? -1 : 1));
  const gastos = new Set(), out = [];
  for (const { x, p } of pares) {
    if (usados.has(p.id) || gastos.has(x.of)) continue;
    usados.add(p.id); gastos.add(x.of);
    out.push({ plan: p.id, id: x.of, entry: x.id, d: x.d, v: x.v, n: x.n || '', g: x.g || '', dif: r2(x.v - alvoDoPlano(p)) });
  }
  return out;
}
/** Todas as perguntas "É o que já entrou?", de qualquer semana, na ordem do dia do plano. Mesmo formato de jaEntrouNaSemana. */
export function jaEntrou(estado) {
  const plan = (estado.plan || []).filter((p) => holds(p) && isDate(p.d)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.id < b.id ? -1 : 1));
  const pos = new Map(plan.map((p, i) => [p.id, i]));
  return [...new Set(plan.map((p) => weekStart(p.d, estado.cfg?.ws ?? 1)))].flatMap((s) => jaEntrouNaSemana(estado, s, addDays(s, 6))).sort((a, b) => pos.get(a.plan) - pos.get(b.plan));
}
/**
 * A resposta a "É o que já entrou?". `q`: { plan, id } de jaEntrou. `resp`: 'mesmo' (o gasto fecha o plano, com o valor pago; o grupo do
 * gasto não muda) ou 'outro' (são dois gastos, os dois pesam, e a pergunta deste par não volta).
 * Devolve o estado novo, ou null se a pergunta já não vale (o plano fechou, o gasto saiu ou ganhou outro plano).
 */
export function responderJaEntrou(estado, q, resp) {
  const plan = estado.plan || [], p = plan.find((x) => x.id === q?.plan), x = (estado.entries || []).find((y) => y.of && y.of === q?.id);
  if (!p || !holds(p) || !x || x.ofm || x.t === 'in' || x.plan || plan.some((y) => y.entry === x.id)) return null;
  if (resp === 'outro') return { ...estado, plan: naoEh(plan, [p.id], x.of) };
  if (resp !== 'mesmo') return null;
  return { ...estado, plan: plan.map((y) => (y === p ? { ...y, entry: x.id } : y)), entries: estado.entries.map((y) => (y === x ? { ...y, plan: p.src || 'livre' } : y)) };
}
/**
 * O que a semana precisa saber do banco (é o `ctx.conferir` de weekInfo): o peso da fila (filaNaSemana) mais, em `planos`, os planos à
 * espera de "É o que já entrou?". Eles não são separados até a resposta: pesa só o gasto. Vale para hoje, semana passada e fechamento.
 */
export function bancoNaSemana(estado, start, end) {
  const f = filaNaSemana(estado.of, start, end, estado.plan || [], estado.fixed || []), ids = jaEntrouNaSemana(estado, start, end).map((q) => q.plan);
  return ids.length ? { ...f, planos: [...new Set([...(f.planos || []), ...ids])] } : f;
}

/* ---------- 6. o que a tela precisa saber ---------- */

/** A atualização mais antiga entre as conexões que informam a hora, inclusive a que venceu: até quando TODOS os bancos estão contados. null se nenhuma informa. */
export function emDiaAte(conexoes) { return (conexoes || []).map((c) => c.bancoAtualizouEm).filter(Boolean).sort()[0] || null; }

/**
 * Quanto a fila pesa na semana de `start` a `end` (decisão D6):
 *   conferir: saídas que são gasto com certeza e só esperam o grupo ou o valor (descontam do Livre);
 *   fora: saídas cuja dúvida é "isto é gasto?" (ficam fora da conta, numa linha própria);
 *   n: quantos itens da fila caem na semana. Entrada na fila não soma em lugar nenhum.
 *   planos: só quando há: ids dos planos que o app sugere para esses gastos ("É o plano?" e "Parece o plano").
 * Plano e gasto que o app sugere serem o mesmo não pesam os dois (C7-01): até o dono responder pesa só o gasto do banco,
 * inteiro, e quem faz a conta (weekInfo) deixa de separar o plano. Assim, responder "É o plano" não muda o número. Dois gastos
 * com o mesmo plano sugerido: os dois pesam, e o plano deixa de ser separado uma vez só.
 * "Qual dos planejados?" não pesa (o valor está dentro do que um deles já reserva).
 * Fixa é igual (achado B1): o valor da fixa já saiu do mês em Fixas. De "é a Luz, com outro valor?" (`fixa_valor`, que
 * guarda a fixa em `fi`) só pesa o que passa do valor da fixa (R$ 296,40 numa fixa de R$ 240,00: R$ 56,40); abaixo do
 * valor, nada. "Qual das fixas?" (`fixa_qual`) não pesa: o valor está dentro do que uma delas já tirou do mês.
 * Se a fixa não existe mais (ou o item não diz qual é), pesa o valor inteiro.
 */
export function filaNaSemana(of, start, end, plan = [], fixed = [], mes = false) {
  const doc = docOf(of);
  const planos = new Set();
  let conferir = 0, fora = 0, n = 0;
  for (const f of doc.fila) {
    if (!(f.d >= start && f.d <= end)) continue;
    n++;
    if (f.t !== 'out') continue;
    const c = Math.round(f.v * 100);
    const peso = mes && f.m === 'plano_qual' ? 'conferir' : MOTIVOS[f.m] || 'fora';
    if (peso === 'fora') fora += c;
    if (peso !== 'conferir') continue;
    if (f.p && plan.some((x) => x.id === f.p && holds(x) && x.d >= start && x.d <= end)) planos.add(f.p);
    const fx = f.m === 'fixa_valor' && f.fi ? fixed.find((x) => x?.id === f.fi && !x.off && x.kind !== 'parcela' && x.v > 0) : null; // a fixa já saiu do mês
    conferir += Math.max(0, c - (fx ? Math.round(normalIn(fx, mkey(f.d)) * 100) : 0));
  }
  return { conferir: conferir / 100, fora: fora / 100, n, ...(planos.size ? { planos: [...planos] } : {}) };
}
/**
 * O gasto do banco sem resposta no mês `ym`, em reais, para o Mês (monthPace). É a regra da semana, menos num ponto: o Mês não
 * separa dinheiro de plano, então "qual dos planos?" também pesa inteiro aqui (na semana, um dos planos já o separa).
 */
export const filaNoMes = (of, ym, fixed = []) => filaNaSemana(of, `${ym}-01`, `${ym}-31`, [], fixed, true).conferir;

const CAMPOS_BANCO = ['of', 'ofa', 'ofp', 'ofm', 'ofx', 'ofc', 'ofd', 'ofv', 'ofg'];
/** Os campos que ligam um lançamento ao banco (id da transação, quando entrou e as marcas), para a edição não os perder (achado A2). */
export function camposDoBanco(e) {
  const out = {};
  if (isObj(e) && ehUuid(e.of)) for (const k of CAMPOS_BANCO) if (e[k] != null && e[k] !== false) out[k] = e[k];
  return out;
}
/**
 * O dono trocou o grupo de um lançamento que o BANCO criou (não o que ele mesmo lançou e foi ligado): é uma resposta, e
 * ensina. Devolve { k, g } (chave da descrição e grupo novo) ou null. Não ensina: entrada, pagamento a pessoa, descrição
 * que o dono reescreveu (a chave seria a do texto dele, não a do banco) e grupo que não mudou.
 */
export function grupoEnsinado(antes, depois) {
  if (!isObj(antes) || !isObj(depois) || !antes.of || antes.ofm || antes.t === 'in' || depois.t === 'in') return null;
  if (!depois.g || depois.g === antes.g || (antes.n || '') !== (depois.n || '') || personTransfer(antes.n || '')) return null;
  const k = ruleKey(antes.n || '');
  return k && !reservedKey(k) ? { k, g: depois.g } : null;
}
/**
 * O dono apagou à mão um lançamento que veio do banco: a transação fica anotada como "não conta" para não voltar na
 * busca seguinte (o banco reenvia o que já mandou; suspeita 1 do QA). É o que o Desfazer já fazia por outro caminho.
 * Fica só id, data e valor: a descrição (que pode ter o nome de quem recebeu) não serve para mais nada (OF-S06).
 * `desfaz: true` tira a anotação (o Desfazer do aviso "Lançamento apagado"). Devolve o documento `of` novo, ou o mesmo.
 */
export function apagadoPeloDono(of, e, { agora = 0, desfaz = false } = {}) {
  if (!isObj(e) || !ehUuid(e.of) || !isObj(of)) return of;
  const d = docOf(of), visto = { ...d.visto };
  if (desfaz) { if (visto[e.of]?.k !== 'ap') return of; delete visto[e.of]; } else visto[e.of] = { d: e.d, v: e.v, k: 'ap', a: agora };
  return { ...d, visto, fila: d.fila.filter((f) => f.id !== e.of || desfaz) };
}

/** O que o banco já disse de uma linha do arquivo: por que ela vem desmarcada (texto nosso, sem nada vindo de fora). */
export const JA_NO_BANCO = {
  tr: 'o banco já trouxe: transferência entre contas suas, não é gasto', fa: 'o banco já trouxe: pagamento de fatura, não é gasto', ig: 'o banco já trouxe e você disse que não conta',
  ec: 'o banco já trouxe: compra estornada', fx: 'o banco já trouxe e marcou uma conta como paga', rd: 'o banco já trouxe: rendimento', es: 'o banco já trouxe: estorno', sal: 'o banco já trouxe: renda do mês',
  fila: 'o banco já trouxe e espera você: responda em Do banco',
};
const SO_ENTRADA = ['rd', 'es', 'sal'], SO_SAIDA = ['ec', 'fx'];
/**
 * Conferência do arquivo (CSV/OFX) com o banco ligado (achado B2): a linha do arquivo que o banco já trouxe e NÃO virou
 * lançamento vem desmarcada, com o motivo em `banco` (chave de JA_NO_BANCO). São dois casos: o que o banco anotou sem
 * virar lançamento (`of.visto`: transferência sua, fatura, estorno, fixa paga...) e o que espera na fila. O que virou
 * lançamento o extrato já reconhece sozinho ("já lançado"). Casa por valor igual no centavo e até 3 dias de diferença (a
 * janela do extrato); cada registro do banco casa com uma linha só. Linha inválida, já lançada ou ligada a uma fixa não
 * é tocada. A pessoa pode marcar de volta: se lançar o que está na fila, a pergunta da fila vira "é o mesmo?" (casarFila).
 * rows: resultado de prepare (extrato.js). Não altera o que recebe; devolve outra lista.
 */
export function marcarDoBanco(rows, of) {
  const d = docOf(of), usados = new Set();
  const perto = (a, b) => isDate(a) && isDate(b) && Math.abs(dayDiff(a, b)) <= 3;
  const vistos = Object.entries(d.visto).filter(([, v]) => isObj(v) && VISTOS.includes(v.k));
  return (rows || []).map((r) => {
    if (!r || r.invalida || r.dup || r.fix || !isDate(r.d) || !(r.v > 0)) return r;
    const c = Math.round(r.v * 100);
    const v = vistos.find(([id, x]) => !usados.has(id) && Math.round(x.v * 100) === c && perto(x.d, r.d) && !(r.dir === 'out' ? SO_ENTRADA : SO_SAIDA).includes(x.k) && !(r.dir === 'out' && x.e));
    if (v) { usados.add(v[0]); return { ...r, on: false, banco: v[1].k }; }
    const f = d.fila.find((x) => !usados.has(x.id) && x.t === r.dir && Math.round(x.v * 100) === c && perto(x.d, r.d));
    if (f) { usados.add(f.id); return { ...r, on: false, banco: 'fila' }; }
    return r;
  });
}

/**
 * O que veio do banco e já está resolvido, com data de `dia` (AAAA-MM-DD) em diante, do mais novo para o mais antigo pelo dia que o
 * BANCO deu (corrigir o dia não tira a linha do lugar): [{ id, d, v, n, tipo: 'entra' | 'casa' | 'fixa' | 'renda' | 'nao' |
 * 'estorno' | 'cancelada' (a compra que um estorno desfez), dir: 'in' (crédito) | 'out', pend, g?, r?, mexeu (o dono já corrigiu o dia) }].
 */
export function entrouDesde(estado, dia = '') {
  const out = [], bom = (d) => !dia || d >= dia;
  for (const x of estado.entries || []) if (x.of && bom(x.ofd || x.d)) out.push({ id: x.of, d: x.d, o: x.ofd || x.d, v: x.v, n: x.n || '', tipo: x.ofm ? 'casa' : 'entra', dir: x.t === 'in' ? 'in' : 'out', g: x.g || '', pend: !!x.ofp, mexeu: !!x.ofd });
  for (const [id, v] of Object.entries(docOf(estado.of).visto)) if (isObj(v) && v.k !== 'ap' && bom(v.d)) out.push({ id, d: v.d, o: v.d, v: v.v, n: v.n || '', tipo: v.k === 'fx' ? 'fixa' : v.k === 'sal' ? 'renda' : v.k === 'es' ? 'estorno' : v.k === 'ec' ? 'cancelada' : 'nao', dir: sentido(v), r: v.r || '', pend: false, mexeu: false });
  return out.sort((a, b) => (a.o !== b.o ? (a.o < b.o ? 1 : -1) : a.id < b.id ? -1 : 1));
}

/** Placar do mês: quantos o Real lançou sozinho e quantos perguntou. */
export const placar = (of, ym) => { const p = own(docOf(of).plc, ym); return Array.isArray(p) ? { sozinho: p[0] || 0, perguntou: p[1] || 0 } : { sozinho: 0, perguntou: 0 }; };

/** Como os "resolvidos sozinho" do mês se dividem: { lanc: viraram lançamento, anotados: só anotados }, ou null se o mês foi contado antes de a divisão existir. */
export const placarPartes = (of, ym) => { const p = own(docOf(of).plc, ym); return Array.isArray(p) && p.length === 3 ? { lanc: Math.min(p[2], p[0]), anotados: Math.max(0, p[0] - p[2]) } : null; };

/** Limpa do documento `of` o que já não serve: anotação de "não é gasto" com mais de 400 dias e a descrição do que o dono apagou à mão (gravada por versão anterior). Não altera o que recebe. */
export function arrumar(of, today) {
  const d = docOf(of), visto = {};
  for (const [id, v] of Object.entries(d.visto)) if (isObj(v) && isDate(v.d) && dayDiff(v.d, today) <= 400) visto[id] = v.k === 'ap' && 'n' in v ? (({ n, ...resto }) => resto)(v) : v;
  return { ...d, visto };
}
