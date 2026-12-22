// Leitura de extrato (CSV ou OFX) feita no próprio aparelho: o arquivo não é enviado a lugar nenhum.
// Do extrato só saem data, valor, sentido (saída ou entrada) e descrição.
import { parseMoney, r2, mkey, dkey, addMonths, dayDiff, fixedIn, dueDate, isDate, dateRange, mapTomb, isTomb, reservedKey, sweepTextMap } from './logic.js';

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

/** Separa uma linha de CSV respeitando aspas. Devolve [células, aspaAberta]: aspa que abre e não fecha estraga a linha. */
function cells(line, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === sep) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return [out.map((x) => x.trim()), q];
}
export const splitCsv = (line, sep) => cells(line, sep)[0];

const COLS = {
  date: ['data', 'date', 'data lancamento', 'data do lancamento', 'data movimento', 'dt'],
  value: ['valor', 'amount', 'value', 'valor (r$)', 'valor r$', 'quantia'],
  desc: ['descricao', 'description', 'title', 'historico', 'lancamento', 'lancamentos', 'estabelecimento', 'memo', 'detalhes'],
  debit: ['debito', 'debitos', 'debito (r$)', 'debito r$', 'valor debito', 'saida', 'saidas', 'valor saida'],
  credit: ['credito', 'creditos', 'credito (r$)', 'credito r$', 'valor credito', 'entrada', 'entradas', 'valor entrada'],
};
const pareceData = (c) => /^(\d{1,2}[/.-]\d{1,2}[/.-](\d{4}|\d{2})|\d{4}-\d{2}-\d{2})(?!\d)/.test(String(c ?? '').trim());
/** Arquivo sem linha de cabeçalho: acha as colunas pelo conteúdo. Devolve { cd, cv } ou null se não parece extrato. */
function guessCols(rows) {
  const n = Math.max(...rows.map((r) => r.length)), most = (ok) => (i) => { const k = rows.filter((r) => ok(r[i])).length; return k > 0 && k * 2 >= rows.length; };
  const idx = Array.from({ length: n }, (_, i) => i);
  const cd = idx.find(most(pareceData));
  if (cd == null) return null;
  // O valor é a última coluna em que a maioria das células é um valor em reais (a descrição pode ter número no meio).
  const cv = idx.filter((i) => i !== cd && most((c) => !pareceData(c) && parseMoney(c ?? '') != null)(i)).pop();
  return cv == null ? null : { cd, cv };
}

/**
 * CSV de banco ou de cartão. Devolve [{ d, v, dir: 'out' | 'in', desc }].
 * Extrato de conta: valor negativo é saída. Fatura de cartão (coluna "title"/"category" ou sem nenhum negativo): positivo é gasto.
 * Com colunas Débito e Crédito separadas, o sentido vem da coluna (o sinal é ignorado).
 * Sem linha de cabeçalho (data;descrição;valor, em qualquer ordem), as colunas são achadas pelo conteúdo.
 * Linha que tem data mas não dá para lançar NÃO some nem é adivinhada: volta com `invalida` (o motivo, em texto para a
 * pessoa), para a conferência mostrar e contar. Motivos: aspas sem fechar, data impossível, valor em texto, sem valor,
 * valor zero, débito e crédito juntos. Ela nunca vira lançamento (ver prepare e importPlan).
 * Só continua ignorada a linha sem data nenhuma (título, totais, rodapé) e a de saldo: não são movimento.
 */
export function parseCsv(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = [';', '\t', ','].map((s) => [s, lines[0].split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const parsed = lines.map((l) => cells(l, sep)), rows = parsed.map((p) => p[0]);
  const has = (r, names) => r.some((c) => names.includes(norm(c)));
  const hi = rows.findIndex((r) => has(r, COLS.date) && (has(r, COLS.value) || has(r, COLS.debit) || has(r, COLS.credit)));
  let cd, cv, cx = -1, cdeb = -1, ccre = -1, card = false;
  if (hi >= 0) {
    const head = rows[hi].map(norm), col = (names) => head.findIndex((h) => names.includes(h));
    [cd, cv, cx, cdeb, ccre] = [col(COLS.date), col(COLS.value), col(COLS.desc), col(COLS.debit), col(COLS.credit)];
    card = head.includes('title') || head.includes('category') || head.includes('categoria');
  } else { const g = guessCols(rows); if (!g) return []; ({ cd, cv } = g); }
  const split = cv < 0; // Débito e Crédito em colunas separadas
  const raw = [];
  for (const [r, aberta] of parsed.slice(hi + 1)) {
    const fora = split ? [cd, cdeb, ccre] : [cd, cv];
    const desc = (cx >= 0 ? r[cx] ?? '' : r.filter((_, i) => !fora.includes(i)).join(' ')).replace(/\s+/g, ' ').trim();
    if (!/\d/.test(r[cd] ?? '') || /^saldo\b/i.test(desc)) continue; // sem data (título, total, rodapé) ou linha de saldo
    const dt = readDate(r[cd]);
    let v = null, dir = null, why = '';
    const cel = (i) => { const t = i >= 0 ? String(r[i] ?? '').trim() : ''; return { t, v: t ? parseMoney(t) : 0 }; };
    if (split) {
      const d = cel(cdeb), c = cel(ccre);
      if (d.v == null || c.v == null) why = 'Valor que não deu para ler';
      else if (d.v && c.v) why = 'Débito e crédito na mesma linha';
      else if (!d.v && !c.v) why = d.t || c.t ? 'Valor zero' : 'Linha sem valor';
      else { v = Math.abs(d.v || c.v); dir = d.v ? 'out' : 'in'; }
    } else {
      const c = cel(cv);
      if (!c.t) why = 'Linha sem valor'; else if (c.v == null) why = 'Valor que não deu para ler'; else if (c.v === 0) why = 'Valor zero'; else v = c.v;
    }
    const invalida = aberta ? 'Aspas sem fechar na linha' : dt.erro || why;
    raw.push({ d: dt.d ?? null, v: v ?? 0, desc, ...(dir ? { dir } : {}), ...(invalida ? { invalida } : {}) }); // o valor lido fica, para a conferência mostrar
  }
  const positiveIsOut = card || !raw.some((r) => r.v < 0);
  return raw.map(({ v, dir, ...r }) => ({ ...r, v: r2(Math.abs(v)), dir: dir ?? (v === 0 || (v > 0) === positiveIsOut ? 'out' : 'in') }));
}

/** OFX (o formato "Money" que os bancos exportam). Data impossível volta como linha `invalida`, igual ao CSV. */
export function parseOfx(text) {
  const out = [];
  for (const block of String(text).split(/<STMTTRN>/i).slice(1)) {
    const tag = (t) => (block.match(new RegExp(`<${t}>([^<\\r\\n]*)`, 'i'))?.[1] ?? '').trim();
    const dt = readDate(tag('DTPOSTED')), amt = tag('TRNAMT'), v = /^[+-]?\d+([.,]\d+)?$/.test(amt) ? parseFloat(amt.replace(',', '.')) : NaN;
    const desc = (tag('MEMO') || tag('NAME')).replace(/\s+/g, ' ');
    if (/^saldo\b/i.test(desc) || (!tag('DTPOSTED') && !amt)) continue; // saldo, ou bloco sem data nem valor: não é movimento
    // Valor zero ou ilegível não some: volta como linha com problema, para a conferência contar.
    const invalida = dt.erro || (!amt ? 'Linha sem valor' : !Number.isFinite(v) ? 'Valor que não deu para ler' : v === 0 ? 'Valor zero' : '');
    out.push({ d: dt.d ?? null, v: Number.isFinite(v) ? r2(Math.abs(v)) : 0, dir: v > 0 ? 'in' : 'out', desc, ...(invalida ? { invalida } : {}) });
  }
  return out;
}

export const parseStatement = (text) => (/<OFX>|<STMTTRN>/i.test(text) ? parseOfx(text) : parseCsv(text));

/** Tamanho máximo da chave de uma regra lembrada. */
export const RULE_MAX = 40;
const fullKey = (desc) => norm(desc).replace(/[\d/.*#-]+/g, ' ').replace(/\s+/g, ' ').trim();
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

/** Valor guardado no mapa para a chave, só se for dele mesmo (nunca herdado: "constructor", "toString"...). */
const own = (map, key) => (map && key && !reservedKey(key) && Object.hasOwn(map, key) ? map[key] : undefined);

/** Grupo sugerido para uma descrição: regra aprendida, depois palavra conhecida, senão "outros". */
export function classify(desc, rules = {}) {
  const key = ruleKey(desc), old = fullKey(desc); // `old`: regra aprendida antes do limite de 40 caracteres
  const g = own(rules, key) ?? (old !== key ? own(rules, old) : undefined);
  if (typeof g === 'string' && g) return g;
  return HINTS.find(([, re]) => re.test(key))?.[0] ?? 'outros';
}

/* ---------- regras lembradas, sob controle da pessoa ---------- */

// Sinais de que quem recebeu é uma empresa, e não uma pessoa. "MEI" e "EIRELI" ficam de fora de propósito: o nome
// de quem é MEI é o nome da própria pessoa ("FULANO DE TAL MEI"). "loja" e "qrs" também ficaram de fora (rodada 4):
// "PIX LOJA DA BELTRANA" e "PIX QRS FULANO DE TAL" (PIX por QR Code para uma pessoa) trazem nome de gente.
const EMPRESA = /\b(ltda|epp|cia|comercio|comercial|servicos|pagamentos|industria|distribuidora|supermercados?|restaurante|farmacia|posto)\b/;
// Movimento de dinheiro entre contas: PIX (também colado no nome, "PIXFULANO", e soletrado, "P I X"), TED, DOC,
// transferência (inclusive com erro de digitação, "tranferencia"), "Pagamento Fulano", remetente ("REM:"), envio e resgate.
// Palavra que só começa com "pix" ("Pixel", "Pixar") não é PIX.
const MOVE = /\b(pix(?!el|ar\b|ie\b)\w*|p i x|ted|doc|tev|tran[sz]?f\w*|pagamento|pagto|pgto|pag|rem|remet\w*|remessa|envio|envi[ao]d[oa]s?|resgate\w*)\b/;
const SO_PESSOA = /\b(mei|eireli|cpf)\b/;
// Número com formato de CPF (11 dígitos) ou CNPJ (14), inclusive já meio escondido pelo banco ("***.456.789-**").
// Separadores aceitos: entre os blocos, ponto, espaço ou hífen; antes dos dois últimos do CPF, hífen, travessão, barra,
// ponto ou espaço, com um espaço antes se houver ("123.456.789-00", "123 456 789 00", "123.456.789/00", "123-456-789-00",
// "123.456.789.00", "123.456.789 -00", "12345678900"); no CNPJ, barra (com ou sem espaço em volta) ou espaço, e hífen,
// ponto ou espaço no fim ("12.345.678/0001-90", "12 345 678 0001 90", "12.345.678 / 0001-90", "12.345.678/0001.90").
// Não pega o que está grudado em mais dígitos (NSU), com uma exceção: 15 dígitos começando por zero (DOC_ZERO), que é
// como alguns bancos escrevem CPF e CNPJ, com zeros à esquerda.
const D = '[\\d*•]', TR = '\\-–—';
const DOC_NUM = new RegExp(`(?<![\\d*•])(?:${D}{2}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?: ?/ ?| )?${D}{4}[.${TR} ]?${D}{2}|${D}{3}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?: ?[${TR}/.]| )?${D}{2})(?![\\d*•])`, 'g');
const DOC_ZERO = /(?<![\d*•])0\d{14}(?![\d*•])/g;
// CPF que perdeu o zero da frente (10 dígitos juntos): só é escondido em linha de transferência (MOVE), onde um número
// solto desse tamanho quase sempre é documento ou telefone. Não pega valor ("1234567890,12").
const DOC_DEZ = /(?<![\d*•])\d{10}(?![\d*•])(?![.,]\d)/g;
// CNPJ com letras (formato novo: 12 letras ou números e 2 dígitos no fim). Escrito com a barra ("12.ABC.345/01DE-35",
// pontos e hífen opcionais, sem espaço) ou tudo junto ("12ABC34501DE35"). Para não pegar palavra comum, com a barra
// exige ao menos 4 dígitos e ao menos um deles nos 8 primeiros caracteres ("DEZEMBRO/2026-12" é mês de referência, não
// CNPJ); tudo junto exige ao menos uma letra e 6 dígitos.
const A = '[A-Za-z\\d]', FORA = '[A-Za-z\\d*•]';
const CNPJ_ALFA = new RegExp(`(?<!${FORA})${A}{2}\\.?${A}{3}\\.?${A}{3}/${A}{4}-?\\d{2}(?!${FORA})`, 'g');
const CNPJ_ALFA_JUNTO = new RegExp(`(?<!${FORA})${A}{12}\\d{2}(?!${FORA})`, 'g');
const nDig = (m) => m.replace(/\D/g, '').length;
const CPF = /(?<!\d)\d{3}[. \-–—]?\d{3}[. \-–—]?\d{3}(?: ?[\-–—/.]| )?\d{2}(?!\d)/; // os mesmos separadores de DOC_NUM
// E-mail (chave PIX ou não): tamanhos limitados para o texto longo não travar a leitura.
// Aceita letra com acento e apóstrofo antes da arroba ("joão.detal@", "o'fulano@"), e-mail que o banco cortou antes do
// fim ("fulano.detal@exemplo", sem ".com") e um espaço solto antes da arroba quando o domínio vem inteiro ("fulano @exemplo.test").
const EMAIL = /[\p{L}\p{N}._%+*'-]{1,64}(?:@[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){0,4}| @[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){1,4})/gu;
// Onde começa o PIX na descrição ("PIX", "PIXFULANO", "P I X"; "Pixel" e "Pixar" não são PIX).
const PIX = /\bpix(?!el|ar\b|ie\b)|\bp i x\b/i;
// Telefone com DDD, só em linha que tem a palavra PIX (chave PIX), antes ou depois dela: "(11) 90000-0000",
// "11 90000 0000", "+55 11 90000-0000", "5511900000000", "1130000000", com o 9 separado ("(11) 9 0000-0000") e com
// travessão. Sem DDD não é reconhecido. Não começa depois de "/" nem depois de "-" ou "." que vem de um dígito (resto de
// data: "21-12-2026 1030"), nem no meio de uma sequência já escondida, nem é seguido de centavos (valor). Pode começar
// logo depois de um "*" sozinho ("PIX*11 90000 0000").
const FONE = /(?<![\d•/])(?<![\d*•]\*)(?<!\d[-.])(?:\+?55[ .-]?)?\(?0?\d{2}\)?[ .-]?(?:9[ .-]?)?\d{4}[ .\-–—]?\d{4}(?![\d*•])(?![.,]\d)/g;
const estrelas = (m) => m.replace(/[\p{L}\p{N}•]/gu, '*');
/**
 * Esconde, num texto de extrato, o que identifica outra pessoa ou empresa, trocando letras e dígitos por "*" e deixando
 * a pontuação ("123.456.789-00" -> "***.***.***-**"; "fulano@exemplo.test" -> "******@*******.****"):
 * - e-mail, em qualquer descrição;
 * - telefone com DDD, só em linha que tem a palavra PIX;
 * - CPF e CNPJ nos formatos de DOC_NUM, com zeros à esquerda (DOC_ZERO), CPF de 10 dígitos em linha de transferência
 *   (DOC_DEZ), e CNPJ com letras (CNPJ_ALFA, CNPJ_ALFA_JUNTO).
 * É o que vai para a anotação do lançamento importado: esses dados não são guardados no aparelho nem enviados à conta.
 * O tamanho do texto não muda. Sequência sem nenhum dígito (só máscara) fica igual. O NOME que o banco escreveu fica.
 * O que cobre e o que não cobre, com exemplos: web/src/extrato-mascara.test.js e README ("Anotação do extrato").
 */
export function maskDocs(s) {
  let t = String(s ?? '').replace(EMAIL, estrelas);
  if (PIX.test(t)) t = t.replace(FONE, estrelas);
  if (MOVE.test(fullKey(t))) t = t.replace(DOC_DEZ, estrelas);
  return t
    .replace(DOC_ZERO, estrelas)
    .replace(CNPJ_ALFA, (m) => (nDig(m) >= 4 && /\d/.test(m.replace(/\./g, '').slice(0, 8)) ? estrelas(m) : m))
    .replace(CNPJ_ALFA_JUNTO, (m) => (nDig(m) >= 6 && /[A-Za-z]/.test(m) ? estrelas(m) : m))
    .replace(DOC_NUM, (m) => (/\d{3}/.test(m.replace(/\D/g, '')) ? m.replace(/[\d•]/g, '*') : m));
}
/**
 * A linha pode ser um pagamento a uma pessoa? Dessas o Real não aprende regra nem fixa reconhecida: a chave guardaria
 * o nome de alguém, e o mesmo nome não diz o grupo do gasto. Vale para PIX, TED, DOC, transferência, "Pagamento ...",
 * "REM:", envio e resgate (MOVE): só ensinam quando a descrição tem sinal claro de empresa (EMPRESA: "ltda",
 * "comercio"...). Palavra de grupo conhecido NÃO conta como sinal: "Claro", "Feira", "Show" e "Vivo" também são
 * sobrenomes; "loja" e "qrs" também não. Na dúvida, é pessoa.
 * Descrição com "MEI", "EIRELI", "CPF", um número com formato de CPF (com ponto, espaço, hífen ou barra) ou um
 * e-mail ("@") é sempre tratada como pessoa.
 * Limite: descrição que é só um nome, sem nada disso, não dá para distinguir de nome de loja.
 */
export function personTransfer(desc) {
  const k = fullKey(desc);
  if (SO_PESSOA.test(k) || CPF.test(String(desc ?? '')) || /@/.test(String(desc ?? ''))) return true;
  return MOVE.test(k) && !EMPRESA.test(k);
}
/** O nome que sobra de uma chave de pagamento a pessoa, sem as palavras do movimento ("pix enviado fulano claro" -> "fulano claro"). */
const nameOf = (k) => words(k).filter((w) => !MOVE.test(w) && !SO_PESSOA.test(w) && w !== 'qrs' && w !== 'loja' && w !== 'recebido' && w !== 'recebida').join(' ');
/**
 * Os nomes de pessoa que um mapa guardado revela: de cada chave de pagamento a pessoa, o que sobra sem as palavras do
 * movimento. Serve para a arrumação (tidyRules) tirar também a chave que é SÓ esse nome, no mesmo mapa ou no outro.
 */
export function personNames(rules = {}) {
  const out = new Set();
  for (const k of Object.keys(rules || {})) { if (!keyOk(k) || typeof rules[k] !== 'string' || !rules[k] || !personTransfer(k)) continue; const n = nameOf(k); if (n) out.add(n); }
  return out;
}
/** Chave que pode ser guardada: tem texto, não é nome interno do JavaScript e não se confunde com marca de exclusão. */
const keyOk = (k) => typeof k === 'string' && !!k && !reservedKey(k) && !isTomb(k);
const hoje = () => dkey(new Date());
/** As regras que valem hoje, em ordem alfabética: [{ key, g }]. Marca de exclusão e regra apagada não aparecem. */
export const listRules = (rules = {}) => Object.keys(rules || {}).filter((k) => keyOk(k) && typeof rules[k] === 'string' && rules[k]).map((key) => ({ key, g: rules[key] })).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
/**
 * Esquece uma chave. Devolve um mapa novo SEM a chave e com a marca de exclusão dela: "#" + hash curto, com a data.
 * O texto esquecido não fica guardado em lugar nenhum. A marca é o que impede a regra de voltar pelo outro aparelho
 * na sincronização (ver sweepTextMap e mergeDoc, em logic.js) e é limpa depois de 90 dias. Serve para cfg.rules e
 * cfg.fixAlias. `today`: AAAA-MM-DD.
 */
export function removeRule(rules = {}, key, today = hoje()) {
  const out = { ...(rules || {}) };
  if (!keyOk(key) || !Object.hasOwn(out, key)) return out;
  delete out[key]; out[mapTomb(key)] = today;
  return out;
}
/** Esquece todas as chaves: sobram só as marcas, sem texto. Serve também para cfg.fixAlias. */
export const clearRules = (rules = {}, today = hoje()) => Object.keys(rules || {}).filter(keyOk).reduce((m, k) => removeRule(m, k, today), { ...(rules || {}) });
/** Guarda (ou guarda de novo) uma chave. Se ela tinha marca de exclusão, a marca é cancelada (fica null, sem texto). */
export function setRule(rules = {}, key, g) {
  const out = { ...(rules || {}) };
  if (!keyOk(key) || typeof g !== 'string' || !g) return out;
  out[key] = g; if (Object.hasOwn(out, mapTomb(key))) out[mapTomb(key)] = null;
  return out;
}
/** Guarda várias chaves de uma vez ({ chave: valor }): o que a conferência aprendeu, ou o desfazer de um "esquecer". */
export const learnAll = (rules = {}, learned = {}) => Object.keys(learned || {}).reduce((m, k) => setRule(m, k, learned[k]), { ...(rules || {}) });
/**
 * Chave de uma fixa reconhecida (cfg.fixAlias): só as palavras que identificam a descrição, sem "pagamento", "débito",
 * "pix" e afins ("DEBITO AUT 21/12 ENEL DISTRIBUICAO 0042" -> "enel distribuicao"). Vazia se nada identifica.
 */
export const aliasKey = (desc) => words(ruleKey(desc)).join(' ');
/**
 * Arruma o mapa guardado (cfg.rules; com opts.alias, cfg.fixAlias). Roda ao carregar e depois de cada conferência:
 * chave antiga é trocada pela de hoje (regra: cortada em 40 caracteres; fixa reconhecida: só as palavras que
 * identificam), chave de pagamento a pessoa sai, chave reservada sai, e as marcas são limpas (sweepTextMap).
 * Sai também a chave que é só o nome de uma pessoa conhecida: o nome que aparece numa chave de pagamento a pessoa deste
 * mapa ou em `opts.nomes` (personNames do outro mapa). Nome sozinho, sem chave de pagamento da mesma pessoa, fica:
 * não dá para distinguir de nome de loja.
 * Tudo o que sai deixa só a marca sem texto. Não altera o que recebe; rodar duas vezes dá o mesmo resultado.
 */
export function tidyRules(rules = {}, { today = hoje(), alias = false, nomes = [] } = {}) {
  let out = sweepTextMap(rules || {}, today);
  const gente = new Set([...nomes, ...personNames(out)]);
  for (const k of Object.keys(out)) {
    const g = out[k];
    if (isTomb(k) || typeof g !== 'string' || !g) { if (!isTomb(k)) delete out[k]; continue; }
    const nk = alias ? aliasKey(k) : ruleKey(k), sai = !keyOk(nk) || personTransfer(k) || gente.has(nameOf(k));
    if (!sai && nk === k) continue;
    out = removeRule(out, k, today);
    if (!sai && own(out, nk) == null && !isDate(out[mapTomb(nk)])) out[nk] = g;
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
 * opts.alias: { chave da descrição (aliasKey): id da fixa } aprendido quando a pessoa liga uma linha a uma fixa à mão;
 * vale no lugar da palavra em comum (ex.: fixa "Luz" paga a "ENEL DISTRIBUICAO"). opts.anyName: dispensa o nome
 * (para a tela oferecer as fixas possíveis de uma linha; nunca usado na sugestão automática).
 */
export function matchFixed(row, fixed = [], used = new Set(), opts = {}) {
  if (row.dir !== 'out' || !(row.v > 0)) return null;
  const ws = new Set(words(row.desc)), aliasId = own(opts.alias, aliasKey(row.desc)) ?? own(opts.alias, ruleKey(row.desc)); // a segunda: chave de antes da arrumação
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
 * opts.today (AAAA-MM-DD; padrão: hoje): data fora da faixa aceita (dateRange, em logic.js) também vira `invalida`.
 */
export function prepare(rows, entries, rules = {}, opts = {}) {
  const used = new Set(), usedFix = new Set(), faixa = dateRange(opts.today ?? hoje());
  return rows.map((r) => {
    // Data que existe mas está fora da faixa que a folha de lançamento aceita: não entra, e a linha diz por quê.
    if (!r.invalida && isDate(r.d) && (r.d < faixa.min || r.d > faixa.max)) return { ...r, d: null, invalida: `Data fora da faixa aceita (${faixa.min.slice(0, 4)} a ${faixa.max.slice(0, 4)}): ${r.d.slice(8)}/${r.d.slice(5, 7)}/${r.d.slice(0, 4)}`, g: 'outros', dup: false, on: false };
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
 * As chaves têm no máximo 40 caracteres (ruleKey; em `alias`, aliasKey). Linha de pagamento a pessoa (personTransfer)
 * não ensina nem grupo nem fixa. `today`: linha fora da faixa de datas aceita não entra (segunda trava; ver prepare).
 * Quem chama junta o aprendido ao que já havia com learnAll (que cancela a marca de uma chave esquecida antes).
 */
export function importPlan(rows, { groups = [], newId, today = hoje() }) {
  const entries = [], pay = [], rules = {}, alias = {}, faixa = dateRange(today);
  for (const r of rows) {
    if (!r.on || r.invalida || !isDate(r.d) || r.d < faixa.min || r.d > faixa.max || !(r.v > 0)) continue; // linha inválida ou fora da faixa nunca vira lançamento, nem marcada
    if (r.fix) {
      if (!r.fix.paid) pay.push({ id: r.fix.id, ym: r.fix.ym, d: r.d });
      // Aprende a ligação feita à mão, menos de pagamento a pessoa (aluguel por PIX: marca a fixa, não guarda o nome).
      const ak = aliasKey(r.desc);
      if (r.fixTouched && keyOk(ak) && !personTransfer(r.desc)) alias[ak] = r.fix.id;
      continue;
    }
    const g = groups.includes(r.g) ? r.g : groups[0] ?? 'outros';
    entries.push({ id: newId(), d: r.d, v: r.v, g: r.dir === 'in' ? '' : g, n: maskDocs(r.desc || '').slice(0, 80), t: r.dir === 'in' ? 'in' : 'out', x: 1 }); // a anotação vai sem CPF nem CNPJ
    // Aprende o grupo escolhido à mão, menos de pagamento a pessoa (não guarda nome de ninguém).
    const rk = ruleKey(r.desc);
    if (r.dir === 'out' && r.touched && keyOk(rk) && !personTransfer(r.desc)) rules[rk] = g;
  }
  return { entries, pay, rules, alias };
}
