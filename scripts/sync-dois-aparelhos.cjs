// Uso: npm run build && npx vite preview web --port 4871 &  depois  node scripts/sync-dois-aparelhos.cjs 4871
// Dois "aparelhos" (dois contextos de navegador) contra um Supabase de mentira, em memória.
// Nenhuma requisição sai para a internet: tudo que não é localhost é respondido aqui ou abortado.
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4871;
const assert = require('assert');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u-ficticio', role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`;
const session = { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user: { id: 'u-ficticio', aud: 'authenticated', role: 'authenticated', email: 'pessoa@exemplo.test' } };
const table = new Map(); const log = { casFail: 0, writes: 0, blocked: new Set() };
let holdRead = null;
async function handler(route, dev) {
  const req = route.request(), url = new URL(req.url());
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
  if (log.blocked.has(dev)) return route.abort('internetdisconnected');
  const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (url.pathname.startsWith('/auth/v1/token')) return json(200, session);
  if (url.pathname.startsWith('/auth/v1/')) return json(200, session.user);
  if (url.pathname === '/rest/v1/todos' || url.pathname === '/rest/v1/manga_docs') return json(200, []);
  if (url.pathname !== '/rest/v1/real_docs') return route.abort();
  const q = url.searchParams, eq = (k) => (q.get(k) || '').startsWith('eq.') ? q.get(k).slice(3) : null;
  const id = eq('id'), seen = eq('updated_at');
  if (req.method() === 'GET') {
    if (id && holdRead && holdRead.dev === dev) { const h = holdRead; holdRead = null; const snapshot = table.has(id) ? [{ ...table.get(id) }] : []; await h.wait(); return json(200, snapshot); }
    return json(200, id ? (table.has(id) ? [table.get(id)] : []) : [...table.values()]);
  }
  const body = req.postDataJSON();
  if (req.method() === 'POST') {
    const upsert = (req.headers().prefer || '').includes('merge-duplicates');
    if (table.has(body.id) && !upsert) return json(409, { code: '23505', message: 'duplicate key' });
    table.set(body.id, { id: body.id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); log.writes++; return json(201, []);
  }
  if (req.method() === 'PATCH') {
    const row = table.get(id);
    if (!row || row.updated_at !== seen) { log.casFail++; return json(200, []); }
    table.set(id, { id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); log.writes++; return json(200, [{ id }]);
  }
  return route.abort();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const open = async (dev) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 800 } });
    await ctx.route('**/*', (r) => handler(r, dev));
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(`http://localhost:${PORT}/`); await page.fill('#lg-e', 'pessoa@exemplo.test'); await page.fill('#lg-p', 'senha-ficticia'); await page.click('form[data-f=login] button[type=submit]');
    await page.waitForSelector('#main h1'); await sleep(600); // C4: no primeiro uso a barra não aparece; a tela pergunta só a renda
    return { page, errs, dev };
  };
  const add = async (d, v) => { await d.page.click('#nav [data-a=add]'); /* C3: Lançar mora na barra */ await d.page.fill('#e-v', String(v)); await d.page.click('form[data-f=entry] button[type=submit]'); await sleep(700); /* a guarda de toque duplo ignora meio segundo depois de a folha fechar */ };
  const del = async (d, v) => { await d.page.evaluate(() => { location.hash = 'gastos'; }); await d.page.waitForSelector('#c-ent'); /* C3: os lançamentos ficam em "O que você gastou" */ await sleep(100); await d.page.evaluate((v) => { const b = [...document.querySelectorAll('[data-a=editentry]')].find((x) => x.textContent.includes(`${v},00`)); b.click(); }, v); await d.page.click('[data-a=askdel]'); await d.page.click('[data-a=delentry]'); };
  const wake = (d) => d.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const local = (d) => d.page.evaluate(() => { const o = JSON.parse(localStorage.getItem('real:v1')); return Object.values(o.months).flatMap((m) => m.entries.map((e) => e.v)).sort((a, b) => a - b); });
  const server = () => [...table.entries()].filter(([k]) => k.startsWith('m-')).flatMap(([, r]) => r.data.entries.map((e) => e.v)).sort((a, b) => a - b);

  const A = await open('A');
  await A.page.click('[data-a=tutsai]'); await A.page.fill('#pr-v', '3100'); await A.page.click('form[data-f=first] button[type=submit]'); await A.page.evaluate(() => ['pcontas', 'pfim'].forEach((a) => document.querySelector(`[data-a=${a}]`)?.click())); await A.page.waitForSelector('#resposta'); // C4: primeiro uso novo
  await add(A, 10); await add(A, 20); await sleep(1200);
  assert.deepEqual(server(), [10, 20], 'A gravou');
  const B = await open('B');
  assert.deepEqual(await local(B), [10, 20], 'B leu a conta');
  // 1) Ao mesmo tempo: A acrescenta 11 e apaga 20; B acrescenta 12.
  await add(A, 11); await add(B, 12); await del(A, 20); await sleep(1800);
  await wake(A); await wake(B); await sleep(1200);
  assert.deepEqual(server(), [10, 11, 12], 'conta tem os dois novos e não o apagado');
  assert.deepEqual(await local(A), [10, 11, 12]); assert.deepEqual(await local(B), [10, 11, 12]);
  // 2) Gravação no meio: A lê a conta, B grava antes de A gravar. A precisa perceber (updated_at) e repetir.
  let release; holdRead = { dev: 'A', wait: () => new Promise((r) => { release = r; }) };
  const cas0 = log.casFail;
  await add(A, 13); await sleep(900); // A está parado na leitura
  await add(B, 14); await sleep(1200); // B grava
  release(); await sleep(1500);
  assert.ok(log.casFail > cas0, 'a gravação de A foi recusada uma vez por updated_at');
  assert.deepEqual(server(), [10, 11, 12, 13, 14], 'nenhum dos dois se perdeu');
  // 3) Sem rede: B lança, recarrega o app ainda sem rede com a conta (cópia no aparelho), a rede volta.
  log.blocked.add('B'); await add(B, 15); await sleep(900);
  await del(A, 10); await sleep(1200);
  await B.page.reload(); await B.page.waitForSelector('#nav button'); await sleep(500);
  const semRede = await local(B); assert.deepEqual(semRede.filter((v) => v !== 13), [10, 11, 12, 14, 15], `B manteve o que lançou sem rede: ${semRede}`); // o 13, de A, pode já ter chegado sozinho (aovivo.js)
  log.blocked.delete('B'); await B.page.reload(); await B.page.waitForSelector('#nav button'); await sleep(2500);
  assert.deepEqual(server(), [11, 12, 13, 14, 15], 'lançamento feito sem rede subiu; o 10, apagado em A, não voltou');
  await wake(A); await sleep(1200);
  assert.deepEqual(await local(A), [11, 12, 13, 14, 15]); assert.deepEqual(await local(B), [11, 12, 13, 14, 15]);
  assert.deepEqual([A.errs, B.errs], [[], []], 'sem erro de página');
  console.log('ok: dois aparelhos', JSON.stringify({ gravações: log.writes, recusasPorUpdatedAt: log.casFail, documentos: [...table.keys()] }));
  await browser.close();
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
