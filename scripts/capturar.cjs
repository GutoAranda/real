// Capturas das 5 telas, das folhas e da tela de entrada (dados fictícios, modo demonstração), em 390, 820 e 1280 px, claro e escuro.
// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/capturar.cjs 4517 r2-depois
// Grava em shots/<prefixo>-<tamanho>-<tema>-<tela>.png. Folha que ainda não existe na versão servida é pulada.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const PORT = process.argv[2] || 4517, PRE = process.argv[3] || 'depois', shots = path.join(__dirname, '..', 'shots'); fs.mkdirSync(shots, { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const VIEWS = ['semana', 'gastos', 'separado', 'vencem', 'semanas', 'planos', 'fixas', 'metas', 'mes', 'ajustes', 'bancos'];
const SHEETS = [['lancar', 'semana', '[data-a="add"]'], ['plano', 'planos', '[data-a="newplan"]'], ['fixa', 'fixas', '[data-a="newfixed"]'], ['meta', 'metas', '[data-a="newgoal"]'], ['guardar', 'metas', '[data-a="deposit"]'],
  ['renda', 'mes', '[data-a="income"]'], ['grupo', 'ajustes', '[data-a="editgroup"]'], ['fechamento', 'semana', '[data-a="closewk"]'], ['lembrados', 'ajustes', '[data-a="rules"]'],
  ['lancamento', 'gastos', '[data-a="editentry"]'], ['custou', 'separado', '[data-a="pdone"]'], ['planejado', 'planos', '[data-a="editplan"]'], ['custo-tarefa', 'planos', '[data-a="cost"]'], ['fixa-editar', 'fixas', '[data-a="editfixed"]'], ['retirar', 'metas', '[data-a="withdraw"]']];
(async () => {
  const b = await chromium.launch(); const errs = []; let n = 0;
  for (const [size, [w, h]] of Object.entries(SIZES)) for (const th of ['light', 'dark']) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: th, locale: 'pt-BR', serviceWorkers: 'block' }); const p = await c.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errs.push(`${size} ${th}: ${m.text()}`); }); p.on('pageerror', (e) => errs.push(`${size} ${th}: ${e.message}`));
    const open = async (v) => { await p.goto(`http://localhost:${PORT}/?demo#${v}`); await p.waitForTimeout(150); await p.reload(); await p.waitForSelector('#main h1'); await p.waitForTimeout(500); if (v === 'ajustes') for (const k of ['grupos', 'diasem', 'arquivo', 'copia']) await p.click(`[data-a="${k}"]`); };
    const shot = async (name, full) => { await p.screenshot({ path: path.join(shots, `${PRE}-${size}-${th}-${name}.png`), fullPage: full }); n++; };
    for (const v of VIEWS) { await open(v); await shot(v, true); }
    for (const [name, v, sel] of SHEETS) { await open(v); const el = p.locator(`${sel}:visible`).first(); if (!(await el.count())) { const d = p.locator(/editfixed/.test(sel) ? '[data-a="abreconta"]' : /editgoal|withdraw/.test(sel) ? '[data-a="abremeta"]' : /cost/.test(sel) ? '[data-a="todos"]' : '#nada').first(); if (await d.count()) await d.click(); } if (!(await el.count())) continue; await el.click(); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(250); await shot(`folha-${name}`, false); }
    { // conferência do extrato, com um arquivo fictício
      await open('ajustes'); const d = await p.evaluate(() => { const t = new Date(), f = (x) => `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`; return [f(t), f(new Date(t.getFullYear(), t.getMonth(), 10))]; });
      await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: Buffer.from(`Data;Descrição;Valor\n${d[0]};PADARIA EXEMPLO;-18,50\n${d[0]};POSTO EXEMPLO;-90,00\n${d[1]};ACADEMIA EXEMPLO FIT;-120,00\n31/02/2026;LOJA EXEMPLO;-40,00\n`) });
      await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(250); await shot('folha-extrato', false); }
    { // tela de entrada (sem ?demo e sem sessão): nada sai para a internet, o que não é local é abortado
      await c.route('**/*', (r) => (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.request().url()) ? r.continue() : r.abort()));
      await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#lg-e, .login', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400); if (await p.locator('.login').count()) await shot('entrada', false); }
    await c.close();
  }
  await b.close(); console.log(`${n} capturas ${PRE}-* em shots/`); if (errs.length) { console.error('erros no console:', errs); process.exit(1); }
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
