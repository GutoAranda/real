// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/medir-achados-360.cjs 4517 [pasta para capturas]
// Achados do Theus na R5-06: mede o cabeçalho da Semana (no visual calmo: a data e a engrenagem), a linha de "Contas que vencem" e o anel de foco no cartão verde,
// em 360, 390, 820 e 1280 px, no claro e no escuro (demonstração, relógio em 21/12/2026). Sai com 1 se algo falhar.
const { chromium } = require('playwright');
const PORT = process.argv[2], OUT = process.argv[3];
(async () => {
  const b = await chromium.launch(); let falhas = 0; const say = (ok, m) => { if (!ok) falhas++; console.log(`${ok ? 'ok    ' : 'FALHA '} ${m}`); };
  for (const [w, h] of [[360, 780], [390, 844], [820, 1180], [1280, 900]]) for (const tema of ['light', 'dark']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, locale: 'pt-BR', serviceWorkers: 'block' })).newPage();
    await p.clock.install({ time: new Date('2026-12-21T12:00:00') });
    await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#resposta'); await p.waitForTimeout(400);
    const cab = () => p.evaluate(() => { const hd = document.querySelector('.top'), h1 = hd.querySelector('button'), a = hd.lastElementChild, r1 = h1.getBoundingClientRect(), ra = a.getBoundingClientRect(); return { umaLinha: !ra.width || (ra.top < r1.bottom && ra.bottom > r1.top && ra.left >= r1.right), h1: h1.textContent, h1Cortado: h1.scrollWidth > h1.clientWidth + 1, altura: Math.round(hd.getBoundingClientRect().height), vazaPagina: document.documentElement.scrollWidth > innerWidth }; });
    const topo = await cab(); if (OUT && (w === 360 || w === 390)) await p.screenshot({ path: `${OUT}/semana-${w}-${tema}.png` });
    await p.click('#pd-conta'); await p.waitForSelector('#c-due');
    const m = await p.evaluate(() => {
      const due = [...document.querySelectorAll('.li.due')].map((li) => { const d = [...li.querySelectorAll('.li-t small > span')].find((s) => !s.classList.contains('tag')), nm = li.querySelector('.nm'), bt = li.querySelector(':scope > .btn'), val = li.querySelector('.val');
        return { data: d.textContent, cortada: d.scrollWidth > d.clientWidth + 1, linhasNome: Math.round(nm.getBoundingClientRect().height / parseFloat(getComputedStyle(nm).lineHeight)), botaoAbaixo: bt ? bt.getBoundingClientRect().top >= val.getBoundingClientRect().bottom - 2 : null, botaoDireita: bt ? Math.round(li.getBoundingClientRect().right - bt.getBoundingClientRect().right) : null, vaza: li.scrollWidth > li.clientWidth + 1 }; });
      return { due };
    });
    Object.assign(m, topo); say(m.due.length > 0, `${w}px ${tema}: há conta que vence para medir`);
    say(m.umaLinha && !m.h1Cortado && !m.vazaPagina, `${w}px ${tema}: cabeçalho da Semana em uma linha (${m.altura}px), "${m.h1}" inteiro`);
    for (const d of m.due) say(!d.cortada && d.linhasNome <= 2 && !d.vaza && (w >= 390 || d.botaoAbaixo !== false), `${w}px ${tema}: vence "${d.data}" sem reticências, nome em ${d.linhasNome} linha(s)${d.botaoAbaixo == null ? '' : `, "+ Tarefa" ${d.botaoAbaixo ? 'na segunda linha, a ' + d.botaoDireita + 'px da direita' : 'na mesma linha'}`}`);
    // semana passada: aparece o botão "Esta semana" no cabeçalho
    await p.click('[data-a="volta"]'); await p.waitForSelector('#resposta'); await p.click('.top .when'); await p.locator('[data-a="verwk"]').nth(4).click(); await p.waitForSelector('[data-a="wk"][data-n="0"]');
    const m2 = await cab(); say(m2.umaLinha && !m2.h1Cortado && !m2.vazaPagina, `${w}px ${tema}: semana passada: "${m2.h1}" e as setas em uma linha`);
    if (OUT && w === 360) await p.screenshot({ path: `${OUT}/semana-passada-${w}-${tema}.png` });
    // anel de foco no cartão verde (primeiro uso)
    await p.goto(`http://localhost:${PORT}/?demo=vazio#semana`); await p.waitForSelector('.card.hero .btn'); await p.waitForTimeout(300);
    await p.keyboard.press('Tab'); for (let i = 0; i < 30 && !(await p.evaluate(() => !!document.activeElement.closest('.card.hero'))); i++) await p.keyboard.press('Tab');
    const f = await p.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e), card = getComputedStyle(e.closest('.card.hero')); return { el: e.textContent.trim(), anel: cs.outlineColor, larg: cs.outlineWidth, fundo: card.backgroundColor, visivel: e.matches(':focus-visible') }; });
    const lum = (c) => { const [r, g, bb] = c.match(/[\d.]+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bb; };
    const cr = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((p1, p2) => p2 - p1); return (x + 0.05) / (y + 0.05); };
    const k = cr(f.anel, f.fundo);
    say(f.visivel && k >= 3, `${w}px ${tema}: anel de foco em "${f.el}" ${f.anel} sobre ${f.fundo} = ${k.toFixed(2)}:1 (mínimo 3:1)`);
    if (OUT && w === 390) await p.screenshot({ path: `${OUT}/foco-cartao-verde-${w}-${tema}.png` });
    await p.context().close();
  }
  await b.close(); console.log(falhas ? `FALHOU: ${falhas}` : 'PASSOU'); process.exit(falhas ? 1 : 0);
})();
