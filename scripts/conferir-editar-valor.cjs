// C4 (dinheiro, OF-R4-A1): trocar, pausar ou apagar uma conta, uma renda ou uma meta pela FOLHA não muda semana que já terminou.
// Renda 3.000,00 e conta de 1.200,00; em 20/01/2027 a conta passa a 1.260,00. A semana de 04/01 vale 406,45 antes e depois.
// Uso: npm run build && npx vite preview web --port 4517 &   e depois:  node scripts/conferir-editar-valor.cjs 4517
const { chromium } = require('playwright');
const PORT = process.argv[2] || '4517', T = (s) => s.replace(/\u00a0/g, ' ');
const docs = { cfg: { income: [{ id: 'i', name: 'Salário', v: 3000, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11' } } }, fixed: { items: [{ id: 'f', kind: 'conta', name: 'Aluguel', v: 1200, day: 25, first: '', paid: {} }] }, goals: { items: [{ id: 'g', name: 'Reserva', target: 9000, saved: 0, pm: 0, due: '', log: [] }] }, plan: { items: [] }, of: null };
(async () => {
  const b = await chromium.launch(); let ruim = 0;
  const caso = async (nome, faz, desfaz = false) => {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR' })).newPage(); await p.clock.install({ time: new Date('2027-01-20T12:00:00') });
    const clica = (s) => p.locator(`${s}:visible`).first().click(), vai = (h) => p.evaluate((x) => { location.hash = x; }, h).then(() => p.waitForTimeout(250));
    const semana = async (k) => { await vai('semanas'); await clica(`[data-a="verwk"][data-k="${k}"]`); await p.waitForTimeout(300); if (!(await p.locator('#conta').count())) await clica('[data-a="conta"]'); return T(await p.locator('#ct-semana').innerText()); };
    await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate((d) => window.__realDemo.cru(d), docs);
    const antes = [await semana('2027-01-04'), await semana('2027-01-18')]; await faz(p, clica, vai); await p.waitForTimeout(400);
    if (desfaz) { await p.click('#toast button'); await p.waitForTimeout(200); }
    const dep = [await semana('2027-01-04'), await semana('2027-01-18')], bom = antes[0] === 'R$ 406,45' && dep[0] === antes[0] && (desfaz ? dep[1] === antes[1] : dep[1] !== antes[1]); if (!bom) ruim++;
    console.log(`${bom ? 'ok    ' : 'FALHOU'} ${nome}: semana de 04/01 ${antes[0]} -> ${dep[0]}; semana de 18/01 (aberta) ${antes[1]} -> ${dep[1]}`); await p.context().close();
  };
  const salvar = (p) => p.click('#sheet button[type=submit]');
  const abre = async (p, clica, vai, tela, a) => { await vai(tela); for (const s of ['[data-a="abreconta"]', '[data-a="abremeta"]']) if (await p.locator(`#main ${s}`).count()) await clica(`#main ${s}`); await clica(a); };
  const apaga = async (p, clica) => { await clica('[data-a="askdel"]'); await clica('#sheet .confirm .danger'); };
  await caso('conta de 1.200 para 1.260', async (p, c, v) => { await abre(p, c, v, 'fixas', '[data-a="editfixed"]'); await p.fill('#f-v', '1260'); await salvar(p); });
  await caso('conta apagada', async (p, c, v) => { await abre(p, c, v, 'fixas', '[data-a="editfixed"]'); await apaga(p, c); });
  await caso('conta apagada e desfeita', async (p, c, v) => { await abre(p, c, v, 'fixas', '[data-a="editfixed"]'); await apaga(p, c); }, true);
  await caso('renda de 3.000 para 3.500', async (p, c, v) => { await v('mes'); await c('[data-a="income"]'); await p.fill('input[data-k="v"]', '3500'); await salvar(p); });
  await caso('meta passa a pedir 300 por mês', async (p, c, v) => { await abre(p, c, v, 'metas', '[data-a="editgoal"]'); await p.fill('#g-p', '300'); await salvar(p); });
  await b.close(); console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
