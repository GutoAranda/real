// Valor pago que vem do Manga (`spent` no item comprado da lista), no modo demonstração com dados fictícios (?demo&pago).
// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/valor-pago-manga.cjs 4517
// Confere, em 390, 820 e 1280 px, claro e escuro: o aviso da Semana, a folha "Quanto custou?" já com o valor e a origem,
// o lançamento salvo com o valor conferido e que, sem `spent` (?demo), nada disso aparece. Capturas em shots/manga-pago-*.
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const path = require('path');
const PORT = process.argv[2] || 4517, shots = path.join(__dirname, '..', 'shots'); fs.mkdirSync(shots, { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const b = await chromium.launch(); const errs = []; let n = 0;
  for (const [size, [w, h]] of Object.entries(SIZES)) for (const th of ['light', 'dark']) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: th, locale: 'pt-BR', serviceWorkers: 'block' }); const p = await c.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errs.push(`${size} ${th}: ${m.text()}`); }); p.on('pageerror', (e) => errs.push(`${size} ${th}: ${e.message}`));
    const open = async (q) => { await p.goto(`http://localhost:${PORT}/?${q}#planos`); await p.reload(); // C3 e C4: a Semana mostra um pedido por vez; a ida feita fica sempre à vista em Planos
      await p.waitForSelector('#main h1'); await p.waitForTimeout(400); };
    const shot = async (name, full) => { await p.screenshot({ path: path.join(shots, `manga-pago-${size}-${th}-${name}.png`), fullPage: full }); n++; };
    const aviso = p.locator('#main li:has([data-a="pskip"])', { hasText: 'Ida ao mercado' });

    // sem valor pago: a demonstração de sempre não tem aviso de ida feita nem a linha de origem
    await open('demo'); assert.strictEqual(await aviso.count(), 0, `${size} ${th}: sem ida comprada, não há aviso`);
    assert.strictEqual(await p.locator('#main', { hasText: 'O valor que está no Manga' }).count(), 0);

    // com valor pago: 148,90 + 37,45 = 186,35 em dois itens da mesma data
    await open('demo&pago'); assert.strictEqual(await aviso.count(), 1, `${size} ${th}: aviso da ida comprada`);
    const t = T(await aviso.innerText()); assert(t.includes('Está marcado como feito no Manga. O valor que está no Manga já vem preenchido.'), `${size} ${th}: texto do aviso: ${t}`);
    assert(t.includes('os R$ 260 voltam para a semana.'), 'a estimativa reservada continua à vista');
    const fora = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert(fora <= 0, `${size} ${th}: a tela não rola de lado (${fora}px)`);
    await aviso.scrollIntoViewIfNeeded(); await shot('semana', true);

    await aviso.locator('.acts [data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(250);
    assert.strictEqual(T(await p.locator('#sheet h2, #sheet h3').first().innerText()), 'Quanto custou?');
    assert.strictEqual(await p.inputValue('#e-v'), '186,35', `${size} ${th}: a folha abre com o valor pago`);
    assert.strictEqual(T(await p.locator('#e-sp').innerText()), 'Valor informado no Manga: R$ 186,35. Confira com a nota antes de salvar.');
    assert.strictEqual(await p.getAttribute('#e-v', 'aria-describedby'), 'e-sp', 'o campo aponta para a origem do valor');
    const fs14 = await p.locator('#e-sp').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)); assert(fs14 >= 14, `texto da origem com ${fs14}px`);
    await shot('folha', false);

    // desistir não lança nada; conferir, corrigir e salvar lança o valor corrigido
    await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await aviso.count(), 1, 'desistir mantém o aviso');
    await aviso.locator('.acts [data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); await p.fill('#e-v', '187,10'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert.strictEqual(await aviso.count(), 0, `${size} ${th}: lançada, a ida sai dos avisos`);
    await p.evaluate(() => { location.hash = 'gastos'; }); await p.waitForSelector('#c-ent'); // C3: centavos só em "O que você gastou"
    assert((await p.locator('#main').innerText()).replace(/\u00a0/g, ' ').includes('187,10'), `${size} ${th}: o lançamento aparece com o valor conferido`);
    await shot('lancado', true);

    // uma ida ainda por comprar (sem `spent`) abre com a estimativa e sem a linha de origem
    await open('demo&pago'); await p.goto(`http://localhost:${PORT}/?demo&pago#planos`); await p.waitForTimeout(300); const li = p.locator('#main .rows > li', { hasText: 'Ida ao mercado' }).filter({ hasText: '3 itens' }).first();
    assert.strictEqual(await li.count(), 1, 'a ida por comprar está em Planos');
    { await li.locator('[data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#e-sp').count(), 0, 'sem valor pago, sem linha de origem'); assert.strictEqual(await p.getAttribute('#e-v', 'aria-describedby'), null); }
    await c.close();
  }
  await b.close(); console.log(`ok: valor pago do Manga conferido em 3 tamanhos e 2 temas; ${n} capturas manga-pago-* em shots/`); if (errs.length) { console.error('erros no console:', errs); process.exit(1); }
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
