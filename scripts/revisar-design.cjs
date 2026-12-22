// Revisão de design (Theus): captura TODAS as telas, folhas e estados do Real no modo demonstração, mede contraste e
// sobreposição em cada captura e monta as folhas de contato. Não muda nada no app e não confere regra de conta.
//
// Uso: npm run build && npx vite preview web --port 4877 &   e depois:
//   node scripts/revisar-design.cjs 4877 [--saida pasta] [--commit hash] [--so parte-do-nome,outra] [--tam cel,pc]
// Sai com 1 se alguma cena não montar ou se houver erro no console: sem isso o 0 não provava nada (item 10 do fecho da rodada calmo).
// O contraste abaixo do limite é listado para o design ler e não muda a saída. Com --so ou --tam a revisão é parcial, e a saída diz.
// Grava em <saida> (padrão entregas/rodada-5/design/):
//   revisar-design-<commit>.json   todas as medições, com o hash do commit do build
//   revisar-design-<commit>.txt    o resumo que se lê: o que ficou abaixo do limite, por cena, tamanho e tema
//   folhas/<tamanho>-NN.jpg        folhas de contato (claro e escuro da mesma cena lado a lado)
// As capturas soltas ficam em shots/revisar-design/ (pasta fora do git); o que vai para o repositório são as folhas.
//
// Tamanhos: cel 390 x 844, tab 820 x 1180, pc 1280 x 800, e c360 360 x 740 (só as 5 telas, para a barra de cinco itens).
// Limites: texto 4,5:1 (3:1 a partir de 24 px, ou de 18,66 px em negrito); contorno de campo e de caixa de marcar 3:1;
// contorno de foco 3:1. Texto de controle desativado é medido e listado à parte (a norma não exige, a equipe mede).
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..');
const av = process.argv.slice(2); const arg = (k) => { const i = av.indexOf(k); return i >= 0 ? av[i + 1] : null; };
const PORT = av.find((a) => /^\d+$/.test(a)) || 4877;
const SAIDA = path.resolve(arg('--saida') || path.join(RAIZ, 'entregas', 'rodada-5', 'design'));
const COMMIT = arg('--commit') || execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: RAIZ }).toString().trim();
const SO = (arg('--so') || '').split(',').filter(Boolean), TAM = (arg('--tam') || '').split(',').filter(Boolean), PARCIAL = SO.length + TAM.length > 0, entra = (nome) => !SO.length || SO.some((x) => nome.includes(x));
const SHOTS = path.join(RAIZ, 'shots', 'revisar-design'); fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(path.join(SAIDA, 'folhas'), { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800], c360: [360, 740] };
const TEMA = { light: 'claro', dark: 'escuro' };
const HOJE = new Date('2026-12-21T12:00:00'); // o mesmo relógio fixo do conferir-tela.cjs
// "É o que já entrou?": o gasto do banco entrou sozinho e o plano do mesmo valor chegou depois. Dados inventados.
const JA = { cfg: { income: [{ id: 'i', name: 'Salário', v: 4340, day: 5 }], ws: 1, market: 0, rules: {}, closes: { '2026-12-14': { to: 'zero', at: '2026-12-21' } } }, fixed: { items: [] }, goals: { items: [] }, plan: { items: [{ id: 'ar-7', src: 'aranda', ref: 7, name: 'Pão da festa', d: '2026-12-24', v: 23.7 }] },
  of: { ini: '2026-12-01', avi: 1, ate: '2026-12-21T12:00:00.000Z', bus: Date.parse('2026-12-21T12:00:00Z'), cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} }, 'm-2026-12': { entries: [{ id: 'e1', d: '2026-12-21', v: 23.7, g: 'comida', n: 'PADARIA EXEMPLO', t: 'out', of: '00000000-0000-4000-8000-000000000001', ofa: 1, ofc: 'aaaaaaaaaaa1' }] } };
const VIEWS = ['semana', 'banco', 'gastos', 'separado', 'vencem', 'semanas', 'planos', 'fixas', 'metas', 'mes', 'ajustes', 'bancos'];

/* ---------- medição dentro da página ---------- */
const medir = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sobre = (f, b) => { const a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  // fundo efetivo: sobe pelos pais juntando as camadas até achar uma opaca; gradiente é anotado
  const fundo = (el) => { const cam = []; let grad = false;
    for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage && s.backgroundImage !== 'none' && !/chev|svg/.test(s.backgroundImage)) grad = true; const c = rgba(s.backgroundColor); if (c[3] > 0) { cam.push(c); if (c[3] >= 0.995) break; } }
    let b = rgba(getComputedStyle(document.body).backgroundColor); if (b[3] < 0.995) b = [255, 255, 255, 1];
    for (const c of cam.reverse()) b = sobre(c, b); return { cor: b, grad }; };
  const opac = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const sel = (el) => { const p = []; for (let e = el, i = 0; e && e.id !== 'app' && i < 4; e = e.parentElement, i++) p.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '')); return p.join(' > '); };
  const sheet = document.getElementById('sheet'), aberta = sheet && !sheet.hidden;
  const raizes = aberta ? [sheet] : [document.body]; const toast = document.getElementById('toast'); if (aberta && toast && !toast.hidden) raizes.push(toast);
  const naJanela = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  const noTopo = (el, r) => { const x = Math.min(Math.max(r.left + Math.min(r.width / 2, 12), 1), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1); const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t) || t.contains(el)); };
  const textos = [], vistos = new Set();
  for (const raiz of raizes) { const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.textContent.trim(), el = n.parentElement; if (!t || !el || el.closest('svg,style,script,#splash,[hidden]')) continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect(); if (!naJanela(r)) continue; const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none') continue;
      if (!noTopo(el, r)) continue; // coberto por barra fixa, folha ou mensagem: não é o que a pessoa lê agora
      const f = fundo(el), o = opac(el), c0 = rgba(s.color), cor = sobre([c0[0], c0[1], c0[2], c0[3] * o], f.cor), ct = ratio(cor, f.cor);
      const px = parseFloat(s.fontSize), peso = parseInt(s.fontWeight, 10) || 400, grande = px >= 24 || (px >= 18.66 && peso >= 700), lim = grande ? 3 : 4.5;
      const des = !!el.closest(':disabled,[aria-disabled="true"]');
      const ch = `${sel(el)}|${hex(cor)}|${hex(f.cor)}|${px}`; if (vistos.has(ch)) continue; vistos.add(ch);
      textos.push({ txt: t.slice(0, 40), onde: sel(el), cor: hex(cor), fundo: hex(f.cor), ct: Math.round(ct * 100) / 100, px, peso, lim, des, grad: f.grad, ok: ct >= lim }); } }
  // contorno de campos e de caixas de marcar, e texto de exemplo (placeholder)
  const contornos = [];
  for (const raiz of raizes) for (const el of raiz.querySelectorAll('.inp, select, .check, .chip, .seg button, .o .r')) { const r = el.getBoundingClientRect(); if (!naJanela(r) || !noTopo(el, r)) continue; const s = getComputedStyle(el), pai = fundo(el.parentElement).cor, meu = fundo(el).cor;
    const bw = parseFloat(s.borderTopWidth) || 0, bd = bw > 0 ? sobre(rgba(s.borderTopColor), pai) : null; const ctB = bd ? ratio(bd, pai) : 0, ctF = ratio(meu, pai); const melhor = Math.max(ctB, ctF);
    const tipo = el.classList.contains('check') ? 'caixa' : el.matches('.inp, select') ? 'campo' : 'escolha'; const des = el.matches(':disabled');
    const ch = `${tipo}|${el.className}|${bd ? hex(bd) : '-'}|${hex(meu)}|${hex(pai)}`; if (vistos.has(ch)) continue; vistos.add(ch);
    const marcado = el.classList.contains('on') || el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-invalid') === 'true';
    contornos.push({ tipo, onde: sel(el), borda: bd ? hex(bd) : null, meu: hex(meu), pai: hex(pai), ct: Math.round(melhor * 100) / 100, des, marcado, ok: tipo === 'escolha' ? true : melhor >= 3 });
    if (el.matches('.inp') && el.placeholder && !el.value) { const pc = sobre(rgba(getComputedStyle(el, '::placeholder').color), meu), ct = ratio(pc, meu); const c2 = `ph|${hex(pc)}|${hex(meu)}`; if (!vistos.has(c2)) { vistos.add(c2); textos.push({ txt: `(exemplo) ${el.placeholder}`.slice(0, 40), onde: sel(el), cor: hex(pc), fundo: hex(meu), ct: Math.round(ct * 100) / 100, px: parseFloat(s.fontSize), peso: 400, lim: 4.5, des: false, grad: false, ok: ct >= 4.5 }); } } }
  // elementos fixos: o que a barra de baixo e a mensagem rápida cobrem nesta posição da rolagem
  const fixos = []; const alvo = (aberta ? sheet : document.getElementById('main')) || document.body;
  const ints = [...alvo.querySelectorAll('button, a[href], input, select, textarea, .big, .val, .stat, .res-n, .ferr')].filter((e) => { const r = e.getBoundingClientRect(); return naJanela(r) && getComputedStyle(e).visibility !== 'hidden'; });
  for (const [nome, fx] of [['barra de baixo', document.getElementById('nav')], ['mensagem rápida', toast]]) { if (!fx || fx.hidden || getComputedStyle(fx).display === 'none') continue; const fr = fx.getBoundingClientRect(); if (!fr.height) continue;
    if (nome === 'barra de baixo' && aberta) continue;
    const cob = ints.filter((e) => { const r = e.getBoundingClientRect(); const ix = Math.min(r.right, fr.right) - Math.max(r.left, fr.left), iy = Math.min(r.bottom, fr.bottom) - Math.max(r.top, fr.top); return ix > 2 && iy > 2; }).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${(e.innerText || e.value || '').trim().slice(0, 24)}"`);
    fixos.push({ nome, topo: Math.round(fr.top), base: Math.round(fr.bottom), cobre: [...new Set(cob)] }); }
  // rodapé fixo da folha x fim do conteúdo; fim da página x barra de baixo
  const fim = {}; const body = aberta && sheet.querySelector('.m-body'), foot = aberta && sheet.querySelector('.m-foot');
  if (body) { fim.folhaRola = body.scrollHeight - body.clientHeight; if (foot) fim.rodapeTopo = Math.round(foot.getBoundingClientRect().top); const modal = sheet.querySelector('.modal'); if (modal) { const mr = modal.getBoundingClientRect(); fim.modal = [Math.round(mr.top), Math.round(mr.bottom), innerHeight]; } }
  const nav = document.getElementById('nav');
  if (!aberta && nav && getComputedStyle(nav).display !== 'none') { const ult = [...document.querySelectorAll('#main > *')].filter((e) => e.getBoundingClientRect().height > 0).pop(); if (ult) fim.sobraNoFim = Math.round(document.documentElement.scrollHeight - (ult.getBoundingClientRect().bottom + scrollY) - nav.getBoundingClientRect().height); }
  return { textos, contornos, fixos, fim, over: document.documentElement.scrollWidth - innerWidth, scrollY: Math.round(scrollY), alturaPagina: document.documentElement.scrollHeight };
};

/* ---------- roteiro ---------- */
(async () => {
  const b = await chromium.launch(); const errs = [], caps = [], falhas = [], med = [];
  const novo = async (size, th, demo = true) => { const [w, h] = SIZES[size];
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: th, locale: 'pt-BR', serviceWorkers: 'block', acceptDownloads: true }); const p = await c.newPage();
    if (demo) await p.clock.install({ time: HOJE }); else await c.route('**/*', (r) => (/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.request().url()) ? r.continue() : r.abort()));
    p.on('console', (m) => { if (m.type() === 'error' && demo) errs.push(`${size} ${th}: ${m.text()}`); }); p.on('pageerror', (e) => errs.push(`${size} ${th}: ${e.message}`)); return p; };
  const open = async (p, v, q = 'demo') => { await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.waitForTimeout(120); await p.reload(); await p.waitForSelector('#main h1'); await p.waitForTimeout(450); if (v === 'ajustes') for (const k of ['grupos', 'diasem', 'arquivo', 'copia']) await p.click(`[data-a="${k}"]`); };
  const vis = (p, s) => p.locator(`${s}:visible`).first();
  const semToast = async (p) => { await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; }); };
  const lancar = async (p) => { await p.waitForTimeout(560); await vis(p, '[data-a="add"]').click(); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(200); };
  const salvar = async (p) => { await p.click('#sheet button[type=submit]'); await p.waitForTimeout(250); };
  const fechou = (p) => p.waitForSelector('#sheet', { state: 'hidden' });
  let size, th;
  const cap = async (p, cena, extra = '') => { const nome = `${cena}${extra ? '-' + extra : ''}`; const arq = `${size}-${nome}-${TEMA[th]}.png`; await p.waitForTimeout(80);
    const m = await p.evaluate(medir); await p.screenshot({ path: path.join(SHOTS, arq) }); caps.push({ size, tema: TEMA[th], nome, arq }); med.push({ size, tema: TEMA[th], cena: nome, ...m }); };
  // tela inteira em fatias de uma janela: topo, meio(s) e fim, com a barra fixa em cada uma
  const fatias = async (p, cena) => { const tot = await p.evaluate(() => document.documentElement.scrollHeight), h = SIZES[size][1], passo = h - 110; const ys = []; for (let y = 0; y < tot - h; y += passo) ys.push(y); ys.push(Math.max(0, tot - h));
    const u = [...new Set(ys)]; for (let i = 0; i < u.length; i++) { await p.evaluate((y) => scrollTo(0, y), u[i]); await cap(p, cena, u.length === 1 ? '' : i === 0 ? '1topo' : i === u.length - 1 ? `${i + 1}fim` : `${i + 1}meio`); } };
  const folha = async (p, cena) => { await cap(p, cena); const rola = await p.evaluate(() => { const m = document.querySelector('#sheet .m-body'); if (!m || m.scrollHeight - m.clientHeight < 8) return false; m.scrollTop = m.scrollHeight; return true; }); if (rola) await cap(p, cena, 'fim'); };

  const clica = async (p, ...l) => { for (const x of l) { const el = vis(p, x); if (!(await el.count())) throw new Error(`não achei ${x}`); await el.click(); await p.waitForTimeout(560); } };
  // [cena, tela, botão que abre a folha, o que abrir antes na tela (no visual calmo, parte dos botões mora numa linha recolhida)]
  const SHEETS = [['lancar', 'semana', '[data-a="add"]'], ['lancamento-editar', 'gastos', '[data-a="editentry"]'], ['custou', 'separado', '[data-a="pdone"]'], ['fechamento', 'semana', '[data-a="closewk"]'],
    ['planejado-novo', 'planos', '[data-a="newplan"]'], ['planejado-editar', 'planos', '[data-a="editplan"]'], ['custo-tarefa', 'planos', '[data-a="cost"]', ['[data-a="todos"]']],
    ['fixa-nova', 'fixas', '[data-a="newfixed"]'], ['fixa-editar', 'fixas', '[data-a="editfixed"]', ['[data-a="abreconta"]']],
    ['meta-nova', 'metas', '[data-a="newgoal"]'], ['meta-editar', 'metas', '[data-a="editgoal"]', ['[data-a="abremeta"]']], ['guardar', 'metas', '[data-a="deposit"]'], ['retirar', 'metas', '[data-a="withdraw"]', ['[data-a="abremeta"]']],
    ['renda', 'mes', '[data-a="income"]'], ['grupo-editar', 'ajustes', '[data-a="editgroup"]'], ['lembrados', 'ajustes', '[data-a="rules"]']];
  const CENAS = [
    ...VIEWS.map((v) => [`tela-${v}`, async (p) => { await open(p, v); await fatias(p, `tela-${v}`); }]),
    ['estouro', async (p) => { await open(p, 'semana'); await lancar(p); await p.fill('#e-v', '300'); await p.click('[data-a="enota"]'); await p.fill('#e-n', 'Conserto do carro'); await salvar(p); await fechou(p); await semToast(p); await p.evaluate(() => scrollTo(0, 0)); await cap(p, 'estouro'); }],
    ...VIEWS.map((v) => [`vazio-${v}`, async (p) => { await open(p, v, 'demo=vazio'); await cap(p, `vazio-${v}`); }]),
    ...SHEETS.map(([n, v, s, antes = []]) => [`folha-${n}`, async (p) => { await open(p, v); await clica(p, ...antes); const el = vis(p, s); if (!(await el.count())) throw new Error(`não achei ${s} em ${v}`); if (s === '[data-a="add"]') await p.waitForTimeout(560); await el.click(); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(250); await folha(p, `folha-${n}`); }]),
    ['folha-extrato', async (p) => { await open(p, 'ajustes'); const d = await p.evaluate(() => { const t = new Date(), f = (x) => `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`; return [f(t), f(new Date(t.getFullYear(), t.getMonth(), 10))]; });
      await p.setInputFiles('#stmt', { name: 'extrato-ficticio.csv', mimeType: 'text/csv', buffer: Buffer.from(`Data;Descrição;Valor\n${d[0]};PADARIA EXEMPLO;-18,50\n${d[0]};POSTO EXEMPLO;-90,00\n${d[1]};ACADEMIA EXEMPLO FIT;-120,00\n31/02/2026;LOJA EXEMPLO;-40,00\n`) }); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(250); await folha(p, 'folha-extrato'); }],
    ['folha-lancar-erro', async (p) => { await open(p, 'semana'); await lancar(p); await salvar(p); await cap(p, 'folha-lancar-erro'); }],
    ['folha-lancar-parece-fixa', async (p) => { await open(p, 'fixas'); const nome = await p.evaluate(() => { const li = [...document.querySelectorAll('#c-falta li')].find((x) => /Luz/.test(x.innerText)); return li ? [li.querySelector('.n').innerText, li.querySelector('.num').innerText.replace(/[^\d,]/g, '')] : null; }); if (!nome) throw new Error('sem fixa em aberto');
      await open(p, 'semana'); await lancar(p); await p.fill('#e-v', nome[1]); await p.click('[data-a="enota"]'); await p.fill('#e-n', nome[0]); await salvar(p); if (!(await p.locator('#sheet .banner.warn').count())) throw new Error('o aviso "Parece ser a fixa" não apareceu'); await folha(p, 'folha-lancar-parece-fixa'); }],
    ['folha-apagar-pergunta', async (p) => { await open(p, 'gastos'); await vis(p, '[data-a="editentry"]').click(); await p.waitForSelector('#sheet .modal'); await p.click('[data-a="askdel"]'); await p.waitForTimeout(200); await p.evaluate(() => { const m = document.querySelector('#sheet .m-body'); if (m) m.scrollTop = m.scrollHeight; }); await cap(p, 'folha-apagar-pergunta'); }],
    ['folha-restaurar-erro', async (p) => { await open(p, 'ajustes'); await p.setInputFiles('#bkp', { name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from('{"isto":"não é uma cópia"}') }); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(200); await cap(p, 'folha-restaurar-erro'); }],
    ['folha-restaurar-pergunta', async (p) => { await open(p, 'ajustes'); const [dl] = await Promise.all([p.waitForEvent('download'), vis(p, '[data-a="export"]').click()]); const arq = await dl.path(); await semToast(p); await p.setInputFiles('#bkp', { name: 'copia.json', mimeType: 'application/json', buffer: fs.readFileSync(arq) }); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(200); await cap(p, 'folha-restaurar-pergunta'); }],
    ['mensagem-sucesso', async (p) => { await open(p, 'semana'); await lancar(p); await p.fill('#e-v', '12'); await salvar(p); await fechou(p); await p.evaluate(() => scrollTo(0, 0)); await cap(p, 'mensagem-sucesso'); }],
    ['mensagem-desfazer', async (p) => { await open(p, 'gastos'); await vis(p, '[data-a="editentry"]').click(); await p.waitForSelector('#sheet .modal'); await p.click('[data-a="askdel"]'); await p.click('[data-a="delentry"]'); await fechou(p); await p.evaluate(() => scrollTo(0, 0)); await cap(p, 'mensagem-desfazer', 'topo'); await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await cap(p, 'mensagem-desfazer', 'fim'); }],
    ['mensagem-longa', async (p) => { await open(p, 'ajustes'); const [dl] = await Promise.all([p.waitForEvent('download'), vis(p, '[data-a="export"]').click()]); await dl.path(); await p.evaluate(() => scrollTo(0, 0)); await cap(p, 'mensagem-longa'); }],
    ['planos-erro-no-campo', async (p) => { await open(p, 'planos'); await clica(p, '[data-a="mercado"]'); await p.fill('#mk', 'abc'); await p.click('[data-f="market"] button[type=submit]'); await p.waitForTimeout(150); await p.evaluate(() => document.getElementById('mk').scrollIntoView({ block: 'center' })); await cap(p, 'planos-erro-no-campo'); }],
    ['fixas-outro-mes', async (p) => { await open(p, 'fixas'); for (let i = 0; i < 8; i++) await vis(p, '[data-a="fm"][data-n="1"]').click(); await p.waitForTimeout(200); await cap(p, 'fixas-outro-mes'); const l = vis(p, '[data-a="allfixed"]'); if (await l.count()) { await l.click(); await p.waitForSelector('#sheet .modal'); await p.waitForTimeout(200); await folha(p, 'folha-fixas-todas'); } }],
    // Fora da demonstração não existe a faixa "Demonstração com dados fictícios": o topo da tela sobe 56 px e a mensagem rápida cai sobre o
    // cabeçalho. Aqui a faixa é tirada da página (só da página aberta no roteiro) para medir o que a mensagem cobre na conta de verdade.
    ...[['semana', 'curta'], ['fixas', 'curta'], ['ajustes', 'longa']].map(([v, tipo]) => [`mensagem-sem-faixa-${v}`, async (p) => { await open(p, v); await p.evaluate(() => document.querySelector('#main > .banner')?.remove());
      if (tipo === 'longa') { const [dl] = await Promise.all([p.waitForEvent('download'), vis(p, '[data-a="export"]').click()]); await dl.path(); await p.evaluate(() => document.querySelector('#main > .banner')?.remove()); }
      else { await p.evaluate(() => { const t = document.getElementById('toast'); t.hidden = false; t.className = ''; t.innerHTML = '<span>Lançamento apagado.</span><button type="button">Desfazer</button>'; }); }
      await p.evaluate(() => scrollTo(0, 0)); await cap(p, `mensagem-sem-faixa-${v}`); await semToast(p); }]),
    ['foco-no-cartao-verde', async (p) => { await open(p, 'semana', 'demo=vazio'); for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => !!document.activeElement?.closest('.hero'))) break; } await cap(p, 'foco-no-cartao-verde'); }],
    ['metas-alcancada-e-pausada', async (p) => { await open(p, 'metas'); await clica(p, '[data-a="abremeta"]', '[data-a="editgoal"]'); await p.waitForSelector('#sheet .modal'); const t = await p.inputValue('#g-t'); await p.fill('#g-s', t); await salvar(p); await fechou(p);
      await p.waitForTimeout(560); const eds = p.locator('[data-a="abremeta"]:visible'); if ((await eds.count()) < 2) throw new Error('a demonstração precisa de duas metas'); await eds.nth(1).click(); await clica(p, '[data-a="editgoal"]', '[data-a="goaloff"]'); if (await p.locator('#sheet .modal').count()) { await salvar(p); await fechou(p); } await semToast(p); await fatias(p, 'metas-alcancada-e-pausada'); }],
    ['fixas-com-paga', async (p) => { await open(p, 'fixas'); await p.locator('#main .check:not(.on):visible').first().click(); await p.waitForTimeout(200); await semToast(p); await p.evaluate(() => scrollTo(0, 0)); await cap(p, 'fixas-com-paga'); }],
    // ---- telas do visual calmo e do banco ----
    ['ajeitar', async (p) => { await open(p, 'semana'); await lancar(p); await p.fill('#e-v', '300'); await salvar(p); await fechou(p); await semToast(p); await clica(p, '[data-a="ajeita"]'); await fatias(p, 'ajeitar'); }],
    ['banco-ligado-semana', async (p) => { await open(p, 'semana', 'demo&banco=ligado'); await fatias(p, 'banco-ligado-semana'); }],
    ['banco-ligado-lista', async (p) => { await open(p, 'banco', 'demo&banco=ligado'); await clica(p, '#l-falta [data-a="ofabre"]'); await fatias(p, 'banco-ligado-lista'); }],
    ['banco-ligado-ligacoes', async (p) => { await open(p, 'bancos', 'demo&banco=ligado'); await fatias(p, 'banco-ligado-ligacoes'); }],
    ['folha-banco-sabe', async (p) => { await open(p, 'bancos', 'demo&banco=ligado'); await clica(p, '[data-a="ofsabe"]'); await folha(p, 'folha-banco-sabe'); }],
    ...['semana', 'planos', 'separado', 'banco'].map((v) => [`ja-entrou-${v}`, async (p) => { await open(p, v === 'banco' ? 'semana' : v); await p.evaluate((d) => window.__realDemo.cru(d), JA); await p.waitForTimeout(200); if (v === 'banco') await clica(p, '#pd-banco'); if (!(await p.locator('[data-a="ofja"], .pn [data-a="ofr"]').count())) throw new Error('a pergunta "É o que já entrou?" não apareceu'); await fatias(p, `ja-entrou-${v}`); }]),
    ['mes-tema-forcado', async (p) => { await open(p, 'ajustes'); const outro = th === 'light' ? 'dark' : 'light'; await p.locator(`[data-a="theme"][data-t="${outro}"]`).scrollIntoViewIfNeeded(); await p.click(`[data-a="theme"][data-t="${outro}"]`); await p.waitForTimeout(200); await cap(p, 'mes-tema-forcado'); await p.click('[data-a="theme"][data-t="auto"]'); }],
  ];
  const ENTRADA = [
    ['entrada', async (q) => { await cap(q, 'entrada'); }],
    ['entrada-erro', async (q) => { await q.fill('#lg-e', 'pessoa@exemplo.test'); await q.click('.login button[type=submit]'); await q.waitForTimeout(900); await cap(q, 'entrada-erro'); }],
    ['entrada-aviso', async (q) => { await q.evaluate(() => { const t = new Date(), ym = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; localStorage.setItem('real:v1', JSON.stringify({ uid: 'conta-ficticia', wait: 1, at: Date.now(), pend: [`m-${ym}`], months: { [ym]: { entries: [{ id: 'e-ficticio', d: `${ym}-01`, v: 91, n: 'Gasto fictício', t: 'out', g: 'outros' }] } } })); });
      await q.reload(); await q.waitForSelector('#lg-wait'); await q.waitForTimeout(300); await cap(q, 'entrada-aviso'); await q.click('[data-a="waitask"]'); await q.waitForTimeout(200); await cap(q, 'entrada-descartar-pergunta'); }],
  ];
  // foco: contorno de teclado sobre cada fundo em que ele cai
  const foco = async (p) => p.evaluate(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true }); const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    const st = getComputedStyle(document.documentElement), v = (n) => rgba(st.getPropertyValue(n).trim()); const ac = v('--accent-strong'), out = [];
    for (const n of ['--bg', '--surface', '--surface-2', '--hero', '--danger-soft', '--info-soft', '--warn-soft', '--text']) out.push({ sobre: n, ct: Math.round(ratio(ac, v(n)) * 100) / 100 }); return out; });

  for (size of Object.keys(SIZES).filter((x) => !TAM.length || TAM.includes(x))) for (th of ['light', 'dark']) {
    const lista = size === 'c360' ? CENAS.filter(([n]) => n.startsWith('tela-') || n === 'estouro' || n === 'folha-lancar') : CENAS;
    const p = await novo(size, th);
    for (const [nome, fn] of lista.filter(([n]) => entra(n))) { try { await fn(p); } catch (e) { falhas.push(`${size} ${TEMA[th]} ${nome}: ${e.message.split('\n')[0]}`); } await p.keyboard.press('Escape').catch(() => {}); }
    if (size === 'cel') { await open(p, 'semana'); med.push({ size, tema: TEMA[th], cena: 'foco (contorno --accent-strong sobre cada fundo)', foco: await foco(p), textos: [], contornos: [], fixos: [], fim: {} }); }
    await p.context().close();
    if (size !== 'c360') for (const [nome, fn] of ENTRADA.filter(([n]) => entra(n))) { const q = await novo(size, th, false); try { await q.goto(`http://localhost:${PORT}/`); await q.waitForSelector('#lg-e', { timeout: 8000 }); await q.waitForTimeout(300); await fn(q); } catch (e) { falhas.push(`${size} ${TEMA[th]} ${nome}: ${e.message.split('\n')[0]}`); } await q.context().close(); }
    console.log(`${size} ${TEMA[th]}: ${caps.filter((c) => c.size === size && c.tema === TEMA[th]).length} capturas`);
  }

  /* ---------- folhas de contato ---------- */
  const POR = { cel: { larg: 390, n: 4 }, c360: { larg: 360, n: 4 }, tab: { larg: 410, n: 4 }, pc: { larg: 760, n: 4 } }; const folhas = [];
  const pg = await (await b.newContext({ viewport: { width: 1640, height: 900 }, deviceScaleFactor: 1 })).newPage();
  for (const sz of Object.keys(SIZES)) { const nomes = [...new Set(caps.filter((c) => c.size === sz).map((c) => c.nome))]; const itens = [];
    for (const n of nomes) for (const t of ['claro', 'escuro']) { const c = caps.find((x) => x.size === sz && x.nome === n && x.tema === t); if (c) itens.push(c); }
    const { larg, n } = POR[sz]; const cols = sz === 'pc' ? 2 : 4;
    for (let i = 0, k = 1; i < itens.length; i += n, k++) { const grupo = itens.slice(i, i + n), nome = `${sz}-${String(k).padStart(2, '0')}.jpg`;
      await pg.setContent(`<body style="margin:0;padding:10px;background:#777;font:13px sans-serif;color:#fff"><div style="margin:0 0 8px">Real, revisão de design, build ${COMMIT} · ${sz} ${SIZES[sz].join(' x ')} · folha ${k}</div><div style="display:grid;grid-template-columns:repeat(${cols},${larg}px);gap:10px;align-items:start">${grupo.map((c) => `<figure style="margin:0"><img style="width:${larg}px;display:block" src="data:image/png;base64,${fs.readFileSync(path.join(SHOTS, c.arq)).toString('base64')}"><figcaption style="padding:3px 0">${c.nome} · ${c.tema}</figcaption></figure>`).join('')}</div></body>`);
      await pg.waitForFunction(() => [...document.images].every((im) => im.complete && im.naturalWidth > 0)); await pg.screenshot({ path: path.join(SAIDA, 'folhas', nome), fullPage: true, type: 'jpeg', quality: 82 }); folhas.push({ folha: nome, capturas: grupo.map((c) => `${c.nome} · ${c.tema}`) }); } }
  await b.close();

  /* ---------- resultado ---------- */
  const L = []; const ruins = [];
  for (const m of med) { for (const t of m.textos) if (!t.ok) ruins.push({ k: `${t.cor} sobre ${t.fundo} (${t.ct}:1, limite ${t.lim}, ${t.px}px peso ${t.peso})${t.des ? ' [desativado]' : ''}${t.grad ? ' [fundo com desenho]' : ''}`, tema: m.tema, ex: `"${t.txt}" em ${t.onde}`, cena: `${m.size} ${m.cena}`, tipo: 'texto' });
    for (const c of m.contornos) if (!c.ok) ruins.push({ k: `${c.tipo}: contorno ${c.borda || 'sem'} e fundo ${c.meu} sobre ${c.pai} (${c.ct}:1, limite 3)${c.des ? ' [desativado]' : ''}`, tema: m.tema, ex: c.onde, cena: `${m.size} ${m.cena}`, tipo: 'contorno' }); }
  const ag = new Map(); for (const r of ruins) { const ch = `${r.tema}|${r.k}`; if (!ag.has(ch)) ag.set(ch, { ...r, cenas: new Set(), exs: new Set() }); ag.get(ch).cenas.add(r.cena); ag.get(ch).exs.add(r.ex); }
  L.push(`Revisão de design do Real, build do commit ${COMMIT}, ${new Date().toISOString()}`, `Capturas: ${caps.length}. Folhas de contato: ${folhas.length}. Cenas que não deu para montar: ${falhas.length}. Erros no console: ${errs.length}.`, '');
  L.push('== CONTRASTE ABAIXO DO LIMITE (agrupado por par de cores e tema) ==');
  if (!ag.size) L.push('nenhum'); for (const [, r] of [...ag].sort()) { L.push(`[${r.tema}] ${r.k}`); L.push(`   onde (${r.cenas.size} cena(s)): ${[...r.cenas].slice(0, 6).join('; ')}${r.cenas.size > 6 ? '; ...' : ''}`); for (const e of [...r.exs].slice(0, 4)) L.push(`   ex.: ${e}`); }
  L.push('', '== MENOR CONTRASTE DE TEXTO POR TEMA (os 12 pares mais apertados que passam) ==');
  for (const t of ['claro', 'escuro']) { const pares = new Map(); for (const m of med) if (m.tema === t) for (const x of m.textos) if (x.ok && !x.des) { const ch = `${x.cor} sobre ${x.fundo}`; if (!pares.has(ch) || pares.get(ch).ct > x.ct) pares.set(ch, { ct: x.ct, ex: `"${x.txt}" (${x.px}px) em ${m.size} ${m.cena}` }); }
    L.push(`[${t}]`); for (const [k, v] of [...pares].sort((a, c) => a[1].ct - c[1].ct).slice(0, 12)) L.push(`   ${v.ct}:1  ${k}  ${v.ex}`); }
  L.push('', '== FOCO (contorno --accent de 2 px sobre cada fundo; limite 3:1) ==');
  for (const m of med) if (m.foco) L.push(`[${m.tema}] ${m.foco.map((f) => `${f.sobre} ${f.ct}:1${f.ct < 3 ? ' ABAIXO' : ''}`).join(' · ')}`);
  L.push('', '== ELEMENTOS FIXOS: o que a mensagem rápida cobre (a barra de baixo cobre o que rola por baixo dela, o que é esperado; o que importa é o fim da página) ==');
  const cob = new Map(); for (const m of med) for (const f of m.fixos) if (f.nome === 'mensagem rápida' && f.cobre.length) { const ch = `${m.size} ${m.cena}`; cob.set(`${ch} [${m.tema}]`, f.cobre.join(', ')); }
  if (!cob.size) L.push('nada coberto pela mensagem rápida'); for (const [k, v] of cob) L.push(`   ${k}: cobre ${v}`);
  L.push('', '== FIM DA PÁGINA x BARRA DE BAIXO (sobra, em px, entre o último bloco e a barra, com a página rolada até o fim; negativo = coberto) ==');
  const sob = new Map(); for (const m of med) if (m.fim && m.fim.sobraNoFim != null && /^tela-/.test(m.cena) && (/fim$/.test(m.cena) || !/topo|meio/.test(m.cena))) sob.set(`${m.size} ${m.cena.replace(/-\d?fim$/, '')}`, m.fim.sobraNoFim);
  for (const [k, v] of sob) L.push(`   ${k}: ${v}${v < 8 ? ' APERTADO' : ''}`);
  L.push('', '== FOLHAS: cabem na janela? (topo e base da folha, altura da janela) ==');
  const mods = new Map(); for (const m of med) if (m.fim && m.fim.modal) { const [t, bb, h] = m.fim.modal; if (t < 0 || bb > h) mods.set(`${m.size} ${m.cena} [${m.tema}]`, `topo ${t}, base ${bb}, janela ${h} FORA`); }
  L.push(mods.size ? [...mods].map(([k, v]) => `   ${k}: ${v}`).join('\n') : '   todas dentro da janela');
  L.push('', '== ROLAGEM LATERAL =='); const lat = med.filter((m) => m.over > 0).map((m) => `   ${m.size} ${m.cena} [${m.tema}]: ${m.over} px`); L.push(lat.length ? lat.join('\n') : '   nenhuma');
  L.push('', '== CENAS QUE NÃO DEU PARA MONTAR =='); L.push(falhas.length ? falhas.map((f) => `   ${f}`).join('\n') : '   nenhuma');
  L.push('', '== ERROS NO CONSOLE =='); L.push(errs.length ? [...new Set(errs)].map((f) => `   ${f}`).join('\n') : '   nenhum');
  fs.writeFileSync(path.join(SAIDA, `revisar-design-${COMMIT}.txt`), L.join('\n') + '\n');
  fs.writeFileSync(path.join(SAIDA, `revisar-design-${COMMIT}.json`), JSON.stringify({ roteiro: 'scripts/revisar-design.cjs', commit: COMMIT, quando: new Date().toISOString(), relogio_do_navegador: HOJE.toISOString(), tamanhos: SIZES, capturas: caps.length, folhas, falhas, erros_no_console: [...new Set(errs)], medicoes: med }));
  console.log(L.join('\n')); console.log(`\n${caps.length} capturas, ${folhas.length} folhas de contato em ${path.relative(RAIZ, SAIDA)}/folhas/`);
  const ruim = falhas.length + new Set(errs).size + (caps.length ? 0 : 1); console.log(ruim ? `FALHOU: ${falhas.length} cena(s) sem montar, ${new Set(errs).size} erro(s) no console, ${caps.length} capturas` : `PASSOU: todas as cenas ${PARCIAL ? 'PEDIDAS (revisão parcial) ' : ''}montaram, sem erro no console`); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e); process.exit(1); });
