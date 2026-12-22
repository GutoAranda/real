// F6-L3 (item 4), no navegador: um aparelho apaga o que veio do banco; o outro, sem saber, busca depois. Nada pode voltar. Depois, o Desfazer do apagar.
// Uso: npm run build && npx vite preview web --port 4871 &   e depois:  node scripts/apagar-dois-aparelhos.cjs 4871
// Dois contextos de navegador, um Supabase de mentira na memória e o banco fictício de web/src/of-tela.js (respostaDemo). Nada sai para a internet:
// o que não é localhost é respondido aqui ou abortado. Sai com 1 se algo não bater.
const { chromium } = require('playwright'); const assert = require('assert'), path = require('path'), { pathToFileURL } = require('url');
const PORT = process.argv[2] || 4871, b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u-ficticio', role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`;
const user = { id: 'u-ficticio', aud: 'authenticated', role: 'authenticated', email: 'pessoa@exemplo.test' }, session = { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user };
const table = new Map(), semConta = new Set(), buscas = { A: 0, B: 0 }, CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
(async () => {
  const { respostaDemo } = await import(pathToFileURL(path.join(__dirname, '../web/src/of-tela.js')));
  const n = new Date(), hoje = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`, ini = new Date(n.getTime() - 20 * 864e5).toISOString().slice(0, 10);
  const por = (id, data) => table.set(id, { id, data, updated_at: '2026-01-01T00:00:00+00:00' });
  por('cfg', { income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], ws: 1, market: 0, rules: { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte' }, closes: {} }); por('fixed', { items: [] }); por('goals', { items: [] }); por('plan', { items: [] });
  por('of', { ini, cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }); por(`m-${hoje.slice(0, 7)}`, { entries: [{ id: 'meu', d: hoje, v: 20, g: 'casa', n: 'À mão', t: 'out' }] });
  const atende = (dev) => async (route) => {
    const req = route.request(), url = new URL(req.url()), json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });
    if (url.hostname === 'localhost') return route.continue();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });
    if (url.pathname.startsWith('/auth/v1/token')) return json(200, session); if (url.pathname.startsWith('/auth/v1/')) return json(200, user);
    if (url.pathname === '/functions/v1/pluggy/lancamentos') { buscas[dev]++; return json(200, respostaDemo(hoje, req.postDataJSON(), { ws: 1 })); }
    if (url.pathname === '/rest/v1/todos' || url.pathname === '/rest/v1/manga_docs') return json(200, []);
    if (url.pathname !== '/rest/v1/real_docs' || semConta.has(dev)) return route.abort('internetdisconnected');
    const eq = (k) => (url.searchParams.get(k) || '').replace(/^eq\./, ''), id = eq('id'), corpo = req.method() === 'GET' ? null : req.postDataJSON();
    if (!corpo) return json(200, id ? [table.get(id)].filter(Boolean) : [...table.values()]);
    const linha = (x) => ({ id: x, data: corpo.data, updated_at: corpo.updated_at.replace('Z', '+00:00') });
    if (req.method() === 'POST') { if (table.has(corpo.id) && !(req.headers().prefer || '').includes('merge-duplicates')) return json(409, { code: '23505', message: 'duplicate key' }); table.set(corpo.id, linha(corpo.id)); return json(201, []); }
    if (table.get(id)?.updated_at !== eq('updated_at')) return json(200, []); table.set(id, linha(id)); return json(200, [{ id }]);
  };
  const browser = await chromium.launch(), T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
  const abre = async (dev) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 800 } }); await ctx.route('**/*', atende(dev)); const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto(`http://localhost:${PORT}/`); await p.fill('#lg-e', 'pessoa@exemplo.test'); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); await p.waitForSelector('#main h1', { state: 'attached' }); await sleep(2500); return { p, errs };
  };
  const vai = async (d, tela) => { await d.p.evaluate((x) => { location.hash = x; }, tela); await sleep(300); }, acorda = async (...ds) => { for (const d of ds) { await d.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1600); } };
  const conta = (docs) => ({ banco: docs.filter(([k]) => k.startsWith('m-')).flatMap(([, x]) => x.entries).filter((e) => e.of).length, meus: docs.filter(([k]) => k.startsWith('m-')).flatMap(([, x]) => x.entries).filter((e) => !e.of).map((e) => e.id), fila: (docs.find(([k]) => k === 'of')?.[1].fila || []).length });
  const naConta = () => conta([...table].map(([k, r]) => [k, r.data])), noAparelho = async (d) => { const o = await d.p.evaluate(() => JSON.parse(localStorage.getItem('real:v1'))); return conta([['of', o.of], ...Object.entries(o.months).map(([k, x]) => [`m-${k.replace(/^m-/, '')}`, x])]); };
  const sobra = async (d) => { await vai(d, 'semana'); return T(await d.p.textContent('#main')).match(/(Sobram|Passou) ?R\$ ?[\d.,]+/)?.[0]; };
  const limpo = { banco: 0, meus: ['meu'], fila: 0 }, apaga = async (d) => { await vai(d, 'bancos'); await d.p.click('[data-a=ofsabe]'); await d.p.click('#sheet [data-a=askdel]'); await d.p.click('#sheet [data-a=ofapaga]'); await sleep(300); };

  const A = await abre('A'); await sleep(1500); const antes = naConta(); assert.ok(antes.banco > 0 && antes.fila > 0, `A buscou: ${JSON.stringify(antes)}`);
  const B = await abre('B'); assert.deepEqual(await noAparelho(B), antes, 'B leu a conta'); const comBanco = await sobra(B);
  // Desfazer o apagar: tudo volta, nos dois.
  await apaga(A); await A.p.click('#toast button, .toast button'); await sleep(1800); await acorda(B, A); assert.deepEqual([naConta(), await noAparelho(A), await noAparelho(B)], [antes, antes, antes], 'Desfazer traz tudo de volta nos dois'); console.log('ok: apagar e Desfazer:', JSON.stringify(antes));
  // B fica sem a conta (mas alcança o banco), A apaga, B busca depois; a conta volta para B.
  semConta.add('B'); await apaga(A); await sleep(1800); assert.deepEqual(naConta(), limpo, 'A apagou'); const semBanco = await sobra(A);
  const b0 = buscas.B; await vai(B, 'bancos'); await B.p.click('[data-a=ofbusca]'); await sleep(1500); assert.ok(buscas.B > b0, 'B buscou depois'); const emB = await noAparelho(B); assert.ok(emB.banco > 0, 'B ainda tem o banco');
  semConta.delete('B'); await acorda(B, A, B, A); const fim = [naConta(), await noAparelho(A), await noAparelho(B)], s = [await sobra(A), await sobra(B)];
  console.log(`B, antes de ler a conta: ${JSON.stringify(emB)}; depois: conta, A e B ${JSON.stringify(fim)}; semana com o banco "${comBanco}", sem "${semBanco}", no fim A "${s[0]}" e B "${s[1]}"`);
  assert.deepEqual(fim, [limpo, limpo, limpo], 'nada volta'); assert.deepEqual(s, [semBanco, semBanco], 'a semana é a mesma nos dois'); assert.deepEqual([A.errs, B.errs], [[], []], 'sem erro de página');
  console.log('PASSOU'); await browser.close();
})().catch((e) => { console.error('FALHOU', e.message); process.exit(1); });
