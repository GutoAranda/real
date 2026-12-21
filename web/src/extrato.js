// Leitura de extrato (CSV ou OFX) feita no próprio aparelho: o arquivo não é enviado a lugar nenhum.
// Do extrato só saem data, valor, sentido (saída ou entrada) e descrição.
import { parseMoney, r2, mkey, addMonths, dayDiff, fixedIn, dueDate, isDate } from './logic.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Lê a data de uma linha de extrato. Devolve { d: 'AAAA-MM-DD' } ou { erro: motivo }.
 * Formatos: "31/12/2026", "31-12-26", "31.12.2026" (sempre dia/mês, como os bancos daqui escrevem), "2026-12-31"
 * e "20261231..." (OFX). O dia e o mês são conferidos de verdade: 31/02, 45/99 e 12/21 não existem e não são
 * "consertados" (12/21 não vira 21 de dezembro: num arquivo dia/mês isso seria adivinhar).
 */
export function readDate(s) {
  const t = String(s ?? '').trim(), show = t.slice(0, 20).replace(/[^\d/.\- :T]/g, '?');
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?!\d)/) || t.match(/^(\d{4})(\d{2})(\d{2})/), d = null;
  if (m) d = `${m[1]}-${m[2]}-${m[3]}`;
  else if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/))) d = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (!d) return { erro: t ? `Data que não deu para ler: ${show}` : 'Linha sem data' };
  if (!isDate(d) || d < '1990-01-01' || d > '2100-12-31') return { erro: `Data que não existe: ${show}` };
  return { d };
}
/** Data em AAAA-MM-DD, ou null se o texto não é uma data que existe. Ver readDate. */
export const parseDate = (s) => readDate(s).d ?? null;

/** Separa uma linha de CSV respeitando aspas. */
export function splitCsv(line, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === sep) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

const COLS = {
  date: ['data', 'date', 'data lancamento', 'data do lancamento', 'data movimento', 'dt'],
  value: ['valor', 'amount', 'value', 'valor (r$)', 'valor r$', 'quantia'],
  desc: ['descricao', 'description', 'title', 'historico', 'lancamento', 'lancamentos', 'estabelecimento', 'memo', 'detalhes'],
};

/**
 * CSV de banco ou de cartão. Devolve [{ d, v, dir: 'out' | 'in', desc }].
 * Extrato de conta: valor negativo é saída. Fatura de cartão (coluna "title"/"category" ou sem nenhum negativo): positivo é gasto.
 * Linha com data impossível ou valor ilegível NÃO some nem é adivinhada: volta com `invalida` (o motivo, em texto para
 * a pessoa) e `d: null`, para a conferência mostrar. Ela nunca vira lançamento (ver prepare e importPlan).
 * Linha sem data nenhuma (totais, rodapé), de saldo ou de valor zero continua sendo ignorada.
 */
export function parseCsv(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = [';', '\t', ','].map((s) => [s, lines[0].split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = lines.map((l) => splitCsv(l, sep));
  const hi = rows.findIndex((r) => r.some((c) => COLS.date.includes(norm(c))) && r.some((c) => COLS.value.includes(norm(c))));
  if (hi < 0) return [];
  const head = rows[hi].map(norm);
  const col = (names) => head.findIndex((h) => names.includes(h));
  const [cd, cv, cx] = [col(COLS.date), col(COLS.value), col(COLS.desc)];
  const card = head.includes('title') || head.includes('category') || head.includes('categoria');
  const raw = [];
  for (const r of rows.slice(hi + 1)) {
    const dt = readDate(r[cd]), v = parseMoney(r[cv] ?? '');
    const desc = (cx >= 0 ? r[cx] ?? '' : r.filter((_, i) => i !== cd && i !== cv).join(' ')).replace(/\s+/g, ' ').trim();
    if (!/\d/.test(r[cd] ?? '') || v === 0 || /^saldo\b/i.test(desc)) continue; // sem data, sem valor ou linha de saldo
    const invalida = dt.erro || (v == null ? (/\d/.test(r[cv] ?? '') ? 'Valor que não deu para ler' : '') : '');
    if (v == null && !invalida) continue; // célula de valor vazia: não é movimento
    raw.push({ d: dt.d ?? null, v: v ?? 0, desc, ...(invalida ? { invalida } : {}) });
  }
  const positiveIsOut = card || !raw.some((r) => r.v < 0);
  return raw.map(({ v, ...r }) => ({ ...r, v: r2(Math.abs(v)), dir: (v > 0) === positiveIsOut ? 'out' : 'in' }));
}

/** OFX (o formato "Money" que os bancos exportam). Data impossível volta como linha `invalida`, igual ao CSV. */
export function parseOfx(text) {
  const out = [];
  for (const block of String(text).split(/<STMTTRN>/i).slice(1)) {
    const tag = (t) => (block.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i'))?.[1] ?? '').trim();
    const dt = readDate(tag('DTPOSTED')); const v = parseFloat(tag('TRNAMT').replace(',', '.'));
    const desc = (tag('MEMO') || tag('NAME')).replace(/\s+/g, ' ');
    if (!Number.isFinite(v) || !v || /^saldo\b/i.test(desc) || (dt.erro && !tag('DTPOSTED'))) continue;
    out.push({ d: dt.d ?? null, v: r2(Math.abs(v)), dir: v < 0 ? 'out' : 'in', desc, ...(dt.erro ? { invalida: dt.erro } : {}) });
  }
  return out;
}

export const parseStatement = (text) => (/<OFX>|<STMTTRN>/i.test(text) ? parseOfx(text) : parseCsv(text));

/** Tamanho máximo da chave de uma regra lembrada. */
export const RULE_MAX = 40;
const fullKey = (desc) => norm(desc).replace(/[\d/.*-]+/g, ' ').replace(/\s+/g, ' ').trim();
/**
 * Chave da descrição para lembrar o grupo: sem acento, números, datas e pontuação, em minúsculas e com no máximo
 * 40 caracteres ("PIX QRS UBER DO BRA07/10" -> "pix qrs uber do bra"). É o que fica guardado em cfg.rules e cfg.fixAlias.
 */
export const ruleKey = (desc) => fullKey(desc).slice(0, RULE_MAX).trim();

// Palavras que costumam indicar o grupo. As regras aprendidas com as suas escolhas vêm antes destas.
const HINTS = [
  ['transporte', /\b(uber|99 ?(tecnolog|app|pop|taxi)|taxi|metro|cptm|sptrans|bilhete|posto|combust|estacion|pedagio|sem parar)/],
  ['comida', /\b(ifood|99 ?food|keeta|rappi|restaur|lanch|pizz|padaria|pastel|cafe|bar\b|burger|sushi|cantina|adega|acai)/],
  ['mercado', /\b(mercado|superm|supermerc|atacad|assai|carrefour|pao de acucar|hortifruti|sacolao|acougue|feira)/],
  ['saude', /\b(droga|farmac|drogaria|clinica|laborat|hospital|dentista|academia|smart ?fit)/],
  ['casa', /\b(aluguel|condominio|energia|enel|sabesp|gas\b|internet|vivo|claro|tim\b)/],
  ['lazer', /\b(cinema|ingresso|spotify|netflix|prime video|disney|steam|show|teatro)/],
  ['compras', /\b(amazon|mercado ?livre|shopee|magalu|shein|renner|loja)/],
];

/** Grupo sugerido para uma descrição: regra aprendida, depois palavra conhecida, senão "outros". */
export function classify(desc, rules = {}) {
  const key = ruleKey(desc), old = fullKey(desc); // `old`: regra aprendida antes do limite de 40 caracteres
  if (rules[key]) return rules[key];
  if (old !== key && rules[old]) return rules[old];
  return HINTS.find(([, re]) => re.test(key))?.[0] ?? 'outros';
}

/* ---------- regras lembradas, sob controle da pessoa ---------- */

// Sinais de que quem recebeu é uma empresa, e não uma pessoa.
const EMPRESA = /\b(ltda|eireli|epp|mei|cia|comercio|comercial|servicos|pagamentos|industria|distribuidora|supermercados?|restaurante|farmacia|posto|loja|qrs)\b/;
/**
 * A linha é um PIX ou uma transferência para uma pessoa? Dessas o Real não aprende regra: a chave guardaria o nome
 * de alguém, e o mesmo nome não diz o grupo do gasto. Na dúvida (PIX sem sinal de empresa), trata como pessoa.
 * PIX para loja conhecida ("PIX QRS UBER", "PIX Padaria ...") continua ensinando.
 */
export function personTransfer(desc) {
  const k = fullKey(desc);
  if (!/\b(pix|ted|doc|tev|transf|transferencia|transferencias|transf\w+)\b/.test(k)) return false;
  return !(EMPRESA.test(k) || HINTS.some(([, re]) => re.test(k)));
}
/** As regras que valem hoje, em ordem alfabética: [{ key, g }]. Regra apagada (marcada com null) não aparece. */
export const listRules = (rules = {}) => Object.entries(rules || {}).filter(([, g]) => g != null && g !== '').map(([key, g]) => ({ key, g })).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
/**
 * Apaga uma regra. Devolve um mapa novo em que a chave fica marcada com null: a marca é o que impede a regra de
 * voltar pelo outro aparelho na sincronização (mapas são unidos; ver mergeDoc). Serve também para cfg.fixAlias.
 */
export const removeRule = (rules = {}, key) => (key in (rules || {}) ? { ...rules, [key]: null } : { ...rules });
/** Apaga todas as regras (todas as chaves ficam marcadas com null). Serve também para cfg.fixAlias. */
export const clearRules = (rules = {}) => Object.fromEntries(Object.keys(rules || {}).map((k) => [k, null]));
/**
 * Arruma o mapa de regras guardado: chave antiga com mais de 40 caracteres é trocada pela cortada, e regra de PIX
 * ou transferência para pessoa é apagada. O que sai fica marcado com null. Não altera o que recebe.
 */
export function tidyRules(rules = {}) {
  const out = { ...rules };
  for (const [k, g] of Object.entries(rules || {})) {
    if (g == null) continue;
    const nk = ruleKey(k);
    if (personTransfer(k) || !nk) out[k] = null;
    else if (nk !== k) { out[k] = null; if (out[nk] == null) out[nk] = g; }
  }
  return out;
}

/** Lançamento já existente que parece ser a mesma linha do extrato: mesmo valor, até 3 dias de diferença. */
export function findDup(row, entries, used = new Set()) {
  const t = Date.parse(row.d);
  return entries.find((e) => !used.has(e.id) && (e.t === 'in') === (row.dir === 'in') && Math.abs(e.v - row.v) < 0.005 && Math.abs(Date.parse(e.d) - t) <= 3 * 864e5) ?? null;
}

/* ---------- extrato x fixas ---------- */

// Palavras que aparecem em quase toda linha de extrato ou nome de conta e por isso não identificam nada.
const VAGAS = new Set(['pagamento', 'pagto', 'pag', 'pgto', 'conta', 'contas', 'debito', 'deb', 'credito', 'automatico', 'aut', 'compra', 'pix', 'ted', 'doc', 'boleto', 'fatura', 'mensalidade', 'parcela', 'transferencia', 'enviada', 'enviado', 'para', 'por', 'com', 'dos', 'das', 'the']);
/** Palavras que identificam um nome ou uma descrição: sem acento, sem número, com 3 letras ou mais e fora da lista de vagas. */
export const words = (s) => norm(s).split(/[^a-z]+/).filter((w) => w.length >= 3 && !VAGAS.has(w));

export const FIX_TOL = { pct: 0.05, abs: 2, days: 5 };

/**
 * Fixa do mês que esta linha de saída parece pagar. Casa por três sinais ao mesmo tempo:
 * valor (diferença de até 5% ou R$ 2, o que for maior), dia (até 5 dias do vencimento, antes ou depois,
 * inclusive virando o mês) e nome (ao menos uma palavra em comum).
 * Devolve { id, ym, name, due, v, paid } ou null. `paid` = a fixa já estava marcada como paga nesse mês:
 * a linha é o mesmo pagamento e também não deve virar gasto. Entre várias candidatas, prefere a não paga,
 * depois o valor mais próximo, depois o dia mais próximo. `used` evita casar duas linhas com a mesma fixa do mês.
 * opts.alias: { chave da descrição (ruleKey): id da fixa } aprendido quando a pessoa liga uma linha a uma fixa à mão;
 * vale no lugar da palavra em comum (ex.: fixa "Luz" paga a "ENEL DISTRIBUICAO"). opts.anyName: dispensa o nome
 * (para a tela oferecer as fixas possíveis de uma linha; nunca usado na sugestão automática).
 */
export function matchFixed(row, fixed = [], used = new Set(), opts = {}) {
  if (row.dir !== 'out' || !(row.v > 0)) return null;
  const ws = new Set(words(row.desc)), aliasId = opts.alias?.[ruleKey(row.desc)];
  let best = null;
  const better = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  for (const f of fixed) {
    if (!f?.id || !(opts.anyName || aliasId === f.id || words(f.name).some((w) => ws.has(w)))) continue;
    for (const ym of [addMonths(mkey(row.d), -1), mkey(row.d), addMonths(mkey(row.d), 1)]) {
      const v = fixedIn(f, ym);
      if (!(v > 0) || used.has(`${f.id}|${ym}`)) continue;
      const dv = r2(Math.abs(row.v - v)), due = dueDate(f, ym), dd = Math.abs(dayDiff(due, row.d));
      if (dv > r2(Math.max(v * FIX_TOL.pct, FIX_TOL.abs)) || dd > FIX_TOL.days) continue;
      const paid = !!f.paid?.[ym], rank = [paid ? 1 : 0, dv, dd];
      if (!best || better(rank, best.rank)) best = { rank, hit: { id: f.id, ym, name: f.name, due, v, paid } };
    }
  }
  return best?.hit ?? null;
}

/** Fixas que uma linha poderia pagar olhando só valor e dia (sem nome), para a pessoa escolher à mão. */
export function fixOptions(row, fixed = []) {
  const out = [], used = new Set();
  for (;;) { const h = matchFixed(row, fixed, used, { anyName: true }); if (!h) return out; used.add(`${h.id}|${h.ym}`); out.push(h); }
}


/**
 * Prepara as linhas para conferência: grupo sugerido, se já está lançada e se entra marcada.
 * Com `opts.fixed` (as fixas), a linha que paga uma fixa do mês ganha `fix` (ver matchFixed) e a sugestão passa a ser
 * "marcar a fixa como paga" em vez de lançar: a fixa já saiu da renda na conta do mês, e lançar de novo contaria duas vezes.
 * Linha já lançada (dup) tem precedência e não recebe `fix`. Linha de fixa que já estava paga vem desmarcada.
 * opts.alias: ligações aprendidas (ver matchFixed).
 * Linha `invalida` (data impossível, valor ilegível) vem desmarcada, sem grupo sugerido e sem par; marcar não adianta.
 */
export function prepare(rows, entries, rules = {}, opts = {}) {
  const used = new Set(), usedFix = new Set();
  return rows.map((r) => {
    if (r.invalida || !isDate(r.d)) return { ...r, d: isDate(r.d) ? r.d : null, invalida: r.invalida || 'Data que não existe', g: 'outros', dup: false, on: false };
    const dup = findDup(r, entries, used);
    if (dup) used.add(dup.id);
    const fix = dup ? null : matchFixed(r, opts.fixed || [], usedFix, { alias: opts.alias });
    if (fix) usedFix.add(`${fix.id}|${fix.ym}`);
    const out = { ...r, g: classify(r.desc, rules), dup: !!dup, on: !dup && r.dir === 'out' && !fix?.paid };
    if (fix) out.fix = fix;
    return out;
  });
}

/**
 * O que a confirmação do extrato faz, sem tela: das linhas marcadas (`on`), as que têm `fix` marcam a fixa como paga
 * (na data da linha) e NÃO viram lançamento; as demais viram lançamento. Para recusar a sugestão e lançar como gasto,
 * a tela apaga `fix` da linha. groups: ids de grupo válidos, o primeiro é o padrão.
 * Linha ligada a uma fixa à mão (`fixTouched`) ensina a ligação: volta em `alias` para guardar em cfg.fixAlias.
 * Devolve { entries, pay: [{ id, ym, d }], rules: { chave: grupo } (só de linhas com `touched`), alias: { chave: id da fixa } }.
 * As chaves têm no máximo 40 caracteres (ruleKey). Linha de PIX ou transferência para pessoa não ensina regra de grupo.
 */
export function importPlan(rows, { groups = [], newId }) {
  const entries = [], pay = [], rules = {}, alias = {};
  for (const r of rows) {
    if (!r.on || r.invalida || !isDate(r.d) || !(r.v > 0)) continue; // linha inválida nunca vira lançamento, nem marcada
    if (r.fix) {
      if (!r.fix.paid) pay.push({ id: r.fix.id, ym: r.fix.ym, d: r.d });
      if (r.fixTouched && ruleKey(r.desc)) alias[ruleKey(r.desc)] = r.fix.id;
      continue;
    }
    const g = groups.includes(r.g) ? r.g : groups[0] ?? 'outros';
    entries.push({ id: newId(), d: r.d, v: r.v, g: r.dir === 'in' ? '' : g, n: String(r.desc || '').slice(0, 80), t: r.dir === 'in' ? 'in' : 'out', x: 1 });
    // Aprende o grupo escolhido à mão, menos de PIX ou transferência para pessoa (não guarda nome de ninguém).
    if (r.dir === 'out' && r.touched && ruleKey(r.desc) && !personTransfer(r.desc)) rules[ruleKey(r.desc)] = g;
  }
  return { entries, pay, rules, alias };
}
