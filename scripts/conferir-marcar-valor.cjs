// MARCAR-VALOR na tela: "Marcar como paga" guarda o valor digitado, ao lançar e pelo extrato; parcela segue com o valor fixo. Dados inventados.
// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/conferir-marcar-valor.cjs 4517
// Hoje 13/01/2027. Renda 6.228. Academia de 109: paga com 113,60, o mês é 6.114,40.
const { chromium } = require('playwright'), assert = require('assert'), P = process.argv[2] || 4517;
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const docs = (x) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 6228, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: { items: [{ id: 'ac', kind: 'conta', name: 'Academia', v: 109, day: 12, first: '2026-01', off: false, paid: {}, ...x }] }, goals: { items: [] }, plan: { items: [] }, 'm-2027-01': { entries: [] }, 'm-2026-12': { entries: [] }, 'm-2027-02': { entries: [] }, of: {} });
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block' });
  const nova = async (x) => { const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => { throw e; }); await p.clock.install({ time: new Date('2027-01-13T10:00:00-03:00') }); await p.goto(`http://localhost:${P}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate((d) => window.__realDemo.cru(d), docs(x)); return p; };
  const vai = async (p, h) => { await p.evaluate((y) => { location.hash = y; }, h); await p.waitForTimeout(350); };
  const confere = async (p, certo, conta, nome) => { await vai(p, 'mes'); const t = T(await p.locator('#main').innerText()); assert.match(t, new RegExp(`restam R\\$ ${certo}`), `${nome}: ${t.slice(0, 300)}`); await vai(p, 'fixas'); await p.locator('[data-a="pagas"]').first().click().catch(() => {}); const f = T(await p.locator('#main').textContent()); assert.ok(f.includes(conta), `${nome}: ${f.slice(0, 500)}`); console.log(`ok: ${nome}: restam ${certo}; em Contas, "${conta}"`); await p.close(); };
  const lanca = async (p, v, depois) => { await p.locator('[data-a="add"]:visible').first().click(); await p.fill('#e-v', v); await p.click('#sheet .opt2[data-a="enota"]'); await p.fill('#e-n', 'Academia'); await p.click('form[data-f=entry] button[type=submit]'); await p.waitForSelector('[data-a=fixpay]'); if (depois != null) await p.fill('#e-v', depois); await p.click('[data-a=fixpay]'); await p.waitForTimeout(300); };
  let p = await nova({}); await lanca(p, '113,60'); await confere(p, '6.114', 'R$ 114', 'ao lançar');
  p = await nova({}); await lanca(p, '113,60', ''); assert.equal(await p.locator('#sheet .ferr').count(), 1, 'valor apagado: avisa e não marca'); await p.fill('#e-v', '110,00'); await p.click('[data-a=fixpay]'); await p.waitForTimeout(300); await confere(p, '6.118', 'R$ 110', 'valor corrigido com a pergunta aberta');
  p = await nova({}); await vai(p, 'ajustes'); await p.setInputFiles('#stmt', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('12/01/2027;ACADEMIA EXEMPLO;-113,60\n') }); await p.click('#sheet [data-a=impgo]'); await p.waitForTimeout(300); await confere(p, '6.114', 'R$ 114', 'pelo extrato');
  p = await nova({ kind: 'parcela', n: 10, first: '2026-10' }); await lanca(p, '113,60'); await confere(p, '6.119', 'R$ 109', 'parcela');
  await b.close(); console.log('PASSOU');
})().catch((e) => { console.error('FALHOU', e.message); process.exit(1); });
