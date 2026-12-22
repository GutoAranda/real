// C7 (Bia), pendência 24: criar a conta (ou o plano) DEPOIS que o gasto dela já espera em "Esperam você" conta o mesmo gasto duas vezes.
// Uso: npm run build && npx vite preview web --port 4711 &   e depois:  node scripts/conferir-conta-depois-do-banco.cjs 4711
// Renda 3.100 em janeiro de 2027: semana de 700. Gasto do banco de 240 sem resposta: sobram 460. Criada a conta Luz de 240, ela sai do mês:
// vale da semana aberta em diante, 240 / 21 dias x 7 = 80, semana de 620. O gasto do banco é o pagamento dela (se a conta já existisse, `decidir` a
// marcaria como paga sozinha), então não pesa de novo: sobram 620. Antes da correção (e16273a) a tela dizia 380: os mesmos R$ 240 contados duas vezes.
// Plano (decisão C7-01): o app sugere "Parece o plano Luz", então pesa só o gasto do banco até a resposta: 700 - 240 = 460, e não 220. "Ver a conta da
// semana" tem de somar, a lista de Planos não perde o plano, e responder "É o plano" não muda o número. Dados inventados. Sai com 1 se algo não bater.
const { chromium } = require('playwright'); const PORT = process.argv[2] || '4711', T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const docs = { cfg: { income: [{ id: 'i', name: 'Salário', v: 3100, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] },
  of: { ini: '2027-01-01', avi: 1, ate: '2027-01-14T12:00:00.000Z', bus: Date.parse('2027-01-13T12:00:00Z'), cur: {}, fila: [{ id: '00000000-0000-4000-8000-000000000001', d: '2027-01-12', v: 240, t: 'out', n: 'LUZ EXEMPLO', m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok' }], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, 'm-2027-01': { entries: [] }, 'm-2026-12': { entries: [] } };
(async () => { const b = await chromium.launch(); let ruim = 0;
  for (const [tipo, certo] of [['conta', 620], ['plano', 460]]) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' })).newPage(); await p.clock.install({ time: new Date('2027-01-13T10:00:00-03:00') });
    await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate((x) => window.__realDemo.cru(x), docs); await p.waitForTimeout(700);
    const sobra = async () => { await p.evaluate(() => { location.hash = 'semana'; }); await p.waitForTimeout(700); return T(await p.locator('#resposta').innerText()).slice(0, 60); }, vai = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(700); };
    const l = [await sobra()];
    if (tipo === 'conta') { await vai('fixas'); await p.locator('[data-a="newfixed"]:visible').first().click(); await p.fill('#f-n', 'Luz'); await p.fill('#f-v', '240'); await p.fill('#f-d', '12'); } else { await vai('planos'); await p.locator('[data-a="newplan"]:visible').first().click(); await p.waitForTimeout(300); await p.locator('#sheet input[type="text"], #sheet input:not([type])').first().fill('Luz'); await p.locator('#sheet input[inputmode="decimal"]').first().fill('240'); const d = p.locator('#sheet input[type="date"]'); if (await d.count()) await d.first().fill('2027-01-13'); }
    await p.waitForTimeout(600); await p.locator('#sheet [type="submit"]').click(); await p.waitForTimeout(700); l.push(await sobra());
    if (tipo === 'plano') { // a conta aberta soma, o plano segue na lista, e "É o plano" não muda o número
      await p.locator('[data-a="conta"]').click(); await p.waitForTimeout(400); const c = T(await p.locator('#conta dl').innerText()), val = [...c.matchAll(/R\$ ?([\d.]+,\d\d)/g)].map((m) => Number(m[1].replace(/\./g, '').replace(',', '.')));
      const certa = val.length === 4 && val[0] === 700 && val[1] === 0 && val[2] === 240 && val[3] === 460 && !/Separado/.test(c); if (!certa) ruim++; console.log(`${certa ? 'ok' : 'FALHOU'} plano: a conta da semana soma (700 - 0 - 240 = 460, sem linha de separado)\n  ${c}`);
      await vai('planos'); const t = T(await p.locator('#main').innerText()), lista = /Nada separado para esta semana\. 1 plano parece já ter entrado pelo banco e espera você\./.test(t) && /Luz/.test(t); if (!lista) ruim++; console.log(`${lista ? 'ok' : 'FALHOU'} plano: continua na lista de Planos\n  ${t.slice(0, 120)}`);
      await vai('banco'); await p.locator('[data-a="ofabre"]').first().click(); await p.waitForTimeout(500); await p.locator('.pn .btn', { hasText: 'É o plano' }).click(); await p.waitForTimeout(700);
      const s = await sobra(), igual = /Sobram R\$ ?460 /.test(s); if (!igual) ruim++; console.log(`${igual ? 'ok' : 'FALHOU'} plano: responder "É o plano" segue em 460\n  ${s}`);
      const ok = new RegExp(`Sobram R\\$ ?${certo} `).test(l[1]); if (!ok) ruim++; console.log(`${ok ? 'ok' : 'FALHOU'} plano: devia sobrar ${certo}\n  antes: ${l[0]}\n  depois de criar: ${l[1]}`); continue;
    }
    // qualquer lançamento refaz a dúvida (ofRever): R$ 1,00 depois, o número salta para o certo menos 1
    await p.locator('[data-a="add"]:visible').first().click(); await p.fill('#e-v', '1'); await p.waitForTimeout(600); await p.locator('#sheet [type="submit"]').click(); await p.waitForTimeout(700); l.push(await sobra()); await vai('banco'); await p.locator('[data-a="ofabre"]').first().click(); await p.waitForTimeout(700); l.push(T(await p.locator('#main').innerText()).slice(0, 480)); await p.locator('.pn .chip', { hasText: /^Casa$/ }).click(); await p.waitForTimeout(900); l.push(`respondendo Casa: ${await sobra()}`);
    const ok = new RegExp(`Sobram R\\$ ?${certo} `).test(l[1]); if (!ok) ruim++; console.log(`${ok ? 'ok' : 'FALHOU'} ${tipo}: devia sobrar ${certo}\n  antes: ${l[0]}\n  depois de criar: ${l[1]}\n  depois de lançar R$ 1,00: ${l[2]}\n  ${l[3]}\n  ${l[4]}`);
  } await b.close(); process.exit(ruim ? 1 : 0); })().catch((e) => { console.error(e); process.exit(2); });
