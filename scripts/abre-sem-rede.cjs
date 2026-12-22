// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/abre-sem-rede.cjs 4517
// Em subpasta, como no endereço dividido com o Aranda e o Manga:
//   npx vite preview web --base /real/ --port 4518 &  depois  node scripts/abre-sem-rede.cjs 4518 /real/
// Prova também que ativar o guardião do Real não apaga cache de vizinho ('aranda-x', 'manga-x'), só os 'real-' antigos.
// Abre o app UMA vez (modo demonstração, dados fictícios), corta a rede e recarrega: a Semana precisa aparecer.
// Rodada 4: navegar até manifest.webmanifest ou icon.svg não troca a página guardada.
const { chromium } = require('playwright');
const assert = require('assert');
const PORT = process.argv[2] || 4517, BASE = process.argv[3] || '/', SITE = `http://localhost:${PORT}${BASE}`;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  // Antes da primeira visita: caches dos vizinhos e uma versão antiga do Real já estão no mesmo endereço.
  await page.goto(`${SITE}manifest.webmanifest`);
  await page.evaluate(async () => { for (const k of ['aranda-x', 'manga-x', 'real-v0']) await (await caches.open(k)).put(`/marca-${k}`, new Response(k)); });
  await page.goto(`${SITE}?demo`); await page.waitForSelector('#nav button');
  // Uma visita: espera só o guardião de arquivos terminar de instalar e assumir a página.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { scope: r.scope, script: r.active.scriptURL, caches: (await caches.keys()).sort() }; });
  assert.equal(sw.scope, SITE, 'o guardião vale só para a pasta do Real'); assert.equal(sw.script, `${SITE}sw.js`);
  assert.ok(sw.caches.includes('aranda-x') && sw.caches.includes('manga-x'), `os caches dos vizinhos sobreviveram à ativação (tem: ${sw.caches})`);
  assert.ok(!sw.caches.includes('real-v0'), 'a versão antiga do Real foi apagada');
  const meu = sw.caches.filter((k) => k.startsWith('real-')); assert.equal(meu.length, 1, `um cache do Real: ${meu}`);
  assert.equal(await page.evaluate(async () => (await (await caches.match('/marca-aranda-x'))?.text()) ?? null), 'aranda-x', 'o conteúdo do cache do vizinho está inteiro');
  const guardados = await page.evaluate(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search).sort(), meu[0]);
  assert.ok(guardados.every((g) => g.startsWith(BASE)), `tudo o que foi guardado está dentro da pasta: ${guardados.join(', ')}`);
  for (const precisa of [new RegExp(`^${BASE}$`), /\/assets\/index-.*\.js$/, /\/assets\/index-.*\.css$/, /figtree-latin-wght.*\.woff2$/, /jost-latin-wght.*\.woff2$/, /icon-192\.png$/, /icon\.svg$/, /manifest\.webmanifest$/]) assert.ok(guardados.some((g) => precisa.test(g)), `guardado na instalação: ${precisa} (tem: ${guardados.join(', ')})`);
  // Rodada 4 (P6): abrir o manifesto (ou outro arquivo da pasta) na barra de endereço também é "navegar". O guardião entrega
  // o arquivo, mas não pode guardá-lo no lugar da página: sem rede, o app abriria mostrando o JSON do manifesto.
  const paginaGuardada = () => page.evaluate(async (k) => { const r = await (await caches.open(k)).match('./'); return r ? { tipo: r.headers.get('content-type'), inicio: (await r.text()).slice(0, 15).toLowerCase() } : null; }, meu[0]);
  const antes = await paginaGuardada(); assert.ok(/^text\/html/.test(antes.tipo) && antes.inicio.startsWith('<!doctype html'), `a página guardada é HTML: ${JSON.stringify(antes)}`);
  await page.goto(`${SITE}manifest.webmanifest`); assert.match(await page.textContent('body'), /"name"/, 'o manifesto foi entregue'); await page.waitForTimeout(300);
  assert.deepEqual(await paginaGuardada(), antes, 'navegar até manifest.webmanifest não trocou a página guardada');
  await page.goto(`${SITE}icon.svg`); await page.waitForTimeout(300); assert.deepEqual(await paginaGuardada(), antes, 'navegar até icon.svg não trocou a página guardada');
  await page.goto(`${SITE}?demo`); await page.waitForSelector('#nav button');
  await ctx.setOffline(true);
  const falhas = []; page.on('requestfailed', (r) => falhas.push(r.url()));
  await page.reload(); await page.waitForSelector('#nav button', { timeout: 8000 });
  assert.match(await page.textContent('#main'), /Ver a conta da semana/, 'a Semana aparece sem rede');
  assert.equal(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('500 20px "Jost Variable"') && document.fonts.check('16px "Figtree Variable"'); }), true, 'as fontes vieram do que foi guardado');
  await page.click('#nav [data-v=fixas]'); assert.equal(await page.textContent('#main h1'), 'Contas do mês', 'navegar sem rede funciona'); // C4, aprovado: "Fixas" virou "Contas", e o mês fica acima do título
  assert.deepEqual(falhas.filter((u) => u.startsWith(`http://localhost:${PORT}`)), [], 'nenhum arquivo do site faltou sem rede');
  assert.deepEqual(errs, [], 'sem erro de página');
  const csp = []; page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  await page.reload(); await page.waitForSelector('#nav button'); assert.deepEqual(csp, [], 'a política de conteúdo não barrou nada');
  console.log('ok: abre sem rede depois de uma visita', JSON.stringify({ pasta: BASE, caches: sw.caches, guardados: guardados.length, arquivos: guardados }));
  await browser.close();
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
