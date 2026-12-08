-- 006_saved_articles_hardening
-- Delta on top of the live 005_reader_accounts: tighter grants, the "saved list" index,
-- and only published articles may be saved. Idempotent.

revoke all on public.saved_articles from anon;
revoke update, truncate, references, trigger on public.saved_articles from authenticated;
grant select, insert, delete on public.saved_articles to authenticated;

create index if not exists saved_articles_user_created_idx
  on public.saved_articles (user_id, created_at desc);

drop policy if exists saved_articles_insert_own on public.saved_articles;
create policy saved_articles_insert_own on public.saved_articles
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.articles a
      where a.id = article_id and a.status = 'published'
    )
  );
