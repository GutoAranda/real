// Sorteio do que o dono lança À MÃO com contas do mês (SB-1 e SB-2): nomes iguais, só a palavra em comum, sem nome, compra com nome parecido; vencida, adiantada, marcada. Dados inventados, sem tela e sem rede.
// Uso: node scripts/sorteio-a-mao.mjs [--n 20000] [--semente 1] [--ver 3] [--antes <pasta de outra versão do Real>]
// A verdade fica escondida (qual lançamento É qual conta) e o certo é contado aqui, em centavos: renda - cada conta uma vez, pelo que foi pago - o que não é conta. Em 3 de cada 10, o banco também traz o pagamento.
// Falha se: sem banco, com o dono respondendo a verdade, o fim não bate e a versão de antes batia; ou um passo que dava certo antes dá errado agora sem pergunta aberta.
// Conta à parte: o que dava certo e agora espera a resposta do dono (a compra comum que parece uma conta).
import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), txt = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? '' : process.argv[i + 1]; }, arg = (n, d) => Number(txt(n) || d);
const abre = async (d) => ({ L: await import(pathToFileURL(path.join(d, 'web/src/logic.js')).href), O: await import(pathToFileURL(path.join(d, 'web/src/of.js')).href) });
const AGORA = await abre(RAIZ), ANTES = txt('antes') ? await abre(path.resolve(txt('antes'))) : null, N = arg('n', 20000), SEMENTE = arg('semente', 1), VER = arg('ver', 3);
const c = (v) => Math.round(v * 100), rs = (x) => (x / 100).toFixed(2).replace('.', ','), dois = (n) => String(n).padStart(2, '0'), M = '2027-02', H = '2027-02-28';
function gerador(s) { let a = s >>> 0; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { p: (x) => f() < x, i: (x, y) => x + Math.floor(f() * (y - x + 1)), de: (l) => l[Math.floor(f() * l.length)] }; }
const PARES = [['Seguro casa', 'Seguro carro', 'Seguro'], ['Plano saúde', 'Plano celular', 'Plano'], ['Academia', 'Academia natação', 'Academia'], ['Curso violão', 'Curso inglês', 'Curso']], SOLTAS = ['Luz', 'Água', 'Aluguel', 'Internet', 'Escola'];

function sorteia(s) {
  const r = gerador(s), S = { s, renda: r.i(400000, 900000), contas: [], lanc: [], banco: r.p(0.3) }, por = (nome, junto) => S.contas.push({ id: `f${S.contas.length}`, nome, junto, v: r.i(2000, 40000), dia: r.i(1, 28) });
  if (r.p(0.6)) { const [a, b, j] = r.de(PARES); por(a, j); por(b, j); if (r.p(0.5)) S.contas[1].dia = S.contas[0].dia; if (r.p(0.3)) S.contas[1].v = Math.max(1000, S.contas[0].v + r.i(-1500, 1500)); }
  for (let k = r.i(S.contas.length ? 0 : 1, 2); k > 0; k--) por(r.de(SOLTAS.filter((x) => !S.contas.some((f) => f.nome === x))));
  for (const f of S.contas) { const d = r.p(0.6) ? Math.min(28, Math.max(1, f.dia + r.i(-5, 5))) : r.i(1, 28);
    if (r.p(0.75)) S.lanc.push({ d, v: r.p(0.6) ? f.v : Math.max(300, f.v + r.i(-Math.floor(f.v * 0.3), Math.floor(f.v * 0.3))), n: r.p(0.7) ? f.nome : r.p(0.4) && f.junto ? f.junto : r.de(['', 'Boleto do mês', `Conta de ${f.nome.toLowerCase()}`]), conta: f.id }); if (r.p(0.3)) f.marca = r.p(0.7) ? d : f.dia; }
  for (let k = r.i(0, 3); k > 0; k--) { const f = r.de(S.contas), perto = r.p(0.25); S.lanc.push({ d: perto ? Math.min(28, Math.max(1, f.dia + r.i(-4, 4))) : r.i(1, 28), v: perto ? f.v : r.i(500, 30000), n: r.de(['Mercado', 'Pão', '', 'Loja', `${f.nome} extra`, `${f.junto || f.nome} acessório`]) }); }
  S.lanc.sort((a, b) => a.d - b.d); S.lanc.forEach((l, i) => { l.id = `m${i}`; }); return S;
}
function roda(S, { L, O }) {
  let e = { cfg: { income: [{ id: 'i', name: 'Salário', v: S.renda / 100, day: 5 }], ws: 1, rules: {}, fixAlias: {}, closes: {} }, goals: [], plan: [], entries: [], of: S.banco ? { ini: '2027-02-01', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } : {}, fixed: S.contas.map((f) => ({ id: f.id, kind: 'conta', name: f.nome, v: f.v / 100, day: f.dia, first: '2026-01', off: false, paid: { '2027-01': `2027-01-${dois(f.dia)}`, ...(f.marca ? { [M]: `${M}-${dois(f.marca)}` } : {}) } })) };
  const passos = [], foi = new Set(), resta = () => c(L.monthPace({ ...e, conferir: (a, b) => O.bancoNaSemana(e, a, b), conferirMes: (m) => O.bancoNoMes(e, m) }, M, H).left);
  const certo = () => { let x = S.renda; for (const f of S.contas) { const p = S.lanc.find((l) => l.conta === f.id && foi.has(l.id)); x -= p ? p.v : f.v; } for (const l of S.lanc) if (!l.conta && foi.has(l.id)) x -= l.v; return x; };
  const anota = (quem) => passos.push({ quem, app: resta(), certo: certo(), abertas: O.jaEntrou(e).length + (e.of.fila?.length || 0), torto: O.jaEntrou(e).some((q) => q.conta && S.lanc.find((l) => l.id === q.id)?.conta !== q.conta) }), lanca = (l) => { e = { ...e, entries: [...e.entries, { id: l.id, d: `${M}-${dois(l.d)}`, v: l.v / 100, g: 'casa', n: l.n, t: 'out' }] }; foi.add(l.id); };
  for (const l of S.lanc) { lanca(l); anota(`lança ${rs(l.v)} "${l.n}" dia ${l.d}`); }
  if (S.banco) { for (const [i, l] of S.lanc.entries()) if (l.conta) { const f = S.contas.find((x) => x.id === l.conta); e = O.aplicar(e, O.decidir(e, [{ of: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, d: `${M}-${dois(l.d)}`, v: l.v / 100, dir: 'out', desc: `${f.nome} exemplo`.toUpperCase(), st: 'ok', op: '', parc: null, meu: false, amb: false, ref: 'aaaaaaaaaaa1', tipo: 'conta' }], { today: H }), { today: H, agora: 9 }).estado; anota(`banco ${f.nome} ${rs(l.v)}`); } return { passos, fim: true }; }
  for (let k = 0; k < 60; k++) { const [q] = O.jaEntrou(e); if (!q) break; const l = S.lanc.find((x) => x.id === q.id), r = q.conta === l.conta ? 'mesmo' : 'outro', y = O.responderJaEntrou(e, q, r, { today: H, agora: 9 + k }); if (!y) return { passos, fim: false }; e = y; anota(`"${l.n}" ${rs(l.v)} é ${q.conta}? ${r}`); }
  return { passos, fim: resta() === certo() && !O.jaEntrou(e).length };
}
const T = { passos: 0, certos: 0, antes: 0, melhora: 0, espera: 0, sorte: 0, calado: 0, caladoAntes: 0, fim: 0, fimAntes: 0 }, mal = [];
for (let s = SEMENTE; s < SEMENTE + N; s++) {
  const S = sorteia(s), a = roda(S, AGORA), b = ANTES && roda(S, ANTES), n = S.banco ? a.passos.length : S.lanc.length, diz = (t) => mal.push(`sorteio ${s}: ${t}\n  ${S.contas.map((f) => `${f.id} ${f.nome} ${rs(f.v)} dia ${f.dia}${f.marca ? `, marcada dia ${f.marca}` : ''}`).join('; ')}\n${a.passos.map((p) => `    ${p.quem}: ${rs(p.app)} (certo ${rs(p.certo)})`).join('\n')}`);
  if (!a.fim) T.fim++; if (b && !b.fim) T.fimAntes++; if (!a.fim && b?.fim) diz('o fim batia antes');
  for (let i = 0; i < n; i++) { const x = a.passos[i], y = b?.passos[i], ok = x.app === x.certo; T.passos++; T.certos += ok; if (!ok && !x.abertas) T.calado++; if (!y) continue; const era = y.app === y.certo && !y.torto; if (y.app === y.certo && y.torto && !ok) T.sorte++; T.antes += era; if (!era && !y.abertas) T.caladoAntes++; if (ok && !era) T.melhora++; if (!ok && era) { if (x.abertas) T.espera++; else diz(`passo ${i + 1} dava certo antes e está errado sem pergunta`); } }
}
console.log(`${N} sorteios (semente ${SEMENTE}), ${T.passos} passos: ${T.certos} certos; ${T.calado} errados sem pergunta. Sem banco, com tudo respondido, o fim não bate em ${T.fim}.`);
if (ANTES) console.log(`Antes: ${T.antes} certos; ${T.caladoAntes} errados sem pergunta; fim não batia em ${T.fimAntes}. ${T.melhora} passos passaram a dar certo; ${T.espera} que davam certo agora esperam a resposta; em ${T.sorte} a de antes só acertava porque juntava a conta com o lançamento errado.`);
for (const t of mal.slice(0, VER)) console.log(`\n${t}`); console.log(mal.length ? `\nFALHOU: ${mal.length}` : '\nPASSOU'); process.exit(mal.length ? 1 : 0);
