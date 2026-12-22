// Sonda do Léo (OF-R1) sobre a ordem OF-C15: a família inteira de caracteres que não se veem, e não só os da lista.
// Uso: node entregas/open-finance/seguranca/sonda-invisiveis.mjs        Tudo fictício. Só lê; não altera nada.
// Pergunta 1: que caracteres invisíveis (padrão Unicode: Default_Ignorable_Code_Point, Bidi_Control, categoria Cf)
//             passam pela limpeza da função (semInvisivel + controles)?
// Pergunta 2: o que cada um que passa consegue fazer: (a) esconder um CPF fictício da máscara; (b) fazer o validador do
//             app aceitar a descrição; (c) impedir a regra ensinada ("mercado exemplo") de reconhecer a descrição.
// Sai com 1 se algum invisível passar.
import { cortar } from '../../../supabase/functions/pluggy/nucleo.js';
import { maskDocs, semInvisivel, fullKey } from '../../../web/src/mascara.js';
import { conferirItem } from '../../../web/src/of.js';

const hex = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
const conta = { tipo: 'conta', doc: '12345678909' };
const tx = (description) => ({ id: 'eeeeeeee-eeee-4eee-8eee-000000000001', description, currencyCode: 'BRL', amount: -10, date: '2026-12-10T00:00:00.000Z', type: 'DEBIT', status: 'POSTED' });
const faixa = { min: '2021-01-01', max: '2027-12-31' };
const familia = /[\p{Default_Ignorable_Code_Point}\p{Bidi_Control}\p{Cf}]/u;
const passam = [];
for (let cp = 0x80; cp <= 0xE0FFF; cp++) {
  if (cp >= 0xD800 && cp <= 0xDFFF) continue;
  const ch = String.fromCodePoint(cp);
  if (!familia.test(ch)) continue;
  const it = cortar(tx(`MER${ch}CADO EXEMPLO`), conta);
  if (it && it.desc !== 'MERCADO EXEMPLO' && it.desc !== 'MER CADO EXEMPLO') passam.push(cp);
}
// agrupa em faixas para caber na tela
const faixas = []; for (const cp of passam) { const u = faixas.at(-1); if (u && cp === u[1] + 1) u[1] = cp; else faixas.push([cp, cp]); }
console.log(`Invisíveis do padrão Unicode que a função NÃO tira da descrição: ${passam.length} caracteres em ${faixas.length} faixas`);
for (const [a, b] of faixas) console.log(`  ${hex(a)}${b > a ? ` a ${hex(b)}` : ''} (${b - a + 1})`);

console.log('\nO que um invisível que passa consegue fazer (um exemplo por faixa; CPF fictício 123.456.789-00):');
let escondeCpf = 0, validadorAceita = 0, quebraRegra = 0;
for (const [a] of faixas) {
  const ch = String.fromCodePoint(a);
  const comCpf = cortar(tx(`PIX ENVIADO 123.456${ch}.789-00 FULANO DE TAL`), conta).desc;
  const cpfVisivel = /123\.456.{0,2}\.789-00/u.test(comCpf);
  const item = { ...cortar(tx(`MER${ch}CADO EXEMPLO`), conta) };
  const aceito = conferirItem(item, faixa) === '';
  const chave = fullKey(item.desc) !== 'mercado exemplo';
  if (cpfVisivel) escondeCpf++; if (aceito) validadorAceita++; if (chave) quebraRegra++;
  console.log(`  ${hex(a)}: CPF sai sem máscara: ${cpfVisivel ? 'SIM' : 'não'}; validador do app aceita: ${aceito ? 'SIM' : 'não'}; regra "mercado exemplo" deixa de reconhecer: ${chave ? 'SIM' : 'não'}`);
}
console.log(`\nResumo: ${faixas.length} faixas passam; em ${escondeCpf} o CPF fictício sai sem máscara; em ${validadorAceita} o validador do app aceita; em ${quebraRegra} a regra ensinada não reconhece.`);

console.log('\nMesma família, sem invisível: dígitos que não são 0-9 comuns (CPF fictício):');
const largos = 'PIX ENVIADO \uFF11\uFF12\uFF13.\uFF14\uFF15\uFF16.\uFF17\uFF18\uFF19-\uFF10\uFF10 FULANO';
console.log(`  dígitos de largura inteira: máscara ${maskDocs(semInvisivel(largos)) === largos ? 'NÃO esconde' : 'esconde'}`);
const nb = 'PIX ENVIADO 123.456.789\u2011' + '00 FULANO';
console.log(`  hífen que não quebra (U+2011) antes dos dois últimos: máscara ${/789.00/u.test(maskDocs(nb)) ? 'NÃO esconde' : 'esconde'}`);
const nbsp = 'PIX ENVIADO 123\u00A0456\u00A0789\u00A000 FULANO';
console.log(`  espaço que não quebra (U+00A0) entre os blocos, direto na máscara: ${/123.456/u.test(maskDocs(nbsp)) ? 'NÃO esconde' : 'esconde'}; depois da limpeza da função: ${/123.456/u.test(cortar(tx(nbsp), conta).desc) ? 'NÃO esconde' : 'esconde'}`);
process.exit(passam.length ? 1 : 0);
