// Rodada 5, ordem R5-05: o que a máscara da anotação do extrato cobre e o que não cobre.
// Esta é a lista de casos da ordem, versionada aqui. Todos os dados são fictícios: CPF e CNPJ com dígitos inventados
// (não passam na conta do dígito verificador), e-mails só em exemplo.test (".test" é reservado e ninguém registra), telefones de zeros.
// A máscara troca letras e dígitos por "*" e deixa a pontuação; o tamanho do texto não muda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maskDocs, personTransfer, parseCsv, prepare, importPlan, ruleKey } from './extrato.js';

// [descrição que vem do banco, anotação que fica gravada]
export const MASCARA = [
  // CPF: os formatos de antes
  ['PIX ENVIADO FULANO DE TAL CPF 123.456.789-00', 'PIX ENVIADO FULANO DE TAL CPF ***.***.***-**'],
  ['TED FULANO 12345678900', 'TED FULANO ***********'],
  // CPF com espaço ou barra (R5-05)
  ['TED FULANO DE TAL 123 456 789 00', 'TED FULANO DE TAL *** *** *** **'],
  ['TED FULANO DE TAL 123.456.789 00', 'TED FULANO DE TAL ***.***.*** **'],
  ['DOC BELTRANA 123.456.789/00', 'DOC BELTRANA ***.***.***/**'],
  ['DOC BELTRANA 123456789/00', 'DOC BELTRANA *********/**'],
  ['TRANSF SICRANO 123 456 789-00', 'TRANSF SICRANO *** *** ***-**'],
  ['TED BELTRANA ***.456.789/**', 'TED BELTRANA ***.***.***/**'], // meio escondido pelo banco: o resto também sai
  // CNPJ só com números, com espaço no lugar da pontuação (R5-05)
  ['PAGTO EMPRESA EXEMPLO LTDA 12.345.678/0001-90', 'PAGTO EMPRESA EXEMPLO LTDA **.***.***/****-**'],
  ['PAGTO EMPRESA EXEMPLO 12 345 678 0001 90', 'PAGTO EMPRESA EXEMPLO ** *** *** **** **'],
  ['BOLETO 12.345.678 0001-90 EXEMPLO', 'BOLETO **.***.*** ****-** EXEMPLO'],
  // CNPJ com letras (R5-05)
  ['PAGTO EMPRESA EXEMPLO 12.ABC.345/01DE-35', 'PAGTO EMPRESA EXEMPLO **.***.***/****-**'],
  ['PAGTO EMPRESA EXEMPLO 12ABC345/01DE35', 'PAGTO EMPRESA EXEMPLO ********/******'],
  ['BOLETO 12ABC34501DE35 EXEMPLO', 'BOLETO ************** EXEMPLO'],
  ['boleto 12abc34501de35 exemplo', 'boleto ************** exemplo'],
  // E-mail (R5-05): depois de PIX e em qualquer outra linha
  ['PIX ENVIADO fulano.detal@exemplo.test', 'PIX ENVIADO ******.*****@*******.****'],
  ['PIX RECEBIDO BELTRANA beltrana+pix@pix.exemplo.test', 'PIX RECEBIDO BELTRANA ********+***@***.*******.****'], // domínio com mais de um ponto
  ['PIX fulano123@exemplo.test FULANO DE TAL', 'PIX *********@*******.**** FULANO DE TAL'],
  ['PIX f*****o@exemplo.test', 'PIX *******@*******.****'],
  ['TED SICRANO sicrano_99@exemplo.test', 'TED SICRANO *******_**@*******.****'],
  // Telefone com DDD depois de PIX (R5-05)
  ['PIX ENVIADO (11) 90000-0000', 'PIX ENVIADO (**) *****-****'],
  ['PIX ENVIADO FULANO 11 90000 0000', 'PIX ENVIADO FULANO ** ***** ****'],
  ['PIX ENVIADO +55 11 90000-0000 FULANO', 'PIX ENVIADO +** ** *****-**** FULANO'],
  ['PIX 5511900000000', 'PIX *************'],
  ['PIX QRS 11900000000', 'PIX QRS ***********'],
  ['PIX RECEBIDO 1130000000', 'PIX RECEBIDO **********'],
  ['PIX ENVIADO (011) 3000-0000', 'PIX ENVIADO (***) ****-****'],
  ['PIXFULANO 21.90000.0000', 'PIXFULANO **.*****.****'],
  ['P I X 11 90000-0000', 'P I X ** *****-****'],
  // Mais de um dado na mesma linha
  ['PIX 07/10 FULANO 123.456.789-00 fulano@exemplo.test (11) 90000-0000', 'PIX 07/10 FULANO ***.***.***-** ******@*******.**** (**) *****-****'],
];

// O que NÃO pode ser mascarado: valor, data, número de pedido e afins. Fica exatamente como veio.
export const NAO_MASCARA = [
  'COMPRA 21/12/2026 PADARIA EXEMPLO', // data
  'COMPRA 21-12-2026 10:30 PADARIA EXEMPLO', // data e hora
  'PIX ENVIADO 21/12 FULANO DE TAL', // data depois de PIX
  'PIX ENVIADO 21/12/2026 FULANO DE TAL', // data completa depois de PIX
  'PIX ENVIADO 21/12 3000-0000', // depois de PIX, número sem DDD: o "12" da data não vira DDD
  'PIX ENVIADO R$ 1.234,56 FULANO', // valor depois de PIX
  'PIX ENVIADO 12.345,67', // valor que começa com dois dígitos
  'PIX 1234567890,12', // valor sem ponto de milhar
  'R$ 1.234.567,89', // valor grande
  'R$ 123.456.789,00', // valor com três blocos de três
  'TOTAL 123 456 789,00', // valor com espaço de milhar
  'LOJA EXEMPLO PEDIDO 4567812', // número de pedido curto
  'LOJA EXEMPLO PEDIDO 123456789012', // número de pedido de 12 dígitos
  'LOJA EXEMPLO PEDIDO 1130000000', // dez dígitos fora de PIX: não é tratado como telefone
  'LOJA EXEMPLO PEDIDO #AB-123456', // pedido com letras
  'NSU 123456789012345678901234', // código longo
  'PARCELA 03/10 LOJA EXEMPLO', // parcela
  'UBER *TRIP 1234',
  'SERVICOS/TAXA12', // 8 letras, barra, 4 letras e 2 dígitos: tem a forma do CNPJ com letras, mas só 2 dígitos
  'TRANSFERENCI12 EXEMPLO', // 12 letras e 2 dígitos: não é CNPJ com letras
  'SUPERMERCADO EXEMPLO 24H', // palavras comuns
  'PIXEL STORE 11 90000-0000', // "Pixel" não é PIX: telefone fora de PIX não é mexido
  'COMPRA LOJA @EXEMPLO', // arroba sem e-mail
  '',
];

// Limites declarados (README, "Anotação do extrato"): o que a máscara NÃO cobre. O teste trava o comportamento de hoje
// para ninguém achar que cobre; mudar um destes é decisão, não acidente.
export const NAO_COBRE = [
  'PIX ENVIADO FULANO DE TAL', // o nome que o banco escreveu fica
  'PIX ENVIADO 90000-0000', // telefone sem DDD
  'TED FULANO (11) 90000-0000', // telefone fora de PIX
  'PIX CHAVE 123e4567-e89b-12d3-a456-426614174000', // chave aleatória (não identifica ninguém sozinha)
  'DOC FULANO 123,456,789-00', // CPF com vírgula
  'PAGTO 12 ABC 345/01DE 35', // CNPJ com letras e espaço no lugar da pontuação
  'PIX fulano arroba exemplo ponto test', // e-mail por extenso
];

// Mascara a mais, de propósito (na dúvida, esconde): tem a forma de documento ou de telefone e não dá para distinguir.
export const MASCARA_A_MAIS = [
  ['LOJA EXEMPLO PEDIDO 12345678901', 'LOJA EXEMPLO PEDIDO ***********'], // 11 dígitos soltos: mesma forma do CPF
  ['LOJA EXEMPLO PEDIDO 12345678000190', 'LOJA EXEMPLO PEDIDO **************'], // 14 dígitos soltos: mesma forma do CNPJ
  ['PIX LOJA EXEMPLO PEDIDO 1130000000', 'PIX LOJA EXEMPLO PEDIDO **********'], // 10 dígitos depois de PIX: mesma forma do telefone
  ['CODIGO AB12CD34EF5678 EXEMPLO', 'CODIGO ************** EXEMPLO'], // 14 letras e números com 6 dígitos ou mais: mesma forma do CNPJ com letras
];

test('R5-05: a lista tem pelo menos 12 exemplos, com os que não devem ser mascarados', () => {
  assert.ok(MASCARA.length >= 12 && NAO_MASCARA.length >= 3, `${MASCARA.length} mascarados, ${NAO_MASCARA.length} intactos`);
});
test('R5-05: CPF com espaço ou barra, CNPJ com letras, e-mail e telefone depois de PIX saem mascarados', () => {
  for (const [desc, quer] of MASCARA) {
    assert.equal(maskDocs(desc), quer, desc);
    assert.equal(maskDocs(desc).length, desc.length, `o tamanho não muda: ${desc}`);
    assert.equal(maskDocs(maskDocs(desc)), quer, `mascarar duas vezes dá o mesmo: ${desc}`);
  }
});
test('R5-05: valor, data, número de pedido e palavra comum NÃO são mascarados', () => {
  for (const d of NAO_MASCARA) assert.equal(maskDocs(d), d, d);
});
test('R5-05: limites declarados: o que a máscara não cobre fica como veio', () => {
  for (const d of NAO_COBRE) assert.equal(maskDocs(d), d, d);
});
test('R5-05: mascara a mais quando o número solto tem a forma de documento ou de telefone', () => {
  for (const [desc, quer] of MASCARA_A_MAIS) assert.equal(maskDocs(desc), quer, desc);
});
test('R5-05: no caminho inteiro (arquivo, conferência, lançamento), a anotação gravada sai mascarada', () => {
  const todos = [...MASCARA, ...NAO_MASCARA.filter(Boolean).map((d) => [d, d])];
  const csv = ['Data;Descrição;Valor', ...todos.map(([d]) => `21/12/2026;"${d}";-50,00`)].join('\n');
  const rows = prepare(parseCsv(csv), [], {}, { today: '2026-12-22' }).map((r) => ({ ...r, on: true, touched: true }));
  assert.equal(rows.length, todos.length, 'todas as linhas foram lidas');
  const p = importPlan(rows, { groups: ['outros'], newId: (() => { let i = 0; return () => `n${++i}`; })(), today: '2026-12-22' });
  assert.deepEqual(p.entries.map((e) => e.n), todos.map(([, quer]) => quer.replace(/\s+/g, ' ').slice(0, 80)));
  // Só as linhas da lista MASCARA (as primeiras) e tudo o que foi aprendido: as de NAO_MASCARA ficam como vieram, de propósito.
  const gravado = JSON.stringify([p.entries.slice(0, MASCARA.length), p.rules, p.alias]);
  assert.ok(!/@exemplo|90000|30000000|456[. ]789|0001[- ]90|01DE|01de|12ABC|12abc/.test(gravado), 'nenhum e-mail, telefone ou documento no que é gravado (anotação e regras aprendidas)');
});
test('R5-05: linha com e-mail ou com CPF em qualquer dos formatos não ensina regra (a chave guardaria dado de alguém)', () => {
  for (const d of ['COMPRA LOJA fulano@exemplo.test', 'LOJA EXEMPLO 123 456 789 00', 'LOJA EXEMPLO 123.456.789/00', 'LOJA EXEMPLO 123456789/00']) assert.equal(personTransfer(d), true, d);
  assert.equal(personTransfer('SUPERMERCADO EXEMPLO 21/12'), false);
  const p = importPlan([{ d: '2026-12-21', v: 10, dir: 'out', desc: 'COMPRA LOJA fulano@exemplo.test', g: 'outros', on: true, touched: true }], { groups: ['outros'], newId: () => 'x', today: '2026-12-22' });
  assert.deepEqual(p.rules, {}, 'nenhuma regra aprendida');
  assert.ok(!JSON.stringify(p).includes('fulano@'), 'o e-mail não ficou em lugar nenhum');
  assert.ok(ruleKey('COMPRA LOJA fulano@exemplo.test').includes('@'), 'a chave teria o e-mail: por isso a linha não ensina');
});
test('R5-05, entrada hostil: tipo errado, HTML e texto enorme não quebram nem travam a máscara', () => {
  for (const x of [null, undefined, 0, 12345678900, {}, [], true]) assert.equal(typeof maskDocs(x), 'string');
  assert.equal(maskDocs(null), ''); assert.equal(maskDocs(12345678900), '***********');
  assert.equal(maskDocs('<img src=x onerror=alert(1)> 123.456.789-00'), '<img src=x onerror=alert(1)> ***.***.***-**', 'não mexe no HTML (quem escapa é a tela) e mascara o documento');
  assert.equal(maskDocs('<a href="mailto:fulano@exemplo.test">x</a>'), '<a href="mailto:******@*******.****">x</a>');
  const t0 = Date.now();
  for (const longo of ['a'.repeat(200000), '1 '.repeat(100000), 'a.'.repeat(100000) + '@', '@'.repeat(100000), 'PIX ' + '(11) 9'.repeat(40000), 'A1'.repeat(100000), '9'.repeat(200000)]) assert.equal(maskDocs(longo).length, longo.length);
  assert.ok(Date.now() - t0 < 5000, `texto enorme em ${Date.now() - t0} ms`);
});

// R5-05a: os 24 casos da revisão do Léo (20 formatos que passavam sem máscara, 4 mascarados sem dever). A lista é o
// arquivo dele, lido daqui para não haver duas cópias: entregas/rodada-5/seguranca-privacidade/R5-05-casos-leo.json.
const LEO = JSON.parse(readFileSync(new URL('../../entregas/rodada-5/seguranca-privacidade/R5-05-casos-leo.json', import.meta.url), 'utf8')).casos;
test('R5-05a: os 24 casos do Léo: 9 do 9 separado, telefone antes de PIX, e-mail cortado ou com acento, CPF e CNPJ com outros separadores e zeros à esquerda', () => {
  assert.equal(LEO.length, 24);
  for (const c of LEO) {
    assert.equal(maskDocs(c.entrada), c.esperado, `${c.tipo}: ${c.entrada}`);
    assert.equal(maskDocs(c.entrada).length, c.entrada.length, `o tamanho não muda: ${c.entrada}`);
    assert.equal(maskDocs(maskDocs(c.entrada)), c.esperado, `mascarar duas vezes dá o mesmo: ${c.entrada}`);
  }
  // Invariante: nos 20 que mascaram, não sobra dígito do dado nem pedaço de e-mail na anotação.
  for (const c of LEO.filter((x) => x.entrada !== x.esperado)) assert.ok(!/\d|@exemplo|fulano[.@ ]|jo[aã]o/.test(maskDocs(c.entrada).replace(/^(PIX|TED|PAGTO)[^*]*/, '')), c.entrada);
});
// Vizinhos dos casos do Léo, para a correção não passar do ponto nem ficar aquém.
export const MASCARA_R5_05A = [
  ['PIX ENVIADO 11 9.0000.0000', 'PIX ENVIADO ** *.****.****'],
  ['11900000000 PIX RECEBIDO FULANO', '*********** PIX RECEBIDO FULANO'], // telefone antes da palavra PIX
  ['PIX ENVIADO fulano@exemplo', 'PIX ENVIADO ******@*******'], // e-mail cortado pelo banco
  ['TED JOSÉ josé.çãõ@exemplo.test', 'TED JOSÉ ****.***@*******.****'], // acento antes da arroba
  ['TED FULANO 123-456-789/00', 'TED FULANO ***-***-***/**'],
  ['TED FULANO 123.456.789—00', 'TED FULANO ***.***.***—**'], // travessão longo
  ['BOLETO 12.345.678 /0001-90', 'BOLETO **.***.*** /****-**'],
  ['TRANSF FULANO 1234567890', 'TRANSF FULANO **********'], // CPF de 10 dígitos em linha de transferência
  ['PAGTO EMPRESA 12.AB3.456/01DE-35', 'PAGTO EMPRESA **.***.***/****-**'], // CNPJ com letras e dígito nos 8 primeiros: continua coberto
];
export const NAO_MASCARA_R5_05A = [
  'ALUGUEL NOVEMBRO/2026-11', 'CONDOMINIO FEVEREIRO/2027-02', // mês de referência
  'PIX ENVIADO 21-12-2026 FULANO', 'PIX ENVIADO 21.12.2026 FULANO', 'PIX RECEBIDO 01-01-2027 0830', // data com hífen ou ponto depois de PIX
  '21-12-2026 1030 PIX ENVIADO FULANO', // data e hora antes da palavra PIX
  'LOJA EXEMPLO PEDIDO 1234567890', // 10 dígitos fora de linha de transferência: não é tratado como CPF
  'TED FULANO 1234567890,12', // valor
  'LOJA EXEMPLO PEDIDO 123456789012345', // 15 dígitos que não começam por zero
  'NSU 0123456789012345', // 16 dígitos
  'COMPRA LOJA @EXEMPLO', 'COMPRA LOJA @ EXEMPLO', // arroba sem e-mail
];
test('R5-05a: vizinhos dos casos do Léo: o que passa a ser coberto e o que continua intacto', () => {
  for (const [d, quer] of MASCARA_R5_05A) { assert.equal(maskDocs(d), quer, d); assert.equal(maskDocs(quer), quer, d); assert.equal(quer.length, d.length); }
  for (const d of NAO_MASCARA_R5_05A) assert.equal(maskDocs(d), d, d);
});
// Limites declarados da R5-05a (README): ficam como vieram, de propósito ou por custo. Mudar é decisão.
export const NAO_COBRE_R5_05A = [
  'PAGTO EMPRESA ABCDEFGH/0001-35', // CNPJ com letras cujos 8 primeiros caracteres são todos letras (tem a forma de "DEZEMBRO/2026-12")
  'LOJA FULANO 1234567890', // CPF de 10 dígitos fora de linha de transferência
  'TED FULANO 123_456_789_00', // CPF com sublinhado
  'PIX ENVIADO fulano (arroba) exemplo.test',
];
// L4 (achado do Léo, C8): cobertos agora, com os vizinhos que têm de continuar intactos, e o que segue sem cobertura (README).
const MASCARA_L4 = [
  ['TED FULANO 0012345678900', 'TED FULANO *************'], // 13 dígitos: CPF com dois zeros à esquerda
  ['PAGTO EMPRESA 12-345-678-0001-90', 'PAGTO EMPRESA **-***-***-****-**'], // CNPJ só com hífens
  ['PAGTO EMPRESA 12.345.678-0001-90', 'PAGTO EMPRESA **.***.***-****-**'],
  ['PAGTO EMPRESA 12.345.678/0001 - 90', 'PAGTO EMPRESA **.***.***/**** - **'], // espaço em volta do último hífen
  ['DOC FULANO 123.456.789 - 00', 'DOC FULANO ***.***.*** - **'],
  ['DOC FULANO 123456789 – 00', 'DOC FULANO ********* – **'], // com travessão
];
const NAO_MASCARA_L4 = ['LOJA PEDIDO 1234567890123', 'LOJA PEDIDO 0123456789012', 'PEDIDO 123456789 - 21/12', 'PEDIDO 123456789 - 21.12.2026', 'LOJA 123 456 789 - 12,50', 'COMPRA 21-12-2026 - 10:30'];
const NAO_COBRE_L4 = [
  'TED FULANO 123.456.789--00', 'TED FULANO 123.456.789:00', 'TED FULANO 123.456.789|00', 'TED FULANO 123.456.789~00', 'TED FULANO 123.456.789·00', // hífen duplo, dois-pontos, barra vertical, til, ponto do meio
  'PIX fulano@ exemplo.test', // espaço depois da arroba
];
test('L4: 13 dígitos com zeros à esquerda, CNPJ só com hífens e espaço em volta do hífen saem mascarados; o resto é limite declarado', () => {
  for (const [d, quer] of MASCARA_L4) { assert.equal(maskDocs(d), quer, d); assert.equal(maskDocs(quer), quer, d); assert.equal(quer.length, d.length, d); }
  for (const d of [...NAO_MASCARA_L4, ...NAO_COBRE_L4]) assert.equal(maskDocs(d), d, d);
  // CPF nos formatos novos é de pessoa, antes e depois de escondido: a linha não ensina regra.
  for (const d of ['LOJA EXEMPLO 0012345678900', 'LOJA EXEMPLO 123.456.789 - 00']) for (const x of [d, maskDocs(d)]) assert.equal(personTransfer(x), true, x);
  for (const d of ['LOJA EXEMPLO 12-345-678-0001-90', 'LOJA EXEMPLO PEDIDO 123456789 - 21/12']) assert.equal(personTransfer(maskDocs(d)), false, d);
  const t0 = Date.now(); for (const longo of ['123 - '.repeat(50000), '12-345-678-'.repeat(20000), '00'.repeat(100000), '123456789 - '.repeat(20000)]) assert.equal(maskDocs(longo).length, longo.length);
  assert.ok(Date.now() - t0 < 5000, 'texto enorme não trava');
});
// Item 6 (achado do Léo): espaço só depois do último hífen e espaço em volta de todos os hífens, no CPF e no CNPJ.
const MASCARA_ITEM6 = [
  ['TED FULANO 123.456.789- 00', 'TED FULANO ***.***.***- **'], ['TED FULANO 123456789- 00', 'TED FULANO *********- **'], ['TED FULANO 123.456.789– 00', 'TED FULANO ***.***.***– **'],
  ['TED FULANO 123 - 456 - 789 - 00', 'TED FULANO *** - *** - *** - **'], ['TED FULANO 123 – 456 – 789 – 00', 'TED FULANO *** – *** – *** – **'],
  ['TED FULANO ***.456.789- **', 'TED FULANO ***.***.***- **'], ['TED FULANO *** - 456 - 789 - **', 'TED FULANO *** - *** - *** - **'], // meio escondido pelo banco
  ['PAGTO EMPRESA 12.345.678/0001- 90', 'PAGTO EMPRESA **.***.***/****- **'], ['PAGTO EMPRESA 12 - 345 - 678 - 0001 - 90', 'PAGTO EMPRESA ** - *** - *** - **** - **'],
];
test('item 6: CPF e CNPJ com espaço só depois do hífen, ou em volta de todos, saem mascarados; pedido com data ou centavos, não', () => {
  for (const [d, quer] of MASCARA_ITEM6) { assert.equal(maskDocs(d), quer, d); assert.equal(maskDocs(quer), quer, d); assert.equal(quer.length, d.length, d); }
  for (const d of ['PEDIDO 123456789- 21/12', 'PEDIDO 123456789- 21,50', 'PEDIDO 123 - 456 - 789 - 21/12', 'LOJA 123 - 456', 'RUA EXEMPLO 123 - 456 - 789', 'COMPRA 21 - 12 - 2026 - 10:30']) assert.equal(maskDocs(d), d, d);
  for (const d of ['LOJA EXEMPLO 123.456.789- 00', 'LOJA EXEMPLO 123 - 456 - 789 - 00']) for (const x of [d, maskDocs(d)]) assert.equal(personTransfer(x), true, `não ensina regra: ${x}`);
  const t0 = Date.now(); for (const longo of ['123 - '.repeat(50000), '12 - 345 - 678 - '.repeat(20000), '123456789- '.repeat(20000)]) assert.equal(maskDocs(longo).length, longo.length); assert.ok(Date.now() - t0 < 5000, 'texto enorme não trava');
});
// LEO-6b: espaços soltos em volta dos separadores, espaços repetidos e um espaço entre todos os algarismos. A função pluggy usa a mesma máscara (cópia idêntica, travada em pluggy.test.js).
const MASCARA_LEO6B = [
  '123. 456. 789-00', '123 .456 .789 -00', '123 . 456 . 789 - 00', '123- 456- 789- 00', '123.456.789 / 00', '123 456 789/ 00', '123.456.789 -  00', '123  456  789  00', '123   456   789 - 00', '1 2 3 4 5 6 7 8 9 0 0', '***. 456. 789-**', // CPF
  '12. 345. 678/0001-90', '12 .345 .678 /0001 -90', '12 . 345 . 678 / 0001 - 90', '12.345.678/0001 -90', '12- 345- 678- 0001- 90', '12  345  678  0001  90', '1 2 3 4 5 6 7 8 0 0 0 1 9 0', '**. 345. 678/0001-**', // CNPJ
];
test('LEO-6b: CPF e CNPJ com espaços em qualquer lugar saem mascarados; CPF não ensina regra, CNPJ segue sendo empresa; valor, data, hora e pedido ficam', () => {
  for (const doc of MASCARA_LEO6B) for (const [a, b] of [['LOJA EXEMPLO ', ''], ['', ' LOJA EXEMPLO'], ['LOJA EXEMPLO ', ' 21/12'], ['21/12 LOJA (', ')']]) {
    const d = a + doc + b, quer = a + doc.replace(/\d/g, '*') + b, cpf = doc.replace(/[^\d*]/g, '').length === 11;
    assert.equal(maskDocs(d), quer, d); assert.equal(maskDocs(quer), quer, d); assert.equal(personTransfer(d), cpf, d); assert.equal(personTransfer(quer), cpf, quer);
  }
  for (const d of ['PEDIDO 123  456  789  21/12', 'TOTAL 123  456  789,00', 'R$ 123 . 456 . 789 , 00', 'LOJA 123. 456. 789- 12,50', 'COMPRA 21 12 2026 10 30', 'COMPRA 21 . 12 . 2026 - 10:30', 'PARCELA 03 10 100 200 300', 'LOJA 1 2 3 4 5 6 7 8 9 0', 'LOJA 1 2 3 4 5 6 7 8 9 0 1 2', 'FONE 0800 123 456 789']) { assert.equal(maskDocs(d), d, d); assert.equal(personTransfer(d), false, d); }
  const t0 = Date.now(); for (const longo of ['1 '.repeat(100000), '123   '.repeat(40000), '123 . '.repeat(40000), '12  345  678  '.repeat(15000)]) assert.equal(maskDocs(longo).length, longo.length); assert.ok(Date.now() - t0 < 5000, 'texto enorme não trava');
});
// Mascara a mais, de propósito, com a R5-05a.
export const MASCARA_A_MAIS_R5_05A = [
  ['PAGTO LOJA EXEMPLO PEDIDO 1234567890', 'PAGTO LOJA EXEMPLO PEDIDO **********'], // 10 dígitos em linha de pagamento: mesma forma do CPF sem o zero
  ['LOJA EXEMPLO PEDIDO 012345678901234', 'LOJA EXEMPLO PEDIDO ***************'], // 15 dígitos começando por zero
  ['COMPRA ifood@restaurante', 'COMPRA *****@***********'], // palavra@palavra tem a forma de e-mail cortado
  ['PEDIDO 1130000000 PIX LOJA EXEMPLO', 'PEDIDO ********** PIX LOJA EXEMPLO'], // 10 dígitos em linha com PIX, agora também antes da palavra
];
test('R5-05a: limites declarados e o que mascara a mais', () => {
  for (const d of NAO_COBRE_R5_05A) assert.equal(maskDocs(d), d, d);
  for (const [d, quer] of MASCARA_A_MAIS_R5_05A) assert.equal(maskDocs(d), quer, d);
});
test('R5-05a: os formatos novos de CPF também contam como pagamento a pessoa (a linha não ensina regra)', () => {
  for (const d of ['LOJA EXEMPLO 123-456-789-00', 'LOJA EXEMPLO 123.456.789.00', 'LOJA EXEMPLO 123.456.789–00', 'LOJA EXEMPLO 123.456.789 -00']) assert.equal(personTransfer(d), true, d);
  for (const d of ['SUPERMERCADO EXEMPLO 21-12-2026', 'LOJA EXEMPLO PEDIDO 4567812']) assert.equal(personTransfer(d), false, d);
});
test('R5-05a, entrada hostil: os padrões novos (acento, espaço antes da arroba, 9 separado) não travam com texto enorme', () => {
  const t0 = Date.now();
  for (const longo of ['á'.repeat(200000), 'a @'.repeat(60000), "o'".repeat(100000) + '@', 'PIX ' + '11 9 '.repeat(40000), 'PIX ' + '9 0000-'.repeat(30000), 'TED ' + '123-'.repeat(50000), 'TED ' + '0'.repeat(200000), '12.345.678 / '.repeat(15000), 'PIX*'.repeat(50000), 'é@'.repeat(100000)]) assert.equal(maskDocs(longo).length, longo.length);
  assert.ok(Date.now() - t0 < 5000, `texto enorme em ${Date.now() - t0} ms`);
});
