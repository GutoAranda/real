// Os apps irmãos do Real e onde cada um mora. É a ÚNICA constante de onde saem os atalhos (cartão "Conta" e barra lateral).
//
// `base` é o valor de `base` no vite.config.js de cada app, copiado como está lá:
//   Aranda: web/vite.config.js do repositório treinos → base: './'
//   Manga:  web/vite.config.js do repositório manga   → base: './'
// Hoje os dois usam './' (caminho relativo, "funciona em qualquer subpasta"), que não diz em que pasta o app fica.
// Enquanto for assim, o atalho NÃO aparece: o Real não inventa endereço. Quando a pasta de cada app no endereço comum
// estiver decidida e o `base` dele virar um caminho absoluto (por exemplo '/pasta/'), copie o valor para cá.
export const IRMAOS = [
  { id: 'aranda', nome: 'Aranda', base: './' },
  { id: 'manga', nome: 'Manga', base: './' },
];

/**
 * O caminho do atalho a partir de um `base`, ou '' se ele não define um lugar. Só serve caminho absoluto no MESMO
 * endereço: começa e termina com "/", sem domínio, sem "..", sem "//", sem consulta. Qualquer outra coisa ('./', '',
 * 'https://…', 'javascript:…') dá '' e o atalho não é desenhado.
 */
export function caminhoIrmao(base) {
  return typeof base === 'string' && /^\/(?:[A-Za-z0-9_~-][A-Za-z0-9._~-]*\/)+$/.test(base) ? base : '';
}
