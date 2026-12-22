// C4 (correção da revisão): prova na tela de T1 (folha cabe no PC), T2 (Mês desconta o banco sem resposta), T4 (Guardar), T5 (mês passado sem
// marca), B2 (plano de outra semana) e B3 (contas acima da renda), em 390, 820 e 1280 px, claro e escuro. Dados inventados.
// Uso: npm run build && npx vite preview web --port 4517 &   e depois:  node scripts/conferir-revisao-c4.cjs 4517 [pasta das capturas]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const PORT = process.argv[2] || '4517', OUT = process.argv[3] || path.join(__dirname, '..', 'shots', 'calmo-app', 'revisao-c4'); fs.mkdirSync(OUT, { recursive: true });
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' '), Q = '2027-01-13';
const docs = (o = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: o.renda || 3100, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2027-01-04': { to: o.to || 'zero', at: '2027-01-11' } } }, fixed: { items: o.fixed || [] }, goals: { items: o.goals || [] }, plan: { items: o.plan || [] }, of: null, 'm-2027-01': { entries: [] }, 'm-2026-12': { entries: [] } });
const VELHO = { id: 'p', src: 'livre', name: 'Velho', d: '2027-01-05', v: 200, g: 'lazer' }, CONTA = { id: 'f', kind: 'conta', name: 'Aluguel', v: 100000, day: 20, first: '', paid: {} };
const num = (s) => Number((s.match(/R\$ ?([\d.]+)/) || [0, 'NaN'])[1].replace(/\./g, ''));
(async () => {
  const b = await chromium.launch(); let ruim = 0; const linhas = new Set();
  const ok = (c, m) => { if (!c) ruim++; if (!c || !linhas.has(m)) console.log(`${c ? 'ok    ' : 'FALHOU'} ${m}`); linhas.add(m); };
  for (const [tam, w, h] of [['cel', 390, 844], ['tab', 820, 1180], ['pc', 1280, 800], ['pc768', 1366, 768]]) for (const tema of ['light', 'dark']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', colorScheme: tema })).newPage(), onde = `${tam} ${tema}`; p.on('pageerror', (e) => ok(false, `${onde}: erro ${e.message}`));
    const abre = async (q, hora) => { await p.clock.install({ time: new Date(`${hora}T12:00:00`) }).catch(() => p.clock.setFixedTime(new Date(`${hora}T12:00:00`))); await p.goto('about:blank'); await p.goto(`http://localhost:${PORT}/?${q}`); await p.waitForSelector('#main h1', { state: 'attached' }); };
    const cru = (d) => p.evaluate((x) => window.__realDemo.cru(x), d), vai = async (x) => { await p.evaluate((y) => { location.hash = y; }, x); await p.waitForTimeout(250); }, clica = (s) => p.locator(`${s}:visible`).first().click(), main = async () => T(await p.locator('#main').innerText());
    const foto = async (n) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nenhuma tela mais larga que a janela'); if (await p.locator('#toast:visible').count()) { await p.clock.runFor(9000); await p.waitForSelector('#toast', { state: 'hidden', timeout: 12000 }); } await p.waitForTimeout(150); await p.screenshot({ path: path.join(OUT, `${n}-${tam}-${tema}.png`) }); };
    await abre('demo#semana', Q);
    // T1 e T4
    await cru(docs({ fixed: [{ ...CONTA, v: 100 }], goals: [{ id: 'g', name: 'Reserva', target: 12000, saved: 3400, pm: 500, due: '', log: [] }] }));
    const cabe = async (n) => { const x = await p.evaluate(() => { const m = document.querySelector('#sheet .m-body'); return [m.clientHeight, m.scrollHeight]; }); if (w >= 1280) ok(x[1] <= x[0], `T1 ${n} cabe inteira em ${w}x${h}`); };
    await vai('fixas'); await clica('[data-a="abreconta"]'); await clica('[data-a="editfixed"]'); await p.locator('#sheet details').evaluate((d) => { d.open = true; }); await cabe('Editar conta'); await foto('t1-conta'); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    await vai('metas'); await clica('[data-a="abremeta"]'); await clica('[data-a="editgoal"]'); await cabe('Editar meta'); await foto('t1-meta'); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    await clica('[data-a="deposit"]'); ok(T(await p.locator('#sheet').innerText()).includes('Você já tem R$ 3.400,00 nesta meta.'), 'T4 Guardar diz quanto já tem');
    const cor = await p.evaluate(() => { const L = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const s = getComputedStyle(document.querySelector('#sheet .seg button.on')), [a, d] = [L(s.color), L(s.backgroundColor)]; return (Math.max(a, d) + 0.05) / (Math.min(a, d) + 0.05); });
    ok(cor >= 4.5, `T4 aba marcada (${tema}): contraste ${cor.toFixed(2)}`); await foto('t4-guardar'); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    // T5
    await vai('fixas'); await clica('[data-a="fm"][data-n="-1"]'); await p.waitForTimeout(200); { const t = await main(); ok(t.includes('Nada foi marcado neste mês.') && t.includes('Sem marcação') && !t.includes('Falta pagar'), 'T5 mês passado sem marca não vira dívida'); } await foto('t5-passado');
    // B2: fechada em "deixar assim", o dinheiro não chega a esta semana; em "levar", chega
    for (const to of ['zero', 'next']) {
      await cru(docs({ plan: [VELHO], to })); await vai('semana'); const antes = num(T(await p.locator('#resposta').innerText()).replace(/\n/g, ' ')), t = await main(); if (to === 'zero') await foto('b2-semana');
      ok(to === 'zero' ? t.includes('voltam para a semana de 4 a 10 jan. Esta não muda.') : t.includes('voltam para esta semana.'), `B2 Semana, fechada em "${to}": diz de qual semana é`);
      await vai('planos'); const pl = await main(); ok(pl.includes(to === 'zero' ? 'voltam para a semana de 4 a 10 jan. Esta não muda.' : 'voltam para esta semana.'), `B2 Planos, "${to}"`); if (to === 'zero') await foto('b2-planos');
      await clica('[data-a="pskip"]'); await vai('semana'); const dif = num(T(await p.locator('#resposta').innerText())) - antes; ok(dif === (to === 'zero' ? 0 : 200), `B2 "${to}": esta semana mudou ${dif}`);
    }
    // B3
    await cru(docs({ renda: 1234.56, fixed: [CONTA] })); await vai('mes'); { const t = await main(); ok(t.includes('As contas passam do que entra em R$ 98.766 neste mês.') && !/[Vv]ocê gastou/.test(t), 'B3 Mês não afirma gasto que não houve'); } await p.locator('#mes-ritmo').scrollIntoViewIfNeeded(); await foto('b3-mes');
    await vai('semana'); { const t = await main(); ok(t.includes('Esta semana já começou sem dinheiro.') && !t.includes('já foi usado'), 'B3 Semana não diz que o dinheiro foi usado'); } await foto('b3-semana');
    // T2
    for (const [q, n] of [['demo=d6', 'd6'], ['demo&banco=ligado', 'ligado']]) {
      await abre(`${q}#mes`, '2026-12-22'); await p.waitForTimeout(700); const m = (await main()).match(/Até hoje você gastou R\$ [\d.]+|Já conta R\$ [\d.]+ do banco[^.]+\.|Ainda restam R\$ [\d.]+/g);
      ok(!!m && m.length === 3, `T2 Mês (${n}): ${m && m.join(' | ')}`); if (await p.locator('#mes-banco').count()) await p.locator('#mes-banco').scrollIntoViewIfNeeded(); await foto(`t2-mes-${n}`);
    }
    await p.context().close();
  }
  await b.close(); console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
