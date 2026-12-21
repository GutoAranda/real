-- Tostão: um documento por assunto e por pessoa (configuração, fixas, metas, planos e um por mês de lançamentos).
-- Rodar uma vez no SQL Editor do mesmo projeto do Aranda e do Manga.
create table if not exists public.tostao_docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.tostao_docs enable row level security;

drop policy if exists "tostao_docs: cada pessoa só acessa os próprios" on public.tostao_docs;
create policy "tostao_docs: cada pessoa só acessa os próprios" on public.tostao_docs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.tostao_docs from anon;
grant select, insert, update, delete on public.tostao_docs to authenticated;
