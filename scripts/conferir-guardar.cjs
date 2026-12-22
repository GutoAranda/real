// Uso: npm run build && npx vite preview web --port 4517 &  depois  node scripts/conferir-guardar.cjs 4517
// R5-03 na tela, no modo demonstração (dados fictícios, relógio fixo em 21/12/2026): guardar a parcela do mês não muda
// o livre da semana nem o "por mês" da meta, e a folha Guardar não sugere segunda parcela no mesmo mês.
// A regra em si é provada no npm test (web/src/rodada5.test.js); aqui só se confere que a tela usa a regra.
const { chromium } = require('playwright');
const assert = require('assert');
const PORT = process.argv[2] || 4517;
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/R\$\s*/g, 'R$ ').replace(/\s+/g, ' ').trim();
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.clock.install({ time: new Date('2026-12-21T12:00:00') });
  await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#main h1'); await p.waitForTimeout(400);
  const ir = async (v) => { await p.locator(`#nav [data-v="${v}"]`).click(); await p.waitForTimeout(300); };
  const livre = async () => { if (!(await p.locator('#conta').count())) await p.locator('[data-a="conta"]').click(); return T(await p.locator('#ct-livre').innerText()); };
  const cartao = (nome) => p.locator('#main .card', { hasText: nome });
  const sugestao = async (nome) => { await cartao(nome).locator('[data-a="deposit"]').click(); await p.waitForSelector('#sheet #d-v'); return p.inputValue('#d-v'); };
  const fechar = async () => { await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); };
  const antes = await livre(); console.log(`Semana, livre antes de guardar: ${antes}`);
  await ir('metas');
  // Reserva de emergência: a demonstração já tem os R$ 500,00 de dezembro guardados (dia 1). A folha abre vazia.
  const s0 = await sugestao('Reserva de emergência'); console.log(`Guardar em Reserva (parcela de dezembro já guardada): campo "${s0}"`); assert.strictEqual(s0, ''); await fechar();
  // Viagem de julho: 2.400,00 em 8 meses = 300,00 por mês, nada guardado em dezembro. A folha sugere 300,00.
  assert(T(await cartao('Viagem de julho').innerText()).includes('R$ 300 por mês'));
  const s1 = await sugestao('Viagem de julho'); console.log(`Guardar em Viagem (nada guardado em dezembro): campo "${s1}"`); assert.strictEqual(s1, '300,00');
  await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(300);
  const ct = T(await cartao('Viagem de julho').innerText()); console.log(`Cartão da Viagem depois de guardar: ${ct.slice(0, 140)}`);
  assert(ct.includes('R$ 900 '), 'guardado foi de 600 para 900'); assert(ct.includes('R$ 300 por mês'), 'o "por mês" continua 300,00 (antes caía para 262,50)');
  const s2 = await sugestao('Viagem de julho'); console.log(`Guardar em Viagem de novo, no mesmo mês: campo "${s2}"`); assert.strictEqual(s2, '', 'sem segunda parcela'); await fechar();
  await ir('semana'); const depois = await livre(); console.log(`Semana, livre depois de guardar: ${depois}`); assert.strictEqual(depois, antes, 'guardar a parcela não muda o livre da semana');
  // R5-03a: trocar o "Já guardado" na folha Editar meta também não muda o livre (antes: 57,93 -> 66,39 e 300,00 -> 262,50 por mês).
  await p.reload(); await p.waitForSelector('#main h1'); await p.waitForTimeout(400); // a demonstração volta ao começo: Viagem com 600,00
  const a2 = await livre(); assert.strictEqual(a2, antes);
  await ir('metas'); if (!(await cartao('Viagem de julho').locator('[data-a="editgoal"]').count())) await cartao('Viagem de julho').locator('[data-a="abremeta"]').click(); await cartao('Viagem de julho').locator('[data-a="editgoal"]').click(); await p.waitForSelector('#sheet #g-s');
  assert.strictEqual(await p.inputValue('#g-s'), '600,00'); await p.fill('#g-s', '900,00');
  await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(300);
  const ce = T(await cartao('Viagem de julho').innerText()); console.log(`Cartão da Viagem depois de editar o "Já guardado" para 900,00: ${ce.slice(0, 140)}`);
  assert(ce.includes('R$ 900 ') && ce.includes('R$ 300 por mês'), 'o "por mês" continua 300,00');
  const s3 = await sugestao('Viagem de julho'); console.log(`Guardar em Viagem depois da edição: campo "${s3}"`); assert.strictEqual(s3, '', 'a diferença contou como a parcela do mês'); await fechar();
  await ir('semana'); const d2 = await livre(); console.log(`Semana, livre depois de editar o "Já guardado": ${d2}`); assert.strictEqual(d2, antes, 'editar o guardado não muda o livre da semana');
  // Achado 6: zerar o "Já guardado" devolve a sugestão da folha Guardar... aqui volta a 600,00 e a folha sugere os 300,00 de novo.
  await ir('metas'); if (!(await cartao('Viagem de julho').locator('[data-a="editgoal"]').count())) await cartao('Viagem de julho').locator('[data-a="abremeta"]').click(); await cartao('Viagem de julho').locator('[data-a="editgoal"]').click(); await p.waitForSelector('#sheet #g-s'); await p.fill('#g-s', '600,00');
  await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(300);
  const s4 = await sugestao('Viagem de julho'); console.log(`Guardar em Viagem depois de voltar o "Já guardado" a 600,00: campo "${s4}"`); assert.strictEqual(s4, '300,00'); await fechar();
  await ir('semana'); assert.strictEqual(await livre(), antes);
  assert.deepStrictEqual(errs, [], 'sem erro no console');
  await b.close(); console.log('PASSOU: conferir-guardar (10 conferências)');
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
