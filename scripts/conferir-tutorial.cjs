// Primeiro acesso (DESIGN.md, seção 17): as quatro telas, as perguntas, o valor da semana, quando aparece, dois aparelhos, teclado e o que fica guardado.
// Uso: npm run build && npx vite preview web --port 4641 &  depois  node scripts/conferir-tutorial.cjs 4641 [pasta das capturas]
// Dados inventados e conta de mentira em memória: nada sai para a internet. Hoje é quarta, 23/12/2026: com 3.100 por mês a semana vale 3100 / 31 x 7 = 700.
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path');
const P = process.argv[2] || 4641, OUT = process.argv[3] || '', T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const TAM = { cel: [390, 844], tab: [820, 1180], pc: [1280, 900], min: [360, 640] }, LONGO = '<img src=x onerror=alert(1)> Aluguel do apartamento novo, n 12'.slice(0, 60);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), user = { id: 'u-ficticio', aud: 'authenticated', role: 'authenticated', email: 'pessoa@exemplo.test' }, jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`;
const TITULOS = ['O Real mostra quanto você pode gastar nesta semana.', 'O banco traz os gastos. Você confere as dúvidas.', 'Seu papel: responder as dúvidas, fechar a semana e decidir o que fazer com a sobra.', 'Seus dados são seus.'];
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, erros = [], sono = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Uma conta de mentira. docs: o que já está nela; espera: quanto a primeira leitura demora; shop: a lista do Manga. */
const conta = (docs = {}, { espera = 0, shop = [] } = {}) => ({ t: new Map(Object.entries(docs).map(([id, data]) => [id, { id, data, updated_at: '2026-12-20T08:00:00+00:00' }])), espera, shop, fora: false });
async function rede(rt, c) {
  const rq = rt.request(), u = new URL(rq.url()), json = (status, x) => rt.fulfill({ status, contentType: 'application/json', headers: H, body: JSON.stringify(x) }).catch(() => {});
  if (u.hostname === 'localhost') return rt.continue(); if (rq.method() === 'OPTIONS') return rt.fulfill({ status: 200, headers: H });
  if (u.pathname.startsWith('/auth/v1/token')) return json(200, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user }); if (u.pathname.startsWith('/auth/v1/')) return json(200, user);
  if (u.pathname.endsWith('/todos')) return json(200, []); if (u.pathname.endsWith('/manga_docs')) return json(200, c.shop.length ? [{ data: { items: c.shop } }] : []); if (!u.pathname.endsWith('/real_docs')) return rt.abort();
  const eq = (k) => (u.searchParams.get(k) || '').replace(/^eq\./, ''), id = eq('id');
  if (rq.method() === 'GET') { if (!id && c.espera) await (typeof c.espera === 'number' ? sono(c.espera) : c.espera); return json(200, id ? (c.t.has(id) ? [c.t.get(id)] : []) : [...c.t.values()]); }
  const x = rq.postDataJSON(), alvo = id || x.id; if (rq.method() === 'PATCH' && c.t.get(id)?.updated_at !== eq('updated_at')) return json(200, []);
  c.t.set(alvo, { id: alvo, data: x.data, updated_at: x.updated_at.replace('Z', '+00:00') }); return json(rq.method() === 'POST' ? 201 : 200, [{ id: alvo }]);
}
(async () => {
  const b = await chromium.launch();
  const abre = async (c, tam = 'cel', tema = 'light') => {
    const x = await b.newContext({ viewport: { width: TAM[tam][0], height: TAM[tam][1] }, colorScheme: tema, deviceScaleFactor: OUT ? 2 : 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block' }); await x.route('**/*', (r) => rede(r, c)); const p = await x.newPage();
    p.setDefaultTimeout(8000); p.on('pageerror', (e) => erros.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); }); await p.clock.install({ time: new Date('2026-12-23T10:00:00-03:00') });
    await p.addInitScript(() => { window.__tut = 0; new MutationObserver(() => { if (document.querySelector('.tut')) window.__tut++; }).observe(document, { childList: true, subtree: true }); });
    await p.goto(`http://localhost:${P}/`); await p.fill('#lg-e', user.email); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); return p;
  };
  const texto = async (p, s = '#main') => T(await p.locator(s).innerText()), tit = (p) => texto(p, '#main h1'), foco = (p) => p.evaluate(() => (document.activeElement.tagName === 'H1' ? 'H1' : document.activeElement.dataset.a || document.activeElement.id || document.activeElement.tagName));
  const viu = (p) => p.evaluate(() => window.__tut), ate = async (f, m) => { for (let i = 0; i < 60; i++) { if (await f()) return; await sono(100); } assert.fail(m); }, valor = async (p) => { await p.waitForSelector('#resposta'); return (await texto(p, '#resposta')).match(/R\$ ?([\d.]+)/)[1]; };
  const toca = async (p, a) => { await sono(520); /* a guarda de toque duplo */ await p.click(`#main [data-a=${a}]`); }, renda = async (p, v = '3100') => { await p.waitForSelector('#pr-v'); await p.fill('#pr-v', v); await p.keyboard.press('Enter'); }, tela1 = (p) => p.waitForSelector('.tut');
  const acorda = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))), tutNaConta = (c) => c.t.get('cfg')?.data.tut === 1;
  let menor = 99;
  const mede = async (p, nome, cabe = false) => {
    const r = await p.evaluate((cabe) => {
      const f = [], main = document.querySelector('#main'); if (document.documentElement.scrollWidth > innerWidth) f.push('rolagem lateral'); if (cabe && document.documentElement.scrollHeight > innerHeight + 1) f.push(`não cabe: ${document.documentElement.scrollHeight} em ${innerHeight}`);
      const cor = (x) => (x.match(/[\d.]+/g) || []).map(Number), lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const fundo = (e) => { for (let x = e; x; x = x.parentElement) { const c = cor(getComputedStyle(x).backgroundColor); if (c.length === 3 || c[3] === 1) return c.slice(0, 3); } return [255, 255, 255]; }; let min = 99;
      for (const x of main.querySelectorAll('*')) { if (x.closest('.vh') || ![...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue; const a = lum(cor(getComputedStyle(x).color).slice(0, 3)), c = lum(fundo(x)), k = (Math.max(a, c) + .05) / (Math.min(a, c) + .05); min = Math.min(min, k); if (k < 4.5) f.push(`contraste ${k.toFixed(2)}: ${x.textContent.slice(0, 30)}`); }
      for (const x of main.querySelectorAll('button')) { x.scrollIntoView({ block: 'nearest' }); const r = x.getBoundingClientRect(), y = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (r.height < 43.9 && !x.matches('p .link')) f.push(`${r.height} px: ${x.textContent}`); if (y !== x && !x.contains(y)) f.push(`coberto: ${x.textContent}`); }
      if (document.querySelector('.tut')) for (const s of ['#nav', '#side']) if (document.querySelector(s).offsetParent !== null || document.querySelector(s).getClientRects().length) f.push(`${s} à vista`); scrollTo(0, 0); return { f, min };
    }, cabe); assert.deepEqual(r.f, [], `${nome}: ${r.f}`); menor = Math.min(menor, r.min);
  };
  const foto = async (p, nome) => { assert.ok(await p.locator('#toast').isHidden(), `mensagem por cima em ${nome}`); if (OUT) { await p.mouse.move(2, 2); await p.evaluate(() => document.activeElement?.blur()); await p.screenshot({ path: path.join(OUT, `${nome}.png`), fullPage: true }); } };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const poe = async (p, nome, v, dia) => { await toca(p, 'newfixed'); await p.fill('#f-n', nome); await p.fill('#f-v', v); await p.fill('#f-d', dia); await p.locator('#sheet [type=submit]').click(); await p.waitForSelector('#sheet', { state: 'hidden' }); };

  // 1) Todas as telas, nos tamanhos e temas; com uma conta de 310 a semana vale (3100 - 310) / 31 x 7 = 630.
  const passeio = async (tam, tema) => {
    const c = conta(), p = await abre(c, tam, tema), q = `${tam}-${tema}`; await tela1(p);
    for (let i = 1; i <= 4; i++) { assert.equal(await tit(p), TITULOS[i - 1]); assert.match(await texto(p), new RegExp(`Exemplo, com valores inventados.*${i} de 4`)); await mede(p, `${q} tela ${i}`, true); await foto(p, `${i}-${q}`); await toca(p, i < 4 ? 'tutmais' : 'tutfim'); }
    await p.waitForSelector('#pr-v'); await mede(p, `${q} renda`); await foto(p, `5-${q}`); await renda(p); assert.equal(await tit(p), 'Quais contas vencem todo mês?'); await mede(p, `${q} contas`); await foto(p, `6-${q}`);
    await poe(p, tam === 'min' ? LONGO : 'Aluguel', '310', '28'); assert.match(await texto(p), /dia 28 R\$ 310 Nova conta Continuar/); assert.equal(await p.locator('#main img').count(), 0); await mede(p, `${q} contas com lista`); await foto(p, `7-${q}`);
    await toca(p, 'pcontas'); assert.equal(await tit(p), 'Quer ligar o banco?'); await mede(p, `${q} banco`); await foto(p, `8-${q}`); await toca(p, 'pfim'); assert.equal(await valor(p), '630'); await foto(p, `9-${q}`);
    await p.evaluate(() => { location.hash = 'ajustes'; }); await p.waitForSelector('[data-a=tutabre]'); await toca(p, 'tutabre'); assert.match(await texto(p), /^Real Fechar/); await mede(p, `${q} rever`, true); await p.context().close();
  };
  await Promise.all([...['cel', 'tab', 'pc'].flatMap((t) => ['light', 'dark'].map((m) => [t, m])), ['min', 'light']].map((x) => passeio(...x)));
  console.log(`ok: quatro telas, renda, contas, banco e Semana em 360, 390, 820 e 1280 px; 700 sem conta, 630 com uma conta de 310; menor contraste ${menor.toFixed(2)}:1`);

  await Promise.all([
    (async () => { // 2) só com o teclado, do começo ao fim
      const c = conta(), p = await abre(c), tecla = (k) => p.keyboard.press(k), tab = async (...as) => { for (const a of as) { await tecla('Tab'); assert.equal(await foco(p), a); } }; await tela1(p); await p.focus('.tut h1');
      await tecla('Shift+Tab'); assert.equal(await foco(p), 'tutsai'); await tab('tutmais'); await tecla('Enter'); assert.equal(await foco(p), 'H1'); await tab('tutvolta', 'tutmais'); await tecla('Space'); await tab('tutvolta'); await tecla('Enter'); assert.equal(await tit(p), TITULOS[1]); assert.equal(await foco(p), 'H1');
      await tab('tutvolta', 'tutmais'); await tecla('Enter'); await tab('tutvolta', 'tutmais'); await tecla('Enter'); await tab('tutvolta', 'tutfim'); await tecla('Enter'); assert.equal(await foco(p), 'H1'); await tab('pr-v'); await p.keyboard.type('3100'); await tecla('Enter');
      assert.equal(await foco(p), 'H1'); await tab('newfixed'); await tecla('Enter'); await p.waitForSelector('#sheet .modal'); await p.keyboard.type('Aluguel'); await p.focus('#f-v'); await p.keyboard.type('310'); await p.focus('#f-d'); await p.keyboard.type('28'); await tecla('Enter'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.equal(await foco(p), 'newfixed');
      await tab('pcontas'); await tecla('Enter'); assert.equal(await foco(p), 'H1'); await tab('pbanco', 'pfim'); await tecla('Enter'); assert.equal(await valor(p), '630'); await p.context().close(); console.log('ok: do começo ao fim só com o teclado, com o foco no título a cada tela');
    })(),
    (async () => { // 3) pulando; o que fica guardado; dois aparelhos
      const c = conta(), A = await abre(c), B = await abre(c); await tela1(A); await tela1(B); const vazios = () => [...c.t.values()].filter((r) => r.id !== 'cfg').every((r) => ['fixed', 'goals', 'plan'].includes(r.id) && !r.data.items.length); await sono(700); assert.ok(!c.t.has('cfg') && vazios(), `ver o tutorial não grava nada: ${JSON.stringify([...c.t.values()])}`); /* as três listas vazias o Real já mandava ao abrir */ await toca(B, 'tutmais'); await A.keyboard.press('Escape'); await A.waitForSelector('#pr-v'); await ate(() => tutNaConta(c), 'pular não chegou à conta');
      const cfg = c.t.get('cfg').data; assert.deepEqual([vazios(), cfg.tut, cfg.income], [true, 1, []]);
      await acorda(B); await B.waitForSelector('#pr-v'); const C = await abre(c); await C.waitForSelector('#pr-v'); assert.equal(await viu(C), 0, 'aparelho novo não vê o tutorial pulado no outro');
      await A.reload(); await A.waitForSelector('#pr-v'); assert.equal(await viu(A), 0, 'pulou e fechou: volta direto na renda'); await renda(A); await toca(A, 'pcontas'); await toca(A, 'pfim'); assert.equal(await valor(A), '700'); assert.match(await texto(A), /Faltam as contas do mês/);
      await ate(() => c.t.get('cfg').data.income.length === 1, 'renda não chegou'); await acorda(B); assert.equal(await valor(B), '700'); await acorda(C); assert.equal(await valor(C), '700');
      const tudo = JSON.stringify([...c.t.values()]) + await A.evaluate(() => JSON.stringify(localStorage)); assert.doesNotMatch(tudo, /Exemplo|exemplo-01|62[.,]4|38[.,]9|414/); assert.ok(vazios()); assert.deepEqual(c.t.get('cfg').data.income.map((i) => i.v), [3100]); for (const x of [A, B, C]) await x.context().close(); console.log('ok: pulando, 700; pular vale no outro aparelho, aberto ou novo; na conta só a marca de visto e a renda');
    })(),
    (async () => { // 4) fechou no meio
      const c = conta(), p = await abre(c); await tela1(p); await toca(p, 'tutmais'); await p.reload(); await tela1(p); assert.equal(await tit(p), TITULOS[0]); await p.locator('[data-a=tutmais]').dblclick(); assert.equal(await tit(p), TITULOS[1], 'toque duplo anda uma tela só'); await toca(p, 'tutsai'); await renda(p); await p.waitForSelector('[data-a=pcontas]'); await ate(() => c.t.get('cfg')?.data.income.length === 1, 'renda');
      await p.reload(); assert.equal(await valor(p), '700'); assert.equal(await viu(p), 0, 'fechou nas contas: na volta, a Semana'); await p.context().close();
      const d = conta(), q = await abre(d); await tela1(q); await toca(q, 'tutsai'); await renda(q); await toca(q, 'pcontas'); await toca(q, 'pbanco'); await q.waitForFunction(() => location.hash === '#bancos'); assert.match(await texto(q), /^Semana Ligar o banco/); await toca(q, 'volta'); assert.equal(await valor(q), '700'); await q.context().close(); console.log('ok: fechou no meio, toque duplo e a volta de "Ligar o banco" para a Semana');
    })(),
    (async () => { // 5) conta com dados: nunca sozinho, nem com a conta lenta, muda ou com algo ilegível
      const renda1 = { income: [{ id: 'i', name: 'Renda', v: 3100, day: 5 }] }, so = { fixed: { items: [{ id: 'c', kind: 'conta', name: 'Luz', v: 100, day: 28, first: '2026-01', off: false, paid: {} }] } };
      let p = await abre(conta({ cfg: renda1 }, { espera: 3000 })); await sono(1200); assert.match(await texto(p), /Buscando os seus dados/); assert.equal(await valor(p), '700'); assert.equal(await viu(p), 0, 'conta lenta'); await p.context().close();
      let solta; const c = conta({ cfg: renda1 }, { espera: new Promise((ok) => { solta = ok; }) }); p = await abre(c); await p.waitForSelector('.first'); await sono(500); await p.clock.runFor(10500); await p.waitForSelector('[data-a=buscaconta]'); assert.equal(await viu(p), 0, 'conta que não responde'); c.espera = 0; await p.click('[data-a=buscaconta]'); assert.equal(await valor(p), '700'); solta(); await sono(300); assert.equal(await viu(p), 0); await p.context().close();
      for (const [n, d] of Object.entries({ 'só contas': so, 'gasto antigo': { 'm-2026-03': { entries: [{ id: 'e', d: '2026-03-02', v: 5, g: 'casa', t: 'out', n: '' }] } }, 'renda apagada': { cfg: { income: [], del: { i: 1 } } }, ilegível: { fixed: { items: 'x' } } })) { p = await abre(conta(d)); await p.waitForSelector('#pr-v'); await sono(400); assert.equal(await viu(p), 0, n); await p.context().close(); }
      p = await abre(conta({}, { shop: [{ name: 'x', when: '2026-12-26', done: false }] })); await tela1(p); await sono(800); assert.equal(await tit(p), TITULOS[0], 'quem já usa o Manga também vê'); await p.context().close(); console.log('ok: conta com dados nunca vê sozinha (lenta, sem resposta, só contas, gasto antigo, renda apagada, algo ilegível); quem já usa o Manga vê');
    })(),
    (async () => { // 6) rever por Ajustes
      const c = conta({ cfg: { income: [{ id: 'i', name: 'Renda', v: 3100, day: 5 }] } }), p = await abre(c); await valor(p); await sono(900); const antes = JSON.stringify([...c.t.values()]), vai = async () => { await p.focus('[data-a=tutabre]'); await p.keyboard.press('Enter'); await p.waitForSelector('.tut'); assert.equal(await foco(p), 'H1'); }, volta = async (n) => { await p.waitForSelector('[data-a=tutabre]'); await ate(async () => (await foco(p)) === 'tutabre', `foco na linha: ${n}`); assert.match(await texto(p), /Como o Real funciona quatro telas curtas/); };
      await p.evaluate(() => { location.hash = 'ajustes'; }); await p.waitForSelector('[data-a=tutabre]'); await vai(); await p.keyboard.press('Escape'); await volta('Esc'); await sono(650); await vai(); await p.click('[data-a=tutsai]'); await volta('Fechar de cima'); await sono(650); await vai(); for (let i = 0; i < 3; i++) await toca(p, 'tutmais'); assert.equal(await texto(p, '.pe'), '4 de 4 Voltar Fechar'); await toca(p, 'tutfim'); await volta('Fechar de baixo'); await sono(650); await vai(); await p.goBack(); await volta('voltar do navegador');
      await sono(800); assert.equal(JSON.stringify([...c.t.values()]), antes, 'rever não muda a conta'); await p.context().close(); console.log('ok: rever por Ajustes, os três jeitos de fechar, foco na linha e nada gravado');
    })(),
  ]);
  if (OUT) { const f = await (await b.newContext({ viewport: { width: 1700, height: 900 } })).newPage(); for (const t of ['cel', 'tab', 'pc']) for (const m of ['light', 'dark']) { await f.setContent(`<body style="margin:12px;background:#777;display:grid;grid-template-columns:repeat(${t === 'pc' ? 3 : 5},1fr);gap:12px;align-items:start">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `<img style="width:100%" src="data:image/png;base64,${fs.readFileSync(path.join(OUT, `${i}-${t}-${m}.png`)).toString('base64')}">`).join('')}`); await f.screenshot({ path: path.join(OUT, `folha-${t}-${m}.png`), fullPage: true }); } }
  assert.deepEqual(erros.filter((e) => !/Failed to load resource/.test(e)), []); await b.close(); console.log('PASSOU');
})().catch((e) => { console.error('FALHOU', e.message, (e.stack || '').split('\n').filter((l) => l.includes('conferir-tutorial')).slice(0, 4).join('\n')); process.exit(1); });
