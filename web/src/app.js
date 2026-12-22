// Real: o dinheiro da semana, as contas fixas, as parcelas e as metas.
// Irmão do Aranda (rotina) e do Manga (nutrição): mesma conta, e o que tem custo lá aparece reservado aqui.
import { supabase } from './supabase.js';
import {
  dkey, pkey, addDays, mkey, r2, addMonths, monthsBetween, money, DEFAULT_GROUPS, isDate, isYm, monthDocId, MAX_MONEY, fixedIn, installmentNo, installmentLeft,
  goalMonthly, goalMonthRest, goalSetSaved, monthPlan, weekInfo, closeWeek, reopenWeek, monthPace, reconcile, pending, paidHint, marketEstimate, marketInfo, marketField, applyMarket, weekStart, payFixed, stampDoc, mergeDoc, sameDoc,
  weekDues, dueDate, dueDay, installmentPurchase, installmentProblem, purchasePair, purchaseLocked, editPurchase, moneyField, parseIntIn, parseDay, parseTimes,
  weekView, weekFix, setWeekFix, alive, setFixed, removeFixed, setGoal, removeGoal, setIncome, dateRange, ymInRange, fileProblem, goalEta, goalDeposit, isDocId, waitingCopy, pendingElsewhere, TAB_COPY, tabCopy, tabCopies, leftByButton,
} from './logic.js';
import { semVirada } from './mascara.js';
import { parseStatement, prepare, importPlan, matchFixed, listRules, removeRule, clearRules, tidyRules, setRule, learnAll, personNames, classify } from './extrato.js';
import { conferirResposta, semSemanaAberta, receber, responder, desfazer, aprovar, pergunta, pedido, podeBuscar, filaNaSemana, filaNoMes, entrouDesde, placar, arrumar, marcarDoBanco, casarFila, placarPartes, camposDoBanco, grupoEnsinado, apagadoPeloDono, JA_NO_BANCO, BUSCA_MS } from './of.js';
import { livreComFila, aindaVaiCair, difPago, filaAoFechar, fraseAoFechar, semanaQueMuda, ordemFila, resumoAuto, cincoDatas, emDiaAte, problemas, chaveVence, lerErro, fraseErro, avisoBusca, avisoRecusados, toqueRepetido, FALTA_LIGAR, mesclaOf, apagarDoBanco, respostaDemo, demoD6, DEMO_ENSINADO, DEMO_REGRAS } from './of-tela.js';
import { filaDaSemana, inteiro, paraDepois, contadoAte } from './fila.js';
import { custo, fechaSoma, mudaSemanas } from './calmo-telas.js';
import { exportarTudo, restaurar, aplicarCopia, lancamentosCsv, conferirDoc, idTarefa } from './backup.js';
import { IRMAOS } from './irmaos.js';
import MARK from './assets/real-mark.svg?raw';
import MARK_S from './assets/real-mark-small.svg?raw';

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
// Todo texto que vai para a tela passa por aqui: os cinco caracteres de HTML viram entidade e as viradas de direção
// (U+202E e parentes, que fariam o texto aparecer de trás para a frente) saem. Vale para banco, arquivo, conta e cópia.
const esc = (s) => semVirada(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => dkey(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = (o) => JSON.parse(JSON.stringify(o));
// Dinheiro na tela. Negativo sai sempre no mesmo formato, "− R$ 12,00" (sinal tipográfico, espaço, R$), em todo o app.
const fmt = (n, o) => { const x = Number(n) || 0, t = Math.abs(x).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', ...o }); return x < 0 ? `− ${t}` : t; };
const brl = (n) => fmt(n);
const brl0 = (n) => fmt(n, { maximumFractionDigits: 0 });
// Fora de "Ver a conta da semana" e dos campos, dinheiro aparece em reais inteiros: sobra para baixo, falta para cima (inteiro, em fila.js).
const rs = (n) => brl0(inteiro(n));
const sai = (n) => brl0(custo(n)); // o que sai (conta, plano, valor por mês): para cima
const inVal = (n) => { const x = Number(n); return Number.isFinite(x) && x ? x.toFixed(2).replace('.', ',') : ''; };
// Número vindo dos dados que entra em atributo ou texto: sempre passa por aqui (nunca o valor cru).
const int = (v) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : 0; };
const pct = (x) => { const n = Number(x); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; };
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WDS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WDF = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MONF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// Datas na tela: só saem daqui se a data existe (isDate, isYm). Data estranha vira texto vazio, nunca HTML.
const dm = (k) => (isDate(k) ? `${pkey(k).getDate()} ${MON[pkey(k).getMonth()]}` : '');
// Dia e mês, com o ano quando não é o atual ("21 dez 2025"): na conferência do extrato, linha de outro ano precisa aparecer como tal.
const dmy = (k) => (isDate(k) ? `${dm(k)}${k.slice(0, 4) === today().slice(0, 4) ? '' : ` ${k.slice(0, 4)}`}` : '');
const mesNome = (ym) => (isYm(ym) ? `${MONF[+ym.slice(5) - 1]}${ym.slice(0, 4) === today().slice(0, 4) ? '' : ` de ${ym.slice(0, 4)}`}` : ''); // "dezembro", "junho de 2027"
const ymTxt = (ym) => (isYm(ym) ? `${MON[+ym.slice(5) - 1]}/${ym.slice(2, 4)}` : '');
const rel = (k, names) => { if (!isDate(k)) return ''; const t = today(); return k === t ? 'hoje' : k === addDays(t, 1) ? 'amanhã' : k === addDays(t, -1) ? 'ontem' : `${names[pkey(k).getDay()]}, ${dm(k)}`; };
const relDate = (k) => rel(k, WDF); // "quarta, 23 dez": em frases
const relShort = (k) => rel(k, WD); // "qua, 23 dez": na segunda linha dos itens
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
// Linha de apoio feita de trechos ("Qua, 23 dez · Lazer"): cada trecho vai num <span> que não quebra no meio. O "·" não
// está no texto: é desenhado pelo CSS antes de cada trecho com a classe `sep` (do segundo em diante) e some quando o
// trecho começa uma linha. Assim a quebra é sempre entre dois trechos e nenhuma linha começa com "·" (DESIGN.md, seção 10).
const bits = (...xs) => xs.filter(Boolean).map((x, i) => `<span${i ? ' class="sep"' : ''}>${x}</span>`).join('');
// Em frase corrida o "·" fica no texto, preso à palavra de antes por um espaço que não quebra: a linha nunca começa com ele.
const DOT = '&nbsp;· ';
// Rótulo curto de valor (gráfico dos dias): inteiro com separador de milhar ("12.345"); de 100 mil para cima, que não cabe
// na coluna de um dia em 390 px, a forma abreviada do português ("120 mil", "20 mi").
const nfmt = (n) => { const x = int(Math.round(Number(n) || 0)); return Math.abs(x) < 100000 ? x.toLocaleString('pt-BR') : x.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }); };
// Campo de data: de 5 anos atrás a 5 anos à frente (prazo de meta: até 30). Fora disso é quase sempre erro de digitação.
const dMin = () => dateRange(today()).min, dMax = (far = 5) => dateRange(today(), far).max; // a regra é dateRange (logic.js), a mesma do extrato
const dAttr = (far) => `min="${dMin()}" max="${dMax(far)}"`;
const dateOk = (d, far) => isDate(d) && d >= dMin() && d <= dMax(far);
const dateMsg = (far) => `Informe uma data entre ${dMin().slice(0, 4)} e ${dMax(far).slice(0, 4)}.`;

/* ---------- estado ---------- */
const DEMO = new URLSearchParams(location.search).has('demo');
const DEMO_EMPTY = new URLSearchParams(location.search).get('demo') === 'vazio'; // ?demo=vazio: demonstração de primeiro uso, sem nada cadastrado
const DEMO_PAID = DEMO && new URLSearchParams(location.search).has('pago'); // ?demo&pago: o Manga simulado traz uma ida já comprada, com o valor pago
// ?demo&banco: o banco fictício já ligado. Sem valor: primeira busca, só observando. =ligado: automação ligada. =vencido: a
// autorização do banco venceu. =chave: a chave da Pluggy perto de vencer. =erro: a busca falha. =falta: servidor sem configurar.
// ?demo=d6: o exemplo da decisão D6 (livre com fila). Sem nada disso, a seção Bancos tem o botão "Ligar o banco de exemplo".
const QS = new URLSearchParams(location.search);
let DEMO_BANCO = !DEMO ? '' : QS.get('demo') === 'd6' ? 'd6' : QS.has('banco') ? (['ligado', 'vencido', 'chave', 'erro', 'falta'].includes(QS.get('banco')) ? QS.get('banco') : 'observar') : '';
const DEMO_SLOW = DEMO && new URLSearchParams(location.search).has('lento'); // ?demo&lento: o Aranda simulado demora a responder (para conferir os botões travados)
const LS = 'real:v1';
const newCfg = () => ({ income: [], ws: 1, groups: clone(DEFAULT_GROUPS), rules: {}, market: 0 });
const blank = () => ({ cfg: null, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] }, of: null, months: {}, view: 'semana', week: today(), fmonth: mkey(today()), ext: { todos: null, shop: null }, online: false });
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
// O gasto do banco que espera resposta sai do livre em toda conta de semana, inclusive no que passa para a seguinte (weekInfo).
const aConferir = (ini, fim) => (ofOn() ? filaNaSemana(S.of, ini, fim, S.plan.items, S.fixed.items).conferir : 0);
const ctx = () => ({ cfg: C(), fixed: S.fixed.items, goals: S.goals.items, plan: S.plan.items, entries: allEntries(), conferir: aConferir, conferirMes: (ym) => (ofOn() ? filaNoMes(S.of, ym, S.fixed.items) : 0) });
// Conta, renda ou meta apagada pode ficar na lista só para a conta das semanas passadas (marca `x`, ver alive em logic.js): quem LISTA usa
// estas três; quem SOMA usa a lista inteira. Gravar é sempre por setFixed, setIncome, setGoal, removeFixed e removeGoal (OF-R4-A1).
const contas = () => alive(S.fixed.items), metas = () => alive(S.goals.items), rendas = () => alive(C().income);
const ready = () => rendas().length > 0;

/* ---------- guardar: cópia no aparelho + conta (um documento por assunto em real_docs) ---------- */
// Dois aparelhos podem mexer no mesmo documento. Por isso nada é sobrescrito inteiro: cada gravação lê o que está na
// conta, mescla por item (mergeDoc, em logic.js) e só então grava; a exclusão viaja como marca. Ver logic.js.
let col = null; const dirty = new Set(); let flushing = false, ftimer = null;
const SNAP = {}; // cada documento como estava no último carimbo, para saber o que mudou desde então
const DOCS = ['cfg', 'fixed', 'goals', 'plan', 'of']; // `of`: o que veio do banco e ainda não é lançamento (fila, carimbos, anotações)
// A mescla de dois aparelhos. O documento `of` tem um ajuste: chave apagada de um mapa não volta (mesclaOf, em of-tela.js).
const merge = (id, a, b) => (id === 'of' ? mesclaOf(mergeDoc(a, b), a, b) : mergeDoc(a, b));
// `pend` são os documentos com alteração que ainda não chegou à conta: é o que decide se a cópia pode ser apagada sem perda.
const docId = isDocId;
function cacheLocal() { if (DEMO || !USER) return false; try { localStorage.setItem(LS, JSON.stringify({ uid: USER, pend: [...dirty], cfg: S.cfg, fixed: S.fixed, goals: S.goals, plan: S.plan, of: S.of, months: S.months, ext: S.ext })); } catch (e) { /* sem espaço: segue só na conta */ } return tabCache(); }
// A cópia inteira (real:v1) é uma só para todas as abas, e a última que grava vence. Por isso o que ESTA aba tem por enviar
// (lista e documentos) vai também numa chave só dela, real:pend:<aba>: outra aba que regrave a cópia inteira não apaga a
// pendência desta. A chave some quando a fila esvazia. As regras estão em tabCopy e tabCopies (logic.js).
const TAB = Math.random().toString(36).slice(2), PK = TAB_COPY + TAB;
let PEND_AT = 0; // desde quando a fila desta aba espera (a adoção herda a data mais antiga: não renova o prazo de 30 dias)
function tabCache() {
  if (DEMO || !USER) return false;
  try {
    if (!dirty.size) PEND_AT = 0; else if (!PEND_AT) PEND_AT = Date.now();
    const c = tabCopy(USER, dirty, body, PEND_AT);
    if (c) localStorage.setItem(PK, JSON.stringify(c)); else localStorage.removeItem(PK);
    return true;
  } catch (e) { return false; } // sem espaço: a fila desta aba segue só na memória
}
/** As filas que as abas deixaram no aparelho: [chave, valor lido] de cada real:pend:*; `mine` inclui a desta aba. */
function tabKeys(mine = false) {
  const out = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k || !k.startsWith(TAB_COPY) || (!mine && k === PK)) continue; let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { /* ilegível: vai para o descarte */ } out.push([k, v]); } } catch (e) { /* sem armazenamento */ }
  return out;
}
const dropKeys = (ks) => ks.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* sem armazenamento */ } });
/** Apaga do aparelho tudo o que é do Real e guarda dado: a cópia inteira e a fila de cada aba. Só chaves do Real. */
const wipeLocal = () => dropKeys([LS, 'real:of-visto', ...tabKeys(true).map(([k]) => k)]);
/**
 * Adota as filas que outras abas deixaram no aparelho (aba fechada sem enviar, ou aba que ficou para trás): mescla cada
 * documento com o que está na memória (mergeDoc, a mesma mescla de dois aparelhos), põe na fila desta aba, grava a chave
 * desta aba e só então apaga a da outra. Adotar a fila de uma aba que ainda está aberta não perde nada: as duas enviam
 * a mesma mescla, e a outra regrava a própria chave no próximo passo. Fila de outra conta, vencida ou torta é apagada
 * sem ser lida. Devolve se a memória mudou.
 */
function adoptTabs() {
  if (DEMO || !USER) return false;
  const { keep, drop } = tabCopies(tabKeys(), USER, Date.now()); let changed = false;
  for (const c of keep) {
    for (const id of c.pend) { const d = vet(id, c.docs[id], 'aparelho'); if (!d) continue; const cur = body(id), m = merge(id, cur ? clone(cur) : null, d); if (m && adopt(id, m)) changed = true; if (body(id)) dirty.add(id); }
    PEND_AT = Math.min(PEND_AT || c.at, c.at);
  }
  const safe = keep.length ? cacheLocal() : true; // primeiro a chave desta aba, depois apagar a da outra
  dropKeys(safe ? [...drop, ...keep.map((c) => c.key)] : drop); // sem conseguir gravar a própria fila, a da outra aba fica onde está
  if (keep.length && col) { clearTimeout(ftimer); ftimer = setTimeout(flush, 500); }
  return changed;
}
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
function warnRejected() {
  if (REJ.length <= rejSeen) return;
  const novos = REJ.slice(rejSeen), banco = novos.filter((x) => x.de === 'banco' && x.onde === 'itens'), n = novos.length - banco.length; rejSeen = REJ.length;
  const outros = n ? `${n} ${n === 1 ? 'registro estava' : 'registros estavam'} fora do formato e ${n === 1 ? 'foi ignorado' : 'foram ignorados'}. O restante segue normal.` : '';
  toast([avisoRecusados(banco, { dia: dm, brl }), outros].filter(Boolean).join(' '));
}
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
    // Cópia de outra conta, ou sem dono (de antes de o id ser guardado): apaga e começa do zero. Nunca é adotada:
    // sem o id não dá para saber de quem é, e adotar gravaria os dados de uma pessoa na conta de outra.
    if (typeof o.uid !== 'string' || o.uid !== USER) { localStorage.removeItem(LS); return; }
    // Cópia que ficou esperando a conta (só os documentos por enviar) e passou do prazo de 30 dias: descartada sem ser lida.
    if (o.wait && !waitingCopy(o, Date.now())) { localStorage.removeItem(LS); return; }
    for (const id of DOCS) put(id, vet(id, o[id], 'aparelho'));
    S.months = {}; for (const [k, m] of Object.entries(o.months && typeof o.months === 'object' ? o.months : {})) put(`m-${k}`, vet(`m-${k}`, m, 'aparelho'));
    S.ext = cleanExt(o.ext);
    // O que ficou por enviar na última vez (rede caída, sessão encerrada por fora) volta para a fila desta conta.
    (Array.isArray(o.pend) ? o.pend : []).forEach((id) => { if (docId(id) && body(id)) dirty.add(id); });
  } catch (e) { /* cópia ilegível: começa da conta */ }
  localIds().forEach(snap);
}
/**
 * Arruma o que a conferência do extrato lembrou (cfg.rules e cfg.fixAlias) sempre que os dados chegam: do aparelho,
 * da conta ou de uma cópia restaurada. A regra está em tidyRules (extrato.js). Só grava se algo mudou.
 */
function tidyCfg() {
  const c = S.cfg; if (DEMO || !c) return false;
  // Nome de pessoa que aparece num dos dois mapas (numa chave de pagamento) sai dos dois, também quando está sozinho.
  const nomes = [...personNames(c.rules), ...personNames(c.fixAlias)];
  const r = tidyRules(c.rules || {}, { today: today(), nomes }), a = tidyRules(c.fixAlias || {}, { today: today(), alias: true, nomes });
  const mr = !sameDoc(r, c.rules || {}), ma = !sameDoc(a, c.fixAlias || {});
  if (mr) c.rules = r; if (ma) c.fixAlias = a; if (mr || ma) save('cfg');
  return mr || ma;
}
/** O documento como está na memória. Mês sem lançamento e nunca gravado não conta (a tela cria meses vazios ao ler). */
function body(id) {
  if (id === 'cfg') return S.cfg; if (id === 'fixed') return S.fixed; if (id === 'goals') return S.goals; if (id === 'plan') return S.plan; if (id === 'of') return S.of;
  const m = S.months[id.slice(2)]; return m && ((m.entries || []).length || m.u || SNAP[id]) ? m : null;
}
function put(id, b) {
  if (id.startsWith('m-') && !isYm(id.slice(2))) return; // mês que não existe nunca vira documento
  if (id === 'cfg') { S.cfg = b ? { ...newCfg(), ...b } : null; if (S.cfg && !S.cfg.groups?.length) S.cfg.groups = clone(DEFAULT_GROUPS); } // sempre há pelo menos um grupo
  else if (id === 'fixed') S.fixed = b || { items: [] }; else if (id === 'goals') S.goals = b || { items: [] };
  else if (id === 'plan') S.plan = b || { items: [] }; else if (id === 'of') S.of = b || null; else if (id.startsWith('m-')) { if (b) S.months[id.slice(2)] = { entries: [], ...b }; else delete S.months[id.slice(2)]; }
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
        const there = r ? vet(id, r.data, 'conta') : null, merged = merge(id, clone(body(id)), there);
        if (!(there && sameDoc(merged, there))) { const ok = await c.write(id, merged, r ? r.updated_at : null, tries >= 3); if (ep !== EPOCH) return; if (!ok) continue; }
        // Enquanto a rede respondia, a pessoa pode ter mexido de novo: o que está na memória entra na conta seguinte.
        const fin = merge(id, clone(body(id)), merged);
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
  cacheLocal(); // a lista do que falta enviar (pend) acompanha a fila
  if (redraw && !SH) render();
  const st = $('#sync'); if (st) st.textContent = syncText();
}
// Toda consulta leva o id da conta (.eq('user_id', user)), além da regra de acesso por linha do banco: são duas travas.
// Na gravação nova (insert, upsert) o user_id vai na própria linha.
const remote = (user) => {
  const t = () => supabase.from('real_docs');
  return {
    all: async () => { const { data, error } = await t().select('id,data,updated_at').eq('user_id', user); if (error) throw error; return data; },
    read: async (id) => { const { data, error } = await t().select('data,updated_at').eq('user_id', user).eq('id', id).maybeSingle(); if (error) throw netErr(error); return data; },
    /** Grava `b` se a conta ainda está como foi lida (`seen` = updated_at lido; null = não existia). Devolve false se mudou. */
    write: async (id, b, seen, force) => {
      const row = { user_id: user, id, data: b, updated_at: new Date().toISOString() };
      if (force) { const { error } = await t().upsert(row); if (error) throw netErr(error); return true; }
      if (seen == null) { const { error } = await t().insert(row); if (error?.code === '23505') return false; if (error) throw netErr(error); return true; }
      const { data, error } = await t().update({ data: b, updated_at: row.updated_at }).eq('user_id', user).eq('id', id).eq('updated_at', seen).select('id');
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
    const l = body(id), r = there.get(id), m = merge(id, l ? clone(l) : null, r ?? null);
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
    if (ep === EPOCH && !ready()) { SEMCONTA = true; if (!SH) render(); }
    return;
  }
  if (ep !== EPOCH) return;
  S.online = true; SEMCONTA = false; col = c; tidyCfg(); cacheLocal(); flush(); if (!SH) render(); warnRejected();
  await loadExt(); if (ep === EPOCH && !SH) render();
  if (ep === EPOCH) ofAuto(); // o banco: busca sozinho ao abrir (no máximo uma vez a cada 30 minutos)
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
  ids.forEach((id) => put(id, next[id])); save(...ids); tidyCfg(); // save carimba: o que voltou vence exclusões antigas, o que saiu vira marca
  return { ok: true, n: ids.length, feito: r.feito };
}
/** CSV dos lançamentos entre duas datas (AAAA-MM-DD, inclusivas; vazias = tudo). */
function entriesCsv(de, ate) { return lancamentosCsv(allEntries(), { de, ate, grupos: groups() }); }

/* ---------- Aranda e Manga ---------- */
/**
 * Lê as tarefas do Aranda e a lista de compras do Manga e acerta o que está planejado aqui. Como em real_docs, toda
 * consulta aos dados dos vizinhos leva o id da conta (.eq('user_id', USER)), além da regra de acesso do banco.
 */
async function loadExt() {
  if (DEMO || !supabase || !USER) return;
  const since = addDays(today(), -45), ep = EPOCH;
  const [t, m] = await Promise.all([
    supabase.from('todos').select('id,date,text,done').eq('user_id', USER).gte('date', since).order('date'),
    supabase.from('manga_docs').select('data').eq('user_id', USER).eq('id', 'shop').maybeSingle(),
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
  const m = applyMarket(r.items, est, { today: today(), ws: C().ws }); // as idas previstas acompanham a estimativa de agora, mesmo sem conseguir ler o Manga
  if (r.changed || m.changed) { S.plan.items = m.items; save('plan'); } else cacheLocal();
}
/**
 * A estimativa da ida ao mercado pode ter mudado (lançou, editou ou apagou uma ida; definiu ou apagou o valor típico):
 * as idas previstas que ninguém ajustou à mão passam a valer a estimativa de agora. Devolve quantas mudaram; quem chama grava.
 */
function syncMarket() { const m = applyMarket(S.plan.items, marketEstimate(allEntries(), C().market || 0), { today: today(), ws: C().ws }); if (m.changed) S.plan.items = m.items; return m.n; }
/** Grava o valor típico definido pela pessoa (0 = apagado: volta a valer o histórico) e avisa o que de fato ficou valendo. */
function setMarket(v) {
  (S.cfg || (S.cfg = newCfg())).market = v; const n = syncMarket(), i = marketInfo(allEntries(), v);
  save('cfg', 'plan'); render();
  const idas = n ? ` ${n === 1 ? '1 ida ao mercado passou' : `${n} idas ao mercado passaram`} para ${i.v ? sai(i.v) : 'sem valor'}.` : '';
  toast(v > 0 ? `Valor salvo.${idas || ` Cada ida ao mercado prevista vale ${sai(i.v)}.`}` : i.src === 'historico' ? `Valor apagado. A estimativa volta a vir do seu histórico: ${sai(i.v)}.` : `Valor apagado. As idas ao mercado ficam sem estimativa.`);
}
/** Cria a tarefa no Aranda (na data escolhida) e devolve a linha criada. Precisa de internet. */
async function createTodo(text, date) {
  if (DEMO) { if (DEMO_SLOW) await new Promise((r) => setTimeout(r, 700)); const t = { id: uid(), text, date, done: false }; (S.ext.todos ||= []).push(t); return t; }
  const ep = EPOCH, { data, error } = await supabase.from('todos').insert({ text: text.slice(0, 200), date, done: false }).select('id,date,text,done').single();
  if (error) throw error; if (ep !== EPOCH) throw { code: 'stale' }; (S.ext.todos ||= []).push(data); return data;
}
async function finishTodo(id) {
  const t = (S.ext.todos || []).find((x) => String(x.id) === String(id)); if (t) t.done = true;
  if (!DEMO && USER) await supabase.from('todos').update({ done: true }).eq('user_id', USER).eq('id', id).then(() => {}, () => {});
}

/* ---------- ícones e marca ---------- */
const sv = (d, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  semana: sv('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14.5h9"/>', 1.6),
  planos: sv('<path d="M4 7l2 2 3-3.5M4 15.5l2 2 3-3.5M13 7.5h7M13 16h7"/>', 1.6),
  fixas: sv('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', 1.6),
  metas: sv('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>', 1.6),
  mes: sv('<path d="M4 7h8.5M16.5 7H20M4 17h3.5M11.5 17H20"/><circle cx="14.5" cy="7" r="2"/><circle cx="9.5" cy="17" r="2"/>', 1.6),
  out: sv('<path d="M9.5 6H18v8.5M18 6L6.5 17.5"/>', 1.6),
  banco: sv('<path d="M4 9.5l8-5 8 5M5.5 10.5v6.5M10 10.5v6.5M14 10.5v6.5M18.5 10.5v6.5M4 19.5h16"/>', 1.6),
  mais: sv('<path d="M12 5v14M5 12h14"/>'), down: sv('<path d="M6 9l6 6 6-6"/>'), cal: sv('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>'),
  x: sv('<path d="M6 6l12 12M18 6L6 18"/>'), prev: sv('<path d="M14.5 6l-6 6 6 6"/>'), next: sv('<path d="M9.5 6l6 6-6 6"/>'),
  dots: sv('<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>'),
};
/** O símbolo: abaixo de 48 px, a versão sem borda e de traço mais grosso. É decorativo, ao lado do nome. */
// No tema escuro o hexágono verde some no fundo: abaixo de 48 px vão os dois desenhos e o CSS mostra o pequeno no claro
// (.lt) e o de borda creme no escuro (.dk). Assim vale para o tema escolhido à mão e para o automático.
const markSvg = (src, px, cls = '') => src.replace('<svg ', `<svg class="mark ${cls}" width="${int(px)}" height="${int(px)}" aria-hidden="true" `);
const mark = (px) => (px >= 48 ? markSvg(MARK, px) : markSvg(MARK_S, px, 'lt') + markSvg(MARK, px, 'dk'));
/**
 * Atalhos para os apps irmãos (mesmo endereço, cada um numa pasta). O caminho vem de irmaos.js, que lê a configuração de
 * build (VITE_ARANDA e VITE_MANGA, em web/.env); sem caminho definido o atalho não existe. Na demonstração aparecem os
 * dois, mas como botão que não sai do Real.
 */
const sibs = () => (DEMO ? IRMAOS.map((a) => ({ ...a, href: '' })) : IRMAOS.filter((a) => a.href));
const sibLink = (a, cls) => (a.href ? `<a class="${cls}" href="${esc(a.href)}" data-app="${esc(a.id)}">${IC.out}Abrir o ${esc(a.nome)}</a>` : `<button class="${cls}" data-a="sibdemo" data-app="${esc(a.id)}">${IC.out}Abrir o ${esc(a.nome)}</button>`);
const DEST = [['semana', 'Semana'], ['planos', 'Planos'], ['fixas', 'Contas'], ['metas', 'Metas']];
const srcTag = (p) => (p.src === 'aranda' ? '<span class="tag ar">Aranda</span>' : p.src === 'manga' ? '<span class="tag mg">Manga</span>' : '');
const mesBtn = () => `<button class="ico only-m" data-a="go" data-v="mes" aria-label="Mês e ajustes" ${S.view === 'mes' ? 'aria-current="page"' : ''}>${IC.mes}</button>`; // na tela Mês o botão fica marcado: é ele o destino atual
// eyebrowHtml e titleHtml: só para texto montado pelo próprio app (nunca dado da pessoa), quando um pedaço muda com a largura.
const head = ({ eyebrow = '', title = '', eyebrowHtml = '', titleHtml = '', actions = '', sym = false, cls = '' }) => `<header class="page-head ${cls}"><div class="ph-t">${sym ? `<span class="only-m">${mark(28)}</span>` : ''}<div>${eyebrow || eyebrowHtml ? `<p class="eyebrow">${eyebrowHtml || esc(eyebrow)}</p>` : ''}<h1>${titleHtml || esc(title)}</h1></div></div><div class="ph-a">${actions}${mesBtn()}</div></header>`;
const num2 = (n) => Math.abs(Number(n || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// "21 a 27 dez"; quando a semana não termina no ano atual, o ano entra: "28 dez a 3 jan 2027".
const range = (a, b) => `${mkey(a) === mkey(b) ? `${pkey(a).getDate()} a ${dm(b)}` : `${dm(a)} a ${dm(b)}`}${b.slice(0, 4) === today().slice(0, 4) ? '' : ` ${b.slice(0, 4)}`}`;
const monthName = (ym) => (isYm(ym) ? `${cap(MONF[+ym.slice(5) - 1])} de ${ym.slice(0, 4)}` : '');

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
// Regra de segurança da tela: todo valor que vem dos dados passa por esc() (texto e atributo), int()/pct() (número) ou
// por um formatador que só devolve texto próprio (brl, dm, ymTxt, relDate, gc). Nada vai cru para o HTML.
const BUSY = new Set(); // ações esperando a rede (ex.: criar tarefa no Aranda): o botão fica travado até a resposta
const busyAttr = (k) => (BUSY.has(k) ? 'disabled aria-busy="true"' : '');
/** O que foi feito com a sobra (ou com o que passou) de uma semana fechada, em uma frase. */
function closedTxt(w) {
  const c = w.closed, v = c.to === 'goal' ? Number(c.v) || 0 : w.sobra;
  if (c.to === 'goal') return `${rs(v)} guardados em ${esc(S.goals.items.find((g) => g.id === c.goal)?.name || 'uma meta')}.`;
  if (c.to === 'next' && v > 0) return `${rs(v)} levados para a semana seguinte.`;
  if (c.to === 'next' && v < 0) return `${brl0(-inteiro(v))} tirados da semana seguinte.`;
  return v > 0 ? 'O que sobrou ficou no mês.' : 'As semanas não mudaram.';
}

/* ---------- Semana (visual calmo: DESIGN.md, seção 15) ---------- */
// O que está aberto na tela ("Ver a conta", "e mais N", a conta tocada, "Já pagas"…): fecha ao sair para outra área do app. AJ: a escolha em "Como ajeitar".
let ABERTO = {}, AJ = null;
const chev = (open = false) => `<span class="chev ${open ? 'open' : ''}" aria-hidden="true">${IC.next}</span>`;
const doDia = (k) => { const n = pkey(k).getDay(); return `${n === 0 || n === 6 ? 'no' : 'na'} ${WDF[n]}`; }; // "na quinta", "no domingo"
const diaLongo = (k) => `${cap(WDF[pkey(k).getDay()])}, ${pkey(k).getDate()} de ${MONF[pkey(k).getMonth()]}`;
const ddmm = (k) => `${k.slice(8)}/${k.slice(5, 7)}`;
/** O que o banco trouxe e espera resposta, na semana de `k` (decisão D6: `conferir` já sai do livre; `fora` e `aprovar`, não). */
const doBancoEm = (k) => { const w = weekInfo(ctx(), k, today()); return livreComFila(w, ofOn() ? filaNaSemana(S.of, w.start, w.end, S.plan.items, S.fixed.items) : null); };
const vistaDe = (k) => weekView(ctx(), k, today());
const ajeite = (k) => weekFix(ctx(), k, today());
function salvaAjeite(k, to) { const r = setWeekFix(ctx(), k, to, today()); if (!r) return false; (S.cfg || (S.cfg = newCfg())).over = r.over; save('cfg'); return true; }
/** Quantos lançamentos do banco faltam: na automação ligada, as perguntas; em "só observando", tudo o que chegou. */
const faltamBanco = () => (!ofOn() ? 0 : S.of.obs ? (S.of.fila || []).length : ordemFila(S.of).reduce((a, o) => a + o.ids.length, 0));
/** "começa com R$ 517": quando o que passou é maior que a semana seguinte inteira, ela começa abaixo de zero, e a frase diz. */
const comeca = (v) => (inteiro(v) < 0 ? `já começa <b>${brl0(-inteiro(v))}</b> abaixo de zero` : `começa com <b>${rs(v)}</b>`);

/** O cartão de cima: a resposta da tela. Número e estado vêm de weekView; aqui só há texto. */
function resposta(v) {
  const t = today(), cur = v.when === 'cur', per = `na semana de ${esc(range(v.start, v.end))}`, dia = WDF[v.endDow], X = `<b>${brl0(v.big)}</b>`;
  const ate = cur && ofOn() && !S.of.obs ? contadoAte(emDiaAte(OF.con), t) : null;
  const banco = ate ? `<p class="foot" id="of-ate">O banco está contado até ${WDF[pkey(ate).getDay()]}, ${ddmm(ate)}.${ate === addDays(t, -1) ? ' O de hoje chega amanhã.' : ''}</p>` : '';
  const card = (o) => `<section class="answer ${o.sand ? 'sand' : ''}" id="resposta" data-state="${v.state}" aria-labelledby="rq"><p class="q" id="rq">${o.q}</p><p class="big ${o.c || 'words'}">${o.big}</p>${o.sub ? `<p class="sub">${o.sub}</p>` : ''}${o.hint ? `<p class="hint">${o.hint}</p>` : ''}${o.acts ? `<div class="acts">${o.acts}</div>` : ''}${o.foot ? `<p class="foot">${o.foot}</p>` : ''}${banco}</section>`;
  if (v.state === 'sobra') {
    const s = v.big.toLocaleString('pt-BR'), n = String(v.big).length, um = v.big === 1;
    return card({ q: v.when === 'past' ? (um ? 'Sobrou' : 'Sobraram') : um ? 'Sobra' : 'Sobram', c: n >= 6 ? 'num d6' : n >= 4 ? 'num d4' : 'num', big: `<small>R$</small>${s}`, sub: !cur ? per : v.lastDay ? 'até o fim de hoje' : `até ${dia}`, hint: v.tip ? `Dá uns ${brl0(v.tip)} por dia.` : v.when === 'future' ? 'Ela ainda não começou.' : '' });
  }
  const q = cur ? cap(`até ${dia}`) : `Semana de ${esc(range(v.start, v.end))}`;
  if (v.state === 'pouco') return card({ q, big: v.when === 'past' ? `Sobrou menos de ${brl0(1)}.` : `Sobra menos de ${brl0(1)}.`, sub: cur ? 'A semana está no fim do dinheiro, e está tudo certo: nada passou.' : 'Nada passou.' });
  if (v.state === 'zero') return card({ q, big: cur ? `Não sobra nada até ${dia}.` : v.when === 'past' ? 'Não sobrou nada.' : 'Não sobra nada.', sub: `${v.when === 'future' ? 'O dinheiro da semana já está todo separado.' : 'Você usou exatamente o dinheiro da semana.'} Nada passou.` });
  const falta0 = v.detail.allow < 0; // as contas do mês já passam da renda: a semana começou sem dinheiro, ninguém "usou"
  if (!cur) return card({ sand: 1, q, big: v.when === 'past' && falta0 ? 'A semana já começou sem dinheiro.' : v.when === 'past' ? 'O dinheiro da semana foi todo usado.' : 'Esta semana já começa sem dinheiro.', sub: `Passou ${X}.` });
  // Passou do dinheiro: areia, sem vermelho. Diz de onde o valor sai e deixa escolher (D2).
  const f = ajeite(v.start), fecha = WDF[(v.endDow + 1) % 7], trocar = `<button class="btn" data-a="ajeita" data-k="${esc(v.start)}">Trocar</button>`, o = { sand: 1, q: 'Esta semana', big: falta0 ? 'Esta semana já começou sem dinheiro.' : 'O dinheiro da semana já foi usado.' };
  if (!v.fix.chosen) return card({ ...o, sub: `${falta0 ? `${passam(monthPlan(ctx(), mkey(t)))} do que entra no mês. Nesta semana faltam ${X}.` : `Passou ${X}. Acontece.`} Esse valor sai de algum lugar, e é você quem escolhe de onde.`, acts: `<button class="btn primary" data-a="ajeita" data-k="${esc(v.start)}">Ver como ajeitar</button><button class="btn ghost" data-a="deixa" data-k="${esc(v.start)}">Deixar assim</button>`, foot: `Se deixar assim, o mês fecha ${brl0(v.big)} abaixo do planejado.` });
  if (v.fix.to === 'next') return card({ ...o, sub: `Passou ${X}. Você escolheu tirar da semana que vem: ela ${comeca(f.options[0].week.after)}.`, acts: trocar, foot: `A semana que vem já conta com isso. Dá para trocar até ${fecha}, quando esta fechar.` });
  return card({ ...o, sub: `Passou ${X}. Você deixou assim: as semanas não mudam e o mês fecha ${brl0(v.big)} abaixo do planejado.`, acts: trocar, foot: `Dá para trocar até ${fecha}, quando a semana fechar.` });
}

const pedidoCard = (t, d, acts, id = '') => `<section class="card pede" ${id ? `id="${id}"` : ''}><h2 class="t">${t}</h2>${d ? `<p class="d">${d}</p>` : ''}${acts ? `<div class="acts">${acts}</div>` : ''}</section>`;
const nomeSemana = (v) => (v.start === addDays(weekStart(today(), C().ws), -7) ? 'A semana passada' : `A semana de ${esc(range(v.start, v.end))}`);
/** "A semana passada sobrou R$ 87": título do pedido de fechar, na Semana e em "e mais N". */
const fechaTit = (v) => `${nomeSemana(v)} ${v.state === 'sobra' ? `sobrou ${brl0(v.big)}` : v.state === 'pouco' ? `sobrou menos de ${brl0(1)}` : v.state === 'zero' ? 'fechou sem sobra' : `passou ${brl0(v.big)}`}`;
/** Fechar a semana (15.4). O valor é o mesmo do cartão de cima e o que closeWeek move: o gasto do banco sem resposta já saiu dele (15.6). */
function fechaCard(k) {
  const t = today(), v = vistaDe(k), prox = addDays(v.start, 7) === weekStart(t, C().ws), naTela = prox && weekStart(S.week, C().ws) === weekStart(t, C().ws), dest = naTela ? 'esta semana' : prox ? 'a semana atual' : 'a semana seguinte', K = `data-k="${esc(v.start)}"`;
  const fq = ofOn() ? filaAoFechar(S.of, v.start, v.end) : null, passou = v.state === 'passou', sem = passou || v.state === 'zero';
  const b = (a, txt, cls) => `<button class="btn sm ${cls}" data-a="${a}" ${K}>${txt}</button>`;
  if (fq?.n) return pedidoCard(fechaTit(v), `${plural(fq.n, fq.nEntra ? 'lançamento' : 'gasto', fq.nEntra ? 'lançamentos' : 'gastos')} do banco dessa semana ainda ${fq.n === 1 ? 'espera' : 'esperam'} você. O valor pode mudar quando você responder.`, `<button class="btn sm primary" data-a="${S.of.obs ? 'ofensina' : 'offila'}">${fq.n === 1 ? 'Ver' : `Ver os ${int(fq.n)}`}</button>${b(sem ? 'fechawk' : 'closewk', 'Fechar assim mesmo', 'ghost')}`, 'wk-close');
  if (passou) return pedidoCard(fechaTit(v), !v.fix.chosen ? `Você não escolheu de onde sai, então fica “Deixar assim”: ${dest} não muda.` : v.fix.to === 'next' ? (naTela ? 'Você escolheu tirar desta semana. O número de cima já conta com isso.' : `Você escolheu tirar d${dest}. Ela já conta com isso.`) : `Você deixou assim: ${dest} não muda.`, b('fechawk', 'Fechar a semana', 'primary') + b('ajeita', 'Trocar', 'ghost'), 'wk-close');
  if (sem) return pedidoCard(fechaTit(v), 'Você usou exatamente o dinheiro dela. Nada passou.', b('fechawk', 'Fechar a semana', 'primary'), 'wk-close');
  const ate = prox && ofOn() && !S.of.obs ? contadoAte(emDiaAte(OF.con), t) : null, trouxe = ate && ate >= v.end ? `O banco já trouxe ${[0, 6].includes(v.endDow) ? 'o' : 'a'} ${WDF[v.endDow]}. ` : '';
  return pedidoCard(fechaTit(v), `${trouxe}Quer levar para ${dest}?`, b('levawk', 'Levar', 'primary') + b('closewk', 'Fazer outra coisa', 'ghost'), 'wk-close');
}
/** Plano que já devia ter acontecido (15.5). A data de tarefa do Aranda e de ida do Manga muda lá, não aqui (INTEGRACAO.md). */
const planoTit = (p) => (p.done || p.gone ? `${esc(p.name)}: quanto custou?` : `${esc(p.name)} era ${p.d === addDays(today(), -1) ? 'ontem' : `${doDia(p.d).slice(3)}, ${dm(p.d)}`}. Aconteceu?`);
/** Para onde volta o dinheiro do plano que não aconteceu: ele era da semana do plano. Só chega à de hoje se é ela, ou se a sobra foi levada adiante. */
function voltaPara(p) {
  const t = today(), ini = weekStart(p.d, C().ws), x = ctx(); if (ini === weekStart(t, C().ws)) return 'a semana';
  const ganho = r2(weekInfo({ ...x, plan: x.plan.filter((y) => y.id !== p.id) }, t, t).sobra - weekInfo(x, t, t).sobra);
  return ganho >= r2(p.v) ? 'esta semana' : `a semana de ${esc(range(ini, addDays(ini, 6)))}${ganho > 0 ? '' : '. Esta não muda'}`;
}
function planoPede(p) {
  const feito = p.done || p.gone, onde = p.src === 'manga' ? 'Manga' : 'Aranda', vol = custo(p.v), id = `data-id="${esc(p.id)}"`;
  const d = [feito ? (p.gone && !p.done ? `Não está mais no ${onde}.` : p.src === 'livre' ? '' : `Está marcado como feito no ${onde}.`) : '', paidHint(p) ? 'O valor que está no Manga já vem preenchido.' : '', vol > 0 ? `Se não ${feito ? 'gastou' : 'aconteceu'}, ${vol === 1 ? `${sai(p.v)} volta` : `os ${sai(p.v)} voltam`} para ${voltaPara(p)}.` : '', !feito && p.src !== 'livre' ? `O dia muda no ${onde}.` : ''].filter(Boolean).join(' ');
  return { d, acts: `<button class="btn sm primary" data-a="pdone" ${id}>${feito ? 'Dizer quanto' : 'Sim, gastei'}</button><button class="btn sm" data-a="pskip" ${id}>${feito ? 'Não gastei' : 'Não aconteceu'}</button>${!feito && p.src === 'livre' ? `<button class="btn sm ghost" data-a="pday" ${id}>Mudar o dia</button>` : ''}` };
}
const planoCard = (p) => { const x = planoPede(p); return pedidoCard(planoTit(p), x.d, x.acts, `pl-${esc(p.id)}`); };
function bancoTxt(n) { const x = S.of.obs ? 0 : entrouDesde(ofEstado(), OF.visto).length; return `${x ? `${x === 1 ? '1 entrou sozinho' : `${int(x)} entraram sozinhos`} · ` : ''}<b>${S.of.obs ? `${plural(n, 'chegou', 'chegaram')} e ${n === 1 ? 'espera' : 'esperam'} você` : n === 1 ? '1 falta você' : `${int(n)} faltam você`}</b>`; }
const PEDE = {
  fechar: { card: (x) => fechaCard(x.v.start), linha: (x) => [`data-a="verwk" data-k="${esc(x.v.start)}"`, fechaTit(x.v)] },
  plano: { card: (x) => planoCard(x.p), linha: (x) => ['data-a="go" data-v="planos"', planoTit(x.p)] },
  banco: { card: (x) => `<button class="card pede tap" id="pd-banco" data-a="go" data-v="banco"><span><span class="t">Do banco</span><span class="d">${bancoTxt(x.n)}</span></span>${chev()}</button>`, linha: (x) => ['data-a="go" data-v="banco"', `Do banco: ${S.of.obs ? plural(x.n, 'espera você', 'esperam você') : plural(x.n, 'falta você', 'faltam você')}`] },
};

/** "Ver a conta da semana": os centavos moram aqui. Todos os valores vêm de weekView().detail. */
function contaDaSemana(v, w, L) {
  const t = today(), D = v.detail, dias = D.byDay.filter(({ d, v: x }) => x > 0 || (v.when === 'past') || (v.when === 'cur' && d <= t)), nE = ctx().entries.filter((e) => e.d >= w.start && e.d <= w.end).length;
  const l = (nome, x, id, tot) => `<div ${tot ? 'class="tot"' : ''}><dt>${nome}</dt><dd class="num" id="${id}">${brl(x)}</dd></div>`;
  const lin = (a, nome, s = '') => `<li><button ${a}><span class="nm">${nome}${s ? `<span class="s">${s}</span>` : ''}</span>${chev()}</button></li>`;
  const notas = [L.aprovar > 0 ? `${brl(L.aprovar)} do banco esperando você aprovar, fora da conta.` : '', L.fora > 0 ? `${brl(L.fora)} do banco esperando sua resposta, fora da conta.` : ''].filter(Boolean);
  return `<div class="card conta" id="conta"><dl class="sum">${l('Dinheiro da semana', D.allow, 'ct-semana')}${D.carry ? l(D.carry < 0 ? 'Passou da semana passada' : 'Veio da semana passada', D.carry, 'ct-veio') : ''}${D.extra ? l('Entrada extra', D.extra, 'ct-extra') : ''}${l('Você já gastou', D.spent, 'ct-gasto')}${D.conferir ? l('Do banco, faltando você', D.conferir, 'ct-banco') : ''}${D.reserved ? l(`Separado para ${plural(w.held.length, 'plano', 'planos')}`, D.reserved, 'ct-planos') : ''}${v.state === 'passou' ? l('Passou', v.over, 'ct-passou', 1) : l(v.when === 'past' ? 'Sobraram' : 'Sobram', D.free, 'ct-livre', 1)}</dl>
    ${notas.length ? `<p class="small muted" id="of-livre">${notas.join(' ')}</p>` : ''}
    ${w.moved ? `<p class="small muted" id="wk-moved">${w.moved.fixas.length === 1 ? `${esc(w.moved.fixas[0].name)} veio ${acimaAbaixo(w.moved.fixas[0].dif)} do normal.` : `${int(w.moved.fixas.length)} contas vieram com valor diferente do normal.`} O dinheiro da semana foi de ${brl(w.moved.de)} para ${brl(w.moved.para)}.</p>` : ''}
    ${dias.length ? `<h3 class="sub2">Gasto por dia</h3><ul class="dias">${dias.map(({ d, v: x }) => `<li><span class="nd">${d === t ? `hoje, ${WDF[pkey(d).getDay()]}` : `${WDF[pkey(d).getDay()]}, ${pkey(d).getDate()}`}</span><span class="num">${brl(x)}</span></li>`).join('')}</ul>` : ''}
    <ul class="rows">${lin('data-a="go" data-v="gastos"', 'O que você gastou', nE ? plural(nE, 'lançamento', 'lançamentos') : 'nenhum lançamento ainda')}${lin('data-a="go" data-v="separado"', 'Planos desta semana', w.held.length ? '' : 'nenhum')}${v.dues.length ? lin('data-a="go" data-v="vencem"', 'Contas que vencem', plural(v.dues.length, 'conta', 'contas')) : ''}${ofOn() ? lin('data-a="go" data-v="banco"', 'Do banco') : ''}${lin('data-a="go" data-v="semanas"', 'Outras semanas')}</ul></div>`;
}
const abre = (a, open, txt, id, cls = '') => `<button class="later ${cls}" data-a="${a}" aria-expanded="${open}" aria-controls="${id}">${txt}${chev(open)}</button>`;

/**
 * Primeiro uso: uma pergunta só. Antes de a conta responder não se pergunta nada: quem já usa o Real em outro aparelho responderia de
 * novo e ficaria com duas rendas. PRIM guarda o que foi digitado, porque a tela é refeita quando os outros apps respondem.
 */
let PRIM = '', SEMCONTA = false;
function vPrimeiro() {
  const marca = `<p class="brand">${mark(28)}Real</p>`, ajustes = '<p class="small muted mid">Tem uma cópia dos seus dados? Ela volta por <button class="link" data-a="go" data-v="mes">Mês e ajustes</button>.</p>';
  if (!DEMO && !S.online) return `<div class="first">${marca}<div><h1>${SEMCONTA ? 'Não deu para buscar os seus dados.' : 'Buscando os seus dados…'}</h1><p>${SEMCONTA ? 'Confira a internet e tente de novo. Nada se perdeu.' : 'Só um instante.'}</p></div>${SEMCONTA ? '<button class="btn primary block" data-a="buscaconta">Tentar de novo</button>' : ''}${ajustes}</div>`;
  return `<form class="first" data-f="first" novalidate>${marca}<div><h1>Vamos começar pelo começo.</h1><p id="pr-t">Quanto entra por mês? Pode ser um valor aproximado. Dá para mudar depois.</p></div>
    <div data-errbox><label class="field1"><small aria-hidden="true">R$</small><input id="pr-v" aria-label="Quanto entra por mês, em reais" aria-describedby="pr-t" inputmode="decimal" placeholder="0" autocomplete="off" value="${esc(PRIM)}"></label></div>
    <button class="btn primary block" type="submit">Continuar</button><p class="small muted mid">Com isso o Real já diz quanto sobra na sua semana.</p>${ajustes}</form>`;
}
function vSemana() {
  const t = today(), ws = C().ws;
  if (!ready()) return vPrimeiro();
  const w = weekInfo(ctx(), S.week, t), L = doBancoEm(S.week), v = vistaDe(S.week), cur = v.when === 'cur';
  const conta = `${abre('conta', !!ABERTO.conta, 'Ver a conta da semana', 'conta', 'conta-b')}${ABERTO.conta ? contaDaSemana(v, w, L) : ''}`;
  if (!cur) {
    const hd = `<header class="top"><h1 class="vh">Semana de ${esc(range(w.start, w.end))}</h1><button class="back" data-a="wk" data-n="0">${IC.prev}Esta semana</button><span class="row"><button class="ico" data-a="wk" data-n="-7" aria-label="Semana anterior">${IC.prev}</button><button class="ico" data-a="wk" data-n="7" aria-label="Próxima semana">${IC.next}</button></span></header>`;
    const fim = v.when !== 'past' ? '' : v.closed ? pedidoCard('Semana fechada', `${isDate(v.closed.at) ? `Fechada em ${dm(v.closed.at)}. ` : ''}${closedTxt(w)}`, `<button class="btn sm" data-a="reopenwk" data-k="${esc(w.start)}">Reabrir</button>`, 'wk-close') : fechaCard(w.start);
    return `${hd}${resposta(v)}${fim}${conta}`;
  }
  const antes = addDays(w.start, -7), past = ctx().entries.some((e) => e.d >= antes && e.d < w.start) ? vistaDe(antes) : null;
  const F = filaDaSemana({ v, past, pend: pending(S.plan.items, t), banco: faltamBanco() }), pd = paraDepois(v.dues), ruim = ofOn() && (problemas(OF.con).length || (OF.erro && !FALTA_LIGAR.includes(OF.erro.erro)));
  const vence = (f) => (f.d === t ? 'vence hoje' : f.d === addDays(t, 1) ? 'vence amanhã' : f.d < t ? `venceu ${doDia(f.d)}` : `vence ${doDia(f.d)}`);
  return `<header class="top"><h1 class="vh">Semana</h1><button class="when" data-a="go" data-v="semanas" aria-label="${diaLongo(t)}: ver outras semanas">${diaLongo(t)}</button>${mesBtn()}</header>
    ${resposta(v)}
    ${F.pedido ? PEDE[F.pedido.tipo].card(F.pedido) : ''}
    ${F.resto.length ? `${abre('mais', !!ABERTO.mais, `e mais ${F.resto.length}`, 'resto')}${ABERTO.mais ? `<section class="card queue" id="resto"><ul class="rows">${F.resto.map((x) => { const [a, txt] = PEDE[x.tipo].linha(x); return `<li><button ${a}><span class="nm">${txt}</span>${chev()}</button></li>`; }).join('')}</ul></section>` : ''}` : ''}
    ${ruim ? `<button class="later" id="of-ruim" data-a="go" data-v="banco">O banco precisa de atenção.${chev()}</button>` : ''}
    ${pd ? `<button class="later" id="pd-conta" data-a="go" data-v="vencem">Para depois: ${esc(pd.f.name)} ${vence(pd.f)}${pd.mais ? `, e mais ${plural(pd.mais, 'conta', 'contas')}` : ''}.${chev()}</button>` : ''}
    ${conta}`;
}

/* telas de dentro da Semana: abrem por ela e voltam para ela */
const dentro = (titulo, sub = '') => `<header class="top"><button class="back" data-a="volta">${IC.prev}Semana</button></header><div class="headline"><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;
/** "Como ajeitar" (D2): as duas saídas de uma semana que passou, com a consequência de cada uma. */
function vAjeitar() {
  const t = today(), k = AJ?.k || weekStart(t, C().ws), f = ajeite(k);
  if (!f || !f.open) return dentro('Como ajeitar', f ? 'Esta semana já foi fechada.' : 'Esta semana está em dia. Não há nada para ajeitar.');
  const to = AJ?.to || f.chosen || f.suggested, cur = t <= f.end, prox = f.next.start === weekStart(t, C().ws), [n] = f.options, X = brl0(f.big), qual = cur ? 'da semana que vem' : prox ? 'desta semana' : 'da semana seguinte';
  const antes = inteiro(n.week.before) < 0 ? `${brl0(-inteiro(n.week.before))} abaixo de zero` : rs(n.week.before), dep = inteiro(n.week.after);
  const alvo = cur ? 'A semana que vem' : prox ? 'Esta semana' : 'A semana seguinte', frase = dep < 0 ? `${alvo} fica <b>${brl0(-dep)}</b> abaixo de zero, em vez de <b>${antes}</b>.` : `${alvo} ${prox && !cur ? 'fica' : 'começa'} com <b>${rs(n.week.after)}</b>, em vez de <b>${antes}</b>.`;
  const o = (id, sug, tit, d) => `<button class="o ${to === id ? 'on' : ''}" data-a="ajopt" data-t="${id}" role="radio" aria-checked="${to === id}"><span class="r" aria-hidden="true"></span><span class="x">${sug ? '<span class="sug">sugerido</span>' : ''}<span class="t">${tit}</span><span class="d">${d}</span></span></button>`;
  return `${dentro('Como ajeitar', `Passou <b>${X}</b> ${cur ? 'nesta semana' : prox ? 'na semana passada' : `na semana de ${esc(range(f.start, f.end))}`}. De onde ele sai?`)}
    <div class="pick" role="radiogroup" aria-label="De onde sai o que passou">${o('next', true, `Tirar ${qual}`, frase)}${o('zero', false, 'Deixar assim', `As semanas não mudam. O mês fecha <b>${X}</b> abaixo do planejado.`)}</div>
    <button class="btn primary block" data-a="ajok">Escolher</button>
    <p class="small muted pad">${cur ? `Dá para trocar até ${WDF[(pkey(f.end).getDay() + 1) % 7]}, quando a semana fechar.` : 'Dá para trocar até a semana ser fechada.'} Se você não escolher, fica “Deixar assim”.</p>`;
}
function vGastos() {
  const w = weekInfo(ctx(), S.week, today()), ent = ctx().entries.filter((e) => e.d >= w.start && e.d <= w.end).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)), byG = Object.entries(w.byGroup).sort((a, b) => b[1] - a[1]);
  return `${dentro('O que você gastou', `Semana de ${esc(range(w.start, w.end))}.`)}
    <section class="card" id="c-ent"><h2>Lançamentos</h2>${ent.length ? `<div class="list">${ent.map(entryRow).join('')}</div>` : '<p class="none">Nada lançado nesta semana.</p><button class="btn sm" data-a="add" data-from="vazio">Lançar</button>'}</section>
    ${byG.length ? `<section class="card"><h2>Por grupo</h2><div class="list">${byG.map(([g, v]) => `<div class="gb"><div class="row between"><span class="row"><i class="dot" style="--c:var(${gc(grp(g).c)})"></i>${esc(grp(g).name)}</span><span class="val">${brl(v)}</span></div><div class="bar"><i class="grp" style="width:${pct((v / byG[0][1]) * 100)}%;--c:var(${gc(grp(g).c)})"></i></div></div>`).join('')}</div></section>` : ''}`;
}
function vSeparado() {
  const w = weekInfo(ctx(), S.week, today()), l = [...w.held].sort((a, b) => (a.d < b.d ? -1 : 1));
  return `${dentro('Planos desta semana', l.length ? 'O valor fica separado até você dizer que gastou.' : '')}
    <section class="card" id="c-res"><div class="card-title"><h2>Separado</h2><button class="btn sm ghost" data-a="newplan">Planejar</button></div>${l.length ? `<div class="list">${l.map(planRow).join('')}</div>` : '<p class="none">Nada separado nesta semana.</p>'}</section>`;
}
function vVencem() {
  const dues = weekDues(S.fixed.items, S.week, C().ws);
  return `${dentro('Contas que vencem', 'Elas já saíram do mês: pagar não muda o dinheiro da semana.')}
    <section class="card" id="c-due"><h2>Vence nesta semana</h2>${dues.length ? `<ul class="rows">${dues.map((d) => contaRow(fixedById(d.id), d.ym, true)).join('')}</ul>` : '<p class="none">Nenhuma conta vence nesta semana.</p>'}</section>`;
}
function vSemanas() {
  const t = today(), ini = weekStart(t, C().ws), ks = Array.from({ length: 12 }, (_, i) => addDays(ini, (3 - i) * 7)).filter((k) => k >= dMin() && k <= dMax());
  const row = (k) => { const v = vistaDe(k), usa = ctx().entries.some((e) => e.d >= v.start && e.d <= v.end), txt = v.when === 'past' && !usa ? 'nada lançado' : v.state === 'passou' ? `passou ${brl0(v.big)}` : v.state === 'sobra' ? `${v.when === 'past' ? (v.big === 1 ? 'sobrou' : 'sobraram') : v.big === 1 ? 'sobra' : 'sobram'} ${brl0(v.big)}` : v.state === 'pouco' ? `menos de ${brl0(1)}` : 'sem sobra';
    return `<li><button data-a="verwk" data-k="${esc(v.start)}" ${v.when === 'cur' ? 'aria-current="true"' : ''}><span class="nm">${v.when === 'cur' ? 'Esta semana' : cap(range(v.start, v.end))}<span class="s">${v.closed ? 'fechada' : v.when === 'cur' ? esc(range(v.start, v.end)) : v.when === 'future' ? 'ainda não começou' : ''}</span></span><span class="num">${txt}</span>${chev()}</button></li>`; };
  return `${dentro('Outras semanas')}<section class="card" id="c-semanas"><ul class="rows">${ks.map(row).join('')}</ul></section>`;
}
function vBanco() { return `${dentro('Do banco')}${ofOn() ? ofCard(today()) : '<p class="none">O banco não está ligado. Dá para ligar em Mês e ajustes.</p>'}`; }
// Segunda linha dos itens: dia abreviado ("Qua, 23 dez"). O item do Manga mostra quantos itens tem a lista e não repete o
// grupo (o nome já é "Ida ao mercado"); o lançamento sem anotação, que já leva o nome do grupo, também não repete.
const planRow = (p) => { const n = int(p.n);
  return `<div class="li"><button class="li-t" data-a="editplan" data-id="${esc(p.id)}"><span class="nm">${esc(p.name)}</span><small>${srcTag(p)}${bits(cap(relShort(p.d)), p.src === 'manga' ? (n > 0 ? `${n} ${n > 1 ? 'itens' : 'item'}` : '') : esc(grp(p.g).name))}</small></button><span class="val">${p.v ? brl(p.v) : 'sem valor'}</span><button class="btn sm" data-a="pdone" data-id="${esc(p.id)}">Feito</button></div>`; };
const entryRow = (e) => `<button class="li" data-a="editentry" data-id="${esc(e.id)}"><i class="dot" style="--c:var(${e.t === 'in' ? '--accent' : gc(grp(e.g).c)})"></i><span class="li-t"><span class="nm">${esc(e.n || (e.t === 'in' ? 'Entrada extra' : grp(e.g).name))}</span><small>${e.of ? tagBanco(e.ofp) : ''}${bits(cap(relShort(e.d)), e.t === 'in' || !e.n ? '' : esc(grp(e.g).name))}</small></span><span class="val ${e.t === 'in' ? 'in' : ''}">${e.t === 'in' ? '+ ' : ''}${brl(e.v)}</span></button>`;
const fixedById = (id) => S.fixed.items.find((f) => f.id === id);
/** Conta paga com valor diferente do normal (o banco trouxe o valor de verdade): "Veio R$ 5 acima do normal." Vazio se igual. */
const foraDoNormal = (f, ym) => { const d = f ? difPago(f, ym) : 0; return d ? `Veio ${sai(Math.abs(d))} ${d > 0 ? 'acima' : 'abaixo'} do normal.` : ''; };
/** "hoje", "quinta, 24", "dia 28", "venceu dia 10", "paga · dia 5": o vencimento em `ym` (o dia de verdade: 31 em mês de 30 é dia 30). */
function venceTxt(f, ym) {
  const t = today(), d = dueDate(f, ym), n = dueDay(f, ym);
  if (f.paid?.[ym]) return `paga${DOT}dia ${n}`;
  return d < t ? `venceu ${d === addDays(t, -1) ? 'ontem' : mkey(d) === mkey(t) ? `dia ${n}` : `em ${dm(d)}`}` : d === t ? 'vence hoje' : d === addDays(t, 1) ? 'amanhã' : d < addDays(t, 7) ? `${WDF[pkey(d).getDay()]}, ${n}` : `dia ${n}`;
}
/** Uma conta na lista. Em Contas, tocar no nome abre as ações ali mesmo; na Semana (`fora`), leva a ela em Contas. */
function contaRow(f, ym, fora = false) {
  const ok = !!f.paid?.[ym], open = !fora && ABERTO.fx === f.id, id = `data-id="${esc(f.id)}" data-ym="${esc(ym)}"`, pn = `pn-${esc(f.id)}`, task = f.task?.[ym] && !ok, no = f.kind === 'parcela' ? int(installmentNo(f, ym)) : 0;
  const s = [venceTxt(f, ym), no ? `${no} de ${int(f.n)}` : f.kind === 'assinatura' ? 'assinatura' : '', task ? 'tarefa no Aranda' : ''].filter(Boolean).join(DOT);
  return `<li class="col ${ok ? 'done' : ''}"><div class="ln"><button class="check ${ok ? 'on' : ''}" data-a="pay" ${id} role="checkbox" aria-checked="${ok}" aria-label="Paga: ${esc(f.name)}">${ok ? '✓' : ''}</button><button class="nm" data-a="abreconta" ${id} ${fora ? 'data-t="fora"' : `aria-expanded="${open}" aria-controls="${pn}"`}><span class="n">${esc(f.name)}</span><span class="s">${s}</span></button><span class="num">${sai(fixedIn(f, ym))}</span></div>${open ? contaPainel(f, ym, ok, id, pn) : ''}</li>`;
}
function contaPainel(f, ym, ok, id, pn) {
  const t = today(), due = dueDate(f, ym), pode = !ok && !f.task?.[ym], x = f.kind === 'parcela' ? installmentLeft(f, ym) : null;
  const notas = [foraDoNormal(f, ym), x ? `Termina em ${mesNome(x.end)}.${x.left > 0 ? ` Faltam ${sai(x.left)}.` : ''}` : '', pode ? `“Lembrar no Aranda” cria a tarefa “Pagar ${esc(f.name)}” para ${relDate(due < t ? t : due)}.` : f.task?.[ym] && !ok ? 'A tarefa de pagar já está no Aranda.' : ''].filter(Boolean);
  return `<div class="pn" id="${pn}"><div class="acts">${pode ? `<button class="btn sm" data-a="duetask" ${id} ${busyAttr(`due:${f.id}:${ym}`)}>Lembrar no Aranda</button>` : ''}<button class="btn sm" data-a="editfixed" data-id="${esc(f.id)}" aria-label="Editar ${esc(f.name)}">Editar</button></div>${notas.length ? `<p class="small muted">${notas.join(' ')}</p>` : ''}</div>`;
}
const linhaMais = (a, txt) => `<button class="addline" data-a="${a}">${IC.mais}${txt}</button>`;
const secao = (titulo, v = '') => `<div class="sec"><h2>${titulo}</h2>${v ? `<span class="num">${v}</span>` : ''}</div>`;
const VARIA = '<p class="small muted pad" id="varia">Os valores estão sem os centavos, então a soma pode variar um pouco.</p>';

/** Um plano na lista. Tocar na bolinha abre "Quanto custou?"; no nome, edita. Vencido ou já feito, pergunta ali mesmo. */
function planoRow(p, sem) {
  const t = today(), pede = p.done || p.gone || p.d < t, x = pede ? planoPede(p) : null, onde = p.src === 'manga' ? 'Manga' : 'Aranda', n = int(p.n), id = `data-id="${esc(p.id)}"`;
  const s = !pede ? [p.d >= sem && p.d <= addDays(sem, 6) ? (p.d === t ? 'hoje' : p.d === addDays(t, 1) ? 'amanhã' : WDF[pkey(p.d).getDay()]) : relDate(p.d), p.src === 'manga' ? (n > 0 ? `${plural(n, 'item', 'itens')} na lista do Manga` : 'lista do Manga') : ''].filter(Boolean).join(DOT)
    : p.done ? `${p.src === 'livre' ? 'feito' : `feito no ${onde}`}. Quanto custou?` : p.gone ? `não está mais no ${onde}. Quanto custou?` : `era ${p.d === addDays(t, -1) ? 'ontem' : `${doDia(p.d).slice(3)}, ${dm(p.d)}`}. Aconteceu?`;
  return `<li class="col"><div class="ln"><button class="check" data-a="pdone" ${id} aria-label="Já aconteceu: ${esc(p.name)}"></button><button class="nm" data-a="editplan" ${id}><span class="n">${esc(p.name)}</span><span class="s">${s}</span></button><span class="num">${p.v > 0 ? sai(p.v) : 'sem valor'}</span></div>${x ? `<div class="pn"><div class="acts">${x.acts}</div>${x.d ? `<p class="small muted">${x.d}</p>` : ''}</div>` : ''}</li>`;
}
function vPlanos() {
  const t = today(), ws = C().ws, sem = weekStart(t, ws), w = weekInfo(ctx(), t, t), pend = pending(S.plan.items, t), pid = new Set(pend.map((p) => p.id));
  const vivos = S.plan.items.filter((p) => !p.entry && !p.skip && (pid.has(p.id) || p.d >= t)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const antes = vivos.filter((p) => p.d < sem), grupos = [...new Set(vivos.filter((p) => p.d >= sem).map((p) => weekStart(p.d, ws)))];
  const linked = new Set([...S.plan.items.filter((p) => p.src === 'aranda').map((p) => String(p.ref)), ...S.fixed.items.flatMap((f) => Object.values(f.task || {}).map(String))]);
  const loose = (S.ext.todos || []).filter((x) => !x.done && !linked.has(String(x.id))).sort((a, b) => (a.date < b.date ? -1 : 1));
  const mk = marketInfo(allEntries(), C().market || 0), lista = (l) => `<section class="card linhas"><ul class="rows">${l.map((p) => planoRow(p, sem)).join('')}</ul></section>`, soma = (l) => l.reduce((a, p) => a + (p.v > 0 ? p.v : 0), 0);
  const desta = vivos.filter((p) => p.d >= sem && p.d <= addDays(sem, 6)), depois = grupos.filter((k) => k > sem), bate = (l) => fechaSoma(l.map((p) => (p.v > 0 ? custo(p.v) : 0)), custo(soma(l)));
  return `<div class="headline"><h1>Planos</h1><p>${w.held.length ? `Você separou <b>${sai(w.reserved)}</b> para ${plural(w.held.length, 'coisa', 'coisas')} desta semana.` : vivos.length ? 'Nada separado para esta semana.' : 'O que você quer fazer e custa dinheiro. O valor fica separado na semana em que cai.'}</p></div>
  ${antes.length ? `${secao('De outras semanas', sai(soma(antes)))}${lista(antes)}` : ''}
  ${antes.length && desta.length ? secao('Esta semana') : ''}${desta.length ? lista(desta) : ''}
  ${linhaMais('newplan', 'Novo plano')}
  ${depois.map((k) => { const l = vivos.filter((p) => weekStart(p.d, ws) === k); return `${secao(k === addDays(sem, 7) ? 'Semana que vem' : `Semana de ${esc(range(k, addDays(k, 6)))}`, soma(l) > 0 ? sai(soma(l)) : '')}${lista(l)}`; }).join('')}
  ${[antes, desta, ...depois.map((k) => vivos.filter((p) => weekStart(p.d, ws) === k))].every(bate) ? '' : VARIA}
  ${S.ext.todos == null ? '<p class="small muted pad" id="sem-tarefas">Não deu para ler as tarefas do Aranda agora. Elas voltam com a internet.</p>' : loose.length ? `${abre('todos', !!ABERTO.todos, `${plural(loose.length, 'tarefa', 'tarefas')} do Aranda ainda sem valor`, 'tarefas')}${ABERTO.todos ? `<section class="card linhas" id="tarefas"><ul class="rows">${loose.map((x) => `<li class="col"><div class="ln"><span class="nm"><span class="n">${esc(x.text)}</span><span class="s">${relDate(x.date < t ? t : x.date)}</span></span><button class="btn sm" data-a="cost" data-id="${esc(x.id)}" aria-label="Pôr valor em ${esc(x.text)}">Pôr valor</button></div></li>`).join('')}</ul></section>` : ''}` : ''}
  ${abre('mercado', !!ABERTO.mercado, mk.v > 0 ? `Ida ao mercado: uns ${sai(mk.v)} cada` : 'Quanto custa uma ida ao mercado?', 'mercado')}${ABERTO.mercado ? `<section class="card" id="mercado">${S.ext.shop == null ? '<p class="small muted">Não deu para ler a lista de compras do Manga agora.</p>' : '<p class="small muted">Cada ida ao mercado da lista do Manga entra nos planos com este valor.</p>'}
    <form class="stack tight" data-f="market" data-errbox novalidate><label class="field" for="mk">Quanto costuma custar?</label><div class="row"><input class="inp grow" id="mk" inputmode="decimal" value="${inVal(C().market)}" placeholder="${mk.src === 'historico' ? inVal(mk.v) : '0,00'}" autocomplete="off" aria-describedby="mk-src"><button class="btn h48" type="submit">Salvar</button></div></form>
    ${marketSrc(mk)}</section>` : ''}`;
}

function vFixas() {
  const t = today(), ym = S.fmonth, cur = ym === mkey(t), its = contas().filter((f) => fixedIn(f, ym) > 0).sort((a, b) => dueDay(a, ym) - dueDay(b, ym)), pagas = its.filter((f) => f.paid?.[ym]), falta = its.filter((f) => !f.paid?.[ym]);
  const soma = (l) => r2(l.reduce((a, f) => a + fixedIn(f, ym), 0)), n = its.length, np = pagas.length, venceu = falta.some((f) => dueDate(f, ym) < t), semMarca = n > 0 && !np && ym < mkey(t); // mês passado sem nenhuma marca: pode ser de antes do app, então não vira dívida
  const bate = [falta, pagas].every((l) => fechaSoma(l.map((f) => custo(fixedIn(f, ym))), custo(soma(l)))) && fechaSoma([custo(soma(falta)), custo(soma(pagas))], custo(soma(its)));
  const total = n ? `<p class="small muted pad" id="ct-total">${n === 1 ? `A conta do mês é de ${sai(soma(its))}.` : `As ${n} contas do mês somam ${sai(soma(its))}.`}</p>` : '';
  const frase = semMarca ? 'Nada foi marcado neste mês.' : !n ? (contas().length ? 'Nenhuma conta neste mês.' : 'Aluguel, luz, internet, parcelas: o que vence todo mês.') : np === n ? (n === 1 ? 'Já está paga.' : `As ${n} já estão pagas.`) : np ? `${np} de ${n} já ${np === 1 ? 'está paga' : 'estão pagas'}.` : n === 1 ? 'Ela ainda não foi paga.' : `Nenhuma das ${n} foi paga ainda.`;
  return `<header class="top">${cur ? `<span class="when">${cap(MONF[+ym.slice(5) - 1])} de ${ym.slice(0, 4)}</span>` : `<button class="back" data-a="fm" data-n="0">${IC.prev}Este mês</button>`}<span class="row"><button class="ico" data-a="fm" data-n="-1" aria-label="Mês anterior">${IC.prev}</button><button class="ico" data-a="fm" data-n="1" aria-label="Próximo mês">${IC.next}</button></span></header>
  <div class="headline"><h1>${cur ? 'Contas do mês' : `Contas de ${mesNome(ym)}`}</h1><p>${frase}</p>${n ? `<div class="bar" role="img" aria-label="${np} de ${n} pagas"><i style="width:${pct((np / n) * 100)}%"></i></div>` : ''}</div>
  ${falta.length ? `${secao(semMarca ? 'Sem marcação' : venceu ? 'Falta pagar' : 'Ainda vão vencer', sai(soma(falta)))}<section class="card linhas" id="c-falta"><ul class="rows">${falta.map((f) => contaRow(f, ym)).join('')}</ul></section>` : ''}
  ${np ? `${abre('pagas', !!ABERTO.pagas, `<span>Já pagas (${np})${DOT}<span class="num">${sai(soma(pagas))}</span></span>`, 'c-pagas', 'conta-b')}${ABERTO.pagas ? `<section class="card linhas" id="c-pagas"><ul class="rows">${pagas.map((f) => contaRow(f, ym)).join('')}</ul></section>${total}` : ''}` : total}
  ${bate || (np && !ABERTO.pagas && fechaSoma(falta.map((f) => custo(fixedIn(f, ym))), custo(soma(falta)))) ? '' : VARIA}
  ${linhaMais('newfixed', 'Nova conta')}
  ${contas().length ? `<button class="later" data-a="allfixed">Ver todas as contas${chev()}</button>` : ''}`;
}

function vMetas() {
  const ym = mkey(today()), gs = metas(), tot = r2(gs.reduce((a, g) => a + (g.saved || 0), 0));
  return `<div class="headline"><h1>Metas</h1><p>${!gs.length ? 'Nenhuma meta ainda. Pode ser uma viagem, uma reserva, uma compra maior.' : tot > 0 ? `Você já guardou <b>${rs(tot)}</b>.` : 'Ainda não há nada guardado. Dá para começar com pouco.'}</p></div>
  ${gs.map((g) => { const f = Math.min(1, (g.saved || 0) / (g.target || 1)), pm = goalMonthly(g, ym), done = (g.saved || 0) >= g.target, e = goalEta(g, ym), due = isDate(g.due) ? mkey(g.due) : null, last = (g.log || []).at(-1), open = ABERTO.meta === g.id, id = `data-id="${esc(g.id)}"`, nome = esc(g.name);
    // A linha pequena sai do estado de goalEta (logic.js), que nunca vem vazio.
    const linha = [`de ${sai(g.target)}`, ...(done ? ['meta alcançada'] : g.off ? ['pausada: nada sai do mês'] : e.state === 'ym' ? [`${sai(pm)} por mês`, `previsto para ${mesNome(e.ym)}`, due && due !== e.ym ? `o prazo é ${mesNome(due)}` : ''] : e.state === 'far' ? [`${sai(pm)} por mês`, `nesse ritmo, mais de ${int(e.years)} anos`] : ['sem valor por mês'])].filter(Boolean).join(DOT);
    return `<section class="card goal"><h2>${nome}</h2><p class="v num"><small>R$</small>${inteiro(g.saved || 0).toLocaleString('pt-BR')}</p><div class="bar" role="img" aria-label="${int(Math.floor(f * 100))}% guardado"><i style="width:${pct(f * 100)}%"></i></div><p class="small muted">${linha}</p>
      <div class="row between"><button class="btn sm primary" data-a="deposit" ${id} aria-label="Guardar em ${nome}">Guardar</button><button class="ico" data-a="abremeta" ${id} aria-expanded="${open}" aria-controls="mt-${esc(g.id)}" aria-label="Mais opções de ${nome}">${IC.dots}</button></div>
      ${open ? `<div class="pn" id="mt-${esc(g.id)}"><div class="acts">${(g.saved || 0) > 0 ? `<button class="btn sm" data-a="withdraw" ${id} aria-label="Retirar de ${nome}">Retirar</button>` : ''}<button class="btn sm" data-a="editgoal" ${id} aria-label="Editar ${nome}">Editar</button></div>${last ? `<p class="small muted">${last.v < 0 ? 'Última retirada' : 'Último depósito'}: ${last.v < 0 ? sai(-last.v) : rs(last.v)} em ${dm(last.d)}.</p>` : ''}</div>` : ''}</section>`; }).join('')}
  ${fechaSoma(gs.map((g) => inteiro(g.saved || 0)), inteiro(tot)) ? '' : VARIA}
  ${linhaMais('newgoal', 'Nova meta')}`;
}

const syncText = () => (DEMO ? 'Demonstração: nada é salvo' : !S.online ? 'Sem conexão: salvo neste aparelho' : dirty.size ? 'Enviando para a conta…' : 'Sincronizado');
/** Contas reconhecidas no extrato (cfg.fixAlias): [{ key, id, name }]; name vazio se a fixa não existe mais. */
const rememberedFixed = () => listRules(C().fixAlias).map((r) => ({ key: r.key, id: r.g, name: fixedById(r.g)?.name || '' }));
/** Quem passa da renda quando o livre do mês é negativo. Não é gasto: ninguém gastou nada ainda. */
const passam = (p) => `${p.fixed > 0 && p.goals > 0 ? 'As contas e as metas' : p.goals > 0 ? 'As metas' : 'As contas'} passam`;
function vMes() {
  const t = today(), ym = mkey(t), p = monthPace(ctx(), ym, t), c = C();
  const theme = document.documentElement.getAttribute('data-theme') || 'auto', nr = rememberedRules().length + rememberedFixed().length;
  // Ordem do código = ordem do celular. PC: esquerda, o dinheiro do mês e o extrato (conta, ritmo, renda, extrato, grupos
  // lembrados); direita, os ajustes (grupos de gasto, semana, aparência, cópia de segurança, conta).
  return `${head({ eyebrow: monthName(ym), title: 'Mês' })}<div class="cols half"><div class="stack">
  <section class="card"><h2>Conta do mês</h2><div class="list"><div class="eq"><span>Renda</span><span class="val">${rs(p.income)}</span></div><div class="eq"><span>Contas</span><span class="val">${brl0(-custo(p.fixed) || 0)}</span></div><div class="eq pre"><span>Metas</span><span class="val">${brl0(-custo(p.goals) || 0)}</span></div>
    <div class="eq tot"><span>Livre no mês</span><span class="val">${rs(p.free)}</span></div><div class="eq"><span>Em média, por semana</span><span class="val">${rs((p.free / new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate()) * 7)}</span></div></div>${fechaSoma([inteiro(p.income), -custo(p.fixed), -custo(p.goals)], inteiro(p.free)) ? '' : VARIA}</section>
  ${ready() ? `<section class="card"><h2>Ritmo de ${MONF[+ym.slice(5) - 1]}</h2><div class="row between"><span class="small muted">Gasto do livre até hoje</span><span class="val">${sai(p.spent)}</span></div>${p.free < 0 ? '' : `<div class="bar"><i class="${p.ahead >= 0 ? '' : 'bad'}" style="width:${pct(p.free > 0 ? (Math.max(0, p.spent) / p.free) * 100 : p.spent > 0 ? 100 : 0)}%"></i></div>`}
    ${p.conferir > 0 ? `<p class="small muted" id="mes-banco">Já conta ${sai(p.conferir)} do banco que ${custo(p.conferir) === 1 ? 'espera' : 'esperam'} a sua resposta.</p>` : ''}<p class="small" id="mes-ritmo">${p.free < 0 ? `${passam(p)} do que entra em ${sai(-p.free)} neste mês. Se faltou alguma renda, acrescente em “Renda”.</p></section>` : `${p.ahead >= 0 ? `Você gastou ${rs(p.ahead)} a menos do que o previsto até hoje.` : `Você gastou ${sai(-p.ahead)} a mais do que o previsto até hoje.`} <span class="muted">${p.left < 0 ? `Passou ${sai(-p.left)} do livre do mês.` : `Restam ${rs(p.left)} do livre do mês.`}</span></p></section>`}` : ''}
  <section class="card"><div class="card-title"><h2>Renda</h2><button class="btn sm ghost" data-a="income">Editar</button></div>${ready() ? `<div class="list">${rendas().map((i) => `<div class="li"><span class="li-t"><span class="nm">${esc(i.name)}</span>${int(i.day) ? `<small>Cai dia ${int(i.day)}</small>` : ''}</span><span class="val">${rs(i.v)}</span></div>`).join('')}</div>` : `<p class="none">Informe quanto entra por mês para o Real calcular a semana.</p>`}</section>
  ${ofBancos()}
  <section class="card"><h2>Extrato do banco</h2><p class="lead">Confira o que faltou lançar com o arquivo do banco (CSV ou OFX). Ele é lido neste aparelho; só o que você confirmar vira lançamento.</p><div class="row"><button class="btn" data-a="pick" data-t="stmt">Escolher arquivo</button><input type="file" id="stmt" accept=".csv,.ofx,.txt,text/csv" hidden tabindex="-1"></div></section>
  <section class="card" id="c-rules"><h2>Grupos lembrados</h2>${nr ? `<p class="lead">Ao conferir o extrato, o Real lembra em que grupo você pôs cada descrição. Há ${nr} ${nr === 1 ? 'descrição lembrada' : 'descrições lembradas'}.</p><div class="row"><button class="btn" data-a="rules">Ver e apagar</button></div>` : '<p class="lead">Nenhuma descrição lembrada ainda. Elas aparecem depois que você confere um extrato.</p>'}</section>
  </div><div class="stack">
  <section class="card"><h2>Grupos de gasto</h2><div class="chips">${groups().map((g) => `<button class="chip" data-a="editgroup" data-id="${esc(g.id)}"><i class="dot" style="--c:var(${gc(g.c)})"></i>${esc(g.name)}</button>`).join('')}<button class="chip" data-a="editgroup" data-id="">+ Novo</button></div></section>
  <section class="card"><h2>Semana</h2><p class="lead">Dia em que a sua semana começa.</p><div class="chips">${WDS.map((w, i) => `<button class="chip ${c.ws === i ? 'on' : ''}" data-a="ws" data-i="${i}" aria-pressed="${c.ws === i}" aria-label="${WDF[i]}">${w}</button>`).join('')}</div></section>
  <section class="card"><h2>Aparência</h2><div class="chips">${[['auto', 'Automática'], ['light', 'Clara'], ['dark', 'Escura']].map(([k, l]) => `<button class="chip ${theme === k ? 'on' : ''}" data-a="theme" data-t="${k}" aria-pressed="${theme === k}">${l}</button>`).join('')}</div></section>
  <section class="card"><h2>Cópia de segurança</h2><p class="lead">Baixe um arquivo com tudo o que está no Real, ou volte a um arquivo baixado antes. O arquivo tem todos os seus valores: guarde em lugar seguro e não envie por mensagem.</p><div class="row wrap"><button class="btn" data-a="export">Exportar dados</button><button class="btn" data-a="pick" data-t="bkp">Restaurar de arquivo</button><input type="file" id="bkp" accept=".json,application/json" hidden tabindex="-1"></div><p><button class="link" data-a="exportcsv">Baixar os lançamentos em planilha (CSV)</button></p></section>
  <section class="card" id="c-conta"><h2>Conta</h2><p class="lead">${DEMO ? 'Modo de demonstração: dados fictícios, nada é salvo.' : S.online ? (dirty.size ? 'Mesma conta do Aranda e do Manga. Há alterações ainda não enviadas.' : 'Mesma conta do Aranda e do Manga. Dados sincronizados.') : 'Sem conexão com a conta agora. Os dados seguem neste aparelho.'}</p>${sibs().length ? `<div class="row wrap" id="c-apps">${sibs().map((a) => sibLink(a, 'btn')).join('')}</div>` : ''}${DEMO ? '' : '<div class="row"><button class="btn" data-a="logout">Sair</button></div>'}</section>
  </div></div>
  <p class="lead">O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos.</p>`;
}

/**
 * De onde vem a estimativa da ida ao mercado (marketInfo, logic.js): do valor que a pessoa definiu, do histórico de idas
 * lançadas, ou de lugar nenhum. Com valor definido, aparece o botão que o apaga (a estimativa volta a vir do histórico).
 */
function marketSrc(i) {
  if (i.src === 'definido') return `<p class="small muted" id="mk-src">Cada ida prevista vale <b>${sai(i.v)}</b>: é o valor que você definiu.${i.hist > 0 ? ` Pelo seu histórico seria ${sai(i.hist)}.` : ''}</p><p><button class="link" data-a="mkclear">${i.hist > 0 ? 'Apagar o valor e usar o histórico' : 'Apagar o valor'}</button></p>`;
  if (i.src === 'historico') return `<p class="small muted" id="mk-src">Cada ida prevista vale <b>${sai(i.v)}</b>, pelo seu histórico de idas lançadas. Um valor definido aqui passa a valer no lugar dele.</p>`;
  return '<p class="small muted" id="mk-src">Sem estimativa ainda: defina um valor aqui, ou lance uma ida ao mercado para o Real usar o seu histórico.</p>';
}

const VIEWS = { semana: vSemana, planos: vPlanos, fixas: vFixas, metas: vMetas, mes: vMes, ajeitar: vAjeitar, gastos: vGastos, separado: vSeparado, vencem: vVencem, semanas: vSemanas, banco: vBanco };
// Telas de dentro da Semana: na barra, quem fica marcada é a Semana. `PELAAPP`: ela foi aberta por um toque, então "Semana" é o voltar do navegador.
const DENTRO = new Set(['ajeitar', 'gastos', 'separado', 'vencem', 'semanas', 'banco']);
let PELAAPP = false;
/** Ao trocar de área o que estava aberto fecha (a Semana e as telas de dentro dela são uma área só). */
const saiu = (de, para) => { const s = (x) => x === 'semana' || DENTRO.has(x); if (de !== para && !(s(de) && s(para))) ABERTO = {}; };
// O nome da tela vem de fora (o endereço, #semana) e VIEWS é um objeto comum: `VIEWS['constructor']` e `VIEWS['__proto__']` existem
// por herança. Só vale o que é do próprio mapa. A mesma regra serve para ACT e FORMS (o nome vem do HTML).
const isView = (v) => typeof v === 'string' && Object.hasOwn(VIEWS, v);
const viewOf = (v) => (isView(v) ? v : 'semana');
let NAV_HTML = '';
function render() {
  keep(() => {
    const calmo = S.view !== 'mes', cur = (v) => (S.view === v || (v === 'semana' && DENTRO.has(S.view)) ? 'aria-current="page"' : ''), demo = 'Demonstração com dados fictícios. Nada é salvo.';
    $('#main').classList.toggle('calmo', calmo); document.body.classList.toggle('primeiro', S.view === 'semana' && !ready()); // primeiro uso: sem barra, uma pergunta só
    $('#main').innerHTML = (DEMO && !calmo ? `<div class="banner">${demo}</div>` : '') + VIEWS[viewOf(S.view)]() + (DEMO && calmo ? `<p class="proto">${demo}</p>` : '');
    const navBtn = ([v, l]) => `<button data-a="go" data-v="${v}" ${cur(v)}><span class="pill">${IC[v]}</span>${l}</button>`;
    // "Lançar" fica no meio da barra de baixo (não flutua): nenhum valor da lista fica coberto.
    // A barra só é refeita quando muda: refazer a cada desenho trocava o botão debaixo do dedo e o toque se perdia.
    const navHtml = `<div class="in">${DEST.slice(0, 2).map(navBtn).join('')}<button class="add" data-a="add"><span class="pill">${IC.mais}</span>Lançar</button>${DEST.slice(2).map(navBtn).join('')}</div>`;
    if (navHtml !== NAV_HTML) { $('#nav').innerHTML = navHtml; NAV_HTML = navHtml; }
    $('#side').innerHTML = `<div class="brand">${mark(32)}Real</div><nav aria-label="Áreas do app">${DEST.map(([v, l]) => `<button class="dest" data-a="go" data-v="${v}" ${cur(v)}>${IC[v]}${l}</button>`).join('')}</nav>
      <button class="btn block" data-a="add"><span aria-hidden="true">+</span> Lançar</button>
      <div class="foot">${sibs().length ? `<nav class="apps" aria-label="Outros apps">${sibs().map((a) => sibLink(a, 'dest')).join('')}</nav>` : ''}<button class="dest" data-a="go" data-v="mes" ${cur('mes')}>${IC.mes}Mês e ajustes</button><p class="sync" id="sync">${syncText()}</p></div>`;
  });
}
/**
 * O endereço acompanha a tela (#semana, #planos…) e a tela acompanha o endereço.
 * - Trocar de tela pelo app cria uma entrada no histórico (`push`): o "voltar" do navegador volta para a tela anterior.
 * - Endereço digitado, favorito ou "voltar" e "avançar": fromHash() troca a tela (hashchange e popstate).
 * Com um "voltar" pedido pelo próprio app ainda a caminho (HSKIP), espera ele chegar (popstate) antes de mexer no endereço.
 */
function syncHash(push = false) { if (HSKIP || location.hash.slice(1) === S.view) return; try { history[push ? 'pushState' : 'replaceState'](null, '', `${location.search}#${S.view}`); } catch (e) { /* sem histórico: a tela muda do mesmo jeito */ } }
function go(v) { const to = viewOf(v), changed = to !== S.view; saiu(S.view, to); PELAAPP = changed && S.view === 'semana' && DENTRO.has(to); S.view = to; syncHash(changed); render(); scrollTo(0, 0); }
// O endereço é o da tela atual? (sem nada depois do "#", é a Semana do primeiro carregamento)
const hashIsView = () => { const h = location.hash.slice(1); return h === S.view || (h === '' && S.view === 'semana'); };
function fromHash() {
  if (!started || HSKIP) return;
  const h = location.hash.slice(1), v = viewOf(h);
  if (!$('#sheet').hidden) {
    if (hashIsView()) return; // o endereço já é o da tela: nada a fazer com a folha (quem fecha no "voltar" é o popstate)
    // Endereço trocado com a folha aberta (digitado, favorito, "avançar"). A troca criou uma entrada no histórico por cima
    // da entrada da folha.
    if (SHDIRTY) { // há algo digitado: a folha fica, com o que foi digitado, e o endereço volta para o da tela
      if (HIST) backSilently(); else syncHash();
      toast('Salve ou feche esta folha antes de trocar de tela.'); return;
    }
    // Folha sem nada digitado: fecha e vai para a tela pedida. A entrada da folha, que ficou embaixo, passa a ser a da tela
    // nova (um "voltar" do app até ela e o endereço é reescrito ali): o "voltar" seguinte já cai na tela anterior.
    const hist = HIST; closeSheet(true); saiu(S.view, v); PELAAPP = false; S.view = v; render(); scrollTo(0, 0);
    if (hist) backSilently(true); else syncHash();
    return;
  }
  if (v !== S.view) { saiu(S.view, v); PELAAPP = false; S.view = v; render(); scrollTo(0, 0); }
  if (v !== h) syncHash(); // endereço que não é tela nenhuma (#xyz): vale a Semana e o endereço é acertado
}
addEventListener('hashchange', fromHash);
let tt, TACT = null;
/** Mensagem rápida, em cima. Com `act` ({ label, fn }) ganha um botão (ex.: Desfazer) e fica mais tempo na tela. */
function toast(m, act) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${act ? `<button type="button" data-a="toastact">${esc(act.label)}</button>` : ''}`;
  t.classList.toggle('multi', m.length > 40); TACT = act?.fn || null; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; t.innerHTML = ''; TACT = null; }, act ? 8000 : Math.max(3600, m.length * 70));
}
/** Um campo deu erro: a mensagem de sucesso de antes sai da tela. A que tem botão (Desfazer) fica, para não levar o desfazer junto. */
function hideDoneToast() { const t = $('#toast'); if (!t || t.hidden || TACT) return; clearTimeout(tt); t.hidden = true; t.innerHTML = ''; }
const undo = (fn) => ({ label: 'Desfazer', fn: () => { fn(); render(); toast('Desfeito.'); } });
/** Tira um item da lista e devolve o que saiu e de onde, para poder devolver igual. */
const takeOut = (list, id) => { const i = list.findIndex((x) => x.id === id); return i < 0 ? null : { i, item: list.splice(i, 1)[0] }; };
const putBack = (list, r) => { if (r && !list.some((x) => x.id === r.item.id)) list.splice(Math.min(r.i, list.length), 0, r.item); };
/** O mesmo par para conta e meta, que podem ficar na lista com a marca de apagada: `acha` só lê; `repoe` devolve a lista com o item de antes no lugar da marca. */
const acha = (list, id) => { const i = list.findIndex((x) => x.id === id); return i < 0 ? null : { i, item: list[i] }; };
const repoe = (list, r) => { if (!r) return list; const l = list.filter((x) => x.id !== r.item.id); l.splice(Math.min(r.i, l.length), 0, r.item); return l; };

/* ---------- folhas ---------- */
let SH = null, OPENER = null;
// Voltar do navegador com a folha aberta fecha a folha e a tela continua a mesma: abrir a folha cria uma entrada no
// histórico (HIST); fechar pelo app desfaz essa entrada (HSKIP conta os "voltar" que o próprio app pediu).
let HIST = false, HSKIP = 0;
// SHDIRTY: a pessoa digitou algo na folha aberta (decide se a folha fica quando o endereço muda). HREPL: o "voltar" pedido
// pelo app deve, ao chegar, reescrever o endereço daquela entrada com a tela atual, em vez de criar outra entrada.
let SHDIRTY = false, HREPL = false;
/** Um "voltar" pedido pelo próprio app (não troca a tela). Com `rewrite`, a entrada em que ele cair vira a da tela atual. */
function backSilently(rewrite = false) { HSKIP++; if (rewrite) HREPL = true; try { history.back(); } catch (e) { HSKIP--; HREPL = false; if (rewrite) syncHash(); } }
// Toque repetido: quem toca duas vezes em "Salvar" não pode acertar o que está embaixo da folha (a barra, o "+ Lançar").
// LASTP é o último clique de ponteiro (onde e quando); GUARD, onde e quando um clique fechou a folha (o "Salvar" envia o
// formulário logo depois do clique, por isso a folga de 80 ms). Fechar pelo teclado ou pelo "voltar" não arma a guarda.
let LASTP = null, GUARD = null;
// TROCA: onde e quando um toque trocou o conteúdo da folha sem fechá-la (a pergunta seguinte da fila do banco). O
// segundo toque de um toque duplo, no mesmo lugar, não vale para o que apareceu ali. A confirmação de apagar (askdel)
// troca a folha do mesmo jeito e NÃO tem esta guarda: toda exclusão tem Desfazer no aviso, e a resposta do banco não
// lida ensina regra, o que o Desfazer da fila desfaz só enquanto a folha está aberta.
let TROCA = null;
const trocou = () => { TROCA = LASTP && performance.now() - LASTP.t < 80 ? { t: performance.now(), x: LASTP.x, y: LASTP.y } : null; };
addEventListener('click', (e) => { LASTP = e.detail ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, true);
/** Abre (ou redesenha) a folha. O corpo rola; o rodapé, com o botão principal, fica sempre à vista. */
function sheet({ title, body, foot = '', form = '', full = false, focus = '', cls = '' }) {
  const s = $('#sheet'), was = !s.hidden, k = was ? fkey(document.activeElement) : null;
  if (!was) { SHDIRTY = false; OPENER = fkey(document.activeElement); if (!HSKIP) pushSheet(); } // com um "voltar" do app ainda a caminho, a entrada é criada quando ele chegar (popstate)
  const tag = form ? 'form' : 'div';
  s.innerHTML = `<div class="modal ${full ? 'full' : ''} ${cls}" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="m-head"><h2 id="sh-t">${title}</h2><button type="button" class="ico" data-a="close" aria-label="Fechar">${IC.x}</button></div><${tag} class="m-form" ${form ? `data-f="${form}" novalidate` : ''}><div class="m-body">${body}</div>${foot ? `<div class="m-foot">${foot}</div>` : ''}</${tag}></div>`;
  s.hidden = false; $('#app').inert = true; document.body.classList.add('locked');
  if (k && refocus(k)) return;
  const el = (focus && $(focus)) || $('#sheet .m-body input:not([readonly]), #sheet .m-body select') || $('#sheet .m-foot .btn') || $('#sheet [data-a="close"]');
  el?.focus(); if (focus && el?.select) el.select();
}
function closeSheet(fromBack = false, byKey = false) {
  const s = $('#sheet'); if (s.hidden) return;
  s.hidden = true; s.innerHTML = ''; SH = null; SHDIRTY = false; $('#app').inert = false; document.body.classList.remove('locked');
  GUARD = !fromBack && !byKey && LASTP && performance.now() - LASTP.t < 80 ? { t: performance.now(), x: LASTP.x, y: LASTP.y } : null; // só se foi um clique que fechou
  if (HIST) { HIST = false; if (!fromBack) { HSKIP++; try { history.back(); } catch (e) { HSKIP--; } } }
  const k = OPENER; OPENER = null; render();
  if (!refocus(k)) { const h = $('#main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
function pushSheet() { try { history.pushState({ sheet: 1 }, ''); HIST = true; } catch (e) { HIST = false; } }
/** Entrada de folha sem folha (a página foi recarregada com a folha aberta, ou "avançar" depois de fechar): sai dela. */
function leaveDeadEntry() { HSKIP++; try { history.back(); } catch (e) { HSKIP--; } }
addEventListener('popstate', (ev) => {
  if (HSKIP > 0) { HSKIP--; if (!HSKIP) { const rw = HREPL; HREPL = false; if (started) syncHash(!rw); if (!$('#sheet').hidden && !HIST) pushSheet(); } return; } // o "voltar" pedido pelo app chegou; quem trocou de tela ou abriu outra folha nesse meio-tempo ganha a entrada agora
  if (!$('#sheet').hidden) { if (started && !hashIsView()) fromHash(); else closeSheet(true); return; } // "voltar" com a folha aberta fecha a folha; endereço trocado é com fromHash
  if (ev.state?.sheet) { leaveDeadEntry(); return; } // "avançar" até a entrada de uma folha já fechada: não há o que mostrar
  fromHash();
});
// Recarregou com a folha aberta: o histórico ficou com a entrada da folha, mas a folha não volta. Sem isto, o primeiro
// "voltar" não faria nada visível (entrada morta).
try { if (history.state?.sheet) leaveDeadEntry(); } catch (e) { /* sem histórico */ }
const focusables = () => [...document.querySelectorAll('#sheet button, #sheet input, #sheet select, #sheet textarea, #sheet summary')].filter((el) => !el.disabled && el.offsetParent !== null && (el.tagName === 'SUMMARY' || !el.closest('details:not([open])'))); // com "Mais opções" fechado, o que está dentro não entra na volta do Tab
/** Rodapé das folhas de edição: Salvar e, se o item já existe, Apagar com a confirmação ali mesmo. */
const saveFoot = (del, label = 'Salvar') => `<div class="normal stack tight"><button class="btn primary block" type="submit">${label}</button>${del ? `<div class="extra">${del.more || ''}<button type="button" class="btn sm danger" data-a="askdel">${del.label || 'Apagar'}</button></div>` : ''}</div>${del ? `<div class="confirm" hidden><p><b>${del.q}</b>${del.note ? ` ${del.note}` : ''}</p><div class="acts"><button type="button" class="btn" data-a="canceldel">Cancelar</button><button type="button" class="btn danger" data-a="${del.a}">${del.label || 'Apagar'}</button></div></div>` : ''}`;
/** Validação: a mensagem vai embaixo do campo, com role="alert". rules: [[seletor, está certo?, mensagem]]. `root`: onde está o formulário. */
function valid(rules, root = '#sheet') {
  document.querySelectorAll(`${root} .ferr`).forEach((p) => p.remove());
  document.querySelectorAll(`${root} [aria-invalid]`).forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
  let first = null;
  for (const [sel, ok, msg] of rules) {
    const el = $(sel); if (ok || !el) continue; const rec = el.closest('details'); if (rec) rec.open = true; // o erro nunca fica escondido em "Mais opções"
    if (!el.id) el.id = `fld-${Math.random().toString(36).slice(2, 8)}`;
    const p = document.createElement('p'); p.className = 'ferr'; p.id = `${el.id}-err`; p.setAttribute('role', 'alert'); p.textContent = msg;
    el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id); (el.closest('[data-errbox]') || el.parentElement).append(p); first ||= el;
  }
  if (first) hideDoneToast(); // "Valor salvo." de antes não fica na tela ao lado do erro de agora
  first?.focus(); if (first && root === '#main') document.getElementById(`${first.id}-err`)?.scrollIntoView({ block: 'nearest' }); // o foco mostra o campo; o aviso embaixo dele também tem de aparecer
  return !first;
}
const gChips = (sel) => `<div class="chips" role="radiogroup" aria-label="Grupo">${groups().map((g) => `<button type="button" class="chip ${sel === g.id ? 'on' : ''}" data-a="pickg" data-id="${esc(g.id)}" role="radio" aria-checked="${sel === g.id}"><i class="dot" style="--c:var(${gc(g.c)})"></i>${esc(g.name)}</button>`).join('')}</div>`;
const checkRow = (a, on, label) => `<button type="button" class="check-row" data-a="${a}" role="checkbox" aria-checked="${!!on}"><i class="check" aria-hidden="true">${on ? '✓' : ''}</i><span>${label}</span></button>`;

/* lançamento (gasto ou entrada extra) */
function openEntry(e = {}) { SH = { kind: 'entry', e: { id: null, d: today(), v: 0, g: groups()[0].id, n: '', t: 'out', parc: false, q: 2, ...e } }; drawEntry(entryLocked(SH.e) ? '#e-n' : '#e-v'); } // compra travada: o foco vai para a anotação, que é o que dá para mudar
const parcHint = (tot, n, d, day) => {
  const r = tot > 0 && n > 1 && isDate(d) ? installmentPurchase({ total: tot, n, d, day, newId: () => 'x' }) : null; if (!r) return 'Digite o valor total da compra e em quantas vezes.';
  const a = r.entry.v, b = r.fixed.v, w = weekStart(d, C().ws) === weekStart(today(), C().ws) ? 'nesta semana' : 'na semana da compra';
  return `${a === b ? `${n} parcelas de ${brl(b)}.` : `${n} parcelas: a primeira de ${brl(a)} e ${n === 2 ? 'a outra' : 'as outras'} de ${brl(b)}.`} A primeira entra ${w}; ${n === 2 ? 'a outra vai' : 'as outras vão'} para Contas.`;
};
/** A data como a pessoa fala: "Hoje, terça", "Ontem, segunda", "Sexta, 18 dez". */
const diaChip = (k) => { if (!isDate(k)) return 'Escolher o dia'; const t = today(), n = WDF[pkey(k).getDay()]; return k === t ? `Hoje, ${n}` : k === addDays(t, -1) ? `Ontem, ${n}` : k === addDays(t, 1) ? `Amanhã, ${n}` : `${cap(n)}, ${dmy(k)}`; };
function drawEntry(focus = '') {
  const e = SH.e, ask = SH.ask, inn = e.t === 'in', canParc = !e.id && !e.pid && !inn, lock = entryLocked(e), parc = canParc && e.parc; // compra parcelada: só anotação e grupo mudam
  const nota = e.nota || lock || !!e.n;
  // À vista: valor, data e "É entrada extra". Recolhidos: a anotação e "Parcelar". "Quanto custou?" (e.pid) é sempre um gasto e a
  // compra parcelada não muda de tipo: nesses dois casos "É entrada extra" não aparece.
  sheet({ cls: 'lan', title: lock ? 'Editar compra parcelada' : e.id ? 'Editar lançamento' : e.pid ? 'Quanto custou?' : inn ? 'Quanto entrou?' : 'Quanto você gastou?', form: 'entry', focus, body: `
    ${lock ? '<div class="banner" id="e-lock">Compra parcelada: o valor e a data ficam travados, porque as parcelas em Contas dependem deles. Aqui dá para mudar a anotação e o grupo. Para mudar o resto, apague a compra e lance de novo.</div>' : ''}
    <div data-errbox><label class="amt ${lock ? 'ro' : ''}"><small aria-hidden="true">R$</small><input id="e-v" aria-label="${lock ? 'Valor da 1ª parcela' : parc ? 'Valor total da compra' : 'Valor'} em reais" inputmode="decimal" placeholder="0,00" value="${inVal(e.v)}" autocomplete="off" ${lock ? 'readonly aria-describedby="e-lock"' : e.sp ? 'aria-describedby="e-sp"' : ''}></label></div>
    ${e.sp ? `<p class="small muted" id="e-sp">Valor informado no Manga: ${brl(e.sp)}. Confira com a nota antes de salvar.</p>` : ''}
    <div class="line" data-errbox><label class="chip data ${lock ? 'ro' : ''}">${IC.cal}<span id="e-dl" aria-hidden="true">${diaChip(e.d)}</span>${lock ? '' : IC.down}<input id="e-d" type="date" aria-label="Dia" ${dAttr()} value="${esc(e.d)}" ${lock ? 'readonly aria-describedby="e-lock"' : ''}></label>${e.pid || lock ? '' : `<button type="button" class="chip tog ${inn ? 'on' : ''}" id="e-in" data-a="etype" data-t="${inn ? 'out' : 'in'}" role="switch" aria-checked="${inn}">É entrada extra</button>`}</div>
    ${inn ? '<p class="small muted">Entrada extra é dinheiro que não é a renda do mês: um presente, uma venda, um reembolso. Ela aumenta o que sobra na semana.</p>' : `<div><p class="lbl">Com o quê?</p>${gChips(e.g)}</div>`}
    ${lock ? '' : `<div class="abas">${parc || e.n ? '' : `<button type="button" class="opt2" data-a="enota" aria-expanded="${!!nota}">Anotar${IC.down}</button>`}${canParc ? `<button type="button" class="opt2" data-a="eparc" aria-expanded="${!!parc}">Parcelar${IC.down}</button>` : ''}</div>`}
    ${nota || parc ? `<label class="field">${parc ? 'O que é' : 'Anotação'}<input class="inp" id="e-n" value="${esc(e.n)}" maxlength="80" placeholder="${parc ? 'ex.: geladeira' : 'opcional'}"></label>` : ''}
    ${parc ? `<div class="grid2"><label class="field">Em quantas vezes?<input class="inp" id="e-q" type="number" inputmode="numeric" min="2" max="420" value="${int(e.q) || ''}"></label><label class="field">Dia do vencimento<input class="inp" id="e-dia" type="number" inputmode="numeric" min="1" max="31" value="${int(e.dia) || (isDate(e.d) ? pkey(e.d).getDate() : '')}"></label></div><p class="small muted" id="e-ph">${parcHint(e.v, e.q, e.d, e.dia)}</p>` : ''}`,
  foot: ask ? `<div class="banner warn" role="alert"><span>Parece ser a conta <b>${esc(ask.name)}</b>, que vence ${relDate(ask.due)}. Ela já saiu da renda do mês: lançar de novo conta o mesmo dinheiro duas vezes.</span></div><button type="button" class="btn primary block" data-a="fixpay">Marcar ${esc(ask.name)} como paga</button><button type="button" class="btn block" data-a="fixno">Lançar mesmo assim</button>`
    : saveFoot(e.id ? (lock ? { a: 'delentry', label: 'Apagar a compra', q: 'Apagar esta compra parcelada?', note: 'Saem este lançamento e as parcelas que estão em Contas.' } : { a: 'delentry', q: 'Apagar este lançamento?' }) : null) });
}
const entryLocked = (e) => !!e.id && purchaseLocked(allEntries(), S.fixed.items, e);
/** Grava os dois lados de uma compra parcelada depois de editPurchase (logic.js). */
function putPurchase(r) {
  const m = month(mkey(r.entry.d)), i = m.entries.findIndex((x) => x.id === r.entry.id);
  if (i >= 0) m.entries[i] = r.entry; S.fixed.items = setFixed(ctx(), r.fixed, today());
  save(`m-${mkey(r.entry.d)}`, 'fixed');
}
// Valor e inteiros são lidos pelas funções únicas de logic.js (moneyField, parseTimes, parseDay): nada de adivinhar.
function readEntry() { const e = SH.e; e.v = money($('#e-v').value); e.d = $('#e-d').value || today(); if ($('#e-n')) e.n = $('#e-n').value.trim(); if ($('#e-q')) { e.q = parseTimes($('#e-q').value) ?? 0; const dia = parseDay($('#e-dia').value); e.dia = dia === pkey(e.d).getDate() ? 0 : dia ?? 0; } }
function commitEntry() {
  if (entryLocked(SH.e)) { // compra parcelada: valor, data e parcelas não mudam por aqui
    const r = editPurchase(allEntries(), S.fixed.items, SH.e, { name: $('#e-n').value, g: SH.e.g });
    if (!valid([['#e-n', $('#e-n').value.replace(/\(1 de \d+\)\s*$/, '').trim(), 'Informe o nome.']]) || !r) return;
    putPurchase(r); closeSheet(); toast('Compra atualizada.'); return;
  }
  readEntry(); const e = SH.e, parc = !e.id && !e.pid && e.t !== 'in' && e.parc;
  const a = moneyField($('#e-v').value), bad = parc && !a.err ? installmentProblem({ total: a.v, n: e.q, d: e.d }) : null, at = (f) => (bad?.field === f ? bad.msg : '');
  const vazio = a.err === 'Informe o valor.' || a.err === 'Informe um valor maior que zero.';
  if (!valid([['#e-v', !a.err && !at('v'), vazio ? 'Digite um valor para salvar.' : a.err || at('v')], ['#e-d', dateOk(e.d) && !at('d'), isDate(e.d) && !dateOk(e.d) ? dateMsg() : 'Informe uma data que exista.'], ['#e-n', !parc || e.n, 'Informe o nome.'], ['#e-q', !at('n'), at('n')], ['#e-dia', !parc || parseDay($('#e-dia').value) != null, 'O dia vai de 1 a 31.']])) return;
  if (parc) { // compra parcelada: a 1ª parcela sai da semana; as outras viram uma parcela em Contas (a conta está em logic.js)
    const r = installmentPurchase({ total: e.v, n: e.q, d: e.d, name: e.n, g: e.g, day: e.dia, newId: uid }); if (!r) { valid([['#e-v', false, 'Digite um valor para salvar.']]); return; }
    month(mkey(e.d)).entries.push(r.entry); if (r.fixed) S.fixed.items = setFixed(ctx(), r.fixed, today());
    save(`m-${mkey(e.d)}`, 'fixed'); S.week = e.d; closeSheet(); toast(`1ª de ${e.q} parcelas lançada. ${e.q === 2 ? 'A outra está' : 'As outras estão'} em Contas.`); return;
  }
  if (!e.id && !e.pid && e.t !== 'in' && !e.asked) { // conta que já é fixa: lançar de novo contaria duas vezes
    const hit = matchFixed({ d: e.d, v: e.v, dir: 'out', desc: e.n || grp(e.g).name }, S.fixed.items, new Set(), { alias: C().fixAlias });
    if (hit && !hit.paid) { SH.ask = hit; drawEntry(); $('#sheet [data-a="fixpay"]')?.focus(); return; }
  }
  const row = { id: e.id || uid(), d: e.d, v: e.v, g: e.t === 'in' ? '' : e.g, n: e.n, t: e.t === 'in' ? 'in' : 'out' };
  if (e.plan) row.plan = e.plan; if (e.x) row.x = 1; if (e.inst) row.inst = e.inst; if (e.buy) row.buy = e.buy;
  Object.assign(row, camposDoBanco(e)); // editar não corta a ligação com o banco: "do banco", "pendente" e o Desfazer continuam (A2)
  const ensina = e.id ? grupoEnsinado(allEntries().find((x) => x.id === e.id), row) : null; // trocar o grupo de um lançamento criado pelo banco ensina a descrição
  if (e.id && e.ym && e.ym !== mkey(e.d)) { month(e.ym).entries = month(e.ym).entries.filter((x) => x.id !== e.id); saveMonth(e.ym); }
  const m = month(mkey(row.d)), i = m.entries.findIndex((x) => x.id === row.id);
  if (i >= 0) m.entries[i] = row; else m.entries.push(row);
  saveMonth(mkey(row.d));
  // Só agora, com o valor salvo, a tarefa é concluída no Aranda: abrir "Feito" e desistir não mexe na rotina.
  if (e.pid) { const p = planOf(e.pid); if (p) { p.entry = row.id; save('plan'); if (p.src === 'aranda' && !p.done && !p.gone) finishTodo(p.ref); } }
  if (row.plan === 'manga' && syncMarket()) save('plan'); // uma ida lançada (ou corrigida) muda o histórico: as previstas acompanham
  if (ensina) { const c = S.cfg || (S.cfg = newCfg()); c.rules = tidyRules(learnAll(c.rules, { [ensina.k]: ensina.g }), { today: today() }); save('cfg'); }
  ofRever(); // o que espera na fila do banco e é este mesmo gasto vira a pergunta "é o mesmo?", fora da conta do livre
  S.week = row.d; closeSheet(); toast(ensina ? `Grupo trocado. O Real lembra: os próximos com essa descrição entram em ${grp(ensina.g).name}.` : row.t === 'in' ? 'Entrada registrada.' : 'Gasto registrado.');
}

/* planejado: atividade com custo (cria a tarefa no Aranda), custo numa tarefa existente, ou ida ao mercado */
function openPlan(p = {}) { SH = { kind: 'plan', p: { id: null, src: 'aranda', name: '', d: today(), v: 0, g: 'lazer', toAranda: true, ...p } }; if (!groups().some((g) => g.id === SH.p.g)) SH.p.g = groups()[0].id; drawPlan(SH.p.ref || SH.p.id ? '#p-v' : ''); }
function drawPlan(focus = '') {
  const p = SH.p, isNew = !p.id && !p.ref, lock = p.src !== 'livre' && !isNew;
  sheet({ cls: 'lan', title: p.id ? 'Editar plano' : p.ref ? 'Quanto vai custar?' : 'Novo plano', form: 'plan', focus, body: `
    <label class="field">O que é?<input class="inp" id="p-n" value="${esc(p.name)}" maxlength="200" placeholder="Ex.: Cinema com a turma" ${lock ? 'readonly' : ''}></label>
    <div class="grid2">${campoRs('p-v', 'Quanto custa?', p.v)}<label class="field">Quando?<input class="inp" id="p-d" type="date" ${dAttr()} value="${esc(p.d)}" ${lock ? 'readonly' : ''}></label></div>
    ${gChips(p.g)}
    ${isNew ? checkRow('toaranda', p.toAranda, 'Criar também como tarefa no Aranda') : p.src === 'aranda' ? '<p class="small muted">O nome e a data vêm da tarefa no Aranda: mude por lá e o Real acompanha.</p>' : p.src === 'manga' ? '<p class="small muted">A data vem da lista de compras do Manga. O valor é uma estimativa que você pode ajustar.</p>' : ''}`,
  foot: saveFoot(p.id ? (p.src === 'livre' ? { a: 'delplan', q: 'Apagar este plano?' } : { a: 'delplan', label: 'Tirar o custo', q: 'Tirar o custo deste item?', note: p.src === 'aranda' ? 'A tarefa continua no Aranda.' : 'A lista de compras continua no Manga.' }) : null) });
}
const readPlan = () => { const p = SH.p; p.name = $('#p-n').value.trim(); p.v = Math.max(0, money($('#p-v').value)); p.d = $('#p-d').value || today(); };
async function commitPlan() {
  const sh = SH; if (sh.busy) return; // já está esperando o Aranda: o segundo toque não cria outra tarefa
  readPlan(); const p = sh.p; let warn = ''; const cost = moneyField($('#p-v').value, { min: 0, empty: 0 }); // custo: vazio vale zero; negativo não existe
  const locked = p.src !== 'livre' && (p.id || p.ref); // data que vem do Aranda ou do Manga não é conferida aqui
  if (!valid([['#p-v', !cost.err, cost.err], ['#p-n', p.name, 'Informe o nome.'], ['#p-d', locked ? isDate(p.d) : dateOk(p.d), isDate(p.d) && !locked ? dateMsg() : 'Informe uma data que exista.']])) return;
  if (p.id) { const it = S.plan.items.find((x) => x.id === p.id); if (p.src === 'manga' && it.v !== p.v) it.adj = 1; // ida ao mercado com valor ajustado à mão: deixa de acompanhar o valor típico
    Object.assign(it, { v: p.v, g: p.g, ...(p.src === 'livre' ? { name: p.name, d: p.d } : {}) }); }
  else {
    const item = { id: uid(), src: 'livre', name: p.name, d: p.d, v: p.v, g: p.g };
    if (p.ref) Object.assign(item, { src: 'aranda', ref: p.ref });
    else if (p.toAranda) {
      // Espera o Aranda responder com a folha travada (botão desativado e aria-busy): nada de tarefa em dobro.
      sh.busy = true; const b = $('#sheet button[type="submit"]'); if (b) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
      try { const t = await createTodo(p.name, p.d); Object.assign(item, { src: 'aranda', ref: t.id }); } catch (e) { warn = 'Salvo no Real. A tarefa não foi criada no Aranda: sem conexão agora.'; }
      sh.busy = false;
    }
    S.plan.items.push(item);
  }
  save('plan'); S.week = p.d < today() ? today() : p.d;
  if (SH === sh) closeSheet(); else if (!SH) render(); // a folha pode ter sido fechada enquanto o Aranda respondia: o plano fica salvo do mesmo jeito
  if (warn) toast(warn);
}

/* "Mudar o dia" de um plano vencido que é só do Real (o do Aranda e o do Manga mudam lá) */
function openDay(id) { const p = planOf(id); if (!p || p.src !== 'livre') return; SH = { kind: 'day', id }; sheet({ cls: 'lan', title: 'Mudar o dia', form: 'day', body: `<p class="small muted">${esc(p.name)}. Se o dia novo cair em outra semana, o valor vai junto.</p><label class="field">Novo dia<input class="inp" id="pd-d" type="date" min="${today()}" max="${dMax()}" value="${today()}"></label>`, foot: '<button class="btn primary block" type="submit">Salvar</button>' }); }
function commitDay() {
  const p = planOf(SH.id), d = $('#pd-d').value; if (!p) { closeSheet(); return; }
  if (!valid([['#pd-d', dateOk(d) && d >= today(), 'Escolha hoje ou um dia depois.']])) return;
  const era = p.d; p.d = d; save('plan'); closeSheet(); toast(`Ficou para ${relDate(d)}.`, undo(() => { p.d = era; save('plan'); }));
}

/* contas (nos dados, `fixed`) */
/** Campo de dinheiro das folhas, com o R$ dentro. */
const campoRs = (id, rot, v, attrs = '') => `<label class="field" data-errbox><span id="${id}-l">${rot}</span><span class="rsin"><small aria-hidden="true">R$</small><input class="inp" id="${id}" aria-labelledby="${id}-l" inputmode="decimal" value="${inVal(v)}" placeholder="0,00" autocomplete="off" ${attrs}></span></label>`;
const recolhe = (rot, corpo) => `<details class="mais" ${SH.more ? 'open' : ''}><summary class="opt2">${rot}<span aria-hidden="true">${IC.next}</span></summary><div class="stack tight">${corpo}</div></details>`;
/** "O dinheiro das semanas diminui uns R$ 104 por semana até o fim de janeiro. Depois, uns R$ 78." Um pedaço por trecho de mudaSemanas. */
function efeitoTxt(depois, limite = '') {
  if (!ready()) return '';
  const m = mudaSemanas(ctx(), depois, today(), limite), tem = (v) => Math.abs(v) >= 1, uns = (v) => `uns <b>${v > 0 ? sai(v) : rs(-v)}</b>`, verbo = (v) => (v > 0 ? 'diminui' : 'aumenta');
  const nada = (v) => (v ? 'quase não muda' : 'não muda');
  // Trechos vizinhos com o mesmo valor (menos de R$ 1 de diferença por semana) viram um só.
  const ts = m.trechos.reduce((l, x) => { const u = l.at(-1); if (u && Math.abs(u.v - x.v) < 1 && tem(u.v) === tem(x.v)) u.ate = x.ate; else l.push({ ...x }); return l; }, []);
  if (!ts.some((x) => tem(x.v))) return '';
  const now = mkey(today()), hoje = m.so && ts[0].ate === now, ate = (x) => (!x.ate ? '' : x.ate === now ? ` até o fim de ${mesNome(now)}` : ` até ${mesNome(x.ate)}`), out = [];
  const i0 = ts.findIndex((x) => tem(x.v)), [x0, ...resto] = ts.slice(i0);
  if (!i0 && hoje) out.push(`O dinheiro desta semana ${verbo(x0.v)} ${uns(x0.v)}.`);
  else out.push(`${i0 ? `A partir de ${mesNome(x0.ym)}, o` : 'O'} dinheiro das semanas ${verbo(x0.v)} ${uns(x0.v)} por semana${ate(x0)}.`);
  let era = x0.v;
  for (const x of resto) { out.push(tem(x.v) ? `Depois, ${x.v * era > 0 ? '' : `${verbo(x.v)} `}${uns(x.v)} por semana${ate(x)}.` : !i0 && hoje && x === resto[0] && !x.ate ? `As outras ${x.v ? 'quase não mudam' : 'não mudam'}.` : `Depois, ${nada(x.v)}${ate(x)}.`); era = x.v; }
  // A semana de hoje começou no mês passado: só os dias deste mês contam.
  if (!i0 && !m.so && Math.abs(m.agora - x0.v) >= 1) out.push(tem(m.agora) ? `Nesta semana, ${uns(m.agora)}.` : `Esta semana ${nada(m.agora)}.`);
  return out.join(' ');
}
/** O mês em que a troca da conta já mostra o efeito definitivo: as duas versões já começaram e, se mudou a forma, as parcelas acabaram. */
function mesDefinitivo(row) {
  const was = S.fixed.items.find((x) => x.id === row.id), fim = (f) => (f?.kind === 'parcela' && isYm(f.first) && f.n >= 1 ? addMonths(f.first, f.n) : '');
  return [row.first, was?.first, ...(was && (was.kind !== row.kind || fim(was) !== fim(row)) ? [fim(was), fim(row)] : [])].reduce((a, x) => (isYm(x) && x > a ? x : a), '');
}
function openFixed(f = {}) { SH = { kind: 'fixed', f: { id: null, kind: 'conta', name: '', v: 0, day: 0, first: mkey(today()), n: 0, off: false, ...f } }; drawFixed(f.id ? '' : '#f-n'); }
const fixedLocked = (f) => !!f.id && purchaseLocked(allEntries(), S.fixed.items, f);
/** A pergunta das parcelas: conta nova que começa agora pergunta quantas FALTAM; a que já começou guarda o total. */
const parcTxt = (f) => (!f.id && f.first === mkey(today()) ? 'Quantas parcelas faltam?' : 'Quantas parcelas ao todo?');
function fixedRow(f) {
  const row = { id: f.id || uid(), kind: f.kind, name: f.name, v: f.v, day: f.day, first: f.first, off: !!f.off, paid: f.paid || {} }; if (f.kind === 'parcela') row.n = f.n; if (f.task) row.task = f.task; if (f.pv && f.kind !== 'parcela') { row.pv = f.pv; if (f.pf) row.pf = f.pf; } // valor pago por mês e o dia em que chegou, vindos do banco (payFixed)
  // Parcela criada por compra parcelada (installmentPurchase): mantém o que a conta precisa; mudou o valor, a primeira deixa de ser diferente.
  const was = S.fixed.items.find((x) => x.id === row.id); if (was && row.kind === 'parcela') { if (was.inWeek) row.inWeek = true; if (was.buy) row.buy = was.buy; if (was.total != null && was.v === row.v && was.n === row.n) { row.total = was.total; if (was.v1 != null) row.v1 = was.v1; } }
  return row;
}
/** O que a conta vai fazer, dito enquanto se digita. Vazio enquanto falta valor, dia ou parcelas. */
function fixedHint() {
  const f = SH.f, p = f.kind === 'parcela', now = mkey(today()); if (fixedLocked(f) || !(f.v > 0) || moneyField($('#f-v').value).err || !(f.day >= 1) || (p && !(f.n >= 1)) || (p ? !ymInRange(f.first, today()) : f.first && !ymInRange(f.first, today()))) return '';
  const row = fixedRow(f), txt = [p ? `A última cai em <b>${mesNome(addMonths(f.first, f.n - 1))}</b>.` : '', !f.id && !f.off ? `Entra nas contas a partir de ${mesNome(f.first && f.first > now ? f.first : now)}.` : '', efeitoTxt({ ...ctx(), fixed: setFixed(ctx(), row, today()) }, mesDefinitivo(row))];
  return txt.filter(Boolean).join(' ');
}
function drawFixed(focus = '') {
  const f = SH.f, lock = fixedLocked(f), p = f.kind === 'parcela', ro = lock ? 'readonly aria-describedby="f-lock"' : ''; // compra parcelada: só nome e dia do vencimento mudam
  const inicio = `<label class="field">${p ? 'Mês da primeira parcela' : 'Vale a partir de'}<input class="inp" id="f-f" type="month" value="${esc(f.first || '')}" ${ro}></label>`;
  sheet({ cls: 'lan', focus, title: f.id ? (lock ? 'Editar compra parcelada' : 'Editar conta') : 'Nova conta', form: 'fixed', body: `
    ${lock ? '<div class="banner" id="f-lock">Aqui dá para mudar o nome e o dia do vencimento. O valor e as parcelas ficam travados, porque a 1ª parcela já foi lançada na semana da compra. Para mudar o resto, apague a compra e lance de novo.</div>' : ''}
    <label class="field">Nome<input class="inp" id="f-n" value="${esc(f.name)}" maxlength="60" placeholder="Ex.: Internet" autocomplete="off"></label>
    <div class="grid2">${campoRs('f-v', p ? 'Quanto por parcela?' : 'Quanto por mês?', f.v, ro)}<label class="field">Vence em que dia?<input class="inp" id="f-d" type="number" inputmode="numeric" min="1" max="31" value="${int(f.day) || ''}"></label></div>
    ${lock ? '' : `<div class="line" role="radiogroup" aria-label="Como ela se repete"><button type="button" class="chip ${p ? '' : 'on'}" data-a="fkind" data-k="conta" role="radio" aria-checked="${!p}">Todo mês</button><button type="button" class="chip ${p ? 'on' : ''}" data-a="fkind" data-k="parcela" role="radio" aria-checked="${p}">Tem número de parcelas</button></div>`}
    ${p ? `<label class="field"><span id="f-ql">${parcTxt(f)}</span><input class="inp" id="f-q" type="number" inputmode="numeric" min="1" max="420" value="${int(f.n) || ''}" ${ro}></label>` : ''}
    <p class="result" id="f-res" aria-live="polite"></p>
    ${lock ? inicio : recolhe('Mais opções', `${inicio}${p ? '' : checkRow('fass', f.kind === 'assinatura', 'É uma assinatura')}${f.id && !p ? checkRow('foff', f.off, 'Pausada: não entra no mês') : ''}`)}`,
  foot: saveFoot(f.id ? (lock ? { a: 'delfixed', label: 'Apagar a compra', q: 'Apagar esta compra parcelada?', note: 'Saem as parcelas e o lançamento da 1ª parcela, que está na semana da compra.' } : { a: 'delfixed', q: 'Apagar esta conta?' }) : null) });
  $('#f-res').innerHTML = fixedHint();
}
function readFixed() { const f = SH.f; SH.more = !!$('#sheet details')?.open; f.name = $('#f-n').value.trim(); f.v = money($('#f-v').value); f.day = parseDay($('#f-d').value) ?? 0; f.first = $('#f-f').value || ''; if ($('#f-q')) f.n = parseIntIn($('#f-q').value, 1, 420) ?? 0; }
function commitFixed() {
  if (fixedLocked(SH.f)) { // compra parcelada: valor, primeira parcela e número de parcelas não mudam por aqui
    const day = parseDay($('#f-d').value), name = $('#f-n').value.trim();
    if (!valid([['#f-n', name, 'Dê um nome para a conta.'], ['#f-d', day != null, 'O dia vai de 1 a 31.']])) return;
    const r = editPurchase(allEntries(), S.fixed.items, SH.f, { name, day }); if (!r) return;
    putPurchase(r); closeSheet(); toast('Compra atualizada.'); return;
  }
  readFixed(); const f = SH.f, fv = moneyField($('#f-v').value);
  if (!valid([['#f-n', f.name, 'Dê um nome para a conta.'], ['#f-v', !fv.err, fv.err], ['#f-d', f.day >= 1, 'O dia vai de 1 a 31.'], ['#f-q', f.kind !== 'parcela' || f.n >= 1, 'Diga um número de 1 a 420.'], ['#f-f', f.kind === 'parcela' ? ymInRange(f.first, today()) : !f.first || ymInRange(f.first, today()), isYm(f.first) ? `Informe um mês entre ${+today().slice(0, 4) - 35} e ${+today().slice(0, 4) + 5}.` : f.kind === 'parcela' ? 'Informe o mês da primeira parcela.' : 'Informe um mês que exista (AAAA-MM).']])) return;
  const row = fixedRow(f);
  S.fixed.items = setFixed(ctx(), row, today()); save('fixed'); closeSheet();
}

/* aviso de saída com alteração por enviar: `n` nesta aba, `fora` em outras abas (ver pendingElsewhere, logic.js) */
function askLeave(n, fora, grew = false) {
  SH = { kind: 'msg', out: { n, fora } };
  const oque = fora ? (n ? 'Há alterações, nesta aba e em outra aba do Real, que ainda não foram' : fora === 1 ? 'Há uma alteração em outra aba do Real que ainda não foi' : `Há ${int(fora)} alterações em outra aba do Real que ainda não foram`) : n === 1 ? 'Há uma alteração que ainda não foi' : `Há ${int(n)} alterações que ainda não foram`;
  sheet({ title: 'Sair sem enviar?', focus: '#sheet [data-a="close"].btn', body: `<div class="banner warn" role="alert">${grew ? 'Apareceu mais uma alteração enquanto este aviso estava aberto. ' : ''}${oque} para a conta. Sair apaga a cópia deste aparelho: o que não foi enviado se perde.</div><p class="small muted">${fora ? 'Sair aqui também sai da outra aba. ' : ''}Com internet, espere aparecer “Sincronizado” e saia depois. Para garantir, exporte os dados antes de sair.</p>`,
    foot: '<button type="button" class="btn primary block" data-a="close">Ficar</button><button type="button" class="btn danger block" data-a="logoutgo">Sair mesmo assim</button>' });
}

/* metas */
function openGoal(g = {}) { SH = { kind: 'goal', g: { id: null, name: '', target: 0, saved: 0, due: '', pm: 0, off: false, ...g }, more: !!g.id }; const x = SH.g;
  sheet({ cls: 'lan', focus: x.id ? '' : '#g-n', title: x.id ? 'Editar meta' : 'Nova meta', form: 'goal', body: `
    <label class="field">Para quê?<input class="inp" id="g-n" value="${esc(x.name)}" maxlength="60" placeholder="Ex.: Reserva de emergência" autocomplete="off"></label>
    <div class="grid2">${campoRs('g-t', 'Quanto quer juntar?', x.target)}${campoRs('g-p', 'Quanto por mês?', x.pm)}</div>
    <p class="result" id="g-res" aria-live="polite"></p>
    ${recolhe(x.id ? 'Guardado e prazo' : 'Já tenho algo guardado', `${campoRs('g-s', 'Quanto já tem?', x.saved)}<label class="field">Tem um prazo?<input class="inp" id="g-d" type="date" ${dAttr(30)} value="${esc(x.due || '')}"></label><p class="small muted">Com prazo e sem valor por mês, o Real divide o que falta pelos meses até lá.</p>`)}`,
  foot: saveFoot(x.id ? { a: 'delgoal', q: 'Apagar esta meta?', note: 'O valor guardado deixa de aparecer no Real.', more: `<button type="button" class="btn sm ghost" data-a="goaloff">${x.off ? 'Retomar a meta' : 'Pausar a meta'}</button>` } : null, x.id ? 'Salvar' : 'Criar meta') });
  $('#g-res').innerHTML = goalHint();
}
/** A meta como será gravada: os campos lidos e, por cima, o que goalSetSaved e o mês de nascimento pedem. */
function goalRow() {
  const tg = moneyField($('#g-t').value), sv = moneyField($('#g-s').value, { min: 0, empty: 0 }), pm = moneyField($('#g-p').value, { min: 0, empty: 0 }); // "já tem" e "por mês": vazio vale zero; negativo não
  const g = SH.g, row = { ...g, id: g.id || uid(), name: $('#g-n').value.trim(), target: tg.v, saved: sv.v, due: $('#g-d').value || '', pm: pm.v };
  // Trocar o "Já guardado" deixa a diferença no histórico da meta, como um Guardar ou Retirar (goalSetSaved, logic.js):
  // sem isso a parcela do mês era refeita e o livre mudava. A conta parte da meta gravada, não da que a folha abriu.
  const was = S.goals.items.find((x) => x.id === row.id);
  if (!sv.err) { if (was) Object.assign(row, goalSetSaved(was, row.saved, today())); else row.ini = mkey(today()); } // meta nova: o mês em que nasceu (a virada do mês não supõe nada para ela antes disso; ver monthShifts, logic.js)
  return { row, tg, sv, pm };
}
function goalHint() {
  const { row, tg, sv, pm } = goalRow(); if (tg.err || sv.err || pm.err || row.off || (row.due && !dateOk(row.due, 30))) return '';
  const e = goalEta(row, mkey(today()));
  if (e.state === 'done') return 'Você já tem o valor desta meta.';
  if (e.state === 'none') return '';
  const m = goalMonthly(row, mkey(today()));
  return [e.state === 'ym' ? `${row.pm > 0 ? 'Nesse ritmo você chega lá em' : `Guardando ${sai(m)} por mês, você chega lá em`} <b>${mesNome(e.ym)}</b>.` : `Nesse ritmo leva mais de ${int(e.years)} anos.`, efeitoTxt({ ...ctx(), goals: setGoal(ctx(), row, today()) })].filter(Boolean).join(' ');
}
function commitGoal() {
  const { row, tg, sv, pm } = goalRow(), ritmo = !!SH.g.id || pm.v > 0 || !!row.due || (!tg.err && row.saved >= row.target); // meta que já existe pode ficar sem ritmo; a nova pergunta
  if (!valid([['#g-n', row.name, 'Dê um nome para a meta.'], ['#g-t', !tg.err, tg.err], ['#g-p', !pm.err && ritmo, pm.err || 'Diga quanto dá para guardar por mês. Pode ser pouco.'], ['#g-s', !sv.err, sv.err], ['#g-d', !row.due || dateOk(row.due, 30), isDate(row.due) ? dateMsg(30) : 'Informe uma data que exista.']])) return;
  S.goals.items = setGoal(ctx(), row, today()); save('goals'); closeSheet();
}
/* Guardar e retirar são duas ações (seletor), sempre com valor positivo: o teclado do iPhone não tem sinal de menos. */
function openDeposit(g, mode = 'in') { if (!g) return; SH = { kind: 'dep', id: g.id, mode, v: mode === 'in' ? inVal(goalMonthRest(g, mkey(today()))) : '' }; drawDeposit('#d-v'); }
function drawDeposit(focus = '') {
  const g = S.goals.items.find((x) => x.id === SH.id), out = SH.mode === 'out';
  sheet({ cls: 'lan', title: `${out ? 'Retirar de' : 'Guardar em'} ${esc(g.name)}`, form: 'dep', focus, body: `
    <div class="seg" role="radiogroup" aria-label="Movimento"><button type="button" class="${out ? '' : 'on'}" data-a="dmode" data-t="in" role="radio" aria-checked="${!out}">Guardar</button><button type="button" class="${out ? 'on' : ''}" data-a="dmode" data-t="out" role="radio" aria-checked="${out}">Retirar</button></div>
    <div data-errbox><label class="amt"><small aria-hidden="true">R$</small><input id="d-v" aria-label="Valor, em reais" inputmode="decimal" placeholder="0,00" value="${esc(SH.v)}" autocomplete="off"></label></div>
    <p class="small muted">${(g.saved || 0) > 0 ? `Você já tem ${brl(g.saved)} nesta meta.` : 'Ainda não há nada guardado nesta meta.'}</p>`, foot: saveFoot(null, out ? 'Retirar' : 'Guardar') });
}

/* renda e grupos */
function openIncome() { SH = { kind: 'income', list: clone(rendas()) }; if (!SH.list.length) SH.list.push({ id: uid(), name: 'Salário', v: 0, day: 0 }); drawIncome(ready() ? '' : 'input[data-k="v"]'); }
function drawIncome(focus = '') {
  sheet({ cls: 'lan', title: 'Renda do mês', form: 'income', focus, body: `<p class="small muted">O valor líquido que entra todo mês. Entradas eventuais você lança na hora, como “entrada extra”.</p>
    ${SH.list.map((i, n) => `<div class="card flat"><label class="field">Nome<input class="inp" data-i="${n}" data-k="name" value="${esc(i.name)}" maxlength="40"></label><div class="grid2"><label class="field">Valor<input class="inp" data-i="${n}" data-k="v" inputmode="decimal" value="${inVal(i.v)}" placeholder="0,00" autocomplete="off"></label><label class="field">Dia em que cai<input class="inp" data-i="${n}" data-k="day" type="number" inputmode="numeric" min="1" max="31" value="${int(i.day) || ''}"></label></div>${SH.list.length > 1 ? `<div class="row end"><button type="button" class="btn sm danger" data-a="delincome" data-i="${n}">Remover</button></div>` : ''}</div>`).join('')}
    <button type="button" class="btn ghost" data-a="addincome">Outra renda</button>`, foot: saveFoot(null) });
}
function readIncome() { document.querySelectorAll('#sheet [data-k]').forEach((el) => { const i = SH.list[+el.dataset.i], k = el.dataset.k; if (!i || !['name', 'v', 'day'].includes(k)) return; i[k] = k === 'v' ? Math.max(0, money(el.value)) : k === 'day' ? parseDay(el.value) ?? 0 : el.value.trim(); }); }
function openGroup(id) { const g = groups().find((x) => x.id === id) || { id: '', name: '', c: `--g${(groups().length % 8) + 1}` }; SH = { kind: 'group', g: { ...g } };
  sheet({ title: g.id ? 'Editar grupo' : 'Novo grupo', form: 'group', body: `<label class="field">Nome<input class="inp" id="gr-n" value="${esc(g.name)}" maxlength="24"></label><div class="chips" id="gr-c" role="radiogroup" aria-label="Cor">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button type="button" class="chip ${g.c === `--g${n}` ? 'on' : ''}" data-a="gcolor" data-c="--g${n}" role="radio" aria-checked="${g.c === `--g${n}`}" aria-label="Cor ${n}"><i class="dot solo" style="--c:var(--g${n})"></i></button>`).join('')}</div>`,
    foot: saveFoot(g.id && !groupKeep(g) ? { a: 'delgroup', q: 'Apagar este grupo?', note: 'Os lançamentos dele passam a aparecer como Outros.' } : null) + (g.id && groupKeep(g) ? `<p class="small muted" id="gr-keep">${groupKeep(g)}</p>` : '') }); }
/** Por que um grupo não pode ser apagado ('' = pode). "Outros" é onde aparece o que era de um grupo apagado; e o Real precisa de pelo menos um grupo. */
const groupKeep = (g) => (groups().length < 2 ? 'Este é o único grupo e o Real precisa de pelo menos um. Para apagar este, crie outro antes.'
  : g.id === 'outros' ? `O grupo ${g.name === 'Outros' ? 'Outros' : `“${esc(g.name)}”`} não pode ser apagado: é nele que aparecem os lançamentos de grupos apagados. Dá para mudar o nome e a cor.` : '');

/* extrato */
function openImport(rows, name) { SH = { kind: 'imp', rows, name }; drawImport(); }
function drawImport() {
  const rows = SH.rows, on = rows.filter((r) => r.on && !r.invalida), dup = rows.filter((r) => r.dup).length, bad = rows.filter((r) => r.invalida).length;
  const doBanco = rows.filter((r) => r.banco && !r.on).length;
  const ent = on.filter((r) => !r.fix), fix = on.filter((r) => r.fix && !r.fix.paid), sum = ent.filter((r) => r.dir === 'out').reduce((a, r) => a + r.v, 0);
  // O botão diz só o que vira lançamento; as fixas que serão marcadas vão numa linha acima dele, fora da rolagem.
  const go = ent.length ? `Lançar ${ent.length} ${ent.length === 1 ? 'item' : 'itens'}${DOT}${brl(sum)}` : fix.length ? `Marcar ${fix.length} ${fix.length === 1 ? 'conta como paga' : 'contas como pagas'}` : 'Nada marcado';
  sheet({ title: 'Conferir extrato', full: true, focus: '#sheet [data-a="impck"]', body: `<p class="small muted">${rows.length} ${rows.length === 1 ? 'linha lida' : 'linhas lidas'}${dup ? `${DOT}${dup} já ${dup > 1 ? 'lançadas' : 'lançada'}` : ''}${doBanco ? `${DOT}${doBanco} que o banco já trouxe` : ''}${bad ? `${DOT}${bad} com problema, que ${bad > 1 ? 'não entram' : 'não entra'}` : ''}. Marque o que entra e acerte o grupo; o Real lembra a escolha na próxima vez.</p>
    <div class="list">${rows.map((r, i) => r.invalida ? `<div class="imp off bad"><button type="button" class="check" disabled role="checkbox" aria-checked="false" aria-label="Linha com problema, não entra: ${esc(r.desc || 'Sem descrição')}"></button><span class="li-t"><span class="nm">${esc(r.desc || 'Sem descrição')}</span><small class="txt"><span class="tag">não entra</span>${esc(r.invalida)}. Lance à mão, se for o caso.</small></span><span class="val">${r.v ? brl(r.v) : ''}</span></div>` : `<div class="imp ${r.on ? '' : 'off'}"><button type="button" class="check ${r.on ? 'on' : ''}" data-a="impck" data-i="${i}" role="checkbox" aria-checked="${!!r.on}" aria-label="Incluir: ${esc(r.desc || 'Sem descrição')}">${r.on ? '✓' : ''}</button><span class="li-t"><span class="nm">${esc(r.desc || 'Sem descrição')}</span><small>${bits(cap(dmy(r.d)), r.dup ? 'já lançado' : '', r.dir === 'in' ? 'entrada' : '', r.banco && !r.on && Object.hasOwn(JA_NO_BANCO, r.banco) ? JA_NO_BANCO[r.banco] : '')}</small></span><span class="val ${r.dir === 'in' ? 'in' : ''}">${r.dir === 'in' ? '+ ' : ''}${brl(r.v)}</span>
      ${r.fix ? `<div class="sec"><span class="tag ok">${r.fix.paid ? `✓ ${esc(r.fix.name)} já está paga` : `Marcar ${esc(r.fix.name)} como paga`}</span><button type="button" class="link" data-a="impnofix" data-i="${i}">Lançar mesmo assim</button></div>` : r.on && r.dir === 'out' ? `<select data-imp="${i}" aria-label="Grupo de ${esc(r.desc || 'Sem descrição')}">${groups().map((g) => `<option value="${esc(g.id)}" ${g.id === r.g ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>`,
  foot: `${ent.length && fix.length ? `<p class="small muted" id="imp-fx">${fix.length === 1 ? '1 conta será marcada como paga.' : `${fix.length} contas serão marcadas como pagas.`}</p>` : ''}<button type="button" class="btn primary block" data-a="impgo" ${ent.length || fix.length ? '' : 'disabled'}>${go}</button>` });
}
function commitImport() {
  // A regra está em importPlan (extrato.js): linha que paga uma fixa marca a fixa como paga e não vira lançamento.
  const c = S.cfg || (S.cfg = newCfg()); const r = importPlan(SH.rows, { groups: groups().map((g) => g.id), newId: uid, today: today() });
  const yms = new Set(r.entries.map((e) => mkey(e.d))); // importPlan só devolve lançamento com data que existe
  r.entries.forEach((e) => month(mkey(e.d)).entries.push(e));
  // learnAll junta o que foi aprendido (e cancela a marca de uma chave esquecida antes); tidyRules arruma o conjunto.
  c.rules = tidyRules(learnAll(c.rules, r.rules), { today: today() }); if (Object.keys(r.alias).length) c.fixAlias = tidyRules(learnAll(c.fixAlias, r.alias), { today: today(), alias: true });
  if (r.pay.length) S.fixed.items = payFixed(S.fixed.items, r.pay);
  save('cfg', ...(r.pay.length ? ['fixed'] : []), ...[...yms].map((y) => `m-${y}`)); ofRever(); closeSheet();
  const n = r.entries.length, k = r.pay.length;
  toast([n ? `${n} ${n === 1 ? 'lançamento importado' : 'lançamentos importados'}` : '', k ? `${k} ${k === 1 ? 'conta marcada como paga' : 'contas marcadas como pagas'}` : ''].filter(Boolean).join('\u00a0· ') || 'Nada a lançar.');
}

/* grupos lembrados (cfg.rules): o que a tela "Grupos lembrados" usa. As regras estão em extrato.js. */
/** [{ key, g, name }] em ordem alfabética: a descrição lembrada, o id do grupo e o nome dele. */
const rememberedRules = () => listRules(C().rules).map((r) => ({ ...r, name: grp(r.g).name }));
const redrawRules = () => { if (SH?.kind === 'rules') drawRules(); else if (!SH) render(); };
/** Esquece uma descrição lembrada: `map` é 'rules' (grupo) ou 'fixAlias' (fixa reconhecida). Com desfazer. */
function forgetRule(key, map = 'rules') {
  const c = S.cfg || (S.cfg = newCfg()), was = listRules(c[map]).find((r) => r.key === key)?.g; if (was == null) return;
  // A chave sai do mapa e fica só a marca sem texto (removeRule). Desfazer guarda de novo e cancela a marca (setRule).
  c[map] = removeRule(c[map], key, today()); save('cfg'); redrawRules();
  toast(map === 'rules' ? 'Grupo esquecido.' : 'Conta esquecida.', undo(() => { const x = S.cfg || c; x[map] = setRule(x[map], key, was); save('cfg'); if (SH?.kind === 'rules') drawRules(); }));
}
/** Esquece tudo o que a conferência do extrato aprendeu: grupos e fixas reconhecidas (com desfazer). */
function forgetAllRules() {
  const c = S.cfg || (S.cfg = newCfg()), pairs = (m) => Object.fromEntries(listRules(m).map((r) => [r.key, r.g])), was = { rules: pairs(c.rules), fixAlias: pairs(c.fixAlias) }; if (!Object.keys(was.rules).length && !Object.keys(was.fixAlias).length) return;
  c.rules = clearRules(c.rules, today()); c.fixAlias = clearRules(c.fixAlias, today()); save('cfg'); closeSheet(); if (!SH) render();
  toast('Todos os grupos lembrados foram esquecidos.', undo(() => { const x = S.cfg || c; x.rules = learnAll(x.rules, was.rules); x.fixAlias = learnAll(x.fixAlias, was.fixAlias); save('cfg'); }));
}
/** Folha "Grupos lembrados" (DESIGN.md, seção 13): o que está guardado, com apagar um a um e apagar tudo. */
function openRules() { SH = { kind: 'rules' }; drawRules(); }
function drawRules() {
  const rs = rememberedRules(), fx = rememberedFixed(), n = rs.length + fx.length;
  const row = (dot, key, sub, map) => `<div class="li">${dot}<span class="li-t"><span class="nm">${esc(key)}</span><small>${sub}</small></span><button type="button" class="btn sm" data-a="delrule" data-key="${esc(key)}" data-map="${map}" aria-label="Esquecer ${esc(key)}">Esquecer</button></div>`;
  sheet({ title: 'Grupos lembrados', focus: '#sheet [data-a="delrule"]', body: n ? `<p class="small muted">O Real usa estas descrições para sugerir o grupo na próxima conferência do extrato. Apagar não mexe nos lançamentos já feitos.</p>
    ${rs.length ? `<div class="list" id="rl-g">${rs.map((r) => row(`<i class="dot" style="--c:var(${gc(grp(r.g).c)})"></i>`, r.key, esc(r.name), 'rules')).join('')}</div>` : ''}
    ${fx.length ? `<h3 class="section-title">Contas reconhecidas</h3><div class="list" id="rl-f">${fx.map((r) => row('', r.key, r.name ? `Paga a conta ${esc(r.name)}` : 'Conta que não existe mais', 'fixAlias')).join('')}</div>` : ''}`
    : '<p class="none">Nenhuma descrição lembrada.</p>',
  foot: n ? `<div class="normal"><button type="button" class="btn danger block" data-a="askdel">Esquecer todos</button></div><div class="confirm" hidden><p><b>Esquecer todos os grupos lembrados?</b> O Real volta a sugerir o grupo só pelas palavras da descrição.</p><div class="acts"><button type="button" class="btn" data-a="canceldel">Cancelar</button><button type="button" class="btn danger" data-a="clearrules">Esquecer todos</button></div></div>` : '' });
}

/* fechamento da semana (DESIGN.md, seção 15.4). A conta está em closeWeek e reopenWeek (logic.js). */
function openClose(k) { const t = today(), w = isDate(k) ? weekInfo(ctx(), k, t) : null; if (!w || !(t > w.end) || w.closed) return; SH = { kind: 'close', k: w.start, to: 'next', goal: '' }; drawClose('', '#sheet .o'); }
/** "O que fazer com os R$ 87?": só para sobra. O que passou é resolvido em "Como ajeitar". */
function drawClose(err = '', focus = '') {
  if (err) hideDoneToast();
  const v = vistaDe(SH.k), gs = metas(), prox = addDays(v.start, 7) === weekStart(today(), C().ws), dest = prox ? 'esta semana' : 'a semana seguinte';
  const pouco = v.state !== 'sobra', os = pouco ? 'O que sobrou' : v.big === 1 ? `${brl0(1)}` : `Os ${brl0(v.big)}`;
  if (!SH.goal || !gs.some((g) => g.id === SH.goal)) SH.goal = gs[0]?.id || '';
  const opt = (to, title, sub, dis = false) => `<button type="button" class="o ${SH.to === to ? 'on' : ''}" data-a="closeto" data-t="${to}" role="radio" aria-checked="${SH.to === to}" ${dis ? 'disabled' : ''}><span class="r" aria-hidden="true"></span><span class="x"><span class="t">${title}</span><span class="d">${sub}</span></span></button>`;
  // Decisão 7 (OF-R6): o que veio do banco com data nesta semana e ainda espera o dono. Avisa antes: a resposta pode mudar o valor.
  const fq = ofOn() ? filaAoFechar(S.of, v.start, v.end) : null;
  const aviso = fq?.n ? `<div class="banner warn" id="cl-fila" role="status"><span><b>${fraseAoFechar(fq, brl)}</b> O valor pode mudar quando você responder.</span><span class="acts"><button type="button" class="btn sm" data-a="closefila">Conferir antes</button></span></div>` : '';
  sheet({ cls: 'lan', title: pouco ? 'O que fazer com o que sobrou?' : v.big === 1 ? `O que fazer com ${brl0(1)}?` : `O que fazer com os ${brl0(v.big)}?`, form: 'close', focus, body: `
    <p class="small muted">É o que sobrou da semana de ${esc(range(v.start, v.end))}.</p>${aviso}
    <div class="pick" role="radiogroup" aria-label="Destino do que sobrou">
      ${opt('next', `Levar para ${dest}`, pouco ? `Os centavos vão para ${dest}.` : `${cap(dest)} fica com <b>${brl0(v.big)}</b> a mais.`)}
      ${opt('goal', 'Guardar numa meta', gs.length ? `Vai para a meta ${esc(gs.find((g) => g.id === SH.goal).name)}.` : 'Você ainda não tem metas.', !gs.length)}
      ${SH.to === 'goal' && gs.length > 1 ? `<div class="chips" role="radiogroup" aria-label="Meta">${gs.map((g) => `<button type="button" class="chip ${SH.goal === g.id ? 'on' : ''}" data-a="closegoal" data-id="${esc(g.id)}" role="radio" aria-checked="${SH.goal === g.id}">${esc(g.name)}</button>`).join('')}</div>` : ''}
      ${opt('zero', 'Deixar no mês', `As semanas não mudam. ${os} ${pouco || v.big === 1 ? 'fica' : 'ficam'} para o fim do mês.`)}
      ${err ? `<p class="ferr" role="alert">${esc(err)}</p>` : ''}</div>`,
  foot: '<button class="btn primary block" type="submit">Fechar a semana</button>' });
}
/** Fecha a semana `k` com o destino `to`, avisa o que foi feito e deixa desfazer. Devolve se fechou. */
function fecha(k, to, gid = '') {
  const t = today(), prox = isDate(k) && addDays(weekStart(k, C().ws), 7) === weekStart(t, C().ws), dest = prox ? 'esta semana' : 'a semana seguinte';
  const r = closeWeek(ctx(), k, { to, goal: gid, today: t }); if (!r) return false;
  const c = S.cfg || (S.cfg = newCfg()); c.closes = r.closes; if (to === 'goal') S.goals.items = r.goals;
  save('cfg', ...(to === 'goal' ? ['goals'] : [])); if (SH) closeSheet(); else render();
  const n = inteiro(r.v), q = n === 0 ? 'Menos de R$\u00a01' : brl0(Math.abs(n)), s = Math.abs(n) > 1;
  const what = to === 'goal' ? `${q} ${s ? 'guardados' : 'guardado'} em ${S.goals.items.find((g) => g.id === gid)?.name || 'uma meta'}.` : to === 'next' && r.v > 0 ? `${q} ${s ? 'levados' : 'levado'} para ${dest}.` : to === 'next' && r.v < 0 ? `${q} ${s ? 'tirados' : 'tirado'} ${prox ? 'desta semana' : 'da semana seguinte'}.` : r.v > 0 ? 'O que sobrou fica no mês.' : 'As semanas não mudam.';
  toast(`Semana fechada. ${what}`, undo(() => reopen(k))); return true;
}
function commitClose() {
  const { k, to, goal } = SH;
  if (!fecha(k, to, goal)) drawClose(to === 'goal' && S.goals.items.some((g) => g.id === goal) ? 'Essa sobra faria o guardado da meta passar de R$ 9.999.999,99. Escolha outra meta ou outro destino.' : 'Não foi possível fechar esta semana.');
}
function reopen(k) { const r = reopenWeek(ctx(), k); if (!r) return false; (S.cfg || (S.cfg = newCfg())).closes = r.closes; S.goals.items = r.goals; save('cfg', 'goals'); return true; }

/* cópia de segurança */
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
/** As recusas de backup.js terminam em "Nada foi alterado."; onde a tela já diz isso, a frase sai para não repetir. */
const semNada = (m) => String(m || '').replace(/\s*Nada foi alterado\.\s*$/, '');
function openRestore(text) {
  const r = restaurar(text);
  if (!r.ok) { hideDoneToast(); SH = { kind: 'msg' }; sheet({ title: 'Não foi possível restaurar', body: `<div class="banner err" role="alert">${esc(semNada(r.erro))}</div><p class="small muted">Nada foi alterado no Real.</p>`, foot: '<button type="button" class="btn block" data-a="close">Fechar</button>' }); return; }
  const ms = Object.keys(r.docs).filter((id) => id.startsWith('m-')), n = ms.reduce((a, id) => a + (r.docs[id].entries || []).length, 0), when = r.feito && !Number.isNaN(Date.parse(r.feito)) ? new Date(r.feito).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  SH = { kind: 'restore', text };
  sheet({ title: 'Restaurar esta cópia?', body: `<p>${when ? `Cópia feita em ${when}. ` : ''}Tem ${n} ${n === 1 ? 'lançamento' : 'lançamentos'} em ${ms.length} ${ms.length === 1 ? 'mês' : 'meses'}, ${alive(r.docs.fixed?.items).length} contas e ${alive(r.docs.goals?.items).length} metas.</p>${r.docs.cfg ? '' : '<p id="rs-cfg">Esta cópia não traz a renda, os grupos nem os ajustes.</p>'}<div class="banner warn" id="rs-warn">${r.docs.cfg ? 'Restaurar troca tudo o que está no Real hoje, neste aparelho e na conta, pelo conteúdo da cópia.' : 'Restaurar troca os lançamentos, as contas, as metas e os planos que estão no Real hoje, neste aparelho e na conta, pelo conteúdo da cópia. A renda, os grupos e os ajustes ficam como estão hoje.'} Para guardar o estado atual, exporte os dados antes.</div>`,
    foot: '<button type="button" class="btn primary block" data-a="restorego">Restaurar</button><button type="button" class="btn block" data-a="close">Cancelar</button>', focus: '#sheet [data-a="close"].btn' });
}

/* ---------- banco (Open Finance pela Pluggy) ---------- */
// As regras (o que entra sozinho, o que vai para a fila, o que cada resposta ensina) estão em of.js; a conta e a ordem do
// que a tela mostra, em of-tela.js. Aqui fica só a ligação: buscar, guardar e desenhar. Tudo o que vem do banco passa por
// conferirResposta (of.js) antes de entrar na memória e por esc() antes de ir para a tela.
// OF é o que NÃO é guardado: a situação das conexões, o erro da última chamada e o que está aberto na tela.
const novoOF = () => ({ con: null, chave: null, erro: null, est: '', busy: false, tentou: 0, aberto: false, visto: 0, n: 0 });
let OF = novoOF();
const OFK = 'real:of-visto';
const ofOn = () => !!S.of?.ini;
const ofEstado = () => ({ cfg: C(), fixed: S.fixed.items, plan: S.plan.items, entries: allEntries(), of: S.of || {} });
/** Põe na memória o estado que of.js devolveu e guarda só os documentos que mudaram. */
function ofAdota(e) {
  const ids = [];
  if (!sameDoc(e.cfg, C())) { S.cfg = { ...C(), ...e.cfg }; ids.push('cfg'); }
  if (!sameDoc(e.fixed, S.fixed.items)) { S.fixed.items = e.fixed; ids.push('fixed'); }
  if (!sameDoc(e.plan, S.plan.items)) { S.plan.items = e.plan; ids.push('plan'); }
  const por = {}; for (const x of e.entries) (por[mkey(x.d)] ||= []).push(x);
  for (const ym of new Set([...Object.keys(S.months), ...Object.keys(por)])) { if (!isYm(ym)) continue; const novo = por[ym] || []; if (!sameDoc(novo, S.months[ym]?.entries || [])) { month(ym).entries = novo; ids.push(`m-${ym}`); } }
  if (!sameDoc(e.of, S.of)) { S.of = e.of; ids.push('of'); }
  save(...ids); return ids;
}
/** Depois de o dono lançar, editar ou apagar à mão (ou por arquivo): a fila revê quem virou possível duplicado (casarFila, em of.js). Devolve se mudou. */
function ofRever() { if (!ofOn() || !(S.of.fila || []).length) return false; const e = casarFila(ofEstado(), { today: today() }); if (e.of === S.of) return false; S.of = e.of; save('of'); return true; }
/** Retrato do que uma ação do banco pode mudar, para o Desfazer devolver igual. */
const ofFoto = () => clone({ cfg: S.cfg, fixed: S.fixed, plan: S.plan, months: S.months, of: S.of });
function ofVolta(f) {
  for (const k of Object.keys(S.months)) if (!f.months[k]) f.months[k] = { ...S.months[k], entries: [] }; // mês criado pela ação: fica vazio (a exclusão viaja como marca)
  S.cfg = f.cfg; S.fixed = f.fixed; S.plan = f.plan; S.months = f.months; S.of = f.of;
  save(...['cfg', 'fixed', 'plan', 'of', ...Object.keys(S.months).map((k) => `m-${k}`)].filter((id) => body(id) && !sameDoc(body(id), SNAP[id] ?? null)));
}
const hora = (x) => { const d = new Date(x); if (!x || Number.isNaN(+d)) return ''; const k = dkey(d); return `${k === today() ? 'hoje' : k === addDays(today(), -1) ? 'ontem' : dm(k)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const plural = (n, um, mais) => `${int(n)} ${n === 1 ? um : mais}`;
function ofMarcaVisto() { OF.visto = Date.now(); if (!DEMO && USER) { try { localStorage.setItem(OFK, JSON.stringify({ uid: USER, t: OF.visto })); } catch (e) { /* sem armazenamento: vale só nesta visita */ } } }
function ofLeVisto() { if (DEMO || !USER) return; try { const o = JSON.parse(localStorage.getItem(OFK) || 'null'); OF.visto = o && o.uid === USER && Number.isFinite(o.t) ? o.t : 0; } catch (e) { OF.visto = 0; } }

/**
 * Chama a função de servidor `pluggy` (OPEN-FINANCE.md, seção 3) com a sessão de quem está usando o app. A chave da
 * Pluggy nunca passa por aqui: ela vive só nos segredos da função. Devolve { j } ou { erro } (lerErro, em of-tela.js).
 * Na demonstração não há rede: quem responde é o banco fictício (respostaDemo).
 */
async function ofChamar(rota, corpo) {
  if (DEMO) {
    await new Promise((r) => setTimeout(r, DEMO_SLOW ? 1500 : 0));
    if (DEMO_BANCO === 'falta') return { erro: lerErro(503, { erro: 'nao_configurado', falta: ['API_KEY_PLUGGY', 'PLUGGY_ITEM_IDS'] }) };
    const vez = rota === 'lancamentos' ? OF.n++ : 1;
    if (DEMO_BANCO === 'erro' && vez > 0) return { erro: lerErro(502, { erro: 'pluggy_fora' }) };
    const j = respostaDemo(today(), corpo, { ws: C().ws, parcela: fixedById('f5'), variante: DEMO_BANCO === 'vencido' && vez > 0 ? 'vencido' : DEMO_BANCO === 'chave' ? 'chave' : '' });
    return { j: rota === 'estado' ? { conexoes: j.conexoes, chaveGeradaEm: j.chaveGeradaEm } : j };
  }
  if (!supabase) return { erro: lerErro(404, null) };
  let token = ''; try { token = (await supabase.auth.getSession()).data?.session?.access_token || ''; } catch (e) { /* sem sessão */ }
  if (!token) return { erro: lerErro(401, null) };
  let r; try { r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/pluggy/${rota}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); } catch (e) { return { erro: lerErro(0, null) }; }
  let j = null; try { j = await r.json(); } catch (e) { /* corpo que não é JSON */ }
  return r.ok && j ? { j } : { erro: r.ok ? { erro: 'formato', falta: [], formato: [] } : lerErro(r.status, j) };
}
const ofRedraw = () => { if (!SH) render(); else if (SH.kind === 'ofs') drawOfSabe(); };
/** "As conexões estão vivas?" (rota `estado`): só a situação, sem lançamentos. */
async function ofConferir() {
  if (OF.busy) return; OF.busy = true; ofRedraw(); const ep = EPOCH;
  const r = await ofChamar('estado', {}); if (ep !== EPOCH) return;
  const c = r.erro ? null : conferirResposta({ contas: [], revistos: [], sumiram: [], reverCompleto: false, ...r.j }, { today: today() });
  OF.busy = false; OF.erro = r.erro || (c.erro ? { erro: 'formato', falta: [], formato: [] } : null); OF.est = OF.erro ? 'erro' : 'ok';
  if (c && !c.erro) { OF.con = c.conexoes; OF.chave = c.chaveGeradaEm; }
  ofRedraw();
}
/**
 * Busca o que o banco tem de novo e aplica (receber, em of.js): o que é certo entra, a dúvida vai para a fila.
 * `manual`: a pessoa tocou em "Buscar agora" (o resultado é dito numa mensagem). A busca automática não fala por
 * mensagem: o cartão "Do banco", na Semana, mostra o que entrou.
 */
async function ofBuscar(manual = false) {
  if (OF.busy || !ofOn()) return; OF.busy = true; OF.tentou = Date.now(); ofRedraw(); const ep = EPOCH;
  const tot = { recebidos: 0, sozinho: 0, fila: 0 }, vistas = new Set(), lidas = new Set(); let erro = null;
  const a = arrumar(S.of, today()); if (!sameDoc(a.visto, S.of.visto || {})) { S.of = { ...S.of, visto: a.visto }; save('of'); }
  for (let i = 0; i < 8; i++) { // cada volta lê uma página por conta; o limite evita laço sem fim se o servidor insistir em "tem mais"
    const r = await ofChamar('lancamentos', pedido(ofEstado(), { today: today() })); if (ep !== EPOCH) return;
    if (r.erro) { erro = r.erro; break; }
    const conf = conferirResposta(r.j, { today: today() });
    if (conf.erro) { erro = { erro: 'formato', falta: [], formato: [] }; break; }
    OF.con = conf.conexoes; OF.chave = conf.chaveGeradaEm; OF.est = 'ok';
    conf.contas.forEach((c) => { vistas.add(c.ref); if (c.lida) lidas.add(c.ref); });
    conf.fora.forEach((f) => REJ.push({ doc: 'banco', de: 'banco', ...f }));
    const x = receber(ofEstado(), conf, { today: today(), agora: Date.now() }); ofAdota(x.estado);
    const s = x.resumo; if (s) { tot.recebidos += s.recebidos; tot.fila += s.fila; tot.sozinho += s.entrou + s.casou + s.fixas + s.planos + s.renda + s.naoGasto + s.estornos; }
    if (!x.repetir) break;
  }
  OF.busy = false; OF.erro = erro; if (erro) OF.est = 'erro';
  if (SH?.kind === 'ofq') drawOfq(); else ofRedraw();
  warnRejected();
  if (!manual) return;
  if (erro) toast(fraseErro(erro));
  else toast(avisoBusca({ ...tot, obs: !!S.of.obs, contas: vistas.size, lidas: lidas.size, problemas: problemas(OF.con) })); // nunca "nada novo" sem o banco ter sido lido (A1)
}
/** Busca automática: ao abrir e ao voltar para o app, no máximo uma a cada 30 minutos (podeBuscar, em of.js), também depois de erro. */
function ofAuto() { const t = Date.now(); if (ofOn() && !OF.busy && podeBuscar(S.of, t) && (t - OF.tentou >= BUSCA_MS || t < OF.tentou)) ofBuscar(false).catch(() => { OF.busy = false; }); }

const TIPOS_OF = { entra: 'gasto', casa: 'era o que você lançou', fixa: 'conta paga', renda: 'renda do mês', nao: 'não é gasto', estorno: 'estorno', cancelada: 'compra desfeita pelo estorno' };
const tagBanco = (pend) => `<span class="tag bk">${IC.banco}do banco</span>${pend ? '<span class="tag">pendente</span>' : ''}`;
const SIT = { ok: ['ok', '✓ em dia'], atualizando: ['', 'atualizando'], venceu: ['wn', '! autorização vencida'], revogado: ['wn', '! acesso revogado'], reconectar: ['wn', '! precisa reconectar'], atrasado: ['wn', '! atrasado'], sumiu: ['wn', '! não encontrada'], semdado: ['', 'sem informação'] };
const sitDe = (c) => (c.situacao === 'reconectar' && (c.motivo === 'venceu' || c.motivo === 'revogado') ? c.motivo : Object.hasOwn(SIT, c.situacao) ? c.situacao : 'semdado');
/** O que fazer com uma conexão que pede ação, em uma frase (texto nosso; o nome do banco vem de fora e passa por esc). */
function fraseCon(c) {
  const s = sitDe(c), desde = c.bancoAtualizouEm ? ` O último dado é de ${hora(c.bancoAtualizouEm)}.` : '';
  const resto = ' Enquanto isso nada chega deste banco: lance à mão ou importe o arquivo.';
  if (s === 'venceu') return `A autorização venceu${c.consentimentoVence ? ` em ${hora(c.consentimentoVence)}` : ''}. Renove a conexão no Meu Pluggy; o consentimento é refeito no app do banco.${resto}`;
  if (s === 'revogado') return `O acesso foi revogado no banco. Para voltar, refaça a conexão no Meu Pluggy.${resto}`;
  if (s === 'reconectar') return `O banco pede uma nova entrada. Refaça a conexão no Meu Pluggy.${resto}`;
  if (s === 'atrasado') return `A Pluggy não conseguiu atualizar este banco.${desde} O que chegar pode estar incompleto.`;
  if (s === 'sumiu') return `Esta conexão não existe mais na Pluggy. Confira o segredo PLUGGY_ITEM_IDS no Supabase.${resto}`;
  if (s === 'semdado') return `A Pluggy não informou a situação deste banco.${desde}`;
  return '';
}
/** Cartão "Do banco" da Semana: o que entrou sozinho desde a última visita, o que espera resposta e até quando o banco está em dia. */
function ofCard(t) {
  if (!ofOn()) return '';
  const of = S.of, novos = entrouDesde(ofEstado(), OF.visto), ordem = ordemFila(of), k = ordem.reduce((a, o) => a + o.ids.length, 0), au = resumoAuto(of);
  const ate = emDiaAte(OF.con), prob = problemas(OF.con), cai = aindaVaiCair({ fixed: S.fixed.items, plan: S.plan.items }, t);
  const linhas = `${prob.map((p) => { const c = OF.con.find((x) => x.con === p.con); return `<div class="banner warn of-prob"><span><b>${esc(p.banco)}</b>: ${esc(fraseCon(c))}</span><span class="acts"><button class="btn sm" data-a="go" data-v="mes">Ver em Bancos</button></span></div>`; }).join('')}
    ${OF.erro && !FALTA_LIGAR.includes(OF.erro.erro) ? `<p class="small" id="of-err"><span class="tag wn">! sem buscar</span> ${esc(fraseErro(OF.erro))}</p>` : ''}
    ${cai.n ? `<p class="small muted" id="of-cai">Ainda vai cair neste mês: <b>${brl(cai.v)}</b> (${plural(cai.n, 'conta ou plano', 'contas e planejados')}).</p>` : ''}`;
  if (of.obs) {
    const n = (of.fila || []).length, resp = (of.fila || []).filter((f) => f.m === 'auto' && f.rs).length;
    return `<section class="card" id="c-of"><div class="card-title"><h2>Do banco</h2>${n ? '<button class="btn sm primary" data-a="ofensina">Ensinar o Real</button>' : ''}</div>
      <p class="lead">${OF.busy && !n ? 'Buscando no banco…' : n ? `O Real está só observando: ${plural(n, 'lançamento chegou', 'lançamentos chegaram')} do banco e nenhum entrou. ${au.n ? `Ele lançaria ${int(au.n)}${resp ? ', contando o que você já respondeu,' : ' sozinho'}` : 'Ele não lançaria nenhum sozinho'}${k ? ` e tem ${plural(ordem.length, 'pergunta', 'perguntas')} para você.` : '.'}` : `O Real está só observando. Nada chegou do banco ainda${ate ? `; banco atualizado ${hora(ate)}` : ''}.`}</p>${linhas}</section>`;
  }
  const resumo = bits(novos.length ? plural(novos.length, 'resolvido sozinho', 'resolvidos sozinhos') : 'nada novo do banco', k ? `${int(k)} para conferir` : 'nada para conferir', OF.busy ? 'buscando…' : ate ? `banco atualizado ${hora(ate)}` : prob.length ? '' : 'sem a hora do banco');
  const entra = (x) => x.tipo === 'renda' || x.tipo === 'estorno'; // entrada de dinheiro leva "+ ": a cor nunca é o único sinal (DESIGN.md, seção 6)
  const item = (x) => { const e = x.tipo === 'entra' || x.tipo === 'casa' ? allEntries().find((y) => y.of === x.id) : null, nome = esc(x.n || 'Sem descrição'), sm = `<small>${x.pend ? '<span class="tag">pendente</span>' : ''}${bits(cap(relShort(x.d)), e && e.t !== 'in' ? esc(grp(e.g).name) : TIPOS_OF[x.tipo] || '')}</small>`;
    return `<div class="li">${e ? `<button class="li-t" data-a="editentry" data-id="${esc(e.id)}"><span class="nm">${nome}</span>${sm}</button>` : `<span class="li-t"><span class="nm">${nome}</span>${sm}</span>`}<span class="val ${entra(x) ? 'in' : ''}">${entra(x) ? '+ ' : ''}${brl(x.v)}</span>${x.tipo === 'cancelada' ? '' : `<button class="btn sm ghost" data-a="ofundo" data-id="${esc(x.id)}" aria-label="Desfazer: ${nome}">Desfazer</button>`}</div>`; };
  return `<section class="card" id="c-of"><div class="card-title"><h2>Do banco</h2>${k ? `<button class="btn sm primary" data-a="offila">Conferir ${int(k)}</button>` : ''}</div>
    <button class="of-sum" data-a="ofabre" aria-expanded="${OF.aberto}" aria-controls="of-lista" ${novos.length ? '' : 'disabled'}><span class="bits">${resumo}</span>${novos.length ? `<span class="of-seta" aria-hidden="true">${IC.next}</span>` : ''}</button>
    ${OF.aberto && novos.length ? `<div id="of-lista"><p class="small muted" id="of-desde">${OF.visto ? 'Desde a sua última visita.' : 'Desde que o banco foi ligado.'} Cada linha é um lançamento do banco que o Real resolveu sem perguntar.</p><div class="list">${novos.slice(0, 60).map(item).join('')}</div>${novos.length > 60 ? `<p class="none">E mais ${int(novos.length - 60)}, mais antigos.</p>` : ''}<div class="row"><button class="btn sm" data-a="ofvisto">Marcar como visto</button></div></div>` : ''}${linhas}</section>`;
}

/* fila de conferência: a folha do extrato, uma pergunta por vez */
const filaRow = (f) => `<div class="imp"><span class="ofi" aria-hidden="true">${IC.banco}</span><span class="li-t"><span class="nm">${esc(f.n || 'Sem descrição')}</span><small>${bits(cap(dmy(f.d)), f.tp === 'cartao' ? 'cartão' : 'conta', f.pn ? `parcela ${int(f.pn)} de ${int(f.pd)}` : '', f.st === 'pend' ? 'pendente' : '')}</small></span><span class="val ${f.t === 'in' ? 'in' : ''}">${f.t === 'in' ? '+ ' : ''}${brl(f.v)}</span></div>`;
// Três ou mais iguais: uma linha só, com o total, e embaixo cada dia com o valor (a pergunta e os grupos ficam à vista no celular).
const filaJunta = (l) => `<div class="imp"><span class="ofi" aria-hidden="true">${IC.banco}</span><span class="li-t"><span class="nm">${esc(l[0].n || 'Sem descrição')}</span><small>${bits(`${int(l.length)} lançamentos`, l[0].tp === 'cartao' ? 'cartão' : 'conta')}</small></span><span class="val">${brl(l.reduce((a, f) => a + f.v, 0))}</span><p class="of-dias small muted bits">${bits(...l.map((f) => `${dmy(f.d)}, ${brl(f.v)}${f.st === 'pend' ? ' (pendente)' : ''}`))}</p></div>`;
const lancRow = (e) => `<div class="imp"><i class="dot" style="--c:var(${gc(grp(e.g).c)})"></i><span class="li-t"><span class="nm">${esc(e.n || grp(e.g).name)}</span><small>${bits('no Real', cap(dmy(e.d)), esc(grp(e.g).name))}</small></span><span class="val">${brl(e.v)}</span></div>`;
const acimaAbaixo = (dif) => `${brl(Math.abs(dif))} ${dif > 0 ? 'acima' : 'abaixo'}`;
/**
 * Monta a pergunta de um grupo da fila: { q, nota, extra, btns: [{ l, r, p }], chips }. `q` e `nota` já saem escapados;
 * `btns[i].r` é a resposta que vai para responder (of.js); `chips` = oferece os grupos de gasto (a resposta é o grupo tocado).
 */
function ofPerguntaDe(o) {
  const P = pergunta(ofEstado(), o.id, { today: today() }); if (!P) return null;
  const f = P.item, m = P.m, sug = P.sug || {}, n = o.ids.length, desc = `“${esc(f.n || 'Sem descrição')}”`, sai = f.t === 'out';
  const ents = (sug.entries || []).map((id) => allEntries().find((x) => x.id === id)).filter(Boolean), nao = { l: 'Não é gasto', r: { tipo: 'nao', k: 'ig' } };
  const g = sug.g && sug.g !== 'outros' && groups().some((x) => x.id === sug.g) ? sug.g : '', G = g ? esc(grp(g).name) : '';
  const out = { f, m, q: '', nota: '', extra: '', btns: [], chips: false };
  const entrada = () => { out.btns.push({ l: 'Entrada extra: soma à semana', r: { tipo: 'renda', modo: 'extra' } }, { l: 'Não contar', r: { tipo: 'renda', modo: 'ignorar' } }); };
  if (['grupo', 'parcela', 'parcelar', 'pessoa', 'fechada', 'desfeito'].includes(m) && sai) {
    out.chips = true;
    out.q = g ? (n > 1 ? `${n} lançamentos ${desc} são ${G}?` : `${desc} é ${G}?`) : n > 1 ? `Em que grupo entram os ${n} lançamentos ${desc}?` : 'Em que grupo entra?';
    if (g) out.btns.push({ l: `É ${grp(g).name}`, r: { tipo: 'grupo', g }, p: 1 });
    const pl = sug.plan && planOf(sug.plan); if (pl) out.btns.push({ l: `É o planejado “${pl.name}”`, r: { tipo: 'plano', plan: pl.id, g: g || pl.g } });
    out.btns.push(nao);
    out.nota = m === 'pessoa' ? 'Pagamento a uma pessoa: o Real não guarda regra com nome de gente e vai perguntar de novo na próxima.'
      : m === 'fechada' ? 'A semana desse dia já foi fechada. Lançar muda a conta dela.'
      : m === 'desfeito' ? 'Você desfez o que o Real tinha feito com este lançamento. Diga o que ele é.'
      : m === 'parcela' || m === 'parcelar' ? 'Compra parcelada no cartão: cada parcela chega do banco no mês dela e entra como gasto daquele mês.'
      : n > 1 ? 'A resposta vale para todos e para os próximos com essa descrição.' : g ? 'O Real lembra a resposta para os próximos com essa descrição.' : '';
  } else if (m === 'dup') {
    out.q = ents.length === 1 ? `É o mesmo que você lançou em ${dm(ents[0].d)}?` : 'É um dos que você já lançou?'; out.extra = ents.map(lancRow).join('');
    ents.forEach((e, i) => out.btns.push({ l: ents.length === 1 ? 'É o mesmo' : `É “${e.n || grp(e.g).name}”, de ${dm(e.d)}`, r: { tipo: 'mesmo', entry: e.id }, p: !i }));
    out.btns.push({ l: 'Não, é outro gasto', r: { tipo: 'outro' } }); out.nota = 'Se for o mesmo, o Real liga os dois e não conta duas vezes.';
  } else if (m === 'meu') {
    out.q = 'Transferência entre contas suas?'; out.btns.push({ l: 'É, não é gasto', r: { tipo: 'nao', k: 'tr' }, p: 1 }); out.chips = sai;
    out.nota = 'O banco marcou como mesma titularidade. Se for, o Real passa a não contar transferências assim, sem perguntar.';
  } else if (m === 'fatura') {
    out.q = 'Pagamento da fatura do cartão?'; out.btns.push({ l: 'É a fatura, não é gasto', r: { tipo: 'nao', k: 'fa' }, p: 1 }); out.chips = sai;
    out.nota = sug.cartaoLigado ? 'O cartão está ligado: as compras dele já chegam uma a uma. Contar a fatura seria contar duas vezes.' : 'Nenhum cartão está ligado: as compras desta fatura não chegam sozinhas. Se não contar a fatura, lance as compras à mão.';
  } else if (m === 'sinal') {
    out.q = 'O banco não disse se este valor entrou ou saiu.'; out.btns.push({ l: 'Não contar', r: { tipo: 'nao', k: 'ig' }, p: 1 }); out.chips = sai; out.nota = 'Confira no app do banco. Se foi um gasto, escolha o grupo.';
  } else if (m === 'fixa_valor' && fixedById(sug.id)) {
    const fx = fixedById(sug.id);
    out.q = `É a conta ${esc(fx.name)}? Veio ${acimaAbaixo(sug.dif)} do normal.`; out.chips = true;
    out.btns.push({ l: 'É, só neste mês', r: { tipo: 'fixa', id: fx.id, ym: sug.ym }, p: 1 }, { l: `É, e ${fx.name} passa a ser ${brl(f.v)}`, r: { tipo: 'fixa', id: fx.id, ym: sug.ym, atualizar: true } });
    out.nota = `${esc(fx.name)} é ${brl(fx.v)}; o banco mostra ${brl(f.v)}. A conta fica paga com o valor que veio.`;
    // Mês que já não tem semana aberta: a resposta "só neste mês" mexe em semana que já passou; o dono vê o efeito antes (ordem OF-R4).
    const ef = semSemanaAberta(C(), sug.ym, today()) ? semanaQueMuda(ctx(), { id: fx.id, ym: sug.ym, v: f.v, d: f.d }, today()) : null;
    if (ef) out.nota += ` As semanas de ${ymTxt(sug.ym)} já passaram: "só neste mês" muda o valor da semana de ${range(ef.k, addDays(ef.k, 6))}, de ${brl(ef.de)} para ${brl(ef.para)}.`;
  } else if (m === 'fixa_fechada' && fixedById(sug.id)) {
    // O mês da fixa já não tem semana aberta: sozinho, o Real não mexe em semana que já passou (ordem OF-R4). O dono decide, vendo o efeito.
    const fx = fixedById(sug.id), ef = semanaQueMuda(ctx(), { id: fx.id, ym: sug.ym, v: f.v, d: f.d }, today());
    out.q = `É a conta ${esc(fx.name)}? Veio ${acimaAbaixo(sug.dif)} do normal.`; out.chips = true;
    out.btns.push({ l: 'É, marcar como paga', r: { tipo: 'fixa', id: fx.id, ym: sug.ym }, p: 1 });
    out.nota = `As semanas de ${ymTxt(sug.ym)} já passaram. ${ef ? `Marcar como paga muda o valor da semana de ${range(ef.k, addDays(ef.k, 6))}: de ${brl(ef.de)} para ${brl(ef.para)}.` : 'Marcar como paga muda o valor da última semana desse mês.'}`;
  } else if (m === 'fixa_qual') {
    out.q = 'Qual conta este pagamento quita?'; out.chips = true;
    (sug.fixas || []).forEach((x) => { const fx = fixedById(x.id); if (fx) out.btns.push({ l: `${fx.name}, de ${ymTxt(x.ym)}`, r: { tipo: 'fixa', id: fx.id, ym: x.ym } }); });
  } else if (m === 'plano_valor' && planOf(sug.plan)) {
    const pl = planOf(sug.plan);
    out.q = `É o planejado “${esc(pl.name)}”? Veio ${acimaAbaixo(sug.dif)} do previsto.`; out.chips = true;
    out.btns.push({ l: 'É, fechar o planejado', r: { tipo: 'plano', plan: pl.id, g: sug.g }, p: 1 });
  } else if (m === 'plano_qual') {
    out.q = 'Qual planejado este gasto fecha?'; out.chips = true;
    (sug.planos || []).forEach((id) => { const pl = planOf(id); if (pl) out.btns.push({ l: `${pl.name}, ${relShort(pl.d)}`, r: { tipo: 'plano', plan: pl.id, g: sug.g } }); });
  } else if (m === 'estorno') {
    out.q = ents.length ? 'Este estorno desfaz qual compra?' : 'Estorno de uma compra que o Real não achou.'; out.extra = ents.map(lancRow).join('');
    ents.forEach((e, i) => out.btns.push({ l: ents.length === 1 ? 'Desfaz esta compra' : `Desfaz “${e.n || grp(e.g).name}”, de ${dm(e.d)}`, r: { tipo: 'estorno', entry: e.id }, p: !i })); entrada();
  } else if (m === 'renda_valor' || m === 'entrada' || (!sai && ['desfeito', 'fechada', 'grupo'].includes(m))) {
    const inc = rendas().find((i) => i.id === sug.inc);
    if (inc && !sug.repetida) {
      out.q = sug.dif ? `É ${esc(inc.name)}? Veio ${acimaAbaixo(sug.dif)} do cadastrado.` : `É ${esc(inc.name)}?`;
      out.btns.push({ l: sug.dif ? 'É, só neste mês' : `É ${inc.name}`, r: { tipo: 'renda', inc: inc.id, modo: 'confirmar' }, p: 1 });
      if (sug.dif) out.btns.push({ l: `É, e a renda passa a ser ${brl(f.v)}`, r: { tipo: 'renda', inc: inc.id, modo: 'atualizar' } });
      out.nota = 'A renda do mês já está na conta: confirmar não soma de novo, só ensina o Real a reconhecer.';
    } else {
      out.q = sug.repetida && inc ? `Outra entrada parecida com ${esc(inc.name)} no mesmo mês. O que é?` : 'Entrou dinheiro. O que é?';
      if (!sug.repetida) rendas().forEach((i) => out.btns.push({ l: `É ${i.name}`, r: { tipo: 'renda', inc: i.id, modo: 'confirmar' } }));
    }
    entrada();
  } else if (m === 'mudou' || m === 'sumiu') {
    const e = allEntries().find((x) => x.of === f.id); if (e) out.extra = lancRow(e);
    if (m === 'mudou') { out.q = `O banco agora mostra ${brl(f.v)} em ${dm(f.d)}. Atualizar o lançamento?`; out.btns.push({ l: 'Atualizar', r: { tipo: 'atualizar' }, p: 1 }, { l: 'Manter como está', r: { tipo: 'manter' } }); }
    else { out.q = 'O banco não mostra mais este lançamento. Apagar do Real?'; out.btns.push({ l: 'Apagar do Real', r: { tipo: 'apagar' }, p: 1 }, { l: 'Manter', r: { tipo: 'manter' } }); out.nota = 'Acontece quando o banco troca uma compra pendente pela definitiva, ou cancela.'; }
  } else { out.q = 'O que é este lançamento?'; out.chips = sai; if (sai) out.btns.push(nao); else entrada(); }
  return out;
}
const ENSINO_MAX = 10; // no primeiro uso, até dez perguntas; o resto segue na fila
function openOfq(ensino = false) {
  if (!ofOn()) return;
  // A conferência das datas é a primeira coisa do primeiro uso: enquanto nada do banco virou lançamento nem anotação.
  const primeira = ensino && !allEntries().some((e) => e.of) && !Object.keys(S.of.visto || {}).length;
  SH = { kind: 'ofq', ensino, passo: primeira ? 'datas' : 'perguntas', pul: [], feitas: 0, ult: null, cur: null }; drawOfq();
}
const ofRestam = () => ordemFila(S.of).filter((o) => !SH.pul.includes(o.id));
function drawOfq(focus = '') {
  const of = S.of, tit = SH.ensino ? 'Ensine o Real' : 'Conferir o banco';
  const feito = SH.ult ? `<div class="banner of-feito" role="status"><span>${esc(SH.ult.msg)}</span><span class="acts"><button type="button" class="btn sm" data-a="ofdesf">Desfazer</button></span></div>` : '';
  if (SH.passo === 'datas') {
    const l = cincoDatas(of);
    if (!l.length) { SH.passo = 'fim'; return drawOfq(); }
    return sheet({ title: tit, full: true, focus: '#sheet [data-a="ofdatas"]', body: `<p class="of-q">${l.length === 1 ? 'Este caiu no dia certo?' : `Estes ${l.length} caíram no dia certo?`}</p><p class="small muted">Abra o app do seu banco e compare o dia de cada um. É a primeira conferência: se o dia vier trocado, a semana errada leva o gasto.</p><div class="list">${l.map((f) => `<div class="imp"><span class="ofi" aria-hidden="true">${IC.banco}</span><span class="li-t"><span class="nm">${esc(f.n || 'Sem descrição')}</span><small>${bits(cap(relDate(f.d)), f.tp === 'cartao' ? 'cartão' : 'conta')}</small></span><span class="val ${f.t === 'in' ? 'in' : ''}">${f.t === 'in' ? '+ ' : ''}${brl(f.v)}</span></div>`).join('')}</div>`,
      foot: '<button type="button" class="btn primary block" data-a="ofdatas" data-ok="1">Sim, os dias batem</button><button type="button" class="btn block" data-a="ofdatas" data-ok="">Não, algum dia está diferente</button>' });
  }
  if (SH.passo === 'datano') {
    return sheet({ title: tit, full: true, focus: '#sheet .m-foot .btn', body: `<p class="of-q">A automação não foi ligada.</p><p>Nada entrou no Real, e nada vai entrar enquanto o dia não estiver certo.</p><div class="banner warn"><span><b>O que dizer à equipe:</b> qual lançamento veio com o dia trocado, o dia que o app do banco mostra e o dia que apareceu aqui. É um ajuste de fuso horário na leitura do banco, e precisa ser feito antes de ligar.</span></div><p class="small muted">Enquanto isso, lançar à mão e importar o arquivo do banco seguem funcionando. O Real continua só observando.</p>`,
      foot: '<button type="button" class="btn primary block" data-a="close">Fechar</button>' });
  }
  const resta = ofRestam();
  if (SH.passo === 'perguntas' && (!resta.length || (SH.ensino && SH.feitas >= ENSINO_MAX))) { if (SH.ensino || of.obs) SH.passo = 'fim'; else { const u = SH.ult, pul = SH.pul.length; closeSheet(); return toast(u ? `${u.msg} ${pul ? 'O resto ficou para depois.' : 'Nada mais para conferir.'}` : pul ? 'Ficou para depois: segue na fila.' : 'Nada para conferir.', u ? undo(() => ofVolta(u.foto)) : undefined); } }
  if (SH.passo === 'fim') {
    const au = resumoAuto(of), autos = (of.fila || []).filter((f) => f.m === 'auto'), fica = ordemFila(of).reduce((a, o) => a + o.ids.length, 0), p = au.por;
    const dest = (f) => (f.rs ? 'você respondeu: ' : '') + (f.a === 'entra' && f.t === 'in' ? 'entrada extra' : f.a === 'entra' ? `entra em ${esc(grp(f.rs?.g || classify(f.n || '', C().rules)).name)}` : f.a === 'casa' ? 'é o que você lançou à mão' : f.a === 'fixa' ? 'marca uma conta como paga' : f.a === 'plano' ? 'fecha um planejado' : f.a === 'renda' ? 'é a renda do mês' : f.a === 'estorno' ? 'desfaz uma compra' : 'não é gasto');
    const partes = [p.entra ? `${plural(p.entra, 'gasto', 'gastos')} em grupos que ele já conhece (${brl(au.gasto)})` : '', p.fixa ? plural(p.fixa, 'conta marcada como paga', 'contas marcadas como pagas') : '', p.casa ? `${plural(p.casa, 'lançamento seu reconhecido', 'lançamentos seus reconhecidos')}, sem duplicar` : '', p.plano ? plural(p.plano, 'planejado fechado', 'planejados fechados') : '', p.renda ? plural(p.renda, 'renda do mês reconhecida', 'rendas do mês reconhecidas') : '', p.estorno ? plural(p.estorno, 'estorno que desfaz a compra', 'estornos que desfazem a compra') : '', p.visto ? `${int(p.visto)} que não ${p.visto === 1 ? 'é' : 'são'} gasto (transferência sua, fatura, rendimento)` : ''].filter(Boolean);
    return sheet({ title: tit, full: true, focus: focus || '#sheet .m-foot .btn', body: `${feito}<p class="of-q">${au.n ? `${of.obs ? 'Ao aprovar, o Real lança' : 'O Real lançou'} ${int(au.n)} assim:` : 'Desta vez o Real não lançaria nada sozinho.'}</p>${partes.length ? `<ul class="steps">${partes.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
      ${fica ? `<p class="small muted">${plural(fica, 'lançamento fica', 'lançamentos ficam')} na fila, esperando a sua resposta.</p>` : ''}
      <p class="small">Daqui em diante o Real lança o que reconhece e pergunta o resto. O seu papel é o de copiloto: conferir, desfazer o que estiver errado e responder às dúvidas. Cada resposta vale para as próximas.</p>
      ${autos.length ? `<h3 class="flabel">Um por um</h3><div class="list">${autos.map((f) => `<div class="imp"><span class="ofi" aria-hidden="true">${IC.banco}</span><span class="li-t"><span class="nm">${esc(f.n || 'Sem descrição')}</span><small>${bits(cap(dmy(f.d)), dest(f), f.st === 'pend' ? 'pendente' : '')}</small></span><span class="val ${f.t === 'in' ? 'in' : ''}">${f.t === 'in' ? '+ ' : ''}${brl(f.v)}</span></div>`).join('')}</div>` : ''}`,
      foot: of.obs ? `<button type="button" class="btn primary block" data-a="ofaprova">${au.n ? `Aprovar os ${int(au.n)} e ligar a automação` : 'Ligar a automação'}</button><button type="button" class="btn block" data-a="close">Continuar só observando</button>` : '<button type="button" class="btn primary block" data-a="close">Fechar</button>' });
  }
  const o = resta[0], Q = ofPerguntaDe(o); SH.cur = o; SH.btns = Q.btns;
  const vistas = SH.feitas + SH.pul.length, total = vistas + resta.length, iguais = o.ids.map((id) => of.fila.find((f) => f.id === id)).filter(Boolean);
  const prim = Q.btns.findIndex((b) => b.p), sugerido = Q.btns.find((b) => b.p && b.r?.tipo === 'grupo')?.r.g || ''; // o grupo sugerido já é o botão principal: não se repete entre os outros
  sheet({ title: tit, full: true, focus: focus || (prim >= 0 ? `#sheet [data-a="ofr"][data-i="${prim}"]` : '#of-q'), body: `${feito}<p class="small muted" id="of-n">Pergunta ${int(vistas + 1)} de ${int(SH.ensino ? Math.max(vistas + 1, Math.min(total, ENSINO_MAX + SH.pul.length)) : total)}</p>
    <div class="list">${iguais.length > 2 ? filaJunta(iguais) : iguais.map(filaRow).join('')}</div>${Q.extra ? `<div class="list">${Q.extra}</div>` : ''}
    <p class="of-q" id="of-q" tabindex="-1">${Q.q}</p>${Q.nota ? `<p class="small muted">${Q.nota}</p>` : ''}
    ${Q.chips ? `<p class="flabel" id="of-gl">${Q.btns.some((b) => b.p) ? 'Outro grupo' : 'Grupo'}</p><div class="chips" role="group" aria-labelledby="of-gl">${groups().filter((g) => g.id !== sugerido).map((g) => `<button type="button" class="chip" data-a="ofg" data-id="${esc(g.id)}"><i class="dot" style="--c:var(${gc(g.c)})"></i>${esc(g.name)}</button>`).join('')}</div>` : ''}`,
    foot: `${Q.btns.map((b, i) => `<button type="button" class="btn ${b.p ? 'primary' : ''} block" data-a="ofr" data-i="${i}">${esc(b.l)}</button>`).join('')}<div class="extra"><button type="button" class="btn sm ghost" data-a="ofpula">Deixar para depois</button></div>` });
}
/** Aplica a resposta à pergunta da vez (e às iguais), mostra o que foi feito com Desfazer e passa para a próxima. */
function ofResponde(resp) {
  const o = SH?.cur; if (!o || SH.kind !== 'ofq') return;
  const foto = ofFoto(), antes = ordemFila(S.of).reduce((a, x) => a + x.ids.length, 0);
  const espera = !!S.of.obs && !['outro', 'atualizar', 'manter', 'apagar'].includes(resp.tipo); // só observando: a resposta ensina e o item espera a aprovação; nada entra
  const r = responder(ofEstado(), o.id, resp, { today: today(), agora: Date.now() });
  if (!r) { toast('Essa resposta não serve para este lançamento. Escolha outra.'); return; }
  ofAdota(r.estado); trocou();
  const n = Math.max(1, antes - ordemFila(S.of).reduce((a, x) => a + x.ids.length, 0)), nome = resp.tipo === 'grupo' ? grp(resp.g).name : '';
  const msg = espera ? `Anotado${nome ? `: ${nome}` : ''}. ${n === 1 ? '1 espera' : `${int(n)} esperam`} a sua aprovação; nada entrou ainda.` : resp.tipo === 'grupo' ? `${plural(n, 'lançado', 'lançados')} em ${nome}.` : resp.tipo === 'mesmo' ? 'Ligado ao que você lançou. Não conta duas vezes.' : resp.tipo === 'outro' ? 'Certo, é outro gasto.' : resp.tipo === 'fixa' ? 'Conta marcada como paga.' : resp.tipo === 'plano' ? 'Planejado fechado.' : resp.tipo === 'nao' ? `${plural(n, 'anotado', 'anotados')} como não gasto.` : resp.tipo === 'renda' ? (resp.modo === 'extra' ? 'Lançado como entrada extra.' : resp.modo === 'ignorar' ? 'Não foi contado.' : 'Renda reconhecida.') : resp.tipo === 'estorno' ? 'Compra desfeita pelo estorno.' : resp.tipo === 'apagar' ? 'Lançamento apagado.' : resp.tipo === 'atualizar' ? 'Lançamento atualizado.' : 'Mantido como está.';
  if (resp.tipo !== 'outro') SH.feitas++;
  SH.ult = { msg, foto }; drawOfq();
}

/* o que o Real sabe do banco, e apagar */
function drawOfSabe() {
  const of = S.of || {}, ents = allEntries().filter((e) => e.of), criados = ents.filter((e) => !e.ofm).length, fila = ordemFila(of).reduce((a, o) => a + o.ids.length, 0), aprovar = (of.fila || []).filter((f) => f.m === 'auto').length, vistos = Object.keys(of.visto || {}).length;
  SH = { kind: 'ofs' };
  sheet({ title: 'O que o Real sabe do banco', focus: '#sheet [data-a="close"]', body: `<p>De cada lançamento do banco o Real guarda quatro coisas: <b>a data, o valor, a descrição e o identificador</b> da transação. CPF, CNPJ e e-mail que apareçam na descrição são mascarados antes de guardar; telefone, quando é chave de Pix.</p>
    <p>Não guarda saldo, limite, número de conta ou de agência. O nome de quem recebeu ou pagou um Pix fica guardado quando o banco o escreve na descrição.</p>
    <p id="of-pluggy"><b>Isso vale para o Real.</b> A Pluggy, que faz a ponte com o banco, recebe e guarda do lado dela o que o banco entrega, saldo e dados da conta inclusive (pela documentação dela). Apagar aqui não apaga lá: isso é no Meu Pluggy.</p>
    <p class="small muted" id="of-parar">Para o banco parar de enviar, pela documentação da Pluggy: revogue o consentimento no app do seu banco (área de Open Finance) ou apague a conexão no Meu Pluggy. Para invalidar a chave, gere outra no Pluggy Passport. A equipe não testou esses caminhos.</p>
    <div class="list"><div class="eq"><span>Lançamentos criados pelo banco</span><span class="val">${int(criados)}</span></div><div class="eq"><span>Lançamentos seus ligados ao banco</span><span class="val">${int(ents.length - criados)}</span></div><div class="eq"><span>Na fila de conferência</span><span class="val">${int(fila)}</span></div>${aprovar ? `<div class="eq"><span>Esperando a sua aprovação</span><span class="val">${int(aprovar)}</span></div>` : ''}<div class="eq"><span>Anotados sem virar lançamento</span><span class="val">${int(vistos)}</span></div><div class="eq"><span>Última busca</span><span class="val">${of.bus ? hora(of.bus) : 'nunca'}</span></div></div>
    <p class="small muted">Onde fica: na sua conta (tabela real_docs do seu Supabase) e na cópia deste aparelho, junto com o resto do Real. As chaves da Pluggy ficam só no servidor; este app nunca as recebe.</p>`,
    foot: `<div class="normal stack tight"><button type="button" class="btn primary block" data-a="close">Fechar</button><div class="extra"><button type="button" class="btn sm danger" data-a="askdel">Apagar o que veio do banco</button></div></div><div class="confirm" hidden><p><b>Apagar o que veio do banco?</b> Saem ${plural(criados, 'lançamento criado', 'lançamentos criados')} pelo banco, a fila e as anotações. O que você lançou à mão fica, sem a ligação. Contas marcadas como pagas continuam pagas. A busca é desligada. Apaga só no Real: o que a Pluggy guarda continua lá até você apagar a conexão no Meu Pluggy.</p><div class="acts"><button type="button" class="btn" data-a="canceldel">Cancelar</button><button type="button" class="btn danger" data-a="ofapaga">Apagar</button></div></div>` });
}
/** Seção "Bancos" de Mês e ajustes: cada conexão, o modo, o placar, a busca e o que fazer quando algo falta. */
function ofBancos() {
  const of = S.of, on = ofOn(), t = today(), e = OF.erro, falta = e && FALTA_LIGAR.includes(e.erro);
  const texto = '<p class="lead">Os lançamentos vêm do seu banco pelo Open Finance, por meio da Pluggy (acesso pessoal, Meu Pluggy), e passam pelo seu servidor no Supabase antes de chegar aqui. A Pluggy é uma empresa de fora: ela recebe e guarda do lado dela o que o banco entrega, saldo e dados da conta inclusive (pela documentação dela); o Real guarda só data, valor, descrição e identificador. Lançar à mão e importar o arquivo continuam valendo.</p>';
  const passos = `<ol class="steps"><li>Criar a conta no Meu Pluggy e ligar o banco lá. O consentimento é dado no app do próprio banco.</li><li>Guardar as chaves da Pluggy como segredos da função no Supabase. Elas nunca entram neste app.</li><li>Publicar a função <b>pluggy</b> no Supabase.</li><li>Voltar aqui e conferir a ligação.</li></ol><p class="small muted">São alguns passos fora do Real, feitos uma vez.${falta && /OPEN-FINANCE\.md/.test(fraseErro(e)) ? '' : ' O roteiro completo está no arquivo OPEN-FINANCE.md do projeto, seção 10.'}</p>`;
  const cons = (OF.con || []).map((c) => { const s = sitDe(c), nc = (c.contas || []).filter((x) => x.tipo === 'conta').length, nk = (c.contas || []).length - nc, fr = fraseCon(c);
    return `<div class="li of-con"><span class="li-t"><span class="nm">${esc(c.banco || 'Banco')}</span><small><span class="tag ${SIT[s][0]}">${SIT[s][1]}</span>${bits(c.bancoAtualizouEm ? `atualizado ${hora(c.bancoAtualizouEm)}` : 'sem a hora da atualização', [nc ? plural(nc, 'conta', 'contas') : '', nk ? plural(nk, 'cartão', 'cartões') : ''].filter(Boolean).join(' e '))}</small>${fr ? `<small class="txt">${esc(fr)}</small>` : ''}</span></div>`; }).join('');
  const btn = (a, l, cls = '') => `<button class="btn ${cls}" data-a="${a}" ${OF.busy ? 'disabled aria-busy="true"' : ''}>${OF.busy ? 'Conferindo…' : l}</button>`;
  const erro = e && !falta ? `<div class="banner warn" id="of-berr"><span>${esc(fraseErro(e))}</span></div>` : '';
  if (!on) {
    const demoBtn = DEMO && !DEMO_BANCO ? '<p class="small muted">Na demonstração não há banco de verdade.</p><div class="row"><button class="btn primary" data-a="ofdemo">Ligar o banco de exemplo</button></div>' : '';
    if (OF.est === 'ok' && (OF.con || []).length) {
      return `<section class="card" id="c-bancos"><h2>Bancos</h2>${texto}<div class="list">${cons}</div>
        <form class="stack tight" data-f="ofini" data-errbox novalidate><label class="field" for="of-ini">Buscar lançamentos desde</label><div class="row"><input class="inp grow" id="of-ini" type="date" min="${addDays(t, -360)}" max="${t}" value="${mkey(t)}-01" aria-describedby="of-ini-h"><button class="btn primary h48" type="submit">Começar</button></div></form>
        <p class="small muted" id="of-ini-h">Quanto mais para trás, mais lançamentos chegam de uma vez para conferir: comece pelo mês atual e volte depois, se quiser. O Real começa só observando: mostra o que faria e não lança nada até você aprovar. Antes dessa data nada é buscado; o que você já lançou à mão depois dela é reconhecido, não duplicado.</p></section>`;
    }
    return `<section class="card" id="c-bancos"><h2>Bancos</h2>${texto}
      <p class="small" id="of-falta">${OF.est === 'ok' ? 'O servidor respondeu, mas nenhum banco está ligado na Pluggy.' : falta ? esc(fraseErro(e)) : 'Nenhum banco ligado nesta conta ainda.'}</p>${erro}${passos}${demoBtn || `<div class="row">${btn('ofcheck', OF.est ? 'Conferir de novo' : 'Conferir a ligação')}</div>`}</section>`;
  }
  const pl = placar(of, mkey(t)), pp = placarPartes(of, mkey(t)), ch = chaveVence(OF.chave, t, { semCorte: DEMO }), k = ordemFila(of).reduce((a, o) => a + o.ids.length, 0);
  return `<section class="card" id="c-bancos"><div class="card-title"><h2>Bancos</h2><button class="btn sm" data-a="ofbusca" ${OF.busy ? 'disabled aria-busy="true"' : ''}>${OF.busy ? 'Buscando…' : 'Buscar agora'}</button></div>${texto}
    ${erro}${falta ? `<div class="banner warn" id="of-berr"><span>${esc(fraseErro(e))}</span></div>` : ''}
    ${cons ? `<div class="list">${cons}</div>` : `<p class="none">${OF.busy ? 'Conferindo as conexões…' : 'A situação das conexões aparece depois da próxima busca.'}</p>`}
    ${ch?.avisar ? `<div class="banner warn" id="of-chave"><span>${ch.dias < 0 ? `A chave da Pluggy pode ter vencido em ${dm(ch.em)}` : `A chave da Pluggy vence em ${dm(ch.em)} (${ch.dias === 0 ? 'hoje' : `faltam ${plural(ch.dias, 'dia', 'dias')}`})`}, ${ch.antiga ? 'pela regra da documentação para chaves geradas antes de 24/11/2026' : 'pelo prazo de 180 dias da documentação'}. Gere outra no Pluggy Passport e troque o segredo API_KEY_PLUGGY no Supabase.</span></div>` : ''}
    <div class="list"><div class="eq"><span>Última busca</span><span class="val">${of.bus ? hora(of.bus) : 'nenhuma ainda'}</span></div><div class="eq"><span>Buscando desde</span><span class="val">${dmy(of.ini)}</span></div><div class="eq"><span>Para conferir</span><span class="val">${int(k)}</span></div></div>
    <p class="small" id="of-placar">Neste mês o Real resolveu <b>${int(pl.sozinho)}</b> sozinho${pp && pl.sozinho ? ` (${pp.lanc === 1 ? '1 virou lançamento' : `${int(pp.lanc)} viraram lançamento`}, ${pp.anotados === 1 ? '1 foi só anotado' : `${int(pp.anotados)} foram só anotados`}: conta paga, renda, transferência sua, estorno)` : ''} e perguntou <b>${int(pl.perguntou)}</b>.</p>
    <p class="small" id="of-modo">${of.obs ? '<span class="tag">só observando</span> Nada entra sozinho: o Real mostra o que faria e espera você aprovar.' : '<span class="tag ok">✓ automação ligada</span> O que o Real reconhece entra sozinho, marcado “do banco”, com desfazer. A dúvida vai para a fila.'}</p>
    <div class="row wrap">${of.obs ? ((of.fila || []).length ? '<button class="btn primary" data-a="ofensina">Ensinar o Real</button>' : '') : `${k ? `<button class="btn primary" data-a="offila">Conferir ${int(k)}</button>` : ''}<button class="btn" data-a="ofobs">Voltar para só observar</button>`}<button class="btn" data-a="ofsabe">O que o Real sabe do banco</button></div>
    ${ch || !OF.con ? '' : '<p class="small muted">Sem a data em que a chave foi gerada (segredo PLUGGY_CHAVE_DESDE), o Real não consegue avisar antes de ela vencer.</p>'}</section>`;
}

/* ---------- ações ---------- */
const planOf = (id) => S.plan.items.find((p) => p.id === id);
const ACT = {
  go: (d, el) => { if (d.v === 'semana' && el?.closest('#nav,#side')) S.week = today(); go(d.v); }, // pela barra, "Semana" é sempre a de hoje
  volta: () => { if (PELAAPP && !HSKIP) { PELAAPP = false; try { history.back(); return; } catch (e) { /* sem histórico */ } } go('semana'); },
  ...Object.fromEntries(['conta', 'mais', 'pagas', 'todos', 'mercado'].map((k) => [k, () => { ABERTO[k] = !ABERTO[k]; render(); }])),
  abreconta: (d) => { // da Semana, leva à conta em Contas, já aberta
    if (d.t !== 'fora') { ABERTO.fx = ABERTO.fx === d.id ? '' : d.id; render(); return; }
    if (!isYm(d.ym)) return; S.fmonth = d.ym; go('fixas'); ABERTO = { fx: d.id, pagas: !!fixedById(d.id)?.paid?.[d.ym] }; render();
    const b = document.querySelector('#main [data-a="abreconta"][aria-expanded="true"]'); b?.closest('li').scrollIntoView({ block: 'center' }); b?.focus({ preventScroll: true });
  },
  abremeta: (d) => { ABERTO.meta = ABERTO.meta === d.id ? '' : d.id; render(); },
  buscaconta: () => { SEMCONTA = false; render(); initRemote(USER).catch(() => {}); },
  verwk: (d) => { if (!isDate(d.k) || d.k < dMin() || d.k > dMax()) return; S.week = d.k >= weekStart(today(), C().ws) && d.k <= today() ? today() : d.k; if (S.view === 'semana') { render(); scrollTo(0, 0); } else ACT.volta(); },
  ajeita: (d) => { if (!isDate(d.k)) return; AJ = { k: d.k, to: '' }; go('ajeitar'); }, ajopt: (d) => { AJ = { k: AJ?.k || weekStart(today(), C().ws), to: d.t === 'zero' ? 'zero' : 'next' }; render(); },
  ajok: () => { const k = AJ?.k || weekStart(today(), C().ws), f = ajeite(k); if (f?.open) salvaAjeite(k, AJ?.to || f.chosen || f.suggested); AJ = null; ACT.volta(); },
  deixa: (d) => { if (salvaAjeite(d.k, 'zero')) { render(); $('#resposta [data-a="ajeita"]')?.focus({ preventScroll: true }); } },
  levawk: (d) => fecha(d.k, 'next'), fechawk: (d) => fecha(d.k, ajeite(d.k)?.to || 'zero'),
  pday: (d) => openDay(d.id), enota: () => { readEntry(); SH.e.nota = !SH.e.nota; drawEntry(SH.e.nota ? '#e-n' : ''); },
  close: () => closeSheet(),
  sibdemo: (d) => toast(`Na demonstração, o atalho não sai do Real. Na sua conta, ele abre o ${IRMAOS.find((a) => a.id === d.app)?.nome || 'outro app'}.`),
  toastact: () => { const fn = TACT; TACT = null; clearTimeout(tt); $('#toast').hidden = true; fn?.(); },
  askdel: () => { $('#sheet .normal').hidden = true; $('#sheet .confirm').hidden = false; $('#sheet [data-a="canceldel"]').focus(); },
  closewk: (d) => openClose(d.k), closeto: (d) => { SH.to = d.t; drawClose(); }, closegoal: (d) => { SH.goal = d.id; drawClose(); },
  closefila: () => { const ensino = !!S.of?.obs; closeSheet(); openOfq(ensino); }, // sai do fechamento (nada foi fechado) e abre a fila do banco
  reopenwk: (d) => { if (reopen(d.k)) { render(); toast('Semana reaberta.'); } },
  rules: () => openRules(),
  // banco (Open Finance)
  ofabre: () => { OF.aberto = !OF.aberto; render(); },
  ofvisto: () => { ofMarcaVisto(); OF.aberto = false; render(); const c = $('#c-of'); if (c) { c.tabIndex = -1; c.focus({ preventScroll: true }); } },
  ofundo: (d) => { const e = desfazer(ofEstado(), d.id); if (!e) return; ofAdota(e); render(); toast('Desfeito. O lançamento foi para a fila: diga o que ele é.'); },
  offila: () => openOfq(false), ofensina: () => openOfq(true),
  ofdatas: (d) => { if (SH?.kind !== 'ofq') return; SH.passo = d.ok ? 'perguntas' : 'datano'; drawOfq(); },
  ofr: (d) => { const b = SH?.btns?.[int(d.i)]; if (b) ofResponde(b.r); },
  ofg: (d) => { if (groups().some((g) => g.id === d.id)) ofResponde({ tipo: 'grupo', g: d.id }); },
  ofpula: () => { if (SH?.kind !== 'ofq' || !SH.cur) return; SH.pul.push(SH.cur.id); SH.ult = null; drawOfq(); },
  ofdesf: () => { const u = SH?.ult; if (!u) return; ofVolta(u.foto); SH.ult = null; SH.feitas = Math.max(0, SH.feitas - 1); if (SH.passo === 'fim') SH.passo = 'perguntas'; drawOfq(); },
  ofaprova: () => { if (!S.of?.obs) return; const foto = ofFoto(), r = aprovar(ofEstado(), { today: today(), agora: Date.now() }), n = r.entraram; ofAdota(r.estado); OF.aberto = false; closeSheet(); toast(`Automação ligada. ${n ? plural(n, 'lançamento do banco resolvido', 'lançamentos do banco resolvidos') : 'Nada entrou agora'}.`, undo(() => ofVolta(foto))); },
  ofobs: () => { if (!ofOn()) return; S.of = { ...S.of, obs: true }; save('of'); render(); toast('O Real voltou a só observar. O que já entrou fica.', undo(() => { S.of = { ...S.of, obs: false }; save('of'); })); },
  ofbusca: () => ofBuscar(true), ofcheck: () => ofConferir(), ofsabe: () => drawOfSabe(),
  ofapaga: () => { const foto = ofFoto(); ofAdota(apagarDoBanco(ofEstado())); closeSheet(); toast('Apagado o que veio do banco. A busca foi desligada.', undo(() => ofVolta(foto))); },
  ofdemo: () => { if (!DEMO || ofOn()) return; demoBanco('observar'); ofBuscar(false); },
  mkclear: () => { if (C().market > 0) { setMarket(0); $('#mk')?.focus({ preventScroll: true }); } }, // apaga o valor típico definido: a estimativa volta a vir do histórico
  canceldel: () => { $('#sheet .confirm').hidden = true; $('#sheet .normal').hidden = false; $('#sheet [data-a="askdel"]').focus(); },
  pick: (d) => $(`#${d.t}`)?.click(),
  wk: (d) => { const k = +d.n ? addDays(S.week, +d.n) : today(); if (k < dMin() || k > dMax()) return; S.week = k; render(); },
  fm: (d) => { S.fmonth = +d.n ? addMonths(S.fmonth, +d.n) : mkey(today()); ABERTO = {}; render(); },
  add: () => openEntry({ d: (() => { const w = weekInfo(ctx(), S.week, today()); return today() >= w.start && today() <= w.end ? today() : w.start; })() }),
  editentry: (d) => { const e = allEntries().find((x) => x.id === d.id); if (e) openEntry({ ...e, ym: mkey(e.d) }); },
  etype: (d) => { if (entryLocked(SH.e)) return; readEntry(); SH.e.t = d.t; SH.ask = null; drawEntry(); },
  eparc: () => { readEntry(); SH.e.parc = !SH.e.parc; drawEntry(); if (SH.e.parc) $(SH.e.n ? '#e-q' : '#e-n')?.focus(); },
  fixpay: () => { const h = SH.ask, d = SH.e.d; S.fixed.items = payFixed(S.fixed.items, [{ id: h.id, ym: h.ym, d }]); save('fixed'); closeSheet(); toast(`${h.name} marcada como paga. Nada foi lançado.`); },
  fixno: () => { SH.e.asked = true; SH.ask = null; commitEntry(); },
  pickg: (d) => { if (SH.kind === 'entry') { if (entryLocked(SH.e)) SH.e.n = $('#e-n').value.trim(); else readEntry(); SH.e.g = d.id; drawEntry(); } else { readPlan(); SH.p.g = d.id; drawPlan(); } },
  delentry: () => {
    const e = SH.e, ym = e.ym || mkey(e.d), r = takeOut(month(ym).entries, e.id), links = S.plan.items.filter((p) => p.entry === e.id).map((p) => p.id);
    S.plan.items.forEach((p) => { if (p.entry === e.id) delete p.entry; });
    const pair = r ? purchasePair([r.item], S.fixed.items, r.item).fixed : null; // compra parcelada: a parcela em Contas sai junto
    const fx = pair ? acha(S.fixed.items, pair.id) : null, ids = [`m-${ym}`, 'plan', ...(fx ? ['fixed'] : [])];
    if (fx) S.fixed.items = removeFixed(ctx(), fx.item.id, today());
    applyExt(!!S.ext.todos, !!S.ext.shop); // o planejado volta a valer: confere se a tarefa já foi feita no Aranda
    // Lançamento que veio do banco: a transação fica anotada como "não conta", para a próxima busca não trazê-lo de volta.
    const doBanco = r && r.item.of && S.of ? r.item : null, anota = (desfaz) => { if (!doBanco) return; const of = apagadoPeloDono(S.of, doBanco, { agora: Date.now(), desfaz }); if (of !== S.of) { S.of = of; save('of'); } };
    anota(false);
    save(...ids); ofRever(); closeSheet();
    toast(fx ? 'Lançamento e parcelas apagados.' : doBanco ? 'Lançamento apagado. O banco não vai trazê-lo de volta.' : 'Lançamento apagado.', undo(() => { putBack(month(ym).entries, r); S.plan.items.forEach((p) => { if (links.includes(p.id)) p.entry = e.id; }); if (fx) S.fixed.items = repoe(S.fixed.items, fx); syncMarket(); anota(true); save(...ids); ofRever(); }));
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
  pdone: (d) => { const p = planOf(d.id); if (p) openEntry({ v: paidHint(p) || p.v, sp: paidHint(p), g: p.g, n: p.name, d: p.d > today() ? today() : p.d, pid: p.id, plan: p.src }); },
  pskip: (d) => { const p = planOf(d.id); if (!p) return; p.skip = true; save('plan'); if (p.src === 'aranda' && !p.done && !p.gone) finishTodo(p.ref); render(); toast('Certo: nada foi lançado.'); },
  newfixed: () => openFixed(), editfixed: (d) => openFixed(clone(fixedById(d.id))),
  fkind: (d) => { if (fixedLocked(SH.f)) return; readFixed(); SH.f.kind = d.k === 'conta' && SH.f.kind === 'assinatura' ? 'assinatura' : d.k; if (d.k === 'parcela' && !SH.f.first) SH.f.first = mkey(today()); drawFixed(); },
  fass: () => { readFixed(); SH.f.kind = SH.f.kind === 'assinatura' ? 'conta' : 'assinatura'; drawFixed(); },
  foff: () => { readFixed(); SH.f.off = !SH.f.off; drawFixed(); },
  delfixed: () => {
    // Compra parcelada: o lançamento da 1ª parcela sai junto (uma confirmação só) e o desfazer devolve os dois.
    const en = purchasePair(allEntries(), S.fixed.items, SH.f).entry, ym = en ? mkey(en.d) : null;
    const r = acha(S.fixed.items, SH.f.id), re = en ? takeOut(month(ym).entries, en.id) : null, ids = ['fixed', ...(re ? [`m-${ym}`] : [])];
    const links = re ? S.plan.items.filter((p) => p.entry === en.id).map((p) => p.id) : []; S.plan.items.forEach((p) => { if (links.includes(p.id)) delete p.entry; }); if (links.length) ids.push('plan');
    S.fixed.items = removeFixed(ctx(), SH.f.id, today());
    save(...ids); closeSheet();
    toast(re ? 'Compra parcelada apagada: lançamento e parcelas.' : 'Fixa apagada.', undo(() => { S.fixed.items = repoe(S.fixed.items, r); if (re) putBack(month(ym).entries, re); S.plan.items.forEach((p) => { if (links.includes(p.id)) p.entry = en.id; }); save(...ids); }));
  },
  pay: (d) => {
    const f = fixedById(d.id), ym = d.ym || S.fmonth; if (!f || !isYm(ym)) return;
    const era = clone({ p: f.paid?.[ym], v: f.pv?.[ym], f: f.pf?.[ym] }), task = f.task?.[ym]; f.paid ||= {}; if (f.pv) delete f.pv[ym]; if (f.pf) delete f.pf[ym];
    if (era.p) delete f.paid[ym]; else { f.paid[ym] = today(); if (task) finishTodo(task); }
    if (ABERTO.fx === f.id) ABERTO.fx = ''; save('fixed'); render();
    if (document.activeElement === document.body) $('#main .check, #main [data-a="pagas"]')?.focus({ preventScroll: true }); // a linha mudou de lista
    toast(era.p ? `${f.name} voltou para as que faltam pagar.` : `${f.name} marcada como paga.${task ? ' A tarefa no Aranda também.' : ''}`, undo(() => { const x = fixedById(d.id); if (!x) return; const poe = (k, v) => { if (v == null) { if (x[k]) delete x[k][ym]; } else (x[k] ||= {})[ym] = v; }; poe('paid', era.p); poe('pv', era.v); poe('pf', era.f); save('fixed'); }));
  },
  duetask: async (d, el) => {
    const f = fixedById(d.id), key = `due:${d.id}:${d.ym}`; if (!f || !isYm(d.ym) || BUSY.has(key) || f.task?.[d.ym]) return; // já pedida: o segundo toque não cria outra tarefa
    const due = dueDate(f, d.ym); BUSY.add(key); if (el) { el.disabled = true; el.setAttribute('aria-busy', 'true'); }
    try { const t = await createTodo(`Pagar ${f.name}`, due < today() ? today() : due); (f.task ||= {})[d.ym] = t.id; save('fixed'); toast(`Tarefa “Pagar ${f.name}” criada no Aranda.`); }
    catch (e) { toast('A tarefa não foi criada no Aranda: sem conexão agora.'); }
    BUSY.delete(key); if (!SH) render();
  },
  // Todas as contas, por tipo, com o total do mês que está na tela: é onde mora o que a lista do mês não mostra (as que não valem neste mês e as somas por tipo).
  allfixed: () => {
    const ym = S.fmonth, l = contas(), vale = (f) => fixedIn(f, ym) > 0, soma = (x) => sai(x.reduce((a, f) => a + fixedIn(f, ym), 0));
    const row = (f) => `<button class="li" data-a="editfixed" data-id="${esc(f.id)}"><span class="li-t"><span class="nm">${esc(f.name)}</span><small>${f.kind === 'parcela' ? bits(installmentNo(f, ym) ? `${int(installmentNo(f, ym))} de ${int(f.n)}` : `${plural(int(f.n), 'parcela', 'parcelas')} a partir de ${ymTxt(f.first)}`, installmentNo(f, ym) ? `até ${ymTxt(installmentLeft(f, ym).end)}` : '', installmentNo(f, ym) ? `faltam ${sai(installmentLeft(f, ym).left)}` : '') : f.off ? 'pausada' : f.first ? `a partir de ${ymTxt(f.first)}` : 'todo mês'}</small></span><span class="val">${sai(vale(f) ? fixedIn(f, ym) : f.v)}</span></button>`;
    const g = [['conta', 'Contas'], ['assinatura', 'Assinaturas'], ['parcela', 'Com parcelas']].map(([k, t]) => [t, l.filter((f) => f.kind === k && vale(f)), 1]).concat([[`Não valem neste mês (${l.filter((f) => !vale(f)).length})`, l.filter((f) => !vale(f)), 0]]).filter(([, x]) => x.length);
    SH = { kind: 'all' }; sheet({ cls: 'lan', title: 'Todas as contas', body: g.map(([t, x, v]) => `<div class="card-title"><h3 class="section-title">${t}</h3>${v ? `<span class="val">${soma(x)}</span>` : ''}</div><div class="list">${x.map(row).join('')}</div>`).join('') || '<p class="none">Nenhuma conta ainda.</p>' });
  },
  newgoal: () => openGoal(), editgoal: (d) => openGoal(clone(S.goals.items.find((g) => g.id === d.id))),
  goaloff: () => { const g = clone(S.goals.items.find((x) => x.id === SH.g.id)); g.off = !g.off; S.goals.items = setGoal(ctx(), g, today()); save('goals'); closeSheet(); toast(g.off ? 'Meta pausada.' : 'Meta retomada.'); },
  delgoal: () => { const r = acha(S.goals.items, SH.g.id); S.goals.items = removeGoal(ctx(), SH.g.id, today()); save('goals'); closeSheet(); toast('Meta apagada.', undo(() => { S.goals.items = repoe(S.goals.items, r); save('goals'); })); },
  deposit: (d) => openDeposit(S.goals.items.find((g) => g.id === d.id)), withdraw: (d) => openDeposit(S.goals.items.find((g) => g.id === d.id), 'out'),
  dmode: (d) => { SH.v = $('#d-v').value; SH.mode = d.t === 'out' ? 'out' : 'in'; drawDeposit(); },
  income: () => openIncome(), addincome: () => { readIncome(); SH.list.push({ id: uid(), name: '', v: 0, day: 0 }); drawIncome(`input[data-i="${SH.list.length - 1}"][data-k="name"]`); }, delincome: (d) => { readIncome(); SH.list.splice(+d.i, 1); drawIncome(); $('#sheet [data-a="addincome"]')?.focus(); },
  editgroup: (d) => openGroup(d.id), gcolor: (d, el) => { SH.g.c = d.c; document.querySelectorAll('#gr-c .chip').forEach((c) => { c.classList.toggle('on', c === el); c.setAttribute('aria-checked', c === el); }); },
  delgroup: () => { if (groupKeep(SH.g)) return; const c = S.cfg || (S.cfg = newCfg()), r = takeOut(c.groups, SH.g.id); save('cfg'); closeSheet(); toast('Grupo apagado.', undo(() => { putBack((S.cfg || c).groups, r); save('cfg'); })); },
  ws: (d) => { (S.cfg || (S.cfg = newCfg())).ws = +d.i; save('cfg'); render(); },
  theme: (d) => { const t = d.t === 'light' || d.t === 'dark' ? d.t : 'auto'; if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t); try { if (t === 'auto') localStorage.removeItem('real.theme'); else localStorage.setItem('real.theme', t); } catch (e) { /* sem armazenamento: vale só nesta visita */ } themeColor(); render(); },
  impck: (d) => { const r = SH.rows[+d.i]; if (r.invalida) return; r.on = !r.on; drawImport(); }, impnofix: (d) => { const r = SH.rows[+d.i]; delete r.fix; r.on = true; drawImport(); $(`#sheet [data-imp="${d.i}"]`)?.focus(); }, impgo: () => commitImport(),
  delrule: (d) => forgetRule(d.key, d.map === 'fixAlias' ? 'fixAlias' : 'rules'), clearrules: () => forgetAllRules(), // folha "Grupos lembrados"
  export: () => { download(`real-copia-${today()}.json`, backupText(), 'application/json'); toast('Cópia baixada. Guarde o arquivo em lugar seguro e não envie por mensagem.'); },
  exportcsv: () => { download(`real-lancamentos-${today()}.csv`, entriesCsv('', ''), 'text/csv;charset=utf-8'); toast('Planilha baixada.'); },
  restorego: () => { const r = restoreBackup(SH.text); closeSheet(); if (r.ok) { applyExt(!!S.ext.todos, !!S.ext.shop); render(); } toast(r.ok ? 'Cópia restaurada.' : r.erro); },
  // Sair: tenta enviar o que falta; se ainda houver algo só neste aparelho, pergunta antes (sair apaga a cópia do aparelho).
  logout: async (d, el) => {
    if (el) { el.disabled = true; el.setAttribute('aria-busy', 'true'); }
    const ep = EPOCH, before = localCopy(); // a cópia do aparelho antes de esta aba regravar: pode ter pendência de outra aba
    if (col && dirty.size) await flush().catch(() => {});
    const fora = await pendingInOtherTabs(before);
    if (el?.isConnected) { el.disabled = false; el.removeAttribute('aria-busy'); }
    if (ep !== EPOCH || !started) return; // saiu por fora enquanto perguntava: não há mais o que encerrar aqui
    if (!dirty.size && !fora) return signOut();
    askLeave(dirty.size, fora);
  },
  // "Sair mesmo assim" pergunta de novo às abas: se, com o aviso aberto, apareceu mais coisa por enviar (aqui ou em outra
  // aba), o aviso é refeito com a contagem nova em vez de sair. Só sai quando o que a pessoa leu ainda é verdade.
  logoutgo: async (d, el) => {
    const sh = SH, shown = sh?.out, ep = EPOCH; if (!shown) { closeSheet(); return signOut(); }
    if (el) { el.disabled = true; el.setAttribute('aria-busy', 'true'); }
    const fora = await pendingInOtherTabs(null), n = dirty.size;
    if (el?.isConnected) { el.disabled = false; el.removeAttribute('aria-busy'); }
    if (ep !== EPOCH || !started || SH !== sh) return; // fechou o aviso ou saiu por fora enquanto perguntava
    if (n > shown.n || fora > shown.fora) return askLeave(n, fora, true);
    closeSheet(); return signOut();
  },
  // Tela de entrada: descartar a cópia que espera a conta voltar (só a chave do Real, real:v1).
  waitask: () => redrawWait(true, '#lg-wait [data-a="waitkeep"]'), waitkeep: () => redrawWait(false, '#lg-wait [data-a="waitask"]'),
  waitdrop: () => { if (started) return; wipeLocal(); $('#lg-wait')?.remove(); toast('Alterações descartadas deste aparelho.'); $('#lg-e')?.focus(); },
};
const FORMS = {
  entry: commitEntry, plan: commitPlan, fixed: commitFixed, goal: commitGoal,
  dep: () => {
    const g = S.goals.items.find((x) => x.id === SH.id), out = SH.mode === 'out', a = moneyField($('#d-v').value); // sempre positivo: retirar é a ação, não o sinal
    // A conta e os limites estão em goalDeposit (logic.js): passar do teto ou retirar mais do que há é erro no campo, nunca corte em silêncio.
    const r = a.err ? { err: a.err } : goalDeposit(g, out ? -a.v : a.v, today());
    if (!valid([['#d-v', !r.err, r.err]])) return;
    Object.assign(g, { saved: r.goal.saved, log: r.goal.log }); save('goals'); closeSheet(); toast(out ? 'Retirada registrada.' : 'Guardado.');
  },
  first: () => {
    const a = moneyField($('#pr-v').value); if (!valid([['#pr-v', !a.err, a.err]], '#main')) return;
    const c = S.cfg || (S.cfg = newCfg()); c.income = setIncome(ctx(), [{ id: uid(), name: 'Renda', v: a.v, day: 0 }], today()); PRIM = ''; save('cfg'); render(); scrollTo(0, 0); const h = $('#main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  },
  income: () => {
    // Toda renda da lista precisa de valor: campo vazio mostra "Informe o valor." e nada é apagado. Para tirar uma renda, o botão é "Remover".
    const rules = [...document.querySelectorAll('#sheet [data-k="v"], #sheet [data-k="day"]')].map((el) => { const sel = `#sheet [data-i="${int(el.dataset.i)}"][data-k="${el.dataset.k === 'v' ? 'v' : 'day'}"]`;
      if (el.dataset.k === 'v') { const a = moneyField(el.value); return [sel, !a.err, a.err]; }
      return [sel, el.value.trim() === '' || parseDay(el.value) != null, 'Informe um dia de 1 a 31, ou deixe vazio.']; });
    if (!valid(rules)) return;
    readIncome(); const c = S.cfg || (S.cfg = newCfg()); c.income = setIncome(ctx(), SH.list.map((i) => ({ ...i, name: i.name || 'Renda' })), today()); save('cfg'); closeSheet();
  },
  close: commitClose, day: commitDay,
  group: () => { const c = S.cfg || (S.cfg = newCfg()), name = $('#gr-n').value.trim(), same = (x) => x.trim().toLocaleLowerCase('pt-BR'), dup = name && groups().some((x) => x.id !== SH.g.id && same(String(x.name || '')) === same(name));
    if (!valid([['#gr-n', name && !dup, dup ? 'Já existe um grupo com esse nome.' : 'Informe o nome.']])) return; if (!c.groups?.length) c.groups = clone(groups()); const g = c.groups.find((x) => x.id === SH.g.id); if (g) Object.assign(g, { name, c: SH.g.c }); else c.groups.push({ id: uid(), name, c: SH.g.c }); save('cfg'); closeSheet(); },
  // Valor típico da ida ao mercado: vale sobre o histórico até ser apagado (ação mkclear). Vazio e zero são recusados
  // (marketField, logic.js). As idas que ninguém ajustou à mão (sem a marca `adj`, posta em commitPlan) acompanham.
  market: () => { const a = marketField($('#mk').value); if (!valid([['#mk', !a.err, a.err]], '#main')) return; setMarket(a.v); },
  // Ligar a busca do banco: começa sempre em "só observar" (nada entra até a pessoa aprovar o primeiro lote).
  ofini: () => { const d = $('#of-ini').value, t = today(); if (!valid([['#of-ini', isDate(d) && d <= t && d >= addDays(t, -360), 'Informe uma data dos últimos 12 meses, até hoje.']], '#main')) return;
    S.of = { cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, ...(S.of || {}), ini: d, obs: true }; save('of'); render(); ofBuscar(true); },
  login: doLogin,
};
document.addEventListener('click', (ev) => {
  // Segundo toque no mesmo lugar logo depois de a folha fechar (toque duplo em "Salvar"): não vale para o que ficou embaixo.
  if (GUARD && ev.detail && !ev.target.closest?.('#sheet') && performance.now() - GUARD.t < 500 && Math.hypot(ev.clientX - GUARD.x, ev.clientY - GUARD.y) < 30) { ev.preventDefault(); return; }
  if (ev.detail && ev.target.closest?.('#sheet') && toqueRepetido(TROCA, ev.clientX, ev.clientY, performance.now())) { ev.preventDefault(); return; }
  TROCA = null; // a guarda vale só para o toque seguinte ao que trocou a folha: um toque aceito em outro lugar a desarma
  const el = ev.target.closest('[data-a]'); if (!el) { if (ev.target.id === 'sheet') closeSheet(); return; }
  if (el.disabled || el.getAttribute('aria-busy') === 'true') return;
  if (SH?.busy && el.closest('#sheet') && el.dataset.a !== 'close') return; // a folha espera a rede: só dá para fechar
  const fn = Object.hasOwn(ACT, el.dataset.a) ? ACT[el.dataset.a] : null; if (fn) { ev.preventDefault(); fn(el.dataset, el); }
});
document.addEventListener('submit', (ev) => { const f = ev.target.closest('[data-f]'); if (!f) return; ev.preventDefault(); if (Object.hasOwn(FORMS, f.dataset.f)) FORMS[f.dataset.f](); });
document.addEventListener('input', (ev) => { if (ev.target.closest?.('#sheet')) SHDIRTY = true; if (ev.target.getAttribute?.('aria-invalid')) { ev.target.removeAttribute('aria-invalid'); ev.target.removeAttribute('aria-describedby'); (ev.target.closest('[data-errbox]') || ev.target.parentElement).querySelector('.ferr')?.remove(); } 
  if (ev.target.id === 'pr-v') PRIM = ev.target.value;
  if (SH?.kind === 'fixed') { readFixed(); if ($('#f-ql')) $('#f-ql').textContent = parcTxt(SH.f); $('#f-res').innerHTML = fixedHint(); }
  if (SH?.kind === 'goal') $('#g-res').innerHTML = goalHint();
  if (SH?.kind !== 'entry') return;
  if (ev.target.id === 'e-d') { const d = ev.target.value; $('#e-dl').textContent = diaChip(d); if ($('#e-dia') && !SH.e.dia && isDate(d)) $('#e-dia').value = pkey(d).getDate(); } // o vencimento acompanha o dia da compra até a pessoa escolher outro
  if (ev.target.id === 'e-dia') SH.e.dia = parseDay(ev.target.value) ?? 0;
  if (['e-v', 'e-q', 'e-d', 'e-dia'].includes(ev.target.id) && $('#e-ph')) $('#e-ph').textContent = parcHint(money($('#e-v').value), parseTimes($('#e-q').value) ?? 0, $('#e-d').value || today(), parseDay($('#e-dia').value) ?? 0); if (ev.target.id === 'e-q' || ev.target.id === 'e-dia') $('#e-ph').scrollIntoView({ block: 'nearest' }); });
// O campo de data fica por baixo do botão "Hoje, terça": o toque abre o calendário do aparelho.
document.addEventListener('click', (ev) => { if (ev.target.id === 'e-d' && !ev.target.readOnly) try { ev.target.showPicker(); } catch (e) { /* o navegador abre do jeito dele */ } });
// Teclado do celular aberto: a janela não encolhe, só a parte visível. A folha segue a parte visível, e o botão de salvar fica acima do teclado.
const vv = window.visualViewport;
function folhaNoTeclado() { const s = $('#sheet').style, aberto = vv && vv.scale < 1.05 && innerHeight - vv.height > 80; if (aberto) { s.setProperty('top', `${vv.offsetTop}px`); s.setProperty('bottom', 'auto'); s.setProperty('height', `${vv.height}px`); } else ['top', 'bottom', 'height'].forEach((k) => s.removeProperty(k)); $('#sheet').classList.toggle('kb', !!aberto); }
vv?.addEventListener('resize', folhaNoTeclado); vv?.addEventListener('scroll', folhaNoTeclado);
const readFile = async (file) => { const buf = await file.arrayBuffer(); let text = new TextDecoder('utf-8', { fatal: false }).decode(buf); if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf); return text; }; // bancos costumam exportar em Latin-1
document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.dataset.imp != null) { const r = SH.rows[+el.dataset.imp]; r.g = el.value; r.touched = true; return; }
  if ((el.id !== 'stmt' && el.id !== 'bkp') || !el.files[0]) return;
  const file = el.files[0], opener = `#main button[data-a="pick"][data-t="${el.id}"]`;
  // Arquivo grande demais não é nem lido (fileProblem, em logic.js): o limite é 10 MB.
  const big = fileProblem(file.size, el.id === 'bkp' ? 'copia' : 'extrato'); if (big) { el.value = ''; $(opener)?.focus(); toast(big); return; }
  try {
    const text = await readFile(file); $(opener)?.focus();
    if (el.id === 'bkp') openRestore(text);
    else {
      const rows = parseStatement(text);
      if (!rows.length) toast('Nenhum lançamento encontrado nesse arquivo. Tente o CSV ou o OFX do banco.');
      else { const prep = prepare(rows.sort((a, b) => (!a.d !== !b.d ? (a.d ? 1 : -1) : a.d < b.d ? 1 : -1)), allEntries(), C().rules, { fixed: S.fixed.items, alias: C().fixAlias, today: today() }); openImport(ofOn() ? marcarDoBanco(prep, S.of) : prep, file.name); } // com o banco ligado, o que ele já trouxe e não é lançamento vem desmarcado
    }
  } catch (e) { toast('Não foi possível ler o arquivo.'); }
  el.value = '';
});
// Folha aberta: Esc fecha e o Tab dá a volta dentro dela (o resto da página fica inerte).
addEventListener('keydown', (e) => {
  if ($('#sheet').hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); closeSheet(false, true); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(); if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
});
// Ao voltar para o app: busca o que outro aparelho gravou e relê Aranda e Manga.
document.addEventListener('visibilitychange', () => { const ep = EPOCH; if (!document.hidden && started && !DEMO && adoptTabs() && !col && !SH) render(); if (!document.hidden && col) pull(col).catch(() => false).then(() => { if (ep !== EPOCH) return null; tidyCfg(); cacheLocal(); flush(); return loadExt(); }).then(() => { if (ep !== EPOCH) return; if (!SH) render(); ofAuto(); }); });

/* ---------- demonstração (dados fictícios, ?demo) ---------- */
function buildDemo() {
  if (DEMO_EMPTY) { S.cfg = newCfg(); S.ext.todos = []; S.ext.shop = []; return; }
  const t = today(), ym = mkey(t), ws = weekStart(t, 1), g = (id, d, v, n) => ({ id: uid(), d: addDays(ws, d), v, g: id, n, t: 'out' });
  const soon = addDays(t, 2) > addDays(ws, 6) ? addDays(ws, 6) : addDays(t, 2); // uma conta vencendo nesta semana, para o cartão "Vence nesta semana"
  S.cfg = { ...newCfg(), income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], market: 260, rules: { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte', 'farmacia exemplo': 'saude' }, fixAlias: { 'exemplo fit': 'f4' } };
  S.fixed.items = [
    { id: 'f1', kind: 'conta', name: 'Aluguel', v: 1700, day: 5, first: '', paid: { [ym]: t } }, { id: 'f2', kind: 'conta', name: 'Luz e internet', v: 240, day: pkey(soon).getDate(), first: '', paid: {} },
    { id: 'f3', kind: 'assinatura', name: 'Música', v: 22, day: 8, first: '', paid: { [ym]: t } }, { id: 'f4', kind: 'assinatura', name: 'Academia', v: 120, day: 10, first: '', paid: {} },
    { id: 'f5', kind: 'parcela', name: 'Notebook', v: 310, day: 15, first: addMonths(ym, -3), n: 10, paid: {} },
  ];
  S.goals.items = [{ id: 'g1', name: 'Reserva de emergência', target: 12000, saved: 3400, pm: 500, due: '', log: [{ d: addDays(t, -20), v: 500 }] }, { id: 'g2', name: 'Viagem de julho', target: 3000, saved: 600, pm: 0, due: `${addMonths(ym, 7)}-01` }];
  const es = [g('mercado', 0, 212.4, 'Compra da semana'), g('transporte', 0, 23.9, ''), g('comida', 1, 38, 'Almoço'), g('transporte', 1, 19.5, ''), g('saude', 2, 61.89, 'Farmácia'), g('comida', 2, 27.6, ''), { id: uid(), d: addDays(ws, 1), v: 80, g: '', n: 'Reembolso', t: 'in' }].filter((e) => e.d <= t);
  // semana passada, para a demonstração do fechamento: sobram R$ 87,93 quando ela cabe inteira no mesmo mês
  es.push(g('comida', -7, 42.5, 'Almoço'), g('transporte', -6, 23.9, ''), g('lazer', -5, 118, 'Show'), g('casa', -4, 187.4, 'Conserto da torneira'), g('saude', -3, 89.5, 'Farmácia'), g('compras', -2, 130, 'Tênis'));
  es.forEach((e) => month(mkey(e.d)).entries.push(e));
  S.ext.todos = [{ id: 1, date: addDays(t, 1), text: 'Cinema com a turma', done: false }, { id: 2, date: addDays(t, 2), text: 'Cortar o cabelo', done: false }, { id: 3, date: addDays(t, 9), text: 'Presente de aniversário', done: false }, { id: 4, date: t, text: 'Levar o carro na revisão', done: false }, { id: 5, date: addDays(t, 3), text: 'Ligar para o dentista', done: false }];
  S.ext.shop = [{ when: addDays(t, 3), done: false }, { when: addDays(t, 3), done: false }, { when: addDays(t, 3), done: true }, { when: addDays(t, 10), done: false }];
  if (DEMO_PAID) S.ext.shop.push({ when: t, done: true, spent: 148.9 }, { when: t, done: true, spent: 37.45 }); // ida de hoje, já comprada, com o valor pago em dois itens
  S.plan.items = [...(DEMO_PAID ? [{ id: 'p0', src: 'manga', ref: t, name: 'Ida ao mercado', d: t, v: 260, g: 'mercado', n: 2 }] : []), { id: 'p1', src: 'aranda', ref: 1, name: '', d: t, v: 70, g: 'lazer' }, { id: 'p2', src: 'aranda', ref: 2, name: '', d: t, v: 55, g: 'compras' }, { id: 'p3', src: 'aranda', ref: 3, name: '', d: t, v: 150, g: 'compras' }];
  applyExt();
  if (DEMO_BANCO === 'd6') { // o exemplo da decisão D6: valor da semana 700, gasto 310, reservado 120, e três itens na fila
    const d = demoD6(t, S.cfg.ws); S.cfg.income = d.income; S.fixed.items = []; S.goals.items = []; S.months = {}; d.entries.forEach((e) => month(mkey(e.d)).entries.push(e));
    S.ext.todos = []; S.ext.shop = []; S.plan.items = d.plan; S.of = d.of; OF.con = conferirResposta(respostaDemo(t, {}), { today: t }).conexoes; OF.est = 'ok';
  } else if (DEMO_BANCO === 'falta') { OF.erro = lerErro(503, { erro: 'nao_configurado', falta: ['API_KEY_PLUGGY', 'PLUGGY_ITEM_IDS'] }); OF.est = 'erro'; }
  else if (DEMO_BANCO) demoBanco(DEMO_BANCO);
}
/** Liga o banco fictício da demonstração. 'observar': primeira busca, nada entra. Os outros: automação ligada, como se as primeiras respostas já tivessem sido dadas. */
function demoBanco(v) {
  DEMO_BANCO = v; const lig = v !== 'observar';
  S.cfg.rules = { ...S.cfg.rules, ...DEMO_REGRAS, ...(lig ? DEMO_ENSINADO.rules : {}) };
  S.of = { ini: addDays(today(), -30), obs: !lig, cur: {}, fila: [], visto: {}, esp: {}, rend: lig ? { ...DEMO_ENSINADO.rend } : {}, nao: {}, plc: {} };
}

/* ---------- entrada ---------- */
const shell = (inside) => { document.body.classList.toggle('out', !inside); $('#nav').hidden = !inside; $('#side').hidden = !inside; };
function showLogin(msg, email = '') {
  shell(false); themeColor();
  $('#main').innerHTML = `<div class="login-wrap"><form class="card login" data-f="login" novalidate><div class="brand">${mark(64)}<h1>Real</h1><p class="small muted">Seu dinheiro, uma semana de cada vez.</p></div>
 ${waitNote()}
  <label class="field">E-mail<input class="inp" id="lg-e" type="email" autocomplete="username" value="${esc(email)}"></label><label class="field">Senha<input class="inp" id="lg-p" type="password" autocomplete="current-password"></label>
  ${msg ? `<p class="ferr" id="lg-err" role="alert">${esc(msg)}</p>` : ''}<button class="btn primary block" type="submit">Entrar</button><p class="small muted">É a mesma conta do Aranda e do Manga.</p></form></div>`;
  if (msg) { hideDoneToast(); $(email ? '#lg-p' : '#lg-e')?.focus(); }
  window.__hideSplash?.();
}
/**
 * Aviso da tela de entrada: há, neste aparelho, alterações esperando a mesma conta voltar (copyPending). É neutro: não diz
 * de quem são nem o que são. "Descartar" pede uma confirmação ali mesmo, porque o que não foi enviado não volta.
 */
function waitNote(ask = false) {
  if (DEMO || !copyPending()) return '';
  return ask ? `<div class="banner warn" id="lg-wait" role="alert"><span>Descartar apaga deste aparelho o que ainda não foi enviado para a conta. Não dá para desfazer.</span><span class="acts"><button type="button" class="btn sm ghost" data-a="waitkeep">Cancelar</button><button type="button" class="btn sm danger" data-a="waitdrop">Descartar</button></span></div>`
    : `<div class="banner" id="lg-wait"><span>Há alterações deste aparelho esperando a conta voltar. Elas são enviadas quando a mesma conta entrar. Se outra conta entrar neste aparelho, elas são descartadas.</span><span class="acts"><button type="button" class="btn sm" data-a="waitask">Descartar</button></span></div>`;
}
function redrawWait(ask, focus) { const el = $('#lg-wait'); if (!el || started) return; el.outerHTML = waitNote(ask); if (focus) $(focus)?.focus(); }
let logging = false;
async function doLogin() {
  if (logging) return; // já está entrando: o segundo toque não manda outro pedido
  const email = $('#lg-e').value.trim(), password = $('#lg-p').value; $('#lg-err')?.remove();
  if (!valid([['#lg-e', /^\S+@\S+\.\S+$/.test(email), email ? 'Confira o e-mail: falta o @ ou o final.' : 'Informe o e-mail.'], ['#lg-p', password, 'Informe a senha.']], '#main')) return;
  const b = $('#main button[type="submit"]'); logging = true; if (b) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
  let error = null; try { ({ error } = await supabase.auth.signInWithPassword({ email, password })); } catch (e) { error = e || {}; }
  logging = false;
  if (error) showLogin(error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : error.status ? 'Não foi possível entrar. Tente de novo.' : 'Sem conexão com o servidor. Verifique a internet.', email);
}
/** A cor da barra do navegador acompanha o tema (claro, escuro ou o do aparelho). */
function themeColor() { const c = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); if (c) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.removeAttribute('media'); m.setAttribute('content', c); }); }
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeColor); } catch (e) { /* navegador antigo: fica a cor do carregamento */ }
let started = false;
/** Zera tudo o que está na memória: dados, fila de envio, carimbos, folha aberta. Não mexe no aparelho. */
function reset() {
  EPOCH++; clearTimeout(ftimer); col = null; flushing = false; dirty.clear(); Object.keys(SNAP).forEach((k) => delete SNAP[k]); REJ.length = 0; rejSeen = 0;
  Object.assign(S, blank()); OF = novoOF(); SH = null; OPENER = null; TACT = null; USER = null; started = false;
  const sh = $('#sheet'); if (sh && !sh.hidden) { sh.hidden = true; sh.innerHTML = ''; $('#app').inert = false; document.body.classList.remove('locked'); }
  HIST = false; SHDIRTY = false; BUSY.clear(); PEND_AT = 0;
  const t = $('#toast'); if (t && !t.hidden) { clearTimeout(tt); t.hidden = true; t.innerHTML = ''; } // mensagem de antes ("Gasto registrado.") não fica na tela de entrada nem passa para a conta seguinte
}
/**
 * Há, no aparelho, uma cópia com dono e com alteração que ainda não foi para a conta, dentro do prazo de espera (30 dias)?
 * A regra está em waitingCopy (logic.js). Só lê; não muda nada.
 */
function copyPending() { try { return !!waitingCopy(JSON.parse(localStorage.getItem(LS) || 'null'), Date.now()) || tabCopies(tabKeys(true), '', Date.now()).keep.length > 0; } catch (e) { return false; } }
/**
 * Sem sessão, a cópia do aparelho ou some ou fica enxuta: se guarda alteração por enviar, fica só com os documentos
 * pendentes, o id da conta e a data (waitingCopy), esperando a mesma conta voltar por até 30 dias; o resto dela (o que
 * a conta já tem, tarefas do Aranda, compras do Manga) é apagado. Sem nada por enviar, ou vencido o prazo, some inteira.
 */
function dropIdleCopy() {
  // Sem cópia à espera da conta, o carimbo da última visita ao cartão do banco (id da conta e hora) também sai do aparelho.
  try { const w = waitingCopy(JSON.parse(localStorage.getItem(LS) || 'null'), Date.now()); if (w) localStorage.setItem(LS, JSON.stringify(w)); else dropKeys([LS, 'real:of-visto']); }
  catch (e) { dropKeys([LS, 'real:of-visto']); } // cópia ilegível ou sem espaço para regravar: não fica nada
  dropKeys(tabCopies(tabKeys(true), '', Date.now()).drop); // fila de aba vencida ou torta sai; a que está no prazo já é enxuta (só o que falta enviar)
}
/**
 * Saiu da conta: zera a memória e volta para a entrada, que nunca mostra dado nenhum.
 * - Pelo botão Sair desta aba (`byButton`): apaga a cópia do aparelho. A pessoa já foi avisada se havia algo por enviar.
 * - Por fora (outra aba, outro app do mesmo endereço, sessão vencida): se há alteração por enviar, fica no aparelho só
 *   o que falta enviar (dropIdleCopy), marcado com o id da conta e a data; é enviado quando a mesma conta voltar
 *   (loadLocal + pull), descartado se outra entrar (loadLocal) e descartado depois de 30 dias. Sem nada por enviar, tudo é apagado.
 * O Real só mexe na própria chave (real:v1): não toca em manga:v1 nem no IndexedDB do Aranda.
 */
function leave(msg, byButton = false) {
  if (!byButton && USER && dirty.size) cacheLocal();
  reset();
  if (byButton) wipeLocal(); else dropIdleCopy();
  showLogin(msg);
}
let LEAVING = false; // o botão Sair desta aba está em andamento: o SIGNED_OUT que vier é dele
// Outra aba do Real aberta na mesma conta recebe a saída "por fora" e, se tiver alteração por enviar, guardaria a cópia à
// espera. Mas quando a saída veio do botão Sair, a pessoa já foi avisada de que o que não foi enviado se perde: nada pode
// ficar no aparelho. Por isso a aba do botão avisa as outras por um canal só do Real (BroadcastChannel 'real:saida').
// O aviso vale para a saída que vem logo atrás dele (até 15 s, contados de quando foi enviado) e é gasto nela; uma entrada
// nova também o apaga. Se chegar depois de esta aba já ter saído e regravado a cópia, a cópia é apagada na hora.
const BYE = (() => { try { return new BroadcastChannel('real:saida'); } catch (e) { return null; } })();
// A marca da saída pelo botão: id da conta e hora, sem dado nenhum, gravada no aparelho ANTES de encerrar a sessão. A aba
// que recebe a saída (na hora ou ao acordar, muito depois) lê a marca: se já estava dentro quando ela foi gravada, a saída
// foi pelo botão e nada fica no aparelho (leftByButton, logic.js). Substitui a janela de 15 s, que deixava a aba que
// acordava depois guardar de novo o que a pessoa mandou apagar.
const MK = 'real:saiu';
let SINCE = 0; // quando esta aba entrou na conta
const readMark = () => { try { return JSON.parse(localStorage.getItem(MK) || 'null'); } catch (e) { return null; } };
const byButtonMark = () => leftByButton(readMark(), USER, SINCE, Date.now());
const byeSayMsg = (m) => { try { BYE?.postMessage(m); } catch (e) { /* sem canal: vale só a cópia do aparelho */ } };
const byeSay = (by) => { try { BYE?.postMessage({ by, t: Date.now() }); } catch (e) { /* sem canal: vale o comportamento de saída por fora */ } };
// Antes de sair, a aba do botão pergunta às outras se têm algo por enviar ('pergunta'); cada aba que está dentro da conta
// responde com quantos documentos tem na fila ('resposta'). Sem isso, a aba do botão, sem nada pendente, sairia sem
// aviso e a pendência da outra aba seria apagada junto. A espera é curta (ASK_MS): aba que não responde a tempo (dormindo,
// ou já fechada) é coberta pela cópia do aparelho, lida antes (pendingElsewhere, em logic.js).
const ASK_MS = 400;
let ASK = null; // { q, got: Map(aba -> quantos) } enquanto esta aba espera as respostas
const localCopy = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } };
async function pendingInOtherTabs(before) {
  const mine = [...dirty], ask = BYE && !DEMO ? { q: `${TAB}-${Date.now()}`, got: new Map() } : null;
  if (ask) { ASK = ask; byeSayMsg({ by: 'pergunta', q: ask.q }); await new Promise((r) => setTimeout(r, ASK_MS)); if (ASK === ask) ASK = null; }
  // Depois da espera: a fila que cada outra aba deixou no aparelho (real:pend:*), mais a cópia inteira como estava antes.
  // A fila de outra aba conta inteira, mesmo quando é do mesmo documento que esta aba tem na fila (são alterações diferentes).
  const ids = new Set(); for (const c of tabCopies(tabKeys(), USER, Date.now()).keep) c.pend.forEach((id) => ids.add(id));
  const said = ask ? [...ask.got.values()] : [];
  return Math.max(pendingElsewhere(before, USER, mine, said), pendingElsewhere({ uid: USER, pend: [...ids] }, USER, [], said));
}
BYE?.addEventListener('message', (ev) => {
  if (DEMO) return;
  if (ev.data?.by === 'pergunta') { if (started && typeof ev.data.q === 'string') byeSayMsg({ by: 'resposta', q: ev.data.q, tab: TAB, n: dirty.size }); return; }
  if (ev.data?.by === 'resposta') { if (ASK && ev.data.q === ASK.q && typeof ev.data.tab === 'string') ASK.got.set(ev.data.tab, ev.data.n); return; }
  if (ev.data?.by !== 'botao' || started) return; // ainda dentro: a saída vem a seguir e a marca do aparelho (MK) diz que foi pelo botão
  wipeLocal(); $('#lg-wait')?.remove(); // já saiu (e pode ter guardado a cópia à espera): apaga, e o aviso da entrada sai junto
});
/**
 * Encerra a sessão neste aparelho. A saída local não depende de internet. Se mesmo assim ela falhar e a sessão continuar
 * de pé, nada é apagado: a pessoa segue dentro, com os dados no aparelho, e é avisada.
 */
async function signOut() {
  let still = false;
  const alive = async () => { try { return !!(await supabase.auth.getSession()).data?.session; } catch (e) { return true; } };
  let prev = null; try { prev = localStorage.getItem(MK); if (USER) localStorage.setItem(MK, JSON.stringify({ uid: USER, t: Date.now() })); } catch (e) { /* sem armazenamento: não há cópia para apagar */ }
  LEAVING = true; byeSay('botao');
  try { const { error } = await supabase.auth.signOut({ scope: 'local' }); if (error) still = await alive(); } catch (e) { still = await alive(); }
  if (still) { LEAVING = false; try { if (prev == null) localStorage.removeItem(MK); else localStorage.setItem(MK, prev); } catch (e) { /* sem armazenamento */ } toast('Não foi possível sair agora. Nada foi apagado deste aparelho. Tente de novo.'); return; }
  if (started) leave(undefined, true); else wipeLocal();
  LEAVING = false;
}
function start(user) {
  if (started && !DEMO && user !== USER) reset(); // entrou outra conta sem passar pela saída: nada da anterior fica na memória
  if (started) return; reset(); started = true; USER = user; SINCE = Date.now(); shell(true); themeColor();
  if (DEMO) buildDemo(); else { loadLocal(); adoptTabs(); tidyCfg(); applyExt(!!S.ext.todos, !!S.ext.shop); warnRejected(); }
  S.view = viewOf(location.hash.slice(1)); if (location.hash.length > 1) syncHash(); render(); window.__hideSplash?.(); // endereço que não é tela (#xyz, #constructor): já abre na Semana, com o endereço acertado
  if (!DEMO) { ofLeVisto(); initRemote(user).catch(() => {}); }
  else if (ofOn() && DEMO_BANCO !== 'd6') ofBuscar(false).then(() => (['vencido', 'erro'].includes(DEMO_BANCO) ? ofBuscar(false) : null)); // demonstração: o banco fictício responde na hora
}
// `cru` põe documentos na memória SEM passar pelo conferente (só existe na demonstração): é como o roteiro prova que a tela
// escapa o que mostra mesmo se um dado ruim chegasse até ela.
if (DEMO) { window.__realDemo = { tarefas: () => clone(S.ext.todos || []), regras: rememberedRules, descartados: rejected, cru: (docs) => { Object.entries(docs).forEach(([id, b]) => put(id, b)); render(); } }; start(null); } // só na demonstração: deixa o roteiro de conferência ver o Aranda simulado
else if (!supabase) { shell(false); $('#main').innerHTML = `<div class="login-wrap"><div class="card login"><div class="brand">${mark(64)}<h1>Configuração pendente</h1></div><p class="muted">Falta informar o projeto Supabase em web/.env. Veja o README.</p></div></div>`; window.__hideSplash?.(); }
else supabase.auth.onAuthStateChange((ev, s) => { if (s) start(s.user.id); else if (ev === 'SIGNED_OUT') { const botao = LEAVING || byButtonMark(); leave(undefined, botao); } else if (ev === 'INITIAL_SESSION') { dropIdleCopy(); showLogin(); } }); // abriu sem sessão: cópia sem nada por enviar é apagada
