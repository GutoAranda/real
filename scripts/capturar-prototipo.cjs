// C2 (rodada "calmo"): captura o protótipo estático de prototipos/calmo em 390, 820 e 1280 px, claro e escuro, e confere cada tela.
// Uso: node scripts/capturar-prototipo.cjs            (abre os arquivos direto do disco; não sobe servidor)
// FALHA (saída 1) se houver: erro no console, tela mais larga que a janela, texto cortado, texto com contraste abaixo de 4,5:1,
// borda de controle ou anel de foco abaixo de 3:1, aviso (qualquer elemento fixo que não seja a barra, a folha e o teclado) ou barra por cima de botão ou valor, botão da folha
// coberto pelo teclado, vizinhos sobrepostos na mesma linha, ou alvo de toque menor que 44 px.
// Grava: shots/calmo-proto/<tamanho>-<tema>-<tela>.png (pasta ignorada pelo git), as folhas de contato em
// entregas/calmo/design/folhas/ e o resultado em entregas/calmo/design/capturar-prototipo-<commit>.{json,txt}.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), PROTO = path.join(ROOT, 'prototipos', 'calmo'), SHOTS = path.join(ROOT, 'shots', 'calmo-proto'), OUT = path.join(ROOT, 'entregas', 'calmo', 'design');
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(path.join(OUT, 'folhas'), { recursive: true });
const git = (c) => execSync(`git ${c}`, { cwd: ROOT }).toString().trim();
const COMMIT = git('rev-parse --short HEAD'), SUJO = git('status --porcelain -- prototipos scripts/capturar-prototipo.cjs') !== '';
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
// [nome da captura, arquivo, parâmetros, legenda]
const TELAS = [
  ['01-semana', 'semana.html', '', 'Semana'],
  ['02-semana-conta-aberta', 'semana.html', 'e=aberta', 'Ver a conta da semana (centavos e gasto por dia)'],
  ['03-semana-estourada', 'semana.html', 'e=estourada', 'Semana estourada'],
  ['04-ajeitar', 'ajeitar.html', '', 'Ver como ajeitar'],
  ['05-semana-tirou', 'semana.html', 'e=tirou', 'Estourada: escolheu tirar da semana que vem'],
  ['06-semana-deixou', 'semana.html', 'e=deixou', 'Estourada: deixou assim'],
  ['07-semana-banco', 'semana.html', 'e=banco', 'Semana com o banco ligado'],
  ['08-fila', 'semana.html', 'e=fila', 'Fila: um pedido e "e mais 2"'],
  ['09-fila-aberta', 'semana.html', 'e=fila-aberta', 'Fila: "e mais 2" aberto'],
  ['10-fechar-domingo', 'semana.html', 'e=domingo', 'Domingo: último dia'],
  ['11-fechar-espera', 'semana.html', 'e=espera', 'Segunda: esperando o banco'],
  ['12-fechar-pronto', 'semana.html', 'e=pronto', 'Segunda: pode fechar'],
  ['13-fechar-assim-mesmo', 'semana.html', 'e=assim', 'Terça: Fechar assim mesmo'],
  ['14-fechar-passou', 'semana.html', 'e=passou', 'Segunda: fechar uma semana que passou'],
  ['15-estourada-fila', 'semana.html', 'e=estourada-fila', 'Estourada com outros pedidos na fila'],
  ['16-fechar-folha', 'fechar.html', '', 'Fazer outra coisa com o que sobrou', 1],
  ['17-lancar', 'lancar.html', '', 'Lançar', 1],
  ['18-lancar-teclado', 'lancar.html', 'teclado=1', 'Lançar com o teclado aberto', 1],
  ['19-lancar-entrada-extra', 'lancar.html', 'extra=1&teclado=1', 'Lançar: entrada extra', 1],
  ['20-lancar-parcelar', 'lancar.html', 'parcelar=1', 'Lançar: parcelar aberto', 1],
  ['21-lancar-erro', 'lancar.html', 'erro=1&teclado=1', 'Lançar: erro', 1],
  ['22-lancar-salvando', 'lancar.html', 'salvando=1', 'Lançar: salvando (desativado)', 1],
  ['23-planos', 'planos.html', '', 'Planos'],
  ['24-planos-vencido', 'planos.html', 'e=vencido', 'Planos: plano vencido'],
  ['25-contas', 'contas.html', '', 'Contas'],
  ['26-contas-toque', 'contas.html', 'toque=1', 'Contas: toque na conta (Lembrar no Aranda)'],
  ['27-contas-pagas', 'contas.html', 'pagas=1', 'Contas: pagas abertas'],
  ['28-nova-conta', 'nova-conta.html', '', 'Nova conta', 1],
  ['29-nova-conta-parcelada', 'nova-conta.html', 'parcelada=1', 'Nova conta: com parcelas', 1],
  ['30-nova-conta-erro', 'nova-conta.html', 'erro=1', 'Nova conta: erro', 1],
  ['31-metas', 'metas.html', '', 'Metas (data prevista na linha pequena)'],
  ['32-nova-meta', 'nova-meta.html', '', 'Nova meta', 1],
  ['33-nova-meta-erro', 'nova-meta.html', 'erro=1', 'Nova meta: erro', 1],
  ['34-mes', 'mes.html', '', 'Mês'],
  ['35-ajustes', 'ajustes.html', '', 'Ajustes'],
  ['36-do-banco', 'do-banco.html', '', 'Do banco (lista curta)'],
  ['37-do-banco-aberto', 'do-banco.html', 'abrir=p2', 'Do banco: linha aberta'],
  ['38-do-banco-todos', 'do-banco.html', 'mostrar=todos', 'Do banco: ver os outros'],
  ['39-do-banco-feito', 'do-banco.html', 'feito=p2:mercado', 'Do banco: respondido, com Desfazer'],
  ['40-do-banco-vazio', 'do-banco.html', 'e=vazio', 'Do banco: tudo conferido'],
  ['41-estados', 'estados.html', '', 'Estados: foco, desativado, erro, texto longo, 6 dígitos'],
  ['42-semana-6-digitos', 'semana.html', 'e=longo', 'Semana com 6 dígitos e nome de 60 letras'],
  ['43-semana-menos-de-1', 'semana.html', 'e=menos1', 'Semana: sobra menos de R$ 1'],
  ['44-semana-zero', 'semana.html', 'e=zero', 'Semana: não sobra nada, nada passou'],
  ['45-primeiro-uso', 'primeiro.html', '', 'Primeiro uso'],
];

// ---- conferência dentro da página ----
function conferir() {
  const P = []; const W = innerWidth, H = innerHeight;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (f, b) => { const a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const fundo = (el) => { const pilha = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { pilha.push(c); if (c[3] === 1) break; } }
    let b = rgba(getComputedStyle(document.body).backgroundColor); if (b[3] < 1) b = [255, 255, 255, 1]; for (const c of pilha.reverse()) b = over(c, b); return b; };
  const vis = (el) => { if (el.closest('[aria-hidden="true"], [hidden]')) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && (!el.checkVisibility || el.checkVisibility()); };
  const nome = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${(el.textContent || '').trim().slice(0, 40)}"`;
  const cruza = (a, b, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
  if (document.documentElement.scrollWidth > W + 1) P.push(`tela mais larga que a janela: ${document.documentElement.scrollWidth} > ${W}`);
  let pior = 99, piorEm = '';
  // texto: contraste, corte e saída da janela
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const vistos = new Set();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement; if (!n.textContent.trim() || vistos.has(el) || !vis(el) || el.closest('script, style')) continue; vistos.add(el);
    const s = getComputedStyle(el); let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const bg = fundo(el); const fg0 = rgba(s.color); const fg = over([fg0[0], fg0[1], fg0[2], fg0[3] * op], bg); const r = ratio(fg, bg);
    if (r < pior) { pior = r; piorEm = nome(el); }
    if (r < 4.5) P.push(`contraste ${r.toFixed(2)}:1 em ${nome(el)}`);
    const rg = document.createRange(); rg.selectNodeContents(n); const b = rg.getBoundingClientRect();
    if (b.right > W + 0.5 || b.left < -0.5) P.push(`texto fora da janela (${Math.round(b.left)} a ${Math.round(b.right)} de ${W}) em ${nome(el)}`);
    for (let e = el; e && e !== document.body; e = e.parentElement) { const es = getComputedStyle(e); if (es.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) { P.push(`texto cortado em ${nome(e)}`); break; }
      const er = e.getBoundingClientRect(); if (es.overflowY !== 'visible' && es.overflowY !== 'auto' && es.overflowY !== 'scroll' && (b.bottom > er.bottom + 1.5 || b.top < er.top - 1.5) && e.tagName !== 'BODY' && e.tagName !== 'HTML') { P.push(`texto cortado na altura em ${nome(e)}`); break; } }
  }
  // campo com o texto no meio da altura, erro na cor de erro, e "R$" preso ao número
  for (const i of [...document.querySelectorAll('.inp')].filter(vis)) { const g = document.createRange(); g.selectNodeContents(i); const a = g.getBoundingClientRect(), r = i.getBoundingClientRect(); if (Math.abs((a.top + a.bottom) / 2 - (r.top + r.bottom) / 2) > 4) P.push(`texto fora do meio do campo em ${nome(i)}`); }
  const al = document.createElement('i'); al.style.color = 'var(--alert)'; document.body.append(al); const corErro = getComputedStyle(al).color; al.remove();
  for (const m of [...document.querySelectorAll('.msg-err')].filter(vis)) if (getComputedStyle(m).color !== corErro) P.push(`mensagem de erro sem a cor de erro em ${nome(m)}`);
  if (/R\$ \d/.test(document.getElementById('app').innerText)) P.push('"R$" pode se separar do número na quebra de linha');
  // alvos de toque
  const toques = [...document.querySelectorAll('a, button, summary, [role="checkbox"]')].filter(vis);
  for (const t of toques) { const r = t.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) P.push(`alvo de toque de ${Math.round(r.width)}×${Math.round(r.height)} em ${nome(t)}`); }
  // vizinhos sobrepostos na mesma linha
  for (const pai of document.querySelectorAll('.rows li, .ln, .top, .acts, .sum, .line, .chips, .days li, .rowd, .g2, .goal .row, .sec, .pn-dia, #toast, #nav')) { if (!vis(pai)) continue; const fs = [...pai.children].filter(vis);
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) if (cruza(fs[i].getBoundingClientRect(), fs[j].getBoundingClientRect())) P.push(`sobreposição entre ${nome(fs[i])} e ${nome(fs[j])}`); }
  // elementos fixos por cima de botão ou valor, no topo e no fim da rolagem
  const nav = document.getElementById('nav'), toast = [...document.body.querySelectorAll('*')].find((x) => getComputedStyle(x).position === 'fixed' && !x.matches('#nav, .scrim, .sheet, .kbd') && vis(x)), sheet = document.querySelector('.sheet'), kbd = document.querySelector('.kbd');
  const alvos = () => [...document.querySelectorAll('#main a, #main button, #main summary, #main .num')].filter(vis);
  const olha = (quando) => {
    if (toast && vis(toast)) { const t = toast.getBoundingClientRect(); for (const a of alvos()) if (cruza(a.getBoundingClientRect(), t)) P.push(`mensagem rápida por cima de ${nome(a)} (${quando})`); if (nav && vis(nav) && cruza(t, nav.getBoundingClientRect())) P.push(`mensagem rápida por cima da barra (${quando})`); }
    if (quando === 'fim' && nav && vis(nav) && !sheet) { const n = nav.getBoundingClientRect(); for (const a of alvos()) if (cruza(a.getBoundingClientRect(), n)) P.push(`barra por cima de ${nome(a)} (fim da rolagem)`); }
  };
  if (sheet) { const s = sheet.getBoundingClientRect(); if (s.top < -0.5) P.push('folha passa do topo da janela'); const limite = kbd && vis(kbd) ? kbd.getBoundingClientRect().top : H;
    for (const b of sheet.querySelectorAll('.foot .btn')) { const r = b.getBoundingClientRect(); if (r.bottom > limite + 0.5 || r.top < 0) P.push(`botão da folha coberto (${Math.round(r.bottom)} > ${Math.round(limite)}): ${nome(b)}`); }
    const bd = sheet.querySelector('.body'); if (bd) { const t = sheet.querySelector('h2').getBoundingClientRect(), br = bd.getBoundingClientRect(); if (t.top < br.top - 1) P.push('título da folha rolou para fora'); for (const c of sheet.querySelectorAll('.amt, #data, #extra')) { const r = c.getBoundingClientRect(); if (r.bottom > br.bottom + 1) P.push(`${nome(c)} fora da parte visível da folha`); } } }
  olha('topo'); scrollTo(0, document.documentElement.scrollHeight); olha('fim'); scrollTo(0, 0);
  return { P, pior: +pior.toFixed(2), piorEm };
}
// ---- tabela de contraste dos papéis de cor (texto 4,5; borda de controle e anel de foco 3) ----
function papeis() {
  const cs = getComputedStyle(document.documentElement), v = (n) => cs.getPropertyValue(n).trim();
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const r = (a, b) => { const x = lum(hex(a)), y = lum(hex(b)); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
  const T = [['texto / fundo', '--text', '--bg', 4.5], ['apoio / fundo', '--muted', '--bg', 4.5], ['apoio / cartão', '--muted', '--surface', 4.5], ['apoio / cinza (botão desativado, chip)', '--muted', '--surface-2', 4.5], ['texto / cinza', '--text', '--surface-2', 4.5],
    ['número / verde claro', '--calm-ink', '--calm', 4.5], ['apoio / verde claro', '--calm-muted', '--calm', 4.5], ['texto / areia', '--sand-ink', '--sand', 4.5], ['apoio / areia', '--sand-muted', '--sand', 4.5],
    ['botão principal', '--accent-ink', '--accent', 4.5], ['botão na areia', '--sand', '--sand-ink', 4.5], ['link verde / fundo', '--accent-text', '--bg', 4.5], ['link verde / cartão', '--accent-text', '--surface', 4.5], ['"sugerido" e aba ativa', '--accent-text', '--accent-soft', 4.5],
    ['erro / cartão', '--alert', '--surface', 4.5], ['erro / fundo', '--alert', '--bg', 4.5], ['erro no aviso / fundo do aviso', '--alert', '--alert-soft', 4.5], ['texto / fundo do aviso', '--text', '--alert-soft', 4.5], ['mensagem rápida', '--bg', '--text', 4.5],
    ['borda de campo e bolinha / cartão', '--field-bd', '--surface', 3], ['borda de campo / fundo', '--field-bd', '--bg', 3], ['borda de campo travado / cinza', '--field-bd', '--surface-2', 3], ['borda de erro / cartão', '--alert', '--surface', 3],
    ['anel de foco / fundo', '--accent-text', '--bg', 3], ['anel de foco / cartão', '--accent-text', '--surface', 3], ['anel de foco / verde claro', '--accent-text', '--calm', 3], ['anel de foco / areia', '--accent-text', '--sand', 3], ['anel de foco / cinza', '--accent-text', '--surface-2', 3],
    ['bolinha marcada / cartão', '--accent', '--surface', 3], ['opção escolhida (borda) / cartão', '--accent', '--surface', 3]];
  return T.map(([n, a, b, min]) => ({ n, a: v(a), b: v(b), r: r(v(a), v(b)), min }));
}

(async () => {
  const b = await chromium.launch(); const falhas = []; const res = { commit: COMMIT, arvoreSuja: SUJO, quando: new Date().toISOString(), telas: TELAS.length, capturas: 0, piorContraste: {}, papeis: {}, falhas };
  for (const [size, [w, h]] of Object.entries(SIZES)) for (const th of ['claro', 'escuro']) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'pt-BR' }); const p = await c.newPage(); let onde = '';
    p.on('console', (m) => { if (m.type() === 'error') falhas.push(`${onde}: console: ${m.text()}`); }); p.on('pageerror', (e) => falhas.push(`${onde}: erro: ${e.message}`));
    let pior = 99, piorEm = '';
    for (const [nome, arq, q, , folha] of TELAS) {
      onde = `${size} ${th} ${nome}`;
      await p.goto(`file://${path.join(PROTO, arq)}?${[q, th === 'escuro' ? 'tema=dark' : ''].filter(Boolean).join('&')}`);
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(60);
      const r = await p.evaluate(conferir); r.P.forEach((x) => falhas.push(`${onde}: ${x}`)); if (r.pior < pior) { pior = r.pior; piorEm = `${nome}: ${r.piorEm}`; }
      // Página inteira: a janela cresce até a altura do conteúdo (a barra fixa fica no fim, como na tela de verdade, em vez de no meio da captura).
      const alt = folha ? h : Math.max(h, await p.evaluate(() => document.documentElement.scrollHeight));
      if (alt !== h) await p.setViewportSize({ width: w, height: alt });
      await p.screenshot({ path: path.join(SHOTS, `${size}-${th}-${nome}.png`) }); res.capturas++;
      if (alt !== h) await p.setViewportSize({ width: w, height: h });
    }
    res.piorContraste[`${size} ${th}`] = `${pior}:1 (${piorEm})`;
    if (size === 'cel') { res.papeis[th] = await p.evaluate(papeis); res.papeis[th].filter((x) => x.r < x.min).forEach((x) => falhas.push(`papel de cor ${th}: ${x.n} ${x.a} sobre ${x.b} = ${x.r} (mínimo ${x.min})`)); }
    await c.close();
  }
  // ---- folhas de contato (o que vai para o repositório) ----
  const POR = { cel: [12, 6, 250], tab: [12, 4, 380], pc: [9, 3, 500] }; const folhas = [];
  const c = await b.newContext({ deviceScaleFactor: 1 }); const p = await c.newPage();
  for (const size of Object.keys(SIZES)) for (const th of ['claro', 'escuro']) { const [por, col, lw] = POR[size];
    for (let i = 0, k = 1; i < TELAS.length; i += por, k++) { const grupo = TELAS.slice(i, i + por); const esc = th === 'escuro';
      const html = `<body style="margin:0;padding:14px;width:max-content;background:${esc ? '#0d0f0e' : '#d9d6cf'};font:12px/1.3 sans-serif;color:${esc ? '#eee' : '#111'}"><div style="margin-bottom:8px;font-size:14px"><b>Protótipo calmo</b> · ${size} (${SIZES[size][0]} px) · ${th} · folha ${k} · commit ${COMMIT}${SUJO ? ' + alterações' : ''}</div>
        <div style="display:grid;grid-template-columns:repeat(${col},${lw}px);gap:14px;align-items:start">${grupo.map(([n, , , leg]) => `<figure style="margin:0"><figcaption style="height:32px"><b>${n}</b><br>${leg}</figcaption><img src="file://${path.join(SHOTS, `${size}-${th}-${n}.png`)}" style="width:${lw}px;display:block"></figure>`).join('')}</div></body>`;
      const tmp = path.join(SHOTS, '_folha.html'); fs.writeFileSync(tmp, '<!doctype html><meta charset="utf-8">' + html); await p.goto('file://' + tmp); await p.waitForLoadState('load');
      const vazias = await p.evaluate(() => Promise.all([...document.images].map((im) => im.decode().catch(() => {}))).then(() => [...document.images].filter((im) => !im.naturalWidth).length)); if (vazias) falhas.push(`folha de contato ${size} ${th} ${k}: ${vazias} imagem(ns) sem carregar`);
      const f = `contato-${size}-${th}-${k}.jpg`; await p.screenshot({ path: path.join(OUT, 'folhas', f), fullPage: true, type: 'jpeg', quality: 82 }); folhas.push(f); } }
  fs.rmSync(path.join(SHOTS, '_folha.html'), { force: true }); await c.close(); await b.close();
  res.folhas = folhas;
  const txt = [`capturar-prototipo.cjs · commit ${COMMIT}${SUJO ? ' (árvore com alterações não commitadas em prototipos/)' : ''} · ${res.quando}`,
    `${res.capturas} capturas (${TELAS.length} telas × 3 tamanhos × 2 temas) em shots/calmo-proto/ · ${folhas.length} folhas de contato em entregas/calmo/design/folhas/`,
    '', 'Pior contraste de texto medido na tela, por tamanho e tema (mínimo 4,5:1):', ...Object.entries(res.piorContraste).map(([k, v]) => `  ${k}: ${v}`),
    '', 'Papéis de cor (texto: mínimo 4,5 · borda de controle e anel de foco: mínimo 3):', ...['claro', 'escuro'].flatMap((t) => res.papeis[t].map((x) => `  ${t} | ${x.n} | ${x.a} sobre ${x.b} | ${x.r} | mínimo ${x.min} | ${x.r >= x.min ? 'ok' : 'FALHA'}`)),
    '', falhas.length ? `FALHAS (${falhas.length}):` : 'FALHAS: nenhuma', ...falhas.map((f) => '  ' + f)].join('\n');
  fs.writeFileSync(path.join(OUT, `capturar-prototipo-${COMMIT}.json`), JSON.stringify(res, null, 1)); fs.writeFileSync(path.join(OUT, `capturar-prototipo-${COMMIT}.txt`), txt + '\n');
  console.log(txt.split('\n').slice(0, 2).join('\n')); console.log(falhas.length ? `FALHOU: ${falhas.length} problema(s)\n` + [...new Set(falhas.map((f) => f.replace(/^(cel|tab|pc) (claro|escuro) /, '')))].slice(0, 60).join('\n') : 'PASSOU: nenhuma falha');
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
