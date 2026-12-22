// A porta de saída dos pedidos ao Supabase (testada em porta.test.js).

/**
 * Um `fetch` que não deixa pedido de DADOS sair sem sessão. Sem sessão, a biblioteca do Supabase manda a chave pública no
 * lugar do token e o pedido vai assim mesmo: foi o que acontecia ao sair da conta com a fila de envio no meio de uma
 * repetição (OF-R5-01, 6 de 20 rodadas de scripts/troca-de-conta.cjs). O pedido barrado falha como rede caída: quem
 * chamou guarda a alteração e tenta depois. Vale para tabelas, funções e arquivos (`/rest`, `/functions`, `/storage`);
 * entrar, sair e renovar a sessão (`/auth`) passam sempre.
 * chave: a chave pública do projeto. buscar: o fetch de verdade (o teste troca).
 */
export const soComSessao = (chave, buscar = (...a) => globalThis.fetch(...a)) => async (pedido, opts = {}) => {
  const url = typeof pedido === 'string' ? pedido : pedido?.url ?? String(pedido);
  const h = new Headers(opts.headers ?? (typeof pedido === 'object' ? pedido?.headers : undefined) ?? {});
  const token = (h.get('authorization') || '').replace(/^Bearer(\s+|$)/i, '').trim();
  if (/^\/(rest|functions|storage)\/v1(\/|$)/.test(new URL(url).pathname) && (!token || token === chave)) throw new TypeError('Failed to fetch: sem sessão');
  return buscar(pedido, opts);
};
