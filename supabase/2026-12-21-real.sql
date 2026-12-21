-- Real: um documento por assunto e por pessoa (configuração, fixas, metas, planos e um por mês de lançamentos).
-- Rodar uma vez no SQL Editor do mesmo projeto do Aranda e do Manga.
create table if not exists public.real_docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.real_docs enable row level security;

drop policy if exists "real_docs: cada pessoa só acessa os próprios" on public.real_docs;
create policy "real_docs: cada pessoa só acessa os próprios" on public.real_docs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.real_docs from anon;
grant select, insert, update, delete on public.real_docs to authenticated;
