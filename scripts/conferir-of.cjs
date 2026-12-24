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
//   - (C5) as contagens de "Esperam você" e "Entrou sozinho" forem diferentes entre Do banco, Bancos e "O que o Real sabe";
//   - (C5) a resposta não puder ser desfeita, ou o dia trocado não valer; entrada de dinheiro sem "+ ";
//   - (C5, D3) der para fechar a semana antes de o banco trazer o domingo, ou faltar "Fechar assim mesmo" depois de 24 h; sem banco, fecha como sempre.
// Grava as capturas em shots/open-finance/depois-*.png, as folhas de contato e o registro (com o commit) em entregas/open-finance/frontend/.
// NÃO confere: Pluggy de verdade, Supabase de verdade, sessão de verdade, celular de verdade. Aqui não há rede nenhuma.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const PORT = process.argv[2]; if (!/^\d+$/.test(PORT || '')) { console.error('uso: node scripts/conferir-of.cjs <porta>'); process.exit(2); }
const RAIZ = path.join(__dirname, '..'), SHOTS = path.join(RAIZ, 'shots/open-finance'), REG = path.join(RAIZ, 'entregas/open-finance/frontend');
fs.mkdirSync(SHOTS, { recursive: true }); fs.readdirSync(SHOTS).filter((f) => /^depois-(cel|tab|pc)-(light|dark)-/.test(f)).forEach((f) => fs.unlinkSync(path.join(SHOTS, f))); // só as capturas deste roteiro fs.mkdirSync(REG, { recursive: true });
const SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
const falhas = [], linhas = [], medidas = {};
const falha = (onde, m) => { falhas.push(`${onde}: ${m}`); };

// Roda dentro da página: sobreposição, contraste, alvo de toque e tamanho de letra.
function medir([raiz, topo]) {
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const out = { cobertos: [], contraste: [], alvos: [], letra: [], piorContraste: 99 };
  const base = document.querySelector(raiz); if (!base) return out;
  // 1. cobertura: o centro de cada valor e botão visível tem de ser dele mesmo (ou de um filho, ou do rótulo que o contém).
  for (const el of base.querySelectorAll('.val, .num, .big, button, a, select, input')) {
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
  for (const el of base.querySelectorAll('.tag, .tagq, .chip, .btn, .morebtn, .later, .banner, .lead, .small, .none, .nm, .s, .num, .cnt, .val, .sub, .eq, .steps li, .sum dt, .sum dd, .doneline span, .doneline button, .okline, .pq, .stp b, .headline p, .pede .t, .pede .d, .foot')) {
    if (!vis(el) || !(el.innerText || '').trim()) continue;
    const c = rgb(getComputedStyle(el).color), f = fundo(el); if (!c) continue;
    const mix = [0, 1, 2].map((i) => c[i] * c[3] + f[i] * (1 - c[3])), a = lum(mix), b = lum(f), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const op = (() => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; })();
    if (el.disabled || op < 1) continue; // controle travado não tem exigência de contraste
    out.piorContraste = Math.min(out.piorContraste, k);
    if (k < 4.5) out.contraste.push(`${el.className} "${el.innerText.slice(0, 24)}" ${k.toFixed(2)}:1`);
  }
  // 3. alvo de toque das partes novas
  for (const el of base.querySelectorAll('#c-falta-voce button, #c-sozinho button, #of-aviso button, .pede button, .later, #c-bancos button, #c-bancos input, #sheet button, #sheet select')) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect(), peq = el.matches('.btn.sm, .chip, .link, .li-t'), min = el.matches('.link') ? 20 : peq ? 36 : el.matches('.ico') ? 40 : 44; // .ico (fechar): 40 px, botão que já existia no app
    if (r.height < min - 0.5 || (r.width < (el.matches('.ico') ? 40 : 44) - 0.5 && !el.matches('.link'))) out.alvos.push(`${el.className || el.tagName} "${(el.innerText || '').slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  // 4. nenhuma letra menor que 12 px nas partes novas e no cartão principal
  for (const el of base.querySelectorAll('#c-falta-voce *, #c-sozinho *, .headline *, .pede *, .later, #conta *, #c-bancos *, #sheet *')) { if (!vis(el) || !el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const fs2 = parseFloat(getComputedStyle(el).fontSize); if (fs2 < 12) out.letra.push(`${el.className || el.tagName} ${fs2}px`); }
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
    const abre = async (q, v, dia = 22) => { await p.clock.setSystemTime(new Date(`2026-12-${dia}T10:00:00-03:00`)); await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.reload(); await p.waitForSelector('#main h1'); await p.clock.runFor(400); };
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

    const passa = () => p.clock.runFor(700); // a guarda de toque duplo (OF-C12) ignora o toque no mesmo lugar por meio segundo depois de a tela trocar
    const abre2 = async (v) => { await p.evaluate((x) => { location.hash = x; }, v); await p.waitForFunction((x) => location.hash === `#${x}` && document.querySelector('#main h1'), v); await p.clock.runFor(400); }; // troca de tela sem recarregar: a demonstração guarda o que foi respondido
    const contagem = async (k) => Number(await p.locator(`.sec:has(+ #c-${k === 'falta' ? 'falta-voce' : 'sozinho'}) .cnt`).innerText());
    const abreLinha = async (k, txt) => { const m = p.locator(`[data-a="ofmais"][data-t="${k}"]`); if (!(await p.locator(`#l-${k} .ln`, { hasText: txt }).count()) && (await m.count())) await m.click(); await p.locator(`#l-${k} .ln`, { hasText: txt }).first().click(); await passa(); };
    const respondeTudo = async () => { let n = 0; while (n < 30 && (await p.locator('#l-falta .ln').count())) { if (!(await p.locator('#l-falta .pn').count())) await p.locator('#l-falta .ln').first().click(); await passa(); const b1 = p.locator('.pn .btn.primary'); await ((await b1.count()) ? b1.first() : p.locator('.pn .chip').nth(2)).click(); await passa(); n++; } return n; };

    // 1. sem banco: a seção explica o que falta, sem cara de erro
    await abre('demo', 'bancos'); await confere('01-bancos-desligado', { alvo: '#c-bancos' });
    await espera(`${onde0} 01`, '#c-bancos', /O banco ainda não está ligado\. Você não precisa dele.*Ver como ligar.*pela Pluggy/);
    if (await p.locator('#c-bancos .banner.err, #c-bancos .ferr').count()) falha(onde0, 'seção Bancos desligada com cara de erro');
    await abre('demo&banco=falta', 'bancos'); await confere('02-bancos-falta-configurar', { alvo: '#c-bancos' });
    await espera(`${onde0} 02`, '#of-falta', /^Falta completar a ligação do banco\. No guia de ligar o banco, preencha na tabela: itens 1 e 3\. .*Enquanto isso, lance à mão\.$/);
    await p.click('[data-a="ofcheck"]'); await p.clock.runFor(100); await espera(`${onde0} 02`, '#of-falta', /^Falta completar a ligação do banco\. No guia de ligar o banco, preencha na tabela: itens 1 e 3\. .*Enquanto isso, lance à mão\.$/); if (!(await p.locator('#toast').isHidden())) falha(onde0, 'servidor sem configurar virou aviso de erro');
    // 2. primeira busca: aviso de uma frase, as duas listas, e a mesma contagem na Semana, em Do banco, em Bancos e em "O que o Real sabe"
    await abre('demo&banco', 'semana'); await confere('03-semana-primeira-busca'); await espera(`${onde0} 03`, '#of-ate', /^O banco está contado até segunda, 21\/12\. O de hoje chega amanhã\.$/);
    await abre('demo&banco', 'banco'); await confere('04-do-banco-primeira-busca');
    await espera(`${onde0} 04`, '#main .headline', /^Do banco O banco está contado até segunda, 21\/12\./); await espera(`${onde0} 04`, '#of-aviso', /^Passe o olho no que entrou sozinho e responda os 15 que faltam\. Entendi$/);
    await espera(`${onde0} 04`, '#main', /Esperam você 15 .*Ver os outros 12 Entrou sozinho 20 .*Ver os outros 17/);
    if (/só observando|ensine|aprovar|pergunta \d/i.test(await texto('#main'))) falha(`${onde0} 04`, 'sobrou texto do fluxo antigo');
    if ((await p.locator('#main .rows > li').count()) !== 6) falha(`${onde0} 04`, 'as listas fechadas não têm 3 linhas cada');
    await p.click('[data-a="ofaviso"]'); if (await p.locator('#of-aviso').count()) falha(`${onde0} 04`, '"Entendi" não tirou o aviso');
    await abreLinha('falta', 'TED CORRETORA'); await confere('05-falta-voce-aberta', { alvo: '#c-falta-voce' }); await espera(`${onde0} 05`, '.pn', /Mercado .*Não é gasto É uma conta do mês Dia da compra .*sexta, 18.*Parece transferência entre contas suas/);
    await p.locator('.pn .chip', { hasText: 'Não é gasto' }).click(); await passa(); await espera(`${onde0} 05`, '#feito', /não é gasto\. Ficou fora da semana\. Os próximos iguais ficam fora\. Desfazer$/); if ((await contagem('falta')) !== 14) falha(`${onde0} 05`, 'a contagem não desceu para 14');
    if (!(await p.evaluate(() => !!document.activeElement?.closest('#feito')))) falha(`${onde0} 05`, 'o foco não foi para o Desfazer da confirmação');
    await p.click('[data-a="ofdesf"]'); await passa(); if ((await contagem('falta')) !== 15 || (await contagem('auto')) !== 20) falha(`${onde0} 05`, 'Desfazer não devolveu as contagens');
    await abreLinha('falta', 'APP TRANSPORTE'); await p.locator('.pn .chip', { hasText: 'Transporte' }).click(); await passa(); await confere('06-respondida-com-desfazer', { alvo: '#c-falta-voce' }); await espera(`${onde0} 06`, '#feito', /ficou em Transporte\. Outros 3 iguais também\. Desfazer$/); if ((await contagem('falta')) !== 11) falha(`${onde0} 06`, 'os 4 iguais não saíram juntos');
    await abreLinha('falta', 'onerror'); await confere('07-descricao-com-html', { alvo: '.pn' });
    const feitas = await respondeTudo(); await p.evaluate(() => document.activeElement?.blur()); await abre2('semana'); await abre2('banco'); await confere('08-tudo-conferido'); await espera(`${onde0} 08`, '#c-falta-voce', /^Tudo conferido\. Nada pendente do banco\.$/);
    if (await p.locator('#feito').count()) falha(`${onde0} 08`, 'a confirmação ficou depois de sair da tela');
    // 3. já ensinado: contagens iguais, dia da compra, "você lançou, o banco confirmou", sinal do que entrou
    await abre('demo&banco=ligado', 'semana'); await confere('10-semana-ligado');
    await p.click('[data-a="conta"]'); await espera(`${onde0} 10`, '#wk-moved', /^Academia veio R\$ 4,90 acima do normal\./); await abre2('banco'); await confere('11-do-banco');
    const nF = await contagem('falta'), nA = await contagem('auto'); if (nF !== 5 || nA !== 30) falha(`${onde0} 11`, `esperava 5 e 30; veio ${nF} e ${nA}`);
    await p.click('[data-a="ofmais"][data-t="auto"]'); if ((await p.locator('#l-auto > li').count()) !== nA) falha(`${onde0} 11`, 'a lista aberta não tem o número de linhas do título');
    const L = await p.locator('#l-auto .ln').allInnerTexts().then((a) => a.map((x) => x.replace(/\s+/g, ' ')));
    for (const re of [/PIX RECEBIDO MESMA TITULARIDADE .*\+ R\$ 800,00$/, /PIX ENVIADO MESMA TITULARIDADE .*(?<!\+ )R\$ 800,00$/, /RENDIMENTO POUPANCA .*\+ R\$ 3,21$/, /ESTORNO LOJA EXEMPLO ONLINE .*\+ R\$ 239,90$/, /Farmácia você lançou, o banco confirmou/, /ACADEMIA EXEMPLO FIT conta paga: Academia/]) if (!L.some((x) => re.test(x))) falha(`${onde0} 11`, `linha que devia existir: ${re}`); if (L.some((x) => /pendente|Não é gasto/.test(x)) || !L.some((x) => /PIX ENVIADO MESMA TITULARIDADE não é gasto/.test(x)) || !L.some((x) => /PIX RECEBIDO MESMA TITULARIDADE não entra na conta/.test(x))) falha(`${onde0} 11`, 'nome do que não conta, ou "pendente" na linha'); await espera(`${onde0} 11`, '#c-sozinho', /^O Real já cuidou destes\. Toque se o grupo ou o dia estiver errado\./);
    await confere('12-entrou-sozinho-lista', { alvo: '#c-sozinho' });
    // o dia: PADARIA de segunda, 21, volta para domingo, 20; a linha não pula, a etiqueta some e o valor sai desta semana
    await abre('demo&banco=ligado', 'banco'); await abreLinha('auto', 'PADARIA'); if (!/confira o dia/.test(await p.locator('#l-auto .ln').first().innerText())) falha(`${onde0} 13`, 'gasto de segunda sem "confira o dia"');
    await p.click('.pn [data-n="-1"]'); await passa(); await confere('13-dia-trocado', { alvo: '#c-sozinho' }); await espera(`${onde0} 13`, '#l-auto > li:first-child', /PADARIA EXEMPLO Comer fora · domingo, 20.*domingo, 20 Conta na semana de 14 a 20 dez\./); if (/confira o dia/.test(await p.locator('#l-auto .ln').first().innerText())) falha(`${onde0} 13`, 'a etiqueta ficou depois de o dono escolher o dia');
    await p.locator('.pn .chip', { hasText: 'Compras' }).click(); await passa(); await espera(`${onde0} 13`, '#feito', /^PADARIA EXEMPLO ficou em Compras\. Desfazer$/); await p.click('[data-a="ofdesf"]'); await passa();
    await abreLinha('auto', 'Farmácia'); await p.locator('.pn .chip', { hasText: 'Não é o mesmo' }).click(); await passa(); if ((await contagem('falta')) !== 6) falha(`${onde0} 13`, '"Não é o mesmo" não voltou para Esperam você');
    // busca que chega: mesma contagem em todo lugar
    await abre('demo&banco=ligado', 'bancos'); await confere('14-bancos-ligado', { alvo: '#c-bancos' });
    await espera(`${onde0} 14`, '#c-bancos', /Banco Exemplo ✓ em dia atualizado hoje, 06:00 · 2 contas e 1 cartão.*Banco contado até segunda, 21\/12 Esperam você 5 .*Neste mês o Real resolveu 30 sozinho \(18 viraram lançamento, 12 foram só anotados: conta paga, renda, transferência sua, estorno\) e perguntou 5\./);
    await p.click('[data-a="ofbusca"]'); await p.clock.runFor(100); await espera(`${onde0} 14`, '#toast', /1 entrou sozinho · 2 esperam você/); await espera(`${onde0} 14`, '#c-bancos', /Esperam você 7 /);
    await p.click('[data-a="ofbusca"]'); await p.clock.runFor(100); await espera(`${onde0} 14`, '#toast', /Nada novo no banco\./); await semAviso(`${onde0} 14`);
    await p.click('[data-a="ofsabe"]'); await confere('15-o-que-o-real-sabe', { folha: true }); await espera(`${onde0} 15`, '#sheet .m-body', /a data, o valor, a descrição e um código.*Pluggy.*recebe e guarda do lado dela.*Para o banco parar de enviar.*Esperam você 7 /);
    await p.click('#sheet [data-a="askdel"]'); await p.click('#sheet [data-a="ofapaga"]'); await p.clock.runFor(100); await espera(`${onde0} 15`, '#toast', /Apagado o que veio do banco.*Desfazer/); await espera(`${onde0} 15`, '#c-bancos', /Banco Exemplo ✓ em dia.*Buscar lançamentos desde/);
    await p.click('#toast [data-a="toastact"]'); await p.clock.runFor(100); await espera(`${onde0} 15`, '#c-bancos', /resolveu 31 sozinho/); await semAviso(`${onde0} 15`);
    // ligar de novo: data errada dá erro no campo; "Começar" busca e o que o Real reconhece entra
    await abre('demo&banco=ligado', 'bancos'); await p.click('[data-a="ofsabe"]'); await p.click('#sheet [data-a="askdel"]'); await p.click('#sheet [data-a="ofapaga"]'); await confere('22-bancos-comecar', { alvo: '#c-bancos' });
    await p.fill('#of-ini', '2027-03-01'); await p.click('#c-bancos [type="submit"]'); await espera(`${onde0} 22`, '#c-bancos .ferr', /Informe uma data dos últimos 12 meses, até hoje\./);
    await p.fill('#of-ini', '2026-12-01'); await p.click('#c-bancos [type="submit"]'); await p.clock.runFor(100); await espera(`${onde0} 22`, '#toast', /entraram sozinhos · \d+ esperam você/); await semAviso(`${onde0} 22`);
    await abre('demo&banco=ligado', 'fixas'); await p.locator('[data-a="pagas"]').click(); await p.locator('#c-pagas li', { hasText: 'Academia' }).locator('button.nm').click(); await passa(); await confere('16-contas-acima-do-normal', { alvo: '#c-pagas' }); await espera(`${onde0} 16`, '#main', /Veio R\$ 5 acima do normal/);
    // 4. fechar a semana (D3): na segunda, depois de o banco trazer o domingo; 24 h sem atualização liberam "Fechar assim mesmo"
    await abre('demo&banco=ligado', 'semana', 20); await confere('23-domingo'); await espera(`${onde0} 23`, '#wk-amanha', /^A semana fecha amanhã, depois que o banco trouxer o domingo\.$/);
    // banco são, contado até sábado (?banco=espera): espera sem botão
    await abre('demo&banco=espera', 'semana', 21); if (await p.locator('[data-a="closewk"], [data-a="fechawk"]').count()) falha(`${onde0} 24`, 'dá para fechar na segunda sem o banco ter trazido o domingo'); await espera(`${onde0} 24`, '#wk-espera', /^A semana passada fecha hoje, depois que o banco trouxer o domingo\.$/);
    await abre2('banco'); await respondeTudo(); await abre2('semana'); await confere('24-segunda-esperando'); await espera(`${onde0} 24`, '#wk-close', /^A semana passada fecha hoje Esperando o banco trazer o domingo\. Você não precisa fazer nada\.$/); await espera(`${onde0} 24`, '#of-ate', /contado até sábado, 19\/12\.$/); if (await p.locator('#wk-close button, #of-ruim').count()) falha(`${onde0} 24`, 'a espera normal tem botão ou aviso de banco com problema');
    // autorização vencida (C5-T1): não promete que o domingo chega; diz o que fazer e leva a Do banco
    await abre('demo&banco=vencido', 'semana', 20); await espera(`${onde0} 28`, '#wk-amanha', /^Para fechar, a semana espera o banco voltar\.$/);
    await abre('demo&banco=vencido', 'semana', 21); if (await p.locator('#wk-espera').count()) await espera(`${onde0} 28`, '#wk-espera', /^A semana passada espera o banco voltar\.$/); else falha(`${onde0} 28`, 'faltou a linha pequena com o banco vencido');
    await abre2('banco'); await respondeTudo(); await abre2('semana'); await confere('28-segunda-banco-vencido'); await espera(`${onde0} 28`, '#wk-close', /^A semana passada ainda não fechou O banco parou de enviar\. Renove a ligação para o domingo chegar, ou feche amanhã com o que já tem\. Ver o banco$/);
    if (/Esperando o banco|não precisa fazer nada|precisa de atenção/.test(await texto('#main'))) falha(`${onde0} 28`, 'frase que contradiz o banco vencido'); await p.locator('#wk-close button').click(); await passa(); if (!(await p.locator('#main .of-prob').count())) falha(`${onde0} 28`, '"Ver o banco" não levou ao aviso em Do banco');
    // 24 h sem o domingo (C5-T2): texto curto, dois botões e a escolha de onde sai em um link embaixo
    await abre('demo&banco=espera', 'semana', 22); await confere('25-24h-sem-atualizar'); const at = await espera(`${onde0} 25`, '#wk-close', /^O banco ainda não trouxe o domingo Por enquanto, passou R\$ 160\. Se fechar assim, esta semana não muda\. 1 gasto ainda espera você\. Fechar assim mesmo Esperar mais Escolher de onde sai$/);
    const md = await p.evaluate(() => { const q = (x) => document.querySelector(`#wk-close ${x}`), d = q('.d').getBoundingClientRect(), l = q('.link').getBoundingClientRect(), bs = [...document.querySelectorAll('#wk-close .acts .btn')].map((e) => e.getBoundingClientRect().top); return { linhas: Math.round(d.height / parseFloat(getComputedStyle(q('.d')).lineHeight)), alinhado: Math.abs(d.left - l.left) < 1, alto: l.height, letra: getComputedStyle(q('.link')).fontSize, umaLinha: new Set(bs).size === 1 && bs.length === 2 }; });
    if (md.linhas > 3 || !md.alinhado || md.alto < 44 || md.letra !== '14px' || !md.umaLinha) falha(`${onde0} 25`, `cartão de 24 h: ${JSON.stringify(md)}`);
    await p.click('#wk-close [data-a="ajeita"]'); await passa(); await p.click('[data-a="ajopt"][data-t="zero"]'); await p.click('[data-a="ajok"]'); await passa(); await espera(`${onde0} 25`, '#wk-close', /passou R\$ 160\. Se fechar assim, esta semana não muda\. .*Esperar mais Trocar$/);
    await p.click('[data-a="esperawk"]'); await passa(); if (await p.locator('#wk-close').count()) falha(`${onde0} 25`, '"Esperar mais" deixou o pedido à vista'); await p.click('[data-a="mais"]'); await espera(`${onde0} 25`, '#resto', /A semana passada passou R\$ 160/);
    await abre('demo&banco=espera', 'semana', 22); await p.locator('#wk-close button').first().click(); await p.clock.runFor(100); await espera(`${onde0} 25`, '#toast', /Semana fechada.*Desfazer/); if (await p.locator('#wk-close').count()) falha(`${onde0} 25`, '"Fechar assim mesmo" não fechou'); await semAviso(`${onde0} 25`);
    // banco em dia: fecha, avisando dos gastos dela que esperam; "Ver os 2" leva a Do banco com a lista inteira
    await abre('demo&banco=ligado', 'semana', 22); const av = await espera(`${onde0} 26`, '#wk-close', /^A semana passada passou R\$ 160 2 gastos do banco dessa semana ainda esperam você\. .*Ver os 2 Fechar assim mesmo$/);
    await p.click('#wk-close [data-a="offila"]'); await passa(); if ((await p.locator('#l-falta > li').count()) !== 5) falha(`${onde0} 26`, '"Ver os 2" não abriu a lista inteira');
    // sem banco: fechar segue como sempre, já na segunda, sem espera nem linha do banco
    for (const dia of [21, 22]) { await abre('demo', 'semana', dia); await espera(`${onde0} 27`, '#wk-close', /^A semana passada sobrou R\$ 87 Quer levar para esta semana\?/); if (await p.locator('#of-ate, #wk-espera, #wk-amanha, #of-livre').count()) falha(`${onde0} 27`, 'a demonstração sem banco ganhou linha do banco'); }
    await confere('27-sem-banco');
    // 5. consentimento vencido, erro de busca, chave perto de vencer
    await abre('demo&banco=vencido', 'banco'); await confere('17-do-banco-consentimento-vencido'); await espera(`${onde0} 17`, '#main .of-prob', /^A ligação com o Banco Exemplo venceu em 13 dez\. Renove no Meu Pluggy e confirme no app do banco\. Até lá, lance os gastos à mão\.$/); await p.locator('#main .morebtn').first().click().catch(() => {}); if (/(ontem|hoje|1[3-9]|2\d)( ·|, | confira| R)/.test((await p.locator('#main .ln .s').allInnerTexts()).filter((x) => !/nov/.test(x)).join(' R'))) falha(`${onde0} 17`, 'gasto do banco depois do dia contado'); await espera(`${onde0} 17`, '#main .headline', /contado até sábado, 12\/12\.$/);
    await abre('demo&banco=vencido', 'bancos'); await confere('18-bancos-consentimento-vencido', { alvo: '#c-bancos' }); await espera(`${onde0} 18`, '#c-bancos', /! ligação vencida/);
    await abre('demo&banco=erro', 'bancos'); await confere('19-bancos-erro', { alvo: '#c-bancos' }); await espera(`${onde0} 19`, '#of-berr', /Não foi possível falar com o banco agora/);
    await abre('demo&banco=chave', 'bancos'); await confere('20-bancos-chave-vencendo', { alvo: '#c-bancos' }); await espera(`${onde0} 20`, '#of-chave', /A chave de acesso ao banco vence em 11 jan \(faltam 20 dias\)/);
    // 6. o exemplo da decisão D6: 700 − 310 − 114,90 − 120 = 155,10; os 500,00 ficam fora
    await abre('demo=d6', 'semana'); await p.click('[data-a="conta"]'); await confere('21-d6-conta-da-semana', { alvo: '#conta' });
    const conta = await espera(`${onde0} 21`, '#conta', /Dinheiro da semana R\$ 700,00 Você já gastou − R\$ 310,00 Do banco, esperando você − R\$ 114,90 Separado para 1 plano − R\$ 120,00 Sobram R\$ 155,10 R\$ 500,00 que podem não ser gasto esperam sua resposta, fora da conta\./);
    if (size === 'cel' && th === 'light') linhas.push(`Respostas para zerar "Esperam você" depois das duas primeiras: ${feitas}`, `Conta da semana no exemplo D6: ${conta.slice(0, 330)}`, `24 h sem atualização: ${at}`, `Banco em dia, com gasto esperando: ${av}`);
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
  const reg = [`conferir-of: ${falhas.length ? 'FALHOU' : 'passou'}`, `código conferido: ${hash}`, 'relógio fixo: 22/12/2026 10:00, e 20 e 21/12 nas cenas de fechar (America/Sao_Paulo); banco fictício de web/src/of-tela.js; nenhuma rede além do próprio site',
    `capturas: ${nShots} em shots/open-finance/ (3 tamanhos x 2 temas x ${nShots / 6} cenas); folhas de contato em entregas/open-finance/frontend/contato-{cel,tab,pc}.jpg`,
    'em cada cena: console sem erro, nenhum pedido para fora, sem aviso sobre o conteúdo, nada fixo cobrindo valor ou botão (topo e fim da rolagem), contraste >= 4,5:1, alvo de toque, letra >= 12 px, descrição com HTML como texto',
    'menor contraste medido por cena:', ...Object.entries(medidas).map(([k, v]) => `  ${k}: ${v === 99 ? 'sem texto medido' : `${v.toFixed(2)}:1`}`), ...linhas,
    'não conferido por este roteiro: Pluggy, Supabase e sessão de verdade; celular de verdade; leitor de tela.', ...(falhas.length ? ['FALHAS:', ...falhas.map((f) => `  ${f}`)] : [])].join('\n');
  fs.writeFileSync(path.join(REG, 'conferir-of.txt'), `${reg}\n`); console.log(reg);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
