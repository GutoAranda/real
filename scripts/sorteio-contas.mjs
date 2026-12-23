// Sorteio das contas do mês (RAFA-11 e RAFA-12): nomes iguais, nomes diferentes e três meses seguidos. Sem tela e sem rede. Dados inventados.
// Uso: node scripts/sorteio-contas.mjs [--n 4000] [--semente 1] [--ver 3] [--antes <pasta de outra versão do Real>]
// Cada sorteio tem de 1 a 4 contas e, em três meses, o que o banco trouxe. A verdade fica escondida: qual gasto é o pagamento de qual conta. O banco escreve o nome igual, só a palavra
// comum às duas contas ("SEGURO EXEMPLO"), ou outro nome ("ENEL"). A conta fica aberta, é marcada à mão, pausada, encerrada, apagada ou recriada; o pagamento vem no dia, com atraso ou vira o mês.
// O dono de mentira responde sempre a verdade: diz que é a conta se a pergunta a mostra, senão a escolhe em "É uma conta do mês"; o que não é conta ganha um grupo.
// O certo é contado aqui, em centavos, sem as funções do app:
//   mês = renda - cada conta uma vez (o que o banco cobrou, se cobrou; senão o valor dela) - cada compra que não é conta.
// Confere: (1) a cada passo, número errado só com uma pergunta aberta; (2) enquanto o gasto que É a conta espera, a pergunta já feita por ela conta uma vez;
//   (3) com tudo respondido, os três meses no centavo; (4) nada some da fila sem ir para um lugar.
// --antes: roda o mesmo sorteio na outra versão, passo a passo, e falha se algo que lá dava certo aqui dá errado. A exceção aceita é a compra comum parecida com uma conta, à espera
// da resposta, com a pergunta na tela (RAFA-10, decisão da Claudia): é contada à parte. Também à parte: a pergunta é sobre a conta certa, que veio com outro valor, e falta só essa diferença;
// ou o banco escreveu só a palavra comum às duas contas, e a pergunta "qual conta?" pesa pela mais parecida: falta no máximo o que o valor mudou.
import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), txt = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? '' : process.argv[i + 1]; }, arg = (n, d) => Number(txt(n) || d);
const abre = async (d) => ({ L: await import(pathToFileURL(path.join(d, 'web/src/logic.js')).href), O: await import(pathToFileURL(path.join(d, 'web/src/of.js')).href), T: await import(pathToFileURL(path.join(d, 'web/src/of-tela.js')).href) });
const AGORA = await abre(RAIZ), ANTES = txt('antes') ? await abre(path.resolve(txt('antes'))) : null, N = arg('n', 4000), SEMENTE = arg('semente', 1), VER = arg('ver', 3);
const c = (v) => Math.round(v * 100), rs = (x) => (x / 100).toFixed(2).replace('.', ','), dois = (n) => String(n).padStart(2, '0'), tx = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const MESES = ['2027-01', '2027-02', '2027-03'], soma = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
function gerador(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { p: (x) => f() < x, i: (x, y) => x + Math.floor(f() * (y - x + 1)), de: (l) => l[Math.floor(f() * l.length)] }; }
// [nome da conta, o banco escreve igual, só a palavra em comum, outro nome]
const PARES = [[['Seguro casa', 'SEGURO CASA EXEMPLO'], ['Seguro carro', 'SEGURO CARRO EXEMPLO'], 'SEGURO EXEMPLO'], [['Plano saúde', 'PLANO SAUDE EXEMPLO'], ['Plano celular', 'PLANO CELULAR EXEMPLO'], 'PLANO EXEMPLO'], [['Curso violão', 'CURSO VIOLAO'], ['Curso inglês', 'CURSO INGLES'], 'CURSO EXEMPLO'], [['Academia', 'ACADEMIA EXEMPLO FIT'], ['Academia natação', 'ACADEMIA NATACAO'], 'ACADEMIA EXEMPLO']];
const SOLTAS = [['Luz', 'LUZ EXEMPLO', 'ENEL DISTRIBUICAO'], ['Água', 'AGUA EXEMPLO', 'SABESP EXEMPLO'], ['Aluguel', 'ALUGUEL EXEMPLO', 'PIX ENVIADO MARIA EXEMPLO'], ['Internet', 'INTERNET EXEMPLO', 'VIVO FIBRA'], ['Escola', 'ESCOLA EXEMPLO', 'COLEGIO MODELO']];
const LOJAS = ['MERCADO EXEMPLO', 'PADARIA EXEMPLO', 'LOJA EXEMPLO', 'OTICA EXEMPLO', 'PIX ENVIADO JOANA EXEMPLO'];

function sorteia(s) {
  const r = gerador(s), S = { s, renda: r.i(400000, 900000), contas: [], ev: [], regras: {}, tx: {} }; let n = 0;
  const por = (nome, desc) => { const v = r.i(2000, 40000); S.contas.push({ id: `f${S.contas.length + 1}`, nome, desc, v, dia: r.p(0.12) ? r.de([1, 2, 27, 28]) : r.i(3, 26) }); };
  if (r.p(0.65)) { const [a, b, junto] = r.de(PARES), vago = r.p(0.3); por(a[0], vago ? junto : a[1]); por(b[0], vago ? junto : b[1]); if (r.p(0.5)) S.contas[1].dia = Math.min(28, Math.max(1, S.contas[0].dia + r.i(-3, 3))); if (r.p(0.35)) S.contas[1].v = Math.max(1000, S.contas[0].v + r.i(-1500, 1500)); }
  for (let k = r.i(S.contas.length ? 0 : 1, 2); k > 0; k--) { const l = r.de(SOLTAS.filter((x) => !S.contas.some((y) => y.nome === x[0]))); por(l[0], r.p(0.65) ? l[2] : l[1]); }
  for (const l of [...LOJAS, ...S.contas.map((f) => f.desc)]) if (!l.startsWith('PIX') && r.p(0.45)) S.regras[l.toLowerCase()] = LOJAS.includes(l) ? r.de(['mercado', 'compras']) : 'casa'; // grupo já ensinado
  for (const f of S.contas) for (const ym of MESES) {
    const venc = `${ym}-${dois(f.dia)}`, d = soma(venc, r.p(0.72) ? r.i(-2, 3) : r.p(0.75) ? r.i(4, 15) : -r.i(3, 5)), vem = r.p(0.85), valor = r.p(0.55) ? f.v : r.p(0.5) ? f.v + r.i(-Math.floor(f.v * 0.04), Math.floor(f.v * 0.04)) : Math.max(500, f.v + r.i(-Math.floor(f.v * 0.4), Math.floor(f.v * 0.45)));
    if (vem && d >= '2027-01-01') { const i = ++n; S.tx[i] = { d, v: valor, desc: f.desc, conta: f.id, ym }; S.ev.push({ d: soma(d, 1), o: 2, t: 'banco', i }); }
    if (r.p(0.4)) S.ev.push({ d: d >= '2027-01-01' ? soma(d, r.p(0.6) ? 0 : 2) : venc, o: 1, t: 'marca', f: f.id, ym });
  }
  if (r.p(0.4)) { const f = r.de(S.contas), ym = r.de(MESES); S.ev.push({ d: `${ym}-${dois(r.i(4, 27))}`, o: 3, t: r.de(['pausa', 'encerra', 'apaga', 'recria']), f: f.id, ym }); }
  for (const ym of MESES) for (let k = r.i(0, 4); k > 0; k--) { // compras que não são conta; às vezes do tamanho de uma, perto dela
    const f = r.de(S.contas), igual = r.p(0.3), i = ++n, d = igual ? soma(`${ym}-${dois(f.dia)}`, r.i(-4, 4)) : `${ym}-${dois(r.i(1, 28))}`; if (d < '2027-01-01' || d > '2027-03-28') continue;
    S.tx[i] = { d, v: igual ? Math.max(500, f.v + r.i(-Math.floor(f.v * 0.05), Math.floor(f.v * 0.05))) : r.i(500, 30000), desc: r.de(LOJAS) }; S.ev.push({ d: soma(d, 1), o: 2, t: 'banco', i }); }
  for (const e of [...S.ev]) if (e.t === 'banco' && r.p(0.65)) S.ev.push({ d: soma(e.d, r.i(0, 6)), o: 4, t: 'responde', i: e.i });
  S.ev.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : a.o - b.o || (a.i || 0) - (b.i || 0))); return S;
}

/** Roda o sorteio numa versão do app. Devolve { passos: [{ quem, meses: [{ app, certo }], espera, conta }], falhas }. */
function roda(S, { L, O, T }) {
  let e = { cfg: { income: [{ id: 'i', name: 'Salário', v: S.renda / 100, day: 5 }], ws: 1, rules: { ...S.regras }, fixAlias: {}, closes: {} }, goals: [], plan: [], entries: [], fixed: S.contas.map((f) => ({ id: f.id, kind: 'conta', name: f.nome, v: f.v / 100, day: f.dia, first: '2026-01', off: false, paid: {} })), of: { ini: '2027-01-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } };
  const semBotao = new Set(), passos = [], falhas = [], veio = new Set(), num = (id) => Number(id.slice(-12)), fixa = (id) => e.fixed.find((f) => f.id === id), sumiram = new Set(); let hoje = '2027-01-01', relogio = 1, atual = 0;
  const rev = () => { e = O.casarFila(T.semGemeos(T.limparApagados({ ...e, apagados: sumiram }), hoje), { today: hoje }); }, op = () => ({ today: hoje, agora: relogio++ });
  // O que a conta tira do mês antes do banco (marcada, pausada, apagada...) é o que o app já sabia fazer: aqui só interessa o banco. `tira`: o valor dela, ou 0 se não vale naquele mês.
  const vale = new Map(), poe = (id, ym, v) => vale.set(`${id}|${ym}`, v), tira = (id, ym) => vale.get(`${id}|${ym}`) ?? 0, marcada = new Set(); for (const f of S.contas) for (const ym of MESES) poe(f.id, ym, f.v);
  const abertas = () => [...e.of.fila.map((f) => ({ id: f.id, fila: 1 })), ...O.jaEntrou(e).map((q) => ({ id: q.id, q }))];
  const veioDe = (id, ym) => [...veio].filter((i) => S.tx[i].conta === id && S.tx[i].ym === ym);
  /** O pagamento conta como sendo da conta? Só se ela tirava dinheiro do mês quando ele veio. Conta pausada antes de ser paga não vale mais: o pagamento é um gasto. */
  const ehConta = (t) => !!t.conta && tira(t.conta, t.ym) > 0;
  const certo = (ym) => { let x = S.renda; for (const f of new Set([...vale.keys()].map((k) => k.split('|')[0]))) { const pg = veioDe(f, ym).filter((i) => ehConta(S.tx[i])); x -= pg.length ? S.tx[pg[0]].v : tira(f, ym); } for (const i of veio) { const t = S.tx[i]; if (!ehConta(t) && t.d.slice(0, 7) === ym) x -= t.v; } return x; };
  const resta = (ym) => c(L.monthPace({ ...e, conferir: (a, b) => O.bancoNaSemana(e, a, b), conferirMes: (m) => O.bancoNoMes(e, m) }, ym, hoje).left);
  const anota = (quem) => { // com que conta o app diz que cada pergunta pesa
    const pe = O.contasEsperando(e), de = new Map([...pe].map(([k, id]) => [id, k])), ab = abertas(); const emJogo = ab.map(({ id, q }) => { const t = S.tx[num(id)]; return { i: num(id), sua: ehConta(t) ? `${t.conta}|${t.ym}` : '', app: q?.conta ? `${q.conta}|${q.ym}` : de.get(id) || '' }; });
    passos.push({ ev: atual, quem: `${hoje} ${quem}`, meses: MESES.map((ym) => ({ ym, app: resta(ym), certo: certo(ym) })), emJogo });
    for (const i of veio) { const id = tx(i), l = [e.entries.some((x) => x.of === id), e.of.fila.some((f) => f.id === id), !!e.of.visto[id]].filter(Boolean).length; if (l !== 1) falhas.push(`${hoje}: o gasto ${rs(S.tx[i].v)} está em ${l} lugares`); }
    if (!ab.length && !semBotao.size) for (const m of passos.at(-1).meses) if (m.app !== m.certo) falhas.push(`${hoje}: sem pergunta, ${m.ym} diz ${rs(m.app)}, certo ${rs(m.certo)}`); };
  const responde = (i) => { const l = abertas(), alvo = i ? l.find((x) => num(x.id) === i) : l[0]; if (!alvo) return false; const { id, q } = alvo, t = S.tx[num(id)], conta = ehConta(t) ? t.conta : ''; let r, como;
    if (q) { if (!q.conta) return false; como = q.conta === conta && q.ym === t.ym ? 'mesmo' : 'outro'; r = O.responderJaEntrou(e, q, como, op()); if (r) e = r; }
    else { const P = O.pergunta(e, id, { today: hoje }), tem = conta && (P.sug.id === conta ? { id: conta, ym: P.sug.ym } : (P.sug.fixas || []).find((x) => x.id === conta && x.ym === t.ym)), lista = conta && !tem && O.contasParaEscolher ? O.contasParaEscolher(e, id).find((x) => x.id === conta) : null;
      if (P.m === 'dup') { como = 'outro'; r = O.responder(e, id, { tipo: 'outro' }, op()); } else if (tem || lista) { const y = tem || lista; como = `é a conta ${fixa(y.id).name} de ${y.ym}${tem ? '' : ', pelo botão'}`; if (y.ym !== t.ym) falhas.push(`${hoje}: ${t.desc} ${rs(t.v)} de ${t.ym} só podia ser de ${y.ym}`); r = O.responder(e, id, { tipo: 'fixa', id: y.id, ym: t.ym }, op()); }
      else { como = 'grupo'; if (conta) { if (O.contasParaEscolher) falhas.push(`${hoje}: ${t.desc} ${rs(t.v)}: a conta não está na lista`); semBotao.add(num(id)); } r = O.responder(e, id, { tipo: 'grupo', g: S.regras[t.desc.toLowerCase()] || 'compras' }, op()); } if (r) e = r.estado; }
    if (!r) { falhas.push(`${hoje}: a resposta "${como}" não serviu`); return false; } rev(); confereSozinhos(); feito = `responde ${t.desc} ${rs(t.v)}: ${como}`; if (!i) anota(feito); return true; };
  let feito = '';
  /** O dono passa o olho em "Entrou sozinho": o que o app pôs na conta errada, ou lançou como gasto sendo a conta (grupo já ensinado e valor bem diferente), ele corrige ali, com o mesmo botão. */
  const confereSozinhos = () => { for (let volta = 0; volta < 4; volta++) for (const i of [...veio].sort((a, b) => (e.of.visto[tx(b)]?.k === 'fx') - (e.of.visto[tx(a)]?.k === 'fx'))) { const t = S.tx[i], p = e.of.visto[tx(i)], sua = ehConta(t) ? `${t.conta}|${t.ym}` : '', x = e.entries.find((y) => y.of === tx(i)); if (!O.contasParaEscolher && sua) { if (!abertas().some((y) => num(y.id) === i) && !(p?.k === 'fx' && p.r === sua)) semBotao.add(i); continue; } if (abertas().some((y) => num(y.id) === i) || !(p ? p.k === 'fx' && p.r !== sua : x && sua)) continue;
    if (p) S.conta = (S.conta || 0) + 1; else S.gasto = (S.gasto || 0) + 1; if (sua && O.contasParaEscolher && !O.contasParaEscolher(e, tx(i)).some((y) => `${y.id}|${y.ym}` === sua)) { if (volta === 3) falhas.push(`${hoje}: ${t.desc} ${rs(t.v)}, já resolvido: a conta não está na lista`); const d = O.desfazer(e, tx(i), op()); if (d) { e = d; rev(); } continue; } // a conta está com outro gasto (os dois trocados): "Desfazer" devolve a pergunta, e a resposta vem depois
    const r = O.corrigir(e, tx(i), sua ? { tipo: 'fixa', id: t.conta, ym: t.ym } : { tipo: 'grupo', g: 'compras' }, op()); if (!r) { falhas.push(`${hoje}: corrigir não serviu`); continue; } e = r.estado; rev(); } };
  for (const v of S.ev) { hoje = v.d > hoje ? v.d : hoje; atual = S.ev.indexOf(v);
    if (v.t === 'banco') { const t = S.tx[v.i]; veio.add(v.i); const l = { of: tx(v.i), d: t.d, v: t.v / 100, dir: 'out', desc: t.desc, st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta' }; e = O.reexaminar(O.aplicar(e, O.decidir(e, [l], { today: hoje }), op()).estado, op()).estado; rev();
      confereSozinhos();
      anota(`banco ${t.desc} ${rs(t.v)} de ${t.d} (${t.conta ? `é ${S.contas.find((f) => f.id === t.conta).nome}` : 'compra'})`); }
    else if (v.t === 'marca') { const f = fixa(v.f); if (!f || f.x || f.paid?.[v.ym] || f.off || !(L.fixedIn(f, v.ym) > 0)) continue; e = { ...e, fixed: L.payFixed(e.fixed, [{ id: v.f, ym: v.ym, d: hoje }]) }; marcada.add(`${v.f}|${v.ym}`); rev(); confereSozinhos(); anota(`marca ${f.name} de ${v.ym}`); }
    else if (v.t === 'responde') { if (responde(v.i)) anota(feito); }
    else { while (abertas().length && responde()); const f = fixa(v.f), ym = hoje.slice(0, 7); const paga = (m) => !!f.paid?.[m], novo = v.t === 'pausa' ? { off: true } : v.t === 'encerra' ? { end: L.addMonths(ym, -1) } : null;
      e = O.trocaContas(e, novo ? L.setFixed(e, { ...f, ...novo }, hoje) : L.removeFixed(e, f.id, hoje)); if (!novo) sumiram.add(f.id); if (v.t === 'recria') e = { ...e, fixed: [...e.fixed, { id: `${f.id}n`, kind: 'conta', name: f.name, v: f.v, day: f.day, first: ym, off: false, paid: {} }] }; rev();
      for (const m of MESES) if (m >= ym) { const g = fixa(f.id), da = g ? c(L.fixedIn(g, m)) : 0; poe(f.id, m, da); if (v.t === 'recria') poe(`${f.id}n`, m, S.contas.find((x) => x.id === f.id).v); } // do mês em diante, o que ela segue tirando (regra do RAFA-4, conferida em sorteio-semanas)
      // Limite conhecido, igual na versão anterior: conta apagada ainda sem pagar num mês que já passou. O pagamento que chega depois entra como gasto (PENDENCIAS.md, RAFA-13).
      if (!novo) for (const [i, t] of Object.entries(S.tx)) if (t.conta === f.id && t.ym < ym && !paga(t.ym) && !veio.has(Number(i))) { t.conta = ''; conta.limite++; }
      if (v.t === 'recria') for (const t of Object.values(S.tx)) if (t.conta === f.id && t.ym >= ym && !paga(t.ym) && !veio.has(Number(Object.keys(S.tx).find((k) => S.tx[k] === t)))) t.conta = `${f.id}n`; // o que ainda não foi pago é da conta nova
      if (!S.contas.some((x) => x.id === `${f.id}n`) && v.t === 'recria') S.contas.push({ ...S.contas.find((x) => x.id === f.id), id: `${f.id}n` });
      anota(`${v.t} ${f.name}`); } }
  for (let g = 0; g < 200 && abertas().length && responde(); g++); if (abertas().length) falhas.push('no fim: sobrou pergunta'); anota('fim'); return { passos, falhas };
}
var conta = { limite: 0, espera: 0, sorte: 0, outra: 0, maior: 0, passos: 0, certos: 0, esperaErrada: 0, corrige: 0, gasto: 0, piora: 0, melhora: 0, rafa10: 0, silencio: 0, fimAntes: 0 }, mal = new Map(), guarda = (k, S, t, r) => { if (!mal.has(k)) mal.set(k, []); mal.get(k).push({ S, t, r }); };
for (let i = 0; i < N; i++) {
  const sem = SEMENTE * 1_000_003 + i, S = sorteia(sem); let r; try { r = roda(S, AGORA); } catch (x) { guarda('exceção', S, x.stack.split('\n').slice(0, 3).join(' | '), { passos: [] }); continue; }
  if (r.falhas.length) guarda(r.falhas[0].replace(/[\d.,:-]+/g, '#').slice(0, 60), S, r.falhas[0], r);
  const ok = (p) => p.meses.every((m) => m.app === m.certo);
  for (const p of r.passos) { conta.passos++; if (ok(p)) conta.certos++; else conta.esperaErrada++;
    // o gasto que é a conta, com a pergunta já apontando para ela, e o valor da conta ou mais: tem de estar certo quando não há outra dúvida
    if (!ok(p) && p.emJogo.length && p.emJogo.every((x) => x.sua && x.app === x.sua && S.tx[x.i].d.slice(0, 7) === S.tx[x.i].ym && S.tx[x.i].v >= S.contas.find((f) => f.id === S.tx[x.i].conta).v)) guarda('esperando a resposta certa, e o número não é o certo', S, p.quem, r); }
  conta.corrige += S.conta || 0; conta.gasto += S.gasto || 0;
  if (ANTES) { const S2 = sorteia(sem); let a; try { a = roda(S2, ANTES); } catch (x) { continue; } if (a.falhas.length) conta.fimAntes++;
    const porEv = (l) => new Map(l.map((p) => [p.ev, p])), A = porEv(a.passos);
    for (const p of porEv(r.passos).values()) { const q = A.get(p.ev); if (!q) continue; const [x, y] = [ok(q), ok(p)]; if (!x && y) conta.melhora++; if (x && !y) { const folga = p.emJogo.filter((z) => z.sua).reduce((q, z) => q + Math.abs(S.tx[z.i].v - (S.contas.find((f) => f.id === z.sua.split('|')[0])?.v ?? 0)), 0), falta = Math.max(...p.meses.map((m) => Math.abs(m.app - m.certo))); if (p.emJogo.some((z) => z.app && !z.sua)) conta.rafa10++; else if (p.emJogo.some((z) => z.app && z.app !== z.sua)) { conta.outra++; conta.maior = Math.max(conta.maior, falta); const lado = p.emJogo.filter((z) => z.app && z.sua).reduce((q, z) => q + Math.abs(S.tx[z.i].v - (S.contas.find((f) => f.id === z.app.split('|')[0])?.v ?? 0)), 0); if (falta > folga + lado) guarda('antes certo, agora pergunta pela outra conta e falta mais do que a mudança de valor', S, `${p.quem}: ${JSON.stringify(p.meses)} ${JSON.stringify(p.emJogo)}`, r); } else if (folga && falta <= folga) conta.espera++; else if (q.emJogo.some((z) => z.app && z.app !== z.sua)) conta.sorte++; else { conta.piora++; guarda('antes certo, agora errado', S, `${p.quem}: ${JSON.stringify(p.meses)} ${JSON.stringify(p.emJogo)}`, r); } } } } }
console.log(`${N} sorteios (semente ${SEMENTE}), ${conta.passos} passos: ${conta.certos} certos; ${conta.esperaErrada} com o número provisório, sempre com pergunta aberta. O app marcou sozinho a conta errada, e o dono corrigiu: ${conta.corrige}. Lançou como gasto o que era conta (grupo já ensinado, valor longe): ${conta.gasto}.`);
if (ANTES) console.log(`Contra ${txt('antes')}: ${conta.melhora} passos que davam errado agora dão certo; ${conta.piora} que davam certo agora dão errado; ${conta.rafa10} esperam a resposta sobre uma conta que não era ela (RAFA-10, aceito); ${conta.outra} perguntam pela conta de nome parecido (a maior diferença, ${rs(conta.maior)}); ${conta.espera} esperam a resposta sobre a própria conta, que veio com outro valor (a diferença é só essa); em ${conta.sorte} a outra versão só acertava porque juntava a conta com o gasto errado. Sorteios com falha na outra versão: ${conta.fimAntes}.`);
for (const [k, l] of mal) { const { S, t, r } = l.reduce((a, b) => (b.r.passos.length < a.r.passos.length ? b : a)); console.log(`\n${l.length} x ${k}\n  sorteio ${S.s}: renda ${rs(S.renda)}; ${S.contas.map((f) => `${f.nome} ${rs(f.v)} dia ${f.dia} [${f.desc}]`).join('; ')}\n  ensinados: ${Object.keys(S.regras).join(', ')}\n${r.passos.slice(0, 40).map((p) => `    ${p.quem} | ${p.meses.map((m) => `${rs(m.app)}${m.app === m.certo ? '' : ` (certo ${rs(m.certo)})`}`).join(' | ')}`).join('\n')}\n  => ${t}`); }
console.log(mal.size ? '\nFALHOU' : '\nPASSOU'); process.exit(mal.size ? 1 : 0);
