// Regras e contas do Real, sem tela e sem rede (testadas em logic.test.js).
//
// O método: a renda do mês paga primeiro o que é fixo (contas, assinaturas, parcelas) e o que vai para as metas.
// O que sobra é o dinheiro livre do mês, repartido por dia; cada semana recebe a soma dos seus dias.
// Dentro da semana, o livre é: valor da semana + entradas extras - gasto - reservado para o que está planejado.

export const pad = (n) => String(n).padStart(2, '0');
export const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const pkey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = pkey(k); d.setDate(d.getDate() + n); return dkey(d); };
export const dayDiff = (a, b) => Math.round((pkey(b) - pkey(a)) / 864e5);
export const mkey = (k) => k.slice(0, 7);
export const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export const daysInMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
/** Meses de `a` até `b` (AAAA-MM); negativo se `b` vem antes. */
export const monthsBetween = (a, b) => { const [ya, ma] = a.split('-').map(Number); const [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + (mb - ma); };
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

/** Primeiro dia da semana que contém `k`. `ws` = dia em que a semana começa (0 = domingo, 1 = segunda). */
export const weekStart = (k, ws = 1) => addDays(k, -((pkey(k).getDay() - ws + 7) % 7));
export const weekDays = (k, ws = 1) => { const s = weekStart(k, ws); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); };

/* ---------- datas de verdade ---------- */

/** `k` é uma data que existe no calendário, escrita AAAA-MM-DD? (31/02 não existe; "2026-21-12" também não.) */
export function isDate(k) {
  if (typeof k !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
  const [y, m, d] = k.split('-').map(Number);
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
}
/** `ym` é um mês que existe, escrito AAAA-MM? */
export const isYm = (ym) => typeof ym === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
/**
 * Id do documento do mês (m-AAAA-MM) em que cai a data `k`, ou null se `k` não é uma data de verdade.
 * Todo lugar que grava um lançamento passa por aqui: data impossível nunca vira documento.
 */
export const monthDocId = (k) => (isDate(k) ? `m-${k.slice(0, 7)}` : null);

/**
 * A faixa de datas que o Real aceita em qualquer entrada (folha de lançamento, planejado, extrato): de 1º de janeiro de
 * 5 anos atrás a 31 de dezembro de `far` anos à frente (5; prazo de meta usa 30). Fora disso é quase sempre erro de
 * digitação ou arquivo errado, e criaria um documento de mês que ninguém vai abrir. `today`: AAAA-MM-DD.
 */
export const dateRange = (today, far = 5) => ({ min: `${+today.slice(0, 4) - 5}-01-01`, max: `${+today.slice(0, 4) + far}-12-31` });
export const dateInRange = (d, today, far = 5) => { const r = dateRange(today, far); return isDate(d) && d >= r.min && d <= r.max; };
/**
 * Mês de início de uma fixa (primeira parcela, "vale a partir de"): de 35 anos atrás (um financiamento de 420 parcelas
 * pode ter começado há muito tempo) a 5 anos à frente.
 */
export const ymInRange = (ym, today, back = 35, far = 5) => isYm(ym) && ym >= `${+today.slice(0, 4) - back}-01` && ym <= `${+today.slice(0, 4) + far}-12`;

/** Maior arquivo que o Real lê (extrato ou cópia de segurança): 10 MB. Um ano de extrato tem bem menos de 1 MB. */
export const MAX_FILE = 10 * 1024 * 1024;
/** Por que um arquivo de `size` bytes não pode ser lido ('' = pode). kind: 'extrato' ou 'copia'. */
export function fileProblem(size, kind = 'extrato') {
  if (!Number.isFinite(size) || size < 0) return 'Não deu para ler o tamanho do arquivo.';
  if (size <= MAX_FILE) return '';
  const mb = (Math.ceil((size / 1048576) * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return kind === 'copia' ? `Esse arquivo tem ${mb} MB e uma cópia do Real não passa de 10 MB. Confira se é o arquivo certo.` : `Esse arquivo tem ${mb} MB e o Real lê extrato de até 10 MB. Exporte do banco um período menor.`;
}

/* ---------- leitura do que a pessoa digita: uma função só para valor e uma só para inteiro ---------- */

/** O maior valor que o Real aceita num campo. */
export const MAX_MONEY = 9999999.99;

/**
 * Lê um valor em reais. Devolve o número (duas casas) ou null se o texto não é um valor.
 * Aceita: "12,5", "12.5", "1.234,56", "1.234" (mil duzentos e trinta e quatro), "R$ 40", "-12,50", "− 12,50", "+5".
 * Recusa (null): vazio, "1,234.56" (formato americano), "1e3", "0.1+0.2", três casas depois da vírgula, letras ou
 * qualquer caractere estranho, e valor acima de R$ 9.999.999,99. Nunca adivinha: na dúvida, devolve null.
 */
export const parseMoney = (s) => readMoney(s).v;
/** { v } com o valor, ou { v: null, why: 'formato' | 'teto' } dizendo por que não serve. */
function readMoney(s) {
  const no = (why) => ({ v: null, why });
  if (typeof s === 'number') return Number.isFinite(s) ? (Math.abs(s) <= MAX_MONEY ? { v: r2(s) } : no('teto')) : no('formato');
  const m = String(s ?? '').replace(/\u2212/g, '-').trim().match(/^([+-])?\s*(?:R\$)?\s*([+-])?\s*(\d[\d.,]*)$/i);
  if (!m || (m[1] && m[2])) return no('formato');
  let t = m[3];
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234 e 1.234,56
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.'); // 12,5
  else if (!/^\d+(\.\d{1,2})?$/.test(t)) return no('formato'); // 12 e 12.5; o resto não é valor
  const v = r2(Number(t));
  if (!Number.isFinite(v) || v > MAX_MONEY) return no('teto');
  return { v: (m[1] || m[2]) === '-' && v !== 0 ? -v : v };
}
/** Como parseMoney, mas devolve 0 quando o texto não é um valor. Só para contas de apoio; campo de folha usa moneyField. */
export const money = (s) => parseMoney(s) ?? 0;

/**
 * Lê o campo de valor de uma folha. Devolve { v, err }: `err` é a mensagem para pôr embaixo do campo ('' = certo).
 * opts.min: menor valor aceito (padrão 0,01: precisa ser maior que zero; 0 = aceita zero, nunca negativo;
 *           -MAX_MONEY = aceita negativo, como a retirada de uma meta).
 * opts.empty: o que vale o campo vazio (padrão: erro "Informe o valor."; passe 0 em campo opcional).
 * opts.zero: false recusa o zero mesmo com min negativo (guardar ou retirar R$ 0,00 não é nada).
 */
export function moneyField(s, { min = 0.01, empty, zero = true } = {}) {
  const txt = String(s ?? '').trim();
  if (!txt) return empty === undefined ? { v: null, err: 'Informe o valor.' } : { v: empty, err: '' };
  const { v, why } = readMoney(txt);
  if (v == null) return { v: null, err: why === 'teto' ? 'O maior valor aceito é R$ 9.999.999,99.' : 'Não entendi esse valor. Escreva como 1.234,56.' };
  if (v < 0 && min >= 0) return { v: null, err: 'O valor não pode ser negativo.' };
  if (v === 0 && (min > 0 || !zero)) return { v: null, err: 'Informe um valor maior que zero.' };
  if (v < min) return { v: null, err: 'Valor baixo demais.' };
  return { v, err: '' };
}

/**
 * Lê um número inteiro entre `min` e `max`. Devolve o inteiro ou null.
 * Recusa número quebrado ("2,5", "2.5"), notação científica ("1e2"), sinal, espaço no meio e qualquer letra.
 */
export function parseIntIn(s, min, max) {
  const t = typeof s === 'number' ? String(s) : String(s ?? '').trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
}
/** Dia do mês, de 1 a 31, ou null. */
export const parseDay = (s) => parseIntIn(s, 1, 31);
/** Número de parcelas de uma compra, de 2 a 420, ou null. */
export const parseTimes = (s) => parseIntIn(s, 2, 420);

export const DEFAULT_GROUPS = [
  { id: 'mercado', name: 'Mercado', c: '--g1' },
  { id: 'comida', name: 'Comer fora', c: '--g2' },
  { id: 'transporte', name: 'Transporte', c: '--g3' },
  { id: 'casa', name: 'Casa', c: '--g4' },
  { id: 'saude', name: 'Saúde', c: '--g5' },
  { id: 'lazer', name: 'Lazer', c: '--g6' },
  { id: 'compras', name: 'Compras', c: '--g7' },
  { id: 'outros', name: 'Outros', c: '--g8' },
];

/* ---------- o que valia antes: trocar um valor à mão não refaz semana que já terminou ---------- */
// Regra da Claudia: "valor de semana que já terminou não muda sozinho". Trocar à mão o valor de uma conta, de uma renda ou
// de uma meta (e também pausar, apagar ou criar) refazia todas as semanas de todos os meses, até as fechadas (OF-R4-A1).
// Agora o item guarda em `was` o que valia antes de cada troca: [{ d: dia da troca, ...campos que fazem o valor }], do mais
// antigo para o mais novo. Meses anteriores ao da troca usam o que valia neles; no mês da troca, a diferença cai do
// começo da semana da troca até o fim do mês (ver monthShifts). Item sem `was` (todo dado antigo) vale como sempre valeu.
// Quem grava passa por setFixed, removeFixed, setIncome, setGoal e removeGoal; escrever o campo direto perde a proteção.

const CAMPOS_VALOR = ['v', 'off', 'kind', 'first', 'end', 'n', 'v1', 'inWeek', 'target', 'pm', 'due', 'fica'];
/** Trocas guardadas por item. Passando disso, as mais antigas saem. */
export const WAS_MAX = 60;
/** Só os campos que fazem o valor, sem os vazios (desligado, sem mês, sem prazo): serve para guardar e para comparar. */
const retrato = (it) => Object.fromEntries(CAMPOS_VALOR.filter((k) => it[k] || (k === 'v' && it[k] === 0)).map((k) => [k, it[k]]));
const trocas = (it) => (Array.isArray(it?.was) ? it.was.filter((w) => w != null && typeof w === 'object' && isDate(w.d)) : []);
/** O item com os valores de um retrato no lugar dos de hoje (o resto, como o que foi pago, fica). */
const comRetrato = (it, w) => { const { was, ...out } = it; for (const k of CAMPOS_VALOR) { delete out[k]; if (Object.hasOwn(w, k)) out[k] = w[k]; } return out; };
/** O item como ele valia em `ym` (no mês de uma troca, já com ela). Sem trocas, é o próprio item. */
export function inForce(item, ym) {
  if (!item?.was) return item;
  const w = trocas(item).find((x) => mkey(x.d) > ym);
  if (w) return comRetrato(item, w);
  const { was, ...out } = item; return out;
}
/** O valor normal do item em `ym`: o que estava cadastrado naquele mês, e não o de hoje. */
export const normalIn = (item, ym) => { const it = inForce(item, ym); return ficou(it, ym) || Number(it?.v) || 0; };
/**
 * O que a conta já paga em `ym` segue tirando dele, mesmo pausada, apagada ou com outro valor (RAFA-4): `fica[ym]`, ou null. O dinheiro saiu: a semana que
 * terminou não muda, e o que falta do gasto sai das semanas seguintes. 0 = o pagamento já pesou inteiro como lançamento. Desmarcar o pagamento tira (unpayFixed).
 */
const ficou = (item, ym) => (item?.fica && Object.hasOwn(item.fica, ym) && Number.isFinite(item.fica[ym]) ? item.fica[ym] : null);
/** O `fica` de uma conta que passa de `prev` a `novo` em `today`. Mês anterior ao de hoje não precisa: vale o que estava em vigor nele (`was`). */
function oQueFica(prev, novo, today, ws) {
  const out = {}, { fica, was, ...solto } = novo;
  const semFica = (it) => JSON.stringify(retrato({ ...it, fica: undefined })); if (prev.fica && semFica(prev) === semFica(novo)) return Object.keys(prev.fica).every((ym) => novo.paid?.[ym]) ? prev.fica : fica || null; // mudar o nome ou o vencimento não mexe no que ela já tira
  for (const ym of Object.keys(prev.paid || {}).sort()) {
    const d = prev.paid[ym]; if (!isYm(ym) || !isDate(d) || ym < mkey(today) || !novo.paid?.[ym]) continue;
    const era = fixedIn(prev, ym), vai = fixedIn(solto, ym), veio = paidValue(solto, ym) != null, normal = (it) => fixedIn({ ...it, pv: undefined }, ym), nesta = weekStart(d, ws) >= weekStart(today, ws);
    if (era === vai && (nesta || !veio || !era || normal(prev) === normal(solto))) continue; // com valor pago, fica também o normal dele: é a referência de "veio acima do normal"
    // Paga nesta semana: corrigir o valor vale; com um gasto por trás dela, ele volta a pesar como lançamento (soltaDaConta, em of.js).
    if (nesta && (pagaComGasto(prev, ym) || vai > 0)) continue;
    out[ym] = era > 0 && veio ? normal(prev) : era;
  }
  return Object.keys(out).length ? out : null;
}
/** A conta que não tira mais nada de `ym`, mas foi paga: o pagamento `p` ({ d, v?, from? }) segue nela (reparo de soltaDaConta, em of.js, para o que veio de outro aparelho ou de antes desta regra). */
export function seguraPaga(f, ym, p) {
  const v = p.v ?? (Number(trocas(f).at(-1)?.v) || f.v), y = f.paid?.[ym] ? f : payFixed([f], [{ id: f.id, ym, ...p }])[0];
  return { ...y, fica: { ...(f.fica || {}), [ym]: v }, was: trocas(f).length ? f.was : [{ d: p.d, ...retrato(f) }] };
}
/** A conta já tirava dinheiro de `ym` na semana do dia `d`? Falso se só passou a tirar depois que essa semana terminou. */
export function valiaNa(f, ym, d, ws = 1) { const w = trocas(f).find((x) => weekStart(x.d, ws) > weekStart(d, ws)); return !w || fixedIn(comRetrato(f, w), ym) > 0; }
/** O último retrato guardado da conta, inteiro, ou null: o que ela era antes da última troca. */
export const antesDaTroca = (f) => { const w = trocas(f).at(-1); return w ? { d: w.d, item: comRetrato(f, w) } : null; };
/** O primeiro dia (1 a 31) de `ym` que pertence à semana do dia `d`; 1 se a semana começou antes do mês. */
const diaAberto = (d, ym, ws) => { const ini = weekStart(d, ws); return ini <= `${ym}-01` ? 1 : Number(ini.slice(8)); };
/**
 * Os itens que a pessoa ainda tem. O que foi apagado fica na lista marcado com `x`, sem nome, só para as semanas que já
 * terminaram não mudarem: a tela que LISTA contas, rendas ou metas passa por aqui; a que SOMA usa a lista inteira.
 */
export const alive = (items = []) => items.filter((i) => !i?.x);
/** Alguma semana já foi fechada: a pessoa usa o app há mais de uma semana, e item criado agora não vale para trás. */
const emUso = (cfg) => Object.values(cfg?.closes || {}).some((c) => c?.to);
/** `novo` com a história de `prev` mais esta troca. Duas trocas na mesma semana contam como uma; desfazer a troca a apaga. */
function comHistoria(prev, novo, today, ws) {
  const { was, fica, ...out } = novo, h = trocas(prev), u = h.at(-1), pagas = isDate(today) ? oQueFica(prev, out, today, ws) : null; if (pagas) out.fica = pagas;
  if (JSON.stringify(retrato(prev)) !== JSON.stringify(retrato(out)) && isDate(today)) {
    if (!(u && (u.d >= today || (mkey(u.d) === mkey(today) && weekStart(u.d, ws) === weekStart(today, ws))))) h.push({ d: today, ...retrato(prev) });
    else { const { d, ...era } = u; if (JSON.stringify(era) === JSON.stringify(retrato(out))) h.pop(); }
  }
  return h.length ? { ...out, was: h.slice(-WAS_MAX) } : out;
}
function guarda(items = [], cfg, novo, today) {
  const ws = cfg?.ws ?? 1, i = items.findIndex((x) => x.id === novo.id);
  const prev = i >= 0 ? items[i] : emUso(cfg) ? { ...novo, was: undefined, paid: undefined, off: true } : null;
  const it = prev ? comHistoria(prev, novo, today, ws) : novo;
  return i >= 0 ? items.map((x, j) => (j === i ? it : x)) : [...items, it];
}
/**
 * O nome da conta apagada (`nm`) só fica enquanto o banco pode trazer o pagamento que o dono marcou ou lançou à mão, do mês passado em diante: é como o app reconhece a
 * conta quando o valor vem outro (RAFA-9). Não aparece em lista nenhuma. Sai quando o banco traz o pagamento ou quando o prazo passa (semNomeVelho).
 */
const nomeEspera = (f, today) => f.kind !== 'parcela' && Object.entries(f.paid || {}).some(([ym, d]) => isDate(d) && ym >= addMonths(mkey(today), -1));
/** As contas apagadas sem o nome que já não serve. A mesma lista se nada muda. */
export const semNomeVelho = (fixed, today) => (fixed.some((f) => f?.nm && !nomeEspera(f, today)) ? fixed.map((f) => { if (!f?.nm || nomeEspera(f, today)) return f; const { nm, ...resto } = f; return resto; }) : fixed);
/** Tira o item. Se ele já valeu em semana que terminou, fica a marca sem nome (ver alive); senão, sai de vez. */
function tira(items = [], cfg, id, today, nome, aMao = false) {
  const prev = items.find((x) => x.id === id);
  if (!prev || prev.x) return items;
  const { name, task, buy, total, g, ...resto } = prev, it = comHistoria(prev, { ...resto, name: nome, off: true, x: 1, ...(aMao && name ? { nm: name } : {}) }, today, cfg?.ws ?? 1);
  const ws = cfg?.ws ?? 1, seguiu = Object.entries(it.fica || {}).some(([ym, v]) => v > 0 && isDate(it.paid?.[ym]) && weekStart(it.paid[ym], ws) < weekStart(today, ws)); // paga em semana que terminou: segue no mês
  const valeu = seguiu || (!prev.off || trocas(prev).length ? trocas(it).some((w) => !w.off || Object.values(w.fica || {}).some((v) => v > 0)) : false);
  return valeu ? items.map((x) => (x.id === id ? it : x)) : items.filter((x) => x.id !== id);
}
/**
 * Grava uma conta fixa (nova ou editada; também pausar e retomar) sem mudar semana que já terminou.
 * ctx: { cfg, fixed }. `novo`: a conta inteira como deve ficar (o `was` dela é ignorado: vale o da gravada).
 * Devolve a lista nova; não altera nada. Conta nova só ganha proteção se alguma semana já foi fechada: na primeira
 * configuração do app ela vale para o mês inteiro. Desfazer: grave de volta a lista de antes.
 */
export const setFixed = (ctx, novo, today) => guarda(ctx.fixed, ctx.cfg, novo, today);
/** Apaga uma conta fixa sem mudar semana que já terminou. Devolve a lista nova (ver alive). Desfazer: a lista de antes. */
export function removeFixed(ctx, id, today) {
  const f = (ctx.fixed || []).find((x) => x.id === id), aMao = Object.keys(f?.paid || {}).some((ym) => nomeEspera({ ...f, paid: { [ym]: f.paid[ym] } }, today) && (!pagaComGasto(f, ym) || (ctx.entries || []).some((e) => !e.of && e.cta === `${id}|${ym}`)));
  return tira(ctx.fixed, ctx.cfg, id, today, 'Conta apagada', aMao);
}
/** O mesmo para uma meta. ctx: { cfg, goals }. */
export const setGoal = (ctx, novo, today) => guarda(ctx.goals, ctx.cfg, novo, today);
export const removeGoal = (ctx, id, today) => tira(ctx.goals, ctx.cfg, id, today, 'Meta apagada');
/**
 * Grava a lista de rendas da folha "Renda" sem mudar semana que já terminou. ctx: { cfg }. `lista`: as rendas como devem
 * ficar (sem as apagadas); a que existia e não está nela sai como em removeFixed. Devolve a lista para pôr em cfg.income.
 */
export function setIncome(ctx, lista, today) {
  const antes = ctx.cfg?.income || [], primeira = !alive(antes).length, ids = new Set(lista.map((i) => i.id));
  let out = antes;
  for (const i of alive(antes)) if (!ids.has(i.id)) out = tira(out, ctx.cfg, i.id, today, 'Renda apagada');
  for (const i of lista) out = guarda(out, primeira ? { ws: ctx.cfg?.ws } : ctx.cfg, i, today);
  const pos = new Map(lista.map((i, n) => [i.id, n])); // a ordem é a da folha; as apagadas vão para o fim
  return [...out].sort((a, b) => (pos.get(a.id) ?? 1e6) - (pos.get(b.id) ?? 1e6));
}
/** Quanto a renda vale em `ym` (renda apagada: 0 do mês em que saiu em diante). */
const rendaEm = (i, ym) => { const it = inForce(i, ym); return it.off ? 0 : Number(it.v) || 0; };

/* ---------- fixas: contas, assinaturas e parcelas ---------- */

/** Número da parcela que cai em `ym` (1..n), ou 0 se a compra ainda não começou ou já acabou. */
export function installmentNo(item, ym) {
  if (item.kind !== 'parcela' || !item.first) return 0;
  const i = monthsBetween(item.first, ym) + 1;
  return i >= 1 && i <= (item.n || 0) ? i : 0;
}
/** Valor da parcela número `i`. A primeira pode ser diferente (`v1`) para a soma fechar o total da compra nos centavos. */
export function installmentValue(item, i) {
  const it = item.was && isYm(item.first) ? inForce(item, addMonths(item.first, i - 1)) : item;
  return i === 1 && it.v1 != null ? it.v1 : it.v;
}
/**
 * Quanto esta fixa pesa em `ym`. Em compra parcelada lançada na hora (`inWeek`), a primeira parcela já saiu do
 * dinheiro da semana da compra, como lançamento; por isso não pesa de novo na conta do mês.
 */
export function fixedIn(fixa, ym) {
  const item = inForce(fixa, ym); // o que valia naquele mês
  const fica = ficou(item, ym); if (fica != null) return fica && (paidValue(item, ym) ?? fica); // já paga: o que se fez com ela depois não mexe neste mês
  if (item.off) return 0;
  if (item.kind === 'parcela') { const i = installmentNo(item, ym); return !i || (i === 1 && item.inWeek) ? 0 : installmentValue(item, i); }
  if (item.first && ym < item.first) return 0;
  if (item.end && ym > item.end) return 0;
  const pago = paidValue(item, ym);
  return pago == null ? item.v : pago;
}
/**
 * Quanto foi pago de verdade por esta fixa em `ym`, quando o pagamento veio com valor (do banco, ou digitado ao marcar): número, ou null se o mês
 * não está pago ou foi marcado só com a data (dado antigo, "Paga" em Contas ou valor igual ao normal). Só vale com o mês marcado como pago:
 * desmarcar faz a conta voltar ao valor normal. Parcela não usa (o valor dela fecha o total da compra).
 */
export function paidValue(item, ym) {
  if (!item || item.kind === 'parcela' || !item.paid || !Object.hasOwn(item.paid, ym) || !item.paid[ym] || !item.pv || !Object.hasOwn(item.pv, ym)) return null;
  const v = item.pv[ym];
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_MONEY ? r2(v) : null;
}
/** O valor pago guardado em `ym` tem um gasto por trás (do banco, ou lançado à mão e ligado à conta)? Falso no que o dono só marcou como pago, mesmo com outro valor (`mao`): o banco ainda pode trazer esse pagamento. */
export const pagaComGasto = (f, ym) => f?.pv?.[ym] != null && !f.mao?.[ym];
/** Diferença entre o pago e o valor normal da fixa em `ym` (positivo = veio acima). 0 sem valor pago guardado. */
export const paidOver = (item, ym) => { const p = paidValue(item, ym); return p == null ? 0 : r2(p - normalIn(item, ym)); };
/**
 * Dia do mês (1 a 31) a partir do qual a diferença entre o valor pago e o valor normal conta em `ym`: o primeiro dia da
 * semana em que o pagamento chegou do banco. `pf[ym]` (gravado por payFixed) guarda o dia em que chegou; o começo da
 * semana sai dele e de `ws` (dia em que a semana começa, cfg.ws). 1 = o mês inteiro: dado de antes desta regra (sem
 * `pf`), ou pagamento que chegou na semana do dia 1 ou antes. Se chegou depois que o mês acabou, conta da última
 * semana do mês (só acontece com a confirmação do dono: sozinho, esse caso vai para a fila; ver of.js).
 * Regra (ordem OF-R4): valor de semana que já passou não muda sozinho; a diferença cai só desse dia até o fim do mês.
 */
export function paidFrom(item, ym, ws = 1) {
  const d = item?.pf && typeof item.pf === 'object' && Object.hasOwn(item.pf, ym) ? item.pf[ym] : null;
  if (typeof d !== 'string' || !isDate(d) || !isYm(ym)) return 1;
  const fim = `${ym}-${pad(daysInMonth(ym))}`;
  return diaAberto(d > fim ? fim : d, ym, ws);
}
/** Parcelas: quanto falta pagar a partir de `ym` (inclusive, se ainda não paga) e em que mês termina. */
export function installmentLeft(item, ym) {
  const end = addMonths(item.first, (item.n || 1) - 1);
  let left = 0;
  for (let m = ym < item.first ? item.first : ym; m <= end; m = addMonths(m, 1)) {
    const i = installmentNo(item, m);
    if (!item.paid?.[m] && !(i === 1 && item.inWeek)) left += installmentValue(item, i);
  }
  return { end, left: r2(left) };
}

/**
 * Compra em `n` vezes feita em `d`. Devolve { entry, fixed }:
 * - entry: o lançamento da semana da compra, só com o valor da PRIMEIRA parcela (é o que sai agora);
 * - fixed: a parcela para Fixas (valor, 1 de n, termina em first + n - 1), marcada `inWeek` para a primeira não
 *   contar duas vezes. As parcelas 2..n entram na conta dos meses seguintes como qualquer fixa.
 * Centavos: todas as parcelas valem o total dividido e truncado; a diferença vai na primeira (`v1`), de modo que
 * a soma é exatamente o total. Com n = 1 não há fixa: é um lançamento comum. Entrada inválida (inclusive data que
 * não existe) devolve null; o motivo, para a tela, vem de installmentProblem.
 * day: dia do vencimento das próximas (padrão: o dia da compra). newId: gerador de id.
 */
export function installmentPurchase({ total, n, d, name = '', g = '', day, newId }) {
  const cents = Math.round(total * 100);
  if (!Number.isFinite(cents) || cents <= 0 || !Number.isInteger(n) || n < 1 || n > 420 || cents < n || !isDate(d)) return null;
  const entry = { id: newId(), d, v: cents / 100, g, n: name, t: 'out' };
  if (n === 1) return { entry, fixed: null };
  const each = Math.floor(cents / n), firstCents = cents - each * (n - 1);
  const fixed = { id: newId(), kind: 'parcela', name, v: each / 100, n, first: mkey(d), day: Math.min(31, Math.max(1, Math.trunc(day) || pkey(d).getDate())), inWeek: true, total: cents / 100, paid: { [mkey(d)]: d }, off: false };
  if (firstCents !== each) fixed.v1 = firstCents / 100;
  entry.v = firstCents / 100; entry.n = `${name} (1 de ${n})`.trim(); entry.inst = fixed.id;
  entry.buy = fixed.buy = newId(); // id comum da compra: liga os dois lados (ver purchasePair)
  return { entry, fixed };
}

/* ---------- compra parcelada: o lançamento "(1 de N)" e a parcela em Fixas são uma coisa só ---------- */
// Regra: os dois lados nascem juntos (installmentPurchase) e seguem juntos. No lançamento só a anotação e o grupo
// mudam; na parcela, só o nome e o dia do vencimento. Valor, data e número de parcelas não se editam: apaga-se a
// compra e lança-se de novo, porque mudar um lado só faria a soma deixar de fechar o total. Apagar um lado apaga o outro.
// Compra lançada antes de existir o id comum (`buy`) é reconhecida pela ligação antiga (entry.inst = id da parcela).

const PURCHASE_TAG = /\s*\(1 de \d+\)\s*$/;
/**
 * Os dois lados da compra parcelada a que `item` pertence (um lançamento ou uma fixa): { entry, fixed }.
 * Quem não é compra parcelada, ou perdeu o par, recebe null no lado que falta.
 */
export function purchasePair(entries = [], fixed = [], item) {
  if (!item) return { entry: null, fixed: null };
  if (item.kind != null) { // é uma fixa (lançamento não tem `kind`)
    const entry = item.kind === 'parcela' ? entries.find((e) => (item.buy && e.buy === item.buy) || (e.inst != null && e.inst === item.id)) ?? null : null;
    return { entry, fixed: fixed.find((f) => f.id === item.id) ?? item };
  }
  const fx = item.buy || item.inst ? fixed.find((f) => f.kind === 'parcela' && ((item.buy && f.buy === item.buy) || (item.inst != null && f.id === item.inst))) ?? null : null;
  return { entry: entries.find((e) => e.id === item.id) ?? item, fixed: fx };
}
/** `item` (lançamento ou fixa) é um lado de compra parcelada com os dois lados presentes? Então só edita por editPurchase. */
export const purchaseLocked = (entries, fixed, item) => { const p = purchasePair(entries, fixed, item); return !!(p.entry && p.fixed); };
/**
 * Edita a compra parcelada pelo lado que for. Só passam: `name` (a anotação do lançamento e o nome da parcela andam
 * juntos; o "(1 de N)" é recolocado), `g` (grupo do lançamento) e `day` (dia do vencimento das próximas, inteiro de 1 a 31).
 * Qualquer outra coisa no pedido (valor, data, parcelas) é ignorada. Não altera nada: devolve { entry, fixed } novos
 * para gravar no lugar dos antigos, ou null se `item` não é uma compra com os dois lados.
 */
export function editPurchase(entries, fixed, item, { name, g, day } = {}) {
  const p = purchasePair(entries, fixed, item);
  if (!p.entry || !p.fixed) return null;
  const nm = name == null ? null : String(name).replace(PURCHASE_TAG, '').trim().slice(0, 80);
  const fx = { ...p.fixed }, entry = { ...p.entry };
  if (nm) { fx.name = nm; entry.n = `${nm} (1 de ${fx.n})`; }
  if (typeof g === 'string' && g) entry.g = g;
  if (Number.isInteger(day) && day >= 1 && day <= 31) fx.day = day;
  return { entry, fixed: fx };
}
/**
 * Apaga `item` (lançamento ou fixa) e, se for compra parcelada, o outro lado junto. Não altera as listas: devolve
 * { entries, fixed, removed: { entry, fixed } } (em `removed`, o que saiu de cada lado, ou null), para poder desfazer.
 */
export function removePurchase(entries = [], fixed = [], item) {
  const p = purchasePair(entries, fixed, item), removed = { entry: entries.includes(p.entry) ? p.entry : null, fixed: fixed.includes(p.fixed) ? p.fixed : null };
  return { entries: entries.filter((e) => e !== removed.entry), fixed: fixed.filter((f) => f !== removed.fixed), removed };
}

/**
 * Por que uma compra parcelada não pode ser lançada, para a tela mostrar embaixo do campo certo:
 * { field: 'v' | 'n' | 'd', msg }, ou null se pode. `n` precisa ser inteiro de 2 a 420 (use parseTimes para ler).
 * Parcela que ficaria menor que R$ 0,01 tem motivo próprio.
 */
export function installmentProblem({ total, n, d }) {
  const cents = Math.round(total * 100);
  if (!Number.isFinite(cents) || cents <= 0) return { field: 'v', msg: 'Informe o valor total da compra.' };
  if (total > MAX_MONEY) return { field: 'v', msg: 'O maior valor aceito é R$ 9.999.999,99.' };
  if (!Number.isInteger(n) || n < 2 || n > 420) return { field: 'n', msg: 'Informe de 2 a 420 parcelas, em número inteiro.' };
  if (cents < n) return { field: 'v', msg: 'Valor baixo demais para parcelar: cada parcela ficaria menor que R$ 0,01.' };
  if (!isDate(d)) return { field: 'd', msg: 'Informe uma data que exista.' };
  return null;
}

/**
 * Fixas que vencem na semana que contém `k`: [{ id, name, kind, v, d (data do vencimento), ym, paid, no, n }],
 * em ordem de data. Semana que cruza dois meses olha os dois; dia que não existe no mês (31 em mês de 30, 29 a 31 em
 * fevereiro) vence no último dia. Fixa pausada, parcela fora do prazo e primeira parcela já lançada na semana não entram.
 */
export function weekDues(fixed = [], k, ws = 1) {
  const days = weekDays(k, ws), [start, end] = [days[0], days[6]], out = [];
  for (const ym of new Set([mkey(start), mkey(end)])) {
    for (const f of alive(fixed)) {
      const v = fixedIn(f, ym), d = dueDate(f, ym);
      if (!(v > 0) || d < start || d > end) continue;
      const row = { id: f.id, name: f.name, kind: f.kind, v, d, ym, paid: !!f.paid?.[ym] };
      if (f.kind === 'parcela') Object.assign(row, { no: installmentNo(f, ym), n: f.n });
      out.push(row);
    }
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : String(a.name) < String(b.name) ? -1 : 1));
}

/**
 * Dia do mês em que a fixa vence em `ym` (número). Dia 31 em mês de 30 (ou 29, 30 e 31 em fevereiro) cai no último dia
 * do mês. É a única conta do vencimento: a data da Semana (dueDate), a tarefa "Pagar X" e o texto de Fixas saem daqui.
 */
export const dueDay = (item, ym) => Math.min(Math.max(1, Math.trunc(item.day) || 1), daysInMonth(ym));
/** Dia em que a fixa vence em `ym` (AAAA-MM-DD). Ver dueDay. */
export const dueDate = (item, ym) => `${ym}-${pad(dueDay(item, ym))}`;

/**
 * Marca fixas como pagas sem tocar nas demais. pay: [{ id, ym, d, v?, from?, mao? }]. Devolve uma lista nova.
 * Com `v` (o valor pago, do banco ou digitado), a fixa guarda também quanto foi pago naquele mês (`pv[ym]`) e a conta do mês
 * passa a usar esse valor (ver fixedIn e paidValue). O valor da fixa para os outros meses (`v`) não muda.
 * Com `v`, guarda também `pf[ym]`: o dia em que o pagamento chegou (`from`; sem ele, o dia do pagamento, `d`). A
 * diferença para o valor normal só conta do começo da semana desse dia até o fim do mês, e as semanas que já passaram
 * ficam como estavam (ver paidFrom e weekAllow).
 * Com `mao` (o dono marcou como paga ao lançar ou pelo extrato, sem gasto lançado), guarda também `mao[ym]`: o banco ainda pode trazer o mesmo
 * pagamento, e ele não é outro gasto (ver pagaComGasto). Valor igual ao normal não precisa de nada disso: fica só a data.
 * Sem `v` ("Paga" em Contas), vale o valor normal: `pv`, `pf` e `mao` antigos do mesmo mês são retirados. Parcela nunca guarda valor pago.
 */
export function payFixed(fixed, pay) {
  return fixed.map((f) => {
    const mine = pay.filter((p) => p.id === f.id);
    if (!mine.length) return f;
    const pv = { ...(f.pv || {}) }, pf = { ...(f.pf || {}) }, mao = { ...(f.mao || {}) };
    for (const p of mine) {
      delete pv[p.ym]; delete pf[p.ym]; delete mao[p.ym];
      if (f.kind === 'parcela' || !(typeof p.v === 'number' && Number.isFinite(p.v) && p.v > 0 && p.v <= MAX_MONEY)) continue;
      if (p.mao) { if (r2(p.v) === r2(normalIn(f, p.ym))) continue; mao[p.ym] = 1; }
      pv[p.ym] = r2(p.v);
      const de = typeof p.from === 'string' && isDate(p.from) ? p.from : p.d;
      if (typeof de === 'string' && isDate(de)) pf[p.ym] = de;
    }
    const out = { ...f, paid: { ...(f.paid || {}), ...Object.fromEntries(mine.map((p) => [p.ym, p.d])) } };
    if (Object.keys(pv).length) out.pv = pv; else delete out.pv;
    if (Object.keys(pf).length) out.pf = pf; else delete out.pf;
    if (Object.keys(mao).length) out.mao = mao; else delete out.mao;
    return out;
  });
}
/** Desmarca o pagamento de fixas (o desfazer de payFixed): tira a data, o valor pago e o "desde quando" do mês. unpay: [{ id, ym }]. Com `today`, o que uma conta fora do mês ainda tirava dele (`fica`) sai só da semana de hoje em diante. Devolve uma lista nova. */
export function unpayFixed(fixed, unpay, today, ws = 1) {
  return fixed.map((f) => {
    const mine = unpay.filter((p) => p.id === f.id);
    if (!mine.length) return f;
    const paid = { ...(f.paid || {}) }, pv = { ...(f.pv || {}) }, pf = { ...(f.pf || {}) }, fica = { ...(f.fica || {}) }, mao = { ...(f.mao || {}) };
    for (const p of mine) { delete mao[p.ym]; delete paid[p.ym]; delete pv[p.ym]; delete pf[p.ym]; delete fica[p.ym]; }
    const out = { ...f, paid }; if (Object.keys(fica).length) out.fica = fica; else delete out.fica;
    if (Object.keys(pv).length) out.pv = pv; else delete out.pv;
    if (Object.keys(pf).length) out.pf = pf; else delete out.pf;
    if (Object.keys(mao).length) out.mao = mao; else delete out.mao;
    return today && mine.some((p) => ficou(f, p.ym) != null) ? comHistoria(f, out, today, ws) : out;
  });
}

/* ---------- metas ---------- */

const toCents = (x) => Math.round((Number(x) || 0) * 100);
/** Meses de `ym` até o mês do prazo, contando os dois (pelo menos 1: prazo vencido vale "tudo agora"). */
const monthsToDue = (goal, ym) => Math.max(1, monthsBetween(ym, mkey(goal.due)) + 1);
/** Linha do histórico da meta que dá para usar: data de verdade e valor numérico. O resto é ignorado. */
const logOk = (l) => typeof l?.d === 'string' && isDate(l.d) && Number.isFinite(l.v);
/**
 * Quanto havia guardado na meta quando `ym` começou: o guardado de hoje menos tudo o que o histórico (`log`) registra de
 * `ym` em diante (depósitos, retiradas e sobras de semana). Sem histórico, é o guardado de hoje. Nunca negativo.
 * O histórico guarda os últimos 60 movimentos: além disso a conta de meses antigos perde precisão (o mês atual só
 * perderia com mais de 60 movimentos no mesmo mês).
 */
export function goalSavedAt(goal, ym) {
  const since = (goal.log || []).reduce((a, l) => a + (logOk(l) && mkey(l.d) >= ym ? l.v : 0), 0);
  return Math.max(0, r2((goal.saved || 0) - since));
}
/**
 * A parcela de um mês, dado o guardado no começo dele: o valor fixado por mês, ou o que falta dividido pelos meses até
 * a data. Com prazo, é arredondada PARA CIMA no centavo (R$ 1.000,00 em 3 meses = 333,34, não 333,33): arredondada para
 * baixo, faltaria um centavo no fim e a meta só fecharia um mês depois do prazo. Nunca passa do que falta.
 */
function goalShare(goal, saved, ym) {
  const left = r2((goal.target || 0) - saved);
  if (goal.off || left <= 0) return 0;
  if (goal.pm > 0) return r2(Math.min(goal.pm, left));
  if (!goal.due) return 0;
  return Math.min(left, Math.ceil(toCents(left) / monthsToDue(goal, ym)) / 100);
}
/**
 * Quanto a meta tira da renda em `ym` (é o valor que entra em monthPlan). `now` é o mês de hoje (sem ele, vale `ym`).
 *
 * A parcela do mês é decidida com o que havia guardado NO COMEÇO do mês (goalSavedAt) e não muda mais dentro dele:
 * guardar, retirar ou mandar a sobra de uma semana para a meta não mexe no livre do mês nem no valor da semana.
 * Antes (até a rodada 4) a conta usava o guardado de hoje, e guardar a parcela fazia a reserva cair e o livre subir:
 * renda de 3.000, meta de 1.000 até fev/27, em dezembro: reserva 333,34 e livre 2.666,66; depois de guardar os 333,34
 * a reserva ia a 222,22 e o livre a 2.777,78. Agora fica em 333,34 e 2.666,66 o mês inteiro.
 *
 * Mês depois de `now`: a conta supõe que a parcela de cada mês até lá foi guardada inteira, nem mais nem menos. Assim
 * a semana que atravessa a virada também não muda com o depósito. Quando o mês vira, vale o guardado de verdade: quem
 * guardou a mais passa a ter parcela menor, quem guardou a menos (ou retirou) passa a ter parcela maior.
 * Mês antes de `now`: o guardado no começo daquele mês, pelo histórico.
 * Meta pausada não reserva nada, na hora (pausar é decisão sobre o plano, não é guardar).
 */
export function goalMonthly(meta, ym, now = ym) {
  const goal = inForce(meta, ym > now ? now : ym); // o que a meta pedia naquele mês
  if (!(ym > now)) return goalShare(goal, goalSavedAt(goal, ym), ym);
  let saved = goalSavedAt(goal, now);
  for (let m = now, i = 0; m < ym && i < 1200; m = addMonths(m, 1), i++) {
    const v = goalShare(goal, saved, m);
    if (!(v > 0)) break;
    saved = r2(saved + v);
  }
  return goalShare(goal, saved, ym);
}
/**
 * Quanto entrou na meta em `ym` por "Guardar" e "Retirar" (depósitos menos retiradas do mês; nunca negativo).
 * A sobra de semana mandada para a meta (linha com `wk`) não conta: ela é dinheiro a mais, não a parcela do mês.
 */
export const goalMonthDeposits = (goal, ym) => Math.max(0, r2((goal.log || []).reduce((a, l) => a + (logOk(l) && !l.wk && mkey(l.d) === ym ? l.v : 0), 0)));
/**
 * Quanto da parcela de `ym` ainda falta guardar: a parcela do mês menos o que já entrou nele, sem passar do que falta
 * para a meta. É o valor que a folha "Guardar" sugere; zero quando a parcela do mês já foi guardada (a folha abre com
 * o campo vazio em vez de sugerir uma segunda parcela).
 */
export function goalMonthRest(goal, ym) {
  const left = Math.max(0, r2((goal.target || 0) - (goal.saved || 0)));
  return Math.min(left, Math.max(0, r2(goalMonthly(goal, ym) - goalMonthDeposits(goal, ym))));
}

/** Maior previsão que vira data na tela: 50 anos. Além disso a conta não diz nada de útil. */
export const ETA_MAX_MONTHS = 600;
/**
 * Quando a meta fecha, no ritmo de `ym` (ver goalMonthly). Devolve sempre um estado, nunca vazio:
 * { state: 'done' } já alcançada; { state: 'none' } sem ritmo (pausada, sem valor por mês nem prazo, ou valor que
 * arredonda para zero); { state: 'ym', ym, months } fecha em `ym`, daqui a `months` meses contando este;
 * { state: 'far', years: 50 } levaria mais de 50 anos (a tela diz "mais de 50 anos" em vez de uma data que não existe).
 *
 * Regra do mês atual (decidida na rodada 4): o mês de `ym` conta na previsão só enquanto a parcela dele não foi
 * guardada. O histórico da meta (`log`) diz quanto já entrou no mês (goalMonthDeposits): se já entrou a parcela toda,
 * a contagem do que falta começa no mês seguinte; se entrou só uma parte, o resto da parcela ainda conta neste mês.
 * Assim guardar a parcela do mês não adianta nem atrasa a previsão. Exemplo: faltam R$ 8.600,00 a R$ 500,00 por mês,
 * em dezembro. Sem depósito em dezembro, chega em mai/28 (18 meses contando dezembro); com os 500 de dezembro já
 * guardados, jun/28 (18 meses a partir de janeiro).
 * Meta com prazo (sem valor por mês): a parcela é refeita todo mês, então quem a segue fecha exatamente no mês do
 * prazo, tenha ou não guardado neste mês. A previsão é o próprio prazo e nunca passa dele. (Se falta menos de um
 * centavo por mês, vai um centavo por mês e fecha antes.)
 */
export function goalEta(goal, ym) {
  const left = r2((goal.target || 0) - (goal.saved || 0));
  if (left <= 0) return { state: 'done' };
  // `pm` é o ritmo com o que falta hoje; a parcela deste mês (goalMonthly) foi decidida no começo dele.
  const pm = goalShare(goal, goal.saved || 0, ym);
  if (!(pm > 0)) return { state: 'none' };
  const leftC = toCents(left), depC = toCents(goalMonthDeposits(goal, ym));
  // Parcelas de `pmC` até fechar `leftC`; `shareC` é a parcela deste mês, da qual `depC` já foi guardado.
  const count = (pmC, shareC) => { const rem = Math.max(0, shareC - depC); return rem >= leftC ? 1 : 1 + Math.ceil((leftC - rem) / pmC); };
  let months;
  if (goal.pm > 0) months = count(toCents(pm), toCents(goalMonthly(goal, ym)));
  else { const n = monthsToDue(goal, ym); months = leftC >= n ? n : Math.min(n, count(1, 1)); }
  if (!(months <= ETA_MAX_MONTHS)) return { state: 'far', years: ETA_MAX_MONTHS / 12 };
  return { state: 'ym', ym: addMonths(ym, months - 1), months };
}
const reais = (n) => `R$ ${Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
/**
 * Guarda (`v` positivo) ou retira (`v` negativo) de uma meta em `today`. Não altera `goal`: devolve { goal, err: '' }
 * com a meta nova (guardado e histórico), ou { err } com a mensagem para a pessoa. Nada é cortado em silêncio:
 * depósito que faria o guardado passar de R$ 9.999.999,99 é recusado, e retirada maior que o guardado também.
 */
export function goalDeposit(goal, v, today) {
  const have = r2(Number(goal?.saved) || 0);
  if (typeof v !== 'number' || !Number.isFinite(v) || r2(v) === 0) return { err: 'Informe um valor maior que zero.' };
  v = r2(v);
  if (v < 0) {
    if (have <= 0) return { err: 'Não há valor guardado nesta meta.' };
    if (-v > have) return { err: `Só há ${reais(have)} guardados nesta meta.` };
  } else {
    const room = r2(MAX_MONEY - have);
    if (room <= 0) return { err: 'O guardado desta meta já está no maior valor aceito (R$ 9.999.999,99).' };
    if (v > room) return { err: `Com esse valor o guardado passaria de R$ 9.999.999,99, o maior valor aceito. Cabem mais ${reais(room)}.` };
  }
  return { err: '', goal: { ...goal, saved: r2(have + v), log: [...(goal.log || []), { d: today, v }].slice(-60) } };
}
/**
 * Troca o guardado de uma meta para `saved` (o campo "Já guardado" da folha Editar meta) deixando no histórico a
 * diferença, como um Guardar (para mais) ou um Retirar (para menos) feito em `today`. Sem a linha no histórico a conta
 * entendia que o valor novo já estava guardado no começo do mês, refazia a parcela e mudava o livre do mês e o valor
 * da semana (renda 3.000, meta de 1.000 até fev/27: trocar de 0,00 para 333,34 levava o livre de 2.666,66 a 2.777,78).
 * Meta nova (sem `prev`) não ganha linha: o que ela já traz guardado é o ponto de partida, de antes do mês.
 * Não altera `prev`: devolve { saved, log } para pôr na meta. `saved` que não é número de dinheiro vale zero.
 */
export function goalSetSaved(prev, saved, today) {
  const to = Number.isFinite(saved) && saved > 0 ? Math.min(MAX_MONEY, r2(saved)) : 0;
  const log = Array.isArray(prev?.log) ? prev.log : [];
  if (!prev) return { saved: to, log: [] };
  const diff = r2(to - r2(Number(prev.saved) || 0));
  if (diff === 0 || !isDate(today)) return { saved: to, log };
  return { saved: to, log: [...log, { d: today, v: diff }].slice(-60) };
}

/* ---------- mês e semana ---------- */

/** A conta do mês: renda - fixas - metas = livre. `now` é o mês de hoje (ver goalMonthly); sem ele, vale `ym`. */
export function monthPlan({ cfg, fixed = [], goals = [] }, ym, now = ym) {
  const income = r2((cfg?.income || []).reduce((a, i) => a + rendaEm(i, ym), 0));
  const fix = r2(fixed.reduce((a, f) => a + fixedIn(f, ym), 0));
  const goal = r2(goals.reduce((a, g) => a + goalMonthly(g, ym, now), 0));
  return { income, fixed: fix, goals: goal, free: r2(income - fix - goal) };
}

/**
 * Diferenças que NÃO se espalham pelo mês inteiro: [{ c, from }]. `c` (centavos) é quanto o livre do mês ficou
 * menor (positivo) ou maior (negativo) por causa de algo que chegou com o mês andando; `from` é o dia do mês (2 a 31) a
 * partir do qual essa diferença conta. Antes de `from` cada dia vale o que valia antes; de `from` ao fim do mês a
 * diferença é repartida por igual. O livre do mês (monthPlan) continua sendo a soma de todos os dias.
 * Regra (ordem OF-R4, decisões 1 e 2 da Claudia; ordem C8 para a troca à mão): valor de semana que já terminou não muda sozinho.
 *   0. Troca à mão (`was`): conta do primeiro dia da semana aberta no dia da troca.
 *   1. Fixa paga pelo banco com valor diferente do normal: conta do primeiro dia da semana aberta quando chegou (paidFrom).
 *      Com `from` = 1 (mês inteiro) a diferença já está no livre do mês e não entra aqui.
 *   2. Virada do mês (metas): até o último dia do mês anterior a conta supunha a parcela guardada inteira; no dia 1 vale o
 *      guardado de verdade (goalMonthly). A semana que atravessa a virada guarda o valor com que começou: os dias do mês
 *      novo que pertencem a ela seguem com a conta suposta, e a diferença cai do primeiro início de semana do mês em diante.
 *      Vale das viradas de TURN_FROM em diante: as de antes já aconteceram pela regra antiga, e refazê-las mudaria
 *      sozinho, no dia da atualização do app, o valor de semanas que já passaram. Meta sem `ini` (gravada antes desta
 *      regra) conta como já existente na virada; meta nova leva `ini` = mês em que foi criada (app.js, commitGoal).
 */
export const TURN_FROM = '2027-01';
/**
 * Os degraus do valor de um item dentro de `ym`: [{ from, c }], `c` = quanto subiu (centavos) a partir do dia `from` (2 a 31).
 * `valor(item, veio)` diz quanto um retrato do item vale no mês, antes ou depois de chegar o pagamento com valor.
 * `chegou`: o dia desse pagamento (paidFrom), ou 0; depois dele, trocar o valor normal não muda mais nada no mês, só pausar ou apagar. O valor final é o de monthPlan.
 */
function degraus(item, ym, ws, valor, chegou = 0) {
  const w = trocas(item).filter((x) => mkey(x.d) === ym);
  if (!w.length && !(chegou > 1)) return [];
  const passos = w.map((x, i) => ({ from: diaAberto(x.d, ym, ws), it: i + 1 < w.length ? comRetrato(item, w[i + 1]) : inForce(item, ym) }));
  if (chegou) passos.push({ from: chegou, pago: true });
  passos.sort((a, b) => a.from - b.from);
  let it = w.length ? comRetrato(item, w[0]) : inForce(item, ym), veio = false;
  const vale = () => toCents(valor(it, veio)), out = [];
  let era = vale();
  for (const p of passos) {
    if (p.pago) veio = true; else it = p.it;
    const c = vale() - era; era += c;
    if (c && p.from > 1) out.push({ from: p.from, c });
  }
  return out;
}
function monthShifts({ cfg, fixed = [], goals = [] }, ym, now = ym) {
  const out = [], ws = cfg?.ws ?? 1;
  for (const f of fixed) {
    const pago = paidValue(inForce(f, ym), ym) != null;
    if (pago || f.was) out.push(...degraus(f, ym, ws, (it, veio) => fixedIn(veio ? it : { ...it, pv: undefined }, ym), pago ? paidFrom(f, ym, ws) : 0));
  }
  for (const i of cfg?.income || []) if (i.was) for (const s of degraus(i, ym, ws, (it) => (it.off ? 0 : it.v))) out.push({ from: s.from, c: -s.c });
  if (!(ym > now)) for (const g of goals) if (g.was) out.push(...degraus(g, ym, ws, (it) => goalShare(it, goalSavedAt(g, ym), ym)));
  if (ym > now || ym < TURN_FROM || !goals.length) return out;
  const um = `${ym}-01`, ini = weekStart(um, ws);
  if (ini === um) return out; // o mês começa junto com a semana: nenhuma semana atravessa a virada
  const antes = addMonths(ym, -1);
  // Meta criada em `ym` ou depois (`ini`) não existia na virada: nada foi suposto para ela, e ela segue no mês inteiro.
  // Meta trocada à mão dentro de `ym`: a virada compara com o que ela pedia antes da troca (a troca já está em degraus).
  const naVirada = (g) => { const w = trocas(g).find((x) => mkey(x.d) >= ym); return w ? comRetrato(g, w) : inForce(g, ym); };
  const c = goals.reduce((a, g) => a + (isYm(g?.ini) && g.ini >= ym ? 0 : toCents(goalMonthly(naVirada(g), ym, now)) - toCents(goalMonthly(naVirada(g), ym, antes))), 0);
  if (c) out.push({ c, from: Number(addDays(ini, 7).slice(8)) });
  return out;
}
/**
 * O dinheiro de um conjunto de dias, como fração exata de centavos [num, den] (BigInt): cada dia vale o livre do mês
 * dele dividido pelos dias do mês, com as diferenças de monthShifts caindo só nos dias a que pertencem.
 * `semFixas`: desconsidera a diferença de fixa paga fora do normal (é o valor que a semana teria com a fixa no normal).
 */
function daysFrac(inteiro, days, now, semFixas = false) {
  const ctx = semFixas ? { ...inteiro, fixed: (inteiro.fixed || []).map((f) => (f.pv ? { ...f, pv: undefined, pf: undefined } : f)) } : inteiro;
  const porMes = new Map();
  for (const d of days) { const ym = mkey(d); if (!porMes.has(ym)) porMes.set(ym, []); porMes.get(ym).push(Number(d.slice(8))); }
  const termos = new Map(); // denominador -> numerador (centavos x dias)
  const soma = (den, num) => termos.set(den, (termos.get(den) || 0) + num);
  for (const [ym, dias] of porMes) {
    const dm = daysInMonth(ym), sh = monthShifts(ctx, ym, now);
    let livre = toCents(monthPlan(ctx, ym, now).free);
    for (const s of sh) livre += s.c; // o livre de antes das diferenças
    soma(dm, livre * dias.length);
    for (const s of sh) { const n = dias.filter((d) => d >= s.from).length; if (n) soma(dm - s.from + 1, -s.c * n); }
  }
  let num = 0n, den = 1n;
  for (const [d, n] of termos) { num = num * BigInt(d) + BigInt(n) * den; den *= BigInt(d); }
  return [num, den];
}
/** Fração de centavos arredondada uma vez, com meio centavo para longe do zero; devolve reais. */
function fracToMoney([num, den]) {
  const neg = num < 0n, a = neg ? -num : num, c = Number((2n * a + den) / (2n * den));
  return (neg ? -c : c) / 100;
}
/** Quanto vale o dia `k` (reais, sem arredondar): o livre do mês dele pelos dias do mês, com as diferenças de monthShifts. */
export const dayRate = (ctx, k, now) => { const [n, d] = daysFrac(ctx, [k], now); return Number(n) / Number(d) / 100; };

/**
 * O valor da semana: cada dia vale o livre do mês dele dividido pelos dias do mês. A soma é feita em centavos inteiros,
 * como fração exata (uma parte por mês que a semana toca), e arredondada uma vez só, com meio centavo para longe do
 * zero: 2.690,50 / 28 x 7 = 672,625 dá 672,63. Somar sete divisões em ponto flutuante dava 672,62.
 * Diferença que chega com o mês andando (fixa paga pelo banco fora do valor normal, parcela de meta refeita na virada do
 * mês) não mexe em semana que já passou: ver monthShifts. Exemplo: renda 3.000,00, fixa de 1.200,00 paga a 1.260,00 em
 * 20/01/2027: as semanas de 04/01 e 11/01 seguem 406,45; os 60,00 caem nos 14 dias de 18 a 31/01 (376,45 por semana).
 */
export function weekAllow(ctx, days, now) { return fracToMoney(daysFrac(ctx, days, now)); }
/**
 * Fixas pagas pelo banco fora do valor normal que mexem no valor desta semana: { de, para, fixas: [{ id, name, dif }] }.
 * `de` é o valor que a semana teria com essas fixas no valor normal, `para` é o valor da semana (weekAllow), `dif` é
 * quanto a fixa veio acima (positivo) ou abaixo do normal. Devolve null quando nenhuma mexe (ou a diferença some no
 * centavo). É o que a tela usa para dizer "valor da semana: de X para Y".
 */
export function weekMoved(ctx, days, now) {
  const de = fracToMoney(daysFrac(ctx, days, now, true)), para = weekAllow(ctx, days, now);
  if (de === para) return null;
  const fixas = [], visto = new Set();
  for (const ym of new Set(days.map(mkey))) for (const f of ctx.fixed || []) {
    const dif = fixedIn(f, ym) > 0 ? paidOver(f, ym) : 0, from = paidFrom(f, ym, ctx.cfg?.ws ?? 1);
    if (!dif || visto.has(f.id) || !days.some((d) => mkey(d) === ym && Number(d.slice(8)) >= from)) continue;
    visto.add(f.id); fixas.push({ id: f.id, name: f.name, dif });
  }
  return fixas.length ? { de, para, fixas } : null;
}

/** Planejado que ainda segura dinheiro: sem lançamento ligado e não descartado. */
export const holds = (p) => !p.entry && !p.skip && p.v > 0;

/**
 * Retrato da semana que contém `k`.
 * ctx: { cfg, fixed, goals, plan (itens planejados), entries (lançamentos: { d, v, g, t }) }; t = 'in' é entrada extra.
 *
 * O que veio da semana anterior (`carry`): só existe se a semana anterior foi FECHADA com destino "levar para a
 * próxima" (cfg.closes[início da semana] = { to: 'next' }). Aí a sobra soma e o estouro desconta. Com destino
 * "guardar numa meta" ('goal') ou "zerar" ('zero'), ou sem fechamento registrado, nada passa adiante: cada semana
 * começa do seu valor, como sempre foi. Ver closeWeek.
 *
 * ctx.conferir (opcional): (início, fim) -> gasto do banco daquela semana que ainda espera resposta (filaNaSemana, em of.js).
 * É gasto certo: sai do que sobra em TODO lugar (semana de hoje, passada, o que passa para a seguinte e o fechamento). Aqui ele
 * volta em `conferir`, e `sobra` = free - conferir é o que a tela mostra; `free` segue sendo só o que já foi lançado.
 * Pode devolver só o valor ou { conferir, planos }: `planos` são os ids dos planos que o app já sugere para um desses gastos. Até o
 * dono responder pesa só o gasto (C7-01): esses planos saem de `held` e de `reserved` e voltam em `noBanco`. E `vale`: quanto pesa o
 * lançamento do banco que parece uma conta do mês ou um lançamento feito à mão, para o mesmo dinheiro não sair duas vezes (BIA-1 e BIA-2).
 */
export function weekInfo(ctx, k, today, depth = 0) {
  const ws = ctx.cfg?.ws ?? 1;
  const days = weekDays(k, ws);
  const [start, end] = [days[0], days[6]];
  const now = isDate(today) ? mkey(today) : undefined; // o mês de hoje fixa a parcela das metas (ver goalMonthly)
  const allow = weekAllow(ctx, days, now);
  const byDay = Object.fromEntries(days.map((d) => [d, 0]));
  // O id do grupo vem dos dados: a soma é feita num Map, que não tem chave herdada ("constructor", "__proto__").
  const groupSum = new Map();
  const banco = ctx.conferir?.(start, end), comBanco = new Set(Array.isArray(banco?.planos) ? banco.planos : []);
  let spent = 0, extra = 0;
  for (const e of ctx.entries || []) {
    if (e.d < start || e.d > end) continue;
    const v = pesa(e, banco);
    if (e.t === 'in') { extra += v; continue; }
    spent += v; byDay[e.d] += v; groupSum.set(e.g, (groupSum.get(e.g) || 0) + v);
  }
  const byGroup = Object.fromEntries(groupSum);
  const daSemana = (ctx.plan || []).filter((p) => holds(p) && p.d >= start && p.d <= end);
  const held = daSemana.filter((p) => !comBanco.has(p.id)), noBanco = daSemana.filter((p) => comBanco.has(p.id));
  const reserved = held.reduce((a, p) => a + p.v, 0);
  // A semana anterior fechada com "levar" passa o que sobrou (ou faltou) nela, que por sua vez inclui o que ela recebeu.
  const closes = ctx.cfg?.closes || {};
  // Semana anterior ainda aberta em que a pessoa escolheu "tirar da semana que vem" (cfg.over, ver setWeekFix): o que
  // passou já desconta daqui, para a tela não prometer um valor que o fechamento vai diminuir. Sobra não passa sem fechar.
  const prev = addDays(start, -7), levar = closes[prev]?.to === 'next', tirar = !closes[prev]?.to && overChoice(ctx.cfg, prev) === 'next';
  const carry = (levar || tirar) && depth < 520 ? ((f) => (levar ? f : Math.min(0, f)))(weekInfo(ctx, prev, today, depth + 1).sobra) : 0;
  const free = r2(allow + extra + carry - spent - reserved), conferir = fila(typeof banco === 'number' ? { conferir: banco } : banco);
  // Dias que ainda contam para "por dia": de hoje ao fim da semana (semana futura: todos; passada: nenhum).
  const daysLeft = today > end ? 0 : today < start ? 7 : dayDiff(today, end) + 1;
  return {
    start, end, days, allow, moved: weekMoved(ctx, days, now), extra: r2(extra), spent: r2(spent), reserved: r2(reserved), free, conferir, sobra: r2(free - conferir), daysLeft, carry, closed: closes[start]?.to ? closes[start] : null,
    perDay: daysLeft ? r2(free / daysLeft) : 0, byDay, byGroup, held, noBanco,
  };
}

/* ---------- visual calmo: o que a Semana mostra e a tela "Ver como ajeitar" ---------- */

/** Saídas de uma semana que passou do valor: 'next' tira da semana que vem; 'zero' deixa assim (é o que vale sem escolha). */
export const FIX_TO = ['next', 'zero'];
/** A escolha guardada para a semana que começa em `start` (cfg.over = { início da semana: 'next' | 'zero' }), ou null. */
const overChoice = (cfg, start) => { const m = cfg?.over, v = m != null && typeof m === 'object' && Object.hasOwn(m, start) ? m[start] : null; return FIX_TO.includes(v) ? v : null; };
/** Quanto o lançamento `e` pesa: o valor dele, ou o que o banco diz em `vale` (Map de id -> reais) enquanto espera "É o que já entrou?". */
const pesa = (e, banco) => banco?.vale?.get?.(e.id) ?? e.v;
const fila = (o) => { const c = Number(o?.conferir); return Number.isFinite(c) && c > 0 ? r2(c) : 0; };

/**
 * O que a tela Semana mostra, no visual calmo. É a única conta da tela: ela não soma, não divide e não arredonda.
 * O gasto do banco que espera resposta (ctx.conferir, ver weekInfo) já sai do livre. `opt.conferir` põe outro valor no lugar dele.
 *
 * Devolve:
 *   start, end, endDow (dia da semana em que ela acaba, 0 = domingo: a tela escreve "até domingo")
 *   when      'cur' (a semana de hoje) | 'past' | 'future'
 *   state     'sobra' (R$ 1,00 ou mais) | 'pouco' (de R$ 0,01 a R$ 0,99: "Sobra menos de R$ 1") | 'zero' (0,00) | 'passou'
 *   big       o número grande, em reais inteiros. Sobra: para BAIXO (80,50 -> 80), nunca promete dinheiro que não existe.
 *             Passou: para CIMA (20,40 -> 21), não esconde furo. 'pouco' e 'zero': 0.
 *   free      o livre exato, com centavos (negativo se passou); over: quanto passou, exato (0 se não passou)
 *   daysLeft  dias que faltam contando hoje (semana passada: 0; futura: 7); lastDay: hoje é o último dia
 *   tip       a dica "dá uns R$ X por dia": sobra / dias que faltam, para baixo, em reais inteiros. null quando não há
 *             dica: fora da semana de hoje, no último dia, se der menos de R$ 1 ou se não sobra. tip x daysLeft <= big.
 *             Não existe estado "passou do dia": gastar mais que a dica num dia só deixa a dica de amanhã menor.
 *   fix       só em 'passou': { to: saída que vale ('next' | 'zero'), chosen: a pessoa escolheu? } (ver weekFix); senão null
 *   closed    o fechamento registrado (como em weekInfo) ou null
 *   dues      contas que vencem na semana (weekDues): o aviso continua aparecendo, também na semana que passou do valor
 *   detail    "Ver a conta da semana", com centavos: { allow, carry, extra, total, spent, reserved, conferir, free,
 *             byDay: [{ d, v }] (os 7 dias, em ordem) }. total = allow + carry + extra; free = total - spent - reserved - conferir.
 */
export function weekView(ctx, k, today, opt) {
  const w = weekInfo(ctx, k, today), conferir = opt ? fila(opt) : w.conferir;
  const freeC = toCents(w.free) - toCents(conferir), free = freeC / 100;
  const when = today > w.end ? 'past' : today < w.start ? 'future' : 'cur';
  const state = freeC < 0 ? 'passou' : freeC === 0 ? 'zero' : freeC < 100 ? 'pouco' : 'sobra';
  const big = freeC < 0 ? Math.ceil(-freeC / 100) : Math.floor(freeC / 100);
  const porDia = when === 'cur' && w.daysLeft > 1 && freeC > 0 ? Math.floor(freeC / w.daysLeft / 100) : 0;
  const chosen = overChoice(ctx.cfg, w.start);
  return {
    start: w.start, end: w.end, endDow: pkey(w.end).getDay(), when, state, big, free, over: freeC < 0 ? -freeC / 100 : 0,
    daysLeft: w.daysLeft, lastDay: when === 'cur' && w.daysLeft === 1, tip: porDia >= 1 ? porDia : null,
    fix: state === 'passou' ? { to: w.closed ? (w.closed.to === 'next' ? 'next' : 'zero') : chosen || 'zero', chosen: !w.closed && !!chosen } : null,
    closed: w.closed, dues: weekDues(ctx.fixed || [], k, ctx.cfg?.ws ?? 1),
    detail: { allow: w.allow, carry: w.carry, extra: w.extra, total: r2(w.allow + w.carry + w.extra), spent: w.spent, reserved: w.reserved, conferir, free, byDay: w.days.map((d) => ({ d, v: r2(w.byDay[d]) })) },
  };
}

/**
 * Os dados da tela "Ver como ajeitar", para a semana que contém `k` e passou do valor. null se ela não passou.
 * São só as saídas que o método já tem (os destinos de closeWeek); tirar de uma meta não existe aqui.
 *
 * Devolve { start, end, over (exato), big (reais inteiros, para cima), chosen ('next' | 'zero' | null), to (a que vale:
 *   a escolhida; sem escolha, 'zero'), suggested: 'next', open (dá para escolher ou trocar: a semana não foi fechada),
 *   next: { start, end } (a semana que vem), options: [
 *     { to: 'next', week: { before, after }, month: 0 }      "Tirar da semana que vem": ela vale `before` e começa com `after`
 *     { to: 'zero', week: { before, after }, month: -over }  "Deixar assim": a semana que vem não muda (after = before) e
 *   ] }                                                       o mês termina `over` abaixo do planejado
 * `week.before` é o que a tela mostra para a semana que vem sem este furo: já sem o que ela gastou, separou ou espera do banco.
 * `after` é o que ela passa a mostrar com a primeira opção; before - after = over. `month` é quanto o fim do mês muda se cada semana seguinte gastar exatamente o que a tela mostra.
 * O gasto do banco esperando resposta (ctx.conferir, ou `opt.conferir` no lugar dele) já conta como confirmado.
 */
export function weekFix(ctx, k, today, opt) {
  const w = weekInfo(ctx, k, today), overC = toCents(opt ? fila(opt) : w.conferir) - toCents(w.free);
  if (!(overC > 0)) return null;
  const over = overC / 100, chosen = w.closed ? null : overChoice(ctx.cfg, w.start);
  const n = weekInfo({ ...ctx, cfg: { ...ctx.cfg, closes: { ...(ctx.cfg?.closes || {}), [w.start]: null }, over: { ...(ctx.cfg?.over || {}), [w.start]: null } } }, addDays(w.start, 7), today);
  const before = n.sobra;
  return {
    start: w.start, end: w.end, over, big: Math.ceil(overC / 100), chosen, to: w.closed ? (w.closed.to === 'next' ? 'next' : 'zero') : chosen || 'zero', suggested: 'next', open: !w.closed,
    next: { start: n.start, end: n.end },
    options: [{ to: 'next', week: { before, after: (toCents(before) - overC) / 100 }, month: 0 }, { to: 'zero', week: { before, after: before }, month: -over }],
  };
}

/**
 * Guarda a saída escolhida em "Ver como ajeitar" para a semana que contém `k`. Não altera nada: devolve { over } para
 * gravar em cfg.over, ou null se a saída não existe, se a semana já foi fechada ou se ela não passou do valor.
 * Dá para trocar quantas vezes quiser até fechar. A escolha 'next' já aparece na semana seguinte (ver weekInfo); no
 * fechamento, a tela chama closeWeek com o `to` de weekFix. Semana fechada: vale o fechamento, a escolha é ignorada.
 */
export function setWeekFix(ctx, k, to, today, opt) {
  const f = FIX_TO.includes(to) ? weekFix(ctx, k, today, opt) : null;
  return f && f.open ? { over: { ...(ctx.cfg?.over || {}), [f.start]: to } } : null;
}

/**
 * Fecha a semana que contém `k` (já encerrada) e registra o destino do que sobrou ou faltou:
 *   'next' leva para a semana seguinte: sobra soma, estouro desconta;
 *   'goal' guarda a sobra na meta `goal` (id): entra em `saved` e no histórico da meta; nada passa adiante;
 *   'zero' não leva nada: a sobra fica na conta e o estouro é absorvido (o comportamento de quem não fecha).
 * Não altera nada: devolve { closes, goals, v } para gravar (closes vai em cfg.closes; goals só muda no destino 'goal'),
 * onde v é o que sobrou (ou faltou) na semana, já sem o gasto do banco que espera resposta (`sobra`, em weekInfo). Devolve null se a semana ainda não acabou, se já está fechada, se o
 * destino é inválido, ou se pedirem para guardar em meta um estouro, uma meta que não existe ou uma sobra que faria
 * o guardado da meta passar do maior valor aceito (ver goalDeposit).
 */
export function closeWeek(ctx, k, { to, goal, today }) {
  const w = weekInfo(ctx, k, today);
  if (!(today > w.end) || w.closed || !['next', 'goal', 'zero'].includes(to)) return null;
  const v = w.sobra, rec = { to, v, at: today };
  let goals = ctx.goals || [];
  if (to === 'goal') {
    const alvo = goals.find((g) => g.id === goal);
    if (!(v > 0) || !alvo || r2((alvo.saved || 0) + v) > MAX_MONEY) return null; // passaria do teto: não guarda (nem corta)
    rec.goal = goal;
    goals = goals.map((g) => (g.id === goal ? { ...g, saved: r2((g.saved || 0) + v), log: [...(g.log || []), { d: today, v, wk: w.start }].slice(-60) } : g));
  }
  return { closes: { ...(ctx.cfg?.closes || {}), [w.start]: rec }, goals, v };
}

/** Desfaz o fechamento da semana que contém `k`. Se a sobra tinha ido para uma meta, sai de lá (sem ficar negativa). */
export function reopenWeek(ctx, k) {
  const start = weekStart(k, ctx.cfg?.ws ?? 1), rec = ctx.cfg?.closes?.[start];
  if (!rec?.to) return null;
  let goals = ctx.goals || [];
  if (rec.to === 'goal') goals = goals.map((g) => (g.id === rec.goal ? { ...g, saved: r2(Math.max(0, (g.saved || 0) - rec.v)), log: (g.log || []).filter((l) => l.wk !== start) } : g));
  return { closes: { ...ctx.cfg.closes, [start]: null }, goals };
}

/**
 * Ritmo do mês até `today`: quanto do livre do mês já foi gasto contra o que o calendário previa.
 * ctx.conferirMes (opcional): (ym) -> gasto do banco daquele mês que ainda espera resposta (filaNoMes, em of.js). Como na Semana,
 * é gasto certo: já está em `spent`, `ahead` e `left`, e volta à parte em `conferir`. Pode devolver só o valor ou { conferir, vale } (bancoNoMes).
 */
export function monthPace(ctx, ym, today) {
  const plan = monthPlan(ctx, ym, isDate(today) ? mkey(today) : undefined);
  const n = daysInMonth(ym);
  const passed = mkey(today) > ym ? n : mkey(today) < ym ? 0 : pkey(today).getDate();
  const banco = ctx.conferirMes?.(ym);
  let spent = 0;
  for (const e of ctx.entries || []) if (mkey(e.d) === ym) spent += e.t === 'in' ? -pesa(e, banco) : pesa(e, banco);
  // O previsto até hoje é a soma do que cada dia vale (não mais livre/dias x dias passados): assim a fixa que o banco
  // trouxe acima do normal no dia 20 não refaz, para trás, o previsto dos dias 1 a 17 (mesma regra de weekAllow).
  const now = isDate(today) ? mkey(today) : undefined;
  const expected = passed ? fracToMoney(daysFrac(ctx, Array.from({ length: passed }, (_, i) => `${ym}-${pad(i + 1)}`), now)) : 0;
  const conferir = fila(typeof banco === 'number' ? { conferir: banco } : banco);
  spent += conferir;
  return { ...plan, spent: r2(spent), conferir, expected, ahead: r2(expected - spent), left: r2(plan.free - spent) };
}

/* ---------- integração: Aranda (tarefas) e Manga (idas ao mercado) ---------- */

/**
 * O id do item de plano de uma tarefa do Aranda: sempre o mesmo, nos dois apps (INTEGRACAO.md, R5; `idDoCusto`, no Aranda). Assim o custo
 * posto dos dois lados sem um ter visto o outro é UM item na mescla (F6-L1), e o que foi tirado não renasce (F6-L2).
 * '' se o id da tarefa não couber no formato: aí quem chama sorteia um.
 */
export const idDaTarefa = (ref) => (/^[A-Za-z0-9_-]{1,37}$/.test(String(ref)) ? `ar-${ref}` : '');
/** Como um plano foi resolvido: o id do lançamento, 'skip' ("não gastei") ou '' (em aberto). */
const fechado = (p) => (p?.src ? p.entry || (p.skip ? 'skip' : '') : '');
/**
 * Plano já lançado ou "não gastei" não reabre porque o outro lado mudou o valor sem saber (item 7): o Aranda mudava o custo depois do lançamento
 * ainda não enviado, o item dele era o mais novo, a ligação se perdia, e a semana descontava o gasto e o plano. Prepara o documento `a` para a
 * mescla com `b`: item em aberto de `a`, mais novo que o mesmo item resolvido em `b`, passa a ser o resolvido. Só reabre quem se soltou de
 * propósito, no Real: esse diz em `so` do que se soltou e em `se` a hora em que aquela ligação foi feita (`fe`, stampDoc). O id sozinho não basta:
 * quem se soltou e voltou ao MESMO lançamento (apagar e Desfazer) é outra ligação, e a marca antiga não a desfaz (LEO-7b). Não altera o que recebe.
 */
export function fechadoFica(a, b) {
  if (!Array.isArray(a?.items) || !Array.isArray(b?.items)) return a;
  const por = new Map(b.items.filter(fechado).map((p) => [p.id, p])), volta = (p) => { const c = por.get(p.id); return c && !fechado(p) && !(p.so === fechado(c) && (p.se || 0) >= (c.fe || 0)) && (p.u || 0) >= (c.u || 0) ? { ...c, ...(p.u ? { u: p.u } : {}) } : p; };
  const items = a.items.map(volta); return items.some((p, i) => p !== a.items[i]) ? { ...a, items } : a;
}
/**
 * Uma tarefa do Aranda, ou uma ida ao mercado do Manga, tem um planejado só. Dois aparelhos (ou versões antigas, que sorteavam o id) podem
 * ter criado um cada: depois da mescla fica um. Se um já foi lançado ou está como "não gastei", ele responde pela tarefa e os abertos saem;
 * senão fica a ida ajustada à mão e, depois, o mexido por último. O que sai ganha marca em `del`. Lançado nunca sai. O resultado não depende
 * da ordem da mescla. Devolve o mesmo documento quando não há repetido.
 */
export function umPorRef(doc) {
  if (!isObj(doc) || !Array.isArray(doc.items)) return doc;
  const por = new Map();
  for (const p of doc.items) if (isObj(p) && (p.src === 'aranda' || p.src === 'manga') && p.ref != null) { const k = `${p.src}|${p.ref}`; por.set(k, [...(por.get(k) || []), p]); }
  const sai = new Set(), fechado = (p) => !!p.entry || !!p.skip;
  for (const l of por.values()) {
    if (l.length < 2) continue;
    const abertos = l.filter((p) => !fechado(p)).sort((a, b) => (b.adj ? 1 : 0) - (a.adj ? 1 : 0) || (b.u || 0) - (a.u || 0) || (canon(a) < canon(b) ? -1 : 1));
    for (const p of l.some(fechado) ? abertos : abertos.slice(1)) sai.add(p);
  }
  if (!sai.size) return doc;
  const del = { ...(doc.del || {}) }; for (const p of sai) del[p.id] = Math.max(del[p.id] || 0, p.u || 1);
  return { ...doc, items: doc.items.filter((p) => !sai.has(p)), del };
}

/**
 * Acerta os itens planejados com o que está nos outros apps. Não apaga nada: o que sumiu de lá fica marcado
 * para a pessoa decidir (lançar o gasto ou descartar).
 * todos: tarefas do Aranda [{ id, date, text, done }] ou null se não deu para ler.
 * shop: itens da lista de compras do Manga [{ when, done, spent? }] ou null. est: valor estimado de uma ida ao mercado.
 * `spent` (quanto custou, em reais; o Manga passa a gravar no item comprado) é somado por data e vai para o planejado
 * como `spent`, para a tela já sugerir o valor pago em "Quanto custou?". Sem `spent`, nada muda. Se a ida continua na
 * lista e nenhum item traz mais `spent`, a sugestão sai; se a data some da lista (lista limpa), a última sugestão fica.
 */
export function reconcile(items, { todos, shop, today, est = 0, newId }) {
  let changed = false;
  const out = items.map((p) => ({ ...p }));
  const set = (p, patch) => { for (const [key, v] of Object.entries(patch)) if (p[key] !== v) { p[key] = v; changed = true; } };

  if (todos) {
    const byId = new Map(todos.map((t) => [String(t.id), t]));
    for (const p of out) {
      if (p.src !== 'aranda' || p.entry || p.skip) continue;
      const t = byId.get(String(p.ref));
      if (!t) set(p, { gone: true });
      else set(p, { name: t.text, d: t.date, done: !!t.done, gone: false });
    }
  }
  if (shop) {
    // Uma ida ao mercado = uma data da lista. Data vencida com item por comprar conta como hoje, como no Manga.
    const trips = new Map();
    for (const i of shop) {
      if (!i.when) continue;
      const t = trips.get(i.when) || { n: 0, open: 0, spent: null };
      t.n++; if (!i.done) t.open++;
      if (typeof i.spent === 'number' && Number.isFinite(i.spent) && i.spent >= 0) t.spent = r2((t.spent || 0) + i.spent);
      trips.set(i.when, t);
    }
    for (const p of out) {
      if (p.src !== 'manga' || p.entry || p.skip) continue;
      const t = trips.get(p.ref);
      if (!t) set(p, { done: true });
      else {
        set(p, { n: t.n, done: t.open === 0, d: t.open && p.ref < today ? today : p.ref, ...(t.spent != null ? { spent: Math.min(t.spent, MAX_MONEY) } : {}) });
        if (t.spent == null && 'spent' in p) { delete p.spent; changed = true; } // o valor foi apagado no Manga: a sugestão antiga não fica valendo
      }
    }
    for (const [when, t] of trips) {
      if (!t.open || out.some((p) => p.src === 'manga' && p.ref === when)) continue;
      out.push({ id: newId(), src: 'manga', ref: when, name: 'Ida ao mercado', d: when < today ? today : when, v: est, g: 'mercado', n: t.n, done: false });
      changed = true;
    }
  }
  return { items: out, changed };
}

/** Planejados que pedem uma decisão: feitos ou sumidos no outro app, ou com a data já passada. */
/** Valor pago que o Manga informou para uma ida ao mercado ainda não lançada; 0 quando não há o que sugerir. */
export const paidHint = (p) => (p && p.src === 'manga' && !p.entry && !p.skip && typeof p.spent === 'number' && Number.isFinite(p.spent) && p.spent > 0 ? r2(p.spent) : 0);

export const pending = (items, today) => items.filter((p) => !p.entry && !p.skip && (p.done || p.gone || p.d < today));

/** Mediana das últimas idas ao mercado lançadas (até 6; só gasto ligado a uma ida do Manga, `plan: 'manga'`). 0 sem histórico. */
export function marketHistory(entries = []) {
  const vs = entries.filter((e) => e.plan === 'manga' && e.v > 0).sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 6).map((e) => e.v).sort((a, b) => a - b);
  if (!vs.length) return 0;
  const mid = vs.length >> 1;
  return r2(vs.length % 2 ? vs[mid] : (vs[mid - 1] + vs[mid]) / 2);
}
/**
 * Quanto vale uma ida ao mercado prevista, e de onde vem o número: { v, src, hist }.
 * - src 'definido': o valor típico que a pessoa definiu (`typed`, cfg.market). Vale sobre o histórico até ela apagar
 *   (cfg.market de volta a 0).
 * - src 'historico': sem valor definido, a mediana das últimas idas lançadas.
 * - src 'nenhum': sem valor definido e sem histórico; v = 0 (a ida fica "sem valor").
 * `hist` é a mediana do histórico (0 se não há), para a tela poder dizer as duas coisas.
 */
export function marketInfo(entries = [], typed = 0) {
  const hist = marketHistory(entries), t = Number.isFinite(typed) && typed > 0 ? r2(typed) : 0;
  return t > 0 ? { v: t, src: 'definido', hist } : hist > 0 ? { v: hist, src: 'historico', hist } : { v: 0, src: 'nenhum', hist: 0 };
}
/** O valor de uma ida ao mercado prevista (ver marketInfo): o definido pela pessoa; sem ele, o do histórico; sem os dois, 0. */
export const marketEstimate = (entries, typed = 0) => marketInfo(entries, typed).v;
/**
 * Lê o campo "Valor típico de uma ida ao mercado". Devolve { v, err }. Vazio e zero são recusados com "Informe o valor."
 * (zero não é um valor típico; para deixar de usar o valor definido existe a ação de apagar, que grava cfg.market = 0).
 */
export function marketField(s) {
  const a = moneyField(s, { min: 0 });
  return a.err || a.v === 0 ? { v: null, err: a.err || 'Informe o valor.' } : { v: a.v, err: '' };
}
/**
 * Põe a estimativa `est` nas idas ao mercado previstas: item do Manga sem lançamento, que não foi descartado e que
 * ninguém ajustou à mão (sem a marca `adj`). Roda sempre que a estimativa pode ter mudado (histórico novo, valor
 * definido ou apagado), não só ao salvar o campo. Não altera `items`: devolve { items, changed, n } (n = idas que mudaram).
 * Ida de semana que já terminou fica com o valor que tinha (OF-R4-A2): senão, lançar a ida desta semana mudava a sobra da
 * semana passada, até fechada. opts: { today (padrão: hoje), ws (cfg.ws; padrão: segunda) } dizem qual é a semana de hoje.
 */
export function applyMarket(items = [], est = 0, { today = dkey(new Date()), ws = 1 } = {}) {
  let n = 0;
  const aberta = weekStart(today, ws);
  const out = items.map((p) => (p.src === 'manga' && !p.entry && !p.skip && !p.adj && p.v !== est && !(p.d < aberta) ? (n++, { ...p, v: est }) : p));
  return { items: n ? out : items, changed: n > 0, n };
}

/* ---------- sincronização entre aparelhos: mescla por item ---------- */
//
// Cada documento de real_docs (cfg, fixed, goals, plan, m-AAAA-MM) carrega, dentro do próprio JSON, o que a mescla
// precisa. Não há mudança de esquema no banco.
//   item.u   quando o item de uma lista (lançamento, fixa, meta, planejado, renda, grupo) mudou pela última vez (ms)
//   doc.del  { id: ms } itens excluídos. A exclusão é uma marca, não uma ausência: sem ela, o outro aparelho,
//            que ainda tem o item, o devolveria na mescla
//   doc.fu   { campo: ms } quando cada campo que não é lista mudou (ex.: cfg.ws, cfg.market, cfg.rules)
//   doc.u    quando o documento mudou pela última vez
// Vale o mais recente POR ITEM. Limites conhecidos: o relógio é o de cada aparelho (relógio errado pode fazer uma
// edição antiga vencer); duas edições do MESMO item em aparelhos diferentes não são combinadas campo a campo, fica
// a mais recente inteira; item gravado antes desta versão (sem `u`) vale como o mais antigo possível.

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const isList = (v) => Array.isArray(v) && v.every((x) => isObj(x) && x.id != null);
const SYNC_META = new Set(['u', 'fu', 'del']);
// Os mapas da sincronização (del, fu) têm chave que vem dos dados (id de item, nome de campo). Dentro das contas eles
// são objetos SEM protótipo, e todo campo é lido com `own`: assim "constructor", "__proto__" e "toString" são chaves
// como outras quaisquer, e nunca o que um objeto comum herda. Na saída voltam a ser objetos comuns (plain).
const own = (o, k) => (o != null && Object.hasOwn(o, k) ? o[k] : undefined);
const plain = (o) => ({ ...o });
const maxMap = (a, b) => { const o = Object.create(null); for (const m of [a, b]) for (const [k, v] of Object.entries(isObj(m) ? m : {})) o[k] = Math.max(o[k] || 0, v || 0); return o; };
const noU = (it) => { const { u, ...rest } = it; return rest; };

/* Mapas de texto (cfg.rules e cfg.fixAlias): a chave é um pedaço de descrição de extrato. Esquecer uma chave não pode
   deixar o texto guardado; por isso a exclusão vira uma MARCA sem texto: "#" + hash curto da chave, com a data
   (AAAA-MM-DD) como valor. A marca impede a chave de voltar pelo outro aparelho na mescla e é limpa depois de 90 dias.
   Marca com valor null = cancelada (a pessoa ensinou a mesma chave de novo). */
const TEXT_MAPS = new Set(['rules', 'fixAlias']);
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);
const TOMB = /^#[0-9a-f]{8}$/;
export const TOMB_DAYS = 90;
/** Nome interno do JavaScript, que nunca pode ser chave de mapa guardado. */
export const reservedKey = (k) => RESERVED.has(k);
export const isTomb = (k) => TOMB.test(k);
/** A marca de exclusão de uma chave: "#" e 8 dígitos hexadecimais (FNV-1a de 32 bits). Não guarda o texto, mas não é segredo: dá para testar descrições prováveis contra ela. */
export function mapTomb(key) {
  let h = 0x811c9dc5; const t = String(key);
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `#${(h >>> 0).toString(16).padStart(8, '0')}`;
}
/**
 * Limpa um mapa de texto. Sempre: tira chave reservada. Com `day` (AAAA-MM-DD, o "hoje" de quem chama): marca com
 * mais de 90 dias ou com valor estranho sai; chave apagada no formato antigo (valor null, texto à vista) vira marca
 * sem texto; chave que tem marca valendo sai. Não altera `m`; devolve outro objeto.
 */
export function sweepTextMap(m, day) {
  if (!isObj(m)) return m;
  const out = {};
  for (const k of Object.keys(m)) if (!RESERVED.has(k)) out[k] = m[k];
  if (!isDate(day)) return out;
  for (const k of Object.keys(out)) if (isTomb(k) && out[k] !== null && !(isDate(out[k]) && dayDiff(out[k], day) <= TOMB_DAYS)) delete out[k];
  for (const k of Object.keys(out)) if (!isTomb(k) && out[k] === null) { delete out[k]; if (!Object.hasOwn(out, mapTomb(k))) out[mapTomb(k)] = day; }
  for (const k of Object.keys(out)) if (!isTomb(k) && isDate(out[mapTomb(k)])) delete out[k];
  return out;
}
const utcDay = (ms) => { try { return ms > 0 ? new Date(ms).toISOString().slice(0, 10) : null; } catch (e) { return null; } };

/* ---------- a cópia do aparelho que espera a conta voltar ---------- */

const DOC_IDS = ['cfg', 'fixed', 'goals', 'plan', 'of'];
/** `id` é o id de um documento do Real em real_docs (cfg, fixed, goals, plan, of ou m-AAAA-MM)? */
export const isDocId = (id) => typeof id === 'string' && (DOC_IDS.includes(id) || (id.startsWith('m-') && isYm(id.slice(2))));
/** Por quantos dias a cópia com alteração por enviar espera, no aparelho, a mesma conta voltar. */
export const COPY_WAIT_DAYS = 30;
/**
 * O que fica guardado no aparelho quando a sessão acaba (ou o app abre sem sessão) e há alteração que não chegou à conta.
 * `o` é a cópia como está no aparelho (real:v1, já lida do JSON); `now`, o relógio em ms. Devolve a cópia enxuta, ou
 * null quando não há o que esperar (aí quem chama apaga a chave):
 * - fica só o que falta enviar: o id da conta (`uid`), a lista `pend` e os documentos dela. Documento já sincronizado,
 *   e tudo o que veio do Aranda e do Manga (`ext`), sai: sem sessão, o aparelho não guarda o que a conta já tem;
 * - leva a marca `wait` e a data em que começou a esperar (`at`). Reler não renova a data. Passados COPY_WAIT_DAYS
 *   dias, devolve null: a alteração não enviada é descartada;
 * - sem dono, sem nada pendente, ou com pendência que não tem conteúdo: null.
 * Não altera `o`.
 */
export function waitingCopy(o, now) {
  if (!isObj(o) || typeof o.uid !== 'string' || !o.uid || !Array.isArray(o.pend)) return null;
  const at = o.wait && Number.isFinite(o.at) && o.at > 0 && o.at <= now ? o.at : now;
  if (now - at > COPY_WAIT_DAYS * 864e5) return null;
  const out = { uid: o.uid, pend: [], wait: 1, at, months: {} };
  for (const id of new Set(o.pend.filter(isDocId))) {
    const b = id.startsWith('m-') ? own(o.months, id.slice(2)) : own(o, id);
    if (!isObj(b)) continue;
    out.pend.push(id);
    if (id.startsWith('m-')) out.months[id.slice(2)] = b; else out[id] = b;
  }
  return out.pend.length ? out : null;
}
/** Começo do nome das chaves em que cada aba guarda, no aparelho, o que ela tem por enviar (real:pend:<aba>). */
export const TAB_COPY = 'real:pend:';
/**
 * O que UMA aba guarda no aparelho sobre a própria fila de envio, numa chave só dela (TAB_COPY + id da aba). Existe
 * porque a cópia inteira (real:v1) é uma só para todas as abas e a última que grava vence: a aba que voltava ao foco
 * regravava a cópia sem a pendência da outra, e o lançamento não enviado da outra sumia (R5-04, achados do Léo).
 * - `uid`: a conta; `ids`: os documentos na fila desta aba; `get(id)`: o documento como está na memória;
 * - `at`: desde quando esta fila espera (ms). Mantém a data mais antiga: adotar a fila de outra aba não renova o prazo.
 * Devolve { uid, at, pend, docs } só com o que falta enviar, ou null quando não há nada (aí quem chama apaga a chave).
 */
export function tabCopy(uid, ids, get, at) {
  if (typeof uid !== 'string' || !uid) return null;
  const out = { uid, at, pend: [], docs: {} };
  for (const id of new Set([...(ids || [])].filter(isDocId))) { const b = get(id); if (isObj(b)) { out.pend.push(id); out.docs[id] = b; } }
  return out.pend.length ? out : null;
}
/**
 * Lê as filas que as abas deixaram no aparelho. `items` é a lista [chave, valor já lido do JSON] das chaves TAB_COPY;
 * `uid` é a conta de quem pergunta ('' ou null = ninguém entrou: nada é de ninguém, só se olha o prazo); `now`, o relógio.
 * Devolve { keep: [{ key, at, pend, docs }], drop: [chave] }:
 * - `drop`: valor torto, sem dono, de outra conta (quando há conta), vencido (mais de COPY_WAIT_DAYS dias) ou sem
 *   documento que sirva. Quem chama apaga essas chaves: nada disso é adotado, nunca.
 * - `keep`: filas da mesma conta dentro do prazo, só com ids de documento do Real e corpo que é objeto (o conteúdo ainda
 *   passa pelo conferente de quem chama). Data no futuro vale `now`, como em waitingCopy. Não altera nada.
 */
export function tabCopies(items, uid, now) {
  const keep = [], drop = [];
  for (const it of Array.isArray(items) ? items : []) {
    const key = Array.isArray(it) ? it[0] : null, o = Array.isArray(it) ? it[1] : null;
    if (typeof key !== 'string' || !key.startsWith(TAB_COPY)) continue;
    const at = isObj(o) && Number.isFinite(o.at) && o.at > 0 && o.at <= now ? o.at : now;
    if (!isObj(o) || typeof o.uid !== 'string' || !o.uid || (uid && o.uid !== uid) || !Array.isArray(o.pend) || !isObj(o.docs) || now - at > COPY_WAIT_DAYS * 864e5) { drop.push(key); continue; }
    const docs = {}, pend = [];
    for (const id of new Set(o.pend.filter(isDocId))) { const b = own(o.docs, id); if (isObj(b)) { pend.push(id); docs[id] = b; } }
    if (pend.length) keep.push({ key, uid: o.uid, at, pend, docs }); else drop.push(key);
  }
  return { keep, drop };
}
/**
 * A sessão em que esta aba estava foi encerrada pelo botão Sair (de qualquer aba)? `mark` é a marca que o botão grava
 * no aparelho antes de sair ({ uid, t }: id da conta e hora, sem dado nenhum); `uid` e `since` são a conta desta aba e
 * quando ela entrou. Vale para qualquer aba que já estava dentro na hora da marca, acorde ela quando acordar (antes era
 * uma janela de 15 s: a aba que acordava depois guardava de novo o que a pessoa tinha mandado apagar). Sessão aberta
 * DEPOIS da marca não é dela. Marca torta, de outra conta ou com hora no futuro não vale.
 */
export function leftByButton(mark, uid, since, now) {
  return isObj(mark) && typeof uid === 'string' && !!uid && mark.uid === uid && Number.isFinite(mark.t) && Number.isFinite(since) && mark.t >= since && mark.t <= now;
}
/**
 * LEO-17: sair pelo botão apaga do aparelho só o que a pessoa viu no aviso e aceitou perder. Sem internet a saída pode
 * levar meio minuto; o que outra aba guardar nesse tempo não estava no aviso e fica à espera da conta.
 * `aceitos` são pares [id do documento, texto canônico dele]: o retrato do que esperava envio na hora do aviso.
 */
const porEnviar = (copy, items, uid, now) => {
  const w = waitingCopy(copy, now), out = [];
  if (w && w.uid === uid) for (const id of w.pend) out.push([id, canon(id.startsWith('m-') ? w.months[id.slice(2)] : w[id])]);
  for (const c of tabCopies(items, uid, now).keep) for (const id of c.pend) out.push([id, canon(c.docs[id])]);
  return out;
};
/** O retrato: tudo o que espera envio no aparelho agora (a cópia inteira `copy` e as filas `items` de cada aba), da conta `uid`. */
export function retratoDaSaida(copy, items, uid, now) { return typeof uid === 'string' && uid ? porEnviar(copy, items, uid, now) : []; }
/**
 * O que sobra no aparelho depois da saída pelo botão. Devolve { copy, items }: `copy` é a cópia enxuta só com o que não
 * foi aceito perder (ou null: apagar); `items`, as filas que mudam, [chave, valor novo ou null para apagar]. Fila que não
 * aparece em `items` fica como está. Documento com o mesmo id e outro conteúdo não foi aceito: fica. Não altera nada.
 */
export function semOsAceitos(copy, items, aceitos, now) {
  const viu = new Set((aceitos || []).map(([id, t]) => `${id} ${t}`)), foi = (id, b) => viu.has(`${id} ${canon(b)}`);
  const w = waitingCopy(copy, now), { keep, drop } = tabCopies(items, '', now), out = drop.map((k) => [k, null]);
  if (w) for (const id of [...w.pend]) { const mes = id.startsWith('m-'), k = mes ? id.slice(2) : id, de = mes ? w.months : w; if (foi(id, de[k])) { w.pend.splice(w.pend.indexOf(id), 1); delete de[k]; } }
  for (const c of keep) {
    const fica = c.pend.filter((id) => !foi(id, c.docs[id])); if (fica.length === c.pend.length) continue;
    out.push([c.key, fica.length ? { uid: c.uid, at: c.at, pend: fica, docs: Object.fromEntries(fica.map((id) => [id, c.docs[id]])) } : null]);
  }
  return { copy: w?.pend.length ? w : null, items: out };
}
/**
 * A aba que sai porque OUTRA apertou Sair separa a própria fila pela hora do retrato (`de`): o que foi alterado até ali
 * estava no aviso; o que veio depois, não. `at` diz quando cada documento foi alterado (Map id -> ms); sem hora, fica.
 */
export function separaPelaHora(ids, at, de) {
  const antes = [], depois = []; for (const id of ids) (Number.isFinite(at?.get(id)) && at.get(id) <= de ? antes : depois).push(id);
  return { antes, depois };
}
/** Maior número de alterações "em outra aba" que o aviso de saída mostra. Uma conta de verdade tem poucas dezenas de documentos. */
export const ASK_MAX = 500;
/**
 * Antes de sair pelo botão: quantas alterações ainda não enviadas existem FORA desta aba (outra aba do Real aberta na
 * mesma conta, ou uma aba que já fechou e deixou a pendência na cópia do aparelho). Sair apaga a cópia do aparelho e a
 * outra aba sai junto, então a pessoa tem de ser avisada mesmo quando a aba do botão não tem nada por enviar.
 * - `copy`: a cópia do aparelho (real:v1) como estava ANTES de esta aba tentar enviar o que é dela;
 * - `uid`: a conta desta aba; cópia de outra conta ou sem dono não conta;
 * - `mine`: ids dos documentos que esta aba tem por enviar (esses já entram no aviso pela conta dela);
 * - `replies`: o que cada outra aba respondeu (quantos documentos tem por enviar).
 * Devolve o maior dos dois sinais (a cópia e as respostas falam das mesmas alterações: somar contaria em dobro).
 * Resposta que não é inteiro positivo vale zero. Não altera nada.
 */
export function pendingElsewhere(copy, uid, mine, replies) {
  const own_ = new Set(Array.isArray(mine) ? mine : []);
  const inCopy = isObj(copy) && typeof uid === 'string' && !!uid && copy.uid === uid && Array.isArray(copy.pend)
    ? new Set(copy.pend.filter((id) => isDocId(id) && !own_.has(id))).size : 0;
  // Cada resposta e a soma têm teto (ASK_MAX): resposta forjada no canal (n = 1e308) não faz a tela dizer "Infinity".
  let said = 0;
  for (const n of Array.isArray(replies) ? replies : []) if (Number.isInteger(n) && n > 0) said = Math.min(ASK_MAX, said + Math.min(ASK_MAX, n));
  return Math.min(ASK_MAX, Math.max(inCopy, said));
}

/** Texto canônico (chaves em ordem) para comparar dois valores sem depender da ordem das chaves. */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canon(x ?? null)).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
export const sameDoc = (a, b) => canon(a) === canon(b);

/** O id do lançamento que o banco cria para uma transação: sempre o mesmo, em qualquer aparelho. */
export const idDoBanco = (tx) => `of-${String(tx).replace(/-/g, '')}`;
/**
 * Carimba o que mudou entre `prev` (o documento como estava no último carimbo; pode faltar) e `cur` (como está agora):
 * item novo ou alterado ganha `u = now`, item que sumiu vira marca em `del`, campo alterado ganha `fu[campo] = now`.
 * Item que voltou (desfazer, restaurar cópia) ganha `u` novo e deixa de estar em `del`. Não altera `cur`; devolve outro.
 * Plano lançado ou "não gastei" guarda em `fe` a hora em que fechou; quando deixa de estar, guarda em `so` do que se soltou e em `se` aquela hora
 * (ver fechadoFica). Lista de "é outro" (`nb`) que mudou guarda a hora em `nbu` (ver comNb).
 */
export function stampDoc(prev, cur, now) {
  if (!isObj(cur)) return cur;
  const p = isObj(prev) ? prev : {};
  const out = { ...cur }, del = maxMap(p.del, cur.del), fu = maxMap(p.fu, cur.fu);
  let changed = false;
  for (const key of new Set([...Object.keys(p), ...Object.keys(cur)])) {
    if (SYNC_META.has(key)) continue;
    const a = own(p, key), b = own(cur, key);
    if ((a === undefined || isList(a)) && (b === undefined || isList(b))) {
      const before = new Map((a || []).map((it) => [String(it.id), it]));
      const seen = new Set();
      const items = (b || []).map((it) => {
        const id = String(it.id), old = before.get(id), ou = old?.u || 0;
        seen.add(id);
        let u = Math.max(it.u || 0, ou);
        if (!old || !sameDoc(noU(old), noU(it))) { u = Math.max(now, ou + 1, del[id] ? del[id] + 1 : 0); changed = true; }
        if (del[id] != null && del[id] < u) delete del[id];
        const era = fechado(old), eh = fechado(it), marca = {};
        if (eh && eh !== era) marca.fe = u || now; else if (eh && old.fe) marca.fe = old.fe; // a ligação é a mesma: a hora dela não muda
        if (era && !eh) { marca.so = era; if (old.fe) marca.se = old.fe; }
        if (old ? canon([old.nb, old.nc]) !== canon([it.nb, it.nc]) : it.nb || it.nc) marca.nbu = u || now;
        const novo = { ...it, ...marca }; if (era && !eh) { delete novo.fe; if (!old.fe) delete novo.se; }
        return u ? { ...novo, u } : novo;
      });
      for (const [id, old] of before) if (!seen.has(id)) {
        del[id] = Math.max(now, (old.u || 0) + 1, del[id] || 0); changed = true;
        if (old.of && old.ofm && !seen.has(idDoBanco(old.of))) del[idDoBanco(old.of)] = Math.max(del[id], del[idDoBanco(old.of)] || 0); // quem apagou sabia que era também o do banco: ele não volta (LEO-8)
      }
      if (b !== undefined) out[key] = items;
      if (b === undefined) changed = true;
    } else if (!sameDoc(a, b)) { fu[key] = Math.max(now, (fu[key] || 0) + 1); changed = true; }
  }
  if (changed) out.u = Math.max(now, (p.u || 0) + 1, cur.u || 0); else if (cur.u == null && p.u != null) out.u = p.u;
  if (Object.keys(del).length) out.del = plain(del); else delete out.del;
  if (Object.keys(fu).length) out.fu = plain(fu); else delete out.fu;
  return out;
}

/** A resposta "é outro" (`nb`) vale pela hora dela (`nbu`), e não pela do item: o Aranda que muda o valor depois, sem saber, não a apaga (LEO-1b). */
function comNb(fica, sai) {
  if (!((sai.nbu || 0) > (fica.nbu || 0))) return fica;
  const { nb, nc, ...resto } = fica; return { ...resto, ...(sai.nb ? { nb: sai.nb } : {}), ...(sai.nc ? { nc: sai.nc } : {}), nbu: sai.nbu };
}
/**
 * Mescla duas versões do mesmo documento (a deste aparelho e a da conta, em qualquer ordem: o resultado é o mesmo).
 * Listas: por id, vence o item de `u` maior; marca de exclusão com tempo igual ou maior que o `u` do item o remove,
 * e nenhum item excluído volta só por existir do outro lado. Mapas (ex.: semanas fechadas): união das chaves.
 * Mapas de texto (regras e fixas lembradas): união e depois a limpeza das marcas de exclusão (sweepTextMap).
 * Demais campos: vence o lado em que o campo mudou por último (`fu`).
 */
export function mergeDoc(a, b) {
  if (!isObj(a)) return isObj(b) ? b : null;
  if (!isObj(b)) return a;
  // "Principal": o documento mexido por último. Decide a ordem das listas e os empates.
  const first = (a.u || 0) !== (b.u || 0) ? (a.u || 0) > (b.u || 0) : canon(a) <= canon(b);
  const [x, y] = first ? [a, b] : [b, a];
  const del = maxMap(a.del, b.del), fu = maxMap(a.fu, b.fu), out = Object.create(null);
  const day = utcDay(Math.max(a.u || 0, b.u || 0)); // o "hoje" da mescla é o dia da última alteração (igual nos dois lados)
  const newer = (key) => ((own(y.fu, key) || 0) > (own(x.fu, key) || 0) ? y : x);
  for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (SYNC_META.has(key)) continue;
    const vx = own(x, key), vy = own(y, key);
    if ((vx === undefined || isList(vx)) && (vy === undefined || isList(vy))) {
      const best = new Map(), order = [];
      for (const it of [...(vx || []), ...(vy || [])]) {
        const id = String(it.id), cur = best.get(id);
        if (!cur) { best.set(id, it); order.push(id); continue; }
        const [ui, uc] = [it.u || 0, cur.u || 0], vence = ui > uc || (ui === uc && canon(it) < canon(cur));
        best.set(id, vence ? comNb(it, cur) : comNb(cur, it));
      }
      out[key] = [];
      for (const id of order) {
        const it = best.get(id);
        if (del[id] != null && del[id] >= (it.u || 0)) continue;
        if (del[id] != null) delete del[id];
        out[key].push(it);
      }
    } else if (isObj(vx) && isObj(vy)) {
      const [win, lose] = newer(key) === x ? [vx, vy] : [vy, vx];
      out[key] = TEXT_MAPS.has(key) ? sweepTextMap({ ...lose, ...win }, day) : { ...lose, ...win };
    } else {
      const v = own(newer(key), key);
      if (v !== undefined) out[key] = TEXT_MAPS.has(key) ? sweepTextMap(v, day) : v;
    }
  }
  const u = Math.max(a.u || 0, b.u || 0);
  if (u) out.u = u;
  if (Object.keys(del).length) out.del = plain(del);
  if (Object.keys(fu).length) out.fu = plain(fu);
  return plain(out);
}
