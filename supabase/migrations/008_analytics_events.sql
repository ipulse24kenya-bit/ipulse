-- 008_analytics_events
-- Lightweight first-party page view and ad impression/click tracking.
-- Public visitors (anon/authenticated) can INSERT only; only active super_admin staff can SELECT.
-- Idempotent: safe to run more than once.

create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  article_id uuid,
  article_title text,
  session_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ad_events (
  id uuid primary key default gen_random_uuid(),
  slot_key text not null,
  ad_label text,
  event_type text not null check (event_type in ('impression', 'click')),
  path text not null,
  session_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists page_views_created_at_idx
  on public.page_views (created_at desc);

create index if not exists page_views_article_created_idx
  on public.page_views (article_id, created_at desc);

create index if not exists ad_events_created_at_idx
  on public.ad_events (created_at desc);

create index if not exists ad_events_slot_type_created_idx
  on public.ad_events (slot_key, event_type, created_at desc);

alter table public.page_views enable row level security;
alter table public.ad_events enable row level security;

revoke all on public.page_views from anon, authenticated;
revoke all on public.ad_events from anon, authenticated;

grant insert on public.page_views to anon, authenticated;
grant insert on public.ad_events to anon, authenticated;
grant select on public.page_views to authenticated;
grant select on public.ad_events to authenticated;

drop policy if exists page_views_public_insert on public.page_views;
create policy page_views_public_insert on public.page_views
  for insert to anon, authenticated
  with check (
    length(trim(path)) > 0
    and length(trim(session_hash)) > 0
  );

drop policy if exists page_views_super_admin_select on public.page_views;
create policy page_views_super_admin_select on public.page_views
  for select to authenticated
  using (public.has_admin_role(array['super_admin']));

drop policy if exists ad_events_public_insert on public.ad_events;
create policy ad_events_public_insert on public.ad_events
  for insert to anon, authenticated
  with check (
    length(trim(slot_key)) > 0
    and event_type in ('impression', 'click')
    and length(trim(path)) > 0
    and length(trim(session_hash)) > 0
  );

drop policy if exists ad_events_super_admin_select on public.ad_events;
create policy ad_events_super_admin_select on public.ad_events
  for select to authenticated
  using (public.has_admin_role(array['super_admin']));
