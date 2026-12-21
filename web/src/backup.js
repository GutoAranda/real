// Cópia de segurança do Real, sem tela e sem rede (testada em backup.test.js).
// A cópia é um JSON com a versão do formato e todos os documentos de real_docs, exatamente como estão guardados.
import { mkey, canon } from './logic.js';

export const FORMATO = 1;
const DOC_ID = /^(cfg|fixed|goals|plan|m-\d{4}-(0[1-9]|1[0-2]))$/;
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const comId = (l) => Array.isArray(l) && l.every((x) => isObj(x) && x.id != null && x.id !== '');

/**
 * Texto da cópia. docs: { id do documento: conteúdo } (cfg, fixed, goals, plan e um m-AAAA-MM por mês).
 * Documento vazio (null) fica de fora. `quando`: data e hora em ISO, só informativa.
 */
export function exportarTudo(docs, { quando = '' } = {}) {
  const out = {};
  for (const id of Object.keys(docs || {}).sort()) if (docs[id] != null) out[id] = docs[id];
  return JSON.stringify({ app: 'real', formato: FORMATO, feito: quando, docs: out }, null, 1);
}

/** Por que um documento não serve, ou '' se está certo. */
function defeito(id, d) {
  if (!isObj(d)) return 'não é um objeto';
  if (id === 'cfg') {
    if (d.income !== undefined && !comId(d.income) && !(Array.isArray(d.income) && d.income.every(isObj))) return 'a lista de rendas está fora do formato';
    if (d.groups !== undefined && !comId(d.groups)) return 'a lista de grupos está fora do formato';
    if ((d.income || []).some((i) => i.v != null && !Number.isFinite(i.v))) return 'há renda com valor que não é número';
    return '';
  }
  if (id.startsWith('m-')) {
    if (!comId(d.entries)) return 'a lista de lançamentos está fora do formato';
    for (const e of d.entries) {
      if (typeof e.d !== 'string' || !DIA.test(e.d) || mkey(e.d) !== id.slice(2)) return `há lançamento com data fora do mês (${String(e.d).slice(0, 12)})`;
      if (!Number.isFinite(e.v) || e.v < 0) return 'há lançamento com valor que não é número';
      if (e.t != null && e.t !== 'in' && e.t !== 'out') return 'há lançamento que não é gasto nem entrada';
    }
    return '';
  }
  if (!comId(d.items)) return 'a lista de itens está fora do formato';
  if (d.items.some((i) => (i.v != null && !Number.isFinite(i.v)) || (i.target != null && !Number.isFinite(i.target)))) return 'há item com valor que não é número';
  return '';
}

/**
 * Lê e confere o texto de uma cópia. Não altera nada: devolve { ok: true, docs, feito } para quem chamou aplicar,
 * ou { ok: false, erro } com a mensagem para a pessoa. Tudo é conferido antes de qualquer coisa ser trocada.
 */
export function restaurar(texto) {
  const nao = (erro) => ({ ok: false, erro });
  let o;
  try { o = JSON.parse(String(texto ?? '').replace(/^\uFEFF/, '')); } catch (e) { return nao('Este arquivo não é uma cópia do Real: não dá para ler o conteúdo.'); }
  if (!isObj(o) || o.app !== 'real') return nao('Este arquivo não é uma cópia de segurança do Real.');
  if (!Number.isInteger(o.formato) || o.formato < 1) return nao('A cópia não informa a versão do formato. Nada foi alterado.');
  if (o.formato > FORMATO) return nao('Esta cópia foi feita por uma versão mais nova do Real. Atualize o app e tente de novo. Nada foi alterado.');
  if (!isObj(o.docs)) return nao('A cópia está incompleta: faltam os documentos. Nada foi alterado.');
  const docs = {};
  for (const id of Object.keys(o.docs)) {
    if (!DOC_ID.test(id)) return nao(`A cópia tem um documento que o Real não conhece ("${id.slice(0, 24)}"). Nada foi alterado.`);
    const d = defeito(id, o.docs[id]);
    if (d) return nao(`A cópia está danificada em "${id}": ${d}. Nada foi alterado.`);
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
