-- 009_site_widgets_and_categories
-- 1) Allow 'Africa' (and any future editorial categories) in public.articles.
-- 2) Add public.site_settings for toggleable homepage widgets (Weather + 2027 Elections Countdown).
-- 3) Add public.trending_article_ids RPC to rank Trending Now from first-party page_views without exposing PII.
-- Idempotent: safe to run more than once.

do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.articles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.articles drop constraint %I', r.conname);
  end loop;
end $$;

create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (key, value) values
  ('show_weather_widget', 'true'),
  ('show_elections_countdown', 'true'),
  ('elections_target_date', '2027-08-10T06:00:00+03:00')
on conflict (key) do nothing;

alter table public.site_settings enable row level security;

revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

drop policy if exists site_settings_public_select on public.site_settings;
create policy site_settings_public_select on public.site_settings
  for select to anon, authenticated
  using (true);

drop policy if exists site_settings_staff_insert on public.site_settings;
create policy site_settings_staff_insert on public.site_settings
  for insert to authenticated
  with check (public.has_admin_role(array['super_admin', 'editor']));

drop policy if exists site_settings_staff_update on public.site_settings;
create policy site_settings_staff_update on public.site_settings
  for update to authenticated
  using (public.has_admin_role(array['super_admin', 'editor']))
  with check (public.has_admin_role(array['super_admin', 'editor']));

drop policy if exists site_settings_staff_delete on public.site_settings;
create policy site_settings_staff_delete on public.site_settings
  for delete to authenticated
  using (public.has_admin_role(array['super_admin', 'editor']));

create or replace function public.trending_article_ids(days_back int default 7, max_items int default 6)
returns table (article_id uuid, view_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if to_regclass('public.page_views') is null then
    return;
  end if;

  return query
    select pv.article_id, count(*)::bigint as view_count
    from public.page_views pv
    join public.articles a on a.id = pv.article_id
    where pv.article_id is not null
      and a.status = 'published'
      and pv.created_at >= now() - make_interval(days => greatest(1, least(days_back, 90)))
    group by pv.article_id
    order by view_count desc
    limit greatest(1, least(max_items, 24));
end;
$$;

revoke all on function public.trending_article_ids(int, int) from public;
grant execute on function public.trending_article_ids(int, int) to anon, authenticated;
