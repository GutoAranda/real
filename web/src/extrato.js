// Leitura de extrato (CSV ou OFX) feita no próprio aparelho: o arquivo não é enviado a lugar nenhum.
// Do extrato só saem data, valor, sentido (saída ou entrada) e descrição.
import { money, r2 } from './logic.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Data em AAAA-MM-DD a partir de "31/12/2026", "2026-12-31", "31-12-26" ou "20261231...". */
export function parseDate(s) {
  const t = String(s ?? '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/) || t.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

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
    const d = parseDate(r[cd]); const v = money(r[cv]);
    const desc = (cx >= 0 ? r[cx] : r.filter((_, i) => i !== cd && i !== cv).join(' ')).replace(/\s+/g, ' ').trim();
    if (!d || !v || /^saldo\b/i.test(desc)) continue;
    raw.push({ d, v, desc });
  }
  const positiveIsOut = card || !raw.some((r) => r.v < 0);
  return raw.map((r) => ({ d: r.d, v: r2(Math.abs(r.v)), dir: (r.v > 0) === positiveIsOut ? 'out' : 'in', desc: r.desc }));
}

/** OFX (o formato "Money" que os bancos exportam). */
export function parseOfx(text) {
  const out = [];
  for (const block of String(text).split(/<STMTTRN>/i).slice(1)) {
    const tag = (t) => (block.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i'))?.[1] ?? '').trim();
    const d = parseDate(tag('DTPOSTED')); const v = parseFloat(tag('TRNAMT').replace(',', '.'));
    const desc = (tag('MEMO') || tag('NAME')).replace(/\s+/g, ' ');
    if (!d || !Number.isFinite(v) || !v || /^saldo\b/i.test(desc)) continue;
    out.push({ d, v: r2(Math.abs(v)), dir: v < 0 ? 'out' : 'in', desc });
  }
  return out;
}

export const parseStatement = (text) => (/<OFX>|<STMTTRN>/i.test(text) ? parseOfx(text) : parseCsv(text));

/** Chave da descrição para lembrar o grupo: sem números, datas e pontuação ("PIX QRS UBER DO BRA07/10" -> "pix qrs uber do bra"). */
export const ruleKey = (desc) => norm(desc).replace(/[\d/.*-]+/g, ' ').replace(/\s+/g, ' ').trim();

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
  const key = ruleKey(desc);
  if (rules[key]) return rules[key];
  return HINTS.find(([, re]) => re.test(key))?.[0] ?? 'outros';
}

/** Lançamento já existente que parece ser a mesma linha do extrato: mesmo valor, até 3 dias de diferença. */
export function findDup(row, entries, used = new Set()) {
  const t = Date.parse(row.d);
  return entries.find((e) => !used.has(e.id) && (e.t === 'in') === (row.dir === 'in') && Math.abs(e.v - row.v) < 0.005 && Math.abs(Date.parse(e.d) - t) <= 3 * 864e5) ?? null;
}

/** Prepara as linhas para conferência: grupo sugerido, se já está lançada e se entra marcada. */
export function prepare(rows, entries, rules = {}) {
  const used = new Set();
  return rows.map((r) => {
    const dup = findDup(r, entries, used);
    if (dup) used.add(dup.id);
    return { ...r, g: classify(r.desc, rules), dup: !!dup, on: !dup && r.dir === 'out' };
  });
}
