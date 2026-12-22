// Bia (QA), ordem OF-R2: as correções OF-C01 a OF-C13 seguidas até os totais principais, em sequência de ações, na
// demonstração (?demo&banco). Complementa o reproduzir.cjs (que só repete os 8 casos como eu os achei).
// Uso: npm run build && npx vite preview web --port 4991 &   depois   node entregas/open-finance/qa/conferir-r2.cjs 4991
// Só dados fictícios (o banco de exemplo de web/src/of-tela.js). Relógio fixo em 22/12/2026 10:00 (terça; a semana vai de 21 a 27/12).
// Os números esperados foram calculados à mão antes de rodar; a conta de cada um está em entregas/open-finance/qa/relato-r2.md.
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw; const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const PORT = process.argv[2]; if (!/^\d+$/.test(PORT || '')) { console.error('uso: node entregas/open-finance/qa/conferir-r2.cjs <porta>'); process.exit(2); }
const FOTOS = process.argv[3] || '';
const N = (t) => t.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const linhas = []; let falhas = 0; const diz = (s) => { linhas.push(s); console.log(s); };
const confere = (id, oque, esperado, veio) => { const ok = esperado instanceof RegExp ? esperado.test(veio) : esperado === veio; if (!ok) falhas++; diz(`${ok ? 'passou ' : 'DEFEITO'} ${id} ${oque}\n          esperado: ${esperado}\n          a tela:   ${veio}`); };

(async () => {
  const b = await chromium.launch(); const erros = [];
  const abrir = async (q, v) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }); const p = await c.newPage();
    await p.clock.install({ time: new Date('2026-12-22T10:00:00-03:00') });
    p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/Service Worker registration blocked by Playwright/.test(m.text())) erros.push(`${q}: ${m.text()}`); }); p.on('pageerror', (e) => erros.push(`${q}: ${e.message}`));
    await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.reload(); await p.waitForSelector('#main h1'); await p.clock.runFor(400);
    const s = { c, p, tick: (ms = 100) => p.clock.runFor(ms), txt: async (sel) => N(await p.locator(sel).first().innerText()), go: async (x) => { await p.evaluate((y) => { location.hash = y; }, x); await p.clock.runFor(300); } };
    s.livre = async () => { await s.go('semana'); return (await s.txt('.card.hero')).match(/Livre nesta semana (− )?R\$ ?[\d.,]+/)[0].replace('Livre nesta semana ', '').replace('R$', 'R$ ').replace(/\s+/g, ' '); };
    s.gastoMes = async () => { await s.go('mes'); return (await s.txt('#main')).match(/Gasto do livre até hoje (R\$ [\d.,]+)/)[1]; };
    s.fixas = async () => { await s.go('fixas'); return (await s.txt('#main')).match(/Pago R\$ [\d.,]+ falta R\$ [\d.,]+/)[0]; };
    s.buscar = async () => { await s.go('mes'); await p.click('[data-a="ofbusca"]'); await s.tick(200); await s.tick(9000); };
    s.fecha = async () => { for (let i = 0; i < 3 && (await p.locator('#sheet [role=dialog]').count()); i++) { await p.keyboard.press('Escape'); await s.tick(200); } };
    s.ensinar = async () => { await s.go('semana'); await p.click('[data-a="ofensina"]'); await s.tick(100); await p.click('[data-a="ofdatas"][data-ok="1"]'); await s.tick(100); };
    // responde a pergunta de grupo: pelo botão principal quando ele já sugere o grupo ("É Mercado"), senão pela lista de grupos
    s.grupo = async (id, nome) => { await s.tick(700); const prim = p.locator('#sheet .m-foot .btn.primary').first(); if (nome && (await prim.count()) && N(await prim.innerText()) === `É ${nome}`) await prim.click(); else await p.click(`#sheet [data-a="ofg"][data-id="${id}"]`, { timeout: 3000 }); await s.tick(100); };
    // pula as perguntas que sobram até aparecer o botão de aprovar
    s.ateAprovar = async () => { for (let i = 0; i < 20 && !(await p.locator('#sheet [data-a="ofaprova"]').count()); i++) { await s.tick(700); await p.locator('#sheet [data-a="ofpula"]').first().click(); await s.tick(100); } };
    s.foto = async (nome) => { if (FOTOS) { await s.go('semana'); await p.screenshot({ path: path.join(FOTOS, `${nome}.png`) }); } };
    return s;
  };
  let s;

  // OF-C02: só observando, a fila não desconta do Livre. Sem banco: 679,23 + 80,00 − 293,80 − 385,00 = 80,43.
  s = await abrir('demo', 'semana'); const semBanco = await s.livre(); const gastoSem = await s.gastoMes(); await s.c.close();
  confere('OF-C02', 'sem banco: Livre e gasto do mês', 'R$ 80,43 | R$ 805,10', `${semBanco} | ${gastoSem}`);
  s = await abrir('demo&banco', 'semana'); const obsLivre = await s.livre(); const obsTxt = await s.txt('#of-livre'); const obsGasto = await s.gastoMes(); await s.foto('c02-so-observando');
  confere('OF-C02', 'só observando: Livre igual ao de sem banco, gasto do mês igual', 'R$ 80,43 | R$ 805,10', `${obsLivre} | ${obsGasto}`);
  confere('OF-C02', 'só observando: o que o Real lançaria nesta semana aparece fora da conta', /R\$ 8,90 do banco esperando você aprovar, fora da conta/, obsTxt);
  // Aprovar sem responder nada: entram os reconhecidos. Dezembro: padaria 9,80 + 15,00 + 11,20 + 8,90 = 44,90; posto 150,00;
  // farmácia 34,20 → 229,10. Gasto do mês 805,10 + 229,10 = 1.034,20. Semana: a academia paga a 124,90 (4,90 acima) baixa o
  // livre do mês para 3.003,10 → 678,12; a padaria de 8,90 entra: 678,12 + 80,00 − 302,70 − 385,00 = 70,42.
  await s.ensinar(); await s.ateAprovar(); const botao = await s.txt('#sheet [data-a="ofaprova"]'); await s.p.click('#sheet [data-a="ofaprova"]'); await s.tick(300); await s.fecha(); await s.tick(9000);
  confere('OF-C02', `depois de "${botao}", sem responder pergunta nenhuma: Livre e gasto do mês`, 'R$ 70,42 | R$ 1.034,20', `${await s.livre()} | ${await s.gastoMes()}`);
  await s.c.close();

  // OF-C08: só observando, a resposta ensina e espera; Desfazer do aviso devolve; aprovado, o lote entra inteiro.
  s = await abrir('demo&banco', 'semana'); await s.ensinar(); const n0 = await s.txt('#of-n'); await s.grupo('transporte');
  const aviso = (await s.txt('#sheet .of-feito')).replace(' Desfazer', '');
  confere('OF-C08', 'aviso da resposta "Transporte" (4 iguais)', 'Anotado: Transporte. 4 esperam a sua aprovação; nada entrou ainda.', aviso);
  await s.tick(700); await s.p.click('#sheet [data-a="ofdesf"]'); await s.tick(150); const n1 = await s.txt('#of-n'); const q1 = await s.txt('#of-q');
  confere('OF-C08', 'Desfazer do aviso: volta à mesma pergunta, com o mesmo número', `${n0} | APP TRANSPORTE`, `${n1} | ${/APP TRANSPORTE EXEMPLO/.test(q1) || /APP TRANSPORTE EXEMPLO/.test(await s.txt('#sheet .m-body')) ? 'APP TRANSPORTE' : q1}`);
  await s.grupo('transporte'); await s.grupo('mercado', 'Mercado'); await s.grupo('comida', 'Comer fora'); await s.fecha();
  confere('OF-C08', 'três respostas dadas (9 lançamentos), nada aprovado: Livre e gasto do mês não mudam', 'R$ 80,43 | R$ 805,10', `${await s.livre()} | ${await s.gastoMes()}`);
  // Aprovando: 1.034,20 + transporte de dezembro (23,40 + 15,70 + 31,20 = 70,30) + mercado (212,90 + 164,05 = 376,95)
  // + restaurante (72,00 + 54,90 = 126,90) = 1.608,35. Semana: 70,42. Semana passada: 678,12 − (591,30 + 247,30) = −160,48.
  await s.go('semana'); await s.p.click('[data-a="ofensina"]'); await s.tick(150); if (await s.p.locator('[data-a="ofdatas"][data-ok="1"]').count()) { await s.p.click('[data-a="ofdatas"][data-ok="1"]'); await s.tick(100); } await s.ateAprovar(); await s.p.click('#sheet [data-a="ofaprova"]'); await s.tick(300); await s.fecha(); await s.tick(9000);
  const c08l = await s.livre(); const c08g = await s.gastoMes(); await s.go('semana'); await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(250);
  const passada = (await s.txt('#main')).match(/(Passou|Sobrou|passou|sobrou)[^.]*?R\$ ?[\d.,]+/)?.[0] || (await s.txt('.card.hero')).slice(0, 90);
  confere('OF-C08', 'aprovado: Livre, gasto do mês (igual ao do banco já ensinado)', 'R$ 70,42 | R$ 1.608,35', `${c08l} | ${c08g}`);
  confere('OF-C08', 'aprovado: a semana passada (14 a 20/12) estoura 160,48', /160,48/, passada);
  // Placar: tudo o que chegou está em "resolveu sozinho" ou em "perguntou": 35.
  await s.go('mes'); const placar = await s.txt('#of-placar'); const resta = (await s.txt('#c-bancos')).match(/Para conferir (\d+)/)?.[1];
  confere('OF-C13', 'depois de ensinar e aprovar: resolveu sozinho + perguntou = os 35 que chegaram; 6 seguem para conferir', '35 | 6', `${Number(placar.match(/resolveu (\d+)/)?.[1]) + Number(placar.match(/perguntou (\d+)/)?.[1])} | ${resta}`);
  diz(`informação (achado OF-R2-05, cosmético): o placar diz "${placar}". Os mesmos 35 com a automação já ligada dariam 20 sozinho e 15 perguntados: pelo caminho de "só observar", os 6 que a resposta a um igual resolveu contam como "sozinho".`);
  await s.c.close();

  // OF-C09: desfazer a fixa que o BANCO pagou sozinho volta a não paga. Academia 124,90: pago 2.156,90 − 124,90 = 2.032,00;
  // falta 240,00 + 120,00 = 360,00. Livre do mês volta a 3.008,00 → 679,23; a semana: 679,23 + 80,00 − 302,70 − 385,00 = 71,53.
  s = await abrir('demo&banco=ligado', 'semana'); const c09antes = await s.fixas(); await s.go('semana'); await s.p.click('[data-a="ofabre"]'); await s.tick(100);
  await s.p.locator('#of-lista .li', { hasText: 'ACADEMIA EXEMPLO FIT' }).locator('[data-a="ofundo"]').click(); await s.tick(150); await s.fecha();
  confere('OF-C09', 'desfazer a Academia (paga só pelo banco): Fixas e Livre', 'Pago R$ 2.156,90 falta R$ 240,00 -> Pago R$ 2.032,00 falta R$ 360,00 | R$ 71,53', `${c09antes} -> ${await s.fixas()} | ${await s.livre()}`);
  await s.c.close();

  // OF-C11: apagar à mão um lançamento do banco e buscar de novo: não volta. 70,42 + 8,90 = 79,32. Depois de "Buscar agora"
  // chegam a padaria de 14,30 (entra), a livraria de 89,90 (fila, pesa) e a luz de 296,40 (fila, pesa 56,40):
  // 79,32 − 14,30 − 89,90 − 56,40 = −81,28. Com a padaria de 8,90 (sem apagar) seria −90,18.
  s = await abrir('demo&banco=ligado', 'semana'); const c11a = await s.livre();
  await s.p.locator('#c-ent [data-a="editentry"]', { hasText: 'PADARIA EXEMPLO' }).click(); await s.tick(100); await s.p.click('#sheet [data-a="askdel"]'); await s.tick(700); await s.p.click('#sheet [data-a="delentry"]'); await s.tick(300);
  const c11b = await s.livre(); await s.tick(9000); await s.buscar(); const c11c = await s.livre(); const c11ent = await s.txt('#c-ent'); await s.foto('c11-apagado-e-buscado');
  confere('OF-C11', 'apagar a padaria de 8,90 e buscar de novo: Livre antes, depois de apagar, depois de buscar', 'R$ 70,42 -> R$ 79,32 -> − R$ 81,28', `${c11a} -> ${c11b} -> ${c11c}`);
  confere('OF-C11', 'a padaria de 8,90 não voltou para a lista da semana', false, /R\$ 8,90/.test(c11ent));
  await s.c.close();

  // OF-C04 em sequência: o dono lança pelo arquivo o que está na fila, responde "é o mesmo" e NÃO entra duas vezes (o
  // reproduzir.cjs já cobre); aqui o outro lado: respondendo "não, é outro", os dois ficam, e é isso que a pessoa pediu.
  s = await abrir('demo&banco=ligado', 'mes'); await s.p.setInputFiles('#stmt', { name: 'ficticio.csv', mimeType: 'text/csv', buffer: Buffer.from('08/12/2026;SHOW DE BOLA PNEUS;-320,00') }); await s.tick(300);
  const c04marc = await s.p.locator('#sheet [data-a=impck]').first().getAttribute('aria-checked'); const c04mot = await s.txt('#sheet .m-body');
  confere('OF-C03', 'a linha do arquivo que já está na fila do banco vem desmarcada, com o motivo', 'false | motivo dito', `${c04marc} | ${/o banco já trouxe e está na fila/.test(c04mot) ? 'motivo dito' : c04mot.slice(0, 120)}`);
  await s.c.close();

  // OF-C04 à mão (o reproduzir.cjs faz pelo arquivo): o dono lança R$ 320,00 em 08/12 pelo "+ Lançar"; o item de R$ 320,00 que
  // já esperava na fila vira "É o mesmo que você lançou em 8 dez?". Gasto do mês: 1.608,35 + 320,00 = 1.928,35, uma vez só.
  // Apagando o lançamento à mão ANTES de responder, a pergunta volta a ser a do grupo e o gasto volta a 1.608,35.
  s = await abrir('demo&banco=ligado', 'semana'); await s.p.locator('button.add[data-a="add"]').first().click(); await s.tick(200);
  await s.p.fill('#e-v', '320,00'); await s.p.click('#sheet [data-a="pickg"][data-id="lazer"]'); await s.p.fill('#e-d', '2026-12-08'); await s.p.fill('#e-n', 'pneus'); await s.tick(50); await s.p.click('#sheet button[type=submit]'); await s.tick(400); await s.fecha(); await s.tick(9000);
  const m1 = await s.gastoMes(); await s.p.locator('#c-bancos [data-a="offila"]').click(); await s.tick(150);
  let achou = false; for (let i = 0; i < 8 && !achou; i++) { achou = /SHOW DE BOLA PNEUS/.test(await s.txt('#sheet .m-body')); if (!achou) { await s.tick(700); await s.p.locator('#sheet [data-a="ofpula"]').first().click(); await s.tick(150); } }
  const q4 = achou ? await s.txt('#of-q') : 'não achei o item'; await s.fecha();
  confere('OF-C04', 'lançado à mão depois de o item chegar: gasto do mês e a pergunta do item', 'R$ 1.928,35 | É o mesmo que você lançou em 8 dez?', `${m1} | ${q4}`);
  await s.go('semana'); for (let i = 0; i < 3 && !(await s.p.locator('#c-ent [data-a="editentry"]', { hasText: 'pneus' }).count()); i++) { await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(250); }
  await s.p.locator('#c-ent [data-a="editentry"]', { hasText: 'pneus' }).click(); await s.tick(100); await s.p.click('#sheet [data-a="askdel"]'); await s.tick(700); await s.p.click('#sheet [data-a="delentry"]'); await s.tick(400); await s.tick(9000);
  const m2 = await s.gastoMes(); await s.go('mes'); await s.p.locator('#c-bancos [data-a="offila"]').click(); await s.tick(150);
  achou = false; for (let i = 0; i < 8 && !achou; i++) { achou = /SHOW DE BOLA PNEUS/.test(await s.txt('#sheet .m-body')); if (!achou) { await s.tick(700); await s.p.locator('#sheet [data-a="ofpula"]').first().click(); await s.tick(150); } }
  const q5 = achou ? await s.txt('#of-q') : 'não achei o item'; await s.grupo('lazer', 'Lazer'); await s.fecha();
  confere('OF-C04', 'apagado o lançamento à mão: gasto do mês volta, a pergunta volta a ser a do grupo, e respondida "Lazer" entra uma vez', 'R$ 1.608,35 | pergunta de grupo | R$ 1.928,35', `${m2} | ${/mesmo que você lançou/.test(q5) || !/grupo|é Lazer\?/.test(q5) ? q5 : 'pergunta de grupo'} | ${await s.gastoMes()}`);
  await s.c.close();

  // OF-C13: o contador da fila não recomeça depois de "Deixar para depois".
  s = await abrir('demo&banco=ligado', 'semana'); await s.p.click('[data-a="offila"]'); await s.tick(150); const k0 = await s.txt('#of-n'); await s.tick(700); await s.p.locator('#sheet [data-a="ofpula"]').first().click(); await s.tick(150); const k1 = await s.txt('#of-n');
  confere('OF-C13', 'contador depois de "Deixar para depois"', 'Pergunta 1 de 5 -> Pergunta 2 de 5', `${k0} -> ${k1}`);
  await s.fecha(); await s.go('mes'); const pl = await s.txt('#of-placar'); await s.go('semana'); const cd = await s.txt('#c-of');
  // À mão: 35 chegaram, 5 na fila, 30 resolvidos; 18 lançamentos (19 criados ou casados menos a compra que o estorno desfez) e 12 anotados.
  confere('OF-C13', 'cartão e placar contam o mesmo', '30 | 30 (18 + 12) e perguntou 5', `${cd.match(/(\d+) resolvidos? sozinhos?/)?.[1]} | ${pl.match(/resolveu (\d+)/)?.[1]} (${pl.match(/(\d+) viraram/)?.[1]} + ${pl.match(/(\d+) foram só/)?.[1]}) e perguntou ${pl.match(/perguntou (\d+)/)?.[1]}`);
  // OF-C12: toque duplo em "Deixar para depois" pula uma pergunta só.
  await s.go('semana'); await s.p.click('[data-a="offila"]'); await s.tick(800); const d0 = await s.txt('#of-n'); await s.p.locator('#sheet [data-a="ofpula"]').first().dblclick(); await s.tick(150); const d1 = await s.txt('#of-n');
  confere('OF-C12', 'toque duplo em "Deixar para depois"', 'avança uma', `${d0} -> ${d1}`.replace(/^Pergunta (\d+) de \d+ -> Pergunta (\d+) de \d+$/, (m, a, c) => (Number(c) - Number(a) === 1 ? 'avança uma' : m)));
  await s.fecha();
  // OF-C05: o que a tela diz sobre a Pluggy.
  await s.go('mes'); const bancos = await s.txt('#c-bancos'); await s.p.click('[data-a="ofsabe"]'); await s.tick(150); const sabe = await s.txt('#sheet');
  confere('OF-C05', 'Bancos diz que a Pluggy é empresa de fora e guarda saldo e dados da conta', true, /A Pluggy é uma empresa de fora: ela recebe e guarda do lado dela o que o banco entrega, saldo e dados da conta inclusive/.test(bancos));
  confere('OF-C05', '"O que o Real sabe do banco" diz que apagar aqui não apaga lá e que o nome do Pix fica guardado', 'apagar: sim | nome do Pix: sim', `apagar: ${/não apaga/.test(sabe) ? 'sim' : 'NÃO ACHEI'} | nome do Pix: ${/Pix/.test(sabe) && /nome/.test(sabe) ? 'sim' : 'NÃO ACHEI'}`);
  diz(`informação OF-C05, o texto da folha: "${sabe.slice(0, 700)}"`);
  await s.c.close();

  await b.close();
  let hash = '?'; try { hash = execSync('git rev-parse --short HEAD', { cwd: path.join(__dirname, '../../..') }).toString().trim(); } catch (e) { /* sem git */ }
  diz(`erros ou avisos de console durante os casos: ${erros.length ? erros.join(' | ') : 'nenhum'}`);
  diz(`conferir-r2: ${falhas} conferências com defeito; código conferido: ${hash}; build servido na porta ${PORT}`);
  fs.writeFileSync(path.join(__dirname, `conferir-r2-${hash}.txt`), `${linhas.join('\n')}\n`);
  process.exit(falhas || erros.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
