// LEO-7b com os dois apps no navegador: lançar, apagar, Desfazer sem rede, e o Aranda muda o custo. O gasto e o plano não podem pesar juntos.
// Roteiro do Léo (22/12/2026), trazido da pasta temporária pelo Kaká, que só acrescentou a saída 1 quando o número não bate. Dados fictícios; nada sai para a internet.
// Uso: montar Real e Aranda com o projeto fictício (ver scripts/conferir-custo-dois-lados.cjs) e:
//   [MODO=controle] node entregas/calmo/projetos/G-fecho-religado.cjs <pasta do Real> <pasta do Aranda>      Certo: 563,37 - 23,70 = 539,67 (antes da correção: 509,67)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const assert = require('assert');
const [REAL, ARANDA] = process.argv.slice(2), AR = process.env.ARANDA_DIR || path.join(__dirname, '../../../../gutoaranda/treinos-custo');
const { servidor, dadosFicticios, entrarComo } = require(path.join(AR, 'scripts/servidor-de-mentira.cjs'));
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const serve = (d) => new Promise((ok) => { const s = http.createServer((q, r) => { let a = path.join(d, new URL(q.url, 'http://x').pathname); if (!a.startsWith(d) || !fs.existsSync(a) || fs.statSync(a).isDirectory()) a = path.join(d, 'index.html'); r.writeHead(200, { 'content-type': TIPO[path.extname(a)] || 'application/octet-stream' }); fs.createReadStream(a).pipe(r); }).listen(0, '127.0.0.1', () => ok(s)); });
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
(async () => {
  const [sr, sa] = await Promise.all([serve(path.resolve(REAL)), serve(path.resolve(ARANDA))]), b = await chromium.launch(), conta = dadosFicticios('u-a'), contas = { 'u-a': conta }, estado = {}, base = servidor(contas, estado), erros = [];
  conta.manga_docs = []; conta.real_docs.push({ id: 'cfg', user_id: 'u-a', updated_at: '2026-01-01T00:00:00+00:00', data: { income: [{ id: 'i', name: 'Salário', v: 9300, day: 5 }], ws: 1, market: 0, rules: {}, closes: {} } });
  let pa = null, perde = false, perdidas = 0, envios = 0; // perde: a conta grava, mas a resposta ao Aranda não chega
  let semReal = false; let hora = 0; // o Real grava com upsert (POST com on_conflict), que o servidor do Aranda não conhece; datas de gravação novas a cada vez
  const rota = async (r) => { const q = r.request(), u = new URL(q.url()); if (semReal && q.frame().page() !== pa && u.hostname.endsWith('supabase.co')) return r.abort('internetdisconnected'); if (u.pathname.endsWith('/real_docs') && q.method() === 'POST' && u.searchParams.has('on_conflict')) { const l = [q.postDataJSON()].flat(); for (const x of l) { const d = conta.real_docs.find((y) => y.id === x.id), n = { ...x, user_id: 'u-a', updated_at: x.updated_at || new Date(Date.now() + (hora += 1)).toISOString() }; if (d) Object.assign(d, n); else conta.real_docs.push(n); } return r.fulfill({ status: 201, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(l) }); }
    if (u.hostname.endsWith('supabase.co') && q.method() === 'GET' && !u.pathname.endsWith('/real_docs') && /vnd\.pgrst\.object/.test(q.headers().accept || '')) { const t = conta[u.pathname.split('/').pop()] || []; if (!t.length) return r.fulfill({ status: 406, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'PGRST116', details: 'The result contains 0 rows', message: 'x' }) }); }
    if (u.pathname.endsWith('/real_docs') && q.frame().page() === pa) { if (q.method() === 'GET') envios += 1; if (perde && ['PATCH', 'POST'].includes(q.method())) { perdidas += 1; return base({ request: () => q, fulfill: () => r.abort('internetdisconnected'), abort: (x) => r.abort(x), continue: () => r.continue() }); } }
    return base(r); };
  const abre = async (srv, hash, w = 390) => { const c = await b.newContext({ viewport: { width: w, height: 844 }, serviceWorkers: 'block', locale: 'pt-BR' }); await c.route('**/*', rota); await entrarComo(c, 'u-a'); const p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message)); await p.goto(`http://localhost:${srv.address().port}/${hash}`); return p; };
  const itens = () => conta.real_docs.find((d) => d.id === 'plan').data.items.filter((x) => String(x.ref) === '103'), ate = async (f, m) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(m); };
  const digita = async (p, v) => { await p.click('button[aria-label="Detalhes de Regar as plantas"]'); const c = p.locator('.modal input.cost-input'); await c.fill(v); await c.blur(); await p.waitForTimeout(200); await p.click('.modal button[aria-label="Fechar"]'); };
  const noReal = async (p) => { await p.waitForSelector('#main h1', { state: 'attached' }); await p.waitForTimeout(1800); return T(await p.locator('#main').innerText()); };
  const passo = (m) => console.log('ok ', m);
  try {
    const a = pa = await abre(sa, '#/pendencias'); await a.waitForSelector('.todo-row'); const r = await abre(sr, '#semana'); await noReal(r);
    const sobra = async () => { await r.goto(r.url().replace(/#.*/, '#semana')); await r.reload(); await noReal(r); await r.locator('[data-a="conta"]').first().click(); await r.waitForTimeout(400); return Number(T(await r.locator('#main').innerText()).match(/(?:Sobram|Passou) R\$ ([\d.]+,\d\d)/)[1].replace(/\./g, '').replace(',', '.')); };
    const s0 = await sobra(); await digita(a, '23,70'); await ate(() => itens().length === 1, 'x'); const s1 = await sobra(); console.log('antes', s0, 'com custo 23,70', s1);
    const MODO = process.env.MODO;
    const linha = () => r.locator('#main li').filter({ hasText: 'Regar as plantas' }).first();
    await r.goto(r.url().replace(/#.*/, '#planos')); await noReal(r);
    if (MODO === 'controle') semReal = true;
    await r.locator('[data-a="pdone"][data-id="ar-103"]').first().click(); await r.waitForTimeout(500);
    if (await r.locator('#sheet [name=g], #sheet [data-a=eg], #sheet .chip').count()) await r.locator('#sheet .chip').first().click().catch(() => {});
    await r.locator('#sheet [type="submit"]').click(); await r.waitForTimeout(1500); console.log('lancado', JSON.stringify(itens()), T(await r.locator('#sheet').innerText().catch(() => '')).slice(0, 200));
    if (MODO !== 'controle') {
      const id = itens()[0].entry; await r.goto(r.url().replace(/#.*/, '#semana')); await r.waitForTimeout(500);
      await r.evaluate((x) => { const b = document.createElement('button'); b.dataset.a = 'editentry'; b.dataset.id = x; b.id = 'abre-teste'; b.textContent = 'x'; document.querySelector('#main').append(b); }, id); await r.click('#abre-teste'); await r.waitForTimeout(400);
      await r.locator('#sheet [data-a="askdel"]').click(); await r.locator('#sheet [data-a="delentry"]').click(); await r.waitForTimeout(1500); console.log('apagado e enviado', JSON.stringify(itens()));
      semReal = true; await r.locator('[data-a="toastact"]').click(); await r.waitForTimeout(900);
    }
    console.log('neste aparelho', await r.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('real:v1')).plan.items.filter((x) => String(x.ref) === '103'))));
    await digita(a, '30'); await ate(() => itens()[0]?.v === 30, 'Aranda 30 nao chegou'); console.log('Aranda gravou', JSON.stringify(itens()));
    semReal = false; const s2 = await sobra(); await r.waitForTimeout(1500); console.log('FIM', JSON.stringify(itens()), 'semana', s2, 'certo', (s0 - 23.7).toFixed(2)); const ok = s2 === Math.round((s0 - 23.7) * 100) / 100 && !erros.length; console.log(ok ? 'PASSOU' : 'FALHOU', erros); if (!ok) process.exitCode = 1;
  } catch (e) { console.error('FALHOU:', e.message); process.exitCode = 1; } finally { await b.close(); sr.close(); sa.close(); }
})();
