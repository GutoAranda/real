// Avisos do Real (o conselheiro): quando avisar, com que números e quando ficar quieto. DESIGN.md, seção 16; ordem da Claudia, etapa 1.
// Funções puras, sem rede: tudo é calculado no aparelho com o dinheiro do próprio dono. Humor e alimentação NÃO entram aqui, nem o que vem do Aranda e do Manga.
// O que fica guardado é cfg.avisos, só com marcas (nunca a frase, o valor, o grupo, a conta ou a meta). É uma lista com id: na mescla de dois
// aparelhos vale a última mudança de CADA marca (mergeDoc, em logic.js). As marcas:
//   { id: 'x-<tipo>', off: 1 | 0 }    "Não avisar mais sobre isso" (0: religado)
//   { id: 's<0 a 7>', k, t }          o aviso `t` foi mostrado na semana que começa em `k` ('s': durante; 'f': ao fechar)
//   { id: 's<0 a 7>v', k, v }         visto: 1 "Entendi"; 2 por ter desligado; 0 desfeito. É outra marca para um aparelho que só mostrou não apagar o visto do outro
// O número do id gira de 8 em 8 semanas: a lista nunca passa de 37 marcas.
import { addDays, dayDiff, isDate, mkey, r2, alive, weekStart, weekInfo, weekView, monthPace, fixedIn, dueDate, MAX_MONEY } from './logic.js';
import { inteiro, podeFechar } from './fila.js';
import { custo } from './calmo-telas.js';

/** Os cinco avisos, na ordem de Ajustes e, dentro de cada lugar, na ordem de prioridade. lugar: 'f' ao fechar a semana, 's' durante ela. */
export const AVISOS = [
  { tipo: 'aperto', lugar: 'f', nome: 'Semanas apertadas', apoio: 'três das últimas quatro passaram' },
  { tipo: 'grupo', lugar: 'f', nome: 'Gasto acima do costume', apoio: 'um grupo acima da média' },
  { tipo: 'sobra', lugar: 'f', nome: 'Sobra seguida', apoio: 'três semanas seguidas com sobra' },
  { tipo: 'contas', lugar: 's', nome: 'Contas do mês', apoio: 'o que resta do mês não cobre as contas' },
  { tipo: 'rapida', lugar: 's', nome: 'Semana indo rápido', apoio: 'quase tudo usado logo no começo' },
].map((a) => ({ ...a, assunto: a.nome.toLowerCase() }));
/** Semanas fechadas de que uma comparação precisa. */
export const SEMANAS_BASE = 4;
const GRUPO_PCT = 30, GRUPO_REAIS = 40, RAPIDA_PCT = 80, RAPIDA_DIAS = 3; // escolha da Claudia, sem teste de uso

/* ---------- as marcas ---------- */

const GIRO = 8;
const TIPOS = AVISOS.map((a) => a.tipo), ID_MARCA = /^([sf])([0-7])(v?)$/;
const lista = (cfg) => (Array.isArray(cfg?.avisos) ? cfg.avisos : []);
const vaga = (lugar, k) => { const n = Math.floor(dayDiff('2024-01-01', k) / 7) % GIRO; return `${lugar}${(n + GIRO) % GIRO}`; };
/** Uma marca de cfg.avisos vinda de fora está no formato? (conferirDoc, em backup.js) */
export function marcaOk(m) {
  const campos = Object.keys(m).filter((c) => c !== 'id' && c !== 'u').sort().join();
  if (typeof m.id !== 'string') return false;
  if (m.id.startsWith('x-')) return TIPOS.includes(m.id.slice(2)) && campos === 'off' && (m.off === 0 || m.off === 1);
  const p = ID_MARCA.exec(m.id); if (!p || !isDate(m.k)) return false;
  return p[3] ? campos === 'k,v' && [0, 1, 2].includes(m.v) : campos === 'k,t' && AVISOS.some((a) => a.tipo === m.t && a.lugar === p[1]);
}
const desligado = (cfg, tipo) => lista(cfg).some((m) => m.id === `x-${tipo}` && m.off === 1);
/** As marcas do lugar para a semana que começa em `k`. Menos de 7 dias de diferença é a mesma semana: trocar o dia em que ela começa não abre outro aviso. */
const marcasDe = (cfg, lugar, k) => lista(cfg).filter((m) => ID_MARCA.exec(m.id)?.[1] === lugar && isDate(m.k) && Math.abs(dayDiff(m.k, k)) < 7);
/** Troca (ou põe) uma marca. Devolve a lista nova, ou a mesma se nada mudou. */
function poe(l, marca) {
  const i = l.findIndex((m) => m.id === marca.id), era = l[i];
  if (era && Object.keys(marca).every((c) => era[c] === marca[c])) return l;
  return i < 0 ? [...l, marca] : l.map((m, j) => (j === i ? marca : m));
}
/** O que esta semana já viu: { fim: não cabe mais nada, tipo: o aviso que já apareceu, ou '' }. */
function jaViu(cfg, lugar, k) {
  const ms = marcasDe(cfg, lugar, k), m = ms.find((x) => x.t);
  return { fim: ms.some((x) => x.v > 0) || !!(m && desligado(cfg, m.t)), tipo: m?.t || '' };
}

/* As ações da tela. Todas recebem a configuração (cfg) e devolvem a lista nova para gravar em cfg.avisos, ou null se não há o que gravar.
   `aviso` é o que avisoAoFechar ou avisoDaSemana devolveu. Nenhuma altera o que recebe. */
const muda = (cfg, ...marcas) => { const l = lista(cfg), n = marcas.reduce(poe, l); return n === l ? null : n; };
/** O aviso apareceu na tela: gasta o limite da semana. Chamar só depois de desenhar; repetir não grava de novo. */
export const mostrouAviso = (cfg, { lugar, k, tipo }) => muda(cfg, { id: vaga(lugar, k), k, t: tipo });
const visto = ({ lugar, k }, v) => ({ id: `${vaga(lugar, k)}v`, k, v });
/** "Entendi". */
export const entendiAviso = (cfg, a) => muda(cfg, { id: vaga(a.lugar, a.k), k: a.k, t: a.tipo }, visto(a, 1));
/** "Não avisar mais sobre isso": desliga o assunto, e nada vem no lugar nesta semana. */
export const desligaAviso = (cfg, a) => muda(cfg, { id: vaga(a.lugar, a.k), k: a.k, t: a.tipo }, { id: `x-${a.tipo}`, off: 1 }, visto(a, 2));
/** "Desfazer", logo depois de desligar: o aviso volta como estava. "Entendi" dado em outro aparelho continua valendo. */
export const voltaAviso = (cfg, a) => muda(cfg, { id: `x-${a.tipo}`, off: 0 }, ...(marcasDe(cfg, a.lugar, a.k).some((m) => m.v === 2) ? [visto(a, 0)] : []));
/** "Religar", em Ajustes. O que já foi visto nesta semana segue visto. */
export const religaAviso = (cfg, tipo) => (desligado(cfg, tipo) ? muda(cfg, { id: `x-${tipo}`, off: 0 }) : null);

/* ---------- as frases ---------- */

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const rs = (n) => `R$\u00a0${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`; // reais já inteiros
const dow = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const naoDia = (d) => `${[0, 6].includes(dow(d)) ? 'no' : 'na'} ${DIAS[dow(d)]}`;
function quando(d, today) {
  const n = dayDiff(today, d), dia = Number(d.slice(8));
  if (n < 0) return n === -1 ? 'que venceu ontem' : `que venceu no dia ${dia}`;
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n <= 6 ? naoDia(d) : `no dia ${dia}`;
}

/* ---------- ao fechar a semana ---------- */

/** As 4 semanas antes da que começa em `k` estão todas fechadas? Só semana fechada entra em comparação. */
const temBase = (cfg, k) => Array.from({ length: SEMANAS_BASE }, (_, i) => addDays(k, -7 * (i + 1))).every((s) => cfg?.closes?.[s]?.to);

const REGRAS = {
  // 3 das últimas 4 passaram, contando a que está fechando. Só na semana passada: numa mais antiga, "últimas quatro" seria mentira.
  aperto({ ctx, k, today, atual, antes }) {
    if (addDays(k, 7) !== weekStart(today, ctx.cfg?.ws ?? 1)) return null;
    const n = [atual, ...antes.slice(0, 3)].filter((v) => v.state === 'passou').length;
    return n < 3 ? null : { n, texto: `${n === 4 ? 'As últimas quatro' : 'Três das últimas quatro'} semanas passaram do valor. Quer rever as contas e as metas do mês?` };
  },
  // Um grupo 30% E R$ 40 acima da média das 4 anteriores. Mais de um: o de maior diferença.
  grupo({ ctx, k, today, periodo }) {
    const gastos = (s) => weekInfo(ctx, s, today).byGroup, c = (v) => Math.round((v || 0) * 100), agora = gastos(k), eram = [1, 2, 3, 4].map((i) => gastos(addDays(k, -7 * i)));
    const acima = Object.keys(agora).map((g) => { const soma = eram.reduce((a, o) => a + (Object.hasOwn(o, g) ? c(o[g]) : 0), 0); return { g, v: c(agora[g]), soma, dif: 4 * c(agora[g]) - soma }; }) // tudo x 4, em centavos: sem dividir, sem arredondar
      .filter((x) => x.dif >= 4 * GRUPO_REAIS * 100 && 400 * x.v >= (100 + GRUPO_PCT) * x.soma).sort((a, b) => b.dif - a.dif || (a.g < b.g ? -1 : 1))[0];
    if (!acima) return null;
    const nome = (ctx.cfg?.groups || []).find((x) => x.id === acima.g)?.name || 'Outros', v = custo(acima.v / 100), media = inteiro(acima.soma / 400);
    const semana = addDays(k, 7) === weekStart(today, ctx.cfg?.ws ?? 1) ? 'na semana passada' : `na semana de ${periodo(k, addDays(k, 6))}`;
    return { grupo: acima.g, v, media, texto: `${nome}: ${rs(v)} ${semana}. Nas quatro anteriores, ${!acima.soma ? 'não houve gasto nesse grupo' : `a média foi ${media ? rs(media) : `menos de ${rs(1)}`}`}.` };
  },
  // 3 ou mais semanas seguidas com sobra de R$ 1 ou mais, contando a que está fechando, e uma meta aberta (a primeira da tela Metas).
  sobra({ ctx, k, atual, antes }) {
    if (atual.state !== 'sobra') return null;
    let n = 1; while (n <= SEMANAS_BASE && antes[n - 1].state === 'sobra') n++;
    // Antes das 4 já calculadas vale o que o fechamento registrou: refazer a conta de anos de semanas travaria a tela.
    if (n > SEMANAS_BASE) for (let s = addDays(k, -7 * n); ctx.cfg.closes[s]?.to && ctx.cfg.closes[s].v >= 1; s = addDays(s, -7)) n++;
    const meta = alive(ctx.goals || []).find((g) => r2((g.saved || 0)) < g.target);
    if (n < 3 || !meta || r2((meta.saved || 0) + atual.free) > MAX_MONEY) return null;
    const falta = custo(Math.max(0, r2(meta.target - (meta.saved || 0) - atual.free)));
    return { n, v: atual.big, meta: meta.id, falta, texto: `${n === 3 ? 'Terceira semana seguida' : `Já são ${n} semanas seguidas`} com sobra. Se guardar ${atual.big === 1 ? 'este' : 'estes'} ${rs(atual.big)} na meta ${meta.name}, ${falta ? `${falta === 1 ? 'falta' : 'faltam'} ${rs(falta)}` : 'ela fica completa'}.` };
  },

  /* durante a semana */

  // O que resta do mês (o mesmo da tela Mês) ficou negativo e ainda há conta a pagar neste mês.
  contas({ ctx, today }) {
    const ym = mkey(today), falta = custo(-monthPace(ctx, ym, today).left); if (!(falta > 0)) return null;
    const abertas = alive(ctx.fixed || []).filter((f) => !f.paid?.[ym] && fixedIn(f, ym) > 0).map((f) => ({ id: f.id, nome: f.name, v: custo(fixedIn(f, ym)), d: dueDate(f, ym) })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : String(a.nome) < String(b.nome) ? -1 : 1));
    if (!abertas.length) return null;
    const c = abertas[0];
    return { falta, conta: c.id, texto: `${falta === 1 ? 'Falta' : 'Faltam'} ${rs(falta)} para fechar as contas do mês. ${abertas.length === 1 ? 'Falta pagar' : 'A próxima é'} ${c.nome}, ${rs(c.v)}, ${quando(c.d, today)}.` };
  },
  // Até o terceiro dia, 80% ou mais do valor da semana já gasto. Só enquanto sobra: depois disso quem fala é o cartão de cima.
  rapida({ ctx, k, today }) {
    if (dayDiff(k, today) >= RAPIDA_DIAS) return null;
    const v = weekView(ctx, today, today), d = v.detail, c = (x) => Math.round(x * 100);
    if (v.state !== 'sobra' || !(d.total > 0) || 100 * c(d.spent + d.conferir) < RAPIDA_PCT * c(d.total)) return null;
    const total = inteiro(d.total), separado = custo(d.reserved), foram = total - separado - v.big; // a soma fecha à vista (DESIGN.md, 16.2)
    if (foram < 1) return null;
    return { total, separado, foram, restam: v.big, porDia: v.tip, texto: `${foram === 1 ? 'Já foi' : 'Já foram'} ${rs(foram)} dos ${rs(total)} da semana${separado ? `, e ${rs(separado)} ${separado === 1 ? 'está separado' : 'estão separados'} para planos` : ''}. ${v.big === 1 ? 'Resta' : 'Restam'} ${rs(v.big)} até ${DIAS[v.endDow]}${v.tip ? `, uns ${rs(v.tip)} por dia` : ''}.` };
  },
};

/** O primeiro aviso do lugar que vale, respeitando o que já apareceu na semana. Aviso já mostrado e não visto continua sendo ele: não troca por outro. */
function escolhe(lugar, x) {
  const { cfg } = x.ctx, ja = jaViu(cfg, lugar, x.k); if (ja.fim) return null;
  for (const a of AVISOS) {
    if (a.lugar !== lugar || desligado(cfg, a.tipo) || (ja.tipo && ja.tipo !== a.tipo)) continue;
    const r = REGRAS[a.tipo](x);
    if (r) { const { texto, ...dados } = r; return { tipo: a.tipo, lugar, k: x.k, assunto: a.assunto, texto, dados }; }
  }
  return null;
}

/**
 * Resposta sua faltando ou banco atrasado: o Real fica quieto, porque os números ainda podem mudar.
 *   esperam: quantas respostas faltam (faltamBanco, em app.js); ini: início da busca ('' = sem banco); ate: contadoAte, em fila.js;
 *   ruim: a ligação com o banco tem problema (ofRuim). O banco conta sempre até a véspera da última atualização: até anteontem está em dia.
 */
const quieto = ({ esperam = 0, ini = '', ate = null, ruim = false, today }) => !isDate(today) || esperam > 0 || (!!ini && (!!ruim || !ate || ate < addDays(today, -2)));

/**
 * O aviso do cartão de fechar a semana que contém `k`, ou null. ctx: o mesmo de weekView.
 * o: { today, esperam, ini, ate, ruim (ver `quieto`), periodo: (início, fim) -> "8 a 14 dez" }.
 * Devolve { tipo, lugar, k (início da semana), assunto, texto, dados }. `texto` é texto puro: na tela, passa por esc().
 * Semana já fechada, ou fechada e reaberta, não tem aviso: fechar conta como visto.
 */
export function avisoAoFechar(ctx, k, o) {
  const { today, periodo = (a, b) => `${a.slice(8)}/${a.slice(5, 7)} a ${b.slice(8)}/${b.slice(5, 7)}` } = o;
  if (quieto(o) || !isDate(k)) return null;
  const s = weekStart(k, ctx.cfg?.ws ?? 1), fim = addDays(s, 6);
  if (today <= fim || Object.hasOwn(ctx.cfg?.closes || {}, s) || podeFechar({ ini: o.ini, ate: o.ate, fim, today }) !== 'pode' || !temBase(ctx.cfg, s) || jaViu(ctx.cfg, 'f', s).fim) return null;
  const ver = (i) => weekView(ctx, addDays(s, -7 * i), today);
  return escolhe('f', { ctx, k: s, today, periodo, atual: ver(0), antes: [1, 2, 3, 4].map(ver) });
}

/**
 * O aviso de durante a semana de hoje, ou null. o: { today, esperam, ini, ate, ruim, pedido }.
 * pedido: há um cartão de pedido à vista na Semana. Um por vez: o aviso espera e, como não aparece, não gasta o limite da semana.
 */
export function avisoDaSemana(ctx, o) {
  return quieto(o) || o.pedido ? null : escolhe('s', { ctx, k: weekStart(o.today, ctx.cfg?.ws ?? 1), today: o.today });
}

/**
 * "Avisos do Real", em Ajustes: { avisos: [{ tipo, nome, apoio, ligado }], apoio: "todos ligados"…, faltam }.
 * faltam: ainda não há 4 semanas fechadas seguidas antes da próxima a fechar ("Ainda faltam semanas para comparar.").
 */
export function avisosEmAjustes(cfg, today) {
  const avisos = AVISOS.map(({ tipo, nome, apoio }) => ({ tipo, nome, apoio, ligado: !desligado(cfg, tipo) })), n = avisos.filter((a) => !a.ligado).length;
  const esta = weekStart(today, cfg?.ws ?? 1), passada = addDays(esta, -7);
  return { avisos, apoio: !n ? 'todos ligados' : n === avisos.length ? 'todos desligados' : n === 1 ? '1 desligado' : `${n} desligados`, faltam: !temBase(cfg, cfg?.closes?.[passada]?.to ? esta : passada) };
}
