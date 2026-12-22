// C7 (Bia): o antes e o depois da rodada "calmo" com o MESMO cenário fictício (entregas/calmo/qa/cenario-calmo.json), e as contas dele refeitas à mão.
// Uso: servir o app de depois e o de antes (build da branch open-finance numa cópia: git archive open-finance), e:
//   node scripts/conferir-calmo.cjs <porta depois> <porta antes> <commit antes>
// Grava shots/calmo-final/ (fora do git): <antes|depois>-<cel|tab|pc>-<claro|escuro>-<tela>.png e montagem-<tela>.png (celular);
// e em entregas/calmo/qa/: montagens e folhas em jpg e o resultado, com os dois commits. Sai com 1 se um número não bater,
// se houver erro no console, tela mais larga que a janela, mensagem por cima ou pedido para fora do localhost.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
const [DEP = '4711', ANT = '4712', HANT = '?'] = process.argv.slice(2), RAIZ = path.join(__dirname, '..'), QA = path.join(RAIZ, 'entregas/calmo/qa'), SHOTS = path.join(RAIZ, 'shots/calmo-final');
const DONO = path.join(RAIZ, 'shots/para-o-dono'); // o que o dono abre: sem código de commit nem termo técnico na imagem
fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(DONO, { recursive: true }); const HDEP = execSync('git rev-parse --short HEAD', { cwd: RAIZ }).toString().trim(), C = JSON.parse(fs.readFileSync(path.join(QA, 'cenario-calmo.json')));
const T = (s) => s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/R\$ ?/g, 'R$ ').trim(), SIZES = { cel: [390, 844], tab: [820, 1180], pc: [1280, 800] };
/* Conta à mão (janeiro de 2027, 31 dias; hoje é quarta, 13/01; semana de 11 a 17, inteira no mês):
   mês: 6.200 - contas (1.550 + 93 + 186 + 124 = 1.953) - metas (310 + 62 = 372) = 3.875; por dia 125; semana 7 x 125 = 875
   gastou: 214,30 + 38,50 + 23,90 + 18,00 = 294,70; entrada extra 40; plano da semana 60; banco sem resposta 27,50 + 64,90 = 92,40
   sobra: 875 + 40 - 294,70 - 60 - 92,40 = 467,90; faltam 5 dias (qua a dom): 93,58
   estourada: mais 620,30 -> -152,40 (sobe para 153). Semana que vem: 875 - 100 (plano) = 775; se tirar dela, 622,60
   contas: faltam 186 + 124 = 310; pagas 1.643. metas: (3.100 - 1.240) / 310 = 6 meses, junho; (620 - 310) / 62 = 5, maio; guardado 1.550
   mês até hoje: 254,70 (294,70 - 40) no antes; no depois, com o banco sem resposta, 347,10 -> 348; previsto 13 x 125 = 1.625; 1.625 - 347,10 = 1.277,90; 3.875 - 347,10 = 3.527,90 */
const toca = (...s) => async (p) => { for (const x of s) { await p.waitForTimeout(560); await p.locator(`${x}:visible`).first().click(); } await p.waitForTimeout(300); };
// tela: [nome, título, depois {v, faz, tem}, antes {v, faz, tem}, opções]
const TELAS = [
  ['semana', 'Semana', { v: 'semana', tem: ['Sobram R$ 467 até domingo', 'Dá uns R$ 93 por dia', 'Luz vence amanhã'] }, { v: 'semana', tem: ['Livre nesta semana R$ 467,90', 'R$ 93,58 por dia', 'Gasto R$ 295', 'A conferir R$ 92,40'] }],
  ['semana-conta', 'Semana: a conta aberta', { v: 'semana', faz: toca('[data-a="conta"]'), tem: ['Dinheiro da semana R$ 875,00', 'Entrada extra R$ 40,00', 'Você já gastou − R$ 294,70', 'esperando você − R$ 92,40', 'Separado para 1 plano − R$ 60,00', 'Sobram R$ 467,90', 'segunda, 11 R$ 214,30', 'terça, 12 R$ 56,50', 'hoje, quarta R$ 23,90'] }],
  ['estourada', 'Semana estourada', { v: 'semana', est: 1, tem: ['Passou R$ 153', 'Do banco: 2 esperam você', 'Ver como ajeitar', 'Se deixar assim, o mês fecha R$ 153 abaixo do planejado', 'Luz vence amanhã'] }, { v: 'semana', est: 1, tem: ['− R$ 152,40', 'Gasto R$ 915'] }],
  ['ajeitar', 'Ver como ajeitar', { v: 'semana', est: 1, faz: toca('[data-a="ajeita"]'), tem: ['153'] }],
  ['lancar', 'Lançar', { v: 'semana', faz: toca('[data-a="add"]'), folha: 1, tem: ['entrada extra'] }, { v: 'semana', faz: toca('[data-a="add"]'), folha: 1, tem: [] }],
  ['contas', 'Contas', { v: 'fixas', tem: ['2 de 4 já estão pagas', 'Ainda vão vencer R$ 310', 'Luz amanhã R$ 186', 'Internet dia 20 R$ 124', 'Já pagas (2) · R$ 1.643'] }, { v: 'fixas', tem: ['R$ 1.953,00', 'Pago R$ 1.643,00', 'falta R$ 310,00'] }],
  ['planos', 'Planos', { v: 'planos', tem: ['Você separou R$ 60 para 1 coisa desta semana', 'Semana que vem R$ 100'] }, { v: 'planos', tem: ['Esta semana R$ 60,00', 'Semana de 18 jan R$ 100,00'] }],
  ['metas', 'Metas', { v: 'metas', tem: ['Você já guardou R$ 1.550', 'R$ 310 por mês · previsto para junho', 'R$ 62 por mês · previsto para maio'] }, { v: 'metas', tem: ['chega em jun/27', 'chega em mai/27'] }],
  ['banco', 'Do banco', { v: 'banco', tem: ['contado até terça, 12/01', 'FARMACIA EXEMPLO', 'R$ 64,90', 'segunda, 11 confira o dia R$ 27,50', 'LANCHONETE EXEMPLO', 'R$ 18,00'] }, { v: 'semana', faz: toca('[data-a="offila"]'), folha: 1, tem: [] }],
  ['mes', 'Mês', { v: 'mes', tem: ['Entra no mês R$ 6.200', 'Contas − R$ 1.953', 'Metas − R$ 372', 'Fica para as semanas R$ 3.875', 'Dá uns R$ 875 por semana', 'Até hoje você gastou R$ 348. São R$ 1.277 a menos do que o previsto para o dia 13. Ainda restam R$ 3.527', 'Já conta R$ 93 do banco', 'Já desconta R$ 40 de entrada extra'] }, { v: 'mes', tem: ['Livre no mês R$ 3.875,00', 'até hoje R$ 254,70'] }],
  ['ajustes', 'Ajustes (antes, embaixo do Mês)', { v: 'ajustes', tem: ['ligado · contado até terça, 12/01', 'A semana começa na segunda', 'Cópia de segurança'] }, { v: 'mes', tem: ['Grupos de gasto', 'Aparência', 'Cópia de segurança'] }],
  ['bancos', 'Bancos (antes, embaixo do Mês)', { v: 'bancos', tem: ['Banco contado até terça, 12/01', 'Esperam você 2', 'Buscar agora', 'O que o Real sabe do banco'] }, { v: 'mes', tem: ['Bancos', 'Buscar agora'] }],
];
(async () => {
  const b = await chromium.launch(), falhas = [], linhas = [], feitas = []; let contas = 0;
  const abre = async (porta, size, th, l, onde) => {
    const [w, h] = SIZES[size], c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: th === 'escuro' ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
    await c.route('**/*', (r) => (/^https?:\/\/localhost[:/]/.test(r.request().url()) ? r.continue() : (falhas.push(`${onde}: pedido para fora: ${new URL(r.request().url()).host}`), r.abort())));
    const p = await c.newPage(); p.on('pageerror', (e) => falhas.push(`${onde}: erro: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error') falhas.push(`${onde}: console: ${m.text()}`); });
    await p.clock.install({ time: new Date(`${C.hoje}T10:00:00-03:00`) }); await p.goto(`http://localhost:${porta}/?demo#${l.v}`); await p.waitForSelector('#main h1', { state: 'attached' }); await p.evaluate(() => document.fonts.ready);
    const d = structuredClone(C.docs); if (l.est) d['m-2027-01'].entries.push(C.estouro); await p.evaluate((x) => window.__realDemo.cru(x), d); await p.waitForTimeout(400); return [c, p, w, h];
  };
  const tem = (t, xs, onde) => xs.forEach((x) => { contas++; if (!t.includes(x)) falhas.push(`${onde}: não achei "${x}"`); });
  for (const size of Object.keys(SIZES)) for (const th of ['claro', 'escuro']) for (const [nome, , dep, ant] of TELAS) for (const [q, l, porta] of [['antes', ant, ANT], ['depois', dep, DEP]]) { if (!l) continue;
    const onde = `${q} ${size} ${th} ${nome}`, [c, p, w, h] = await abre(porta, size, th, l, onde);
    try { if (l.faz) await l.faz(p); const t = T(await p.locator(l.folha ? '#sheet' : '#main').innerText()); tem(t, l.tem, onde); if (size === 'cel' && th === 'claro') linhas.push(`[${q}] ${nome}: ${t}`);
      if (await p.locator('#toast:not([hidden])').count()) falhas.push(`${onde}: mensagem por cima`);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth); if (sw > w + 1) falhas.push(`${onde}: tela de ${sw} px em ${w}`);
      if (!l.folha) { const alt = Math.max(h, await p.evaluate(() => document.documentElement.scrollHeight)); await p.setViewportSize({ width: w, height: alt }); await p.waitForTimeout(100); }
      const f = `${q}-${size}-${th}-${nome}.png`; await p.screenshot({ path: path.join(SHOTS, f) }); feitas.push(f);
    } catch (e) { falhas.push(`${onde}: não chegou à tela: ${e.message.split('\n')[0]}`); } await c.close(); }
  // as duas saídas de "Ver como ajeitar" e o efeito na semana que vem
  for (const [op, vem] of [['next', '622'], ['zero', '775']]) { const onde = `ajeitar ${op}`, [c, p] = await abre(DEP, 'cel', 'claro', { v: 'semana', est: 1 }, onde);
    try { await toca('[data-a="ajeita"]')(p); const r = p.locator(`#main [data-a="ajopt"][data-t="${op}"]`); if (await r.count()) await r.first().click(); else falhas.push(`${onde}: opção não encontrada`);
      await toca('[data-a="ajok"]')(p); const s = T(await p.locator('#main').innerText()); await p.waitForTimeout(700); await toca('[data-a="go"][data-v="semanas"]', '[data-a="verwk"][data-k="2027-01-18"]')(p); const t = T(await p.locator('#main').innerText()); tem(t, [`R$ ${vem}`], onde); linhas.push(`[depois] ${onde}: ${s.slice(0, 260)} || semana que vem: ${t.slice(0, 260)}`); } catch (e) { falhas.push(`${onde}: ${e.message.split('\n')[0]}`); } await c.close(); }
  // montagens de celular (antes | depois, claro e escuro) e folhas de contato
  const c = await b.newContext({ deviceScaleFactor: 1.5 }), p = await c.newPage(), pag = async (saidas, titulo, itens, lw, col, interno = false) => { const tmp = path.join(SHOTS, '_m.html');
    fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:20px;width:max-content;background:#d9d6cf;color:#111;font:14px/1.3 sans-serif"><h1 style="font-size:20px;margin:0 0 4px">${titulo}</h1><p style="margin:0 0 14px">Dados inventados.${interno ? ` Antes: ${HANT}. Depois: ${HDEP}.` : ''}</p><div style="display:grid;grid-template-columns:repeat(${col},${lw}px);gap:18px;align-items:start">${itens.map(([f, l]) => `<figure style="margin:0"><figcaption style="height:24px"><b>${l}</b></figcaption><img src="file://${path.join(SHOTS, f)}" style="width:${lw}px;display:block;border-radius:10px"></figure>`).join('')}</div>`);
    await p.goto('file://' + tmp); const v = await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))).then(() => [...document.images].filter((i) => !i.naturalWidth).length)); if (v) falhas.push(`${titulo}: ${v} imagem(ns) sem carregar`);
    for (const s of saidas) await p.screenshot({ path: s, fullPage: true, ...(s.endsWith('.jpg') ? { type: 'jpeg', quality: 80 } : {}) }); fs.rmSync(tmp); };
  for (const [nome, tit, , ant] of TELAS) if (ant) await pag([path.join(SHOTS, `montagem-${nome}.png`), path.join(QA, `montagem-${nome}.jpg`), path.join(DONO, `montagem-${nome}.png`)], tit, ['claro', 'escuro'].flatMap((th) => [[`antes-cel-${th}-${nome}.png`, `Antes (${th})`], [`depois-cel-${th}-${nome}.png`, `Depois (${th})`]]), 340, 4);
  for (const size of Object.keys(SIZES)) for (const th of ['claro', 'escuro']) await pag([path.join(QA, `folha-${size}-${th}.jpg`)], `${SIZES[size][0]} px, ${th}`, feitas.filter((f) => f.includes(`-${size}-${th}-`)).map((f) => [f, f.replace(`-${size}-${th}-`, ': ').replace('.png', '')]), { cel: 220, tab: 300, pc: 460 }[size], size === 'pc' ? 4 : 6, true);
  await b.close();
  const txt = [`conferir-calmo.cjs · antes ${HANT} · depois ${HDEP} · ${new Date().toISOString()}`, `${feitas.length} capturas, ${contas} conferências de texto e número`, falhas.length ? `FALHAS (${falhas.length}):\n  ${falhas.join('\n  ')}` : 'FALHAS: nenhuma', '', 'Texto lido no celular, claro:', ...linhas].join('\n');
  fs.writeFileSync(path.join(QA, `conferir-calmo-${HDEP}.txt`), txt + '\n'); console.log(txt.split('\nTexto lido')[0]); process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error('FALHOU:', e); process.exit(1); });
