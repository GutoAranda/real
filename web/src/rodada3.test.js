// Rodada 3 (ordens B3, B4 e B6). Só dados fictícios: nomes, lojas e valores inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dateRange, dateInRange, ymInRange, fileProblem, MAX_FILE, monthDocId, mergeDoc, stampDoc, sameDoc, goalEta, goalDeposit, closeWeek, MAX_MONEY, mapTomb } from './logic.js';
import { parseCsv, parseOfx, prepare, importPlan, classify, ruleKey, aliasKey, personTransfer, listRules, removeRule, clearRules, setRule, learnAll, tidyRules, matchFixed } from './extrato.js';
import { exportarTudo, restaurar, conferirDoc } from './backup.js';

const HOJE = '2026-12-21';

/* ---------- B3 (a): data fora da faixa que a folha de lançamento aceita ---------- */

test('faixa de datas: uma regra só, a mesma da folha de lançamento (5 anos para trás e para a frente)', () => {
  assert.deepEqual(dateRange(HOJE), { min: '2021-01-01', max: '2031-12-31' });
  assert.deepEqual(dateRange(HOJE, 30), { min: '2021-01-01', max: '2056-12-31' }); // prazo de meta
  for (const [d, ok] of [['2021-01-01', true], ['2020-12-31', false], ['2031-12-31', true], ['2032-01-01', false], ['2026-02-30', false], ['', false], [null, false]]) assert.equal(dateInRange(d, HOJE), ok, String(d));
  // Mês da primeira parcela (ou "vale a partir de") de uma fixa: até 35 anos para trás (420 parcelas) e 5 para a frente.
  for (const [ym, ok] of [['2026-12', true], ['1991-01', true], ['1990-12', false], ['2031-12', true], ['2032-01', false], ['0001-01', false], ['9999-12', false], ['2026-13', false]]) assert.equal(ymInRange(ym, HOJE), ok, ym);
});

test('extrato: data fora da faixa vira linha "não entra" com o motivo, e nenhum mês fora da faixa é criado', () => {
  const csv = ['Data;Descrição;Valor', '21/12/2026;Padaria Exemplo;-18,50', '21/12/2062;Mercado Ficticio;-40,00', '21/12/1998;Loja Inventada;-30,00', '21/12/26;Farmacia Exemplo;-12,00', '31/12/2031;Posto Exemplo;-50,00', '01/01/2032;Posto Exemplo;-51,00'].join('\n');
  const prep = prepare(parseCsv(csv), [], {}, { today: HOJE });
  assert.deepEqual(prep.map((r) => [r.d, !!r.invalida, r.on]), [['2026-12-21', false, true], [null, true, false], [null, true, false], ['2026-12-21', false, true], ['2031-12-31', false, true], [null, true, false]]);
  assert.equal(prep[1].invalida, 'Data fora da faixa aceita (2021 a 2031): 21/12/2062');
  assert.match(prep[2].invalida, /2021 a 2031\): 21\/12\/1998$/);
  // Mesmo que alguém marque a linha à força, ela não vira lançamento nem documento de mês.
  let n = 0; const plan = importPlan(prep.map((r) => ({ ...r, on: true })), { groups: ['outros'], newId: () => `x${++n}`, today: HOJE });
  assert.deepEqual([...new Set(plan.entries.map((e) => monthDocId(e.d)))].sort(), ['m-2026-12', 'm-2031-12']);
  // E a segunda trava: linha com data válida mas fora da faixa, vinda direto para importPlan, também não entra.
  const cru = [{ d: '2062-12-21', v: 40, dir: 'out', desc: 'Mercado Ficticio', g: 'outros', on: true }, { d: '1998-12-21', v: 30, dir: 'out', desc: 'Loja Inventada', g: 'outros', on: true }];
  assert.deepEqual(importPlan(cru, { groups: ['outros'], newId: () => 'y', today: HOJE }).entries, []);
  // OFX: mesma regra.
  const ofx = '<OFX><STMTTRN><DTPOSTED>20621221<TRNAMT>-10.00<MEMO>Mercado Ficticio</STMTTRN><STMTTRN><DTPOSTED>20261221<TRNAMT>-12.00<MEMO>Feira Exemplo</STMTTRN></OFX>';
  assert.deepEqual(prepare(parseOfx(ofx), [], {}, { today: HOJE }).map((r) => [r.d, !!r.invalida]), [[null, true], ['2026-12-21', false]]);
});

/* ---------- B3 (b): CSV sem cabeçalho e CSV com Débito e Crédito ---------- */

test('extrato CSV sem linha de cabeçalho (data;descrição;valor)', () => {
  const rows = parseCsv(['20/12/2026;Padaria Exemplo;-18,50', '21/12/2026;Salario Ficticio;3.100,00', '21/12/2026;"Mercado; Loja 2";-40,00'].join('\n'));
  assert.deepEqual(rows, [{ d: '2026-12-20', desc: 'Padaria Exemplo', v: 18.5, dir: 'out' }, { d: '2026-12-21', desc: 'Salario Ficticio', v: 3100, dir: 'in' }, { d: '2026-12-21', desc: 'Mercado; Loja 2', v: 40, dir: 'out' }]);
  // Outra ordem de colunas e vírgula como separador; sem negativo nenhum, positivo é gasto (fatura).
  assert.deepEqual(parseCsv('2026-12-20,18.50,Padaria Exemplo\n2026-12-21,7.00,Cafe Inventado\n').map((r) => [r.d, r.v, r.dir, r.desc]), [['2026-12-20', 18.5, 'out', 'Padaria Exemplo'], ['2026-12-21', 7, 'out', 'Cafe Inventado']]);
  // Cabeçalho com nomes que o Real não conhece: a linha de título é ignorada e o resto é lido pelo conteúdo.
  assert.deepEqual(parseCsv('Dt. Mov.;Hist.;Vlr\n20/12/2026;Padaria Exemplo;-18,50\n').map((r) => [r.d, r.v, r.dir]), [['2026-12-20', 18.5, 'out']]);
  // Texto que não é extrato continua não virando nada.
  assert.deepEqual(parseCsv('nada aqui'), []); assert.deepEqual(parseCsv('a;b;c\nd;e;f'), []);
});

test('extrato CSV com colunas Débito e Crédito separadas', () => {
  const rows = parseCsv(['Data;Histórico;Débito;Crédito', '20/12/2026;Padaria Exemplo;18,50;', '21/12/2026;Salario Ficticio;;3.100,00', '21/12/2026;Tarifa Inventada;-4,90;0,00', '21/12/2026;Saldo do dia;;500,00', '22/12/2026;Linha Dupla;1,00;2,00', '22/12/2026;Sem Nada;;'].join('\n'));
  assert.deepEqual(rows.map((r) => [r.d, r.v, r.dir, r.desc, r.invalida ?? '']), [
    ['2026-12-20', 18.5, 'out', 'Padaria Exemplo', ''], ['2026-12-21', 3100, 'in', 'Salario Ficticio', ''], ['2026-12-21', 4.9, 'out', 'Tarifa Inventada', ''],
    ['2026-12-22', 0, 'out', 'Linha Dupla', 'Débito e crédito na mesma linha'], ['2026-12-22', 0, 'out', 'Sem Nada', 'Linha sem valor'],
  ]);
});

/* ---------- B3 (c): linha descartada entra na contagem de "com problema" ---------- */

test('extrato: aspa sem fechar, valor em texto, vazio ou zero aparecem como linha com problema (não somem)', () => {
  const rows = parseCsv(['Data;Descrição;Valor', '20/12/2026;Padaria Exemplo;-18,50', '20/12/2026;"Mercado Ficticio;-40,00', '20/12/2026;Loja Inventada;quarenta', '20/12/2026;Farmacia Exemplo;', '20/12/2026;Posto Exemplo;0,00', ';Total;-58,50', '20/12/2026;Saldo do dia;500,00'].join('\n'));
  assert.deepEqual(rows.map((r) => r.invalida ?? ''), ['', 'Aspas sem fechar na linha', 'Valor que não deu para ler', 'Linha sem valor', 'Valor zero']);
  const prep = prepare(rows, [], {}, { today: HOJE });
  assert.equal(prep.filter((r) => r.invalida).length, 4, 'as quatro entram na contagem de "com problema"');
  assert.ok(prep.filter((r) => r.invalida).every((r) => r.on === false));
  assert.equal(importPlan(prep.map((r) => ({ ...r, on: true })), { groups: ['outros'], newId: () => 'z', today: HOJE }).entries.length, 1);
  // OFX: valor zero ou ilegível também aparece.
  const ofx = '<OFX><STMTTRN><DTPOSTED>20261221<TRNAMT>0.00<MEMO>Tarifa Inventada</STMTTRN><STMTTRN><DTPOSTED>20261221<TRNAMT>abc<MEMO>Loja Inventada</STMTTRN><STMTTRN><DTPOSTED>20261221<TRNAMT>-12.00<MEMO>Feira Exemplo</STMTTRN></OFX>';
  assert.deepEqual(parseOfx(ofx).map((r) => r.invalida ?? ''), ['Valor zero', 'Valor que não deu para ler', '']);
});

/* ---------- B3 (d): arquivo grande demais ---------- */

test('arquivo de extrato ou de cópia acima de 10 MB é recusado com mensagem clara', () => {
  assert.equal(MAX_FILE, 10 * 1024 * 1024);
  assert.equal(fileProblem(MAX_FILE, 'extrato'), ''); assert.equal(fileProblem(1, 'copia'), '');
  assert.equal(fileProblem(MAX_FILE + 1, 'extrato'), 'Esse arquivo tem 10,1 MB e o Real lê extrato de até 10 MB. Exporte do banco um período menor.');
  assert.equal(fileProblem(25 * 1024 * 1024, 'copia'), 'Esse arquivo tem 25 MB e uma cópia do Real não passa de 10 MB. Confira se é o arquivo certo.');
  assert.match(fileProblem(NaN, 'extrato'), /não deu para ler/i);
  assert.equal(restaurar('x'.repeat(MAX_FILE + 1)).ok, false); assert.match(restaurar('x'.repeat(MAX_FILE + 1)).erro, /10 MB/);
});

/* ---------- B4 (a): esquecer não guarda o texto ---------- */

test('esquecer: a marca é um hash curto com a data; o texto da chave some de cfg e da cópia exportada', () => {
  const regras = { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte' };
  const sem = removeRule(regras, 'padaria exemplo', HOJE), marca = mapTomb('padaria exemplo');
  assert.match(marca, /^#[0-9a-f]{8}$/);
  assert.deepEqual(sem, { 'posto exemplo': 'transporte', [marca]: HOJE }); assert.deepEqual(regras, { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte' });
  assert.deepEqual(listRules(sem), [{ key: 'posto exemplo', g: 'transporte' }], 'a marca não aparece na lista');
  assert.equal(classify('Padaria Exemplo 21/12', sem), 'comida'); // sem a regra vale a palavra conhecida, não a regra apagada
  const cfg = { groups: [{ id: 'comida', name: 'Comida', c: '--g2' }], rules: sem, fixAlias: removeRule({ 'exemplo fit': 'f4' }, 'exemplo fit', HOJE) };
  const copia = exportarTudo({ cfg });
  assert.ok(!/padaria|exemplo fit/.test(JSON.stringify(cfg)) && !/padaria|exemplo fit/.test(copia), 'o texto esquecido não está em cfg nem na cópia');
  assert.equal(restaurar(copia).ok, true, 'a cópia com marcas é aceita');
  // Esquecer tudo: só marcas. Desfazer (learnAll) devolve as regras e cancela as marcas.
  const zero = clearRules(regras, HOJE);
  assert.deepEqual(listRules(zero), []); assert.ok(Object.keys(zero).every((k) => /^#[0-9a-f]{8}$/.test(k)) && Object.values(zero).every((v) => v === HOJE));
  const volta = learnAll(zero, regras);
  assert.deepEqual(listRules(volta).map((r) => r.key), ['padaria exemplo', 'posto exemplo']); assert.equal(volta[marca], null);
  assert.deepEqual(removeRule(regras, 'não existe', HOJE), regras); assert.deepEqual(clearRules(undefined, HOJE), {}); assert.deepEqual(listRules(undefined), []);
});

test('esquecer e sincronizar: a regra apagada aqui não volta pelo outro aparelho; a marca velha é limpa depois de 90 dias', () => {
  const regras = { 'padaria exemplo': 'comida', 'posto exemplo': 'transporte' }, marca = mapTomb('padaria exemplo');
  const t0 = Date.parse('2026-12-21T12:00:00Z');
  const la = { rules: regras, u: t0 - 1000 }; // o outro aparelho ainda tem a regra
  const aqui = stampDoc(la, { rules: removeRule(regras, 'padaria exemplo', HOJE), u: la.u }, t0);
  for (const m of [mergeDoc(aqui, la), mergeDoc(la, aqui)]) { assert.deepEqual(m.rules, { 'posto exemplo': 'transporte', [marca]: HOJE }); assert.ok(!JSON.stringify(m).includes('padaria')); }
  // O outro aparelho mexe nas regras DEPOIS (aprende outra) sem ter visto a exclusão: a apagada continua apagada.
  const la2 = stampDoc(la, { rules: { ...regras, 'farmacia exemplo': 'saude' }, u: la.u }, t0 + 5000);
  assert.deepEqual(listRules(mergeDoc(aqui, la2).rules).map((r) => r.key), ['farmacia exemplo', 'posto exemplo']);
  assert.ok(sameDoc(mergeDoc(aqui, la2), mergeDoc(la2, aqui)), 'a mescla dá o mesmo resultado nas duas ordens');
  // Aprender de novo a mesma descrição cancela a marca (fica null, sem texto) e a regra vale.
  const denovo = setRule(mergeDoc(aqui, la).rules, 'padaria exemplo', 'lazer');
  assert.equal(denovo['padaria exemplo'], 'lazer'); assert.equal(denovo[marca], null);
  const depois = stampDoc(mergeDoc(aqui, la), { ...mergeDoc(aqui, la), rules: denovo }, t0 + 9000);
  assert.equal(mergeDoc(depois, aqui).rules['padaria exemplo'], 'lazer'); assert.equal(mergeDoc(aqui, depois).rules['padaria exemplo'], 'lazer');
  // Regra antiga apagada com null (formato anterior): na mescla vira marca sem texto.
  const antigo = mergeDoc({ rules: { 'loja inventada': null, 'posto exemplo': 'transporte' }, u: t0, fu: { rules: t0 } }, { rules: { 'loja inventada': 'compras' }, u: t0 - 5 });
  assert.deepEqual(antigo.rules, { 'posto exemplo': 'transporte', [mapTomb('loja inventada')]: HOJE });
  // 90 dias: a marca ainda vale no 90º dia e é limpa no 91º, na arrumação e na mescla.
  const velha = { 'posto exemplo': 'transporte', [marca]: '2026-09-22', [mapTomb('outra')]: '2026-09-21' };
  assert.deepEqual(tidyRules(velha, { today: HOJE }), { 'posto exemplo': 'transporte', [marca]: '2026-09-22' });
  assert.deepEqual(mergeDoc({ rules: velha, u: t0 }, { rules: {}, u: 1 }).rules, { 'posto exemplo': 'transporte', [marca]: '2026-09-22' });
  // cfg.closes também usa null como marca e NÃO pode ser tocado por esta limpeza.
  assert.deepEqual(mergeDoc({ closes: { '2026-12-07': null }, u: t0 }, { closes: { '2026-12-14': { to: 'zero', v: 1 } }, u: 1 }).closes, { '2026-12-07': null, '2026-12-14': { to: 'zero', v: 1 } });
});

/* ---------- B4 (b): PIX, TED, transferência e pagamento só ensinam quando é empresa ---------- */

test('regras lembradas: nome de pessoa não vira regra, mesmo com sobrenome que parece loja', () => {
  const pessoas = ['PIX enviado Fulano Claro', 'PIX Beltrana Feira', 'TED 0001 Sicrano Show', 'Transferência enviada Fulano Vivo', 'PIX FULANO DE TAL MEI', 'FULANO DE TAL MEI', 'Pagamento Fulano Claro', 'Pagamento Beltrana Feira', 'PAGTO Sicrano Show', 'TRANSF Fulano Vivo', 'PIX Mercado Exemplo'];
  for (const d of pessoas) assert.equal(personTransfer(d), true, d);
  // Rodada 4: 'PIX QRS ...' saiu desta lista. "qrs" (PIX por QR Code) também aparece em pagamento a pessoa; ver rodada4.test.js.
  const empresas = ['Pix Padaria Exemplo Ltda', 'TED Comercio Inventado', 'Pagamento Farmacia Exemplo', 'Padaria Bom Dia', 'Pixel Store', 'Tedesco Calçados', 'Supermercado Central'];
  for (const d of empresas) assert.equal(personTransfer(d), false, d);
  let i = 0; const linha = (desc) => ({ d: HOJE, v: 10, dir: 'out', desc, g: 'lazer', on: true, touched: true, fix: undefined });
  const p = importPlan(pessoas.map(linha), { groups: ['lazer'], newId: () => `r${++i}`, today: HOJE });
  assert.equal(p.entries.length, pessoas.length, 'todas viram lançamento'); assert.deepEqual(p.rules, {}, 'nenhuma vira regra');
  // Ligar à mão uma linha de pessoa a uma fixa (aluguel pago por PIX) marca a fixa, mas não guarda o nome.
  const fix = { id: 'f1', ym: '2026-12', name: 'Aluguel', due: '2026-12-05', v: 10, paid: false };
  const a = importPlan(pessoas.map((d) => ({ ...linha(d), fix, fixTouched: true })), { groups: ['lazer'], newId: () => 'n', today: HOJE });
  assert.equal(a.pay.length, pessoas.length); assert.deepEqual(a.alias, {});
  // O que já estava guardado sai na arrumação, e o texto não fica (só a marca).
  const sujo = { 'pix enviado fulano claro': 'casa', 'pix beltrana feira': 'mercado', 'ted sicrano show': 'lazer', 'transferencia enviada fulano vivo': 'casa', 'fulano de tal mei': 'outros', 'pagamento fulano claro': 'casa', 'padaria bom dia': 'comida' };
  const limpo = tidyRules(sujo, { today: HOJE });
  assert.deepEqual(listRules(limpo), [{ key: 'padaria bom dia', g: 'comida' }]);
  assert.ok(!/fulano|beltrana|sicrano/.test(JSON.stringify(limpo)), 'nenhum nome ficou em cfg');
});

/* ---------- B4 (c): arrumação ao carregar, em rules e em fixAlias ---------- */

test('fixas reconhecidas: a chave guarda só as palavras que identificam a fixa', () => {
  assert.equal(aliasKey('DEBITO AUT 21/12 ENEL DISTRIBUICAO 0042'), 'enel distribuicao');
  assert.equal(aliasKey('Pagamento de conta 123'), ''); // só palavra vaga: não identifica nada
  assert.equal(aliasKey(ruleKey('DEBITO AUT 21/12 ENEL DISTRIBUICAO 0042')), aliasKey('DEBITO AUT 21/12 ENEL DISTRIBUICAO 0042'), 'arrumar a chave antiga dá a mesma chave nova');
  const luz = [{ id: 'f2', kind: 'conta', name: 'Luz', v: 200, day: 20, paid: {} }], conta = { d: '2026-12-20', v: 200, dir: 'out', desc: 'DEBITO AUT 21/12 ENEL DISTRIBUICAO 0042' };
  assert.equal(matchFixed(conta, luz), null);
  const aprendido = importPlan([{ ...conta, on: true, fix: { id: 'f2', ym: '2026-12', paid: false }, fixTouched: true }], { newId: () => 'z', today: HOJE });
  assert.deepEqual(aprendido.alias, { 'enel distribuicao': 'f2' });
  assert.equal(matchFixed(conta, luz, new Set(), { alias: aprendido.alias })?.id, 'f2');
  assert.equal(matchFixed(conta, luz, new Set(), { alias: { 'debito aut enel distribuicao': 'f2' } })?.id, 'f2', 'a chave antiga segue valendo até ser arrumada');
  assert.equal(matchFixed(conta, luz, new Set(), { alias: removeRule(aprendido.alias, 'enel distribuicao', HOJE) }), null);
  // Arrumação: chave antiga vira a nova; pessoa e chave vazia saem; o texto antigo não fica.
  const t = tidyRules({ 'debito aut enel distribuicao': 'f2', 'pix enviado fulano de tal': 'f1', 'pagamento conta': 'f3', 'exemplo fit': 'f4' }, { today: HOJE, alias: true });
  assert.deepEqual(listRules(t), [{ key: 'enel distribuicao', g: 'f2' }, { key: 'exemplo fit', g: 'f4' }]);
  assert.ok(!/debito|fulano|pagamento/.test(JSON.stringify(t)));
  // Rodar de novo não muda nada (ao carregar roda sempre).
  assert.deepEqual(tidyRules(t, { today: HOJE, alias: true }), t);
  const r = tidyRules({ 'padaria exemplo': 'comida', [`${'compra cartao livraria e papelaria imaginaria'} do centro`]: 'lazer' }, { today: HOJE });
  assert.deepEqual(listRules(r).map((x) => x.key), ['compra cartao livraria e papelaria imagi', 'padaria exemplo']); assert.deepEqual(tidyRules(r, { today: HOJE }), r);
});

/* ---------- B4 (d): chaves que são nomes internos do JavaScript ---------- */

test('regras: constructor, __proto__ e prototype nunca são lidos nem guardados como chave', () => {
  assert.equal(classify('constructor', {}), 'outros'); assert.equal(classify('__proto__', {}), 'outros'); assert.equal(classify('toString', {}), 'outros'); assert.equal(classify('prototype'), 'outros');
  const linha = (desc) => ({ d: HOJE, v: 10, dir: 'out', desc, g: 'lazer', on: true, touched: true });
  const p = importPlan(['constructor', '__proto__', 'prototype', 'Loja Inventada'].map(linha), { groups: ['lazer'], newId: () => 'n', today: HOJE });
  assert.deepEqual(Object.keys(p.rules), ['loja inventada']);
  assert.deepEqual(Object.getPrototypeOf(p.rules), Object.prototype);
  const ruim = JSON.parse('{"__proto__":"lazer","constructor":"lazer","prototype":"lazer","loja inventada":"lazer"}');
  assert.deepEqual(Object.keys(tidyRules(ruim, { today: HOJE })), ['loja inventada']);
  assert.deepEqual(listRules(ruim).map((r) => r.key), ['loja inventada']);
  assert.equal(setRule({}, 'constructor', 'lazer').constructor, Object); assert.deepEqual(setRule({}, '__proto__', 'lazer'), {});
  const m = mergeDoc({ rules: ruim, u: 5 }, { rules: { 'posto exemplo': 'transporte' }, u: 1 });
  assert.deepEqual(Object.keys(m.rules).sort(), ['loja inventada', 'posto exemplo']); assert.equal(Object.getPrototypeOf(m.rules), Object.prototype);
  assert.equal(matchFixed({ d: HOJE, v: 10, dir: 'out', desc: 'constructor' }, [{ id: 'f1', kind: 'conta', name: 'Luz', v: 10, day: 21, paid: {} }], new Set(), { alias: {} }), null);
  // O conferente de documentos (conta, aparelho, cópia) tira essas chaves.
  const c = conferirDoc('cfg', { groups: [{ id: 'lazer', name: 'Lazer', c: '--g6' }], rules: ruim });
  assert.deepEqual(Object.keys(c.doc.rules), ['loja inventada']); assert.equal(c.fora.length, 1);
});

/* ---------- B6: metas ---------- */

test('meta: previsão que não cabe numa data mostrável tem estado próprio', () => {
  const ym = '2026-12';
  assert.deepEqual(goalEta({ target: 1200, saved: 0, pm: 100 }, ym), { state: 'ym', ym: '2027-11', months: 12 });
  assert.deepEqual(goalEta({ target: 1200, saved: 1100, pm: 250 }, ym), { state: 'ym', ym: '2026-12', months: 1 });
  assert.deepEqual(goalEta({ target: 1200, saved: 1200, pm: 100 }, ym), { state: 'done' });
  assert.deepEqual(goalEta({ target: 1200, saved: 0, pm: 0, due: '' }, ym), { state: 'none' });
  assert.deepEqual(goalEta({ target: 1200, saved: 0, pm: 100, off: true }, ym), { state: 'none' });
  // R$ 0,01 por mês para juntar R$ 9.999.999,99: mais de 83 milhões de anos. Antes saía vazio.
  assert.deepEqual(goalEta({ target: MAX_MONEY, saved: 0, pm: 0.01 }, ym), { state: 'far', years: 50 });
  // Fronteira: 600 meses (50 anos) ainda é data; 601 já é "mais de 50 anos".
  assert.deepEqual(goalEta({ target: 600, saved: 0, pm: 1 }, ym), { state: 'ym', ym: '2076-11', months: 600 });
  assert.deepEqual(goalEta({ target: 601, saved: 0, pm: 1 }, ym), { state: 'far', years: 50 });
  // Prazo longe demais vindo de fora (cópia, conta): sai um centavo por mês (a parcela com prazo arredonda para cima,
  // rodada 4), o que levaria mais de 50 anos. Não vira data, e não quebra.
  assert.deepEqual(goalEta({ target: 10, saved: 0, due: '9999-12-31' }, ym), { state: 'far', years: 50 });
});

test('meta: depósito que passaria do teto devolve erro em vez de ser cortado; retirada não passa do guardado', () => {
  const g = { id: 'g1', name: 'Reserva fictícia', target: 1000, saved: MAX_MONEY - 10, log: [] };
  const cheio = goalDeposit(g, 10.01, HOJE);
  assert.equal(cheio.goal, undefined); assert.equal(cheio.err, 'Com esse valor o guardado passaria de R$ 9.999.999,99, o maior valor aceito. Cabem mais R$ 10,00.');
  assert.equal(g.saved, MAX_MONEY - 10, 'a meta não foi alterada');
  const ok = goalDeposit(g, 10, HOJE);
  assert.equal(ok.err, ''); assert.equal(ok.goal.saved, MAX_MONEY); assert.deepEqual(ok.goal.log, [{ d: HOJE, v: 10 }]);
  assert.match(goalDeposit({ ...g, saved: MAX_MONEY }, 0.01, HOJE).err, /já está no maior valor aceito/);
  assert.equal(goalDeposit({ saved: 0.1 }, 0.2, HOJE).goal.saved, 0.3); // centavos
  const sai = goalDeposit({ saved: 50, log: [] }, -20, HOJE); assert.equal(sai.goal.saved, 30); assert.deepEqual(sai.goal.log, [{ d: HOJE, v: -20 }]);
  assert.match(goalDeposit({ saved: 50 }, -50.01, HOJE).err, /Só há R\$ 50,00 guardados/); assert.match(goalDeposit({ saved: 0 }, -1, HOJE).err, /Não há valor guardado/);
  for (const v of [0, NaN, Infinity, '10']) assert.ok(goalDeposit({ saved: 1 }, v, HOJE).err, String(v));
  assert.equal(goalDeposit({ saved: 0, log: Array.from({ length: 60 }, () => ({ d: HOJE, v: 1 })) }, 1, HOJE).goal.log.length, 60);
  // Mesma causa no fechamento da semana: sobra que faria a meta passar do teto não é guardada (nem cortada).
  const ctx = { cfg: { income: [{ v: 3100 }], ws: 1 }, fixed: [], goals: [{ id: 'g1', target: 1, saved: MAX_MONEY, off: true }], plan: [], entries: [] };
  assert.equal(closeWeek(ctx, '2026-12-08', { to: 'goal', goal: 'g1', today: HOJE }), null);
  assert.ok(closeWeek({ ...ctx, goals: [{ id: 'g1', target: 1, saved: 0, off: true }] }, '2026-12-08', { to: 'goal', goal: 'g1', today: HOJE }).goals[0].saved > 0);
});
