// C4 (revisão da Bia): a folha de conta e de meta diz quanto as semanas mudam ("diminui uns R$ X", "As outras não mudam").
// Este roteiro lê a frase, salva e compara com o "Dinheiro da semana" das semanas seguintes, na tela. Renda 3.100,00; 13/01/2027 (quarta).
// Sai com 1 enquanto alguma frase disser que as outras semanas não mudam e elas mudarem. Dados inventados.
// Uso: npm run build && npx vite preview web --port 4517 &   e depois:  node scripts/conferir-frase-da-conta.cjs 4517
const { chromium } = require('playwright');
const PORT = process.argv[2] || '4517', T = (s) => s.replace(/\u00a0/g, ' '), KS = ['2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01'];
const conta = (o) => ({ id: 'f', kind: 'conta', name: 'Teste', v: 310, day: 20, first: '', paid: {}, ...o });
const docs = (fixed = []) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3100, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11' } } }, fixed: { items: fixed }, goals: { items: [] }, plan: { items: [] }, of: null });
(async () => {
  const b = await chromium.launch(); let ruim = 0;
  const caso = async (nome, fixed, preenche, res) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' })).newPage(); await p.clock.install({ time: new Date('2027-01-13T12:00:00') });
    const clica = (s) => p.locator(`${s}:visible`).first().click(), vai = (h) => p.evaluate((x) => { location.hash = x; }, h).then(() => p.waitForTimeout(250));
    const semanas = async () => { const out = []; for (const k of KS) { await vai('semanas'); await clica(`[data-a="verwk"][data-k="${k}"]`); await p.waitForTimeout(150); if (!(await p.locator('#conta').count())) await clica('[data-a="conta"]'); out.push(Number(T(await p.locator('#ct-semana').innerText()).replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.'))); } return out; };
    await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate((d) => window.__realDemo.cru(d), docs(fixed));
    const antes = await semanas(); await preenche(p, clica, vai); await p.waitForTimeout(150); const frase = T(await p.locator(res).innerText());
    await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); const dep = await semanas(), dif = dep.map((x, i) => Math.round((x - antes[i]) * 100) / 100);
    const mente = /As outras não mudam/.test(frase) && dif.slice(1).some((x) => Math.abs(x) >= 1); if (mente) ruim++;
    console.log(`${mente ? 'FALHOU' : 'ok    '} ${nome}\n       frase: ${frase}\n       mudança nas semanas de 11/01, 18/01, 25/01 e 01/02: ${dif.map((x) => x.toFixed(2)).join(' | ')}`); await p.context().close();
  };
  const nova = (extra) => async (p, c, v) => { await v('fixas'); await c('[data-a="newfixed"]'); await p.fill('#f-n', 'Teste'); await p.fill('#f-v', '310'); await p.fill('#f-d', '20'); if (extra) await extra(p, c); };
  const edita = (faz) => async (p, c, v) => { await v('fixas'); await c('[data-a="abreconta"]'); await c('[data-a="editfixed"]'); await faz(p, c); };
  await caso('conta nova, todo mês', [], nova(), '#f-res');
  await caso('conta nova com 1 parcela', [], nova(async (p, c) => { await c('[data-k="parcela"]'); await p.fill('#f-q', '1'); }), '#f-res');
  await caso('conta que passa a valer só em abril', [conta()], edita(async (p) => { await p.locator('#sheet summary').click(); await p.fill('#f-f', '2027-04'); }), '#f-res');
  await caso('última parcela, neste mês, de 310 para 620', [conta({ kind: 'parcela', first: '2026-12', n: 2 })], edita((p) => p.fill('#f-v', '620')), '#f-res');
  await caso('meta que fecha neste mês', [], async (p, c, v) => { await v('metas'); await c('[data-a="newgoal"]'); await p.fill('#g-n', 'Teste'); await p.fill('#g-t', '300'); await p.fill('#g-p', '300'); }, '#g-res');
  await b.close(); console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
