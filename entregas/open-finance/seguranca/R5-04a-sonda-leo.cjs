// Sonda do Léo na R5-04a (fila por aba no aparelho), rodada sobre o branch open-finance.
// Uso: npm run build && npx vite preview web --port 4873 --strictPort &   depois
//      NODE_PATH=/opt/node-tools/node_modules node entregas/open-finance/seguranca/R5-04a-sonda-leo.cjs 4873
// Tudo fictício: duas contas (u-a e u-b), banco de mentira em memória com uma tabela POR CONTA; nada sai para a internet.
// L1: o que fica no aparelho depois de uma saída por fora com 1 lançamento por enviar (responde a pergunta 1 da auditoria:
//     por que a cópia à espera dobrou de tamanho). Imprime só nomes de chave, tamanhos e contagens.
// L2: na MESMA aba, sem recarregar, outra conta entra depois da saída por fora: nada da primeira pode ir para a conta da
//     segunda, e nenhuma chave com o id da primeira pode sobrar.
// L3: aparelho sem espaço para a fila da aba (setItem de real:pend:* falha): o lançamento da aba fechada se perde?
// Sai com 1 se L2 falhar (dado de uma conta na outra, ou chave da primeira sobrando). L1 e L3 só medem.
const assert = require('assert');
const { chromium } = require('playwright');
const PORT = process.argv[2];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sessao = (uid) => ({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${uid}`, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: `${uid}@exemplo.test` } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FALHAS = [];
async function cenario(nome, fn, init) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const tabelas = { 'u-a': new Map(), 'u-b': new Map() }; const st = { semRede: false, quem: 'u-b' };
  await ctx.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.hostname === 'localhost') return route.continue();
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (url.pathname.startsWith('/auth/v1/token')) return json(200, sessao(st.quem));
    if (url.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' }, body: '' });
    let uid = ''; try { uid = JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1] || '', 'base64url').toString()).sub || ''; } catch (e) { uid = ''; }
    if (url.pathname.startsWith('/auth/v1/')) return json(200, sessao(uid || st.quem).user);
    if (url.pathname === '/rest/v1/todos' || url.pathname === '/rest/v1/manga_docs') return json(200, []);
    if (url.pathname !== '/rest/v1/real_docs' || !tabelas[uid]) return route.abort();
    const table = tabelas[uid], q = url.searchParams, eq = (k) => ((q.get(k) || '').startsWith('eq.') ? q.get(k).slice(3) : null), id = eq('id'), seen = eq('updated_at');
    if (st.semRede && req.method() !== 'GET') return route.abort('internetdisconnected');
    if (req.method() === 'GET') return json(200, id ? (table.has(id) ? [table.get(id)] : []) : [...table.values()]);
    const body = req.postDataJSON();
    if (req.method() === 'POST') { if (table.has(body.id) && !(req.headers().prefer || '').includes('merge-duplicates')) return json(409, { code: '23505', message: 'duplicate key' }); table.set(body.id, { id: body.id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); return json(201, []); }
    if (req.method() === 'PATCH') { const row = table.get(id); if (!row || row.updated_at !== seen) return json(200, []); table.set(id, { id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); return json(200, [{ id }]); }
    return route.abort();
  });
  const valores = (uid) => [...tabelas[uid].entries()].filter(([k]) => k.startsWith('m-')).flatMap(([, r]) => r.data.entries.filter((e) => !e.del).map((e) => e.v)).sort((a, b) => a - b);
  const abrir = async () => { const p = await ctx.newPage(); if (init) await p.addInitScript(init); p.on('pageerror', (e) => console.log('   ERRO DE PAGINA', String(e))); await p.goto(`http://localhost:${PORT}/`); return p; };
  const entrar = async (p, uid) => { st.quem = uid; await p.fill('#lg-e', `${uid}@exemplo.test`); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); await p.waitForSelector('#side .brand'); await sleep(900); };
  const lancar = async (p, v) => { await p.click('#side [data-a=add]'); await p.fill('#e-v', String(v)); await p.click('form[data-f=entry] button[type=submit]'); await sleep(1200); };
  // Só nomes, tamanhos e contagens: o conteúdo não é impresso.
  const retrato = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('real:')).sort().map((k) => { const s = localStorage.getItem(k); let o = null; try { o = JSON.parse(s); } catch (e) { o = null; } const docs = o?.docs || o || {}; return { chave: k.startsWith('real:pend:') ? 'real:pend:<aba>' : k, caracteres: s.length, conta: o?.uid || '', espera: !!o?.wait, pend: o?.pend || [], tem97: /"v":97\b/.test(s), campos: Object.keys(o || {}).sort().join(',') }; }));
  const sairPorFora = async (p) => { const o = await ctx.newPage(); await o.goto(`http://localhost:${PORT}/manifest.webmanifest`); await o.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); localStorage.removeItem(k); const c = new BroadcastChannel(k); c.postMessage({ event: 'SIGNED_OUT', session: null }); c.close(); }); await o.close(); await p.waitForSelector('#lg-e'); await sleep(700); };
  try { const r = await fn({ st, valores, abrir, entrar, lancar, retrato, sairPorFora }); console.log(`ok  ${nome}\n    ${JSON.stringify(r)}`); }
  catch (e) { FALHAS.push(nome); console.log(`FALHOU  ${nome}\n    ${String(e.message || e).slice(0, 600)}`); }
  await browser.close();
}
(async () => {
  await cenario('L1 saída por fora com o 97 por enviar: o que fica no aparelho (pergunta 1 da auditoria de fecho)', async (k) => {
    const A = await k.abrir(); await k.entrar(A, 'u-b'); await k.lancar(A, 10); const antes = await k.retrato(A);
    k.st.semRede = true; await k.lancar(A, 97); const comPendencia = await k.retrato(A);
    await k.sairPorFora(A); const depois = await k.retrato(A);
    return { dentro_sincronizado: antes, dentro_com_pendencia: comPendencia, fora_da_conta: depois, copias_do_97_fora_da_conta: depois.filter((x) => x.tem97).length, caracteres_fora_da_conta: depois.reduce((a, x) => a + x.caracteres, 0) };
  });
  await cenario('L2 mesma aba, sem recarregar: a conta B sai por fora com o 97 por enviar e a conta A entra', async (k) => {
    const A = await k.abrir(); await k.entrar(A, 'u-b'); await k.lancar(A, 10); k.st.semRede = true; await k.lancar(A, 97);
    await k.sairPorFora(A); k.st.semRede = false; await k.entrar(A, 'u-a');
    const logo = await k.retrato(A); await k.lancar(A, 33); await sleep(2500); const depois = await k.retrato(A);
    const r = { contaA: k.valores('u-a'), contaB: k.valores('u-b'), chaves_de_B_logo_ao_entrar: logo.filter((x) => x.conta === 'u-b').map((x) => x.chave), chaves_de_B_depois_do_primeiro_lancamento: depois.filter((x) => x.conta === 'u-b').map((x) => x.chave), com97_depois: depois.filter((x) => x.tem97).length };
    assert.deepEqual(r.contaA, [33], `L2: a conta A só tem o que ela lançou (obtido ${JSON.stringify(r)})`);
    assert.equal(r.chaves_de_B_depois_do_primeiro_lancamento.length + r.com97_depois, 0, `L2: nada da conta B sobra no aparelho depois que a A usa o app (obtido ${JSON.stringify(r)})`);
    assert.equal(r.chaves_de_B_logo_ao_entrar.length, 0, `L2: nada da conta B sobra no aparelho assim que a A entra (obtido ${JSON.stringify(r)})`);
    return r;
  });
  await cenario('L3 aparelho sem espaço para a fila da aba: B lança o 97 sem rede e é fechada; A volta ao foco; a rede volta', async (k) => {
    const A = await k.abrir(); await k.entrar(A, 'u-b'); await k.lancar(A, 10);
    const B = await k.abrir(); await B.waitForSelector('#side .brand'); await sleep(900);
    k.st.semRede = true; await k.lancar(B, 97); const comB = await k.retrato(B); await B.close();
    await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500); k.st.semRede = false; await sleep(6000);
    return { chaves_com_B_aberta: comB.map((x) => `${x.chave} (${x.caracteres})`), naConta: k.valores('u-b'), perdeu_o_97: !k.valores('u-b').includes(97) };
  }, () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('real:pend:')) throw new DOMException('sem espaço (simulado)', 'QuotaExceededError'); return set.call(this, k, v); }; });
  console.log(FALHAS.length ? `FALHOU: ${FALHAS.length} cenário(s)` : 'PASSOU: R5-04a-sonda-leo');
  process.exit(FALHAS.length ? 1 : 0);
})();
