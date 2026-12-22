// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/medir-achados-360.cjs 4517 [pasta para capturas]
// Item 18 (F5): em Lançar, com "Parcelar" preenchido só pelo teclado, valor e data ficam à vista em cada campo, em 360x740, 390x844, 820x1180 e 1280x800,
// sem teclado na tela e com ele aberto (291 e 335 px, imitado: no aparelho é o navegador que avisa).
// Achados do Theus na R5-06: mede o cabeçalho da Semana (no visual calmo: a data e a engrenagem), a linha de "Contas que vencem" e o anel de foco no primeiro uso,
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
    const linhas = () => p.evaluate(() => {
      // C7-04: a linha é a mesma de Contas: nome e valor numa linha, o vencimento embaixo. Não há mais "+ Tarefa" aqui (foi para Contas, na C5).
      const due = [...document.querySelectorAll('#c-due .rows > li')].map((li) => { const nm = li.querySelector('.nm'), d = li.querySelector('.nm .s'), val = li.querySelector('.num'), linhas = (e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size; };
        const rn = nm.getBoundingClientRect(), rv = val.getBoundingClientRect(), corta = (e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible';
        return { data: d.innerText.replace(/\s+/g, ' ').trim(), valor: val.innerText.replace(/\u00a0/g, ' '), cortada: corta(d) || corta(nm) || corta(val), linhasNome: linhas(nm.querySelector('.n')), linhasValor: linhas(val), sobre: rn.right > rv.left + 1 && rn.bottom > rv.top && rv.bottom > rn.top, vaza: li.scrollWidth > li.clientWidth + 1 || rv.right > innerWidth }; });
      return due;
    });
    const m = { due: await linhas() };
    Object.assign(m, topo); say(m.due.length > 0, `${w}px ${tema}: há conta que vence para medir`);
    say(m.umaLinha && !m.h1Cortado && !m.vazaPagina, `${w}px ${tema}: cabeçalho da Semana em uma linha (${m.altura}px), "${m.h1}" inteiro`);
    for (const d of m.due) say(/\d/.test(d.data) && /R\$ [\d.]+/.test(d.valor) && !d.cortada && d.linhasNome <= 2 && d.linhasValor === 1 && !d.sobre && !d.vaza, `${w}px ${tema}: vence "${d.data}" sem reticências, nome em ${d.linhasNome} linha(s), ${d.valor} numa linha, sem um por cima do outro`);
    // o pior caso da linha: nome de 39 letras, valor de cinco dígitos e vencida (dados fictícios); o nome quebra inteiro, em até 3 linhas a 360 px
    await p.evaluate(() => window.__realDemo.cru({ cfg: { income: [{ id: 'i', name: 'Salário', v: 90000, day: 0 }], ws: 1, rules: {}, closes: {} }, fixed: { items: [{ id: 'f', kind: 'conta', name: 'Mensalidade do curso de idiomas fictício', v: 12345.67, day: 21, first: '', paid: {} }] }, goals: { items: [] }, plan: { items: [] }, of: null, 'm-2026-12': { entries: [] } })); await p.waitForTimeout(100);
    const longo = await linhas(); say(longo.length === 1, `${w}px ${tema}: conta de nome comprido na lista`);
    for (const d of longo) say(!d.cortada && d.linhasNome <= 3 && d.linhasValor === 1 && !d.sobre && !d.vaza, `${w}px ${tema}: nome comprido em ${d.linhasNome} linha(s), ${d.valor} numa linha, nada cortado nem por cima`);
    await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.reload(); await p.waitForSelector('#resposta'); await p.click('#pd-conta'); await p.waitForSelector('#c-due');
    // semana passada: aparece o botão "Esta semana" no cabeçalho
    await p.click('[data-a="volta"]'); await p.waitForSelector('#resposta'); await p.click('.top .when'); await p.locator('[data-a="verwk"]').nth(4).click(); await p.waitForSelector('[data-a="wk"][data-n="0"]');
    const m2 = await cab(); say(m2.umaLinha && !m2.h1Cortado && !m2.vazaPagina, `${w}px ${tema}: semana passada: "${m2.h1}" e as setas em uma linha`);
    if (OUT && w === 360) await p.screenshot({ path: `${OUT}/semana-passada-${w}-${tema}.png` });
    // anel de foco no primeiro uso: a resposta, "Continuar" e "Ajustes", chegando em cada um com Tab. Mede o anel contra o fundo em que ele é desenhado (2 px para fora).
    await p.goto(`http://localhost:${PORT}/?demo=vazio#semana`); await p.reload(); await p.waitForSelector('form.first'); await p.waitForTimeout(300);
    const lum = (c) => { const [r, g, bb] = c.match(/[\d.]+/g).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bb; };
    const cr = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((p1, p2) => p2 - p1); return (x + 0.05) / (y + 0.05); };
    await p.evaluate(() => document.activeElement.blur()); const vistos = new Set();
    for (let i = 0; i < 30 && vistos.size < 3; i++) { await p.keyboard.press('Tab');
      const f = await p.evaluate(() => { const e = document.activeElement; if (!e.closest('form.first')) return null; const alvo = e.closest('.field1') || e, cs = getComputedStyle(alvo); let f = alvo.parentElement; while (f && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(f).backgroundColor)) f = f.parentElement; return { el: e.id === 'pr-v' ? 'Quanto entra por mês' : e.textContent.trim(), anel: cs.outlineColor, estilo: cs.outlineStyle, larg: parseFloat(cs.outlineWidth), fora: parseFloat(cs.outlineOffset), fundo: getComputedStyle(f || document.documentElement).backgroundColor, visivel: e.matches(':focus-visible') }; });
      if (!f || vistos.has(f.el)) continue; vistos.add(f.el); const k = cr(f.anel, f.fundo);
      say(f.visivel && f.estilo === 'solid' && f.larg >= 2 && f.fora >= 2 && k >= 3, `${w}px ${tema}: anel de foco em "${f.el}", ${f.larg}px, ${f.anel} sobre ${f.fundo} = ${k.toFixed(2)}:1 (mínimo 3:1)`);
      if (f.el === 'Continuar' && OUT && w === 390) await p.screenshot({ path: `${OUT}/foco-primeiro-uso-${w}-${tema}.png` });
    }
    say(vistos.size === 3, `${w}px ${tema}: o Tab passa pelos 3 controles do primeiro uso (${[...vistos].join(', ')})`);
    await p.context().close();
  }
  for (const [w, h] of [[360, 740], [390, 844], [820, 1180], [1280, 800]]) for (const tema of ['light', 'dark']) for (const kb of [0, 291, 335]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, locale: 'pt-BR', serviceWorkers: 'block' })).newPage(), onde = `${w}x${h} ${tema}${kb ? ` teclado ${kb}` : ''}`;
    await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#resposta'); await p.waitForTimeout(300);
    await p.locator('[data-a="add"]:visible').first().click(); await p.waitForSelector('#e-v');
    if (kb) await p.evaluate((k) => { const v = window.visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => innerHeight - k }); v.dispatchEvent(new Event('resize')); }, kb);
    const vista = (foco) => p.evaluate((foco) => { const lim = window.visualViewport.height, bd = document.querySelector('#sheet .m-body').getBoundingClientRect(), pe = document.querySelector('#sheet [type=submit]').getBoundingClientRect();
      // à vista = dentro da área que rola, acima do teclado e sem nada por cima (o que está no ponto do meio e nas pontas é o próprio elemento)
      const ve = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= bd.top - 1 && r.bottom <= Math.min(bd.bottom, lim) + 1 && [r.top + 3, (r.top + r.bottom) / 2, r.bottom - 3].every((y) => { const x = document.elementFromPoint(r.left + r.width / 2, y); return x && (e.contains(x) || x.contains(e) && x.matches('.amt')); }); };
      const a = document.activeElement; return { valor: ve(document.getElementById('e-v')), data: ve(document.querySelector('.chip.data')), extra: ve(document.getElementById('e-in')), foco: a.id === foco && ve(a), salvar: pe.bottom <= lim + 1, rolou: Math.round(document.querySelector('#sheet .m-body').scrollTop) }; }, foco);
    await p.keyboard.type('1200'); for (let i = 0; i < 30 && (await p.evaluate(() => document.activeElement.dataset.a)) !== 'eparc'; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Enter');
    for (const [id, tx] of [['e-n', 'Geladeira'], ['e-q', '12'], ['e-dia', '10']]) { await p.waitForFunction((x) => document.activeElement.id === x, id, { timeout: 3000 }).catch(() => {}); await p.keyboard.press('Control+A'); await p.keyboard.type(tx); await p.waitForTimeout(60); const m = await vista(id); const tudo = m.valor && m.data && m.extra && m.foco && m.salvar; say(tudo, `${onde}: em ${id}, valor, data, "É entrada extra", campo e "Salvar" à vista (rolagem ${m.rolou}px)${tudo ? '' : ' ' + JSON.stringify(m)}`);
      if (OUT && id === 'e-dia') await p.screenshot({ path: `${OUT}/parcelar-${w}-${tema}-${kb}.png` }); if (id !== 'e-dia') await p.keyboard.press('Tab'); }
    await p.fill('#e-d', '2026-12-16'); await p.focus('#e-dia'); await p.waitForTimeout(60); const lg = await vista('e-dia'); say(lg.valor && lg.data && lg.extra && lg.foco && lg.salvar, `${onde}: o mesmo com a data por extenso ("${await p.locator('#e-dl').textContent()}")${lg.foco ? '' : ' ' + JSON.stringify(lg)}`);
    const c = await p.evaluate(() => [document.getElementById('e-v').value, document.getElementById('e-ph').textContent.replace(/\u00a0/g, ' ')]); say(c[0] === '1200,00' && c[1].startsWith('12 parcelas de R$ 100,00.'), `${onde}: ${c[0]} em ${c[1].split('.')[0]}`);
    await p.context().close();
  }
  // O teclado abre DEPOIS do toque (F6-B4): o campo em foco fica inteiro acima de "Salvar", com 12 px de folga, ou no fim da rolagem.
  for (const [w, h] of [[360, 740], [390, 844], [820, 1180]]) for (const tema of ['light', 'dark']) for (const kb of [291, 335]) for (const id of ['e-n', 'e-q', 'e-dia']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, locale: 'pt-BR', serviceWorkers: 'block' })).newPage(); await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#resposta'); await p.waitForTimeout(300);
    await p.locator('[data-a="add"]:visible').first().click(); await p.waitForSelector('#e-v'); await p.fill('#e-v', '1200'); await p.waitForTimeout(500); await p.click('[data-a="eparc"]'); await p.waitForTimeout(300); await p.click(`#${id}`);
    await p.evaluate((k) => { const v = window.visualViewport; Object.defineProperty(v, 'height', { configurable: true, get: () => innerHeight - k }); v.dispatchEvent(new Event('resize')); }, kb); await p.waitForTimeout(150);
    const m = await p.evaluate((x) => { const c = document.getElementById(x).getBoundingClientRect(), bd = document.querySelector('#sheet .m-body'), r = bd.getBoundingClientRect(), fx = document.querySelector('.fixo').getBoundingClientRect(), pe = document.querySelector('#sheet [type=submit]').getBoundingClientRect(); return { foco: document.activeElement.id === x, folga: Math.round(r.bottom - c.bottom), alto: Math.round(c.top - fx.bottom), salvar: Math.round(pe.top - c.bottom), fim: bd.scrollTop + bd.clientHeight >= bd.scrollHeight - 1 }; }, id);
    say(m.foco && m.alto >= 0 && m.salvar >= 12 && (m.folga >= 11 || m.fim), `${w}x${h} ${tema}: teclado ${kb} depois do toque em ${id}: campo inteiro, ${m.salvar}px acima de "Salvar"${m.foco && m.alto >= 0 ? '' : ' ' + JSON.stringify(m)}`);
    if (OUT && id === 'e-n' && kb === 291) await p.screenshot({ path: `${OUT}/teclado-depois-${w}-${tema}.png` }); await p.context().close();
  }
  await b.close(); console.log(falhas ? `FALHOU: ${falhas}` : 'PASSOU'); process.exit(falhas ? 1 : 0);
})();
