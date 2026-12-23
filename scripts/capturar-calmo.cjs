// C3 e C4 (rodada "calmo"): Semana, as telas de dentro dela e Lançar; com --c4, Contas, Planos, Metas e primeiro uso; no APP REAL (demonstração), em 390, 820 e 1280 px, claro e escuro.
// Uso: npm run build && npx vite preview web --port 4517 &   e depois:  node scripts/capturar-calmo.cjs 4517 [--antes PORTA] [--so 03,17] [--c4]
//   --antes PORTA: outra porta servindo o app de antes da mudança; grava também a folha "antes e depois".
// FALHA (saída 1) se houver: erro no console, tela mais larga que a janela, texto cortado ou abaixo de 4,5:1, "R$" que se separa do
// número, alvo menor que 44 px, vizinhos sobrepostos, algo fixo por cima de valor ou botão (no topo e no fim da rolagem), botão da
// folha coberto (com e sem teclado) ou controle marcado com contraste baixo. Espera a mensagem rápida sair antes de capturar.
// Grava shots/calmo-app/ (fora do git) e, em entregas/calmo/frontend/, as folhas de contato e o resultado.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const av = process.argv.slice(2), arg = (n) => { const i = av.indexOf(n); return i < 0 ? '' : av[i + 1] || ''; };
const PORT = /^\d+$/.test(av[0] || '') ? av[0] : '4517', ANTES = arg('--antes'), SO = arg('--so') ? arg('--so').split(',') : null, C4 = av.includes('--c4'), ORD = C4 ? 'c4' : 'c3';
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
const conta = async (p) => { await p.fill('#f-n', 'Plano de saúde'); await p.fill('#f-v', '320'); await p.fill('#f-d', '15'); };
const meta = async (p) => { await p.fill('#g-n', 'Bicicleta nova'); await p.fill('#g-t', '1800'); await p.fill('#g-p', '150'); };
const F = (id, name, v, day, x = {}) => ({ id, kind: 'conta', name, v, day, first: '', paid: {}, ...x }), M = (id, name, target, saved, x = {}) => ({ id, name, target, saved, pm: 0, due: '', log: [], ...x });
const CONTAS = { ...docs(3100, []), fixed: { items: [F('a', L60, 123456.78, 15), F('b', 'Internet', 99.9, 21), F('c', 'Luz', 80.4, 22), F('d', 'Celular', 45.5, 23, { task: { '2026-12': 7 } }), F('e', 'Geladeira', 150.33, 31, { kind: 'parcela', n: 10, first: '2026-10' }), F('g', 'Aluguel', 1200, 5, { paid: { '2026-12': '2026-12-05' }, pv: { '2026-12': 1255.4 } })] } };
const METAS = [M('a', L60, 999999, 123456.78, { pm: 350.5 }), M('b', 'Fone novo', 300, 300, { log: [{ d: '2026-12-03', v: 50 }] }), M('c', 'Curso', 2000, 0, { off: true, pm: 100 }), M('d', 'Casa', 9000000, 10, { pm: 10 }), M('e', 'Presente', 200, 20), M('f', 'Viagem', 2500, 1250, { due: '2027-06-30', pm: 100 })];
const TX = '00000000-0000-4000-8000-000000000001', JA = (nome = 'Pão da festa', v = 23.7) => ({ ...docs(4340, [{ ...E(21, v, 'PADARIA EXEMPLO'), of: TX, ofa: 1, ofc: 'aaaaaaaaaaa1' }], {}, [{ id: 'ar-7', src: 'aranda', ref: 7, name: nome, d: '2026-12-24', v }, { id: 'p9', src: 'livre', name: 'Cinema', d: '2026-12-26', v: 60, g: 'lazer' }]),
  of: { ini: '2026-12-01', avi: 1, ate: '2026-12-22T12:00:00.000Z', bus: Date.parse('2026-12-22T12:00:00Z'), cur: {}, fila: [], visto: {}, esp: {}, rend: {}, nao: {}, plc: {} } });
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
  ['35-mes', 'demo#mes', null, 'Mês'],
  ['36-banco-tela', 'demo=1&banco=ligado#banco', null, 'Do banco'],
  // ---- ordem C4: Contas, Planos, Metas e primeiro uso ----
  ['40-contas', 'demo#fixas', null, 'Contas do mês', { antes: 1 }],
  ['41-conta-tocada', 'demo#fixas', toca('#c-falta [data-a="abreconta"]'), 'Tocar na conta: Lembrar no Aranda e Editar'],
  ['42-pagas', 'demo#fixas', toca('[data-a="pagas"]', '#c-pagas [data-a="abreconta"]'), 'Já pagas, com uma aberta'],
  ['43-contas-atraso', 'demo#fixas', cru(CONTAS), 'Vencida, 60 letras, seis dígitos, centavos'],
  ['44-contas-mes-que-vem', 'demo#fixas', toca('[data-a="fm"][data-n="1"]'), 'Contas de outro mês'],
  ['45-contas-vazio', 'demo#fixas', cru(docs(3100, [])), 'Contas: vazio'],
  ['46-todas', 'demo#fixas', toca('[data-a="allfixed"]'), 'Ver todas as contas', { folha: 1 }],
  ['47-nova-conta', 'demo#fixas', seq(toca('[data-a="newfixed"]'), conta), 'Nova conta', { folha: 1, antes: 1 }],
  ['48-nova-parcelada', 'demo#fixas', seq(toca('[data-a="newfixed"]', '[data-a="fkind"][data-k="parcela"]'), conta, (p) => p.fill('#f-q', '10')), 'Nova conta com parcelas', { folha: 1 }],
  ['49-nova-conta-erro', 'demo#fixas', seq(toca('[data-a="newfixed"]'), (p) => p.fill('#f-d', '32'), toca('#sheet [type="submit"]')), 'Nova conta: erro', { folha: 1 }],
  ['50-nova-conta-opcoes', 'demo#fixas', toca('[data-a="newfixed"]', '#sheet summary'), 'Nova conta: mais opções', { folha: 1 }],
  ['51-editar-conta', 'demo#fixas', toca('#c-falta [data-a="abreconta"]', '[data-a="editfixed"]', '#sheet summary'), 'Editar conta', { folha: 1 }],
  ['52-planos', 'demo#planos', null, 'Planos', { antes: 1 }],
  ['53-planos-vencido', 'demo#planos', cru(docs(3100, [E(21, 200)], {}, [{ ...PLANO, name: L60 }, PLANO2, { id: 'p3', src: 'livre', name: 'Cinema', d: '2026-12-26', v: 45.5, g: 'comida' }, { id: 'p4', src: 'livre', name: 'Presente', d: '2026-12-30', v: 123456, g: 'comida' }])), 'Planos vencidos, 60 letras e seis dígitos'],
  ['54-planos-abertos', 'demo#planos', toca('[data-a="todos"]', '[data-a="mercado"]'), 'Tarefas do Aranda e ida ao mercado abertas'],
  ['55-planos-vazio', 'demo=vazio#planos', null, 'Planos: vazio'],
  ['70-novo-plano', 'demo#planos', toca('[data-a="newplan"]'), 'Novo plano', { folha: 1, antes: 1 }],
  ['56-metas', 'demo#metas', null, 'Metas', { antes: 1 }],
  ['57-meta-opcoes', 'demo#metas', toca('[data-a="abremeta"]'), 'Meta: mais opções'],
  ['58-metas-estados', 'demo#metas', cru({ ...docs(3100, []), goals: { items: METAS } }), 'Alcançada, pausada, longe, sem ritmo, prazo, 60 letras'],
  ['59-metas-vazio', 'demo#metas', cru(docs(3100, [])), 'Metas: vazio'],
  ['60-nova-meta', 'demo#metas', seq(toca('[data-a="newgoal"]'), meta), 'Nova meta', { folha: 1, antes: 1 }],
  ['61-nova-meta-erro', 'demo#metas', seq(toca('[data-a="newgoal"]'), meta, (p) => p.fill('#g-p', ''), toca('#sheet [type="submit"]')), 'Nova meta: erro', { folha: 1 }],
  ['62-editar-meta', 'demo#metas', toca('[data-a="abremeta"]', '[data-a="editgoal"]'), 'Editar meta', { folha: 1 }],
  ['63-guardar', 'demo#metas', toca('[data-a="deposit"]'), 'Guardar na meta', { folha: 1 }],
  ['64-primeiro-uso', 'demo=vazio#semana', null, 'Primeiro uso', { antes: 1 }],
  ['65-primeiro-erro', 'demo=vazio#semana', toca('.first [type="submit"]'), 'Primeiro uso: erro'],
  ['66-primeiro-depois', 'demo=vazio#semana', seq((p) => p.fill('#pr-v', '3100'), toca('.first [type="submit"]'), (p) => p.evaluate(() => ['pcontas', 'pfim'].forEach((a) => document.querySelector(`[data-a=${a}]`)?.click()))), 'Depois de Continuar'],
  ['67-vencem', 'demo#vencem', null, 'Contas que vencem (sem + Tarefa)', { antes: 1 }],
  ['68-mes', 'demo#mes', null, 'Mês', { antes: 1 }],
  ['69-renda', 'demo#mes', toca('[data-a="income"]'), 'Renda do mês', { folha: 1 }],
  // ---- ordem F3: Mês, Ajustes e Bancos ----
  ['71-mes-banco', 'demo&banco=ligado#mes', null, 'Mês com o banco ligado'],
  ['72-mes-passou', 'demo#mes', cru(docs(3100, [E(21, 3150.4)])), 'Mês: passou do que ficou'],
  ['73-mes-negativo', 'demo#mes', cru({ ...docs(3100, [E(21, 10)]), fixed: { items: [F('a', 'Aluguel', 123456.78, 5)] } }), 'Mês: contas acima do que entra'],
  ['74-mes-vazio', 'demo=vazio#mes', null, 'Mês sem renda'],
  ['75-ajustes', 'demo&banco=ligado#ajustes', null, 'Ajustes'],
  ['76-ajustes-abertos', 'demo#ajustes', toca('[data-a="grupos"]', '[data-a="diasem"]', '[data-a="arquivo"]', '[data-a="copia"]'), 'Ajustes com tudo aberto, sem banco'],
  ['77-aprendeu', 'demo#ajustes', toca('[data-a="rules"]'), 'O que o Real aprendeu', { folha: 1 }],
  ['78-bancos', 'demo&banco=ligado#bancos', null, 'Bancos'],
  ['79-bancos-desligado', 'demo#bancos', null, 'Bancos: ainda não ligado'],
  ['80-bancos-falta', 'demo&banco=falta#bancos', null, 'Bancos: falta completar'],
  ['81-bancos-vencido', 'demo&banco=vencido#bancos', null, 'Bancos: ligação vencida'],
  ['82-bancos-chave', 'demo&banco=chave#bancos', null, 'Bancos: chave a vencer'],
  ['83-bancos-erro', 'demo&banco=erro#bancos', null, 'Bancos: erro'],
  ['84-bancos-comecar', 'demo&banco=ligado#bancos', seq(toca('[data-a="ofsabe"]', '#sheet [data-a="askdel"]', '#sheet [data-a="ofapaga"]'), (p) => p.waitForTimeout(9000)), 'Bancos: desde quando buscar'],
  ['85-banco-sabe', 'demo&banco=ligado#bancos', toca('[data-a="ofsabe"]'), 'O que o Real sabe do banco', { folha: 1 }],
  // ---- fecho, item 1: "É o que já entrou?" ----
  ['86-ja-semana', 'demo#semana', cru(JA()), 'Semana: É o que já entrou?'],
  ['87-ja-pergunta', 'demo#semana', seq(cru(JA()), toca('#pd-banco')), 'Do banco: a pergunta aberta'],
  ['88-ja-mesmo', 'demo#semana', seq(cru(JA()), toca('#pd-banco', '.pn [data-a="ofr"][data-i="0"]')), 'Respondeu "É o mesmo"'],
  ['89-ja-outro', 'demo#semana', seq(cru(JA()), toca('#pd-banco', '.pn [data-a="ofr"][data-i="1"]')), 'Respondeu "É outro"'],
  ['90-ja-planos', 'demo#planos', cru(JA()), 'Planos com um em dúvida'],
  ['91-ja-separado', 'demo#separado', cru(JA()), 'Planos desta semana com um em dúvida'],
  ['93-ja-misto', 'demo#semana', seq(cru({ ...JA(), of: { ...JA().of, fila: [{ id: TX.replace(/1$/, '2'), d: '2026-12-21', v: 50, t: 'out', n: 'LOJA EXEMPLO', m: 'grupo', ref: 'aaaaaaaaaaa1', tp: 'conta', st: 'ok' }] } }), toca('#pd-banco')), 'Duas dúvidas de tipos diferentes'],
  ['92-ja-longo', 'demo#semana', seq(cru(JA(L60, 123456.78)), toca('#pd-banco')), 'A pergunta com 60 letras e seis dígitos'],
].filter(([n]) => (SO ? SO.includes(n.slice(0, 2)) : C4 === n >= '40'));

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
      if (confere) { const r = await p.evaluate(conferir, true); r.P.forEach((x) => falhas.push(`${onde}: ${x}`)); medidas[onde] = { ...r.med, pior: r.pior, piorEm: r.piorEm }; for (const m of r.marc) { const k = `${th} | ${m.q}`; if (!marcados[k] || m.texto < marcados[k].texto) marcados[k] = m; } }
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
    for (let i = 0, k = 1; i < ts.length; i += por, k++) await folha(`${ORD}-${size}-${th}-${k}.jpg`, `${ORD.toUpperCase()} app real · ${SIZES[size][0]} px · ${th} · ${k}`, col, lw, ts.slice(i, i + por).map((t) => [`${size}-${th}-${t[0]}.png`, `<b>${t[0]}</b><br>${t[3]}`]), th === 'escuro');
    if (ANTES) await folha(`${ORD}-antes-depois-${size}-${th}.jpg`, `${ORD.toUpperCase()} antes e depois · ${SIZES[size][0]} px · ${th}`, size === 'pc' ? 4 : 8, { cel: 230, tab: 260, pc: 440 }[size], TELAS.filter((t) => t[4]?.antes).flatMap((t) => [[`antes-${size}-${th}-${t[0]}.png`, `<b>ANTES</b><br>${t[3]}`], [`${size}-${th}-${t[0]}.png`, `<b>DEPOIS</b><br>${t[3]}`]]), th === 'escuro'); }
  fs.rmSync(path.join(SHOTS, '_folha.html'), { force: true }); await b.close();
  const linhas = Object.entries(medidas).sort(([a], [z]) => (a < z ? -1 : 1)).map(([k, m]) => `  ${k}: ${m.limite != null ? `botão de salvar termina em ${m.botao} px, limite ${m.limite} px, cobertos ${m.fim}` : `fixos [${m.fixos.join(', ')}] por cima de valor ou botão: topo ${m.topo}, fim ${m.fim}`} · pior contraste ${m.pior}:1`);
  const txt = [`capturar-calmo.cjs · commit ${COMMIT}${SUJO ? ' (com alterações não commitadas em web/)' : ''} · ${new Date().toISOString()}`, `${capturas} capturas · ${folhas.length} folhas de contato em entregas/calmo/frontend/folhas/`, falhas.length ? `FALHAS (${falhas.length}):` : 'FALHAS: nenhuma', ...falhas.map((f) => '  ' + f), '', 'Contraste do estado marcado (texto: mínimo 4,5 · marca contra o fundo em volta: mínimo 3):', ...Object.entries(marcados).sort().map(([k, m]) => `  ${k}: texto ${m.texto}:1${m.marca != null ? `, marca ${m.marca}:1` : ''}`), '', 'Sobreposição, por tela:', ...linhas].join('\n');
  if (!SO) fs.writeFileSync(path.join(OUT, `capturar-calmo-${C4 ? 'c4-' : ''}${COMMIT}${SUJO ? '-sujo' : ''}.txt`), txt + '\n');
  console.log(txt.split('\n').slice(0, 2).join('\n')); console.log(falhas.length ? `FALHOU: ${falhas.length}\n${[...new Set(falhas.map((f) => f.replace(/^(cel|tab|pc) (claro|escuro) /, '')))].slice(0, 60).join('\n')}` : 'PASSOU: nenhuma falha'); console.log(Object.entries(marcados).sort().map(([k, m]) => `${k}: ${m.texto} / ${m.marca}`).join('\n'));
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
