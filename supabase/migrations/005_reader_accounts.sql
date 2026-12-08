-- 005_reader_accounts
-- Reader accounts (free sign-up) + saved articles. Staff are promoted from readers by a Super Admin.

-- ---------------------------------------------------------------------------
-- 1. profiles: allow 'reader', new defaults, newsletter flag
-- ---------------------------------------------------------------------------
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('reader', 'super_admin', 'editor', 'ad_manager'));

alter table public.profiles
  alter column role set default 'reader',
  alter column is_active set default true;

alter table public.profiles
  add column if not exists newsletter_opt_in boolean not null default true;

-- ---------------------------------------------------------------------------
-- 2. New sign-ups become active readers
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), 'reader', true)
  on conflict (id) do nothing;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'auth.users'::regclass
      and p.proname = 'handle_new_user'
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Privileged columns: intentionally NO trigger or policy here.
--    004_profiles_self_guard (trigger profiles_guard_self_update) already blocks JWT callers
--    from changing their own role/is_active and anyone's id/email/created_at.
--    RLS profiles_select_own_or_super / profiles_update_own_or_super (001) already give
--    readers their own row and restrict other-user updates to active Super Admins.
--    A second guard trigger or *_own policies would only duplicate those.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 4. saved_articles
-- ---------------------------------------------------------------------------
create table if not exists public.saved_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  article_id uuid not null references public.articles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, article_id)
);

create index if not exists saved_articles_user_created_idx
  on public.saved_articles (user_id, created_at desc);
create index if not exists saved_articles_article_idx
  on public.saved_articles (article_id);

alter table public.saved_articles enable row level security;

revoke all on public.saved_articles from anon;
grant select, insert, delete on public.saved_articles to authenticated;

drop policy if exists saved_articles_select_own on public.saved_articles;
create policy saved_articles_select_own on public.saved_articles
  for select to authenticated
  using ((select auth.uid()) = user_id);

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

drop policy if exists saved_articles_delete_own on public.saved_articles;
create policy saved_articles_delete_own on public.saved_articles
  for delete to authenticated
  using ((select auth.uid()) = user_id);
