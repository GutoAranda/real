// Real: o dinheiro da semana, as contas fixas, as parcelas e as metas.
// Irmão do Aranda (rotina) e do Manga (nutrição): mesma conta, e o que tem custo lá aparece reservado aqui.
import { supabase } from './supabase.js';
import {
  dkey, pkey, addDays, mkey, r2, addMonths, monthsBetween, money, DEFAULT_GROUPS, isDate, isYm, monthDocId, MAX_MONEY, fixedIn, installmentNo, installmentLeft,
  goalMonthly, monthPlan, weekInfo, monthPace, reconcile, pending, marketEstimate, holds, weekStart, payFixed, stampDoc, mergeDoc, sameDoc,
  weekDues, dueDate, installmentPurchase, installmentProblem, purchasePair, purchaseLocked, editPurchase, moneyField, parseIntIn, parseDay, parseTimes,
} from './logic.js';
import { parseStatement, prepare, importPlan, matchFixed, listRules, removeRule, clearRules, tidyRules } from './extrato.js';
import { exportarTudo, restaurar, aplicarCopia, lancamentosCsv, conferirDoc, idTarefa } from './backup.js';
import MARK from './assets/real-mark.svg?raw';
import MARK_S from './assets/real-mark-small.svg?raw';

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => dkey(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = (o) => JSON.parse(JSON.stringify(o));
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const inVal = (n) => (n ? String(n.toFixed(2)).replace('.', ',') : '');
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WDF = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MONF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = (k) => `${pkey(k).getDate()} ${MON[pkey(k).getMonth()]}`;
const ymTxt = (ym) => `${MON[+ym.slice(5) - 1]}/${ym.slice(2, 4)}`;
const relDate = (k) => { const t = today(); return k === t ? 'hoje' : k === addDays(t, 1) ? 'amanhã' : k === addDays(t, -1) ? 'ontem' : `${WDF[pkey(k).getDay()]}, ${dm(k)}`; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/* ---------- estado ---------- */
const DEMO = new URLSearchParams(location.search).has('demo');
const DEMO_EMPTY = new URLSearchParams(location.search).get('demo') === 'vazio'; // ?demo=vazio: demonstração de primeiro uso, sem nada cadastrado
const LS = 'real:v1';
const newCfg = () => ({ income: [], ws: 1, groups: clone(DEFAULT_GROUPS), rules: {}, market: 0 });
const blank = () => ({ cfg: null, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] }, months: {}, view: 'semana', week: today(), fmonth: mkey(today()), ext: { todos: null, shop: null }, online: false });
const S = blank();
// A conta que está usando o app. A cópia do aparelho (real:v1) leva o id dela: outra conta que entrar não a aproveita.
// EPOCH muda a cada entrada e saída: resposta de rede que chega depois de trocar de conta é jogada fora.
let USER = null, EPOCH = 0;
const C = () => S.cfg || newCfg();
const groups = () => C().groups;
const grp = (id) => groups().find((g) => g.id === id) || { id, name: 'Outros', c: '--g8' };
// Mês que não existe (data impossível) nunca vira documento: quem pede recebe uma lista solta, que não é guardada.
const month = (ym) => (isYm(ym) ? S.months[ym] || (S.months[ym] = { entries: [] }) : { entries: [] });
const allEntries = () => Object.values(S.months).flatMap((m) => m.entries || []);
const gc = (c) => (/^--g[1-8]$/.test(c) ? c : '--g8'); // a cor do grupo vem dos dados: só entra no HTML se for uma das oito variáveis
const ctx = () => ({ cfg: C(), fixed: S.fixed.items, goals: S.goals.items, plan: S.plan.items, entries: allEntries() });
const ready = () => (C().income || []).length > 0;

/* ---------- guardar: cópia no aparelho + conta (um documento por assunto em real_docs) ---------- */
// Dois aparelhos podem mexer no mesmo documento. Por isso nada é sobrescrito inteiro: cada gravação lê o que está na
// conta, mescla por item (mergeDoc, em logic.js) e só então grava; a exclusão viaja como marca. Ver logic.js.
let col = null; const dirty = new Set(); let flushing = false, ftimer = null;
const SNAP = {}; // cada documento como estava no último carimbo, para saber o que mudou desde então
const DOCS = ['cfg', 'fixed', 'goals', 'plan'];
function cacheLocal() { if (DEMO || !USER) return; try { localStorage.setItem(LS, JSON.stringify({ uid: USER, cfg: S.cfg, fixed: S.fixed, goals: S.goals, plan: S.plan, months: S.months, ext: S.ext })); } catch (e) { /* sem espaço: segue só na conta */ } }
/**
 * Tudo que vem de fora (a conta e a cópia guardada no aparelho) passa pelo mesmo validador da cópia de segurança
 * (conferirDoc, em backup.js). O que está fora do formato é descartado e anotado em REJ; o app segue com o resto.
 * Devolve o documento limpo, ou null se ele inteiro não serve.
 */
const REJ = []; let rejSeen = 0;
function vet(id, d, de) {
  if (d == null) return null;
  const c = conferirDoc(id, d);
  if (c.erro) REJ.push({ doc: String(id).slice(0, 24), de, motivo: c.erro }); else c.fora.forEach((f) => REJ.push({ doc: id, de, ...f }));
  return c.erro ? null : c.doc;
}
/** Avisa uma vez, em palavras simples, que algo foi deixado de lado. O front-end pode listar com rejected(). */
function warnRejected() { if (REJ.length > rejSeen) { const n = REJ.length - rejSeen; rejSeen = REJ.length; toast(`${n} ${n === 1 ? 'registro estava' : 'registros estavam'} fora do formato e ${n === 1 ? 'foi ignorado' : 'foram ignorados'}. O restante segue normal.`); } }
const rejected = () => clone(REJ);
/** Do Aranda e do Manga só fica o que tem o formato esperado (o que está guardado no aparelho também é dado de fora). */
function cleanExt(x) {
  const out = { todos: null, shop: null };
  if (Array.isArray(x?.todos)) out.todos = x.todos.filter((t) => t && idTarefa(t.id) && isDate(t.date) && typeof t.text === 'string').map((t) => ({ id: t.id, date: t.date, text: t.text.slice(0, 200), done: !!t.done }));
  if (Array.isArray(x?.shop)) out.shop = x.shop.filter((i) => i && (i.when == null || i.when === '' || isDate(i.when))).map(shopItem);
  return out;
}
/** Da lista de compras do Manga o Real guarda só a data da ida, se o item foi comprado e, quando houver, quanto custou. Nunca o nome do item. */
const shopItem = (i) => ({ when: i.when || '', done: !!i.done, ...(typeof i.spent === 'number' && Number.isFinite(i.spent) && i.spent >= 0 && i.spent <= MAX_MONEY ? { spent: r2(i.spent) } : {}) });
function loadLocal() {
  try {
    const o = JSON.parse(localStorage.getItem(LS) || 'null'); if (!o || typeof o !== 'object') return;
    // Cópia de outra conta: apaga e começa do zero. (Cópia antiga, de antes de o id ser guardado, é adotada por quem entrar.)
    if (o.uid && o.uid !== USER) { localStorage.removeItem(LS); return; }
    for (const id of DOCS) put(id, vet(id, o[id], 'aparelho'));
    S.months = {}; for (const [k, m] of Object.entries(o.months && typeof o.months === 'object' ? o.months : {})) put(`m-${k}`, vet(`m-${k}`, m, 'aparelho'));
    S.ext = cleanExt(o.ext);
  } catch (e) { /* cópia ilegível: começa da conta */ }
  localIds().forEach(snap);
}
/** O documento como está na memória. Mês sem lançamento e nunca gravado não conta (a tela cria meses vazios ao ler). */
function body(id) {
  if (id === 'cfg') return S.cfg; if (id === 'fixed') return S.fixed; if (id === 'goals') return S.goals; if (id === 'plan') return S.plan;
  const m = S.months[id.slice(2)]; return m && ((m.entries || []).length || m.u || SNAP[id]) ? m : null;
}
function put(id, b) {
  if (id.startsWith('m-') && !isYm(id.slice(2))) return; // mês que não existe nunca vira documento
  if (id === 'cfg') { S.cfg = b ? { ...newCfg(), ...b } : null; if (S.cfg && !S.cfg.groups?.length) S.cfg.groups = clone(DEFAULT_GROUPS); } // sempre há pelo menos um grupo
  else if (id === 'fixed') S.fixed = b || { items: [] }; else if (id === 'goals') S.goals = b || { items: [] };
  else if (id === 'plan') S.plan = b || { items: [] }; else if (id.startsWith('m-')) { if (b) S.months[id.slice(2)] = { entries: [], ...b }; else delete S.months[id.slice(2)]; }
}
const localIds = () => [...DOCS, ...Object.keys(S.months).map((k) => `m-${k}`)].filter((id) => body(id));
const snap = (id) => { const b = body(id); if (b) SNAP[id] = clone(b); else delete SNAP[id]; };
/** Guarda: carimba o que mudou (item novo ou alterado, exclusão, campo), copia no aparelho e agenda o envio. */
function save(...ids) {
  if (DEMO) return; const now = Date.now();
  ids.forEach((id) => { const b = body(id); if (!b) return; put(id, stampDoc(SNAP[id] ?? (id === 'cfg' ? newCfg() : undefined), b, now)); snap(id); dirty.add(id); });
  cacheLocal(); if (col) { clearTimeout(ftimer); ftimer = setTimeout(flush, 500); }
}
const saveMonth = (ym) => save(`m-${ym}`);
const netErr = (e) => (!navigator.onLine || !e.code || /fetch/i.test(e.message || '') ? { code: 'unavailable' } : e);
/** Põe na memória o resultado de uma mescla, se for diferente do que já está. Devolve se mudou. */
function adopt(id, merged) { const cur = body(id); if (cur && sameDoc(cur, merged)) return false; put(id, clone(merged)); snap(id); return true; }
async function flush() {
  if (flushing || !col) return; flushing = true; let redraw = false; const ep = EPOCH; // trocou de conta no meio: para sem tocar em nada
  while (dirty.size && col) {
    const id = dirty.values().next().value; dirty.delete(id);
    try {
      // Lê, mescla, grava só se ninguém gravou no meio (confere updated_at). Se gravaram, repete com o que está lá.
      for (let tries = 0; body(id); tries++) {
        const c = col, r = await c.read(id); if (ep !== EPOCH) return;
        const there = r ? vet(id, r.data, 'conta') : null, merged = mergeDoc(clone(body(id)), there);
        if (!(there && sameDoc(merged, there))) { const ok = await c.write(id, merged, r ? r.updated_at : null, tries >= 3); if (ep !== EPOCH) return; if (!ok) continue; }
        // Enquanto a rede respondia, a pessoa pode ter mexido de novo: o que está na memória entra na conta seguinte.
        const fin = mergeDoc(clone(body(id)), merged);
        if (adopt(id, fin)) redraw = true;
        if (!sameDoc(fin, merged)) dirty.add(id);
        break;
      }
    } catch (e) {
      if (ep !== EPOCH) return;
      dirty.add(id);
      if (e?.code === 'unavailable') setTimeout(flush, 5000);
      else toast(e?.code === 'PGRST205' || e?.code === '42P01' ? 'O Real ainda não foi configurado nesta conta. Veja o README.' : 'Não deu para salvar na conta agora. Os dados seguem neste aparelho.');
      break;
    }
  }
  flushing = false;
  if (redraw) { cacheLocal(); if (!SH) render(); }
  const st = $('#sync'); if (st) st.textContent = syncText();
}
const remote = (user) => {
  const t = () => supabase.from('real_docs');
  return {
    all: async () => { const { data, error } = await t().select('id,data,updated_at'); if (error) throw error; return data; },
    read: async (id) => { const { data, error } = await t().select('data,updated_at').eq('id', id).maybeSingle(); if (error) throw netErr(error); return data; },
    /** Grava `b` se a conta ainda está como foi lida (`seen` = updated_at lido; null = não existia). Devolve false se mudou. */
    write: async (id, b, seen, force) => {
      const row = { user_id: user, id, data: b, updated_at: new Date().toISOString() };
      if (force) { const { error } = await t().upsert(row); if (error) throw netErr(error); return true; }
      if (seen == null) { const { error } = await t().insert(row); if (error?.code === '23505') return false; if (error) throw netErr(error); return true; }
      const { data, error } = await t().update({ data: b, updated_at: row.updated_at }).eq('id', id).eq('updated_at', seen).select('id');
      if (error) throw netErr(error); return data.length > 0;
    },
  };
};
/** Lê tudo da conta e mescla com o que está no aparelho. O que o aparelho tem a mais (ou mais novo) fica para enviar. */
async function pull(c) {
  const ep = EPOCH, docs = await c.all(); let changed = false;
  if (ep !== EPOCH) throw { code: 'stale' }; // a conta mudou enquanto a rede respondia
  // Documento ou item fora do formato não entra (vet). Só o conteúdo limpo é comparado: a conta não é reescrita por isso.
  const there = new Map(docs.map((d) => [d.id, vet(d.id, d.data, 'conta')]).filter(([, d]) => d));
  for (const id of new Set([...there.keys(), ...localIds()])) {
    const l = body(id), r = there.get(id), m = mergeDoc(l ? clone(l) : null, r ?? null);
    if (!m) continue;
    if (adopt(id, m)) changed = true;
    if (!r || !sameDoc(m, r)) dirty.add(id);
  }
  return changed;
}
async function initRemote(user) {
  const c = remote(user), ep = EPOCH;
  try { await Promise.race([pull(c), new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 10000))]); } catch (e) {
    if (ep === EPOCH && (e?.code === 'PGRST205' || e?.code === '42P01')) toast('O Real ainda não foi configurado nesta conta. Veja o README.');
    return;
  }
  if (ep !== EPOCH) return;
  S.online = true; col = c; cacheLocal(); flush(); if (!SH) render(); warnRejected();
  await loadExt(); if (ep === EPOCH && !SH) render();
}
addEventListener('online', () => { if (col && dirty.size) flush(); });

/* ---------- cópia de segurança: as regras estão em backup.js; estas três funções são o que a tela chama ---------- */
const allDocs = () => Object.fromEntries(localIds().map((id) => [id, body(id)]));
/** Texto da cópia completa (JSON), para baixar como arquivo. */
function backupText() { return exportarTudo(clone(allDocs()), { quando: new Date().toISOString() }); }
/** Restaura a partir do texto de uma cópia. Devolve { ok: true, n } ou { ok: false, erro }; recusada, nada muda. */
function restoreBackup(text) {
  const r = restaurar(text); if (!r.ok) return r;
  const next = aplicarCopia(allDocs(), r.docs), ids = Object.keys(next);
  ids.forEach((id) => put(id, next[id])); save(...ids); // save carimba: o que voltou vence exclusões antigas, o que saiu vira marca
  return { ok: true, n: ids.length, feito: r.feito };
}
/** CSV dos lançamentos entre duas datas (AAAA-MM-DD, inclusivas; vazias = tudo). */
function entriesCsv(de, ate) { return lancamentosCsv(allEntries(), { de, ate, grupos: groups() }); }

/* ---------- Aranda e Manga ---------- */
/** Lê as tarefas do Aranda e a lista de compras do Manga e acerta o que está planejado aqui. */
async function loadExt() {
  if (DEMO || !supabase) return;
  const since = addDays(today(), -45), ep = EPOCH;
  const [t, m] = await Promise.all([
    supabase.from('todos').select('id,date,text,done').gte('date', since).order('date'),
    supabase.from('manga_docs').select('data').eq('id', 'shop').maybeSingle(),
  ]).catch(() => [{ error: true }, { error: true }]);
  if (ep !== EPOCH) return;
  // Do Manga fica só a data da ida, se foi comprado e quanto custou (shopItem): o nome do item nunca é guardado aqui.
  const x = cleanExt({ todos: t.error ? null : t.data || [], shop: m.error ? null : m.data?.data?.items || [] });
  if (!t.error) S.ext.todos = x.todos; if (!m.error) S.ext.shop = x.shop;
  applyExt(!t.error, !m.error);
}
function applyExt(hasTodos = true, hasShop = true) {
  const est = marketEstimate(allEntries(), C().market || 0);
  const r = reconcile(S.plan.items, { todos: hasTodos ? S.ext.todos : null, shop: hasShop ? S.ext.shop : null, today: today(), est, newId: uid });
  if (r.changed) { S.plan.items = r.items; save('plan'); } else cacheLocal();
}
/** Cria a tarefa no Aranda (na data escolhida) e devolve a linha criada. Precisa de internet. */
async function createTodo(text, date) {
  if (DEMO) { const t = { id: uid(), text, date, done: false }; (S.ext.todos ||= []).push(t); return t; }
  const ep = EPOCH, { data, error } = await supabase.from('todos').insert({ text: text.slice(0, 200), date, done: false }).select('id,date,text,done').single();
  if (error) throw error; if (ep !== EPOCH) throw { code: 'stale' }; (S.ext.todos ||= []).push(data); return data;
}
async function finishTodo(id) {
  const t = (S.ext.todos || []).find((x) => String(x.id) === String(id)); if (t) t.done = true;
  if (!DEMO) await supabase.from('todos').update({ done: true }).eq('id', id).then(() => {}, () => {});
}

/* ---------- ícones e marca ---------- */
const sv = (d, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  semana: sv('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14.5h9"/>', 1.6),
  planos: sv('<path d="M4 7l2 2 3-3.5M4 15.5l2 2 3-3.5M13 7.5h7M13 16h7"/>', 1.6),
  fixas: sv('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', 1.6),
  metas: sv('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>', 1.6),
  mes: sv('<path d="M4 7h8.5M16.5 7H20M4 17h3.5M11.5 17H20"/><circle cx="14.5" cy="7" r="2"/><circle cx="9.5" cy="17" r="2"/>', 1.6),
  x: sv('<path d="M6 6l12 12M18 6L6 18"/>'), prev: sv('<path d="M14.5 6l-6 6 6 6"/>'), next: sv('<path d="M9.5 6l6 6-6 6"/>'),
};
/** O símbolo: abaixo de 48 px, a versão sem borda e de traço mais grosso. É decorativo, ao lado do nome. */
const mark = (px) => (px >= 48 ? MARK : MARK_S).replace('<svg ', `<svg class="mark" width="${px}" height="${px}" aria-hidden="true" `);
const DEST = [['semana', 'Semana'], ['planos', 'Planos'], ['fixas', 'Fixas'], ['metas', 'Metas']];
const srcTag = (p) => (p.src === 'aranda' ? '<span class="tag ar">Aranda</span>' : p.src === 'manga' ? '<span class="tag mg">Manga</span>' : '');
const mesBtn = `<button class="ico only-m" data-a="go" data-v="mes" aria-label="Mês e ajustes">${IC.mes}</button>`;
const head = ({ eyebrow = '', title, actions = '', sym = false }) => `<header class="page-head"><div class="ph-t">${sym ? `<span class="only-m">${mark(28)}</span>` : ''}<div>${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1></div></div><div class="ph-a">${actions}${mesBtn}</div></header>`;
const num2 = (n) => Math.abs(Number(n || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const range = (a, b) => (mkey(a) === mkey(b) ? `${pkey(a).getDate()} a ${dm(b)}` : `${dm(a)} a ${dm(b)}`);
const monthName = (ym) => `${cap(MONF[+ym.slice(5) - 1])} de ${ym.slice(0, 4)}`;

/* ---------- foco: redesenhar a tela ou a folha não pode largar quem usa teclado ---------- */
/** Endereço de um controle (por id ou pelos data-*), para reencontrá-lo depois de a tela ser redesenhada. */
function fkey(el) {
  if (!el || el === document.body) return null;
  if (el.id) return `#${el.id}`;
  const d = Object.entries(el.dataset || {}); if (!d.length) return null;
  const zone = el.closest('#side,#nav,#main,#sheet,#toast')?.id;
  return `${zone ? `#${zone} ` : ''}${el.tagName.toLowerCase()}${d.map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('')}`;
}
function refocus(key) { let el = null; try { el = key && $(key); } catch (e) { /* endereço inválido */ } if (!el || el.disabled || el.offsetParent === null) return false; el.focus({ preventScroll: true }); return true; }
function keep(fn) { const k = fkey(document.activeElement); fn(); if (k && (document.activeElement === document.body || !document.activeElement)) refocus(k); }

/* ---------- telas ---------- */
function vSemana() {
  const t = today(), ws = C().ws, w = weekInfo(ctx(), S.week, t), cur = t >= w.start && t <= w.end;
  const eyebrow = cur ? 'Esta semana' : w.start === addDays(weekStart(t, ws), -7) ? 'Semana passada' : w.start === addDays(weekStart(t, ws), 7) ? 'Próxima semana' : `Semana de ${range(w.start, w.end)}`;
  const hd = head({ sym: true, eyebrow, title: range(w.start, w.end), actions: `${cur ? '' : '<button class="btn sm" data-a="wk" data-n="0">Esta semana</button>'}<button class="ico" data-a="wk" data-n="-7" aria-label="Semana anterior">${IC.prev}</button><button class="ico" data-a="wk" data-n="7" aria-label="Próxima semana">${IC.next}</button>` });
  if (!ready()) {
    return `${head({ sym: true, eyebrow: 'Esta semana', title: range(w.start, w.end) })}<section class="card hero"><div class="lbl">Comece por aqui</div><div class="ask">Quanto entra por mês?</div>
      <p class="sub">Com a renda, as contas fixas e as metas, o Real calcula quanto você tem livre em cada semana.</p><button class="btn primary" data-a="income">Informar a renda</button></section>
      <section class="card"><h2>Como funciona</h2><ol class="steps"><li>A renda do mês paga primeiro o que é fixo: contas, assinaturas e parcelas.</li><li>Depois, o que vai para as metas.</li><li>O que sobra é repartido por semana. É esse número que você acompanha no dia a dia.</li><li>Tarefas do Aranda com custo e idas ao mercado do Manga já entram como reservado na semana em que caem.</li></ol></section>`;
  }
  const pend = pending(S.plan.items, t), total = w.allow + w.extra + w.carry;
  const base = Math.max(total, w.spent + w.reserved, 1);
  const label = cur ? 'Livre nesta semana' : w.end < t ? 'Sobrou na semana' : 'Livre na semana';
  const sub = w.free < 0 ? `${brl(-w.free)} acima do valor da semana.` : cur && w.daysLeft > 1 ? `${brl(w.perDay)} por dia até ${WDF[pkey(w.end).getDay()]}.` : cur ? 'Último dia da semana.' : w.end < t ? 'Semana encerrada.' : 'Semana ainda não começou.';
  const maxDay = Math.max(...Object.values(w.byDay), 1), s = num2(w.free);
  const ent = ctx().entries.filter((e) => e.d >= w.start && e.d <= w.end).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  const byG = Object.entries(w.byGroup).sort((a, b) => b[1] - a[1]);
  const dues = weekDues(S.fixed.items, S.week, ws);
  const trio = [brl0(total), brl0(w.spent), brl0(w.reserved)];
  return `${hd}<div class="cols"><div class="stack">
  <section class="card hero o1 ${w.free < 0 ? 'neg' : ''}"><div><div class="lbl">${label}</div><div class="big ${s.length + (w.free < 0 ? 2 : 0) > 9 ? 'long' : ''}">${w.free < 0 ? '− ' : ''}<small>R$</small>${s}</div></div><p class="sub">${sub}</p>
    <div class="hbar" role="img" aria-label="Gasto ${brl(w.spent)}, reservado ${brl(w.reserved)}, de ${brl(total)}"><i class="sp" style="width:${(w.spent / base) * 100}%"></i><i class="rs" style="width:${(w.reserved / base) * 100}%"></i></div>
    <div class="trio ${trio.some((x) => x.length > 9) ? 'tight' : ''}"><div><span>Valor da semana</span><b>${trio[0]}</b></div><div><span><i class="lg sp"></i>Gasto</span><b>${trio[1]}</b></div><div><span><i class="lg rs"></i>Reservado</span><b>${trio[2]}</b></div></div></section>
  ${pend.length ? `<div class="stack tight o2">${pend.map((p) => `<div class="banner warn"><span>${srcTag(p)} <b>${esc(p.name)}</b> · ${brl(p.v)}<br>${p.gone ? 'Não está mais no Aranda.' : p.done ? `Feito${p.src === 'manga' ? ' no Manga' : p.src === 'aranda' ? ' no Aranda' : ''}.` : `Era para ${relDate(p.d)}.`} Quanto custou?</span><span class="acts"><button class="btn sm ghost" data-a="pskip" data-id="${p.id}">Não gastei</button><button class="btn sm" data-a="pdone" data-id="${p.id}">Lançar</button></span></div>`).join('')}</div>` : ''}
  ${dues.length ? `<section class="card o3"><div class="card-title"><h2>Vence nesta semana</h2><span class="val">${brl(dues.reduce((a, f) => a + f.v, 0))}</span></div><p class="lead">Marque o que já pagou. Para não esquecer, crie a tarefa de pagar na Rotina do Aranda.</p><div class="list">${dues.map(dueRow).join('')}</div></section>` : ''}
  <section class="card o6"><h2>Lançamentos</h2>${ent.length ? `<div class="list">${ent.map(entryRow).join('')}</div>` : `<p class="none">Nada lançado nesta semana.</p><button class="btn sm" data-a="add" data-from="vazio">Lançar</button>`}</section>
  </div><div class="stack">
  <section class="card o4"><h2>Gasto por dia</h2><div class="days">${w.days.map((d) => `<div class="${d === t ? 'td' : ''}"><small>${w.byDay[d] ? Math.round(w.byDay[d]) : ''}</small><div class="col"><i style="height:${(w.byDay[d] / maxDay) * 100}%"></i></div><span>${WD[pkey(d).getDay()]}</span></div>`).join('')}</div></section>
  <section class="card o5"><div class="card-title"><h2>Reservado</h2><button class="btn sm ghost" data-a="newplan">Planejar</button></div>
    ${w.held.length ? `<div class="list">${w.held.sort((a, b) => (a.d < b.d ? -1 : 1)).map(planRow).join('')}</div>` : `<p class="none">Nada reservado nesta semana.</p>`}</section>
  ${byG.length ? `<section class="card o7"><h2>Por grupo</h2><div class="list">${byG.map(([g, v]) => `<div class="gb"><div class="row between"><span class="row"><i class="dot" style="--c:var(${gc(grp(g).c)})"></i>${esc(grp(g).name)}</span><span class="val">${brl(v)}</span></div><div class="bar"><i class="grp" style="width:${(v / byG[0][1]) * 100}%;--c:var(${gc(grp(g).c)})"></i></div></div>`).join('')}</div></section>` : ''}
  </div></div>`;
}
const planRow = (p) => `<div class="li"><button class="li-t" data-a="editplan" data-id="${p.id}"><span class="nm">${esc(p.name)}</span><small>${srcTag(p)}${cap(relDate(p.d))}${p.src === 'manga' && p.n ? ` · ${p.n} ${p.n > 1 ? 'itens' : 'item'} na lista` : ''} · ${esc(grp(p.g).name)}</small></button><span class="val">${p.v ? brl(p.v) : 'sem valor'}</span><button class="btn sm" data-a="pdone" data-id="${p.id}">Feito</button></div>`;
const entryRow = (e) => `<button class="li" data-a="editentry" data-id="${e.id}"><i class="dot" style="--c:var(${e.t === 'in' ? '--accent' : gc(grp(e.g).c)})"></i><span class="li-t"><span class="nm">${esc(e.n || (e.t === 'in' ? 'Entrada extra' : grp(e.g).name))}</span><small>${cap(relDate(e.d))}${e.t === 'in' ? '' : ` · ${esc(grp(e.g).name)}`}</small></span><span class="val ${e.t === 'in' ? 'in' : ''}">${e.t === 'in' ? '+ ' : ''}${brl(e.v)}</span></button>`;
const fixedById = (id) => S.fixed.items.find((f) => f.id === id);
const dueRow = (f) => { const task = fixedById(f.id)?.task?.[f.ym];
  return `<div class="li ${f.paid ? 'done' : ''}"><button class="check ${f.paid ? 'on' : ''}" data-a="pay" data-id="${f.id}" data-ym="${f.ym}" role="checkbox" aria-checked="${f.paid}" aria-label="Pago: ${esc(f.name)}">${f.paid ? '✓' : ''}</button><span class="li-t"><span class="nm">${esc(f.name)}</span><small>${f.paid ? '<span class="tag ok">✓ pago</span>' : ''}${task && !f.paid ? '<span class="tag ar">tarefa no Aranda</span>' : ''}${cap(relDate(f.d))}${f.no ? ` · ${f.no} de ${f.n}` : ''}</small></span><span class="val">${brl(f.v)}</span>${f.paid || task ? '' : `<button class="btn sm" data-a="duetask" data-id="${f.id}" data-ym="${f.ym}" aria-label="Criar a tarefa Pagar ${esc(f.name)} no Aranda">+ Tarefa</button>`}</div>`; };

function vPlanos() {
  const t = today(), ws = C().ws;
  const items = S.plan.items.filter((p) => !p.entry && !p.skip && !p.done && !p.gone && p.d >= t).sort((a, b) => (a.d < b.d ? -1 : 1));
  const weeks = [...new Set(items.map((p) => weekStart(p.d, ws)))];
  const linked = new Set([...S.plan.items.filter((p) => p.src === 'aranda').map((p) => String(p.ref)), ...S.fixed.items.flatMap((f) => Object.values(f.task || {}).map(String))]);
  const loose = (S.ext.todos || []).filter((x) => !x.done && !linked.has(String(x.id))).sort((a, b) => (a.date < b.date ? -1 : 1));
  const trips = items.filter((p) => p.src === 'manga');
  return `${head({ title: 'Planos', actions: '<button class="btn primary" data-a="newplan">Planejar atividade</button>' })}
  <p class="lead">O que você planeja fazer e custa dinheiro. O valor fica reservado na semana em que cai, e a tarefa aparece na Rotina do Aranda.</p>
  <div class="cols"><div class="stack o1">
  ${weeks.map((s) => { const its = items.filter((p) => weekStart(p.d, ws) === s); return `<section class="card o1"><div class="card-title"><h2>${s === weekStart(t, ws) ? 'Esta semana' : `Semana de ${dm(s)}`}</h2><span class="stat">${brl(its.reduce((a, p) => a + p.v, 0))}</span></div><div class="list">${its.map(planRow).join('')}</div></section>`; }).join('') || `<div class="empty o1"><p>Nada planejado com custo.</p><p class="small muted">Planeje uma atividade ou defina o custo de uma tarefa do Aranda.</p><button class="btn" data-a="newplan" data-from="vazio">Planejar atividade</button></div>`}
  </div><div class="stack">
  <section class="card o2"><h2>Tarefas do Aranda sem custo</h2>${S.ext.todos == null ? `<p class="none">Não foi possível ler as tarefas do Aranda agora. Elas voltam quando a conexão voltar.</p>` : loose.length ? `<div class="list">${loose.map((x) => `<div class="li"><span class="li-t"><span class="nm">${esc(x.text)}</span><small>${cap(relDate(x.date < t ? t : x.date))}</small></span><button class="btn sm" data-a="cost" data-id="${x.id}">Definir custo</button></div>`).join('')}</div>` : `<p class="none">Nenhuma tarefa aberta sem custo.</p>`}</section>
  <section class="card o3"><h2>Mercado</h2><p class="lead">${S.ext.shop == null ? 'Não foi possível ler a lista de compras do Manga agora.' : trips.length ? `${trips.length} ${trips.length > 1 ? 'idas previstas' : 'ida prevista'} na lista de compras do Manga. O valor de cada uma é uma estimativa.` : 'Quando a lista de compras do Manga tiver itens com data, cada ida ao mercado entra aqui com um valor estimado.'}</p>
    <form class="row" data-f="market" novalidate><label class="field grow">Valor típico de uma ida ao mercado<input class="inp" id="mk" inputmode="decimal" value="${inVal(C().market)}" placeholder="0,00" autocomplete="off"></label><button class="btn h48" type="submit" style="align-self:flex-end">Salvar</button></form></section>
  </div></div>`;
}

function vFixas() {
  const ym = S.fmonth, its = S.fixed.items.filter((f) => fixedIn(f, ym) > 0).sort((a, b) => (a.day || 0) - (b.day || 0));
  const total = its.reduce((a, f) => a + fixedIn(f, ym), 0), paid = its.filter((f) => f.paid?.[ym]).reduce((a, f) => a + fixedIn(f, ym), 0);
  const sec = (kind, title, emp) => { const l = its.filter((f) => f.kind === kind);
    return `<section class="card"><div class="card-title"><h2>${title}</h2><span class="val">${brl(l.reduce((a, f) => a + fixedIn(f, ym), 0))}</span></div>${l.length ? `<div class="list">${l.map((f) => { const ok = !!f.paid?.[ym]; let sm = `vence dia ${f.day || 1}`;
      if (kind === 'parcela') { const x = installmentLeft(f, ym); sm = `${installmentNo(f, ym)} de ${f.n} · termina em ${ymTxt(x.end)} · faltam ${brl(x.left)}`; }
      return `<div class="li ${ok ? 'done' : ''}"><button class="check ${ok ? 'on' : ''}" data-a="pay" data-id="${f.id}" role="checkbox" aria-checked="${ok}" aria-label="Pago: ${esc(f.name)}">${ok ? '✓' : ''}</button><button class="li-t" data-a="editfixed" data-id="${f.id}"><span class="nm">${esc(f.name)}</span><small>${sm}</small></button><span class="val">${brl(fixedIn(f, ym))}</span></div>`; }).join('')}</div>` : `<p class="none">${emp}</p>`}</section>`; };
  const later = S.fixed.items.filter((f) => !fixedIn(f, ym)).length;
  return `${head({ eyebrow: 'Fixas', title: monthName(ym), actions: `<button class="ico" data-a="fm" data-n="-1" aria-label="Mês anterior">${IC.prev}</button><button class="ico" data-a="fm" data-n="1" aria-label="Próximo mês">${IC.next}</button><button class="btn primary" data-a="newfixed">Nova fixa</button>` })}
  <section class="card"><div class="stat">${brl(total)}</div><p class="lead">${its.length ? `Pago ${brl(paid)} · falta ${brl(total - paid)}` : 'Nenhuma conta neste mês.'}</p><div class="bar" role="img" aria-label="${total ? Math.round((paid / total) * 100) : 0}% pago"><i style="width:${total ? (paid / total) * 100 : 0}%"></i></div></section>
  <div class="grid">${sec('conta', 'Contas', 'Aluguel, luz, internet: o que vence todo mês.')}${sec('assinatura', 'Assinaturas', 'Serviços cobrados todo mês.')}${sec('parcela', 'Parcelas e dívidas', 'Compras parceladas e empréstimos, com número de parcelas.')}</div>
  ${later ? `<p class="lead">${later} ${later > 1 ? 'itens não valem' : 'item não vale'} neste mês (ainda não começou, já terminou ou está pausado). <button class="link" data-a="allfixed">Ver todos</button></p>` : ''}`;
}

function vMetas() {
  const ym = mkey(today()), gs = S.goals.items;
  return `${head({ title: 'Metas', actions: '<button class="btn primary" data-a="newgoal">Nova meta</button>' })}
  <p class="lead">O valor mensal de cada meta sai da renda antes do dinheiro da semana.</p>
  ${gs.length ? `<div class="grid">${gs.map((g) => { const f = Math.min(1, (g.saved || 0) / (g.target || 1)), pm = goalMonthly(g, ym), done = (g.saved || 0) >= g.target;
    const eta = !done && pm > 0 ? addMonths(ym, Math.ceil((g.target - g.saved) / pm) - 1) : null, due = g.due ? mkey(g.due) : null;
    return `<section class="card"><div class="card-title"><h2>${esc(g.name)}</h2>${done ? '<span class="tag ok">✓ alcançada</span>' : g.off ? '<span class="tag">pausada</span>' : ''}</div>
      <div class="row between wrap"><span class="stat">${brl(g.saved || 0)}</span><span class="small muted">de ${brl(g.target)}</span></div><div class="bar" role="img" aria-label="${Math.round(f * 100)}% guardado"><i class="res" style="width:${f * 100}%"></i></div>
      <p class="lead">${done ? 'Meta cumprida.' : g.off ? 'Pausada: não sai da renda do mês.' : pm > 0 ? `${brl(pm)} por mês${eta ? ` · chega em ${ymTxt(eta)}` : ''}${due && due !== eta ? ` · prazo ${ymTxt(due)}` : ''}` : 'Sem valor mensal definido: informe um prazo ou quanto guardar por mês.'}</p>
      <div class="row wrap"><button class="btn sm primary" data-a="deposit" data-id="${g.id}">Guardar</button><button class="btn sm ghost" data-a="editgoal" data-id="${g.id}" aria-label="Editar ${esc(g.name)}">Editar</button>${(g.log || []).length ? `<span class="small muted">último: ${brl(g.log.at(-1).v)} em ${dm(g.log.at(-1).d)}</span>` : ''}</div></section>`; }).join('')}</div>`
    : `<div class="empty"><p>Nenhuma meta ainda.</p><p class="small muted">Defina um valor e um prazo, ou quanto guardar por mês.</p><button class="btn" data-a="newgoal" data-from="vazio">Nova meta</button></div>`}`;
}

const syncText = () => (DEMO ? 'Demonstração: nada é salvo' : !S.online ? 'Sem conexão: salvo neste aparelho' : dirty.size ? 'Enviando para a conta…' : 'Sincronizado');
function vMes() {
  const t = today(), ym = mkey(t), p = monthPace(ctx(), ym, t), c = C();
  const theme = document.documentElement.getAttribute('data-theme') || 'auto';
  const sig = (v) => (v < 0 ? `− ${brl(-v)}` : brl(v));
  return `${head({ eyebrow: monthName(ym), title: 'Mês' })}<div class="cols half"><div class="stack">
  <section class="card o1"><h2>Conta do mês</h2><div class="list"><div class="eq"><span>Renda</span><span class="val">${brl(p.income)}</span></div><div class="eq"><span>Fixas</span><span class="val">− ${brl(p.fixed)}</span></div><div class="eq pre"><span>Metas</span><span class="val">− ${brl(p.goals)}</span></div>
    <div class="eq tot"><span>Livre no mês</span><span class="val">${sig(p.free)}</span></div><div class="eq"><span>Em média, por semana</span><span class="val">${sig((p.free / new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()) * 7)}</span></div></div></section>
  ${ready() ? `<section class="card o2"><h2>Ritmo de ${MONF[+ym.slice(5) - 1]}</h2><div class="row between"><span class="small muted">Gasto do livre até hoje</span><span class="val">${brl(p.spent)}</span></div><div class="bar"><i class="${p.ahead >= 0 ? '' : 'bad'}" style="width:${Math.min(100, p.free > 0 ? (Math.max(0, p.spent) / p.free) * 100 : 100)}%"></i></div>
    <p class="small">${p.ahead >= 0 ? `Você gastou ${brl(p.ahead)} a menos do que o previsto até hoje.` : `Você gastou ${brl(-p.ahead)} a mais do que o previsto até hoje.`} <span class="muted">Restam ${sig(p.left)} do livre do mês.</span></p></section>` : ''}
  <section class="card o3"><div class="card-title"><h2>Renda</h2><button class="btn sm ghost" data-a="income">Editar</button></div>${(c.income || []).length ? `<div class="list">${c.income.map((i) => `<div class="li"><span class="li-t"><span class="nm">${esc(i.name)}</span>${i.day ? `<small>cai dia ${i.day}</small>` : ''}</span><span class="val">${brl(i.v)}</span></div>`).join('')}</div>` : `<p class="none">Informe quanto entra por mês para o Real calcular a semana.</p>`}</section>
  </div><div class="stack">
  <section class="card o4"><h2>Extrato do banco</h2><p class="lead">Confira o que faltou lançar com o arquivo do banco (CSV ou OFX). Ele é lido neste aparelho; só o que você confirmar vira lançamento.</p><div class="row"><button class="btn" data-a="pick" data-t="stmt">Escolher arquivo</button><input type="file" id="stmt" accept=".csv,.ofx,.txt,text/csv" hidden tabindex="-1"></div></section>
  <section class="card o5"><h2>Cópia de segurança</h2><p class="lead">Baixe um arquivo com tudo o que está no Real, ou volte a um arquivo baixado antes. O arquivo fica com você: guarde em lugar seguro.</p><div class="row wrap"><button class="btn" data-a="export">Exportar dados</button><button class="btn" data-a="pick" data-t="bkp">Restaurar de arquivo</button><input type="file" id="bkp" accept=".json,application/json" hidden tabindex="-1"></div><p><button class="link" data-a="exportcsv">Baixar os lançamentos em planilha (CSV)</button></p></section>
  <section class="card o6"><h2>Grupos de gasto</h2><div class="chips">${groups().map((g) => `<button class="chip" data-a="editgroup" data-id="${g.id}"><i class="dot" style="--c:var(${gc(g.c)})"></i>${esc(g.name)}</button>`).join('')}<button class="chip" data-a="editgroup" data-id="">+ Novo</button></div></section>
  <section class="card o7"><h2>Semana</h2><p class="lead">Dia em que a sua semana começa.</p><div class="chips">${WD.map((w, i) => `<button class="chip ${c.ws === i ? 'on' : ''}" data-a="ws" data-i="${i}" aria-pressed="${c.ws === i}" aria-label="${WDF[i]}">${w}</button>`).join('')}</div></section>
  <section class="card o7"><h2>Aparência</h2><div class="chips">${[['auto', 'Automática'], ['light', 'Clara'], ['dark', 'Escura']].map(([k, l]) => `<button class="chip ${theme === k ? 'on' : ''}" data-a="theme" data-t="${k}" aria-pressed="${theme === k}">${l}</button>`).join('')}</div></section>
  <section class="card o8"><h2>Conta</h2><p class="lead">${DEMO ? 'Modo de demonstração: dados fictícios, nada é salvo.' : S.online ? 'Mesma conta do Aranda e do Manga. Dados sincronizados.' : 'Sem conexão com a conta agora. Os dados seguem neste aparelho.'}</p>${DEMO ? '' : '<div class="row"><button class="btn" data-a="logout">Sair</button></div>'}</section>
  </div></div>
  <p class="lead">O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos.</p>`;
}

const VIEWS = { semana: vSemana, planos: vPlanos, fixas: vFixas, metas: vMetas, mes: vMes };
function render() {
  keep(() => {
    const cur = (v) => (S.view === v ? 'aria-current="page"' : '');
    $('#main').innerHTML = (DEMO ? '<div class="banner">Demonstração com dados fictícios. Nada é salvo.</div>' : '') + (VIEWS[S.view] || vSemana)();
    $('#nav').innerHTML = `<div class="in">${DEST.map(([v, l]) => `<button data-a="go" data-v="${v}" ${cur(v)}><span class="pill">${IC[v]}</span>${l}</button>`).join('')}</div>`;
    $('#side').innerHTML = `<div class="brand">${mark(32)}Real</div><button class="btn primary block" data-a="add"><span aria-hidden="true">+</span> Lançar</button>
      <nav aria-label="Áreas do app">${DEST.map(([v, l]) => `<button class="dest" data-a="go" data-v="${v}" ${cur(v)}>${IC[v]}${l}</button>`).join('')}</nav>
      <div class="foot"><button class="dest" data-a="go" data-v="mes" ${cur('mes')}>${IC.mes}Mês e ajustes</button><p class="sync" id="sync">${syncText()}</p></div>`;
  });
  $('#fab').hidden = S.view === 'mes' || !$('#sheet').hidden;
}
function go(v) { S.view = VIEWS[v] ? v : 'semana'; try { history.replaceState(null, '', `${location.search}#${S.view}`); } catch (e) { location.hash = S.view; } render(); scrollTo(0, 0); }
let tt, TACT = null;
/** Mensagem rápida, em cima. Com `act` ({ label, fn }) ganha um botão (ex.: Desfazer) e fica mais tempo na tela. */
function toast(m, act) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${act ? `<button type="button" data-a="toastact">${esc(act.label)}</button>` : ''}`;
  t.classList.toggle('multi', m.length > 40); TACT = act?.fn || null; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; t.innerHTML = ''; TACT = null; }, act ? 8000 : Math.max(3600, m.length * 70));
}
const undo = (fn) => ({ label: 'Desfazer', fn: () => { fn(); render(); toast('Desfeito.'); } });
/** Tira um item da lista e devolve o que saiu e de onde, para poder devolver igual. */
const takeOut = (list, id) => { const i = list.findIndex((x) => x.id === id); return i < 0 ? null : { i, item: list.splice(i, 1)[0] }; };
const putBack = (list, r) => { if (r && !list.some((x) => x.id === r.item.id)) list.splice(Math.min(r.i, list.length), 0, r.item); };

/* ---------- folhas ---------- */
let SH = null, OPENER = null;
/** Abre (ou redesenha) a folha. O corpo rola; o rodapé, com o botão principal, fica sempre à vista. */
function sheet({ title, body, foot = '', form = '', full = false, focus = '' }) {
  const s = $('#sheet'), was = !s.hidden, k = was ? fkey(document.activeElement) : null;
  if (!was) OPENER = fkey(document.activeElement);
  const tag = form ? 'form' : 'div';
  s.innerHTML = `<div class="modal ${full ? 'full' : ''}" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="m-head"><h2 id="sh-t">${title}</h2><button type="button" class="ico" data-a="close" aria-label="Fechar">${IC.x}</button></div><${tag} class="m-form" ${form ? `data-f="${form}" novalidate` : ''}><div class="m-body">${body}</div>${foot ? `<div class="m-foot">${foot}</div>` : ''}</${tag}></div>`;
  s.hidden = false; $('#app').inert = true; document.body.classList.add('locked'); $('#fab').hidden = true;
  if (k && refocus(k)) return;
  const el = (focus && $(focus)) || $('#sheet .m-body input:not([readonly]), #sheet .m-body select') || $('#sheet .m-foot .btn') || $('#sheet [data-a="close"]');
  el?.focus(); if (focus && el?.select) el.select();
}
function closeSheet() {
  const s = $('#sheet'); if (s.hidden) return;
  s.hidden = true; s.innerHTML = ''; SH = null; $('#app').inert = false; document.body.classList.remove('locked');
  const k = OPENER; OPENER = null; render();
  if (!refocus(k)) { const h = $('#main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
const focusables = () => [...document.querySelectorAll('#sheet button, #sheet input, #sheet select, #sheet textarea')].filter((el) => !el.disabled && el.offsetParent !== null);
/** Rodapé das folhas de edição: Salvar e, se o item já existe, Apagar com a confirmação ali mesmo. */
const saveFoot = (del, label = 'Salvar') => `<div class="normal stack tight"><button class="btn primary block" type="submit">${label}</button>${del ? `<div class="extra">${del.more || ''}<button type="button" class="btn sm danger" data-a="askdel">${del.label || 'Apagar'}</button></div>` : ''}</div>${del ? `<div class="confirm" hidden><p><b>${del.q}</b>${del.note ? ` ${del.note}` : ''}</p><div class="acts"><button type="button" class="btn" data-a="canceldel">Cancelar</button><button type="button" class="btn danger" data-a="${del.a}">${del.label || 'Apagar'}</button></div></div>` : ''}`;
/** Validação: a mensagem vai embaixo do campo que falta. rules: [[seletor, está certo?, mensagem]]. */
function valid(rules) {
  document.querySelectorAll('#sheet .ferr').forEach((p) => p.remove());
  document.querySelectorAll('#sheet [aria-invalid]').forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
  let first = null;
  for (const [sel, ok, msg] of rules) {
    const el = $(sel); if (ok || !el) continue;
    if (!el.id) el.id = `fld-${Math.random().toString(36).slice(2, 8)}`;
    const p = document.createElement('p'); p.className = 'ferr'; p.id = `${el.id}-err`; p.setAttribute('role', 'alert'); p.textContent = msg;
    el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id); el.parentElement.append(p); first ||= el;
  }
  first?.focus(); return !first;
}
const gChips = (sel) => `<div class="chips" role="radiogroup" aria-label="Grupo">${groups().map((g) => `<button type="button" class="chip ${sel === g.id ? 'on' : ''}" data-a="pickg" data-id="${g.id}" role="radio" aria-checked="${sel === g.id}"><i class="dot" style="--c:var(${gc(g.c)})"></i>${esc(g.name)}</button>`).join('')}</div>`;
const checkRow = (a, on, label) => `<button type="button" class="check-row" data-a="${a}" role="checkbox" aria-checked="${!!on}"><i class="check" aria-hidden="true">${on ? '✓' : ''}</i><span>${label}</span></button>`;

/* lançamento (gasto ou entrada extra) */
function openEntry(e = {}) { SH = { kind: 'entry', e: { id: null, d: today(), v: 0, g: groups()[0].id, n: '', t: 'out', parc: false, q: 2, ...e } }; drawEntry('#e-v'); }
const parcHint = (tot, n, d) => { if (!(tot > 0) || !(n > 1)) return 'Informe o valor total da compra e o número de parcelas.'; const each = Math.floor((tot * 100) / n) / 100, first = r2(tot - each * (n - 1)); return `Desta semana sai só a 1ª parcela, de ${brl(first)}. As outras ${n - 1}, de ${brl(each)}, entram em Fixas a partir de ${ymTxt(addMonths(mkey(d), 1))}.`; };
function drawEntry(focus = '') {
  const e = SH.e, ask = SH.ask, canParc = !e.id && !e.pid && e.t !== 'in', lock = entryLocked(e); // compra parcelada: só anotação e grupo mudam
  sheet({ title: e.id ? 'Editar lançamento' : e.pid ? 'Quanto custou?' : 'Lançar', form: 'entry', focus, body: `
    <div class="seg" role="radiogroup" aria-label="Tipo"><button type="button" class="${e.t !== 'in' ? 'on' : ''}" data-a="etype" data-t="out" role="radio" aria-checked="${e.t !== 'in'}">Gasto</button><button type="button" class="${e.t === 'in' ? 'on' : ''}" data-a="etype" data-t="in" role="radio" aria-checked="${e.t === 'in'}">Entrada extra</button></div>
    <label class="field">${canParc && e.parc ? 'Valor total da compra' : 'Valor'}<input class="inp amt" id="e-v" inputmode="decimal" placeholder="0,00" value="${inVal(e.v)}" autocomplete="off" ${lock ? 'readonly' : ''}></label>
    ${e.t === 'in' ? '<p class="small muted">Dinheiro fora da renda do mês (um reembolso, uma venda). Soma ao valor da semana.</p>' : gChips(e.g)}
    <div class="grid2"><label class="field">Data<input class="inp" id="e-d" type="date" value="${e.d}" ${lock ? 'readonly' : ''}></label><label class="field">${canParc && e.parc ? 'O que é' : 'Anotação'}<input class="inp" id="e-n" value="${esc(e.n)}" maxlength="80" placeholder="${canParc && e.parc ? 'ex.: geladeira' : 'opcional'}"></label></div>
    ${lock ? '<p class="small muted">Compra parcelada: aqui dá para mudar a anotação e o grupo. Para mudar o valor, a data ou as parcelas, apague a compra e lance de novo.</p>' : ''}
    ${canParc ? `${checkRow('eparc', e.parc, 'Parcelar em N vezes')}${e.parc ? `<label class="field">Número de parcelas<input class="inp" id="e-q" type="number" inputmode="numeric" min="2" max="420" value="${e.q}"></label><p class="small muted" id="e-ph">${parcHint(e.v, e.q, e.d)}</p>` : ''}` : ''}`,
  foot: ask ? `<div class="banner warn" role="alert"><span>Parece ser a fixa <b>${esc(ask.name)}</b>, que vence ${relDate(ask.due)}. Ela já saiu da renda do mês: lançar de novo conta o mesmo dinheiro duas vezes.</span></div><button type="button" class="btn primary block" data-a="fixpay">Marcar ${esc(ask.name)} como paga</button><button type="button" class="btn block" data-a="fixno">Lançar mesmo assim</button>`
    : saveFoot(e.id ? { a: 'delentry', q: 'Apagar este lançamento?', note: lock ? 'As parcelas desta compra em Fixas também saem.' : '' } : null) });
}
const entryLocked = (e) => !!e.id && purchaseLocked(allEntries(), S.fixed.items, e);
/** Grava os dois lados de uma compra parcelada depois de editPurchase (logic.js). */
function putPurchase(r) {
  const m = month(mkey(r.entry.d)), i = m.entries.findIndex((x) => x.id === r.entry.id), j = S.fixed.items.findIndex((x) => x.id === r.fixed.id);
  if (i >= 0) m.entries[i] = r.entry; if (j >= 0) S.fixed.items[j] = r.fixed;
  save(`m-${mkey(r.entry.d)}`, 'fixed');
}
// Valor e inteiros são lidos pelas funções únicas de logic.js (moneyField, parseTimes, parseDay): nada de adivinhar.
function readEntry() { const e = SH.e; e.v = money($('#e-v').value); e.d = $('#e-d').value || today(); e.n = $('#e-n').value.trim(); if ($('#e-q')) e.q = parseTimes($('#e-q').value) ?? 0; }
function commitEntry() {
  if (entryLocked(SH.e)) { // compra parcelada: valor, data e parcelas não mudam por aqui
    const r = editPurchase(allEntries(), S.fixed.items, SH.e, { name: $('#e-n').value, g: SH.e.g });
    if (!valid([['#e-n', $('#e-n').value.replace(/\(1 de \d+\)\s*$/, '').trim(), 'Informe o nome.']]) || !r) return;
    putPurchase(r); closeSheet(); toast('Compra atualizada.'); return;
  }
  readEntry(); const e = SH.e, parc = !e.id && !e.pid && e.t !== 'in' && e.parc;
  const a = moneyField($('#e-v').value), bad = parc && !a.err ? installmentProblem({ total: a.v, n: e.q, d: e.d }) : null, at = (f) => (bad?.field === f ? bad.msg : '');
  if (!valid([['#e-v', !a.err && !at('v'), a.err || at('v')], ['#e-d', isDate(e.d) && !at('d'), 'Informe uma data que exista.'], ['#e-n', !parc || e.n, 'Informe o nome.'], ['#e-q', !at('n'), at('n')]])) return;
  if (parc) { // compra parcelada: a 1ª parcela sai da semana; as outras viram uma parcela em Fixas (a conta está em logic.js)
    const r = installmentPurchase({ total: e.v, n: e.q, d: e.d, name: e.n, g: e.g, newId: uid }); if (!r) { valid([['#e-v', false, 'Informe o valor.']]); return; }
    month(mkey(e.d)).entries.push(r.entry); if (r.fixed) S.fixed.items.push(r.fixed);
    save(`m-${mkey(e.d)}`, 'fixed'); S.week = e.d; closeSheet(); toast(`1ª de ${e.q} parcelas lançada. As outras estão em Fixas.`); return;
  }
  if (!e.id && !e.pid && e.t !== 'in' && !e.asked) { // conta que já é fixa: lançar de novo contaria duas vezes
    const hit = matchFixed({ d: e.d, v: e.v, dir: 'out', desc: e.n || grp(e.g).name }, S.fixed.items, new Set(), { alias: C().fixAlias });
    if (hit && !hit.paid) { SH.ask = hit; drawEntry(); $('#sheet [data-a="fixpay"]')?.focus(); return; }
  }
  const row = { id: e.id || uid(), d: e.d, v: e.v, g: e.t === 'in' ? '' : e.g, n: e.n, t: e.t === 'in' ? 'in' : 'out' };
  if (e.plan) row.plan = e.plan; if (e.x) row.x = 1; if (e.inst) row.inst = e.inst; if (e.buy) row.buy = e.buy;
  if (e.id && e.ym && e.ym !== mkey(e.d)) { month(e.ym).entries = month(e.ym).entries.filter((x) => x.id !== e.id); saveMonth(e.ym); }
  const m = month(mkey(row.d)), i = m.entries.findIndex((x) => x.id === row.id);
  if (i >= 0) m.entries[i] = row; else m.entries.push(row);
  saveMonth(mkey(row.d));
  // Só agora, com o valor salvo, a tarefa é concluída no Aranda: abrir "Feito" e desistir não mexe na rotina.
  if (e.pid) { const p = planOf(e.pid); if (p) { p.entry = row.id; save('plan'); if (p.src === 'aranda' && !p.done && !p.gone) finishTodo(p.ref); } }
  S.week = row.d; closeSheet(); toast(row.t === 'in' ? 'Entrada registrada.' : 'Gasto registrado.');
}

/* planejado: atividade com custo (cria a tarefa no Aranda), custo numa tarefa existente, ou ida ao mercado */
function openPlan(p = {}) { SH = { kind: 'plan', p: { id: null, src: 'aranda', name: '', d: today(), v: 0, g: 'lazer', toAranda: true, ...p } }; if (!groups().some((g) => g.id === SH.p.g)) SH.p.g = groups()[0].id; drawPlan(SH.p.ref || SH.p.id ? '#p-v' : ''); }
function drawPlan(focus = '') {
  const p = SH.p, isNew = !p.id && !p.ref, lock = p.src !== 'livre' && !isNew;
  sheet({ title: p.id ? 'Editar planejado' : p.ref ? 'Custo da tarefa' : 'Nova atividade com custo', form: 'plan', focus, body: `
    <label class="field">O que é<input class="inp" id="p-n" value="${esc(p.name)}" maxlength="200" placeholder="ex.: cinema com a turma" ${lock ? 'readonly' : ''}></label>
    <div class="grid2"><label class="field">Custo planejado<input class="inp" id="p-v" inputmode="decimal" placeholder="0,00" value="${inVal(p.v)}" autocomplete="off"></label><label class="field">Quando<input class="inp" id="p-d" type="date" value="${p.d}" ${lock ? 'readonly' : ''}></label></div>
    ${gChips(p.g)}
    ${isNew ? checkRow('toaranda', p.toAranda, 'Criar também como tarefa na Rotina do Aranda') : p.src === 'aranda' ? '<p class="small muted">O nome e a data vêm da tarefa no Aranda: mude por lá e o Real acompanha.</p>' : p.src === 'manga' ? '<p class="small muted">A data vem da lista de compras do Manga. O valor é uma estimativa que você pode ajustar.</p>' : ''}`,
  foot: saveFoot(p.id ? (p.src === 'livre' ? { a: 'delplan', q: 'Apagar este planejado?' } : { a: 'delplan', label: 'Tirar o custo', q: 'Tirar o custo deste item?', note: p.src === 'aranda' ? 'A tarefa continua no Aranda.' : 'A lista de compras continua no Manga.' }) : null) });
}
const readPlan = () => { const p = SH.p; p.name = $('#p-n').value.trim(); p.v = Math.max(0, money($('#p-v').value)); p.d = $('#p-d').value || today(); };
async function commitPlan() {
  readPlan(); const p = SH.p; let warn = ''; const cost = moneyField($('#p-v').value, { min: 0, empty: 0 }); // custo: vazio vale zero; negativo não existe
  if (!valid([['#p-v', !cost.err, cost.err], ['#p-n', p.name, 'Informe o nome.'], ['#p-d', isDate(p.d), 'Informe uma data que exista.']])) return;
  if (p.id) { Object.assign(S.plan.items.find((x) => x.id === p.id), { v: p.v, g: p.g, ...(p.src === 'livre' ? { name: p.name, d: p.d } : {}) }); }
  else {
    const item = { id: uid(), src: 'livre', name: p.name, d: p.d, v: p.v, g: p.g };
    if (p.ref) Object.assign(item, { src: 'aranda', ref: p.ref });
    else if (p.toAranda) {
      try { const t = await createTodo(p.name, p.d); Object.assign(item, { src: 'aranda', ref: t.id }); } catch (e) { warn = 'Salvo no Real. A tarefa não foi criada no Aranda: sem conexão agora.'; }
    }
    S.plan.items.push(item);
  }
  save('plan'); S.week = p.d < today() ? today() : p.d; closeSheet(); if (warn) toast(warn);
}

/* fixas */
function openFixed(f = {}) { SH = { kind: 'fixed', f: { id: null, kind: 'conta', name: '', v: 0, day: 5, first: mkey(today()), n: 2, off: false, ...f } }; drawFixed(); }
const fixedLocked = (f) => !!f.id && purchaseLocked(allEntries(), S.fixed.items, f);
function drawFixed() {
  const f = SH.f, lock = fixedLocked(f), ro = lock ? 'readonly' : ''; // compra parcelada: só nome e dia do vencimento mudam
  sheet({ title: f.id ? 'Editar fixa' : 'Nova fixa', form: 'fixed', body: `
    <div class="chips" role="radiogroup" aria-label="Tipo">${[['conta', 'Conta'], ['assinatura', 'Assinatura'], ['parcela', 'Parcela ou dívida']].map(([k, l]) => `<button type="button" class="chip ${f.kind === k ? 'on' : ''}" data-a="fkind" data-k="${k}" role="radio" aria-checked="${f.kind === k}">${l}</button>`).join('')}</div>
    <label class="field">Nome<input class="inp" id="f-n" value="${esc(f.name)}" maxlength="60"></label>
    <div class="grid2"><label class="field">${f.kind === 'parcela' ? 'Valor da parcela' : 'Valor por mês'}<input class="inp" id="f-v" inputmode="decimal" value="${inVal(f.v)}" placeholder="0,00" autocomplete="off" ${ro}></label><label class="field">Dia do vencimento<input class="inp" id="f-d" type="number" inputmode="numeric" min="1" max="31" value="${f.day || ''}"></label></div>
    ${f.kind === 'parcela' ? `<div class="grid2"><label class="field">Primeira parcela em<input class="inp" id="f-f" type="month" value="${f.first}" ${ro}></label><label class="field">Número de parcelas<input class="inp" id="f-q" type="number" inputmode="numeric" min="1" max="420" value="${f.n || ''}" ${ro}></label></div>` : `<label class="field">Vale a partir de<input class="inp" id="f-f" type="month" value="${f.first || ''}"></label>`}
    ${lock ? '<p class="small muted">Compra parcelada: aqui dá para mudar o nome e o dia do vencimento. Para mudar o valor ou as parcelas, apague a compra e lance de novo.</p>' : ''}
    ${f.id && f.kind !== 'parcela' ? checkRow('foff', f.off, 'Pausada (não entra na conta do mês)') : ''}`,
  foot: saveFoot(f.id ? { a: 'delfixed', q: lock ? 'Apagar esta compra parcelada?' : 'Apagar esta fixa?', note: lock ? 'O lançamento da 1ª parcela também sai.' : '' } : null) });
}
function readFixed() { const f = SH.f; f.name = $('#f-n').value.trim(); f.v = money($('#f-v').value); f.day = parseDay($('#f-d').value) ?? 0; f.first = $('#f-f').value || ''; if ($('#f-q')) f.n = parseIntIn($('#f-q').value, 1, 420) ?? 0; }
function commitFixed() {
  if (fixedLocked(SH.f)) { // compra parcelada: valor, primeira parcela e número de parcelas não mudam por aqui
    const day = parseDay($('#f-d').value), name = $('#f-n').value.trim();
    if (!valid([['#f-n', name, 'Informe o nome.'], ['#f-d', day != null, 'Informe um dia de 1 a 31, em número inteiro.']])) return;
    const r = editPurchase(allEntries(), S.fixed.items, SH.f, { name, day }); if (!r) return;
    putPurchase(r); closeSheet(); toast('Compra atualizada.'); return;
  }
  readFixed(); const f = SH.f, fv = moneyField($('#f-v').value);
  if (!valid([['#f-n', f.name, 'Informe o nome.'], ['#f-v', !fv.err, fv.err], ['#f-d', f.day >= 1, 'Informe um dia de 1 a 31, em número inteiro.'], ['#f-q', f.kind !== 'parcela' || f.n >= 1, 'Informe de 1 a 420 parcelas, em número inteiro.'], ['#f-f', f.kind === 'parcela' ? isYm(f.first) : !f.first || isYm(f.first), f.kind === 'parcela' ? 'Informe o mês da primeira parcela.' : 'Informe um mês que exista (AAAA-MM).']])) return;
  const row = { id: f.id || uid(), kind: f.kind, name: f.name, v: f.v, day: f.day, first: f.first, off: !!f.off, paid: f.paid || {} }; if (f.kind === 'parcela') row.n = f.n; if (f.task) row.task = f.task;
  // Parcela criada por compra parcelada (installmentPurchase): mantém o que a conta precisa; mudou o valor, a primeira deixa de ser diferente.
  const was = S.fixed.items.find((x) => x.id === row.id); if (was && row.kind === 'parcela') { if (was.inWeek) row.inWeek = true; if (was.buy) row.buy = was.buy; if (was.total != null && was.v === row.v && was.n === row.n) { row.total = was.total; if (was.v1 != null) row.v1 = was.v1; } }
  const i = S.fixed.items.findIndex((x) => x.id === row.id); if (i >= 0) S.fixed.items[i] = row; else S.fixed.items.push(row);
  save('fixed'); closeSheet();
}

/* metas */
function openGoal(g = {}) { SH = { kind: 'goal', g: { id: null, name: '', target: 0, saved: 0, due: '', pm: 0, off: false, ...g } }; const x = SH.g;
  sheet({ title: x.id ? 'Editar meta' : 'Nova meta', form: 'goal', body: `
    <label class="field">Nome<input class="inp" id="g-n" value="${esc(x.name)}" maxlength="60" placeholder="ex.: reserva de emergência"></label>
    <div class="grid2"><label class="field">Valor da meta<input class="inp" id="g-t" inputmode="decimal" value="${inVal(x.target)}" placeholder="0,00" autocomplete="off"></label><label class="field">Já guardado<input class="inp" id="g-s" inputmode="decimal" value="${inVal(x.saved)}" placeholder="0,00" autocomplete="off"></label></div>
    <div class="grid2"><label class="field">Prazo<input class="inp" id="g-d" type="date" value="${x.due || ''}"></label><label class="field">Ou guardar por mês<input class="inp" id="g-p" inputmode="decimal" value="${inVal(x.pm)}" placeholder="0,00" autocomplete="off"></label></div>
    <p class="small muted">Com prazo, o Real divide o que falta pelos meses até lá. Com valor por mês, usa esse valor.</p>`,
  foot: saveFoot(x.id ? { a: 'delgoal', q: 'Apagar esta meta?', note: 'O valor guardado deixa de aparecer no Real.', more: `<button type="button" class="btn sm ghost" data-a="goaloff">${x.off ? 'Retomar a meta' : 'Pausar a meta'}</button>` } : null) }); }
function commitGoal() {
  const tg = moneyField($('#g-t').value), sv = moneyField($('#g-s').value, { min: 0, empty: 0 }), pm = moneyField($('#g-p').value, { min: 0, empty: 0 }); // "já guardado" e "por mês": vazio vale zero; negativo não
  const g = SH.g, row = { ...g, id: g.id || uid(), name: $('#g-n').value.trim(), target: tg.v, saved: sv.v, due: $('#g-d').value || '', pm: pm.v };
  if (!valid([['#g-n', row.name, 'Informe o nome.'], ['#g-t', !tg.err, tg.err], ['#g-s', !sv.err, sv.err], ['#g-p', !pm.err, pm.err], ['#g-d', !row.due || isDate(row.due), 'Informe uma data que exista.']])) return;
  const i = S.goals.items.findIndex((x) => x.id === row.id); if (i >= 0) S.goals.items[i] = row; else S.goals.items.push(row);
  save('goals'); closeSheet();
}
function openDeposit(g) { SH = { kind: 'dep', id: g.id }; sheet({ title: `Guardar em ${esc(g.name)}`, form: 'dep', focus: '#d-v', body: `<label class="field">Valor<input class="inp amt" id="d-v" inputmode="decimal" placeholder="0,00" value="${inVal(goalMonthly(g, mkey(today())))}" autocomplete="off"></label><p class="small muted">Use um valor negativo para registrar uma retirada.</p>`, foot: saveFoot(null, 'Guardar') }); }

/* renda e grupos */
function openIncome() { SH = { kind: 'income', list: clone(C().income || []) }; if (!SH.list.length) SH.list.push({ id: uid(), name: 'Salário', v: 0, day: 5 }); drawIncome(C().income?.length ? '' : 'input[data-k="v"]'); }
function drawIncome(focus = '') {
  sheet({ title: 'Renda do mês', form: 'income', focus, body: `<p class="small muted">O valor líquido que entra todo mês. Entradas eventuais você lança na hora, como “entrada extra”.</p>
    ${SH.list.map((i, n) => `<div class="card flat"><label class="field">Nome<input class="inp" data-i="${n}" data-k="name" value="${esc(i.name)}" maxlength="40"></label><div class="grid2"><label class="field">Valor<input class="inp" data-i="${n}" data-k="v" inputmode="decimal" value="${inVal(i.v)}" placeholder="0,00" autocomplete="off"></label><label class="field">Dia em que cai<input class="inp" data-i="${n}" data-k="day" type="number" inputmode="numeric" min="1" max="31" value="${i.day || ''}"></label></div>${SH.list.length > 1 ? `<div class="row end"><button type="button" class="btn sm danger" data-a="delincome" data-i="${n}">Remover</button></div>` : ''}</div>`).join('')}
    <button type="button" class="btn ghost" data-a="addincome">Outra renda</button>`, foot: saveFoot(null) });
}
function readIncome() { document.querySelectorAll('#sheet [data-k]').forEach((el) => { const i = SH.list[+el.dataset.i], k = el.dataset.k; i[k] = k === 'v' ? Math.max(0, money(el.value)) : k === 'day' ? parseDay(el.value) ?? 0 : el.value.trim(); }); }
function openGroup(id) { const g = groups().find((x) => x.id === id) || { id: '', name: '', c: `--g${(groups().length % 8) + 1}` }; SH = { kind: 'group', g: { ...g } };
  sheet({ title: g.id ? 'Editar grupo' : 'Novo grupo', form: 'group', body: `<label class="field">Nome<input class="inp" id="gr-n" value="${esc(g.name)}" maxlength="24"></label><div class="chips" id="gr-c" role="radiogroup" aria-label="Cor">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button type="button" class="chip ${g.c === `--g${n}` ? 'on' : ''}" data-a="gcolor" data-c="--g${n}" role="radio" aria-checked="${g.c === `--g${n}`}" aria-label="Cor ${n}"><i class="dot solo" style="--c:var(--g${n})"></i></button>`).join('')}</div>`,
    foot: saveFoot(g.id && groups().length > 1 ? { a: 'delgroup', q: 'Apagar este grupo?', note: 'Os lançamentos dele passam a aparecer como Outros.' } : null) }); }

/* extrato */
function openImport(rows, name) { SH = { kind: 'imp', rows, name }; drawImport(); }
function drawImport() {
  const rows = SH.rows, on = rows.filter((r) => r.on && !r.invalida), dup = rows.filter((r) => r.dup).length, bad = rows.filter((r) => r.invalida).length;
  const ent = on.filter((r) => !r.fix), fix = on.filter((r) => r.fix && !r.fix.paid), sum = ent.filter((r) => r.dir === 'out').reduce((a, r) => a + r.v, 0);
  const go = [ent.length ? `Lançar ${ent.length} ${ent.length === 1 ? 'item' : 'itens'} · ${brl(sum)}` : '', fix.length ? `${ent.length ? 'marcar' : 'Marcar'} ${fix.length} ${fix.length === 1 ? 'fixa como paga' : 'fixas como pagas'}` : ''].filter(Boolean).join(' e ') || 'Nada marcado';
  sheet({ title: 'Conferir extrato', full: true, focus: '#sheet [data-a="impck"]', body: `<p class="small muted">${rows.length} ${rows.length === 1 ? 'linha lida' : 'linhas lidas'}${dup ? ` · ${dup} já ${dup > 1 ? 'lançadas' : 'lançada'}` : ''}${bad ? ` · ${bad} com problema, que ${bad > 1 ? 'não entram' : 'não entra'}` : ''}. Marque o que entra e acerte o grupo; o Real lembra a escolha na próxima vez.</p>
    <div class="list">${rows.map((r, i) => r.invalida ? `<div class="imp off"><button class="check" disabled aria-label="Linha com problema, não entra: ${esc(r.desc || 'Sem descrição')}"></button><span class="li-t"><span class="nm">${esc(r.desc || 'Sem descrição')}</span><small>${esc(r.invalida)}. Lance à mão, se for o caso.</small></span><span class="val">${r.v ? brl(r.v) : ''}</span></div>` : `<div class="imp ${r.on ? '' : 'off'}"><button class="check ${r.on ? 'on' : ''}" data-a="impck" data-i="${i}" role="checkbox" aria-checked="${r.on}" aria-label="Incluir: ${esc(r.desc || 'Sem descrição')}">${r.on ? '✓' : ''}</button><span class="li-t"><span class="nm">${esc(r.desc || 'Sem descrição')}</span><small>${cap(dm(r.d))}${r.dup ? ' · já lançado' : ''}${r.dir === 'in' ? ' · entrada' : ''}</small></span><span class="val ${r.dir === 'in' ? 'in' : ''}">${r.dir === 'in' ? '+ ' : ''}${brl(r.v)}</span>
      ${r.fix ? `<div class="sec"><span class="tag ok">${r.fix.paid ? `✓ ${esc(r.fix.name)} já está paga` : `Marcar ${esc(r.fix.name)} como paga`}</span><button type="button" class="link" data-a="impnofix" data-i="${i}">Lançar mesmo assim</button></div>` : r.on && r.dir === 'out' ? `<select data-imp="${i}" aria-label="Grupo de ${esc(r.desc || 'Sem descrição')}">${groups().map((g) => `<option value="${g.id}" ${g.id === r.g ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>`,
  foot: `<button class="btn primary block" data-a="impgo" ${on.length ? '' : 'disabled'}>${go}</button>` });
}
function commitImport() {
  // A regra está em importPlan (extrato.js): linha que paga uma fixa marca a fixa como paga e não vira lançamento.
  const c = S.cfg || (S.cfg = newCfg()); const r = importPlan(SH.rows, { groups: groups().map((g) => g.id), newId: uid });
  const yms = new Set(r.entries.map((e) => mkey(e.d))); // importPlan só devolve lançamento com data que existe
  r.entries.forEach((e) => month(mkey(e.d)).entries.push(e));
  c.rules = tidyRules({ ...(c.rules || {}), ...r.rules }); if (Object.keys(r.alias).length) c.fixAlias = { ...(c.fixAlias || {}), ...r.alias };
  if (r.pay.length) S.fixed.items = payFixed(S.fixed.items, r.pay);
  save('cfg', ...(r.pay.length ? ['fixed'] : []), ...[...yms].map((y) => `m-${y}`)); closeSheet();
  const n = r.entries.length, k = r.pay.length;
  toast([n ? `${n} ${n === 1 ? 'lançamento importado' : 'lançamentos importados'}` : '', k ? `${k} ${k === 1 ? 'fixa marcada como paga' : 'fixas marcadas como pagas'}` : ''].filter(Boolean).join(' · ') || 'Nada a lançar.');
}

/* grupos lembrados (cfg.rules): o que a tela "Grupos lembrados" usa. As regras estão em extrato.js. */
/** [{ key, g, name }] em ordem alfabética: a descrição lembrada, o id do grupo e o nome dele. */
const rememberedRules = () => listRules(C().rules).map((r) => ({ ...r, name: grp(r.g).name }));
/** Esquece uma regra (com desfazer). */
function forgetRule(key) { const c = S.cfg || (S.cfg = newCfg()), was = c.rules?.[key]; if (was == null) return; c.rules = removeRule(c.rules, key); save('cfg'); if (!SH) render(); toast('Grupo esquecido.', undo(() => { (S.cfg || c).rules = { ...(S.cfg || c).rules, [key]: was }; save('cfg'); })); }
/** Esquece todas as regras (com desfazer). */
function forgetAllRules() { const c = S.cfg || (S.cfg = newCfg()), was = { ...(c.rules || {}) }; if (!listRules(was).length) return; c.rules = clearRules(was); save('cfg'); if (!SH) render(); toast('Todos os grupos lembrados foram esquecidos.', undo(() => { (S.cfg || c).rules = was; save('cfg'); })); }

/* cópia de segurança */
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function openRestore(text) {
  const r = restaurar(text);
  if (!r.ok) { SH = { kind: 'msg' }; sheet({ title: 'Não foi possível restaurar', body: `<div class="banner err" role="alert">${esc(r.erro)}</div><p class="small muted">Nada foi alterado no Real.</p>`, foot: '<button type="button" class="btn block" data-a="close">Fechar</button>' }); return; }
  const ms = Object.keys(r.docs).filter((id) => id.startsWith('m-')), n = ms.reduce((a, id) => a + (r.docs[id].entries || []).length, 0), when = r.feito && !Number.isNaN(Date.parse(r.feito)) ? new Date(r.feito).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  SH = { kind: 'restore', text };
  sheet({ title: 'Restaurar esta cópia?', body: `<p>${when ? `Cópia feita em ${when}. ` : ''}Tem ${n} ${n === 1 ? 'lançamento' : 'lançamentos'} em ${ms.length} ${ms.length === 1 ? 'mês' : 'meses'}, ${(r.docs.fixed?.items || []).length} fixas e ${(r.docs.goals?.items || []).length} metas.</p><div class="banner warn">Restaurar troca tudo o que está no Real hoje, neste aparelho e na conta, pelo conteúdo da cópia. Para guardar o estado atual, exporte os dados antes.</div>`,
    foot: '<button type="button" class="btn primary block" data-a="restorego">Restaurar</button><button type="button" class="btn block" data-a="close">Cancelar</button>', focus: '#sheet [data-a="close"].btn' });
}

/* ---------- ações ---------- */
const planOf = (id) => S.plan.items.find((p) => p.id === id);
const ACT = {
  go: (d) => go(d.v), close: () => closeSheet(),
  toastact: () => { const fn = TACT; TACT = null; clearTimeout(tt); $('#toast').hidden = true; fn?.(); },
  askdel: () => { $('#sheet .normal').hidden = true; $('#sheet .confirm').hidden = false; $('#sheet [data-a="canceldel"]').focus(); },
  canceldel: () => { $('#sheet .confirm').hidden = true; $('#sheet .normal').hidden = false; $('#sheet [data-a="askdel"]').focus(); },
  pick: (d) => $(`#${d.t}`)?.click(),
  wk: (d) => { S.week = +d.n ? addDays(S.week, +d.n) : today(); render(); },
  fm: (d) => { S.fmonth = addMonths(S.fmonth, +d.n); render(); },
  add: () => openEntry({ d: (() => { const w = weekInfo(ctx(), S.week, today()); return today() >= w.start && today() <= w.end ? today() : w.start; })() }),
  editentry: (d) => { const e = allEntries().find((x) => x.id === d.id); if (e) openEntry({ ...e, ym: mkey(e.d) }); },
  etype: (d) => { if (entryLocked(SH.e)) return; readEntry(); SH.e.t = d.t; SH.ask = null; drawEntry(); },
  eparc: () => { readEntry(); SH.e.parc = !SH.e.parc; drawEntry(); },
  fixpay: () => { const h = SH.ask, d = SH.e.d; S.fixed.items = payFixed(S.fixed.items, [{ id: h.id, ym: h.ym, d }]); save('fixed'); closeSheet(); toast(`${h.name} marcada como paga. Nada foi lançado.`); },
  fixno: () => { SH.e.asked = true; SH.ask = null; commitEntry(); },
  pickg: (d) => { if (SH.kind === 'entry') { if (entryLocked(SH.e)) SH.e.n = $('#e-n').value.trim(); else readEntry(); SH.e.g = d.id; drawEntry(); } else { readPlan(); SH.p.g = d.id; drawPlan(); } },
  delentry: () => {
    const e = SH.e, ym = e.ym || mkey(e.d), r = takeOut(month(ym).entries, e.id), links = S.plan.items.filter((p) => p.entry === e.id).map((p) => p.id);
    S.plan.items.forEach((p) => { if (p.entry === e.id) delete p.entry; });
    const pair = r ? purchasePair([r.item], S.fixed.items, r.item).fixed : null; // compra parcelada: a parcela em Fixas sai junto
    const fx = pair ? takeOut(S.fixed.items, pair.id) : null, ids = [`m-${ym}`, 'plan', ...(fx ? ['fixed'] : [])];
    applyExt(!!S.ext.todos, !!S.ext.shop); // o planejado volta a valer: confere se a tarefa já foi feita no Aranda
    save(...ids); closeSheet();
    toast(fx ? 'Lançamento e parcelas apagados.' : 'Lançamento apagado.', undo(() => { putBack(month(ym).entries, r); S.plan.items.forEach((p) => { if (links.includes(p.id)) p.entry = e.id; }); if (fx) putBack(S.fixed.items, fx); save(...ids); }));
  },
  newplan: () => openPlan(),
  cost: (d) => { const t = (S.ext.todos || []).find((x) => String(x.id) === d.id); if (t) openPlan({ ref: t.id, name: t.text, d: t.date < today() ? today() : t.date }); },
  editplan: (d) => { const p = planOf(d.id); if (p) openPlan({ ...p }); },
  toaranda: () => { readPlan(); SH.p.toAranda = !SH.p.toAranda; drawPlan(); },
  delplan: () => {
    const p = planOf(SH.p.id), manga = p.src === 'manga', r = manga ? null : takeOut(S.plan.items, p.id); if (manga) p.skip = true;
    save('plan'); closeSheet();
    toast(p.src === 'livre' ? 'Planejado apagado.' : 'Custo retirado.', undo(() => { if (manga) delete p.skip; else putBack(S.plan.items, r); save('plan'); }));
  },
  // "Feito" só abre a folha do valor: a tarefa do Aranda é concluída quando o lançamento é salvo (commitEntry).
  pdone: (d) => { const p = planOf(d.id); if (p) openEntry({ v: p.spent > 0 ? p.spent : p.v, g: p.g, n: p.name, d: p.d > today() ? today() : p.d, pid: p.id, plan: p.src }); },
  pskip: (d) => { const p = planOf(d.id); if (!p) return; p.skip = true; save('plan'); if (p.src === 'aranda' && !p.done && !p.gone) finishTodo(p.ref); render(); toast('Certo: nada foi lançado.'); },
  newfixed: () => openFixed(), editfixed: (d) => openFixed(clone(fixedById(d.id))),
  fkind: (d) => { if (fixedLocked(SH.f)) return; readFixed(); SH.f.kind = d.k; if (d.k === 'parcela' && !SH.f.first) SH.f.first = mkey(today()); drawFixed(); },
  foff: () => { readFixed(); SH.f.off = !SH.f.off; drawFixed(); },
  delfixed: () => {
    // Compra parcelada: o lançamento da 1ª parcela sai junto (uma confirmação só) e o desfazer devolve os dois.
    const en = purchasePair(allEntries(), S.fixed.items, SH.f).entry, ym = en ? mkey(en.d) : null;
    const r = takeOut(S.fixed.items, SH.f.id), re = en ? takeOut(month(ym).entries, en.id) : null, ids = ['fixed', ...(re ? [`m-${ym}`] : [])];
    const links = re ? S.plan.items.filter((p) => p.entry === en.id).map((p) => p.id) : []; S.plan.items.forEach((p) => { if (links.includes(p.id)) delete p.entry; }); if (links.length) ids.push('plan');
    save(...ids); closeSheet();
    toast(re ? 'Compra parcelada apagada: lançamento e parcelas.' : 'Fixa apagada.', undo(() => { putBack(S.fixed.items, r); if (re) putBack(month(ym).entries, re); S.plan.items.forEach((p) => { if (links.includes(p.id)) p.entry = en.id; }); save(...ids); }));
  },
  pay: (d) => { const f = fixedById(d.id), ym = d.ym || S.fmonth; f.paid ||= {}; if (f.paid[ym]) delete f.paid[ym]; else { f.paid[ym] = today(); if (f.task?.[ym]) finishTodo(f.task[ym]); } save('fixed'); render(); },
  duetask: async (d) => {
    const f = fixedById(d.id), due = dueDate(f, d.ym);
    try { const t = await createTodo(`Pagar ${f.name}`, due < today() ? today() : due); (f.task ||= {})[d.ym] = t.id; save('fixed'); render(); toast(`Tarefa “Pagar ${f.name}” criada no Aranda.`); }
    catch (e) { toast('A tarefa não foi criada no Aranda: sem conexão agora.'); }
  },
  allfixed: () => { SH = { kind: 'all' }; sheet({ title: 'Todas as fixas', body: `<div class="list">${S.fixed.items.map((f) => `<button class="li" data-a="editfixed" data-id="${f.id}"><span class="li-t"><span class="nm">${esc(f.name)}</span><small>${f.kind === 'parcela' ? `${f.n} parcelas a partir de ${ymTxt(f.first)}` : f.off ? 'pausada' : f.first ? `a partir de ${ymTxt(f.first)}` : 'todo mês'}</small></span><span class="val">${brl(f.v)}</span></button>`).join('')}</div>` }); },
  newgoal: () => openGoal(), editgoal: (d) => openGoal(clone(S.goals.items.find((g) => g.id === d.id))),
  goaloff: () => { const g = S.goals.items.find((x) => x.id === SH.g.id); g.off = !g.off; save('goals'); closeSheet(); toast(g.off ? 'Meta pausada.' : 'Meta retomada.'); },
  delgoal: () => { const r = takeOut(S.goals.items, SH.g.id); save('goals'); closeSheet(); toast('Meta apagada.', undo(() => { putBack(S.goals.items, r); save('goals'); })); },
  deposit: (d) => openDeposit(S.goals.items.find((g) => g.id === d.id)),
  income: () => openIncome(), addincome: () => { readIncome(); SH.list.push({ id: uid(), name: '', v: 0, day: 0 }); drawIncome(`input[data-i="${SH.list.length - 1}"][data-k="name"]`); }, delincome: (d) => { readIncome(); SH.list.splice(+d.i, 1); drawIncome(); $('#sheet [data-a="addincome"]')?.focus(); },
  editgroup: (d) => openGroup(d.id), gcolor: (d, el) => { SH.g.c = d.c; document.querySelectorAll('#gr-c .chip').forEach((c) => { c.classList.toggle('on', c === el); c.setAttribute('aria-checked', c === el); }); },
  delgroup: () => { const c = S.cfg || (S.cfg = newCfg()), r = takeOut(c.groups, SH.g.id); save('cfg'); closeSheet(); toast('Grupo apagado.', undo(() => { putBack((S.cfg || c).groups, r); save('cfg'); })); },
  ws: (d) => { (S.cfg || (S.cfg = newCfg())).ws = +d.i; save('cfg'); render(); },
  theme: (d) => { try { if (d.t === 'auto') { localStorage.removeItem('real.theme'); document.documentElement.removeAttribute('data-theme'); } else { localStorage.setItem('real.theme', d.t); document.documentElement.setAttribute('data-theme', d.t); } } catch (e) { /* sem armazenamento */ } render(); },
  impck: (d) => { const r = SH.rows[+d.i]; if (r.invalida) return; r.on = !r.on; drawImport(); }, impnofix: (d) => { const r = SH.rows[+d.i]; delete r.fix; r.on = true; drawImport(); $(`#sheet [data-imp="${d.i}"]`)?.focus(); }, impgo: () => commitImport(),
  delrule: (d) => forgetRule(d.key), clearrules: () => forgetAllRules(), // para a tela "Grupos lembrados" (front-end): data-a="delrule" data-key="..." e data-a="clearrules"
  export: () => { download(`real-copia-${today()}.json`, backupText(), 'application/json'); toast('Cópia baixada. Guarde o arquivo em lugar seguro.'); },
  exportcsv: () => { download(`real-lancamentos-${today()}.csv`, entriesCsv('', ''), 'text/csv;charset=utf-8'); toast('Planilha baixada.'); },
  restorego: () => { const r = restoreBackup(SH.text); closeSheet(); if (r.ok) { applyExt(!!S.ext.todos, !!S.ext.shop); render(); } toast(r.ok ? 'Cópia restaurada.' : r.erro); },
  // Sair: tenta enviar o que falta; se ainda houver algo só neste aparelho, avisa antes (sair apaga a cópia do aparelho).
  logout: async () => {
    if (col && dirty.size) await flush().catch(() => {});
    if (dirty.size) { toast('Há alterações que ainda não foram para a conta. Se sair agora, elas se perdem.', { label: 'Sair mesmo assim', fn: signOut }); return; }
    signOut();
  },
};
const FORMS = {
  entry: commitEntry, plan: commitPlan, fixed: commitFixed, goal: commitGoal,
  dep: () => { const g = S.goals.items.find((x) => x.id === SH.id), a = moneyField($('#d-v').value, { min: -MAX_MONEY, zero: false }), v = a.v; if (!valid([['#d-v', !a.err, a.err]])) return; g.saved = r2(Math.min(MAX_MONEY, Math.max(0, (g.saved || 0) + v))); (g.log ||= []).push({ d: today(), v }); g.log = g.log.slice(-60); save('goals'); closeSheet(); toast(v > 0 ? 'Guardado.' : 'Retirada registrada.'); },
  income: () => {
    const rules = [...document.querySelectorAll('#sheet [data-k="v"], #sheet [data-k="day"]')].map((el) => { const sel = `#sheet [data-i="${el.dataset.i}"][data-k="${el.dataset.k}"]`;
      if (el.dataset.k === 'v') { const a = moneyField(el.value, { min: 0, empty: 0 }); return [sel, !a.err, a.err]; }
      return [sel, el.value.trim() === '' || parseDay(el.value) != null, 'Informe um dia de 1 a 31, ou deixe vazio.']; });
    if (!valid(rules)) return;
    readIncome(); const c = S.cfg || (S.cfg = newCfg()); c.income = SH.list.filter((i) => i.v > 0).map((i) => ({ ...i, name: i.name || 'Renda' })); save('cfg'); closeSheet();
  },
  group: () => { const c = S.cfg || (S.cfg = newCfg()), name = $('#gr-n').value.trim(); if (!valid([['#gr-n', name, 'Informe o nome.']])) return; const g = c.groups.find((x) => x.id === SH.g.id); if (g) Object.assign(g, { name, c: SH.g.c }); else c.groups.push({ id: uid(), name, c: SH.g.c }); save('cfg'); closeSheet(); },
  market: () => { const a = moneyField($('#mk').value, { min: 0, empty: 0 }); if (a.err) { toast(a.err); $('#mk').focus(); return; } (S.cfg || (S.cfg = newCfg())).market = a.v; S.plan.items.forEach((p) => { if (p.src === 'manga' && holds({ ...p, v: 1 }) && !p.v) p.v = S.cfg.market; }); save('cfg', 'plan'); render(); toast('Valor salvo.'); },
  login: doLogin,
};
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) { if (ev.target.id === 'sheet') closeSheet(); return; }
  const fn = ACT[el.dataset.a]; if (fn) { ev.preventDefault(); fn(el.dataset, el); }
});
document.addEventListener('submit', (ev) => { const f = ev.target.closest('[data-f]'); if (!f) return; ev.preventDefault(); FORMS[f.dataset.f]?.(); });
document.addEventListener('input', (ev) => { if (ev.target.getAttribute?.('aria-invalid')) { ev.target.removeAttribute('aria-invalid'); ev.target.removeAttribute('aria-describedby'); ev.target.parentElement.querySelector('.ferr')?.remove(); } if (SH?.kind === 'entry' && (ev.target.id === 'e-v' || ev.target.id === 'e-q' || ev.target.id === 'e-d') && $('#e-ph')) $('#e-ph').textContent = parcHint(money($('#e-v').value), parseTimes($('#e-q').value) ?? 0, $('#e-d').value || today()); });
const readFile = async (file) => { const buf = await file.arrayBuffer(); let text = new TextDecoder('utf-8', { fatal: false }).decode(buf); if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf); return text; }; // bancos costumam exportar em Latin-1
document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.imp != null) { const r = SH.rows[+el.dataset.imp]; r.g = el.value; r.touched = true; return; }
  if ((el.id !== 'stmt' && el.id !== 'bkp') || !el.files[0]) return;
  const file = el.files[0], opener = `#main button[data-a="pick"][data-t="${el.id}"]`;
  try {
    const text = await readFile(file); $(opener)?.focus();
    if (el.id === 'bkp') openRestore(text);
    else {
      const rows = parseStatement(text);
      if (!rows.length) toast('Nenhum lançamento encontrado nesse arquivo. Tente o CSV ou o OFX do banco.');
      else openImport(prepare(rows.sort((a, b) => (!a.d !== !b.d ? (a.d ? 1 : -1) : a.d < b.d ? 1 : -1)), allEntries(), C().rules, { fixed: S.fixed.items, alias: C().fixAlias }), file.name);
    }
  } catch (e) { toast('Não foi possível ler o arquivo.'); }
  el.value = '';
});
// Folha aberta: Esc fecha e o Tab dá a volta dentro dela (o resto da página fica inerte).
addEventListener('keydown', (e) => {
  if ($('#sheet').hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(); if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
});
// Ao voltar para o app: busca o que outro aparelho gravou e relê Aranda e Manga.
document.addEventListener('visibilitychange', () => { const ep = EPOCH; if (!document.hidden && col) pull(col).catch(() => false).then(() => { if (ep !== EPOCH) return null; cacheLocal(); flush(); return loadExt(); }).then(() => { if (ep === EPOCH && !SH) render(); }); });

/* ---------- demonstração (dados fictícios, ?demo) ---------- */
function buildDemo() {
  if (DEMO_EMPTY) { S.cfg = newCfg(); S.ext.todos = []; S.ext.shop = []; return; }
  const t = today(), ym = mkey(t), ws = weekStart(t, 1), g = (id, d, v, n) => ({ id: uid(), d: addDays(ws, d), v, g: id, n, t: 'out' });
  const soon = addDays(t, 2) > addDays(ws, 6) ? addDays(ws, 6) : addDays(t, 2); // uma conta vencendo nesta semana, para o cartão "Vence nesta semana"
  S.cfg = { ...newCfg(), income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], market: 260 };
  S.fixed.items = [
    { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1700, day: 5, first: '', paid: { [ym]: t } }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: pkey(soon).getDate(), first: '', paid: {} },
    { id: 'f3', kind: 'assinatura', name: 'Música', v: 22, day: 8, first: '', paid: { [ym]: t } }, { id: 'f4', kind: 'assinatura', name: 'Academia', v: 120, day: 10, first: '', paid: {} },
    { id: 'f5', kind: 'parcela', name: 'Notebook', v: 310, day: 15, first: addMonths(ym, -3), n: 10, paid: {} },
  ];
  S.goals.items = [{ id: 'g1', name: 'Reserva de emergência', target: 12000, saved: 3400, pm: 500, due: '', log: [{ d: addDays(t, -20), v: 500 }] }, { id: 'g2', name: 'Viagem de julho', target: 3000, saved: 600, pm: 0, due: `${addMonths(ym, 7)}-01` }];
  const es = [g('mercado', 0, 212.4, 'Compra da semana'), g('transporte', 0, 23.9, ''), g('comida', 1, 38, 'Almoço'), g('transporte', 1, 19.5, ''), g('saude', 2, 61.89, 'Farmácia'), g('comida', 2, 27.6, ''), { id: uid(), d: addDays(ws, 1), v: 80, g: '', n: 'Reembolso', t: 'in' }].filter((e) => e.d <= t);
  es.forEach((e) => month(mkey(e.d)).entries.push(e));
  S.ext.todos = [{ id: 1, date: addDays(t, 1), text: 'Cinema com a turma', done: false }, { id: 2, date: addDays(t, 2), text: 'Cortar o cabelo', done: false }, { id: 3, date: addDays(t, 9), text: 'Presente de aniversário', done: false }, { id: 4, date: t, text: 'Levar o carro na revisão', done: false }, { id: 5, date: addDays(t, 3), text: 'Ligar para o dentista', done: false }];
  S.ext.shop = [{ when: addDays(t, 3), done: false }, { when: addDays(t, 3), done: false }, { when: addDays(t, 3), done: true }, { when: addDays(t, 10), done: false }];
  S.plan.items = [{ id: 'p1', src: 'aranda', ref: 1, name: '', d: t, v: 70, g: 'lazer' }, { id: 'p2', src: 'aranda', ref: 2, name: '', d: t, v: 55, g: 'compras' }, { id: 'p3', src: 'aranda', ref: 3, name: '', d: t, v: 150, g: 'compras' }];
  applyExt();
}

/* ---------- entrada ---------- */
const shell = (inside) => { document.body.classList.toggle('out', !inside); $('#nav').hidden = !inside; $('#side').hidden = !inside; if (!inside) $('#fab').hidden = true; };
function showLogin(msg) {
  shell(false);
  $('#main').innerHTML = `<div class="login-wrap"><form class="card login" data-f="login"><div class="brand">${mark(64)}<h1>Real</h1><p class="small muted">Seu dinheiro, uma semana de cada vez.</p></div>
  <label class="field">E-mail<input class="inp" id="lg-e" type="email" autocomplete="username" required></label><label class="field">Senha<input class="inp" id="lg-p" type="password" autocomplete="current-password" required></label>
  ${msg ? `<p class="ferr" role="alert">${esc(msg)}</p>` : ''}<button class="btn primary block" type="submit">Entrar</button><p class="small muted">É a mesma conta do Aranda e do Manga.</p></form></div>`;
  window.__hideSplash?.();
}
async function doLogin() {
  const email = $('#lg-e').value.trim(), password = $('#lg-p').value; const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) showLogin(error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : error.status ? 'Não foi possível entrar. Tente de novo.' : 'Sem conexão com o servidor. Verifique a internet.');
}
let started = false;
/** Zera tudo o que está na memória: dados, fila de envio, carimbos, folha aberta. Não mexe no aparelho. */
function reset() {
  EPOCH++; clearTimeout(ftimer); col = null; flushing = false; dirty.clear(); Object.keys(SNAP).forEach((k) => delete SNAP[k]); REJ.length = 0; rejSeen = 0;
  Object.assign(S, blank()); SH = null; OPENER = null; TACT = null; USER = null; started = false;
  const sh = $('#sheet'); if (sh && !sh.hidden) { sh.hidden = true; sh.innerHTML = ''; $('#app').inert = false; document.body.classList.remove('locked'); }
}
/** Saiu da conta (pelo botão, por outro aparelho ou porque a sessão acabou): apaga a cópia do aparelho, zera a memória e volta para a entrada. */
function leave(msg) { reset(); try { localStorage.removeItem(LS); } catch (e) { /* sem armazenamento */ } showLogin(msg); }
/** Encerra a sessão neste aparelho. Não depende de internet: a sessão local sai antes do pedido ao servidor. */
async function signOut() { await supabase.auth.signOut({ scope: 'local' }).catch(() => {}); if (started) leave(); }
function start(user) {
  if (started && !DEMO && user !== USER) reset(); // entrou outra conta sem passar pela saída: nada da anterior fica na memória
  if (started) return; reset(); started = true; USER = user; shell(true); $('#fab').innerHTML = '<span aria-hidden="true">+</span> Lançar';
  if (DEMO) buildDemo(); else { loadLocal(); applyExt(!!S.ext.todos, !!S.ext.shop); warnRejected(); }
  const h = location.hash.slice(1); S.view = VIEWS[h] ? h : 'semana'; render(); window.__hideSplash?.();
  if (!DEMO) initRemote(user).catch(() => {});
}
if (DEMO) { window.__realDemo = { tarefas: () => clone(S.ext.todos || []), regras: rememberedRules, descartados: rejected }; start(null); } // só na demonstração: deixa o roteiro de conferência ver o Aranda simulado
else if (!supabase) { shell(false); $('#main').innerHTML = `<div class="login-wrap"><div class="card login"><div class="brand">${mark(64)}<h1>Configuração pendente</h1></div><p class="muted">Falta informar o projeto Supabase em web/.env. Veja o README.</p></div></div>`; window.__hideSplash?.(); }
else supabase.auth.onAuthStateChange((ev, s) => { if (s) start(s.user.id); else if (ev === 'SIGNED_OUT') leave(); else if (ev === 'INITIAL_SESSION') showLogin(); });
