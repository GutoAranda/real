// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/abre-sem-rede.cjs 4517
// Abre o app UMA vez (modo demonstração, dados fictícios), corta a rede e recarrega: a Semana precisa aparecer.
const { chromium } = require('playwright');
const assert = require('assert');
const PORT = process.argv[2] || 4517;
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${PORT}/?demo`); await page.waitForSelector('#nav button');
  // Uma visita: espera só o guardião de arquivos terminar de instalar e assumir a página.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
  const guardados = await page.evaluate(async () => (await (await caches.open('real-v3')).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search).sort());
  for (const precisa of [/^\/$/, /\/assets\/index-.*\.js$/, /\/assets\/index-.*\.css$/, /figtree-latin-wght.*\.woff2$/, /jost-latin-wght.*\.woff2$/, /icon-192\.png$/, /icon\.svg$/, /manifest\.webmanifest$/]) assert.ok(guardados.some((g) => precisa.test(g)), `guardado na instalação: ${precisa} (tem: ${guardados.join(', ')})`);
  await ctx.setOffline(true);
  const falhas = []; page.on('requestfailed', (r) => falhas.push(r.url()));
  await page.reload(); await page.waitForSelector('#nav button', { timeout: 8000 });
  assert.match(await page.textContent('#main'), /Livre nesta semana/, 'a Semana aparece sem rede');
  assert.equal(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('500 20px "Jost Variable"') && document.fonts.check('16px "Figtree Variable"'); }), true, 'as fontes vieram do que foi guardado');
  await page.click('#nav [data-v=fixas]'); assert.match(await page.textContent('#main h1'), /de \d{4}/, 'navegar sem rede funciona');
  assert.deepEqual(falhas.filter((u) => u.startsWith(`http://localhost:${PORT}`)), [], 'nenhum arquivo do site faltou sem rede');
  assert.deepEqual(errs, [], 'sem erro de página');
  console.log('ok: abre sem rede depois de uma visita', JSON.stringify({ guardados: guardados.length, arquivos: guardados }));
  await browser.close();
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
