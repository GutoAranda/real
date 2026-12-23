// Sorteio de semanas (Bia): banco, planos, contas, lançamentos à mão, custos do Aranda e idas do Manga em QUALQUER ordem de chegada, em um ou dois aparelhos.
// Confere que nada pesa duas vezes nem some. Sem tela e sem rede: chama as funções dos dois apps, como a tela chama. Dados inventados.
// Uso: node scripts/sorteio-semanas.mjs [--n 20000] [--semente 1] [--sem-abertos] [--ver 5]
// Antes do sorteio, uma tabela de casos com a conta à mão (semana de 1.260 = 5.580 / 31 x 7; semana de 980 = 4.340 / 31 x 7).
//   --contas N: quantos sorteios da conta que muda depois de paga (RAFA-4), com o pagamento do banco antes ou depois de o dono marcar e apagar (RAFA-5). Padrão: o mesmo de --n.
//   --pares N: quantos sorteios de gastos do banco e lançamentos à mão de valores próximos, sem conta nem plano (DECISAO-2). Padrão: o mesmo de --n.
//   SORTEIO-1: além do certo e errado, mede quantas vezes o app escolhe sozinho entre dois gastos que servem para o mesmo plano. Não falha por isso.
//   REAL_DIR e ARANDA_DIR: outra versão do código (para provar que o roteiro acha o defeito antigo). Padrão: este repositório e ../gutoaranda/treinos-custo.
//   --sem-abertos: deixa de fora os defeitos já relatados que esperam decisão (ABERTOS, abaixo) e só falha com defeito novo. Hoje não há nenhum: os seis
//   casos da Bia (BIA-1 a BIA-6) foram corrigidos pelo Rafa e viraram falha comum, com ou sem a opção.
//
// De onde vem o "certo": de uma conta feita aqui, em centavos, sem usar as funções da semana do app. Cada sorteio tem uma verdade escondida (qual gasto do
// banco É qual plano, conta ou lançamento à mão), e o dono de mentira responde sempre a verdade.
//   A cada passo:  semana = valor da semana - cada gasto do banco uma vez - cada lançamento à mão - planos separados. Plano que combina com um gasto do banco
//                  solto e sem resposta não é separado. O número de planos em dúvida é o maior possível: um plano para um gasto. O gasto que é uma conta do mês pesa
//                  só o que passa dela, e o que repete um lançamento à mão não pesa (vale o do dono). "Qual dos planejados?" é gasto como os outros.
//                  KK-1: o que o dono lançou à mão também pode ser a conta do mês (5% ou R$ 2, até 5 dias, sem olhar o nome) ou o plano. O modelo confere cada
//                  par que o app diz (cabe na regra, um lançamento por conta) e que são tantos quantos dá para fazer.
//                  KK1-A: o banco e o do dono podem trazer a mesma conta com valor e dia diferentes: do dono, então, não pesa nada; vale o do banco.
//   Entrada extra (do banco e à mão) soma na semana e nunca é conta nem plano. Com o banco desligado (nunca ligado, ou desligado naquele passo), o número é o mesmo.
//   No fim:        cada compra de verdade conta uma vez, e cada plano ou conta sem compra também.
//   Sempre:        cada gasto do banco está em um lugar só (lançamento, fila ou anotado), e o Mês (spent) conta cada um uma vez.
import path from 'node:path'; import { existsSync } from 'node:fs'; import { fileURLToPath, pathToFileURL } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : Number(process.argv[i + 1]); };
const REAL = process.env.REAL_DIR || RAIZ, ARANDA = process.env.ARANDA_DIR || path.join(RAIZ, '..', 'gutoaranda', 'treinos-custo');
const de = (d, f) => { const p = path.join(d, f); if (!existsSync(p)) { console.error(`não achei ${p}`); process.exit(2); } return import(pathToFileURL(p).href); };
const L = await de(REAL, 'web/src/logic.js'), O = await de(REAL, 'web/src/of.js'), T = await de(REAL, 'web/src/of-tela.js'), A = await de(ARANDA, 'web/src/data/real.js');
const N = arg('n', 20000), SEMENTE = arg('semente', 1), VER = arg('ver', 5), SEM_ABERTOS = process.argv.includes('--sem-abertos');
const mesclar = T.mesclar || ((id, a, b) => { const m = L.mergeDoc(a, b); return id === 'of' ? T.mesclaOf(m, a, b) : id === 'plan' && L.umPorRef ? L.umPorRef(m) : m; }); // versão antiga do app não tinha `mesclar`
const jaEntrou = O.jaEntrou || (() => []), banco = O.bancoNaSemana || ((e, a, b) => O.filaNaSemana(e.of, a, b, e.plan, e.fixed));

const HOJE = '2027-01-13', ATUAL = ['2027-01-11', '2027-01-17'], PASSADA = ['2027-01-04', '2027-01-10'], YM = '2027-01', c = (v) => Math.round(v * 100), rs = (x) => (x / 100).toFixed(2).replace('.', ',');
const sem = (d) => (d >= ATUAL[0] && d <= ATUAL[1] ? 1 : d >= PASSADA[0] && d <= PASSADA[1] ? 0 : -1), tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LOJAS = { padaria: ['PADARIA EXEMPLO', 'comida', 1], mercado: ['MERCADO EXEMPLO', 'mercado', 1], farmacia: ['FARMACIA EXEMPLO', 'saude', 1], loja: ['LOJA EXEMPLO', 'compras', 0], otica: ['OTICA EXEMPLO', 'saude', 0], pix: ['PIX ENVIADO MARIA EXEMPLO', 'lazer', 0] };
const CONTAS = [['LUZ EXEMPLO', 'Luz', 1], ['AGUA EXEMPLO', 'Agua', 0], ['ESCOLA EXEMPLO', 'Escola', 1]]; // nome no banco, nome da conta, descrição já ensinada como gasto da casa
const ABERTOS = {};
// A regra de valor próximo, refeita aqui, em centavos inteiros.
const perto = (v, p) => Math.abs(c(v) - c(p)) <= Math.max(Math.round(c(p) * 0.05), 200);

function gerador(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { p: (x) => f() < x, i: (a1, b) => a1 + Math.floor(f() * (b - a1 + 1)), de: (l) => l[Math.floor(f() * l.length)] }; }

/** Um sorteio: as compras de verdade, com a verdade escondida, e a ordem dos acontecimentos. */
function sorteia(s) {
  const r = gerador(s), usados = new Set(), ev = [], S = { s, renda: r.i(200000, 900000) / 100, contas: [], tx: {}, plano: {}, mao: {}, dois: r.p(0.3), semBanco: r.p(0.15) };
  const livre = (v) => { while (usados.has(v)) v++; usados.add(v); return v; }, dia = (w) => (w ? `2027-01-${r.i(11, 13)}` : `2027-01-0${r.i(4, 9)}`), base = r.i(500, 30000);
  const valor = () => livre(r.p(0.35) ? Math.max(300, base + r.i(-150, 150)) : r.i(300, 40000)); let n = 0, viagem = 0;
  for (let k = r.i(1, 5); k > 0; k--) { // uma compra: pode ter banco, plano e lançamento à mão
    const w = r.p(0.8) ? 1 : 0, loja = r.de(Object.keys(LOJAS)), v = valor(), i = ++n, temB = r.p(0.8) && !S.semBanco, temP = r.p(temB ? 0.65 : 0.7), temM = r.p(temB ? 0.25 : 0.5), d = dia(w);
    if (temB) { S.tx[i] = { d, v: v / 100, loja, plano: temP ? i : 0, mao: temM ? i : 0 }; ev.push(['banco', i]); if (r.p(0.15)) ev.push(['banco', i]); }
    if (temP) {
      const src = r.de(['livre', 'livre', 'aranda', 'aranda', 'manga']), tol = Math.max(200, Math.floor(v * 0.045)), pv = (temB || temM) && r.p(0.6) ? livre(Math.max(100, v + r.i(-Math.floor(tol * 0.9), Math.floor(tol * 0.9)))) : v, ok = perto(v / 100, pv / 100);
      if (temB && !ok) S.tx[i].plano = 0;
      const pd = src === 'manga' ? `2027-01-${13 + (viagem++ % 5)}` : w ? `2027-01-${r.i(11, 17)}` : `2027-01-0${r.i(4, 9)}`; if (src === 'manga' && (!w || viagem > 5)) { if (S.tx[i]) S.tx[i].plano = 0; } else { S.plano[i] = { src, d: pd, v: pv / 100, g: r.de([LOJAS[loja][1], 'lazer', undefined]) }; ev.push(['plano', i]); if (src === 'aranda' && r.p(0.3)) ev.push(['plano', i]); }
      if (S.plano[i] && r.p(0.12)) ev.push(['mexe', i, livre(Math.max(100, pv + (r.p(0.5) ? r.i(-60, 60) : r.i(-5000, 5000)))) / 100]);
    }
    if (temM) { S.mao[i] = { d, v: v / 100, g: LOJAS[loja][1], plano: S.plano[i] && perto(v / 100, S.plano[i].v) ? i : 0 }; ev.push(['mao', i]); }
    if (!temB && !temP && !temM) k++;
  }
  for (const [no, nome, ens] of CONTAS) if (r.p(0.25)) { // conta com, ou sem, o pagamento no banco
    const v = livre(r.i(4000, 40000)), i = ++n, b = r.p(0.7) && !S.semBanco, mm = r.p(0.5); S.contas.push({ id: `f${i}`, nome, v: v / 100, dia: r.i(11, 13), antes: r.p(0.4), i });
    if (!S.contas.at(-1).antes) ev.push(['conta', S.contas.length - 1]);
    if (mm) { const perto1 = () => livre(r.p(0.4) ? v : r.p(0.5) ? v + r.i(-190, 190) : v + r.i(-Math.floor(v * 0.045), Math.floor(v * 0.045))), d = r.p(0.25) ? `2027-01-0${r.i(8, 9)}` : dia(1), x = perto1(), igual = r.p(0.5), xb = igual ? x : perto1(), db = igual || r.p(0.4) ? d : dia(1); // KK1-A: o que ele lançou e o que o banco trouxe podem ter valor e dia diferentes
      S.mao[i] = { d, v: x / 100, g: 'casa', n: r.de(['', nome, 'Feito à mão']), conta: S.contas.length - 1, plano: 0 }; ev.push(['mao', i]); if (b) { S.tx[i] = { d: db, v: xb / 100, nome: no, ens, conta: S.contas.length - 1, plano: 0, mao: i }; ev.push(['banco', i]); } }
    else if (b) { const x = r.p(0.7) ? v : r.p(0.5) ? v + r.i(1, 190) : v + r.i(3000, 9000); S.tx[i] = { d: dia(1), v: livre(x) / 100, nome: no, ens, conta: S.contas.length - 1, plano: 0, mao: 0 }; ev.push(['banco', i]); }
    if (r.p(0.4)) { const k = ++n, tol = Math.floor(v * 0.045); S.plano[k] = { src: r.de(['livre', 'aranda']), d: `2027-01-${r.i(11, 16)}`, v: livre(r.p(0.5) ? v : v + r.i(-tol, tol)) / 100, g: r.de(['casa', undefined]), conta: S.contas.length - 1 }; ev.push(['plano', k]); } // DECISAO-1: o plano que é a própria conta
  }
  for (let k = r.p(0.3) ? r.i(1, 2) : 0; k > 0; k--) { // entrada extra, do banco, à mão ou nos dois; às vezes do tamanho de uma compra
    const i = ++n, v = valor(), d = dia(r.p(0.8) ? 1 : 0), b = r.p(0.6) && !S.semBanco, m = !b || r.p(0.4); if (b) { S.tx[i] = { d, v: v / 100, entra: 1, nome: 'PIX RECEBIDO MARIA EXEMPLO', plano: 0, mao: m ? i : 0 }; ev.push(['banco', i]); } if (m) { S.mao[i] = { d, v: v / 100, g: '', entra: 1, plano: 0 }; ev.push(['mao', i]); }
  }
  // DECISAO-2: o que o banco trouxe e o que o dono lançou à mão podem ter valor e dia diferentes, dentro da tolerância da conta, e ainda são a mesma compra.
  // Lançamento à mão parecido com o banco de OUTRA compra tem oráculo próprio (rodaPar, abaixo): aqui ele sai, para o certo de cada passo ser um só.
  const dd = (a, b) => Math.abs(Number(a.d.slice(8)) - Number(b.d.slice(8))), ehConta0 = (v) => S.contas.some((f) => perto(v, f.v) || perto(f.v, v));
  for (const i of Object.keys(S.mao)) { const m = S.mao[i], t = S.tx[i]; if (t && t.conta == null && r.p(0.5)) { const tol = Math.max(200, Math.floor(c(t.v) * 0.05)), x = livre(Math.max(100, c(t.v) + r.i(-tol, tol))) / 100; if (perto(x, t.v) && !ehConta0(x)) { m.v = x; if (m.plano && !perto(x, S.plano[i].v)) m.plano = 0; if (sem(m.d) === 1) m.d = dia(1); } } }
  for (const i of Object.keys(S.mao)) { const m = S.mao[i], t = S.tx[i]; if (t?.conta != null && S.contas.some((f, j) => j !== t.conta && (perto(m.v, f.v) || perto(f.v, m.v)))) { m.v = t.v; m.d = t.d; } } // parecido com OUTRA conta, ele é a conta, e não o par do banco
  for (const i of Object.keys(S.mao)) { const m = S.mao[i]; if (Object.entries(S.tx).some(([j, t]) => j !== i && !!t.entra === !!m.entra && dd(t, m) <= 5 && perto(m.v, t.v))) { delete S.mao[i]; if (S.tx[i]) S.tx[i].mao = 0; for (let k = ev.length - 1; k >= 0; k--) if (ev[k][0] === 'mao' && ev[k][1] === Number(i)) ev.splice(k, 1); } }
  for (let k = r.i(0, 6); k > 0; k--) ev.push(['responde', r.i(0, 9)]); if (r.p(0.3)) ev.push(['fecha']); if (S.dois) for (let k = r.i(1, 4); k > 0; k--) ev.push(['sinc']);
  for (let k = ev.length - 1; k > 0; k--) { const j = r.i(0, k); [ev[k], ev[j]] = [ev[j], ev[k]]; }
  S.ev = ev.map((e) => ({ e, ap: S.dois && r.p(0.5) ? 1 : 0 })); return S;
}

/** Roda o sorteio como os dois apps rodam. Devolve as falhas: [{ passo, tipo, txt }], e as sequências abertas por que passou. */
function roda(S) {
  let rel = 1_800_000_000_000; const falhas = [], abertos = new Map(), log = [], agora = () => (rel += 1000), regras = {}; for (const [n, g, e] of Object.values(LOJAS)) if (e) regras[n.toLowerCase()] = g; for (const [n, , e] of CONTAS) if (e) regras[n.toLowerCase()] = 'casa';
  const doc0 = { cfg: { income: [{ id: 'i', name: 'Salário', v: S.renda, day: 5 }], ws: 1, rules: regras, closes: { '2026-12-28': { to: 'zero', at: '2027-01-04', v: 0 } } }, plan: { items: [] },
    fixed: { items: S.contas.filter((f) => f.antes).map((f) => ({ id: f.id, kind: 'conta', name: f.nome, v: f.v, day: f.dia, first: '2026-01', paid: {} })) }, of: { ini: S.semBanco ? '' : '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, m: { entries: [] } };
  const ap = [0, 1].map(() => structuredClone(doc0)); let conta = structuredClone(doc0); const jaTeve = [new Set(), new Set()], idP = {}, valorP = {};
  const est = (k) => ({ cfg: ap[k].cfg, fixed: ap[k].fixed.items, goals: [], plan: ap[k].plan.items, entries: ap[k].m.entries, of: ap[k].of });
  const mescla = (id, a, b) => mesclar(id === 'm' ? `m-${YM}` : id, a, b);
  const guarda = (k, e, revê = true) => { const t = agora(), pos = (x) => { const novo = { cfg: x.cfg, fixed: { ...ap[k].fixed, items: x.fixed }, plan: { ...ap[k].plan, items: x.plan }, of: x.of, m: { ...ap[k].m, entries: x.entries } }; for (const id of Object.keys(novo)) ap[k][id] = L.stampDoc(ap[k][id], novo[id], t); }; pos(e); if (revê) { const y = O.casarFila(est(k), { today: HOJE }); if (y.of !== ap[k].of) pos(y); } };
  const sinc = (k) => { for (const id of Object.keys(conta)) conta[id] = ap[k][id] = structuredClone(mescla(id, ap[k][id], conta[id])); for (const y of conhecidos(est(k))) jaTeve[k].add(y); guarda(k, T.semGemeos ? T.semGemeos(est(k)) : est(k)); const l = [...jaTeve[k]].map((id) => num(id)); if (l.length && S.dois) { guarda(k, O.receber(est(k), resposta(l), { today: HOJE, agora: agora() }).estado); acerta(k); } }; // depois da conta, o banco: a busca manda de novo o que já mandou
  const conhecidos = (e) => [...e.entries.filter((x) => x.of).map((x) => x.of), ...e.of.fila.map((f) => f.id), ...Object.keys(e.of.visto)];
  const num = (id) => Number(id.slice(-12)), ctx = (e) => ({ ...e, conferir: (a, b) => banco(e, a, b), conferirMes: (ym) => (O.bancoNoMes ? O.bancoNoMes(e, ym) : O.filaNoMes(e.of, ym, e.fixed)) });
  const erra = (tipo, txt) => falhas.push({ passo: log.length, tipo, txt }), anota = (tipo, txt) => { if (!abertos.has(tipo)) abertos.set(tipo, `depois de "${log.at(-1).trim()}": ${txt}`); };

  // --- a conta do certo, em centavos ---
  const valorSemana = (e, w) => { const antigas = S.contas.filter((f) => f.antes && e.fixed.some((x) => x.id === f.id)).reduce((a, f) => a + c(f.v), 0); let num1 = (c(S.renda) - antigas) * 7 * 21, den = 31 * 21;
    if (w) for (const f of e.fixed) { const s = S.contas.find((x) => x.id === f.id); if (!s.antes) num1 -= c(s.v) * 7 * 31; num1 -= (tira(e, f) - c(s.v)) * 7 * 31; } // o que mudou esta semana cai nos 21 dias de 11 a 31
    return Math.sign(num1) * Math.floor((2 * Math.abs(num1) + den) / (2 * den)); };
  /** O que pagou a conta: o banco, se já disse que foi ele; senão, o que o dono lançou. */
  const pagoPor = (e, fid) => { if (!e.fixed.find((f) => f.id === fid)?.paid?.[YM]) return null; const b = Object.entries(e.of.visto).find(([, v]) => v.k === 'fx' && v.r === `${fid}|${YM}`); return b ? S.tx[num(b[0])] : (e.fixed.find((f) => f.id === fid).pv?.[YM] == null && e.entries.find((x) => x.cta === `${fid}|${YM}`)) || { v: e.fixed.find((f) => f.id === fid).pv?.[YM] ?? S.contas.find((z) => z.id === fid).v }; }; // a anotação do banco pode se perder na mescla de dois aparelhos (vale o mapa mexido por último); o valor pago fica na conta
  const levou = (e) => e.cfg.closes?.[PASSADA[0]]?.to === 'next';
  function emparelha(planos, gastos, pode) { const de2 = new Map(); const tenta = (p, v) => gastos.some((g) => { if (v.has(g) || !pode(p, g)) return false; v.add(g); if (!de2.has(g) || tenta(de2.get(g), v)) { de2.set(g, p); return true; } return false; }); return planos.filter((p) => tenta(p, new Set())).length; }
  // RAFA-8: a conta que o dono já marcou, ou lançou à mão, e que o banco ainda não pagou, parece também um gasto do banco com OUTRO nome. O app diz com qual, e aqui se confere se podia: valor, vencimento, sem o dono ter negado.
  const SUSP = new WeakMap(), suspeitas = (e) => { if (SUSP.has(e)) return SUSP.get(e); const m = new Map(); SUSP.set(e, m); for (const [id, fid, nb, v, d] of [...jaEntrou(e).filter((q) => q.conta && !q.plano && !q.meu).map((q) => [q.id, q.conta, e.entries.find((x) => x.id === q.entry).nb, q.v, q.d]), ...e.of.fila.filter((f) => f.m === 'fixa_qual').map((f) => [f.id, O.pergunta(e, f.id, { today: HOJE })?.sug.fixas?.[0]?.id, f.nb, f.v, f.d]).filter(([id, fid]) => O.contasEsperando?.(e).get(`${fid}|${YM}`) === id)]) { // cada conta explica um gasto só: o outro pesa inteiro
    const i = num(id), t = S.tx[i], f = e.fixed.find((x) => x.id === fid), y = S.contas.find((x) => x.id === fid); if (!f || (t.conta != null && e.fixed.some((x) => x.id === S.contas[t.conta].id))) continue; const doBanco = Object.values(e.of.visto).some((x) => x.k === 'fx' && x.r === `${fid}|${YM}`) || e.entries.some((x) => x.of && x.cta === `${fid}|${YM}`);
    if (!f.paid?.[YM] || doBanco || (nb || []).includes(fid) || Math.abs(Number(d.slice(8)) - y.dia) > 5 || !(perto(v, tira(e, f) / 100) || perto(v, y.v))) erra('par errado', `${rs(c(v))}, do banco, não pode ser a conta ${f.name}`); m.set(i, { v: tira(e, f) / 100 }); } return m; };
  const SEM_PESO = ['fixa_qual', 'fixa_fechada', 'fechada', 'mudou', 'sumiu'], fixaDe = (e, i) => { const t = S.tx[i], f = t.conta != null && e.fixed.find((y) => y.id === S.contas[t.conta].id); return !f ? suspeitas(e).get(i) || null : { v: tira(e, f) / 100 }; }, repete = (i) => { const t = S.tx[i], m = t.mao && S.mao[t.mao]; return !!m && perto(m.v, t.v) && Math.abs(Number(m.d.slice(8)) - Number(t.d.slice(8))) <= 5; }, maoDe = (e, i) => repete(i) && e.entries.some((y) => y.id === `mao${S.tx[i].mao}` && !y.of); // `repete`: a tolerância da conta (DECISAO-2)
  /** O banco `i` espera a resposta de que é o lançado à mão: ele não pesa, e o do dono pesa o que o banco cobrou. */
  const noBanco = (e, x) => { const i = Number(x.id.slice(3)), t = S.tx[i]; return !x.of && x.t !== 'in' && t && !fixaDe(e, i) && maoDe(e, i) && (e.entries.some((y) => y.of === tx(i)) || e.of.fila.some((f) => f.id === tx(i) && ['dup', 'desfeito'].includes(f.m))) ? c(t.v) : c(x.v); };
  const qual = (x) => (x.of ? num(x.of) : Number(x.id.slice(3))), tira = (e, f) => { const y = S.contas.find((z) => z.id === f.id); return c(pagoPor(e, f.id)?.v ?? y.v); };
  const doDono = (x) => !x.of || x.ofm, difDias = (a, b) => Math.abs(Number(a.slice(8)) - Number(b));
  /** O que o dono lançou e o app diz que parece uma conta: entrada -> conta. Confere cada par e que não falta nenhum. */
  let pares = null, paresDe = null, PRESA = new Set();
  const donoContas = (e) => { if (paresDe === e.entries && pares) return pares; const m = new Map(), usada = new Set(e.entries.filter((x) => x.cta).map((x) => x.cta.split('|')[0])), doBanco = new Set();
    for (const id of conhecidos(e)) { const t = S.tx[num(id)], x = e.entries.find((y) => y.of === id); if (t.conta != null && !(x && x.ofm)) doBanco.add(S.contas[t.conta].id); }
    const explica = (x) => { const i = qual(x), t = S.tx[i]; return !x.of && !!t && !(t.conta != null && e.fixed.some((f) => f.id === S.contas[t.conta].id)) && conhecidos(e).includes(tx(i)) && !!maoDe(e, i); }; // repete outro gasto do banco, que não é conta (ainda)
    const cabe = (x, f) => { const y = S.contas.find((z) => z.id === f.id), i = qual(x); return !usada.has(f.id) && !(x.nb || []).includes(f.id) && !e.plan.some((p) => p.entry === x.id && (p.nc || []).includes(f.id)) && difDias(x.d, y.dia) <= 5 && (perto(x.v, tira(e, f) / 100) || perto(x.v, y.v)) && (!doBanco.has(f.id) || (!x.of && !explica(x))); }; // o que o banco já explicou aceita também um do dono (KK1-A), menos o que repete outro gasto do banco
    const vale = banco(e, PASSADA[0], ATUAL[1]).vale, esperaB = new Set([...jaEntrou(e).filter((q) => q.conta && !q.meu).map((q) => q.conta), ...e.of.fila.map((f) => S.tx[num(f.id)]).filter((t) => t.conta != null).map((t) => S.contas[t.conta].id)]);
    for (const q of jaEntrou(e)) if (q.conta && !q.plano) { const x = e.entries.find((y) => y.id === q.entry), f = e.fixed.find((y) => y.id === q.conta); if (!doDono(x)) continue; if (!!q.meu !== true) erra('formato da pergunta', JSON.stringify(q)); if (!cabe(x, f) || [...m.values()].includes(f)) erra('par errado', `${rs(c(x.v))} não pode ser a conta ${f.name}`); m.set(x.id, f); }
    const maior = emparelha(e.fixed, e.entries.filter((x) => doDono(x) && x.t === 'out' && !x.cta && !explica(x)), (f, x) => cabe(x, f));    for (const x of e.entries) if (!x.of && x.t !== 'in' && !x.cta && !m.has(x.id) && vale?.get(x.id) === 0) { const f = e.fixed.find((y) => esperaB.has(y.id) && ![...m.values()].includes(y) && cabe(x, y)); if (f) m.set(x.id, f); } // a pergunta do banco vem antes; a do dono, depois (KK1-B)
    const livres = (l) => l.filter((f) => !doBanco.has(f.id)), usou = new Set(m.values()), donos = e.entries.filter((x) => doDono(x) && x.t === 'out' && !x.cta && !explica(x)); // quem fica com a conta livre é o mais parecido; a que o banco já explicou só recebe o que sobrou
    const completo = livres([...usou]).length >= emparelha(livres(e.fixed), donos, (f, x) => cabe(x, f)) && !donos.some((x) => !m.has(x.id) && e.fixed.some((f) => !usou.has(f) && cabe(x, f)));
    if (m.size < maior && !completo) erra('dobro na espera', `${maior} contas parecem o que o dono lançou, e o app só viu ${m.size}`); PRESA = doBanco; pares = m; paresDe = e.entries; return m; };
  const pesa = (e, x) => { if (x.t === 'in') return x.of && !x.ofm && maoDe(e, num(x.of)) ? 0 : -c(x.v); if (doDono(x)) { const f = x.cta ? e.fixed.find((y) => y.id === x.cta.split('|')[0]) : donoContas(e).get(x.id); return !f ? noBanco(e, x) : (donoContas(e), PRESA.has(f.id)) && !x.of ? 0 : Math.max(0, c(x.v) - tira(e, f)); } // o banco já explicou a conta: vale o número dele
    const i = num(x.of), f = fixaDe(e, i); return f ? Math.max(0, c(x.v) - c(f.v)) : maoDe(e, i) ? 0 : c(x.v); }; // o que o lançamento pesa até a resposta. Conta já paga por esta mesma transação (no outro aparelho) já tirou do mês o valor inteiro dela
  const pesaFila = (e, f) => { if ((SEM_PESO.includes(f.m) && f.m !== 'fixa_qual') || f.t === 'in') return 0; const i = num(f.id), fx = fixaDe(e, i); return fx && ['fixa_valor', 'desfeito', 'dup', 'fixa_qual'].includes(f.m) ? Math.max(0, c(f.v) - c(fx.v)) : maoDe(e, i) && ['dup', 'desfeito'].includes(f.m) ? 0 : c(f.v); };
  function semanaCerta(e, w, mostra) { // cada passo: o que a semana tem de dizer com o que este aparelho sabe
    const na = (d) => sem(d) === w, ligados = new Set(e.plan.map((p) => p.entry).filter(Boolean)), abertos1 = e.plan.filter((p) => !p.entry && !p.skip && p.v > 0 && na(p.d)); let gasto = 0; const soltos = [];
    for (const x of e.entries) if (na(x.d)) { gasto += pesa(e, x); if (x.t !== 'in' && !x.plan && !x.cta && !ligados.has(x.id) && pesa(e, x) === (doDono(x) ? noBanco(e, x) : c(x.v))) soltos.push({ of: x.of || x.id, v: x.v, nb: x.nb }); }
    for (const f of e.of.fila) if (na(f.d)) { gasto += pesaFila(e, f); if (f.t !== 'in' && (!SEM_PESO.includes(f.m) || f.m === 'fixa_qual') && pesaFila(e, f) === c(f.v)) soltos.push({ of: f.id, v: f.v, m: f.m, p: f.p, nb: f.nb }); }
    // `repetido`: o lançado à mão que repete um gasto do banco não é o plano que o dono já negou para o do banco (mesma causa da BIA-R2).
    const fora = new Set(mostra.noBanco.map((p) => p.id)), daConta = new Map(jaEntrou(e).filter((q) => q.plano).map((q) => [q.plano, q])), DC = abertos1.filter((p) => fora.has(p.id) && daConta.has(p.id)), D = abertos1.filter((p) => fora.has(p.id) && !daConta.has(p.id)), H = abertos1.filter((p) => !fora.has(p.id)), repetido = (g) => (String(g.of).startsWith('mao') && conhecidos(e).includes(tx(Number(g.of.slice(3)))) && maoDe(e, Number(g.of.slice(3))) ? tx(Number(g.of.slice(3))) : ''), pode = (p, g) => !(p.nb || []).includes(g.of) && !(p.nb || []).includes(repetido(g)) && !(g.nb || []).includes(p.id) && (g.p === p.id || perto(g.v, p.v));
    // DECISAO-1: o plano (menos ida ao mercado) que nenhum gasto explica e parece uma conta do mês não é separado. Uma conta para um plano, e tantos quantos dá.
    const usadas = new Set(e.plan.filter((p) => p.skip && p.cta).map((p) => p.cta.split('|')[0])), ehConta = (p, f) => { const y = S.contas.find((z) => z.id === f.id); return p.src !== 'manga' && !usadas.has(f.id) && (w || y.antes) && !(p.nc || []).includes(f.id) && difDias(p.d, y.dia) <= 5 && (perto(p.v, tira(e, f) / 100) || perto(p.v, y.v)); };
    for (const p of DC) { const f = e.fixed.find((y) => y.id === daConta.get(p.id).conta); if (!f || !ehConta(p, f)) erra('plano e conta', `${rs(c(p.v))} não pode ser a conta ${f?.name}`); }
    if (new Set([...daConta.values()].map((q) => q.conta)).size !== daConta.size) erra('plano e conta', 'dois planos para a mesma conta');
    if (w && DC.length < emparelha(abertos1.filter((p) => !D.includes(p)), e.fixed.filter((f) => ![...daConta.values()].some((q) => q.conta === f.id && !DC.some((p) => p.id === q.plano))), ehConta)) erra('dobro na espera', `semana ${w}: plano que parece conta ficou separado`);
    const feito = emparelha(D, soltos, pode), maior = emparelha(abertos1.filter((p) => !DC.some((x) => x === p) || soltos.some((g) => pode(p, g))), soltos, pode);
    if (feito < D.length) erra('sumiu', `semana ${w}: ${D.length} planos fora da conta para ${feito} gastos do banco que combinam`);
    if (D.length < maior) erra('dobro na espera', `semana ${w}: ${maior} planos combinam com um gasto cada, e só ${D.length} saíram da conta: ${soltos.map((x) => `${rs(c(x.v))} (${x.m || 'lançado'})`).join(', ')}`);
    return valorSemana(e, w) - gasto - H.reduce((a, p) => a + c(p.v), 0);
  }
  function confere(k) {
    pares = null; const e = est(k); mede(e); pares = null; const C = ctx(e), lugar = new Map(); for (const id of [...e.entries.filter((x) => x.of).map((x) => x.of), ...e.of.fila.filter((f) => !['mudou', 'sumiu'].includes(f.m)).map((f) => f.id), ...Object.keys(e.of.visto)]) lugar.set(id, (lugar.get(id) || 0) + 1);
    for (const id of jaTeve[k]) if (lugar.get(id) !== 1) erra(lugar.get(id) ? 'em dois lugares' : 'sumiu', `o gasto ${rs(c(S.tx[num(id)].v))} está em ${lugar.get(id) || 0} lugares`);
    const p = L.weekInfo(C, PASSADA[0], HOJE), a = L.weekInfo(C, HOJE, HOJE), cp = semanaCerta(e, 0, p), ca = semanaCerta(e, 1, a) + (levou(e) ? cp : 0);
    if (c(p.sobra) !== cp) erra('número da semana', `semana passada: o app diz ${rs(c(p.sobra))}, o certo é ${rs(cp)}`); if (c(a.sobra) !== ca) erra('número da semana', `o app diz ${rs(c(a.sobra))}, o certo é ${rs(ca)}`);
    const v = L.weekView(C, HOJE, HOJE), D = v.detail; if (c(D.total) - c(D.spent) - c(D.reserved) - c(D.conferir) !== c(D.free) || c(v.free) !== c(a.sobra)) erra('a conta aberta não soma', JSON.stringify(D));
    let mes = 0; for (const x of e.entries) mes += pesa(e, x); for (const f of e.of.fila) mes += pesaFila(e, f);
    const mp = L.monthPace(C, YM, HOJE); if (c(mp.spent) !== mes) erra('Mês', `o Mês diz ${rs(c(mp.spent))}, o certo é ${rs(mes)}`);
    if (!e.of.fila.length) { const off = { ...e, of: { ...e.of, ini: '' } }, z = L.weekInfo(ctx(off), HOJE, HOJE); if (c(z.sobra) !== c(a.sobra) || jaEntrou(off).length !== jaEntrou(e).length) erra('banco desligado', `com o banco ligado ${rs(c(a.sobra))}, desligado ${rs(c(z.sobra))}`); }
  }

  // --- os acontecimentos ---
  const planoDe = (e, i) => e.plan.find((p) => p.id === idP[i]), temTx = (e, i) => S.tx[i] && conhecidos(e).includes(tx(i));
  function resposta(l) { return { contas: [{ ref: 'aaaaaaaaaaa1', tipo: 'conta', itens: l.map((i) => { const t = S.tx[i]; return { id: tx(i), d: t.d, v: t.v, t: t.entra ? 'in' : 'out', desc: t.nome || LOJAS[t.loja][0], st: 'ok', op: t.loja === 'pix' || t.entra ? 'PIX' : '', parc: null, meu: false, amb: false }; }), lida: true, mais: false, desde: null }], conexoes: [], revistos: [], sumiram: [] }; }
  // SORTEIO-1, só medida: quantas vezes há DOIS gastos sem dono que servem para o mesmo plano (mesma semana, valor próximo) e o app fica com um sem dizer do outro.
  // `fechou`: ligou sozinho o gasto que acabou de chegar; `mostrou`: a pergunta do plano fala de um só. `errou`: o escolhido não era o do plano.
  const M1 = { fechou: new Map(), mostrou: new Map(), planos: new Set() };
  const servem = (e, p, menos) => { const lig = new Set(e.plan.map((y) => y.entry).filter(Boolean)), ok = (id, d, v) => id !== menos && sem(d) === sem(p.d) && perto(v, p.v) && !(p.nb || []).includes(id); return e.entries.filter((x) => x.t !== 'in' && !x.plan && !x.cta && !lig.has(x.id) && !(x.nb || []).includes(p.id) && ok(x.of || x.id, x.d, x.v) && pesa(e, x) === c(x.v)).length + e.of.fila.filter((f) => f.t !== 'in' && !SEM_PESO.includes(f.m) && ok(f.id, f.d, f.v) && pesaFila(e, f) === c(f.v)).length; };
  const mede = (e) => { for (const p of e.plan) { M1.planos.add(p.id); if (p.entry || p.skip || !(p.v > 0)) continue; const g = O.gastoDoPlano?.(e, p.id); if (g && servem(e, p, g.id) > 0) M1.mostrou.set(p.id, idP[/^mao/.test(g.id) ? S.mao[Number(g.id.slice(3))].plano || -1 : S.tx[num(g.id)].plano || -1] === p.id); } };
  const mediu = (antes, depois, id) => { for (const p of depois.plan) if (p.entry && !antes.plan.find((y) => y.id === p.id)?.entry && depois.entries.find((x) => x.id === p.entry)?.of === id && servem(antes, p, id) > 0) M1.fechou.set(p.id, idP[S.tx[num(id)].plano || -1] === p.id); };
  function chega(k, i) { const antes = est(k), r = O.receber(antes, resposta([i]), { today: HOJE, agora: agora() }); mediu(antes, r.estado, tx(i)); jaTeve[k].add(tx(i)); guarda(k, r.estado); acerta(k); }
  /** O banco fechou sozinho um plano que não era: o dono corrige na hora ("não é este plano") e diz que é gasto. */
  function acerta(k) { for (;;) { const e = est(k), x = e.entries.find((y) => y.of && !y.ofm && e.plan.some((p) => p.entry === y.id && p.id !== idP[S.tx[num(y.of)].plano || -1])); if (!x) return; log.push(`   corrige: ${rs(c(x.v))} não é aquele plano`); const d = O.casarFila(O.desfazer(e, x.of), { today: HOJE }); guarda(k, d); confere(k); const r = O.responder(est(k), x.of, verdade(est(k), num(x.of), {}), { today: HOJE, agora: agora() }); guarda(k, r.estado); } }
  function verdade(e, i, q) { const t = S.tx[i], g = t.nome ? 'casa' : LOJAS[t.loja][1], p = t.plano && planoDe(e, t.plano), m = repete(i) && e.entries.find((x) => x.id === `mao${t.mao}` && !x.of), fx = t.conta != null && e.fixed.find((f) => f.id === S.contas[t.conta].id);
    if (q.m === 'dup') return m ? { tipo: 'mesmo', entry: m.id } : { tipo: 'outro' }; if (m) return { tipo: 'mesmo', entry: m.id }; if (t.entra) return { tipo: 'renda', modo: 'extra' }; if (fx) return { tipo: 'fixa', id: fx.id, ym: YM }; if (p && !p.entry && !p.skip) return { tipo: 'plano', plan: p.id, g }; return { tipo: 'grupo', g }; }
  function responde(k, j) { const ap0 = k, e = est(k), qs = [...e.of.fila.map((f) => ({ f })), ...jaEntrou(e).map((q) => ({ q }))]; if (!qs.length) return false; const x = qs[j % qs.length];
    if (x.q?.plano) { const i = Object.keys(idP).find((y) => idP[y] === x.q.plano), k = S.plano[i].conta, mesmo = k != null && S.contas[k].id === x.q.conta; log.push(`   "É a mesma coisa?" ${rs(c(x.q.v))}: ${mesmo ? 'é o mesmo' : 'é outro'}`); const y = O.responderJaEntrou(e, x.q, mesmo ? 'mesmo' : 'outro', { today: HOJE, agora: agora() }); if (!y) { erra('resposta recusada', JSON.stringify(x.q)); return false; } guarda(ap0, y); return true; }
    if (x.q) { const i = qual(e.entries.find((y) => y.id === x.q.entry)), t = S.tx[i] || S.mao[i], pl = S.tx[i]?.plano || S.mao[i]?.plano, mesmo = x.q.conta ? t.conta != null && S.contas[t.conta].id === x.q.conta : x.q.mao ? x.q.mao === `mao${t.mao}` : !!pl && idP[pl] === x.q.plan; log.push(`   "É o que já entrou?" ${rs(c(x.q.v))}: ${mesmo ? 'é o mesmo' : 'é outro'}`); const y = O.responderJaEntrou(e, x.q, mesmo ? 'mesmo' : 'outro', { today: HOJE, agora: agora() }); if (!y) { erra('resposta recusada', JSON.stringify(x.q)); return false; } guarda(k, y); return true; }
    const r = verdade(e, num(x.f.id), x.f); log.push(`   fila ${rs(c(x.f.v))} (${x.f.m}): ${r.tipo}`); const y = O.responder(e, x.f.id, r, { today: HOJE, agora: agora() }); if (!y) { erra('resposta recusada', `${x.f.m} ${JSON.stringify(r)}`); return false; } guarda(k, y.estado); acerta(k); return true; }
  const faz = { banco: (k, i) => { if (S.tx[i]) chega(k, i); },
    plano: (k, i) => { const p = S.plano[i]; const v = valorP[i] ??= p.v;
      if (p.src === 'aranda') { idP[i] = `ar-${100 + i}`; const r = A.aplicarCustos(conta.plan, { [100 + i]: { v, name: `Tarefa ${i}`, d: p.d, at: agora() } }, agora(), () => `s${i}`); conta.plan = r.doc; sinc(k); return true; } // o Aranda grava na conta, e o Real busca
      const e = est(k); if (planoDe(e, i) || idP[i]) return false; idP[i] = `p${i}`;
      if (p.src === 'manga') { const r = L.reconcile(e.plan, { todos: null, shop: [...e.plan.filter((x) => x.src === 'manga').map((x) => ({ when: x.ref, done: false })), { when: p.d, done: false }], today: HOJE, est: v, newId: () => `p${i}` }); guarda(k, { ...e, plan: r.items }); return true; }
      guarda(k, { ...e, plan: [...e.plan, { id: `p${i}`, src: 'livre', name: `Plano ${i}`, d: p.d, v, ...(p.g ? { g: p.g } : {}) }] }); return true; },
    mexe: (k, i, v) => { const e = est(k), p = planoDe(e, i); if (!p || p.entry || ((S.tx[i]?.plano || S.mao[i]?.plano) && !perto((S.tx[i] || S.mao[i]).v, v))) return false; valorP[i] = v; guarda(k, { ...e, plan: e.plan.map((x) => (x === p ? { ...x, v, ...(x.src === 'manga' ? { adj: 1 } : {}) } : x)) }); return true; },
    mao: (k, i) => { const m = S.mao[i], e = est(k); guarda(k, { ...e, entries: [...e.entries, { id: `mao${i}`, d: m.d, v: m.v, g: m.g, n: m.n ?? 'Feito à mão', t: m.entra ? 'in' : 'out' }] }); return true; },
    conta: (k, j) => { const f = S.contas[j], e = est(k); guarda(k, { ...e, fixed: L.setFixed({ fixed: e.fixed, cfg: e.cfg }, { id: f.id, kind: 'conta', name: f.nome, v: f.v, day: f.dia, first: YM, off: false, paid: {} }, HOJE) }); return true; },
    responde: (k, j) => responde(k, j), sinc: (k) => { sinc(k); sinc(1 - k); return true; },
    fecha: (k) => { const e = est(k), r = L.closeWeek(ctx(e), PASSADA[0], { to: 'next', today: HOJE }); if (!r) return false; const w = L.weekInfo(ctx(e), PASSADA[0], HOJE); if (c(r.v) !== c(w.sobra)) erra('fechamento', `fechou com ${r.v}, a semana dizia ${w.sobra}`); guarda(k, { ...e, cfg: { ...e.cfg, closes: r.closes } }); return true; } };
  try {
    for (const { e: [q, ...x], ap: k } of S.ev) { const v = x[0], d = { banco: () => S.tx[v] && `${rs(c(S.tx[v].v))} ${S.tx[v].nome || LOJAS[S.tx[v].loja][0]} ${S.tx[v].d.slice(8)}`, plano: () => `${S.plano[v].src} ${rs(c(valorP[v] ?? S.plano[v].v))} ${S.plano[v].g || 'sem grupo'} ${S.plano[v].d.slice(8)}`, mexe: () => `plano ${v} para ${x[1]}`, mao: () => `${rs(c(S.mao[v].v))}${S.mao[v].entra ? ' entrada' : ''} ${S.mao[v].d.slice(8)}`, conta: () => `${S.contas[v].nome} ${rs(c(S.contas[v].v))}` }[q]?.() || ''; log.push(`${S.dois ? `[${k ? 'B' : 'A'}] ` : ''}${q} ${d}`); faz[q](k, ...x); confere(k); if (falhas.length) break; }
    if (!falhas.length) { // no fim: junta os aparelhos, responde tudo, e cada compra de verdade conta uma vez
      sinc(0); sinc(1); sinc(0); sinc(1); sinc(0); log.push('junta e responde tudo'); confere(0); for (let g = 0; g < 80 && !falhas.length && responde(0, g); g++) confere(0);
      const e = est(0); if (!falhas.length && (e.of.fila.length || jaEntrou(e).length)) erra('pergunta sem fim', `${e.of.fila.length} na fila`);
      const total = [0, 0], soma = (w, v) => { if (w >= 0) total[w] += c(v); }, feitas = new Set(S.ev.map((x) => `${x.e[0]}${x.e[1]}`));
      for (const i of new Set([...Object.keys(S.tx), ...Object.keys(S.plano), ...Object.keys(S.mao)].map(Number))) { const t = feitas.has(`banco${i}`) && S.tx[i], p = feitas.has(`plano${i}`) && S.plano[i], m = feitas.has(`mao${i}`) && S.mao[i], ct = (t || m)?.conta, paga = ct != null && e.fixed.some((f) => f.id === S.contas[ct].id), sinal = (t || m)?.entra ? -1 : 1;
        if ((t || m) && !paga) soma(sem((t || m).d), sinal * (t || m).v); if (p && !(t && t.plano) && !(m && m.plano) && !(p.conta != null && e.fixed.some((f) => f.id === S.contas[p.conta].id))) soma(sem(p.d), planoDe(e, i)?.v ?? valorP[i]); }
      const s0 = valorVerdade(0) - total[0], s1 = valorVerdade(1) - total[1] + (levou(e) ? s0 : 0), a = c(L.weekInfo(ctx(e), HOJE, HOJE).sobra), p = c(L.weekInfo(ctx(e), PASSADA[0], HOJE).sobra);
      const perdida = S.contas.some((f) => feitas.has(`banco${f.i}`) && S.tx[f.i] && S.mao[f.i] && e.fixed.some((x) => x.id === f.id) && !e.of.visto[tx(f.i)] && !e.entries.some((x) => x.of === tx(f.i))) ? 2 * Math.max(...S.contas.map((f) => (S.tx[f.i] && S.mao[f.i] ? Math.abs(c(S.tx[f.i].v) - c(S.mao[f.i].v)) : 0))) : 0; // sem a anotação do banco, a sobra entre os dois valores pesa uma vez
      if (!falhas.length && (Math.abs(a - s1) > perdida || Math.abs(p - s0) > perdida)) erra(a < s1 || p < s0 ? 'no fim, contou duas vezes' : 'no fim, sumiu dinheiro', `esta semana ${rs(a)}, certo ${rs(s1)}; passada ${rs(p)}, certo ${rs(s0)}`);
      function valorVerdade(w) { const tem = (f) => e.fixed.some((x) => x.id === f.id); let n1 = (c(S.renda) - S.contas.filter((f) => f.antes).reduce((x, f) => x + c(f.v), 0)) * 7 * 21, den = 31 * 21; if (w) S.contas.forEach((f) => { if (!tem(f)) return; if (!f.antes) n1 -= c(f.v) * 217; const pg = (feitas.has(`banco${f.i}`) && S.tx[f.i]) || (feitas.has(`mao${f.i}`) && S.mao[f.i]); if (pg) n1 -= (c(pg.v) - c(f.v)) * 217; }); return Math.sign(n1) * Math.floor((2 * Math.abs(n1) + den) / (2 * den)); }
    }
  } catch (x) { erra('exceção', x.stack.split('\n').slice(0, 3).join(' | ')); }
  return { falhas, abertos, log, M1 };
}

/** O que deu errado num sorteio: os defeitos novos (tipo da falha) e os já relatados. No fim, a conta errada só é nova se nenhum relatado a explica. */
function achados(r) { const novo = r.falhas.map((f) => f.tipo).slice(0, 1); return SEM_ABERTOS ? novo : [...novo, ...[...r.abertos.keys()].map((a) => `RELATADO: ${ABERTOS[a]}`)]; }
/** Tira acontecimentos enquanto o mesmo achado continuar: sobra o passo a passo mais curto. */
function encolhe(S, tipo) { const tem = (t) => achados(roda(t)).includes(tipo); let m = S; for (let vai = true; vai;) { vai = false; for (let i = 0; i < m.ev.length; i++) { const t = { ...m, ev: m.ev.filter((_, j) => j !== i) }; if (tem(t)) { m = t; vai = true; break; } } } const um = { ...m, dois: false, ev: m.ev.map((x) => ({ ...x, ap: 0 })) }; return tem(um) ? um : m; }

/* ---------- os casos com a conta à mão ---------- */
let ruins = 0; {
  const base = (renda, plan = [], x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: renda, day: 5 }], ws: 1, rules: { 'padaria exemplo': 'comida', 'luz exemplo': 'casa' }, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: [], goals: [], plan, entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, ...x });
  const o = { today: HOJE, agora: 1 }, g = (n, v, desc = 'PADARIA EXEMPLO', op = '') => ({ of: tx(n), d: '2027-01-12', v, dir: 'out', desc, st: 'ok', op, parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta' }), chega = (e, ...l) => O.aplicar(e, O.decidir(e, l, { today: HOJE }), o).estado, com = (e, ...p) => O.casarFila({ ...e, plan: [...e.plan, ...p] }, { today: HOJE });
  const livre = (id, v, gr) => ({ id, src: 'livre', name: id, d: '2027-01-14', v, ...(gr ? { g: gr } : {}) }), custo = (r, v) => ({ id: `ar-${r}`, src: 'aranda', ref: r, name: 'Tarefa', d: '2027-01-14', v }), sobra = (e) => L.weekInfo({ ...e, conferir: (a, b) => banco(e, a, b) }, HOJE, HOJE).sobra, mao = (v) => ({ id: 'mao', d: '2027-01-12', v, g: 'comida', n: 'Feito à mão', t: 'out' });
  const diz = (n, certo, e, relatado) => { if (relatado && SEM_ABERTOS) return; const v = e ? sobra(e) : NaN, ok = c(v) === c(certo); if (!ok) ruins++; console.log(`${ok ? 'ok    ' : relatado ? 'ERRADO (relatado)' : 'ERRADO'} ${n} | certo ${rs(c(certo))} | app ${rs(c(v))}`); };
  for (const gr of ['lazer', '']) { const e = chega(base(5580, [livre('v', 214.6, gr)]), g(1, 41.35), g(2, 214.6)), n = `B1, plano ${gr || 'sem grupo'} de 214,60, gastos de 41,35 e 214,60:`; diz(`${n} esperando`, 1004.05, e); diz(`${n} é o plano`, 1004.05, O.responder(e, tx(2), { tipo: 'plano', plan: 'v', g: 'comida' }, o)?.estado); diz(`${n} é outro`, 789.45, O.responder(e, tx(2), { tipo: 'grupo', g: 'comida' }, o)?.estado); }
  for (const [p, v, certo] of [[67.4, 67.4, 1192.6], [180, 188.9, 1071.1], [180, 170.9, 909.1]]) diz(`B2, custo do Aranda de ${rs(c(p))} e gasto de ${rs(c(v))}`, certo, chega(base(5580, [custo(9, p)]), g(1, v)));
  if (O.jaEntrou) for (const p of [custo(9, 67.4), livre('x', 67.4, 'comida'), livre('x', 67.4, 'lazer')]) { const e = com(chega(base(5580), g(1, 67.4)), p), q = O.jaEntrou(e)[0], n = `item 1, gasto de 67,40 e depois ${p.src} ${p.g || 'sem grupo'}:`; diz(`${n} esperando`, 1192.6, e); if (q) { diz(`${n} é o mesmo`, 1192.6, O.responderJaEntrou(e, q, 'mesmo')); diz(`${n} é outro`, 1125.2, O.responderJaEntrou(e, q, 'outro')); } }
  { const e = chega(base(4340, [livre('Aula', 120, 'lazer')]), g(1, 120, 'PIX ENVIADO MARIA EXEMPLO', 'PIX')); diz('plano de 120 e pix de 120: é o plano', 860, O.responder(e, tx(1), { tipo: 'plano', plan: 'Aula', g: 'lazer' }, o)?.estado); }
  const luz = chega(base(3100), g(1, 240, 'LUZ EXEMPLO')), umaMao = chega(base(4340), g(1, 80));
  diz('conta de 240 criada depois do gasto dela já lançado (700 - 240 / 21 x 7)', 620, { ...luz, fixed: L.setFixed(luz, { id: 'luz', kind: 'conta', name: 'Luz', v: 240, day: 12, first: YM, off: false, paid: {} }, HOJE) });
  diz('gasto de 80 do banco e o mesmo feito à mão, depois ou em outro aparelho sem rede', 900, { ...umaMao, entries: [...umaMao.entries, mao(80)] });
  const noCel = chega(base(4340, [], { entries: [mao(80)] }), g(1, 80)); diz('o celular ligou o banco ao de 80 feito à mão, o computador recebeu o mesmo gasto, e os dois se juntaram', 900, { ...noCel, entries: mesclar(`m-${YM}`, { entries: noCel.entries.map((x) => ({ ...x, u: 5 })), u: 5 }, { entries: umaMao.entries.map((x) => ({ ...x, u: 6 })), u: 6 }).entries });
  diz('plano de 120 e pix de 120 a uma pessoa, esperando', 860, chega(base(4340, [livre('Aula', 120, 'lazer')]), g(1, 120, 'PIX ENVIADO MARIA EXEMPLO', 'PIX')));
  diz('dois planos de 50 e um gasto de 50 sem grupo, esperando', 880, com(chega(base(4340, [livre('a', 50, 'lazer')]), g(1, 50, 'LOJA EXEMPLO')), livre('b', 50, 'comida')));
  diz('dois planos de 30 e três gastos de 30, esperando (os três já saíram: 980 - 90)', 890, chega(base(4340, [livre('a', 30, 'comida'), livre('b', 30, 'comida')]), g(1, 30), g(2, 30), g(3, 30)));
}
const cont = new Map(), t0 = Date.now(); let certos = 0, passos = 0, perguntas = 0, iguais = 0; const S1 = { planos: 0, semanas: 0, fechou: 0, fechouErrado: 0, mostrou: 0, mostrouErrado: 0 };
for (let i = 0; i < N; i++) { const S = sorteia(SEMENTE * 1_000_003 + i), r = roda(S), l = achados(r); passos += r.log.length; { const m = r.M1, e = (x) => [...x.values()].filter((y) => !y).length; S1.planos += m.planos.size; if (m.fechou.size + m.mostrou.size) S1.semanas++; S1.fechou += m.fechou.size; S1.fechouErrado += e(m.fechou); S1.mostrou += m.mostrou.size; S1.mostrouErrado += e(m.mostrou); } perguntas += r.log.filter((x) => x.includes('É o que já entrou')).length; iguais += r.log.filter((x) => x.includes('É a mesma coisa')).length; if (!l.length) certos++; for (const x of l) { if (!cont.has(x)) cont.set(x, []); cont.get(x).push(S); } }
console.log(`${N} semanas sorteadas (semente ${SEMENTE}), ${passos} passos, ${perguntas} respostas a "É o que já entrou?", ${iguais} a "É a mesma coisa?", ${((Date.now() - t0) / 1000).toFixed(0)} s. Certas: ${certos}. Com erro: ${N - certos}.${SEM_ABERTOS ? ' Os defeitos já relatados ficam de fora.' : ''}`);
console.log(`SORTEIO-1 (medida, não é falha): ${S1.planos} planos; em ${S1.semanas} de ${N} semanas havia dois gastos ou mais para o mesmo plano. O app fechou o plano sozinho com um deles ${S1.fechou} vezes (${S1.fechouErrado} com o errado) e, esperando a resposta, ficou com um só em ${S1.mostrou} planos (${S1.mostrouErrado} com o errado).`);
for (const [k, l] of [...cont].sort((a, b) => a[0].startsWith('RELATADO') - b[0].startsWith('RELATADO') || b[1].length - a[1].length)) { console.log(`\n${l.length} x ${k}`); if (!VER) continue; const cur = l.slice(0, 40).map((S) => encolhe(S, k)).sort((a, b) => a.ev.length - b.ev.length || a.dois - b.dois)[0], r = roda(cur); console.log(`  sorteio ${cur.s}, renda ${rs(c(cur.renda))}${cur.dois ? ', dois aparelhos' : ''}\n${r.log.map((x) => `    ${x}`).join('\n')}\n  => ${[...[...r.abertos.values()], ...r.falhas.slice(0, VER).map((f) => `${f.tipo}: ${f.txt}`)].join('\n     ')}`); }

/* ---------- a conta que muda depois de paga (RAFA-4 e SORTEIO-2) ----------
 * Contas de janeiro pagas pelo banco, marcadas à mão ou lançadas à mão, e depois pausadas, apagadas, com outro valor, vencimento, mês ou número de parcelas, desmarcadas e
 * retomadas, na mesma semana, nas seguintes e em fevereiro. O certo é refeito aqui, em fração de centavos, sem as funções do app: cada conta tira de janeiro um total; quando
 * ele muda, a diferença cai do começo da semana da mudança ao fim do mês. Paga em semana que terminou: o total não muda mais. Paga nesta semana e fora do mês: a do banco e a
 * lançada pesam como gasto, e a só marcada segue tirando o que tirava. Confere as quatro semanas, o livre e o Mês, fevereiro, e que semana terminada não mudou no passo. */
const DIAS = [['2027-01-13', 11], ['2027-01-20', 18], ['2027-01-27', 25], ['2027-02-03', 32]], SEMS = [['2027-01-06', 4], ['2027-01-13', 11], ['2027-01-20', 18], ['2027-01-27', 25]];
function sorteiaConta(s) {
  const r = gerador(s ^ 0x5bd1e995), S = { s, renda: r.i(300000, 900000) / 100, contas: [], ev: [] };
  CONTAS.slice(0, r.i(1, 3)).forEach(([no, nome], j) => S.contas.push({ id: `f${j}`, no, nome, v: r.i(4000, 40000) / 100, dia: r.i(11, 28), antes: r.p(0.5), parc: r.p(0.2) ? r.i(2, 6) : 0 }));
  let w = 0; for (let k = r.i(3, 10); k > 0; k--) { if (w < 3 && r.p(0.35)) S.ev.push(['passa', ++w]); const j = r.i(0, S.contas.length - 1), q = r.de(['banco', 'banco', 'marca', 'lanca', 'pausa', 'pausa', 'volta', 'volta', 'apaga', 'valor', 'vence', 'fevereiro', 'janeiro', 'fim', 'parcelas', 'desmarca']); S.ev.push([q, j, q === 'valor' ? r.i(4000, 40000) / 100 : q === 'vence' ? r.i(1, 28) : q === 'parcelas' ? r.i(1, 6) : r.i(-150, 150)]); if (['marca', 'pausa', 'apaga'].includes(q) && r.p(0.5)) { if (q !== 'apaga' && r.p(0.6)) S.ev.push(['apaga', j, 0]); if (w < 3 && r.p(0.3)) S.ev.push(['passa', ++w]); S.ev.push(['depois', j, r.p(0.7) ? r.i(-150, 150) : r.i(-3000, 9000)]); } }
  return S;
}
function rodaConta(S) {
  const falhas = [], log = [], erra = (tipo, txt) => falhas.push({ passo: log.length, tipo, txt }); let w = 0, n = 0, rel = 1_800_000_000_000;
  const cad = (f) => ({ id: f.id, kind: f.parc ? 'parcela' : 'conta', name: f.nome, v: f.v, day: f.dia, first: f.parc ? '2026-12' : f.antes ? '2026-01' : YM, ...(f.parc ? { n: f.parc } : {}), off: false, paid: {} }), hoje = () => DIAS[w][0], sumiu = new Set();
  let e = { cfg: { income: [{ id: 'i', name: 'Salário', v: S.renda, day: 5 }], ws: 1, rules: {}, closes: { '2026-12-28': { to: 'zero', at: '2027-01-04', v: 0 } } }, fixed: S.contas.filter((f) => f.antes).map(cad), goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, apagados: sumiu };
  const rev = (x) => O.casarFila(T.semGemeos(T.limparApagados({ ...x, apagados: sumiu }), hoje()), { today: hoje() }), ctx = (x) => ({ ...x, conferir: (a, b) => banco(x, a, b), conferirMes: (ym) => O.bancoNoMes(x, ym) }), op = () => ({ today: hoje(), agora: (rel += 1000) });
  // O modelo. `t`: quanto a conta tira de janeiro, e os degraus [dia, diferença]; `g`: o gasto que pesa por fora, com o dia.
  const M = S.contas.map((f) => ({ v: c(f.v), n: f.parc, dia: f.dia, first: f.parc ? '2026-12' : '', viva: f.antes, parc: !!f.parc, off: false, fim: false, t: f.antes && f.parc !== 1 ? c(f.v) : 0, deg: f.antes && f.parc !== 1 ? [[1, c(f.v)]] : [], pg: null, g: 0 }));
  const vale = (m, ym = YM) => m.viva && !m.off && !m.fim && !(m.first && ym < m.first) && !(m.parc && L.monthsBetween(m.first, ym) >= m.n), poeT = (m, t) => { if (t !== m.t && w < 3) { m.deg.push([DIAS[w][1], t - m.t]); m.t = t; } };
  const revê = (m) => { if (w === 3) return; const p = m.pg; if (p && p.w < w) return; const on = vale(m); m.g = 0; if (!p) return poeT(m, on ? m.v : 0); if (on) return poeT(m, p.valor ?? m.v); if (p.valor == null) return; poeT(m, 0); m.g = p.valor; };
  const frac = (l) => { let a = 0n, b = 1n; for (const [x, y] of l) { a = a * BigInt(y) + BigInt(x) * b; b *= BigInt(y); } const s1 = a < 0n ? -1 : 1; if (a < 0n) a = -a; return s1 * Number((2n * a + b) / (2n * b)); };
  const semana = (i) => { const ini = SEMS[i][1]; return frac([[c(S.renda) * 7, 31], ...M.flatMap((m) => m.deg.filter(([d]) => d <= ini).map(([d, x]) => [-x * 7, 32 - d]))]) - M.reduce((a, m) => a + (m.g && m.pg.w === i - 1 ? m.g : 0), 0); };
  const app = () => SEMS.map(([d]) => c(L.weekInfo(ctx(e), d, hoje()).sobra));
  const paga = (m, valor) => { m.pg = { w, valor }; revê(m); }, aberta = (m) => w < 3 && vale(m) && !m.pg;
  const troca = (x) => { const fixed = L.setFixed(e, x, hoje()); e = rev({ ...O.trocaContas(e, fixed) }); }, dela = (j) => e.fixed.find((f) => f.id === S.contas[j].id);
  const faz = { passa: (x) => { for (const m of M) if (m.t > 0) m.valeu = 1; w = x; e = rev(e); return true; },
    volta: (j) => { const m = M[j]; if (!m.viva) { if (sumiu.has(S.contas[j].id)) return false; troca(cad(S.contas[j])); if (!e.fixed.length) return false; m.viva = true; } else if (!m.off) return false; else { troca({ ...dela(j), off: false }); m.off = false; } revê(m); return true; },
    pausa: (j) => { const m = M[j]; if (!m.viva || m.off) return false; troca({ ...dela(j), off: true }); m.off = true; revê(m); return true; },
    apaga: (j) => { const m = M[j], id = S.contas[j].id; if (!m.viva) return false; const criada = !S.contas[j].antes && !m.valeu && m.pg?.w === w; if (criada || (m.pg?.w === w && m.pg.valor != null)) return false; // apagada na semana do pagamento: o do banco volta para a fila e pergunta (conta-sai.test.js); criada (ou retomada antes de ter valido em alguma semana), marcada e apagada na mesma semana sai de vez (RAFA-6)
      sumiu.add(id); e = rev({ ...O.trocaContas(e, L.removeFixed(e, id, hoje())) }); m.viva = false; revê(m); return true; },
    valor: (j, v) => { const m = M[j]; if (!m.viva) return false; troca({ ...dela(j), v }); m.v = c(v); revê(m); return true; },
    vence: (j, d) => { const m = M[j]; if (!m.viva) return false; troca({ ...dela(j), day: d }); m.dia = d; return true; },
    fevereiro: (j) => { const m = M[j]; if (!m.viva || m.parc || m.first === '2027-02') return false; troca({ ...dela(j), first: '2027-02' }); m.first = '2027-02'; revê(m); return true; },
    janeiro: (j) => { const m = M[j]; if (!m.viva || m.parc || (dela(j).first === YM && !m.fim)) return false; troca({ ...dela(j), first: YM, end: undefined }); m.first = YM; m.fim = false; revê(m); return true; },
    fim: (j) => { const m = M[j]; if (!m.viva || m.parc || m.fim) return false; troca({ ...dela(j), end: '2026-12' }); m.fim = true; revê(m); return true; },
    parcelas: (j, k) => { const m = M[j]; if (!m.viva || !m.parc) return false; troca({ ...dela(j), n: k }); m.n = k; revê(m); return true; },
    marca: (j) => { const m = M[j]; if (!aberta(m)) return false; e = rev({ ...e, fixed: L.payFixed(e.fixed, [{ id: S.contas[j].id, ym: YM, d: hoje() }]) }); paga(m, null); return true; },
    desmarca: (j) => { const m = M[j], id = S.contas[j].id; if (!m.viva || !m.pg || m.pg.valor != null || m.pg.banco || w === 3) return false; e = rev({ ...e, fixed: L.unpayFixed(e.fixed, [{ id, ym: YM }], hoje(), 1) }); m.pg = null; revê(m); return true; },
    banco: (j, x) => { const m = M[j], f = S.contas[j], d = DIAS[w][0]; if (!aberta(m) || Math.abs(m.dia - Number(d.slice(8))) > 5) return false; const v = m.parc ? m.v : m.v + x, id = tx(900 + ++n); e = rev(O.receber(e, { contas: [{ ref: 'aaaaaaaaaaa1', tipo: 'conta', itens: [{ id, d, v: v / 100, t: 'out', desc: f.no, st: 'ok', op: '', parc: null, meu: false, amb: false }], lida: true, mais: false, desde: null }], conexoes: [], revistos: [], sumiram: [] }, op()).estado);
      if (e.of.fila.some((y) => y.id === id)) e = rev(O.responder(e, id, { tipo: 'fixa', id: f.id, ym: YM }, op()).estado); if (e.of.visto[id]?.r !== `${f.id}|${YM}`) { erra('o banco não pagou a conta', `${rs(v)} ${f.nome}`); return true; } paga(m, m.parc ? null : v); m.pg.banco = 1; return true; },
    depois: (j, x) => { // RAFA-5: a conta marcada à mão, mantida, pausada, encerrada ou apagada, e só então o banco traz o pagamento, com o nome dela ou com outro (RAFA-8), com o dia de hoje ou o da semana em que ela foi marcada
      const m = M[j], f = S.contas[j]; if (w === 3 || !m.pg || m.pg.valor != null || m.pg.banco || m.t <= 0) return false; if (m.parc && Math.abs(x) > 150) return false;
      const d = DIAS[x % 2 ? m.pg.w : w][0]; if (Math.abs(m.dia - Number(d.slice(8))) > 5) return false; const v = Math.max(100, m.t + x), outro = Math.abs(x) <= 150 && x % 3 === 0, id = tx(900 + ++n), resta = () => c(L.monthPace(ctx(e), YM, hoje()).left), total = c(S.renda) - M.reduce((y, z) => y + z.t + z.g, 0);
      e = rev(O.receber(e, { contas: [{ ref: 'aaaaaaaaaaa1', tipo: 'conta', itens: [{ id, d, v: v / 100, t: 'out', desc: outro ? 'EMPRESA EXEMPLO' : f.no, st: 'ok', op: '', parc: null, meu: false, amb: false }], lida: true, mais: false, desde: null }], conexoes: [], revistos: [], sumiram: [] }, op()).estado);
      if (!e.of.visto[id]) { const q = O.pergunta(e, id, { today: hoje() }); if (!q || !(q.sug.id === f.id || q.sug.fixas?.some((y) => y.id === f.id))) { erra('marcada à mão, e o banco depois: não pergunta se é ela', `${rs(v)} ${f.nome}${outro ? ', com outro nome' : ''}`); return true; }
        if (!(q.sug.fixas?.length > 1) && resta() !== total - Math.max(0, v - m.t)) erra('marcada à mão, e o banco depois: pesa duas vezes', `resta ${rs(resta())}, o certo é ${rs(total - Math.max(0, v - m.t))}`); e = rev(O.responder(e, id, { tipo: 'fixa', id: f.id, ym: YM }, op()).estado); }
      m.pg.banco = 1; if (!(x % 2)) m.pg.w = w; if (!m.parc) { m.pg.valor = v; poeT(m, v); } return true; }, // vale o dia que o banco deu
    lanca: (j) => { const m = M[j], id = `mao${++n}`, d = DIAS[w][0]; if (!aberta(m) || m.parc || Math.abs(m.dia - Number(d.slice(8))) > 5) return false; e = rev({ ...e, entries: [...e.entries, { id, d, v: m.v / 100, g: 'casa', n: S.contas[j].nome, t: 'out' }] }); const q = jaEntrou(e).find((y) => y.entry === id); if (q?.conta !== S.contas[j].id) { e = { ...e, entries: e.entries.filter((y) => y.id !== id) }; return false; } e = rev(O.responderJaEntrou(e, q, 'mesmo', op())); paga(m, m.v); return true; } };
  try {
    let era = app(); for (const [q, ...x] of S.ev) { const w0 = w; if (!faz[q](...x)) continue; log.push(`${hoje().slice(5)} ${q} ${q === 'passa' ? '' : `${S.contas[x[0]].nome} ${x[1] ?? ''}`}`); if (falhas.length) break;
      const a = app(), certo = SEMS.map((_, i) => semana(i)); if (a.join() !== certo.join()) erra('conta que mudou: número da semana', `o app diz ${a.map(rs).join(' | ')}, o certo é ${certo.map(rs).join(' | ')}`);
      const fim = w === 3 ? 4 : w + 1; if (w0 === w && a.slice(0, fim).join() !== era.slice(0, fim).join()) erra('conta que mudou: semana terminada mexeu', `${era.map(rs).join(' | ')} => ${a.map(rs).join(' | ')}`); era = a;
      const t = M.reduce((y, m) => y + m.t, 0), g = M.reduce((y, m) => y + m.g, 0), mp = L.monthPace(ctx(e), YM, hoje()); if (c(mp.free) !== c(S.renda) - t || c(mp.left) !== c(S.renda) - t - g) erra('conta que mudou: Mês', `livre ${mp.free}, resta ${mp.left}; o certo é ${rs(c(S.renda) - t)} e ${rs(c(S.renda) - t - g)}`);
      const f2 = c(S.renda) - M.reduce((y, m) => y + (vale(m, '2027-02') ? m.v : 0), 0); if (c(L.monthPlan(e, '2027-02').free) !== f2) erra('conta que mudou: fevereiro', `${L.monthPlan(e, '2027-02').free}, certo ${rs(f2)}`);
      if (e.of.fila.length || jaEntrou(e).length) erra('conta que mudou: pergunta sem motivo', JSON.stringify([e.of.fila, jaEntrou(e)])); if (falhas.length) break; }
  } catch (x) { erra('exceção', x.stack.split('\n').slice(0, 3).join(' | ')); }
  return { falhas, log };
}
{ const N2 = arg('contas', N), mal = new Map(); let ps = 0; const quais = {};
  for (let i = 0; i < N2; i++) { const S = sorteiaConta(SEMENTE * 1_000_003 + i), r = rodaConta(S); ps += r.log.length; for (const l of r.log) { const q = l.split(' ')[1]; quais[q] = (quais[q] || 0) + 1; } if (r.falhas.length) { const k = r.falhas[0].tipo; if (!mal.has(k)) mal.set(k, []); mal.get(k).push(S); } }
  console.log(`\nContas que mudam depois de pagas: ${N2} sorteios, ${ps} passos (${Object.entries(quais).map(([q, x]) => `${q} ${x}`).join(', ')}). Com erro: ${[...mal.values()].reduce((a, l) => a + l.length, 0)}.`);
  for (const [k, l] of mal) { ruins += l.length; let m = l[0]; const tem = (t) => rodaConta(t).falhas[0]?.tipo === k; for (const S of l.slice(0, 40)) { let t = S; for (let vai = true; vai;) { vai = false; for (let i = 0; i < t.ev.length; i++) { const u = { ...t, ev: t.ev.filter((_, j) => j !== i) }; if (tem(u)) { t = u; vai = true; break; } } } if (t.ev.length < m.ev.length) m = t; } const r = rodaConta(m); console.log(`${l.length} x ${k}\n  sorteio ${m.s}, renda ${m.renda}, contas ${JSON.stringify(m.contas)}\n    ${r.log.join('\n    ')}\n  => ${r.falhas.map((f) => f.txt).join('\n     ')}`); }
}
// --- DECISAO-2: vários gastos do banco e lançamentos à mão, todos de valores próximos, sem conta nem plano ---
// O certo a cada passo: cada gasto do banco pesa uma vez pelo valor dele, e cada lançamento à mão que sobra de um emparelhamento MÁXIMO (um para um, 5% ou R$ 2, até 5 dias, menos os pares negados).
// Quando há mais de um emparelhamento máximo, qualquer um deles serve; e o de mesmo valor e até 3 dias, que é a regra do possível duplicado (D3), pode vir antes dos parecidos. No fim, com o dono respondendo a verdade, cada compra uma vez.
function sorteiaPar(s) {
  const r = gerador(s), base = r.i(500, 30000), usados = new Set(), livre = (v) => { while (usados.has(v)) v++; usados.add(v); return v; }, ev = [], C = []; const zona = Math.max(400, Math.floor(base * 0.12));
  for (let i = 0, n = r.i(2, 5); i < n; i++) { const v = livre(Math.max(300, base + r.i(-zona, zona))), d = r.i(4, 13), x = { b: null, m: null }, q = r.p(0.45) ? 2 : r.p(0.5) ? 1 : 0; if (q !== 0) x.b = { v, d, loja: r.de(['padaria', 'loja', 'pix']) };
    if (q !== 1) { const tol = Math.max(200, Math.floor(v * 0.05)), w = r.p(0.3) || !x.b ? v : livre(Math.max(100, v + r.i(-tol, tol))); x.m = { v: perto(w / 100, v / 100) ? w : v, d: x.b ? Math.min(13, Math.max(4, d + r.i(-3, 3))) : d }; }
    C.push(x); if (x.b) ev.push(['b', i]); if (x.m) ev.push(['m', i]); }
  for (let k = r.i(0, 3); k > 0; k--) ev.push(['r', r.i(0, 5)]); for (let k = ev.length - 1; k > 0; k--) { const j = r.i(0, k); [ev[k], ev[j]] = [ev[j], ev[k]]; } return { s, C, ev };
}
function rodaPar(S) {
  let e = { cfg: { income: [{ id: 'i', name: 'Salário', v: 9000, day: 5 }], ws: 1, rules: { 'padaria exemplo': 'comida' }, closes: { '2026-12-28': { to: 'zero', at: '2027-01-04', v: 0 } } }, fixed: [], goals: [], plan: [], entries: [], of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } }, rel = 1; const falhas = [], log = [], nega = new Set(), tem = { b: new Set(), m: new Set() }, junto = new Set();
  const erra = (tipo, txt) => falhas.push({ tipo, txt }), rev = (x) => O.casarFila(T.semGemeos(x, HOJE), { today: HOJE }), op = () => ({ today: HOJE, agora: (rel += 1000) }), dia = (d) => `2027-01-${String(d).padStart(2, '0')}`, num = (id) => Number(id.slice(-12)) - 1;
  const gasto = () => c(L.monthPace({ ...e, conferir: (a, b) => banco(e, a, b), conferirMes: (ym) => O.bancoNoMes(e, ym) }, YM, HOJE).spent);
  const pode = (i, j) => { const b = S.C[i].b, m = S.C[j].m; return !nega.has(`${i}|${j}`) && Math.abs(b.d - m.d) <= 5 && perto(m.v / 100, b.v / 100); };
  const confere = () => { for (const x of e.entries) if (x.of && x.ofm) { const i = num(x.of), j = Number(x.id.slice(3)); if (i !== j) erra('par: juntou sozinho o que não é', `${rs(S.C[i].b.v)} e ${rs(S.C[j].m.v)}`); junto.add(i); }
    const bs = [...tem.b].filter((i) => !junto.has(i)), ms = [...tem.m].filter((j) => !junto.has(j)), fixo = [...tem.b].reduce((a, i) => a + S.C[i].b.v, 0); let melhor = -1, certos = new Set();
    const anda = (k, livres, n) => { if (k === bs.length) { const t = fixo + livres.reduce((a, j) => a + S.C[j].m.v, 0); if (n > melhor) { melhor = n; certos = new Set(); } if (n === melhor) certos.add(t); return; } anda(k + 1, livres, n); for (const j of livres) if (pode(bs[k], j)) anda(k + 1, livres.filter((y) => y !== j), n + 1); }; anda(0, ms, 0);
    { const g0 = bs.filter((i) => ms.includes(i) && !nega.has(`${i}|${i}`) && S.C[i].b.v === S.C[i].m.v && Math.abs(S.C[i].b.d - S.C[i].m.d) <= 3), l = certos; if (g0.length) { bs.splice(0, bs.length, ...bs.filter((i) => !g0.includes(i))); melhor = -1; certos = new Set(); anda(0, ms.filter((j) => !g0.includes(j)), 0); for (const t of l) certos.add(t); } }
    const g = gasto(); if (!certos.has(g)) erra('par: contou errado na espera', `o Mês diz ${rs(g)}, o certo é ${[...certos].map(rs).join(' ou ')}`); };
  const responde = (k) => { const qs = [...e.of.fila.map((f) => ({ f })), ...jaEntrou(e).map((q) => ({ q }))]; if (!qs.length) return false; const { f, q } = qs[k % qs.length]; let y;
    if (q) { const i = num(q.id), j = Number(q.mao.slice(3)), sim = i === j; log.push(`${rs(c(q.v))} e ${rs(S.C[j].m.v)}: ${sim ? 'mesmo' : 'outro'}`); y = O.responderJaEntrou(e, q, sim ? 'mesmo' : 'outro', op()); if (!sim) nega.add(`${i}|${j}`); }
    else { const i = num(f.id), l = f.m === 'dup' ? O.pergunta(e, f.id, { today: HOJE }).sug.entries.map((x) => Number(x.slice(3))) : [], sim = l.includes(i); log.push(`fila ${rs(c(f.v))} (${f.m}): ${f.m !== 'dup' ? 'gasto' : sim ? 'mesmo' : 'outro'}`); y = O.responder(e, f.id, f.m !== 'dup' ? { tipo: 'grupo', g: 'compras' } : sim ? { tipo: 'mesmo', entry: `mao${i}` } : { tipo: 'outro' }, op())?.estado; if (!sim) for (const j of l) nega.add(`${i}|${j}`); }
    if (!y) { erra('par: resposta recusada', log.at(-1)); return true; } e = rev(y); return true; };
  try {
    for (const [q, i] of S.ev) { if (q === 'b') { const b = S.C[i].b; tem.b.add(i); log.push(`banco ${rs(b.v)} dia ${b.d}`); e = rev(O.receber(e, { contas: [{ ref: 'aaaaaaaaaaa1', tipo: 'conta', itens: [{ id: tx(i + 1), d: dia(b.d), v: b.v / 100, t: 'out', desc: LOJAS[b.loja][0], st: 'ok', op: b.loja === 'pix' ? 'PIX' : '', parc: null, meu: false, amb: false }], lida: true, mais: false, desde: null }], conexoes: [], revistos: [], sumiram: [] }, op()).estado); }
      else if (q === 'm') { const m = S.C[i].m; tem.m.add(i); log.push(`à mão ${rs(m.v)} dia ${m.d}`); e = rev({ ...e, entries: [...e.entries, { id: `mao${i}`, d: dia(m.d), v: m.v / 100, g: 'compras', n: '', t: 'out' }] }); } else if (!responde(i)) continue; if (!falhas.length) confere(); if (falhas.length) break; }
    for (let g = 0; g < 60 && !falhas.length && responde(g); g++) if (!falhas.length) confere();
    if (!falhas.length && (e.of.fila.length || jaEntrou(e).length)) erra('par: pergunta sem fim', '');
    const certo = S.C.reduce((a, x) => a + (x.b || x.m).v, 0); if (!falhas.length && gasto() !== certo) erra('par: no fim', `o Mês diz ${rs(gasto())}, o certo é ${rs(certo)}`);
  } catch (x) { erra('par: exceção', x.stack.split('\n').slice(0, 3).join(' | ')); }
  return { falhas, log };
}
{ const N3 = arg('pares', N), mal = new Map(); let ps = 0, resp = 0; for (let i = 0; i < N3; i++) { const S = sorteiaPar(SEMENTE * 1_000_003 + i), r = rodaPar(S); ps += r.log.length; resp += r.log.filter((x) => /mesmo|outro/.test(x)).length; if (r.falhas.length) { const k = r.falhas[0].tipo; mal.set(k, [...(mal.get(k) || []), r]); ruins++; } }
  console.log(`\nBanco e à mão de valores próximos: ${N3} sorteios, ${ps} passos, ${resp} respostas. Com erro: ${[...mal.values()].reduce((a, l) => a + l.length, 0)}.`);
  for (const [k, l] of mal) { const r = l.reduce((a, b) => (b.log.length < a.log.length ? b : a)); console.log(`${l.length} x ${k}\n    ${r.log.join('\n    ')}\n  => ${r.falhas[0].txt}`); }
}
const mau = cont.size || ruins; console.log(mau ? '\nFALHOU' : '\nPASSOU'); process.exit(mau ? 1 : 0);
