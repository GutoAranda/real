// Conferência da interface no modo demonstração. Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/conferir-tela.cjs 4517
// Mede texto mínimo e área de toque, e exercita: Feito/Não gastei (Aranda), desfazer nas exclusões, foco nas folhas,
// extrato x fixa, vence nesta semana, parcelar, exportar/restaurar e os estados difíceis. Capturas em shots/.
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const path = require('path');
const PORT = process.argv[2] || 4517, shots = path.join(__dirname, '..', 'shots'); fs.mkdirSync(shots, { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const VIEWS = ['semana', 'planos', 'fixas', 'metas', 'mes'];
const T = (s) => s.replace(/\u00a0/g, ' ');
const ok = (m) => console.log(`ok  ${m}`);
const money = (s) => Number(s.replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.'));
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = async (n, th = 'light') => { const c = await b.newContext({ viewport: { width: SIZES[n][0], height: SIZES[n][1] }, deviceScaleFactor: 2, colorScheme: th, locale: 'pt-BR', acceptDownloads: true }); const p = await c.newPage(); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message)); return p; };
  const open = async (p, v, q = 'demo') => { await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.reload(); await p.waitForSelector('#main h1'); await p.waitForTimeout(450); };
  const vis = (p, sel) => p.locator(`${sel}:visible`).first();
  const free = async (p) => money(await p.locator('.hero .big').innerText());
  const toastTxt = (p) => p.locator('#toast').innerText();
  const done = (p, txt) => p.evaluate((t) => window.__realDemo.tarefas().find((x) => x.text === t).done, txt);
  const shot = (p, name) => p.screenshot({ path: path.join(shots, `${name}.png`) });

  /* 1. texto mínimo de 12 px e área de toque de 44 x 44, nas 5 telas e nas folhas, 3 tamanhos */
  const measure = (p) => p.evaluate(() => {
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const root = document.getElementById('sheet').hidden ? document.body : document.getElementById('sheet');
    let minFont = 99, minEl = ''; const small = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent.trim() || !seen(n.parentElement) || n.parentElement.closest('#splash,svg,style,script')) continue; const f = parseFloat(getComputedStyle(n.parentElement).fontSize); if (f < minFont) { minFont = f; minEl = n.textContent.trim().slice(0, 30); } }
    for (const el of root.querySelectorAll('button, a[href], input, select, textarea')) {
      if (!seen(el) || el.type === 'hidden' || el.closest('[inert]')) continue;
      const r = el.getBoundingClientRect(); let wd = r.width, ht = r.height; const a = getComputedStyle(el, '::after');
      if (a.content !== 'none' && a.position === 'absolute') { wd += -parseFloat(a.left) - parseFloat(a.right); ht += -parseFloat(a.top) - parseFloat(a.bottom); }
      if (wd < 43.9 || ht < 43.9) small.push(`${el.tagName}.${el.className} "${(el.textContent || el.id).trim().slice(0, 20)}" ${Math.round(wd)}x${Math.round(ht)}`);
    }
    return { minFont, minEl, small, over: document.documentElement.scrollWidth - innerWidth };
  });
  const SHEETS = [['semana', '[data-a="add"]'], ['semana', '[data-a="editentry"]'], ['planos', '[data-a="newplan"]'], ['fixas', '[data-a="newfixed"]'], ['fixas', '[data-a="editfixed"]'], ['metas', '[data-a="newgoal"]'], ['metas', '[data-a="deposit"]'], ['mes', '[data-a="income"]'], ['mes', '[data-a="editgroup"]']];
  for (const n of Object.keys(SIZES)) {
    const p = await ctx(n); let min = 99;
    for (const v of VIEWS) { await open(p, v); const m = await measure(p); min = Math.min(min, m.minFont); assert(m.minFont >= 12, `${n} ${v}: texto de ${m.minFont}px (${m.minEl})`); assert.deepStrictEqual(m.small, [], `${n} ${v}: alvo pequeno`); assert(m.over <= 0, `${n} ${v}: rolagem lateral`); }
    for (const [v, sel] of SHEETS) { await open(p, v); await vis(p, sel).click(); await p.waitForSelector('#sheet .modal'); const m = await measure(p); min = Math.min(min, m.minFont); assert(m.minFont >= 12, `${n} folha ${sel}: texto de ${m.minFont}px`); assert.deepStrictEqual(m.small, [], `${n} folha ${sel}: alvo pequeno`); }
    ok(`${n}: menor texto ${min}px; todos os alvos com 44 x 44 nas 5 telas e em ${SHEETS.length} folhas; sem rolagem lateral`);
    await p.context().close();
  }

  /* 2. F6: "Feito" só conclui a tarefa do Aranda ao salvar; "Não gastei" também conclui */
  { const p = await ctx('cel');
    const loose = async () => { await vis(p, '#nav [data-v="planos"]').click(); const t = await p.locator('#main').innerText(); await vis(p, '#nav [data-v="semana"]').click(); return t; };
    await open(p, 'semana'); const f0 = await free(p);
    const row = p.locator('.li', { hasText: 'Cinema com a turma' }); await row.locator('[data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Quanto custou?');
    await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert.strictEqual(await done(p, 'Cinema com a turma'), false, 'fechar a folha não concluiu a tarefa');
    assert(await p.locator('.li', { hasText: 'Cinema com a turma' }).locator('[data-a="pdone"]').count(), 'fechar a folha manteve a tarefa aberta e reservada'); assert.strictEqual(await free(p), f0);
    // a tarefa segue aberta no Aranda simulado: depois de fechar, tirar o custo faz ela voltar para "sem custo"
    await p.locator('.li', { hasText: 'Cinema com a turma' }).locator('[data-a="pdone"]').click(); await p.fill('#e-v', '64,00'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert.strictEqual(await free(p), Math.round((f0 + 70 - 64) * 100) / 100); assert.strictEqual(await done(p, 'Cinema com a turma'), true, 'salvar concluiu a tarefa'); assert(!(await p.locator('#main .card.o5').innerText()).includes('Cinema'));
    // concluída no Aranda: apagar o lançamento devolve o planejado como pendência "Feito no Aranda"
    await p.locator('[data-a="editentry"]', { hasText: 'Cinema com a turma' }).click(); await p.click('[data-a="askdel"]'); assert.strictEqual(await p.locator('#sheet .confirm b').innerText(), 'Apagar este lançamento?'); await p.click('[data-a="delentry"]');
    assert((await p.locator('.banner.warn', { hasText: 'Cinema com a turma' }).innerText()).includes('Feito no Aranda'), 'salvar concluiu a tarefa no Aranda');
    await p.locator('#toast button').click(); // desfaz a exclusão
    ok('F6: abrir "Feito" e fechar não conclui; salvar o valor conclui a tarefa no Aranda');
    await p.context().close(); }
  { // "Não gastei" numa tarefa ainda aberta no Aranda conclui a tarefa (relógio do navegador adiantado 3 dias para ela vencer)
    const p = await ctx('cel'); await open(p, 'planos'); await p.locator('.li', { hasText: 'Levar o carro na revisão' }).locator('[data-a="cost"]').click(); await p.fill('#p-v', '30'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await p.clock.install({ time: new Date(Date.now() + 3 * 864e5) }); await vis(p, '#nav [data-v="semana"]').click(); await vis(p, '[data-a="wk"][data-n="0"], #nav [data-v="semana"]').click();
    const ban = p.locator('.banner.warn', { hasText: 'Levar o carro na revisão' }); assert(await ban.count(), 'pendência vencida aparece'); assert((await ban.innerText()).includes('Era para'));
    assert.strictEqual(await done(p, 'Levar o carro na revisão'), false);
    await ban.locator('[data-a="pskip"]').click(); assert.strictEqual(await done(p, 'Levar o carro na revisão'), true, 'Não gastei concluiu a tarefa'); await vis(p, '#nav [data-v="planos"]').click();
    assert(!(await p.locator('#main').innerText()).includes('Levar o carro na revisão'), 'tarefa concluída no Aranda não volta para a lista de abertas');
    ok('F6: "Não gastei" numa tarefa aberta conclui a tarefa no Aranda'); await p.context().close(); }

  /* 3. F7: desfazer nos quatro tipos, com a mensagem por pelo menos 6 s */
  { const p = await ctx('cel'); const snap = (sel) => p.locator(sel).evaluateAll((els) => els.map((e) => e.outerHTML).join(''));
    const cases = [
      ['lançamento', 'semana', '[data-a="editentry"]', 'delentry', '#main .card:has(h2:text-is("Lançamentos"))', 'Apagar este lançamento?'],
      ['fixa', 'fixas', '[data-a="editfixed"]', 'delfixed', '#main .grid', 'Apagar esta fixa?'],
      ['meta', 'metas', '[data-a="editgoal"]', 'delgoal', '#main .grid', 'Apagar esta meta?'],
      ['grupo', 'mes', '[data-a="editgroup"]', 'delgroup', '#main .chips >> nth=0', 'Apagar este grupo?'],
    ];
    for (const [nome, v, sel, del, area, q] of cases) {
      await open(p, v); const antes = await snap(area); const f0 = v === 'semana' ? await free(p) : null;
      await vis(p, sel).click(); await p.click('[data-a="askdel"]'); assert.strictEqual(await p.locator('#sheet .confirm b').innerText(), q);
      await p.click('[data-a="canceldel"]'); assert(await p.locator('#sheet button[type=submit]').isVisible(), 'Cancelar volta ao Salvar'); await p.click('[data-a="askdel"]'); await p.click(`[data-a="${del}"]`);
      assert.notStrictEqual(await snap(area), antes, `${nome}: saiu da tela`); assert((await toastTxt(p)).includes('Desfazer'));
      await p.waitForTimeout(6200); assert(await p.locator('#toast button').isVisible(), `${nome}: Desfazer visível depois de 6 s`);
      await p.locator('#toast button').click(); assert.strictEqual(await snap(area), antes, `${nome}: voltou idêntico`); if (f0 != null) assert.strictEqual(await free(p), f0);
    }
    ok('F7: lançamento, fixa, meta e grupo: confirmação na folha, "Desfazer" visível por mais de 6 s e item de volta idêntico'); await p.context().close(); }

  /* 4. F8: foco nas folhas */
  for (const n of ['cel', 'pc']) { const p = await ctx(n); await open(p, 'fixas');
    const opener = vis(p, '[data-a="newfixed"]'); await opener.focus(); await p.keyboard.press('Enter'); await p.waitForSelector('#sheet .modal');
    const d = await p.evaluate(() => { const m = document.querySelector('#sheet .modal'); return { role: m.getAttribute('role'), modal: m.getAttribute('aria-modal'), title: document.getElementById(m.getAttribute('aria-labelledby'))?.textContent, first: document.activeElement.id, inert: document.getElementById('app').inert, toast: document.getElementById('toast').getAttribute('role'), fab: document.getElementById('fab').hidden }; });
    assert.deepStrictEqual(d, { role: 'dialog', modal: 'true', title: 'Nova fixa', first: 'f-n', inert: true, toast: 'status', fab: true });
    const total = await p.evaluate(() => [...document.querySelectorAll('#sheet button, #sheet input, #sheet select')].filter((e) => e.offsetParent).length); const seen = new Set();
    for (let i = 0; i < total * 2 + 2; i++) { await p.keyboard.press('Tab'); const w = await p.evaluate(() => ({ in: !!document.activeElement.closest('#sheet'), k: document.activeElement.id || document.activeElement.dataset.a + (document.activeElement.dataset.k || '') + document.activeElement.type })); assert(w.in, `Tab saiu da folha (${w.k})`); seen.add(w.k); }
    assert.strictEqual(seen.size, total, 'Tab passou por todos os controles da folha');
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Shift+Tab'); assert(await p.evaluate(() => !!document.activeElement.closest('#sheet'))); }
    await p.click('#sheet button[type=submit]'); const al = await p.locator('#sheet [role="alert"]').allInnerTexts(); assert.deepStrictEqual(al, ['Informe o nome.', 'Informe o valor.']); assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'f-n');
    if (n === 'cel') await shot(p, 'conferir-validacao-cel');
    await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert.strictEqual(await p.evaluate(() => document.activeElement.dataset.a), 'newfixed', 'foco voltou ao botão de origem'); assert.strictEqual(await p.evaluate(() => document.getElementById('app').inert), false);
    await vis(p, '[data-a="newfixed"]').click(); await p.mouse.click(5, 5); await p.waitForSelector('#sheet', { state: 'hidden' });
    ok(`F8 (${n}): dialog com título, foco no primeiro campo, Tab preso em ${total} controles, Esc e fundo fecham, foco volta ao botão`); await p.context().close(); }

  /* 5. F9 */
  for (const n of ['cel', 'pc']) { const p = await ctx(n);
    // (a) extrato x fixa
    await open(p, 'mes'); const d = await p.evaluate(() => { const t = new Date(), f = (x) => `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`; return [f(t), f(new Date(t.getFullYear(), t.getMonth(), 10))]; });
    const csv = Buffer.from(`Data;Descrição;Valor\n${d[0]};PADARIA EXEMPLO;-18,50\n${d[1]};ACADEMIA EXEMPLO FIT;-120,00\n`);
    await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csv }); await p.waitForSelector('#sheet .modal');
    const linha = p.locator('.imp', { hasText: 'ACADEMIA' }); assert((await linha.innerText()).includes('Marcar Academia como paga')); assert.strictEqual(await linha.locator('select').count(), 0); assert(await linha.locator('[data-a="impnofix"]').count());
    assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 1 item · R$ 18,50 e marcar 1 fixa como paga'); await shot(p, `f9a-extrato-fixa-${n}`);
    await p.click('[data-a="impgo"]'); assert.strictEqual(await toastTxt(p), '1 lançamento importado · 1 fixa marcada como paga');
    await vis(p, '[data-a="go"][data-v="semana"]').click(); const f1 = await free(p); assert.strictEqual(f1, 39.43, 'livre = 57,93 - 18,50 (a fixa não virou gasto)');
    await vis(p, '[data-a="go"][data-v="fixas"]').click(); assert.strictEqual(await p.locator('.li', { hasText: 'Academia' }).locator('.check').getAttribute('aria-checked'), 'true');
    // opção de lançar mesmo assim
    await open(p, 'mes'); await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csv }); await p.waitForSelector('#sheet .modal'); await p.locator('.imp', { hasText: 'ACADEMIA' }).locator('[data-a="impnofix"]').click();
    assert.strictEqual(await p.locator('.imp', { hasText: 'ACADEMIA' }).locator('select').count(), 1); assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 2 itens · R$ 138,50'); await p.keyboard.press('Escape');
    ok(`F9a (${n}): linha casada mostra "Marcar Academia como paga" no lugar do grupo, com "Lançar mesmo assim"; livre 39,43`);
    // (b) vence nesta semana
    await open(p, 'semana'); const f0 = await free(p); const card = p.locator('.card', { hasText: 'Vence nesta semana' }); const li = card.locator('.li', { hasText: 'Luz e internet' });
    await li.locator('[data-a="duetask"]').click(); assert.strictEqual(await toastTxt(p), 'Tarefa “Pagar Luz e internet” criada no Aranda.'); assert((await li.innerText()).includes('tarefa no Aranda')); await shot(p, `f9b-vence-${n}`);
    await li.locator('.check').click(); assert.strictEqual(await li.locator('.check').getAttribute('aria-checked'), 'true'); assert((await li.innerText()).includes('pago')); assert.strictEqual(await free(p), f0, 'pagar fixa não mexe no livre da semana');
    await vis(p, '[data-a="go"][data-v="fixas"]').click(); assert.strictEqual(await p.locator('.li', { hasText: 'Luz e internet' }).locator('.check').getAttribute('aria-checked'), 'true');
    await vis(p, '[data-a="go"][data-v="planos"]').click(); assert(!(await p.locator('#main').innerText()).includes('Pagar Luz'), 'a tarefa de pagar não aparece como tarefa sem custo');
    ok(`F9b (${n}): "Vence nesta semana" marca pago ali mesmo e cria a tarefa "Pagar X" (simulada); livre inalterado (${f0})`);
    // (c) parcelar
    await open(p, 'semana'); await vis(p, '[data-a="add"]').click(); await p.fill('#e-v', '100'); await p.click('[data-a="eparc"]'); await p.fill('#e-q', '3'); await p.click('#sheet button[type=submit]');
    assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['Informe o nome.']); await p.fill('#e-n', 'Fone de ouvido');
    assert(T(await p.locator('#e-ph').innerText()).startsWith('Desta semana sai só a 1ª parcela, de R$ 33,34. As outras 2, de R$ 33,33')); await shot(p, `f9c-parcelar-${n}`);
    await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), 24.59, 'livre = 57,93 - 33,34');
    assert(await p.locator('[data-a="editentry"]', { hasText: 'Fone de ouvido (1 de 3)' }).count());
    await vis(p, '[data-a="go"][data-v="fixas"]').click(); await vis(p, '[data-a="fm"][data-n="1"]').click(); const pr = p.locator('.li', { hasText: 'Fone de ouvido' }); assert((await pr.innerText()).includes('2 de 3')); assert(T(await pr.innerText()).includes('R$ 33,33'));
    ok(`F9c (${n}): R$ 100 em 3 vezes: 33,34 sai da semana (livre 24,59) e a parcela 2 de 3, de 33,33, aparece em Fixas no mês seguinte`);
    // (d) exportar e restaurar
    await open(p, 'mes'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="export"]')]); const file = path.join(shots, `copia-ficticia-${n}.json`); await dl.saveAs(file);
    const copia = JSON.parse(fs.readFileSync(file, 'utf8')); assert.strictEqual(copia.app, 'real'); assert(copia.docs.cfg && copia.docs.fixed);
    await vis(p, '[data-a="go"][data-v="semana"]').click(); const fa = await free(p); await vis(p, '[data-a="add"]').click(); await p.fill('#e-v', '20'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), Math.round((fa - 20) * 100) / 100);
    await vis(p, n === 'pc' ? '#side [data-v="mes"]' : '[data-a="go"][data-v="mes"]').click(); await p.setInputFiles('#bkp', file); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Restaurar esta cópia?'); await shot(p, `f9d-restaurar-${n}`);
    await p.click('#sheet .btn[data-a="close"]'); await vis(p, '[data-a="go"][data-v="semana"]').click(); assert.strictEqual(await free(p), Math.round((fa - 20) * 100) / 100, 'cancelar não restaura');
    await vis(p, n === 'pc' ? '#side [data-v="mes"]' : '[data-a="go"][data-v="mes"]').click(); await p.setInputFiles('#bkp', file); await p.click('[data-a="restorego"]'); assert.strictEqual(await toastTxt(p), 'Cópia restaurada.');
    await vis(p, '[data-a="go"][data-v="semana"]').click(); assert.strictEqual(await free(p), fa, 'restaurar voltou ao livre da cópia');
    await vis(p, n === 'pc' ? '#side [data-v="mes"]' : '[data-a="go"][data-v="mes"]').click(); await p.setInputFiles('#bkp', { name: 'outro.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"outro"}') }); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Não foi possível restaurar'); await p.keyboard.press('Escape');
    const [csvDl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="exportcsv"]')]); assert(/\.csv$/.test(csvDl.suggestedFilename()));
    fs.unlinkSync(file);
    ok(`F9d (${n}): exportar baixa a cópia; restaurar pede confirmação, cancelar não muda nada, confirmar volta o livre para ${fa}; arquivo estranho é recusado`);
    await p.context().close(); }
  { // conta que já é fixa, lançada à mão: o Real pergunta antes de contar duas vezes
    const p = await ctx('cel'); await open(p, 'semana'); const f0 = await free(p); await vis(p, '[data-a="add"]').click(); await p.fill('#e-v', '240'); await p.fill('#e-n', 'Luz'); await p.click('#sheet button[type=submit]');
    assert((await p.locator('#sheet .banner').innerText()).includes('Parece ser a fixa Luz e internet')); await shot(p, 'conferir-fixa-a-mao-cel'); await p.click('[data-a="fixpay"]'); assert.strictEqual(await free(p), f0);
    assert.strictEqual(await p.locator('.card', { hasText: 'Vence nesta semana' }).locator('.check').getAttribute('aria-checked'), 'true'); ok('lançar à mão uma conta que é fixa: pergunta e marca como paga sem contar duas vezes'); await p.context().close(); }

  /* 6. estados difíceis, em 390 px (e o cartão estourado nos dois temas) */
  for (const th of ['light', 'dark']) { const p = await ctx('cel', th); await open(p, 'semana'); await vis(p, '[data-a="add"]').click(); await p.fill('#e-v', '300'); await p.fill('#e-n', 'Conserto do carro'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert(await p.locator('.hero.neg').count()); assert((await p.locator('.hero .sub').innerText()).includes('acima do valor da semana')); assert.strictEqual(await free(p), -242.07); await shot(p, `conferir-estourada-cel-${th}`); await p.context().close(); }
  ok('semana estourada: cartão em --danger-soft com a frase "acima do valor da semana"');
  { const p = await ctx('cel'); await open(p, 'semana', 'demo=vazio'); assert((await p.locator('.hero').innerText()).includes('Quanto entra por mês?')); await shot(p, 'conferir-primeiro-uso-cel');
    for (const [v, txt] of [['planos', 'Nada planejado com custo.'], ['fixas', 'Nenhuma conta neste mês.'], ['metas', 'Nenhuma meta ainda.'], ['mes', 'Informe quanto entra por mês']]) { await open(p, v, 'demo=vazio'); assert((await p.locator('#main').innerText()).includes(txt), `${v}: ${txt}`); await p.screenshot({ path: path.join(shots, `conferir-vazio-${v}-cel.png`), fullPage: false }); }
    await open(p, 'planos', 'demo=vazio'); assert((await p.locator('#main').innerText()).includes('Nenhuma tarefa aberta sem custo.'));
    // seis dígitos e nome de 40 caracteres
    await open(p, 'mes', 'demo=vazio'); await vis(p, '[data-a="income"]').click(); await p.fill('input[data-k="v"]', '600000'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vis(p, '[data-a="go"][data-v="semana"]').click(); const nome = 'Presente de aniversário da tia Margarida'; assert.strictEqual(nome.length, 40);
    await vis(p, '[data-a="add"]').click(); await p.fill('#e-v', '18,90'); await p.fill('#e-n', nome); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vis(p, '[data-a="newplan"]').click(); await p.fill('#p-n', nome); await p.fill('#p-v', '1234,56'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert((await p.locator('.sub').innerText()) !== '', 'ok'); assert(Math.abs(await free(p)) >= 100000, 'livre de seis dígitos');
    const fit = await p.evaluate(() => { const fits = (el) => el.scrollWidth <= el.clientWidth + 1; const big = document.querySelector('.hero .big'), hero = document.querySelector('.hero'); const r = big.getBoundingClientRect(), h = hero.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(big); const t = range.getBoundingClientRect();
      return { big: t.right <= h.right - 20 && t.height < 70, trio: [...document.querySelectorAll('.trio b')].every((x) => { const rr = document.createRange(); rr.selectNodeContents(x); return rr.getBoundingClientRect().right <= x.parentElement.getBoundingClientRect().right + 0.5; }), vals: [...document.querySelectorAll('.val')].every((v) => v.getBoundingClientRect().height < 30), over: document.documentElement.scrollWidth - innerWidth, names: [...document.querySelectorAll('.li .nm')].every((x) => x.getBoundingClientRect().right <= innerWidth - 16) }; });
    assert.deepStrictEqual(fit, { big: true, trio: true, vals: true, over: 0, names: true }); await p.screenshot({ path: path.join(shots, 'conferir-seis-digitos-nome-longo-cel.png'), fullPage: true });
    ok('primeiro uso, listas vazias, nome de 40 caracteres e valor de seis dígitos em 390 px sem quebrar nem cortar'); await p.context().close(); }

  /* 7. microtextos da tabela "Passa a ser" (seção 9) presentes no ?demo */
  { const p = await ctx('cel'); const has = async (v, txts, q = 'demo') => { await open(p, v, q); const t = T(await p.locator('body').innerText()); for (const x of txts) assert(t.includes(x), `${v}: falta "${x}"`); };
    assert(/\+\s*Lançar/.test(await (await open(p, 'semana'), p.locator('#fab').innerText())), 'botão + Lançar');
    await has('semana', ['Por grupo', 'Livre nesta semana', 'Gasto por dia', 'Demonstração com dados fictícios. Nada é salvo.']);
    await open(p, 'semana'); for (let i = 0; i < 3; i++) await vis(p, '[data-a="wk"][data-n="7"]').click(); { const t = await p.locator('#main').innerText(); assert(t.includes('Nada lançado nesta semana.') && t.includes('Nada reservado nesta semana.')); }
    await has('planos', ['Planejar atividade', 'Definir custo', 'Mercado', '2 idas previstas na lista de compras do Manga. O valor de cada uma é uma estimativa.']);
    await has('fixas', ['Nova fixa', 'Pago R$ 1.722,00 · falta R$ 670,00']);
    await has('metas', ['O valor mensal de cada meta sai da renda antes do dinheiro da semana.', 'R$ 300,00 por mês · chega em']);
    await has('mes', ['Mês', 'Conta do mês', 'Ritmo de ', 'a menos do que o previsto até hoje.', 'Confira o que faltou lançar com o arquivo do banco (CSV ou OFX). Ele é lido neste aparelho; só o que você confirmar vira lançamento.', 'O Real organiza o seu dinheiro; não é consultoria financeira nem de investimentos.']);
    assert(!(await p.locator('#main').innerText()).includes('prazo'), 'prazo igual à chegada não aparece');
    await open(p, 'mes'); await p.setInputFiles('#stmt', { name: 'vazio.csv', mimeType: 'text/csv', buffer: Buffer.from('nada aqui\n') }); await p.waitForSelector('#toast:not([hidden])'); assert.strictEqual(await toastTxt(p), 'Nenhum lançamento encontrado nesse arquivo. Tente o CSV ou o OFX do banco.'); await shot(p, 'conferir-mensagem-longa-cel');
    await open(p, 'semana'); await vis(p, '[data-a="wk"][data-n="7"]').click(); assert(await vis(p, '[data-a="wk"][data-n="0"]').innerText() === 'Esta semana'); assert((await p.locator('.eyebrow').innerText()) === 'Próxima semana');
    await open(p, 'planos'); await vis(p, '[data-a="newplan"]').click(); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Nova atividade com custo');
    ok('microtextos da seção 9 encontrados nas telas'); await p.context().close(); }

  await b.close();
  assert.deepStrictEqual(errs, [], 'erros no console'); ok('nenhum erro no console durante todo o roteiro');
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
