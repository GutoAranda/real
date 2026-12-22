// F6-B1 e F6-B2: gasto do banco com o grupo já ensinado e plano da semana com o mesmo valor em OUTRO grupo, ou sem grupo (o custo digitado no Aranda
// nasce sem). O gasto não entra sozinho: vira "É o plano?", e a Semana não conta o dinheiro duas vezes.
// Uso: npm run build && npx vite preview web --port 4712 &   e depois:  node scripts/conferir-plano-e-banco.cjs 4712
// Renda de 3.720 em janeiro de 2027: 840 por semana. Caso 1: gastos de 50 e 180 com o mesmo nome e plano Dentista de 180: 840 - 50 - 180 = 610, antes e
// depois de responder só os 50 (antes da correção: 430). Caso 2: tarefa do Aranda de 8,90 e PADARIA EXEMPLO já ensinada: depois de "Buscar agora", 831,10
// (era 822,20), e "Feito" no plano não conta de novo. Em 390, 820 e 1280 px, claro e escuro. Dados inventados. Sai com 1 se algo não bater.
const { chromium } = require('playwright'); const PORT = process.argv[2] || '4712', OUT = process.argv[3], T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const it = (n, v, p) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, d: '2027-01-12', v, t: 'out', n: 'CLINICA EXEMPLO', m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok', ...(p ? { p } : {}) }); // `p`: o plano que o app sugere, como casarFila guarda
const docs = (plan, fila, rules, of = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3720, day: 5 }], ws: 1, market: 0, rules, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: { items: [] }, goals: { items: [] }, plan: { items: plan },
  of: { ini: '2027-01-01', avi: 1, ate: '2027-01-14T12:00:00.000Z', bus: Date.parse('2027-01-13T12:00:00Z'), cur: {}, fila, visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, ...of }, 'm-2027-01': { entries: [] }, 'm-2026-12': { entries: [] } });
const tarefa = (v) => ({ id: 'ar-7', src: 'aranda', ref: 7, name: 'Tarefa do Aranda', d: '2027-01-14', v });
(async () => { const b = await chromium.launch(); let ruim = 0; const say = (ok, m) => { if (!ok) ruim++; console.log(`${ok ? 'ok' : 'FALHOU'} ${m}`); };
  for (const [w, h] of [[390, 844], [820, 1180], [1280, 800]]) for (const tema of ['light', 'dark']) {
    const onde = `${w} ${tema}`, abre = async (d) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => say(false, `${onde}: erro na página: ${e.message}`)); await p.clock.install({ time: new Date('2027-01-13T10:00:00-03:00') }); await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate((x) => window.__realDemo.cru(x), d); await p.waitForTimeout(500); return p; };
    const vai = async (p, x) => { await p.evaluate((y) => { location.hash = y; }, x); await p.waitForTimeout(600); };
    /** O livre exato, em "Ver a conta da semana" (última linha), e se a conta soma. */
    const conta = async (p) => { await vai(p, 'semana'); await p.locator('[data-a="conta"]').click(); await p.waitForTimeout(400); const v = [...T(await p.locator('#conta dl').innerText()).matchAll(/([−-] ?)?R\$ ?([\d.]+,\d\d)/g)].map((m) => (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.'))); await p.locator('[data-a="conta"]').click(); const fim = v.at(-1); return { fim, soma: Math.abs(v.slice(0, -1).reduce((a, x) => a + x, 0) - fim) < 0.005 }; };
    const abreLinha = async (p, re) => { await vai(p, 'banco'); await p.locator('[data-a="ofabre"]').filter({ hasText: re }).first().click(); await p.waitForTimeout(500); return T(await p.locator('.pn').first().innerText()); };
    const bate = async (p, certo, m) => { const c = await conta(p); say(Math.abs(c.fim - certo) < 0.005 && c.soma, `${onde}: ${m}: sobram ${c.fim} (certo: ${certo}) e a conta soma`); };
    for (const [nome, plano] of [['plano de outro grupo', { id: 'p', src: 'livre', name: 'Dentista', d: '2027-01-14', v: 180, g: 'lazer' }], ['plano sem grupo', { ...tarefa(180), name: 'Dentista' }]]) {
      const p = await abre(docs([plano], [it(1, 50), it(2, 180, plano.id)], {})); await bate(p, 610, `${nome}, antes de responder`);
      await abreLinha(p, /50,00|R\$ ?50\b/); await p.locator('.pn .chip', { hasText: /^Saúde$/ }).click(); await p.waitForTimeout(700); await bate(p, 610, `${nome}, depois de responder só os 50`);
      const t = await abreLinha(p, /180/); say(/É o plano “Dentista”\?/.test(t), `${onde}: ${nome}: a linha de 180 pergunta "${t.slice(0, 40)}"`); if (OUT) await p.screenshot({ path: `${OUT}/e-o-plano-${w}-${tema}.png`, fullPage: true });
      await p.locator('.pn .btn', { hasText: 'É o plano' }).click(); await p.waitForTimeout(700); await bate(p, 610, `${nome}, respondendo "É o plano"`); await p.context().close();
    }
    const p = await abre(docs([tarefa(8.9)], [], { 'padaria exemplo': 'comida' }, { ini: '2027-01-11', ate: '', bus: 0 }));
    const sem = await abre(docs([], [], { 'padaria exemplo': 'comida' }, { ini: '2027-01-11', ate: '', bus: 0 })); // a mesma busca sem o plano: o número certo é o mesmo, porque o gasto É o plano
    for (const x of [p, sem]) { await vai(x, 'bancos'); await x.locator('[data-a="ofbusca"]').click(); await x.waitForTimeout(1500); }
    const certo = (await conta(sem)).fim; await bate(p, certo, 'custo do Aranda de 8,90 e padaria ensinada, depois de "Buscar agora"'); await sem.context().close();
    await vai(p, 'separado'); await p.locator('[data-a="pdone"]').first().click(); await p.waitForTimeout(500); await p.locator('#sheet [type="submit"]').click(); await p.waitForTimeout(800); await bate(p, certo, '"Feito" no plano não conta o gasto de novo'); await p.context().close();
  }
  await b.close(); console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0); })().catch((e) => { console.error(e); process.exit(2); });
