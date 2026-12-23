// Uso: npm run build && npx vite preview web --port 4871 &  depois  node scripts/troca-de-conta.cjs 4871
// Duas contas fictícias (A e B) no MESMO navegador, contra um Supabase de mentira, em memória.
// Prova: a cópia do aparelho é da conta que a gravou; sair limpa tudo; nada de A é gravado em B; do Manga não fica nome de item.
// Também prova o que acontece com a cópia do aparelho quando os três apps dividem o endereço: (a) abrir sem sessão,
// (b) sessão encerrada por fora com alteração por enviar e (c) cópia sem dono. E que toda consulta leva o id da conta.
// Rodada 3: (10) Sair com alteração não enviada pergunta antes e "Ficar" não perde nada; (11) "Sair mesmo assim" perde só o
// que o aviso disse; (12) sair sem rede sai deste aparelho do mesmo jeito; (13) se a saída falha de verdade, nada é apagado e a pessoa é avisada. E os atalhos para os irmãos não aparecem sem caminho definido.
// Rodada 4: (14) "Sair mesmo assim" numa aba com pendência na outra não deixa cópia no aparelho; (15) ler e concluir tarefa
// do Aranda e ler a lista do Manga levam o id da conta; (16) a cópia que espera a conta tem só os documentos pendentes, sem
// nada dos vizinhos, sobe quando a mesma conta volta e some com o relógio 31 dias à frente.
// Rodada 4, front-end: (17) a tela de entrada avisa, sem mostrar dado nenhum, que há alterações esperando a conta voltar;
// "Descartar" pede confirmação e apaga real:v1. E os atalhos para o Aranda e o Manga: aparecem fora da demonstração quando
// o build tem as pastas (VITE_ARANDA e VITE_MANGA, lidas aqui de web/.env ou do ambiente) e não aparecem quando não tem.
// Para conferir um build feito sem as pastas: VITE_ARANDA= VITE_MANGA= node scripts/troca-de-conta.cjs <porta>
// Rodada 5 (R5-04): (18) a pendência está na outra aba e a aba do botão não tem nada por enviar: o botão pergunta às outras
// abas e olha a cópia do aparelho antes de sair; "Sair sem enviar?" aparece nos dois casos (aba acordada e aba dormindo).
// Nenhuma requisição sai para a internet: o que não é localhost é respondido aqui ou abortado.
const { chromium } = require('playwright');
const assert = require('assert');
const fs = require('fs'); const path = require('path');
const PORT = process.argv[2] || 4871, SHOTS = path.join(__dirname, '..', 'shots');
// As pastas dos irmãos com que o build servido foi feito: o ambiente vale mais que web/.env, como no Vite.
const ENVF = Object.fromEntries(fs.readFileSync(path.join(__dirname, '..', 'web', '.env'), 'utf8').split('\n').filter((l) => /^VITE_\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const pasta = (k) => (process.env[k] ?? ENVF[k] ?? ''), ATALHOS = [pasta('VITE_ARANDA'), pasta('VITE_MANGA')].filter(Boolean);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const CONTAS = { 'a@exemplo.test': 'u-a', 'b@exemplo.test': 'u-b' };
const sessao = (uid) => ({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${uid}`, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: Object.keys(CONTAS).find((e) => CONTAS[e] === uid) } });
const quem = (req) => { try { return JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1], 'base64url').toString()).sub; } catch (e) { return null; } };
const docs = { 'u-a': new Map(), 'u-b': new Map() }; // real_docs de cada conta
// Lista de compras fictícia do Manga da conta A: tem nome de item, que o Real não pode guardar.
const SHOP = { 'u-a': [{ data: { items: [{ id: 's1', name: 'Arroz fictício 5 kg', qty: '1', cat: 'mercearia', when: '2026-12-28', done: false }, { id: 's2', name: 'Feijão inventado', when: '2026-12-28', done: true, spent: 12.5 }] } }], 'u-b': [] };
const hoje = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
// Tarefa fictícia do Aranda na conta B, para o caso 15 (definir custo, lançar e concluir a tarefa pelo Real).
const TODOS = { 'u-a': [], 'u-b': [{ id: 5, date: hoje, text: 'Tarefa fictícia com custo', done: false }] }, pedidosTodos = [];
const semDono = [], semTrava = []; let semRede = false, semLogout = false; // semRede: a gravação em real_docs falha como rede caída
async function handler(route) {
  const req = route.request(), url = new URL(req.url());
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
  const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (url.pathname.startsWith('/auth/v1/token')) { const b = req.postDataJSON() || {}; const uid = CONTAS[b.email] || String(b.refresh_token || '').slice(2); return docs[uid] ? json(200, sessao(uid)) : json(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'x' }); }
  if (url.pathname.startsWith('/auth/v1/logout') && semLogout) return route.abort('internetdisconnected');
  if (url.pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' }, body: '' });
  const uid = quem(req);
  if (url.pathname.startsWith('/auth/v1/')) return json(200, sessao(uid).user);
  if (!docs[uid]) { semDono.push(`${req.method()} ${url.pathname}`); return json(401, { message: 'sem sessão' }); }
  const q = url.searchParams, eq = (k) => ((q.get(k) || '').startsWith('eq.') ? q.get(k).slice(3) : null), id = eq('id'), seen = eq('updated_at');
  // Segunda trava também nos dados dos vizinhos: ler tarefas e compras, e concluir tarefa, só com user_id = dono da sessão.
  if (url.pathname === '/rest/v1/todos' || url.pathname === '/rest/v1/manga_docs') {
    if (eq('user_id') !== uid) semTrava.push(`${req.method()} ${url.pathname}${url.search}`);
    if (url.pathname === '/rest/v1/manga_docs') return json(200, SHOP[uid]);
    pedidosTodos.push(`${req.method()} ${url.search}`);
    if (req.method() === 'PATCH') { const t = TODOS[uid].find((x) => String(x.id) === id); if (t && eq('user_id') === uid) Object.assign(t, req.postDataJSON()); return json(200, []); }
    return json(200, TODOS[uid]);
  }
  if (url.pathname !== '/rest/v1/real_docs') return route.abort();
  const table = docs[uid];
  // Segunda trava: toda leitura e toda alteração de linha existente tem de vir com user_id = dono da sessão.
  if ((req.method() === 'GET' || req.method() === 'PATCH') && eq('user_id') !== uid) semTrava.push(`${req.method()} ${url.search}`);
  if (semRede && req.method() !== 'GET') return route.abort('internetdisconnected');
  if (req.method() === 'GET') return json(200, id ? (table.has(id) ? [table.get(id)] : []) : [...table.values()]);
  const body = req.postDataJSON();
  if (req.method() === 'POST') {
    if (table.has(body.id) && !(req.headers().prefer || '').includes('merge-duplicates')) return json(409, { code: '23505', message: 'duplicate key' });
    if (body.user_id !== uid) semTrava.push(`POST ${body.id} com user_id ${body.user_id}`);
    table.set(body.id, { id: body.id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); return json(201, []);
  }
  if (req.method() === 'PATCH') { const row = table.get(id); if (!row || row.updated_at !== seen) return json(200, []); table.set(id, { id, data: body.data, updated_at: body.updated_at.replace('Z', '+00:00') }); return json(200, [{ id }]); }
  return route.abort();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const valores = (uid) => [...docs[uid].entries()].filter(([k]) => k.startsWith('m-')).flatMap(([, r]) => r.data.entries.map((e) => e.v)).sort((a, b) => a - b);
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', handler);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
  const entrar = async (p, email) => { await p.fill('#lg-e', email); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); await p.waitForSelector('#side .brand:visible, .first, .tut'); await sleep(700); };
  // C4: o primeiro uso é uma pergunta na própria tela, sem barra. Fora dele, a renda continua em Mês e ajustes.
  const renda = async (v) => { await page.waitForSelector('.tut, #pr-v'); await page.evaluate(() => document.querySelector('[data-a=tutsai]')?.click()); await page.waitForSelector('#pr-v'); await page.fill('#pr-v', String(v)); await page.click('form[data-f=first] button[type=submit]'); await page.evaluate(() => ['pcontas', 'pfim'].forEach((a) => document.querySelector(`[data-a=${a}]`)?.click())); await page.waitForSelector('#resposta'); };
  const lancar = async (v) => { await page.click('#side [data-a=add]'); await page.fill('#e-v', String(v)); await page.click('form[data-f=entry] button[type=submit]'); };
  const sair = async (p) => { await p.click('#side [data-a=go][data-v=mes]'); await p.click('#main [data-v=ajustes]'); await p.click('[data-a=logout]'); await p.waitForSelector('#lg-e'); };
  const copia = () => page.evaluate(() => localStorage.getItem('real:v1'));

  // 1) Conta A usa o app. A cópia do aparelho leva o id de A; do Manga, só data, comprado e valor pago.
  await page.goto(`http://localhost:${PORT}/`); await page.evaluate(() => { window.__mesmaAba = true; });
  await entrar(page, 'a@exemplo.test'); await renda(3100); await lancar(10); await lancar(20); await sleep(1500);
  assert.deepEqual(valores('u-a'), [10, 20], 'A gravou na conta A');
  const deA = await copia(), oA = JSON.parse(deA);
  assert.equal(oA.uid, 'u-a', 'a cópia do aparelho guarda de quem é');
  assert.deepEqual(oA.ext.shop, [{ when: '2026-12-28', done: false }, { when: '2026-12-28', done: true, spent: 12.5 }], 'do Manga: só when, done e spent');
  assert.ok(!/Arroz|Feij|mercearia|qty/.test(deA), 'nenhum nome de item do Manga no aparelho');

  // 2) Sair pelo botão: limpa a chave, volta para a entrada, sem recarregar a página.
  // (OF-C05, achado da segurança) o carimbo da última visita ao cartão do banco guarda o id da conta: sai junto.
  const visto = () => page.evaluate(() => localStorage.getItem('real:of-visto')), poeVisto = (uid) => page.evaluate((u) => localStorage.setItem('real:of-visto', JSON.stringify({ uid: u, t: 1 })), uid);
  await poeVisto('u-a');
  await sair(page);
  assert.equal(await copia(), null, 'sair apagou real:v1'); assert.equal(await visto(), null, 'sair apagou real:of-visto');
  assert.equal(await page.evaluate(() => window.__mesmaAba), true, 'a página não foi recarregada');

  // 3) Pior caso: uma cópia de A ficou no aparelho (com um lançamento que nunca subiu). B entra na mesma aba.
  const sobra = JSON.parse(deA); sobra.months[Object.keys(sobra.months)[0]].entries.push({ id: 'nuncasubiu', d: sobra.months[Object.keys(sobra.months)[0]].entries[0].d, v: 99, g: 'outros', n: 'só no aparelho de A', t: 'out', u: Date.now() + 5000 });
  await page.evaluate((t) => localStorage.setItem('real:v1', t), JSON.stringify(sobra));
  await entrar(page, 'b@exemplo.test'); await sleep(1500);
  assert.equal(await page.evaluate(() => window.__mesmaAba), true, 'B entrou na mesma aba, sem recarregar');
  // Conta nova grava as próprias listas vazias (fixed, goals, plan). De A não pode haver nada: nem renda, nem mês, nem item.
  const emB = JSON.stringify([...docs['u-b'].values()]);
  assert.deepEqual([...docs['u-b'].keys()].sort(), ['fixed', 'goals', 'plan'], 'B não ganhou configuração nem mês de A');
  assert.ok([...docs['u-b'].values()].every((r) => r.data.items.length === 0) && !/nuncasubiu|3100|"v":10|"v":20|"v":99/.test(emB), `nada de A foi gravado em B: ${emB}`);
  await page.click('#side [data-a=go][data-v=semana]'); await page.waitForSelector('.tut'); // a aba tinha ficado em Mês e ajustes, de onde A saiu
  assert.equal(await page.isVisible('#side'), false, 'primeiro uso: sem barra');
  assert.match(await page.textContent('#main'), /O Real mostra quanto você pode gastar/, 'B vê o primeiro uso, não os dados de A');
  const oB = JSON.parse((await copia()) || '{}');
  assert.ok(!(await copia()) || (oB.uid === 'u-b' && !JSON.stringify(oB).includes('nuncasubiu') && !oB.cfg?.income?.length), 'a cópia do aparelho agora é de B e não tem nada de A');
  await renda(2000); await lancar(7); await sleep(1500);
  assert.deepEqual(valores('u-b'), [7], 'B grava só o que é de B');
  assert.deepEqual(valores('u-a'), [10, 20], 'a conta A segue como estava');
  assert.equal(JSON.parse(await copia()).uid, 'u-b');
  assert.deepEqual(JSON.parse(await copia()).ext.shop, [], 'a lista do Manga de A não ficou para B');

  // 4) SIGNED_OUT que não veio do botão desta aba (a sessão foi encerrada em outra aba): limpa a chave e a memória aqui também.
  const outra = await ctx.newPage(); await outra.goto(`http://localhost:${PORT}/`); await outra.waitForSelector('#side .brand:visible, .first, .tut'); await sleep(500);
  await poeVisto('u-b');
  await sair(outra); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), null, 'SIGNED_OUT apagou real:v1'); assert.equal(await visto(), null, 'SIGNED_OUT apagou real:of-visto');
  assert.ok(!(await page.textContent('body')).includes('2.000'), 'nada da conta ficou na tela');
  await outra.close();
  // 5) Entrar de novo na mesma aba, sem recarregar: B recebe os dados da conta; A, ao voltar, recebe os dela.
  await entrar(page, 'b@exemplo.test'); await sleep(800);
  assert.equal(await page.evaluate(() => window.__mesmaAba), true);
  await page.click('#side [data-a=go][data-v=semana]'); await page.click('[data-a=conta]');
  assert.ok((await page.textContent('#main')).includes('7,00'), 'B reencontrou o lançamento dela');
  await sair(page); await entrar(page, 'a@exemplo.test'); await sleep(800);
  const fim = JSON.parse(await copia());
  assert.equal(fim.uid, 'u-a'); assert.deepEqual(Object.values(fim.months).flatMap((m) => m.entries.map((e) => e.v)).sort((a, b) => a - b), [10, 20]);
  assert.deepEqual(valores('u-a'), [10, 20]); assert.deepEqual(valores('u-b'), [7]);

  // Outro app do mesmo endereço (Aranda ou Manga) encerra a sessão: some a chave da sessão e chega o aviso entre abas.
  const sairPorFora = async () => {
    const o = await ctx.newPage(); await o.goto(`http://localhost:${PORT}/manifest.webmanifest`);
    await o.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); localStorage.removeItem(k); const c = new BroadcastChannel(k); c.postMessage({ event: 'SIGNED_OUT', session: null }); c.close(); });
    await page.waitForSelector('#lg-e'); await sleep(300); await o.close();
  };
  // 6) Caso (b): A lança sem conseguir enviar e a sessão é encerrada por fora. A cópia fica, marcada com o id de A,
  //    a tela de entrada não mostra dado nenhum, e a alteração sobe quando A volta.
  semRede = true; await lancar(33); await sleep(1200);
  assert.deepEqual(valores('u-a'), [10, 20], 'o 33 não subiu (rede caída)');
  await sairPorFora();
  let c = JSON.parse(await copia());
  assert.equal(c.uid, 'u-a', '(b) a cópia com pendência ficou, com o id de A'); assert.ok(c.pend.some((id) => id.startsWith('m-')), '(b) a cópia diz o que falta enviar');
  assert.ok(Object.values(c.months).some((m) => m.entries.some((e) => e.v === 33)), '(b) o lançamento não enviado está na cópia');
  assert.ok(!/33,00|3\.100|10,00|20,00/.test(await page.textContent('body')), '(b) a tela de entrada não mostra dado nenhum');
  // Caso (a), com pendência: abrir sem sessão NÃO apaga a cópia que ainda tem algo por enviar, e segue sem mostrar nada.
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(JSON.parse(await copia()).uid, 'u-a', '(a) abrir sem sessão manteve a cópia com pendência');
  assert.ok(!/33,00|3\.100/.test(await page.textContent('body')), '(a) nada na tela de entrada');
  semRede = false; await entrar(page, 'a@exemplo.test'); await sleep(1500);
  assert.deepEqual(valores('u-a'), [10, 20, 33], '(b) a mesma conta voltou e a alteração foi enviada');
  assert.deepEqual(JSON.parse(await copia()).pend, [], '(b) depois de enviar, nada pendente na cópia');
  // 7) Caso (b), outra conta: a cópia pendente de A é descartada quando B entra. Nada de A vai para B.
  semRede = true; await lancar(44); await sleep(1200); await sairPorFora();
  assert.ok((await copia()).includes('"v":44'), 'a cópia de A com o 44 por enviar ficou no aparelho');
  semRede = false; await entrar(page, 'b@exemplo.test'); await sleep(1500);
  c = JSON.parse(await copia());
  assert.ok(c.uid === 'u-b' && !JSON.stringify(c).includes('"v":44'), '(b) entrou outra conta: a cópia de A foi descartada');
  assert.deepEqual(valores('u-b'), [7], '(b) nada de A foi gravado em B'); assert.deepEqual(valores('u-a'), [10, 20, 33]);
  // 8) Caso (a): abrir sem sessão e sem nada por enviar apaga real:v1.
  await sair(page);
  const parada = { uid: 'u-b', pend: [], cfg: { income: [{ id: 'i', name: 'Renda fictícia', v: 5555, day: 5 }], ws: 1, groups: [], rules: {}, market: 0 }, fixed: { items: [] }, goals: { items: [] }, plan: { items: [] }, months: {}, ext: {} };
  await page.evaluate((t) => localStorage.setItem('real:v1', t), JSON.stringify(parada));
  await poeVisto('u-b');
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), null, '(a) abriu sem sessão e sem pendência: real:v1 apagada'); assert.equal(await visto(), null, '(a) real:of-visto apagada');
  // 9) Caso (c): cópia sem dono (sem uid), mesmo dizendo que tem pendência, é descartada e não adotada por quem entra.
  const semUid = { ...parada, pend: ['cfg', 'm-2026-12'], months: { '2026-12': { entries: [{ id: 'orfao', d: '2026-12-10', v: 77, g: 'outros', n: 'sem dono', t: 'out', u: Date.now() + 5000 }] } } }; delete semUid.uid;
  await page.evaluate((t) => localStorage.setItem('real:v1', t), JSON.stringify(semUid));
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), null, '(c) cópia sem dono não sobrevive nem à abertura sem sessão');
  await page.evaluate((t) => localStorage.setItem('real:v1', t), JSON.stringify(semUid));
  await entrar(page, 'b@exemplo.test'); await sleep(1500);
  c = JSON.parse(await copia());
  assert.ok(c.uid === 'u-b' && !/orfao|5555/.test(JSON.stringify(c)), '(c) a cópia sem dono foi descartada, não adotada');
  assert.ok(!/orfao|5555|"v":77/.test(JSON.stringify([...docs['u-b'].values()])), '(c) nada da cópia sem dono foi para a conta'); assert.deepEqual(valores('u-b'), [7]);
  // 10) Botão Sair com alteração que não foi enviada: o app pergunta antes. "Ficar" não apaga nada e a alteração sobe depois.
  const noMes = async () => { await page.click('#side [data-a=go][data-v=mes]'); await page.click('#main [data-v=ajustes]'); };
  semRede = true; await lancar(55); await sleep(1200); assert.deepEqual(valores('u-b'), [7], 'o 55 não subiu (rede caída)');
  await noMes(); assert.match(await page.textContent('#c-conta'), /ainda não foi para a conta/, 'o cartão Conta avisa');
  await page.click('[data-a=logout]'); await page.waitForSelector('#sheet .modal');
  assert.equal(await page.textContent('#sh-t'), 'Sair sem enviar?');
  assert.match(await page.textContent('#sheet [role=alert]'), /^Há uma alteração que ainda não foi para a conta\. Sair apaga a cópia deste aparelho: o que não foi enviado se perde\.$/);
  assert.deepEqual(await page.$$eval('#sheet .m-foot .btn', (bs) => bs.map((b) => b.textContent)), ['Ficar', 'Sair mesmo assim']);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Ficar', 'o foco começa em "Ficar"');
  await page.screenshot({ path: require('path').join(__dirname, '..', 'shots', 'r3-f6-sair-sem-enviar-pc.png') });
  await page.click('#sheet .btn.primary[data-a=close]'); await sleep(200);
  assert.ok(await page.isVisible('#side .brand'), '"Ficar": continua dentro'); c = JSON.parse(await copia());
  assert.ok(c.uid === 'u-b' && c.pend.some((id) => id.startsWith('m-')) && JSON.stringify(c).includes('"v":55'), '"Ficar": a cópia e a pendência seguem no aparelho');
  semRede = false; await sleep(6500); // a nova tentativa de envio acontece sozinha, 5 s depois da falha
  assert.deepEqual(valores('u-b'), [7, 55], 'com a rede de volta, a alteração foi enviada');
  await noMes(); assert.match(await page.textContent('#c-conta'), /Está tudo salvo/);
  await page.click('[data-a=logout]'); await page.waitForSelector('#lg-e'); assert.equal(await page.isVisible('#sheet .modal'), false, 'sem pendência, Sair não pergunta'); assert.equal(await copia(), null);
  // 11) "Sair mesmo assim": sai, apaga a cópia e o que não foi enviado se perde, como o aviso diz. Nada vai para a conta depois.
  await entrar(page, 'b@exemplo.test'); semRede = true; await lancar(66); await sleep(1200);
  await noMes(); await page.click('[data-a=logout]'); await page.waitForSelector('#sheet .modal'); await page.click('[data-a=logoutgo]'); await page.waitForSelector('#lg-e'); await sleep(200);
  assert.equal(await copia(), null, '"Sair mesmo assim" apagou real:v1'); assert.ok(!/66,00|55,00|2\.000/.test(await page.textContent('body')), 'nada na tela de entrada');
  await sleep(600); // a guarda contra toque duplo (meio segundo depois de a folha fechar) ignoraria um "Entrar" no mesmo ponto da tela
  semRede = false; await entrar(page, 'b@exemplo.test'); await sleep(1500);
  assert.deepEqual(valores('u-b'), [7, 55], 'o 66 se perdeu, como avisado; nada dele chegou à conta');
  // 12) Sair sem rede: a saída deste aparelho não depende de internet (signOut com escopo local). O pedido ao servidor falha,
  //     mas a sessão e a cópia saem do aparelho do mesmo jeito, e a tela de entrada não mostra nada.
  semLogout = true; await ctx.setOffline(true);
  await noMes(); assert.ok(await copia(), 'há cópia no aparelho antes de sair'); await page.click('[data-a=logout]'); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), null, 'sem rede: Sair apagou real:v1'); assert.ok(!(await page.evaluate(() => Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)))), 'sem rede: a sessão saiu do aparelho');
  assert.ok(!/55,00|2\.000/.test(await page.textContent('body')), 'sem rede: nada na tela de entrada');
  semLogout = false; await ctx.setOffline(false); await sleep(600); await entrar(page, 'b@exemplo.test'); await sleep(800);
  // 13) A saída falha de verdade (o aparelho se recusa a apagar a sessão): a sessão continua de pé, nada é apagado e a pessoa é
  //     avisada. Depois que o defeito passa, Sair funciona.
  await page.evaluate(() => { const real = Storage.prototype.removeItem; window.__voltaStorage = () => { Storage.prototype.removeItem = real; }; Storage.prototype.removeItem = function (k) { if (/^sb-.*-auth-token$/.test(k)) throw new Error('armazenamento fictício com defeito'); return real.call(this, k); }; });
  await noMes(); const antes = await copia(); await page.click('[data-a=logout]'); await page.waitForSelector('#toast:not([hidden])');
  assert.equal(await page.textContent('#toast'), 'Não foi possível sair agora. Nada foi apagado deste aparelho. Tente de novo.');
  await page.screenshot({ path: require('path').join(__dirname, '..', 'shots', 'r3-f6-sair-falhou-pc.png') });
  assert.ok(await page.isVisible('#side .brand') && !(await page.isVisible('#lg-e')), 'saída falhou: continua dentro'); assert.equal(await copia(), antes, 'saída falhou: a cópia do aparelho ficou igual');
  assert.ok(await page.evaluate(() => { const b = document.querySelector('[data-a=logout]'); return !b.disabled && !b.getAttribute('aria-busy'); }), 'o botão Sair volta a responder');
  await lancar(88); await sleep(1500); assert.deepEqual(valores('u-b'), [7, 55, 88], 'depois da falha o app segue gravando na conta certa');
  await page.evaluate(() => window.__voltaStorage()); await sleep(4200); await noMes(); await page.click('[data-a=logout]'); await page.waitForSelector('#lg-e'); assert.equal(await copia(), null, 'passado o defeito, Sair funciona');
  await sleep(600); await entrar(page, 'b@exemplo.test');
  // Atalhos para o Aranda e o Manga, fora da demonstração: com as pastas no build, são links de verdade no cartão Conta e na
  // barra lateral; sem elas, nenhum atalho é desenhado.
  await noMes(); const links = (sel) => page.locator(sel).evaluateAll((xs) => xs.map((a) => [a.tagName, a.getAttribute('href'), a.textContent.trim()]));
  if (ATALHOS.length) { const esperado = [['A', pasta('VITE_ARANDA'), 'Abrir o Aranda'], ['A', pasta('VITE_MANGA'), 'Abrir o Manga']].filter((x) => x[1]); assert.deepEqual(await links('#c-apps > *'), esperado, 'atalhos no cartão Conta'); assert.deepEqual(await links('#side .apps > *'), esperado, 'atalhos na barra lateral'); }
  else assert.equal(await page.locator('#c-apps, #side .apps').count(), 0, 'sem pasta no build, nenhum atalho é desenhado');
  // (d) O Real não toca no que é dos vizinhos: as chaves deles sobrevivem à saída pelo botão.
  await page.evaluate(() => localStorage.setItem('manga:v1', '{"ficticio":1}'));
  await sair(page);
  assert.equal(await page.evaluate(() => localStorage.getItem('manga:v1')), '{"ficticio":1}', '(d) sair do Real não apaga manga:v1');

  // 14) Duas abas da mesma conta. Na aba 2 há uma alteração que não subiu; na aba 1 a pessoa lê o aviso e toca "Sair mesmo
  //     assim". A aba 2 recebe a saída "por fora", mas ela veio do botão: não pode regravar a cópia. Nada fica no aparelho.
  await sleep(600); await entrar(page, 'b@exemplo.test'); await sleep(1000);
  const aba2 = await ctx.newPage(); const errs2 = []; aba2.on('pageerror', (e) => errs2.push(String(e)));
  // A aba 2 está "em segundo plano": só processa os avisos entre abas 1,5 s depois (como uma aba que o navegador pôs para
  // dormir). Assim a saída chega nela DEPOIS de a aba 1 já ter apagado a cópia, que é quando a cópia poderia ser regravada.
  await aba2.addInitScript(() => { const add = BroadcastChannel.prototype.addEventListener; BroadcastChannel.prototype.addEventListener = function (t, fn, o) { return add.call(this, t, t === 'message' ? (ev) => setTimeout(() => fn.call(this, ev), 1500) : fn, o); }; });
  await aba2.goto(`http://localhost:${PORT}/`); await aba2.waitForSelector('#side .brand:visible, .first, .tut'); await sleep(800);
  semRede = true;
  await aba2.click('#side [data-a=add]'); await aba2.fill('#e-v', '93'); await aba2.click('form[data-f=entry] button[type=submit]'); await sleep(1200);
  assert.ok((await copia()).includes('"v":93'), 'a pendência da aba 2 está na cópia do aparelho');
  await lancar(94); await sleep(1200); await noMes(); await page.click('[data-a=logout]'); await page.waitForSelector('#sheet .modal'); await page.click('[data-a=logoutgo]');
  await page.waitForSelector('#lg-e'); assert.equal(await copia(), null, 'a aba 1 apagou a cópia'); await aba2.waitForSelector('#lg-e'); await sleep(800);
  assert.equal(await copia(), null, '"Sair mesmo assim" numa aba com pendência na outra: nenhuma cópia fica no aparelho');
  assert.ok(!/93,00|94,00|2\.000/.test(await aba2.textContent('body')), 'a aba 2 foi para a entrada sem mostrar nada');
  assert.deepEqual(errs2, [], 'sem erro de página na aba 2'); await aba2.close();
  semRede = false; await sleep(600); await entrar(page, 'b@exemplo.test'); await sleep(1500);
  assert.deepEqual(valores('u-b'), [7, 55, 88], 'o 93 e o 94 se perderam, como o aviso disse; nada deles chegou à conta');
  // Já a saída que NÃO veio do botão continua guardando a pendência da outra aba (é o caso 6): conferido de novo no caso 16.

  // 15) Dados dos vizinhos com o id da conta: definir o custo de uma tarefa do Aranda, lançar ("Feito") e a tarefa é concluída lá.
  await page.click('#side [data-a=go][data-v=planos]'); await page.click('[data-a=todos]'); await page.click('[data-a=cost]'); await page.fill('#p-v', '15'); await page.click('form[data-f=plan] button[type=submit]'); await sleep(400);
  await page.click('#side [data-a=go][data-v=semana]'); await page.click('[data-a=conta]'); await page.click('#conta [data-v=separado]'); await page.click('#c-res [data-a=pdone]'); await page.waitForSelector('#e-v'); assert.equal(await page.inputValue('#e-v'), '15,00');
  await page.click('form[data-f=entry] button[type=submit]'); await sleep(1500);
  assert.equal(TODOS['u-b'][0].done, true, 'a tarefa foi concluída no Aranda de mentira');
  assert.ok(pedidosTodos.some((r) => r.startsWith('PATCH') && r.includes('user_id=eq.u-b') && r.includes('id=eq.5')), `concluir a tarefa levou o id da conta: ${pedidosTodos.filter((r) => r.startsWith('PATCH'))}`);
  assert.ok(pedidosTodos.some((r) => r.startsWith('GET') && r.includes('user_id=eq.u-b')), 'ler as tarefas levou o id da conta');
  assert.deepEqual(valores('u-b'), [7, 15, 55, 88]);

  // 16) A cópia que espera a conta voltar. B lança sem conseguir enviar e a sessão é encerrada por fora: fica no aparelho só
  //     o documento pendente (o mês), com o id da conta e a data. Nada de renda, fixas, metas, planejados, tarefas ou compras.
  semRede = true; await lancar(91); await sleep(1200); await sairPorFora();
  const espera = await copia(); c = JSON.parse(espera);
  assert.deepEqual(Object.keys(c).sort(), ['at', 'months', 'pend', 'uid', 'wait'], `a cópia à espera tem só o que falta enviar: ${Object.keys(c)}`);
  assert.ok(c.uid === 'u-b' && c.wait === 1 && c.pend.length === 1 && c.pend[0].startsWith('m-'), `pendente: ${c.pend}`);
  assert.deepEqual(Object.keys(c.months), [c.pend[0].slice(2)], 'só o mês pendente'); assert.ok(espera.includes('"v":91'), 'o lançamento não enviado está lá');
  assert.ok(!/"income"|Salário|"ext"|"cfg"|"fixed"|"goals"|"todos"|"shop"|"done"/.test(espera), `sem renda, sem tarefas do Aranda, sem compras do Manga: ${espera.slice(0, 300)}`);
  assert.ok(Math.abs(c.at - Date.now()) < 60000, 'a data da espera é a de agora');
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), espera, 'abrir de novo sem sessão não muda a cópia nem renova a data');
  // 17) A tela de entrada avisa que há alterações esperando, sem dizer de quem nem o quê. "Descartar" pede confirmação; "Cancelar" não mexe em nada.
  const aviso = () => page.locator('#lg-wait');
  assert.equal((await aviso().innerText()).replace(/\s+/g, ' ').trim(), 'Há alterações deste aparelho esperando a conta voltar. Elas são enviadas quando a mesma conta entrar. Se outra conta entrar neste aparelho, elas são descartadas. Descartar');
  assert.ok(!/91|2\.000|exemplo\.test|u-b/.test(await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script, style').forEach((x) => x.remove()); return c.textContent; })) /* sem script e style: a cor #191C1A tem "91" */, 'o aviso não mostra valor, e-mail nem id');
  await page.click('#lg-wait [data-a=waitask]'); assert.ok((await aviso().innerText()).includes('Não dá para desfazer'), 'Descartar pede confirmação'); assert.equal(await aviso().getAttribute('role'), 'alert'); assert.equal(await copia(), espera, 'pedir a confirmação não apaga nada');
  await page.click('#lg-wait [data-a=waitkeep]'); assert.ok((await aviso().innerText()).includes('esperando a conta voltar')); assert.equal(await copia(), espera, '"Cancelar" manteve a cópia');
  // A mesma conta volta: o 91 sobe e o que a conta já tinha continua inteiro (a cópia enxuta não apaga nada na conta).
  semRede = false; await entrar(page, 'b@exemplo.test'); await sleep(1500);
  assert.deepEqual(valores('u-b'), [7, 15, 55, 88, 91], 'a alteração que esperava foi enviada');
  assert.equal(docs['u-b'].get('cfg').data.income[0].v, 2000, 'a renda da conta segue lá'); c = JSON.parse(await copia());
  assert.ok(!c.wait && c.cfg.income[0].v === 2000 && c.pend.length === 0, 'de volta, a cópia do aparelho é a de uso, completa e sem pendência');
  // De novo com pendência, e o relógio 31 dias à frente: ao abrir o Real, a cópia vencida some. Aos 29 dias ainda estava lá.
  semRede = true; await lancar(92); await sleep(1200); await sairPorFora(); assert.ok((await copia()).includes('"v":92'));
  const DIA = 864e5, t0 = Date.now();
  await page.clock.setFixedTime(new Date(t0 + 29 * DIA)); await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.ok((await copia())?.includes('"v":92'), 'com 29 dias a cópia ainda espera');
  await page.clock.setFixedTime(new Date(t0 + 31 * DIA)); await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300);
  assert.equal(await copia(), null, 'com o relógio 31 dias à frente, a cópia à espera foi apagada');
  assert.equal(await page.locator('#lg-wait').count(), 0, 'sem cópia à espera, a entrada não tem aviso');
  // 17, continuação) "Descartar": B deixa de novo uma alteração por enviar; na entrada, descarta. real:v1 some, o aviso some,
  // e quando B volta o que foi descartado não aparece nem vai para a conta.
  semRede = false; await page.clock.setFixedTime(new Date(t0)); await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300); await entrar(page, 'b@exemplo.test'); await sleep(1200);
  semRede = true; await lancar(95); await sleep(1200); await sairPorFora(); assert.ok((await copia()).includes('"v":95'), 'a cópia à espera tem o 95'); assert.equal(await page.locator('#lg-wait').count(), 1, 'o aviso aparece logo depois da saída por fora');
  for (const [nome, w, h] of [['cel', 390, 844], ['tab', 820, 1180], ['pc', 1280, 800]]) for (const tema of ['light', 'dark']) { // capturas: 3 tamanhos, 2 temas, aviso e confirmação
    await page.setViewportSize({ width: w, height: h }); await page.emulateMedia({ colorScheme: tema }); await sleep(150);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nome}: sem rolagem lateral na entrada`);
    const toque = await page.locator('#lg-wait button').evaluate((b) => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'); return r.height - parseFloat(a.top) - parseFloat(a.bottom); }); assert.ok(toque >= 44, `${nome}: área de toque do Descartar (${toque})`);
    await page.screenshot({ path: path.join(SHOTS, `r4-d6-entrada-aviso-${nome}-${tema}.png`) });
    await page.click('#lg-wait [data-a=waitask]'); await page.screenshot({ path: path.join(SHOTS, `r4-d6-entrada-confirmar-${nome}-${tema}.png`) }); await page.click('#lg-wait [data-a=waitkeep]'); }
  await page.setViewportSize({ width: 1280, height: 900 }); await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => localStorage.setItem('manga:v1', '{"ficticio":1}'));
  await page.click('#lg-wait [data-a=waitask]'); await page.click('#lg-wait [data-a=waitdrop]'); await sleep(150);
  assert.equal(await copia(), null, '"Descartar" apagou real:v1'); assert.equal(await page.locator('#lg-wait').count(), 0, 'o aviso saiu da tela'); assert.equal(await page.evaluate(() => localStorage.getItem('manga:v1')), '{"ficticio":1}', '"Descartar" não toca na chave do Manga');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'lg-e', 'o foco vai para o e-mail');
  await page.reload(); await page.waitForSelector('#lg-e'); await sleep(300); assert.equal(await page.locator('#lg-wait').count(), 0, 'recarregar: continua sem aviso');
  semRede = false; await entrar(page, 'b@exemplo.test'); await sleep(1500); assert.ok(!valores('u-b').includes(95), 'o que foi descartado não foi para a conta'); assert.ok(!JSON.stringify(await copia()).includes('"v":95'), 'nem voltou para o aparelho');
  // 18) Rodada 5 (R5-04): duas abas da mesma conta; a pendência está na OUTRA aba e a aba do botão não tem nada por enviar.
  //     Antes, o botão saía sem perguntar e o lançamento da outra aba sumia. Agora a aba do botão pergunta às outras
  //     (canal 'real:saida') e olha a cópia do aparelho; havendo pendência em qualquer das duas, mostra "Sair sem enviar?".
  const antes18 = valores('u-b');
  // 18a) Controle: outra aba aberta SEM pendência. Sair não pergunta nada.
  const aba3 = await ctx.newPage(); const errs3 = []; aba3.on('pageerror', (e) => errs3.push(String(e)));
  await aba3.goto(`http://localhost:${PORT}/`); await aba3.waitForSelector('#side .brand:visible, .first, .tut'); await sleep(800);
  await noMes(); await page.click('[data-a=logout]'); await page.waitForSelector('#lg-e'); assert.equal(await page.isVisible('#sheet .modal'), false, '18a: outra aba sem pendência, Sair não pergunta');
  await aba3.waitForSelector('#lg-e'); await sleep(600); await entrar(page, 'b@exemplo.test'); await aba3.waitForSelector('#side .brand:visible, .first, .tut'); await sleep(1000);
  // 18b) A outra aba (acordada) lança sem conseguir enviar. A cópia do aparelho é regravada sem a marca de pendência, como
  //      se a aba do botão tivesse gravado por último: o aviso tem de vir só da resposta da outra aba.
  semRede = true;
  await aba3.click('#side [data-a=add]'); await aba3.fill('#e-v', '96'); await aba3.click('form[data-f=entry] button[type=submit]'); await sleep(1200);
  assert.deepEqual(valores('u-b'), antes18, '18b: o 96 não subiu (rede caída)');
  await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('real:v1')); o.pend = []; localStorage.setItem('real:v1', JSON.stringify(o)); });
  await noMes(); assert.match(await page.textContent('#c-conta'), /Está tudo salvo/, '18b: a aba do botão não tem nada por enviar');
  await page.click('[data-a=logout]'); await page.waitForSelector('#sheet .modal');
  assert.equal(await page.textContent('#sh-t'), 'Sair sem enviar?', '18b: a aba do botão pergunta antes de sair');
  assert.match(await page.textContent('#sheet [role=alert]'), /^Há uma alteração em outra aba do Real que ainda não foi para a conta\. Sair apaga a cópia deste aparelho: o que não foi enviado se perde\.$/);
  assert.match(await page.textContent('#sheet .small'), /^Sair aqui também sai da outra aba\./);
  assert.deepEqual(await page.$$eval('#sheet .m-foot .btn', (bs) => bs.map((b) => b.textContent)), ['Ficar', 'Sair mesmo assim']);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Ficar', '18b: o foco começa em "Ficar"');
  await page.screenshot({ path: path.join(SHOTS, 'r5-04-sair-com-pendencia-em-outra-aba-pc.png') });
  await page.click('#sheet .btn.primary[data-a=close]'); await sleep(200);
  assert.ok(await page.isVisible('#side .brand') && await aba3.isVisible('#side .brand'), '18b: "Ficar": as duas abas continuam dentro');
  semRede = false; await sleep(6500); // a outra aba tenta de novo sozinha, 5 s depois da falha
  assert.deepEqual(valores('u-b'), [...antes18, 96].sort((a, b) => a - b), '18b: com a rede de volta, o lançamento da outra aba chegou à conta');
  assert.deepEqual(errs3, [], 'sem erro de página na aba 3'); await aba3.close();
  // 18c) A outra aba está dormindo (só processa avisos entre abas 1,5 s depois, mais que a espera da pergunta): não responde
  //      a tempo. O aviso vem da cópia do aparelho, que guarda a pendência dela. "Sair mesmo assim" perde o que o aviso disse.
  const aba4 = await ctx.newPage(); const errs4 = []; aba4.on('pageerror', (e) => errs4.push(String(e)));
  await aba4.addInitScript(() => { const add = BroadcastChannel.prototype.addEventListener; BroadcastChannel.prototype.addEventListener = function (t, fn, o) { return add.call(this, t, t === 'message' ? (ev) => setTimeout(() => fn.call(this, ev), 1500) : fn, o); }; });
  await aba4.goto(`http://localhost:${PORT}/`); await aba4.waitForSelector('#side .brand:visible, .first, .tut'); await sleep(800);
  semRede = true;
  await aba4.click('#side [data-a=add]'); await aba4.fill('#e-v', '97'); await aba4.click('form[data-f=entry] button[type=submit]'); await sleep(1200);
  // R5-04a (achado do Léo): no uso real a aba do botão SEMPRE recebe o evento de foco antes do toque em Sair. Antes ela
  // regravava a cópia do aparelho sem a pendência da outra e saía sem aviso; agora adota a fila da outra aba (real:pend:*).
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1500);
  await noMes(); await page.click('[data-a=logout]'); await page.waitForSelector('#sheet .modal');
  assert.match(await page.textContent('#sheet [role=alert]'), /^Há (uma alteração|alterações, nesta aba e em outra aba do Real,) que ainda não (foi|foram) para a conta\./, '18c: aba dormindo e aba do botão de volta ao foco: o aviso aparece (a pendência foi adotada)');
  await page.click('[data-a=logoutgo]'); await page.waitForSelector('#lg-e'); await aba4.waitForSelector('#lg-e'); await sleep(800);
  assert.equal(await copia(), null, '18c: "Sair mesmo assim": nenhuma cópia fica no aparelho');
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('real:pend:'))), [], '18c: nem a fila de aba nenhuma');
  assert.deepEqual(errs4, [], 'sem erro de página na aba 4'); await aba4.close();
  semRede = false; await sleep(600); await entrar(page, 'b@exemplo.test'); await sleep(1500);
  assert.deepEqual(valores('u-b'), [...antes18, 96].sort((a, b) => a - b), '18c: o 97 se perdeu, como o aviso disse; o 96 segue na conta');
  semRede = false;
  assert.deepEqual(semTrava, [], 'toda consulta a real_docs, todos e manga_docs levou o id da conta');
  assert.deepEqual(semDono, [], `nenhum pedido de dados saiu sem sessão: ${JSON.stringify(semDono)}`);
  assert.deepEqual(errs, [], 'sem erro de página');
  console.log('ok: troca de conta', JSON.stringify({ contaA: valores('u-a'), contaB: valores('u-b'), documentosB: [...docs['u-b'].keys()], pedidosTodos }));
  await browser.close();
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
