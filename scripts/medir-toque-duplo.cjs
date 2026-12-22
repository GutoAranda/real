// Medição (R5-06): a guarda de toque duplo (web/src/app.js, GUARD: 500 ms e 30 px em volta do toque que fechou a folha)
// atrapalha lançar duas vezes seguidas, agora que o "Lançar" fica no meio da barra de baixo, debaixo do "Salvar"?
// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/medir-toque-duplo.cjs 4517
// Só mede e imprime: não muda nada e não falha por causa do resultado. Modo demonstração, dados fictícios.
const { chromium } = require('playwright');
const PORT = process.argv[2] || 4517;
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[360, 740], [390, 844], [820, 1180]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', hasTouch: true }); const p = await c.newPage();
    const abre = async () => { await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.reload(); await p.waitForSelector('#nav [data-a="add"]'); await p.waitForTimeout(700); };
    await abre(); const L = await p.locator('#nav [data-a="add"]').boundingBox(); await p.click('#nav [data-a="add"]'); await p.waitForSelector('#sheet .modal'); const S = await p.locator('#sheet button[type=submit]').boundingBox();
    const cx = (r) => r.x + r.width / 2, cy = (r) => r.y + r.height / 2, dist = Math.hypot(cx(S) - cx(L), cy(S) - cy(L));
    // que parte da largura do "Salvar" fica a menos de 30 px de algum ponto do "Lançar" (quem tocou ali e desce o dedo até o Lançar pode cair na guarda)
    console.log(`\n${w} px: Salvar ${Math.round(S.width)} x ${Math.round(S.height)} com centro em (${Math.round(cx(S))}, ${Math.round(cy(S))}); Lançar ${Math.round(L.width)} x ${Math.round(L.height)} com centro em (${Math.round(cx(L))}, ${Math.round(cy(L))}); distância entre os centros: ${Math.round(dist)} px (a guarda vale até 30 px)`);
    for (const [nome, alvo] of [['segundo toque no centro do Lançar', { x: cx(L), y: cy(L) }], ['segundo toque no mesmo ponto do Salvar', null]]) {
      const linha = [];
      for (const ms of [100, 200, 300, 400, 450, 550, 700]) {
        await abre(); await p.click('#nav [data-a="add"]'); await p.waitForSelector('#sheet .modal'); await p.fill('#e-v', '5');
        const s = await p.locator('#sheet button[type=submit]').boundingBox(), a = { x: cx(s), y: cy(s) }, z = alvo || a;
        await p.mouse.click(a.x, a.y); await p.waitForTimeout(ms); await p.mouse.click(z.x, z.y); await p.waitForTimeout(200);
        linha.push(`${ms} ms: ${(await p.locator('#sheet .modal').count()) ? 'abriu' : 'ENGOLIDO'}`);
      }
      console.log(`  Salvar tocado no centro, ${nome} -> ${linha.join(' | ')}`);
    }
    await c.close();
  }
  await b.close();
})().catch((e) => { console.error('Não deu para medir:', e.message); process.exit(1); });
