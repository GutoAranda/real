// Léo, revisão da R5-04 (commit 2382e06, build de 83f4443): três abas, aba sem rede, aba que não responde e a aba do botão que
// regrava a cópia do aparelho ao voltar ao foco. Conta fictícia, banco de mentira em memória; nada sai para a internet.
// Uso: npm run build && npx vite preview web --port 4991 &   depois   node entregas/rodada-5/seguranca-privacidade/R5-04-abas.cjs 4991
// "Aba SURDA" simula a aba congelada pelo navegador: os avisos entre abas (BroadcastChannel) ficam na fila até ela acordar.
// É simulação: os temporizadores da aba continuam rodando. O congelamento de verdade (Page.setWebLifecycleState do Chromium
// sem tela) não segurou os avisos, então não serviu de prova. Cada cenário imprime o que viu; não há assert: é roteiro de
// investigação. O que deve virar teste está em S2 (2 s), S8, S9 e S10.
const { chromium } = require('playwright');
const PORT = process.argv[2];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sessao = (uid) => ({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${uid}`, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: 'b@exemplo.test' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function cenario(nome, fn) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const table = new Map(); const st = { semRede: false };
  await ctx.route('**/*', async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.hostname === 'localhost') return route.continue();
    if (st.semTudo) return route.abort('internetdisconnected');
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (url.pathname.startsWith('/auth/v1/token')) return json(200, sessao('u-b'));
    if (url.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' }, body: '' });
    if (url.pathname.startsWith('/auth/v1/')) return json(200, sessao('u-b').user);
    if (url.pathname === '/rest/v1/todos' || url.pathname === '/rest/v1/manga_docs') return json(200, []);
    if (url.pathname !== '/rest/v1/real_docs') return route.abort();
    const q = url.searchParams, eq = (k) => ((q.get(k) || '').startsWith('eq.') ? q.get(k).slice(3) : null), id = eq('id'), seen = eq('updated_at');
    if (st.semTudo) return route.abort('internetdisconnected');
    if (st.semRede && req.method() !== 'GET') return route.abort('internetdisconnected');
    if (req.method() === 'GET') return json(200, id ? (table.has(id) ? [table.get(id)] : []) : [...table.values()]);
    const body = req.postDataJSON();
    if (req.method() === 'POST') { if (table.has(body.id) && !(req.headers().prefer || '').includes('merge-duplicates')) return json(409, { code: '23505', message: 'duplicate key' }); table.set(body.id, { id: body.id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); return json(201, []); }
    if (req.method() === 'PATCH') { const row = table.get(id); if (!row || row.updated_at !== seen) return json(200, []); table.set(id, { id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); return json(200, [{ id }]); }
    return route.abort();
  });
  const valores = () => [...table.entries()].filter(([k]) => k.startsWith('m-')).flatMap(([, r]) => r.data.entries.filter((e) => !e.del).map((e) => e.v)).sort((a, b) => a - b);
  const abrir = async () => { const p = await ctx.newPage(); await p.addInitScript(() => { const add = BroadcastChannel.prototype.addEventListener, fila = []; window.__gelo = false; window.__degelo = () => { window.__gelo = false; fila.splice(0).forEach((f) => f()); }; BroadcastChannel.prototype.addEventListener = function (t, fn, o) { return add.call(this, t, t === 'message' ? (ev) => (window.__gelo ? fila.push(() => fn.call(this, ev)) : fn.call(this, ev)) : fn, o); }; const d = Object.getOwnPropertyDescriptor(BroadcastChannel.prototype, 'onmessage'); Object.defineProperty(BroadcastChannel.prototype, 'onmessage', { set(fn) { d.set.call(this, (ev) => (window.__gelo ? fila.push(() => fn.call(this, ev)) : fn.call(this, ev))); }, get() { return d.get.call(this); } }); }); p.on('pageerror', (e) => console.log('   ERRO DE PAGINA', String(e))); await p.goto(`http://localhost:${PORT}/`); return p; };
  const entrar = async (p) => { await p.fill('#lg-e', 'b@exemplo.test'); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); await p.waitForSelector('#side .brand'); await sleep(900); };
  const lancar = async (p, v) => { await p.click('#side [data-a=add]'); await p.fill('#e-v', String(v)); await p.click('form[data-f=entry] button[type=submit]'); await sleep(1200); };
  const clicarSair = async (p) => { await p.click('#side [data-a=go][data-v=mes]'); await p.click('[data-a=logout]'); await sleep(1200); return { aviso: await p.isVisible('#sheet .modal') ? (await p.textContent('#sheet [role=alert]')) : null, naEntrada: await p.isVisible('#lg-e') }; };
  const copia = (p) => p.evaluate(() => { const o = JSON.parse(localStorage.getItem('real:v1') || 'null'); return o && { uid: o.uid, pend: o.pend, wait: o.wait, valores: Object.values(o.months || {}).flatMap((m) => (m.entries || []).map((e) => e.v)) }; });
  const congelar = async (p, estado) => p.evaluate((e) => { if (e === 'frozen') window.__gelo = true; else window.__degelo(); }, estado);
  try { const r = await fn({ ctx, st, valores, abrir, entrar, lancar, clicarSair, copia, congelar }); console.log(`${nome}\n   => ${JSON.stringify(r)}`); }
  catch (e) { console.log(`${nome}\n   => QUEBROU: ${String(e).slice(0, 300)}`); }
  await browser.close();
}
const base = async (k) => { const A = await k.abrir(); await k.entrar(A); await k.lancar(A, 10); const B = await k.abrir(); await B.waitForSelector('#side .brand'); await sleep(900); return [A, B]; };
(async () => {
  await cenario('S1 aba B SURDA (não recebe aviso entre abas até acordar) com o 97 por enviar; aba A não regravou a cópia; Sair em A', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await k.congelar(B, 'frozen');
    const r = await k.clicarSair(A); return { ...r, naConta: k.valores(), copia: await k.copia(A) };
  });
  for (const espera of [2000, 17000]) await cenario(`S2 aba B SURDA com o 97 por enviar; aba A volta ao foco (visibilitychange) e a pessoa toca em Sair; B descongela ${espera / 1000} s depois`, async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); const antes = await k.copia(A); await k.congelar(B, 'frozen');
    await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500); const depoisFoco = await k.copia(A);
    const r = await k.clicarSair(A); const logoDepois = await k.copia(A);
    await sleep(espera); await k.congelar(B, 'active'); await sleep(1500); const bNaEntrada = await B.isVisible('#lg-e'); const avisoEspera = await B.locator('#lg-wait').count(); const copiaFim = await k.copia(B);
    k.st.semRede = false; if (await A.isVisible('#lg-e')) { await k.entrar(A); await sleep(2500); }
    return { pendAntes: antes.pend, pendDepoisDoFoco: depoisFoco.pend, ...r, copiaLogoDepoisDeSair: logoDepois, bNaEntrada, avisoDeEsperaEmB: avisoEspera, copiaDepoisDeBAcordar: copiaFim, naContaDepoisDeEntrarDeNovo: k.valores() };
  });
  await cenario('S3 aba B ACORDADA com o 97 por enviar; aba A volta ao foco (visibilitychange); Sair em A', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97);
    await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500);
    const r = await k.clicarSair(A); return { ...r, bDentro: await B.isVisible('#side .brand') };
  });
  await cenario('S4 TRÊS abas: B com o 97 e C com o 98 por enviar; Sair em A; depois Ficar e a rede volta', async (k) => {
    const [A, B] = await base(k); const C = await k.abrir(); await C.waitForSelector('#side .brand'); await sleep(900); k.st.semRede = true; await k.lancar(B, 97); await k.lancar(C, 98);
    const r = await k.clicarSair(A); await A.click('#sheet .btn.primary[data-a=close]'); k.st.semRede = false; await sleep(7000);
    return { ...r, tresDentro: [await A.isVisible('#side .brand'), await B.isVisible('#side .brand'), await C.isVisible('#side .brand')], naConta: k.valores() };
  });
  await cenario('S5 TRÊS abas: B com o 97, C SURDA com o 98 (gravou por último); Sair em A, "Sair mesmo assim"', async (k) => {
    const [A, B] = await base(k); const C = await k.abrir(); await C.waitForSelector('#side .brand'); await sleep(900); k.st.semRede = true; await k.lancar(B, 97); await k.lancar(C, 98); await k.congelar(C, 'frozen');
    const r = await k.clicarSair(A); return { ...r };
  });
  await cenario('S6 aparelho inteiro SEM REDE (todo pedido falha): B lança o 97; Sair em A', async (k) => {
    const [A, B] = await base(k); k.st.semTudo = true; await k.lancar(B, 97); await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500);
    const r = await k.clicarSair(A); return { ...r, bDentro: await B.isVisible('#side .brand'), naConta: k.valores(), copia: await k.copia(A) };
  });
  await cenario('S7 resposta forjada no canal real:saida (mesmo endereço): n = 1e308 duas vezes, e n = -5', async (k) => {
    const [A, B] = await base(k);
    await B.evaluate(() => { const c = new BroadcastChannel('real:saida'); c.onmessage = (ev) => { if (ev.data?.by === 'pergunta') { c.postMessage({ by: 'resposta', q: ev.data.q, tab: 'x1', n: 1e308 }); c.postMessage({ by: 'resposta', q: ev.data.q, tab: 'x2', n: 1e308 }); c.postMessage({ by: 'resposta', q: ev.data.q, tab: '<img src=x onerror=alert(1)>', n: -5 }); } }; });
    const r = await k.clicarSair(A); return { ...r };
  });
  await cenario('S8 aba A tem o aviso aberto só pela pendência DELA (96); enquanto isso B lança o 97; "Sair mesmo assim"', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(A, 96); const r = await k.clicarSair(A); await k.lancar(B, 97);
    await A.click('[data-a=logoutgo]'); await sleep(1500); k.st.semRede = false; const copia = await k.copia(A); await k.entrar(A); await sleep(2000);
    return { ...r, copiaDepois: copia, naContaDepois: k.valores() };
  });
  await cenario('S9 aba B SURDA com o 97 por enviar; A é avisada e escolhe "Sair mesmo assim"; B acorda 17 s depois', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await k.congelar(B, 'frozen');
    const r = await k.clicarSair(A); await A.click('[data-a=logoutgo]'); await sleep(1500); const logo = await k.copia(A);
    await sleep(17000); await k.congelar(B, 'active'); await sleep(1500);
    const bruto = await B.evaluate(() => (localStorage.getItem('real:v1') || '').length);
    return { ...r, copiaLogoDepoisDeSairMesmoAssim: logo, avisoDeEsperaEmB: await B.locator('#lg-wait').count(), copiaDepoisDeBAcordar: await k.copia(B), caracteres: bruto };
  });
  await cenario('S10 SEM tocar em Sair: B lança o 97 sem conseguir enviar e é FECHADA; a aba A (aberta desde antes) volta ao foco; a rede volta; A é recarregada', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); const antes = await k.copia(A); await B.close();
    await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500); const depois = await k.copia(A);
    k.st.semRede = false; await A.reload(); await A.waitForSelector('#side .brand'); await sleep(2500);
    return { copiaComBFechada: antes, copiaDepoisDeAVoltarAoFoco: depois, naContaNoFim: k.valores(), copiaNoFim: await k.copia(A) };
  });
  await cenario('S10 controle: igual, mas a aba A NÃO volta ao foco antes de recarregar', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await B.close();
    k.st.semRede = false; await A.reload(); await A.waitForSelector('#side .brand'); await sleep(2500);
    return { naContaNoFim: k.valores() };
  });
})();
