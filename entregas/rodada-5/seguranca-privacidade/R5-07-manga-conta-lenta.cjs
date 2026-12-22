// Revisão do Léo, R5-07b (Manga): a cópia enxuta e a conta que demora a responder.
// Uso: monte o Manga com projeto fictício, sirva (npx vite preview web --port 4899 --strictPort) e rode
//      MANGA_DIR=<pasta do Manga> node R5-07-manga-conta-lenta.cjs 4899
// Tudo fictício: Supabase de mentira do próprio Manga (scripts/servidor-de-mentira.cjs); nada sai para a internet.
//
// Cenário: a conta A tem 10 pesos, 7 itens de compras, 2 receitas e metas. Fica UMA alteração por enviar (água de hoje).
// A sessão é encerrada por fora. A mesma conta entra de novo, mas a leitura da conta não chega (rede ruim depois de
// entrar). Enquanto isso, a pessoa registra o peso do dia e põe um item na lista. A rede volta.
// Esperado (nada se perde): a conta fica com 11 pesos e 8 itens de compras.
// Variante: PRIMEIRO=1 pula a parte da cópia (aparelho novo, sem cópia nenhuma): entra já com a leitura da conta fora do ar.
// Sai com 0 se nada se perdeu, 1 se a conta perdeu dado. Imprime os números nos dois casos.
const { chromium } = require('playwright');
const path = require('path');
const MANGA = process.env.MANGA_DIR || path.join(__dirname, '..', '..', '..', '..', 'gutoaranda', 'manga');
const { criar, contaExemplo, dia } = require(path.join(MANGA, 'scripts', 'servidor-de-mentira.cjs'));
const PORT = process.argv[2] || 4899, URL0 = `http://localhost:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const srv = criar(); const { hoje } = contaExemplo(srv, 'u-a');
  const log = {}; for (let i = 1; i <= 10; i++) log[dia(-7 * i)] = 70 + i / 10; // 10 pesos fictícios, um por semana
  srv.manga['u-a'].set('weights', { log });
  srv.manga['u-a'].set('kitchen', { recipes: [{ id: 'r-fic-1', name: 'Receita fictícia 1', y: 4, ing: [['Arroz, tipo 1, cozido', 400]], custom: 1 }, { id: 'r-fic-2', name: 'Receita fictícia 2', y: 2, ing: [['Feijão, carioca, cozido', 300]], custom: 1 }], stock: [], products: [] });
  let leituraFora = false;
  const handler = async (route) => { const r = route.request(); if (leituraFora && r.method() === 'GET' && r.url().includes('/rest/v1/manga_docs')) return route.abort('internetdisconnected'); return srv.handler(route); };
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await ctx.route('**/*', handler);
  const page = await ctx.newPage();
  const entrar = async () => { await page.waitForSelector('#lg-e'); await page.fill('#lg-e', 'a@exemplo.test'); await page.fill('#lg-p', 'senha-ficticia'); await page.click('form[data-f=login] button[type=submit]'); await page.waitForSelector('#nav button'); await sleep(900); };
  const ir = async (v) => { await page.evaluate((x) => { location.hash = x; }, v); await sleep(300); };
  const copia = () => page.evaluate(() => JSON.parse(localStorage.getItem('manga:v1') || 'null'));
  const tela = () => page.evaluate(() => document.querySelector('#scroll').innerText.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').slice(0, 260));
  const conta = () => ({ pesos: Object.keys(srv.manga['u-a'].get('weights')?.log || {}).length, compras: (srv.manga['u-a'].get('shop')?.items || []).length, receitas: (srv.manga['u-a'].get('kitchen')?.recipes || []).length, metas: srv.manga['u-a'].get('profile')?.t?.kcal ?? null });

  await page.goto(URL0);
  if (!process.env.PRIMEIRO) {
    await entrar();
    console.log('1. conta antes:', JSON.stringify(conta()));
    srv.semRede = true; await ir('hoje'); await page.click('[data-a=water]'); await sleep(700);
    console.log('2. por enviar:', JSON.stringify((await copia()).pend));
    const fora = await ctx.newPage(); await fora.goto(URL0); await sleep(600);
    await fora.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); localStorage.removeItem(k); const ch = new BroadcastChannel(k); ch.postMessage({ event: 'SIGNED_OUT', session: null }); ch.close(); });
    await page.waitForSelector('#lg-e'); await fora.close(); await sleep(300);
    const c = await copia();
    console.log('3. cópia à espera: campos', JSON.stringify(Object.keys(c || {})), 'pend', JSON.stringify(c?.pend), 'tamanho', JSON.stringify(c || '').length);
  } else console.log('variante PRIMEIRO: aparelho sem cópia nenhuma; conta antes:', JSON.stringify(conta()));
  srv.semRede = false; leituraFora = true; // a conta aceita a entrada, mas a leitura dos dados não chega
  await entrar();
  console.log('4. tela Hoje com a conta sem responder:', JSON.stringify(await tela()));
  await ir('voce'); console.log('   tela Você:', JSON.stringify(await tela()));
  const temPeso = await page.$('#w-new');
  if (temPeso) { await page.fill('#w-new', '71,5'); await page.click('form[data-f=weight] button[type=submit]'); await sleep(500); } else console.log('   (campo de peso não está na tela)');
  await ir('compras'); console.log('   tela Compras:', JSON.stringify(await tela()));
  if (await page.$('#shop-new')) { await page.fill('#shop-new', 'Item novo fictício'); await page.click('form[data-f=shopadd] button[type=submit]'); await sleep(500); } else console.log('   (campo de compras não está na tela)');
  console.log('5. por enviar depois de mexer:', JSON.stringify((await copia())?.pend));
  leituraFora = false; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(2500);
  const fim = conta();
  console.log('6. conta depois:', JSON.stringify(fim), '| gravações:', srv.gravacoes.slice(-8).join(' '));
  await browser.close();
  const perdeu = fim.pesos < 11 || fim.compras < 8 || fim.receitas < 2 || fim.metas == null;
  console.log(perdeu ? `FALHOU: a conta perdeu dado (esperado 11 pesos e 8 itens; ficou com ${fim.pesos} e ${fim.compras})` : 'ok: nada se perdeu (11 pesos, 8 itens, 2 receitas, metas)');
  process.exit(perdeu ? 1 : 0);
})().catch((e) => { console.error('ERRO DO ROTEIRO', e); process.exit(2); });
