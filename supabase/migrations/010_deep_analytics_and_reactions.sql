-- 010_deep_analytics_and_reactions
-- Deep first-party analytics (geo, platform/UTM, device, engaged time on story) + article reactions.
-- Idempotent: safe to run more than once.

-- 1) Extend page_views with geo, referral, device, and reading duration columns
alter table public.page_views add column if not exists country_code text default 'Unknown';
alter table public.page_views add column if not exists city text;
alter table public.page_views add column if not exists referrer_platform text default 'Direct';
alter table public.page_views add column if not exists referrer_host text;
alter table public.page_views add column if not exists utm_source text;
alter table public.page_views add column if not exists device_type text default 'desktop';
alter table public.page_views add column if not exists duration_seconds integer default 0;

-- 2) Extend ad_events with advertiser attribution, geo, platform, and device columns
alter table public.ad_events add column if not exists advertiser_name text;
alter table public.ad_events add column if not exists country_code text default 'Unknown';
alter table public.ad_events add column if not exists city text;
alter table public.ad_events add column if not exists referrer_platform text default 'Direct';
alter table public.ad_events add column if not exists device_type text default 'desktop';

-- 3) Indexes for analytics breakdown queries
create index if not exists page_views_country_created_idx
  on public.page_views (country_code, created_at desc);

create index if not exists page_views_platform_created_idx
  on public.page_views (referrer_platform, created_at desc);

create index if not exists page_views_device_created_idx
  on public.page_views (device_type, created_at desc);

-- 4) Reader reactions table (Like, Insightful, Important)
create table if not exists public.article_reactions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null,
  reaction_type text not null check (reaction_type in ('like', 'insightful', 'important')),
  session_hash text not null,
  created_at timestamptz not null default now(),
  unique (article_id, session_hash, reaction_type)
);

create index if not exists article_reactions_article_created_idx
  on public.article_reactions (article_id, created_at desc);

alter table public.article_reactions enable row level security;

revoke all on public.article_reactions from anon, authenticated;
grant select, insert, delete on public.article_reactions to anon, authenticated;

drop policy if exists article_reactions_public_select on public.article_reactions;
create policy article_reactions_public_select on public.article_reactions
  for select to anon, authenticated
  using (true);

drop policy if exists article_reactions_public_insert on public.article_reactions;
create policy article_reactions_public_insert on public.article_reactions
  for insert to anon, authenticated
  with check (
    reaction_type in ('like', 'insightful', 'important')
    and length(trim(session_hash)) > 0
  );

drop policy if exists article_reactions_public_delete on public.article_reactions;
create policy article_reactions_public_delete on public.article_reactions
  for delete to anon, authenticated
  using (length(trim(session_hash)) > 0);

-- 5) Safe duration update RPC (caps duration at 3600 seconds without granting broad UPDATE)
create or replace function public.record_page_duration(
  p_view_id uuid,
  p_session_hash text,
  p_seconds integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sec integer;
begin
  if p_view_id is null or p_session_hash is null or length(trim(p_session_hash)) = 0 then
    return;
  end if;

  v_sec := least(greatest(coalesce(p_seconds, 0), 0), 3600);

  update public.page_views
  set duration_seconds = greatest(coalesce(duration_seconds, 0), v_sec)
  where id = p_view_id
    and session_hash = p_session_hash;
end;
$$;

revoke all on function public.record_page_duration(uuid, text, integer) from public;
grant execute on function public.record_page_duration(uuid, text, integer) to anon, authenticated;

-- 6) Upgrade Trending Now RPC to blend page_views + weighted article_reactions
create or replace function public.trending_article_ids(days_back int default 7, max_items int default 6)
returns table (article_id uuid, view_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_cutoff timestamptz := now() - make_interval(days => greatest(1, least(days_back, 90)));
  v_limit int := greatest(1, least(max_items, 24));
begin
  if to_regclass('public.page_views') is null then
    return;
  end if;

  if to_regclass('public.article_reactions') is null then
    return query
      select pv.article_id, count(*)::bigint as view_count
      from public.page_views pv
      join public.articles a on a.id = pv.article_id
      where pv.article_id is not null
        and a.status = 'published'
        and pv.created_at >= v_cutoff
      group by pv.article_id
      order by view_count desc
      limit v_limit;
    return;
  end if;

  return query
    with scores as (
      select pv.article_id as aid, count(*)::bigint as score
      from public.page_views pv
      where pv.article_id is not null
        and pv.created_at >= v_cutoff
      group by pv.article_id
      union all
      select ar.article_id as aid, (count(*) * 3)::bigint as score
      from public.article_reactions ar
      where ar.created_at >= v_cutoff
      group by ar.article_id
    )
    select s.aid as article_id, sum(s.score)::bigint as view_count
    from scores s
    join public.articles a on a.id = s.aid
    where a.status = 'published'
    group by s.aid
    order by view_count desc
    limit v_limit;
end;
$$;

revoke all on function public.trending_article_ids(int, int) from public;
grant execute on function public.trending_article_ids(int, int) to anon, authenticated;
