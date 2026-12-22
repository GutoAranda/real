// C3, revisão da Bia: o valor prometido em "Como ajeitar" e no pedido de fechar tem de ser o que a outra tela mostra.
// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/conferir-ajeitar-numeros.cjs 4517
// Dados fictícios: renda 3.100 em mês de 31 dias, então cada semana vale 700. Sai com 1 enquanto houver divergência.
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4517, res = [];
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const E = (d, v) => ({ id: `e${d}`, d: `2026-12-${d}`, v, g: 'comida', n: '', t: 'out' });
const of = (d, v) => ({ ini: '2026-11-22', cur: {}, visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, bus: 0, fila: [{ id: '00000000-0000-4000-8000-000000000001', d: `2026-12-${d}`, v, t: 'out', n: 'LOJA EXEMPLO', m: 'grupo', ref: 'conta', tp: 'conta', st: 'ok' }] });
const docs = (entries, x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3100, day: 5 }], ws: 1, market: 0, rules: {}, closes: {}, over: {} }, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] }, ...x, 'm-2026-12': { entries } });
const vale = (s) => { const m = T(s).match(/R\$ ?([\d.]+)/); return m ? Number(m[1].replace(/\./g, '')) : null; };
const confere = (nome, prometido, mostrado) => { const ok = prometido === mostrado; res.push(ok); console.log(`${ok ? 'ok    ' : 'FALHOU'} ${nome}: a frase diz ${prometido}, o número da semana é ${mostrado}`); };
(async () => {
  const b = await chromium.launch();
  const abre = async (d) => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' })).newPage(); await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await p.goto(`http://localhost:${PORT}/?demo=d6#semana`); await p.waitForSelector('#resposta'); await p.evaluate((x) => window.__realDemo.cru(x), d); return p; };
  const semana = async (p, n) => { await p.click('[data-a="conta"]'); await p.click('#conta [data-v="semanas"]'); await p.locator('[data-a="verwk"]').nth(3 - n).click(); await p.waitForSelector('[data-a="wk"][data-n="0"]'); };
  const grande = async (p) => vale(await p.locator('#resposta .big').innerText());
  { // 1. 700 - 660 = 40 livres; 100 do banco sem resposta: passou 60. "Tirar da semana que vem": 700 - 60 = 640.
    const p = await abre(docs([E(21, 660)], { of: of(21, 100) })); await p.click('[data-a="ajeita"]'); const diz = vale(await p.locator('.o[data-t="next"] .d').innerText());
    await p.click('[data-a="ajok"]'); await p.waitForSelector('#resposta'); await semana(p, 1); confere('1. passou por causa do banco, tirar da semana que vem', diz, await grande(p)); }
  { // 2. semana passada: 700 - 600 = 100; 80 do banco sem resposta: 20. O cartão de cima e o pedido de fechar, na mesma tela.
    const p = await abre(docs([E(15, 600)], { of: of(16, 80) })); await semana(p, -1); confere('2. semana passada com gasto do banco sem resposta', vale(await p.locator('#wk-close .t').innerText()), await grande(p)); }
  { // 3. passada passou 50; nesta já saíram 500: sobram 200, e tirando os 50 sobram 150.
    const p = await abre(docs([E(15, 750), E(21, 500)], { of: { ...of(21, 1), fila: [] } })); await p.click('.pede [data-a="ajeita"]'); const diz = vale(await p.locator('.o[data-t="next"] .d').innerText());
    await p.click('[data-a="ajok"]'); await p.waitForSelector('#resposta'); confere('3. "Esta semana fica com", aberta pela semana passada', diz, await grande(p)); }
  const responde = (p, tipo) => p.evaluate((t) => { const d = window.__realDemo.cru; const L = window.__docs, of = { ...L.of, fila: [] }; d({ ...L, of, ...(t === 'gasto' ? { 'm-2026-12': { entries: [...L['m-2026-12'].entries, { id: 'novo', d: L.of.fila[0].d, v: L.of.fila[0].v, g: 'comida', n: '', t: 'out' }] } } : {}) }); }, tipo);
  for (const [t, certo] of [['gasto', 640], ['nao', 700]]) { // 4. a do caso 1, já escolhida, depois de responder: gasto mantém 640; "Não é gasto" sobra 40 e a semana que vem volta a 700.
    const d = docs([E(21, 660)], { of: of(21, 100) }); d.cfg.over = { '2026-12-21': 'next' }; const p = await abre(d); await p.evaluate((x) => { window.__docs = x; }, d); await responde(p, t); await semana(p, 1); confere(`4. semana que vem depois de responder (${t})`, certo, await grande(p)); }
  { // 5. semana que vem com plano de 300; esta passou 50: 700 - 300 - 50 = 350, no cartão e nela.
    const p = await abre(docs([E(21, 750)], { of: { ...of(21, 1), fila: [] }, plan: { items: [{ id: 'p', src: 'livre', name: 'Curso', d: '2026-12-29', v: 300, g: 'outros' }] } })); await p.click('[data-a="ajeita"]'); await p.click('[data-a="ajok"]'); await p.waitForSelector('#resposta');
    const diz = vale((await p.locator('#resposta .sub').innerText()).split('começa')[1]); await semana(p, 1); confere('5. "ela começa com", com plano separado na semana que vem', diz, await grande(p)); }
  { // 6. exemplo D6 depois que a semana vira (22/12 -> 29/12): 155,10 na lista, no cartão de cima, no pedido de fechar, na Semana e no que é levado.
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' })).newPage(); await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await p.goto(`http://localhost:${PORT}/?demo=d6#semana`); await p.waitForSelector('#resposta');
    await p.clock.setFixedTime(new Date('2026-12-29T12:00:00')); await p.click('[data-a="conta"]'); confere('6. D6 virou a semana: pedido na Semana (o banco não trouxe o domingo: "Fechar assim mesmo", D3)', vale(await p.locator('#wk-close .d').innerText()), 155);
    await p.click('#conta [data-v="semanas"]'); const l = p.locator('[data-a="verwk"][data-k="2026-12-21"]'); confere('6. D6: lista de Outras semanas', vale(await l.locator('.num').innerText()), 155); await l.click(); await p.waitForSelector('[data-a="wk"][data-n="0"]');
    confere('6. D6: cartão de cima e pedido de fechar', vale(await p.locator('#wk-close .d').innerText()), await grande(p)); await p.click('#wk-close [data-a="closewk"]'); confere('6. D6: folha de fechar', vale(await p.locator('#sh-t').innerText()), 155);
    const frase = T(await p.locator('#cl-fila').innerText()); const ok = /O valor pode mudar quando você responder\./.test(frase) && !/não está/.test(frase); res.push(ok); console.log(`${ok ? 'ok    ' : 'FALHOU'} 6. D6: frase da folha: ${frase}`);
    await p.click('#sheet [type="submit"]'); confere('6. D6: mensagem do fechamento', vale(await p.locator('#toast').innerText()), 155); await p.click('[data-a="wk"][data-n="0"]'); await p.click('[data-a="conta"]').catch(() => {}); if (!(await p.locator('#ct-veio').count())) await p.click('[data-a="conta"]'); confere('6. D6: levado para esta semana', vale(await p.locator('#ct-veio').innerText()), 155); }
  await b.close(); process.exit(res.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e.message); process.exit(1); });
