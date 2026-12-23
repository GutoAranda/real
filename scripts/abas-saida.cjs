// Uso: npm run build && npx vite preview web --port 4991 &   depois   node scripts/abas-saida.cjs 4991
// R5-04a: duas e três abas do Real na mesma conta, com alteração por enviar numa delas. Conta fictícia e banco de mentira
// em memória; nada sai para a internet. A base (banco de mentira, "aba SURDA" que só recebe avisos entre abas ao acordar)
// é a do roteiro de investigação do Léo (entregas/rodada-5/seguranca-privacidade/R5-04-abas.cjs); aqui cada cenário tem
// assert e o roteiro sai com 1 se algum falhar. "Aba SURDA" é simulação de aba congelada: os temporizadores dela continuam
// rodando. Não foi verificado em navegador real se uma aba em segundo plano deixa de responder em 0,4 s.
const assert = require('assert');
const FALHAS = [];
const { chromium } = require('playwright');
const PORT = process.argv[2];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sessao = (uid) => ({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${uid}`, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: 'b@exemplo.test' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function cenario(nome, fn) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const st = { semRede: false }, table = new Map([['cfg', { id: 'cfg', data: { income: [{ id: 'i', name: 'Renda', v: 3000, day: 5 }], ws: 1 }, updated_at: '2026-01-01T00:00:00+00:00' }]]); // a conta já tem renda: sem renda, o primeiro uso (C4, aprovado) não tem barra nem "Lançar"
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
  const clicarSair = async (p) => { await p.click('#side [data-a=go][data-v=mes]'); await p.click('#main [data-a=go][data-v=ajustes]'); await p.click('[data-a=logout]'); await sleep(1200); return { aviso: await p.isVisible('#sheet .modal') ? (await p.textContent('#sheet [role=alert]')) : null, naEntrada: await p.isVisible('#lg-e') }; };
  const copia = (p) => p.evaluate(() => { const o = JSON.parse(localStorage.getItem('real:v1') || 'null'); return o && { uid: o.uid, pend: o.pend, wait: o.wait, valores: Object.values(o.months || {}).flatMap((m) => (m.entries || []).map((e) => e.v)) }; });
  const congelar = async (p, estado) => p.evaluate((e) => { if (e === 'frozen') window.__gelo = true; else window.__degelo(); }, estado);
  // Tudo o que o Real guarda de dado no aparelho: a cópia inteira e a fila de cada aba (real:pend:*). A marca real:saiu não é dado.
  const chaves = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k === 'real:v1' || k.startsWith('real:pend:')).length);
  try { const r = await fn({ ctx, st, valores, abrir, entrar, lancar, clicarSair, copia, congelar, chaves }); console.log(`ok  ${nome}\n    ${JSON.stringify(r)}`); }
  catch (e) { FALHAS.push(nome); console.log(`FALHOU  ${nome}\n    ${String(e.message || e).slice(0, 400)}`); }
  await browser.close();
}
const base = async (k) => { const A = await k.abrir(); await k.entrar(A); await k.lancar(A, 10); const B = await k.abrir(); await B.waitForSelector('#side .brand'); await sleep(900); return [A, B]; };
const foco = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
(async () => {
  await cenario('S2 a aba B (surda) tem o 97 por enviar; a aba A volta ao foco e a pessoa toca em Sair: o aviso aparece; com "Ficar", o 97 chega à conta', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await k.congelar(B, 'frozen');
    await foco(A); await sleep(1500);
    const r = await k.clicarSair(A);
    assert.ok(r.aviso && /ainda não/.test(r.aviso), 'S2: o aviso "Sair sem enviar?" aparece'); assert.equal(r.naEntrada, false, 'S2: ninguém saiu');
    await A.click('#sheet .btn.primary[data-a=close]'); await sleep(2000); await k.congelar(B, 'active'); k.st.semRede = false; await sleep(7000);
    assert.deepEqual(k.valores(), [10, 97], 'S2: com "Ficar" e a rede de volta, o 97 está na conta');
    assert.ok(await A.isVisible('#side .brand') && await B.isVisible('#side .brand'), 'S2: as duas abas seguem dentro');
    return { aviso: r.aviso.slice(0, 60), naConta: k.valores() };
  });
  await cenario('S2b igual, mas a aba B é FECHADA depois de a aba A adotar a fila dela, e a pessoa escolhe "Ficar"', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await k.congelar(B, 'frozen'); await foco(A); await sleep(1500); await B.close();
    const r = await k.clicarSair(A); assert.ok(r.aviso, 'S2b: o aviso aparece');
    await A.click('#sheet .btn.primary[data-a=close]'); k.st.semRede = false; await sleep(7000);
    assert.deepEqual(k.valores(), [10, 97], 'S2b: a aba A enviou o 97 que adotou'); assert.equal(await k.chaves(A), 1, 'S2b: sem fila sobrando no aparelho (fica só a cópia inteira)');
    return { naConta: k.valores() };
  });
  await cenario('S7 resposta forjada no canal real:saida (n = 1e308 duas vezes, n = -5, nome de aba com HTML): a contagem tem teto e a tela não quebra', async (k) => {
    const [A, B] = await base(k);
    await B.evaluate(() => { const c = new BroadcastChannel('real:saida'); c.onmessage = (ev) => { if (ev.data?.by === 'pergunta') { c.postMessage({ by: 'resposta', q: ev.data.q, tab: 'x1', n: 1e308 }); c.postMessage({ by: 'resposta', q: ev.data.q, tab: 'x2', n: 1e308 }); c.postMessage({ by: 'resposta', q: ev.data.q, tab: '<img src=x onerror=alert(1)>', n: -5 }); } }; });
    const r = await k.clicarSair(A);
    assert.match(r.aviso || '', /^Há 500 alterações em outra aba/, 'S7: o número mostrado é o teto (500), nunca Infinity nem 0');
    assert.equal(await A.locator('#sheet img').count(), 0, 'S7: nada do aviso forjado vira HTML');
    return { aviso: r.aviso.slice(0, 40) };
  });
  await cenario('S8 a aba A tem o aviso aberto só pela pendência dela (96); a aba B lança o 97; "Sair mesmo assim" refaz o aviso em vez de sair', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(A, 96); const r = await k.clicarSair(A);
    assert.match(r.aviso || '', /^Há uma alteração que ainda não foi para a conta/, 'S8: primeiro aviso fala só desta aba');
    await k.lancar(B, 97); await A.click('[data-a=logoutgo]'); await sleep(1500);
    assert.equal(await A.isVisible('#lg-e'), false, 'S8: não saiu'); const a2 = await A.textContent('#sheet [role=alert]');
    assert.match(a2, /^Apareceu mais uma alteração enquanto este aviso estava aberto\. Há alterações, nesta aba e em outra aba do Real,/, 'S8: o aviso é refeito com a contagem nova');
    // Segundo toque, sem nada novo: aí sai, e não fica nada no aparelho.
    await A.click('[data-a=logoutgo]'); await A.waitForSelector('#lg-e'); await B.waitForSelector('#lg-e'); await sleep(800);
    assert.equal(await k.chaves(A), 0, 'S8: depois de sair, nenhuma cópia e nenhuma fila no aparelho');
    return { primeiro: r.aviso.slice(0, 40), segundo: a2.slice(0, 110) };
  });
  await cenario('S9 a aba B (surda) tem o 97 por enviar; A é avisada e escolhe "Sair mesmo assim"; B acorda 17 s depois: nada fica no aparelho', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await k.congelar(B, 'frozen');
    const r = await k.clicarSair(A); assert.ok(r.aviso, 'S9: A é avisada'); await A.click('[data-a=logoutgo]'); await A.waitForSelector('#lg-e'); await sleep(1500);
    assert.equal(await k.chaves(A), 0, 'S9: logo depois de sair, nada no aparelho');
    await sleep(17000); await k.congelar(B, 'active'); await sleep(2500);
    assert.ok(await B.isVisible('#lg-e'), 'S9: a aba B acordou e foi para a entrada'); assert.equal(await B.locator('#lg-wait').count(), 0, 'S9: sem aviso de cópia à espera');
    assert.equal(await k.chaves(B), 0, 'S9: a aba que acordou não regravou cópia nem fila (antes: 307 caracteres em real:v1)');
    const marca = await B.evaluate(() => localStorage.getItem('real:saiu')); assert.deepEqual(Object.keys(JSON.parse(marca)).sort(), ['de', 't', 'uid'], 'S9: a marca da saída tem só a conta, a hora do fim e a do aviso (LEO-17)');
    return { chavesNoFim: 0, marca: marca.length };
  });
  await cenario('S10 sem tocar em Sair: B lança o 97 sem conseguir enviar e é FECHADA; a aba A volta ao foco; a rede volta; A é recarregada: o 97 está na conta', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await B.close();
    await foco(A); await sleep(1500); const depois = await k.copia(A); assert.deepEqual(depois.valores, [10, 97], 'S10: a aba A adotou o 97 em vez de regravar por cima');
    k.st.semRede = false; await A.reload(); await A.waitForSelector('#side .brand'); await sleep(2500);
    assert.deepEqual(k.valores(), [10, 97], 'S10: o 97 chegou à conta'); assert.equal(await k.chaves(A), 1, 'S10: sem fila sobrando');
    return { naConta: k.valores() };
  });
  await cenario('S10b igual, mas quem acha a fila é uma aba NOVA, aberta depois de as duas fecharem', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await foco(A); await sleep(1200); await B.close(); await A.close();
    k.st.semRede = false; const C = await k.abrir(); await C.waitForSelector('#side .brand'); await sleep(2500);
    assert.deepEqual(k.valores(), [10, 97], 'S10b: a aba nova adotou a fila e enviou'); assert.equal(await k.chaves(C), 1, 'S10b: sem fila sobrando');
    return { naConta: k.valores() };
  });
  await cenario('S11 saída POR FORA (sessão encerrada sem o botão) com o 97 por enviar na aba B: a fila espera a mesma conta e sobe quando ela volta', async (k) => {
    const [A, B] = await base(k); k.st.semRede = true; await k.lancar(B, 97); await foco(A); await sleep(1200);
    await A.evaluate(() => { Object.keys(localStorage).filter((x) => x.startsWith('sb-')).forEach((x) => localStorage.removeItem(x)); }); await A.reload(); await A.waitForSelector('#lg-e'); await sleep(500);
    assert.equal(await A.locator('#lg-wait').count(), 1, 'S11: a entrada avisa que há alteração esperando a conta'); await B.close();
    k.st.semRede = false; await k.entrar(A); await sleep(2500);
    assert.deepEqual(k.valores(), [10, 97], 'S11: a mesma conta voltou e o 97 subiu');
    return { naConta: k.valores() };
  });
  console.log(FALHAS.length ? `FALHOU: ${FALHAS.length} cenário(s)` : 'PASSOU: abas-saida (8 cenários)'); process.exit(FALHAS.length ? 1 : 0);
})();
