// Os três apps juntos no mesmo endereço: Real em /real/, Aranda em /treinos/ e Manga em /manga/.
//
// Uso:  node scripts/tres-apps.cjs                 monta os três, serve numa porta livre e roda todas as conferências
//       node scripts/tres-apps.cjs --so caches     só uma conferência (ou várias: --so atalhos,caches); --lista mostra todas
//       node scripts/tres-apps.cjs --servir 4900   monta, serve na porta 4900 e fica no ar (para abrir no navegador); Ctrl+C encerra
//       node scripts/tres-apps.cjs --pronto <pasta>   não monta: usa uma pasta que já tem real/, treinos/ e manga/ dentro
// Onde estão os vizinhos: ARANDA_DIR e MANGA_DIR (padrão: ../gutoaranda/treinos e ../gutoaranda/manga, ao lado do Real).
// O resultado fica em entregas/rodada-5/tres-apps-<commit do Real>.json (--saida <pasta> muda o lugar), com o commit e o
// estado (limpo ou com alteração fora de commit) dos TRÊS repositórios: Bia e Léo conferem o mesmo build por aí.
// Sai com 0 se tudo passou, 1 se alguma conferência falhou (lista todas no fim), 2 se não deu para montar ou servir.
//
// É CONDIÇÃO PARA PUBLICAR os três no mesmo endereço (ver INTEGRACAO.md, "Roteiro do conjunto").
//
// O que ele faz:
//  - MONTA cada app com o `vite build` do próprio repositório, para uma pasta temporária (nada é escrito nos repositórios
//    dos vizinhos), com um projeto de banco FICTÍCIO (https://projeto-ficticio.supabase.co): nenhum pedido chega ao banco
//    de verdade. As pastas dos atalhos são as do web/.env de cada app.
//  - SERVE os três num servidor próprio, só com as três pastas: a raiz do endereço responde 404 (nenhum outro site junto).
//  - Responde ao que seria o Supabase com um banco de mentira, em memória (contas e dados fictícios). Todo pedido a
//    qualquer OUTRO endereço é barrado e anotado: aparecer um é falha (código ou rede de terceiros).
//
// As conferências (cada uma roda mesmo que outra falhe):
//  atalhos    entra uma vez (no Real) e vai e volta pelos atalhos, nas seis direções, no celular e no PC, sem perder a sessão
//  caches     cada app guarda só arquivos da pasta dele, em cache com o prefixo dele; o guardião de cada um vale só para a
//             pasta dele; ativar um não apaga o cache dos outros
//  enderecos  #constructor, #__proto__, #toString e #nada em cada app (abrindo direto e trocando com o app aberto): sem erro
//             e sem código ou valor quebrado na tela
//  manifesto  abrir o manifesto pela barra de endereço não troca a página guardada; sem rede, o app abre (e não um texto)
//  copia      sessão encerrada por OUTRO app (Sair no Real, para o Manga e o Aranda; Sair no Manga, para o Real) com alteração
//             por enviar: no aparelho fica só o que falta enviar, com o dono; o que a conta já tem (renda, peso, remédio) sai
//  saida      sair por um app (Real, Aranda, Manga) e ler o aparelho SEM abrir os outros dois: o que a conta já tem sai, o que
//             falta enviar fica com conta e data; com e sem rede, com aba aberta, com aba fechada no meio e com a saída falhando
//  barras     Manga: a resposta do Open Food Facts (de mentira, com HTML no nome do produto) aparece como texto e nada roda
//  abas       Real: duas abas da mesma conta com alteração por enviar numa delas (S10 e S2 do roteiro de abas); Manga e
//             Aranda têm a mesma causa e ainda NÃO estão cobertos
//  vivo       o que muda num app aparece nos outros sem tocar em nada: lado a lado, em dois aparelhos, saindo logo e com folha aberta
//  atalho     SB-3: custo posto no Aranda e lista mexida no Manga, com toque no atalho do Real logo em seguida: o Real já abre com
//             eles; sem conseguir enviar, a tela pergunta antes, e com "Ficar" nada se perde
//  politica   durante tudo isso: nenhuma violação da política de conteúdo, nenhum pedido a terceiros, script só do próprio site
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const path = require('path'); const http = require('http'); const os = require('os');
const { spawn, execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..');
const BANCO = 'projeto-ficticio.supabase.co', CHAVE_SESSAO = 'sb-projeto-ficticio-auth-token';
const ESTRANHOS = ['constructor', '__proto__', 'toString', 'nada'];
const TAMANHOS = { cel: [390, 844], pc: [1280, 800] };

/* ---------- os três apps: onde moram e como reconhecer cada tela ---------- */
const APPS = {
  real: { nome: 'Real', pasta: '/real/', dir: RAIZ, prefixo: 'real-', guardado: ['real:v1'],
    dentro: 'body:not(.out) #main h1', fora: '#lg-e',
    // onde ficam os atalhos: no cartão Conta de Ajustes (e na barra lateral, no PC)
    atalho: async (p, alvo) => { await p.goto(p.url().replace(/#.*$/, '') + '#ajustes'); return p.locator(`#c-apps a[data-app="${alvo}"]`); },
    casa: (p) => p.evaluate(() => ({ hash: location.hash, marcada: document.querySelector('#nav [aria-current="page"]')?.dataset.v ?? null, texto: document.getElementById('main').innerText })), casaEsperada: { hash: '#semana', marcada: 'semana' },
    outraTela: '#fixas' },
  aranda: { nome: 'Aranda', pasta: '/treinos/', dir: process.env.ARANDA_DIR || path.join(RAIZ, '..', 'gutoaranda', 'treinos'), prefixo: 'aranda-', guardado: [],
    dentro: '#app-main', fora: '.login-card', // Ajustes também tem campo de senha
    atalho: async (p, alvo, tam) => { await p.goto(p.url().replace(/#.*$/, '') + '#/agenda'); await p.waitForSelector('#app-main'); return p.locator(`${tam === 'pc' ? '.nav' : '.apps-foot'} a.sib[href="${APPS[alvo].pasta}"]`); },
    casa: (p) => p.evaluate(() => ({ marcada: document.querySelector('.nav-inner a.on')?.textContent.trim() ?? null, texto: document.getElementById('app-main').innerText })), casaEsperada: { marcada: 'Hoje' },
    outraTela: '#/agenda' },
  manga: { nome: 'Manga', pasta: '/manga/', dir: process.env.MANGA_DIR || path.join(RAIZ, '..', 'gutoaranda', 'manga'), prefixo: 'manga-', guardado: ['manga:v1'],
    dentro: '#nav:not([hidden]) button', fora: '#lg-e',
    atalho: async (p, alvo) => { await p.goto(p.url().replace(/#.*$/, '') + '#ajustes'); return p.locator(`a.sib[href="${APPS[alvo].pasta}"]`); },
    casa: (p) => p.evaluate(() => ({ hash: location.hash, marcada: document.querySelector('#nav [aria-current="page"]')?.dataset.v ?? null, texto: document.getElementById('scroll').innerText })), casaEsperada: { hash: '#hoje', marcada: 'hoje' },
    outraTela: '#compras' },
};
const IDS = Object.keys(APPS);

/* ---------- linha de comando ---------- */
const CONFS = []; const conferencia = (id, nome, fn) => CONFS.push({ id, nome, fn });
const uso = (m) => { console.error(`${m}\nUso: node scripts/tres-apps.cjs [--so id[,id]] [--pronto pasta] [--servir porta] [--saida pasta] | --lista`); process.exit(2); };
const A = { so: null, pronto: null, servir: null, saida: path.join(RAIZ, 'entregas', 'rodada-5'), lista: false };
{ const av = process.argv.slice(2);
  for (let i = 0; i < av.length; i++) { const a = av[i];
    if (a === '--lista') A.lista = true;
    else if (a === '--so') A.so = (av[++i] || '').split(',').filter(Boolean);
    else if (a === '--pronto') A.pronto = path.resolve(av[++i] || uso('--pronto pede uma pasta.'));
    else if (a === '--servir') { A.servir = Number(av[++i]); if (!Number.isInteger(A.servir) || A.servir < 1024) uso('--servir pede uma porta (1024 ou mais).'); }
    else if (a === '--saida') A.saida = path.resolve(av[++i] || uso('--saida pede uma pasta.'));
    else uso(`Não entendi "${a}".`); } }

/* ---------- montar ---------- */
const git = (dir, c) => { try { return execFileSync('git', c.split(' '), { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return ''; } };
const retrato = (id) => { const d = APPS[id].dir, temGit = git(d, 'rev-parse --show-toplevel') === fs.realpathSync(d); if (!temGit) return { app: APPS[id].nome, pasta: APPS[id].pasta, repositorio: d, branch: '', commit: `pasta avulsa ${path.basename(d)}`, alteracoes_fora_de_commit: [] };
  return { app: APPS[id].nome, pasta: APPS[id].pasta, repositorio: d, branch: git(d, 'rev-parse --abbrev-ref HEAD'), commit: git(d, 'rev-parse --short HEAD'), alteracoes_fora_de_commit: git(d, 'status --porcelain -- web package.json').split('\n').filter(Boolean).map((l) => l.trim()) }; };
function montarUm(id, destino) {
  return new Promise((resolve, reject) => {
    const app = APPS[id], vite = path.join(app.dir, 'node_modules', 'vite', 'bin', 'vite.js');
    if (!fs.existsSync(vite)) return reject(new Error(`${app.nome}: não achei o Vite em ${app.dir} (rode npm install lá, ou acerte ${id === 'real' ? 'a pasta' : `${id.toUpperCase()}_DIR`}).`));
    let saida = '';
    const f = spawn(process.execPath, [vite, 'build', 'web', '--outDir', path.join(destino, app.pasta), '--emptyOutDir', '--logLevel', 'warn'], { cwd: app.dir, env: { ...process.env, VITE_SUPABASE_URL: `https://${BANCO}`, VITE_SUPABASE_PUBLISHABLE_KEY: 'chave-ficticia' } });
    f.stdout.on('data', (d) => { saida += d; }); f.stderr.on('data', (d) => { saida += d; });
    f.on('close', (cod) => (cod === 0 && fs.existsSync(path.join(destino, app.pasta, 'index.html')) ? resolve() : reject(new Error(`${app.nome}: o build falhou (código ${cod}).\n${saida.trim().split('\n').slice(-12).join('\n')}`))));
  });
}

/* ---------- servir: só as três pastas, nada na raiz ---------- */
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm' };
function servir(raiz, porta = 0) {
  const pastas = IDS.map((id) => APPS[id].pasta);
  const srv = http.createServer((req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
    const semBarra = pastas.find((x) => p === x.slice(0, -1)); if (semBarra) { res.writeHead(301, { location: semBarra }); return res.end(); }
    if (!pastas.some((x) => p.startsWith(x)) || p.includes('..')) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Aqui só existem /real/, /treinos/ e /manga/.'); }
    let arq = path.join(raiz, p); if (p.endsWith('/')) arq = path.join(arq, 'index.html');
    fs.readFile(arq, (err, buf) => { if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Não existe.'); }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(arq).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : buf); });
  });
  return new Promise((resolve, reject) => { srv.on('error', reject); srv.listen(porta, '127.0.0.1', () => resolve(srv)); });
}

/* ---------- o banco de mentira (o que seria o Supabase), em memória ---------- */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const CONTAS = { 'a@exemplo.test': 'u-a', 'b@exemplo.test': 'u-b' };
const sessao = (uid) => ({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: `r-${uid}`, user: { id: uid, aud: 'authenticated', role: 'authenticated', email: Object.keys(CONTAS).find((e) => CONTAS[e] === uid) } });
const quem = (req) => { try { return JSON.parse(Buffer.from((req.headers().authorization || '').split('.')[1], 'base64url').toString()).sub; } catch (e) { return null; } };
const pad = (n) => String(n).padStart(2, '0');
const dia = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// Marcas para a conferência "copia": o que a conta JÁ TEM (não pode sobrar no aparelho depois de uma saída por fora).
const PESO_NA_CONTA = 87.65, REMEDIO_NA_CONTA = 'Remedio ficticio que a conta ja tem';
function criarBanco() {
  const srv = { tabelas: { 'u-a': {}, 'u-b': {} }, semEnvio: false, paraFora: [], ultimos: [], entradasComSenha: 0, saidas: 0, seq: 1000 };
  const t = (uid, nome) => (srv.tabelas[uid][nome] ||= []);
  // Conta A, fictícia: o Manga já configurado (abre em Hoje), com peso; o Aranda com uma tarefa e um remédio; o Real com renda.
  const hoje = dia(0), carimbo = '2026-01-01T00:00:00+00:00';
  t('u-a', 'manga_docs').push({ user_id: 'u-a', id: 'profile', updated_at: carimbo, data: { started: true, sex: 'f', age: 30, h: 165, w: 65, act: 1.375, goal: 0, tdee: null, t: { kcal: 2000, p: 104, c: 261, f: 60, fib: 28, water: 2250, base: 2000, floored: false } } },
    { user_id: 'u-a', id: 'weights', updated_at: carimbo, data: { log: { [dia(-3)]: PESO_NA_CONTA } } },
    { user_id: 'u-a', id: 'shop', updated_at: carimbo, data: { items: [{ id: 's1', name: 'Arroz fictício', qty: '1 kg', cat: 'm', done: false, src: 'manual', when: dia(2) }] } });
  t('u-a', 'todos').push({ id: 101, user_id: 'u-a', text: 'Tarefa fictícia de hoje', date: hoje, done: false, created_at: '2026-01-01T00:00:01Z' });
  t('u-a', 'medications').push({ id: 201, user_id: 'u-a', name: REMEDIO_NA_CONTA, dose: '1 comprimido', times: ['08:00'], as_needed: false, active: true, created_at: '2026-01-01T00:00:02Z', updated_at: carimbo });
  t('u-a', 'real_docs').push({ user_id: 'u-a', id: 'cfg', updated_at: carimbo, data: { income: [{ id: 'i', name: 'Salário fictício', v: 3100, day: 5 }], ws: 1, groups: [{ id: 'mercado', name: 'Mercado', c: '--g1' }, { id: 'outros', name: 'Outros', c: '--g8' }], rules: {}, market: 0, closes: {} } });
  srv.handler = async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
    if (url.hostname !== BANCO) { srv.paraFora.push(`${req.method()} ${url.origin}${url.pathname}`); return route.abort(); }
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
    const json = (status, body) => { srv.ultimos.push(`${req.method()} ${url.pathname.replace('/rest/v1/', '')} → ${status}`); return route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) }); };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
    if (url.pathname.startsWith('/auth/v1/token')) { const b = req.postDataJSON() || {}; if (b.email) srv.entradasComSenha++; const uid = CONTAS[b.email] || String(b.refresh_token || '').slice(2); return srv.tabelas[uid] ? json(200, sessao(uid)) : json(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'x' }); }
    if (url.pathname.startsWith('/auth/v1/logout')) { srv.saidas++; return route.fulfill({ status: 204, headers: cors, body: '' }); }
    const uid = quem(req);
    if (url.pathname.startsWith('/auth/v1/')) return srv.tabelas[uid] ? json(200, sessao(uid).user) : json(401, { message: 'sem sessão' });
    if (!srv.tabelas[uid]) return json(401, { message: 'sem sessão' });
    if (!url.pathname.startsWith('/rest/v1/')) return json(200, {}); // funções e arquivos: nada a fazer aqui
    const nome = url.pathname.slice('/rest/v1/'.length), linhas = t(uid, nome), q = url.searchParams, um = (req.headers().accept || '').includes('vnd.pgrst.object'), volta = (req.headers().prefer || '').includes('return=representation');
    const filtros = [...q.entries()].filter(([k, v]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k) && v.startsWith('eq.')).map(([k, v]) => [k, v.slice(3)]);
    const casa = (l) => filtros.every(([k, v]) => String(l[k]) === v);
    const responde = (status, rows) => (um ? (rows.length === 1 ? json(status, rows[0]) : json(406, { code: 'PGRST116', message: 'a consulta não devolveu exatamente uma linha', details: `${rows.length} rows` })) : json(status, rows));
    if (req.method() === 'GET') return responde(200, linhas.filter(casa));
    if (srv.semEnvio) return route.abort('internetdisconnected');
    const carimba = (l) => { if (typeof l.updated_at === 'string') l.updated_at = l.updated_at.replace('Z', '+00:00'); return l; };
    if (req.method() === 'POST') {
      const corpo = req.postDataJSON(), novas = Array.isArray(corpo) ? corpo : [corpo], junta = (req.headers().prefer || '').includes('merge-duplicates');
      const chave = (q.get('on_conflict') || 'id').split(',').filter((c) => c !== 'user_id'), feitas = [];
      for (const n of novas) { const l = carimba({ user_id: uid, ...n }); if (l.id == null && chave.includes('id')) l.id = ++srv.seq;
        const i = chave.length ? linhas.findIndex((x) => chave.every((c) => String(x[c]) === String(l[c]))) : -1;
        if (i >= 0 && !junta) return json(409, { code: '23505', message: 'duplicate key value violates unique constraint' });
        if (i >= 0) linhas[i] = { ...linhas[i], ...l }; else linhas.push(l); feitas.push(i >= 0 ? linhas[i] : l); }
      return volta ? responde(201, feitas) : json(201, []);
    }
    if (req.method() === 'PATCH') { const alvo = linhas.filter(casa); for (const l of alvo) Object.assign(l, carimba({ ...req.postDataJSON() })); return volta ? responde(200, alvo) : json(200, []); }
    if (req.method() === 'DELETE') { const alvo = linhas.filter(casa); srv.tabelas[uid][nome] = linhas.filter((l) => !alvo.includes(l)); return volta ? responde(200, alvo) : json(200, []); }
    return json(405, { message: 'método não previsto' });
  };
  return srv;
}

/* ---------- navegador: uma "visita" é um navegador novo, com o banco de mentira e os ouvidos ligados ---------- */
let navegador = null, SITE = '';
const vigia = { csp: [], erros: [], paraFora: [], scriptsDeFora: [], paginas: 0 }; // junta o que todas as conferências viram (para a "politica")
async function visita({ tam = 'cel', guardiao = true } = {}) {
  const banco = criarBanco(), erros = [];
  const ctx = await navegador.newContext({ viewport: { width: TAMANHOS[tam][0], height: TAMANHOS[tam][1] }, locale: 'pt-BR', serviceWorkers: guardiao ? 'allow' : 'block' });
  ctx.setDefaultTimeout(12000); await ctx.route('**/*', banco.handler);
  // A própria página avisa quando a política de conteúdo barra algo (além do aviso que o navegador escreve no console).
  await ctx.addInitScript(() => { document.addEventListener('securitypolicyviolation', (e) => console.error(`VIOLACAO-DA-POLITICA ${e.violatedDirective} ${e.blockedURI} em ${location.pathname}`)); });
  ctx.on('page', (p) => { vigia.paginas++;
    p.on('pageerror', (e) => { const m = `${new URL(p.url()).pathname}: ${e.message}`; erros.push(m); vigia.erros.push(m); });
    p.on('console', (m) => { const t = m.text(), onde = (() => { try { return new URL(p.url()).pathname; } catch (e) { return '?'; } })();
      if (/Content Security Policy|VIOLACAO-DA-POLITICA/i.test(t)) vigia.csp.push(`${onde}: ${t.slice(0, 220)}`);
      else if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(t)) { erros.push(`${onde}: ${t.slice(0, 220)}`); vigia.erros.push(`${onde}: ${t.slice(0, 220)}`); } });
    p.on('request', (r) => { const u = new URL(r.url()); if (r.resourceType() === 'script' && u.origin !== SITE) vigia.scriptsDeFora.push(r.url()); }); });
  const p = await ctx.newPage();
  const v = { ctx, p, banco, erros, tam,
    url: (id, hash = '') => `${SITE}${APPS[id].pasta}${hash}`,
    /** Em que app a página está e se está dentro (com sessão) ou na tela de entrada. */
    estado: async (id, pg = p) => { const app = APPS[id];
      try { await pg.waitForSelector(`${app.dentro}, ${app.fora}`, { timeout: 12000 }); }
      catch (e) { const t = (await pg.evaluate(() => document.body?.innerText ?? '').catch(() => '')).replace(/\s+/g, ' ').slice(0, 160); throw new Error(`o ${app.nome} não chegou nem à tela do app nem à tela de entrada em 12 s (${new URL(pg.url()).pathname}${new URL(pg.url()).hash}). Na tela: "${t}". Últimos pedidos ao banco: ${banco.ultimos.slice(-4).join(' | ')}`); }
      await pg.waitForTimeout(350); return (await pg.locator(app.fora).count()) ? 'fora' : 'dentro'; },
    abrir: async (id, hash = '', pg = p) => { await pg.goto(`${SITE}${APPS[id].pasta}${hash}`); return v.estado(id, pg); },
    entrarPeloReal: async () => { assert.strictEqual(await v.abrir('real'), 'fora', 'sem sessão, o Real mostra a tela de entrada'); await p.fill('#lg-e', 'a@exemplo.test'); await p.fill('#lg-p', 'senha-ficticia'); await p.click('form[data-f=login] button[type=submit]'); await p.waitForSelector(APPS.real.dentro); await p.waitForTimeout(700); },
    sessaoGuardada: (pg = p) => pg.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) || 'null')?.user?.id ?? null; } catch (e) { return 'ilegível'; } }, CHAVE_SESSAO),
    guardiaoPronto: (pg = p) => pg.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 4000); }); }),
    fim: async () => { vigia.paraFora.push(...banco.paraFora); await ctx.close().catch(() => {}); },
  };
  return v;
}
const msgDe = (e) => String(e?.message ?? e).split(/\n\s*\+ actual - expected/)[0].replace(/\s+/g, ' ').trim(); // o Node cola um "+ actual - expected" depois da mensagem: fica só a mensagem
const quebrado = (texto) => (texto.match(/\[object [A-Za-z]+\]|function [\w$]*\s*\(|\bundefined\b|\bNaN\b|=>\s*[{(]/) || [null])[0];

/* ---------- 1. atalhos: ida e volta sem perder a sessão ---------- */
conferencia('atalhos', 'ida e volta pelos atalhos, nas seis direções, sem perder a sessão (celular e PC)', async (ok) => {
  const ROTA = ['real', 'aranda', 'manga', 'real', 'manga', 'aranda', 'real']; // passa pelas seis direções
  for (const tam of Object.keys(TAMANHOS)) {
    const v = await visita({ tam }); const { p } = v;
    try {
      await v.entrarPeloReal(); assert.strictEqual(await v.sessaoGuardada(), 'u-a');
      const feitos = [];
      for (let i = 1; i < ROTA.length; i++) { const de = ROTA[i - 1], para = ROTA[i], rotulo = `${tam}: ${APPS[de].nome} → ${APPS[para].nome}`;
        const link = await APPS[de].atalho(p, para, tam); await link.first().waitFor({ state: 'attached', timeout: 5000 }).catch(() => {});
        assert.strictEqual(await link.count(), 1, `${rotulo}: o ${APPS[de].nome} não desenhou o atalho para ${APPS[para].pasta} (pasta errada no web/.env dele?)`);
        assert.strictEqual(await link.getAttribute('href'), APPS[para].pasta, `${rotulo}: o atalho aponta para a pasta combinada`);
        await link.scrollIntoViewIfNeeded(); await Promise.all([p.waitForURL((u) => u.pathname === APPS[para].pasta, { timeout: 10000 }), link.click()]);
        assert.strictEqual(await v.estado(para), 'dentro', `${rotulo}: o ${APPS[para].nome} abriu na tela de entrada (a sessão não foi reconhecida)`);
        assert.strictEqual(await v.sessaoGuardada(), 'u-a', `${rotulo}: a sessão guardada continua sendo a da conta que entrou`);
        feitos.push(`${APPS[de].nome} → ${APPS[para].nome}`); }
      // voltar do navegador depois de um atalho: o app anterior também continua com a sessão
      await p.goBack(); await p.waitForTimeout(400); const voltou = IDS.find((id) => new URL(p.url()).pathname === APPS[id].pasta); assert.ok(voltou, `voltar do navegador caiu em ${p.url()}`); assert.strictEqual(await v.estado(voltou), 'dentro', `${tam}: voltar do navegador para o ${APPS[voltou].nome} mantém a sessão`);
      assert.strictEqual(v.banco.entradasComSenha, 1, `${tam}: a senha foi pedida uma vez só (foram ${v.banco.entradasComSenha})`); assert.strictEqual(v.banco.saidas, 0, `${tam}: ninguém encerrou a sessão`);
      assert.strictEqual(v.erros.join(' | '), '', `${tam}: erro de página ou de console: ${v.erros.join(' | ')}`);
      ok(`${tam}: uma entrada só (no Real) e ${feitos.length} travessias pelos atalhos, todas com a sessão de pé: ${feitos.join(', ')}; e o voltar do navegador`);
    } finally { await v.fim(); }
  }
});

/* ---------- 2. caches e guardiões: cada um no seu quadrado ---------- */
conferencia('caches', 'cada app guarda só o que é dele; o guardião de cada um vale só para a pasta dele e não apaga o cache dos outros', async (ok) => {
  const v = await visita(); const { p } = v;
  try {
    // Antes de qualquer app: um cache velho de cada um e um que não é de nenhum dos três.
    await p.goto(v.url('real', 'manifest.webmanifest'));
    await p.evaluate(async () => { for (const k of ['real-v0', 'aranda-v0', 'manga-v0', 'de-ninguem']) await (await caches.open(k)).put(`/marca-${k}`, new Response(k)); });
    await v.entrarPeloReal(); await v.guardiaoPronto();
    const chaves = () => p.evaluate(() => caches.keys().then((k) => k.sort()));
    const depoisDoReal = await chaves();
    assert.ok(!depoisDoReal.includes('real-v0'), 'o Real não apagou a versão antiga dele');
    for (const k of ['aranda-v0', 'manga-v0', 'de-ninguem']) assert.ok(depoisDoReal.includes(k), `ativar o guardião do Real apagou "${k}", que não é dele (tem: ${depoisDoReal})`);
    for (const id of ['aranda', 'manga']) { const antes = await chaves();
      assert.strictEqual(await v.abrir(id), 'dentro', `${APPS[id].nome} abre com a sessão`); await v.guardiaoPronto(); await p.waitForTimeout(600);
      const ks = await chaves(); assert.ok(!ks.includes(`${id}-v0`), `o ${APPS[id].nome} não apagou a versão antiga dele`);
      for (const k of antes.filter((x) => !x.startsWith(APPS[id].prefixo))) assert.ok(ks.includes(k), `ativar o guardião do ${APPS[id].nome} apagou "${k}", que não é dele (tem: ${ks})`); }
    // Segunda volta: cada app é aberto de novo, para guardar o que guarda durante o uso.
    for (const id of IDS) { await v.abrir(id); await p.waitForTimeout(500); }
    const mapa = await p.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname); return o; });
    const donos = {};
    for (const [k, caminhos] of Object.entries(mapa)) { if (k === 'de-ninguem') continue;
      const dono = IDS.find((id) => k.startsWith(APPS[id].prefixo)); assert.ok(dono, `há um cache sem o prefixo de nenhum dos três: "${k}"`);
      const fora = caminhos.filter((c) => !c.startsWith(APPS[dono].pasta)); assert.deepStrictEqual(fora, [], `o cache "${k}", do ${APPS[dono].nome}, guarda arquivo de fora da pasta ${APPS[dono].pasta}`);
      (donos[dono] ||= []).push(`${k} (${caminhos.length})`); }
    for (const id of IDS) assert.ok(donos[id]?.length, `o ${APPS[id].nome} não guardou nada (sem cache "${APPS[id].prefixo}…")`);
    assert.deepStrictEqual(mapa['de-ninguem'], ['/marca-de-ninguem'], 'o cache que não é de nenhum dos três ficou como estava');
    const regs = await p.evaluate(() => navigator.serviceWorker.getRegistrations().then((rs) => rs.map((r) => [new URL(r.scope).pathname, new URL(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL).pathname]).sort()));
    assert.deepStrictEqual(regs, IDS.map((id) => [APPS[id].pasta, `${APPS[id].pasta}sw.js`]).sort(), 'três guardiões, cada um valendo só para a pasta dele');
    assert.strictEqual((await (await v.ctx.request.get(`${SITE}/`)).status()), 404, 'não há site na raiz do endereço');
    ok(`caches: ${IDS.map((id) => `${APPS[id].nome}: ${donos[id].join(' e ')}`).join('; ')}; todos só com arquivos da própria pasta; versões antigas de cada um apagadas pelo dono, e nenhum apagou o que não é dele`);
    ok(`guardiões: ${regs.map(([esc]) => esc).join(', ')}; nada na raiz (404)`);
  } finally { await v.fim(); }
});

/* ---------- 3. endereços estranhos ---------- */
conferencia('enderecos', `endereços estranhos (${ESTRANHOS.map((e) => `#${e}`).join(', ')}) em cada app, sem erro e sem código na tela`, async (ok, falha) => {
  const v = await visita({ guardiao: false }); const { p } = v;
  try {
    await v.entrarPeloReal();
    for (const id of IDS) { const app = APPS[id]; let ruins = 0;
      assert.strictEqual(await v.abrir(id), 'dentro'); await p.waitForTimeout(500);
      for (const nome of ESTRANHOS) for (const como of ['abrindo direto', 'trocando com o app aberto']) {
        const antes = v.erros.length;
        try {
          if (como === 'abrindo direto') { await p.goto('about:blank'); await p.goto(v.url(id, `#${nome}`)); assert.strictEqual(await v.estado(id), 'dentro'); }
          else { await p.goto(v.url(id, app.outraTela)); await v.estado(id); await p.evaluate((x) => { location.hash = x; }, nome); }
          await p.waitForTimeout(450);
          const e = await app.casa(p), q = quebrado(e.texto);
          assert.strictEqual(q, null, `a tela mostra código ou valor quebrado ("${q}"): ${e.texto.replace(/\s+/g, ' ').slice(0, 90)}`);
          assert.ok(e.texto.trim().length > 20, 'a tela ficou vazia');
          for (const [k, esperado] of Object.entries(app.casaEsperada)) assert.strictEqual(e[k], esperado, k === 'hash' ? `o endereço ficou em ${e[k]}; devia ser acertado para ${esperado}` : `a tela marcada é ${e[k]}; devia ser a inicial (${esperado})`);
          assert.strictEqual(v.erros.slice(antes).join(' | '), '', `erro de página ou de console: ${v.erros.slice(antes).join(' | ')}`);
        } catch (e) { ruins++; falha(`${app.nome} #${nome}, ${como}: ${msgDe(e).slice(0, 300)}`); }
      }
      if (!ruins) ok(`${app.nome}: ${ESTRANHOS.map((e) => `#${e}`).join(', ')}, abrindo direto e trocando com o app aberto: cai na tela inicial, sem erro`);
    }
  } finally { await v.fim(); }
});

/* ---------- 4. manifesto x página guardada (o que a R5-07 leva ao Manga e ao Aranda) ---------- */
conferencia('manifesto', 'abrir o manifesto pela barra de endereço não troca a página guardada; sem rede, o app abre', async (ok, falha) => {
  for (const id of IDS) { const app = APPS[id], v = await visita(); const { p } = v;
    try {
      await v.entrarPeloReal(); assert.strictEqual(await v.abrir(id), 'dentro'); await v.guardiaoPronto(); await p.waitForTimeout(800);
      await p.reload(); await v.estado(id); await p.waitForTimeout(600); // segunda carga: já pelo guardião, que guarda o que faltava
      await p.goto(v.url(id, 'manifest.webmanifest')); assert.match(await p.textContent('body'), /"name"/, 'o manifesto foi entregue'); await p.waitForTimeout(500);
      await p.goto(v.url(id, 'icon.svg')); await p.waitForTimeout(400);
      await v.ctx.setOffline(true);
      await p.goto(v.url(id)).catch(() => {});
      const tela = await p.waitForSelector(`${app.dentro}, ${app.fora}`, { timeout: 8000 }).then(() => true, () => false);
      const corpo = (await p.textContent('body').catch(() => '') || '').replace(/\s+/g, ' ').slice(0, 70), tipo = await p.evaluate(() => document.contentType).catch(() => '?');
      assert.ok(tela, `depois de abrir manifest.webmanifest e icon.svg na barra de endereço, sem rede o ${app.nome} não abre: no lugar da tela veio ${tipo} ("${corpo}"). O guardião (web/public/sw.js) guardou o arquivo no lugar da página; a correção é a do Real: só guardar como página resposta boa E em HTML`);
      ok(`${app.nome}: abrir o manifesto e o ícone na barra de endereço não troca a página guardada; sem rede, a tela abre`);
    } catch (e) { falha(`${app.nome}: ${msgDe(e).slice(0, 460)}`); } finally { await v.ctx.setOffline(false).catch(() => {}); await v.fim(); }
  }
});

/* ---------- 5. cópia que espera a conta (o que a R5-07 leva ao Manga e ao Aranda) ---------- */
// Lê tudo o que o endereço guarda no aparelho, como texto: localStorage inteiro e o IndexedDB "treinos" (Aranda).
const noAparelho = (p) => p.evaluate(async () => {
  const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
  const idb = {}; const bancos = indexedDB.databases ? await indexedDB.databases() : [{ name: 'treinos' }];
  for (const { name } of bancos) { await new Promise((fim) => { const r = indexedDB.open(name); r.onerror = () => fim();
    r.onsuccess = () => { const db = r.result, lojas = [...db.objectStoreNames]; if (!lojas.length) { db.close(); return fim(); } const tx = db.transaction(lojas, 'readonly'); let falta = lojas.length;
      for (const l of lojas) { const s = tx.objectStore(l), ks = s.getAllKeys(), vs = s.getAll(); vs.onsuccess = () => { ks.result.forEach((k, i) => { idb[`${name}/${l}/${String(k)}`] = JSON.stringify(vs.result[i]); }); if (!--falta) { db.close(); fim(); } }; vs.onerror = () => { if (!--falta) { db.close(); fim(); } }; } }; }); }
  return { ls, idb };
});
conferencia('copia', 'sessão encerrada por fora com alteração por enviar: no aparelho fica só o que falta enviar, com o dono', async (ok, falha) => {
  // Quem encerra a sessão é sempre OUTRO app, em outra aba do mesmo navegador: o dono da cópia só fica sabendo depois.
  const SAIR = { real: (v, aba) => sairPor(v, 'real', aba), manga: (v, aba) => sairPor(v, 'manga', aba) }; // confirma o aviso de que o vizinho tem algo por enviar
  const CASOS = {
    real: { saiPor: 'manga', pendente: 'Gasto pendente ficticio do Real', jaNaConta: 'Salário fictício', oQue: 'a renda',
      altera: async (p, v) => { await v.abrir('real', '#semana'); await p.waitForTimeout(600); await p.locator('[data-a="add"]:visible').first().click(); await p.fill('#e-v', '12,34'); await p.click('[data-a="enota"]'); await p.fill('#e-n', 'Gasto pendente ficticio do Real'); await p.click('#sheet button[type=submit]'); await p.waitForTimeout(1300); },
      copia: (g) => Object.entries(g.ls).filter(([k]) => k.startsWith('real:')).map(([k, x]) => `${k}=${x}`).join('\n') },
    manga: { saiPor: 'real', pendente: 'Item pendente ficticio do Manga', jaNaConta: String(PESO_NA_CONTA), oQue: 'o peso (dado de saúde)',
      altera: async (p, v) => { await v.abrir('manga', '#compras'); await p.fill('#shop-new', 'Item pendente ficticio do Manga'); await p.click('form[data-f=shopadd] button[type=submit]'); await p.waitForTimeout(1000); },
      copia: (g) => Object.entries(g.ls).filter(([k]) => k.startsWith('manga')).map(([k, x]) => `${k}=${x}`).join('\n') },
    aranda: { saiPor: 'real', pendente: 'Tarefa pendente ficticia do Aranda', jaNaConta: REMEDIO_NA_CONTA, oQue: 'o remédio (dado de saúde)',
      altera: async (p, v) => { await v.abrir('aranda', '#/pendencias'); await p.waitForSelector('form.todo-add input'); await p.fill('form.todo-add input', 'Tarefa pendente ficticia do Aranda'); await p.press('form.todo-add input', 'Enter'); await p.waitForTimeout(1200); },
      copia: (g) => Object.entries(g.idb).map(([k, x]) => `${k}=${x}`).join('\n') },
  };
  for (const [id, caso] of Object.entries(CASOS)) { const app = APPS[id], v = await visita({ guardiao: false }); const { p } = v;
    try {
      await v.entrarPeloReal(); assert.strictEqual(await v.abrir(id), 'dentro'); await p.waitForTimeout(900);
      const antes = caso.copia(await noAparelho(p));
      assert.ok(antes.includes(caso.jaNaConta), `preparo: com a sessão de pé, a cópia do ${app.nome} no aparelho tem ${caso.oQue} que veio da conta (se não tem, esta conferência não prova nada)`);
      v.banco.semEnvio = true; await caso.altera(p, v); // a gravação falha como rede caída: a alteração fica por enviar
      assert.ok(caso.copia(await noAparelho(p)).includes(caso.pendente), `preparo: a alteração por enviar está na cópia do ${app.nome}`);
      assert.ok(!JSON.stringify(v.banco.tabelas['u-a']).includes(caso.pendente), 'preparo: a alteração não chegou à conta');
      const por = APPS[caso.saiPor].nome, aba = await v.ctx.newPage(); await SAIR[caso.saiPor](v, aba);
      assert.strictEqual(await v.sessaoGuardada(aba), null, `o ${por} encerrou a sessão do endereço`);
      await p.waitForTimeout(600); assert.strictEqual(await v.abrir(id), 'fora', `depois de sair pelo ${por}, o ${app.nome} mostra a tela de entrada`); await p.waitForTimeout(700);
      const depois = caso.copia(await noAparelho(p)), tela = (await p.textContent('body')).replace(/\s+/g, ' ');
      assert.ok(!tela.includes(caso.pendente) && !tela.includes(caso.jaNaConta), `a tela de entrada do ${app.nome} mostra dado da conta que saiu`);
      assert.ok(!depois.includes(caso.jaNaConta), `sessão encerrada pelo ${por} com alteração por enviar no ${app.nome}: ${caso.oQue} que a conta JÁ TEM continua guardado neste aparelho (${depois.length} caracteres de cópia). A regra do Real é ficar só o que falta enviar, com dono e data, por prazo limitado`);
      assert.ok(depois.includes(caso.pendente), `o ${app.nome} apagou a alteração que ainda não tinha sido enviada: ela se perdeu sem aviso`);
      assert.ok(depois.includes('u-a'), `a cópia que ficou no ${app.nome} não diz de que conta é`);
      ok(`${app.nome}: depois de Sair no ${por} com alteração por enviar, o aparelho guarda só a alteração pendente, com o dono; ${caso.oQue} que a conta já tem saiu (cópia de ${antes.length} para ${depois.length} caracteres)`);
    } catch (e) { falha(`${app.nome}: ${msgDe(e).slice(0, 460)}`); } finally { await v.fim(); }
  }
});

/* ---------- 5a. saida: sair por um app enxuga os outros dois, SEM abri-los (item 17) ---------- */
// Tudo é lido no aparelho logo depois da saída, sem abrir os vizinhos: abrir esconderia a falta, porque cada app também se
// limpa sozinho. Casos do parecer do Léo; o número do caso está em cada linha.
/* Exceções aceitas pela Claudia, com nome. Cada uso sai na tela ("exceção") e no resultado. Só vale o que está descrito aqui: o resto falha. */
const EXCECOES = {
  'LEO-21': '"Apagar todos os meus dados", no Manga, deixa na conta as medidas do corpo e no aparelho as fotos, e os pesos voltam delas',
  'LEO-22': 'sair pelo Real ou pelo Aranda deixa no aparelho manga:corpo:dono, só com o código da conta',
};
/** LEO-22: tira da cópia do Manga (linhas "chave=valor") só a linha manga:corpo:dono que tem APENAS o código desta conta. */
function semDonoDoCorpo(copia, uid, excecao) {
  const aceita = `manga:corpo:dono=${JSON.stringify({ uid })}`, linhas = copia.split('\n').filter(Boolean), resto = linhas.filter((l) => l !== aceita);
  if (resto.length < linhas.length) excecao('LEO-22');
  return resto.join('\n');
}
/** LEO-21: o que sobrou nos documentos do Manga depois de "Apagar". Aceita só peso igual ao da medida do mesmo dia; devolve o resto, que é falha. */
function sobrasDoApagar(docs, medidas, excecao) {
  const vazio = (x) => x == null || x === 0 || (Array.isArray(x) && !x.length), sobras = [];
  for (const { id, data } of docs) {
    if (id === 'avisos') { if (!vazio(data.porcoes_na_geladeira) || Object.values(data.dias || {}).some((d) => Object.keys(d.comer || {}).length || !vazio(d.cozinhar) || d.comprar)) sobras.push(`avisos=${JSON.stringify(data)}`); continue; } // o Manga refaz sozinho; sem dado, fica em branco
    for (const [campo, x] of Object.entries(data || {})) {
      if (vazio(x) || (id === 'kitchen' && campo === 'corpo' && x === 1)) continue; // corpo: 1 é só a marca de que os pesos já subiram
      if (id === 'weights' && campo === 'log') { for (const [d, kg] of Object.entries(x)) if (medidas.some((m) => m.date === d && m.weight_kg === kg)) excecao('LEO-21'); else sobras.push(`weights/${d}=${kg}`); continue; }
      sobras.push(`${id}/${campo}=${JSON.stringify(x)}`); }
  }
  return sobras;
}
const JA_TEM = { real: 'Salário fictício', manga: String(PESO_NA_CONTA), aranda: REMEDIO_NA_CONTA };
const PENDENTE = { real: 'Gasto pendente ficticio do Real', manga: 'Item pendente ficticio do Manga', aranda: 'Tarefa pendente ficticia do Aranda' };
const ALTERA = {
  real: async (v, p) => { await v.abrir('real', '#semana', p); await p.waitForTimeout(600); await p.locator('[data-a="add"]:visible').first().click(); await p.fill('#e-v', '12,34'); await p.click('[data-a="enota"]'); await p.fill('#e-n', PENDENTE.real); await p.click('#sheet button[type=submit]'); await p.waitForTimeout(1300); },
  manga: async (v, p) => { await v.abrir('manga', '#compras', p); await p.fill('#shop-new', PENDENTE.manga); await p.click('form[data-f=shopadd] button[type=submit]'); await p.waitForTimeout(1000); },
  aranda: async (v, p) => { await v.abrir('aranda', '#/pendencias', p); await p.waitForSelector('form.todo-add input'); await p.fill('form.todo-add input', PENDENTE.aranda); await p.press('form.todo-add input', 'Enter'); await p.waitForTimeout(1200); },
};
const AJUSTES = { real: '#ajustes', manga: '#ajustes', aranda: '#/ajustes' };
/** Toca em Sair no app `id`, já aberto em Ajustes; confirma o aviso, se vier. Devolve o texto do aviso ('' sem aviso). */
async function tocarSair(id, p, prazo = 60000) {
  const fora = p.locator(APPS[id].fora).first(); let aviso = '';
  if (id === 'aranda') { await p.getByRole('button', { name: 'Sair da conta' }).click(); const c = p.locator('.confirm[role=alertdialog]'); await Promise.race([c.waitFor({ timeout: prazo }), fora.waitFor({ timeout: prazo })]).catch(() => {}); if (await c.count()) { aviso = await c.innerText(); await c.locator('button').last().click(); } } else {
    await p.click('[data-a=logout]'); await Promise.race([p.locator('[data-a=logoutgo]').waitFor({ timeout: prazo }), fora.waitFor({ timeout: prazo })]).catch(() => {}); // o Manga pode levar uns segundos para perguntar (tenta enviar antes)
    if (id === 'real' && await p.locator('[data-a=logoutgo]').count()) { aviso = await p.locator('#sheet').innerText(); await p.click('[data-a=logoutgo]'); }
    if (id === 'manga' && await p.locator('[data-a=logoutgo]').count()) { aviso = await p.locator('#sheet').innerText(); await p.click('[data-a=logoutgo]'); } }
  await fora.waitFor({ timeout: prazo }); await p.waitForTimeout(500); return aviso.replace(/\s+/g, ' ');
}
const sairPor = async (v, id, p = v.p) => { assert.strictEqual(await v.abrir(id, AJUSTES[id], p), 'dentro'); await p.waitForTimeout(500); return tocarSair(id, p); };
const doApp = (g, id) => (id === 'aranda' ? Object.entries(g.idb).filter(([k]) => !k.includes('fotos:')) : Object.entries(g.ls).filter(([k]) => k.startsWith(`${id}:`) && !k.endsWith(':saiu'))).map(([k, x]) => `${k}=${x}`).join('\n');
const osTres = async (v) => { await v.entrarPeloReal(); for (const id of ['aranda', 'manga']) { assert.strictEqual(await v.abrir(id), 'dentro'); await v.p.waitForTimeout(900); } const g = await noAparelho(v.p); for (const id of IDS) assert.ok(doApp(g, id).includes(JA_TEM[id]), `preparo: a cópia do ${APPS[id].nome} tem o que veio da conta`); };
const entrarPor = async (v, id, p = v.p) => { assert.strictEqual(await v.abrir(id, '', p), 'fora'); await p.fill('input[type=email]', 'a@exemplo.test'); await p.fill('input[type=password]', 'senha-ficticia'); await p.click('button[type=submit], button.primary'); await p.waitForSelector(APPS[id].dentro); await p.waitForTimeout(900); };
/** Lê e grava no aparelho a partir de uma página do endereço que não é nenhum dos apps. */
const NEUTRA = 'manifest.webmanifest';
const noKv = (p, grava, apaga = []) => p.evaluate(({ grava, apaga }) => new Promise((ok, erro) => { const r = indexedDB.open('treinos'); r.onerror = () => erro(r.error); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'), s = t.objectStore('kv'); grava.forEach(([k, x]) => s.put(x, k)); apaga.forEach((k) => s.delete(k)); t.oncomplete = () => { r.result.close(); ok(); }; }; }), { grava, apaga });
const outrosDe = (id) => IDS.filter((x) => x !== id);
/** Depois da saída: em cada vizinho, o que a conta já tem saiu; e o pendente, se havia, ficou com conta e data. */
function conferirVizinhos(g, por, comFila, caso, excecao) {
  for (const id of outrosDe(por)) { const t = id === 'manga' ? semDonoDoCorpo(doApp(g, id), 'u-a', excecao) : doApp(g, id), nome = APPS[id].nome;
    assert.ok(!t.includes(JA_TEM[id]), `${caso}: saiu pelo ${APPS[por].nome} e "${JA_TEM[id]}", que a conta já tem, continua na cópia do ${nome}`);
    if (comFila) { assert.ok(t.includes(PENDENTE[id]), `${caso}: a alteração do ${nome} que faltava enviar sumiu`); assert.ok(t.includes('u-a') && /"at":\d{13}/.test(t), `${caso}: o que ficou do ${nome} não diz a conta e a data`); } else assert.strictEqual(t, '', `${caso}: sobrou cópia do ${nome}`);
    if (comFila && id === 'manga') assert.deepStrictEqual(t.split('\n').map((l) => l.split('=')[0]).filter((k) => k !== 'manga:v1' && !k.startsWith('manga:pend:')), [], `${caso}: sobrou outra chave do Manga`); }
}
const chegou = (v, id) => JSON.stringify(v.banco.tabelas['u-a']).split(PENDENTE[id]).length - 1;
const semBanco = (v) => v.ctx.route(`https://${BANCO}/**`, (r) => r.abort('internetdisconnected'));
const comBanco = (v) => v.ctx.unroute(`https://${BANCO}/**`);
const venceAcesso = (p, em = 1000) => p.evaluate(([k, t]) => { const s = JSON.parse(localStorage.getItem(k)); s.expires_at = t; localStorage.setItem(k, JSON.stringify(s)); }, [CHAVE_SESSAO, em]);
conferencia('saida', 'sair por um app tira do aparelho o que a conta já tem nos outros dois, sem abri-los, e guarda o que falta enviar', async (ok, falha, excecao) => {
  const caso = async (nome, fn, opc = {}) => { const v = await visita({ guardiao: false, ...opc }); try { await fn(v, v.p); } catch (e) { falha(`${nome}: ${msgDe(e).slice(0, 430)}`); } finally { await v.fim(); } };
  if (!A.pronto) { const lidos = IDS.map((id) => fs.readFileSync(path.join(APPS[id].dir, 'web', 'src', 'vizinhos.js'), 'utf8')); if (new Set(lidos).size === 1) ok('vizinhos.js é igual nos três repositórios'); else falha('vizinhos.js divergiu entre os três repositórios'); }

  for (const por of IDS) await caso(`1-3, sem fila, pelo ${APPS[por].nome}`, async (v, p) => {
    await osTres(v); const aviso = await sairPor(v, por), g = await noAparelho(p); assert.strictEqual(await v.sessaoGuardada(), null); assert.strictEqual(aviso, '', 'sem nada por enviar, sai sem perguntar');
    conferirVizinhos(g, por, false, '1-3', excecao); assert.strictEqual(doApp(g, por), '', `sobrou cópia do próprio ${APPS[por].nome}`);
    for (const id of outrosDe(por).filter((x) => x !== 'aranda')) assert.ok(!(`${id}:saiu` in g.ls), `gravou ${id}:saiu, que é só do dono`);
    ok(`1-3: saiu pelo ${APPS[por].nome}, sem fila: nada dos três ficou no aparelho${por === 'manga' ? '' : ' (fora a exceção LEO-22)'}`); });

  for (const por of IDS) await caso(`4-6, com fila, pelo ${APPS[por].nome}`, async (v, p) => {
    await osTres(v); v.banco.semEnvio = true; for (const id of outrosDe(por)) await ALTERA[id](v, p);
    const aviso = await sairPor(v, por); for (const id of outrosDe(por)) assert.ok(aviso.includes(APPS[id].nome), `o aviso antes de sair não fala do ${APPS[id].nome}: "${aviso}"`);
    assert.match(aviso, por === 'real' ? /ainda têm alterações para enviar\. Elas ficam neste aparelho até você entrar de novo\./ : /O que falta enviar do Real e do \S+ fica guardado neste aparelho\./); // O Aranda, em conta nova, grava os ajustes de fábrica ao abrir Ajustes: sem envio, essa linha DELE conta no aviso, e é verdade. O que não pode é dizer que a dos vizinhos se perde.
    const dele = por === 'aranda' ? 'O Aranda tem 1 alteração que ainda não foi para a conta. Se sair agora, ela se perde.' : ''; assert.ok(!/se perde/i.test(aviso.replace(dele, '')), `o aviso não pode dizer que a alteração dos vizinhos se perde: "${aviso}"`);
    conferirVizinhos(await noAparelho(p), por, true, '4-6', excecao);
    // 16: fila com 10 dias; entrar e sair de novo pelo mesmo app, sem abrir os vizinhos, não muda a data
    const velha = Date.now() - 10 * 864e5;
    await p.evaluate((at) => { for (const k of ['real:v1', 'manga:v1']) { const o = JSON.parse(localStorage.getItem(k) || 'null'); if (o?.wait) { o.at = at; localStorage.setItem(k, JSON.stringify(o)); } } }, velha);
    if (por !== 'aranda') await noKv(p, [['u-a:meta', { pulledAt: 0, blocked: null, errors: [], wait: 1, at: velha }]]);
    const antes = await noAparelho(p); await entrarPor(v, por); await sairPor(v, por); const depois = await noAparelho(p);
    for (const id of outrosDe(por)) { assert.strictEqual(doApp(depois, id), doApp(antes, id), `16: a cópia do ${APPS[id].nome} à espera mudou na segunda saída`); assert.ok(doApp(depois, id).includes(String(velha))); }
    // entrar de novo envia cada alteração uma vez
    v.banco.semEnvio = false; await entrarPor(v, por); for (const id of outrosDe(por)) { await v.abrir(id); await p.waitForTimeout(2500); assert.strictEqual(chegou(v, id), 1, `ao entrar de novo, a alteração do ${APPS[id].nome} devia chegar à conta uma vez`); }
    assert.ok(JSON.stringify(v.banco.tabelas['u-a']).includes(JA_TEM.manga) && JSON.stringify(v.banco.tabelas['u-a']).includes(JA_TEM.real), 'o que a conta já tinha continua lá');
    ok(`4-6 e 16: saiu pelo ${APPS[por].nome} com fila nos outros dois: avisou, ficou só o pendente, a data de 10 dias não mudou, e entrar de novo enviou cada um uma vez`); });

  await caso('7, só custo de tarefa', async (v, p) => {
    await osTres(v); await v.abrir('real', AJUSTES.real); await noKv(p, [['u-a:custos', { 101: { v: 45, name: 'Tarefa fictícia de hoje', d: dia(0), at: Date.now() } }]]);
    const aviso = await sairPor(v, 'real'), ks = Object.keys((await noAparelho(p)).idb).map((k) => k.split('/')[2]).sort();
    assert.match(aviso, /O Aranda ainda tem alterações/); assert.deepStrictEqual(ks, ['u-a:custos', 'u-a:meta', 'u-a:outbox']); ok('7: só custo de tarefa por enviar: a fila de custos fica e as tabelas saem'); });

  await caso('8, "apagar os meus dados" pendente no Manga', async (v, p) => {
    // A conta tem também refeição, medida e foto do corpo: "Apagar" tira a refeição, a compra, as metas; o corpo é a exceção LEO-21.
    const conta = v.banco.tabelas['u-a'], corpo = { chest_cm: 91.5 }, fotos = [['fotos:u-a:indice', [{ id: 1, date: dia(-3), pose: 'front' }]], ['fotos:u-a:f:1', 'data:ficticio']];
    conta.manga_docs.push({ user_id: 'u-a', id: `d-${dia(-1)}`, updated_at: '2026-01-01T00:00:00+00:00', data: { entries: [{ id: 'e1', name: 'Refeicao ficticia', por: '1 prato', meal: 'almoco', g: 100, kcal: 300, p: 10, c: 40, f: 9, fib: 2, na: 5 }], plan: [], water: 500 } });
    conta.measurements = [{ user_id: 'u-a', date: dia(-3), weight_kg: PESO_NA_CONTA, body_fat: null, waist_cm: 71.5 }]; conta.day_extras = [{ user_id: 'u-a', date: dia(-3), data: { body: corpo } }];
    await osTres(v); await noKv(p, fotos); v.banco.semEnvio = true; await v.abrir('manga', AJUSTES.manga); await p.waitForTimeout(600); await p.click('[data-a=tg][data-k=dados]'); await p.click('[data-a=wipe]'); await p.click('[data-a=wipe]'); await p.waitForTimeout(700);
    await sairPor(v, 'real'); const o = JSON.parse((await noAparelho(p)).ls['manga:v1']); assert.ok(o.wait && o.pend.includes('weights') && o.wiped.includes('weights') && !JSON.stringify(o).includes(JA_TEM.manga), `ficou: ${JSON.stringify(o)}`);
    v.banco.semEnvio = false; await entrarPor(v, 'manga'); await p.waitForTimeout(2000);
    const local = JSON.parse((await noAparelho(p)).ls['manga:v1']), docsLocais = [{ id: 'profile', data: local.profile }, { id: 'weights', data: { log: local.weights } }, { id: 'kitchen', data: local.kit }, { id: 'shop', data: local.shop }, ...Object.entries(local.days).map(([d, data]) => ({ id: `d-${d}`, data }))];
    assert.deepStrictEqual(sobrasDoApagar(conta.manga_docs, conta.measurements, excecao), [], 'depois de "Apagar", sobrou na conta algo que não é do corpo');
    assert.deepStrictEqual(sobrasDoApagar(docsLocais, conta.measurements, excecao), [], 'depois de "Apagar", sobrou no aparelho algo que não é do corpo');
    if (conta.measurements.length || conta.day_extras.some((l) => Object.keys(l.data.body || {}).length) || Object.keys((await noAparelho(p)).idb).some((k) => k.includes('/fotos:'))) excecao('LEO-21');
    ok('8: "apagar os meus dados" ainda não enviado fica guardado e é cumprido ao entrar de novo (menos medidas, fotos e pesos do corpo: LEO-21)'); });

  for (const por of ['real', 'manga']) await caso(`9, Aranda nunca aberto, pelo ${APPS[por].nome}`, async (v, p) => {
    const bancos = () => p.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)); await v.entrarPeloReal();
    // O Manga, ao abrir, cria ele mesmo o banco "treinos" (é onde ficam as fotos do corpo), com a loja do Aranda. O Real não cria nada.
    if (por === 'manga') { await v.abrir('manga'); await p.waitForTimeout(900); } await sairPor(v, por); assert.deepStrictEqual(await bancos(), por === 'manga' ? ['treinos'] : [], 'banco local que não devia existir'); assert.deepStrictEqual((await noAparelho(p)).idb, {}, 'o banco local devia estar vazio');
    if (por === 'manga') assert.deepStrictEqual(await p.evaluate(() => new Promise((fim) => { const r = indexedDB.open('treinos'); r.onsuccess = () => { const l = [...r.result.objectStoreNames]; r.result.close(); fim(l); }; })), ['kv'], 'o banco criado pelo Manga não tem a loja do Aranda');
    await entrarPor(v, por); await ALTERA.aranda(v, p); await p.waitForTimeout(2000); assert.strictEqual(chegou(v, 'aranda'), 1); assert.strictEqual(v.erros.join(' | '), ''); ok(`9: saiu pelo ${APPS[por].nome} sem nunca ter aberto o Aranda; depois o Aranda abriu e gravou`); });

  await caso('10, gravação do Aranda durante a limpeza', async (v, p) => {
    await osTres(v); await v.abrir('real', AJUSTES.real); const aba = await v.ctx.newPage(); await aba.goto(v.url('aranda', NEUTRA));
    // Uma transação de escrita segura a loja por 2,5 s e grava um item da fila no fim: a limpeza espera e tem de ver o item.
    const segura = aba.evaluate((texto) => new Promise((fim) => { const r = indexedDB.open('treinos'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'), s = t.objectStore('kv'), ate = Date.now() + 2500; t.oncomplete = () => { r.result.close(); fim(); };
      const roda = () => { if (Date.now() < ate) s.get('u-a:meta').onsuccess = roda; else s.put([{ n: 'z', table: 'todos', type: 'upsert', key: { id: 5 }, row: { id: 5, text: texto } }], 'u-a:outbox'); }; roda(); }; }), PENDENTE.aranda);
    await p.evaluate((k) => localStorage.removeItem(k), CHAVE_SESSAO); await p.reload(); await p.waitForSelector('#lg-e'); await segura; await p.waitForTimeout(600); // sem a sessão, o Real abre na entrada e limpa
    const g = await noAparelho(p); assert.ok(doApp(g, 'aranda').includes(PENDENTE.aranda), 'o item gravado durante a limpeza sumiu'); assert.ok(!doApp(g, 'aranda').includes(JA_TEM.aranda)); ok('10: item gravado no Aranda enquanto a limpeza esperava a vez continua na fila'); });

  await caso('11, abas abertas com pendência', async (v, p) => {
    await osTres(v); v.banco.semEnvio = true; const abas = {}; for (const id of ['real', 'manga']) { abas[id] = await v.ctx.newPage(); await ALTERA[id](v, abas[id]); }
    await sairPor(v, 'aranda'); await p.waitForTimeout(900); conferirVizinhos(await noAparelho(p), 'aranda', true, '11', excecao);
    for (const id of ['real', 'manga']) { assert.strictEqual(await v.estado(id, abas[id]), 'fora'); const t = await abas[id].textContent('body'); assert.ok(!t.includes(PENDENTE[id]) && !t.includes(JA_TEM[id]), `a aba do ${APPS[id].nome} ainda mostra dado`); } ok('11: abas do Real e do Manga abertas com pendência: a pendência fica e a tela não mostra dado'); });

  await Promise.all([false, true].flatMap((vencido) => IDS.map((por) => caso(`12, sem rede, acesso ${vencido ? 'vencido' : 'válido'}, pelo ${APPS[por].nome}`, async (v, p) => {
    await osTres(v); v.banco.semEnvio = true; for (const id of outrosDe(por)) await ALTERA[id](v, p); await v.abrir(por, AJUSTES[por]); await p.waitForTimeout(800); if (vencido) await venceAcesso(p); await semBanco(v); await v.ctx.setOffline(true);
    const t = Date.now(); await tocarSair(por, p, 90000); const s = ((Date.now() - t) / 1000).toFixed(1); assert.strictEqual(await v.sessaoGuardada(), null); await p.waitForTimeout(500); conferirVizinhos(await noAparelho(p), por, true, '12', excecao);
    ok(`12: sem rede, acesso ${vencido ? 'vencido' : 'válido'}, pelo ${APPS[por].nome}: saiu em ${s} s, enxugou os vizinhos e guardou o pendente`); }))));

  for (const por of IDS) await caso(`13, a sessão não encerra, pelo ${APPS[por].nome}`, async (v, p) => {
    await osTres(v); await v.abrir(por, AJUSTES[por]); await p.waitForTimeout(900); const antes = await noAparelho(p);
    await p.evaluate(() => { const tira = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { if (/auth-token$/.test(k)) throw new Error('falha simulada'); return tira.call(this, k); }; });
    if (por === 'aranda') await p.getByRole('button', { name: 'Sair da conta' }).click(); else await p.click('[data-a=logout]');
    await p.waitForFunction(() => /Não foi possível sair agora\.\s+Nada foi apagado deste aparelho\./.test(document.body.innerText), null, { timeout: 15000 }); const g = await noAparelho(p); assert.strictEqual(await v.sessaoGuardada(), 'u-a');
    for (const id of IDS) assert.strictEqual(doApp(g, id).includes(JA_TEM[id]) && doApp(g, id).length >= doApp(antes, id).length * 0.9, true, `a cópia do ${APPS[id].nome} foi mexida`); assert.ok(!(`${por}:saiu` in g.ls)); assert.strictEqual(await v.estado(por), 'dentro'); ok(`13: a sessão não encerrou pelo ${APPS[por].nome}: avisou e não apagou nada nos três`); });

  for (const por of IDS) await caso(`14, aba fechada no meio, abrindo o ${APPS[por].nome}`, async (v, p) => {
    await osTres(v); await p.goto(v.url(por, NEUTRA)); await p.evaluate((k) => localStorage.removeItem(k), CHAVE_SESSAO); assert.ok(doApp(await noAparelho(p), 'real').includes(JA_TEM.real));
    assert.strictEqual(await v.abrir(por), 'fora'); await p.waitForTimeout(600); const g = await noAparelho(p); for (const id of IDS) assert.strictEqual(id === 'manga' && por !== 'manga' ? semDonoDoCorpo(doApp(g, id), 'u-a', excecao) : doApp(g, id), '', `sobrou cópia do ${APPS[id].nome}`); ok(`14: sessão encerrada sem limpar (aba fechada no meio): abrir o ${APPS[por].nome} termina a limpeza dos três`); });

  await Promise.all(IDS.map((por) => caso(`15, sem rede para renovar, abrindo o ${APPS[por].nome}`, async (v, p) => {
    await osTres(v); await p.goto(v.url(por, NEUTRA)); await venceAcesso(p); await semBanco(v); const antes = await noAparelho(p); await p.goto(v.url(por)); await p.waitForSelector(APPS[por].fora, { timeout: 90000 }); await p.waitForTimeout(800);
    const g = await noAparelho(p); assert.ok(g.ls[CHAVE_SESSAO], 'a sessão continua guardada'); for (const id of outrosDe(por)) assert.strictEqual(doApp(g, id), doApp(antes, id), `a cópia do ${APPS[id].nome} foi mexida`); ok(`15: sessão guardada que não se renova por falta de rede: abrir o ${APPS[por].nome} não toca nos vizinhos`); })));

  await caso('17, na dúvida', async (v, p) => {
    await osTres(v); const novidade = JSON.stringify({ uid: 'u-a', pend: ['novidade'], profile: { x: 1 } }), fila = [{ n: '1', table: 'todos', type: 'upsert', key: { id: 1 }, row: { id: 1 } }], marca = { pulledAt: 0, blocked: null, errors: [], wait: 1, at: Date.now() - 40 * 864e5 };
    await v.abrir('real', AJUSTES.real); await p.evaluate((x) => localStorage.setItem('manga:v1', x), novidade); await noKv(p, [['u-z:outbox', fila], ['u-z:meta', marca]]);
    await sairPor(v, 'real'); let g = await noAparelho(p); assert.strictEqual(g.ls['manga:v1'], novidade); assert.deepStrictEqual([JSON.parse(g.idb['treinos/kv/u-z:outbox']), JSON.parse(g.idb['treinos/kv/u-z:meta'])], [fila, marca]);
    await entrarPor(v, 'aranda'); await v.abrir('aranda', AJUSTES.aranda); await p.evaluate(() => localStorage.setItem('real:v1', '{torto')); await tocarSair('aranda', p); g = await noAparelho(p); assert.strictEqual(g.ls['real:v1'], '{torto'); assert.strictEqual(g.ls['manga:v1'], novidade);
    ok('17: texto ilegível, documento desconhecido, fila vencida e de outra conta ficam como estão'); });

  await caso('18, o que não é cópia da conta', async (v, p) => {
    await osTres(v); await v.guardiaoPronto(); await v.abrir('aranda', AJUSTES.aranda); await v.guardiaoPronto();
    await p.evaluate(() => { const o = { 'real:saiu': '{"uid":"u-a","t":5}', 'manga:saiu': '{"uid":"u-a","t":6}', 'real.theme': 'dark', 'manga.theme': 'dark', 'treinos.theme': 'dark', 'treinos.unit': 'kg', 'treinos.lembretes': '{}' }; Object.entries(o).forEach(([k, x]) => localStorage.setItem(k, x)); }); await noKv(p, [['fotos:u-a:indice', [{ id: 1, date: dia(0) }]], ['fotos:u-a:f:1', 'data:ficticio']]);
    const resto = async () => { const g = await noAparelho(p); return { ls: Object.fromEntries(Object.entries(g.ls).filter(([k]) => /\.|:saiu$/.test(k)).sort()), fotos: Object.entries(g.idb).filter(([k]) => k.includes('fotos:')), caches: await p.evaluate(async () => { const o = {}; for (const k of (await caches.keys()).sort()) o[k] = (await (await caches.open(k)).keys()).map((r) => r.url); return o; }) }; };
    const antes = await resto(); await tocarSair('aranda', p); const depois = await resto(); for (const [k, urls] of Object.entries(antes.caches)) { assert.ok(urls.every((u) => depois.caches[k]?.includes(u)), `o cache ${k} perdeu arquivo`); depois.caches[k] = urls; } // a tela de entrada pode guardar mais um arquivo do site
    for (const k of Object.keys(antes)) assert.strictEqual(JSON.stringify(depois[k]), JSON.stringify(antes[k]), `${k} mudou: ${JSON.stringify(antes[k])} para ${JSON.stringify(depois[k])}`); ok(`18: fotos, temas, preferências, marcas de saída e ${Object.keys(antes.caches).length} caches seguem inteiros`); }, { guardiao: true });

  // LEO-17: acesso vencido e sem rede, sair leva perto de meio minuto. O que a outra aba do MESMO app guarda nesse tempo não
  // estava no aviso: continua no aparelho, a tela de entrada avisa e a mesma conta, ao voltar, recebe uma vez.
  const LISTA = { real: '#semana', manga: '#compras', aranda: '#/pendencias' }, NA_ENTRADA = /esperando a (mesma )?conta|esperam a conta|conta voltar/i;
  const escreve = async (id, p, txt) => {
    if (id === 'real') { await p.locator('[data-a="add"]:visible').first().click(); await p.fill('#e-v', '12,34'); await p.click('[data-a="enota"]'); await p.fill('#e-n', txt); await p.click('#sheet button[type=submit]'); }
    if (id === 'manga') { await p.fill('#shop-new', txt); await p.click('form[data-f=shopadd] button[type=submit]'); }
    if (id === 'aranda') { await p.fill('form.todo-add input', txt); await p.press('form.todo-add input', 'Enter'); }
    await p.waitForTimeout(900); };
  await Promise.all(IDS.flatMap((id) => [false, true].filter((visto) => visto || id !== 'aranda').map((visto) => caso(`LEO-17, ${APPS[id].nome}${visto ? ', com aviso' : ''}`, async (v, p) => {
    const nome = APPS[id].nome, VISTO = 'Item ficticio visto no aviso'; await osTres(v); await v.abrir(id, LISTA[id], p); await p.waitForTimeout(800); if (visto) { v.banco.semEnvio = true; await escreve(id, p, VISTO); }
    const a = await v.ctx.newPage(); await v.abrir(id, AJUSTES[id], a); await a.waitForTimeout(900); const cai = async () => { await venceAcesso(a); await semBanco(v); await v.ctx.setOffline(true); }; if (!visto) await cai(); // com aviso, a rede cai com ele aberto
    if (id === 'aranda') await a.getByRole('button', { name: 'Sair da conta' }).click(); else await a.click('[data-a=logout]');
    if (visto) { // o aviso fala do que já esperava; a pessoa aceita
      const bt = id === 'aranda' ? a.locator('.confirm[role=alertdialog] button').last() : a.locator('[data-a=logoutgo]'); await bt.waitFor({ timeout: 90000 }); await a.waitForTimeout(600); await cai(); await bt.click(); await a.waitForTimeout(3000); } else await a.waitForTimeout(6000);
    assert.strictEqual(await v.sessaoGuardada(a), 'u-a', 'preparo: a saída ainda está em andamento'); await escreve(id, p, PENDENTE[id]); assert.ok(doApp(await noAparelho(a), id).includes(PENDENTE[id]), 'preparo: a outra aba guardou');
    await a.locator(APPS[id].fora).first().waitFor({ timeout: 90000 }); await p.locator(APPS[id].fora).first().waitFor({ timeout: 30000 }); await a.waitForTimeout(1200);
    assert.strictEqual(await v.sessaoGuardada(a), null); const g = doApp(await noAparelho(a), id); assert.ok(g.includes(PENDENTE[id]), 'o que a outra aba guardou durante a saída sumiu do aparelho'); assert.ok(!g.includes(JA_TEM[id]), 'sobrou o que a conta já tem');
    for (const [q, x] of [['a do botão', a], ['a outra', p]]) assert.match(await x.evaluate(() => document.body.innerText), NA_ENTRADA, `a tela de entrada da aba ${q} não avisa que há algo esperando`);
    await a.close(); await v.ctx.setOffline(false); await comBanco(v); v.banco.semEnvio = false; await entrarPor(v, id, p); await p.waitForTimeout(3000); assert.strictEqual(chegou(v, id), 1, 'devia chegar à conta uma vez');
    ok(`LEO-17: ${nome}${visto ? ', com o que já esperava aceito no aviso' : ''}: o que a outra aba guardou durante a saída lenta ficou no aparelho, a entrada avisou e a conta recebeu uma vez`); }))));
  // O contrário: visto no aviso e aceito, sem nada novo depois, some do aparelho, também com a outra aba aberta.
  await Promise.all(IDS.map((id) => caso(`LEO-17, visto e aceito, ${APPS[id].nome}`, async (v, p) => {
    await osTres(v); v.banco.semEnvio = true; await v.abrir(id, LISTA[id], p); await p.waitForTimeout(800); await escreve(id, p, PENDENTE[id]); const a = await v.ctx.newPage(), aviso = await sairPor(v, id, a); assert.match(aviso, /se perde|se perdem|apaga/);
    await p.locator(APPS[id].fora).first().waitFor({ timeout: 30000 }); await a.waitForTimeout(1200); assert.strictEqual(doApp(await noAparelho(a), id), '', 'o que a pessoa aceitou perder ficou no aparelho'); assert.doesNotMatch(await p.evaluate(() => document.body.innerText), NA_ENTRADA);
    ok(`LEO-17: ${APPS[id].nome}: visto no aviso e aceito, com a outra aba aberta: não fica nada`); })));

  // LEO-16: a aba do botão fecha no meio de uma saída lenta. A outra aba segue usando; a saída por fora, depois, não pode apagar a fila dela.
  await Promise.all([['real', 'manga'], ['manga', 'real']].map(([id, por]) => caso(`LEO-16, ${APPS[id].nome}`, async (v, p) => {
    await osTres(v); const a = await v.ctx.newPage(); await v.abrir(id, '', p); await v.abrir(id, AJUSTES[id], a); await a.waitForTimeout(700); await venceAcesso(a); await semBanco(v); await a.click('[data-a=logout]'); await a.waitForTimeout(1500); await a.close();
    assert.ok(await v.sessaoGuardada(), 'preparo: a sessão ainda estava de pé quando a aba fechou'); await venceAcesso(p, 4102444800); await comBanco(v); v.banco.semEnvio = true; await ALTERA[id](v, p);
    const c = await v.ctx.newPage(); await sairPor(v, por, c); await c.waitForTimeout(700); assert.ok(doApp(await noAparelho(c), id).includes(PENDENTE[id]), `a alteração do ${APPS[id].nome} foi apagada sem aviso`); ok(`LEO-16: ${APPS[id].nome}: a aba do botão fechou no meio da saída lenta; depois, sair pelo ${APPS[por].nome} guarda a alteração da outra aba`); })));
});

/* ---------- 5b. barras: o único dado de terceiros que entra nos três apps (R5-02b, achado do Léo) ---------- */
conferencia('barras', 'Manga: resposta do Open Food Facts com HTML no nome do produto aparece como texto, sem rodar nada', async (ok) => {
  const v = await visita({ tam: 'pc', guardiao: false }); const { p } = v; const pedidos = [];
  const NOME = '<img src=x onerror="window.__xss=1">Biscoito fictício', MARCA = '<script>window.__xss=2</script>Marca';
  try {
    // Resposta de mentira no lugar do Open Food Facts (rota registrada por último: vale antes da do banco). Nada sai para a internet.
    await v.ctx.route('https://world.openfoodfacts.org/**', (route) => { pedidos.push(new URL(route.request().url()).pathname);
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ status: 1, product: { product_name: NOME, brands: MARCA, quantity: '<b>200 g</b>', serving_quantity: 30, nutriments: { 'energy-kcal_100g': 480, proteins_100g: 6, carbohydrates_100g: 70, fat_100g: 19 } } }) }); });
    await v.entrarPeloReal(); assert.strictEqual(await v.abrir('manga'), 'dentro'); await p.waitForTimeout(500); const antes = vigia.csp.length;
    await p.click('[data-a=scan]'); await p.waitForFunction(() => document.querySelector('#ean-in') && /Não consegui abrir a câmera|A câmera não foi autorizada/.test(document.querySelector('#sheet').innerText)); // sem câmera, a folha é redesenhada: antes disso, o código digitado some
    await p.fill('#ean-in', '7890000000000'); await p.click('form[data-f=ean] button[type=submit]'); await p.waitForTimeout(1500);
    assert.deepStrictEqual(pedidos, ['/api/v2/product/7890000000000.json'], 'o Manga consultou o código digitado, uma vez');
    const d = await p.evaluate(() => ({ xss: window.__xss ?? null, imgs: document.querySelectorAll('img[src="x"], #sheet script').length, texto: document.querySelector('#sheet').innerText, campos: [...document.querySelectorAll('#sheet input')].map((i) => i.value).join(' | ') }));
    assert.strictEqual(d.xss, null, 'o código que veio no nome do produto rodou'); assert.strictEqual(d.imgs, 0, 'o nome do produto virou elemento da página');
    assert.ok(`${d.texto} ${d.campos}`.includes('<img src=x'), `o nome não apareceu como texto na folha. Na tela: "${d.texto.replace(/\s+/g, ' ').slice(0, 200)}" campos: "${d.campos.slice(0, 200)}"`);
    assert.strictEqual(vigia.csp.length, antes, `a política de conteúdo registrou violação: ${vigia.csp.slice(antes).join(' | ')}`);
    assert.deepStrictEqual(v.erros, [], 'sem erro de página');
    ok('Manga: nome, marca e quantidade com <img onerror>, <script> e <b> vindos do Open Food Facts aparecem como texto; nada rodou, nenhum elemento novo, nenhuma violação da política, 1 pedido (respondido aqui)');
  } finally { await v.fim(); }
});

/* ---------- 5c. abas: duas abas do mesmo app, alteração por enviar numa delas (R5-04a; achados do Léo) ---------- */
// Só o REAL está coberto: a correção (fila por aba, real:pend:<aba>) foi feita nele. Manga e Aranda têm a mesma causa
// (manga/web/src/app.js, cacheLocal; treinos/web/src/App.jsx) e ainda não têm correção nem cenário: quando tiverem, entram aqui.
conferencia('abas', 'Real, com os três apps no mesmo endereço: aba fechada sem enviar não perde o lançamento, e Sair com pendência em outra aba avisa (Manga e Aranda: ainda não cobertos)', async (ok) => {
  const v = await visita({ tam: 'pc', guardiao: false }); const { p: A } = v;
  const naConta = () => (v.banco.tabelas['u-a'].real_docs || []).filter((l) => String(l.id).startsWith('m-')).flatMap((l) => (l.data.entries || []).filter((e) => !e.del).map((e) => e.v));
  const filas = (pg) => pg.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('real:pend:')).length);
  const lancar = async (pg, valor) => { await pg.click('#side [data-a=add]'); await pg.fill('#e-v', String(valor)); await pg.click('form[data-f=entry] button[type=submit]'); await pg.waitForTimeout(1200); };
  const foco = (pg) => pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  try {
    await v.entrarPeloReal(); await A.waitForTimeout(600);
    // S10: a aba B lança o 97 sem conseguir enviar e é fechada; a aba A volta ao foco; a rede volta; A é recarregada.
    const B = await v.ctx.newPage(); assert.strictEqual(await v.abrir('real', '', B), 'dentro'); await B.waitForTimeout(600);
    v.banco.semEnvio = true; await lancar(B, 97); assert.ok(!naConta().includes(97), 'S10: o 97 não subiu (rede caída)'); assert.strictEqual(await filas(A), 1, 'S10: a aba B deixou a fila dela no aparelho'); await B.close();
    await foco(A); await A.waitForTimeout(1500); v.banco.semEnvio = false; await A.reload(); await v.estado('real', A); await A.waitForTimeout(3000);
    assert.ok(naConta().includes(97), `S10: o 97 não chegou à conta (na conta: ${JSON.stringify(naConta())})`); assert.strictEqual(await filas(A), 0, 'S10: sem fila sobrando');
    ok('Real S10: a aba fechada sem enviar deixou a fila no aparelho; a outra aba adotou ao voltar ao foco e o lançamento chegou à conta');
    // S2: a aba C tem o 98 por enviar; a aba A volta ao foco e a pessoa toca em Sair: o aviso aparece; "Ficar" e o 98 chega.
    const C = await v.ctx.newPage(); assert.strictEqual(await v.abrir('real', '', C), 'dentro'); await C.waitForTimeout(600);
    v.banco.semEnvio = true; await lancar(C, 98); await foco(A); await A.waitForTimeout(1500);
    await A.click('#side [data-a=go][data-v=mes]'); await A.click('#main [data-v=ajustes]'); await A.click('[data-a=logout]'); await A.waitForSelector('#sheet .modal');
    assert.match(await A.textContent('#sheet [role=alert]'), /ainda não (foi|foram) para a conta/, 'S2: o aviso "Sair sem enviar?" aparece');
    await A.click('#sheet .btn.primary[data-a=close]'); v.banco.semEnvio = false; await A.waitForTimeout(7000);
    assert.ok(naConta().includes(98), `S2: com "Ficar", o 98 não chegou à conta (na conta: ${JSON.stringify(naConta())})`);
    assert.strictEqual(await v.sessaoGuardada(A), 'u-a', 'S2: ninguém saiu'); assert.deepStrictEqual(v.erros, [], 'sem erro de página');
    ok('Real S2: com pendência em outra aba e a aba do botão de volta ao foco, Sair avisa; com "Ficar", o lançamento chegou à conta');
  } finally { v.banco.semEnvio = false; await v.fim(); }
});

/* ---------- 5d. atalho: o que acabou de mudar chega ao Real antes de a página mudar (SB-3) ---------- */
conferencia('atalho', 'custo do Aranda e lista do Manga chegam ao Real mesmo abrindo o Real logo em seguida; sem envio, a tela pergunta', async (ok, falha) => {
  const sobra = async (p) => { await p.waitForTimeout(1500); const t = (await p.locator('#main').innerText()).replace(/\s+/g, ' '), m = t.match(/Sobram R\$ ?([\d.]+)/); assert.ok(m, `a Semana não mostra quanto sobra: ${t.slice(0, 200)}`); return Number(m[1].replace(/\./g, '')); };
  const naConta = (v) => (v.banco.tabelas['u-a'].real_docs || []).find((l) => l.id === 'plan')?.data.items?.filter((i) => i.name === 'Lavar o carro' && i.v === 80).length || 0;
  const custo = async (v) => { const { p } = v; await p.fill('.todo-add input', 'Lavar o carro'); await p.click('.cost-open'); await p.fill('.cost-input', '80'); await p.click('.todo-add button[type=submit]'); };
  const vai = (p) => p.locator('a.sib[href="/real/"]').locator('visible=true').first().click(), noReal = (p) => p.waitForURL((u) => u.pathname === '/real/', { timeout: 20000 });
  const caso = async (nome, fn) => { const v = await visita({ guardiao: false }); try { await v.ctx.route('**/rest/v1/**', async (r) => { await new Promise((z) => setTimeout(z, 150)); return r.fallback(); }); await v.entrarPeloReal(); await fn(v, v.p); assert.strictEqual(v.erros.join(' | '), ''); } catch (e) { falha(`${nome}: ${curta(msgDe(e))}`); } finally { await v.fim(); } };
  await Promise.all([
    ...[['parado', null], ['com uma busca em andamento', 0], ['com a busca pela metade', 700]].map(([quando, busca]) => caso(`Aranda, ${quando}`, async (v, p) => {
      const antes = await sobra(p); await v.abrir('aranda', '#/pendencias'); await p.waitForSelector('.todo-add'); await p.waitForTimeout(3500);
      if (busca != null) { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(busca); } // o envio desta volta já passou: o custo precisa da próxima
      await custo(v); await vai(p); await noReal(p); assert.strictEqual(naConta(v), 1, 'o custo não estava na conta quando o Real abriu'); assert.strictEqual(await v.estado('real'), 'dentro'); const depois = await sobra(p); assert.strictEqual(depois, antes - 80, `o Real mostra ${depois}, certo ${antes - 80}`);
      ok(`SB-3, Aranda, ${quando}: custo de 80 e atalho em seguida: o Real vai de ${antes} para ${depois}`); })),
    caso('Aranda sem envio', async (v, p) => {
      await v.abrir('aranda', '#/pendencias'); await p.waitForSelector('.todo-add'); await p.waitForTimeout(3500); v.banco.semEnvio = true; await custo(v); await vai(p); const d = p.locator('.confirm[role=alertdialog]'); await d.waitFor({ timeout: 15000 });
      assert.match((await d.innerText()).replace(/\s+/g, ' '), /^Abrir o Real agora\? O custo que você pôs ainda não foi para a conta\. O Real pode abrir sem ele\./); await d.getByRole('button', { name: 'Ficar' }).click(); assert.ok(p.url().includes('/treinos/'), 'com "Ficar", saiu do Aranda'); v.banco.semEnvio = false;
      await vai(p); await noReal(p); assert.strictEqual(naConta(v), 1); ok('SB-3, Aranda sem conseguir enviar: pergunta; com "Ficar" fica; com a rede de volta, o custo chega uma vez'); }),
    caso('Manga', async (v, p) => {
      await v.abrir('manga', '#compras'); await p.waitForTimeout(1500); await p.fill('#shop-new', 'Compra ficticia de agora'); await p.click('form[data-f=shopadd] button[type=submit]'); await p.evaluate(() => { location.hash = 'ajustes'; }); await vai(p); await noReal(p);
      assert.ok(v.banco.tabelas['u-a'].manga_docs.find((l) => l.id === 'shop').data.items.some((i) => i.name === 'Compra ficticia de agora'), 'a lista não estava na conta quando o Real abriu'); ok('SB-3, Manga: item na lista e atalho em seguida: a lista já estava na conta quando o Real abriu'); }),
  ]);
});

/* ---------- 5e. ao vivo: o que muda num app aparece nos outros, sem tocar em nada (aovivo.js) ---------- */
conferencia('vivo', 'custo, tarefa e compra passam de um app para o outro sozinhos, em segundos, sem atalho nem recarregar', async (ok, falha) => {
  const sobra = async (p) => Number(((await p.locator('#main').innerText()).replace(/\s+/g, ' ').match(/Sobram R\$ ?([\d.]+)/) || [])[1]?.replace(/\./g, '') ?? NaN);
  const custo = async (p, nome = 'Lavar o carro') => { await p.waitForSelector('.todo-add'); await p.fill('.todo-add input', nome); await p.click('.cost-open'); await p.fill('.cost-input', '80'); await p.click('.todo-add button[type=submit]'); };
  const ate = async (fn, max = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await fn()) return ((Date.now() - t0) / 1000).toFixed(1); await new Promise((r) => setTimeout(r, 100)); } return null; };
  // `aparelhos`: sem o canal entre abas, as duas páginas só se enxergam pela conta, como no celular e no computador.
  const caso = async (nome, fn, aparelhos = false) => { const v = await visita({ guardiao: false }); try { if (aparelhos) await v.ctx.addInitScript(() => { delete window.BroadcastChannel; });
    await v.ctx.route('**/rest/v1/**', async (r) => { await new Promise((z) => setTimeout(z, 150)); return r.fallback(); }); await v.entrarPeloReal(); await v.p.waitForTimeout(1500); await fn(v, v.p, await v.ctx.newPage()); assert.strictEqual(v.erros.join(' | '), ''); } catch (e) { falha(`${nome}: ${curta(msgDe(e))}`); } finally { await v.fim(); } };
  const plano = (v) => (v.banco.tabelas['u-a'].real_docs || []).find((l) => l.id === 'plan')?.data.items || [];
  await Promise.all([
    ...[['lado a lado', false], ['em dois aparelhos', true]].map(([onde, ap]) => caso(`Aranda para o Real, ${onde}`, async (v, real, ar) => {
      const antes = await sobra(real); await v.abrir('aranda', '#/pendencias', ar); await ar.waitForTimeout(3000); await custo(ar);
      const s = await ate(async () => (await sobra(real)) === antes - 80); assert.ok(s, `o Real parado continuou em ${await sobra(real)}, certo ${antes - 80}`);
      await v.p.waitForTimeout(7000); assert.strictEqual(plano(v).filter((i) => i.name === 'Lavar o carro').length, 1, 'custo contado mais de uma vez'); ok(`${onde}: custo de 80 no Aranda; o Real parado vai de ${antes} para ${antes - 80} em ${s} s`); }, ap)),
    caso('Real para o Aranda', async (v, real, ar) => {
      await v.abrir('aranda', '#/pendencias', ar); await ar.waitForTimeout(3000); await real.evaluate(() => { location.hash = 'planos'; }); await real.waitForSelector('[data-a=addplan], [data-a=newplan]'); await real.locator('[data-a=addplan], [data-a=newplan]').first().click();
      await real.fill('#p-n', 'Cinema ficticio'); await real.fill('#p-v', '40'); await real.click('form[data-f=plan] button[type=submit]');
      const s = await ate(async () => { const t = await ar.locator('#app-main, main').first().innerText(); return /Cinema ficticio/.test(t) && /40/.test(t); }); assert.ok(s, 'a tarefa criada no Real não apareceu no Aranda parado'); ok(`plano de 40 criado no Real: a tarefa e o custo aparecem no Aranda parado em ${s} s`); }, true),
    caso('sair logo', async (v, real, ar) => {
      const antes = await sobra(real); await v.abrir('aranda', '#/pendencias', ar); await ar.waitForTimeout(3000); await custo(ar); await ar.waitForTimeout(150); await ar.goto('about:blank').catch(() => {}); // sem atalho e sem aviso: 0,15 s depois do toque a página já não existe
      const s = await ate(async () => plano(v).some((i) => i.v === 80), 4000), volta = s ? '' : ' (guardado no aparelho)'; if (!s) { await v.abrir('aranda', '', ar); assert.ok(await ate(async () => plano(v).some((i) => i.v === 80)), 'o custo se perdeu ao sair'); }
      assert.ok(await ate(async () => (await sobra(real)) === antes - 80), 'o Real não acompanhou'); ok(`Aranda fechado logo depois de pôr o custo: nada se perde${volta}`); }),
    caso('trocar de app', async (v, real, ar) => {
      await v.abrir('aranda', '#/pendencias', ar); await ar.waitForTimeout(3000); await custo(ar); await ar.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      const s = await ate(async () => plano(v).some((i) => i.v === 80), 5000); assert.ok(s, 'com o Aranda escondido, o custo não seguiu'); ok(`Aranda trocado por outro app logo depois do custo: o custo chega à conta em ${s} s, sem voltar a ele`); }),
    caso('folha aberta no Real', async (v, real, ar) => {
      const antes = await sobra(real); await real.click('#nav [data-a=add]'); await real.fill('#e-v', '12,34'); await v.abrir('aranda', '#/pendencias', ar); await ar.waitForTimeout(3000); await custo(ar); await real.waitForTimeout(9000);
      assert.strictEqual(await real.inputValue('#e-v'), '12,34', 'a novidade apagou o que estava sendo digitado'); await real.keyboard.press('Escape'); const s = await ate(async () => (await sobra(real)) === antes - 80); assert.ok(s, 'fechada a folha, a novidade não apareceu'); ok('Real com a folha de lançar aberta: o que se digita fica; fechada a folha, o custo do Aranda aparece'); }),
    caso('Manga para o Real', async (v, real, mg) => {
      await v.abrir('manga', '#compras', mg); await mg.waitForTimeout(2500); const ida = () => plano(v).filter((i) => i.src === 'manga'); assert.deepStrictEqual(ida().map((i) => !!i.done), [false]);
      await mg.click('[data-a=ck][data-id=s1]'); const s = await ate(async () => ida()[0].done === true); assert.ok(s, 'a compra marcada no Manga não chegou ao Real parado'); assert.strictEqual(ida().length, 1, 'ida em dobro'); await mg.click('[data-a=ck][data-id=s1]'); assert.ok(await ate(async () => ida()[0].done === false), 'desmarcar no Manga não chegou ao Real');
      const l = v.banco.tabelas['u-a'].real_docs.find((x) => x.id === 'plan'); l.data = { ...l.data, items: l.data.items.map((i) => (i.src === 'manga' ? { ...i, v: 95, adj: 1, u: Date.now() } : i)) }; l.updated_at = new Date().toISOString().replace('Z', '+00:00');
      const s2 = await ate(async () => /R\$\s?95/.test(await mg.locator('#scroll').innerText())); assert.ok(s2, 'o valor separado no Real não apareceu no Manga parado'); ok(`Manga e Real, em dois aparelhos: compra marcada chega ao Real em ${s} s; valor separado no Real aparece no Manga em ${s2} s`); }, true),
  ]);
});

/* ---------- 6. política de conteúdo e terceiros: vale para tudo o que rodou acima ---------- */
conferencia('politica', 'nenhuma violação da política de conteúdo, nenhum pedido a terceiros, script só do próprio site', async (ok) => {
  const v = await visita({ guardiao: false }); const { p } = v; const politicas = {};
  try {
    await v.entrarPeloReal();
    for (const id of IDS) { assert.strictEqual(await v.abrir(id), 'dentro'); await p.waitForTimeout(500);
      const d = await p.evaluate(() => ({ csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content ?? '', scripts: [...document.scripts].map((s) => s.src).filter(Boolean), folhas: [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href) }));
      const dir = (n) => (d.csp.split(';').map((x) => x.trim()).find((x) => x.startsWith(`${n} `)) ?? '').split(/\s+/).slice(1), s = dir('script-src');
      assert.ok(d.csp, `${APPS[id].nome}: a página servida não tem política de conteúdo`);
      assert.ok(s.includes("'self'") && !s.includes("'unsafe-inline'") && !s.includes("'unsafe-eval'") && !s.some((x) => x === '*' || /^https?:/.test(x)), `${APPS[id].nome}: script-src deixa passar script que não é do site (${s.join(' ')})`);
      assert.deepStrictEqual([dir('object-src'), dir('base-uri')], [["'none'"], ["'none'"]], `${APPS[id].nome}: object-src e base-uri fechados`);
      assert.ok(dir('connect-src').includes(`https://${BANCO}`), `${APPS[id].nome}: a rede fala com o projeto de banco do build`);
      for (const u of [...d.scripts, ...d.folhas]) assert.ok(u.startsWith(`${SITE}${APPS[id].pasta}`), `${APPS[id].nome}: carrega código de fora da própria pasta (${u})`);
      politicas[id] = dir('connect-src').filter((x) => x !== "'self'" && x !== `https://${BANCO}`);
      // E a política está de fato ligada: script em linha e pedido a outro endereço são barrados (página à parte, para não sujar a contagem).
      const teste = await v.ctx.newPage(); const barrados = []; teste.on('console', (m) => { if (/Content Security Policy|VIOLACAO-DA-POLITICA/.test(m.text())) barrados.push(1); });
      await teste.goto(v.url(id)); await v.estado(id, teste); const antes = vigia.csp.length;
      const r = await teste.evaluate(async () => { const sc = document.createElement('script'); sc.textContent = 'window.__inl = 1'; document.head.append(sc); let foraDaLista = 'barrado'; try { await fetch('https://example.com/', { mode: 'no-cors' }); foraDaLista = 'passou'; } catch (e) { /* barrado */ } await new Promise((x) => setTimeout(x, 250)); return { inl: window.__inl ?? null, foraDaLista }; });
      vigia.csp.splice(antes); v.banco.paraFora.length = 0; await teste.close(); // estas violações foram provocadas de propósito
      assert.deepStrictEqual(r, { inl: null, foraDaLista: 'barrado' }, `${APPS[id].nome}: a política não barrou script em linha ou pedido a outro endereço`); assert.ok(barrados.length >= 2, `${APPS[id].nome}: o navegador avisou das duas tentativas`); }
  } finally { await v.fim(); }
  assert.strictEqual([...new Set(vigia.csp)].join(' | '), '', `violações da política de conteúdo durante o roteiro: ${[...new Set(vigia.csp)].join(' | ')}`);
  assert.strictEqual([...new Set(vigia.paraFora)].join(' | '), '', `pedidos a endereços que não são o site nem o banco (código ou rede de terceiros): ${[...new Set(vigia.paraFora)].join(' | ')}`);
  assert.strictEqual([...new Set(vigia.scriptsDeFora)].join(' | '), '', `scripts pedidos de fora do site: ${[...new Set(vigia.scriptsDeFora)].join(' | ')}`);
  ok(`política de conteúdo: nenhuma violação em ${vigia.paginas} páginas abertas neste roteiro; nos três, script só do próprio site, sem script em linha fora da lista, object-src e base-uri fechados; a política barra de fato script em linha e pedido a outro endereço`);
  ok(`terceiros: nenhum pedido saiu para endereço que não seja o site ou o banco; nenhum script nem folha de estilo de fora da pasta do app${Object.entries(politicas).filter(([, x]) => x.length).map(([id, x]) => `. Exceção escrita na política do ${APPS[id].nome}: ${x.join(' ')} (rede, não código; não foi usada no roteiro)`).join('')}`);
});

/* ---------- execução ---------- */
// Quem quiser escrever outro roteiro sobre o mesmo conjunto (QA, segurança) pode usar as peças: require('./tres-apps.cjs').
module.exports = { APPS, IDS, BANCO, CHAVE_SESSAO, CONTAS, criarBanco, montarUm, servir, retrato, sessao };
if (require.main !== module) return;
const curta = (m) => { const t = String(m).replace(/\s+/g, ' ').trim(); return t.length > 460 ? `${t.slice(0, 460)}…` : t; };
(async () => {
  if (A.lista) { for (const c of CONFS) console.log(`${c.id.padEnd(10)} ${c.nome}`); return; }
  const fila = A.so ? A.so.map((id) => CONFS.find((c) => c.id === id) || uso(`Não existe a conferência "${id}" (ver --lista).`)) : CONFS;
  let raiz = A.pronto, temporaria = null; const t0 = Date.now(), inicio = new Date().toISOString();
  const builds = IDS.map(retrato);
  try {
    if (!raiz) { temporaria = raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'tres-apps-')); await Promise.all(IDS.map((id) => montarUm(id, raiz))); }
    for (const id of IDS) if (!fs.existsSync(path.join(raiz, APPS[id].pasta, 'index.html'))) throw new Error(`Falta ${APPS[id].pasta}index.html em ${raiz}.`);
  } catch (e) { console.error(`Não deu para montar os três apps.\n${e.message}`); if (temporaria) fs.rmSync(temporaria, { recursive: true, force: true }); process.exit(2); }
  for (const b of builds) console.log(`montado  ${b.app.padEnd(6)} em ${b.pasta.padEnd(9)} ${b.branch} ${b.commit}${b.alteracoes_fora_de_commit.length ? ` + ${b.alteracoes_fora_de_commit.length} arquivo(s) alterado(s) fora de commit (${b.alteracoes_fora_de_commit.join(', ')})` : ' (limpo)'}`);
  let servidor; try { servidor = await servir(raiz, A.servir || 0); } catch (e) { console.error(`Não deu para servir: ${e.message}`); process.exit(2); }
  SITE = `http://localhost:${servidor.address().port}`;
  const encerra = () => { servidor.close(); servidor.closeAllConnections?.(); if (temporaria) fs.rmSync(temporaria, { recursive: true, force: true }); };
  if (A.servir) { console.log(`servindo em ${IDS.map((id) => `${SITE}${APPS[id].pasta}`).join('  ')}  (banco FICTÍCIO: entrar de verdade não funciona fora do roteiro). Ctrl+C encerra.`); process.on('SIGINT', () => { encerra(); process.exit(0); }); process.on('SIGTERM', () => { encerra(); process.exit(0); }); return; }
  console.log(`servindo em ${SITE} (${((Date.now() - t0) / 1000).toFixed(1)} s para montar); banco fictício ${BANCO}\n`);
  navegador = await chromium.launch(); const res = [], usos = {};
  for (const c of fila) { const t1 = Date.now(), feitas = [], falhas = [];
    try { await c.fn((m) => { feitas.push(m); console.log(`ok      ${m}`); }, (m) => { falhas.push(m); console.log(`FALHOU  ${c.id}: ${m}`); }, (id) => { if (!EXCECOES[id]) throw new Error(`exceção sem nome: ${id}`); usos[id] = (usos[id] || 0) + 1; }); }
    catch (e) { const m = curta(msgDe(e)); falhas.push(m); console.log(`FALHOU  ${c.id}: ${m}`); }
    for (const x of navegador.contexts()) await x.close().catch(() => {});
    res.push({ id: c.id, nome: c.nome, ok: !falhas.length, conferidas: feitas, falhas, s: Math.round((Date.now() - t1) / 100) / 10 }); }
  await navegador.close(); encerra();
  for (const [id, n] of Object.entries(usos)) console.log(`exceção ${id} (aceita, usada ${n}x): ${EXCECOES[id]}`);
  const ruins = res.filter((r) => !r.ok), total = Math.round((Date.now() - t0) / 100) / 10, commit = (builds[0].commit || 'sem-commit').replace(/\s+/g, '-'), sujo = builds.some((b) => b.alteracoes_fora_de_commit.length);
  fs.mkdirSync(A.saida, { recursive: true });
  const arq = path.join(A.saida, `tres-apps-${commit}${sujo ? '-sujo' : ''}${A.so ? `-so-${A.so.join('-')}` : ''}.json`);
  fs.writeFileSync(arq, `${JSON.stringify({ roteiro: 'scripts/tres-apps.cjs', inicio, segundos: total, builds, banco: `fictício (${BANCO})`, conferencias: res.length, passaram: res.length - ruins.length, falharam: ruins.length, excecoes: Object.entries(usos).map(([id, usada]) => ({ id, usada, oQue: EXCECOES[id] })), resultado: res }, null, 1)}\n`);
  console.log(`\nResumo (${builds.map((b) => `${b.app} ${b.commit}${b.alteracoes_fora_de_commit.length ? '+alterações' : ''}`).join(', ')}): ${res.length} conferência(s), ${res.length - ruins.length} passaram, ${ruins.length} falharam, ${total} s`);
  for (const r of res) console.log(`  ${r.ok ? 'PASSOU' : 'FALHOU'}  ${r.id.padEnd(10)} ${r.nome}${r.ok ? '' : r.falhas.map((f) => `\n            - ${curta(f)}`).join('')}`);
  console.log(`Resultado gravado em ${path.relative(RAIZ, arq)}`);
  process.exit(ruins.length ? 1 : 0);
})().catch((e) => { console.error('O roteiro não conseguiu rodar:', e); process.exit(2); });
