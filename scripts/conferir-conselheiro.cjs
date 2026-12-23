// Avisos do Real na tela (DESIGN.md, seção 16): os cinco avisos, os números contra os da própria tela, os botões, o foco, o silêncio, Ajustes e dois aparelhos.
// Uso: npm run build && npx vite preview web --port 4631 &  depois  node scripts/conferir-conselheiro.cjs 4631 [pasta das capturas]
// Dados inventados. Nada sai para a internet: o que não é localhost é respondido aqui ou recusado. A semana que fecha é a de 4 a 10/01/2027.
const { chromium } = require('playwright'), assert = require('assert'), fs = require('fs'), path = require('path');
const P = process.argv[2] || 4631, OUT = process.argv[3] || '', T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(), W = '2027-01-04';
const mais = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10), num = (s) => +s.replace(/\./g, '');
const ANTES = [1, 2, 3, 4].map((i) => mais(W, -7 * i)), LONGO = 'Viagem de férias com a família toda para a praia em julho 27', fecha = (l) => Object.fromEntries(l.map((k) => [k, { to: 'zero', v: 0, at: mais(k, 7) }]));
/** gastos: [semana que fecha, e as 4 anteriores]; m: o que mais muda. */
const docs = (gastos, m = {}) => {
  const es = [...gastos.flatMap((v, i) => (v ? [{ id: `e${i}`, d: mais(W, -7 * i), v, g: m.g || 'casa', t: 'out', n: '' }] : [])), ...(m.entries || [])], o = {
    cfg: { income: [{ id: 'i', name: 'Renda', v: 3100, day: 5 }], ws: 1, market: 0, rules: {}, semc: 1, groups: [{ id: 'comida', name: m.nome || 'Comer fora', c: '--g2' }, { id: 'casa', name: 'Casa', c: '--g1' }], closes: { ...fecha(ANTES), ...m.closes } },
    fixed: { items: m.fixed || [] }, goals: { items: m.goals || [] }, plan: { items: m.plan || [] }, of: {}, 'm-2027-02': { entries: [] } };
  for (const ym of ['2026-12', '2027-01']) o[`m-${ym}`] = { entries: es.filter((e) => e.d.startsWith(ym)) };
  return o;
};
const FECHADA = { [W]: { to: 'zero', v: 0, at: '2027-01-11' } }, conta = (x) => ({ id: 'c', kind: 'conta', name: 'Geladeira', v: 150, day: 15, first: '2026-01', off: false, paid: {}, ...x });
const CASOS = {
  aperto: { hoje: '2027-01-11', d: docs([750, 760, 0, 720, 0]), txt: /Três das últimas quatro semanas passaram do valor\. Quer rever/ },
  grupo: { hoje: '2027-01-11', d: docs([210, 140, 140, 140, 140], { g: 'comida' }), txt: /Comer fora: R\$ 210 na semana passada\. Nas quatro anteriores, a média foi R\$ 140\./ },
  sobra: { hoje: '2027-01-11', d: docs([612.5, 600, 600, 710, 600], { goals: [{ id: 'g', name: LONGO, target: 3000, saved: 1250, pm: 0, due: '' }] }), txt: /Terceira semana seguida com sobra\. Se guardar estes R\$ 87 na meta .*, faltam R\$ 1\.663\./ },
  contas: { hoje: '2027-01-15', d: docs([3070], { closes: FECHADA, fixed: [conta({ day: 19 })] }), txt: /Faltam R\$ 120 para fechar as contas do mês\. Falta pagar Geladeira, R\$ 150, na terça\./ },
  rapida: { hoje: '2027-01-13', d: docs([0], { closes: FECHADA, entries: [{ id: 'x', d: '2027-01-12', v: 560, g: 'casa', t: 'out', n: '' }], plan: [{ id: 'p', src: 'livre', name: 'Cinema', d: '2027-01-16', v: 40, g: 'casa' }] }), txt: /Já foram R\$ 560 dos R\$ 700 da semana, e R\$ 40 estão separados para planos\. Restam R\$ 100 até domingo, uns R\$ 20 por dia\./ },
};
const TELAS = { cel: [390, 844], tab: [820, 1180], pc: [1280, 900] }, feitas = [];
(async () => {
  const b = await chromium.launch(), erros = [];
  const pagina = async (caso, tam = 'cel', tema = 'light', d = caso.d) => {
    const c = await b.newContext({ viewport: { width: TELAS[tam][0], height: TELAS[tam][1] }, colorScheme: tema, deviceScaleFactor: OUT ? 2 : 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await c.newPage();
    p.setDefaultTimeout(8000); p.on('pageerror', (e) => erros.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
    await p.clock.install({ time: new Date(`${caso.hoje}T10:00:00-03:00`) }); await p.goto(`http://localhost:${P}/?demo#semana`); await p.waitForSelector('#main h1', { state: 'attached' });
    await p.evaluate((x) => window.__realDemo.cru(x), d); return p;
  };
  const vai = async (p, h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForFunction((x) => location.hash === `#${x}`, h); await p.waitForTimeout(120); };
  const texto = async (p, s = '#main') => T(await p.locator(s).innerText()), foco = (p) => p.evaluate(() => document.activeElement?.dataset?.a || document.activeElement?.id || document.activeElement?.tagName);
  /** Nada sai da largura, botão com 44 px ou mais, contraste 4,5:1 no aviso e nada fixo por cima dele depois de rolar até ele. */
  const mede = (p, sel, nome) => p.evaluate(([s, n]) => {
    const f = [], el = document.querySelector(s); if (document.documentElement.scrollWidth > innerWidth) f.push('rolagem lateral'); el.scrollIntoView({ block: 'center' });
    const cor = (x) => (x.match(/[\d.]+/g) || []).map(Number), lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const fundo = (e) => { for (let x = e; x; x = x.parentElement) { const c = cor(getComputedStyle(x).backgroundColor); if (c.length === 3 || c[3] === 1) return c.slice(0, 3); } return [255, 255, 255]; }; let min = 99;
    for (const x of [el, ...el.querySelectorAll('*')]) {
      if (x.closest('.vh') || ![...x.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
      const a = lum(cor(getComputedStyle(x).color).slice(0, 3)), c = lum(fundo(x)), k = (Math.max(a, c) + .05) / (Math.min(a, c) + .05); min = Math.min(min, k); if (k < 4.5) f.push(`contraste ${k.toFixed(2)} em ${x.textContent.slice(0, 30)}`);
    }
    for (const x of el.querySelectorAll('button')) { const r = x.getBoundingClientRect(); if (r.height < 43.9) f.push(`botão de ${r.height} px: ${x.textContent}`); if (r.top >= 0 && r.bottom <= innerHeight) { const y = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (y !== x && !x.contains(y)) f.push(`coberto: ${x.textContent}`); } }
    return { n, f, min: +min.toFixed(2) };
  }, [sel, nome]);
  let menor = 99; const medido = async (p, sel, nome) => { const r = await mede(p, sel, nome); assert.deepEqual(r.f, [], `${nome}: ${r.f}`); menor = Math.min(menor, r.min); };
  const foto = async (p, nome) => { assert.ok(await p.locator('#toast').isHidden(), `mensagem por cima em ${nome}`); if (!OUT) return; const t = p.viewportSize(); await p.setViewportSize({ width: t.width, height: Math.max(t.height, await p.evaluate(() => document.documentElement.scrollHeight)) }); /* a tela inteira, sem a barra por cima */ await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: path.join(OUT, `${nome}.png`) }); await p.setViewportSize(t); feitas.push(nome); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  // 1) Os cinco, nos três tamanhos e dois temas; a linha "não avisa mais" nos dois lugares; Ajustes.
  const umaTela = async (tam, tema) => {
    for (const [k, c] of Object.entries(CASOS)) {
      const p = await pagina(c, tam, tema), n = `${k}-${tam}-${tema}`; await p.waitForSelector('.cons').catch(async () => assert.fail(`${n}: sem aviso. ${(await texto(p)).slice(0, 400)}`)); assert.match(await texto(p, '.cons'), c.txt, n); assert.equal(await p.locator('.cons').count(), 1, n);
      await medido(p, '.cons', n); await foto(p, n);
      if (k === 'rapida' || k === 'aperto') { await p.click('[data-a=avnao]'); await medido(p, '.doneline', `${n} desligado`); await foto(p, `${k}-desligado-${tam}-${tema}`); await vai(p, 'ajustes'); await p.click('[data-a=avisos]'); await medido(p, '#aj-avisos', `ajustes-${n}`); if (k === 'rapida') await foto(p, `ajustes-${tam}-${tema}`); }
      await p.context().close();
    }
  };
  await Promise.all(Object.keys(TELAS).flatMap((t) => ['light', 'dark'].map((m) => umaTela(t, m))));
  console.log(`ok: cinco avisos, linha de desligado e Ajustes em 3 tamanhos e 2 temas; menor contraste ${menor}:1`);

  // 2) Os números do aviso são os da tela.
  let p = await pagina(CASOS.rapida), a = await texto(p, '.cons'), r = await texto(p, '#resposta'); await p.click('[data-a=conta]'); let v = await texto(p, '#conta');
  assert.equal(a.match(/Restam R\$ ([\d.]+)/)[1], r.match(/R\$ ?([\d.]+)/)[1]); assert.equal(a.match(/uns R\$ ([\d.]+)/)[1], r.match(/uns R\$ ([\d.]+)/)[1]);
  assert.match(v, /Você já gastou − R\$ 560,00/); assert.match(v, /Dinheiro da semana R\$ 700,00/); assert.match(v, /Separado para 1 plano − R\$ 40,00/); await p.context().close();
  p = await pagina(CASOS.contas); a = await texto(p, '.cons'); await vai(p, 'mes'); v = await texto(p); console.log(`   Mês: ${v.slice(0, 330)}`); assert.ok(v.includes(`R$ ${a.match(/Faltam R\$ ([\d.]+)/)[1]}`), v); await vai(p, 'fixas'); assert.match(await texto(p), /Geladeira.*R\$ 150/); await p.context().close();
  p = await pagina(CASOS.sobra); a = await texto(p, '.cons'); const card = await texto(p, '#wk-close'), s = a.match(/estes R\$ ([\d.]+)/)[1]; assert.equal(card.match(/sobrou R\$ ([\d.]+)/)[1], s); await vai(p, 'metas'); v = await texto(p);
  assert.ok(v.includes('1.250') && v.includes('3.000'), v); assert.equal(num(a.match(/faltam R\$ ([\d.]+)/)[1]), 3000 - 1250 - num(s)); await p.context().close();
  p = await pagina(CASOS.grupo); const g = []; for (let i = 0; i < 5; i++) { await p.click('[data-a=wk][data-n="-7"]').catch(async () => { await p.evaluate((k) => { const x = document.createElement('button'); x.dataset.a = 'verwk'; x.dataset.k = k; document.querySelector('#main').append(x); x.click(); }, W); }); if (!(await p.locator('#conta').count())) await p.click('[data-a=conta]'); g.push(num((await texto(p, '#conta')).match(/Você já gastou − R\$ ([\d.]+)/)[1])); }
  assert.deepEqual(g, [210, 140, 140, 140, 140]); await p.context().close(); console.log('ok: os números do aviso são os do cartão de cima, de "Ver a conta", do Mês, de Contas e de Metas');

  // 3) Botões e foco, pelo teclado.
  p = await pagina(CASOS.rapida); await p.focus('[data-a=avnao]'); await p.keyboard.press('Enter'); assert.match(await texto(p, '.doneline'), /O Real não avisa mais sobre semana indo rápido\. Dá para religar em Ajustes\. ?Desfazer/); assert.equal(await foco(p), 'avvolta');
  await p.keyboard.press('Enter'); assert.equal(await foco(p), 'avok'); assert.match(await texto(p, '.cons'), CASOS.rapida.txt); await p.keyboard.press('Enter'); assert.equal(await p.locator('.cons,.doneline').count(), 0); assert.equal(await foco(p), 'conta');
  await vai(p, 'mes'); await vai(p, 'semana'); assert.equal(await p.locator('.cons').count(), 0, 'visto não volta'); await p.context().close();
  p = await pagina(CASOS.aperto); await p.focus('[data-a=avok]'); await p.keyboard.press('Enter'); assert.equal(await p.locator('.cons').count(), 0); assert.ok(await p.evaluate(() => document.activeElement === document.querySelector('#wk-close .acts button'))); await p.context().close();
  p = await pagina(CASOS.aperto); await p.click('[data-a=avnao]'); await vai(p, 'ajustes'); assert.match(await texto(p), /Avisos do Real 1 desligado/); await p.click('[data-a=avisos]'); await p.click('[data-a=avliga]'); assert.equal(await foco(p), 'av-aperto'); await p.clock.runFor(200); await p.waitForFunction(() => document.querySelector('#av-fala').textContent === 'Semanas apertadas: ligado de novo.'); assert.match(await texto(p), /Avisos do Real todos ligados/);
  await vai(p, 'semana'); assert.equal(await p.locator('.cons,.doneline').count(), 0, 'desligar conta como visto e a linha some ao sair'); await p.context().close();
  p = await pagina(CASOS.sobra); await p.click('[data-a=levawk]'); assert.equal(await p.locator('.cons,#wk-close').count(), 0); await p.click('#toast button'); await p.waitForSelector('#wk-close'); assert.equal(await p.locator('.cons').count(), 0, 'reaberta não avisa de novo'); await p.context().close();
  console.log('ok: Entendi, Não avisar mais, Desfazer, Religar e Levar; foco no lugar certo pelo teclado');

  // 4) Silêncio, um por vez e texto do dono escapado.
  const nada = async (nome, c, d) => { const q = await pagina(c, 'cel', 'light', d); assert.equal(await q.locator('.cons').count(), 0, nome); await q.context().close(); }, clone = (o) => JSON.parse(JSON.stringify(o));
  let d = clone(CASOS.aperto.d); delete d.cfg.closes[ANTES[3]]; await nada('3 semanas fechadas', CASOS.aperto, d);
  d = clone(CASOS.rapida.d); d.of = { ini: '2027-01-01', ate: '2027-01-11T10:00:00-03:00', fila: [], cur: {}, visto: {} }; await nada('banco atrasado', CASOS.rapida, d);
  d = clone(CASOS.rapida.d); d.of = { ini: '2027-01-01', ate: '2027-01-13T09:00:00-03:00', fila: [{ id: 'q', d: '2027-01-12', v: 5, n: 'Loja Exemplo', m: 'grupo', t: 'out' }], cur: {}, visto: {} }; await nada('resposta pendente', CASOS.rapida, d);
  d = clone(CASOS.rapida.d); d.cfg.semc = 0; let q = await pagina(CASOS.rapida, 'cel', 'light', d); assert.ok(await q.locator('#pd-contas').count()); assert.equal(await q.locator('.cons').count(), 0, 'pedido à vista'); await q.click('[data-a=semcontas]'); assert.equal(await q.locator('.cons').count(), 1, 'esperar não gastou o limite'); await q.context().close();
  d = clone(CASOS.grupo.d); d.cfg.groups[0].name = '<img src=x onerror=alert(1)>'; q = await pagina(CASOS.grupo, 'cel', 'light', d); assert.equal(await q.locator('#main img').count(), 0); assert.match(await texto(q, '.cons'), /<img src=x/); await q.context().close();
  console.log('ok: quieto com 3 semanas, banco atrasado, resposta pendente e pedido à vista; nome de grupo escapado');

  // 5) Dois aparelhos, com uma conta de mentira em memória.
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), user = { id: 'u-ficticio', aud: 'authenticated', role: 'authenticated', email: 'pessoa@exemplo.test' }, jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`;
  const tab = new Map(Object.entries(CASOS.rapida.d).map(([id, data]) => [id, { id, data, updated_at: '2027-01-13T08:00:00+00:00' }])), fora = new Set();
  const rede = async (rt, dev) => {
    const rq = rt.request(), u = new URL(rq.url()), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, json = (status, x) => rt.fulfill({ status, contentType: 'application/json', headers: H, body: JSON.stringify(x) });
    if (u.hostname === 'localhost') return rt.continue(); if (fora.has(dev)) return rt.abort('internetdisconnected'); if (rq.method() === 'OPTIONS') return rt.fulfill({ status: 200, headers: H });
    if (u.pathname.startsWith('/auth/v1/token')) return json(200, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'r', user }); if (u.pathname.startsWith('/auth/v1/')) return json(200, user);
    if (/\/(todos|manga_docs)$/.test(u.pathname)) return json(200, []); if (!u.pathname.endsWith('/real_docs')) return rt.abort();
    const eq = (k) => (u.searchParams.get(k) || '').replace(/^eq\./, ''), id = eq('id');
    if (rq.method() === 'GET') { await new Promise((ok) => setTimeout(ok, id ? 0 : 500)); return json(200, id ? (tab.has(id) ? [tab.get(id)] : []) : [...tab.values()]); }
    const x = rq.postDataJSON(), alvo = id || x.id, at = x.updated_at.replace('Z', '+00:00'); if (rq.method() === 'PATCH' && tab.get(id)?.updated_at !== eq('updated_at')) return json(200, []);
    tab.set(alvo, { id: alvo, data: x.data, updated_at: at }); return json(rq.method() === 'POST' ? 201 : 200, [{ id: alvo }]);
  };
  const abre = async (dev) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }); await c.route('**/*', (x) => rede(x, dev)); const w = await c.newPage(); w.setDefaultTimeout(9000); w.on('pageerror', (e) => erros.push(String(e))); await w.clock.install({ time: new Date('2027-01-13T10:00:00-03:00') });
    await w.addInitScript(() => { window.__viu = 0; new MutationObserver(() => { if (document.querySelector('.cons')) window.__viu++; }).observe(document, { childList: true, subtree: true }); });
    await w.goto(`http://localhost:${P}/`); await w.fill('#lg-e', user.email); await w.fill('#lg-p', 'senha-ficticia'); await w.click('form[data-f=login] button[type=submit]'); return w;
  };
  const marcas = () => tab.get('cfg').data.avisos || [], ate = async (f, m) => { for (let i = 0; i < 60; i++) { if (f()) return; await new Promise((ok) => setTimeout(ok, 100)); } assert.fail(m); }, acorda = (w) => w.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const A = await abre('A'); await A.waitForSelector('.cons'); await ate(() => marcas().some((m) => m.t === 'rapida'), 'a marca de mostrado foi para a conta');
  const B = await abre('B'); await B.waitForSelector('.cons'); await A.click('[data-a=avok]'); await ate(() => marcas().some((m) => m.v === 1), '"Entendi" foi para a conta'); await acorda(B); await B.waitForFunction(() => !document.querySelector('.cons'));
  const C = await abre('C'); await C.waitForSelector('#resposta'); await C.waitForTimeout(1500); assert.equal(await C.evaluate(() => window.__viu), 0, 'visto em outro aparelho não pisca ao abrir');
  await A.reload(); await A.waitForSelector('#resposta'); await A.waitForTimeout(1200); assert.equal(await A.evaluate(() => window.__viu), 0, 'recarregar não pisca');
  assert.ok(!/R\$|Restam|semana indo/i.test(JSON.stringify(marcas())), 'só marcas');
  console.log(`ok: dois aparelhos: visto em um some no outro e não pisca ao abrir; na conta: ${JSON.stringify(marcas())}`);
  tab.get('cfg').data.avisos = []; tab.get('cfg').updated_at = '2027-01-13T14:00:00+00:00';
  // Sem rede não dá para entrar; quem já estava dentro abre com a cópia do aparelho.
  const D = await abre('E'); await D.waitForSelector('.cons'); fora.add('E'); await D.reload(); await D.waitForSelector('.cons', { timeout: 15000 }); console.log('ok: sem rede, o aviso à vista continua aparecendo com a cópia do aparelho');

  if (OUT) { const f = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); for (const t of Object.keys(TELAS)) for (const m of ['light', 'dark']) { const l = feitas.filter((n) => n.endsWith(`-${t}-${m}`)); await f.setContent(`<body style="margin:12px;background:#777;display:grid;grid-template-columns:repeat(${t === 'pc' ? 3 : 4},1fr);gap:12px;align-items:start;font:14px sans-serif">${l.map((n) => `<div>${n}<img style="width:100%;display:block" src="data:image/png;base64,${fs.readFileSync(path.join(OUT, `${n}.png`)).toString('base64')}"></div>`).join('')}`); await f.screenshot({ path: path.join(OUT, `folha-${t}-${m}.png`), fullPage: true }); } }
  const reais = erros.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)); assert.deepEqual(reais, []); await b.close(); console.log('PASSOU');
})().catch((e) => { console.error('FALHOU', e.message); process.exit(1); });
