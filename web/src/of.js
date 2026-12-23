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
import { r2, mkey, isDate, addDays, addMonths, dayDiff, weekStart, daysInMonth, dateRange, MAX_MONEY, DEFAULT_GROUPS, dueDate, installmentNo, installmentValue, fixedIn, paidValue, pagaComGasto, payFixed, unpayFixed, setFixed, setIncome, alive, normalIn, holds, paidHint, seguraPaga, semNomeVelho, antesDaTroca, valiaNa, reservedKey, isTomb, purchaseLocked, idDoBanco } from './logic.js';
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
export const linhaDe = (f) => ({ of: f.id, d: f.d, v: f.v, dir: f.t, desc: f.n || '', st: f.st || 'ok', op: f.op || '', parc: f.pn ? { n: f.pn, de: f.pd } : null, meu: !!f.meu, amb: !!f.amb, ref: f.ref || '', tipo: f.tp || 'conta', ...(f.nd ? { nd: 1 } : {}), ...(f.nb ? { nb: f.nb } : {}), ...(f.bd ? { bd: f.bd } : {}), ...(f.fc ? { fc: f.fc } : {}) });
/** Linha -> item da fila. `m`: motivo da dúvida. */
const itemDe = (row, m, extra = {}) => ({ id: row.of, d: row.d, v: row.v, t: row.dir, n: row.desc, m, ref: row.ref, tp: row.tipo, st: row.st, ...(row.op ? { op: row.op } : {}), ...(row.parc ? { pn: row.parc.n, pd: row.parc.de } : {}), ...(row.meu ? { meu: 1 } : {}), ...(row.amb ? { amb: 1 } : {}), ...(row.nd ? { nd: 1 } : {}), ...(row.nb ? { nb: row.nb } : {}), ...(row.bd ? { bd: row.bd } : {}), ...(row.fc ? { fc: row.fc } : {}), ...extra });

/* ---------- 3. entra sozinho ou vai para a fila ---------- */

/** Motivos de fila. `conta`: como o item pesa no Livre enquanto espera (decisão D6): 'conferir', 'fora' ou 'nada'. */
export const MOTIVOS = {
  grupo: 'conferir', pessoa: 'conferir', fixa_valor: 'conferir', fixa_qual: 'nada', parcela: 'conferir', parcelar: 'conferir', plano_valor: 'conferir', desfeito: 'conferir',
  dup: 'fora', meu: 'fora', fatura: 'fora', sinal: 'fora', plano_qual: 'conferir', fixa_fechada: 'nada', estorno: 'nada', entrada: 'nada', renda_valor: 'nada', fechada: 'nada', mudou: 'nada', sumiu: 'nada',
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
const cents = (v) => Math.round(v * 100);
const valorDoPlano = (v, p) => Math.abs(cents(v) - cents(alvoDoPlano(p))) <= cents(r2(Math.max(alvoDoPlano(p) * FIX_TOL.pct, FIX_TOL.abs))); // em centavos inteiros: no limite exato a vírgula do computador errava (BIA-7)
/** O valor `v` é o da conta que tira `da` do mês? A mesma tolerância: 5%, no mínimo R$ 2, do valor da conta. */
const valorDaConta = (v, da) => cents(r2(Math.abs(v - da))) <= cents(r2(Math.max(da * FIX_TOL.pct, FIX_TOL.abs)));
/** A conta está paga em `ym` e segue tirando o dinheiro do mês, em uso, pausada, encerrada ou apagada? */
const segueNoMes = (f, ym) => !!f.paid?.[ym] && fixedIn(f, ym) > 0;
/** O nome pelo qual o banco pode reconhecer a conta. A apagada guarda o dela em `nm` só enquanto o banco pode trazer o pagamento (RAFA-9; ver removeFixed, em logic.js). */
const nomeDa = (f) => (f.x ? f.nm : f.name) || '';
/** Dias entre o gasto do banco com o NOME da conta e ela: do vencimento ou, se já está paga, do dia em que o dono a marcou, o que for menor (quem paga atrasado marca no dia; RAFA-8). Sem o nome, só o vencimento vale. */
const longeDaConta = (f, ym, d) => Math.min(Math.abs(dayDiff(dueDate(f, ym), d)), isDate(f.paid?.[ym]) && segueNoMes(f, ym) ? Math.abs(dayDiff(f.paid[ym], d)) : Infinity);
/** Até quantos dias depois do vencimento a conta ainda aberta pode ser um pagamento atrasado (RAFA-11). */
export const ATRASO_DIAS = 20;
/**
 * Quanto o nome da conta bate com a descrição do banco: quantas palavras têm em comum. "SEGURO CARRO" é mais "Seguro carro" (2) do que "Seguro casa" (1): RAFA-12. O nome que o dono
 * ensinou (`alias`: o id da conta) decide quando o valor também é o dela (`cabe`); com outro valor vale como uma palavra, porque a mesma descrição pode servir a duas contas.
 */
const nomeBate = (f, ws, alias, cabe) => { const n = [...palavras(nomeDa(f))].filter((w) => ws.has(w)).length; return alias !== f.id ? n : cabe ? 99 : Math.max(1, n); };
/** O valor `v` é o da conta no mês `ym`: o que ela tira ou o normal dela? */
const cabeNa = (f, ym, v) => [fixedIn(f, ym), f.kind === 'parcela' ? 0 : normalIn(f, ym)].some((x) => x > 0 && valorDaConta(v, x));
/**
 * "ACADEMIA" é o nome inteiro da conta "Academia" e só um pedaço de "Academia natação". Havendo uma conta com o nome inteiro na descrição, a que só tem um pedaço dele fica fora se o valor
 * é longe do dela (menos da metade ou mais do dobro) ou se a do nome inteiro ainda espera pagamento (`livre`): 30,90 e 124,90 não são a natação de 85 (RAFA-12). O apelido ensinado não passa por aqui.
 */
const nomeInteiro = (f, ws) => { const p = [...palavras(nomeDa(f))]; return p.length > 0 && p.every((w) => ws.has(w)); };
const soPedaco = (f, ym, v, ws, fixed, livre) => { const n = normalIn(f, ym) || fixedIn(f, ym), longe = v < n / 2 || v > n * 2; return n > 0 && !cabeNa(f, ym, v) && !nomeInteiro(f, ws) && fixed.some((x) => x?.kind !== 'parcela' && x !== f && nomeInteiro(x, ws) && (longe || livre(x))); };
/** Outra conta com a mesma palavra ("Curso violão" e "Curso inglês" para "CURSO EXEMPLO") tem o valor mais perto deste? Então o nome ensinado não decide sozinho: a mesma descrição serve às duas. */
const rival = (f, ym, v, ws, fixed) => { const n = nomeBate(f, ws), perto = (x) => Math.min(...[fixedIn(x, ym), normalIn(x, ym)].filter((y) => y > 0).map((y) => Math.abs(cents(v) - cents(y)))); return n > 0 && fixed.some((x) => x?.id && x !== f && x.kind !== 'parcela' && nomeBate(x, ws) >= n && perto(x) < perto(f)); };
/** A conta ainda aberta em `ym` venceu há mais de 5 dias, e no máximo ATRASO_DIAS? */
const atrasada = (f, ym, d) => { const n = dayDiff(dueDate(f, ym), d); return !f.paid?.[ym] && n > FIX_TOL.days && n <= ATRASO_DIAS; };
/**
 * O gasto do banco de valor `v` no dia `d` pode ser a conta `f` do mês `ym` SEM ter o nome dela ("ENEL" para "Luz"; RAFA-8, RAFA-11)? A conta já paga à mão ou ainda aberta.
 * Perto do vencimento (5 dias), valor até 5% ou R$ 2. Paga com atraso (perto do dia em que o dono a marcou, ou ainda aberta depois de vencida), só com o valor igual, no centavo.
 * Parcela ainda aberta também só com o valor igual: o valor dela é o da compra.
 */
function pareceSemNome(f, ym, v, d) {
  const da = fixedIn(f, ym); if (!(da > 0) || (f.x && !f.paid?.[ym])) return false;
  const igual = Math.abs(cents(v) - cents(da)) <= (f.kind === 'parcela' ? 5 : 0);
  if (Math.abs(dayDiff(dueDate(f, ym), d)) > FIX_TOL.days) return igual && (longeDaConta(f, ym, d) <= FIX_TOL.days || atrasada(f, ym, d));
  return f.kind === 'parcela' && !f.paid?.[ym] ? igual : cabeNa(f, ym, v);
}
/**
 * A mais de 5 dias do vencimento, o que o dono lançou com o nome da conta ainda pode ser ela (SB-2): a do mesmo mês ainda aberta, vencida ou adiantada; a do mês anterior,
 * até ATRASO_DIAS; ou a que ele marcou como paga perto do dia do lançamento.
 */
const foraDoDia = (f, ym, d) => (f.paid?.[ym] ? longeDaConta(f, ym, d) <= FIX_TOL.days : ym === mkey(d) || (ym < mkey(d) && atrasada(f, ym, d)));
const MES = /^(jan(eiro)?|fev(ereiro)?|mar(co)?|abr(il)?|mai(o)?|jun(ho)?|jul(ho)?|ago(sto)?|set(embro)?|out(ubro)?|nov(embro)?|dez(embro)?|mes)$/;
/** O texto só tem palavras do nome da conta ("Conta de luz", "Plano celular de fevereiro", "Plano")? "Academia garrafa" tem uma a mais: é outra coisa. */
const soNome = (f, ws) => { const p = palavras(nomeDa(f)); return [...ws].every((w) => p.has(w) || MES.test(w)); };
/** De cada conta, só o mês mais perto do gasto (`longe`): uma conta que vence no dia 1 e foi paga com atraso serve para dois meses. */
const umMesSo = (cands) => cands.filter((c) => !cands.some((x) => x.id === c.id && x !== c && (x.longe < c.longe || (x.longe === c.longe && x.ym < c.ym))));
/** O que o banco trouxe e o que o dono lançou à mão se parecem? A mesma tolerância da conta: 5%, no mínimo R$ 2, do valor do banco, e até 5 dias (DECISAO-2). Só pergunta: sozinho, o app só junta valor igual (D3). */
const parecido = (b, e) => Math.abs(cents(b.v) - cents(e.v)) <= cents(r2(Math.max(b.v * FIX_TOL.pct, FIX_TOL.abs))) && Math.abs(dayDiff(b.d, e.d)) <= FIX_TOL.days;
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
export const chegouEm = (cfg, ym, d, today) => (isDate(today) && !semSemanaAberta(cfg, ym, today) ? today : d);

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
  let deNome; // conta|mês que alguma linha daqui paga pelo nome (ver marcadas)
  const fila = (linha, m, sug = {}) => ({ linha, destino: 'fila', m, sug });
  // Contas que o banco já pagou, e o lançamento à mão que o dono disse que é uma conta (`cta`). O que já é um pagamento do banco não é outro.
  const quitadas = new Set(Object.values(of.visto).filter((v) => v?.k === 'fx').map((v) => v.r)); for (const e of entries) if (e.cta && e.of) quitadas.add(e.cta);
  const ehOutra = (r, c) => quitadas.has(c) || entries.some((e) => e.cta === c && !e.of && (r.nb || []).includes(e.id));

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
    if (d.destino === 'entra' || d.destino === 'plano') novos.push({ id: idDoBanco(r.of), of: r.of, d: r.d, v: r.v, t: r.dir, ofc: r.ref });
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
    if (!r.nd || r.nb) { // `nb`: os lançamentos que o dono já disse que não são este; um feito depois ainda pode ser
      const cands = entries.filter((e) => !e.of && !(e.cta && quitadas.has(e.cta)) && !(r.nb || []).includes(e.id) && !usados.has(e.id) && (e.t === 'in') === (r.dir === 'in') && Math.abs(e.v - r.v) < 0.005 && Math.abs(dayDiff(e.d, r.d)) <= 3);
      if (cands.length === 1 && (cands[0].d === r.d || (ensinado(r.desc, cfg) && ensinado(r.desc, cfg) === cands[0].g))) { usados.add(cands[0].id); return { linha: r, destino: 'casa', entry: cands[0].id }; }
      // `pm`: os dois pareciam a mesma conta, que o dono apagou ou mudou depois. O valor pode ser outro, e o app nunca junta sozinho (BIA-R1).
      const pares = entries.filter((e) => !e.of && e.pm?.includes(r.of) && !(r.nb || []).includes(e.id) && !cands.includes(e));
      if (cands.length || pares.length) return fila(r, 'dup', { entries: [...cands, ...pares].map((e) => e.id) });
    }
    const d = r.dir === 'in' ? entrada(r) : saida(r);
    // Não é conta, renda nem fatura, e há um lançamento à mão de valor próximo: pode ser o mesmo, e conta uma vez até a resposta (DECISAO-2). O mais próximo vem primeiro.
    if ((r.nd && !r.nb) || !(['entra', 'plano'].includes(d.destino) || (d.destino === 'fila' && (d.m === 'entrada' ? !d.sug.inc : d.sug.abertas || (MOTIVOS[d.m] === 'conferir' && d.m !== 'fixa_valor'))))) return d; // conta ainda aberta e de outro nome: o lançamento dele responde antes (RAFA-11)
    const longe = (e) => Math.abs(cents(e.v) - cents(r.v)), quase = entries.filter((e) => !e.of && !(e.cta && (quitadas.has(e.cta) || contaLigada(e.cta, fixed))) && !e.inst && !e.buy && !(r.nb || []).includes(e.id) && !usados.has(e.id) && (e.t === 'in') === (r.dir === 'in') && isDate(e.d) && (parecido(r, e) || daContaQueSaiu(e, r.desc, r.d, fixed))).sort((a, b) => longe(a) - longe(b));
    if (!quase.length) return d;
    if (d.destino === 'plano') usadosPlano.delete(d.plan);
    return fila(r, 'dup', { entries: quase.map((e) => e.id) });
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
      const dela = semNome(r); if (dela.length) return porValor(r, dela);
      // `outras`: contas de valor parecido. "Parcela 3 de 10" não é uma conta do mês, e o app não pergunta por elas depois.
      const outras = semNome({ ...r, parc: null }).map((c) => c.id), nc = outras.length ? { outras } : {};
      if (g && !pessoa) return fechada(cfg, r.d) ? fila(r, 'fechada', { g, ...nc }) : { linha: r, destino: 'entra', g, ...nc };
      return fila(r, r.parc.n === 1 ? 'parcelar' : 'parcela', { g: classify(r.desc, cfg.rules), ...nc });
    }
    // Conta fixa (decisões D4 e D5): nome ou apelido, valor dentro de 5% ou R$ 2, até 5 dias do vencimento.
    const alias = cfg.fixAlias || {};
    const semHit = pessoa && !own(alias, aliasKey(r.desc)), pagas = new Set([...usadosFix, ...quitadas, ...entries.filter((e) => e.cta && ehOutra(r, e.cta)).map((e) => e.cta)]), hit = semHit ? null : matchFixed(r, fixed, pagas, { alias });
    const nomes = porNome(r, alias), refs = (l) => ({ fixas: l.map((c) => ({ id: c.id, ym: c.ym })) }), pontos = (id, cabe = true) => { const f = fixed.find((x) => x.id === id), w = new Set(words(r.desc)); return nomeBate(f, w, own(alias, aliasKey(r.desc)), cabe && !rival(f, mkey(r.d), r.v, w, fixed)); };
    if (hit) {
      const outra = matchFixed(r, fixed, new Set([...pagas, ...[addMonths(hit.ym, -1), hit.ym, addMonths(hit.ym, 1)].map((m) => `${hit.id}|${m}`)]), { alias });
      const n = pontos(hit.id), livres = nomes.filter((c) => !c.quitada);
      // Duas contas de valor que serve: só escolhe sozinho a que tem o nome mais parecido. Uma já marcada à mão também pode ser ela (RAFA-12).
      const de = (h) => Math.abs(cents(r.v) - cents(h.v)), m = outra && pontos(outra.id); if (outra && outra.id !== hit.id && (outra.paid === hit.paid || m >= n)) return fila(r, 'fixa_qual', refs(m > n || (m === n && de(outra) < de(hit)) ? [outra, hit] : [hit, outra]));
      // Duas contas com uma palavra igual: o valor é o de uma, e o nome é mais o da outra ("SEGURO CARRO" com o valor do Seguro casa). Pergunta qual (RAFA-12).
      // Ou o nome serve igual para uma conta atrasada, com o valor dela.
      const mais = nomes.filter((c) => c.id !== hit.id && (c.n > n || (c.n === n && c.igual && !c.quitada))); if (mais.length) return fila(r, 'fixa_qual', refs([...mais.filter((c) => !c.quitada), hit]));
      // A mesma conta, paga com atraso perto da virada: o dono marcou o mês passado há poucos dias, e o vencimento deste também está perto.
      const antes = !hit.paid && livres.find((c) => c.id === hit.id && c.ym < hit.ym && c.longe <= Math.abs(dayDiff(hit.due, r.d))); if (antes) return fila(r, 'fixa_qual', refs([antes, hit]));
      usadosFix.add(`${hit.id}|${hit.ym}`);
      const f = fixed.find((x) => x.id === hit.id);
      // Valor diferente do normal num mês que já não tem semana aberta: a diferença só caberia em semana que já passou.
      const normal = f?.kind === 'parcela' ? hit.v : normalIn(f, hit.ym) || hit.v, difFixa = f?.kind === 'parcela' ? 0 : r2(r.v - normal);
      if (difFixa && semSemanaAberta(cfg, hit.ym, today)) return fila(r, 'fixa_fechada', { id: hit.id, ym: hit.ym, dif: difFixa });
      return { linha: r, destino: 'fixa', fix: { id: hit.id, ym: hit.ym, name: hit.name, v: normal, paid: hit.paid, kind: f?.kind }, dif: difFixa };
    }
    // Um pagamento do banco já marcou esta conta neste mês (está em `visto`) e chegou outro pagamento com o nome dela: pode ser outra coisa ou pago em dobro. Marcar de novo
    // trocaria o valor pago e esconderia um dos dois: pergunta, pesando como gasto. Se o nome serve também para outra conta, ainda sem pagamento do banco, pergunta por ela (RAFA-12).
    const ja = semHit ? null : matchFixed(r, fixed, usadosFix, { alias }), doNome = nomes.filter((c) => !c.quitada && (!ja || c.n >= pontos(ja.id, false)));
    if (ja && !doNome.length) return fila(r, pessoa ? 'pessoa' : 'grupo', { g: classify(r.desc, cfg.rules) });
    if (doNome.length) { // o nome é o de uma conta. Se serve igualmente para duas, pergunta qual, a de valor mais próximo primeiro: até a resposta o gasto pesa uma vez só (RAFA-12)
      const [c] = doNome, iguais = doNome.filter((x) => x.n === c.n); if (iguais.length > 1 || c.igual) return fila(r, 'fixa_qual', refs(iguais));
      return fila(r, 'fixa_valor', { id: c.id, ym: c.ym, name: c.name, dif: c.dif });
    }
    // O nome é o de uma conta que o banco já pagou: não é outra que ainda está aberta; pode ser a que o dono já marcou (RAFA-8).
    const dela = semNome(r).filter((c) => !nomes.length || segueNoMes(fixed.find((f) => f.id === c.id), c.ym)); if (dela.length) return porValor(r, dela);
    // Os planos abertos da semana que o dono não disse que são outro, e os de valor próximo, de qualquer grupo.
    const sem = weekStart(r.d, ws), livres = plan.filter((p) => holds(p) && !usadosPlano.has(p.id) && !(p.nb || []).includes(r.of) && isDate(p.d) && weekStart(p.d, ws) === sem), pl = livres.filter((p) => valorDoPlano(r.v, p));
    // Planejado da semana e ida ao mercado: mesmo grupo ENSINADO, mesma semana, valor dentro da tolerância. Se um plano de outro grupo, ou sem grupo,
    // combina melhor com o valor, o app não escolhe: pergunta (BIA-4; ligar ao plano errado deixa a diferença entre os dois na semana).
    if (g) {
      const cands = livres.filter((p) => (p.g || (p.src === 'manga' ? 'mercado' : '')) === g), alvo = alvoDoPlano, longe = (p) => Math.abs(cents(r.v) - cents(alvo(p))), todos = () => [...new Set([...cands, ...pl])].map((p) => p.id);
      if (cands.length === 1 && pl.includes(cands[0])) {
        if (fechada(cfg, r.d)) return fila(r, 'fechada', { g });
        if (pl.some((p) => longe(p) < longe(cands[0]))) return fila(r, 'plano_qual', { planos: todos(), g });
        usadosPlano.add(cands[0].id); return { linha: r, destino: 'plano', plan: cands[0].id, g };
      }
      if (cands.length > 1 && cands.some((p) => pl.includes(p))) return fila(r, 'plano_qual', { planos: todos(), g });
      if (cands.length === 1 && r.v >= alvo(cands[0]) / 2) return pl.length ? fila(r, 'plano_qual', { planos: todos(), g }) : fila(r, 'plano_valor', { plan: cands[0].id, g, dif: r2(r.v - alvo(cands[0])) });
    }
    // Pagamento a pessoa nunca entra sozinho nem ensina regra: a chave guardaria o nome de alguém. Se parece um plano, a pergunta diz qual (BIA-3).
    if (pessoa) return pl.length > 1 ? fila(r, 'plano_qual', { planos: pl.map((p) => p.id) }) : fila(r, 'pessoa', pl.length ? { plan: pl[0].id } : {});
    if (g) {
      if (fechada(cfg, r.d)) return fila(r, 'fechada', { g });
      // Grupo ensinado, mas há plano da semana com este valor em OUTRO grupo ou sem grupo (o custo digitado no Aranda nasce sem): entrar
      // sozinho contaria o gasto e o plano, sem ninguém perguntar (F6-B1 e F6-B2). Pergunta, com o peso de sempre.
      if (pl.length > 1) return fila(r, 'plano_qual', { planos: pl.map((p) => p.id), g });
      return pl.length ? fila(r, 'plano_valor', { plan: pl[0].id, g, dif: r2(r.v - alvoDoPlano(pl[0])) }) : { linha: r, destino: 'entra', g };
    }
    // Sem grupo ensinado e mais de um plano com este valor: "de qual plano é?" (BIA-4).
    if (pl.length > 1) return fila(r, 'plano_qual', { planos: pl.map((p) => p.id) });
    // Sem grupo ensinado: fila, com o palpite por palavra já no botão (D2) e, se houver um só planejado da semana com
    // esse valor, a sugestão de fechá-lo.
    return fila(r, 'grupo', { g: classify(r.desc, cfg.rules), ...(pl.length === 1 ? { plan: pl[0].id } : {}) });
  }

  /**
   * As contas do mês que esta linha pode ter pago mesmo com outro nome ("ENEL" para "Luz", pix a uma pessoa), já pagas à mão ou ainda abertas (RAFA-8, RAFA-11): ver
   * pareceSemNome. O app pergunta, sem marcar sozinho, também quando o grupo da descrição já foi ensinado. A que o banco já pagou não entra, nem a que outra linha desta
   * mesma leitura paga pelo nome, nem a que o dono disse que não é. A de valor mais próximo primeiro.
   */
  function temNome() { return deNome ||= new Set(rows.map((r) => (conhecidos.has(r.of) || personTransfer(r.desc) ? null : matchFixed(r, fixed, undefined, { alias: cfg.fixAlias || {} }))).filter(Boolean).map((h) => `${h.id}|${h.ym}`)); }
  function semNome(r) {
    const out = [];
    for (const f of fixed) if (f?.id && !(r.nb || []).includes(f.id) && (!r.parc || (f.kind === 'parcela' && f.n === r.parc.de))) for (const ym of [mkey(r.d), addMonths(mkey(r.d), -1), addMonths(mkey(r.d), 1)]) {
      const c = `${f.id}|${ym}`; if (!pareceSemNome(f, ym, r.v, r.d) || (r.parc && installmentNo(f, ym) !== r.parc.n) || ehOutra(r, c) || usadosFix.has(c) || temNome().has(c)) continue;
      out.push({ id: f.id, ym, longe: longeDaConta(f, ym, r.d), dv: Math.abs(cents(r.v) - cents(fixedIn(f, ym))) });
    }
    return umMesSo(out).sort((a, b) => a.dv - b.dv || a.longe - b.longe).map(({ id, ym }) => ({ id, ym }));
  }
  /** A pergunta das contas de outro nome. `abertas`: nenhuma delas está paga (ver o fim de decidirUma). */
  function porValor(r, dela) { return fila(r, 'fixa_qual', { fixas: dela, ...(dela.some((c) => fixed.find((f) => f.id === c.id).paid?.[c.ym]) ? {} : { abertas: true }) }); }
  /**
   * As contas com o nome (ou o apelido) desta linha e perto do vencimento, com qualquer valor (D5), da que tem mais palavras em comum para a que tem menos e, no empate, da
   * de valor mais próximo. Paga só pelo que o dono lançou (`cta`) ou marcou à mão (sem valor pago), também: o banco pode trazer outro valor (KK1-A, RAFA-5). Pausada, encerrada ou
   * apagada, só no mês em que já estava paga e segue pesando (RAFA-5b, RAFA-9). Ainda aberta e vencida há mais de 5 dias, só com o valor dela (RAFA-11).
   * { id, ym, name, dif, n (quanto o nome bate), longe (dias), igual: já paga, ou atrasada, e o valor é o dela, quitada: o banco já a pagou }.
   */
  function porNome(r, alias) {
    const ws2 = new Set(words(r.desc)), aliasId = own(alias, aliasKey(r.desc)), out = [];
    for (const f of fixed) {
      if (!f?.id || f.kind === 'parcela' || (r.nb || []).includes(f.id) || !nomeBate(f, ws2, aliasId)) continue;
      for (const ym of [mkey(r.d), addMonths(mkey(r.d), -1), addMonths(mkey(r.d), 1)]) {
        const c = `${f.id}|${ym}`, segue = segueNoMes(f, ym), da = fixedIn(f, ym), longe = longeDaConta(f, ym, r.d), tarde = longe > FIX_TOL.days; if (usadosFix.has(c) || !(f.v > 0) || (aliasId !== f.id && soPedaco(f, ym, r.v, ws2, fixed, (x) => fixedIn(x, ym) > 0 && longeDaConta(x, ym, r.d) <= FIX_TOL.days && !usadosFix.has(`${x.id}|${ym}`) && !pagaComGasto(x, ym)))) continue;
        if (tarde && !(atrasada(f, ym, r.d) && da > 0 && valorDaConta(r.v, da))) continue;
        if (!segue && (f.off || f.paid?.[ym] || (f.first && ym < f.first) || (f.end && ym > f.end))) continue;
        const quitada = segue && ((pagaComGasto(f, ym) && !entries.some((e) => !e.of && e.cta === c)) || ehOutra(r, c));
        out.push({ id: f.id, ym, name: f.name, n: nomeBate(f, ws2, aliasId, cabeNa(f, ym, r.v) && !rival(f, ym, r.v, ws2, fixed)), longe, dif: r2(r.v - normalIn(f, ym)), igual: (segue || tarde) && valorDaConta(r.v, da), quitada, dv: Math.min(...[da, normalIn(f, ym)].filter((v) => v > 0).map((v) => Math.abs(cents(r.v) - cents(v)))) });
      }
    }
    const q = out.filter((c) => c.quitada); return [...umMesSo(out.filter((c) => !c.quitada)), ...q].sort((a, b) => b.n - a.n || a.dv - b.dv || a.longe - b.longe);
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
const novoLanc = (r, g, agora, of, extra = {}) => ({ id: idDoBanco(r.of), d: r.d, v: r.v, g: r.dir === 'in' ? '' : g, n: maskDocs(r.desc || '').slice(0, 80), t: r.dir === 'in' ? 'in' : 'out', of: r.of, ofa: agora, ...daConta(r), ...geracao(of), ...(r.st === 'pend' ? { ofp: 1 } : {}), ...(r.bd ? { ofd: r.bd } : {}), ...(r.nb ? { nb: r.nb } : {}), ...extra });
/** O lançamento do dono, agora ligado à transação `r`. Se os valores são diferentes (DECISAO-2, ou `pm`), vale o que o banco cobrou. O que ele já disse que a transação não é vale para o lançamento também. */
const confirma = ({ pm, ...x }, r, agora, of) => { const nb = junta(x.nb, r.nb); return { ...x, v: r.v, ...(nb ? { nb } : {}), of: r.of, ofa: agora, ofm: 1, ...daConta(r), ...geracao(of), ...(r.st === 'pend' ? { ofp: 1 } : {}) }; };
/** O pagamento do banco que não é o lançamento à mão X (`nb`) quitou a conta: X também não é essa conta. */
const naoSaoConta = (entries, nb, conta) => (nb?.length ? entries.map((x) => (!x.of && !x.cta && nb.includes(x.id) ? { ...x, nb: junta(x.nb, [conta]) } : x)) : entries);
const visto = (r, k, agora, extra = {}) => ({ d: r.d, v: r.v, k, n: maskDocs(r.desc || '').slice(0, 80), a: agora, ...(r.tipo === 'cartao' ? { c: 1 } : {}), ...(r.dir === 'in' ? { e: 1 } : {}), ...extra });
/** O sentido de uma anotação de `visto`. `e` = entrada; anotação de antes desse campo: o tipo diz, e transferência sem ele conta como saída. */
const sentido = (v) => (v.e || ['sal', 'es', 'rd'].includes(v.k) || (v.k === 'fa' && v.c) ? 'in' : 'out');
const semId = (lista, id) => lista.filter((x) => x.id !== id);
/** O plano (`p`) ou a conta (`fi`) de que o peso de uma dúvida depende, para guardar no item da fila. `p`: o plano que o app sugere. */
const ligado = ({ m, sug }) => (['plano_valor', 'grupo', 'pessoa'].includes(m) && sug?.plan ? { p: sug.plan } : m === 'fixa_valor' && sug?.id ? { fi: sug.id } : {});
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
    if (d.destino === 'entra') { const nb = junta(r.nb, d.outras); e.entries.push(novoLanc(nb ? { ...r, nb } : r, d.g, agora, e.of)); n.entrou++; cv.entrou += c(r.v); }
    else if (d.destino === 'plano') {
      const p = e.plan.find((x) => x.id === d.plan);
      if (!p || !holds(p)) { paraFila(r, 'grupo'); continue; }
      const l = novoLanc(r, d.g, agora, e.of, { plan: p.src || 'livre' });
      e.entries.push(l); e.plan = e.plan.map((x) => (x.id === p.id ? { ...x, entry: l.id } : x)); n.planos++; cv.entrou += c(r.v);
    } else if (d.destino === 'casa') {
      const i = e.entries.findIndex((x) => x.id === d.entry && !x.of);
      if (i < 0) { paraFila(r, 'grupo'); continue; }
      e.entries[i] = confirma(e.entries[i], r, agora, e.of); n.casou++; cv.casou += c(r.v);
    } else if (d.destino === 'fixa') {
      const era = pagaAntes(e.fixed, d.fix.id, d.fix.ym);
      e.fixed = payFixed(e.fixed, [{ id: d.fix.id, ym: d.fix.ym, d: r.d, v: r.v, from: chegouEm(e.cfg, d.fix.ym, r.d, opts.today) }]);
      e.entries = naoSaoConta(e.entries, r.nb, d.fix.id);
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
  const q = duvida(d, item), eh = q.m === 'fixa_qual' && q.sug.fixas?.length > 1 && leitura(estado).find((g) => g.f === item)?.conta; // a conta com que ele pesa até a resposta vem primeiro
  return { item, ...q, ...(eh ? { sug: { ...q.sug, fixas: [...q.sug.fixas].sort((a, b) => (b.id === eh.id) - (a.id === eh.id)) } } : {}) };
}

/**
 * "É uma conta do mês" (RAFA-11): as contas que o dono pode escolher para este gasto do banco, na fila ou já resolvido, com qualquer valor. De cada conta, um mês só: o do vencimento
 * que combina com o dia do gasto (atraso é mais comum do que adiantar; até 40 dias depois, ou 10 antes). A que o banco já pagou naquele mês não entra, nem parcela de outro valor.
 * [{ id, ym, name, v (o que ela tira do mês), paga, apagada }], da de valor mais próximo para a mais longe. Vazio se o gasto não existe ou é uma entrada. A resposta é { tipo: 'fixa', id, ym }.
 */
export function contasParaEscolher(estado, id) {
  const of = docOf(estado.of), f = of.fila.find((x) => x.id === id), v = own(of.visto, id), x = (estado.entries || []).find((y) => y.of === id);
  const g = f ? { d: f.d, v: f.v, t: f.t } : x ? { d: x.d, v: x.v, t: x.t } : v ? { d: v.d, v: v.v, t: sentido(v) } : null; if (!g || g.t === 'in' || !isDate(g.d)) return [];
  const pagas = new Set([...Object.entries(of.visto).filter(([, y]) => y?.k === 'fx').map(([, y]) => y.r), ...(estado.entries || []).filter((y) => y.of && y.of !== id && y.cta).map((y) => y.cta)]), m = mkey(g.d), out = [];
  for (const k of estado.fixed || []) {
    const meses = !k?.id ? [] : [addMonths(m, -1), m, addMonths(m, 1)].map((ym) => {
      const da = fixedIn(k, ym), n = dayDiff(dueDate(k, ym), g.d), paga = !!k.paid?.[ym], longe = paga ? longeDaConta(k, ym, g.d) : n >= 0 ? n : -2 * n;
      return !(da > 0) || (k.x && !paga) || n > 40 || n < -10 || pagas.has(`${k.id}|${ym}`) || (k.kind === 'parcela' && Math.abs(cents(g.v) - cents(da)) > 5) ? null : { id: k.id, ym, name: k.name, v: da, paga, apagada: !!k.x, longe };
    }).filter(Boolean).sort((a, b) => a.longe - b.longe);
    if (meses.length) out.push(meses[0]);
  }
  return out.sort((a, b) => Math.abs(a.v - g.v) - Math.abs(b.v - g.v) || (a.id < b.id ? -1 : 1)).map(({ longe, ...c }) => c);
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
    const sugere = !!f.p || (['grupo', 'pessoa'].includes(f.m) && q.m === f.m);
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
  /** Vira lançamento e leva os lançamentos e as contas que a pergunta mostrava e o dono disse que não são: não voltam em "É o que já entrou?". */
  const lanca = (g, extra) => { const { sug = {} } = pergunta(estado, id, opts) || {}, nb = junta(r.nb, [...(sug.entries || []), sug.id, ...(sug.fixas || []).map((x) => x.id), ...(sug.outras || [])]); return novoLanc(nb ? { ...r, nb } : r, g, agora, e.of, extra); };
  if (f.m === 'mudou' || f.m === 'sumiu') {
    const i = e.entries.findIndex((x) => x.of === id);
    if (i < 0) return { estado: e, resumo: null }; // o lançamento já não existe: a pergunta só sai da fila
    if (t === 'manter' && f.m === 'mudou') e.entries[i] = { ...e.entries[i], ofx: 1 }; // fica como o dono deixou, e o app não pergunta de novo
    else if (t === 'manter') { const { of: _o, ofa, ofm, ofp, ofc, ofd, ofv, ofg, ...resto } = e.entries[i]; e.entries[i] = resto; e.of.visto[id] = { d: f.d, v: f.v, k: 'ig', n: (f.n || '').slice(0, 80), a: agora, ...(f.t === 'in' ? { e: 1 } : {}) }; } // o banco não o conhece mais: vira lançamento do dono
    else if (t === 'atualizar' && f.m === 'mudou') { const { ofp, ofd, ofv, ...resto } = e.entries[i]; const y = { ...resto, d: f.d, v: f.v, ...(f.st === 'pend' ? { ofp: 1 } : {}) }; e.fixed = contaSegue(e, e.entries[i], y); e.entries[i] = y; }
    else if (t === 'apagar') { const x = e.entries[i]; e.entries.splice(i, 1); e.plan = e.plan.map((p) => (p.entry === x.id ? (({ entry, ...resto }) => resto)(p) : p)); e.of.visto[id] = { d: x.d, v: x.v, k: 'ig', n: (x.n || '').slice(0, 80), a: agora, ...(x.t === 'in' ? { e: 1 } : {}) }; }
    else return null;
    return { estado: e, resumo: null };
  }
  if (t === 'grupo') {
    if (r.dir !== 'out' || !grupos(e.cfg).includes(resp.g)) return null;
    const { sug } = pergunta(estado, id, opts); // o plano que a pergunta mostrava, e o dono disse que é outro gasto: não volta como "É o que já entrou?"
    e.plan = naoEh(e.plan, [sug.plan, ...(sug.planos || [])], id);
    e.entries.push(lanca(resp.g)); ensinaGrupo(resp.g);
  } else if (t === 'mesmo') {
    const i = e.entries.findIndex((x) => x.id === resp.entry && !x.of);
    if (i < 0) return null;
    const era = e.entries[i]; e.entries[i] = confirma(era, r, agora, e.of); if (era.cta) e.fixed = contaSegue(e, era, e.entries[i]);
  } else if (t === 'outro') {
    const { sug = {} } = pergunta(estado, id, opts) || {}, nb = junta(f.nb, sug.entries); e.of.fila = [...e.of.fila, { ...f, nd: 1, ...(nb ? { nb } : {}) }]; // não é duplicado: volta para a decisão sem a pergunta
  } else if (t === 'fixa') {
    const fx = e.fixed.find((x) => x.id === resp.id && (!x.x || x.paid?.[resp.ym]));
    if (r.dir !== 'out' || !fx || !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(resp.ym))) return null;
    const era = pagaAntes(e.fixed, fx.id, resp.ym);
    if (resp.atualizar && !fx.x && fx.kind !== 'parcela') e.fixed = setFixed(e, { ...fx, v: r.v }, isDate(opts.today) ? opts.today : r.d); // o valor novo não refaz semana que já terminou
    e.fixed = payFixed(e.fixed, [{ id: fx.id, ym: resp.ym, d: r.d, v: r.v, from: chegouEm(e.cfg, resp.ym, r.d, opts.today) }]);
    e.entries = naoSaoConta(e.entries, r.nb, fx.id);
    e.of.visto[id] = visto(r, 'fx', agora, { r: `${fx.id}|${resp.ym}`, ...era });
    const ak = aliasKey(r.desc);
    if (fx.x) e.fixed = e.fixed.map((y) => (y.id === fx.id ? semNome(y) : y)); // o banco já trouxe o pagamento: o nome não serve mais
    if (!pessoa && !fx.x && ak && !reservedKey(ak)) e.cfg.fixAlias = setRule(e.cfg.fixAlias || {}, ak, fx.id);
  } else if (t === 'plano') {
    const p = e.plan.find((x) => x.id === resp.plan), g = resp.g || p?.g || (p?.src === 'manga' ? 'mercado' : classify(r.desc, estado.cfg?.rules));
    if (r.dir !== 'out' || !p || !holds(p) || !grupos(e.cfg).includes(g)) return null;
    const l = lanca(g, { plan: p.src || 'livre' });
    e.entries.push(l); e.plan = e.plan.map((x) => (x.id === p.id ? { ...x, entry: l.id } : x)); ensinaGrupo(g);
  } else if (t === 'nao') {
    if (!['tr', 'fa', 'ig'].includes(resp.k)) return null;
    e.of.visto[id] = visto(r, resp.k, agora);
    if (r.meu && resp.k === 'tr') e.of.nao = { ...e.of.nao, '#meu': 'tr' }; // "é conta minha" passa a valer sem perguntar; nenhum nome é guardado
    else if ((!pessoa || (resp.k === 'fa' && FATURA.test(norm(r.desc)))) && k && !reservedKey(k)) e.of.nao = { ...e.of.nao, [k]: resp.k };
  } else if (t === 'renda') {
    const inc = alive(e.cfg.income).find((i) => i.id === resp.inc);
    if (r.dir !== 'in') return null;
    if (resp.modo === 'extra') e.entries.push(lanca(''));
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
export function desfazer(estado, id, { today } = {}) {
  const of = docOf(estado.of), e = { ...estado, entries: [...(estado.entries || [])], fixed: [...(estado.fixed || [])], plan: [...(estado.plan || [])], of: { ...of, fila: [...of.fila], visto: { ...of.visto } } };
  const naFila = (x) => { e.of.fila = [...semId(e.of.fila, id), { id, d: x.d, v: x.v, t: x.t === 'in' ? 'in' : 'out', n: x.n || '', m: 'desfeito', ref: '', tp: x.c ? 'cartao' : 'conta', st: x.ofp ? 'pend' : 'ok', fx: 1, ...(x.ofd && !x.ofm ? { bd: x.ofd } : {}), ...(x.nb?.length ? { nb: x.nb } : {}) }]; };
  const i = e.entries.findIndex((x) => x.of === id);
  if (i >= 0) {
    const x = { ...e.entries[i] };
    if (x.ofm) { const { of: _o, ofa, ofm, ofp, ofc, ofd, ofv, ofg, ...resto } = x; e.entries[i] = resto; } // era do dono: fica, sem a ligação e com as respostas dele
    else {
      e.entries.splice(i, 1);
      if (x.cta) { // era uma conta que o banco pagou e o dono pausou (soltaDaConta): ela deixa de estar paga por ele, como a que está em `visto`
        const [fid, ym] = x.cta.split('|'), f = e.fixed.find((y) => y?.id === fid), outro = e.entries.find((y) => y.cta === x.cta);
        if (f?.paid?.[ym] === x.d) e.fixed = outro ? payFixed(e.fixed, [{ id: fid, ym, d: outro.d, v: outro.v, from: f.pf?.[ym] }]) : unpayFixed(e.fixed, [{ id: fid, ym }], today, e.cfg?.ws);
        x.nb = junta(x.nb, [fid]);
      }
      const era = e.plan.filter((p) => p.entry === x.id).map((p) => p.id); e.plan = naoEh(e.plan.map((p) => (p.entry === x.id ? (({ entry, ...resto }) => resto)(p) : p)), era, id);
    }
    naFila(x.ofm ? { ...x, nb: junta(x.nb, [x.id]) } : x); return e; // desligou do que ele fez à mão: é outro, e a pergunta não volta
  }
  const v = own(of.visto, id);
  if (!v) return null;
  // A fixa volta ao que era ANTES do banco (achado B5): se o dono já a tinha marcado como paga, continua paga, no dia e
  // com o valor que ele tinha posto; só volta a "não paga" a que o banco pagou sozinho.
  if (v.k === 'fx' && typeof v.r === 'string') { const [fid, ym] = v.r.split('|'), comGasto = e.entries.some((y) => y.cta === v.r) || Object.entries(of.visto).some(([k, y]) => k !== id && y?.k === 'fx' && y.r === v.r); e.fixed = isDate(v.pa) ? payFixed(e.fixed, [{ id: fid, ym, d: v.pa, v: v.pv0, from: v.pf0, mao: !comGasto }]) : unpayFixed(e.fixed, [{ id: fid, ym }], today, e.cfg?.ws); }
  if (v.k === 'es' && v.r) { const c = own(of.visto, v.r); if (c?.k === 'ec') { e.entries.push({ id: idDoBanco(v.r), d: c.d, v: c.v, g: c.g || '', n: c.n || '', t: 'out', of: v.r, ofa: c.a || 0, ...geracao(e.of) }); delete e.of.visto[v.r]; } }
  if (v.k === 'ec') return null; // a compra estornada volta desfazendo o estorno
  delete e.of.visto[id];
  naFila({ d: v.d, v: v.v, t: sentido(v), n: v.n, c: v.c, ...(v.k === 'fx' && typeof v.r === 'string' ? { nb: [v.r.split('|')[0]] } : {}) }); // não é esta conta: a pergunta não volta
  return e;
}

const semNome = (f) => { const { nm, ...resto } = f; return resto; };
const semChave = (m, k) => { if (!isObj(m) || !Object.hasOwn(m, k)) return m; const { [k]: _, ...resto } = m; return resto; };
/**
 * O dono corrige o que entrou sozinho: desfaz, esquece o que levou ao engano (a descrição que valia como "não é gasto",
 * como renda ou como pagamento de uma conta) e aplica a resposta certa, que ensina. `resp`: a mesma de `responder`.
 * Devolve { estado, resumo } ou null se não há o que corrigir ou se a resposta não serve.
 */
export function corrigir(estado, id, resp, opts = {}) {
  const x = (estado.entries || []).find((y) => y.of === id), v = own(docOf(estado.of).visto, id) || (x?.cta && !x.ofm ? { k: 'fx', r: x.cta, n: x.n } : undefined), e = desfazer(estado, id, opts); if (!e) return null;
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
  return { ...estado, ...(x.cta ? { fixed: contaSegue(estado, x, { ...x, d }) } : {}), entries: estado.entries.map((y) => (y === x ? { ...x, ...antesDoDono(x, { d, v: x.v }), d } : y)) };
}

/* ---------- "É o que já entrou?": o plano que chegou depois do gasto ---------- */

/** Anota nos planos `ids` que a transação `tx` NÃO é deles (`nb`, no próprio plano: viaja com ele para o outro aparelho). */
const naoEh = (plan, ids, tx) => plan.map((p) => (ids.includes(p.id) && !(p.nb || []).includes(tx) ? { ...p, nb: [...(p.nb || []), tx].slice(-NB_MAX) } : p));
/** Quantos "é outro" um plano, um lançamento do banco ou um item da fila guarda. */
export const NB_MAX = 50;
/** A lista `nb` com mais estes ids, sem repetir e sem vazio; undefined se não sobra nenhum. */
const junta = (nb, ids) => { const l = [...new Set([...(nb || []), ...(ids || [])].filter(Boolean))].slice(-NB_MAX); return l.length ? l : undefined; };
/**
 * Par um para um: cada gasto com um candidato, cada candidato com um gasto. `arestas`: [{ g, c, ... }], da melhor para a pior. Primeiro o par
 * mais próximo; depois, se sobrou gasto que ainda caberia trocando os pares, troca (valores em cadeia, BIA-4). Devolve Map de g para a aresta.
 */
function emparelhar(arestas) {
  const de = new Map(), por = new Map(), de_g = new Map();
  for (const a of arestas) { if (!de_g.has(a.g)) de_g.set(a.g, []); de_g.get(a.g).push(a); if (!de.has(a.g) && !por.has(a.c)) { de.set(a.g, a); por.set(a.c, a.g); } }
  const cabe = (g, v) => de_g.get(g).some((a) => { if (v.has(a.c)) return false; v.add(a.c); if (por.has(a.c) && !cabe(por.get(a.c), v)) return false; de.set(g, a); por.set(a.c, g); return true; });
  for (const g of de_g.keys()) if (!de.has(g)) cabe(g, new Set());
  return de;
}
const LIDAS = new Map(); // descrição -> palavras: a mesma descrição é lida a cada desenho da tela
const palavras = (s) => { let w = LIDAS.get(s); if (!w) { if (LIDAS.size > 5000) LIDAS.clear(); w = new Set(words(s)); LIDAS.set(s, w); } return w; };
/** As contas de cada mês que tiram dinheiro dele: ym -> [{ f, id, v (quanto tira), b (o valor normal), due }]. Montado uma vez por leitura. */
function contasPorMes(fixed) {
  const m = new Map();
  return (ym) => { if (!m.has(ym)) m.set(ym, fixed.filter((f) => f?.id && (!f.x || f.paid?.[ym])).map((f) => ({ f, id: f.id, v: fixedIn(f, ym), b: f.kind === 'parcela' ? 0 : normalIn(f, ym), due: dueDate(f, ym) })).filter((k) => k.v > 0)); return m.get(ym); };
}
/**
 * As contas (e o mês de cada uma) que este gasto pode ter pago, pela mesma regra de quando ele chega (`decidir`): nome ou apelido, até 5 dias do
 * vencimento e valor até 5% ou R$ 2; sem nenhuma assim, a única de mesmo nome ainda não paga, ou só marcada à mão, com qualquer valor. No que o DONO lançou (`g.meu`,
 * confirmado ou não pelo banco) o nome não precisa bater, porque a anotação é opcional (KK-1). Nem na conta já marcada como paga, em uso ou não: o banco pode trazer outro nome (RAFA-5, RAFA-8).
 * No que o dono lançou, a conta de nome mais parecido vem primeiro, com qualquer valor (SB-1), e o nome igual vale também longe do vencimento (foraDoDia; SB-2).
 * O valor pode ser próximo do normal da conta ou do que ela já tira. `serve(k, ym, nome)`: falso se a conta já tem outro pagamento; 'banco' se já paga por quem pode ter
 * lançado o mesmo dinheiro (o banco, para o que é do dono; o dono, para o que é do banco): aí o de mesmo nome e outro valor também pergunta.
 * [{ id, ym, v (o que a conta já tira do mês), dd, sn (1 = o nome não bate) }].
 */
function contasDe(g, doMes, cfg, serve) {
  const ws = palavras(g.n), perto = [], longe = [], m = mkey(g.d); let alias, pedacos = 0;
  for (const ym of [m, addMonths(m, -1), addMonths(m, 1)]) for (const k of doMes(ym)) {
    const dd = Math.abs(dayDiff(k.due, g.d)), perde = dd > FIX_TOL.days; if ((perde && !(g.x && g.meu && foraDoDia(k.f, ym, g.d)) && (g.meu || longeDaConta(k.f, ym, g.d) > FIX_TOL.days)) || g.nb.includes(k.id)) continue;
    if (alias === undefined) alias = own(cfg?.fixAlias, aliasKey(g.n)) ?? own(cfg?.fixAlias, ruleKey(g.n)) ?? '';
    const nome = alias === k.id || [...palavras(nomeDa(k.f))].some((w) => ws.has(w)); if (perde && !nome) continue; const sim = (nome || g.meu || k.f.paid?.[ym]) && serve(k, ym, nome); if (!sim) continue;
    const c = { id: k.id, ym, v: k.v, dd, longe: dd, sn: nome ? 0 : 1, so: soNome(k.f, ws), n: nome && g.x && g.meu ? nomeBate(k.f, ws, alias, false) : 0 };
    const cabe = (v) => valorDaConta(g.v, v);
    if (cabe(k.v) || (k.b > 0 && cabe(k.b))) { if (!perde || !g.meu || soNome(k.f, ws) || cents(g.v) === cents(k.v)) perto.push(c); } // longe do vencimento, com palavra a mais no nome, só no valor exato
    else if (nome && g.m !== 'dup' && (!perde || !g.meu || (nomeInteiro(k.f, ws) && soNome(k.f, ws))) && (sim === 'banco' || !k.f.paid?.[ym] || !pagaComGasto(k.f, ym)) && k.f.kind !== 'parcela') {
      if (g.x && g.meu && alias !== k.id && soPedaco(k.f, ym, g.v, ws, doMes(ym).filter((x) => !g.nb.includes(x.id)).map((x) => x.f), (x) => fixedIn(x, ym) > 0 && Math.abs(dayDiff(dueDate(x, ym), g.d)) <= FIX_TOL.days && serve({ f: x, id: x.id }, ym, true))) pedacos++; else longe.push(c);
    }
  }
  if (g.x && g.meu) { // o que o dono lançou: o nome mais parecido primeiro, como no do banco; com o nome igual, a de valor próximo dispensa as outras (SB-1)
    const bom = Math.max(0, ...perto.map((c) => c.n)), nomes = umMesSo([...perto.filter((c) => c.n), ...longe.filter((c) => c.n > bom && (c.so || (longe.length === 1 && !pedacos && !perto.length)))]), max = Math.max(0, ...nomes.map((c) => c.n));
    return [...nomes.filter((c) => perto.includes(c) || c.n === max).map((c) => ({ ...c, sn: Math.min(9, max - c.n) / 10 })), ...perto.filter((c) => !c.n)];
  }
  if (!g.meu && longe.length === 1 && !perto.some((c) => !c.sn)) return longe; // o nome vale mais do que o valor de outra conta já paga, como em `decidir`
  return perto.length ? perto : longe.length === 1 ? longe : [];
}
/**
 * O mesmo para o que é só do BANCO, na fila ou já lançado, com a regra de `decidir`: primeiro as contas com o nome, da que tem mais palavras em comum para a que tem menos
 * (com qualquer valor, se a conta ainda está aberta ou só marcada à mão); depois as de outro nome, já pagas à mão ou ainda abertas (pareceSemNome; RAFA-11). `c1`: a ordem.
 */
function contasDoBanco(g, doMes, cfg, serve) {
  const ws = palavras(g.n), m = mkey(g.d), alias = own(cfg?.fixAlias, aliasKey(g.n)) ?? own(cfg?.fixAlias, ruleKey(g.n)), sim = [], nome = []; let dono = false; // `dono`: o nome é o de uma conta, mesmo já paga pelo banco
  for (const ym of [m, addMonths(m, -1), addMonths(m, 1)]) for (const k of doMes(ym)) {
    const longe = longeDaConta(k.f, ym, g.d); if ((longe > FIX_TOL.days && !atrasada(k.f, ym, g.d)) || g.nb.includes(k.id)) continue;
    const cabe = cabeNa(k.f, ym, g.v), n = alias !== k.f.id && soPedaco(k.f, ym, g.v, ws, doMes(ym).map((x) => x.f), (x) => fixedIn(x, ym) > 0 && longeDaConta(x, ym, g.d) <= FIX_TOL.days && serve({ f: x, id: x.id }, ym)) ? 0 : nomeBate(k.f, ws, alias, cabe && !(alias === k.f.id && rival(k.f, ym, g.v, ws, doMes(ym).map((x) => x.f)))), serviu = (n || pareceSemNome(k.f, ym, g.v, g.d)) && serve(k, ym); if (n && longe <= FIX_TOL.days && k.f.kind !== 'parcela') dono = true; if (!serviu) continue;
    const c = { id: k.id, ym, v: k.v, dd: longe, longe, n };
    if (!n) sim.push(k.f.paid?.[ym] ? c : { ...c, aberta: 1 }); else if (cabe) nome.push({ ...c, cabe });
    else if (longe <= FIX_TOL.days && g.m !== 'dup' && k.f.kind !== 'parcela' && (serviu === 'banco' || !k.f.paid?.[ym] || !pagaComGasto(k.f, ym))) nome.push(c);
  }
  const doNome = umMesSo(nome), max = Math.max(0, ...doNome.map((c) => c.n)), bom = Math.max(0, ...doNome.filter((c) => c.cabe).map((c) => c.n));
  // O nome vale mais do que o valor de outra conta. Com o nome igual, a de valor próximo dispensa as outras.
  return [...doNome.filter((c) => c.cabe || c.n > bom).map((c) => ({ ...c, sn: Math.min(9, max - c.n) })), ...(doNome.length && !bom ? [] : umMesSo(sim.filter((c) => !c.aberta || !dono)).map((c) => ({ ...c, sn: 10 })))];
}
/** Quanto a conta `cta` ("id|AAAA-MM") tira do mês, para o que o dono, ou o banco, disse que é ela. Pausada ou apagada depois de paga, segue valendo o que ficou (`fica`, em logic.js). null se não tira nada. */
function contaLigada(cta, fixed) {
  const [id, ym] = String(cta).split('|'), f = fixed.find((x) => x?.id === id); if (!f || !ym) return null;
  const v = fixedIn(f, ym); return v > 0 ? { id, ym, v } : null;
}
/**
 * O lançamento à mão `e` é uma conta (`cta`) que o dono pausou, encerrou ou apagou depois, e que não tira mais nada do mês: ele pesa sozinho. O gasto do banco com o nome dela,
 * até 5 dias do lançamento, pode ser o mesmo dinheiro com outro valor: o app pergunta "é o mesmo?" (mesma causa do RAFA-5b).
 */
function daContaQueSaiu(e, desc, d, fixed) {
  if (!e.cta || e.of || contaLigada(e.cta, fixed)) return false;
  const [id, ym] = e.cta.split('|'), f = fixed.find((x) => x?.id === id); if (!f || !ym || Math.abs(dayDiff(e.d, d)) > FIX_TOL.days) return false;
  const ws = palavras(desc || ''); return [...palavras(nomeDa(f))].some((w) => ws.has(w));
}
/** O mesmo dinheiro, pela regra de "possível duplicado" (D3): mesmo valor e até 3 dias, sem o dono ter dito que não é. `b`: { id, d, v, nb }; `e`: o lançamento à mão. */
const mesmoDinheiro = (b, e) => cents(b.v) === cents(e.v) && Math.abs(dayDiff(b.d, e.d)) <= 3 && !(b.nb || []).includes(e.id);
/**
 * As contas depois de o dono corrigir o valor ou o dia do lançamento que ele disse que é uma delas (`cta`): o pagamento que veio desse lançamento passa a ser o corrigido
 * (KK1-C). Conta que o banco pagou, ou que ele marcou com outro dia ou valor, fica como está. Apagar o lançamento não desmarca a conta. Devolve a mesma lista se nada muda.
 */
export function contaSegue(estado, antes, depois) {
  const fixed = estado.fixed || [], [id, ym] = String(antes?.cta || '').split('|'), f = ym && fixed.find((x) => x?.id === id && !x.x);
  if (!f || !depois || f.kind === 'parcela' || f.paid?.[ym] !== antes.d || cents(paidValue(f, ym) ?? normalIn(f, ym)) !== cents(antes.v) || (antes.d === depois.d && cents(antes.v) === cents(depois.v))) return fixed;
  if (Object.values(docOf(estado.of).visto).some((v) => v?.k === 'fx' && v.r === antes.cta)) return fixed;
  return payFixed(fixed, [{ id, ym, d: depois.d, v: depois.v, from: f.pf?.[ym] || depois.d }]);
}
/** O reparo do RAFA-4: conta paga que não tira mais nada do mês e cujo pagamento não pesa em nenhum lançamento volta a tirar o que foi pago. O mesmo estado se não há nenhuma. */
function seguraPagas(e, today, ws) {
  const pagos = new Map(), poe = (r, p) => { if (!pagos.has(r) && isDate(p.d)) pagos.set(r, p); };
  for (const v of Object.values(docOf(e.of).visto)) if (v?.k === 'fx' && typeof v.r === 'string') poe(v.r, { d: v.d, v: v.v, from: v.d, dela: 1 });
  for (const x of e.entries) if (x.cta) poe(x.cta, { d: x.d, v: x.v, from: x.d, lanc: 1 });
  for (const f of e.fixed || []) for (const [ym, d] of Object.entries(f?.paid || {})) poe(`${f.id}|${ym}`, { d, v: f.pv?.[ym] });
  let fixed = e.fixed || [];
  for (const [r, { dela, lanc, ...p }] of pagos) {
    const [id, ym] = r.split('|'), f = fixed.find((x) => x?.id === id);
    if (!f || !(ym >= mkey(today)) || fixedIn(f, ym) > 0 || (f.fica && Object.hasOwn(f.fica, ym) && f.paid?.[ym]) || (f.kind === 'parcela' && f.inWeek && installmentNo(f, ym) === 1)) continue;
    const era = antesDaTroca(f), depois = !!era && weekStart(p.d, ws) < weekStart(era.d, ws) && fixedIn({ ...era.item, pv: undefined }, ym) > 0; // já tinha pesado em semana que terminou quando a conta mudou
    if (lanc ? !depois : !depois && !dela && !pagaComGasto(f, ym)) continue; // o lançamento da mesma semana já pesa inteiro
    const y = seguraPaga(f, ym, p); fixed = fixed.map((x) => (x === f ? y : x));
  }
  return fixed === (e.fixed || []) || fixed === e.fixed ? e : { ...e, fixed };
}
const LEITURAS = new WeakMap();
/**
 * O mesmo dinheiro contado uma vez só. Cada gasto do banco, já lançado ou esperando na fila, é comparado com o que o Real já desconta por outro
 * caminho, nesta ordem: a CONTA do mês, o lançamento feito À MÃO e o PLANO da semana. O que o dono lançou À MÃO também é comparado com a conta e com
 * o plano, com o banco ligado ou não (KK-1). Cada conta, lançamento ou plano explica um gasto só: o que passa disso pesa inteiro (BIA-5). A única
 * soma de três é a do mesmo dinheiro visto três vezes: o banco, o lançamento à mão igual a ele e a conta. Até o dono responder:
 *   conta   a conta já saiu do mês: do gasto pesa só o que passa do valor dela;
 *   à mão   pesa o que o dono lançou, e o do banco não;
 *   plano   pesa o gasto, e o plano não é separado.
 * Assim, responder "é o mesmo" não muda o número. Não depende da ordem de chegada nem de quantos aparelhos: é refeito a cada leitura.
 * `cta`, no lançamento à mão: a conta que o dono disse que ele é ("id|AAAA-MM"): o lançamento fica, e pesa só o que passa dela.
 * Devolve [{ id, d, v, n, meu (o dono lançou), dito (`cta` respondida), f (item da fila) ou x (lançamento), conta, mao, plano, conferir, fora, vale }], pesos em centavos (`vale`: do lançamento).
 */
function leitura(estado) {
  const { of: of0, entries, plan = [], fixed = [], cfg } = estado, ja = LEITURAS.get(estado);
  if (ja && ja.de.every((x, i) => x === [of0, entries, plan, fixed][i])) return ja.gs;
  const of = docOf(of0), lanc = entries || [], ws = cfg?.ws ?? 1, donos = new Map();
  const doBanco = new Map(), doDono = new Map(); // conta|mês -> o pagamento do banco que a quitou; o lançamento à mão que o dono disse que é ela
  for (const [id, v] of Object.entries(of.visto)) if (v?.k === 'fx') doBanco.set(v.r, { id, d: v.d, v: v.v });
  for (const p of plan) if (p.entry) donos.set(p.entry, p.id);
  const naoConta = new Map(plan.filter((p) => p.entry && p.nc).map((p) => [p.entry, p.nc])); // o plano que o dono disse que não é a conta, já gasto: o gasto também não é
  const gs = of.fila.filter((f) => isDate(f.d) && f.m !== 'mudou' && f.m !== 'sumiu').map((f) => ({ id: f.id, d: f.d, v: f.v, n: f.n || '', t: f.t, m: f.m, f, nb: f.nb || [] }));
  // Compra parcelada fica de fora do que é do dono: ela já anda junto com a parcela em Contas (installmentPurchase).
  for (const x of lanc) if (isDate(x.d) && (x.of || (x.t !== 'in' && x.v > 0))) gs.push({ id: x.of || x.id, d: x.d, v: x.v, n: x.n || '', t: x.t === 'in' ? 'in' : 'out', m: '', x, nb: [...(x.nb || []), ...(naoConta.get(x.id) || [])], ...(!x.of || x.ofm ? { meu: 1 } : {}), ...(x.inst || x.buy ? { parc: 1 } : {}) });
  const ordena = (l) => l.sort((a, b) => (a.c1 - b.c1) || (a.g.x ? 1 : 0) - (b.g.x ? 1 : 0) || a.dv - b.dv || a.dd - b.dd || (a.g.id !== b.g.id ? (a.g.id < b.g.id ? -1 : 1) : a.c < b.c ? -1 : 1));

  // 1. a conta do mês. Primeiro o que o dono já respondeu; depois o que é do banco (uma transação por conta); por fim o que só ele lançou.
  // Dois lançamentos ligados à mesma conta (um em cada aparelho): o primeiro é ela, o outro pesa junto e pergunta (`rep`: o dono já disse que é o mesmo; LEO-9).
  // Dois pagamentos do banco são dois gastos: o segundo pesa inteiro.
  const chefe = new Map(); for (const g of gs.filter((y) => y.x?.cta && y.t === 'out').sort((a, b) => (a.x.of ? 0 : 1) - (b.x.of ? 0 : 1) || (a.x.ofm ? 1 : 0) - (b.x.ofm ? 1 : 0) || (a.x.rep ? 1 : 0) - (b.x.rep ? 1 : 0) || (a.x.id < b.x.id ? -1 : 1))) {
    const k = g.x.cta, v = g.x.of && doBanco.has(k) && doBanco.get(k).id !== g.id ? null : contaLigada(k, fixed), um = chefe.get(k); if (!um) chefe.set(k, g);
    if (!v) { // a conta foi apagada ou pausada: o gasto volta a pesar, uma vez só por conta, porque o dono já disse que são o mesmo (BIA-R1)
      if (um && !g.x.of) { if (g.x.rep || (um.x.of && !um.x.ofm && !doDono.has(k))) { g.dentro = 1; g.igual = 1; } else g.mao = um.x; }
      if (!g.x.of || g.x.ofm) doDono.set(k, doDono.get(k) || g.x.id);
      if (fixed.some((f) => f?.id === k.split('|')[0])) g.deOutra = 1; // o dono já disse de que conta ele é, e ela só está pausada ou foi apagada: não é outra conta nem um plano (SORTEIO-4)
      continue;
    }
    const doApp = g.x.of && !g.x.ofm; // o banco pagou e o dono tinha pausado: vale como a anotação em `visto`
    g.conta = v; if (doApp || !doDono.has(k) || g.x.rep) g.dito = 1; if (!doApp && !doDono.has(k)) doDono.set(k, g.x.id); if (g.x.of) doBanco.set(k, doApp ? { id: g.id, d: g.d, v: g.v, nb: g.nb } : { id: g.id, meu: 1 });
  }
  const doMes = contasPorMes(fixed), liga = (l) => { for (const [g, a] of emparelhar(ordena(l))) g.conta = a.k; };
  const aresta = (g, k) => ({ g, c: `${k.id}|${k.ym}`, k, c1: k.sn || 0, dv: Math.abs(cents(g.v) - cents(k.v)), dd: k.dd });
  const deQuem = (k, ym) => { const c = `${k.id}|${ym}`, por = doBanco.get(c); return { c, por, dela: !!por && (!!por.t || !!k.f.paid?.[ym]) }; }; // `dela`: outra transação do banco já é esta conta
  let ar = []; const abertas = []; // `abertas`: conta ainda não paga e de outro nome, só para o que sobrar (2b)
  for (const g of gs) { // só do banco: já lançado, ou na fila
    if (g.t !== 'out' || g.conta || g.parc || g.meu || g.deOutra) continue;
    let l = [];
    if (g.m === 'fixa_valor' && g.f.fi) {
      const fx = fixed.find((x) => x?.id === g.f.fi && x.kind !== 'parcela' && x.v > 0);
      const m = mkey(g.d), pertos = fx ? [m, addMonths(m, -1), addMonths(m, 1)].filter((y) => longeDaConta(fx, y, g.d) <= FIX_TOL.days && (!fx.off || segueNoMes(fx, y))) : [], ym = pertos.find((y) => !fx.paid?.[y] && fixedIn(fx, y) > 0) || pertos.find((y) => fixedIn(fx, y) > 0) || pertos[0] || m;
      if (fx && (!fx.off || pertos.length)) l = [{ id: fx.id, ym, v: fixedIn(fx, ym) || normalIn(fx, ym), dd: 0 }];
    } else if (g.x || ['fixa_qual', 'desfeito', 'dup'].includes(g.m)) l = contasDoBanco(g, doMes, cfg, (k, ym) => { const { c, por, dela } = deQuem(k, ym); return !(dela && por.id !== g.id) && !g.nb.includes(doDono.get(c)) && (doDono.has(c) ? 'banco' : true); });
    if (g.m === 'fixa_qual' && !l.length && (g.f.pn || !fixed.length)) g.conta = { id: '', v: g.v }; // parcelas iguais: o valor está dentro de uma delas
    for (const k of l) if (k.aberta) abertas.push(aresta(g, k)); else ar.push(aresta(g, k));
  }
  liga(ar);
  const chave = (g) => `${g.conta.id}|${g.conta.ym}`, anota = () => { for (const g of gs) if (g.conta?.id && !g.dito && (!g.x || g.x.of) && !doBanco.has(chave(g))) doBanco.set(chave(g), g); }; anota();
  // Do dono, confirmado ou não pelo banco, todos juntos: a conta fica com o mais parecido. Conta que o banco já explicou serve só para o que não tem banco, e se for o
  // mesmo dinheiro ou tiver o nome dela. Com `resto` (depois do passo 2), serve também para o que só é parecido com ela (KK1-A), sem tirar o lugar de quem casou melhor.
  const doDonoLivre = gs.filter((g) => g.meu && g.t === 'out' && !g.conta && !g.parc && !g.mao && !g.dentro && !g.deOutra);
  const ligaDono = (resto) => {
    for (const g of doDonoLivre) { if (g.conta && doBanco.get(chave(g)) === g) doBanco.delete(chave(g)); delete g.conta; }
    const l = [], conta = (g, solto) => contasDe(g, doMes, cfg, (y, ym, nome) => {
      const { c, por, dela } = deQuem(y, ym); if (doDono.has(c)) return false;
      if (g.x.of) return !(dela && por.id !== g.id);
      return !por || (!por.meu && (nome || mesmoDinheiro(por, g.x) || solto) && 'banco');
    });
    for (const g of doDonoLivre) { const ja = new Set(); for (const k of conta(g, false)) { const y = aresta(g, k); ja.add(y.c); l.push(y); } if (resto?.has(g)) for (const k of conta(g, true)) { const y = aresta(g, k); if (!ja.has(y.c)) l.push({ ...y, c1: 2 + y.c1 }); } }
    liga(l); anota();
  };
  ligaDono();

  // 2. o lançamento feito à mão: mesmo valor, até 3 dias (a regra de "possível duplicado", D3), ou de valor próximo, até 5 dias, se ele não parece uma conta (`parecido`, DECISAO-2)
  const doLanc = new Map(gs.filter((g) => g.x).map((g) => [g.x, g])), aMao = new Map(), pares = new Map(), jaExplica = new Set(gs.filter((g) => g.x && !g.x.of && g.conta && doBanco.has(`${g.conta.id}|${g.conta.ym}`)).map((g) => g.x)); ar = []; // o que já repete o pagamento de uma conta não explica outro gasto
  for (const e of lanc) if (!e.of && isDate(e.d) && !jaExplica.has(e) && !doLanc.get(e)?.dentro) { for (const id of e.pm || []) pares.set(id, [...(pares.get(id) || []), e]); const k = `${e.t === 'in' ? 'in' : 'out'}|${e.d}`; if (!aMao.has(k)) aMao.set(k, []); aMao.get(k).push(e); }
  const vizinhos = new Map(), perto = (d) => { if (!vizinhos.has(d)) vizinhos.set(d, Array.from({ length: 2 * FIX_TOL.days + 1 }, (_, i) => addDays(d, i - FIX_TOL.days))); return vizinhos.get(d); }; // por dia, para não varrer a lista inteira a cada gasto (OF-C06)
  for (const g of gs) {
    if (g.conta || g.mao || (g.x && !g.x.of) || !(g.x || g.m === 'dup' || g.m === 'desfeito')) continue;
    if (g.m === 'dup' && !entries) { g.mao = {}; continue; } // sem a lista de lançamentos, vale o que a dúvida diz
    const par = pares.get(g.id) || [], quase = aMao.size ? perto(g.d).flatMap((d) => aMao.get(`${g.t}|${d}`) || []).filter((e) => parecido(g, e) || (!doBanco.has(e.cta) && daContaQueSaiu(e, g.n, g.d, fixed))) : [];
    for (const e of [...quase, ...par.filter((x) => !quase.includes(x))]) {
      const dd = Math.abs(dayDiff(e.d, g.d)), dele = doLanc.get(e)?.conta, nega = !!dele?.id && g.nb.includes(dele.id); // o dono já disse que o do banco não é a conta com que o dele parece
      if (nega && e.cta) continue; // e o dele é essa conta: são dois gastos
      if ((!par.includes(e) && (cents(e.v) !== cents(g.v) || dd > 3) && (dele || (e.cta && (doBanco.has(e.cta) || contaLigada(e.cta, fixed))) || e.inst || e.buy)) || g.nb.includes(e.id) || (g.x?.ofm && e.gem !== g.id) || (g.x && donos.has(g.x.id) && donos.has(e.id))) continue;
      ar.push({ g, c: e.id, e, c1: nega ? 1 : 0, dv: Math.abs(cents(e.v) - cents(g.v)), dd });
    }
  }
  const explica = new Set(); for (const [g, a] of emparelhar(ordena(ar))) {
    g.mao = a.e; explica.add(a.e); const m = doLanc.get(a.e); if (!m) continue;
    // Se são o mesmo gasto, o que o dono negou para um vale para o outro: a conta e o plano negados seguem separados, e o gasto pesa (BIA-R2).
    m.nb = [...m.nb, ...g.nb, ...plan.filter((p) => p.nb?.includes(g.id)).map((p) => p.id)]; if (m.conta && !m.dito && m.nb.includes(m.conta.id)) delete m.conta;
    if (cents(a.e.v) !== cents(g.v)) m.pesa = cents(g.v); // valores diferentes: pesa o que o banco cobrou, igual a depois de "É o mesmo"
  }
  // O lançamento só do dono que sobrou e parece uma conta que o banco já explicou, com outro valor ou outro dia: é o mesmo dinheiro até ele dizer que não (KK1-A).
  const soltos0 = doDonoLivre.filter((g) => !g.x.of && !explica.has(g.x)); if (soltos0.some((g) => !g.conta) && [...doBanco.values()].some((p) => !p.meu)) ligaDono(new Set(soltos0));
  // 2b. RAFA-11: o gasto do banco que não repete nada do dono, e a conta ainda aberta, de outro nome, que ninguém explicou: conta uma vez até a resposta.
  const tomadas = new Set(gs.filter((g) => g.conta?.id).map(chave)); liga(abertas.filter(({ g, c }) => !g.conta && !g.mao && !g.dentro && !tomadas.has(c) && !doDono.has(c))); anota();
  // De cada conta, o que passa do valor dela pesa uma vez só: o do banco, se há; senão, o maior do que o dono lançou. E pergunta um por vez, o do banco antes (KK1-B).
  const maior = new Map(); for (const g of gs) if (g.meu && g.conta?.id) { const c = chave(g), por = doBanco.get(c), m = maior.get(c); if (por && !por.meu && por !== g) { g.dentro = 1; g.par = por.id; if (por.t) g.depois = 1; } else if (!m || cents(g.v) > cents(m.v)) { if (m) m.dentro = 1; maior.set(c, g); } else g.dentro = 1; }

  // 3. o plano da mesma semana, de valor próximo (valorDoPlano), ou o que a pergunta da fila já mostra (`p`)
  const abertos = plan.filter((p) => holds(p) && isDate(p.d)); ar = [];
  if (abertos.length) {
    const soltos = gs.filter((g) => g.t === 'out' && !g.conta && !g.mao && !g.dentro && !g.deOutra && (g.x ? !g.parc && !g.x.plan && !donos.has(g.x.id) : MOTIVOS[g.m] === 'conferir' || g.m === 'dup' || g.m === 'fixa_qual'));
    for (const p of abertos) {
      const s = weekStart(p.d, ws), fim = addDays(s, 6);
      for (const g of soltos) { const eh = g.f?.p === p.id; if (g.d >= s && g.d <= fim && (eh || valorDoPlano(g.v, p)) && !(p.nb || []).includes(g.id) && !g.nb.includes(p.id)) ar.push({ g, c: p.id, p, c1: eh ? 0 : 1, dv: Math.abs(cents(g.v) - cents(alvoDoPlano(p))), dd: Math.abs(dayDiff(g.d, p.d)) }); }
    }
  }
  for (const [g, a] of emparelhar(ordena(ar))) g.plano = a.p;
  // 4. o plano, ou o custo do Aranda, que nenhum gasto explica e parece uma conta do mês (a mesma tolerância; o nome só desempata): pesa só a conta até a resposta (DECISAO-1).
  // Ida ao mercado não é conta do mês. Conta que só passou a valer depois da semana do plano não o tira de lá: semana que terminou não muda.
  const comGasto = new Set(gs.map((g) => g.plano)), respondida = new Set(plan.map((p) => p.skip && p.cta).filter(Boolean)); ar = [];
  for (const p of abertos) if (p.src !== 'manga' && !comGasto.has(p)) for (const k of contasDe({ d: p.d, v: alvoDoPlano(p), n: p.name || '', nb: p.nc || [], meu: 1, m: 'dup' }, doMes, cfg, (y, ym) => !respondida.has(`${y.id}|${ym}`) && valiaNa(y.f, ym, p.d, ws))) ar.push(aresta({ id: p.id, v: alvoDoPlano(p), p }, k));
  const porPlano = new Map(); for (const a of ar) { if (!porPlano.has(a.g.id)) porPlano.set(a.g.id, a.g); a.g = porPlano.get(a.g.id); }
  gs.planos = [...emparelhar(ordena(ar))].map(([g, a]) => ({ p: g.p, k: a.k }));

  for (const g of gs) {
    const c = g.pesa ?? cents(g.v), resta = g.dentro ? 0 : g.conta ? Math.max(0, c - cents(g.conta.v)) : g.mao ? 0 : c; g.conferir = 0; g.fora = 0;
    if (g.x) { g.vale = resta; continue; }
    if (g.t !== 'out') continue;
    if (g.m === 'dup' && g.conta) { g.conferir = resta; g.fora = c - resta; }
    else if (g.m === 'dup') { if (g.mao) g.fora = c; else g.conferir = c; } // mais gastos do que lançamentos à mão: o que sobra é gasto
    else if (g.m === 'fixa_qual' || MOTIVOS[g.m] === 'conferir') g.conferir = resta;
    else if (MOTIVOS[g.m] !== 'nada') g.fora = c;
  }
  LEITURAS.set(estado, { de: [of0, entries, plan, fixed], gs }); return gs;
}
/**
 * As perguntas "É o que já entrou?": gasto JÁ LANÇADO, pelo banco ou pelo dono, que parece um plano, uma conta ou um lançamento feito à mão. Uma por gasto:
 *   { plan | conta e ym | mao: com o que parece, id: a transação ou, no que é só do dono, o id do lançamento, entry: id do lançamento, d, v,
 *     n: dia, valor e descrição, g: grupo, dif: gasto menos plano ou conta, meu: 1 só quando foi o dono que lançou (`n` é a anotação dele, e pode ser '') }
 * "É outro" (`nb`: no plano, os gastos do banco; no lançamento, as contas, os outros lançamentos e, no que o dono lançou, os planos) passa ao par
 * seguinte, se houver. E o plano que nenhum gasto explica e parece uma conta: { plano, conta, ym, id: o do plano, sem `entry` } (DECISAO-1). A resposta é responderJaEntrou. Vale também com o banco desligado (KK-1). Na ordem do dia do plano; depois, na do dia do gasto.
 */
export function jaEntrou(estado) {
  const dia = (q) => (q.plan ? `0${estado.plan.find((p) => p.id === q.plan).d}` : `1${q.d}`), gs = leitura(estado);
  return gs.filter((g) => g.x && !g.dito && !g.depois && (g.plano || g.conta || g.mao)).map((g) => ({
    ...(g.plano ? { plan: g.plano.id } : g.conta ? { conta: g.conta.id, ym: g.conta.ym } : { mao: g.mao.id }), id: g.id, entry: g.x.id, d: g.d, v: g.v, n: g.n, g: g.x.g || '', dif: g.plano ? r2(g.v - alvoDoPlano(g.plano)) : g.conta ? r2(g.v - g.conta.v) : 0, ...(g.meu ? { meu: 1 } : {}),
  })).concat(gs.planos.map(({ p, k }) => ({ plano: p.id, conta: k.id, ym: k.ym, id: p.id, d: p.d, v: alvoDoPlano(p), n: p.name || '', g: p.g || '', dif: r2(alvoDoPlano(p) - k.v), meu: 1 }))).sort((a, b) => { const x = dia(a), y = dia(b); return x !== y ? (x < y ? -1 : 1) : (a.plan || a.id) < (b.plan || b.id) ? -1 : 1; });
}
/** O gasto do banco que parece este plano, e por isso o plano não está separado: { id, n, fila (espera na fila, e não já lançado) }, ou null. */
export function gastoDoPlano(estado, plan) { const g = leitura(estado).find((x) => x.plano?.id === plan); return g ? { id: g.id, n: g.n, fila: !g.x } : null; }
/** As contas do mês que um gasto, na fila ou já lançado, parece ter pago, à espera da resposta: Map de "id|AAAA-MM" para o id da pergunta. Enquanto isso, a tela não diz que venceram. */
export const contasEsperando = (estado) => new Map(leitura(estado).filter((g) => g.conta?.id && !g.dito && !g.depois).map((g) => [`${g.conta.id}|${g.conta.ym}`, g.id]));
/** Os lançamentos (ids) que são mesmo uma conta: o dono respondeu, e a conta existe e explica o gasto. */
export const naConta = (estado) => new Set(leitura(estado).filter((g) => g.x && g.dito && g.conta).map((g) => g.x.id));
/** Os lançamentos (ids) que o dono já disse que são o mesmo gasto de outra linha, depois de a conta dos dois sair do mês: não pesam nem esperam resposta (BIA-R1). */
export const repetidos = (estado) => new Set(leitura(estado).filter((g) => g.igual).map((g) => g.x.id));
/**
 * O estado com as contas `fixed` no lugar das de agora (o dono apagou, pausou ou mudou uma). O gasto do banco e o lançamento à mão que pareciam a mesma conta, sem resposta,
 * podem deixar de se parecer: o par fica anotado no lançamento do dono (`pm`: as transações), para o app seguir contando uma vez e perguntando "É o que já entrou?" (BIA-R1).
 */
export function trocaContas(estado, fixed) {
  const par = new Map(leitura(estado).filter((g) => g.par && g.x && !g.x.of && !g.nb.includes(g.par)).map((g) => [g.x, g.par]));
  return { ...estado, fixed, entries: par.size ? estado.entries.map((x) => (par.has(x) ? { ...x, pm: junta(x.pm, [par.get(x)]) } : x)) : estado.entries };
}
/**
 * A conta que o banco pagou (`visto`) e que já não tira nada do mês. O gasto continua sendo gasto, e volta a pesar:
 *   conta PAUSADA, ou que passou a valer em outros meses: vira lançamento do banco, sem pergunta, ligado a ela por `cta`: se ela voltar, o número de antes volta junto (RAFA-1);
 *   conta APAGADA que o dono também lançou à mão (`cta`): o mesmo, e pesa uma vez só (BIA-R1);
 *   conta apagada com um lançamento à mão parecido, sem resposta: volta para a fila e pergunta "é o mesmo?" (`pm`); sem nenhum, volta para a fila.
 * Só o que é da semana de `today` em diante. Paga em semana que já terminou, a conta segue tirando do mês o que foi pago (`fica`, em logic.js; RAFA-4):
 * a semana passada não muda, e o que falta do gasto sai das seguintes. Quem grava é setFixed; aqui se repara o que veio de outro aparelho. `estado.apagados`: ids com marca de exclusão; conta que
 * só ainda não chegou de outro aparelho não conta como apagada. Devolve o MESMO estado se não há nada.
 */
export function soltaDaConta(estado, today) {
  let e = estado; const { cfg, apagados } = estado, ws = cfg?.ws ?? 1, pagas = new Map(Object.values(docOf(estado.of).visto).filter((v) => v?.k === 'fx').map((v) => [v.r, v]));
  for (const x of estado.entries || []) { // num aparelho o banco pagou a conta; no outro, foi o lançamento do dono, com outro valor: vale o do banco
    const v = x.cta && !x.of && pagas.get(x.cta), f = v && e.fixed.find((y) => y?.id === x.cta.split('|')[0] && !y.x), ym = x.cta?.split('|')[1];
    if (f?.pv?.[ym] != null && f.paid?.[ym] === x.d && cents(f.pv[ym]) === cents(x.v) && cents(v.v) !== cents(x.v)) e = { ...e, fixed: payFixed(e.fixed, [{ id: f.id, ym, d: v.d, v: v.v, from: f.pf?.[ym] || v.d }]) };
  }
  if (!isDate(today)) return e; const limpas = semNomeVelho(e.fixed || [], today); if (e.fixed && limpas !== e.fixed) e = { ...e, fixed: limpas };
  const fixed = e.fixed || [];
  const viraLanc = (id, v, dono) => {
    const { [id]: _, ...visto } = docOf(e.of).visto, g = [dono?.g, ensinado(v.n, cfg), classify(v.n || '', cfg?.rules), 'outros'].find((x) => grupos(cfg).includes(x)) || grupos(cfg)[0], lista = e.entries || [];
    e = { ...e, of: { ...e.of, visto, fila: semId(docOf(e.of).fila, id) }, entries: lista.some((x) => x.of === id) ? lista : [...lista, { id: idDoBanco(id), d: v.d, v: v.v, g, n: v.n || '', t: 'out', of: id, ofa: v.a || 0, ...geracao(e.of), cta: v.r }] };
  };
  const doDono = (r, nb) => (e.entries || []).find((x) => x.cta === r && !x.of && !(nb || []).includes(x.id));
  // A conta foi apagada num aparelho, e o gasto voltou para a fila; no outro, o dono disse que o lançamento dele era ela (`fc`: a conta que o gasto pagou).
  for (const f of docOf(estado.of).fila) if (f.fc) { const m = doDono(f.fc, f.nb); if (m) viraLanc(f.id, { ...f, r: f.fc, a: 0 }, m); }
  for (const [id, v] of Object.entries(docOf(estado.of).visto)) {
    if (v?.k !== 'fx' || typeof v.r !== 'string' || weekStart(v.d, ws) < weekStart(today, ws)) continue;
    const [fid, ym] = v.r.split('|'), f = fixed.find((x) => x?.id === fid), some = f ? !!f.x : !!apagados?.has(fid);
    if ((!f && !some) || contaLigada(v.r, fixed) || (f?.kind === 'parcela' && f.inWeek && !f.off && installmentNo(f, ym) === 1)) continue; // a 1ª parcela da compra lançada já pesa no lançamento dela
    const dono = doDono(v.r); if (!some || dono) { viraLanc(id, v, dono); continue; }
    const perto = (x) => !x.of && !x.cta && x.t !== 'in' && !x.inst && !x.buy && isDate(x.d) && !(x.nb || []).includes(fid) && Math.abs(dayDiff(x.d, v.d)) <= FIX_TOL.days && Math.abs(cents(x.v) - cents(v.v)) <= cents(r2(Math.max(v.v * FIX_TOL.pct, FIX_TOL.abs)));
    let par = e.entries.filter((x) => !x.of && x.pm?.includes(id)); if (!par.length) par = e.entries.filter(perto).sort((a, b) => Math.abs(a.v - v.v) - Math.abs(b.v - v.v) || (a.id < b.id ? -1 : 1)).slice(0, 1);
    e = desfazer(e, id, { today }) || e;
    e = { ...e, entries: par.length ? e.entries.map((x) => (par.includes(x) && !x.pm?.includes(id) ? { ...x, pm: junta(x.pm, [id]) } : x)) : e.entries, of: { ...e.of, fila: e.of.fila.map((y) => { if (y.id !== id) return y; const { fx, ...z } = y; return par.length ? { ...z, m: 'dup', fc: v.r } : { ...y, fc: v.r }; }) } };
  }
  if (estado.entries) e = seguraPagas(e, today, ws);
  // O plano que o dono disse que era a conta: ela saiu do mês, ele volta a ficar separado; ela voltou, ele sai de novo (DECISAO-1).
  const vira = (p) => p.cta && !p.entry && isDate(p.d) && weekStart(p.d, ws) >= weekStart(today, ws) && !!p.skip !== !!contaLigada(p.cta, e.fixed || []);
  return (e.plan || []).some(vira) ? { ...e, plan: e.plan.map((p) => { if (!vira(p)) return p; const { skip, ...resto } = p; return skip ? resto : { ...resto, skip: true }; }) } : e;
}
/**
 * A resposta a "É o que já entrou?". `q`: uma pergunta de jaEntrou. `resp`: 'mesmo' ou 'outro' (os dois pesam, e a pergunta deste par não volta).
 * 'mesmo': o plano fecha com o valor pago, e o grupo do gasto não muda; a conta fica paga com o valor que veio (o Real aprende o nome), e o gasto
 * deixa de ser lançamento; do lançamento feito à mão fica o que o dono fez, ligado ao banco. O que o DONO lançou nunca sai: se é a conta, ele fica,
 * ligado a ela por `cta`, e a conta fica paga (se já estava, continua como estava). opts: { today, agora }.
 * Devolve o estado novo, ou null se a pergunta já não vale.
 */
export function responderJaEntrou(estado, q, resp, opts = {}) {
  const plan = estado.plan || [], entries = estado.entries || [], x = entries.find((y) => q?.id && (y.of || y.id) === q.id && (!q.entry || y.id === q.entry));
  if (q?.plano) { // o plano e a conta: "é o mesmo" o resolve sem lançamento, ligado a ela (`cta`: se ela sair do mês, ele volta; ver soltaDaConta)
    if (!['mesmo', 'outro'].includes(resp) || !leitura(estado).planos.some(({ p, k }) => p.id === q.plano && k.id === q.conta && k.ym === q.ym)) return null;
    return { ...estado, plan: plan.map((p) => (p.id !== q.plano ? p : resp === 'mesmo' ? { ...p, skip: true, cta: `${q.conta}|${q.ym}` } : { ...p, nc: junta(p.nc, [q.conta]) })) };
  }
  if (!x || !['mesmo', 'outro'].includes(resp)) return null;
  const solta = (p, y = {}) => { const { entry, ...resto } = p; return { ...resto, ...y }; };
  if (q.conta || q.mao) {
    const g = leitura(estado).find((y) => y.x === x), nega = (id) => ({ ...estado, entries: entries.map((y) => (y === x ? { ...x, nb: junta(x.nb, [id]) } : y)) }); if (!g || g.dito || (q.conta ? g.conta?.id !== q.conta || g.conta.ym !== q.ym : g.conta || g.mao?.id !== q.mao)) return null;
    if (x.cta && (!x.of || x.ofm)) { // dois lançamentos ligados à mesma conta, um em cada aparelho (LEO-9)
      if (resp === 'mesmo') return { ...estado, entries: entries.map((y) => (y === x ? { ...x, rep: 1 } : y)) };
      const { cta, ...solto } = x, e = nega(q.conta || q.mao), dela = entries.find((y) => y !== x && y.cta === cta);
      return { ...e, entries: e.entries.map((y) => (y.id === x.id ? { ...solto, nb: y.nb } : y)), fixed: dela ? contaSegue(estado, x, dela) : estado.fixed };
    }
    if (resp === 'outro') { const e = nega(q.conta || q.mao); return q.mao && x.cta && !g.mao.cta ? { ...e, entries: e.entries.map((y) => (y.id === q.mao ? { ...y, nb: junta(y.nb, [x.cta.split('|')[0]]) } : y)) } : e; } // o do banco era a conta que o dono pausou: o dele não é
    if (q.conta && g.meu) {
      const fixed = estado.fixed || [], paga = fixed.find((f) => f?.id === q.conta)?.paid?.[q.ym];
      return { ...estado, fixed: paga ? fixed : payFixed(fixed, [{ id: q.conta, ym: q.ym, d: x.d, v: x.v, from: chegouEm(estado.cfg, q.ym, x.d, opts.today) }]), entries: entries.map((y) => (y === x ? { ...x, cta: `${q.conta}|${q.ym}` } : y)) };
    }
    if (q.conta) { // o plano que este gasto fechava é a mesma conta: fica resolvido, sem lançamento
      return corrigir({ ...estado, plan: plan.map((p) => (p.entry === x.id ? solta(p, { skip: true }) : p)) }, x.of, { tipo: 'fixa', id: q.conta, ym: q.ym }, opts)?.estado || null;
    }
    const { pm, ...m } = g.mao, nb = junta(m.nb, x.nb), fica = x.ofm ? { ...x, ...(nb ? { nb } : {}), ...(m.cta && !x.cta ? { cta: m.cta } : {}) } : (({ nb: _n, nbu, ...b }) => ({ ...m, ...b, v: x.v, ...(nb ? { nb } : {}), ofm: 1, ...(m.plan || x.plan ? { plan: m.plan || x.plan } : {}) }))(camposDoBanco(x)), sai = x.ofm ? g.mao : x;
    return { ...estado, ...(m.cta && !x.ofm ? { fixed: contaSegue(estado, m, fica) } : {}), entries: entries.filter((y) => y !== sai).map((y) => (y.id === fica.id ? fica : y)), plan: plan.map((p) => (p.entry === sai.id ? { ...p, entry: fica.id } : p)) };
  }
  const p = plan.find((y) => y.id === q.plan);
  if (!p || !holds(p) || x.t === 'in' || x.plan || plan.some((y) => y.entry === x.id)) return null;
  if (resp === 'outro') return x.of && !x.ofm ? { ...estado, plan: naoEh(plan, [p.id], x.of) } : { ...estado, entries: entries.map((y) => (y === x ? { ...x, nb: junta(x.nb, [p.id]) } : y)) }; // no que é do dono a resposta fica no lançamento dele: "Apagar o que veio do banco" não a leva
  return { ...estado, plan: plan.map((y) => (y === p ? { ...y, entry: x.id } : y)), entries: entries.map((y) => (y === x ? { ...y, plan: p.src || 'livre' } : y)) };
}
/**
 * O que a semana de `start` a `end` precisa saber do banco (é o `ctx.conferir` de weekInfo). Vale para hoje, semana passada e fechamento:
 *   conferir: saídas da fila que são gasto (só falta o grupo, o valor ou de qual plano são): descontam do livre;
 *   fora: saídas cuja dúvida é "isto é gasto?" (ficam fora da conta, numa linha própria);
 *   n: quantos itens da fila caem na semana. Entrada na fila não soma em lugar nenhum;
 *   planos: só quando há: ids dos planos à espera de resposta, que não são separados;
 *   vale: só quando há: Map de lançamento do banco -> quanto ele pesa até a resposta, quando parece uma conta ou um lançamento feito à mão.
 */
export function bancoNaSemana(estado, start, end) {
  let conferir = 0, fora = 0, n = 0; const planos = new Set(), vale = new Map(), na = (d) => d >= start && d <= end;
  for (const f of docOf(estado.of).fila) if (na(f.d)) n++;
  for (const g of leitura(estado)) {
    if (g.x) { if (g.vale !== cents(g.v)) vale.set(g.x.id, g.vale / 100); } else if (na(g.d)) { conferir += g.conferir; fora += g.fora; }
    if (g.plano && na(g.d)) planos.add(g.plano.id);
  }
  for (const { p } of leitura(estado).planos) if (na(p.d)) planos.add(p.id);
  return { conferir: conferir / 100, fora: fora / 100, n, ...(planos.size ? { planos: [...planos] } : {}), ...(vale.size ? { vale } : {}) };
}
/** O mesmo para o mês `ym`, para o Mês (é o `ctx.conferirMes` de monthPace), que não separa dinheiro de plano: { conferir, vale? }. */
export const bancoNoMes = (estado, ym) => bancoNaSemana(estado, `${ym}-01`, `${ym}-31`);

/* ---------- 6. o que a tela precisa saber ---------- */

/** A atualização mais antiga entre as conexões que informam a hora, inclusive a que venceu: até quando TODOS os bancos estão contados. null se nenhuma informa. */
export function emDiaAte(conexoes) { return (conexoes || []).map((c) => c.bancoAtualizouEm).filter(Boolean).sort()[0] || null; }

/** O peso da fila numa semana, só com o documento do banco, os planos e as contas (bancoNaSemana sabe também dos lançamentos). */
export const filaNaSemana = (of, start, end, plan = [], fixed = []) => bancoNaSemana({ of, plan, fixed }, start, end);
/** O mesmo, no mês `ym`, em reais. */
export const filaNoMes = (of, ym, fixed = []) => filaNaSemana(of, `${ym}-01`, `${ym}-31`, [], fixed).conferir;

const CAMPOS_RESPOSTA = ['nb', 'nbu', 'cta', 'rep', 'gem', 'pm'], CAMPOS_BANCO = ['of', 'ofa', 'ofp', 'ofm', 'ofx', 'ofc', 'ofd', 'ofv', 'ofg']; // as respostas do dono valem também no lançamento só dele
/** Os campos que ligam um lançamento ao banco (id da transação, quando entrou e as marcas) e as respostas do dono sobre ele, para a edição não os perder (achado A2, KK-1). */
export function camposDoBanco(e) {
  const out = {};
  if (isObj(e)) for (const k of ehUuid(e.of) ? [...CAMPOS_BANCO, ...CAMPOS_RESPOSTA] : CAMPOS_RESPOSTA) if (e[k] != null && e[k] !== false) out[k] = e[k];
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
  const out = [], bom = (d) => !dia || d >= dia, naC = (estado.entries || []).some((x) => x.of && x.cta && !x.ofm) ? naConta(estado) : new Set(); // conta que o banco pagou, pausada e retomada: segue sendo a conta
  for (const x of estado.entries || []) if (x.of && !x.ofm && naC.has(x.id) && bom(x.ofd || x.d)) out.push({ id: x.of, d: x.d, o: x.ofd || x.d, v: x.v, n: x.n || '', tipo: 'fixa', dir: 'out', r: x.cta, pend: false, mexeu: false });
  else if (x.of && bom(x.ofd || x.d)) out.push({ id: x.of, d: x.d, o: x.ofd || x.d, v: x.v, n: x.n || '', tipo: x.ofm ? 'casa' : 'entra', dir: x.t === 'in' ? 'in' : 'out', g: x.g || '', pend: !!x.ofp, mexeu: !!x.ofd });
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
