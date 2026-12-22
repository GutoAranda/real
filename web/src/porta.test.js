// A porta dos pedidos ao Supabase (OF-R5-01): dado nunca sai sem sessão. Endereço e chaves fictícios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { soComSessao } from './porta.js';

const URL_ = 'https://projeto.exemplo.test', CHAVE = 'sb_publishable_ficticia', foi = [];
const buscar = async (u, o) => { foi.push([String(u?.url ?? u), new Headers(o?.headers).get('authorization')]); return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }); };

test('sem sessão (sem token, ou com a chave pública no lugar dele) tabela, função e arquivo não saem; entrar e sair passam', async () => {
  const f = soComSessao(CHAVE, buscar);
  for (const p of ['/rest/v1/real_docs?id=eq.m', '/rest/v1', '/functions/v1/pluggy/estado', '/storage/v1/object/x']) for (const headers of [{}, { Authorization: `Bearer ${CHAVE}` }, { authorization: 'Bearer ' }, undefined, new Headers({ Authorization: `bearer ${CHAVE}` })]) await assert.rejects(f(URL_ + p, { headers }), TypeError);
  assert.equal(foi.length, 0);
  await f(`${URL_}/auth/v1/logout`, { headers: { Authorization: `Bearer ${CHAVE}` } }); await f(new URL(`${URL_}/rest/v1/real_docs`), { headers: { Authorization: 'Bearer sessao' } }); await f(new Request(`${URL_}/rest/v1/real_docs`, { headers: { Authorization: 'Bearer sessao' } }));
  assert.equal(foi.length, 3);
});

test('com a biblioteca do Supabase de verdade: sem sessão, a leitura volta como erro de rede (a fila guarda e tenta depois) e nada sai', async () => {
  foi.length = 0;
  const s = createClient(URL_, CHAVE, { global: { fetch: soComSessao(CHAVE, buscar) }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await s.from('real_docs').select('data').eq('id', 'm-2026-12');
  assert.equal(foi.length, 0); assert.equal(data, null); assert.match(error.message, /fetch/i); assert.ok(!error.code, 'sem código: o app lê como "sem rede" (netErr)');
});
