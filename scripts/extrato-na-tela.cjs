// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/extrato-na-tela.cjs 4517
// Rodada 3, na tela (modo demonstração, só dados fictícios): extrato com data fora da faixa, linhas com problema,
// CSV sem cabeçalho, arquivo acima de 10 MB e depósito em meta que passaria do teto. Nos três tamanhos e nos dois temas.
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const path = require('path');
const PORT = process.argv[2] || 4517, shots = path.join(__dirname, '..', 'shots'); fs.mkdirSync(shots, { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const T = (s) => s.replace(/\u00a0/g, ' ');
const hoje = new Date(), ano = hoje.getFullYear(), dd = String(hoje.getDate()).padStart(2, '0'), mm = String(hoje.getMonth() + 1).padStart(2, '0');
// Sem cabeçalho, com: linha boa de hoje, linha do ano passado (mostra o ano), ano fora da faixa, aspa aberta, valor em texto, vazio e zero.
const CSV = [`${dd}/${mm}/${ano};Padaria Exemplo;-18,50`, `10/01/${ano - 1};Loja Inventada;-30,00`, `${dd}/${mm}/${ano + 36};Mercado Ficticio;-40,00`, `${dd}/${mm}/${ano};"Feira Exemplo;-9,00`, `${dd}/${mm}/${ano};Cafe Inventado;nove`, `${dd}/${mm}/${ano};Posto Exemplo;`, `${dd}/${mm}/${ano};Tarifa Inventada;0,00`].join('\n');
(async () => {
  const browser = await chromium.launch();
  for (const tema of ['light', 'dark']) for (const [nome, [w, h]] of Object.entries(SIZES)) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript((t) => { try { localStorage.setItem('real.theme', t); } catch (e) { /* sem armazenamento */ } }, tema);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(`http://localhost:${PORT}/?demo#ajustes`); await page.waitForSelector('#stmt', { state: 'attached' });
    // 1) Arquivo acima de 10 MB: recusado com mensagem clara, sem abrir a conferência.
    await page.setInputFiles('#stmt', { name: 'grande.csv', mimeType: 'text/csv', buffer: Buffer.alloc(10 * 1024 * 1024 + 1, 'a') });
    await page.waitForSelector('#toast:not([hidden])');
    assert.match(T(await page.textContent('#toast')), /tem 10,1 MB e o Real lê extrato de até 10 MB/); assert.equal(await page.isHidden('#sheet'), true);
    await page.setInputFiles('#bkp', { name: 'grande.json', mimeType: 'application/json', buffer: Buffer.alloc(11 * 1024 * 1024, 'a') });
    await page.waitForFunction(() => /cópia do Real não passa de 10 MB/.test(document.querySelector('#toast').textContent));
    // 2) Extrato sem cabeçalho: 7 linhas lidas, 5 com problema, a do ano passado mostra o ano.
    await page.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV, 'utf8') });
    await page.waitForSelector('#sheet .imp');
    const txt = T(await page.textContent('#sheet'));
    assert.match(txt, /7 linhas lidas/); assert.match(txt, /5 com problema, que não entram/);
    assert.match(txt, new RegExp(`Data fora da faixa aceita \\(${ano - 5} a ${ano + 5}\\): ${dd}/${mm}/${ano + 36}`));
    for (const m of ['Aspas sem fechar na linha', 'Valor que não deu para ler', 'Linha sem valor', 'Valor zero']) assert.ok(txt.includes(m), m);
    assert.match(txt, new RegExp(`10 jan ${ano - 1}`), 'linha de outro ano mostra o ano'); assert.ok(!new RegExp(`${+dd} \\w{3} ${ano}`).test(txt), 'linha deste ano não mostra o ano');
    assert.equal(await page.locator('#sheet .imp.bad').count(), 5); assert.equal(await page.locator('#sheet .imp.bad .check:not([disabled])').count(), 0, 'linha com problema não dá para marcar');
    assert.match(T(await page.textContent('#sheet [data-a=impgo]')), /Lançar 2 itens · R\$ 48,50/);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `sem rolagem lateral (${over})`);
    await page.screenshot({ path: path.join(shots, `r3-extrato-${nome}-${tema}.png`) });
    await page.click('#sheet [data-a=impgo]'); await page.waitForSelector('#toast:not([hidden])'); assert.match(T(await page.textContent('#toast')), /2 lançamentos importados/);
    // 3) Meta: depósito que passaria do teto é erro no campo; o guardado não muda.
    await page.goto(`http://localhost:${PORT}/?demo#metas`); await page.reload(); await page.waitForSelector('[data-a=deposit]');
    const antes = T(await page.textContent('#main .headline'));
    await page.click('[data-a=deposit]'); await page.fill('#d-v', '9.999.999,99'); await page.click('#sheet button[type=submit]');
    await page.waitForSelector('#sheet .ferr');
    assert.match(T(await page.textContent('#sheet .ferr')), /passaria de R\$ 9\.999\.999,99, o maior valor aceito\. Cabem mais R\$ 9\.996\.599,99\./);
    await page.screenshot({ path: path.join(shots, `r3-meta-teto-${nome}-${tema}.png`) });
    await page.keyboard.press('Escape'); assert.equal(T(await page.textContent('#main .headline')), antes, 'o guardado não foi alterado');
    assert.deepEqual(errs, [], 'sem erro de página');
    console.log(`ok  ${nome} ${tema}`);
    await ctx.close();
  }
  await browser.close();
  console.log('ok: extrato e meta na tela (rodada 3)');
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
