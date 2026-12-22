// Conferência da tela do Open Finance na demonstração (?demo&banco), com o banco FICTÍCIO de web/src/of-tela.js.
// Uso: npm run build && npx vite preview web --port 4970 &   depois   node scripts/conferir-of.cjs 4970
// Percorre os três tamanhos (390, 820, 1280) e os dois temas. Em cada cena confere e FALHA (sai com código 1) se:
//   - houver erro no console ou na página;
//   - um aviso (toast) estiver na tela na hora da captura (a captura espera ele sair);
//   - um elemento fixo cobrir valor ou botão no topo ou no fim da rolagem;
//   - o texto de uma etiqueta, botão marcado ou linha do cartão principal tiver contraste abaixo de 4,5:1;
//   - um botão das partes novas tiver alvo de toque menor que 44 px (36 px nos botões pequenos, que têm 4 px de folga em cima e embaixo);
//   - a descrição com HTML vinda do banco virar elemento na página;
//   - os números do exemplo D6 não forem os do plano (livre 155,10; a conferir 114,90; 500,00 fora da conta).
//   - (OF-R6) a folha de fechar a semana não avisar, antes, o que veio do banco com data nela e ainda espera (decisão 7), ou avisar sem ter fila;
//   - (OF-R4) o cartão da semana que mudou por causa de uma fixa não disser de quanto para quanto, com o mesmo número do trio.
// Grava as capturas em shots/open-finance/depois-*.png, as folhas de contato e o registro (com o commit) em entregas/open-finance/frontend/.
// NÃO confere: Pluggy de verdade, Supabase de verdade, sessão de verdade, celular de verdade. Aqui não há rede nenhuma.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const PORT = process.argv[2]; if (!/^\d+$/.test(PORT || '')) { console.error('uso: node scripts/conferir-of.cjs <porta>'); process.exit(2); }
const RAIZ = path.join(__dirname, '..'), SHOTS = path.join(RAIZ, 'shots/open-finance'), REG = path.join(RAIZ, 'entregas/open-finance/frontend');
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(REG, { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const falhas = [], linhas = [], medidas = {};
const falha = (onde, m) => { falhas.push(`${onde}: ${m}`); };

// Roda dentro da página: sobreposição, contraste, alvo de toque e tamanho de letra.
function medir([raiz, topo]) {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const out = { cobertos: [], contraste: [], alvos: [], letra: [], piorContraste: 99 };
  const base = document.querySelector(raiz); if (!base) return out;
  // 1. cobertura: o centro de cada valor e botão visível tem de ser dele mesmo (ou de um filho, ou do rótulo que o contém).
  for (const el of base.querySelectorAll('.val, .stat, .big, button, a, select, input')) {
    if (!vis(el) || el.disabled) continue; const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) continue; // fora da janela: é rolagem, não cobertura
    const nav = document.querySelector('#nav'), nr = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect() : null;
    if (topo && nr && r.bottom > nr.top) continue; // no topo, o que passa por baixo da barra é o meio da página; o fim da rolagem é que não pode ficar coberto
    const rol = el.closest('.m-body'); if (rol) { const b = rol.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) continue; }
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (t && !(el.contains(t) || t.contains(el))) out.cobertos.push(`${el.className || el.tagName} "${(el.innerText || '').slice(0, 30)}" coberto por ${t.id || t.className || t.tagName}`);
  }
  // 2. contraste do texto das partes novas e dos controles marcados
  const rgb = (s) => { let m = s.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[ ,/]+/).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; } m = s.match(/color\(srgb ([^)]+)\)/); if (m) { const p = m[1].split(/[ /]+/).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] ?? 1]; } return null; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const fundo = (el) => { let cor = null; const pilha = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { pilha.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255]; for (const c of pilha.reverse()) b = [0, 1, 2].map((i) => c[i] * c[3] + b[i] * (1 - c[3])); return b; };
  for (const el of base.querySelectorAll('.tag, .chip, .btn, .of-sum, .of-l span, .of-q, .banner, .lead, .small, .none, .li-t small, .nm, .val, .sub, .trio span, .flabel, .eq, .steps li')) {
    if (!vis(el) || !(el.innerText || '').trim()) continue;
    const c = rgb(getComputedStyle(el).color), f = fundo(el); if (!c) continue;
    const mix = [0, 1, 2].map((i) => c[i] * c[3] + f[i] * (1 - c[3])), a = lum(mix), b = lum(f), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const op = (() => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; })();
    if (el.disabled || op < 1) continue; // controle travado não tem exigência de contraste
    out.piorContraste = Math.min(out.piorContraste, k);
    if (k < 4.5) out.contraste.push(`${el.className} "${el.innerText.slice(0, 24)}" ${k.toFixed(2)}:1`);
  }
  // 3. alvo de toque das partes novas
  for (const el of base.querySelectorAll('#c-of button, #c-bancos button, #c-bancos input, #sheet button, #sheet select')) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect(), peq = el.matches('.btn.sm, .chip, .link, .li-t'), min = el.matches('.link') ? 20 : peq ? 36 : el.matches('.ico') ? 40 : 44; // .ico (fechar): 40 px, botão que já existia no app
    if (r.height < min - 0.5 || (r.width < (el.matches('.ico') ? 40 : 44) - 0.5 && !el.matches('.link'))) out.alvos.push(`${el.className || el.tagName} "${(el.innerText || '').slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  // 4. nenhuma letra menor que 12 px nas partes novas e no cartão principal
  for (const el of base.querySelectorAll('.card.hero *, #c-of *, #c-bancos *, #sheet *')) { if (!vis(el) || !el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const fs2 = parseFloat(getComputedStyle(el).fontSize); if (fs2 < 12) out.letra.push(`${el.className || el.tagName} ${fs2}px`); }
  return out;
}

(async () => {
  const b = await chromium.launch(); let nShots = 0;
  for (const [size, [w, h]] of Object.entries(SIZES)) for (const th of ['light', 'dark']) {
    const onde0 = `${size} ${th}`;
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: th, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }); const p = await c.newPage();
    await p.clock.install({ time: new Date('2026-12-22T10:00:00-03:00') });
    p.on('console', (m) => { if (m.type() === 'error') falha(onde0, `console: ${m.text()}`); }); p.on('pageerror', (e) => falha(onde0, `erro na página: ${e.message}`));
    p.on('request', (r) => { if (!r.url().startsWith(`http://localhost:${PORT}/`)) falha(onde0, `pedido para fora: ${r.url().slice(0, 60)}`); }); // a demonstração não fala com ninguém
    const abre = async (q, v) => { await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.reload(); await p.waitForSelector('#main h1'); await p.clock.runFor(400); };
    const semAviso = async (onde) => { for (let i = 0; i < 12 && !(await p.locator('#toast').isHidden()); i++) await p.clock.runFor(1000); if (!(await p.locator('#toast').isHidden())) falha(onde, 'aviso (toast) em cima do conteúdo na hora da captura'); };
    const confere = async (nome, { alvo = null, folha = false } = {}) => {
      const onde = `${onde0} ${nome}`; await semAviso(onde); await p.clock.runFor(350);
      const raiz = folha ? '#sheet' : '#main', pos = [];
      if (folha) pos.push(async () => {}); else { pos.push(() => p.evaluate(() => scrollTo(0, 0))); pos.push(() => p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))); }
      let pior = 99;
      for (const [i, vai] of pos.entries()) {
        await vai(); await p.clock.runFor(50); const m = await p.evaluate(medir, [raiz, !folha && i === 0]); pior = Math.min(pior, m.piorContraste);
        m.cobertos.forEach((x) => falha(onde, `${i ? 'fim' : 'topo'} da rolagem: ${x}`)); m.contraste.forEach((x) => falha(onde, `contraste ${x}`)); m.alvos.forEach((x) => falha(onde, `alvo de toque ${x}`)); m.letra.forEach((x) => falha(onde, `letra ${x}`));
      }
      if (await p.evaluate(() => !!document.querySelector('img[src="x"]') || !!document.querySelector('#main b > img, #sheet .nm b'))) falha(onde, 'descrição do banco virou HTML');
      if (!folha) { if (alvo) await p.locator(alvo).evaluate((el) => { const r = el.getBoundingClientRect(); scrollTo(0, Math.max(0, scrollY + r.top - 90)); }); else await p.evaluate(() => scrollTo(0, 0)); await p.clock.runFor(50); }
      await p.screenshot({ path: path.join(SHOTS, `depois-${size}-${th}-${nome}.png`) }); nShots++;
      medidas[nome] = Math.min(medidas[nome] ?? 99, pior);
    };
    const texto = async (sel) => (await p.locator(sel).innerText()).replace(/\s+/g, ' ').trim();
    const espera = async (onde, sel, re) => { const t = await texto(sel); if (!re.test(t)) falha(onde, `esperava ${re} em ${sel}; veio "${t.slice(0, 900)}"`); return t; };

    // 1. sem banco: a seção explica o que falta, sem cara de erro
    await abre('demo', 'mes'); await confere('01-bancos-desligado', { alvo: '#c-bancos' });
    await espera(`${onde0} 01`, '#c-bancos', /Nenhum banco ligado.*OPEN-FINANCE\.md/);
    if (await p.locator('#c-bancos .banner.err, #c-bancos .ferr').count()) falha(onde0, 'seção Bancos desligada com cara de erro');
    await abre('demo&banco=falta', 'mes'); await confere('02-bancos-falta-configurar', { alvo: '#c-bancos' });
    await espera(`${onde0} 02`, '#of-falta', /^Falta criar no Supabase: API_KEY_PLUGGY, PLUGGY_ITEM_IDS\./);
    await p.click('[data-a="ofcheck"]'); await p.clock.runFor(100); await espera(`${onde0} 02`, '#of-falta', /^Falta criar no Supabase: API_KEY_PLUGGY, PLUGGY_ITEM_IDS\./); if (!(await p.locator('#toast').isHidden())) falha(onde0, 'servidor sem configurar virou aviso de erro');
    // 2. primeira busca: só observar, "Ensine o Real"
    await abre('demo&banco', 'semana'); await confere('03-semana-observando');
    await espera(`${onde0} 03`, '#c-of', /só observando: 35 lançamentos chegaram do banco e nenhum entrou\. Ele lançaria 20 sozinho e tem 9 perguntas/);
    await p.click('[data-a="ofensina"]'); await confere('04-ensine-datas', { folha: true }); await espera(`${onde0} 04`, '#sheet .of-q', /^Estes 5 caíram no dia certo\?$/);
    await p.click('[data-a="ofdatas"][data-ok=""]'); await confere('05-ensine-dia-errado', { folha: true }); await espera(`${onde0} 05`, '#sheet .m-body', /A automação não foi ligada.*O que dizer à equipe/);
    await p.keyboard.press('Escape'); await p.click('[data-a="ofensina"]'); await p.click('[data-a="ofdatas"][data-ok="1"]');
    const perguntas = [];
    for (let i = 0; i < 12 && (await p.locator('#of-q').count()); i++) {
      perguntas.push(`${await texto('#of-n')}: ${await texto('#of-q')} [${(await p.locator('#sheet .m-foot .btn.block').allInnerTexts()).join(' | ')}]`);
      if (i === 0) await confere('06-ensine-pergunta-junta', { folha: true });
      if (/onerror/.test(await texto('#of-q'))) await confere('07-ensine-descricao-com-html', { folha: true });
      const prim = p.locator('#sheet .m-foot .btn.primary'); if (await prim.count()) await prim.first().click(); else await p.locator('#sheet [data-a="ofg"]').nth(2).click();
      await p.clock.runFor(600); // a guarda de toque duplo (OF-C12) ignora o toque no mesmo lugar por meio segundo depois de a pergunta trocar
    }
    if (perguntas.length !== 9) falha(onde0, `esperava 9 perguntas no primeiro uso; foram ${perguntas.length}`);
    if (!/^Pergunta 1 de 9: Em que grupo entram os 4 lançamentos “APP TRANSPORTE EXEMPLO”\?/.test(perguntas[0] || '')) falha(onde0, `primeira pergunta: ${perguntas[0]}`);
    if (!perguntas.some((q) => /É o mesmo que você lançou em 19 dez\? \[É o mesmo \| Não, é outro gasto\]/.test(q))) falha(onde0, 'faltou a pergunta do duplicado com a resposta no botão');
    if (!perguntas.some((q) => /Transferência entre contas suas\?/.test(q))) falha(onde0, 'faltou a pergunta da transferência');
    await confere('08-ensine-aprovar', { folha: true }); await espera(`${onde0} 08`, '#sheet .of-q', /^Ao aprovar, o Real lança \d+ assim:$/); await espera(`${onde0} 08`, '#sheet .m-body', /papel é o de copiloto/);
    await p.click('[data-a="ofaprova"]'); await p.clock.runFor(100);
    await espera(`${onde0} 08`, '#toast', /Automação ligada\. 35 lançamentos do banco resolvidos\..*Desfazer/);
    await confere('09-semana-aprovado'); await espera(`${onde0} 09`, '#c-of .of-sum', /\d+ resolvidos sozinhos nada para conferir banco atualizado ontem, 18:00/);
    // 3. automação ligada: cartão "Do banco", fila, Bancos, Fixas
    await abre('demo&banco=ligado', 'semana'); await confere('10-semana-ligado');
    await espera(`${onde0} 10`, '#c-of', /Conferir 5.*30 resolvidos sozinhos 5 para conferir banco atualizado ontem, 18:00.*Ainda vai cair neste mês: R\$ 775,00/);
    // (OF-R4) a fixa que veio acima do normal: o cartão diz de quanto para quanto, e o "para" é o mesmo número do trio (R$ 756)
    const movida = await espera(`${onde0} 10`, '#wk-moved', /^Academia veio R\$ 4,90 acima do normal\. Valor da semana: de R\$ 759,23 para R\$ 756,11\.$/); await espera(`${onde0} 10`, '.card.hero .trio', /Valor da semana R\$ 756 /);
    await p.click('[data-a="ofabre"]'); await confere('11-semana-do-banco-aberto', { alvo: '#c-of' });
    // (OF-C13/C14) 30 linhas, a mesma conta do placar: 29 com Desfazer e a compra que o estorno desfez (volta desfazendo o estorno).
    // Dentro do cartão "Do banco" a etiqueta "do banco" não se repete; fica só "pendente". Estorno e renda levam "+ ".
    if ((await p.locator('#of-lista .li').count()) !== 30 || (await p.locator('#of-lista [data-a="ofundo"]').count()) !== 29) falha(onde0, 'a lista aberta não tem 30 linhas e 29 Desfazer');
    if (await p.locator('#of-lista .tag.bk').count()) falha(onde0, 'a etiqueta "do banco" se repete dentro do cartão Do banco');
    if (!(await p.locator('#main .tag.bk svg').count()) || !/do banco/.test(await p.locator('#main .tag.bk').first().innerText())) falha(onde0, 'a etiqueta "do banco" (ícone e texto) sumiu da lista geral de lançamentos');
    await espera(`${onde0} 11`, '#of-lista', /PADARIA EXEMPLO pendente/); await espera(`${onde0} 11`, '#of-lista', /ESTORNO LOJA EXEMPLO ONLINE.*estorno \+ R\$ 239,90/); await espera(`${onde0} 11`, '#of-desde', /Desde que o banco foi ligado\./);
    // desfazer um item: vai para a fila e some da lista
    await p.locator('#of-lista [data-a="ofundo"]').first().click(); await p.clock.runFor(50); await espera(`${onde0} 11`, '#c-of', /Conferir 6/); await semAviso(`${onde0} 11`);
    // tocar num item abre a edição do lançamento
    await p.locator('#of-lista button.li-t').first().click(); await espera(`${onde0} 11`, '#sh-t', /Editar lançamento/); await p.keyboard.press('Escape');
    await abre('demo&banco=ligado', 'semana'); await p.click('[data-a="offila"]'); await confere('12-fila-pergunta', { folha: true }); await espera(`${onde0} 12`, '#of-q', /“SHOW DE BOLA PNEUS” é Lazer\?/);
    // foco preso na folha, Esc fecha e o foco volta para o botão que abriu
    const dentro = await p.evaluate(() => document.querySelector('#sheet').contains(document.activeElement)); if (!dentro) falha(onde0, 'o foco não entrou na folha da fila');
    for (let i = 0; i < 30; i++) await p.keyboard.press('Tab'); if (!(await p.evaluate(() => document.querySelector('#sheet').contains(document.activeElement)))) falha(onde0, 'o Tab saiu da folha da fila');
    if ((await p.locator('#sheet [role="dialog"][aria-modal="true"][aria-labelledby="sh-t"]').count()) !== 1) falha(onde0, 'a folha da fila sem papel de diálogo');
    await p.keyboard.press('Escape'); if (!(await p.evaluate(() => document.activeElement?.dataset?.a === 'offila'))) falha(onde0, 'ao fechar a fila o foco não voltou para "Conferir"');
    await p.click('[data-a="offila"]'); await p.click('#sheet [data-a="ofg"][data-id="transporte"]'); await p.clock.runFor(50); await confere('13-fila-respondida-com-desfazer', { folha: true }); await espera(`${onde0} 13`, '#sheet .of-feito', /1 lançado em Transporte\. Desfazer/);
    await p.click('[data-a="ofdesf"]'); await p.clock.runFor(50); await espera(`${onde0} 13`, '#of-q', /“SHOW DE BOLA PNEUS” é Lazer\?/); await p.keyboard.press('Escape');
    await abre('demo&banco=ligado', 'mes'); await confere('14-bancos-ligado', { alvo: '#c-bancos' });
    await espera(`${onde0} 14`, '#c-bancos', /Banco Exemplo ✓ em dia atualizado ontem, 18:00 2 contas e 1 cartão.*Neste mês o Real resolveu 30 sozinho \(18 viraram lançamento, 12 foram só anotados: fixa paga, renda, transferência sua, estorno\) e perguntou 5\./);
    await p.click('[data-a="ofbusca"]'); await p.clock.runFor(100); await espera(`${onde0} 14`, '#toast', /1 entrou sozinho · 2 para conferir/);
    await p.click('[data-a="ofbusca"]'); await p.clock.runFor(100); await espera(`${onde0} 14`, '#toast', /Nada novo no banco\./); await semAviso(`${onde0} 14`);
    await p.click('[data-a="ofsabe"]'); await confere('15-o-que-o-real-sabe', { folha: true }); await espera(`${onde0} 15`, '#sheet .m-body', /a data, o valor, a descrição e o identificador/);
    await p.click('#sheet [data-a="askdel"]'); await p.click('#sheet [data-a="ofapaga"]'); await p.clock.runFor(100); await espera(`${onde0} 15`, '#toast', /Apagado o que veio do banco.*Desfazer/); await espera(`${onde0} 15`, '#c-bancos', /Banco Exemplo ✓ em dia.*Buscar lançamentos desde/);
    await p.click('#toast [data-a="toastact"]'); await p.clock.runFor(100); await espera(`${onde0} 15`, '#c-bancos', /resolveu 31 sozinho/); await semAviso(`${onde0} 15`);
    await p.click('[data-a="ofobs"]'); await p.clock.runFor(50); await espera(`${onde0} 15`, '#of-modo', /só observando/); await semAviso(`${onde0} 15`);
    // ligar de novo: a conexão está viva e a busca desligada; data errada dá erro no campo; "Começar" busca e fica só observando
    await abre('demo&banco=ligado', 'mes'); await p.click('[data-a="ofsabe"]'); await p.click('#sheet [data-a="askdel"]'); await p.click('#sheet [data-a="ofapaga"]'); await confere('22-bancos-comecar', { alvo: '#c-bancos' });
    await p.fill('#of-ini', '2027-03-01'); await p.click('#c-bancos [type="submit"]'); await espera(`${onde0} 22`, '#c-bancos .ferr', /Informe uma data dos últimos 12 meses, até hoje\./);
    await p.fill('#of-ini', '2026-12-01'); await p.click('#c-bancos [type="submit"]'); await p.clock.runFor(100); await espera(`${onde0} 22`, '#toast', /lançamentos chegaram do banco\. Nada entrou: o Real está só observando\./); await espera(`${onde0} 22`, '#of-modo', /só observando/); await semAviso(`${onde0} 22`);
    await abre('demo&banco=ligado', 'fixas'); await confere('16-fixas-acima-do-normal'); await espera(`${onde0} 16`, '#main', /Academia Vence dia 10 R\$ 4,90 acima do normal/);
    // (OF-R6, decisão 7) fechar a semana com item dela na fila: o aviso vem ANTES, na folha, com quantos são e quanto somam.
    // Relógio em 22/12: a semana passada é a de 14 a 20 dez. Com a automação ligada esperam nela a TED de R$ 500,00 (dia 18) e a loja de R$ 130,00 (dia 20).
    const fechar = async () => { await p.click('#wk-close [data-a="closewk"]'); await p.clock.runFor(100); };
    await abre('demo&banco=ligado', 'semana'); await fechar(); await confere('23-fechar-semana-com-fila', { folha: true });
    await espera(`${onde0} 23`, '#sh-t', /^Fechamento da semana$/);
    const av23 = await espera(`${onde0} 23`, '#cl-fila', /^Há 2 lançamentos do banco desta semana para conferir, somando R\$ 630,00\. Eles não estão na conta abaixo\. Se você fechar agora, a resposta que der depois ainda pode mudar o resultado desta semana\. Conferir antes$/);
    if (await p.evaluate(() => { const a = document.querySelector('#cl-fila'), v = document.querySelector('#cl-v'); return !a || !v || !(a.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING); })) falha(`${onde0} 23`, 'o aviso da fila não vem antes do valor do fechamento');
    // "Conferir antes" sai do fechamento sem fechar nada e abre a fila; Esc devolve o foco ao botão "Fechar a semana"
    await p.click('[data-a="closefila"]'); await p.clock.runFor(700); await espera(`${onde0} 23`, '#sh-t', /^Conferir o banco$/);
    if (!(await p.evaluate(() => document.querySelector('#sheet').contains(document.activeElement)))) falha(`${onde0} 23`, 'o foco não entrou na fila aberta pelo aviso');
    await p.keyboard.press('Escape'); await p.clock.runFor(300); if (!(await p.evaluate(() => document.activeElement?.dataset?.a === 'closewk'))) falha(`${onde0} 23`, 'ao sair da fila o foco não voltou para "Fechar a semana"');
    await espera(`${onde0} 23`, '#wk-close', /A semana passada passou R\$ 159,37 do valor\./); // nada foi fechado
    // o aviso não trava: quem quiser fecha assim mesmo, e o fechamento se desfaz
    await fechar(); await p.click('#sheet [data-a="closeto"][data-t="zero"]'); await p.click('#sheet [type="submit"]'); await p.clock.runFor(100); await espera(`${onde0} 23`, '#toast', /Semana fechada\. Nada foi levado\..*Desfazer/);
    if (await p.locator('#wk-close').count()) falha(`${onde0} 23`, 'a semana não fechou depois do aviso'); await semAviso(`${onde0} 23`);
    // só observando: tudo o que chegou espera a aprovação; saídas e entradas somadas à parte (9 saídas, 3 entradas na semana de 14 a 20)
    await abre('demo&banco', 'semana'); await fechar(); await confere('24-fechar-semana-observando', { folha: true });
    const av24 = await espera(`${onde0} 24`, '#cl-fila', /^Há 12 lançamentos do banco desta semana para conferir, somando R\$ 2\.076,80 em saídas e R\$ 2\.633,76 em entradas\./);
    await p.click('[data-a="closefila"]'); await p.clock.runFor(700); await espera(`${onde0} 24`, '#sh-t', /^Ensine o Real$/); await p.keyboard.press('Escape'); await p.clock.runFor(300);
    // sem banco (e é como a folha era antes desta ordem): nenhum aviso
    await abre('demo', 'semana'); await fechar(); await confere('25-fechar-semana-sem-fila', { folha: true }); if (await p.locator('#cl-fila').count()) falha(`${onde0} 25`, 'aviso da fila do banco sem banco ligado'); await p.keyboard.press('Escape'); await p.clock.runFor(300);
    // 4. consentimento vencido, erro de busca, chave perto de vencer
    await abre('demo&banco=vencido', 'semana'); await confere('17-semana-consentimento-vencido'); await espera(`${onde0} 17`, '#c-of .of-prob', /Banco Exemplo: A autorização venceu em 13 dez/);
    await abre('demo&banco=vencido', 'mes'); await confere('18-bancos-consentimento-vencido', { alvo: '#c-bancos' }); await espera(`${onde0} 18`, '#c-bancos', /! autorização vencida/);
    await abre('demo&banco=erro', 'mes'); await confere('19-bancos-erro', { alvo: '#c-bancos' }); await espera(`${onde0} 19`, '#of-berr', /Não foi possível falar com o banco agora/);
    await abre('demo&banco=chave', 'mes'); await confere('20-bancos-chave-vencendo', { alvo: '#c-bancos' }); await espera(`${onde0} 20`, '#of-chave', /A chave da Pluggy vence em 11 jan \(faltam 20 dias\)/);
    // 5. o exemplo da decisão D6
    await abre('demo=d6', 'semana'); await confere('21-d6-livre-com-fila');
    const hero = await espera(`${onde0} 21`, '.card.hero', /R\$\s*155,10.*Valor da semana R\$ 700 Gasto R\$ 310 Reservado R\$ 120 A conferir R\$ 114,90.*R\$ 500,00 esperando sua resposta, fora da conta\./);
    if (size === 'cel' && th === 'light') { linhas.push('Perguntas do primeiro uso (demonstração, mês fictício de 35 lançamentos):', ...perguntas.map((q) => `  ${q}`), `Cartão principal no exemplo D6: ${hero}`, `Aviso antes de fechar a semana (automação ligada): ${av23}`, `Aviso antes de fechar a semana (só observando): ${av24}`, `Cartão da semana com a fixa acima do normal: ${movida}`); }
    // sem banco ligado a demonstração de sempre não muda: o livre é o da conta da tela (21/12: 57,93; aqui o relógio é 22/12)
    await abre('demo', 'semana'); if (await p.locator('#c-of, #of-livre').count()) falha(onde0, 'a demonstração sem banco ganhou cartão ou linha do banco');
    await c.close();
  }
  // folhas de contato: uma por tamanho, claro em cima e escuro embaixo
  const cs = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
  for (const size of Object.keys(SIZES)) {
    const arqs = fs.readdirSync(SHOTS).filter((f) => f.startsWith(`depois-${size}-`)).sort((a, x) => a.replace(/-(light|dark)-/, '-') < x.replace(/-(light|dark)-/, '-') ? -1 : 1);
    const wImg = size === 'cel' ? 195 : size === 'tab' ? 300 : 380;
    const img = (f) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(SHOTS, f)).toString('base64')}" width="${wImg}"><figcaption>${f.replace(/^depois-|\.png$/g, '')}</figcaption></figure>`;
    await cs.setContent(`<style>body{margin:8px;font:11px sans-serif;background:#888}div{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;background:#fff;padding:4px}img{display:block}</style><div>${arqs.map(img).join('')}</div>`);
    await cs.screenshot({ path: path.join(REG, `contato-${size}.jpg`), fullPage: true, type: 'jpeg', quality: 70 });
  }
  await b.close();
  let hash = '?'; try { hash = `${execSync('git rev-parse --short HEAD', { cwd: RAIZ }).toString().trim()}${execSync('git status --porcelain -- web scripts', { cwd: RAIZ }).toString().trim() ? ' + alterações ainda não registradas' : ''}`; } catch (e) { /* sem git */ }
  const reg = [`conferir-of: ${falhas.length ? 'FALHOU' : 'passou'}`, `código conferido: ${hash}`, 'relógio fixo: 22/12/2026 10:00 (America/Sao_Paulo); banco fictício de web/src/of-tela.js; nenhuma rede além do próprio site',
    `capturas: ${nShots} em shots/open-finance/ (3 tamanhos x 2 temas x ${nShots / 6} cenas); folhas de contato em entregas/open-finance/frontend/contato-{cel,tab,pc}.jpg`,
    'em cada cena: console sem erro, nenhum pedido para fora, sem aviso sobre o conteúdo, nada fixo cobrindo valor ou botão (topo e fim da rolagem), contraste >= 4,5:1, alvo de toque, letra >= 12 px, descrição com HTML como texto',
    'menor contraste medido por cena:', ...Object.entries(medidas).map(([k, v]) => `  ${k}: ${v === 99 ? 'sem texto medido' : `${v.toFixed(2)}:1`}`), ...linhas,
    'não conferido por este roteiro: Pluggy, Supabase e sessão de verdade; celular de verdade; leitor de tela.', ...(falhas.length ? ['FALHAS:', ...falhas.map((f) => `  ${f}`)] : [])].join('\n');
  fs.writeFileSync(path.join(REG, 'conferir-of.txt'), `${reg}\n`); console.log(reg);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
