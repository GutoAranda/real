// Bia (QA), etapa Open Finance: os defeitos que reproduzi na demonstração, um caso por defeito, prontos para virar teste.
// Uso: npm run build && npx vite preview web --port 4980 &   depois   node entregas/open-finance/qa/reproduzir.cjs 4980
// Cada caso diz o que a tela mostra e o que deveria mostrar. Sai com código 1 enquanto houver caso falhando ("pronto quando": sai com 0).
// Só dados fictícios (o banco de exemplo de web/src/of-tela.js). Relógio fixo em 22/12/2026 10:00, America/Sao_Paulo. Não altera nada no repositório
// além de gravar a própria saída em entregas/open-finance/qa/reproduzir-<commit>.txt.
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw; const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const PORT = process.argv[2]; if (!/^\d+$/.test(PORT || '')) { console.error('uso: node entregas/open-finance/qa/reproduzir.cjs <porta>'); process.exit(2); }
const N = (t) => t.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const linhas = []; let falhas = 0; const diz = (s) => { linhas.push(s); console.log(s); };
const caso = (id, nome, ok, veio, devia) => { if (!ok) falhas++; diz(`${ok ? 'passou ' : 'DEFEITO'} ${id} ${nome}\n          a tela mostra: ${veio}\n          deveria:       ${devia}`); };

(async () => {
  const b = await chromium.launch(); const erros = [];
  const abrir = async (q, v) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }); const p = await c.newPage();
    await p.clock.install({ time: new Date('2026-12-22T10:00:00-03:00') });
    p.on('console', (m) => { if (m.type() === 'error') erros.push(`${q}: ${m.text()}`); }); p.on('pageerror', (e) => erros.push(`${q}: ${e.message}`));
    await p.goto(`http://localhost:${PORT}/?${q}#${v}`); await p.reload(); await p.waitForSelector('#main h1'); await p.clock.runFor(400);
    const s = { c, p, tick: (ms = 100) => p.clock.runFor(ms), txt: async (sel) => N(await p.locator(sel).first().innerText()), go: async (x) => { await p.evaluate((y) => { location.hash = y; }, x); await p.clock.runFor(300); } };
    s.livre = async () => { await s.go('semana'); return (await s.txt('.card.hero')).match(/Livre nesta semana (− )?R\$ ?[\d.,]+/)[0].replace('R$', 'R$ ').replace(/\s+/g, ' '); };
    s.gastoMes = async () => { await s.go('mes'); return (await s.txt('#main')).match(/Gasto do livre até hoje (R\$ [\d.,]+)/)[1]; };
    s.buscar = async () => { await s.go('mes'); await p.click('[data-a="ofbusca"]'); await s.tick(200); const t = (await p.locator('#toast').isHidden()) ? '' : await s.txt('#toast'); await s.tick(9000); return t; };
    s.arquivo = async (csv) => { await s.go('mes'); await p.setInputFiles('#stmt', { name: 'ficticio.csv', mimeType: 'text/csv', buffer: Buffer.from(csv.join('\n')) }); await s.tick(300); };
    s.fila = async (re) => { await s.go('semana'); await p.click('[data-a="offila"]'); await s.tick(100); for (let i = 0; i < 12 && (await p.locator('#of-q').count()); i++) { if (re.test(await s.txt('#sheet .m-body'))) return true; await p.locator('#sheet .m-foot .btn', { hasText: 'Deixar para depois' }).click(); await s.tick(80); } return false; };
    s.fecha = async () => { for (let i = 0; i < 3 && (await p.locator('#sheet [role=dialog]').count()); i++) { await p.keyboard.press('Escape'); await s.tick(200); } };
    return s;
  };
  let s;

  // B1. Fixa com valor diferente, esperando na fila, sai inteira do Livre (os R$ 240,00 da fixa já estão em Fixas).
  s = await abrir('demo&banco=ligado', 'semana'); await s.buscar();
  const b1antes = await s.livre(); const conf = (await s.txt('.card.hero')).match(/A conferir R\$ [\d.,]+/)?.[0];
  await s.fila(/É a fixa Luz e internet/); await s.p.locator('#sheet .m-foot .btn', { hasText: 'só neste mês' }).click(); await s.tick(100); await s.fecha();
  const b1depois = await s.livre();
  caso('B1', 'fixa com valor diferente na fila conta em dobro no Livre', !/330,18/.test(b1antes), `${b1antes} (${conf}); depois de responder "É, só neste mês": ${b1depois}`,
    'antes da resposta, no máximo a diferença de R$ 56,40 pesa (como já é com o planejado): Livre − R$ 90,18; nunca os R$ 296,40 inteiros');
  await s.c.close();

  // B2. Com o banco ligado, o arquivo do mesmo período marca para lançar o que o banco já disse que não é gasto e o que está na fila.
  s = await abrir('demo&banco=ligado', 'mes'); const b2antes = await s.gastoMes();
  await s.arquivo(['22/12/2026;CAFE NOVO EXEMPLO;-12,00', '21/12/2026;PADARIA EXEMPLO;-8,90', '16/12/2026;PIX ENVIADO MESMA TITULARIDADE;-800,00', '13/12/2026;PAGAMENTO FATURA CARTAO EXEMPLO;-1830,55', '08/12/2026;SHOW DE BOLA PNEUS;-320,00']);
  const b2botao = await s.txt('#sheet [data-a=impgo]'); await s.p.click('#sheet [data-a=impgo]'); await s.tick(300); const b2depois = await s.gastoMes();
  caso('B2', 'extrato por arquivo com o banco ligado', /Lançar 1 item · R\$ 12,00/.test(b2botao), `botão "${b2botao}"; gasto do mês ${b2antes} -> ${b2depois}`,
    'só o café de R$ 12,00 vem marcado (botão "Lançar 1 item · R$ 12,00"; gasto do mês R$ 1.620,35): a transferência e a fatura o banco já anotou como não gasto, e o de R$ 320,00 está na fila');
  await s.c.close();

  // B3. Item na fila; o dono lança o mesmo gasto (à mão ou por arquivo); ao responder a fila, entra de novo.
  // (Alterado pelo Rafa na OF-C04: depois da correção do B2 a linha do arquivo que já está na fila do banco vem DESMARCADA, com o
  // motivo; para reproduzir o B3 pelo arquivo é preciso marcar a linha à mão antes de "Lançar". O critério do caso não mudou.)
  s = await abrir('demo&banco=ligado', 'mes'); await s.arquivo(['08/12/2026;SHOW DE BOLA PNEUS;-320,00']);
  if ((await s.p.locator('#sheet [data-a=impck]').first().getAttribute('aria-checked')) !== 'true') { await s.p.locator('#sheet [data-a=impck]').first().click(); await s.tick(50); }
  await s.p.click('#sheet [data-a=impgo]'); await s.tick(300);
  const b3antes = await s.gastoMes(); await s.fila(/SHOW DE BOLA PNEUS/); const b3q = await s.txt('#of-q');
  // (Alterado pelo Rafa na OF-C04: com a pergunta "É o mesmo que você lançou?" não há mais o grupo Lazer para tocar; o roteiro responde "É o mesmo".)
  if (await s.p.locator('#sheet [data-a="ofg"][data-id="lazer"]').count()) await s.p.click('#sheet [data-a="ofg"][data-id="lazer"]'); else await s.p.locator('#sheet .m-foot .btn.primary').first().click();
  await s.tick(100); await s.fecha(); const b3depois = await s.gastoMes();
  caso('B3', 'a fila não reexamina o que foi lançado depois que o item chegou', b3antes === b3depois || /mesmo que você lançou/.test(b3q), `pergunta "${b3q}"; gasto do mês ${b3antes} -> ${b3depois} (R$ 320,00 duas vezes)`,
    'a pergunta vira "É o mesmo que você lançou em 8 dez?" e, sendo o mesmo, o gasto do mês fica em R$ 1.928,35');
  await s.c.close();

  // B4. Só observando: a resposta diz "4 lançados", o cartão diz "nenhum entrou", e 1 dos 4 entrou de verdade.
  s = await abrir('demo&banco', 'semana'); await s.p.click('[data-a="ofensina"]'); await s.tick(100); await s.p.click('[data-a="ofdatas"][data-ok="1"]'); await s.tick(100);
  await s.p.click('#sheet [data-a="ofg"][data-id="transporte"]'); await s.tick(100); const b4feito = await s.txt('#sheet .of-feito'); await s.fecha();
  const b4card = (await s.txt('#c-of .lead')).slice(0, 110); await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(150); await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(150); await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(150); await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(200);
  const b4ent = await s.txt('#c-ent'); const entrou = /APP TRANSPORTE EXEMPLO do banco/.test(b4ent);
  caso('B4', 'só observando: o que a resposta e o cartão dizem não é o que aconteceu', !entrou || !/nenhum entrou/.test(b4card), `aviso "${b4feito.replace(' Desfazer', '')}"; cartão "${b4card}…"; na semana de 23 a 29 nov: ${entrou ? 'APP TRANSPORTE EXEMPLO, R$ 18,90, já lançado, marcado "do banco"' : 'nada'}`,
    'ou nada entra antes de aprovar (e o aviso diz "4 esperam a sua aprovação"), ou os 4 entram e o cartão conta os que entraram');
  await s.c.close();

  // B5. Desfazer o reconhecimento de uma fixa que o dono já tinha marcado como paga tira a marca do dono.
  s = await abrir('demo', 'fixas'); const b5semBanco = (await s.txt('#main')).match(/Pago R\$ [\d.,]+ falta R\$ [\d.,]+/)[0]; await s.c.close();
  s = await abrir('demo&banco=ligado', 'semana'); await s.p.click('[data-a="ofabre"]'); await s.tick(100);
  for (const nome of ['ALUGUEL IMOBILIARIA EXEMPLO', 'MUSICA STREAM EXEMPLO']) { await s.p.locator('#of-lista .li', { hasText: nome }).locator('[data-a="ofundo"]').click(); await s.tick(100); }
  await s.go('fixas'); const b5 = await s.txt('#main'); const b5pago = b5.match(/Pago R\$ [\d.,]+ falta R\$ [\d.,]+/)[0];
  caso('B5', 'desfazer a fixa reconhecida apaga a marca de paga que o dono tinha posto à mão', /✓ Aluguel/.test(b5) && /✓ Música/.test(b5), `sem banco: "${b5semBanco}" (Aluguel e Música pagos à mão). Com banco, depois de desfazer os dois: "${b5pago}", Aluguel e Música sem a marca`,
    'desfazer devolve a fixa ao que era antes do banco: Aluguel e Música seguem pagos (Pago R$ 2.156,90, falta R$ 240,00)');
  await s.c.close();

  // A1. Autorização vencida: "Buscar agora" responde "Nada novo no banco." sem ter lido o banco.
  s = await abrir('demo&banco=vencido', 'mes'); const a1 = await s.buscar();
  caso('A1', 'autorização vencida e "Buscar agora"', !/Nada novo no banco/.test(a1), `aviso "${a1}"`, 'o aviso diz que o banco não foi lido porque a autorização venceu, e o que fazer');
  await s.c.close();

  // A2. Editar um lançamento que veio do banco (só o grupo) apaga a ligação: some a marca, o Desfazer e o item da lista "Do banco".
  s = await abrir('demo&banco=ligado', 'semana'); const a2antes = await s.txt('#c-of .of-sum');
  await s.p.locator('#c-ent [data-a="editentry"]', { hasText: 'PADARIA EXEMPLO' }).click(); await s.tick(100); await s.p.locator('#sheet .chip', { hasText: 'Mercado' }).first().click(); await s.tick(50); await s.p.click('#sheet button[type=submit]'); await s.tick(300);
  const a2linha = (await s.txt('#c-ent')).match(/PADARIA EXEMPLO.*?R\$ 8,90/)[0]; const a2depois = await s.txt('#c-of .of-sum');
  caso('A2', 'editar um lançamento do banco apaga a ligação com o banco', /do banco/.test(a2linha), `linha "${a2linha}"; cartão "${a2antes.slice(0, 21)}" -> "${a2depois.slice(0, 21)}"`, 'a linha segue "do banco" e "pendente", com o grupo novo; o cartão segue com 29');
  await s.c.close();

  // A3. Toque duplo no botão principal responde duas perguntas (a segunda sem ser lida), quando o botão cai no mesmo lugar.
  s = await abrir('demo&banco', 'semana'); await s.p.click('[data-a="ofensina"]'); await s.tick(100); await s.p.click('[data-a="ofdatas"][data-ok="1"]'); await s.tick(100);
  await s.p.click('#sheet [data-a="ofg"][data-id="transporte"]'); await s.tick(100); const a3antes = await s.txt('#of-n');
  await s.p.locator('#sheet .m-foot .btn.primary').first().dblclick(); await s.tick(100); const a3depois = await s.txt('#of-n'); const a3feito = await s.txt('#sheet .of-feito');
  caso('A3', 'toque duplo na resposta responde também a pergunta seguinte', /Pergunta 3 de 9/.test(a3depois), `${a3antes} -> ${a3depois}; último aviso "${a3feito.replace(' Desfazer', '')}" (a pergunta 3, do restaurante, foi respondida sem aparecer)`, 'depois do toque duplo em "É Mercado" a tela está na pergunta 3 de 9, sem resposta');
  await s.c.close();

  // Para a decisão pendente da anomalia D4 (não é caso novo): o valor da semana já fechada muda quando a fixa é respondida.
  s = await abrir('demo&banco=ligado', 'semana'); await s.buscar(); await s.go('semana'); await s.p.click('[data-a="closewk"]'); await s.tick(150);
  await s.p.locator('#sheet label, #sheet [role=radio], #sheet .opt', { hasText: 'Levar para a próxima semana' }).first().click(); await s.tick(50); await s.p.click('#sheet button[type=submit]'); await s.tick(300); await s.fecha(); await s.tick(9000);
  const d4a = (await s.txt('.card.hero')).match(/Valor da semana R\$ [\d.,]+/)[0]; await s.fila(/É a fixa Luz e internet/); await s.p.locator('#sheet .m-foot .btn', { hasText: 'só neste mês' }).click(); await s.tick(100); await s.fecha();
  const d4b = (await s.txt('.card.hero')).match(/Valor da semana R\$ [\d.,]+/)[0]; await s.p.click('[data-a="wk"][data-n="-7"]'); await s.tick(200); const d4c = (await s.txt('#main')).match(/Fechada em[^.]*\.[^.]*\./)?.[0] || '';
  diz(`informação D4 (espera decisão): semana passada fechada levando R$ 160,48; depois de responder a fixa de R$ 296,40: "${d4a}" -> "${d4b}" nesta semana; a semana fechada passa a dizer "${d4c}"`);
  await s.c.close();

  await b.close();
  let hash = '?'; try { hash = execSync('git rev-parse --short HEAD', { cwd: path.join(__dirname, '../../..') }).toString().trim(); } catch (e) { /* sem git */ }
  diz(`erros de console ou de página durante os casos: ${erros.length ? erros.join(' | ') : 'nenhum'}`);
  diz(`reproduzir: ${falhas} de 8 casos com defeito; código conferido: ${hash}; build servido na porta ${PORT}`);
  fs.writeFileSync(path.join(__dirname, `reproduzir-${hash}.txt`), `${linhas.join('\n')}\n`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
