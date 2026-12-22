// L3, na tela: "Apagar o que veio do banco" com uma busca a caminho. A resposta chega depois e não pode trazer nada de volta, e ligar o banco
// de novo tem de voltar a buscar. Demonstração lenta (a resposta fictícia leva 1,5 s). Dados inventados. Sai com 1 se algo voltar.
// Uso: npm run build && npx vite preview web --port 4711 &   e depois:  node scripts/conferir-resposta-atrasada.cjs 4711
const { chromium } = require('playwright'); const PORT = process.argv[2] || '4711';
(async () => { const b = await chromium.launch(); let ruim = 0; const ok = (c, m, veio = '') => { if (!c) ruim++; console.log(`${c ? 'ok    ' : 'FALHOU'} ${m}${c ? '' : `\n         veio: ${veio}`}`); };
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => ok(false, 'sem erro na página', e.message));
  const T = async () => (await p.locator('#main').innerText()).replace(/\s+/g, ' '), vai = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(400); };
  await p.goto(`http://localhost:${PORT}/?demo&banco=ligado&lento#bancos`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.waitForTimeout(2500);
  await vai('bancos'); await p.locator('[data-a="ofbusca"]:visible').click(); await p.waitForTimeout(100); // a busca sai e demora 1,5 s
  await p.locator('[data-a="ofsabe"]:visible').click(); await p.waitForTimeout(300); await p.locator('#sheet [data-a="askdel"]').click(); await p.locator('#sheet [data-a="ofapaga"]').click();
  await p.waitForTimeout(3000); await vai('banco'); const t = await T(); ok(/O banco não está ligado/.test(t), 'depois de apagar, a resposta atrasada não religa nem grava nada', t.slice(0, 200));
  await vai('semana'); await p.locator('[data-a="conta"]').click(); await p.waitForTimeout(300); await p.locator('#conta [data-v="gastos"]').click(); await p.waitForTimeout(300); const g = await T(); ok(!/do banco/.test(g), 'nenhum lançamento do banco em "O que você gastou"', g.slice(0, 300));
  await vai('bancos'); await p.locator('#of-ini').press('Enter'); await p.waitForTimeout(4500); await vai('banco'); const d = await T(); ok(/Entrou sozinho [1-9]|(Falta|Esperam) você [1-9]/.test(d), 'ligado de novo, o app volta a buscar', d.slice(0, 200));
  await b.close(); console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0); })().catch((e) => { console.error(e); process.exit(2); });
