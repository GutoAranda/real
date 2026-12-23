// O que esconde documento, e-mail e telefone de terceiros num texto de banco, e as palavras que dizem "isto é
// movimento entre contas". Arquivo sem dependência nenhuma, de propósito: a função de servidor
// (supabase/functions/pluggy/mascara.js) carrega uma cópia IDÊNTICA dele, e um teste trava a igualdade dos dois
// (supabase/functions/pluggy/pluggy.test.js). Mudou aqui, copie para lá: `cp web/src/mascara.js supabase/functions/pluggy/`.

export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** A descrição sem acento, números, datas e pontuação, em minúsculas (sem o corte de 40 da chave de regra). */
export const fullKey = (desc) => norm(desc).replace(/[\d/.*#-]+/g, ' ').replace(/\s+/g, ' ').trim();

// Sinais de que quem recebeu é uma empresa, e não uma pessoa. "MEI" e "EIRELI" ficam de fora de propósito: o nome
// de quem é MEI é o nome da própria pessoa ("FULANO DE TAL MEI"). "loja" e "qrs" também ficaram de fora (rodada 4):
// "PIX LOJA DA BELTRANA" e "PIX QRS FULANO DE TAL" (PIX por QR Code para uma pessoa) trazem nome de gente.
export const EMPRESA = /\b(ltda|epp|cia|comercio|comercial|servicos|pagamentos|industria|distribuidora|supermercados?|restaurante|farmacia|posto)\b/;
// Movimento de dinheiro entre contas: PIX (também colado no nome, "PIXFULANO", e soletrado, "P I X"), TED, DOC,
// transferência (inclusive com erro de digitação, "tranferencia"), "Pagamento Fulano", remetente ("REM:"), envio e resgate.
// Palavra que só começa com "pix" ("Pixel", "Pixar") não é PIX.
export const MOVE = /\b(pix(?!el|ar\b|ie\b)\w*|p i x|ted|doc|tev|tran[sz]?f\w*|pagamento|pagto|pgto|pag|rem|remet\w*|remessa|envio|envi[ao]d[oa]s?|resgate\w*)\b/;
export const SO_PESSOA = /\b(mei|eireli|cpf)\b/;
// Número com formato de CPF (11 dígitos) ou CNPJ (14), inclusive já meio escondido pelo banco ("***.456.789-**").
// Separadores aceitos: entre os blocos, ponto, espaço ou hífen; antes dos dois últimos do CPF, hífen, travessão, barra,
// ponto ou espaço, com um espaço antes se houver ("123.456.789-00", "123 456 789 00", "123.456.789/00", "123-456-789-00",
// "123.456.789.00", "123.456.789 -00", "12345678900"); no CNPJ, barra (com ou sem espaço em volta) ou espaço, e hífen,
// ponto ou espaço no fim ("12.345.678/0001-90", "12 345 678 0001 90", "12.345.678 / 0001-90", "12.345.678/0001.90") e também
// só com hífens ("12-345-678-0001-90"). Hífen com espaço dos dois lados antes dos dois últimos ("123.456.789 - 00"): só se
// não vier "/", "." ou "," com dígito em seguida ("PEDIDO 123456789 - 21/12" é número e data).
// O espaço pode vir só depois desse hífen ("123.456.789- 00"), com a mesma ressalva, ou em volta de todos ("123 - 456 - 789 - 00").
// Não pega o que está grudado em mais dígitos (NSU), com duas exceções (DOC_ZERO): 15 dígitos começando por zero e 13
// começando por dois zeros, que é como alguns bancos escrevem CNPJ e CPF, com zeros à esquerda.
// Com espaços soltos (LEO-6b): até três espaços antes e depois de cada separador, ou só espaços, em qualquer mistura ("123. 456. 789 - 00",
// "123  456  789  00", "12.345.678/ 0001 -90"), e um espaço entre todos os algarismos ("1 2 3 4 5 6 7 8 9 0 0"). Também não vale se depois vier data, hora ou centavos.
const D = '[\\d*•]', TR = '\\-–—', FIM = ` ?[${TR}] (?=${D}{2}(?![/.,]\\d))`, SOLTO = ` [${TR}] `;
const ENTRE = ` {0,3}[.${TR}]? {0,3}`, FIM_SOLTO = ` {0,3}[.${TR}/]? {0,3}${D}{2}(?! ?[/.,:]\\d)`, UM = `(?<!(?<!${D})${D} )${D}(?: ${D})`, SO_UM = `(?! ${D}(?!${D})|[/.,:]${D})`;
const CPF_SOLTO = `${D}{3}${ENTRE}${D}{3}${ENTRE}${D}{3}${FIM_SOLTO}|${UM}{10}${SO_UM}`, CNPJ_SOLTO = `${D}{2}${ENTRE}${D}{3}${ENTRE}${D}{3} {0,3}[/.${TR}]? {0,3}${D}{4}${FIM_SOLTO}|${UM}{13}${SO_UM}`;
const DOC_NUM = new RegExp(`(?<![\\d*•])(?:${D}{2}${SOLTO}${D}{3}${SOLTO}${D}{3}${SOLTO}${D}{4}${FIM}${D}{2}|${D}{3}${SOLTO}${D}{3}${SOLTO}${D}{3}${FIM}${D}{2}|${D}{2}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?: ?/ ?|[ ${TR}])?${D}{4}(?:${FIM}|[.${TR} ])?${D}{2}|${D}{3}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?:${FIM}| ?[${TR}/.]| )?${D}{2}|${CNPJ_SOLTO}|${CPF_SOLTO})(?![\\d*•])`, 'g');
const DOC_ZERO = /(?<![\d*•])(?:0\d{14}|00\d{11})(?![\d*•])/g;
// CPF que perdeu o zero da frente (10 dígitos juntos): só é escondido em linha de transferência (MOVE), onde um número
// solto desse tamanho quase sempre é documento ou telefone. Não pega valor ("1234567890,12").
const DOC_DEZ = /(?<![\d*•])\d{10}(?![\d*•])(?![.,]\d)/g;
// CNPJ com letras (formato novo: 12 letras ou números e 2 dígitos no fim). Escrito com a barra ("12.ABC.345/01DE-35",
// pontos e hífen opcionais, sem espaço) ou tudo junto ("12ABC34501DE35"). Para não pegar palavra comum, com a barra
// exige ao menos 4 dígitos e ao menos um deles nos 8 primeiros caracteres ("DEZEMBRO/2026-12" é mês de referência, não
// CNPJ); tudo junto exige ao menos uma letra e 6 dígitos.
const A = '[A-Za-z\\d]', FORA = '[A-Za-z\\d*•]';
const CNPJ_ALFA = new RegExp(`(?<!${FORA})${A}{2}\\.?${A}{3}\\.?${A}{3}/${A}{4}-?\\d{2}(?!${FORA})`, 'g');
const CNPJ_ALFA_JUNTO = new RegExp(`(?<!${FORA})${A}{12}\\d{2}(?!${FORA})`, 'g');
const nDig = (m) => m.replace(/\D/g, '').length;
const SO_CPF = /(?<!\d)00(?:00)?\d{11}(?!\d)|(?<!\d)\d{3}(?: [\-–—] |[. \-–—]?)\d{3}(?: [\-–—] |[. \-–—]?)\d{3}(?: ?[\-–—] (?=\d{2}(?![/.,]\d))| ?[\-–—/.]| )?\d{2}(?!\d)/; // os mesmos separadores de DOC_NUM, e com zeros à esquerda
export const CPF = new RegExp(`${SO_CPF.source}|(?<![\\d*•])(?:${CPF_SOLTO.replaceAll(D, '\\d')})(?!\\d)`);
// O mesmo desenho de CPF já escondido, inteiro ou em parte ("***.***.***-**", "***.456.789-**", onze asteriscos), ou o de
// 15 ou 13 posições com zeros à esquerda (pode ser CPF). É como a função de servidor manda: sem isto o app não saberia que havia
// um CPF ali (OF-R2-04). O desenho de CNPJ ("**.***.***/****-**") não entra: é de empresa.
export const CPF_ESCONDIDO = new RegExp(`(?<![\\d*•])(?=[^*•]*[*•])(?:${D}{3}${SOLTO}${D}{3}${SOLTO}${D}{3}${FIM}${D}{2}|${D}{3}[. ${TR}]?${D}{3}[. ${TR}]?${D}{3}(?:${FIM}| ?[${TR}/.]| )?${D}{2}|${D}{15}|${D}{13}|${CPF_SOLTO})(?![\\d*•])`);
// E-mail (chave PIX ou não): tamanhos limitados para o texto longo não travar a leitura.
// Aceita letra com acento e apóstrofo antes da arroba ("joão.detal@", "o'fulano@"), e-mail que o banco cortou antes do
// fim ("fulano.detal@exemplo", sem ".com") e um espaço solto antes da arroba quando o domínio vem inteiro ("fulano @exemplo.test").
const EMAIL = /[\p{L}\p{N}._%+*'-]{1,64}(?:@[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){0,4}| @[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63}){1,4})/gu;
// Onde começa o PIX na descrição ("PIX", "PIXFULANO", "P I X"; "Pixel" e "Pixar" não são PIX).
const PIX = /\bpix(?!el|ar\b|ie\b)|\bp i x\b/i;
// Telefone com DDD, só em linha que tem a palavra PIX (chave PIX), antes ou depois dela: "(11) 90000-0000",
// "11 90000 0000", "+55 11 90000-0000", "5511900000000", "1130000000", com o 9 separado ("(11) 9 0000-0000") e com
// travessão. Sem DDD não é reconhecido. Não começa depois de "/" nem depois de "-" ou "." que vem de um dígito (resto de
// data: "21-12-2026 1030"), nem no meio de uma sequência já escondida, nem é seguido de centavos (valor). Pode começar
// logo depois de um "*" sozinho ("PIX*11 90000 0000").
const FONE = /(?<![\d•/])(?<![\d*•]\*)(?<!\d[-.])(?:\+?55[ .-]?)?\(?0?\d{2}\)?[ .-]?(?:9[ .-]?)?\d{4}[ .\-–—]?\d{4}(?![\d*•])(?![.,]\d)/g;
const estrelas = (m) => m.replace(/[\p{L}\p{N}•]/gu, '*');
/**
 * Esconde, num texto de extrato, o que identifica outra pessoa ou empresa, trocando letras e dígitos por "*" e deixando
 * a pontuação ("123.456.789-00" -> "***.***.***-**"; "fulano@exemplo.test" -> "******@*******.****"):
 * - e-mail, em qualquer descrição;
 * - telefone com DDD, só em linha que tem a palavra PIX;
 * - CPF e CNPJ nos formatos de DOC_NUM, com zeros à esquerda (DOC_ZERO), CPF de 10 dígitos em linha de transferência
 *   (DOC_DEZ), e CNPJ com letras (CNPJ_ALFA, CNPJ_ALFA_JUNTO).
 * É o que vai para a anotação do lançamento importado: esses dados não são guardados no aparelho nem enviados à conta.
 * O tamanho do texto não muda. Sequência sem nenhum dígito (só máscara) fica igual. O NOME que o banco escreveu fica.
 * O que cobre e o que não cobre, com exemplos: web/src/extrato-mascara.test.js e README ("Anotação do extrato").
 */
export function maskDocs(s) {
  let t = String(s ?? '').replace(EMAIL, estrelas);
  if (PIX.test(t)) t = t.replace(FONE, estrelas);
  if (MOVE.test(fullKey(t))) t = t.replace(DOC_DEZ, estrelas);
  return t
    .replace(DOC_ZERO, estrelas)
    .replace(CNPJ_ALFA, (m) => (nDig(m) >= 4 && /\d/.test(m.replace(/\./g, '').slice(0, 8)) ? estrelas(m) : m))
    .replace(CNPJ_ALFA_JUNTO, (m) => (nDig(m) >= 6 && /[A-Za-z]/.test(m) ? estrelas(m) : m))
    .replace(DOC_NUM, (m) => (/\d{3}/.test(m.replace(/\D/g, '')) ? m.replace(/[\d•]/g, '*') : m));
}

// Caracteres que não se veem e mudam o que se lê (ordens OF-C15 e OF-S03): a família inteira do padrão Unicode, e não uma
// lista: os "ignoráveis" (largura zero, juntadores, seletores de variação, hífen invisível), os de direção do texto
// ("LOJA<U+202E>OLEP" aparece na tela como "LOJAPELO"), os de formato (categoria Cf) e o braile vazio (U+2800, que
// aparece como espaço). Um deles no meio de um CPF bastava para o número passar sem máscara.
// Escritos com \p e \u de propósito: o arquivo não deve conter o caractere que ele procura. Precisa da marca `u`.
export const INVISIVEL = /[\p{Default_Ignorable_Code_Point}\p{Bidi_Control}\p{Cf}\u2800]/u;
const INVISIVEIS = new RegExp(INVISIVEL.source, 'gu');
// Algarismo de outra escrita vira o comum: os blocos têm sempre os dez em ordem, de 0 a 9.
const algarismo = (ch) => { const c = ch.codePointAt(0); let n = 0; while (n < 200 && /\p{Nd}/u.test(String.fromCodePoint(c - n - 1))) n++; return String(n % 10); };
/**
 * Texto de fora como ele se lê: sem os invisíveis (saem sem deixar espaço: "MER<U+200B>CADO" é "MERCADO"), com as formas
 * largas e de outras escritas trocadas pelas comuns (NFKC e algarismos), sem acento pendurado em algarismo e com um hífen
 * só. É o que tem de vir ANTES da máscara. Rodar duas vezes dá o mesmo; é assim que o validador do app confere (of.js).
 */
export const semInvisivel = (s) => String(s ?? '').replace(INVISIVEIS, '').normalize('NFKC').replace(INVISIVEIS, '')
  .replace(/(?![0-9])\p{Nd}/gu, algarismo).replace(/(?<=\d)\p{M}+/gu, '').replace(/[\u2010-\u2012\u2015\u2212]/g, '-');
// Só as viradas de direção: é o que a tela tira de QUALQUER texto antes de mostrar (esc, em app.js). O juntador de
// largura zero (U+200D) fica: é ele que monta emoji composto numa anotação escrita pelo dono.
const VIRADAS = /[\u202a-\u202e\u2066-\u2069]/g;
export const semVirada = (s) => String(s ?? '').replace(VIRADAS, '');
