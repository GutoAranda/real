// Os apps irmãos do Real e onde cada um mora. É a ÚNICA fonte dos atalhos (cartão "Conta" e barra lateral).
//
// Os três apps ficam no MESMO endereço, cada um na sua pasta. A pasta de cada irmão vem da configuração de build
// (web/.env: VITE_ARANDA e VITE_MANGA) e é vazia por padrão: sem ela o atalho NÃO aparece, o Real não inventa endereço.
// O caminho não é escrito em nenhum outro lugar do código.

/**
 * O caminho do atalho a partir do valor configurado, ou '' se ele não define um lugar. Só serve caminho absoluto no
 * MESMO endereço: começa e termina com "/", sem domínio, sem "..", sem "//", sem consulta. Qualquer outra coisa ('./',
 * '', 'https://…', 'javascript:…') dá '' e o atalho não é desenhado.
 */
export function caminhoIrmao(base) {
  return typeof base === 'string' && /^\/(?:[A-Za-z0-9_~-][A-Za-z0-9._~-]*\/)+$/.test(base) ? base : '';
}

/** Os dois irmãos, na ordem em que aparecem; `href` é '' quando a pasta não foi configurada. `env` é o import.meta.env do build. */
export function irmaos(env = {}) {
  return [
    { id: 'aranda', nome: 'Aranda', href: caminhoIrmao(env?.VITE_ARANDA) },
    { id: 'manga', nome: 'Manga', href: caminhoIrmao(env?.VITE_MANGA) },
  ];
}

export const IRMAOS = irmaos(import.meta.env);
