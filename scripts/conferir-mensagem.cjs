// C3-T3: onde fica a mensagem rápida depois de "Levar" (demonstração, 390, 820 e 1280 px, claro e escuro), com a conta da semana fechada e aberta.
// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/conferir-mensagem.cjs 4517 [pasta das capturas]
// FALHA se ela cobrir o cabeçalho, o número grande, a barra de baixo ou, no fim da rolagem, qualquer valor ou botão. O que ela cobre no meio da
// rolagem é listado: dá para rolar. Também confere que, com folha aberta, ela não cobre o botão da folha.
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4517, PASTA = process.argv[3] || '';
(async () => {
  const b = await chromium.launch(); let ruim = 0;
  for (const [w, h] of [[390, 844], [820, 1180], [1280, 800]]) for (const th of ['light', 'dark']) for (const aberta of [false, true]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', colorScheme: th, reducedMotion: 'reduce' })).newPage(); await p.clock.install({ time: new Date('2026-12-22T12:00:00') });
    await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#resposta'); if (aberta) await p.click('[data-a="conta"]'); await p.waitForTimeout(600); await p.click('[data-a="levawk"]'); await p.waitForSelector('#toast:not([hidden])');
    const mede = (fim) => p.evaluate((f) => { scrollTo(0, f ? document.documentElement.scrollHeight : 0); const t = document.querySelector('#toast').getBoundingClientRect(), n = document.querySelector('#nav').getBoundingClientRect(), cr = (r) => r.width && r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
      return { de: Math.round(t.top), ate: Math.round(t.bottom), esq: Math.round(t.left), dir: Math.round(t.right), barra: n.height ? Math.round(n.top) : null, cobre: [...document.querySelectorAll('#main a, #main button, #main .num, #main .big, #main b, #main h1, #nav button, #side button')].filter((x) => cr(x.getBoundingClientRect())).map((x) => `${x.closest('.top') ? 'TOPO ' : ''}${x.matches('.big') ? 'GRANDE ' : ''}${x.closest('#nav, #side') ? 'BARRA ' : ''}${x.textContent.trim().slice(0, 28)}`) }; }, fim);
    const topo = await mede(false); if (PASTA && topo) await p.screenshot({ path: `${PASTA}/mensagem-${w}-${th}-${aberta ? 'aberta' : 'fechada'}.png` }); const fim = await mede(true), mau = topo.cobre.some((x) => /^(TOPO|GRANDE|BARRA)/.test(x)) || fim.cobre.length > 0; if (mau) ruim++;
    console.log(`${mau ? 'FALHOU' : 'ok    '} ${w} ${th} conta ${aberta ? 'aberta ' : 'fechada'}: y ${topo.de} a ${topo.ate}, x ${topo.esq} a ${topo.dir}, barra em ${topo.barra} · topo cobre [${topo.cobre.join(' | ')}] · fim cobre [${fim.cobre.join(' | ')}]`);
    if (aberta) { await p.evaluate(() => scrollTo(0, 0)); await p.locator('[data-a="add"]:visible').first().click(); const s = await p.evaluate(() => { const t = document.querySelector('#toast'); if (t.hidden) return 'mensagem já saiu'; const a = t.getBoundingClientRect(); return [...document.querySelectorAll('#sheet .m-foot .btn')].some((x) => { const r = x.getBoundingClientRect(); return r.top < a.bottom && r.bottom > a.top; }) ? 'COBRE' : 'livre'; }); if (s === 'COBRE') ruim++; console.log(`       com folha aberta, botão da folha: ${s}`); }
    await p.context().close();
  }
  await b.close(); console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
