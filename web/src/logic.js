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

/* ---------- fixas: contas, assinaturas e parcelas ---------- */

/** Número da parcela que cai em `ym` (1..n), ou 0 se a compra ainda não começou ou já acabou. */
export function installmentNo(item, ym) {
  if (item.kind !== 'parcela' || !item.first) return 0;
  const i = monthsBetween(item.first, ym) + 1;
  return i >= 1 && i <= (item.n || 0) ? i : 0;
}
/** Valor da parcela número `i`. A primeira pode ser diferente (`v1`) para a soma fechar o total da compra nos centavos. */
export const installmentValue = (item, i) => (i === 1 && item.v1 != null ? item.v1 : item.v);
/**
 * Quanto esta fixa pesa em `ym`. Em compra parcelada lançada na hora (`inWeek`), a primeira parcela já saiu do
 * dinheiro da semana da compra, como lançamento; por isso não pesa de novo na conta do mês.
 */
export function fixedIn(item, ym) {
  if (item.off) return 0;
  if (item.kind === 'parcela') { const i = installmentNo(item, ym); return !i || (i === 1 && item.inWeek) ? 0 : installmentValue(item, i); }
  if (item.first && ym < item.first) return 0;
  if (item.end && ym > item.end) return 0;
  return item.v;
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
    for (const f of fixed) {
      const v = fixedIn(f, ym), d = dueDate(f, ym);
      if (!(v > 0) || d < start || d > end) continue;
      const row = { id: f.id, name: f.name, kind: f.kind, v, d, ym, paid: !!f.paid?.[ym] };
      if (f.kind === 'parcela') Object.assign(row, { no: installmentNo(f, ym), n: f.n });
      out.push(row);
    }
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : String(a.name) < String(b.name) ? -1 : 1));
}

/** Dia em que a fixa vence em `ym` (AAAA-MM-DD). Dia 31 em mês de 30 (ou 29, 30 e 31 em fevereiro) cai no último dia do mês. */
export const dueDate = (item, ym) => `${ym}-${pad(Math.min(Math.max(1, Math.trunc(item.day) || 1), daysInMonth(ym)))}`;

/** Marca fixas como pagas sem tocar nas demais. pay: [{ id, ym, d }]. Devolve uma lista nova. */
export function payFixed(fixed, pay) {
  return fixed.map((f) => {
    const mine = pay.filter((p) => p.id === f.id);
    return mine.length ? { ...f, paid: { ...(f.paid || {}), ...Object.fromEntries(mine.map((p) => [p.ym, p.d])) } } : f;
  });
}

/* ---------- metas ---------- */

/** Quanto separar para a meta em `ym`: o valor fixado por mês, ou o que falta dividido pelos meses até a data. */
export function goalMonthly(goal, ym) {
  const left = (goal.target || 0) - (goal.saved || 0);
  if (goal.off || left <= 0) return 0;
  if (goal.pm > 0) return r2(Math.min(goal.pm, left));
  if (!goal.due) return 0;
  return r2(left / Math.max(1, monthsBetween(ym, mkey(goal.due)) + 1));
}

/* ---------- mês e semana ---------- */

/** A conta do mês: renda - fixas - metas = livre. */
export function monthPlan({ cfg, fixed = [], goals = [] }, ym) {
  const income = r2((cfg?.income || []).reduce((a, i) => a + (i.v || 0), 0));
  const fix = r2(fixed.reduce((a, f) => a + fixedIn(f, ym), 0));
  const goal = r2(goals.reduce((a, g) => a + goalMonthly(g, ym), 0));
  return { income, fixed: fix, goals: goal, free: r2(income - fix - goal) };
}
export const dayRate = (ctx, k) => monthPlan(ctx, mkey(k)).free / daysInMonth(mkey(k));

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
 */
export function weekInfo(ctx, k, today, depth = 0) {
  const ws = ctx.cfg?.ws ?? 1;
  const days = weekDays(k, ws);
  const [start, end] = [days[0], days[6]];
  const allow = r2(days.reduce((a, d) => a + dayRate(ctx, d), 0));
  const byDay = Object.fromEntries(days.map((d) => [d, 0]));
  const byGroup = {};
  let spent = 0, extra = 0;
  for (const e of ctx.entries || []) {
    if (e.d < start || e.d > end) continue;
    if (e.t === 'in') { extra += e.v; continue; }
    spent += e.v; byDay[e.d] += e.v; byGroup[e.g] = (byGroup[e.g] || 0) + e.v;
  }
  const held = (ctx.plan || []).filter((p) => holds(p) && p.d >= start && p.d <= end);
  const reserved = held.reduce((a, p) => a + p.v, 0);
  // A semana anterior fechada com "levar" passa o que sobrou (ou faltou) nela, que por sua vez inclui o que ela recebeu.
  const closes = ctx.cfg?.closes || {};
  const carry = closes[addDays(start, -7)]?.to === 'next' && depth < 520 ? weekInfo(ctx, addDays(start, -7), today, depth + 1).free : 0;
  const free = r2(allow + extra + carry - spent - reserved);
  // Dias que ainda contam para "por dia": de hoje ao fim da semana (semana futura: todos; passada: nenhum).
  const daysLeft = today > end ? 0 : today < start ? 7 : dayDiff(today, end) + 1;
  return {
    start, end, days, allow, extra: r2(extra), spent: r2(spent), reserved: r2(reserved), free, daysLeft, carry, closed: closes[start]?.to ? closes[start] : null,
    perDay: daysLeft ? r2(free / daysLeft) : 0, byDay, byGroup, held,
  };
}

/**
 * Fecha a semana que contém `k` (já encerrada) e registra o destino do que sobrou ou faltou:
 *   'next' leva para a semana seguinte: sobra soma, estouro desconta;
 *   'goal' guarda a sobra na meta `goal` (id): entra em `saved` e no histórico da meta; nada passa adiante;
 *   'zero' não leva nada: a sobra fica na conta e o estouro é absorvido (o comportamento de quem não fecha).
 * Não altera nada: devolve { closes, goals, v } para gravar (closes vai em cfg.closes; goals só muda no destino 'goal'),
 * onde v é o livre da semana no fechamento. Devolve null se a semana ainda não acabou, se já está fechada, se o
 * destino é inválido, ou se pedirem para guardar em meta um estouro ou uma meta que não existe.
 */
export function closeWeek(ctx, k, { to, goal, today }) {
  const w = weekInfo(ctx, k, today);
  if (!(today > w.end) || w.closed || !['next', 'goal', 'zero'].includes(to)) return null;
  const rec = { to, v: w.free, at: today };
  let goals = ctx.goals || [];
  if (to === 'goal') {
    if (!(w.free > 0) || !goals.some((g) => g.id === goal)) return null;
    rec.goal = goal;
    goals = goals.map((g) => (g.id === goal ? { ...g, saved: r2((g.saved || 0) + w.free), log: [...(g.log || []), { d: today, v: w.free, wk: w.start }].slice(-60) } : g));
  }
  return { closes: { ...(ctx.cfg?.closes || {}), [w.start]: rec }, goals, v: w.free };
}

/** Desfaz o fechamento da semana que contém `k`. Se a sobra tinha ido para uma meta, sai de lá (sem ficar negativa). */
export function reopenWeek(ctx, k) {
  const start = weekStart(k, ctx.cfg?.ws ?? 1), rec = ctx.cfg?.closes?.[start];
  if (!rec?.to) return null;
  let goals = ctx.goals || [];
  if (rec.to === 'goal') goals = goals.map((g) => (g.id === rec.goal ? { ...g, saved: r2(Math.max(0, (g.saved || 0) - rec.v)), log: (g.log || []).filter((l) => l.wk !== start) } : g));
  return { closes: { ...ctx.cfg.closes, [start]: null }, goals };
}

/** Ritmo do mês até `today`: quanto do livre do mês já foi gasto contra o que o calendário previa. */
export function monthPace(ctx, ym, today) {
  const plan = monthPlan(ctx, ym);
  const n = daysInMonth(ym);
  const passed = mkey(today) > ym ? n : mkey(today) < ym ? 0 : pkey(today).getDate();
  let spent = 0;
  for (const e of ctx.entries || []) if (mkey(e.d) === ym) spent += e.t === 'in' ? -e.v : e.v;
  const expected = r2((plan.free / n) * passed);
  return { ...plan, spent: r2(spent), expected, ahead: r2(expected - spent), left: r2(plan.free - spent) };
}

/* ---------- integração: Aranda (tarefas) e Manga (idas ao mercado) ---------- */

/**
 * Acerta os itens planejados com o que está nos outros apps. Não apaga nada: o que sumiu de lá fica marcado
 * para a pessoa decidir (lançar o gasto ou descartar).
 * todos: tarefas do Aranda [{ id, date, text, done }] ou null se não deu para ler.
 * shop: itens da lista de compras do Manga [{ when, done, spent? }] ou null. est: valor estimado de uma ida ao mercado.
 * `spent` (quanto custou, em reais; o Manga passa a gravar no item comprado) é somado por data e vai para o planejado
 * como `spent`, para a tela já sugerir o valor pago em "Quanto custou?". Sem `spent`, nada muda.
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
      else set(p, { n: t.n, done: t.open === 0, d: t.open && p.ref < today ? today : p.ref, ...(t.spent != null ? { spent: Math.min(t.spent, MAX_MONEY) } : {}) });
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
export const pending = (items, today) => items.filter((p) => !p.entry && !p.skip && (p.done || p.gone || p.d < today));

/** Valor típico de uma ida ao mercado: mediana das últimas idas lançadas; sem histórico, o valor informado. */
export function marketEstimate(entries, fallback = 0) {
  const vs = entries.filter((e) => e.plan === 'manga' && e.v > 0).sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 6).map((e) => e.v).sort((a, b) => a - b);
  if (!vs.length) return fallback;
  const mid = vs.length >> 1;
  return r2(vs.length % 2 ? vs[mid] : (vs[mid - 1] + vs[mid]) / 2);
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
const maxMap = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = Math.max(o[k] || 0, v || 0); return o; };
const noU = (it) => { const { u, ...rest } = it; return rest; };

/** Texto canônico (chaves em ordem) para comparar dois valores sem depender da ordem das chaves. */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canon(x ?? null)).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}
export const sameDoc = (a, b) => canon(a) === canon(b);

/**
 * Carimba o que mudou entre `prev` (o documento como estava no último carimbo; pode faltar) e `cur` (como está agora):
 * item novo ou alterado ganha `u = now`, item que sumiu vira marca em `del`, campo alterado ganha `fu[campo] = now`.
 * Item que voltou (desfazer, restaurar cópia) ganha `u` novo e deixa de estar em `del`. Não altera `cur`; devolve outro.
 */
export function stampDoc(prev, cur, now) {
  if (!isObj(cur)) return cur;
  const p = isObj(prev) ? prev : {};
  const out = { ...cur }, del = maxMap(p.del, cur.del), fu = maxMap(p.fu, cur.fu);
  let changed = false;
  for (const key of new Set([...Object.keys(p), ...Object.keys(cur)])) {
    if (SYNC_META.has(key)) continue;
    const a = p[key], b = cur[key];
    if ((a === undefined || isList(a)) && (b === undefined || isList(b))) {
      const before = new Map((a || []).map((it) => [String(it.id), it]));
      const seen = new Set();
      const items = (b || []).map((it) => {
        const id = String(it.id), old = before.get(id), ou = old?.u || 0;
        seen.add(id);
        let u = Math.max(it.u || 0, ou);
        if (!old || !sameDoc(noU(old), noU(it))) { u = Math.max(now, ou + 1, del[id] ? del[id] + 1 : 0); changed = true; }
        if (del[id] != null && del[id] < u) delete del[id];
        return u ? { ...it, u } : { ...it };
      });
      for (const [id, old] of before) if (!seen.has(id)) { del[id] = Math.max(now, (old.u || 0) + 1, del[id] || 0); changed = true; }
      if (b !== undefined) out[key] = items;
      if (b === undefined) changed = true;
    } else if (!sameDoc(a, b)) { fu[key] = Math.max(now, (fu[key] || 0) + 1); changed = true; }
  }
  if (changed) out.u = Math.max(now, (p.u || 0) + 1, cur.u || 0); else if (cur.u == null && p.u != null) out.u = p.u;
  if (Object.keys(del).length) out.del = del; else delete out.del;
  if (Object.keys(fu).length) out.fu = fu; else delete out.fu;
  return out;
}

/**
 * Mescla duas versões do mesmo documento (a deste aparelho e a da conta, em qualquer ordem: o resultado é o mesmo).
 * Listas: por id, vence o item de `u` maior; marca de exclusão com tempo igual ou maior que o `u` do item o remove,
 * e nenhum item excluído volta só por existir do outro lado. Mapas (ex.: regras aprendidas): união das chaves.
 * Demais campos: vence o lado em que o campo mudou por último (`fu`).
 */
export function mergeDoc(a, b) {
  if (!isObj(a)) return isObj(b) ? b : null;
  if (!isObj(b)) return a;
  // "Principal": o documento mexido por último. Decide a ordem das listas e os empates.
  const first = (a.u || 0) !== (b.u || 0) ? (a.u || 0) > (b.u || 0) : canon(a) <= canon(b);
  const [x, y] = first ? [a, b] : [b, a];
  const del = maxMap(a.del, b.del), fu = maxMap(a.fu, b.fu), out = {};
  const newer = (key) => ((y.fu?.[key] || 0) > (x.fu?.[key] || 0) ? y : x);
  for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (SYNC_META.has(key)) continue;
    const vx = x[key], vy = y[key];
    if ((vx === undefined || isList(vx)) && (vy === undefined || isList(vy))) {
      const best = new Map(), order = [];
      for (const it of [...(vx || []), ...(vy || [])]) {
        const id = String(it.id), cur = best.get(id);
        if (!cur) { best.set(id, it); order.push(id); continue; }
        const [ui, uc] = [it.u || 0, cur.u || 0];
        if (ui > uc || (ui === uc && canon(it) < canon(cur))) best.set(id, it);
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
      out[key] = { ...lose, ...win };
    } else {
      const v = newer(key)[key];
      if (v !== undefined) out[key] = v;
    }
  }
  const u = Math.max(a.u || 0, b.u || 0);
  if (u) out.u = u;
  if (Object.keys(del).length) out.del = del;
  if (Object.keys(fu).length) out.fu = fu;
  return out;
}
