// Caso aberto (item 1 de PENDENCIAS.md): o gasto do banco entra sozinho e o plano do mesmo valor chega DEPOIS. Hoje: 831,10 vira 822,20, sem pergunta. Só informa.
// Uso: node entregas/calmo/projetos/F-fecho-plano-depois.cjs <porta>   (OUT=<pasta da captura>)
const { chromium } = require('playwright'); const PORT = process.argv[2] || '4712', OUT = process.argv[3], T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
const it = (n, v, p) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, d: '2027-01-12', v, t: 'out', n: 'CLINICA EXEMPLO', m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok', ...(p ? { p } : {}) }); // `p`: o plano que o app sugere, como casarFila guarda
const docs = (plan, fila, rules, of = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3720, day: 5 }], ws: 1, market: 0, rules, closes: { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } } }, fixed: { items: [] }, goals: { items: [] }, plan: { items: plan },
  of: { ini: '2027-01-01', avi: 1, ate: '2027-01-14T12:00:00.000Z', bus: Date.parse('2027-01-13T12:00:00Z'), cur: {}, fila, visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, ...of }, 'm-2027-01': { entries: [] }, 'm-2026-12': { entries: [] } });
const tarefa = (v) => ({ id: 'ar-7', src: 'aranda', ref: 7, name: 'Tarefa do Aranda', d: '2027-01-14', v });
(async () => { const b = await chromium.launch(); let ruim = 0; const say = (ok, m) => { if (!ok) ruim++; console.log(`${ok ? 'ok' : 'FALHOU'} ${m}`); };
  for (const [w, h] of [[390, 844]]) for (const tema of ['light']) {
    const onde = `${w} ${tema}`, abre = async (d) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, colorScheme: tema, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => say(false, `${onde}: erro na página: ${e.message}`)); await p.clock.install({ time: new Date('2027-01-13T10:00:00-03:00') }); await p.goto(`http://localhost:${PORT}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate((x) => window.__realDemo.cru(x), d); await p.waitForTimeout(500); return p; };
    const vai = async (p, x) => { await p.evaluate((y) => { location.hash = y; }, x); await p.waitForTimeout(600); };
    /** O livre exato, em "Ver a conta da semana" (última linha), e se a conta soma. */
    const conta = async (p) => { await vai(p, 'semana'); await p.locator('[data-a="conta"]').click(); await p.waitForTimeout(400); const v = [...T(await p.locator('#conta dl').innerText()).matchAll(/([−-] ?)?R\$ ?([\d.]+,\d\d)/g)].map((m) => (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.'))); await p.locator('[data-a="conta"]').click(); const fim = v.at(-1); return { fim, soma: Math.abs(v.slice(0, -1).reduce((a, x) => a + x, 0) - fim) < 0.005 }; };
    const abreLinha = async (p, re) => { await vai(p, 'banco'); await p.locator('[data-a="ofabre"]').filter({ hasText: re }).first().click(); await p.waitForTimeout(500); return T(await p.locator('.pn').first().innerText()); };
    const bate = async (p, certo, m) => { const c = await conta(p); say(Math.abs(c.fim - certo) < 0.005 && c.soma, `${onde}: ${m}: sobram ${c.fim} (certo: ${certo}) e a conta soma`); };
    const p = await abre(docs([], [], { 'padaria exemplo': 'comida' }, { ini: '2027-01-11', ate: '', bus: 0 }));
    await vai(p, 'bancos'); await p.locator('[data-a="ofbusca"]').click(); await p.waitForTimeout(1500); const a = (await conta(p)).fim;
    await vai(p, 'planos'); await p.locator('[data-a="newplan"]').first().click(); await p.waitForTimeout(400); await p.fill('#p-n', 'Pao da padaria'); await p.fill('#p-v', '8,90'); await p.fill('#p-d', process.env.DIA || '2027-01-14'); await p.locator('#sheet [type="submit"]').click(); await p.waitForTimeout(1200);
    const d = (await conta(p)).fim; await p.locator('[data-a="conta"]').click(); console.log(onde, 'antes do plano', a, '| depois do plano', d, '| dif', (a - d).toFixed(2)); console.log(T(await p.locator('#main').innerText()).slice(0, 900));
    await p.screenshot({ path: (process.env.OUT || '/tmp') + '/inversa-' + w + '-' + tema + '.png', fullPage: true });
    await vai(p, 'banco'); console.log('DO BANCO:', T(await p.locator('#main').innerText()).slice(0, 700)); await p.context().close();
  }
  await b.close(); })().catch((e) => { console.error(e); process.exit(2); });
