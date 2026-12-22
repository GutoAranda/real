// C3 (rodada "calmo"): Semana, as telas de dentro dela e Lançar no APP REAL (demonstração), em 390, 820 e 1280 px, claro e escuro.
// Uso: npm run build && npx vite preview web --port 4517 &   e depois:  node scripts/capturar-calmo.cjs 4517 [--antes PORTA] [--so 03,17]
//   --antes PORTA: outra porta servindo o app de antes da mudança; grava também a folha "antes e depois".
// FALHA (saída 1) se houver: erro no console, tela mais larga que a janela, texto cortado ou abaixo de 4,5:1, "R$" que se separa do
// número, alvo menor que 44 px, vizinhos sobrepostos, algo fixo por cima de valor ou botão (no topo e no fim da rolagem), botão da
// folha coberto (com e sem teclado) ou controle marcado com contraste baixo. Espera a mensagem rápida sair antes de capturar.
// Grava shots/calmo-app/ (fora do git) e, em entregas/calmo/frontend/, as folhas de contato e o resultado.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const av = process.argv.slice(2), arg = (n) => { const i = av.indexOf(n); return i < 0 ? '' : av[i + 1] || ''; };
const PORT = /^\d+$/.test(av[0] || '') ? av[0] : '4517', ANTES = arg('--antes'), SO = arg('--so') ? arg('--so').split(',') : null;
const ROOT = path.join(__dirname, '..'), SHOTS = path.join(ROOT, 'shots', 'calmo-app'), OUT = path.join(ROOT, 'entregas', 'calmo', 'frontend');
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(path.join(OUT, 'folhas'), { recursive: true });
const git = (c) => execSync(`git ${c}`, { cwd: ROOT }).toString().trim();
const COMMIT = git('rev-parse --short HEAD'), SUJO = git('status --porcelain -- web scripts/capturar-calmo.cjs') !== '';
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] }, TERCA = '2026-12-22T12:00:00';

// ---- dados inventados, postos na memória da demonstração ----
const cfg = (v, x = {}) => ({ income: [{ id: 'i', name: 'Salário', v, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2026-12-14': { to: 'zero', at: '2026-12-21' } }, ...x });
const E = (d, v, n = '', g = 'comida') => ({ id: `e${d}${v}`, d: `2026-12-${d}`, v, g, n, t: 'out' });
const docs = (renda, entries, x = {}, plan = []) => ({ cfg: cfg(renda, x), fixed: { items: [] }, goals: { items: [] }, plan: { items: plan }, of: null, 'm-2026-12': { entries } });
const L60 = 'Consulta com a especialista indicada pela clínica do bairro!';
const cru = (d) => (p) => p.evaluate((x) => window.__realDemo.cru(x), d);
const toca = (...s) => async (p) => { for (const x of s) { await p.waitForTimeout(560); await p.locator(`${x}:visible`).first().click(); } };
const lancar = toca('[data-a="add"]');
// Teclado do celular: a parte visível da janela encolhe e a janela, não. Aqui isso é imitado (291 px, o do iPhone 14).
const teclado = async (p) => { await p.evaluate(() => { const vv = window.visualViewport, h = innerHeight - 291; Object.defineProperty(vv, 'height', { configurable: true, get: () => h }); vv.dispatchEvent(new Event('resize')); const k = document.createElement('div'); k.id = 'tecl'; k.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:291px;background:#8b8f94;z-index:99'; document.body.append(k); }); };
const seq = (...f) => async (p, s) => { for (const x of f) await x(p, s); };
const ESTOUROU = docs(3100, [E(21, 750.4)]);
const PLANO = { id: 'p1', src: 'livre', name: 'Almoço de sábado', d: '2026-12-19', v: 60, g: 'comida' }, PLANO2 = { id: 'p2', src: 'livre', name: 'Lavar o carro', d: '2026-12-21', v: 40, g: 'transporte' };
// [nome, endereço, passos, legenda, opções { folha, so (tamanhos), hora, antes }]
const TELAS = [
  ['01-semana', 'demo#semana', null, 'Semana (demonstração)', { antes: 1 }],
  ['02-conta-aberta', 'demo#semana', toca('[data-a="conta"]'), 'Ver a conta da semana'],
  ['03-normal', 'demo#semana', cru(docs(3100, [E(21, 619.5)])), 'Semana sem pedido nenhum'],
  ['04-estourada', 'demo#semana', cru({ ...ESTOUROU, fixed: { items: [{ id: 'f', kind: 'conta', name: 'Luz e internet', v: 0.01, day: 24, first: '', paid: {} }] } }), 'Estourada, com conta que vence', { antes: 1 }],
  ['05-ajeitar', 'demo#semana', seq(cru(ESTOUROU), toca('[data-a="ajeita"]')), 'Ver como ajeitar'],
  ['06-tirou', 'demo#semana', seq(cru(ESTOUROU), toca('[data-a="ajeita"]', '[data-a="ajok"]')), 'Escolheu tirar da semana que vem'],
  ['07-deixou', 'demo#semana', seq(cru(ESTOUROU), toca('[data-a="deixa"]')), 'Deixou assim'],
  ['08-estourada-conta', 'demo#semana', seq(cru(ESTOUROU), toca('[data-a="conta"]')), 'Estourada: a conta aberta'],
  ['09-estourada-fila', 'demo#semana', seq(cru(docs(3100, [E(21, 750.4)], {}, [PLANO, PLANO2])), toca('[data-a="mais"]')), 'Estourada com pedidos na fila'],
  ['10-plano-vencido', 'demo#semana', cru(docs(3100, [E(21, 200)], {}, [PLANO, PLANO2])), 'Plano vencido'],
  ['11-fila-aberta', 'demo#semana', seq(cru(docs(3100, [E(15, 612.07), E(21, 200)], { closes: {} }, [PLANO, PLANO2])), toca('[data-a="mais"]')), 'Fechar a semana e "e mais 2"'],
  ['12-fechar-passou', 'demo#semana', cru(docs(3100, [E(15, 750.4), E(21, 200)], { closes: {}, over: { '2026-12-14': 'next' } })), 'Fechar uma semana que passou'],
  ['13-fechar-folha', 'demo#semana', toca('[data-a="closewk"]'), 'Fazer outra coisa com o que sobrou', { folha: 1, antes: 1 }],
  ['14-banco', 'demo=1&banco=ligado#semana', null, 'Semana com o banco ligado'],
  ['15-ultimo-dia', 'demo#semana', cru(docs(3100, [E(21, 619.5)])), 'Domingo: último dia', { hora: '2026-12-27T12:00:00' }],
  ['16-lancar', 'demo#semana', lancar, 'Lançar', { folha: 1, antes: 1 }],
  ['17-lancar-teclado', 'demo#semana', seq(lancar, teclado), 'Lançar com o teclado aberto', { folha: 1, so: ['cel'] }],
  ['18-lancar-extra', 'demo#semana', seq(lancar, toca('#e-in')), 'Lançar: entrada extra marcada', { folha: 1 }],
  ['19-lancar-parcelar', 'demo#semana', seq(lancar, toca('[data-a="eparc"]'), async (p) => { await p.fill('#e-v', '1200'); await p.fill('#e-n', 'Geladeira'); await p.fill('#e-q', '3'); }), 'Lançar: parcelar aberto', { folha: 1 }],
  ['20-lancar-parcelar-teclado', 'demo#semana', seq(lancar, toca('[data-a="eparc"]'), teclado), 'Parcelar com o teclado aberto', { folha: 1, so: ['cel'] }],
  ['21-lancar-erro', 'demo#semana', seq(lancar, toca('#sheet [type="submit"]')), 'Lançar: erro', { folha: 1 }],
  ['22-editar', 'demo#gastos', toca('[data-a="editentry"]'), 'Editar lançamento', { folha: 1 }],
  ['23-gastos', 'demo#gastos', null, 'O que você gastou'],
  ['24-separado', 'demo#separado', null, 'Planos desta semana'],
  ['25-vencem', 'demo#vencem', null, 'Contas que vencem'],
  ['26-semanas', 'demo#semanas', null, 'Outras semanas'],
  ['27-passada', 'demo#semana', toca('[data-a="go"][data-v="semanas"]', '[data-a="verwk"][data-k="2026-12-14"]'), 'Uma semana passada'],
  ['28-futura', 'demo#semana', toca('[data-a="go"][data-v="semanas"]', '[data-a="verwk"][data-k="2026-12-28"]'), 'A semana que vem'],
  ['29-seis-digitos', 'demo#semana', cru(docs(999999, [E(21, 1)], {}, [{ ...PLANO, name: L60 }])), 'Seis dígitos e nome de 60 letras'],
  ['30-pouco', 'demo#semana', cru(docs(3100, [E(21, 699.6)])), 'Sobra menos de R$ 1'],
  ['31-zero', 'demo#semana', cru(docs(3100, [E(21, 700)])), 'Não sobra nada, nada passou'],
  ['32-mudar-dia', 'demo#semana', seq(cru(docs(3100, [E(21, 200)], {}, [PLANO])), toca('[data-a="pday"]')), 'Mudar o dia do plano', { folha: 1 }],
  ['33-primeiro-uso', 'demo=vazio#semana', null, 'Primeiro uso (a C4 refaz)'],
  ['34-planos', 'demo#planos', null, 'Planos (cores novas; a C4 refaz)'],
  ['35-mes', 'demo#mes', null, 'Mês (cores novas; a C4 refaz)'],
  ['36-banco-tela', 'demo=1&banco=ligado#banco', null, 'Do banco (provisório; a C5 refaz)'],
].filter(([n]) => !SO || SO.includes(n.slice(0, 2)));

// ---- conferência dentro da página ----
function conferir(calmo) {
  const P = [], W = innerWidth, H = innerHeight;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const fundo = (el) => { const l = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { l.push(c); if (c[3] === 1) break; } } let b = rgba(getComputedStyle(document.body).backgroundColor); for (const c of l.reverse()) b = over(c, b); return b; };
  const sheet = document.querySelector('#sheet:not([hidden]) .modal'), raiz = sheet || document.body;
  const vis = (el) => { if (el.closest('.vh, [hidden], #tecl')) return false; const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0'; };
  const nome = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${(el.textContent || '').trim().slice(0, 40)}"`;
  const cruza = (a, b, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
  if (document.documentElement.scrollWidth > W + 1) P.push(`tela mais larga que a janela: ${document.documentElement.scrollWidth} > ${W}`);
  let pior = 99, piorEm = ''; const vistos = new Set(), tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement; if (!n.textContent.trim() || !vis(el) || el.closest('script, style')) continue;
    if (!vistos.has(el)) { vistos.add(el); let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; const bg = fundo(el), c = rgba(getComputedStyle(el).color), r = ratio(over([c[0], c[1], c[2], c[3] * op], bg), bg); if (r < pior) { pior = r; piorEm = nome(el); } if (r < 4.5) P.push(`contraste ${r.toFixed(2)}:1 em ${nome(el)}`); }
    const rg = document.createRange(); rg.selectNodeContents(n); const b = rg.getBoundingClientRect(); if (b.right > W + 0.5 || b.left < -0.5) P.push(`texto fora da janela em ${nome(el)}`);
    for (let e = el; e && e !== document.body; e = e.parentElement) { const es = getComputedStyle(e); if (es.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) { P.push(`texto cortado em ${nome(e)}`); break; } }
    if (calmo && /R\$ \d/.test(n.textContent)) P.push(`"R$" pode se separar do número em ${nome(el)}`);
  }
  if (calmo) for (const t of [...raiz.querySelectorAll('a, button, input:not([type="hidden"])')].filter(vis)) { const r = t.getBoundingClientRect(), a = getComputedStyle(t, '::after'), pos = a.content !== 'none' && a.position === 'absolute', alt = Math.max(r.height, pos ? parseFloat(a.height) || 0 : 0), lar = Math.max(r.width, pos ? parseFloat(a.width) || 0 : 0); if (alt < 43.5 || lar < 43.5) P.push(`alvo de toque de ${Math.round(lar)}x${Math.round(alt)} em ${nome(t)}`); }
  for (const pai of raiz.querySelectorAll('.rows li, .rows button, .top, .acts, .sum > div, .line, .chips, .dias li, .pick, .abas, #nav, #main > .stack, #main')) { if (!vis(pai)) continue; const fs = [...pai.children].filter(vis); for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) if (cruza(fs[i].getBoundingClientRect(), fs[j].getBoundingClientRect()) && !(fs[i].matches('.later') || fs[j].matches('.later'))) P.push(`sobreposição entre ${nome(fs[i])} e ${nome(fs[j])}`); }
  // elemento fixo por cima de valor ou botão, no topo e no fim da rolagem
  const med = { fixos: [], topo: 0, fim: 0 };
  if (!sheet) { const fix = [...document.body.querySelectorAll('*')].filter((x) => ['fixed', 'sticky'].includes(getComputedStyle(x).position) && vis(x)); med.fixos = fix.map((x) => x.id || x.className);
    const alvos = () => [...document.querySelectorAll('#main a, #main button, #main .num, #main .val, #main .big, #main b')].filter(vis);
    // no topo, o que passa por baixo da barra rola até aparecer: só conta o que NÃO dá para rolar; mensagem e aviso contam sempre
    for (const q of ['topo', 'fim']) { scrollTo(0, q === 'fim' ? document.documentElement.scrollHeight : 0); for (const f of fix) { const n = f.getBoundingClientRect(); for (const a of alvos()) if (cruza(a.getBoundingClientRect(), n)) { const rola = q === 'topo' && f.id === 'nav' && document.documentElement.scrollHeight > H + 1; if (!rola) { med[q]++; P.push(`${nome(f).slice(0, 30)} por cima de ${nome(a)} (${q})`); } } } }
    scrollTo(0, 0);
  } else { const k = document.getElementById('tecl'), lim = k ? k.getBoundingClientRect().top : H, s = sheet.getBoundingClientRect(); if (s.top < -0.5) P.push('folha passa do topo da janela'); med.limite = lim;
    for (const b of sheet.querySelectorAll('.m-foot .btn')) { const r = b.getBoundingClientRect(); med.botao = Math.round(r.bottom); if (r.bottom > lim + 0.5 || r.top < 0) { med.fim++; P.push(`botão da folha coberto (${Math.round(r.bottom)} > ${lim}): ${nome(b)}`); } }
    if (k) { const bd = sheet.querySelector('.m-body').getBoundingClientRect(); for (const c of sheet.querySelectorAll('#e-v, .chip.data, #e-in')) { const r = c.getBoundingClientRect(); if (r.bottom > bd.bottom + 1 || r.top < bd.top - 1) P.push(`${nome(c)} fora da parte visível da folha`); } } }
  // estado marcado de cada controle: texto contra o próprio fundo, e o marcado contra a superfície em volta
  const marc = [...raiz.querySelectorAll('[aria-checked="true"], [aria-current="page"]')].filter(vis).map((el) => { const r = el.matches('.o') ? el.querySelector('.r') : null, bg = fundo(el); return { q: r ? 'opção escolhida (bolinha)' : el.matches('.tog') ? 'É entrada extra' : el.matches('.chip') ? 'grupo escolhido' : `aba ${el.textContent.trim()}`, texto: +ratio(rgba(getComputedStyle(el).color), bg).toFixed(2), marca: r ? +ratio(rgba(getComputedStyle(r).borderColor), bg).toFixed(2) : el.matches('.chip') ? +ratio(bg, fundo(el.parentElement)).toFixed(2) : null }; });
  for (const m of marc) if (m.texto < 4.5 || (m.marca != null && m.marca < 3)) P.push(`controle marcado com pouco contraste: ${JSON.stringify(m)}`);
  return { P, pior: +pior.toFixed(2), piorEm, med, marc };
}

(async () => {
  const b = await chromium.launch(), falhas = [], medidas = {}, marcados = {}; let capturas = 0;
  const tira = async (porta, tela, size, th, pref, confere) => {
    const [nome, q, faz, , o = {}] = tela, [w, h] = SIZES[size], onde = `${size} ${th} ${nome}`;
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, locale: 'pt-BR', colorScheme: th === 'escuro' ? 'dark' : 'light', reducedMotion: 'reduce' }), p = await c.newPage(); await p.clock.install({ time: new Date(o.hora || TERCA) });
    if (confere) { p.on('console', (m) => { if (m.type() === 'error') falhas.push(`${onde}: console: ${m.text()}`); }); p.on('pageerror', (e) => falhas.push(`${onde}: erro: ${e.message}`)); }
    try {
      await p.goto(`http://localhost:${porta}/?${q}`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(q.includes('banco') ? 900 : 350);
      if (faz) await faz(p, size); if (await p.locator('#toast:not([hidden])').count()) { await p.clock.fastForward(15000); await p.waitForSelector('#toast[hidden]', { state: 'attached', timeout: 9000 }); }
      await p.waitForTimeout(200);
      if (confere) { const r = await p.evaluate(conferir, !/^3[3456]/.test(nome)); r.P.forEach((x) => falhas.push(`${onde}: ${x}`)); medidas[onde] = { ...r.med, pior: r.pior, piorEm: r.piorEm }; for (const m of r.marc) { const k = `${th} | ${m.q}`; if (!marcados[k] || m.texto < marcados[k].texto) marcados[k] = m; } }
      const alt = o.folha ? h : Math.max(h, await p.evaluate(() => document.documentElement.scrollHeight)); if (alt !== h) { await p.setViewportSize({ width: w, height: alt }); await p.waitForTimeout(80); }
      await p.screenshot({ path: path.join(SHOTS, `${pref}${size}-${th}-${nome}.png`) }); capturas++;
    } catch (e) { falhas.push(`${onde}${confere ? '' : ' (antes)'}: não chegou à tela: ${e.message.split('\n')[0]}`); }
    await c.close();
  };
  const cabe = ([, , , , o = {}], s) => !o.so || o.so.includes(s), fila = [];
  for (const size of Object.keys(SIZES)) for (const th of ['claro', 'escuro']) for (const t of TELAS) if (cabe(t, size)) { fila.push([PORT, t, size, th, '', true]); if (ANTES && t[4]?.antes) fila.push([ANTES, t, size, th, 'antes-', false]); }
  await Promise.all([1, 2, 3, 4].map(async () => { while (fila.length) await tira(...fila.shift()); }));
  // ---- folhas de contato ----
  const POR = { cel: [12, 6, 260], tab: [12, 4, 380], pc: [9, 3, 520] }, folhas = [], c = await b.newContext({ deviceScaleFactor: 1 }), p = await c.newPage();
  const folha = async (nome, titulo, col, lw, itens, esc) => {
    const tmp = path.join(SHOTS, '_folha.html'); fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:14px;width:max-content;background:${esc ? '#0d0f0e' : '#d9d6cf'};font:12px/1.3 sans-serif;color:${esc ? '#eee' : '#111'}"><div style="margin-bottom:8px;font-size:14px"><b>${titulo}</b> · commit ${COMMIT}${SUJO ? ' + alterações' : ''}</div><div style="display:grid;grid-template-columns:repeat(${col},${lw}px);gap:14px;align-items:start">${itens.map(([f, leg]) => `<figure style="margin:0"><figcaption style="height:32px">${leg}</figcaption><img src="file://${path.join(SHOTS, f)}" style="width:${lw}px;display:block"></figure>`).join('')}</div>`);
    await p.goto('file://' + tmp); const vazias = await p.evaluate(() => Promise.all([...document.images].map((im) => im.decode().catch(() => {}))).then(() => [...document.images].filter((im) => !im.naturalWidth).length)); if (vazias) falhas.push(`${nome}: ${vazias} imagem(ns) sem carregar`);
    await p.screenshot({ path: path.join(OUT, 'folhas', nome), fullPage: true, type: 'jpeg', quality: 80 }); folhas.push(nome);
  };
  if (!SO) for (const size of Object.keys(SIZES)) for (const th of ['claro', 'escuro']) { const [por, col, lw] = POR[size], ts = TELAS.filter((t) => cabe(t, size));
    for (let i = 0, k = 1; i < ts.length; i += por, k++) await folha(`c3-${size}-${th}-${k}.jpg`, `C3 app real · ${SIZES[size][0]} px · ${th} · ${k}`, col, lw, ts.slice(i, i + por).map((t) => [`${size}-${th}-${t[0]}.png`, `<b>${t[0]}</b><br>${t[3]}`]), th === 'escuro');
    if (ANTES) await folha(`c3-antes-depois-${size}-${th}.jpg`, `C3 antes e depois · ${SIZES[size][0]} px · ${th}`, size === 'pc' ? 4 : 8, { cel: 230, tab: 260, pc: 440 }[size], TELAS.filter((t) => t[4]?.antes).flatMap((t) => [[`antes-${size}-${th}-${t[0]}.png`, `<b>ANTES</b><br>${t[3]}`], [`${size}-${th}-${t[0]}.png`, `<b>DEPOIS</b><br>${t[3]}`]]), th === 'escuro'); }
  fs.rmSync(path.join(SHOTS, '_folha.html'), { force: true }); await b.close();
  const linhas = Object.entries(medidas).sort(([a], [z]) => (a < z ? -1 : 1)).map(([k, m]) => `  ${k}: ${m.limite != null ? `botão de salvar termina em ${m.botao} px, limite ${m.limite} px, cobertos ${m.fim}` : `fixos [${m.fixos.join(', ')}] por cima de valor ou botão: topo ${m.topo}, fim ${m.fim}`} · pior contraste ${m.pior}:1`);
  const txt = [`capturar-calmo.cjs · commit ${COMMIT}${SUJO ? ' (com alterações não commitadas em web/)' : ''} · ${new Date().toISOString()}`, `${capturas} capturas · ${folhas.length} folhas de contato em entregas/calmo/frontend/folhas/`, falhas.length ? `FALHAS (${falhas.length}):` : 'FALHAS: nenhuma', ...falhas.map((f) => '  ' + f), '', 'Contraste do estado marcado (texto: mínimo 4,5 · marca contra o fundo em volta: mínimo 3):', ...Object.entries(marcados).sort().map(([k, m]) => `  ${k}: texto ${m.texto}:1${m.marca != null ? `, marca ${m.marca}:1` : ''}`), '', 'Sobreposição, por tela:', ...linhas].join('\n');
  if (!SO) fs.writeFileSync(path.join(OUT, `capturar-calmo-${COMMIT}${SUJO ? '-sujo' : ''}.txt`), txt + '\n');
  console.log(txt.split('\n').slice(0, 2).join('\n')); console.log(falhas.length ? `FALHOU: ${falhas.length}\n${[...new Set(falhas.map((f) => f.replace(/^(cel|tab|pc) (claro|escuro) /, '')))].slice(0, 60).join('\n')}` : 'PASSOU: nenhuma falha'); console.log(Object.entries(marcados).sort().map(([k, m]) => `${k}: ${m.texto} / ${m.marca}`).join('\n'));
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
