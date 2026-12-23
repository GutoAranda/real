// Cópia de segurança do Real, sem tela e sem rede (testada em backup.test.js).
// A cópia é um JSON com a versão do formato e todos os documentos de real_docs, exatamente como estão guardados.
import { mkey, canon, isDate, isYm, MAX_MONEY, WAS_MAX, MAX_FILE, reservedKey, FIX_TO } from './logic.js';
import { OPS, MOTIVOS, VISTOS, NB_MAX, ehUuid } from './of.js';
import { marcaOk } from './conselheiro.js';

export const FORMATO = 1;

/* ---------- validador de documentos ---------- */
// Tudo que entra no Real vindo de fora passa por aqui: a cópia que a pessoa restaura (restaurar, abaixo), o que
// chega da conta e o que estava guardado no aparelho (app.js). Dado de fora vai parar na tela e nas contas; por isso
// cada campo conhecido tem formato fechado. Campo que o Real não conhece é mantido como veio e nunca é mostrado.

const DOC_ID = /^(cfg|fixed|goals|plan|of|m-\d{4}-(0[1-9]|1[0-2]))$/;
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const KINDS = ['conta', 'assinatura', 'parcela'];
const CORES = ['--g1', '--g2', '--g3', '--g4', '--g5', '--g6', '--g7', '--g8'];
const ORIGENS = ['aranda', 'manga', 'livre'];
const DESTINOS = ['next', 'goal', 'zero'];
const NOME = 200; // tamanho máximo de nome e anotação
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const falta = (v) => v === undefined || v === null;

/** Id de item ou de grupo: letras, números, _ e -, até 40 caracteres. */
export const idValido = (v) => typeof v === 'string' && ID.test(v);
/** Id de tarefa do Aranda: número inteiro positivo (a tabela `todos` usa bigint) ou texto no formato de id. */
export const idTarefa = (v) => idValido(v) || (Number.isSafeInteger(v) && v > 0);
const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const valor = (v) => num(v, 0, MAX_MONEY);
const texto = (v, max = NOME) => typeof v === 'string' && v.length <= max;
const ou = (v, ok) => falta(v) || ok(v); // campo opcional: ausente serve; presente, precisa estar certo
/** Mapa { chave: valor } em que toda chave e todo valor passam no teste. Devolve o motivo ou ''. */
const mapa = (m, chaveOk, valorOk, nome) => {
  if (falta(m)) return '';
  if (!isObj(m)) return `${nome} fora do formato`;
  for (const [k, v] of Object.entries(m)) if (!chaveOk(k) || !valorOk(v)) return `${nome} com registro fora do formato`;
  return '';
};
const primeiro = (...motivos) => motivos.find(Boolean) || '';

/** `was`: o que o item valia antes de cada troca à mão (ver setFixed, logic.js). `x`: item apagado, que ficou só para a conta das semanas passadas. */
const SO_WAS = { d: isDate, v: valor, off: (b) => typeof b === 'boolean', kind: (k) => KINDS.includes(k), first: isYm, end: isYm, n: (n) => num(n, 0, 420), v1: valor, inWeek: (b) => typeof b === 'boolean', target: valor, pm: valor, due: isDate, fica: (m) => !mapa(m, isYm, valor, '') };
const historia = (i, nome) => primeiro(
  !ou(i.was, (l) => Array.isArray(l) && l.length <= WAS_MAX && l.every((w) => isObj(w) && isDate(w.d) && Object.entries(w).every(([k, v]) => Object.hasOwn(SO_WAS, k) && SO_WAS[k](v)))) && `${nome} com histórico de valor fora do formato`,
  !ou(i.x, um) && `${nome} com marca de apagada fora do formato`);
/* Um conferente por tipo de item. Cada um devolve o motivo da recusa, ou '' se o item serve. */
const ITEM = {
  renda: (i) => primeiro(
    !ou(i.id, idValido) && 'renda com id fora do formato', !ou(i.name, texto) && 'renda com nome longo demais ou que não é texto',
    historia(i, 'renda'), !ou(i.v, valor) && 'renda com valor que não é número ou fora da faixa', !ou(i.day, (d) => num(d, 0, 31)) && 'renda com dia fora de 1 a 31'),
  grupo: (g) => primeiro(
    !idValido(g.id) && 'grupo com id fora do formato', !texto(g.name, 60) && 'grupo com nome longo demais ou que não é texto',
    !ou(g.c, (c) => CORES.includes(c)) && 'grupo com cor desconhecida'),
  aviso: (m) => (marcaOk(m) ? '' : 'marca de aviso fora do formato'), // só marcas de visto e desligado: campo a mais (um texto, por exemplo) é recusado
  fixa: (f) => primeiro(
    !idValido(f.id) && 'conta com id fora do formato', !KINDS.includes(f.kind) && 'conta de tipo desconhecido',
    [f.name, f.nm].some((x) => !ou(x, texto)) && 'conta com nome longo demais ou que não é texto', !valor(f.v) && 'conta com valor que não é número ou fora da faixa',
    !ou(f.day, (d) => num(d, 1, 31)) && 'conta com dia de vencimento fora de 1 a 31',
    !ou(f.first, (m) => m === '' || isYm(m)) && 'conta com mês de início que não é AAAA-MM', !ou(f.end, (m) => m === '' || isYm(m)) && 'conta com mês de fim que não é AAAA-MM',
    f.kind === 'parcela' && !ou(f.n, (n) => num(n, 1, 420)) && 'parcela com número de parcelas fora de 1 a 420',
    f.kind !== 'parcela' && !ou(f.n, (n) => num(n, 0, 420)) && 'conta com número de parcelas fora da faixa',
    !ou(f.total, valor) && 'parcela com total que não é número', !ou(f.v1, valor) && 'parcela com primeira parcela que não é número',
    historia(f, 'conta'), !ou(f.buy, idValido) && 'parcela com id de compra fora do formato',
    mapa(f.paid, isYm, isDate, 'conta com "pago"'), mapa(f.pv, isYm, valor, 'conta com valor pago'), mapa(f.pf, isYm, isDate, 'conta com o dia em que o valor pago chegou'), mapa(f.mao, isYm, um, 'conta com a marca de paga à mão'), mapa(f.fica, isYm, valor, 'conta com o que segue pesando depois de paga'), mapa(f.task, isYm, idTarefa, 'conta com tarefa')),
  meta: (g) => primeiro(
    !idValido(g.id) && 'meta com id fora do formato', !ou(g.name, texto) && 'meta com nome longo demais ou que não é texto',
    historia(g, 'meta'), !valor(g.target) && 'meta com valor que não é número ou fora da faixa', !ou(g.saved, valor) && 'meta com "já guardado" que não é número ou é negativo',
    !ou(g.pm, valor) && 'meta com valor por mês que não é número ou é negativo', !ou(g.due, (d) => d === '' || isDate(d)) && 'meta com prazo que não é uma data', !ou(g.ini, isYm) && 'meta com mês de criação que não é AAAA-MM',
    !ou(g.log, (l) => Array.isArray(l) && l.length <= 500 && l.every((x) => isObj(x) && isDate(x.d) && num(x.v, -MAX_MONEY, MAX_MONEY) && ou(x.wk, isDate))) && 'meta com histórico fora do formato'),
  plano: (p) => primeiro(
    !idValido(p.id) && 'planejado com id fora do formato', !ou(p.src, (s) => ORIGENS.includes(s)) && 'planejado de origem desconhecida',
    !ou(p.name, texto) && 'planejado com nome longo demais ou que não é texto', !isDate(p.d) && 'planejado com data que não existe',
    !ou(p.v, valor) && 'planejado com custo que não é número ou é negativo', !ou(p.spent, valor) && 'planejado com valor pago que não é número',
    !ou(p.g, (g) => g === '' || idValido(g)) && 'planejado com grupo fora do formato', !ou(p.n, (n) => num(n, 0, 9999)) && 'planejado com contagem fora da faixa',
    !ou(p.ref, p.src === 'manga' ? isDate : idTarefa) && 'planejado ligado a uma tarefa ou data fora do formato', !ou(p.entry, idValido) && 'planejado ligado a um lançamento fora do formato',
    !ou(p.nb, (l) => Array.isArray(l) && l.length <= NB_MAX && l.every(ehUuid)) && 'planejado com a lista de gastos do banco fora do formato', // nb: "é outro", em "É o que já entrou?" (of.js)
    !ou(p.nc, (l) => Array.isArray(l) && l.length <= NB_MAX && l.every(idValido)) && 'planejado com a lista de contas fora do formato', !ou(p.cta, contaMes) && 'planejado ligado a uma conta fora do formato', // "É outro" e "É o mesmo" entre plano e conta (DECISAO-1)
    !ou(p.so, idValido) && 'planejado com a marca do lançamento de que se soltou fora do formato',
    ['fe', 'se', 'nbu'].some((k) => !ou(p[k], carimboOk)) && 'planejado com a hora em que fechou, se soltou ou foi respondido fora do formato', // ver stampDoc, em logic.js
    !ou(p.adj, (a) => a === 1 || a === true) && 'planejado com marca de ajuste à mão fora do formato'), // adj: ida ao mercado com valor ajustado à mão
  lancamento: (e, ym) => primeiro(
    !idValido(e.id) && 'lançamento com id fora do formato', (!isDate(e.d) || mkey(e.d) !== ym) && 'lançamento com data que não existe ou fora do mês',
    !valor(e.v) && 'lançamento com valor que não é número ou fora da faixa', !ou(e.t, (t) => t === 'in' || t === 'out') && 'lançamento que não é gasto nem entrada',
    !ou(e.g, (g) => g === '' || idValido(g)) && 'lançamento com grupo fora do formato', !ou(e.n, texto) && 'lançamento com anotação longa demais ou que não é texto',
    !ou(e.plan, (s) => ORIGENS.includes(s)) && 'lançamento de origem desconhecida', !ou(e.inst, idValido) && 'lançamento ligado a uma parcela fora do formato',
    !ou(e.buy, idValido) && 'lançamento com id de compra fora do formato',
    // Open Finance: id da transação no banco, quando entrou, e as marcas pendente, casado com lançamento à mão e "não conferir mais".
    !ou(e.of, ehUuid) && 'lançamento com id do banco fora do formato', !ou(e.ofa, carimbo) && 'lançamento com hora de entrada fora do formato',
    ['ofp', 'ofm', 'ofx'].some((k) => !ou(e[k], um)) && 'lançamento com marca do banco fora do formato', !ou(e.ofc, (r) => REF12.test(r)) && 'lançamento com conta do banco fora do formato',
    !ou(e.nb, outros) && 'lançamento com a lista do que não é ele fora do formato', !ou(e.nbu, carimboOk) && 'lançamento com a hora da resposta fora do formato', !ou(e.cta, contaMes) && 'lançamento ligado a uma conta fora do formato', !ou(e.rep, um) && 'lançamento com a marca de repetido fora do formato', !ou(e.gem, ehUuid) && 'lançamento parecido com um do banco fora do formato', !ou(e.pm, (l) => Array.isArray(l) && l.length <= NB_MAX && l.every(ehUuid)) && 'lançamento com a lista do que pode ser ele fora do formato', // "É outro", em "É o que já entrou?"
    !ou(e.ofg, carimboOk) && 'lançamento com a vez do banco fora do formato', !ou(e.ofd, isDate) && 'lançamento com o dia do banco fora do formato', !ou(e.ofv, (v) => valor(v) && v > 0) && 'lançamento com o valor do banco fora do formato'),
  // Item da fila de conferência do Open Finance (documento `of`): a transação e as pistas, enquanto espera a resposta.
  fila: (f) => primeiro(
    !ehUuid(f.id) && 'item da fila com id fora do formato', !isDate(f.d) && 'item da fila com data que não existe',
    !(valor(f.v) && f.v > 0) && 'item da fila com valor que não é número ou fora da faixa', f.t !== 'in' && f.t !== 'out' && 'item da fila que não é gasto nem entrada',
    !texto(f.n) && 'item da fila com descrição longa demais ou que não é texto', !Object.hasOwn(MOTIVOS, f.m) && 'item da fila com motivo desconhecido',
    !ou(f.ref, (r) => r === '' || REF12.test(r)) && 'item da fila com conta fora do formato', !ou(f.tp, (t) => t === 'conta' || t === 'cartao') && 'item da fila com tipo de conta desconhecido',
    !ou(f.st, (t) => t === 'ok' || t === 'pend') && 'item da fila com situação desconhecida', !ou(f.op, (o) => OPS.includes(o)) && 'item da fila com operação desconhecida',
    !((falta(f.pn) && falta(f.pd)) || (Number.isInteger(f.pn) && Number.isInteger(f.pd) && f.pn >= 1 && f.pd >= 2 && f.pn <= f.pd && f.pd <= 420)) && 'item da fila com parcela fora do formato',
    ['meu', 'amb', 'fx', 'nd'].some((k) => !ou(f[k], um)) && 'item da fila com marca fora do formato',
    !ou(f.nb, outros) && 'item da fila com a lista do que não é ele fora do formato', !ou(f.nbu, carimboOk) && 'item da fila com a hora da resposta fora do formato',
    !ou(f.bd, isDate) && 'item da fila com o dia do banco fora do formato', !ou(f.p, idValido) && 'item da fila ligado a um planejado fora do formato',
    !ou(f.fi, idValido) && 'item da fila ligado a uma conta fora do formato', !ou(f.fc, contaMes) && 'item da fila com a conta que ele pagou fora do formato'),
};
/** Ids de contas e lançamentos que o dono disse que não são este gasto (`nb`, em of.js). */
const outros = (l) => Array.isArray(l) && l.length <= NB_MAX && l.every(idValido);
const contaMes = (v) => { const [id, ym, ...mais] = typeof v === 'string' ? v.split('|') : []; return idValido(id) && isYm(ym) && !mais.length; }; // `cta`: "id da conta|AAAA-MM"
const carimboOk = (v) => num(v, 0, 1e15);
const REF12 = /^[0-9a-f]{12}$/, ISO_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const um = (v) => v === 1 || v === true;
const instante = (v) => typeof v === 'string' && ISO_MS.test(v) && Number.isFinite(Date.parse(v));
const anotacao = (v) => isObj(v) && isDate(v.d) && valor(v.v) && VISTOS.includes(v.k) && ou(v.n, (n) => texto(n, 80)) && ou(v.a, carimbo) && ou(v.r, (r) => texto(r, 90)) && ou(v.g, (g) => g === '' || idValido(g)) && ou(v.c, um) && ou(v.e, um) && ou(v.pa, isDate) && ou(v.pv0, (x) => valor(x) && x > 0) && ou(v.pf0, isDate);
/* Campos do documento `of` que não são lista: [campo, serve?, motivo] e os mapas [campo, chave serve?, valor serve?, nome]. */
const CAMPOS_OF = [
  ['ini', (v) => v === '' || isDate(v), 'a data de início do banco não é uma data'], ['ate', (v) => v === '' || instante(v), 'a hora da última atualização do banco está fora do formato'],
  ['car', um, 'a marca de cartão ligado está fora do formato'], ['bus', (v) => carimbo(v), 'a hora da última busca está fora do formato'],
  ['apg', carimboOk, 'a hora em que o banco foi apagado está fora do formato'], ['adi', (v) => v === '' || isDate(v), 'o dia de "Esperar mais" não é uma data'], ['avi', um, 'a marca do aviso de primeiro uso está fora do formato'],
];
const MAPAS_OF = [
  ['cur', (k) => REF12.test(k), instante, 'a lista de carimbos do banco'], ['topo', (k) => REF12.test(k), instante, 'a lista de carimbos em andamento'],
  ['cont', (k) => REF12.test(k), (v) => typeof v === 'string' && /^[A-Za-z0-9+/=_-]{1,400}$/.test(v), 'a lista de continuações da busca'],
  ['visto', ehUuid, anotacao, 'a lista do que veio do banco e não é lançamento'], ['esp', ehUuid, isDate, 'a lista de agendamentos'],
  ['rend', (k) => chaveRegra(k), idValido, 'a lista de rendas reconhecidas'], ['nao', (k) => chaveRegra(k), (v) => ['tr', 'fa', 'ig'].includes(v), 'a lista do que não é gasto'],
  ['plc', isYm, (v) => Array.isArray(v) && (v.length === 2 || v.length === 3) && v.every((n) => Number.isInteger(n) && n >= 0 && n <= 1e6), 'o placar'],
];
const LISTAS = { cfg: { income: 'renda', groups: 'grupo', avisos: 'aviso' }, fixed: { items: 'fixa' }, goals: { items: 'meta' }, plan: { items: 'plano' }, of: { fila: 'fila' } };
const OBRIGATORIA = { fixed: 'items', goals: 'items', plan: 'items' };
const fechamento = (c) => c === null || (isObj(c) && DESTINOS.includes(c.to) && ou(c.v, (v) => num(v, -1e9, 1e9)) && ou(c.at, isDate) && ou(c.goal, idValido));
const chaveRegra = (k) => typeof k === 'string' && k.length <= 200 && !reservedKey(k); // nunca um nome interno do JavaScript
/* Campos de cfg que não são lista: [campo, serve?, motivo]. */
const CAMPOS_CFG = [
  ['ws', (v) => Number.isInteger(v) && v >= 0 && v <= 6, 'o dia em que a semana começa está fora de 0 a 6'],
  ['market', valor, 'o valor típico do mercado não é número ou está fora da faixa'],
  ['uso', isDate, 'o dia em que o uso começou não é uma data'],
  ['tut', (v) => v === 1, 'a marca de que o tutorial foi visto está fora do formato'],
  ['semc', (v) => v === 1, 'a resposta “Não tenho contas” está fora do formato'],
];
const MAPAS_CFG = [
  ['rules', chaveRegra, (v) => v === null || idValido(v), 'a lista de grupos lembrados'],
  ['fixAlias', chaveRegra, (v) => v === null || idValido(v), 'a lista de contas lembradas'],
  ['closes', isDate, fechamento, 'a lista de semanas fechadas'],
  ['over', isDate, (v) => v === null || FIX_TO.includes(v), 'a lista de escolhas das semanas que passaram do valor'],
];
const carimbo = carimboOk;

/**
 * Confere um documento (id e conteúdo) vindo de fora. Não altera `d`. Devolve { erro, doc, fora }:
 * - erro: por que o documento inteiro não serve ('' = serve). Com erro, `doc` é null.
 * - doc: o documento sem o que estava fora do formato (itens de lista, registros de mapa, campos soltos).
 *        Se nada estava errado, é o próprio `d`.
 * - fora: [{ onde, id, motivo }] com cada coisa retirada. Vazio = documento inteiro certo.
 * Quem restaura uma cópia recusa a cópia toda se houver erro ou algo em `fora` (restaurar). Quem lê a conta ou o
 * aparelho usa `doc`, descarta o que está em `fora` e segue (app.js): um item ruim não derruba o app.
 * Regra à parte: cfg precisa de pelo menos um grupo. Lista de grupos vazia (ou toda inválida) entra em `fora` e o
 * campo sai de `doc`; quem lê usa os grupos de fábrica.
 */
export function conferirDoc(id, d) {
  const nao = (erro) => ({ erro, doc: null, fora: [] });
  if (typeof id !== 'string' || !DOC_ID.test(id)) return nao('documento que o Real não conhece');
  if (!isObj(d)) return nao('não é um objeto');
  const fora = [], doc = { ...d }, tira = (onde, motivo, quem = '') => fora.push({ onde, id: idValido(quem) ? quem : '', motivo });
  const ym = id.startsWith('m-') ? id.slice(2) : null;
  const listas = ym ? { entries: 'lancamento' } : LISTAS[id];
  const obrig = ym ? 'entries' : OBRIGATORIA[id];
  if (obrig && !Array.isArray(d[obrig])) return nao(ym ? 'a lista de lançamentos está fora do formato' : 'a lista de itens está fora do formato');
  for (const [campo, tipo] of Object.entries(listas)) {
    const l = d[campo];
    if (l === undefined) continue;
    if (!Array.isArray(l)) { if (id !== 'cfg' && id !== 'of') return nao('a lista de itens está fora do formato'); tira(campo, `a lista de ${campo === 'groups' ? 'grupos' : campo === 'avisos' ? 'marcas dos avisos' : campo === 'fila' ? 'conferência do banco' : 'rendas'} está fora do formato`); delete doc[campo]; continue; }
    const vistos = new Set();
    doc[campo] = l.filter((it) => {
      const motivo = !isObj(it) ? 'item que não é um objeto' : primeiro(ITEM[tipo](it, ym), !ou(it.u, carimbo) && 'item com carimbo de sincronização fora do formato', it.id != null && vistos.has(it.id) && 'dois itens com o mesmo id');
      if (motivo) { tira(campo, `há ${motivo}`, it?.id); return false; }
      if (it.id != null) vistos.add(it.id);
      return true;
    });
    if (doc[campo].length === l.length) doc[campo] = l;
  }
  if (id === 'cfg') {
    if (d.groups !== undefined && !(doc.groups || []).length) { if (Array.isArray(d.groups) && !d.groups.length) tira('groups', 'a lista de grupos está vazia: precisa de pelo menos um grupo'); delete doc.groups; }
    for (const [campo, ok, motivo] of CAMPOS_CFG) if (!ou(d[campo], ok)) { tira(campo, motivo); delete doc[campo]; }
    for (const [campo, chaveOk, valorOk, nome] of MAPAS_CFG) {
      const m = d[campo];
      if (falta(m)) continue;
      if (!isObj(m)) { tira(campo, `${nome} está fora do formato`); delete doc[campo]; continue; }
      const ruins = Object.keys(m).filter((k) => !chaveOk(k) || !valorOk(m[k]));
      if (!ruins.length) continue;
      tira(campo, `${nome} tem ${ruins.length === 1 ? 'um registro' : `${ruins.length} registros`} fora do formato`);
      doc[campo] = Object.fromEntries(Object.entries(m).filter(([k]) => !ruins.includes(k)));
    }
  }
  if (id === 'of') {
    for (const [campo, ok, motivo] of CAMPOS_OF) if (!ou(d[campo], ok)) { tira(campo, motivo); delete doc[campo]; }
    for (const [campo, chaveOk, valorOk, nome] of MAPAS_OF) {
      const m = d[campo];
      if (falta(m)) continue;
      if (!isObj(m)) { tira(campo, `${nome} está fora do formato`); delete doc[campo]; continue; }
      const ruins = Object.keys(m).filter((k) => reservedKey(k) || !chaveOk(k) || !valorOk(m[k]));
      if (!ruins.length) continue;
      tira(campo, `${nome} tem ${ruins.length === 1 ? 'um registro' : `${ruins.length} registros`} fora do formato`);
      doc[campo] = Object.fromEntries(Object.entries(m).filter(([k]) => !ruins.includes(k)));
    }
  }
  // Carimbos da sincronização (ver logic.js): u, del { id: ms }, fu { campo: ms }.
  if (!ou(d.u, carimbo)) { tira('u', 'o carimbo de sincronização está fora do formato'); delete doc.u; }
  for (const [campo, chaveOk] of [['del', (k) => ID.test(k)], ['fu', (k) => /^[A-Za-z]{1,40}$/.test(k)]]) {
    const m = d[campo];
    if (falta(m)) continue;
    if (!isObj(m) || Object.entries(m).some(([k, v]) => !chaveOk(k) || !carimbo(v))) {
      tira(campo, 'as marcas de sincronização estão fora do formato');
      if (isObj(m)) doc[campo] = Object.fromEntries(Object.entries(m).filter(([k, v]) => chaveOk(k) && carimbo(v))); else delete doc[campo];
    }
  }
  return { erro: '', doc: fora.length ? doc : d, fora };
}

/**
 * Texto da cópia. docs: { id do documento: conteúdo } (cfg, fixed, goals, plan e um m-AAAA-MM por mês).
 * Documento vazio (null) fica de fora. `quando`: data e hora em ISO, só informativa.
 */
export function exportarTudo(docs, { quando = '' } = {}) {
  const out = {};
  for (const id of Object.keys(docs || {}).sort()) if (docs[id] != null) out[id] = docs[id];
  return JSON.stringify({ app: 'real', formato: FORMATO, feito: quando, docs: out }, null, 1);
}

/**
 * Lê e confere o texto de uma cópia. Não altera nada: devolve { ok: true, docs, feito } para quem chamou aplicar,
 * ou { ok: false, erro } com a mensagem para a pessoa. Tudo é conferido antes de qualquer coisa ser trocada:
 * um único item fora do formato (ver conferirDoc) recusa a cópia inteira.
 */
export function restaurar(texto) {
  const nao = (erro) => ({ ok: false, erro });
  if (String(texto ?? '').length > MAX_FILE) return nao('Esse arquivo é grande demais para ser uma cópia do Real (o limite é 10 MB). Nada foi alterado.');
  let o;
  try { o = JSON.parse(String(texto ?? '').replace(/^\uFEFF/, '')); } catch (e) { return nao('Este arquivo não é uma cópia do Real: não dá para ler o conteúdo.'); }
  if (!isObj(o) || o.app !== 'real') return nao('Este arquivo não é uma cópia de segurança do Real.');
  if (!Number.isInteger(o.formato) || o.formato < 1) return nao('Esta cópia está incompleta e não dá para usar. Nada foi alterado.');
  if (o.formato > FORMATO) return nao('Esta cópia foi feita por uma versão mais nova do Real. Atualize o app e tente de novo. Nada foi alterado.');
  if (!isObj(o.docs)) return nao('Esta cópia está incompleta e não dá para usar. Nada foi alterado.');
  const docs = {};
  for (const id of Object.keys(o.docs)) {
    if (!DOC_ID.test(id)) return nao('Esta cópia tem algo que o Real não conhece, e por isso não entra. Nada foi alterado.');
    const c = conferirDoc(id, o.docs[id]);
    if (c.erro || c.fora.length) return nao('Esta cópia está com defeito e não dá para usar. Tente outro arquivo. Nada foi alterado.'); // o motivo técnico não vai para a tela (F3)
    // Dois grupos com o mesmo nome: a tela não deixa criar (não diferencia maiúsculas nem espaços nas pontas) e a cópia também não entra.
    if (id === 'cfg' && Array.isArray(o.docs[id].groups)) {
      const nomes = o.docs[id].groups.map((g) => String(g.name).trim().toLocaleLowerCase('pt-BR'));
      if (new Set(nomes).size !== nomes.length) return nao('A cópia tem dois grupos de gasto com o mesmo nome. Nada foi alterado.');
    }
    docs[id] = o.docs[id];
  }
  if (!Object.keys(docs).length) return nao('A cópia está vazia. Nada foi alterado.');
  return { ok: true, docs, feito: typeof o.feito === 'string' ? o.feito : '' };
}

/**
 * O estado depois de restaurar: cada documento da cópia substitui o atual; mês e lista que existem hoje e não estão
 * na cópia ficam vazios (o estado passa a ser o da cópia); a configuração atual é mantida se a cópia não trouxer uma.
 * Não altera `atual`. Devolve só os documentos que precisam ser gravados.
 */
export function aplicarCopia(atual, docs) {
  const out = {};
  for (const [id, d] of Object.entries(docs)) if (!atual?.[id] || canon(atual[id]) !== canon(d)) out[id] = JSON.parse(JSON.stringify(d));
  for (const id of Object.keys(atual || {})) {
    if (id in docs || atual[id] == null || id === 'cfg') continue;
    const vazio = id.startsWith('m-') ? { entries: [] } : { items: [] };
    if ((atual[id].entries || atual[id].items || []).length) out[id] = vazio;
  }
  return out;
}

/* ---------- CSV dos lançamentos ---------- */

// Texto que começa com =, +, - ou @ seria lido como fórmula pela planilha; a anotação pode vir do extrato do banco.
const cel = (s) => { let t = String(s ?? '').replace(/[\r\n\t]+/g, ' '); if (/^[=+\-@]/.test(t)) t = `'${t}`; return /[";]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

/**
 * Lançamentos de um período em CSV para planilha (ponto e vírgula, vírgula decimal, data AAAA-MM-DD, com BOM).
 * de/ate: AAAA-MM-DD, inclusivos; sem eles, tudo. grupos: [{ id, name }] para escrever o nome do grupo.
 */
export function lancamentosCsv(entries, { de = '', ate = '', grupos = [] } = {}) {
  const nome = new Map(grupos.map((g) => [g.id, g.name]));
  const linhas = (entries || [])
    .filter((e) => (!de || e.d >= de) && (!ate || e.d <= ate))
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : String(a.id) < String(b.id) ? -1 : 1))
    .map((e) => [e.d, e.t === 'in' ? 'entrada' : 'gasto', Number(e.v || 0).toFixed(2).replace('.', ','), e.t === 'in' ? '' : cel(nome.get(e.g) ?? e.g ?? ''), cel(e.n), e.x ? 'extrato' : e.plan ? `planejado (${e.plan})` : 'manual'].join(';'));
  return `\uFEFF${['data;tipo;valor;grupo;anotação;origem', ...linhas].join('\r\n')}\r\n`;
}
