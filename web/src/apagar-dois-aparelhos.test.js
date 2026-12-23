// F6-L3 (item 4): um aparelho apaga o que veio do banco, o outro, sem saber, busca depois. Nada volta à conta. Banco fictício (respostaDemo) e
// uma conta de mentira na memória; a mescla é a do app (mesclar), e a limpeza roda onde o app a roda (ofRever, depois de cada mescla).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stampDoc, mergeDoc, sameDoc, mkey } from './logic.js';
import { buscarPaginas, responder } from './of.js';
import { apagarDoBanco, limparApagados, retomarBanco, mesclar, mesclaOf, respostaDemo } from './of-tela.js';
import { conferirDoc } from './backup.js';

const H = '2027-01-13', clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
/** Um aparelho com o caminho do app: documentos carimbados (stampDoc), leitura que mescla (pull) e limpeza depois dela. */
function aparelho(conta) {
  const docs = {}, meses = () => Object.keys(docs).filter((k) => k.startsWith('m-')), A = {};
  A.docs = docs;
  A.estado = () => ({ cfg: docs.cfg || {}, fixed: docs.fixed?.items || [], plan: docs.plan?.items || [], entries: meses().flatMap((k) => docs[k].entries), of: docs.of || {} });
  A.grava = (e, t) => {
    const novo = { cfg: { ...e.cfg }, fixed: { ...docs.fixed, items: e.fixed }, plan: { ...docs.plan, items: e.plan }, of: e.of };
    for (const k of new Set([...meses(), ...e.entries.map((x) => `m-${mkey(x.d)}`)])) novo[k] = { ...docs[k], entries: e.entries.filter((x) => `m-${mkey(x.d)}` === k) };
    for (const [k, d] of Object.entries(novo)) { const c = conferirDoc(k, d); assert.deepEqual([c.erro, c.fora], ['', []], k); if (!sameDoc(d, docs[k] ?? null)) docs[k] = clone(stampDoc(docs[k], d, t)); }
  };
  A.sinc = (t) => { // lê, mescla, limpa e envia
    for (const k of new Set([...Object.keys(conta), ...Object.keys(docs)])) docs[k] = clone(mesclar(k, clone(docs[k]) ?? null, clone(conta[k]) ?? null));
    const e = A.estado(), l = limparApagados(e); if (l !== e) A.grava(l, t);
    for (const k of Object.keys(docs)) conta[k] = clone(docs[k]);
  };
  A.busca = (t) => buscarPaginas({ estado: A.estado, adota: (x) => A.grava(x, t), today: () => H, agora: () => t, chamar: async (ped) => ({ j: respostaDemo(H, ped, { ws: 1 }) }) });
  return A;
}
const doBanco = (docs) => Object.entries(docs).filter(([k]) => k.startsWith('m-')).flatMap(([, d]) => d.entries).filter((e) => e.of), vazios = (of) => ['fila', 'visto', 'esp', 'cur', 'topo', 'cont', 'rend', 'nao', 'plc'].filter((k) => Object.keys(of[k] || {}).length);
const inicio = async ({ jaBuscou = true } = {}) => {
  const conta = {}, a = aparelho(conta), b = aparelho(conta), regras = { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte', 'mercado exemplo ltda': 'mercado' };
  a.grava({ cfg: { income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], ws: 1, rules: regras, groups: undefined }, fixed: [], plan: [{ id: 'p', src: 'livre', name: 'Pão', d: '2027-01-14', v: 8.9, g: 'lazer' }],
    entries: [{ id: 'meu', d: '2027-01-12', v: 20, g: 'casa', n: 'À mão', t: 'out' }, { id: 'par', d: '2027-01-05', v: 150, g: 'transporte', n: 'Posto', t: 'out' }], of: { ini: '2026-12-20', cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } }, 1000);
  if (jaBuscou) await a.busca(1100);
  a.sinc(1200); b.sinc(1300); return { conta, a, b };
};

test('F6-L3: A apaga, B busca depois sem saber: zero lançamentos do banco, fila e mapas vazios, nos dois e na conta', async () => {
  for (const jaBuscou of [true, false]) for (const ordem of ['B sincroniza primeiro', 'A sincroniza primeiro']) {
    const { conta, a, b } = await inicio({ jaBuscou }), nome = `${jaBuscou ? 'com' : 'sem'} busca antes, ${ordem}`;
    a.grava(apagarDoBanco(a.estado(), 2000), 2000); a.sinc(2001); assert.equal(doBanco(conta).length, 0);
    await b.busca(3000); assert.ok(doBanco(b.docs).length + b.docs.of.fila.length > 5, `${nome}: B trouxe o banco para o aparelho dele`);
    // O pior caso: o que B tem chega à conta antes de ele ler que foi apagado (envio documento a documento).
    if (ordem[0] === 'A') { for (const k of Object.keys(b.docs)) if (k !== 'of') conta[k] = clone(mesclar(k, clone(b.docs[k]), clone(conta[k]) ?? null)); a.sinc(3100); assert.equal(doBanco(a.docs).length, 0, `${nome}: A limpa o que veio`); }
    b.sinc(3200); a.sinc(3300); b.sinc(3400);
    for (const [quem, d] of [['conta', conta], ['A', a.docs], ['B', b.docs]]) {
      assert.deepEqual([doBanco(d).length, vazios(d.of), d.of.ini], [0, [], ''], `${nome}: ${quem}`);
      const l = Object.keys(d).filter((k) => k.startsWith('m-')).flatMap((k) => d[k].entries); assert.deepEqual(l.map((e) => e.id).sort(), ['meu', 'par'], 'o que o dono lançou à mão fica');
      assert.equal(l.some((e) => Object.keys(e).some((k) => k.startsWith('of'))), false, 'sem a ligação'); assert.equal(d.plan.items.some((p) => p.entry || p.nb), false);
    }
    const antes = clone(conta); a.sinc(4000); b.sinc(4100); assert.ok(sameDoc(conta, antes), `${nome}: sincronizar de novo não muda nada`);
  }
});
test('F6-L3: prova de que era o defeito: com a mescla de antes, o mesmo caminho traz o banco de volta', async () => {
  const { conta, a, b } = await inicio(); a.grava(apagarDoBanco(a.estado()), 2000); a.sinc(2001); await b.busca(3000); // apagar sem abrir a vez nova
  let voltam = 0; for (const k of Object.keys(b.docs)) { const m = mergeDoc(clone(b.docs[k]), clone(conta[k])); if (k.startsWith('m-')) voltam += m.entries.filter((e) => e.of).length; if (k === 'of') assert.ok(Object.keys(mesclaOf(m, b.docs[k], conta[k]).cur).length > 0); }
  assert.ok(voltam > 0, `voltam ${voltam}`);
});
test('F6-L3: apagar e religar: o que o aparelho que religou buscou fica, mesmo que o outro tenha buscado depois', async () => {
  const { conta, a, b } = await inicio(); a.grava(apagarDoBanco(a.estado(), 2000), 2000);
  a.grava({ ...a.estado(), of: { ...a.estado().of, ini: '2026-12-20' } }, 2100); const r = await a.busca(2200); assert.equal(r.fim, ''); const certo = doBanco(a.docs).map((e) => e.id).sort(); assert.ok(certo.length > 5);
  await b.busca(3000); a.sinc(3100); b.sinc(3200); a.sinc(3300);
  for (const d of [conta, a.docs, b.docs]) { assert.deepEqual(doBanco(d).map((e) => e.id).sort(), certo); assert.ok(doBanco(d).every((e) => e.ofg === d.of.apg)); assert.equal(d.of.fila.length, a.docs.of.fila.length); assert.ok(d.of.fila.length > 0); }
  const id = a.docs.of.fila.find((f) => f.t === 'out' && f.m === 'grupo').id; b.grava(responder(b.estado(), id, { tipo: 'grupo', g: 'lazer' }, { today: H, agora: 3400 }).estado, 3400); b.sinc(3500); a.sinc(3600); assert.ok(doBanco(a.docs).some((e) => e.of === id), 'responder em B vale para A');
});
test('F6-L3: desfazer o "Apagar" (ou restaurar uma cópia) traz tudo de volta nos dois', async () => {
  const { conta, a, b } = await inicio(), foto = clone(a.estado()), n = doBanco(a.docs).length; a.grava(apagarDoBanco(a.estado(), 2000), 2000); a.sinc(2001); b.sinc(2002); assert.equal(doBanco(b.docs).length, 0);
  a.grava(retomarBanco({ ...foto, of: { ...foto.of, apg: 2000 } }, 2100), 2100); a.sinc(2101); b.sinc(2102); a.sinc(2103); for (const d of [conta, a.docs, b.docs]) assert.deepEqual([doBanco(d).length, d.of.ini], [n, '2026-12-20']);
});
test('F6-L3: apagar no meio de uma busca, com a mesma data de início de volta, descarta a resposta', async () => {
  const { a } = await inicio({ jaBuscou: false }); let n = 0;
  const r = await buscarPaginas({ estado: a.estado, adota: () => n++, today: () => H, agora: () => 5, chamar: async (ped) => { const j = respostaDemo(H, ped, { ws: 1 }), x = apagarDoBanco(a.estado(), 4000); a.grava({ ...x, of: { ...x.of, ini: '2026-12-20' } }, 4000); return { j }; } });
  assert.deepEqual([r.fim, n], ['atrasada', 0]);
});
test('F6-L3: quem nunca apagou não muda em nada; campos tortos são recusados; "é outro" sai junto', async () => {
  const { a } = await inicio(), e = a.estado(); assert.equal(limparApagados(e), e); assert.equal(doBanco(a.docs).some((x) => 'ofg' in x) || 'apg' in a.docs.of, false); assert.deepEqual(limparApagados({}), {});
  for (const v of ['x', -1, {}, NaN, 1e16]) { assert.equal(conferirDoc('of', { apg: v }).fora.length, 1); assert.equal(conferirDoc('m-2027-01', { entries: [{ id: 'a', d: H, v: 1, g: '', t: 'out', ofg: v }] }).fora.length, 1); }
  const x = { ...e, plan: e.plan.map((p) => ({ ...p, nb: [doBanco(a.docs)[0].of] })) }; assert.equal(limparApagados({ ...x, of: { ...x.of, apg: 9 } }).plan[0].nb, undefined);
});
test('LEO-12 e LEO-14: depois de "Apagar o que veio do banco" não sobra id de transação em lançamento nem em plano, também se o outro aparelho anota o par depois', async () => {
  const { conta, a, b } = await inicio(), t = doBanco(a.docs)[0].of, outro = '00000000-0000-4000-8000-0000000009a9', cola = `of-${t.replace(/-/g, '')}`, sobra = (d) => [t, outro, cola].filter((x) => JSON.stringify([...Object.entries(d).filter(([k]) => k.startsWith('m-')).map(([, m]) => m.entries), d.plan.items, { ...d.of }]).includes(x));
  const anota = (e) => ({ ...e, entries: e.entries.map((x) => (x.id === 'meu' ? { ...x, gem: t, pm: [t, outro], nb: ['luz', cola] } : x)), plan: e.plan.map((p) => ({ ...p, nb: [t], nc: ['luz'] })) });
  const e = apagarDoBanco(anota(a.estado()), 1500), m = e.entries.find((x) => x.id === 'meu'); assert.deepEqual([m.gem, m.pm, m.nb, e.plan[0].nb, e.plan[0].nc], [undefined, undefined, ['luz'], undefined, ['luz']], 'o que o dono respondeu sobre as contas dele fica');
  a.grava(apagarDoBanco(a.estado(), 2000), 2000); a.sinc(2001); b.grava(anota(b.estado()), 3000); // B, sem saber, anota depois
  b.sinc(3100); a.sinc(3200); b.sinc(3300); a.sinc(3400); for (const d of [conta, a.docs, b.docs]) { assert.deepEqual(sobra(d), []); assert.equal(d.of.ini, ''); }
  const foto = clone(conta); a.sinc(4000); b.sinc(4100); assert.ok(sameDoc(conta, foto), 'sincronizar de novo não muda nada'); const x = a.estado(); assert.equal(limparApagados(x), x);
  const r = { ...anota(x), of: { ...x.of, ini: '2027-01-01' } }; assert.equal(limparApagados(r), r, 'com o banco religado, o par novo fica');
});
test('F6-L3: na tela, a mescla e a limpeza são estas, e toda leitura passa por ofRever', () => {
  const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  assert.match(app, /const merge = mesclar;/); assert.match(app, /function ofRever\(\) \{ const est = ofEstado\(\), l = semGemeos\(limparApagados\(est\)(?:, today\(\))?\); if \(l !== est\) ofAdota\(l\);/); assert.match(app, /apagarDoBanco\(ofEstado\(\), Date\.now\(\)\)/);
  assert.equal((app.match(/retoma\(vez\)/g) || []).length, 2, 'Desfazer e restaurar cópia');
});
