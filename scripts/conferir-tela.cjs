// Conferência da interface no modo demonstração, passo a passo.
//
// Uso: npm run build && npx vite preview web --port 4517 &   e depois:
//   node scripts/conferir-tela.cjs 4517                 todos os passos; não para na primeira falha e lista todas no fim
//   node scripts/conferir-tela.cjs 4517 --passo 5       só o passo 5 (ou vários: --passo 5,9,12)
//   node scripts/conferir-tela.cjs 4517 --fumaca        conferência rápida, de menos de 1 minuto, para rodar a cada mudança
//   node scripts/conferir-tela.cjs 4517 --paralelo 1    um passo por vez, no mesmo processo (o padrão são 3 ao mesmo tempo)
//   node scripts/conferir-tela.cjs --lista              só a lista dos passos
// O resultado (passo a passo, com tempo e a mensagem de cada falha) fica em entregas/calmo/conferir-tela-<commit>-<modo>.json;
// "-sujo" no nome quer dizer que havia alteração fora de commit na hora da conferência. Outra pasta: --saida <pasta>.
// Sai com 0 se tudo passou, 1 se algum passo falhou, 2 se a linha de comando está errada.
//
// O que cada passo confere está no nome dele (ver --lista). Capturas em shots/.
// Rodada calmo (C3): a Semana mostra reais inteiros; o valor com centavos é lido em "Ver a conta da semana" (ajuda `free`, que também
// confere o número grande contra ele a cada leitura). Passo 23: estados, fila, "Como ajeitar" e teclado.
// Rodada 1: passos 1 a 7. Rodada 2: 8 a 14. Rodada 3: 15 a 19. Rodada 4: 20 e 21. Rodada 5: 22 (capturas e folhas de contato em shots/R5-06/; as da rodada 5 ficam como estão em entregas/).
//
// REGRAS DE CONTA NÃO MORAM AQUI (rodada 5). Quanto é o livre da semana, como a compra se divide em parcelas, o que o
// fechamento leva, quanto cabe numa meta: tudo isso é provado no `npm test` (web/src/conta-da-tela.test.js refaz, em função
// pura, o cenário da demonstração com os mesmos números que a tela mostra). Este roteiro confere a TELA: que o valor
// mostrado muda do tanto que a pessoa lançou, que o texto e o foco estão certos, que nada vaza nem quebra.
const { chromium } = require('playwright');
const assert = require('assert'); const fs = require('fs'); const path = require('path'); const { spawn, execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..'), shots = path.join(RAIZ, 'shots');

/* ---------- linha de comando ---------- */
const uso = (m) => { console.error(`${m}\nUso: node scripts/conferir-tela.cjs <porta> [--passo N[,N...]] [--fumaca] [--paralelo K] [--saida pasta] | --lista`); process.exit(2); };
const A = { porta: null, passos: null, fumaca: false, paralelo: 3, saida: path.join(RAIZ, 'entregas', 'calmo'), filho: false, lista: false };
{ const av = process.argv.slice(2);
  for (let i = 0; i < av.length; i++) { const a = av[i];
    if (a === '--fumaca' || a === '--fumaça') A.fumaca = true;
    else if (a === '--lista') A.lista = true;
    else if (a === '--filho') A.filho = true; // uso interno: um passo num processo à parte, devolvendo o resultado em JSON
    else if (a === '--passo') { const v = av[++i] || ''; if (!/^\d+(,\d+)*$/.test(v)) uso('--passo pede um número de passo, ou vários separados por vírgula.'); A.passos = [...new Set(v.split(',').map(Number))]; }
    else if (a === '--paralelo') { const v = Number(av[++i]); if (!Number.isInteger(v) || v < 1 || v > 8) uso('--paralelo pede um número de 1 a 8.'); A.paralelo = v; }
    else if (a === '--saida') { const v = av[++i]; if (!v) uso('--saida pede uma pasta.'); A.saida = path.resolve(v); }
    else if (/^\d+$/.test(a) && A.porta == null) A.porta = a;
    // O relógio do navegador é fixo e NÃO é argumento (ver HOJE): um segundo valor solto é engano, não outra data.
    else uso(`Não entendi "${a}".`); }
  if (A.fumaca && A.passos) uso('--fumaca e --passo não andam juntos: a fumaça tem os passos dela.'); }
const PORT = A.porta || 4517;
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const VIEWS = ['semana', 'planos', 'fixas', 'metas', 'mes', 'ajustes'];
// O relógio do navegador começa sempre na mesma segunda-feira (e segue andando): a demonstração monta os dados a partir de
// "hoje", e vários passos conferem textos que dependem do dia e do mês ("Pago R$ 1.722,00 · falta R$ 670,00",
// "até jun/27", a sobra da semana passada). Sem isto o roteiro só passava no dia em que foi escrito.
const HOJE = new Date('2026-12-21T12:00:00');
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\n(?=· )/g, ' '); // os trechos da linha de apoio são blocos lado a lado: no texto lido da tela, o "·" vem em linha nova
// Texto como a pessoa vê: o "·" entre os trechos da linha de apoio é desenhado pelo CSS (classe `sep`) e não entra no texto
// lido da tela. Para comparar frases inteiras, ele é posto no texto só durante a leitura e tirado em seguida.
const IT = (loc) => loc.evaluate((el) => { const add = [...el.querySelectorAll('.sep')].map((x) => { const t = document.createTextNode('· '); x.prepend(t); return t; }); const r = el.innerText; add.forEach((t) => t.remove()); return r; });
const money = (s) => Number(s.replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.'));
const r2 = (x) => Math.round(x * 100) / 100;
const br = (x) => x.toFixed(2).replace('.', ','); // 242.07 -> "242,07" (sem separador de milhar: só para valores abaixo de mil)

/* ---------- os passos ---------- */
const PASSOS = []; // { n, nome, fn }
const passo = (n, nome, fn) => PASSOS.push({ n, nome, fn });
let b = null, errs = [], feitas = []; // navegador, erros de console e conferências do passo em andamento
const ok = (m) => { feitas.push(m); console.log(`ok  ${m}`); };
{
  const ctx = async (n, th = 'light') => { const c = await b.newContext({ viewport: { width: SIZES[n][0], height: SIZES[n][1] }, deviceScaleFactor: 2, colorScheme: th, locale: 'pt-BR', acceptDownloads: true }); const p = await c.newPage(); await p.clock.install({ time: HOJE }); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message)); return p; };
  const open = async (p, v, q = 'demo') => { await p.waitForTimeout(60); await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.waitForTimeout(120); await p.reload(); await p.waitForSelector('#main h1'); await p.waitForTimeout(450); if (v === 'ajustes') await tudo(p); };
  /** Ajustes com as quatro linhas abertas (grupos, dia da semana, arquivo do banco, cópia de segurança). */
  const tudo = async (p) => { for (const k of ['grupos', 'diasem', 'arquivo', 'copia']) { const b = p.locator(`#main [data-a="${k}"]`); if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click(); } };
  const vis = (p, sel) => p.locator(`${sel}:visible`).first();
  // O "Lançar" da barra de baixo fica onde aparece o "Salvar" da folha: a guarda de toque duplo (500 ms) vale ali, então o roteiro espera antes de tocar.
  const lancar = async (p) => { await p.waitForTimeout(550); await vis(p, '[data-a="add"]').click(); };
  // Telas de dentro da Semana: chega nelas como a pessoa chega (Semana > "Ver a conta da semana" > linha), sem recarregar.
  const DENTRO = ['gastos', 'separado', 'vencem', 'semanas', 'ajeitar', 'banco'], onde = (p) => p.evaluate(() => location.hash.slice(1));
  const vai = async (p, v) => {
    const h = await onde(p); if (h === v) return;
    if (v === 'ajustes') { await vai(p, 'mes'); await vis(p, '#main [data-v="ajustes"]').click(); await p.waitForFunction(() => location.hash === '#ajustes'); await tudo(p); return; }
    if (v === 'mes' && h === 'ajustes') { await vis(p, '[data-a="volta"]').click(); await p.waitForFunction(() => location.hash === '#mes'); return; }
    if (v === 'mes' && !(await vis(p, '[data-a="go"][data-v="mes"]').count())) await vai(p, 'semana'); // no celular, os ajustes ficam no alto da Semana
    if (VIEWS.includes(v) && v !== 'semana') { await vis(p, v === 'mes' ? '[data-a="go"][data-v="mes"]' : `#nav [data-v="${v}"], #side [data-v="${v}"]`).click(); return; }
    if (DENTRO.includes(h)) await vis(p, '[data-a="volta"]').click(); else if (h !== 'semana') await vis(p, '#nav [data-v="semana"], #side [data-v="semana"]').click();
    await p.waitForFunction(() => location.hash === '#semana' && document.querySelector('#resposta, .first')); if (v === 'semana') return;
    if (v === 'banco') { await vai(p, 'ajustes'); await p.locator('#main [data-v="banco"]').click(); } else { await abreConta(p); await p.locator(`#conta [data-v="${v}"]`).click(); } await p.waitForFunction((x) => location.hash === `#${x}`, v);
  };
  const abreConta = async (p) => { if (!(await p.locator('#conta').count())) await vis(p, '[data-a="conta"]').click(); await p.waitForSelector('#conta'); };
  /** O livre exato da semana que está na tela. O número grande tem de ser ele mesmo, sem centavos: sobra para baixo, o que passou para cima. */
  const free = async (p) => {
    await vai(p, 'semana'); await abreConta(p);
    const r = await p.evaluate(() => { const t = (id) => document.getElementById(id)?.textContent ?? null; return { sobra: t('ct-livre'), passou: t('ct-passou'), est: document.getElementById('resposta').dataset.state, big: document.querySelector('#resposta .big').textContent, sub: document.querySelector('#resposta .sub')?.textContent || '' }; });
    const x = r.passou != null ? -money(r.passou) : money(r.sobra), so = (t) => Number(t.replace(/\D/g, ''));
    assert.strictEqual(r.est, x < 0 ? 'passou' : x === 0 ? 'zero' : x < 1 ? 'pouco' : 'sobra', `estado do cartão para ${x}`);
    if (r.est === 'sobra') { assert.strictEqual(so(r.big), Math.floor(x + 1e-9), `número grande ${r.big} para ${x}`); assert(!/,\d/.test(r.big), 'sem centavos'); }
    if (r.est === 'passou') assert.strictEqual(so(T(r.sub).match(/Passou R\$ ([\d.]+)/)[1]), Math.ceil(-x - 1e-9), `"${r.sub}" para ${x}`);
    return x;
  };
  /** Anotação do lançamento: fica recolhida em "Anotar" (ou já aberta em "Parcelar", como "O que é"). */
  const nota = async (p, txt) => { if (!(await p.locator('#e-n').count())) await p.click('[data-a="enota"]'); await p.locator('#e-n').fill(txt); };
  /** Abre outra semana pela lista "Outras semanas": n semanas depois (ou antes) desta; 0 volta para a de hoje. */
  const semanaDe = async (p, n) => { await vai(p, 'semana'); if (await vis(p, '[data-a="wk"][data-n="0"]').count()) await vis(p, '[data-a="wk"][data-n="0"]').click(); if (!n) return; await vai(p, 'semanas'); await p.locator('[data-a="verwk"]').nth(3 - n).click(); await p.waitForFunction(() => location.hash === '#semana' && document.querySelector('[data-a="wk"][data-n="0"]')); };
  // Contas, Planos e Metas (C4): uma linha pelo nome; e chegar a um botão que só aparece depois de tocar na conta ou nas opções da meta.
  const linha = (p, t, area = '#main') => p.locator(`${area} .rows li`, { hasText: t });
  const abrePagas = async (p) => { const b = p.locator('[data-a="pagas"][aria-expanded="false"]'); if (await b.count()) await b.click(); };
  const conta = async (p, t) => { if (!(await linha(p, t).count())) await abrePagas(p); const l = linha(p, t); if ((await l.locator('[data-a="abreconta"]').getAttribute('aria-expanded')) === 'false') await l.locator('[data-a="abreconta"]').click(); return l; };
  const meta = async (p, t) => { const c = p.locator('#main .goal', { hasText: t }).first(); if ((await c.locator('[data-a="abremeta"]').getAttribute('aria-expanded')) === 'false') await c.locator('[data-a="abremeta"]').click(); return c; };
  const tocar = async (p, sel) => { const dentro = /editfixed/.test(sel) ? 'abreconta' : /editgoal|withdraw/.test(sel) ? 'abremeta' : ''; if (dentro && !(await p.locator(`${sel}:visible`).count())) await vis(p, `#main [data-a="${dentro}"]`).click(); await vis(p, sel).click(); };
  const mercado = async (p) => { if (!(await p.locator('#mercado').count())) await vis(p, '[data-a="mercado"]').click(); await p.waitForSelector('#mercado'); };
  const toastTxt = (p) => p.locator('#toast').innerText();
  const done = (p, txt) => p.evaluate((t) => window.__realDemo.tarefas().find((x) => x.text === t).done, txt);
  const shot = (p, name) => p.screenshot({ path: path.join(shots, `${name}.png`) });

  /* ---------- medidas e ajudas usadas por mais de um passo ---------- */
  const measure = (p) => p.evaluate(() => {
    const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const root = document.getElementById('sheet').hidden ? document.body : document.getElementById('sheet');
    let minFont = 99, minEl = ''; const small = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent.trim() || !seen(n.parentElement) || n.parentElement.closest('#splash,svg,style,script')) continue; const f = parseFloat(getComputedStyle(n.parentElement).fontSize); if (f < minFont) { minFont = f; minEl = n.textContent.trim().slice(0, 30); } }
    for (const el of root.querySelectorAll('button, a[href], input, select, textarea')) {
      if (!seen(el) || el.type === 'hidden' || el.closest('[inert]')) continue;
      const r = el.getBoundingClientRect(); let wd = r.width, ht = r.height; const a = getComputedStyle(el, '::after');
      if (a.content !== 'none' && a.position === 'absolute') { wd += -parseFloat(a.left) - parseFloat(a.right); ht += -parseFloat(a.top) - parseFloat(a.bottom); }
      if (wd < 43.9 || ht < 43.9) small.push(`${el.tagName}.${el.className} "${(el.textContent || el.id).trim().slice(0, 20)}" ${Math.round(wd)}x${Math.round(ht)}`);
    }
    return { minFont, minEl, small, over: document.documentElement.scrollWidth - innerWidth };
  });
  const SHEETS = [['semana', '[data-a="add"]'], ['semana', '[data-a="closewk"]'], ['gastos', '[data-a="editentry"]'], ['separado', '[data-a="editplan"]'], ['planos', '[data-a="newplan"]'], ['fixas', '[data-a="newfixed"]'], ['fixas', '[data-a="editfixed"]'], ['fixas', '[data-a="allfixed"]'], ['metas', '[data-a="newgoal"]'], ['metas', '[data-a="editgoal"]'], ['metas', '[data-a="deposit"]'], ['mes', '[data-a="income"]'], ['ajustes', '[data-a="editgroup"]']];
  const csvOf = (linhas) => Buffer.from(`Data;Descrição;Valor\n${linhas.join('\n')}\n`);
  const hojeBR = (p) => p.evaluate(() => { const t = new Date(); return `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()}`; });
  const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

  /* 1. texto mínimo de 12 px e área de toque de 44 x 44, nas 5 telas e nas folhas, 3 tamanhos */
  passo(1, 'texto mínimo de 12 px e alvo de 44 x 44 (9 telas, 13 folhas, 3 tamanhos)', async () => {
  for (const n of Object.keys(SIZES)) {
    const p = await ctx(n); let min = 99;
    for (const v of [...VIEWS, 'gastos', 'separado', 'vencem', 'semanas']) { await open(p, v); if (v === 'semana') await abreConta(p); const m = await measure(p); min = Math.min(min, m.minFont); assert(m.minFont >= 12, `${n} ${v}: texto de ${m.minFont}px (${m.minEl})`); assert.deepStrictEqual(m.small, [], `${n} ${v}: alvo pequeno`); assert(m.over <= 0, `${n} ${v}: rolagem lateral`); }
    for (const [v, sel] of SHEETS) { await open(p, v); await tocar(p, sel); await p.waitForSelector('#sheet .modal'); const m = await measure(p); min = Math.min(min, m.minFont); assert(m.minFont >= 12, `${n} folha ${sel}: texto de ${m.minFont}px`); assert.deepStrictEqual(m.small, [], `${n} folha ${sel}: alvo pequeno`); }
    ok(`${n}: menor texto ${min}px; todos os alvos com 44 x 44 nas 9 telas e em ${SHEETS.length} folhas; sem rolagem lateral`);
    await p.context().close();
  }
  });

  /* 2. F6: "Feito" só conclui a tarefa do Aranda ao salvar; "Não gastei" também conclui */
  passo(2, 'Feito e Não gastei concluem a tarefa do Aranda', async () => {
  { const p = await ctx('cel');
    await open(p, 'semana'); const f0 = await free(p); await vai(p, 'separado');
    const row = p.locator('#c-res .li', { hasText: 'Cinema com a turma' }); await row.locator('[data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Quanto custou?');
    await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert.strictEqual(await done(p, 'Cinema com a turma'), false, 'fechar a folha não concluiu a tarefa');
    assert(await row.locator('[data-a="pdone"]').count(), 'fechar a folha manteve a tarefa aberta e separada'); assert.strictEqual(await free(p), f0);
    // a tarefa segue aberta no Aranda simulado: salvar o valor é que conclui
    await vai(p, 'separado'); await row.locator('[data-a="pdone"]').click(); await p.fill('#e-v', '64,00'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert(!(await p.locator('#c-res').innerText()).includes('Cinema')); assert.strictEqual(await free(p), Math.round((f0 + 70 - 64) * 100) / 100); assert.strictEqual(await done(p, 'Cinema com a turma'), true, 'salvar concluiu a tarefa');
    // concluída no Aranda: apagar o lançamento devolve o planejado como pedido ("quanto custou?"), na fila da Semana e no alto de Planos
    await vai(p, 'gastos'); await p.locator('[data-a="editentry"]', { hasText: 'Cinema com a turma' }).click(); await p.click('[data-a="askdel"]'); assert.strictEqual(await p.locator('#sheet .confirm b').innerText(), 'Apagar este lançamento?'); await p.click('[data-a="delentry"]');
    await p.locator('#toast button').click(); assert.strictEqual(await p.locator('[data-a="editentry"]', { hasText: 'Cinema com a turma' }).count(), 1, 'desfazer devolve o lançamento'); await p.locator('[data-a="editentry"]', { hasText: 'Cinema com a turma' }).click(); await p.click('[data-a="askdel"]'); await p.click('[data-a="delentry"]');
    await vai(p, 'semana'); assert.strictEqual(await p.locator('#main .pede').count(), 1, 'um pedido por vez'); assert.strictEqual(await p.locator('[data-a="mais"]').innerText(), 'e mais 1'); await p.click('[data-a="mais"]'); assert.strictEqual(await p.locator('#resto li').innerText(), 'Cinema com a turma: quanto custou?');
    await p.locator('#resto button').click(); assert((await linha(p, 'Cinema com a turma').innerText()).includes('Está marcado como feito no Aranda'), 'salvar concluiu a tarefa no Aranda');
    ok('F6: abrir "Feito" e fechar não conclui; salvar o valor conclui a tarefa no Aranda');
    await p.context().close(); }
  { // "Não gastei" numa tarefa ainda aberta no Aranda conclui a tarefa (relógio do navegador adiantado 3 dias para ela vencer)
    const p = await ctx('cel'); await open(p, 'planos'); await vis(p, '[data-a="todos"]').click(); await linha(p, 'Levar o carro na revisão').locator('[data-a="cost"]').click(); await p.fill('#p-v', '30'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await p.clock.install({ time: new Date(Date.now() + 3 * 864e5) }); await vis(p, '#nav [data-v="semana"]').click(); await p.click('[data-a="mais"]'); assert(T(await p.locator('#resto').innerText()).includes('Levar o carro na revisão era '), 'plano vencido entra na fila da Semana'); await vis(p, '#nav [data-v="planos"]').click();
    const ban = linha(p, 'Levar o carro na revisão'); assert(await ban.count(), 'pendência vencida aparece'); { const t = T(await ban.innerText()); assert(t.includes('Aconteceu?') && t.includes('Se não aconteceu, os R$ 30 voltam para a semana.') && t.includes('O dia muda no Aranda.'), t); } assert.strictEqual(await ban.locator('[data-a="pday"]').count(), 0, 'a data da tarefa é do Aranda');
    assert.strictEqual(await done(p, 'Levar o carro na revisão'), false);
    await ban.locator('[data-a="pskip"]').click(); assert.strictEqual(await done(p, 'Levar o carro na revisão'), true, 'Não aconteceu concluiu a tarefa');
    assert(!(await p.locator('#main').innerText()).includes('Levar o carro na revisão'), 'tarefa concluída no Aranda não volta para a lista de abertas');
    ok('F6: "Não aconteceu" numa tarefa aberta conclui a tarefa no Aranda'); await p.context().close(); }
  });

  /* 3. F7: desfazer nos quatro tipos, com a mensagem por pelo menos 6 s */
  passo(3, 'desfazer nas quatro exclusões', async () => {
  { const p = await ctx('cel'); const snap = (sel) => p.locator(sel).evaluateAll((els) => els.map((e) => e.outerHTML).join(''));
    const cases = [
      ['lançamento', 'gastos', '[data-a="editentry"]', 'delentry', '#c-ent', 'Apagar este lançamento?'],
      ['conta', 'fixas', '[data-a="editfixed"]', 'delfixed', '#main', 'Apagar esta conta?'],
      ['meta', 'metas', '[data-a="editgoal"]', 'delgoal', '#main', 'Apagar esta meta?'],
      ['grupo', 'ajustes', '[data-a="editgroup"]', 'delgroup', '#main .chips >> nth=0', 'Apagar este grupo?'],
    ];
    for (const [nome, v, sel, del, area, q] of cases) {
      await open(p, v); const f0 = v === 'gastos' ? await free(p) : null; if (f0 != null) await vai(p, v); if (['fixas', 'metas'].includes(v)) await vis(p, v === 'fixas' ? '[data-a="abreconta"]' : '[data-a="abremeta"]').click(); const antes = await snap(area);
      await vis(p, sel).click(); await p.click('[data-a="askdel"]'); assert.strictEqual(await p.locator('#sheet .confirm b').innerText(), q);
      await p.click('[data-a="canceldel"]'); assert(await p.locator('#sheet button[type=submit]').isVisible(), 'Cancelar volta ao Salvar'); await p.click('[data-a="askdel"]'); await p.click(`[data-a="${del}"]`);
      assert.notStrictEqual(await snap(area), antes, `${nome}: saiu da tela`); assert((await toastTxt(p)).includes('Desfazer'));
      await p.waitForTimeout(6200); assert(await p.locator('#toast button').isVisible(), `${nome}: Desfazer visível depois de 6 s`);
      await p.locator('#toast button').click(); assert.strictEqual(await snap(area), antes, `${nome}: voltou idêntico`); if (f0 != null) assert.strictEqual(await free(p), f0);
    }
    ok('F7: lançamento, conta, meta e grupo: confirmação na folha, "Desfazer" visível por mais de 6 s e item de volta idêntico'); await p.context().close(); }
  });

  /* 4. F8: foco nas folhas */
  passo(4, 'foco nas folhas', async () => {
  for (const n of ['cel', 'pc']) { const p = await ctx(n); await open(p, 'fixas');
    const opener = vis(p, '[data-a="newfixed"]'); await opener.focus(); await p.keyboard.press('Enter'); await p.waitForSelector('#sheet .modal');
    const d = await p.evaluate(() => { const m = document.querySelector('#sheet .modal'); return { role: m.getAttribute('role'), modal: m.getAttribute('aria-modal'), title: document.getElementById(m.getAttribute('aria-labelledby'))?.textContent, first: document.activeElement.id, inert: document.getElementById('app').inert, toast: document.getElementById('toast').getAttribute('role')}; });
    assert.deepStrictEqual(d, { role: 'dialog', modal: 'true', title: 'Nova conta', first: 'f-n', inert: true, toast: 'status' });
    const total = await p.evaluate(() => [...document.querySelectorAll('#sheet button, #sheet input, #sheet select, #sheet summary')].filter((e) => e.offsetParent && !(e.tagName !== 'SUMMARY' && e.closest('details:not([open])'))).length); const seen = new Set();
    for (let i = 0; i < total * 2 + 2; i++) { await p.keyboard.press('Tab'); const w = await p.evaluate(() => ({ in: !!document.activeElement.closest('#sheet'), k: document.activeElement.id || (document.activeElement.tagName === 'SUMMARY' && 'mais') || document.activeElement.dataset.a + (document.activeElement.dataset.k || '') + document.activeElement.type })); assert(w.in, `Tab saiu da folha (${w.k})`); seen.add(w.k); }
    assert.strictEqual(seen.size, total, 'Tab passou por todos os controles da folha');
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Shift+Tab'); assert(await p.evaluate(() => !!document.activeElement.closest('#sheet'))); }
    await p.click('#sheet button[type=submit]'); const al = await p.locator('#sheet [role="alert"]').allInnerTexts(); assert.deepStrictEqual(al, ['Dê um nome para a conta.', 'Informe o valor.', 'O dia vai de 1 a 31.']); assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'f-n');
    if (n === 'cel') await shot(p, 'conferir-validacao-cel');
    await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert.strictEqual(await p.evaluate(() => document.activeElement.dataset.a), 'newfixed', 'foco voltou ao botão de origem'); assert.strictEqual(await p.evaluate(() => document.getElementById('app').inert), false);
    await vis(p, '[data-a="newfixed"]').click(); await p.mouse.click(5, 5); await p.waitForSelector('#sheet', { state: 'hidden' });
    ok(`F8 (${n}): dialog com título, foco no primeiro campo, Tab preso em ${total} controles, Esc e fundo fecham, foco volta ao botão`); await p.context().close(); }
  });

  /* 5. F9 */
  passo(5, 'extrato x conta, vence nesta semana, parcelar, exportar e restaurar', async () => {
  for (const n of ['cel', 'pc']) { const p = await ctx(n);
    // (a) extrato x fixa
    await open(p, 'semana'); const fl = await free(p); await open(p, 'ajustes'); const d = await p.evaluate(() => { const t = new Date(), f = (x) => `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`; return [f(t), f(new Date(t.getFullYear(), t.getMonth(), 10))]; });
    const csv = Buffer.from(`Data;Descrição;Valor\n${d[0]};PADARIA EXEMPLO;-18,50\n${d[1]};ACADEMIA EXEMPLO FIT;-120,00\n`);
    await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csv }); await p.waitForSelector('#sheet .modal');
    const imp = p.locator('.imp', { hasText: 'ACADEMIA' }); assert((await imp.innerText()).includes('Marcar Academia como paga')); assert.strictEqual(await imp.locator('select').count(), 0); assert(await imp.locator('[data-a="impnofix"]').count());
    assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 1 item · R$ 18,50'); assert.strictEqual(await p.locator('#imp-fx').innerText(), '1 conta será marcada como paga.'); await shot(p, `f9a-extrato-fixa-${n}`);
    await p.click('[data-a="impgo"]'); assert.strictEqual(T(await toastTxt(p)), '1 lançamento importado · 1 conta marcada como paga');
    await vis(p, '[data-a="go"][data-v="semana"]').click(); const f1 = await free(p); assert.strictEqual(f1, r2(fl - 18.5), 'o livre caiu só os 18,50 do lançamento (a fixa não virou gasto)');
    await vis(p, '[data-a="go"][data-v="fixas"]').click(); await abrePagas(p); assert.strictEqual(await linha(p, 'Academia', '#c-pagas').locator('.check').getAttribute('aria-checked'), 'true');
    // opção de lançar mesmo assim
    await open(p, 'ajustes'); await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csv }); await p.waitForSelector('#sheet .modal'); await p.locator('.imp', { hasText: 'ACADEMIA' }).locator('[data-a="impnofix"]').click();
    assert.strictEqual(await p.locator('.imp', { hasText: 'ACADEMIA' }).locator('select').count(), 1); assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 2 itens · R$ 138,50'); await p.keyboard.press('Escape');
    ok(`F9a (${n}): linha casada mostra "Marcar Academia como paga" no lugar do grupo, com "Lançar mesmo assim"; livre ${fl} → ${f1}`);
    // (b) vence nesta semana
    await open(p, 'semana'); const f0 = await free(p); assert.strictEqual(await p.locator('#pd-conta').innerText(), 'Para depois: Luz e internet vence na quarta.'); await p.click('#pd-conta'); let li = linha(p, 'Luz e internet', '#c-due');
    // C4: "+ Tarefa" saiu da Semana; tocar no nome da conta leva a ela em Contas, já aberta, e é lá que fica "Lembrar no Aranda"
    assert.strictEqual(await p.locator('#main [data-a="duetask"]').count(), 0, 'sem "+ Tarefa" na Semana'); await li.locator('[data-a="abreconta"]').click(); assert.strictEqual(await p.evaluate(() => location.hash), '#fixas');
    const cc = await conta(p, 'Luz e internet'); assert.strictEqual(T(await cc.locator('.pn .small').innerText()), '“Lembrar no Aranda” cria a tarefa “Pagar Luz e internet” para quarta, 23 dez.'); assert.strictEqual(await p.evaluate(() => document.activeElement?.dataset.a), 'abreconta', 'o foco vai para a conta');
    await cc.locator('[data-a="duetask"]').click(); assert.strictEqual(await toastTxt(p), 'Tarefa “Pagar Luz e internet” criada no Aranda.'); assert((await cc.innerText()).includes('tarefa no Aranda')); assert.strictEqual(await cc.locator('[data-a="duetask"]').count(), 0, 'criada, o botão sai'); await shot(p, `f9b-vence-${n}`); await vai(p, 'vencem'); li = linha(p, 'Luz e internet', '#c-due'); assert((await li.innerText()).includes('tarefa no Aranda'));
    await li.locator('.check').click(); assert.strictEqual(await li.locator('.check').getAttribute('aria-checked'), 'true'); assert((await li.innerText()).includes('paga')); assert.strictEqual(await free(p), f0, 'pagar fixa não mexe no livre da semana'); assert.strictEqual(await p.locator('#pd-conta').count(), 0, 'paga, a conta sai do "Para depois"');
    await vis(p, '[data-a="go"][data-v="fixas"]').click(); await abrePagas(p); assert.strictEqual(await linha(p, 'Luz e internet', '#c-pagas').locator('.check').getAttribute('aria-checked'), 'true');
    await vis(p, '[data-a="go"][data-v="planos"]').click(); assert(!(await p.locator('#main').innerText()).includes('Pagar Luz'), 'a tarefa de pagar não aparece como tarefa sem custo');
    ok(`F9b (${n}): "Vence nesta semana" marca paga ali mesmo; tocar no nome leva à conta em Contas, onde "Lembrar no Aranda" cria a tarefa "Pagar X" (simulada); livre inalterado (${f0})`);
    // (c) parcelar
    await open(p, 'semana'); const fc = await free(p); await lancar(p); await p.fill('#e-v', '100'); await p.click('[data-a="eparc"]'); await p.fill('#e-q', '3'); await p.click('#sheet button[type=submit]');
    assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['Informe o nome.']); await nota(p, 'Fone de ouvido');
    assert.strictEqual(T(await p.locator('#e-ph').innerText()), '3 parcelas: a primeira de R$ 33,34 e as outras de R$ 33,33. A primeira entra nesta semana; as outras vão para Contas.'); await shot(p, `f9c-parcelar-${n}`);
    await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), r2(fc - 33.34), 'o livre caiu só a 1ª parcela mostrada na folha');
    await vai(p, 'gastos'); assert(await p.locator('[data-a="editentry"]', { hasText: 'Fone de ouvido (1 de 3)' }).count());
    await vis(p, '[data-a="go"][data-v="fixas"]').click(); await vis(p, '[data-a="fm"][data-n="1"]').click(); { const pr = await conta(p, 'Fone de ouvido'), t = T(await pr.innerText()); assert(t.includes('2 de 3') && t.includes('R$ 34'), t); await pr.locator('[data-a="editfixed"]').click(); assert.strictEqual(await p.inputValue('#f-v'), '33,33', 'o valor exato está na folha'); await p.keyboard.press('Escape'); }
    ok(`F9c (${n}): R$ 100 em 3 vezes: 33,34 sai da semana (livre ${fc} → ${r2(fc - 33.34)}) e a parcela 2 de 3, de 33,33, aparece em Contas no mês seguinte`);
    // (d) exportar e restaurar
    await open(p, 'ajustes'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="export"]')]); const file = path.join(shots, `copia-ficticia-${n}.json`); await dl.saveAs(file);
    const copia = JSON.parse(fs.readFileSync(file, 'utf8')); assert.strictEqual(copia.app, 'real'); assert(copia.docs.cfg && copia.docs.fixed);
    await vai(p, 'semana'); const fa = await free(p); await lancar(p); await p.fill('#e-v', '20'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), Math.round((fa - 20) * 100) / 100);
    await vai(p, 'ajustes'); await p.setInputFiles('#bkp', file); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Restaurar esta cópia?'); await shot(p, `f9d-restaurar-${n}`);
    await p.click('#sheet .btn[data-a="close"]'); await vai(p, 'semana'); assert.strictEqual(await free(p), Math.round((fa - 20) * 100) / 100, 'cancelar não restaura');
    await vai(p, 'ajustes'); await p.setInputFiles('#bkp', file); await p.click('[data-a="restorego"]'); assert.strictEqual(await toastTxt(p), 'Cópia restaurada.');
    await vai(p, 'semana'); assert.strictEqual(await free(p), fa, 'restaurar voltou ao livre da cópia');
    await vai(p, 'ajustes'); await p.setInputFiles('#bkp', { name: 'outro.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"outro"}') }); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Não foi possível restaurar'); await p.keyboard.press('Escape');
    const [csvDl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="exportcsv"]')]); assert(/\.csv$/.test(csvDl.suggestedFilename()));
    fs.unlinkSync(file);
    ok(`F9d (${n}): exportar baixa a cópia; restaurar pede confirmação, cancelar não muda nada, confirmar volta o livre para ${fa}; arquivo estranho é recusado`);
    await p.context().close(); }
  { // conta que já é fixa, lançada à mão: o Real pergunta antes de contar duas vezes
    const p = await ctx('cel'); await open(p, 'semana'); const f0 = await free(p); await lancar(p); await p.fill('#e-v', '240'); await nota(p, 'Luz'); await p.click('#sheet button[type=submit]');
    assert((await p.locator('#sheet .banner').innerText()).includes('Parece ser a conta Luz e internet')); await shot(p, 'conferir-fixa-a-mao-cel'); await p.click('[data-a="fixpay"]'); assert.strictEqual(await free(p), f0);
    await vai(p, 'vencem'); assert.strictEqual(await p.locator('#c-due .check').getAttribute('aria-checked'), 'true'); ok('lançar à mão uma conta que é fixa: pergunta e marca como paga sem contar duas vezes'); await p.context().close(); }
  });

  /* 6. estados difíceis, em 390 px (e o cartão estourado nos dois temas) */
  passo(6, 'estados difíceis: estouro, primeiro uso, seis dígitos', async () => {
  for (const th of ['light', 'dark']) { const p = await ctx('cel', th); await open(p, 'semana'); const f0 = await free(p); await lancar(p); await p.fill('#e-v', '300'); await nota(p, 'Conserto do carro'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    const x = await free(p); assert.strictEqual(x, r2(f0 - 300), 'o livre caiu os 300 lançados e ficou negativo'); const passou = Math.ceil(-x), t = T(await p.locator('#resposta').innerText());
    for (const frase of ['O dinheiro da semana já foi usado.', `Passou R$ ${passou}. Acontece. Esse valor sai de algum lugar, e é você quem escolhe de onde.`, 'Ver como ajeitar', 'Deixar assim', `Se deixar assim, o mês fecha R$ ${passou} abaixo do planejado.`]) assert(t.includes(frase), `estourada: falta "${frase}"`);
    assert(await p.locator('#pd-conta').isVisible(), 'o aviso da conta que vence continua'); assert.strictEqual(await p.locator('#main .pede').count(), 0, 'o cartão de cima é o único pedido');
    assert.deepStrictEqual(await p.evaluate(() => { const cor = (v) => { const d = document.createElement('i'); d.style.color = `var(${v})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }; const ruins = ['--danger', '--alert', '--danger-soft'].map(cor); return [...document.querySelectorAll('#main *')].filter((e) => { const s = getComputedStyle(e); return ruins.includes(s.color) || ruins.includes(s.backgroundColor) || (parseFloat(s.borderTopWidth) > 0 && ruins.includes(s.borderTopColor)); }).map((e) => e.className); }), [], 'nada vermelho na semana estourada');
    await shot(p, `conferir-estourada-cel-${th}`); await p.context().close(); }
  ok('semana estourada: cartão calmo, com quanto passou e para onde vai, sem vermelho; a conta que vence continua à vista');
  { const p = await ctx('cel'); await open(p, 'semana', 'demo=vazio'); { const t = T(await p.locator('.first').innerText()); for (const x of ['Vamos começar pelo começo.', 'Quanto entra por mês? Pode ser um valor aproximado. Dá para mudar depois.', 'Continuar', 'Com isso o Real já diz quanto sobra na sua semana.']) assert(t.includes(x), `primeiro uso: falta "${x}"`); } assert(await p.locator('#nav').isHidden(), 'sem barra: uma pergunta só'); await shot(p, 'conferir-primeiro-uso-cel');
    await p.click('.first [type=submit]'); assert.deepStrictEqual(await p.locator('.first [role=alert]').allInnerTexts(), ['Informe o valor.']); await p.fill('#pr-v', '3100'); await p.click('.first [type=submit]'); await p.evaluate(() => ['pcontas', 'pfim'].forEach((a) => document.querySelector(`[data-a=${a}]`)?.click())); await p.waitForSelector('#resposta'); assert.strictEqual(await free(p), 700, '3.100 em 31 dias: 7 dias dão 700'); assert(await p.locator('#nav').isVisible());
    for (const [v, txt] of [['planos', 'O que você quer fazer e custa dinheiro.'], ['fixas', 'o que vence todo mês.'], ['metas', 'Nenhuma meta ainda.'], ['mes', 'Diga quanto entra por mês, e o Real mostra quanto fica para as semanas.']]) { await open(p, v, 'demo=vazio'); assert((await p.locator('#main').innerText()).includes(txt), `${v}: ${txt}`); await p.screenshot({ path: path.join(shots, `conferir-vazio-${v}-cel.png`), fullPage: false }); }
    await open(p, 'planos', 'demo=vazio'); assert.strictEqual(await p.locator('[data-a="todos"]').count(), 0, 'sem tarefa sem valor, sem a linha');
    // seis dígitos e nome de 40 caracteres
    await open(p, 'mes', 'demo=vazio'); await vis(p, '[data-a="income"]').click(); await p.fill('input[data-k="v"]', '600000'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vis(p, '[data-a="go"][data-v="semana"]').click(); const nome = 'Presente de aniversário da tia Margarida'; assert.strictEqual(nome.length, 40);
    await lancar(p); await p.fill('#e-v', '18,90'); await nota(p, nome); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vai(p, 'separado'); await vis(p, '[data-a="newplan"]').click(); await p.fill('#p-n', nome); await p.fill('#p-v', '1234,56'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert(Math.abs(await free(p)) >= 100000, 'livre de seis dígitos'); const fit = { over: 0 };
    for (const v of ['semana', 'gastos', 'separado']) { await vai(p, v); Object.assign(fit, await p.evaluate(([v, over]) => { const r = { over: Math.max(over, document.documentElement.scrollWidth - innerWidth) }; const box = (e) => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect(); };
      if (v === 'semana') { const c = document.getElementById('resposta').getBoundingClientRect(), t = box(document.querySelector('#resposta .big')); r.big = t.right <= c.right - 20 && t.height < 80; r.conta = [...document.querySelectorAll('#conta dd, #conta .dias .num')].every((d) => box(d).height < 30 && box(d).right <= d.closest('.card').getBoundingClientRect().right - 16); }
      else { r[`${v}Vals`] = [...document.querySelectorAll('.val')].every((x) => x.getBoundingClientRect().height < 30); const ns = [...document.querySelectorAll('.li .nm')]; r[`${v}Nomes`] = ns.length > 0 && ns.every((x) => x.getBoundingClientRect().right <= innerWidth - 16); } return r; }, [v, fit.over])); }
    assert.deepStrictEqual(fit, { over: 0, big: true, conta: true, gastosVals: true, gastosNomes: true, separadoVals: true, separadoNomes: true }); await vai(p, 'semana'); await p.waitForSelector('#toast', { state: 'hidden', timeout: 9000 }); await p.screenshot({ path: path.join(shots, 'conferir-seis-digitos-nome-longo-cel.png'), fullPage: true }); // sem a mensagem rápida por cima do número
    ok('primeiro uso, listas vazias, nome de 40 caracteres e valor de seis dígitos em 390 px sem quebrar nem cortar'); await p.context().close(); }
  });

  /* 7. microtextos da tabela "Passa a ser" (seção 9) presentes no ?demo */
  passo(7, 'microtextos das telas', async () => {
  { const p = await ctx('cel'); const has = async (v, txts, q = 'demo') => { await open(p, v, q); const t = T(await IT(p.locator('body'))), u = t.replace(/\s+/g, ' '); for (const x of txts) assert(t.includes(x) || u.includes(x), `${v}: falta "${x}"`); };
    assert(/Lançar/.test(await (await open(p, 'semana'), p.locator('#nav button.add').innerText())), 'botão + Lançar');
    await has('semana', ['Sobram', 'até domingo', 'por dia.', 'Para depois: Luz e internet vence', 'Ver a conta da semana', 'Demonstração com dados fictícios. Nada é salvo.']);
    assert(!/,\d\d\b/.test(await p.locator('#main').innerText()), 'fechada, a Semana não mostra centavos'); await abreConta(p); { const t = T(await p.locator('#conta').innerText()); for (const x of ['Dinheiro da semana', 'Você já gastou', 'Separado para 3 planos', 'Sobram', 'Gasto por dia', 'O que você gastou', 'Planos desta semana', 'Contas que vencem', 'Outras semanas']) assert(t.includes(x), `conta da semana: falta "${x}"`); }
    { const k = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#conta dd')].map((d) => [d.id, d.textContent]))), n = (id) => money(k[id] || '0'); assert.strictEqual(r2(n('ct-semana') + n('ct-veio') + n('ct-extra') + n('ct-gasto') + n('ct-banco') + n('ct-planos')), n('ct-livre'), 'as linhas da conta somam o que sobra'); const dias = await p.locator('#conta .dias .num').allInnerTexts(); assert.strictEqual(r2(dias.reduce((a, d) => a + money(d), 0)), -n('ct-gasto'), 'os dias somam o gasto'); }
    await has('gastos', ['O que você gastou', 'Lançamentos', 'Por grupo']);
    await open(p, 'semana'); await semanaDe(p, 3); await vai(p, 'gastos'); assert((await p.locator('#main').innerText()).includes('Nada lançado nesta semana.')); await vai(p, 'separado'); assert((await p.locator('#main').innerText()).includes('Nada separado nesta semana.'));
    await has('planos', ['Você separou R$ 385 para 3 coisas desta semana.', 'Novo plano', 'Semana que vem', '2 tarefas do Aranda ainda sem valor', 'Ida ao mercado: uns R$ 260 cada']);
    await has('fixas', ['Contas do mês', '2 de 5 já estão pagas.', 'R$ 670', 'Já pagas (2) · R$ 1.722', 'Nova conta', 'Ver todas as contas']); assert(!/,\d\d\b/.test(await p.locator('#main').innerText()), 'Contas sem centavos'); await abrePagas(p); assert(T(await p.locator('#main').innerText()).includes('As 5 contas do mês somam R$ 2.392.'));
    await has('metas', ['Você já guardou R$ 4.000.', 'de R$ 3.000 · R$ 300 por mês · previsto para julho de 2027', 'Nova meta']);
    for (const v of VIEWS.slice(1)) { await open(p, v); const t = await p.locator('body').innerText(); assert(!/\bfixas?\b/i.test(t), `${v}: ainda diz "fixa"`); if (v !== 'mes') assert(!/\d,\d\d\b/.test(t), `${v}: centavos fora do lugar`); } await open(p, 'mes');
    await has('mes', ['Dezembro', 'Depois das contas e das metas, ficam R$ 3.008 para as semanas.', 'Contas − R$ 2.392', 'Fica para as semanas R$ 3.008', 'Dá uns R$ 679 por semana.', 'Como o mês está indo', 'a menos do que o previsto para o dia ', 'Ainda restam R$ ', 'Mudar o que entra']);
    await has('ajustes', ['8 grupos', 'A semana começa na segunda', 'Baixe o extrato no site ou no app do banco (CSV ou OFX) e escolha o arquivo aqui. Ele é lido neste aparelho, e só entra o que você confirmar.', '4 nomes que ele já sabe em que grupo pôr', 'Baixar os lançamentos em planilha', 'O Real organiza o seu dinheiro. Não é consultoria financeira nem de investimentos.']); await open(p, 'mes');
    assert(!(await p.locator('#main').innerText()).includes('prazo'), 'prazo igual à chegada não aparece');
    await open(p, 'ajustes'); await p.setInputFiles('#stmt', { name: 'vazio.csv', mimeType: 'text/csv', buffer: Buffer.from('nada aqui\n') }); await p.waitForSelector('#toast:not([hidden])'); assert.strictEqual(await toastTxt(p), 'Nenhum lançamento encontrado nesse arquivo. Tente o CSV ou o OFX do banco.'); await shot(p, 'conferir-mensagem-longa-cel');
    await open(p, 'semana'); await semanaDe(p, 1); assert(await vis(p, '[data-a="wk"][data-n="0"]').innerText() === 'Esta semana'); assert((await p.locator('#resposta').innerText()).includes('Ela ainda não começou.')); await vis(p, '[data-a="wk"][data-n="7"]').click(); assert.strictEqual(await p.locator('#main h1').textContent(), 'Semana de 4 a 10 jan 2027');
    await open(p, 'planos'); await vis(p, '[data-a="newplan"]').click(); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Novo plano');
    ok('microtextos da seção 9 encontrados nas telas'); await p.context().close(); }
  });

  /* 8. F1: cópia maliciosa. A cópia é recusada na entrada; e, se o dado ruim chegasse à tela mesmo assim, ela escapa tudo. */
  passo(8, 'cópia maliciosa e política de conteúdo', async () => {
  { const p = await ctx('cel'); await open(p, 'ajustes');
    const P = '"><img class="pwn" src="data:," onerror="window.__pwn=1"><b class="pwn">x</b>', hoje = await p.evaluate(() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; }), ym = hoje.slice(0, 7);
    const docs = {
      cfg: { income: [{ id: P, name: P, v: 5000, day: P }], groups: [{ id: P, name: P, c: P }, { id: 'g2', name: 'Grupo certo', c: '--g2' }], ws: 1, market: P, rules: { [P]: P, 'padaria exemplo': P }, fixAlias: { [P]: P }, closes: {} },
      fixed: { items: [{ id: P, kind: 'conta', name: P, v: 100, day: P, first: '', paid: {}, task: {} }, { id: `${P}2`, kind: 'parcela', name: P, v: 50, day: 5, first: P, n: P, paid: {} }, { id: `${P}3`, kind: 'parcela', name: P, v: 50, day: P, first: ym, n: P, paid: {} }] },
      goals: { items: [{ id: P, name: P, target: 1000, saved: 100, due: P, pm: 50, log: [{ d: P, v: 10 }] }] },
      plan: { items: [{ id: P, src: 'manga', name: P, d: hoje, v: 30, g: P, n: P }, { id: `${P}4`, src: 'aranda', ref: 99, name: P, d: P, v: 20, g: P }] },
      [`m-${ym}`]: { entries: [{ id: P, d: hoje, v: 10, g: P, n: P, t: 'out' }, { id: `${P}5`, d: hoje, v: P, g: 'g2', n: '', t: 'in' }] },
    };
    // (a) pela porta da frente: "Restaurar de arquivo" recusa a cópia inteira e nada muda
    await p.setInputFiles('#bkp', { name: 'copia-ficticia-maliciosa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'real', formato: 1, feito: new Date().toISOString(), docs })) }); await p.waitForSelector('#sheet .modal');
    assert.strictEqual(await p.locator('#sh-t').innerText(), 'Não foi possível restaurar', 'a cópia com HTML em id e em dia é recusada'); await p.keyboard.press('Escape');
    // (b) defesa da tela: o mesmo conteúdo posto direto na memória, sem conferente (só a demonstração deixa)
    await p.evaluate((d) => window.__realDemo.cru(d), docs);
    const limpo = async (onde) => { const r = await p.evaluate(() => ({ pwn: window.__pwn ?? null, n: document.querySelectorAll('.pwn, img[onerror], [onerror]').length })); assert.deepStrictEqual(r, { pwn: null, n: 0 }, `${onde}: nada executou e nenhum elemento foi injetado`); };
    for (const v of [...VIEWS, 'gastos', 'vencem', 'semanas', 'separado']) { if (v === 'vencem') await p.evaluate(() => { location.hash = '#vencem'; }); else await vai(p, v); if (v === 'semana') { await abreConta(p); if (await p.locator('[data-a="mais"]').count()) await p.click('[data-a="mais"]'); } await p.waitForTimeout(120); await limpo(v); if (!['planos', 'vencem', 'semanas'].includes(v)) assert((await p.locator('#main').innerText()).includes('<img class="pwn"'), `${v}: o texto ruim aparece como texto`); }
    const folhas = [['gastos', '[data-a="editentry"]'], ['separado', '[data-a="editplan"]'], ['semana', '[data-a="closewk"]'], ['semana', '[data-a="add"]'], ['fixas', '[data-a="editfixed"]'], ['fixas', '[data-a="allfixed"]'], ['metas', '[data-a="editgoal"]'], ['metas', '[data-a="deposit"]'], ['mes', '[data-a="income"]'], ['ajustes', '[data-a="editgroup"]'], ['ajustes', '[data-a="rules"]']];
    await vai(p, 'fixas'); for (const el of await p.locator('#main [data-a="abreconta"]').all()) { await el.click(); await limpo('conta aberta'); }
    let abertas = 0;
    for (const [v, sel] of folhas) { await vai(p, v); const el = vis(p, sel); if (!(await el.count()) && !/editfixed|editgoal/.test(sel)) continue; await tocar(p, sel); await p.waitForSelector('#sheet .modal'); abertas++; await limpo(`folha ${sel}`); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); }
    assert(abertas >= 8, `folhas abertas com o dado ruim: ${abertas}`);
    await vai(p, 'ajustes'); await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csvOf([`${await hojeBR(p)};LOJA <img class=pwn src=x onerror=window.__pwn=1>;-10,00`]) }); await p.waitForSelector('#sheet .modal'); await limpo('conferência do extrato');
    assert((await p.locator('#sheet .imp .nm').first().innerText()).includes('<img'), 'a descrição aparece como texto'); await p.keyboard.press('Escape');
    assert.strictEqual(await p.locator('#main [data-a="editgroup"]').first().getAttribute('data-id'), P, 'o id vai inteiro para o atributo, escapado');
    await shot(p, 'r2-f1-copia-maliciosa-cel');
    ok(`F1: cópia com HTML em id e em dia é recusada ao restaurar; posta direto na memória, as 9 telas e ${abertas} folhas não executam nem injetam nada`); await p.context().close(); }
  { // a política de conteúdo está ligada no ?demo: script em linha que não está na lista não roda (página à parte: o aviso do navegador não conta como erro do app)
    const c = await b.newContext({ locale: 'pt-BR' }); const p = await c.newPage(); const bloqueios = []; p.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) bloqueios.push(m.text()); });
    await p.goto(`http://localhost:${PORT}/?demo`); await p.waitForSelector('#main h1');
    const csp = await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'); assert(/script-src 'self' 'sha256-/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp) && /connect-src 'self' https:\/\/[a-z0-9]+\.supabase\.co(;|$)/.test(csp), 'política presente na página servida');
    assert.deepStrictEqual(bloqueios, [], 'a política não bloqueia nada do próprio app');
    const r = await p.evaluate(async () => { const s = document.createElement('script'); s.textContent = 'window.__inl = 1'; document.head.append(s); const d = document.createElement('div'); d.innerHTML = '<img src="data:," onerror="window.__h = 1">'; document.body.append(d); await new Promise((x) => setTimeout(x, 300)); let fora = 'bloqueado'; try { await fetch('https://example.com/', { mode: 'no-cors' }); fora = 'passou'; } catch (e) { /* bloqueado */ } return { inl: window.__inl ?? null, h: window.__h ?? null, fora }; });
    assert.deepStrictEqual(r, { inl: null, h: null, fora: 'bloqueado' }, 'script em linha, manipulador em atributo e rede para fora: bloqueados'); assert(bloqueios.length >= 2);
    ok('F1: política de conteúdo ligada no ?demo: o app roda sem bloqueio; script em linha fora da lista, onerror e rede para outro endereço são barrados'); await c.close(); }
  });

  /* 9. F2: respiro do "+ Lançar", símbolo no escuro, pílula escura, sinal no prefixo */
  passo(9, 'respiro do Lançar, símbolo no escuro, sinal no prefixo', async () => {
  for (const n of ['cel', 'tab']) { const p = await ctx(n);
    for (const v of ['semana', 'planos', 'fixas', 'metas', 'gastos', 'separado', 'semanas']) { await open(p, v); if (v === 'semana') await abreConta(p); await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(150);
      const r = await p.evaluate(() => { const f = document.getElementById('nav').getBoundingClientRect(); const hit = [...document.querySelectorAll('#main .card, #main .empty, #main .li, #main .gb, #main .btn, #main .inp, #main .banner, #main .later, #main .answer, #main .rows button, #main > p')].filter((el) => { const q = el.getBoundingClientRect(); return q.height > 0 && q.bottom > f.top && q.top < f.bottom && q.right > f.left && q.left < f.right; }).map((el) => el.className + ':' + el.textContent.trim().slice(0, 24));
        const last = [...document.querySelectorAll('#main .card, #main .empty, #main > p')].at(-1).getBoundingClientRect(); return { hit, folga: Math.round(f.top - last.bottom), fim: Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight) < 2 }; });
      assert(r.fim, 'rolou até o fim'); assert.deepStrictEqual(r.hit, [], `${n} ${v}: nada fica embaixo do "+ Lançar" no fim da rolagem`); assert(r.folga >= 8, `${n} ${v}: folga de ${r.folga}px`); }
    await open(p, 'planos'); await mercado(p); await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); const sv = await p.evaluate(() => { const s = document.querySelector('[data-f="market"] button').getBoundingClientRect(), f = document.getElementById('nav').getBoundingClientRect(), i = document.getElementById('mk').getBoundingClientRect(); return { acima: s.bottom <= f.top, alt: [Math.round(s.height), Math.round(i.height)], base: Math.abs(s.bottom - i.bottom) < 1 }; });
    assert.deepStrictEqual(sv, { acima: true, alt: [48, 48], base: true }, `${n}: "Salvar" do Mercado inteiro acima do botão e alinhado ao campo`);
    ok(`F2 (${n}): no fim da rolagem de Semana (com a conta aberta), Planos, Contas, Metas e das telas de dentro da Semana nada fica embaixo do "+ Lançar"; o "Salvar" do Mercado fica inteiro acima`); await p.context().close(); }
  { for (const th of ['light', 'dark']) { const p = await ctx('pc', th); await open(p, 'semana');
      const s = await p.evaluate(() => { const v = (sel) => [...document.querySelectorAll(sel)].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.classList.contains('dk') ? 'borda' : 'pequeno'); const b = document.querySelector('#side > .btn'), cs = getComputedStyle(b), root = getComputedStyle(document.documentElement); const hex = (c) => { const d = document.createElement('i'); d.style.color = c; document.body.append(d); const o = getComputedStyle(d).color; d.remove(); return o; };
        return { side: v('#side .brand .mark'), lancar: cs.backgroundColor === hex(root.getPropertyValue('--accent')) && cs.color === hex(root.getPropertyValue('--accent-ink')), verde: [...document.querySelectorAll('#side .btn.primary')].length }; });
      assert.deepStrictEqual(s, { side: [th === 'dark' ? 'borda' : 'pequeno'], lancar: true, verde: 0 }, `${th}: símbolo e "+ Lançar" da barra lateral`); await p.context().close();
      const c = await ctx('cel', th); await open(c, 'semana', 'demo=vazio'); assert.deepStrictEqual(await c.evaluate(() => [...document.querySelectorAll('.first .brand .mark')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => `${e.classList.contains('dk') ? 'borda' : 'pequeno'} ${e.getBoundingClientRect().width}`)), [`${th === 'dark' ? 'borda' : 'pequeno'} 28`]); await c.context().close(); }
    const p = await ctx('cel'); await open(p, 'semana'); const fe = await free(p); await lancar(p); await p.fill('#e-v', '300'); await nota(p, 'Conserto do carro'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await abreConta(p); assert.strictEqual(T(await p.locator('#ct-passou').innerText()), `R$ ${br(300 - fe)}`, '"Passou" já diz o sentido: o valor vem sem sinal'); assert.strictEqual(await free(p), r2(fe - 300));
    ok('F2: símbolo com borda creme no escuro (28 e 32 px) e pequeno no claro; "+ Lançar" da barra lateral em verde; o que passou aparece em "Passou", sem sinal de menos'); await p.context().close(); }
  });

  /* 10. F3: acabamento */
  passo(10, 'acabamento das telas', async () => {
  { const p = await ctx('cel'); const txt = async (v, q = 'demo') => { await open(p, v, q); return T(await IT(p.locator('#main'))); };
    let t = await txt('fixas'); assert(t.includes('Contas do mês') && /venceu dia \d+/.test(t) && /Falta pagar/.test(t)); assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll('#c-falta .n')].map((x) => x.textContent)), ['Academia', 'Notebook', 'Luz e internet'], 'por ordem de vencimento');
    t = await txt('separado'); const ida = T(await IT(p.locator('.li', { hasText: 'Ida ao mercado' }).locator('small'))); assert(/^Manga\s*(Hoje|Amanhã|(Dom|Seg|Ter|Qua|Qui|Sex|Sáb), \d+ [a-z]{3}) · 3 itens$/.test(ida), `segunda linha do Manga: "${ida}"`);
    const cin = T(await IT(p.locator('.li', { hasText: 'Cortar o cabelo' }).locator('small'))); assert(/· Compras$/.test(cin) && !/(Segunda|Terça|Quarta|Quinta|Sexta|Sábado|Domingo)/.test(cin), `dia abreviado: "${cin}"`);
    await vai(p, 'gastos'); assert.strictEqual(T(await p.locator('[data-a="editentry"]', { hasText: 'Transporte' }).first().locator('small').innerText()), 'Hoje', 'lançamento sem anotação não repete o grupo');
    // ordem do código = ordem do celular
    await vai(p, 'semana'); await abreConta(p); const ordem = await p.evaluate(() => { const els = ['resposta', 'wk-close', 'pd-conta', 'conta'].map((i) => document.getElementById(i)); const tops = els.map((e) => e.getBoundingClientRect().top), todos = [...document.querySelectorAll('#main > *')]; return { ok: tops.every((y, i) => i === 0 || y > tops[i - 1]), cod: els.every((e, i) => !i || todos.indexOf(e) > todos.indexOf(els[i - 1])), sem: todos.every((e) => getComputedStyle(e).order === '0') }; });
    assert.deepStrictEqual(ordem, { ok: true, cod: true, sem: true }, 'resposta, pedido, conta que vence e conta da semana: a ordem na tela é a do código');
    t = await txt('metas'); assert(!t.includes('Último depósito')); t = T(await (await meta(p, 'Reserva de emergência')).innerText()); assert(/Último depósito: R\$ 500 em \d+ [a-z]{3}/.test(t), t);
    t = await txt('mes'); assert(/cai no dia 5/.test(t)); await open(p, 'ajustes'); assert.deepStrictEqual(await p.locator('[data-a="ws"]').allInnerTexts(), ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']);
    await open(p, 'semana'); await lancar(p); { const r = await p.evaluate(() => ({ data: document.querySelector('#e-dl').textContent, extra: document.querySelector('#e-in').textContent, parc: document.querySelector('[data-a="eparc"]').textContent, aberto: document.querySelector('[data-a="eparc"]').getAttribute('aria-expanded'), q: !!document.getElementById('e-q') })); assert.deepStrictEqual(r, { data: 'Hoje, segunda', extra: 'É entrada extra', parc: 'Parcelar', aberto: 'false', q: false }, 'valor, data e entrada extra à vista; parcelar recolhido'); } await p.keyboard.press('Escape');
    for (const [v, acao] of [['planos', 'newplan'], ['fixas', 'newfixed'], ['metas', 'newgoal']]) { await open(p, v, 'demo=vazio'); assert.strictEqual(await p.locator(`#main [data-a="${acao}"]`).count(), 1, `${v} vazio: a ação aparece uma vez só`); assert.strictEqual(await p.locator('#main .empty .btn').count(), 0); }
    // extrato: o botão diz só o que vira lançamento; a linha das fixas fica acima dele, fora da rolagem
    await open(p, 'ajustes'); const d0 = await hojeBR(p), d10 = `10${d0.slice(2)}`; await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csvOf([`${d0};PADARIA EXEMPLO;-18,50`, `${d0};POSTO EXEMPLO;-90,00`, `${d10};ACADEMIA EXEMPLO FIT;-120,00`]) }); await p.waitForSelector('#sheet .modal');
    assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 2 itens · R$ 108,50'); assert.strictEqual(await p.locator('#imp-fx').innerText(), '1 conta será marcada como paga.');
    assert(await p.evaluate(() => { const l = document.getElementById('imp-fx'), bt = document.querySelector('[data-a="impgo"]'); return !l.closest('.m-body') && !!l.closest('.m-foot') && l.getBoundingClientRect().bottom <= bt.getBoundingClientRect().top; }), 'linha das fixas acima do botão e fora da área que rola'); await shot(p, 'r2-f3-extrato-botao-cel');
    ok('F3: "Contas do mês" por vencimento, dia abreviado e "3 itens" sem repetir o grupo, "Último depósito" nas opções da meta, "venceu dia", "Cai dia", chips "Dom"…, "Parcelar" recolhido, vazio sem botão repetido, ordem do código = ordem da tela, botão do extrato "Lançar 2 itens · R$ 108,50"'); await p.context().close(); }
  });

  /* 11. F4: defeitos do QA */
  passo(11, 'defeitos do QA: validação, travas, retirar, compra parcelada, extrato com data inválida', async () => {
  { const p = await ctx('cel');
    // (a) "Quanto custou?" sem seletor de tipo
    await open(p, 'separado'); await p.locator('.li', { hasText: 'Cinema com a turma' }).locator('[data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Quanto custou?'); assert.strictEqual(await p.locator('#sheet #e-in, #sheet [data-a="etype"]').count(), 0, 'sem "É entrada extra"');
    // (d) voltar do navegador fecha a folha e mantém a tela
    await p.goBack(); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await p.evaluate(() => location.hash), '#separado'); assert.strictEqual(await p.locator('#main h1').innerText(), 'Planos desta semana', 'a tela continua a mesma'); assert(await p.locator('.li', { hasText: 'Cinema com a turma' }).locator('[data-a="pdone"]').count(), 'nada foi lançado');
    await vis(p, '#nav [data-v="fixas"]').click(); await vis(p, '[data-a="newfixed"]').click(); await p.waitForSelector('#sheet .modal'); await p.goBack(); await p.waitForSelector('#sheet', { state: 'hidden' }); assert((await p.locator('#main h1').innerText()).startsWith('Contas'), 'voltar em Contas fica em Contas');
    await vis(p, '[data-a="newfixed"]').click(); await p.keyboard.press('Escape'); await p.waitForTimeout(150); await vis(p, '[data-a="newfixed"]').click(); await p.waitForSelector('#sheet .modal'); await p.goBack(); await p.waitForSelector('#sheet', { state: 'hidden' }); assert((await p.locator('#main h1').innerText()).startsWith('Contas'), 'fechar pelo app não deixa entrada sobrando no histórico');
    ok('F4a/d: "Quanto custou?" sem seletor de tipo; voltar do navegador fecha a folha e a tela continua a mesma');
    // (b) renda com valor vazio
    await open(p, 'mes'); await vis(p, '[data-a="income"]').click(); await p.fill('input[data-k="v"]', ''); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['Informe o valor.']); assert(await p.locator('#sheet .modal').isVisible());
    await p.keyboard.press('Escape'); assert(T(await p.locator('#main').innerText()).includes('R$ 6.200'), 'a renda continua lá'); ok('F4b: renda com valor vazio mostra "Informe o valor." e nada é apagado');
    // (c) todas as folhas: valor e inteiro recusados com a mensagem embaixo do campo, role="alert"
    const casos = [['semana', '[data-a="add"]', '#e-v', '1,234.56', 'Não entendi esse valor. Escreva como 1.234,56.'], ['semana', '[data-a="add"]', '#e-v', '-5', 'O valor não pode ser negativo.'], ['planos', '[data-a="newplan"]', '#p-v', '1e3', 'Não entendi esse valor. Escreva como 1.234,56.'], ['fixas', '[data-a="newfixed"]', '#f-d', '2.5', 'O dia vai de 1 a 31.'], ['fixas', '[data-a="newfixed"]', '#f-v', '99999999', 'O maior valor aceito é R$ 9.999.999,99.'],
      ['metas', '[data-a="newgoal"]', '#g-t', 'abc', 'Não entendi esse valor. Escreva como 1.234,56.'], ['metas', '[data-a="deposit"]', '#d-v', '-50', 'O valor não pode ser negativo.'], ['mes', '[data-a="income"]', 'input[data-k="day"]', '40', 'Informe um dia de 1 a 31, ou deixe vazio.'], ['mes', '[data-a="income"]', 'input[data-k="v"]', '12,345', 'Não entendi esse valor. Escreva como 1.234,56.']];
    for (const [v, sel, campo, valor, msg] of casos) { await open(p, v); await vis(p, sel).click(); await p.waitForSelector('#sheet .modal'); await p.locator(campo).first().evaluate((el, x) => { el.type = 'text'; el.value = x; }, valor); await p.click('#sheet button[type=submit]');
      const r = await p.evaluate((c) => { const el = document.querySelector(`#sheet ${c}`), e = document.getElementById(el.getAttribute('aria-describedby')); return e && { msg: e.textContent, role: e.getAttribute('role'), embaixo: e.getBoundingClientRect().top >= el.getBoundingClientRect().bottom - 1, inv: el.getAttribute('aria-invalid') }; }, campo);
      assert.deepStrictEqual(r, { msg, role: 'alert', embaixo: true, inv: 'true' }, `${sel} ${campo} = "${valor}"`); assert(await p.locator('#sheet .modal').isVisible(), 'a folha continua aberta'); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(80); } // a pausa deixa o histórico assentar antes de o roteiro trocar o endereço à mão
    await open(p, 'planos'); await mercado(p); await p.fill('#mk', 'dez'); await p.click('[data-f="market"] button'); assert.deepStrictEqual(await p.locator('#main [role="alert"]').allInnerTexts(), ['Não entendi esse valor. Escreva como 1.234,56.']); assert.strictEqual(await p.locator('#mk').getAttribute('aria-invalid'), 'true');
    ok(`F4c: ${casos.length + 1} campos de valor e de número inteiro recusam o que não entendem, com a mensagem embaixo do campo e role="alert"`);
    // (f) Retirar é ação própria, com valor positivo
    await open(p, 'metas'); const cartao = await meta(p, 'Reserva de emergência'); await cartao.locator('[data-a="withdraw"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Retirar de Reserva de emergência'); assert.strictEqual(await p.locator('#sheet .seg [aria-checked="true"]').innerText(), 'Retirar');
    assert(!(await p.locator('#sheet').innerText()).includes('negativo')); await p.fill('#d-v', '5000'); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(T((await p.locator('#sheet [role="alert"]').allInnerTexts()).join('')), 'Só há R$ 3.400,00 guardados nesta meta.');
    await p.fill('#d-v', '400'); await shot(p, 'r2-f4-retirar-cel'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await toastTxt(p), 'Retirada registrada.'); let ct = T(await cartao.innerText()); assert(/R\$\s*3\.000/.test(ct) && /Última retirada: R\$ 400 em/.test(ct), ct);
    await cartao.locator('[data-a="deposit"]').click(); await p.locator('#sheet .seg [data-t="out"]').click(); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Retirar de Reserva de emergência'); await p.locator('#sheet .seg [data-t="in"]').click(); await p.fill('#d-v', '100'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); ct = T(await cartao.innerText()); assert(/R\$\s*3\.100/.test(ct) && /Último depósito: R\$ 100 em/.test(ct), ct);
    assert.strictEqual(await (await meta(p, 'Viagem de julho')).locator('[data-a="withdraw"]').count(), 1);
    ok('F4f: "Retirar" é ação própria (nas opções da meta e no seletor da folha), com valor positivo e sem passar do guardado');
    // (g) compra parcelada: campos travados com explicação; confirmação certa nos dois sentidos
    await open(p, 'semana'); await lancar(p); await p.fill('#e-v', '100'); await nota(p, 'Geladeira fictícia'); await p.click('[data-a="eparc"]'); await p.fill('#e-q', '3'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vai(p, 'gastos'); await p.locator('[data-a="editentry"]', { hasText: 'Geladeira fictícia (1 de 3)' }).click(); await p.waitForSelector('#sheet .modal');
    let tr = await p.evaluate(() => ({ t: document.getElementById('sh-t').textContent, v: document.getElementById('e-v').readOnly, d: document.getElementById('e-d').readOnly, n: document.getElementById('e-n').readOnly, foco: document.activeElement.id, seg: document.querySelectorAll('#sheet [data-a="etype"], #sheet [data-a="eparc"]').length, exp: document.getElementById(document.getElementById('e-v').getAttribute('aria-describedby'))?.textContent.includes('ficam travados') }));
    assert.deepStrictEqual(tr, { t: 'Editar compra parcelada', v: true, d: true, n: false, foco: 'e-n', seg: 0, exp: true }); await shot(p, 'r2-f4-compra-travada-cel');
    await p.click('[data-a="askdel"]'); assert.strictEqual(T(await p.locator('#sheet .confirm p').innerText()), 'Apagar esta compra parcelada? Saem este lançamento e as parcelas que estão em Contas.'); await p.click('[data-a="canceldel"]'); await p.keyboard.press('Escape');
    await vis(p, '#nav [data-v="fixas"]').click(); await vis(p, '[data-a="fm"][data-n="1"]').click(); await (await conta(p, 'Geladeira fictícia')).locator('[data-a="editfixed"]').click(); await p.waitForSelector('#sheet .modal');
    tr = await p.evaluate(() => ({ t: document.getElementById('sh-t').textContent, v: document.getElementById('f-v').readOnly, q: document.getElementById('f-q').readOnly, f: document.getElementById('f-f').readOnly, n: document.getElementById('f-n').readOnly, d: document.getElementById('f-d').readOnly, tipo: document.querySelectorAll('#sheet [data-a="fkind"]').length, exp: document.getElementById('f-lock').textContent.includes('ficam travados') }));
    assert.deepStrictEqual(tr, { t: 'Editar compra parcelada', v: true, q: true, f: true, n: false, d: false, tipo: 0, exp: true });
    await p.click('[data-a="askdel"]'); assert.strictEqual(T(await p.locator('#sheet .confirm p').innerText()), 'Apagar esta compra parcelada? Saem as parcelas e o lançamento da 1ª parcela, que está na semana da compra.'); await p.click('[data-a="delfixed"]'); assert((await toastTxt(p)).startsWith('Compra parcelada apagada: lançamento e parcelas.'));
    await vai(p, 'gastos'); assert.strictEqual(await p.locator('[data-a="editentry"]', { hasText: 'Geladeira' }).count(), 0, 'o lançamento saiu junto');
    ok('F4g: compra parcelada com campos travados e explicação nos dois lados; a confirmação de apagar diz o que sai em cada sentido');
    // (h) extrato com data inválida
    await open(p, 'ajustes'); const d0 = await hojeBR(p); await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csvOf([`${d0};PADARIA EXEMPLO;-18,50`, '31/02/2026;LOJA EXEMPLO;-40,00', '15/21/2026;MERCADO EXEMPLO;-55,00']) }); await p.waitForSelector('#sheet .modal');
    const ruins = await p.evaluate(() => [...document.querySelectorAll('#sheet .imp.bad')].map((r) => ({ nome: r.querySelector('.nm').textContent, marcado: r.querySelector('.check').getAttribute('aria-checked'), travado: r.querySelector('.check').disabled, motivo: r.querySelector('small').textContent.length > 20 })));
    assert.deepStrictEqual(ruins.map((r) => r.nome).sort(), ['LOJA EXEMPLO', 'MERCADO EXEMPLO']); assert(ruins.every((r) => r.marcado === 'false' && r.travado && r.motivo)); assert((await p.locator('#sheet .m-body > p').innerText()).includes('2 com problema, que não entram')); assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 1 item · R$ 18,50'); await shot(p, 'r2-f4-extrato-data-invalida-cel');
    await p.click('[data-a="impgo"]'); assert.strictEqual(await toastTxt(p), '1 lançamento importado'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="export"]')]); const arq = path.join(shots, 'copia-ficticia-data.json'); await dl.saveAs(arq); assert(!Object.keys(JSON.parse(fs.readFileSync(arq, 'utf8')).docs).some((k) => /m-\d{4}-(1[3-9]|[2-9]\d)/.test(k)), 'nenhum mês impossível'); fs.unlinkSync(arq);
    ok('F4h: linhas do extrato com data inválida aparecem desmarcadas, travadas e com o motivo; não viram lançamento'); await p.context().close(); }
  { // (e) botões que esperam a rede ficam travados: o Aranda simulado demora 700 ms (?demo&lento)
    const p = await ctx('cel'); await open(p, 'fixas', 'demo&lento'); const n0 = (await p.evaluate(() => window.__realDemo.tarefas())).length;
    const bt = (await conta(p, 'Luz e internet')).locator('[data-a="duetask"]'); await bt.click(); const est = await bt.evaluate((el) => ({ d: el.disabled, b: el.getAttribute('aria-busy') })); assert.deepStrictEqual(est, { d: true, b: 'true' }, '"Lembrar no Aranda" travado enquanto espera');
    await p.evaluate(() => { const el = document.querySelector('[data-a="duetask"]'); el.disabled = false; el.click(); el.click(); }); await p.waitForTimeout(1700); assert.strictEqual((await p.evaluate(() => window.__realDemo.tarefas())).filter((t) => t.text === 'Pagar Luz e internet').length, 1, 'uma tarefa só');
    await vis(p, '#nav [data-v="planos"]').click(); await vis(p, '[data-a="newplan"]').click(); await p.fill('#p-n', 'Jantar fictício'); await p.fill('#p-v', '80'); const sub = p.locator('#sheet button[type=submit]'); await sub.click(); assert.deepStrictEqual(await sub.evaluate((el) => ({ d: el.disabled, b: el.getAttribute('aria-busy') })), { d: true, b: 'true' }, '"Salvar" do plano travado enquanto espera');
    await p.evaluate(() => { const f = document.querySelector('#sheet form'); f.requestSubmit(); f.requestSubmit(); document.querySelector('#sheet [data-a="pickg"]').click(); }); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(900);
    const ts = await p.evaluate(() => window.__realDemo.tarefas()); assert.strictEqual(ts.filter((t) => t.text === 'Jantar fictício').length, 1, 'salvar o plano três vezes cria uma tarefa só'); assert.strictEqual(ts.length, n0 + 2);
    assert.strictEqual(await linha(p, 'Jantar fictício').count(), 1);
    // "Feito": a folha fecha no primeiro toque; o segundo não lança de novo
    await vis(p, '#nav [data-v="semana"]').click(); const f0 = await free(p); await vai(p, 'separado'); await p.locator('.li', { hasText: 'Cortar o cabelo' }).locator('[data-a="pdone"]').click(); await p.waitForSelector('#sheet .modal'); await p.evaluate(() => { const f = document.querySelector('#sheet form'); f.requestSubmit(); try { f.requestSubmit(); } catch (e) { /* a folha já fechou */ } }); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vai(p, 'gastos'); assert.strictEqual(await p.locator('[data-a="editentry"]', { hasText: 'Cortar o cabelo' }).count(), 1, 'um lançamento só'); assert.strictEqual(await free(p), f0);
    ok('F4e: "Lembrar no Aranda" e "Salvar" do plano ficam travados (disabled e aria-busy) até o Aranda responder; toques repetidos criam uma tarefa só'); await p.context().close(); }
  { // (c) Entrada: mensagens embaixo dos campos (sem ?demo; a tela de entrada não usa a rede para isso)
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'pt-BR', serviceWorkers: 'block' }); const p = await c.newPage(); const e2 = []; p.on('pageerror', (e) => e2.push(e.message));
    await p.route(/supabase\.co/, (r) => r.abort()); await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#lg-e'); await p.click('#main button[type=submit]');
    assert.deepStrictEqual(await p.locator('#main [role="alert"]').allInnerTexts(), ['Informe o e-mail.', 'Informe a senha.']); assert.strictEqual(await p.evaluate(() => document.activeElement.id), 'lg-e'); await shot(p, 'r2-f4-entrada-validacao-cel');
    await p.fill('#lg-e', 'pessoa'); await p.fill('#lg-p', 'x'); await p.click('#main button[type=submit]'); assert.deepStrictEqual(await p.locator('#main [role="alert"]').allInnerTexts(), ['Confira o e-mail: falta o @ ou o final.']);
    await p.fill('#lg-e', 'pessoa@exemplo.test'); await p.click('#main button[type=submit]'); await p.waitForSelector('#lg-err'); assert.strictEqual(await p.locator('#lg-err').innerText(), 'Sem conexão agora. Verifique a internet.'); assert.strictEqual(await p.inputValue('#lg-e'), 'pessoa@exemplo.test', 'o e-mail digitado continua no campo');
    assert.deepStrictEqual(e2, []); ok('F4c (Entrada): campo vazio e e-mail incompleto avisam embaixo do campo, com role="alert"; sem rede, a mensagem aparece e o e-mail fica'); await c.close(); }
  });

  /* 12. F5: fechamento da semana e grupos lembrados */
  passo(12, 'fechamento da semana e grupos lembrados', async () => {
  { const p = await ctx('cel'); await open(p, 'semana'); const f0 = await free(p), aviso = p.locator('#wk-close'), veio = async () => { await abreConta(p); const x = p.locator('#ct-veio'); return (await x.count()) ? money(await x.innerText()) : 0; };
    await semanaDe(p, -1); const sobra = await free(p), S = Math.floor(sobra); assert(sobra > 0 && T(await p.locator('#resposta').innerText()).includes('na semana de 14 a 20 dez')); assert(T(await aviso.innerText()).includes('Quer levar para a semana atual?'), 'fora da semana de hoje, a frase não diz "esta semana"'); await semanaDe(p, 0);
    assert(T(await aviso.innerText()).replace(/\n+/g, '\n').startsWith(`A semana passada sobrou R$ ${S}\nQuer levar para esta semana?`), 'pedido de fechar a semana'); assert.strictEqual(await veio(), 0);
    // "Levar": um toque
    await aviso.locator('[data-a="levawk"]').click(); assert(T(await toastTxt(p)).startsWith(`Semana fechada. R$ ${S} levados para esta semana.`));
    assert.strictEqual(await free(p), r2(f0 + sobra), 'o livre desta semana ganhou a sobra, com os centavos'); assert.strictEqual(await veio(), sobra); assert.strictEqual(await aviso.count(), 0, 'o pedido some');
    await semanaDe(p, -1); assert(T(await aviso.innerText()).includes(`R$ ${S} levados para a semana seguinte`));
    await p.locator('[data-a="reopenwk"]').click(); assert.strictEqual(await toastTxt(p), 'Semana reaberta.'); await semanaDe(p, 0); assert.strictEqual(await free(p), f0, 'reabrir devolve o livre');
    // "Fazer outra coisa": a folha, com "Levar" já marcada; o mesmo resultado do botão direto
    await aviso.locator('[data-a="closewk"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(T(await p.locator('#sh-t').innerText()), `O que fazer com os R$ ${S}?`);
    assert.deepStrictEqual(await p.locator('#sheet .o .t').allInnerTexts(), ['Levar para esta semana', 'Guardar numa meta', 'Deixar no mês']); assert.deepStrictEqual(await p.locator('#sheet .o[aria-checked="true"]').evaluateAll((l) => l.map((x) => x.dataset.t)), ['next']);
    await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), r2(f0 + sobra)); await p.locator('#toast button').click(); assert.strictEqual(await free(p), f0, 'desfazer devolve o livre');
    // guardar numa meta
    await aviso.locator('[data-a="closewk"]').click(); await p.locator('.o[data-t="goal"]').click(); assert.strictEqual(T(await p.locator('.o[data-t="goal"] .d').innerText()), 'Vai para a meta Reserva de emergência.');
    await p.locator('[data-a="closegoal"]', { hasText: 'Viagem de julho' }).click(); assert.strictEqual(T(await p.locator('.o[data-t="goal"] .d').innerText()), 'Vai para a meta Viagem de julho.');
    await p.locator('[data-a="closegoal"]', { hasText: 'Reserva de emergência' }).click(); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert(T(await toastTxt(p)).includes(`R$ ${S} guardados em Reserva de emergência.`)); assert.strictEqual(await free(p), f0, 'guardar numa meta de valor mensal fixo não muda o livre desta semana');
    await vis(p, '#nav [data-v="metas"]').click(); assert(T(await p.locator('#main .card', { hasText: 'Reserva de emergência' }).innerText()).replace(/R\$\s*/g, 'R$ ').replace(/\s+/g, ' ').includes(`R$ ${Math.floor(3400 + sobra).toLocaleString('pt-BR')}`), 'a sobra entrou no guardado da meta');
    await semanaDe(p, -1); assert(T(await aviso.innerText()).includes('guardados em Reserva de emergência')); await p.locator('[data-a="reopenwk"]').click();
    await vis(p, '#nav [data-v="metas"]').click(); assert(T(await p.locator('#main .card', { hasText: 'Reserva de emergência' }).innerText()).replace(/R\$\s*/g, 'R$ ').replace(/\s+/g, ' ').includes('R$ 3.400 '), 'reabrir tira da meta');
    // deixar no mês, e desfazer pela mensagem
    await semanaDe(p, 0); await aviso.locator('[data-a="closewk"]').click(); await p.locator('.o[data-t="zero"]').click(); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert(T(await toastTxt(p)).startsWith('Semana fechada. O que sobrou fica no mês.')); assert.strictEqual(await free(p), f0); assert.strictEqual(await veio(), 0); assert.strictEqual(await aviso.count(), 0);
    await p.locator('#toast button').click(); assert.strictEqual(await aviso.count(), 1, 'desfazer reabre a semana');
    // passou: a semana passada passa do valor; a escolha é feita em "Como ajeitar" e o desconto vai para esta
    await semanaDe(p, -1); await lancar(p); await p.fill('#e-v', '100'); await nota(p, 'Conserto fictício'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); const est = await free(p), X = Math.ceil(-est); assert.strictEqual(est, r2(sobra - 100));
    await semanaDe(p, 0); assert.strictEqual(T(await aviso.innerText()).split(/\n+/).slice(0, 2).join(' | '), `A semana passada passou R$ ${X} | Você não escolheu de onde sai, então fica “Deixar assim”: esta semana não muda.`); assert.strictEqual(await free(p), f0, 'sem escolha, nada sai desta semana');
    await aviso.locator('[data-a="ajeita"]').click(); assert.strictEqual(await p.locator('.o[aria-checked="true"]').getAttribute('data-t'), 'next', 'a sugerida vem marcada'); { const t = T(await p.locator('.o[data-t="next"]').innerText()); assert(t.includes('Tirar desta semana') && /Esta semana fica com R\$ \d+, em vez de R\$ \d+\./.test(t), t); } await shot(p, 'r2-f5-fechamento-estouro-cel');
    await p.click('[data-a="ajok"]'); await p.waitForFunction(() => location.hash === '#semana'); assert(T(await aviso.innerText()).includes('Você escolheu tirar desta semana. O número de cima já conta com isso.')); assert.strictEqual(await free(p), r2(f0 + est), 'a escolha já desconta desta semana'); assert.strictEqual(await veio(), est);
    await aviso.locator('[data-a="fechawk"]').click(); assert(T(await toastTxt(p)).startsWith(`Semana fechada. R$ ${X} tirados desta semana.`)); assert.strictEqual(await free(p), r2(f0 + est), 'fechar não desconta de novo'); assert.strictEqual(await aviso.count(), 0);
    ok(`F5a: fechamento da semana: sobra de ${sobra} levada (livre ${f0} → ${r2(f0 + sobra)}), guardada numa meta, deixada no mês; reabrir e desfazer voltam tudo; o que passou sai desta semana uma vez só`); await p.context().close(); }
  for (const n of ['cel', 'pc']) { const p = await ctx(n); await open(p, 'ajustes'); const card = p.locator('#c-rules'); assert(T(await card.innerText()).includes('4 nomes que ele já sabe em que grupo pôr'));
    await card.locator('[data-a="rules"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'O que o Real aprendeu');
    assert.deepStrictEqual(await p.locator('#rl-g .nm').allInnerTexts(), ['farmacia exemplo', 'padaria exemplo', 'posto exemplo']); assert.deepStrictEqual(await p.locator('#rl-g small').allInnerTexts(), ['Saúde', 'Comer fora', 'Transporte']); assert.deepStrictEqual(await p.locator('#rl-f small').allInnerTexts(), ['Paga a conta Academia']);
    await p.locator('#rl-g .li', { hasText: 'padaria exemplo' }).locator('[data-a="delrule"]').click(); assert.deepStrictEqual(await p.locator('#rl-g .nm').allInnerTexts(), ['farmacia exemplo', 'posto exemplo']); assert(await p.locator('#sheet .modal').isVisible(), 'a folha continua aberta'); assert((await toastTxt(p)).startsWith('Grupo esquecido.'));
    assert.deepStrictEqual((await p.evaluate(() => window.__realDemo.regras())).map((r) => r.key), ['farmacia exemplo', 'posto exemplo']);
    await p.locator('#toast button').click(); assert.deepStrictEqual(await p.locator('#rl-g .nm').allInnerTexts(), ['farmacia exemplo', 'padaria exemplo', 'posto exemplo'], 'desfazer devolve');
    await p.locator('#rl-f [data-a="delrule"]').click(); assert.strictEqual(await p.locator('#rl-f').count(), 0); await p.locator('#toast button').click();
    await p.click('#sheet [data-a="askdel"]'); assert(T(await p.locator('#sheet .confirm').innerText()).includes('Esquecer tudo o que o Real aprendeu?')); await p.click('[data-a="clearrules"]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    assert(T(await card.innerText()).includes('nada ainda')); assert.deepStrictEqual(await p.evaluate(() => window.__realDemo.regras()), []);
    await p.locator('#toast button').click(); assert(T(await card.innerText()).includes('4 nomes que ele já sabe em que grupo pôr'), 'desfazer devolve todos');
    // texto da exportação
    assert(T(await p.locator('#aj-copia').innerText()).includes('não envie por mensagem')); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="export"]')]); await dl.cancel().catch(() => {}); assert((await toastTxt(p)).includes('não envie por mensagem'));
    ok(`F5b (${n}): grupos lembrados: lista, esquecer um (a folha continua), esquecer todos com confirmação, desfazer nos dois; aviso de exportação com "não envie por mensagem"`); await p.context().close(); }
  });

  /* 13. F6: cosméticos */
  passo(13, 'cosméticos: toque duplo, grupo repetido, datas, sinal, contraste', async () => {
  { const p = await ctx('cel');
    // segundo toque depois de salvar não cai no que está embaixo
    await open(p, 'gastos'); const n0 = await p.locator('[data-a="editentry"]').count(); await lancar(p); await p.fill('#e-v', '11'); const bx = await p.locator('#sheet button[type=submit]').boundingBox(); const alvo = await p.evaluate(() => { const n = document.getElementById('nav').getBoundingClientRect(); return n.top; });
    assert(bx.y + bx.height / 2 > alvo - 40, 'o "Salvar" fica sobre a barra de baixo (é o caso do defeito)'); await p.mouse.click(bx.x + bx.width * 0.37, bx.y + bx.height / 2, { clickCount: 2, delay: 40 }); await p.waitForTimeout(250);
    assert.deepStrictEqual(await p.evaluate(() => ({ h: location.hash, folha: document.getElementById('sheet').hidden, atual: document.querySelector('#nav [aria-current]').dataset.v })), { h: '#gastos', folha: true, atual: 'semana' }, 'toque duplo em Salvar: continua na mesma tela, sem folha nova'); assert.strictEqual(await p.locator('[data-a="editentry"]').count(), n0 + 1, 'um lançamento só');
    await p.waitForTimeout(450); await vis(p, '#nav [data-v="planos"]').click(); assert.strictEqual(await p.locator('#main h1').innerText(), 'Planos', 'depois de meio segundo a barra responde normalmente');
    // grupo com nome repetido
    await open(p, 'ajustes'); await p.locator('[data-a="editgroup"][data-id=""]').click(); await p.fill('#gr-n', '  mercado '); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['Já existe um grupo com esse nome.']); await p.fill('#gr-n', 'Pets'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await p.locator('[data-a="editgroup"]', { hasText: 'Pets' }).click(); await p.fill('#gr-n', 'LAZER'); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['Já existe um grupo com esse nome.']); await p.fill('#gr-n', 'Pets'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); // o próprio nome pode
    // data com mínimo e máximo; título com o ano
    await open(p, 'semana'); await lancar(p); const ano = new Date().getFullYear(); assert.deepStrictEqual(await p.evaluate(() => { const d = document.getElementById('e-d'); return [d.min, d.max]; }), [`${ano - 5}-01-01`, `${ano + 5}-12-31`]);
    await p.fill('#e-v', '10'); await p.evaluate(() => { document.getElementById('e-d').value = '1900-01-01'; }); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), [`Informe uma data entre ${ano - 5} e ${ano + 5}.`]); await p.keyboard.press('Escape');
    await p.clock.install({ time: new Date(ano, 11, 30, 12) }); await open(p, 'semanas'); const t1 = await p.locator('#c-semanas [aria-current] .s').innerText(); assert(new RegExp(` ${ano + 1}$`).test(t1), `semana que vira o ano mostra o ano: "${t1}"`); await p.locator('[data-a="verwk"]').nth(4).click(); await p.waitForSelector('#resposta'); assert(!/\d{4}$/.test(await p.locator('#main h1').textContent()), 'semana no ano atual não mostra o ano'); await shot(p, 'r2-f6-titulo-com-ano-cel');
    ok('F6: toque duplo em "Salvar" não aciona a barra de baixo; grupo com nome repetido é recusado; data com mínimo e máximo; título da semana com o ano quando vira o ano'); await p.context().close(); }
  { // sinal de negativo em um formato só, medido em todas as telas com valores negativos na tela
    const p = await ctx('pc'); await open(p, 'semana'); await lancar(p); await p.fill('#e-v', '4000'); await nota(p, 'Gasto fictício grande'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vis(p, '#side [data-v="metas"]').click(); await tocar(p, '[data-a="withdraw"]'); await p.fill('#d-v', '50'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    let neg = 0; for (const v of VIEWS) { await vai(p, v); const t = (await p.locator('#main').innerText()).replace(/\u00a0/g, ' '); const ruim = t.match(/-\s?R\$|R\$\s?[-−]|[-−]\d|[-−]R\$|−\s{2,}R\$/g); assert.strictEqual(ruim, null, `${v}: sinal fora do formato (${ruim})`); neg += (t.match(/− R\$/g) || []).length; if (v === 'semana') assert(/Passou R\$ [\d.]+\./.test(t), 'na Semana o que passou vem em palavras, sem sinal'); }
    assert(neg >= 2, `valores negativos conferidos: ${neg}`);
    ok(`F6: sinal de negativo em um formato só ("− R$"): ${neg} valores negativos nas 5 telas, nenhum em outro formato`); await p.context().close(); }
  { // contraste do destino ativo e theme-color
    const res = {};
    for (const th of ['light', 'dark']) { const p = await ctx('pc', th); await open(p, 'semana'); const c = await p.evaluate(() => { const a = document.querySelector('#side .dest[aria-current]'), cs = getComputedStyle(a); return { fg: cs.color, bg: cs.backgroundColor, meta: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content), fundo: getComputedStyle(document.body).backgroundColor }; });
      res[th] = Math.round(ratio(c.fg, c.bg) * 100) / 100; assert(res[th] >= 4.5, `${th}: contraste do destino ativo ${res[th]}`); assert(c.meta.length && c.meta.every((m) => ratio(m.startsWith('#') ? `rgb(${parseInt(m.slice(1, 3), 16)},${parseInt(m.slice(3, 5), 16)},${parseInt(m.slice(5, 7), 16)})` : m, c.fundo) < 1.01), `${th}: theme-color igual ao fundo (${c.meta})`); await p.context().close(); }
    const p = await ctx('cel', 'light'); await open(p, 'ajustes'); await p.locator('[data-a="theme"][data-t="dark"]').click(); assert.deepStrictEqual(await p.evaluate(() => [...new Set([...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content.toUpperCase()))]), ['#191C1A'], 'escolher o tema escuro muda o theme-color');
    await p.locator('[data-a="theme"][data-t="light"]').click(); assert.deepStrictEqual(await p.evaluate(() => [...new Set([...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content.toUpperCase()))]), ['#F6F4EF']); await p.locator('[data-a="theme"][data-t="auto"]').click(); await p.context().close();
    ok(`F6: contraste do destino ativo da barra lateral: ${res.light}:1 no claro e ${res.dark}:1 no escuro; theme-color acompanha o tema`); }
  });

  /* 14. sem rede depois de uma única visita (com a política de conteúdo ligada) */
  passo(14, 'sem rede depois de uma visita', async () => {
  { const c = await b.newContext({ viewport: { width: 390, height: 800 }, locale: 'pt-BR' }); const p = await c.newPage(); const e2 = []; p.on('pageerror', (e) => e2.push(e.message));
    await p.goto(`http://localhost:${PORT}/?demo`); await p.waitForSelector('#nav button'); await p.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });
    await c.setOffline(true); await p.reload(); await p.waitForSelector('#nav button', { timeout: 8000 }); assert((await p.locator('#main').innerText()).includes('Ver a conta da semana')); await vis(p, '#nav [data-v="fixas"]').click(); assert((await p.locator('#main').innerText()).includes('Contas do mês')); assert.deepStrictEqual(e2, []);
    ok('sem rede depois de uma visita: a Semana abre e dá para navegar'); await c.close(); }
  });

  /* 15. F1: segunda linha em trechos, caixa desativada, ordem de "Mês e ajustes", cabeçalho de Fixas e os ajustes menores */
  passo(15, 'segunda linha em trechos, Mês e ajustes, cabeçalho de Contas', async () => {
  { // nenhum trecho quebra no meio: cada <span> de trecho ocupa uma linha só, nas 5 telas, 3 tamanhos e 2 temas (e em 320 px)
    const partidos = (p, corte = true) => p.evaluate((corte) => [...document.querySelectorAll('.li-t small > span, .bits > span')].filter((s) => s.getClientRects().length > 1 || (corte && s.scrollWidth > s.clientWidth + 1)).map((s) => s.textContent), corte); // partido em duas linhas, ou cortado com reticências
    let n = 0;
    for (const size of Object.keys(SIZES)) for (const th of ['light', 'dark']) { const p = await ctx(size, th);
      for (const v of VIEWS) { await open(p, v); assert.deepStrictEqual(await partidos(p), [], `${size} ${th} ${v}: trecho partido`); n += await p.locator('.li-t small > span, .bits > span').count(); }
      if (size === 'cel' && th === 'light') { // o caso que quebrava: parcela com três trechos, em 390 e em 320 px (em 320 um trecho pode ser cortado com reticências, nunca partido)
        await open(p, 'fixas'); await vis(p, '[data-a="allfixed"]').click(); const linha = p.locator('#sheet .li', { hasText: 'Notebook' }).locator('small > span'); assert.strictEqual(await linha.count(), 3); assert.deepStrictEqual(await linha.evaluateAll((xs) => xs.map((x) => [x.classList.contains('sep'), getComputedStyle(x, '::before').content, x.textContent.includes('·')])), [[false, 'none', false], [true, '"·"', false], [true, '"·"', false]], 'o "·" é desenhado pelo CSS antes do segundo e do terceiro trechos, fora do texto');
        const cs = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#sheet .li-t small')); return [s.display, s.flexWrap, s.alignItems, s.rowGap, s.columnGap]; }); assert.deepStrictEqual(cs, ['flex', 'wrap', 'center', '2px', '14px']); await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(150); assert.deepStrictEqual(await partidos(p, false), [], '320 px, folha de todas as contas'); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' });
        await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(150); for (const v of VIEWS) { await vai(p, v); assert.deepStrictEqual(await partidos(p, false), [], `320 px ${v}: trecho partido`); assert((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `320 px ${v}: rolagem lateral`); }
      }
      await p.context().close(); }
    ok(`R3 F1.1: ${n} trechos de segunda linha conferidos (5 telas, 3 tamanhos, 2 temas, e em 320 px): nenhum quebra no meio; o "·" é do CSS (classe sep)`); }
  { // caixa de marcar desativada: tracejada, 45% e cursor de "não pode"
    const p = await ctx('cel'); await open(p, 'ajustes'); const d0 = await hojeBR(p);
    await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csvOf([`${d0};PADARIA EXEMPLO;-18,50`, '31/02/2026;LOJA EXEMPLO;-40,00']) }); await p.waitForSelector('#sheet .modal');
    assert.deepStrictEqual(await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#sheet .check:disabled')); return [s.opacity, s.cursor, s.borderTopStyle]; }), ['0.45', 'not-allowed', 'dashed']);
    for (const th of ['light', 'dark']) { await p.emulateMedia({ colorScheme: th }); await p.waitForTimeout(120); await shot(p, `r3-f1-caixa-desativada-cel-${th}`); }
    ok('R3 F1.2: caixa de marcar desativada com 45% de opacidade, contorno tracejado e cursor "não permitido"'); await p.context().close(); }
  { // F3: Mês e Ajustes, uma coluna, na ordem do protótipo; ida e volta entre Semana, Mês, Ajustes, Bancos e Do banco pelo botão de cima
    for (const size of Object.keys(SIZES)) { const p = await ctx(size); await open(p, 'mes');
      assert.deepStrictEqual(await p.locator('#main h1, #main h2').allInnerTexts(), ['Dezembro', 'Como o mês está indo', 'O que entra']); assert.strictEqual(await p.locator('#main .ln .nm').last().evaluate((e) => e.firstChild.textContent), 'Ajustes');
      await open(p, 'ajustes'); assert.deepStrictEqual(await p.locator('#main .ln .nm').evaluateAll((l) => l.map((e) => e.firstChild.textContent)), ['Ligar o banco', 'Grupos de gasto', 'A semana começa na', 'Avisos do Real', 'Trazer gastos de um arquivo do banco', 'O que o Real aprendeu', 'Cópia de segurança', 'Como o Real funciona']); assert.deepStrictEqual(await p.locator('#main h2').allInnerTexts(), ['Aparência', 'Conta']);
      const cima = () => p.locator('.top .back').innerText(), toca = async (sel, h) => { await vis(p, sel).click(); await p.waitForFunction((x) => location.hash === `#${x}`, h); await p.waitForTimeout(80); };
      await open(p, 'semana', 'demo&banco=ligado'); const n0 = await p.evaluate(() => history.length); await toca('[data-a="go"][data-v="mes"]', 'mes'); await toca('#main [data-v="ajustes"]', 'ajustes'); assert.strictEqual(await cima(), 'Mês');
      await toca('#main [data-v="banco"]', 'banco'); assert.strictEqual(await cima(), 'Ajustes'); await toca('[data-a="ofajustes"]', 'bancos'); assert.strictEqual(await cima(), 'Do banco');
      if (size === 'pc') assert.strictEqual(await p.locator('#side [aria-current]').getAttribute('data-v'), 'mes', 'aberto por Ajustes, "Mês e ajustes" segue marcado');
      await toca('[data-a="offila"]', 'banco'); await toca('[data-a="volta"]', 'ajustes'); await toca('[data-a="volta"]', 'mes'); assert.strictEqual(await cima(), 'Semana'); await toca('[data-a="volta"]', 'semana'); assert.strictEqual(await p.evaluate(() => history.length), n0 + 4, 'voltar pelo botão não cria entrada no histórico');
      if (await p.locator('[data-a="mais"]').count()) await p.click('[data-a="mais"]'); await toca('#main [data-v="banco"]', 'banco'); assert.strictEqual(await cima(), 'Semana', 'aberto pela Semana, volta para ela'); await p.context().close(); }
    { const p = await ctx('cel'); await open(p, 'planos'); assert.strictEqual(await p.locator('.top [data-v="mes"]').count(), 0); await p.context().close(); }
    // o ritmo do mês em cada estado: sobra, passou, sem gasto, zero, contas acima do que entra, mais entrada que saída
    { const p = await ctx('cel'); await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await open(p, 'mes'); const D = (renda, entries, fixa = 0) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: renda, day: 0 }], ws: 1, rules: {}, closes: {} }, fixed: { items: fixa ? [{ id: 'f', kind: 'conta', name: 'Aluguel', v: fixa, day: 5, first: '', paid: {} }] : [] }, goals: { items: [] }, plan: { items: [] }, of: null, 'm-2026-12': { entries } }), E = (v, t = 'out') => ({ id: `e${v}${t}`, d: '2026-12-21', v, g: t === 'in' ? '' : 'comida', n: '', t });
      const casos = [
        // 3.100 no mês, 100 por dia: até o dia 22, 2.200
        [D(3100, [E(1000)]), ['ficam R$ 3.100 para as semanas', 'Até hoje você gastou R$ 1.000. São R$ 1.200 a menos do que o previsto para o dia 22. Ainda restam R$ 2.100.', 'Dá uns R$ 700 por semana.']],
        [D(3100, [E(2200)]), ['É o previsto para o dia 22. Ainda restam R$ 900.']],
        [D(3100, [E(3150.4)]), ['Até hoje você gastou R$ 3.151. Passou R$ 51 do que ficou para as semanas.']],
        [D(3100, [E(3100)]), ['O dinheiro das semanas acabou, sem passar.']],
        [D(3100, [E(3099)]), ['Ainda resta R$ 1.']],
        [D(3100, []), ['Até hoje você não gastou nada.']],
        [D(3100, [E(50, 'in')]), ['Até hoje entraram R$ 50 a mais do que saíram.', 'Ainda restam R$ 3.150.']],
        [D(3100, [E(300), E(50, 'in')]), ['Até hoje você gastou R$ 250.', 'Já desconta R$ 50 de entrada extra.']],
        [D(3100, [], 3100), ['não sobra nada para as semanas', 'Fica para as semanas R$ 0', 'Até hoje você não gastou nada. O que entra']],
        [D(3100, [E(10)], 3300.5), ['As contas passam do que entra em R$ 201 neste mês.', 'Falta R$ 201', 'Até hoje você gastou R$ 10.']],
      ];
      for (const [d, txts] of casos) { await p.evaluate((x) => window.__realDemo.cru(x), d); const t = T(await p.locator('#main').innerText()).replace(/\s+/g, ' '); assert(!/undefined|NaN/.test(t)); for (const x of txts) assert(t.includes(x), `Mês: falta "${x}" em "${t.slice(0, 700)}"`); } assert(!T(await p.locator('#main').innerText()).includes('por semana'), 'sem dinheiro no mês, não há média por semana'); await p.context().close(); }
    { // nenhum termo técnico em Mês, Ajustes, Bancos e na folha do banco, em nenhum estado da ligação
      const p = await ctx('cel'), TEC = /supabase|segredo|OPEN-FINANCE|PLUGGY_|\bAPI\b|servidor|função|sincroniz|real_docs|identificador/i; for (const q of ['demo', 'demo=vazio', 'demo&banco=ligado', 'demo&banco=falta', 'demo&banco=erro', 'demo&banco=vencido', 'demo&banco=chave', 'demo&banco=espera']) for (const v of ['mes', 'ajustes', 'bancos', 'banco']) { await open(p, v, q); if (v === 'bancos' && (await p.locator('[data-a="ofsabe"]').count())) await p.click('[data-a="ofsabe"]'); const t = await p.locator('body').innerText(); assert(!TEC.test(t), `${q} ${v}: "${t.match(TEC)}"`); }
      await p.context().close(); }
    ok('F3: Mês e Ajustes numa coluna, na ordem do protótipo; o botão de cima volta para quem abriu; 10 estados do ritmo do mês com conta à mão; nenhum termo técnico em 8 estados do banco'); }
  { // Contas nos 12 meses: neste mês, "Contas do mês"; nos outros, o mês (e o ano, se for outro) no título e "Este mês" para voltar. Setas de 44 px, nada cortado
    for (const size of Object.keys(SIZES)) { const p = await ctx(size); await open(p, 'fixas'); assert.strictEqual(await p.locator('#main h1').innerText(), 'Contas do mês'); assert.strictEqual(await p.locator('.top .when').innerText(), 'Dezembro de 2026');
      for (let i = 1; i <= 12; i++) { await p.click('[data-a="fm"][data-n="1"]'); const m = await p.evaluate(() => { const t = document.querySelector('#main h1'); return { cortado: t.scrollWidth > t.clientWidth, nome: t.textContent, over: document.documentElement.scrollWidth - innerWidth }; }); assert(!m.cortado && m.over <= 0 && /^Contas de [a-zç]+ de 2027$/.test(m.nome), JSON.stringify(m)); }
      await p.click('.back[data-a="fm"]'); assert.strictEqual(await p.locator('#main h1').innerText(), 'Contas do mês'); assert.strictEqual(await p.evaluate(() => !!document.activeElement?.closest('#main, body')), true); await p.context().close(); }
    ok('C4: Contas mostra o mês no título nos 12 meses seguintes, sem cortar; "Este mês" volta'); }
  { // menores: sem barra com total zero; Metas com cartões da mesma altura e botões alinhados embaixo; controles marcados na tela Mês
    let p = await ctx('cel'); await open(p, 'fixas', 'demo=vazio'); assert.strictEqual(await p.locator('#main .bar').count(), 0, 'sem contas: sem barra de progresso');
    await open(p, 'fixas'); assert.strictEqual(await p.locator('#main .headline .bar').count(), 1, 'com contas: a barra aparece');
    await open(p, 'mes'); assert.deepStrictEqual(await p.evaluate(() => { const b = document.querySelector('#side [data-v="mes"]'); return [b.getAttribute('aria-current'), document.querySelectorAll('#nav [aria-current]').length]; }), ['page', 0]);
    await open(p, 'semana'); assert.strictEqual(await p.evaluate(() => document.querySelector('.top [data-v="mes"]').getAttribute('aria-current')), null); await p.context().close();
    for (const size of Object.keys(SIZES)) { p = await ctx(size); await open(p, 'metas'); const g = await p.evaluate(() => [...document.querySelectorAll('#main .goal')].map((c) => { const r = c.getBoundingClientRect(); return { x: Math.round(r.left), w: Math.round(r.width) }; })); assert(g.length >= 2 && g.every((c) => c.x === g[0].x && c.w === g[0].w), `${size}: metas numa coluna só`); await p.context().close(); }
    ok('R3 F1 (menores): sem barra de progresso com total zero; metas numa coluna só; "Mês e ajustes" marcado na barra lateral, e nada na de baixo, na tela Mês'); }
  });

  /* 16. F2: valor típico da ida ao mercado */
  passo(16, 'valor típico da ida ao mercado', async () => {
  { const p = await ctx('pc'); await open(p, 'semana');
    const reservado = async () => { await vai(p, 'semana'); await abreConta(p); return -money(await p.locator('#ct-planos').innerText()); };
    await vai(p, 'separado'); assert.strictEqual(await p.locator('#c-res .li', { hasText: 'Ida ao mercado' }).count(), 1, 'a semana da primeira ida');
    const r0 = await reservado(), l0 = await free(p); await vis(p, '#side [data-v="planos"]').click();
    const idas = () => p.evaluate(() => [...document.querySelectorAll('#main .rows li')].filter((l) => l.querySelector('.n')?.textContent === 'Ida ao mercado').map((l) => l.querySelector('.num').textContent.replace(/\u00a0/g, ' ')));
    assert.deepStrictEqual(await idas(), ['R$ 260', 'R$ 260']); await mercado(p); assert.strictEqual(await p.inputValue('#mk'), '260,00');
    // campo vazio: recusado embaixo do campo, sem "Valor salvo."
    await p.fill('#mk', ''); await p.click('form[data-f="market"] button[type=submit]'); assert.deepStrictEqual(await p.locator('form[data-f="market"] [role=alert]').allInnerTexts(), ['Informe o valor.']); assert.strictEqual(await p.getAttribute('#mk', 'aria-invalid'), 'true'); assert(await p.locator('#toast').isHidden(), 'sem mensagem de "Valor salvo."'); assert.deepStrictEqual(await idas(), ['R$ 260', 'R$ 260']);
    await p.fill('#mk', 'abc'); await p.click('form[data-f="market"] button[type=submit]'); assert.strictEqual(await p.locator('form[data-f="market"] [role=alert]').count(), 1); assert(await p.locator('#toast').isHidden());
    // a segunda ida é ajustada à mão: ela não acompanha mais
    await linha(p, 'Ida ao mercado').nth(1).locator('[data-a="editplan"]').click(); await p.fill('#p-v', '111'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await p.fill('#mk', '300'); await p.click('form[data-f="market"] button[type=submit]'); assert.strictEqual(T(await toastTxt(p)), 'Valor salvo. 1 ida ao mercado passou para R$ 300.');
    assert.deepStrictEqual(await idas(), ['R$ 300', 'R$ 111'], 'a ida não ajustada acompanha; a ajustada à mão fica'); assert.strictEqual(await p.inputValue('#mk'), '300,00');
    assert.strictEqual(await reservado(), r0 + 40, 'o separado da Semana subiu R$ 40'); assert.strictEqual(await free(p), r2(l0 - 40), 'e o que sobra caiu R$ 40'); await vai(p, 'separado'); assert(T(await p.locator('#c-res .li', { hasText: 'Ida ao mercado' }).innerText()).includes('R$ 300,00'));
    ok(`R3 F2: valor típico de 260 para 300: a ida não ajustada passa a R$ 300,00 e o Reservado da Semana vai de ${r0} para ${r0 + 40}; a ajustada à mão fica; campo vazio é recusado embaixo do campo, sem "Valor salvo."`); await p.context().close(); }
  });

  /* 17. F3: a tela segue o endereço */
  passo(17, 'a tela segue o endereço', async () => {
  { const p = await ctx('cel'); const st = () => p.evaluate(() => ({ h: location.hash, atual: document.querySelector('#nav [aria-current]')?.dataset.v || 'mes', folha: !document.getElementById('sheet').hidden, eb: document.querySelector('#main .eyebrow')?.textContent || document.querySelector('#main h1').textContent }));
    await open(p, 'semana'); await p.waitForTimeout(200);
    // endereço digitado: trocar #semana por #fixas troca a tela
    await p.evaluate(() => { location.hash = '#fixas'; }); await p.waitForTimeout(150); let s = await st(); assert(s.h === '#fixas' && s.atual === 'fixas' && s.eb.startsWith('Contas'), `endereço digitado: ${JSON.stringify(s)}`);
    await p.goto(`http://localhost:${PORT}/?demo#metas`); await p.waitForTimeout(150); s = await st(); assert(s.atual === 'metas' && s.eb === 'Metas', 'endereço trocado na barra do navegador');
    await p.evaluate(() => { location.hash = '#naoexiste'; }); await p.waitForTimeout(150); s = await st(); assert(s.h === '#semana' && s.atual === 'semana', `endereço que não é tela: vale a Semana (${JSON.stringify(s)})`);
    // Semana > Contas > Metas > voltar = Contas > voltar = Semana > avançar = Fixas
    await open(p, 'semana'); await vis(p, '#nav [data-v="fixas"]').click(); await vis(p, '#nav [data-v="metas"]').click(); s = await st(); assert(s.h === '#metas' && s.atual === 'metas');
    await p.goBack(); await p.waitForTimeout(150); s = await st(); assert(s.h === '#fixas' && s.atual === 'fixas' && s.eb.startsWith('Contas'), `voltar de Metas: ${JSON.stringify(s)}`);
    await p.goBack(); await p.waitForTimeout(150); s = await st(); assert(s.h === '#semana' && s.atual === 'semana', `voltar de Fixas: ${JSON.stringify(s)}`); assert(await p.locator('#main #resposta').count(), 'a Semana está na tela (o app não saiu)');
    await p.goForward(); await p.waitForTimeout(150); s = await st(); assert(s.h === '#fixas' && s.atual === 'fixas', 'avançar volta para Fixas');
    // telas de dentro: "Semana" e o voltar do navegador fazem o mesmo, e a conta aberta continua aberta
    await vis(p, '#nav [data-v="semana"]').click(); await vai(p, 'gastos'); s = await st(); assert(s.h === '#gastos' && s.atual === 'semana'); await p.goBack(); await p.waitForTimeout(150); s = await st(); assert(s.h === '#semana' && await p.locator('#conta').count(), 'voltar do navegador: Semana com a conta aberta');
    await vai(p, 'gastos'); await p.click('[data-a="volta"]'); await p.waitForTimeout(200); s = await st(); assert.strictEqual(s.h, '#semana'); await p.goBack(); await p.waitForTimeout(150); s = await st(); assert.strictEqual(s.h, '#fixas', 'o botão "Semana" não deixa entrada sobrando no histórico');
    // o que já funcionava: voltar com a folha aberta fecha a folha e fica na mesma tela; o voltar seguinte muda de tela
    await vis(p, '[data-a="newfixed"]').click(); await p.waitForSelector('#sheet .modal'); await p.goBack(); await p.waitForSelector('#sheet', { state: 'hidden' }); s = await st(); assert(s.atual === 'fixas' && !s.folha, 'voltar com folha aberta fecha a folha');
    await p.goBack(); await p.waitForTimeout(150); s = await st(); assert(s.atual === 'semana', 'o voltar seguinte vai para a tela anterior');
    // fechar a folha pelo app e trocar de tela logo em seguida: nenhuma entrada sobrando nem faltando
    await vis(p, '#nav [data-v="planos"]').click(); await vis(p, '[data-a="newplan"]').click(); await p.waitForSelector('#sheet .modal'); await p.keyboard.press('Escape'); await vis(p, '#nav [data-v="metas"]').click(); await p.waitForTimeout(200); s = await st(); assert(s.h === '#metas' && s.atual === 'metas');
    await p.goBack(); await p.waitForTimeout(150); s = await st(); assert(s.h === '#planos' && s.atual === 'planos', `fechar a folha e trocar de tela: voltar cai em Planos (${JSON.stringify(s)})`);
    // recarregar com a folha aberta: sem entrada morta (um voltar só já muda de tela)
    await vis(p, '#nav [data-v="fixas"]').click(); await vis(p, '[data-a="newfixed"]').click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.evaluate(() => history.state?.sheet), 1);
    await p.reload(); await p.waitForSelector('#main h1'); await p.waitForTimeout(400); s = await st(); assert(s.atual === 'fixas' && !s.folha && s.h === '#fixas', `depois de recarregar: ${JSON.stringify(s)}`); assert.strictEqual(await p.evaluate(() => history.state?.sheet ?? null), null, 'a entrada da folha ficou para trás');
    await p.goBack(); await p.waitForTimeout(200); s = await st(); assert(s.atual === 'planos' && s.h === '#planos', `um voltar depois de recarregar já muda de tela: ${JSON.stringify(s)}`);
    await p.goForward(); await p.waitForTimeout(200); await p.goForward().catch(() => {}); await p.waitForTimeout(300); s = await st(); assert(s.atual === 'fixas' && !s.folha, `avançar até a entrada da folha fechada não deixa a pessoa parada numa entrada vazia: ${JSON.stringify(s)}`);
    // PC: a barra lateral também cria entrada
    const q = await ctx('pc'); await open(q, 'semana'); await vis(q, '#side [data-v="planos"]').click(); await vis(q, '#side [data-v="mes"]').click(); await q.goBack(); await q.waitForTimeout(150); assert.strictEqual(await q.evaluate(() => `${location.hash} ${document.querySelector('#side [aria-current]').dataset.v}`), '#planos planos'); await q.context().close();
    ok('R3 F3: endereço digitado troca a tela; Semana > Contas > Metas > voltar = Contas > voltar = Semana; voltar com folha aberta só fecha a folha; recarregar com folha aberta não deixa entrada morta'); await p.context().close(); }
  });

  /* 18. F4: atalhos para o Aranda e o Manga (na demonstração aparecem, mas não saem do Real) */
  passo(18, 'atalhos para o Aranda e o Manga', async () => {
  { for (const size of Object.keys(SIZES)) for (const th of ['light', 'dark']) { const p = await ctx(size, th); await open(p, 'ajustes');
      assert.deepStrictEqual(await p.locator('#c-apps > *').allInnerTexts(), ['Abrir o Aranda', 'Abrir o Manga'], `${size}: atalhos no cartão Conta`);
      assert.strictEqual(await p.locator('#c-apps a[href], #side .apps a[href]').count(), 0, 'na demonstração não há link para fora');
      if (size === 'pc') assert.deepStrictEqual(await p.locator('#side .apps > *:visible').allInnerTexts(), ['Abrir o Aranda', 'Abrir o Manga'], 'PC: atalhos na barra lateral'); else assert.strictEqual(await p.locator('#side .apps > *:visible').count(), 0);
      const m = await measure(p); assert.deepStrictEqual(m.small, [], `${size}: alvo pequeno com os atalhos`); assert(m.over <= 0);
      const url = p.url(); await p.locator('#c-apps [data-app="manga"]').click(); assert((await toastTxt(p)).includes('não sai do Real'), 'toque no atalho, na demonstração'); assert.strictEqual(p.url(), url, 'a página não saiu do Real');
      if (size === 'pc') { await p.waitForTimeout(100); await p.locator('#side .apps [data-app="aranda"]').click(); assert((await toastTxt(p)).includes('Aranda')); assert.strictEqual(p.url(), url); }
      await p.evaluate(() => { document.getElementById('toast').hidden = true; }); await p.locator('#c-conta').scrollIntoViewIfNeeded(); await p.waitForTimeout(120); await shot(p, `r3-f4-atalhos-${size}-${th}`);
      await p.context().close(); }
    ok('R3 F4: atalhos "Abrir o Aranda" e "Abrir o Manga" no cartão Conta (3 tamanhos, 2 temas) e na barra lateral do PC; na demonstração avisam e não saem do Real'); }
  });

  /* 19. F5: textos e casos de borda */
  passo(19, 'textos e casos de borda (parcelas, metas, cópias, extrato, oito dígitos)', async () => {
  { const p = await ctx('cel'); await open(p, 'semana');
    // parcelar em 2 vezes
    await lancar(p); await p.fill('#e-v', '100'); await p.click('[data-a="eparc"]'); await p.fill('#e-q', '2'); let h = T(await p.locator('#e-ph').innerText()); assert.strictEqual(h, '2 parcelas de R$ 50,00. A primeira entra nesta semana; a outra vai para Contas.'); await shot(p, 'r3-f5-parcelar-em-2-cel');
    await p.fill('#e-q', '3'); h = T(await p.locator('#e-ph').innerText()); assert(/as outras de R\$ 33,33\..*as outras vão para Contas\.$/.test(h), `3 vezes: "${h}"`);
    await p.fill('#e-q', '2'); await nota(p, 'Compra fictícia'); await p.click('#sheet button[type=submit]'); assert.strictEqual(await toastTxt(p), '1ª de 2 parcelas lançada. A outra está em Contas.');
    // meta sem previsão que dê para mostrar: a frase inteira, pelos estados de goalEta
    await open(p, 'metas'); await p.evaluate(() => window.__realDemo.cru({ goals: { items: [{ id: 'gl', name: 'Meta longe', target: 9000000, saved: 0, pm: 0.01, due: '' }, { id: 'gc', name: 'Meta de centavo', target: 100, saved: 99.99, pm: 0, due: `${new Date().getFullYear() + 20}-01-01` }, { id: 'gs', name: 'Meta sem ritmo', target: 100, saved: 0, pm: 0, due: '' }, { id: 'gt', name: 'Meta no teto', target: 9999999.99, saved: 9999990, pm: 1, due: '' }] } }));
    const lead = async (nome) => T(await IT(p.locator('.card', { hasText: nome }).locator('p.small')));
    assert.strictEqual(await lead('Meta longe'), 'de R$ 9.000.000 · R$ 1 por mês · nesse ritmo, mais de 50 anos');
    // Rodada 4 (P2): a parcela com prazo arredonda para cima no centavo. Falta R$ 0,01 e o prazo é daqui a 20 anos: um centavo neste mês e a meta fecha, antes do prazo.
    assert(/^de R\$ 100 · R\$ 1 por mês · previsto para [a-zç]+( de \d{4})? · o prazo é janeiro de \d{4}$/.test(await lead('Meta de centavo')), await lead('Meta de centavo'));
    assert.strictEqual(await lead('Meta sem ritmo'), 'de R$ 100 · sem valor por mês'); assert(/^de R\$ 10\.000\.000 · R\$ 1 por mês · previsto para [a-zç]+( de \d{4})?$/.test(await lead('Meta no teto')), await lead('Meta no teto'));
    assert(!(await p.locator('#main').innerText()).match(/undefined|NaN|·\s*$/m), 'nenhuma frase pela metade'); await shot(p, 'r3-f5-meta-sem-previsao-cel');
    // depósito acima do teto: recusa embaixo do campo, a folha continua aberta e nada é guardado
    await p.locator('.card', { hasText: 'Meta no teto' }).locator('[data-a="deposit"]').click(); await p.fill('#d-v', '100'); await p.click('#sheet button[type=submit]');
    assert.deepStrictEqual((await p.locator('#sheet [data-errbox] [role=alert]').allInnerTexts()).map(T), ['Com esse valor o guardado passaria de R$ 9.999.999,99, o maior valor aceito. Cabem mais R$ 9,99.']); assert.strictEqual(await p.getAttribute('#d-v', 'aria-invalid'), 'true'); assert(await p.locator('#sheet .modal').isVisible()); await shot(p, 'r3-f5-deposito-acima-do-teto-cel');
    await p.fill('#d-v', '9,99'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert(T(await p.locator('.card', { hasText: 'Meta no teto' }).innerText()).replace(/R\$\s*/g, 'R$ ').replace(/\s+/g, ' ').includes('R$ 9.999.999 '), 'o que cabe entra');
    // grupo "Outros": não dá para apagar, e a folha diz por quê
    await open(p, 'ajustes'); await p.locator('[data-a="editgroup"]', { hasText: 'Outros' }).click(); assert.strictEqual(await p.locator('#sheet [data-a="askdel"]').count(), 0); assert((await p.locator('#gr-keep').innerText()).startsWith('O grupo Outros não pode ser apagado: é nele que aparecem os lançamentos de grupos apagados.')); await shot(p, 'r3-f5-grupo-outros-cel'); await p.keyboard.press('Escape');
    await p.locator('[data-a="editgroup"]', { hasText: 'Lazer' }).click(); assert.strictEqual(await p.locator('#sheet [data-a="askdel"]').count(), 1); assert.strictEqual(await p.locator('#gr-keep').count(), 0); await p.keyboard.press('Escape');
    // um grupo só: também não dá, com a explicação
    await p.evaluate(() => window.__realDemo.cru({ cfg: { income: [{ id: 'i', name: 'Salário', v: 6200, day: 5 }], ws: 1, groups: [{ id: 'lazer', name: 'Lazer', c: '--g6' }], rules: {}, market: 0 } })); await p.locator('[data-a="editgroup"]', { hasText: 'Lazer' }).click();
    assert.strictEqual(await p.locator('#sheet [data-a="askdel"]').count(), 0); assert.strictEqual(await p.locator('#gr-keep').innerText(), 'Este é o único grupo e o Real precisa de pelo menos um. Para apagar este, crie outro antes.'); await shot(p, 'r3-f5-grupo-unico-cel'); await p.keyboard.press('Escape');
    ok('R3 F5 (a): parcelar em 2 diz "2 parcelas de R$ 50,00" e "a outra vai para Contas"; meta sem previsão mostra a frase inteira; depósito acima do teto é recusado embaixo do campo; "Outros" e o único grupo não têm "Apagar" e explicam por quê'); await p.context().close(); }
  { const p = await ctx('cel'); await open(p, 'ajustes');
    // "Nada foi alterado" uma vez só
    const recusa = async (conteudo) => { await p.setInputFiles('#bkp', { name: 'copia-ficticia.json', mimeType: 'application/json', buffer: Buffer.from(typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo)) }); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Não foi possível restaurar'); const t = await p.locator('#sheet .modal').innerText(); assert.strictEqual((t.match(/Nada foi alterado/g) || []).length, 1, `"Nada foi alterado" uma vez: ${t}`); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); return t; };
    await recusa({ app: 'real', formato: 999, docs: {} }); await recusa({ app: 'real', formato: 1, docs: {} }); await recusa({ app: 'outro' }); await recusa('isto não é uma cópia');
    // cópia sem cfg: a confirmação diz o que de fato é trocado; com cfg, "troca tudo"
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a="export"]')]); const arq = path.join(shots, 'copia-ficticia-r3.json'); await dl.saveAs(arq); const copia = JSON.parse(fs.readFileSync(arq, 'utf8')); fs.unlinkSync(arq); await p.evaluate(() => { document.getElementById('toast').hidden = true; });
    const abre = async (c) => { await p.setInputFiles('#bkp', { name: 'copia-ficticia.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(c)) }); await p.waitForSelector('#sheet .modal'); };
    await abre(copia); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Restaurar esta cópia?'); assert((await p.locator('#rs-warn').innerText()).startsWith('Restaurar troca tudo o que está no Real hoje')); assert.strictEqual(await p.locator('#rs-cfg').count(), 0); await p.click('#sheet .btn[data-a="close"]');
    const sem = JSON.parse(JSON.stringify(copia)); delete sem.docs.cfg; await abre(sem); assert.strictEqual(await p.locator('#rs-cfg').innerText(), 'Esta cópia não traz a renda, os grupos nem os ajustes.');
    assert.strictEqual(await p.locator('#rs-warn').innerText(), 'Restaurar troca os lançamentos, as contas, as metas e os planos que estão no Real hoje, neste aparelho e na conta, pelo conteúdo da cópia. A renda, os grupos e os ajustes ficam como estão hoje. Para guardar o estado atual, exporte os dados antes.'); await shot(p, 'r3-f5-restaurar-sem-cfg-cel');
    // e é isso mesmo que acontece: um grupo criado agora sobrevive à restauração da cópia sem cfg
    await p.click('#sheet .btn[data-a="close"]'); await p.locator('[data-a="editgroup"][data-id=""]').click(); await p.fill('#gr-n', 'Grupo fictício'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await abre(sem); await p.click('[data-a="restorego"]'); assert.strictEqual(await toastTxt(p), 'Cópia restaurada.'); assert.strictEqual(await p.locator('[data-a="editgroup"]', { hasText: 'Grupo fictício' }).count(), 1, 'os grupos de hoje ficaram');
    // dois grupos com o mesmo nome na cópia: recusada inteira
    const dup = JSON.parse(JSON.stringify(copia)); dup.docs.cfg.groups.push({ id: 'repetido', name: ' mercado ', c: '--g2' }); const t = await recusa(dup); assert(t.includes('A cópia tem dois grupos de gasto com o mesmo nome.'), t);
    ok('R3 F5 (b): "Nada foi alterado" aparece uma vez só nas recusas; cópia sem configuração diz que renda, grupos e ajustes ficam (e ficam); cópia com dois grupos de mesmo nome é recusada'); await p.context().close(); }
  { // extrato: linha descartada aparece na contagem (aspas sem fechar, valor zero, vazio e em texto)
    const p = await ctx('cel'); await open(p, 'ajustes'); const d0 = await hojeBR(p);
    await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: csvOf([`${d0};PADARIA EXEMPLO;-18,50`, `${d0};"LOJA DE ASPAS;-10,00`, `${d0};ESTORNO EXEMPLO;0,00`, `${d0};TARIFA EXEMPLO;`, `${d0};AJUSTE EXEMPLO;dez reais`, 'Total;;-28,50', `${d0};SALDO DO DIA;500,00`]) }); await p.waitForSelector('#sheet .modal');
    const topo = await p.locator('#sheet .m-body > p').innerText(); assert(topo.startsWith('5 linhas lidas') && topo.includes('4 com problema, que não entram'), topo);
    const motivos = await p.evaluate(() => [...document.querySelectorAll('#sheet .imp.bad small')].map((s) => s.textContent.replace('não entra', '').replace('. Lance à mão, se for o caso.', '')));
    assert.deepStrictEqual(motivos.sort(), ['Aspas sem fechar na linha', 'Linha sem valor', 'Valor que não deu para ler', 'Valor zero']); assert.strictEqual(T(await p.locator('[data-a="impgo"]').innerText()), 'Lançar 1 item · R$ 18,50');
    assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('#sheet .imp.bad small')).display), 'block', 'a frase do motivo quebra como texto normal'); await shot(p, 'r3-f5-extrato-contagem-cel');
    ok('R3 F5 (c): extrato com 4 linhas descartadas (aspas sem fechar, valor zero, vazio e em texto): as 4 aparecem na contagem e na lista, com o motivo; total e saldo seguem fora'); await p.context().close(); }
  { // valores de oito dígitos em 390 px: a conta da semana e o cartão
    for (const th of ['light', 'dark']) { const p = await ctx('cel', th); await open(p, 'semana'); const f0 = await free(p);
      for (const v of ['9999999,99', '9999999,99', '12345,40']) { await lancar(p); await p.fill('#e-v', v); await nota(p, 'Valor fictício enorme'); await p.click('#sheet button[type=submit]'); await p.waitForTimeout(120); if (await p.locator('#sheet [data-a="fixno"]').count()) await p.click('[data-a="fixno"]'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(520); }
      await p.evaluate(() => { document.getElementById('toast').hidden = true; }); assert.strictEqual(await free(p), r2(f0 - 9999999.99 * 2 - 12345.4), 'a conta de oito dígitos fecha no centavo');
      const r = await p.evaluate(() => { const box = (e) => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect(); }; const linhas = [...document.querySelectorAll('#conta dl > div, #conta .dias li')].map((d) => ({ a: box(d.children[0]), b: box(d.children[1]), c: d.closest('.card').getBoundingClientRect(), t: d.children[1].textContent }));
        const card = document.getElementById('resposta').getBoundingClientRect(); return { vals: linhas.map((l) => l.t), ruins: linhas.filter((l) => l.a.right > l.b.left - 4 || l.b.right > l.c.right - 16 || l.b.height > 30).map((l) => l.t), cartao: [...document.querySelectorAll('#resposta p, #resposta .btn')].every((e) => box(e).right <= card.right - 20), over: document.documentElement.scrollWidth - innerWidth }; });
      assert(r.vals.some((t) => t.replace(/\D/g, '').length >= 10), `conta com oito dígitos: ${r.vals}`); assert.deepStrictEqual(r.ruins, [], 'nome e valor não encostam nem quebram'); assert(r.cartao, 'o cartão segura o texto'); assert(r.over <= 0); assert(r.vals.some((t) => /12\.\d{3},\d\d|20\.012\./.test(t)), 'separador de milhar');
      await shot(p, `r3-f5-oito-digitos-cel-${th}`); await p.context().close(); }
    ok('R3 F5 (d): valores de oito dígitos em 390 px: a conta da semana fecha no centavo, nome e valor sem encostar, com separador de milhar, e o cartão segura o texto'); }
  });

  /* 20. Rodada 4, P1: endereço com nome interno do JavaScript (#__proto__, #constructor...) não é tela: cai na Semana */
  passo(20, 'endereço com nome interno do JavaScript', async () => {
  { const p = await ctx('cel'); const antes = errs.length;
    const estado = () => p.evaluate(() => ({ hash: location.hash, cur: document.querySelector('#nav [aria-current="page"]')?.dataset.v, livre: !!document.querySelector('#resposta .big'), h1: document.querySelector('#main h1')?.textContent || '' }));
    for (const h of ['__proto__', 'constructor', 'valueOf', 'toString']) {
      await p.goto(`http://localhost:${PORT}/?demo#${h}`); await p.reload(); await p.waitForSelector('#nav button'); await p.waitForTimeout(300);
      let e = await estado(); assert.deepStrictEqual([e.hash, e.cur, e.livre], ['#semana', 'semana', true], `carga em #${h}: ${JSON.stringify(e)}`);
      await open(p, 'fixas'); await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(300);
      e = await estado(); assert.deepStrictEqual([e.hash, e.cur, e.livre], ['#semana', 'semana', true], `troca para #${h} com o app aberto: ${JSON.stringify(e)}`);
      await vis(p, '#nav [data-v="metas"]').click(); assert.strictEqual((await estado()).cur, 'metas', `depois de #${h} o app segue navegando`);
    }
    assert.deepStrictEqual(errs.slice(antes), [], 'sem erro no console com endereço de nome interno');
    ok('R4 P1: #__proto__, #constructor, #valueOf e #toString, na carga e trocando o endereço com o app aberto, caem na Semana, o endereço é acertado para #semana e não há erro no console');
    await p.context().close(); }
  });

  /* 21. Rodada 4, front-end (D1 a D5): separador por CSS, parcela em 2 linhas de apoio, origem do valor típico, nome sem espaço e folha x endereço */
  passo(21, 'separador por CSS, parcela em 2 linhas, origem do valor típico, nome sem espaço, folha x endereço', async () => {
  { // D1 e D2: nenhuma linha começa com "·" (Contas, Planos, Semana e as outras; 3 tamanhos, 2 temas, e 320 px); Notebook com "até" e no máximo 2 linhas de apoio
    const linhas = (p) => p.evaluate(() => { const out = { seps: 0, inicio: 0, ruins: [] };
      for (const c of document.querySelectorAll('.li-t small:not(.txt), .bits')) { if (!c.getClientRects().length) continue;
        const cl = c.getBoundingClientRect().left, pad = parseFloat(getComputedStyle(c).paddingLeft);
        if (/^\s*·/.test(c.textContent) || [...c.children].some((x) => /^\s*·/.test(x.textContent))) out.ruins.push(`"·" no texto: ${c.textContent}`);
        if (c.querySelector('.sep') && !getComputedStyle(c).clipPath.startsWith('inset(')) out.ruins.push(`sem corte: ${c.textContent}`);
        let prev = null;
        for (const x of c.children) { const r = x.getBoundingClientRect();
          if (x.classList.contains('sep')) { out.seps++;
            if (getComputedStyle(x, '::before').content !== '"·"') out.ruins.push(`sem "·" do CSS: ${x.textContent}`);
            const first = !prev || r.top > prev.bottom - 4; // começa uma linha
            if (first) { out.inicio++; if (r.left > cl + 0.5) out.ruins.push(`"·" visível no começo da linha: ${x.textContent}`); if (Math.abs(r.left + pad - (cl + pad)) > 0.5) out.ruins.push(`texto fora da margem: ${x.textContent}`); }
            else if (r.left < cl + pad - 0.5) out.ruins.push(`"·" cortado no meio da linha: ${x.textContent}`); }
          else if (r.left < cl + pad - 0.5) out.ruins.push(`trecho na faixa cortada: ${x.textContent}`);
          prev = r; } }
      return out; });
    let seps = 0, inicio = 0;
    for (const size of Object.keys(SIZES)) for (const th of ['light', 'dark']) { const p = await ctx(size, th);
      for (const v of [...VIEWS, 'gastos', 'separado']) { await open(p, v); const l = await linhas(p); assert.deepStrictEqual(l.ruins, [], `${size} ${th} ${v}`); seps += l.seps; inicio += l.inicio; }
      await open(p, 'fixas'); await vis(p, '[data-a="allfixed"]').click(); { const l = await linhas(p); assert.deepStrictEqual(l.ruins, [], `${size} ${th} todas as contas`); seps += l.seps; inicio += l.inicio; } const nb = await p.evaluate(() => { const li = [...document.querySelectorAll('#sheet .li')].find((l) => l.querySelector('.nm')?.textContent === 'Notebook'), sp = [...li.querySelectorAll('small > span')]; return { t: sp.map((x) => x.textContent.replace(/\u00a0/g, ' ')), linhas: new Set(sp.map((x) => Math.round(x.getBoundingClientRect().top))).size }; });
      assert.deepStrictEqual(nb.t.slice(0, 2), ['4 de 10', 'até jun/27']); assert(/^faltam R\$ /.test(nb.t[2])); assert(nb.linhas <= 2, `${size}: Notebook com ${nb.linhas} linhas de apoio`); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' });
      if (size === 'cel' && th === 'light') { await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(150); for (const v of VIEWS) { await vai(p, v); const l = await linhas(p); assert.deepStrictEqual(l.ruins, [], `320 px ${v}`); inicio += l.inicio; } }
      await p.context().close(); }
    assert(inicio > 0, 'o roteiro precisa passar por pelo menos um trecho que começa linha');
    ok(`R4 D1/D2: ${seps} separadores "·" desenhados pelo CSS (classe sep), ${inicio} deles em começo de linha e escondidos; nenhuma linha começa com "·" (5 telas, 3 tamanhos, 2 temas, e 320 px); Notebook com "até jun/27" e no máximo 2 linhas de apoio nos 3 tamanhos`); }
  { // D3: roteiro da Bia. "Feito" numa ida por R$ 180 e depois valor típico de R$ 300: a ida prevista mostra R$ 300 e a tela diz de onde vem o valor
    const p = await ctx('cel'); await open(p, 'separado');
    await p.locator('#c-res .li', { hasText: 'Ida ao mercado' }).locator('[data-a="pdone"]').click(); await p.fill('#e-v', '180'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
    await vis(p, '#nav [data-v="planos"]').click(); await mercado(p); const ida = async () => T(await linha(p, 'Ida ao mercado').locator('.num').innerText()), src = async () => T(await p.locator('#mk-src').innerText());
    assert.strictEqual(await ida(), 'R$ 260'); assert.strictEqual(await src(), 'Cada ida prevista vale R$ 260: é o valor que você definiu. Pelo seu histórico seria R$ 180.');
    await p.fill('#mk', '300'); await p.click('form[data-f="market"] button[type=submit]'); assert.strictEqual(T(await toastTxt(p)), 'Valor salvo. 1 ida ao mercado passou para R$ 300.');
    assert.strictEqual(await ida(), 'R$ 300'); assert.strictEqual(await src(), 'Cada ida prevista vale R$ 300: é o valor que você definiu. Pelo seu histórico seria R$ 180.');
    await p.fill('#mk', '300'); await p.click('form[data-f="market"] button[type=submit]'); assert.strictEqual(T(await toastTxt(p)), 'Valor salvo. Cada ida ao mercado prevista vale R$ 300.', 'salvar o mesmo valor diz o valor que ficou');
    await p.fill('#mk', '0'); await p.click('form[data-f="market"] button[type=submit]'); assert.deepStrictEqual(await p.locator('form[data-f="market"] [role=alert]').allInnerTexts(), ['Informe o valor.']); assert.strictEqual(await ida(), 'R$ 300');
    await p.screenshot({ path: path.join(shots, 'r4-d3-mercado-definido-cel.png'), fullPage: true });
    // apagar o valor definido: a estimativa volta a vir do histórico, e a tela e a mensagem dizem isso
    await p.locator('[data-a="mkclear"]').press('Enter'); await p.waitForTimeout(150); // pelo teclado: a captura de página inteira logo acima deixa a rolagem fora do lugar e ela volta no meio do clique do roteiro (o clique cai 29 px ao lado); sem a captura o clique funciona
    assert.strictEqual(await p.evaluate(() => document.activeElement?.id), 'mk', 'o foco vai para o campo'); assert.strictEqual(T(await toastTxt(p)), 'Valor apagado. A estimativa volta a vir do seu histórico: R$ 180.');
    assert.strictEqual(await ida(), 'R$ 180'); assert.strictEqual(await src(), 'Cada ida prevista vale R$ 180, pelo seu histórico de idas lançadas. Um valor definido aqui passa a valer no lugar dele.'); assert.strictEqual(await p.inputValue('#mk'), ''); assert.strictEqual(await p.locator('[data-a="mkclear"]').count(), 0);
    await p.screenshot({ path: path.join(shots, 'r4-d3-mercado-historico-cel.png'), fullPage: true });
    await open(p, 'planos', 'demo=vazio'); await mercado(p); assert.strictEqual(await src(), 'Sem estimativa ainda: defina um valor aqui, ou lance uma ida ao mercado para o Real usar o seu histórico.');
    ok('R4 D3: ida feita por R$ 180 e valor típico de R$ 300: a ida prevista mostra R$ 300, a tela diz "é o valor que você definiu" (e quanto seria pelo histórico) e a mensagem diz o valor que ficou; apagar volta para R$ 180 "pelo seu histórico"; zero é recusado'); await p.context().close(); }
  { // D4: nome de 60 letras sem espaço não gera rolagem lateral nem sai do cartão (meta, fixa, planejado, lançamento e grupo), nos 3 tamanhos
    const N60 = 'Reservadeemergenciaparaimprevistosdacasaedocarroenadamaisque'; assert.strictEqual(N60.length, 60); const G24 = 'Supermercadoefeiradomes1'; assert.strictEqual(G24.length, 24);
    const fora = (p) => p.evaluate(() => { const w = document.documentElement.clientWidth, root = document.getElementById('sheet').hidden ? document.getElementById('main') : document.querySelector('#sheet .modal'), lim = root.getBoundingClientRect(); const out = [];
      for (const el of root.querySelectorAll('*')) { if (!el.getClientRects().length || el.closest('svg') || el.closest('.sep') && el.matches('.sep')) continue; const r = el.getBoundingClientRect(); if (r.right > Math.min(w, lim.right) + 0.5 && !el.closest('.li-t small, .bits')) out.push(`${el.tagName}.${el.className} ${Math.round(r.right)}`); }
      for (const h of root.querySelectorAll('.card h2, .card .nm, .chip')) { const c = h.closest('.card, .modal').getBoundingClientRect(), r = h.getBoundingClientRect(); if (r.right > c.right + 0.5 || r.left < c.left - 0.5) out.push(`fora do cartão: ${h.textContent.slice(0, 12)}`); }
      return { out, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, body: document.body.scrollWidth - document.body.clientWidth }; });
    for (const size of Object.keys(SIZES)) { const p = await ctx(size, size === 'tab' ? 'dark' : 'light'); const nav = (v) => vai(p, v); const salvar = async () => { await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); };
      await open(p, 'metas'); await vis(p, '[data-a="newgoal"]').click(); await p.fill('#g-n', N60); await p.fill('#g-t', '1000'); await p.fill('#g-p', '100'); await salvar();
      assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} metas`); const h = await p.locator('.card', { hasText: N60 }).locator('h2').evaluate((x) => x.getBoundingClientRect().height); assert(h > 30, `${size}: o nome quebrou em mais de uma linha (${h})`);
      await p.screenshot({ path: path.join(shots, `r4-d4-nome-sem-espaco-${size}-metas.png`), fullPage: true });
      await nav('fixas'); await vis(p, '[data-a="newfixed"]').click(); await p.fill('#f-n', N60); await p.fill('#f-v', '50'); await p.fill('#f-d', '5'); await salvar(); await conta(p, N60); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} fixas`);
      await nav('planos'); await vis(p, '[data-a="newplan"]').click(); await p.fill('#p-n', N60); await p.fill('#p-v', '20'); await salvar(); await nav('planos'); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} planos`);
      await nav('ajustes'); await p.locator('[data-a="editgroup"][data-id=""]').click(); await p.fill('#gr-n', G24); await salvar(); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} mês`);
      await nav('semana'); await lancar(p); await p.fill('#e-v', '12'); await nota(p, N60); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} folha Lançar com o grupo de 24 letras`); await p.locator('#sheet .chip', { hasText: G24 }).click(); await salvar();
      assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} semana`); await vai(p, 'gastos'); assert(await p.locator('#c-ent', { hasText: N60 }).count()); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} gastos`); await vai(p, 'separado'); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} planos da semana`); await vai(p, 'semana'); await p.screenshot({ path: path.join(shots, `r4-d4-nome-sem-espaco-${size}-semana.png`), fullPage: true });
      // o mesmo nome dentro de uma folha: título de "Guardar em…" e a opção de meta no fechamento da semana
      await semanaDe(p, -1); await vis(p, '[data-a="closewk"]').click(); await p.locator('#sheet .o[data-t="goal"]').click(); assert(await p.locator('#sheet .chip', { hasText: N60 }).count(), 'a meta de nome longo é uma opção'); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} fechamento`);
      if (size === 'cel') await p.screenshot({ path: path.join(shots, 'r4-d4-nome-sem-espaco-cel-fechamento.png') });
      await p.keyboard.press('Escape'); await nav('metas'); await p.locator('.card', { hasText: N60 }).locator('[data-a="deposit"]').click(); assert.deepStrictEqual(await fora(p), { out: [], over: 0, body: 0 }, `${size} folha Guardar`);
      await p.context().close(); }
    ok('R4 D4: nome de 60 letras sem espaço em meta, conta, plano e lançamento, e grupo de 24: quebra dentro do cartão, sem rolagem lateral, em 390, 820 e 1280 px (telas, folha Lançar, Guardar e fechamento)'); }
  { // D5: trocar o endereço com folha aberta. Com algo digitado, a folha fica e o endereço volta; vazia, fecha e não deixa "voltar" morto
    const p = await ctx('cel'); await open(p, 'semana'); await vis(p, '#nav [data-v="fixas"]').click();
    const est = () => p.evaluate(() => ({ hash: location.hash, cur: document.querySelector('#nav [aria-current="page"]')?.dataset.v, folha: !document.getElementById('sheet').hidden, v: document.getElementById('e-v')?.value ?? null }));
    const ir = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(350); }, voltar = async () => { await p.goBack(); await p.waitForTimeout(350); };
    await lancar(p); await p.waitForSelector('#sheet .modal'); await p.locator('#e-v').pressSequentially('9,99'); await ir('#metas');
    assert.deepStrictEqual(await est(), { hash: '#fixas', cur: 'fixas', folha: true, v: '9,99' }, 'com 9,99 digitado, a folha fica, o valor fica e o endereço volta'); assert.strictEqual(T(await toastTxt(p)), 'Salve ou feche esta folha antes de trocar de tela.');
    await ir('#mes'); assert.deepStrictEqual(await est(), { hash: '#fixas', cur: 'fixas', folha: true, v: '9,99' }, 'de novo: continua igual');
    await voltar(); assert.deepStrictEqual(await est(), { hash: '#fixas', cur: 'fixas', folha: false, v: null }, 'um "voltar" fecha a folha e a tela é a mesma');
    await voltar(); assert.deepStrictEqual(await est(), { hash: '#semana', cur: 'semana', folha: false, v: null }, 'o "voltar" seguinte vai para a tela anterior');
    // folha vazia: fecha, vai para a tela pedida e UM "voltar" volta à tela anterior
    await vis(p, '#nav [data-v="fixas"]').click(); await lancar(p); await p.waitForSelector('#sheet .modal'); await ir('#metas');
    assert.deepStrictEqual(await est(), { hash: '#metas', cur: 'metas', folha: false, v: null }, 'folha vazia: fecha e a tela pedida aparece');
    await voltar(); assert.deepStrictEqual(await est(), { hash: '#fixas', cur: 'fixas', folha: false, v: null }, 'um único "voltar" volta à tela anterior (sem entrada morta)');
    await voltar(); assert.deepStrictEqual(await est(), { hash: '#semana', cur: 'semana', folha: false, v: null });
    // o app segue normal depois disso: abrir e fechar folha, trocar de tela
    await lancar(p); await p.waitForSelector('#sheet .modal'); await p.keyboard.press('Escape'); await p.waitForTimeout(250); await vis(p, '#nav [data-v="planos"]').click(); assert.deepStrictEqual(await est(), { hash: '#planos', cur: 'planos', folha: false, v: null });
    ok('R4 D5: com Lançar aberto e 9,99 digitado, trocar para #metas mantém a folha e o valor e devolve o endereço; com a folha vazia, ela fecha, a tela muda e um único "voltar" volta à tela anterior'); await p.context().close(); }
  });

  /* 22. R5-06: duas miudezas de tela e a barra de baixo com o "Lançar" no meio.
     (a) a mensagem de sucesso de antes ("Valor salvo.", "Gasto registrado.") sai da tela quando o campo seguinte dá erro;
     (b) o aviso da tela de entrada diz que outra conta entrando descarta o que estava à espera;
     (c) em 360 px (e em 320) os cinco itens da barra de baixo cabem sem cortar nem quebrar rótulo.
     As capturas (3 tamanhos, 2 temas) vão para shots/R5-06/ (as da rodada 5, em entregas/, ficam como foram entregues), e a captura FALHA se houver mensagem
     temporária por cima do conteúdo. No fim o passo monta as folhas de contato, uma por estado. */
  passo(22, 'miudezas: sucesso some no erro seguinte, aviso da entrada fala da outra conta, barra de baixo em 360 px', async () => {
    const DEST = path.join(shots, 'R5-06', 'capturas'); fs.mkdirSync(DEST, { recursive: true });
    const TEMA = { light: 'claro', dark: 'escuro' }, caps = [];
    const toastOn = (p) => p.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.innerText.trim() : ''; });
    const limpa = async (p, nome) => { const t = await toastOn(p); assert.strictEqual(t, '', `${nome}: há mensagem temporária por cima do conteúdo ("${t}")`); await p.screenshot({ path: path.join(DEST, `${nome}.png`) }); caps.push(nome); };
    // o erro do campo: visível, dentro da janela e fora de qualquer faixa fixa (barra de baixo, rodapé da folha)
    const erroAVista = (p, sel, onde) => p.evaluate(([s, o]) => {
      const e = document.querySelector(s); if (!e) return `${o}: sem mensagem de erro`;
      const r = e.getBoundingClientRect(); if (r.height < 1 || r.top < 0 || r.bottom > innerHeight) return `${o}: o erro está fora da janela (${Math.round(r.top)} a ${Math.round(r.bottom)} de ${innerHeight})`;
      const el = document.elementFromPoint(r.left + Math.min(r.width, 40) / 2, r.top + r.height / 2); return el === e || e.contains(el) ? '' : `${o}: o erro está coberto por ${el?.tagName}.${el?.className}`;
    }, [sel, onde]);
    for (const n of Object.keys(SIZES)) for (const th of ['light', 'dark']) {
      const p = await ctx(n, th), id = `${n}-${TEMA[th]}`;
      // (a) na própria tela: salvar o valor típico do mercado e, em seguida, mandar um valor que não vale
      await open(p, 'planos'); await mercado(p); await p.fill('#mk', '200'); await p.click('[data-f="market"] button[type=submit]');
      assert((await toastOn(p)).startsWith('Valor salvo.'), `${id}: salvar mostra "Valor salvo."`);
      await p.fill('#mk', 'abc'); await p.click('[data-f="market"] button[type=submit]'); await p.waitForTimeout(120);
      assert.strictEqual(await toastOn(p), '', `${id}: com o erro no campo, o "Valor salvo." de antes saiu da tela`);
      assert.strictEqual(await p.locator('[data-f="market"] .ferr').innerText(), 'Não entendi esse valor. Escreva como 1.234,56.'); assert.strictEqual(await p.getAttribute('#mk', 'aria-invalid'), 'true');
      assert.strictEqual(await erroAVista(p, '[data-f="market"] .ferr', `${id} planos`), ''); await limpa(p, `a-planos-erro-${id}`);
      await p.fill('#mk', '180'); await p.click('[data-f="market"] button[type=submit]'); assert((await toastOn(p)).startsWith('Valor salvo.'), `${id}: corrigido o campo, o sucesso aparece de novo`); assert.strictEqual(await p.locator('[data-f="market"] .ferr').count(), 0);
      // (a) na folha: lançar um gasto e, com o "Gasto registrado." ainda na tela, tentar salvar outro sem valor
      await open(p, 'semana'); await lancar(p); await p.fill('#e-v', '12'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
      assert.strictEqual(await toastOn(p), 'Gasto registrado.'); await lancar(p); await p.waitForSelector('#sheet .modal');
      assert.strictEqual(await toastOn(p), 'Gasto registrado.', `${id}: ao abrir o segundo lançamento a mensagem do primeiro ainda está na tela (é o caso da ordem)`);
      await p.click('#sheet button[type=submit]'); await p.waitForTimeout(120);
      assert.strictEqual(await toastOn(p), '', `${id}: com o erro no valor, o "Gasto registrado." de antes saiu da tela`); assert.strictEqual(await p.locator('#sheet .ferr').first().innerText(), 'Digite um valor para salvar.');
      assert.strictEqual(await erroAVista(p, '#sheet .ferr', `${id} folha`), ''); await limpa(p, `a-lancar-erro-${id}`);
      if (id === 'cel-claro') { // mensagem com "Desfazer" não sai: levar o botão junto tiraria da pessoa o desfazer
        await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); await vai(p, 'gastos'); await p.locator('[data-a="editentry"]').first().click(); await p.click('[data-a="askdel"]'); await p.click('[data-a="delentry"]'); await p.waitForSelector('#sheet', { state: 'hidden' });
        assert.strictEqual(await p.locator('#toast button').innerText(), 'Desfazer'); await lancar(p); await p.waitForSelector('#sheet .modal'); await p.click('#sheet button[type=submit]'); await p.waitForTimeout(120);
        assert.strictEqual(await p.locator('#sheet .ferr').count() > 0 && await p.locator('#toast button').innerText(), 'Desfazer', 'a mensagem com "Desfazer" continua na tela quando um campo dá erro');
        ok('R5-06 (a): a mensagem com "Desfazer" fica na tela mesmo com erro no campo (o desfazer não se perde)'); }
      await p.context().close();
      // (b) tela de entrada com alteração à espera (cópia fictícia plantada no aparelho; nada sai para a internet)
      const c = await b.newContext({ viewport: { width: SIZES[n][0], height: SIZES[n][1] }, deviceScaleFactor: 2, colorScheme: th, locale: 'pt-BR', serviceWorkers: 'block' }); const q = await c.newPage();
      q.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); q.on('pageerror', (e) => errs.push(e.message));
      await c.route('**/*', (r) => (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.request().url()) ? r.continue() : r.abort()));
      await q.goto(`http://localhost:${PORT}/`); await q.waitForSelector('#lg-e');
      await q.evaluate(() => { const t = new Date(), ym = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; localStorage.setItem('real:v1', JSON.stringify({ uid: 'conta-ficticia', wait: 1, at: Date.now(), pend: [`m-${ym}`], months: { [ym]: { entries: [{ id: 'e-ficticio', d: `${ym}-01`, v: 91, n: 'Gasto fictício', t: 'out', g: 'outros' }] } } })); });
      await q.reload(); await q.waitForSelector('#lg-wait'); await q.waitForTimeout(300);
      assert.strictEqual((await q.locator('#lg-wait').innerText()).replace(/R\$\s*/g, 'R$ ').replace(/\s+/g, ' ').trim(), 'Há alterações deste aparelho esperando a conta voltar. Elas são enviadas quando a mesma conta entrar. Se outra conta entrar neste aparelho, elas são descartadas. Descartar', `${id}: texto do aviso da entrada`);
      const m = await q.evaluate(() => { const w = document.getElementById('lg-wait'), r = w.getBoundingClientRect(), bt = w.querySelector('button'), br = bt.getBoundingClientRect(), a = getComputedStyle(bt, '::after'), s = getComputedStyle(w);
        const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); const px = (cor) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = cor; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; };
        return { over: document.documentElement.scrollWidth - innerWidth, dentro: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, toque: br.height - parseFloat(a.top) - parseFloat(a.bottom), cor: px(s.color), fundo: px(s.backgroundColor), fonte: parseFloat(s.fontSize), corpo: document.body.innerText }; });
      assert(m.over <= 0, `${id}: rolagem lateral na entrada`); assert(m.dentro, `${id}: o aviso cabe inteiro na janela`); assert(m.toque >= 44, `${id}: área de toque do Descartar (${m.toque})`); assert(m.fonte >= 12);
      const ct = ratio(m.cor, m.fundo); assert(ct >= 4.5, `${id}: contraste do aviso ${ct.toFixed(2)}:1`); assert(!/91|fictíci|conta-ficticia/.test(m.corpo), `${id}: o aviso não mostra valor, nome nem id`);
      await limpa(q, `b-entrada-aviso-${id}`);
      ok(`R5-06 (${id}): "Valor salvo." e "Gasto registrado." saem da tela quando o campo seguinte dá erro, e o erro fica à vista; o aviso da entrada diz que outra conta descarta o que espera (contraste ${ct.toFixed(2)}:1, toque ${Math.round(m.toque)} px, sem rolagem lateral); 3 capturas sem mensagem por cima`);
      await c.close();
    }
    // (c) barra de baixo em 360 px (a ordem) e em 320 px (o menor aparelho): cinco itens, rótulo inteiro e numa linha só
    for (const w of [360, 320]) for (const th of ['light', 'dark']) {
      const c = await b.newContext({ viewport: { width: w, height: 740 }, deviceScaleFactor: 2, colorScheme: th, locale: 'pt-BR' }); const p = await c.newPage(); await p.clock.install({ time: HOJE });
      p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
      const linhas = [];
      for (const v of VIEWS) { await open(p, v);
        const r = await p.evaluate(() => [...document.querySelectorAll('#nav button')].map((bt) => { const tn = [...bt.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()), rg = document.createRange(); rg.selectNodeContents(tn); const t = rg.getBoundingClientRect(), k = bt.getBoundingClientRect(), s = getComputedStyle(bt);
          return { rot: tn.textContent.trim(), texto: Math.round(t.width * 10) / 10, cabe: Math.round((k.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)) * 10) / 10, linhas: rg.getClientRects().length, dentro: t.left >= k.left - 0.5 && t.right <= k.right + 0.5 && k.left >= 0 && k.right <= innerWidth, alt: Math.round(k.height), larg: Math.round(k.width), corte: s.overflow !== 'visible' || s.textOverflow === 'ellipsis' }; }));
        assert.deepStrictEqual(r.map((x) => x.rot), ['Semana', 'Planos', 'Lançar', 'Contas', 'Metas'], `${w}px ${v}: os cinco itens, com o Lançar no meio`);
        for (const x of r) { assert(x.texto <= x.cabe && x.dentro && x.linhas === 1, `${w}px ${v}: o rótulo "${x.rot}" não cabe (texto ${x.texto} px, espaço ${x.cabe} px, ${x.linhas} linha(s))`); assert(x.alt >= 44 && x.larg >= 44, `${w}px ${v}: alvo do "${x.rot}" com ${x.larg} x ${x.alt}`); }
        assert((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${w}px ${v}: rolagem lateral`);
        if (v === 'semana') linhas.push(...r.map((x) => `${x.rot} ${x.texto}/${x.cabe}`)); }
      await open(p, 'semana'); await p.screenshot({ path: path.join(DEST, `c-barra-${w}-${TEMA[th]}.png`) }); caps.push(`c-barra-${w}-${TEMA[th]}`);
      if (th === 'light') ok(`R5-06 (c) ${w} px: os cinco itens da barra cabem nas 5 telas, numa linha, sem corte e com alvo de 44 px ou mais (largura do texto/espaço, em px: ${linhas.join(', ')})`);
      await c.close();
    }
    // folhas de contato: uma por estado, com as capturas lado a lado e o nome embaixo de cada uma
    const pg = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage(); let folhas = 0;
    for (const [pre, tit] of [['a-planos-erro', '(a) Planos: valor típico do mercado salvo e, em seguida, valor inválido no mesmo campo'], ['a-lancar-erro', '(a) Lançar: gasto registrado e, em seguida, outro sem valor'], ['b-entrada-aviso', '(b) Entrada: aviso de alterações à espera'], ['c-barra', '(c) Barra de baixo em 360 e 320 px']]) {
      const ns = caps.filter((x) => x.startsWith(pre)); assert.strictEqual(ns.length, pre === 'c-barra' ? 4 : 6, `folha ${pre}: ${ns.length} capturas`);
      await pg.setContent(`<body style="margin:0;padding:16px;background:#888;font:14px sans-serif;color:#fff"><h1 style="font-size:18px;margin:0 0 12px">R5-06 ${tit} (${ns.length} capturas)</h1><div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap">${ns.map((x) => `<figure style="margin:0"><img style="height:${pre === 'c-barra' ? 640 : 560}px;display:block" src="data:image/png;base64,${fs.readFileSync(path.join(DEST, `${x}.png`)).toString('base64')}"><figcaption style="padding:4px 0">${x}</figcaption></figure>`).join('')}</div></body>`);
      await pg.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0)); await pg.screenshot({ path: path.join(DEST, '..', `R5-06-folha-${pre}.png`), fullPage: true }); folhas++; }
    ok(`R5-06: ${caps.length} capturas em shots/R5-06/capturas/ e ${folhas} folhas de contato em shots/R5-06/`);
  });

  /* 23. Rodada calmo (C3): os estados da Semana, a fila, "Como ajeitar" (D2) e Lançar com o teclado aberto. Relógio na terça-feira. */
  passo(23, 'calmo: estados da Semana, fila, Como ajeitar, dica do dia e teclado', async () => {
    const E = (d, v) => ({ id: `e${d}${v}`, d: `2026-12-${d}`, v, g: 'comida', n: '', t: 'out' });
    const docs = (gasto, x = {}) => ({ cfg: { income: [{ id: 'i', name: 'Salário', v: 3100, day: 5 }], ws: 1, market: 0, semc: 1, rules: {}, closes: { '2026-12-14': { to: 'zero', at: '2026-12-21' } }, over: {}, ...(x.cfg || {}) }, fixed: { items: x.fixed || [] }, goals: { items: [] }, plan: { items: x.plan || [] }, of: null, 'm-2026-12': { entries: [...(gasto ? [E(21, gasto)] : []), ...(x.entries || [])] } });
    const terca = async (n, d, th) => { const p = await ctx(n, th); await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await open(p, 'semana'); await p.evaluate((x) => window.__realDemo.cru(x), d); return p; };
    const txt = async (p) => T(await p.locator('#resposta').innerText()).replace(/\n+/g, ' | ');
    { // a semana vale R$ 700,00 (3.100 em 31 dias): números escritos à mão, como nos exemplos das decisões
      const p = await terca('cel', docs(619.5));
      for (const [g, exato, frase] of [[619.5, 80.5, 'Sobram | R$80 | até domingo | Dá uns R$ 13 por dia.'], [0, 700, 'Sobram | R$700 | até domingo | Dá uns R$ 116 por dia.'], [698.5, 1.5, 'Sobra | R$1 | até domingo'], [699.4, 0.6, 'Até domingo | Sobra menos de R$ 1. | A semana está no fim do dinheiro, e está tudo certo: nada passou.'], [700, 0, 'Até domingo | Não sobra nada até domingo. | Você usou exatamente o dinheiro da semana. Nada passou.'], [720.4, -20.4, 'Esta semana | O dinheiro da semana já foi usado. | Passou R$ 21. Acontece. Esse valor sai de algum lugar, e é você quem escolhe de onde. | Ver como ajeitar | Deixar assim | Se deixar assim, o mês fecha R$ 21 abaixo do planejado.']]) {
        await p.evaluate((x) => window.__realDemo.cru(x), docs(g)); assert.strictEqual(await txt(p), frase, `gasto ${g}`); assert.strictEqual(await free(p), exato); }
      // gastar mais que a dica do dia não muda cor nem cria aviso
      await p.evaluate((x) => window.__realDemo.cru(x), docs(619.5)); const cor = () => p.evaluate(() => [getComputedStyle(document.getElementById('resposta')).backgroundColor, getComputedStyle(document.querySelector('#resposta .big')).color, document.querySelectorAll('#main .banner, #main .pede').length]); const c0 = await cor(); await p.evaluate((x) => window.__realDemo.cru(x), docs(619.5, { entries: [E(22, 30)] })); assert.strictEqual(await free(p), 50.5); assert.deepStrictEqual(await cor(), c0, 'R$ 30 num dia com dica de R$ 13: nada muda de cor, nenhum aviso');
      ok('C3 (a): 80,50 mostra 80 e "uns R$ 13 por dia"; 1,50 mostra "Sobra R$ 1"; 0,60, zero e o que passou (20,40 → 21) têm frase própria; passar da dica do dia não muda nada'); await p.context().close(); }
    { // D2: escolher tirar da semana que vem, trocar, deixar assim
      const p = await terca('cel', docs(720.4, { fixed: [{ id: 'f', kind: 'conta', name: 'Luz fictícia', v: 0.01, day: 24, first: '', paid: {} }] })); assert.strictEqual(await p.locator('#pd-conta').innerText(), 'Para depois: Luz fictícia vence na quinta.');
      await p.evaluate((x) => window.__realDemo.cru(x), docs(720.4)); const prox = async () => { await semanaDe(p, 1); await abreConta(p); const r = await p.evaluate(() => [...document.querySelectorAll('#ct-semana, #ct-veio')].map((x) => x.textContent)); const x = r2(r.reduce((a, t) => a + money(t), 0)), f = await free(p); await semanaDe(p, 0); return [x, f]; };
      const [ant] = await prox(); assert.strictEqual(ant, 700); await p.click('[data-a="ajeita"]'); assert.strictEqual(await onde(p), 'ajeitar');
      assert.strictEqual(T(await p.locator('.headline').innerText()).replace(/\n+/g, ' | '), 'Como ajeitar | Passou R$ 21 nesta semana. De onde ele sai?'); assert.deepStrictEqual((await p.locator('.o .x').allInnerTexts()).map((t) => T(t).replace(/\n+/g, ' | ')), ['sugerido | Tirar da semana que vem | A semana que vem começa com R$ 679, em vez de R$ 700.', 'Deixar assim | As semanas não mudam. O mês fecha R$ 21 abaixo do planejado.']);
      await p.click('[data-a="ajok"]'); await p.waitForFunction(() => location.hash === '#semana'); assert((await txt(p)).includes('Você escolheu tirar da semana que vem: ela começa com R$ 679. | Trocar | A semana que vem já conta com isso. Dá para trocar até segunda, quando esta fechar.')); assert.deepStrictEqual(await prox(), [679.6, 679.6], 'a semana que vem perdeu os 20,40'); assert.strictEqual(await free(p), -20.4);
      await p.click('[data-a="ajeita"]'); assert.strictEqual(await p.locator('.o[aria-checked="true"]').getAttribute('data-t'), 'next', 'Trocar abre com a escolha feita'); await p.click('.o[data-t="zero"]'); await p.click('[data-a="ajok"]'); await p.waitForFunction(() => location.hash === '#semana'); assert((await txt(p)).includes('Passou R$ 21. Você deixou assim: as semanas não mudam e o mês fecha R$ 21 abaixo do planejado.')); assert.deepStrictEqual(await prox(), [700, 700], 'trocar devolve a semana que vem');
      await p.evaluate((x) => window.__realDemo.cru(x), docs(720.4)); await p.click('[data-a="deixa"]'); assert((await txt(p)).includes('Você deixou assim')); assert.strictEqual(await p.evaluate(() => document.activeElement.dataset.a), 'ajeita', 'o foco fica no cartão');
      // passou mais do que a semana seguinte inteira: a frase diz "abaixo de zero", sem sinal de menos
      await p.evaluate((x) => window.__realDemo.cru(x), docs(1500.5)); await p.click('[data-a="ajeita"]'); assert(T(await p.locator('.o[data-t="next"]').innerText()).includes('A semana que vem fica R$ 101 abaixo de zero, em vez de R$ 700.')); await p.click('[data-a="ajok"]'); await p.waitForFunction(() => location.hash === '#semana'); assert((await txt(p)).includes('ela já começa R$ 101 abaixo de zero.')); assert.strictEqual((await prox())[1], -100.5);
      ok('C3 (b): "Ver como ajeitar" abre, a escolha tira 20,40 da semana que vem (700 → 679,60), Trocar devolve, "Deixar assim" num toque; a conta que vence continua à vista'); await p.context().close(); }
    { // fila: um pedido por vez, na ordem
      const plano = (id, d, v, name) => ({ id, src: 'livre', name, d: `2026-12-${d}`, v, g: 'lazer' }), plan = [plano('b', 21, 40, 'Lavar o carro'), plano('a', 19, 60, 'Almoço fictício')];
      const p = await terca('cel', docs(200, { plan, cfg: { closes: {} }, entries: [E(15, 612.07)] })), um = async () => { assert.strictEqual(await p.locator('#main .pede').count(), 1); return p.locator('.pede .t').innerText().then(T); };
      const f0 = await free(p); assert.strictEqual(await um(), 'A semana passada sobrou R$ 27'); assert.strictEqual(await p.locator('[data-a="mais"]').innerText(), 'e mais 2'); await p.click('[data-a="mais"]'); assert.deepStrictEqual(await p.locator('#resto li').allInnerTexts(), ['Almoço fictício era sábado, 19 dez. Aconteceu?', 'Lavar o carro era ontem. Aconteceu?']);
      await p.click('[data-a="levawk"]'); assert.strictEqual(await free(p), r2(f0 + 27.93)); assert.strictEqual(await um(), 'Almoço fictício era sábado, 19 dez. Aconteceu?');
      await p.click('.pede [data-a="pday"]'); await p.fill('#pd-d', '2026-12-20'); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['Escolha hoje ou um dia depois.']); await p.fill('#pd-d', '2026-12-29'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
      assert.strictEqual(await um(), 'Lavar o carro era ontem. Aconteceu?'); assert.strictEqual(await p.locator('[data-a="mais"]').count(), 0, 'sem outro pedido, "e mais" some'); const f1 = await free(p);
      await p.click('.pede [data-a="pdone"]'); assert.strictEqual(await p.inputValue('#e-v'), '40,00', 'Lançar abre preenchido'); await p.fill('#e-v', '35'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), r2(f1 + 5)); assert.strictEqual(await p.locator('#main .pede').count(), 0);
      await p.evaluate((x) => window.__realDemo.cru(x), docs(750.4, { plan })); assert.strictEqual(await p.locator('#main .pede').count(), 0, 'estourada sem escolha: o cartão de cima é o único pedido'); assert.strictEqual(await p.locator('[data-a="mais"]').innerText(), 'e mais 2');
      // C7-05: estourada com gasto do banco esperando: a linha diz o que é, os outros pedidos ficam em "e mais N", e nenhum some
      const of = (n) => ({ ini: '2026-12-01', avi: 1, ate: '2026-12-22T09:00:00.000Z', bus: Date.parse('2026-12-22T11:50:00Z'), cur: {}, visto: {}, esp: {}, rend: {}, nao: {}, plc: {}, fila: Array.from({ length: n }, (_, i) => ({ id: `00000000-0000-4000-8000-00000000000${i}`, d: '2026-12-21', v: 10, t: 'out', n: `LOJA ${'ABC'[i]} EXEMPLO`, m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok' })) });
      for (const [n, txt] of [[2, 'Do banco: 2 esperam você'], [1, 'Do banco: 1 espera você']]) { await p.evaluate((x) => window.__realDemo.cru(x), { ...docs(750.4, { plan }), of: of(n) }); assert.strictEqual(await p.locator('#pd-banco').innerText(), txt); assert.strictEqual(await p.locator('[data-a="mais"]').innerText(), 'e mais 2'); assert.strictEqual(await p.locator('#main .pede').count(), 0); }
      await p.evaluate((x) => window.__realDemo.cru(x), { ...docs(750.4), of: of(2) }); assert.strictEqual(await p.locator('#pd-banco').innerText(), 'Do banco: 2 esperam você'); assert.strictEqual(await p.locator('[data-a="mais"]').count(), 0, 'só o banco: sem "e mais"'); await p.click('#pd-banco'); await p.waitForFunction(() => location.hash === '#banco'); await vis(p, '[data-a="volta"]').click();
      ok('C3: um pedido por vez (fechar, plano mais antigo, plano seguinte), "e mais N" conta o resto e some no fim; "Mudar o dia" leva o plano para outra semana'); await p.context().close(); }
    for (const th of ['light', 'dark']) { // teclado aberto em 390 px: a parte visível encolhe e o botão de salvar fica acima do teclado (imitado; no aparelho, o navegador é que avisa)
      const p = await terca('cel', docs(100), th); const tecl = (h) => p.evaluate((h) => { const vv = window.visualViewport; Object.defineProperty(vv, 'height', { configurable: true, get: () => innerHeight - h }); vv.dispatchEvent(new Event('resize')); }, h);
      const mede = () => p.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; }, bd = r('#sheet .m-body'); return { topo: r('#sheet .modal')[0], salvar: r('#sheet [type=submit]'), dentro: ['#e-v', '.chip.data', '#e-in'].every((s) => r(s)[0] >= bd[0] - 1 && r(s)[1] <= bd[1] + 1) }; });
      for (const [h, nome] of [[291, 'teclado numérico'], [335, 'teclado com sugestões']]) { await lancar(p); await tecl(h); const m = await mede(); assert(m.topo >= 0 && m.salvar[1] <= 844 - h && m.dentro, `${nome}: ${JSON.stringify(m)}`);
        await p.click('[data-a="eparc"]'); const q = await mede(); assert(q.salvar[1] <= 844 - h && q.topo >= 0, `${nome}, parcelar aberto: ${JSON.stringify(q)}`); const f = await p.evaluate(() => { const e = document.getElementById('e-n').getBoundingClientRect(), b = document.querySelector('#sheet .m-body').getBoundingClientRect(); return document.activeElement.id === 'e-n' && e.top >= b.top - 1 && e.bottom <= b.bottom + 1; }); assert(f, 'ao abrir Parcelar, o foco vai para "O que é" e o campo fica à vista'); await tecl(0); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); }
      await lancar(p); assert.strictEqual(await p.evaluate(() => document.getElementById('sheet').style.height), '', 'sem teclado, a folha volta ao normal'); await p.context().close(); }
    { // com o banco: o que falta conferir já sai do número grande (D6: 700 − 310 − 120 − 114,90), o resto é dito fora da conta; e a linha "contado até"
      const soma = async (p) => { const x = await free(p), k = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#conta dd')].map((d) => [d.id, d.textContent]))), n = (id) => money(k[id] || '0'); assert.strictEqual(r2(n('ct-semana') + n('ct-veio') + n('ct-extra') + n('ct-gasto') + n('ct-banco') + n('ct-planos')), x, 'as linhas da conta somam o que sobra'); return [x, n('ct-banco')]; };
      const p = await ctx('cel'); await p.clock.install({ time: new Date('2026-12-22T12:00:00') }); await open(p, 'semana', 'demo=d6'); await p.waitForSelector('#of-ate'); assert.deepStrictEqual(await soma(p), [155.1, -114.9]); assert.strictEqual(T(await p.locator('#of-livre').innerText()), 'R$ 500,00 que podem não ser gasto esperam sua resposta, fora da conta.'); assert.strictEqual(await p.locator('#of-ate').innerText(), 'O banco está contado até segunda, 21/12. O de hoje chega amanhã.'); assert.strictEqual(await p.locator('#pd-banco .d').innerText(), '3 esperam você');
      await open(p, 'semana', 'demo&banco=ligado'); await p.waitForSelector('#of-ate'); await soma(p); assert.strictEqual(T(await p.locator('#wk-moved').innerText()), 'Academia veio R$ 4,90 acima do normal. O dinheiro da semana foi de R$ 679,23 para R$ 676,11.'); assert.strictEqual(await p.locator('#main .pede').count(), 1);
      ok('C3 (e): com o banco ligado, 700 − 310 − 120 − 114,90 = 155,10 na conta e 155 no cartão; R$ 500,00 sem resposta fica dito fora da conta'); await p.context().close(); }
    { // Lançar: data, entrada extra, vencimento
      const p = await terca('cel', docs(100)); const f0 = await free(p); await lancar(p); assert.strictEqual(await p.locator('#e-dl').innerText(), 'Hoje, terça'); await p.fill('#e-d', '2026-12-21'); assert.strictEqual(await p.locator('#e-dl').innerText(), 'Ontem, segunda'); await p.fill('#e-v', '50'); await p.click('#e-in'); assert.strictEqual(await p.locator('#sh-t').innerText(), 'Quanto entrou?'); assert.strictEqual(await p.inputValue('#e-v'), '50,00', 'marcar não apaga o valor'); assert.strictEqual(await p.locator('#sheet [data-a="eparc"]').count(), 0); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); assert.strictEqual(await free(p), r2(f0 + 50)); assert.strictEqual(money(await p.locator('#ct-extra').innerText()), 50);
      await lancar(p); await p.fill('#e-v', '1200'); await p.click('[data-a="eparc"]'); await p.fill('#e-n', 'Geladeira fictícia'); await p.fill('#e-q', '3'); assert.strictEqual(await p.inputValue('#e-dia'), '22', 'o vencimento começa no dia da compra'); await p.fill('#e-dia', '40'); await p.click('#sheet button[type=submit]'); assert.deepStrictEqual(await p.locator('#sheet [role="alert"]').allInnerTexts(), ['O dia vai de 1 a 31.']); await p.fill('#e-dia', '10'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
      await vis(p, '#nav [data-v="fixas"]').click(); await p.click('[data-a="fm"][data-n="1"]'); { const t = T(await (await conta(p, 'Geladeira fictícia')).innerText()); assert(t.includes('2 de 3') && t.includes('R$ 400'), t); } await p.locator('#main [data-a="editfixed"]').click(); assert.strictEqual(await p.inputValue('#f-d'), '10', 'as outras vencem no dia escolhido');
      ok('C3 (d): data e "É entrada extra" à vista, valor mantido ao marcar; parcelar com dia do vencimento; com o teclado aberto em 390 px (291 e 335 px) o "Salvar" fica acima dele nos dois temas'); await p.context().close(); }
  });

  /* 0. Fumaça: uma amostra de cada família de conferência, em menos de 1 minuto. Não substitui o roteiro inteiro:
     serve para saber em segundos se a mudança quebrou o básico. Só roda com --fumaca (ou --passo 0). */
  passo(0, 'fumaça: as 5 telas abrem, medem certo, lançam, abrem as folhas e não dão erro', async () => {
    for (const [n, th] of [['cel', 'light'], ['pc', 'dark']]) { const p = await ctx(n, th); let min = 99;
      for (const v of [...VIEWS, 'gastos', 'separado', 'vencem', 'semanas']) { await open(p, v); if (v === 'semana') await abreConta(p); const m = await measure(p); min = Math.min(min, m.minFont); assert(m.minFont >= 12, `${n} ${v}: texto de ${m.minFont}px (${m.minEl})`); assert.deepStrictEqual(m.small, [], `${n} ${v}: alvo pequeno`); assert(m.over <= 0, `${n} ${v}: rolagem lateral`); assert(!/undefined|NaN|\[object/.test(await p.locator('#main').innerText()), `${n} ${v}: texto quebrado na tela`); }
      ok(`fumaça (${n}, ${th === 'dark' ? 'escuro' : 'claro'}): as 5 telas abrem; menor texto ${min}px, alvos com 44 x 44, sem rolagem lateral`);
      if (n === 'cel') { // lançar um gasto: o livre cai exatamente o que foi lançado, e desfazer a exclusão devolve
        await open(p, 'semana'); const f0 = await free(p); await lancar(p); await p.fill('#e-v', '10'); await nota(p, 'Gasto fictício'); await p.click('#sheet button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' });
        assert.strictEqual(await free(p), r2(f0 - 10), 'o livre cai o valor lançado'); await vai(p, 'gastos'); assert.strictEqual(await p.locator('[data-a="editentry"]', { hasText: 'Gasto fictício' }).count(), 1);
        ok(`fumaça: lançar R$ 10,00 tira R$ 10,00 do livre da semana (${f0} → ${r2(f0 - 10)})`);
        for (const [v, sel] of SHEETS) { await vai(p, v); if (sel === '[data-a="add"]') await p.waitForTimeout(550); await vis(p, sel).click(); await p.waitForSelector('#sheet .modal'); assert.strictEqual(await p.evaluate(() => document.querySelector('#sheet .modal').getAttribute('role')), 'dialog'); await p.keyboard.press('Escape'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.waitForTimeout(80); }
        ok(`fumaça: as ${SHEETS.length} folhas abrem como diálogo e fecham com Esc`);
        for (const h of ['constructor', 'nada']) { await p.goto(`http://localhost:${PORT}/?demo#${h}`); await p.reload(); await p.waitForSelector('#nav button'); await p.waitForTimeout(250); assert.deepStrictEqual(await p.evaluate(() => [location.hash, document.querySelector('#nav [aria-current="page"]')?.dataset.v]), ['#semana', 'semana'], `#${h}`); }
        ok('fumaça: endereço estranho (#constructor, #nada) cai na Semana');
        await open(p, 'semana', 'demo=vazio'); assert((await p.locator('.first').innerText()).includes('Quanto entra por mês?')); ok('fumaça: o primeiro uso (sem nada cadastrado) abre'); }
      await p.context().close(); }
    { const c = await b.newContext({ locale: 'pt-BR' }); const p = await c.newPage(); const bloqueios = []; p.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) bloqueios.push(m.text()); });
      await p.goto(`http://localhost:${PORT}/?demo`); await p.waitForSelector('#main h1'); assert(/script-src 'self'/.test(await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')), 'política de conteúdo presente'); assert.deepStrictEqual(bloqueios, [], 'a política não bloqueia nada do próprio app');
      ok('fumaça: política de conteúdo presente e sem bloquear nada do app'); await c.close(); }
  });
}
PASSOS.sort((x, y) => x.n - y.n);

/* ---------- execução ---------- */
const onde = (e) => { const l = (e.stack || '').split('\n').find((s) => s.includes('conferir-tela.cjs')); const m = l && l.match(/conferir-tela\.cjs:(\d+)/); return m ? `conferir-tela.cjs:${m[1]}` : ''; };
/** Roda um passo no navegador `b` já aberto. Nunca lança: devolve { n, nome, ok, conferencias, s, erro, onde }. */
async function rodaPasso(pp) {
  errs = []; feitas = []; const t0 = Date.now(); let erro = '', lugar = '';
  try { await pp.fn(); if (errs.length) throw new Error(`erros no console durante o passo: ${[...new Set(errs)].join(' | ')}`); }
  catch (e) { erro = String(e.message || e); lugar = onde(e); }
  for (const c of b.contexts()) await c.close().catch(() => {}); // passo que falhou no meio deixa página aberta: fecha antes do próximo
  return { n: pp.n, nome: pp.nome, ok: !erro, conferencias: feitas.length, s: r2((Date.now() - t0) / 1000), erro, onde: lugar };
}
/** Um passo num processo à parte (cada um com o seu navegador). Passo que trava é encerrado depois de 6 minutos. */
function rodaFilho(pp) {
  return new Promise((resolve) => {
    const t0 = Date.now(); let saida = '';
    const f = spawn(process.execPath, [__filename, String(PORT), '--passo', String(pp.n), '--filho'], { stdio: ['ignore', 'pipe', 'pipe'] });
    f.stdout.on('data', (d) => { saida += d; }); f.stderr.on('data', (d) => { saida += d; });
    const limite = setTimeout(() => f.kill('SIGKILL'), 6 * 60 * 1000);
    f.on('close', (cod, sinal) => { clearTimeout(limite);
      const m = saida.match(/^@@RESULTADO (.*)$/m); let r = null; try { r = m && JSON.parse(m[1]); } catch (e) { /* saída cortada */ }
      const linhas = saida.split('\n').filter((l) => l.startsWith('ok  '));
      resolve({ r: r || { n: pp.n, nome: pp.nome, ok: false, conferencias: linhas.length, s: r2((Date.now() - t0) / 1000), erro: sinal ? 'o passo passou de 6 minutos e foi encerrado' : `o processo do passo terminou sem resultado (código ${cod}): ${saida.trim().split('\n').slice(-3).join(' | ')}`, onde: '' }, linhas }); });
  });
}
const curta = (m) => { const t = m.replace(/R\$\s*/g, 'R$ ').replace(/\s+/g, ' ').trim(); return t.length > 320 ? `${t.slice(0, 320)}…` : t; }; // a mensagem inteira vai para o arquivo de resultado
const mostra = (r, linhas) => { for (const l of linhas || []) console.log(l); console.log(r.ok ? `PASSOU  passo ${r.n} (${r.nome}): ${r.conferencias} conferência(s) em ${r.s} s` : `FALHOU  passo ${r.n} (${r.nome}) em ${r.s} s: ${curta(r.erro)}${r.onde ? ` [${r.onde}]` : ''}`); };
const git = (c) => { try { return execFileSync('git', c.split(' '), { cwd: RAIZ, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return ''; } };

(async () => {
  if (A.lista) { for (const p of PASSOS) console.log(`${String(p.n).padStart(2)}  ${p.nome}${p.n === 0 ? '  (só com --fumaca)' : ''}`); return; }
  const escolhidos = A.fumaca ? [0] : A.passos || PASSOS.filter((p) => p.n > 0).map((p) => p.n);
  const faltam = escolhidos.filter((n) => !PASSOS.some((p) => p.n === n)); if (faltam.length) uso(`Não existe o passo ${faltam.join(', ')}. Os passos vão de 0 a ${PASSOS.at(-1).n} (ver --lista).`);
  const fila = escolhidos.map((n) => PASSOS.find((p) => p.n === n)); fs.mkdirSync(shots, { recursive: true });
  const t0 = Date.now(), inicio = new Date().toISOString(), res = [];
  if (A.filho || A.paralelo === 1 || fila.length === 1) {
    b = await chromium.launch();
    for (const pp of fila) { const r = await rodaPasso(pp); res.push(r); if (!A.filho) mostra(r); }
    await b.close();
    if (A.filho) { console.log(`@@RESULTADO ${JSON.stringify(res[0])}`); return; }
  } else {
    // Vários passos ao mesmo tempo, cada um no seu processo: um passo que quebra ou trava não leva os outros junto.
    let prox = 0; const um = async () => { while (prox < fila.length) { const pp = fila[prox++]; const { r, linhas } = await rodaFilho(pp); res.push(r); mostra(r, linhas); } };
    await Promise.all(Array.from({ length: Math.min(A.paralelo, fila.length) }, um));
    res.sort((x, y) => x.n - y.n);
  }
  const total = r2((Date.now() - t0) / 1000), falhas = res.filter((r) => !r.ok), commit = git('rev-parse --short HEAD') || 'sem-commit', sujo = !!git('status --porcelain -- web scripts package.json');
  const modo = A.fumaca ? 'fumaca' : A.passos ? `passo-${escolhidos.join('-')}` : 'completo';
  const arq = path.join(A.saida, `conferir-tela-${commit}${sujo ? '-sujo' : ''}-${modo}.json`);
  fs.mkdirSync(A.saida, { recursive: true });
  fs.writeFileSync(arq, `${JSON.stringify({ roteiro: 'scripts/conferir-tela.cjs', commit, alteracoes_fora_de_commit: sujo, modo, porta: Number(PORT), relogio_do_navegador: HOJE.toISOString(), inicio, segundos: total, passos: res.length, passaram: res.length - falhas.length, falharam: falhas.length, conferencias: res.reduce((a, r) => a + r.conferencias, 0), resultado: res }, null, 1)}\n`);
  console.log(`\nResumo (${modo}, commit ${commit}${sujo ? ' com alterações fora de commit' : ''}): ${res.length} passo(s), ${res.length - falhas.length} passaram, ${falhas.length} falharam, ${res.reduce((a, r) => a + r.conferencias, 0)} conferências, ${total} s`);
  for (const r of falhas) console.log(`  FALHOU  passo ${r.n} (${r.nome}): ${curta(r.erro)}${r.onde ? ` [${r.onde}]` : ''}`);
  if (!falhas.length) console.log('  nenhuma falha; nenhum erro no console em nenhum passo');
  console.log(`Resultado gravado em ${path.relative(RAIZ, arq)}`);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error('O roteiro não conseguiu rodar:', e.message); process.exit(1); });
