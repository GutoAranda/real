// Função `pluggy` (Supabase Edge Function). Este arquivo só liga o Deno ao atendente: as regras estão em nucleo.js,
// que é testado com `npm test`. Segredos lidos (nunca escritos em código, registro ou resposta):
//   API_KEY_PLUGGY (Client Secret), PLUGGY_CLIENT_ID, PLUGGY_ITEM_IDS, REAL_DONO_ID, REAL_ORIGEM e, opcional,
//   PLUGGY_CHAVE_DESDE. SUPABASE_URL e SUPABASE_ANON_KEY vêm da própria plataforma.
// Este arquivo NÃO foi executado: não há Deno nem conta Supabase na máquina da equipe. Ver OPEN-FINANCE.md, seção 11.
import { criar } from './nucleo.js';

Deno.serve(criar({
  env: (nome: string) => Deno.env.get(nome) ?? '',
  fetch: (url: string, opts?: RequestInit) => fetch(url, opts),
}));
