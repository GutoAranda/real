// C5 (revisão da Bia): contas refeitas à mão e ataques à tela "Do banco" e ao fechar da segunda. Dados inventados, na demonstração.
// Uso: npm run build && npx vite preview web --port 4983 &   e depois:  node scripts/conferir-revisao-c5.cjs 4983 [pasta das capturas]
// Renda de R$ 3.100,00 em janeiro de 2027 (31 dias): R$ 100,00 por dia, semana inteira de R$ 700,00. Hoje: quarta, 13/01/2027.
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const PORT = process.argv[2] || '4983', OUT = process.argv[3] || path.join(__dirname, '..', 'shots', 'calmo-app', 'revisao-c5'); fs.mkdirSync(OUT, { recursive: true });
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(), id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const F = (n, d, v, desc, m = 'grupo', x = {}) => ({ id: id(n), d, v, t: 'out', n: desc, m, ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok', ...x });
const E = (i, d, v, x = {}) => ({ id: i, d, v, g: 'compras', n: 'Loja', t: 'out', ...x });
const docs = ({ fila = [], ent = [], ini = '2027-01-01', ate = '2027-01-13', closes = { '2027-01-04': { to: 'zero', at: '2027-01-11', v: 0 } }, renda = 3100, fixed = [] } = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: renda, day: 5 }], ws: 1, market: 0, rules: {}, closes }, fixed: { items: fixed }, goals: { items: [] }, plan: { items: [] },
  of: { ini, avi: 1, ate: `${ate}T12:00:00.000Z`, bus: Date.parse('2027-01-13T12:00:00Z'), cur: {}, fila, visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, 'm-2027-01': { entries: ent }, 'm-2026-12': { entries: [] } });
(async () => {
  const b = await chromium.launch(); const res = new Map();
  const ok = (c, m, veio = '') => { const r = res.get(m) || { bom: 0, ruim: 0, veio: '' }; if (c) r.bom++; else { r.ruim++; r.veio = veio; } res.set(m, r); };
  for (const [w, h] of [[360, 740], [390, 844], [820, 1180], [1280, 800]]) for (const tema of ['light', 'dark']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: tema, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', (e) => ok(false, 'nenhum erro na página nem no console', e.message)); p.on('console', (m) => { if (m.type() === 'error') ok(false, 'nenhum erro na página nem no console', m.text()); });
    await p.clock.install({ time: new Date('2027-01-13T10:00:00-03:00') });
    const abre = async (q, dia = '2027-01-13') => { await p.clock.setSystemTime(new Date(`${dia}T10:00:00-03:00`)); await p.goto('about:blank'); await p.goto(`http://localhost:${PORT}/?${q}`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.clock.runFor(500); };
    const passa = () => p.clock.runFor(800), cru = async (d) => { await p.evaluate((x) => window.__realDemo.cru(x), d); await passa(); }, vai = async (x) => { await p.evaluate((y) => { location.hash = y; }, x); await p.waitForTimeout(60); await passa(); };
    const main = async () => T(await p.locator('#main').innerText()), cartao = async () => T(await p.locator('#resposta').innerText()), linha = (n) => p.locator(`[data-a="ofabre"][data-id="${id(n)}"]`);
    const foto = async (n) => { const x = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll('#main .num, #main .nm, #main .chip, #main .btn, #main .big')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length]); ok(x[0] <= x[1] && !x[2], 'nada passa da largura da janela', `${n} ${w}px: ${x}`); await p.screenshot({ path: path.join(OUT, `${n}-${w}-${tema}.png`), fullPage: true }); };
    // 1. demonstração, 22/12/2026. Semana: 7/31 de (6200 - 2392 contas - 500 - 300 metas) = 679,23; Academia +4,90 em 11 dias: 7/11 = 3,12; 676,11 + 80 - 293,80 - 8,90 - 385 = 68,41
    await abre('demo&banco=ligado#semana', '2026-12-22'); ok(/Sobram R\$ ?68 /.test(await cartao()), '1 semana com o banco ligado: sobram R$ 68 (68,41)', await cartao());
    // depois da busca: 68,41 - 14,30 (padaria) - 89,90 (livraria) - 56,40 (luz acima do normal) = -92,19, "Passou R$ 93"
    await vai('bancos'); await p.locator('[data-a="ofbusca"]').click(); await passa(); await vai('semana'); ok(/Passou R\$ ?93\b/.test(await cartao()), '1 depois da busca: passou R$ 93 (92,19)', await cartao()); await foto('1-estourada');
    await p.locator('[data-a="ajeita"]').first().click(); await passa(); await foto('1-ajeitar');
    // 2. dia trocado para antes do início da busca: o gasto não pode sumir quando o dono responde outra linha
    await abre('demo#semana'); await cru(docs({ ini: '2027-01-11', fila: [F(1, '2027-01-11', 50, 'LOJA A EXEMPLO'), F(2, '2027-01-12', 30, 'LOJA B EXEMPLO')] })); await vai('banco');
    await linha(1).click(); await passa(); await p.locator('.pn [data-a="ofdia"][data-n="-1"]').click(); await passa(); await linha(1).click(); await passa(); await linha(2).click(); await passa(); await p.locator('.pn .chip', { hasText: 'Compras' }).click(); await passa();
    ok((await linha(1).count()) === 1, '2 gasto com o dia trocado para antes do início da busca continua na lista', await main()); await foto('2-sumiu');
    // 3. "possível duplicado" que muda de dia deixa de ser duplicado: 700 - 50 = 650
    await cru(docs({ ent: [E('m', '2027-01-07', 50)], fila: [F(4, '2027-01-10', 50, 'LOJA D EXEMPLO', 'dup')] })); await vai('banco'); await linha(4).click(); await passa(); await p.locator('.pn [data-a="ofdia"][data-n="1"]').click(); await passa(); const perg = T(await p.locator('.pn').innerText()); await vai('semana');
    ok(/Sobram R\$ ?650 /.test(await cartao()), '3 trocar o dia de um possível duplicado refaz o peso dele: sobram R$ 650', `${await cartao()} | painel: ${perg.slice(0, 90)}`); await foto('3-peso');
    // 3b. o contrário: o dia trocado passa a bater com um lançamento do dono; 700 - 50 (dono) - 0 = 650
    await cru(docs({ ent: [E('m', '2027-01-11', 50)], closes: {}, ini: '2027-01-01', fila: [F(5, '2027-01-13', 50, 'LOJA E EXEMPLO', 'grupo', { nd: 1 })] })); await vai('semana'); ok(/Sobram R\$ ?600 /.test(await cartao()), '3b dois gastos diferentes de R$ 50: sobram R$ 600', await cartao());
    // 4. dia trocado de um lançamento que entrou: 700 - 40 = 660; no domingo 10/01, 700
    await cru(docs({ ent: [E('of-x', '2027-01-11', 40, { of: id(6), ofa: 1, n: 'PADARIA EXEMPLO' })] })); await vai('semana'); ok(/Sobram R\$ ?660 /.test(await cartao()), '4 gasto de segunda conta nesta semana: R$ 660', await cartao());
    await vai('banco'); await linha(6).click(); await passa(); await p.locator('.pn [data-a="ofdia"][data-n="-1"]').click(); await passa(); await vai('semana'); ok(/Sobram R\$ ?700 /.test(await cartao()), '4 com o dia no domingo, sai desta semana: R$ 700', await cartao());
    // 5. seis dígitos e nome longo. (310000/31) x 7 = 70.000; renda de 1.550.000: 350.000 - 123.456,78 = 226.543,22
    const nome = 'SUPERMERCADO DE NOME MUITO COMPRIDO EXEMPLO SEMESPACOSEMESPACOSEMESPACOSEMESPACO'; await cru(docs({ renda: 1550000, fila: [F(7, '2027-01-12', 123456.78, nome)] })); await vai('semana'); ok(/Sobram R\$ ?226\.543 /.test(await cartao()), '5 seis dígitos: sobram R$ 226.543', await cartao()); await foto('5-semana');
    await vai('banco'); await linha(7).click(); await passa(); await foto('5-banco'); await p.locator('.pn .chip', { hasText: 'Não é gasto' }).click(); await passa(); await foto('5-feito'); await vai('semana'); ok(/Sobram R\$ ?350\.000 /.test(await cartao()), '5 "Não é gasto" devolve os R$ 123.456,78: R$ 350.000', await cartao());
    // 6. semana passada (4 a 10/01) e D3: 700 - 750 = passou 50
    const v = { ent: [E('p', '2027-01-06', 750)], closes: {} };
    for (const [dia, ate, re, bot, n] of [['2027-01-11', '2027-01-10', /fecha hoje Esperando o banco trazer o domingo/, 0, 'segunda, banco até sábado: espera'], ['2027-01-11', '2027-01-11', /A semana passada passou R\$ ?50/, 2, 'segunda, banco até domingo: pode fechar'], ['2027-01-12', '2027-01-10', /ainda não trouxe o domingo.*passou R\$ ?50/, 3, 'terça, banco até sábado: Fechar assim mesmo']]) {
      await abre('demo#semana', dia); await cru(docs({ ...v, ate })); const t = T(await p.locator('#wk-close').innerText()), k = await p.locator('#wk-close button').count(); ok(re.test(t) && k === bot, `6 ${n}`, `${k} botões: ${t}`); await foto(`6-${dia.slice(8)}-${ate.slice(8)}`); }
    // tirar desta semana: 700 - 50 = 650, antes e depois de fechar
    await p.locator('#wk-close [data-a="ajeita"]').click(); await passa(); await p.locator('[data-a="ajopt"][data-t="next"]').click(); await passa(); await p.locator('[data-a="ajok"]').click(); await passa(); await vai('semana'); ok(/Sobram R\$ ?650 /.test(await cartao()), '6 "Tirar desta semana": sobram R$ 650', await cartao());
    await p.locator('#wk-close [data-a="fechawk"]').dblclick(); await passa(); ok(/Sobram R\$ ?650 /.test(await cartao()), '6 depois de fechar, com toque duplo: segue R$ 650', await cartao());
    // 7. primeiro uso vazio
    await abre('demo=vazio#semana'); ok(/Quanto entra por mês/.test(await main()), '7 primeiro uso pergunta só a renda'); await foto('7-vazio'); await vai('banco'); ok(/O banco não está ligado/.test(await main()), '7 Do banco sem banco explica', await main()); await foto('7-banco');
    await abre('demo#semana'); await cru(docs()); await vai('banco'); ok(/Tudo conferido/.test(await main()), '7 banco ligado e sem nada', await main()); await foto('7-banco-sem-nada');
    ok(true, 'nenhum erro na página nem no console'); await p.context().close();
  }
  await b.close(); let ruim = 0; for (const [m, r] of res) { if (r.ruim) ruim++; console.log(`${r.ruim ? 'FALHOU' : 'ok    '} ${m} (${r.bom} de ${r.bom + r.ruim})${r.ruim ? `\n         veio: ${r.veio.slice(0, 420)}` : ''}`); }
  console.log(ruim ? `FALHOU: ${ruim}` : 'PASSOU'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
