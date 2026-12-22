// Revisão do Léo na R5-07d (Manga, conta que demora a responder): os casos 3 e 4 de
// entregas/rodada-5/seguranca-privacidade/R5-07-casos-leo.json, que nunca tinham rodado.
// Uso: monte o Manga com projeto fictício FORA do repositório dele e sirva:
//   cd <Manga> && VITE_SUPABASE_URL=https://ficticio.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=chave-publica-ficticia npx vite build web --outDir <pasta> --emptyOutDir
//   npx vite preview web --outDir <pasta> --port 4874 --strictPort &
//   CASO=3 MANGA_DIR=<Manga> NODE_PATH=/opt/node-tools/node_modules node entregas/open-finance/seguranca/R5-07d-casos-3-e-4.cjs 4874     (e CASO=4)
// Tudo fictício: Supabase de mentira do próprio Manga (scripts/servidor-de-mentira.cjs); nada sai para a internet.
// Conta A: 10 pesos, 7 itens de compras, 2 receitas, metas. Fica UMA alteração por enviar (água de hoje) e a sessão é
// encerrada por fora: no aparelho sobra só a cópia enxuta.
// Caso 3: a sessão volta ao aparelho SEM passar pelo formulário do Manga (como quando a pessoa entra pelo Real, no mesmo
//         endereço) e o Manga abre sem rede nenhuma; a pessoa registra 1 peso e 1 item; a rede volta. Esperado: 11 e 8.
// Caso 4: a mesma conta entra pelo formulário, a leitura da conta não chega; a pessoa cria 1 receita e salva as metas;
//         a leitura volta. Esperado: 3 receitas, metas calculadas (não as padrão), e 10 pesos e 7 itens como estavam.
// Sai com 0 se nada se perdeu, 1 se a conta perdeu dado.
const { chromium } = require('playwright');
const path = require('path');
const MANGA = process.env.MANGA_DIR || path.join(__dirname, '..', '..', '..', '..', 'gutoaranda', 'manga');
const { criar, contaExemplo, dia } = require(path.join(MANGA, 'scripts', 'servidor-de-mentira.cjs'));
const PORT = process.argv[2] || 4874, URL0 = `http://localhost:${PORT}/`, CASO = process.env.CASO || '3';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const srv = criar(); contaExemplo(srv, 'u-a');
  const log = {}; for (let i = 1; i <= 10; i++) log[dia(-7 * i)] = 70 + i / 10;
  srv.manga['u-a'].set('weights', { log });
  srv.manga['u-a'].set('kitchen', { recipes: [{ id: 'r-fic-1', name: 'Receita fictícia 1', y: 4, ing: [['Arroz, tipo 1, cozido', 400]], custom: 1 }, { id: 'r-fic-2', name: 'Receita fictícia 2', y: 2, ing: [['Feijão, carioca, cozido', 300]], custom: 1 }], stock: [], products: [] });
  let leituraFora = false, tudoFora = false; const pedidosSemRede = [];
  const handler = async (route) => { const r = route.request(), u = new URL(r.url()); if (tudoFora && u.hostname !== 'localhost') { pedidosSemRede.push(`${r.method()} ${u.pathname}`); return route.abort('internetdisconnected'); } if (leituraFora && r.method() === 'GET' && r.url().includes('/rest/v1/manga_docs')) return route.abort('internetdisconnected'); return srv.handler(route); };
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.route('**/*', handler);
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('   ERRO DE PAGINA', String(e)));
  const entrar = async () => { await page.waitForSelector('#lg-e'); await page.fill('#lg-e', 'a@exemplo.test'); await page.fill('#lg-p', 'senha-ficticia'); await page.click('form[data-f=login] button[type=submit]'); await page.waitForSelector('#nav button'); await sleep(900); };
  const ir = async (v) => { await page.evaluate((x) => { location.hash = x; }, v); await sleep(300); };
  const copia = () => page.evaluate(() => JSON.parse(localStorage.getItem('manga:v1') || 'null'));
  const conta = () => { const p = srv.manga['u-a'].get('profile') || {}; return { pesos: Object.keys(srv.manga['u-a'].get('weights')?.log || {}).length, compras: (srv.manga['u-a'].get('shop')?.items || []).length, receitas: (srv.manga['u-a'].get('kitchen')?.recipes || []).length, metas: p.t?.kcal ?? null, idade: p.age ?? null }; };

  // Espera a fila do aparelho esvaziar (até 15 s): com 3,5 s fixos o caso 4 completo falhava só por pressa do roteiro (o envio chegava perto de 4 s).
  const esperarEnvio = async () => { for (let i = 0; i < 30; i++) { await sleep(500); const c = await copia(); if (c && Array.isArray(c.pend) && c.pend.length === 0) break; } await sleep(300); };
  await page.goto(URL0); await entrar();
  const antes = conta(); console.log(`caso ${CASO}. conta antes:`, JSON.stringify(antes));
  const sessaoGuardada = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); return [k, localStorage.getItem(k)]; });
  srv.semRede = true; await ir('hoje'); await page.click('[data-a=water]'); await sleep(700);
  const fora = await ctx.newPage(); await fora.goto(URL0); await sleep(600);
  await fora.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); localStorage.removeItem(k); const ch = new BroadcastChannel(k); ch.postMessage({ event: 'SIGNED_OUT', session: null }); ch.close(); });
  await page.waitForSelector('#lg-e'); await sleep(300);
  const c = await copia(); console.log('cópia à espera: campos', JSON.stringify(Object.keys(c || {})), 'pend', JSON.stringify(c?.pend));
  srv.semRede = false;
  if (CASO === '3') {
    // A sessão volta ao aparelho por fora do formulário (outra página do mesmo endereço grava a chave da sessão) e a rede cai inteira.
    await fora.evaluate(([k, v]) => localStorage.setItem(k, v), sessaoGuardada); await fora.close();
    tudoFora = true; await page.reload(); await page.waitForSelector('#nav button', { timeout: 15000 }); await sleep(1200);
    console.log('abriu dentro da conta, sem rede; pedidos que falharam:', pedidosSemRede.length);
    await ir('voce'); await page.fill('#w-new', '71,5'); await page.click('form[data-f=weight] button[type=submit]'); await sleep(500);
    await ir('compras'); await page.fill('#shop-new', 'Item novo fictício'); await page.click('form[data-f=shopadd] button[type=submit]'); await sleep(500);
    console.log('por enviar depois de mexer:', JSON.stringify((await copia())?.pend));
    tudoFora = false; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await esperarEnvio();
  } else {
    await fora.close(); leituraFora = true; await entrar();
    const MEXE = process.env.MEXE || 'receita,metas'; // para isolar: MEXE=receita ou MEXE=metas
    if (MEXE.includes('receita')) {
    await ir('cozinha'); await page.click('[data-a=newrec]'); await page.fill('#rc-n', 'Receita fictícia nova'); await page.fill('#rc-q', 'arroz'); await page.dispatchEvent('#rc-q', 'input'); await sleep(400);
    await page.click('#rc-res [data-a=ingadd]'); await sleep(300); await page.fill('[data-ing="0"]', '200'); await page.click('[data-a=recsave]'); await sleep(500);
    }
    if (MEXE.includes('metas')) {
    await ir('voce'); await page.fill('#g-age', '33'); await page.fill('#g-h', '170'); await page.fill('#g-w', '70'); await page.click('form[data-f=goals] button[type=submit]'); await sleep(500);
    }
    console.log('por enviar depois de mexer:', JSON.stringify((await copia())?.pend));
    leituraFora = false; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await esperarEnvio();
  }
  const fim = conta(); console.log('conta depois:', JSON.stringify(fim), '| gravações:', srv.gravacoes.slice(-8).join(' '));
  await browser.close();
  const M = process.env.MEXE || 'receita,metas';
  const perdeu = CASO === '3' ? (fim.pesos !== 11 || fim.compras !== 8 || fim.receitas !== 2 || fim.metas == null)
    : (fim.pesos !== 10 || fim.compras !== 7 || fim.receitas !== (M.includes('receita') ? 3 : 2) || fim.metas == null || fim.idade !== (M.includes('metas') ? 33 : 30));
  console.log(perdeu ? `FALHOU caso ${CASO}: a conta não ficou como o esperado` : `ok caso ${CASO}: nada se perdeu`);
  process.exit(perdeu ? 1 : 0);
})().catch((e) => { console.error('ERRO DO ROTEIRO', String(e).slice(0, 500)); process.exit(2); });
