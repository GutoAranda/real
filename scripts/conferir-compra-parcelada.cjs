// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/conferir-compra-parcelada.cjs 4517
// Compra parcelada no modo demonstração (dados fictícios): os dois lados andam juntos.
const { chromium } = require('playwright');
const assert = require('assert');
const PORT = process.argv[2] || 4517;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' })).newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`http://localhost:${PORT}/?demo`); await page.waitForSelector('#side .brand');
  const linhas = (sel) => page.$$eval(sel, (els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  const compra = async () => {
    await page.click('#side [data-a=add]'); await page.fill('#e-v', '100'); await page.click('[data-a=eparc]'); await page.fill('#e-n', 'Geladeira fictícia');
    await page.fill('#e-q', '3'); await page.click('form[data-f=entry] button[type=submit]'); await sleep(200);
  };
  // 1) Parcela menor que um centavo e número quebrado: recusados com o motivo embaixo do campo.
  await page.click('#side [data-a=add]'); await page.fill('#e-v', '0,05'); await page.click('[data-a=eparc]'); await page.fill('#e-n', 'Bala'); await page.fill('#e-q', '6');
  await page.click('form[data-f=entry] button[type=submit]');
  assert.match(await page.textContent('#sheet .ferr'), /baixo demais para parcelar/);
  await page.fill('#e-v', '1,234.56'); await page.click('form[data-f=entry] button[type=submit]');
  assert.match(await page.textContent('#sheet .ferr'), /Não entendi esse valor/);
  await page.keyboard.press('Escape');
  // 2) Compra de R$ 100,00 em 3 vezes; no lançamento, valor e data ficam travados; a anotação muda nos dois lados.
  await compra();
  await page.click('#side [data-a=go][data-v=semana]'); await page.click('[data-a=conta]'); await page.click('#conta [data-v=gastos]');
  await page.click('[data-a=editentry]:has-text("Geladeira fictícia (1 de 3)")');
  assert.equal(await page.getAttribute('#e-v', 'readonly'), ''); assert.equal(await page.getAttribute('#e-d', 'readonly'), '');
  await page.fill('#e-n', 'Geladeira da cozinha'); await page.click('form[data-f=entry] button[type=submit]'); await sleep(200);
  assert.ok((await linhas('[data-a=editentry]')).some((t) => t.includes('Geladeira da cozinha (1 de 3)') && t.includes('33,34')), 'lançamento renomeado, valor igual');
  await page.click('#side [data-a=go][data-v=fixas]'); await page.click('[data-a=fm][data-n="1"]');
  assert.ok((await linhas('#main .rows li')).some((t) => t.includes('Geladeira da cozinha') && t.includes('2 de 3') && t.includes('R$ 34')), 'parcela renomeada em Contas');
  // 3) Em Contas, valor e parcelas travados; apagar por lá leva o lançamento, e desfazer devolve os dois.
  await page.click('[data-a=abreconta]:has-text("Geladeira da cozinha")'); await page.click('#main [data-a=editfixed]'); assert.equal(await page.inputValue('#f-v'), '33,33', 'o valor exato está na folha');
  assert.equal(await page.getAttribute('#f-v', 'readonly'), ''); assert.equal(await page.getAttribute('#f-q', 'readonly'), '');
  await page.click('[data-a=askdel]'); assert.match(await page.textContent('#sheet .confirm'), /o lançamento da 1ª parcela/);
  await page.click('[data-a=delfixed]'); await sleep(200);
  assert.ok(!(await linhas('#main .rows li')).some((t) => t.includes('Geladeira')), 'parcela saiu');
  await page.click('#side [data-a=go][data-v=semana]');
  assert.ok(!(await linhas('[data-a=editentry]')).some((t) => t.includes('Geladeira')), 'lançamento saiu junto');
  // 4) Apagar pelo lançamento leva a parcela; desfazer devolve os dois.
  await compra();
  await page.click('#side [data-a=go][data-v=semana]'); await page.click('[data-a=conta]'); await page.click('#conta [data-v=gastos]');
  await page.click('[data-a=editentry]:has-text("Geladeira fictícia (1 de 3)")'); await page.click('[data-a=askdel]'); await page.click('[data-a=delentry]'); await sleep(200);
  await page.click('#toast [data-a=toastact]'); await sleep(200);
  assert.ok((await linhas('[data-a=editentry]')).some((t) => t.includes('Geladeira fictícia (1 de 3)')), 'desfazer devolveu o lançamento');
  await page.click('#side [data-a=go][data-v=fixas]'); // Contas segue no mês seguinte, escolhido no passo 2
  assert.ok((await linhas('#main .rows li')).some((t) => t.includes('Geladeira fictícia') && t.includes('2 de 3')), 'desfazer devolveu a parcela');
  assert.deepEqual(errs, [], 'sem erro de página');
  console.log('ok: compra parcelada consistente (travas, edição dos dois lados, apagar por qualquer lado, desfazer)');
  await browser.close();
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
