// Real: o dinheiro da semana, as contas fixas, as parcelas e as metas.
// Irmão do Aranda (rotina) e do Manga (nutrição): mesma conta, e o que tem custo lá aparece reservado aqui.
import { supabase } from './supabase.js';
import {
  dkey, pkey, addDays, mkey, r2, addMonths, monthsBetween, money, DEFAULT_GROUPS, fixedIn, installmentNo, installmentLeft,
  goalMonthly, monthPlan, weekInfo, monthPace, reconcile, pending, marketEstimate, holds, weekStart, payFixed, stampDoc, mergeDoc, sameDoc,
} from './logic.js';
import { parseStatement, prepare, importPlan } from './extrato.js';
import { exportarTudo, restaurar, aplicarCopia, lancamentosCsv } from './backup.js';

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
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dm = (k) => `${pkey(k).getDate()} ${MON[pkey(k).getMonth()]}`;
const ymTxt = (ym) => `${MON[+ym.slice(5) - 1]}/${ym.slice(2, 4)}`;
const relDate = (k) => { const t = today(); return k === t ? 'hoje' : k === addDays(t, 1) ? 'amanhã' : k === addDays(t, -1) ? 'ontem' : `${WDF[pkey(k).getDay()]}, ${dm(k)}`; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/* ---------- estado ---------- */
const DEMO = new URLSearchParams(location.search).has('demo');
const LS = 'real:v1';
const newCfg = () => ({ income: [], ws: 1, groups: clone(DEFAULT_GROUPS), rules: {}, market: 0 });
const S = { cfg: null, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] }, months: {}, view: 'semana', week: today(), fmonth: mkey(today()), ext: { todos: null, shop: null }, online: false };
const C = () => S.cfg || newCfg();
const groups = () => C().groups;
const grp = (id) => groups().find((g) => g.id === id) || { id, name: 'Outros', c: '--g8' };
const month = (ym) => S.months[ym] || (S.months[ym] = { entries: [] });
const allEntries = () => Object.values(S.months).flatMap((m) => m.entries || []);
const ctx = () => ({ cfg: C(), fixed: S.fixed.items, goals: S.goals.items, plan: S.plan.items, entries: allEntries() });
const ready = () => (C().income || []).length > 0;

/* ---------- guardar: cópia no aparelho + conta (um documento por assunto em real_docs) ---------- */
// Dois aparelhos podem mexer no mesmo documento. Por isso nada é sobrescrito inteiro: cada gravação lê o que está na
// conta, mescla por item (mergeDoc, em logic.js) e só então grava; a exclusão viaja como marca. Ver logic.js.
let col = null; const dirty = new Set(); let flushing = false, ftimer = null;
const SNAP = {}; // cada documento como estava no último carimbo, para saber o que mudou desde então
const DOCS = ['cfg', 'fixed', 'goals', 'plan'];
function cacheLocal() { if (DEMO) return; try { localStorage.setItem(LS, JSON.stringify({ cfg: S.cfg, fixed: S.fixed, goals: S.goals, plan: S.plan, months: S.months, ext: S.ext })); } catch (e) { /* sem espaço: segue só na conta */ } }
function loadLocal() {
  try {
    const o = JSON.parse(localStorage.getItem(LS) || 'null'); if (!o) return;
    S.cfg = o.cfg || null; S.fixed = o.fixed || { items: [] }; S.goals = o.goals || { items: [] }; S.plan = o.plan || { items: [] }; S.months = o.months || {}; S.ext = o.ext || S.ext;
  } catch (e) { /* cópia ilegível: começa da conta */ }
  localIds().forEach(snap);
}
/** O documento como está na memória. Mês sem lançamento e nunca gravado não conta (a tela cria meses vazios ao ler). */
function body(id) {
  if (id === 'cfg') return S.cfg; if (id === 'fixed') return S.fixed; if (id === 'goals') return S.goals; if (id === 'plan') return S.plan;
  const m = S.months[id.slice(2)]; return m && ((m.entries || []).length || m.u || SNAP[id]) ? m : null;
}
function put(id, b) {
  if (id === 'cfg') S.cfg = b ? { ...newCfg(), ...b } : null; else if (id === 'fixed') S.fixed = b || { items: [] }; else if (id === 'goals') S.goals = b || { items: [] };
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
  if (flushing || !col) return; flushing = true; let redraw = false;
  while (dirty.size && col) {
    const id = dirty.values().next().value; dirty.delete(id);
    try {
      // Lê, mescla, grava só se ninguém gravou no meio (confere updated_at). Se gravaram, repete com o que está lá.
      for (let tries = 0; body(id); tries++) {
        const r = await col.read(id), merged = mergeDoc(clone(body(id)), r ? r.data : null);
        if (!(r && sameDoc(merged, r.data)) && !(await col.write(id, merged, r ? r.updated_at : null, tries >= 3))) continue;
        // Enquanto a rede respondia, a pessoa pode ter mexido de novo: o que está na memória entra na conta seguinte.
        const fin = mergeDoc(clone(body(id)), merged);
        if (adopt(id, fin)) redraw = true;
        if (!sameDoc(fin, merged)) dirty.add(id);
        break;
      }
    } catch (e) {
      dirty.add(id);
      if (e?.code === 'unavailable') setTimeout(flush, 5000);
      else toast(e?.code === 'PGRST205' || e?.code === '42P01' ? 'Falta criar a tabela do Real no Supabase (veja o README).' : 'Não deu para salvar na conta agora. Os dados seguem neste aparelho.');
      break;
    }
  }
  flushing = false;
  if (redraw) { cacheLocal(); if (!SH) render(); }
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
  const docs = await c.all(); const there = new Map(docs.map((d) => [d.id, d.data])); let changed = false;
  for (const id of new Set([...there.keys(), ...localIds()])) {
    const l = body(id), r = there.get(id), m = mergeDoc(l ? clone(l) : null, r ?? null);
    if (!m) continue;
    if (adopt(id, m)) changed = true;
    if (!r || !sameDoc(m, r)) dirty.add(id);
  }
  return changed;
}
async function initRemote(user) {
  const c = remote(user);
  try { await Promise.race([pull(c), new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 10000))]); } catch (e) {
    if (e?.code === 'PGRST205' || e?.code === '42P01') toast('Falta criar a tabela do Real no Supabase (veja o README).');
    return;
  }
  S.online = true; col = c; cacheLocal(); flush(); if (!SH) render();
  await loadExt(); if (!SH) render();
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
  const since = addDays(today(), -45);
  const [t, m] = await Promise.all([
    supabase.from('todos').select('id,date,text,done').gte('date', since).order('date'),
    supabase.from('manga_docs').select('data').eq('id', 'shop').maybeSingle(),
  ]).catch(() => [{ error: true }, { error: true }]);
  if (!t.error) S.ext.todos = t.data; if (!m.error) S.ext.shop = m.data?.data?.items || [];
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
  const { data, error } = await supabase.from('todos').insert({ text: text.slice(0, 200), date, done: false }).select('id,date,text,done').single();
  if (error) throw error; (S.ext.todos ||= []).push(data); return data;
}
async function finishTodo(id) {
  const t = (S.ext.todos || []).find((x) => String(x.id) === String(id)); if (t) t.done = true;
  if (!DEMO) await supabase.from('todos').update({ done: true }).eq('id', id).then(() => {}, () => {});
}

/* ---------- ícones ---------- */
const sv = (d, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  semana: sv('<circle cx="12" cy="12" r="8.5"/><path d="M9 9h6M12 9v6.5"/>'),
  planos: sv('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>'),
  fixas: sv('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  metas: sv('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>', 2.4),
  x: sv('<path d="M6 6l12 12M18 6L6 18"/>', 2),
  mes: sv('<path d="M4 7h8.5M16.5 7H20M4 17h3.5M11.5 17H20"/><circle cx="14.5" cy="7" r="2"/><circle cx="9.5" cy="17" r="2"/>'),
  prev: sv('<path d="M14.5 6l-6 6 6 6"/>', 2), next: sv('<path d="M9.5 6l6 6-6 6"/>', 2),
};
const LOGO = '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="var(--coin)"/><circle cx="16" cy="16" r="10.4" fill="none" stroke="#1D2A3A" stroke-width="1.3" stroke-dasharray=".6 2.2" stroke-linecap="round"/><path d="M11 12.4h10M16 12.4v8.6" fill="none" stroke="#1D2A3A" stroke-width="2.8" stroke-linecap="round"/></svg>';
const srcTag = (p) => (p.src === 'aranda' ? '<span class="tag ar">Aranda</span>' : p.src === 'manga' ? '<span class="tag mg">Manga</span>' : '');
const top = (title, right = '') => `<div class="row between"><h1 class="h1">${title}</h1>${right}</div>`;
const mesBtn = `<button class="ico" data-a="go" data-v="mes" aria-label="Conta do mês e ajustes">${IC.mes}</button>`;

/* ---------- telas ---------- */
function vSemana() {
  const t = today(), w = weekInfo(ctx(), S.week, t), cur = t >= w.start && t <= w.end;
  const head = `<div class="row between"><div class="brand">${LOGO}Real</div>${mesBtn}</div>`;
  if (!ready()) {
    return `${head}<section class="card hero"><div class="lbl">Comece por aqui</div><div class="j" style="font:600 26px/1.15 var(--disp)">Quanto entra por mês?</div>
      <p class="sub">Com a renda, as contas fixas e as metas, o Real calcula quanto você tem livre em cada semana.</p><button class="btn" style="background:var(--coin);color:#1D2A3A;align-self:flex-start" data-a="income">Informar a renda</button></section>
      <section class="card"><h2>Como funciona</h2><p class="mut sm">1. A renda do mês paga primeiro o que é fixo: contas, assinaturas e parcelas.</p><p class="mut sm">2. Depois, o que vai para as metas.</p><p class="mut sm">3. O que sobra é repartido por semana. É esse número que você acompanha no dia a dia.</p><p class="mut sm">4. Tarefas do Aranda com custo e idas ao mercado do Manga já entram como reservado na semana em que caem.</p></section>`;
  }
  const pend = pending(S.plan.items, t);
  const base = Math.max(w.allow + w.extra, w.spent + w.reserved, 1);
  const label = cur ? 'Livre nesta semana' : w.end < t ? 'Sobrou na semana' : 'Livre na semana';
  const sub = w.free < 0 ? `${brl(-w.free)} acima do valor da semana.` : cur && w.daysLeft > 1 ? `${brl(w.perDay)} por dia até ${WDF[pkey(w.end).getDay()]}.` : cur ? 'Último dia da semana.' : w.end < t ? 'Semana encerrada.' : 'Semana ainda não começou.';
  const maxDay = Math.max(...Object.values(w.byDay), 1);
  const ent = ctx().entries.filter((e) => e.d >= w.start && e.d <= w.end).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  const byG = Object.entries(w.byGroup).sort((a, b) => b[1] - a[1]);
  return `${head}
  <div class="wknav"><button class="ico" data-a="wk" data-n="-7" aria-label="Semana anterior">${IC.prev}</button><b>${dm(w.start)} a ${dm(w.end)}${cur ? '' : ` <button class="link" data-a="wk" data-n="0">voltar para hoje</button>`}</b><button class="ico" data-a="wk" data-n="7" aria-label="Próxima semana">${IC.next}</button></div>
  <section class="card hero"><div><div class="lbl">${label}</div><div class="big ${w.free < 0 ? 'neg' : ''}">${brl(w.free)}</div></div><div class="sub">${sub}</div>
    <div class="seg" role="img" aria-label="Gasto ${brl(w.spent)}, reservado ${brl(w.reserved)}, de ${brl(w.allow + w.extra)}"><i style="width:${(w.spent / base) * 100}%;background:var(--hero-ink)"></i><i style="width:${(w.reserved / base) * 100}%;background:var(--coin)"></i></div>
    <div class="trio"><div><span>Valor da semana</span><b>${brl0(w.allow + w.extra)}</b></div><div><span><i style="background:var(--hero-ink)"></i>Gasto</span><b>${brl0(w.spent)}</b></div><div><span><i style="background:var(--coin)"></i>Reservado</span><b>${brl0(w.reserved)}</b></div></div></section>
  ${pend.map((p) => `<div class="note"><span>${srcTag(p)} <b>${esc(p.name)}</b> · ${brl(p.v)}<br><span class="sm">${p.gone ? 'Não está mais no Aranda.' : p.done ? `Feito${p.src === 'manga' ? ' no Manga' : p.src === 'aranda' ? ' no Aranda' : ''}.` : `Era para ${relDate(p.d)}.`} Quanto saiu de verdade?</span></span><span class="row"><button class="btn sm" data-a="pdone" data-id="${p.id}">Lançar</button><button class="btn sm ghost" data-a="pskip" data-id="${p.id}">Não gastei</button></span></div>`).join('')}
  <section class="card"><div class="days">${w.days.map((d) => `<div class="${d === t ? 'td' : ''}"><small>${w.byDay[d] ? Math.round(w.byDay[d]) : ''}</small><div class="col"><i style="height:${(w.byDay[d] / maxDay) * 100}%"></i></div><span>${WD[pkey(d).getDay()]}</span></div>`).join('')}</div></section>
  <section class="card" style="gap:0"><div class="row between" style="padding-bottom:8px"><h2>Reservado</h2><button class="btn sm ghost" data-a="newplan">Planejar</button></div>
    ${w.held.length ? w.held.sort((a, b) => (a.d < b.d ? -1 : 1)).map(planRow).join('') : `<p class="emp">Nada com custo planejado nesta semana.</p>`}</section>
  <section class="card" style="gap:0"><h2 style="padding-bottom:8px">Lançamentos</h2>${ent.length ? ent.map(entryRow).join('') : `<p class="emp">Nenhum lançamento nesta semana. Use o botão + para registrar.</p>`}</section>
  ${byG.length ? `<section class="card" style="gap:0"><h2 style="padding-bottom:4px">Para onde foi</h2>${byG.map(([g, v]) => `<div class="gb"><div class="row between"><span class="row"><i class="dot" style="--c:var(${grp(g).c})"></i>${esc(grp(g).name)}</span><span class="val">${brl(v)}</span></div><div class="bar"><i style="width:${(v / byG[0][1]) * 100}%;background:var(${grp(g).c})"></i></div></div>`).join('')}</section>` : ''}`;
}
const planRow = (p) => `<div class="it"><button class="nm" data-a="editplan" data-id="${p.id}" style="text-align:left">${esc(p.name)} ${srcTag(p)}<small>${cap(relDate(p.d))}${p.src === 'manga' && p.n ? ` · ${p.n} ${p.n > 1 ? 'itens' : 'item'} na lista` : ''} · ${esc(grp(p.g).name)}</small></button><span class="val">${p.v ? brl(p.v) : 'sem valor'}</span><button class="btn sm ghost" data-a="pdone" data-id="${p.id}">Feito</button></div>`;
const entryRow = (e) => `<button class="it" data-a="editentry" data-id="${e.id}"><i class="dot" style="--c:var(${e.t === 'in' ? '--ok' : grp(e.g).c})"></i><span class="nm">${esc(e.n || (e.t === 'in' ? 'Entrada extra' : grp(e.g).name))}<small>${cap(relDate(e.d))}${e.t === 'in' ? '' : ` · ${esc(grp(e.g).name)}`}</small></span><span class="val ${e.t === 'in' ? 'in' : ''}">${e.t === 'in' ? '+ ' : ''}${brl(e.v)}</span></button>`;

function vPlanos() {
  const t = today(), ws = C().ws;
  const items = S.plan.items.filter((p) => !p.entry && !p.skip && !p.done && !p.gone && p.d >= t).sort((a, b) => (a.d < b.d ? -1 : 1));
  const weeks = [...new Set(items.map((p) => weekStart(p.d, ws)))];
  const linked = new Set(S.plan.items.filter((p) => p.src === 'aranda').map((p) => String(p.ref)));
  const loose = (S.ext.todos || []).filter((x) => !x.done && !linked.has(String(x.id))).sort((a, b) => (a.date < b.date ? -1 : 1));
  const trips = items.filter((p) => p.src === 'manga');
  return `${top('Planos', mesBtn)}
  <section class="card"><p class="mut sm">O que você planeja fazer e custa dinheiro. O valor fica reservado na semana em que cai, e a tarefa aparece na Rotina do Aranda.</p><button class="btn" data-a="newplan">Nova atividade com custo</button></section>
  ${weeks.map((s) => { const its = items.filter((p) => weekStart(p.d, ws) === s); return `<section class="card" style="gap:0"><div class="row between" style="padding-bottom:8px"><h2>${s === weekStart(t, ws) ? 'Esta semana' : `Semana de ${dm(s)}`}</h2><span class="val">${brl(its.reduce((a, p) => a + p.v, 0))}</span></div>${its.map(planRow).join('')}</section>`; }).join('') || `<p class="mut">Nada planejado com custo por enquanto.</p>`}
  <section class="card" style="gap:0"><h2 style="padding-bottom:4px">Tarefas do Aranda sem custo</h2>${S.ext.todos == null ? `<p class="emp">Não deu para ler as tarefas do Aranda agora.</p>` : loose.length ? loose.map((x) => `<div class="it"><span class="nm">${esc(x.text)}<small>${cap(relDate(x.date < t ? t : x.date))}</small></span><button class="btn sm ghost" data-a="cost" data-id="${x.id}">Pôr custo</button></div>`).join('') : `<p class="emp">Todas as tarefas abertas já têm custo, ou não há tarefas.</p>`}</section>
  <section class="card"><h2>Idas ao mercado do Manga</h2><p class="mut sm">${S.ext.shop == null ? 'Não deu para ler a lista de compras do Manga agora.' : trips.length ? `${trips.length} ${trips.length > 1 ? 'idas previstas' : 'ida prevista'} pela lista de compras. O valor é uma estimativa: a mediana das suas últimas idas ou o valor abaixo.` : 'Quando a lista de compras do Manga tiver itens com data, cada ida ao mercado entra aqui com um valor estimado.'}</p>
    <form class="row" data-f="market"><label class="f grow">Valor típico de uma ida ao mercado<input class="inp" id="mk" inputmode="decimal" value="${inVal(C().market)}" placeholder="0,00"></label><button class="btn ghost" type="submit" style="align-self:flex-end">Salvar</button></form></section>`;
}

function vFixas() {
  const ym = S.fmonth, its = S.fixed.items.filter((f) => fixedIn(f, ym) > 0).sort((a, b) => (a.day || 0) - (b.day || 0));
  const total = its.reduce((a, f) => a + fixedIn(f, ym), 0), paid = its.filter((f) => f.paid?.[ym]).reduce((a, f) => a + fixedIn(f, ym), 0);
  const sec = (kind, title, emp) => { const l = its.filter((f) => f.kind === kind);
    return `<section class="card" style="gap:0"><div class="row between" style="padding-bottom:8px"><h2>${title}</h2><span class="val">${brl(l.reduce((a, f) => a + fixedIn(f, ym), 0))}</span></div>${l.length ? l.map((f) => { const ok = !!f.paid?.[ym]; let sm = `vence dia ${f.day || 1}`;
      if (kind === 'parcela') { const x = installmentLeft(f, ym); sm = `${installmentNo(f, ym)} de ${f.n} · termina em ${ymTxt(x.end)} · faltam ${brl(x.left)}`; }
      return `<div class="it"><button class="ckb ${ok ? 'on' : ''}" data-a="pay" data-id="${f.id}" role="checkbox" aria-checked="${ok}" aria-label="Pago: ${esc(f.name)}">${ok ? '✓' : ''}</button><button class="nm" data-a="editfixed" data-id="${f.id}" style="text-align:left">${esc(f.name)}<small>${sm}</small></button><span class="val">${brl(fixedIn(f, ym))}</span></div>`; }).join('') : `<p class="emp">${emp}</p>`}</section>`; };
  const later = S.fixed.items.filter((f) => !fixedIn(f, ym)).length;
  return `${top('Fixas', mesBtn)}
  <div class="wknav"><button class="ico" data-a="fm" data-n="-1" aria-label="Mês anterior">${IC.prev}</button><b>${cap(pkey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))}</b><button class="ico" data-a="fm" data-n="1" aria-label="Próximo mês">${IC.next}</button></div>
  <section class="card"><div class="row between"><div><div class="num" style="font:600 28px var(--disp)">${brl(total)}</div><div class="mut sm">${its.length ? `${brl(paid)} já pago · falta ${brl(total - paid)}` : 'nenhuma conta neste mês'}</div></div><button class="btn sm" data-a="newfixed">Nova</button></div><div class="bar"><i style="width:${total ? (paid / total) * 100 : 0}%;background:var(--ok)"></i></div></section>
  ${sec('conta', 'Contas', 'Aluguel, luz, internet: o que vence todo mês.')}${sec('assinatura', 'Assinaturas', 'Serviços cobrados todo mês.')}${sec('parcela', 'Parcelas e dívidas', 'Compras parceladas e empréstimos, com número de parcelas.')}
  ${later ? `<p class="mut sm">${later} ${later > 1 ? 'itens não valem' : 'item não vale'} neste mês (ainda não começou, já terminou ou está pausado). <button class="link" data-a="allfixed">Ver todos</button></p>` : ''}`;
}

function vMetas() {
  const ym = mkey(today()), gs = S.goals.items;
  return `${top('Metas', mesBtn)}
  <section class="card"><p class="mut sm">O valor mensal de cada meta sai da renda antes do dinheiro da semana. Guardar é a primeira conta, não a sobra.</p><button class="btn" data-a="newgoal">Nova meta</button></section>
  ${gs.map((g) => { const f = Math.min(1, (g.saved || 0) / (g.target || 1)), pm = goalMonthly(g, ym), done = (g.saved || 0) >= g.target;
    const eta = !done && pm > 0 ? addMonths(ym, Math.ceil((g.target - g.saved) / pm) - 1) : null;
    return `<section class="card"><div class="row between"><button data-a="editgoal" data-id="${g.id}" style="text-align:left"><h2>${esc(g.name)}</h2></button>${done ? '<span class="tag ok">alcançada</span>' : g.off ? '<span class="tag">pausada</span>' : ''}</div>
      <div class="row between"><span class="num" style="font:600 24px var(--disp)">${brl(g.saved || 0)}</span><span class="mut sm">de ${brl(g.target)}</span></div><div class="bar" style="height:8px"><i style="width:${f * 100}%;background:var(--coin)"></i></div>
      <p class="mut sm">${done ? 'Meta cumprida.' : pm > 0 ? `${brl(pm)} por mês${eta ? ` · chega em ${ymTxt(eta)}` : ''}${g.due ? ` · prazo ${ymTxt(mkey(g.due))}` : ''}` : 'Sem valor mensal definido: informe um prazo ou quanto guardar por mês.'}</p>
      <div class="row"><button class="btn sm" data-a="deposit" data-id="${g.id}">Guardar</button>${(g.log || []).length ? `<span class="mut xs">último: ${brl(g.log.at(-1).v)} em ${dm(g.log.at(-1).d)}</span>` : ''}</div></section>`; }).join('') || `<p class="mut">Comece pela reserva de emergência: um valor e uma data.</p>`}`;
}

function vMes() {
  const t = today(), ym = mkey(t), p = monthPace(ctx(), ym, t), c = C();
  const theme = document.documentElement.getAttribute('data-theme') || 'auto';
  return `${top('Conta do mês')}
  <section class="card" style="gap:0"><div class="eq"><span>Renda</span><span class="val">${brl(p.income)}</span></div><div class="eq"><span>Fixas</span><span class="val">− ${brl(p.fixed)}</span></div><div class="eq"><span>Metas</span><span class="val">− ${brl(p.goals)}</span></div>
    <div class="eq tot"><span>Livre no mês</span><span class="val">${brl(p.free)}</span></div><div class="eq"><span>Em média, por semana</span><span class="val">${brl((p.free / new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()) * 7)}</span></div></section>
  ${ready() ? `<section class="card"><h2>Ritmo de ${MON[+ym.slice(5) - 1]}</h2><div class="row between"><span class="mut sm">Gasto do livre até hoje</span><span class="val">${brl(p.spent)}</span></div><div class="bar" style="height:8px"><i style="width:${Math.min(100, p.free > 0 ? (p.spent / p.free) * 100 : 100)}%;background:var(${p.ahead >= 0 ? '--ok' : '--bad'})"></i></div>
    <p class="sm">${p.ahead >= 0 ? `${brl(p.ahead)} abaixo do ritmo do calendário.` : `${brl(-p.ahead)} acima do ritmo do calendário.`} <span class="mut">Restam ${brl(p.left)} do livre do mês.</span></p></section>` : ''}
  <section class="card" style="gap:0"><div class="row between" style="padding-bottom:8px"><h2>Renda</h2><button class="btn sm ghost" data-a="income">Editar</button></div>${(c.income || []).length ? c.income.map((i) => `<div class="it"><span class="nm">${esc(i.name)}<small>${i.day ? `cai dia ${i.day}` : ''}</small></span><span class="val">${brl(i.v)}</span></div>`).join('') : `<p class="emp">Informe quanto entra por mês para o Real calcular a semana.</p>`}</section>
  <section class="card"><h2>Extrato do banco</h2><p class="mut sm">Importe o arquivo que o banco exporta (CSV ou OFX) para conferir o que faltou lançar. O arquivo é lido neste aparelho; só o que você confirmar vira lançamento.</p><label class="btn ghost" style="align-self:flex-start">Escolher arquivo<input type="file" id="stmt" accept=".csv,.ofx,.txt,text/csv" hidden></label></section>
  <section class="card"><h2>Grupos de gasto</h2><div class="chips wrapc">${groups().map((g) => `<button class="chip" data-a="editgroup" data-id="${g.id}"><i class="dot" style="--c:var(${g.c})"></i>${esc(g.name)}</button>`).join('')}<button class="chip" data-a="editgroup" data-id="">+ Novo</button></div></section>
  <section class="card"><h2>Semana</h2><p class="mut sm">Dia em que a sua semana começa.</p><div class="chips">${WD.map((w, i) => `<button class="chip ${c.ws === i ? 'on' : ''}" data-a="ws" data-i="${i}" aria-pressed="${c.ws === i}">${w}</button>`).join('')}</div></section>
  <section class="card"><h2>Aparência</h2><div class="chips">${[['auto', 'Automática'], ['light', 'Clara'], ['dark', 'Escura']].map(([k, l]) => `<button class="chip ${theme === k ? 'on' : ''}" data-a="theme" data-t="${k}">${l}</button>`).join('')}</div></section>
  <section class="card"><h2>Conta</h2><p class="mut sm">${DEMO ? 'Modo de demonstração: dados fictícios, nada é salvo.' : S.online ? 'Mesma conta do Aranda e do Manga. Dados sincronizados.' : 'Sem conexão com a conta agora. Os dados seguem neste aparelho.'}</p>${DEMO ? '' : '<button class="btn ghost" style="align-self:flex-start" data-a="logout">Sair</button>'}</section>
  <p class="mut xs">O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos.</p>`;
}

const VIEWS = { semana: vSemana, planos: vPlanos, fixas: vFixas, metas: vMetas, mes: vMes };
function render() {
  $('#scroll').innerHTML = (DEMO ? '<div class="note demo">Demonstração com dados fictícios. Nada é salvo.</div>' : '') + (VIEWS[S.view] || vSemana)();
  $('#nav').innerHTML = [['semana', 'Semana'], ['planos', 'Planos'], ['+', 'Lançar'], ['fixas', 'Fixas'], ['metas', 'Metas']].map(([v, l]) => (v === '+' ? `<button class="fab" data-a="add" aria-label="Lançar gasto"><span>${IC.plus}</span></button>` : `<button data-a="go" data-v="${v}" class="${S.view === v ? 'on' : ''}" ${S.view === v ? 'aria-current="page"' : ''}>${IC[v]}${l}</button>`)).join('');
}
function go(v) { S.view = VIEWS[v] ? v : 'semana'; try { history.replaceState(null, '', `${location.search}#${S.view}`); } catch (e) { location.hash = S.view; } render(); $('#scroll').scrollTop = 0; }
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 3200); }

/* ---------- folhas ---------- */
let SH = null;
function openSheet(html, full) { const s = $('#sheet'); s.innerHTML = `<div class="sh ${full ? 'full' : ''}" role="dialog" aria-modal="true">${html}</div>`; s.hidden = false; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; SH = null; render(); }
const shHead = (t) => `<div class="row between"><h2 class="j" style="font-size:22px;font-weight:600">${t}</h2><button class="ico" data-a="close" aria-label="Fechar">${IC.x}</button></div>`;
const gChips = (sel) => `<div class="chips wrapc" role="radiogroup" aria-label="Grupo">${groups().map((g) => `<button type="button" class="chip ${sel === g.id ? 'on' : ''}" data-a="pickg" data-id="${g.id}" role="radio" aria-checked="${sel === g.id}"><i class="dot" style="--c:var(${g.c})"></i>${esc(g.name)}</button>`).join('')}</div>`;
const delBtn = (a, label = 'Excluir') => `<button type="button" class="link" data-a="${a}" style="align-self:center;color:var(--bad)">${label}</button>`;

/* lançamento (gasto ou entrada extra) */
function openEntry(e = {}) { SH = { kind: 'entry', e: { id: null, d: today(), v: 0, g: groups()[0].id, n: '', t: 'out', ...e } }; drawEntry(); setTimeout(() => $('#e-v')?.focus(), 50); }
function drawEntry() {
  const e = SH.e;
  openSheet(`${shHead(e.id ? 'Editar lançamento' : e.pid ? 'Quanto saiu?' : 'Lançar')}<form class="sh-b" data-f="entry">
    <div class="sw"><button type="button" class="${e.t !== 'in' ? 'on' : ''}" data-a="etype" data-t="out">Gasto</button><button type="button" class="${e.t === 'in' ? 'on' : ''}" data-a="etype" data-t="in">Entrada extra</button></div>
    <label class="f">Valor<input class="inp amt" id="e-v" inputmode="decimal" placeholder="0,00" value="${inVal(e.v)}" autocomplete="off" required></label>
    ${e.t === 'in' ? '<p class="mut sm">Dinheiro fora da renda do mês (um reembolso, uma venda). Soma ao valor da semana.</p>' : gChips(e.g)}
    <div class="grid2"><label class="f">Data<input class="inp" id="e-d" type="date" value="${e.d}" required></label><label class="f">Anotação<input class="inp" id="e-n" value="${esc(e.n)}" maxlength="80" placeholder="opcional"></label></div>
    <button class="btn" type="submit">Salvar</button>${e.id ? delBtn('delentry') : ''}</form>`);
}
function readEntry() { const e = SH.e; e.v = money($('#e-v').value); e.d = $('#e-d').value || today(); e.n = $('#e-n').value.trim(); }
function commitEntry() {
  readEntry(); const e = SH.e; if (!(e.v > 0)) { toast('Informe o valor.'); return; }
  const row = { id: e.id || uid(), d: e.d, v: e.v, g: e.t === 'in' ? '' : e.g, n: e.n, t: e.t === 'in' ? 'in' : 'out' };
  if (e.plan) row.plan = e.plan; if (e.x) row.x = 1;
  if (e.id && e.ym && e.ym !== mkey(e.d)) { month(e.ym).entries = month(e.ym).entries.filter((x) => x.id !== e.id); saveMonth(e.ym); }
  const m = month(mkey(row.d)), i = m.entries.findIndex((x) => x.id === row.id);
  if (i >= 0) m.entries[i] = row; else m.entries.push(row);
  saveMonth(mkey(row.d));
  if (e.pid) { const p = S.plan.items.find((x) => x.id === e.pid); if (p) { p.entry = row.id; save('plan'); } }
  S.week = row.d; closeSheet(); toast(row.t === 'in' ? 'Entrada registrada.' : 'Gasto registrado.');
}

/* planejado: atividade com custo (cria a tarefa no Aranda), custo numa tarefa existente, ou ida ao mercado */
function openPlan(p = {}) { SH = { kind: 'plan', p: { id: null, src: 'aranda', name: '', d: today(), v: 0, g: 'lazer', toAranda: true, ...p } }; if (!groups().some((g) => g.id === SH.p.g)) SH.p.g = groups()[0].id; drawPlan(); }
function drawPlan() {
  const p = SH.p, isNew = !p.id && !p.ref;
  openSheet(`${shHead(p.id ? 'Editar planejado' : p.ref ? 'Custo da tarefa' : 'Nova atividade com custo')}<form class="sh-b" data-f="plan">
    <label class="f">O que é<input class="inp" id="p-n" value="${esc(p.name)}" maxlength="200" placeholder="ex.: cinema com a turma" ${p.src !== 'livre' && !isNew ? 'readonly' : ''} required></label>
    <div class="grid2"><label class="f">Custo planejado<input class="inp" id="p-v" inputmode="decimal" placeholder="0,00" value="${inVal(p.v)}" autocomplete="off"></label><label class="f">Quando<input class="inp" id="p-d" type="date" value="${p.d}" ${p.src !== 'livre' && !isNew ? 'readonly' : ''} required></label></div>
    ${gChips(p.g)}
    ${isNew ? `<button type="button" class="ck ${p.toAranda ? 'done' : ''}" data-a="toaranda" role="checkbox" aria-checked="${p.toAranda}"><i>${p.toAranda ? '✓' : ''}</i><span class="nm" style="text-decoration:none;color:var(--ink)">Criar também como tarefa na Rotina do Aranda</span></button>` : p.src === 'aranda' ? '<p class="mut sm">O nome e a data vêm da tarefa no Aranda: mude por lá e o Real acompanha.</p>' : p.src === 'manga' ? '<p class="mut sm">A data vem da lista de compras do Manga. O valor é uma estimativa que você pode ajustar.</p>' : ''}
    <button class="btn" type="submit">Salvar</button>${p.id ? delBtn('delplan', p.src === 'livre' ? 'Excluir' : 'Tirar o custo') : ''}</form>`);
}
async function commitPlan() {
  const p = SH.p; p.name = $('#p-n').value.trim(); p.v = money($('#p-v').value); p.d = $('#p-d').value || today();
  if (!p.name) return;
  if (p.id) { Object.assign(S.plan.items.find((x) => x.id === p.id), { v: p.v, g: p.g, ...(p.src === 'livre' ? { name: p.name, d: p.d } : {}) }); }
  else {
    const item = { id: uid(), src: 'livre', name: p.name, d: p.d, v: p.v, g: p.g };
    if (p.ref) Object.assign(item, { src: 'aranda', ref: p.ref });
    else if (p.toAranda) {
      try { const t = await createTodo(p.name, p.d); Object.assign(item, { src: 'aranda', ref: t.id }); } catch (e) { toast('Sem conexão com o Aranda agora: ficou só aqui no Real.'); }
    }
    S.plan.items.push(item);
  }
  save('plan'); S.week = p.d < today() ? today() : p.d; closeSheet();
}

/* fixas */
function openFixed(f = {}) { SH = { kind: 'fixed', f: { id: null, kind: 'conta', name: '', v: 0, day: 5, first: mkey(today()), n: 2, off: false, ...f } }; drawFixed(); }
function drawFixed() {
  const f = SH.f;
  openSheet(`${shHead(f.id ? 'Editar' : 'Nova fixa')}<form class="sh-b" data-f="fixed">
    <div class="chips">${[['conta', 'Conta'], ['assinatura', 'Assinatura'], ['parcela', 'Parcela ou dívida']].map(([k, l]) => `<button type="button" class="chip ${f.kind === k ? 'on' : ''}" data-a="fkind" data-k="${k}">${l}</button>`).join('')}</div>
    <label class="f">Nome<input class="inp" id="f-n" value="${esc(f.name)}" maxlength="60" required></label>
    <div class="grid2"><label class="f">${f.kind === 'parcela' ? 'Valor da parcela' : 'Valor por mês'}<input class="inp" id="f-v" inputmode="decimal" value="${inVal(f.v)}" placeholder="0,00" required></label><label class="f">Dia do vencimento<input class="inp" id="f-d" type="number" min="1" max="31" value="${f.day}"></label></div>
    ${f.kind === 'parcela' ? `<div class="grid2"><label class="f">Primeira parcela em<input class="inp" id="f-f" type="month" value="${f.first}" required></label><label class="f">Número de parcelas<input class="inp" id="f-q" type="number" min="1" max="420" value="${f.n}" required></label></div>` : `<label class="f">Vale a partir de<input class="inp" id="f-f" type="month" value="${f.first || ''}"></label>`}
    ${f.id && f.kind !== 'parcela' ? `<button type="button" class="ck ${f.off ? 'done' : ''}" data-a="foff" role="checkbox" aria-checked="${!!f.off}"><i>${f.off ? '✓' : ''}</i><span class="nm" style="text-decoration:none;color:var(--ink)">Pausada (não entra na conta do mês)</span></button>` : ''}
    <button class="btn" type="submit">Salvar</button>${f.id ? delBtn('delfixed') : ''}</form>`);
}
function readFixed() { const f = SH.f; f.name = $('#f-n').value.trim(); f.v = money($('#f-v').value); f.day = Math.min(31, Math.max(1, +$('#f-d').value || 1)); f.first = $('#f-f').value || ''; if ($('#f-q')) f.n = Math.max(1, +$('#f-q').value || 1); }
function commitFixed() {
  readFixed(); const f = SH.f; if (!f.name || !(f.v > 0)) { toast('Informe nome e valor.'); return; }
  if (f.kind === 'parcela' && !f.first) { toast('Informe o mês da primeira parcela.'); return; }
  const row = { id: f.id || uid(), kind: f.kind, name: f.name, v: f.v, day: f.day, first: f.first, off: !!f.off, paid: f.paid || {} }; if (f.kind === 'parcela') row.n = f.n;
  // Parcela criada por compra parcelada (installmentPurchase): mantém o que a conta precisa; mudou o valor, a primeira deixa de ser diferente.
  const was = S.fixed.items.find((x) => x.id === row.id); if (was && row.kind === 'parcela') { if (was.inWeek) row.inWeek = true; if (was.total != null && was.v === row.v && was.n === row.n) { row.total = was.total; if (was.v1 != null) row.v1 = was.v1; } }
  const i = S.fixed.items.findIndex((x) => x.id === row.id); if (i >= 0) S.fixed.items[i] = row; else S.fixed.items.push(row);
  save('fixed'); closeSheet();
}

/* metas */
function openGoal(g = {}) { SH = { kind: 'goal', g: { id: null, name: '', target: 0, saved: 0, due: '', pm: 0, off: false, ...g } }; const x = SH.g;
  openSheet(`${shHead(x.id ? 'Editar meta' : 'Nova meta')}<form class="sh-b" data-f="goal">
    <label class="f">Nome<input class="inp" id="g-n" value="${esc(x.name)}" maxlength="60" placeholder="ex.: reserva de emergência" required></label>
    <div class="grid2"><label class="f">Valor da meta<input class="inp" id="g-t" inputmode="decimal" value="${inVal(x.target)}" placeholder="0,00" required></label><label class="f">Já guardado<input class="inp" id="g-s" inputmode="decimal" value="${inVal(x.saved)}" placeholder="0,00"></label></div>
    <div class="grid2"><label class="f">Prazo<input class="inp" id="g-d" type="date" value="${x.due || ''}"></label><label class="f">Ou guardar por mês<input class="inp" id="g-p" inputmode="decimal" value="${inVal(x.pm)}" placeholder="0,00"></label></div>
    <p class="mut sm">Com prazo, o Real divide o que falta pelos meses até lá. Com valor por mês, usa esse valor.</p>
    <button class="btn" type="submit">Salvar</button>${x.id ? `<button type="button" class="link" data-a="goaloff" style="align-self:center">${x.off ? 'Retomar a meta' : 'Pausar a meta'}</button>${delBtn('delgoal')}` : ''}</form>`); }
function commitGoal() {
  const g = SH.g, row = { ...g, id: g.id || uid(), name: $('#g-n').value.trim(), target: money($('#g-t').value), saved: money($('#g-s').value), due: $('#g-d').value || '', pm: money($('#g-p').value) };
  if (!row.name || !(row.target > 0)) { toast('Informe nome e valor.'); return; }
  const i = S.goals.items.findIndex((x) => x.id === row.id); if (i >= 0) S.goals.items[i] = row; else S.goals.items.push(row);
  save('goals'); closeSheet();
}
function openDeposit(g) { SH = { kind: 'dep', id: g.id }; openSheet(`${shHead(`Guardar em ${esc(g.name)}`)}<form class="sh-b" data-f="dep"><label class="f">Valor<input class="inp amt" id="d-v" inputmode="decimal" placeholder="0,00" value="${inVal(goalMonthly(g, mkey(today())))}" required></label><p class="mut sm">Use um valor negativo para registrar uma retirada.</p><button class="btn" type="submit">Guardar</button></form>`); setTimeout(() => $('#d-v')?.select(), 50); }

/* renda e grupos */
function openIncome() { SH = { kind: 'income', list: clone(C().income || []) }; if (!SH.list.length) SH.list.push({ id: uid(), name: 'Salário', v: 0, day: 5 }); drawIncome(); }
function drawIncome() {
  openSheet(`${shHead('Renda do mês')}<form class="sh-b" data-f="income"><p class="mut sm">O valor líquido que entra todo mês. Entradas eventuais você lança na hora, como “entrada extra”.</p>
    ${SH.list.map((i, n) => `<div class="card" style="padding:12px"><label class="f">Nome<input class="inp" data-i="${n}" data-k="name" value="${esc(i.name)}" maxlength="40"></label><div class="grid2"><label class="f">Valor<input class="inp" data-i="${n}" data-k="v" inputmode="decimal" value="${inVal(i.v)}" placeholder="0,00"></label><label class="f">Dia em que cai<input class="inp" data-i="${n}" data-k="day" type="number" min="1" max="31" value="${i.day || ''}"></label></div>${SH.list.length > 1 ? `<button type="button" class="link" data-a="delincome" data-i="${n}" style="align-self:flex-start">Remover</button>` : ''}</div>`).join('')}
    <button type="button" class="btn ghost" data-a="addincome">Outra renda</button><button class="btn" type="submit">Salvar</button></form>`);
}
function readIncome() { document.querySelectorAll('#sheet [data-k]').forEach((el) => { const i = SH.list[+el.dataset.i], k = el.dataset.k; i[k] = k === 'v' ? money(el.value) : k === 'day' ? Math.min(31, Math.max(0, +el.value || 0)) : el.value.trim(); }); }
function openGroup(id) { const g = groups().find((x) => x.id === id) || { id: '', name: '', c: `--g${(groups().length % 8) + 1}` }; SH = { kind: 'group', g: { ...g } };
  openSheet(`${shHead(g.id ? 'Editar grupo' : 'Novo grupo')}<form class="sh-b" data-f="group"><label class="f">Nome<input class="inp" id="gr-n" value="${esc(g.name)}" maxlength="24" required></label><div class="chips wrapc" id="gr-c">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button type="button" class="chip ${g.c === `--g${n}` ? 'on' : ''}" data-a="gcolor" data-c="--g${n}" aria-label="Cor ${n}"><i class="dot" style="--c:var(--g${n});margin:0"></i></button>`).join('')}</div><button class="btn" type="submit">Salvar</button>${g.id && groups().length > 1 ? delBtn('delgroup') : ''}</form>`); }

/* extrato */
function openImport(rows, name) { SH = { kind: 'imp', rows, name }; drawImport(); }
function drawImport() {
  const rows = SH.rows, on = rows.filter((r) => r.on), dup = rows.filter((r) => r.dup).length;
  openSheet(`${shHead('Conferir extrato')}<p class="mut sm">${rows.length} linhas lidas${dup ? ` · ${dup} já ${dup > 1 ? 'lançadas' : 'lançada'}` : ''}. Marque o que entra e acerte o grupo; o Real lembra a escolha na próxima vez.</p>
    <div class="sh-b">${rows.map((r, i) => `<div class="imp ${r.on ? '' : 'off'}"><button class="ckb ${r.on ? 'on' : ''}" data-a="impck" data-i="${i}" role="checkbox" aria-checked="${r.on}" aria-label="Incluir">${r.on ? '✓' : ''}</button><span class="nm">${esc(r.desc || 'Sem descrição')}<small class="mut xs" style="display:block">${dm(r.d)}${r.dup ? ' · já lançado' : ''}${r.dir === 'in' ? ' · entrada' : ''}${r.fix ? (r.fix.paid ? ` · fixa ${esc(r.fix.name)} já paga` : ` · marca a fixa ${esc(r.fix.name)} como paga`) : ''}</small>${r.fix ? `<button type="button" class="link xs" data-a="impnofix" data-i="${i}">Não é essa conta: lançar como gasto</button>` : ''}</span><span class="val ${r.dir === 'in' ? 'in' : ''}">${r.dir === 'in' ? '+ ' : ''}${brl(r.v)}</span>${r.on && r.dir === 'out' && !r.fix ? `<select data-imp="${i}" aria-label="Grupo">${groups().map((g) => `<option value="${g.id}" ${g.id === r.g ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>
    <button class="btn" data-a="impgo" ${on.length ? '' : 'disabled'}>Confirmar ${on.length} ${on.length === 1 ? 'linha' : 'linhas'} · ${brl(on.filter((r) => r.dir === 'out' && !r.fix).reduce((a, r) => a + r.v, 0))} em gastos</button>`, true);
}
function commitImport() {
  // A regra está em importPlan (extrato.js): linha que paga uma fixa marca a fixa como paga e não vira lançamento.
  const c = S.cfg || (S.cfg = newCfg()); const r = importPlan(SH.rows, { groups: groups().map((g) => g.id), newId: uid });
  const yms = new Set(r.entries.map((e) => mkey(e.d)));
  r.entries.forEach((e) => month(mkey(e.d)).entries.push(e));
  Object.assign(c.rules, r.rules); if (Object.keys(r.alias).length) c.fixAlias = { ...(c.fixAlias || {}), ...r.alias };
  if (r.pay.length) S.fixed.items = payFixed(S.fixed.items, r.pay);
  save('cfg', ...(r.pay.length ? ['fixed'] : []), ...[...yms].map((y) => `m-${y}`)); closeSheet();
  const n = r.entries.length, k = r.pay.length;
  toast([n ? `${n} ${n === 1 ? 'lançamento importado' : 'lançamentos importados'}` : '', k ? `${k} ${k === 1 ? 'fixa marcada como paga' : 'fixas marcadas como pagas'}` : ''].filter(Boolean).join(' · ') || 'Nada a lançar.');
}

/* ---------- ações ---------- */
const planOf = (id) => S.plan.items.find((p) => p.id === id);
const ACT = {
  go: (d) => go(d.v), close: () => closeSheet(),
  wk: (d) => { S.week = +d.n ? addDays(S.week, +d.n) : today(); render(); },
  fm: (d) => { S.fmonth = addMonths(S.fmonth, +d.n); render(); },
  add: () => openEntry({ d: (() => { const w = weekInfo(ctx(), S.week, today()); return today() >= w.start && today() <= w.end ? today() : w.start; })() }),
  editentry: (d) => { const e = allEntries().find((x) => x.id === d.id); if (e) openEntry({ ...e, ym: mkey(e.d) }); },
  etype: (d) => { readEntry(); SH.e.t = d.t; drawEntry(); },
  pickg: (d) => { if (SH.kind === 'entry') { readEntry(); SH.e.g = d.id; drawEntry(); } else { SH.p.name = $('#p-n').value; SH.p.v = money($('#p-v').value); SH.p.d = $('#p-d').value; SH.p.g = d.id; drawPlan(); } },
  delentry: () => { const e = SH.e, ym = e.ym || mkey(e.d); month(ym).entries = month(ym).entries.filter((x) => x.id !== e.id); S.plan.items.forEach((p) => { if (p.entry === e.id) delete p.entry; }); save(`m-${ym}`, 'plan'); closeSheet(); },
  newplan: () => openPlan(),
  cost: (d) => { const t = (S.ext.todos || []).find((x) => String(x.id) === d.id); if (t) openPlan({ ref: t.id, name: t.text, d: t.date < today() ? today() : t.date }); },
  editplan: (d) => { const p = planOf(d.id); if (p) openPlan({ ...p }); },
  toaranda: () => { SH.p.name = $('#p-n').value; SH.p.v = money($('#p-v').value); SH.p.d = $('#p-d').value; SH.p.toAranda = !SH.p.toAranda; drawPlan(); },
  delplan: () => { const p = planOf(SH.p.id); if (p.src === 'manga') p.skip = true; else S.plan.items = S.plan.items.filter((x) => x.id !== p.id); save('plan'); closeSheet(); },
  pdone: async (d) => { const p = planOf(d.id); if (!p) return; if (p.src === 'aranda' && !p.done && !p.gone) await finishTodo(p.ref); openEntry({ v: p.v, g: p.g, n: p.name, d: p.d > today() ? today() : p.d, pid: p.id, plan: p.src }); },
  pskip: (d) => { const p = planOf(d.id); if (p) { p.skip = true; save('plan'); render(); } },
  newfixed: () => openFixed(), editfixed: (d) => openFixed(clone(S.fixed.items.find((f) => f.id === d.id))),
  fkind: (d) => { readFixed(); SH.f.kind = d.k; if (d.k === 'parcela' && !SH.f.first) SH.f.first = mkey(today()); drawFixed(); },
  foff: () => { readFixed(); SH.f.off = !SH.f.off; drawFixed(); },
  delfixed: () => { S.fixed.items = S.fixed.items.filter((f) => f.id !== SH.f.id); save('fixed'); closeSheet(); },
  pay: (d) => { const f = S.fixed.items.find((x) => x.id === d.id); f.paid ||= {}; if (f.paid[S.fmonth]) delete f.paid[S.fmonth]; else f.paid[S.fmonth] = today(); save('fixed'); render(); },
  allfixed: () => { openSheet(`${shHead('Todas as fixas')}<div class="sh-b res">${S.fixed.items.map((f) => `<button class="it" data-a="editfixed" data-id="${f.id}"><span class="nm">${esc(f.name)}<small>${f.kind === 'parcela' ? `${f.n} parcelas a partir de ${ymTxt(f.first)}` : f.off ? 'pausada' : f.first ? `a partir de ${ymTxt(f.first)}` : 'todo mês'}</small></span><span class="val">${brl(f.v)}</span></button>`).join('')}</div>`); },
  newgoal: () => openGoal(), editgoal: (d) => openGoal(clone(S.goals.items.find((g) => g.id === d.id))),
  goaloff: () => { const g = S.goals.items.find((x) => x.id === SH.g.id); g.off = !g.off; save('goals'); closeSheet(); },
  delgoal: () => { S.goals.items = S.goals.items.filter((g) => g.id !== SH.g.id); save('goals'); closeSheet(); },
  deposit: (d) => openDeposit(S.goals.items.find((g) => g.id === d.id)),
  income: () => openIncome(), addincome: () => { readIncome(); SH.list.push({ id: uid(), name: '', v: 0, day: 0 }); drawIncome(); }, delincome: (d) => { readIncome(); SH.list.splice(+d.i, 1); drawIncome(); },
  editgroup: (d) => openGroup(d.id), gcolor: (d, el) => { SH.g.c = d.c; document.querySelectorAll('#gr-c .chip').forEach((c) => c.classList.toggle('on', c === el)); },
  delgroup: () => { const c = S.cfg || (S.cfg = newCfg()); c.groups = c.groups.filter((g) => g.id !== SH.g.id); save('cfg'); closeSheet(); },
  ws: (d) => { (S.cfg || (S.cfg = newCfg())).ws = +d.i; save('cfg'); render(); },
  theme: (d) => { try { if (d.t === 'auto') { localStorage.removeItem('real.theme'); document.documentElement.removeAttribute('data-theme'); } else { localStorage.setItem('real.theme', d.t); document.documentElement.setAttribute('data-theme', d.t); } } catch (e) { /* sem armazenamento */ } render(); },
  impck: (d) => { const r = SH.rows[+d.i]; r.on = !r.on; drawImport(); }, impnofix: (d) => { const r = SH.rows[+d.i]; delete r.fix; r.on = true; drawImport(); }, impgo: () => commitImport(),
  logout: async () => { await supabase.auth.signOut(); try { localStorage.removeItem(LS); } catch (e) { /* nada */ } location.reload(); },
};
const FORMS = {
  entry: commitEntry, plan: commitPlan, fixed: commitFixed, goal: commitGoal,
  dep: () => { const g = S.goals.items.find((x) => x.id === SH.id), v = money($('#d-v').value); if (!v) return; g.saved = r2(Math.max(0, (g.saved || 0) + v)); (g.log ||= []).push({ d: today(), v }); g.log = g.log.slice(-60); save('goals'); closeSheet(); toast(v > 0 ? 'Guardado.' : 'Retirada registrada.'); },
  income: () => { readIncome(); const c = S.cfg || (S.cfg = newCfg()); c.income = SH.list.filter((i) => i.v > 0).map((i) => ({ ...i, name: i.name || 'Renda' })); save('cfg'); closeSheet(); },
  group: () => { const c = S.cfg || (S.cfg = newCfg()), name = $('#gr-n').value.trim(); if (!name) return; const g = c.groups.find((x) => x.id === SH.g.id); if (g) Object.assign(g, { name, c: SH.g.c }); else c.groups.push({ id: uid(), name, c: SH.g.c }); save('cfg'); closeSheet(); },
  market: () => { (S.cfg || (S.cfg = newCfg())).market = money($('#mk').value); S.plan.items.forEach((p) => { if (p.src === 'manga' && holds({ ...p, v: 1 }) && !p.v) p.v = S.cfg.market; }); save('cfg', 'plan'); render(); toast('Valor salvo.'); },
  login: doLogin,
};
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]'); if (!el) { if (ev.target.id === 'sheet') closeSheet(); return; }
  const fn = ACT[el.dataset.a]; if (fn) { ev.preventDefault(); fn(el.dataset, el); }
});
document.addEventListener('submit', (ev) => { const f = ev.target.closest('[data-f]'); if (!f) return; ev.preventDefault(); FORMS[f.dataset.f]?.(); });
document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.imp != null) { const r = SH.rows[+el.dataset.imp]; r.g = el.value; r.touched = true; return; }
  if (el.id !== 'stmt' || !el.files[0]) return;
  const file = el.files[0];
  try {
    const buf = await file.arrayBuffer(); let text = new TextDecoder('utf-8', { fatal: false }).decode(buf);
    if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf); // bancos costumam exportar em Latin-1
    const rows = parseStatement(text);
    if (!rows.length) { toast('Não encontrei lançamentos nesse arquivo. Use CSV ou OFX.'); return; }
    openImport(prepare(rows.sort((a, b) => (a.d < b.d ? 1 : -1)), allEntries(), C().rules, { fixed: S.fixed.items, alias: C().fixAlias }), file.name);
  } catch (e) { toast('Não foi possível ler o arquivo.'); }
  el.value = '';
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
// Ao voltar para o app: busca o que outro aparelho gravou e relê Aranda e Manga.
document.addEventListener('visibilitychange', () => { if (!document.hidden && col) pull(col).catch(() => false).then(() => { cacheLocal(); flush(); return loadExt(); }).then(() => { if (!SH) render(); }); });

/* ---------- demonstração (dados fictícios, ?demo) ---------- */
function buildDemo() {
  const t = today(), ym = mkey(t), ws = weekStart(t, 1), g = (id, d, v, n) => ({ id: uid(), d: addDays(ws, d), v, g: id, n, t: 'out' });
  S.cfg = { ...newCfg(), income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], market: 260 };
  S.fixed.items = [
    { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1700, day: 5, first: '', paid: { [ym]: t } }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: 12, first: '', paid: {} },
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
function showLogin(msg) {
  $('#nav').hidden = true;
  $('#scroll').innerHTML = `<form class="login" data-f="login"><div class="brand">${LOGO}Real</div><p class="mut">O dinheiro da semana, as contas fixas, as parcelas e as metas.</p>
  <label class="f">E-mail<input class="inp" id="lg-e" type="email" autocomplete="username" required></label><label class="f">Senha<input class="inp" id="lg-p" type="password" autocomplete="current-password" required></label>
  ${msg ? `<p class="sm" style="color:var(--bad)" role="alert">${esc(msg)}</p>` : ''}<button class="btn" type="submit">Entrar</button><p class="xs mut">É a mesma conta do Aranda e do Manga.</p></form>`;
}
async function doLogin() {
  const email = $('#lg-e').value.trim(), password = $('#lg-p').value; const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) showLogin(error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : error.status ? 'Não foi possível entrar. Tente de novo.' : 'Sem conexão com o servidor. Verifique a internet.');
}
let started = false;
function start(user) {
  if (started) return; started = true; $('#nav').hidden = false;
  if (DEMO) buildDemo(); else { loadLocal(); applyExt(!!S.ext.todos, !!S.ext.shop); }
  const h = location.hash.slice(1); S.view = VIEWS[h] ? h : 'semana'; render();
  if (!DEMO) initRemote(user).catch(() => {});
}
if (DEMO) start(null);
else if (!supabase) { $('#scroll').innerHTML = '<div class="login"><h1 class="h1">Configuração pendente</h1><p class="mut">Falta informar o projeto Supabase em web/.env. Veja o README.</p></div>'; }
else supabase.auth.onAuthStateChange((ev, s) => { if (s) start(s.user.id); else if (ev === 'SIGNED_OUT' || ev === 'INITIAL_SESSION') showLogin(); });
