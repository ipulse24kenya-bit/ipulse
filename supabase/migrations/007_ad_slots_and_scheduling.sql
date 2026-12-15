-- 007_ad_slots_and_scheduling
-- New ad placements (sidebar rails, extra in-feed banners, floating promo pop-up), booking
-- start/end dates + quoted KES price, and a public availability calendar RPC.
-- Idempotent: safe to run more than once. The site works before this runs (new slots stay
-- hidden, bookings fall back to the legacy columns, availability falls back to live slots).

-- 1) Scheduling columns (already present on most installs; kept for safety).
alter table public.ad_slots add column if not exists starts_at timestamptz;
alter table public.ad_slots add column if not exists ends_at timestamptz;

-- 2) Allow new slot keys: drop any CHECK constraint that whitelists slot_key values.
do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.ad_slots'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%slot_key%'
  loop
    execute format('alter table public.ad_slots drop constraint %I', r.conname);
  end loop;

  for r in
    select conname from pg_constraint
    where conrelid = 'public.ad_bookings'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%requested_slot_key%'
  loop
    execute format('alter table public.ad_bookings drop constraint %I', r.conname);
  end loop;
end $$;

-- 3) Seed the new placements (hidden until staff configure them in /admin -> Ads & Bookings).
insert into public.ad_slots (slot_key, label, mode) values
  ('sidebar_rail_1', 'Sidebar Rail - Half Page', 'hidden'),
  ('sidebar_rail_2', 'Sidebar Rail - Box', 'hidden'),
  ('in_feed_3', 'In-Feed Banner - Below Hero', 'hidden'),
  ('in_feed_4', 'In-Feed Banner - Below Kenya vs World', 'hidden'),
  ('promo_popup', 'Floating Promo Pop-up', 'hidden')
on conflict (slot_key) do nothing;

-- 4) Booking window + quoted price.
alter table public.ad_bookings add column if not exists requested_start_date date;
alter table public.ad_bookings add column if not exists requested_end_date date;
alter table public.ad_bookings add column if not exists quoted_price_kes integer;
alter table public.ad_bookings add column if not exists duration_label text;

grant insert (requested_start_date, requested_end_date, quoted_price_kes, duration_label)
  on public.ad_bookings to anon, authenticated;

create index if not exists ad_bookings_slot_window_idx
  on public.ad_bookings (requested_slot_key, requested_start_date, requested_end_date)
  where status = 'approved';

-- 5) Public availability calendar: only exposes slot keys + date windows (no sponsor or contact data).
create or replace function public.ad_slot_calendar()
returns table (slot_key text, starts_at timestamptz, ends_at timestamptz, source text)
language sql
stable
security definer
set search_path = public
as $$
  select s.slot_key::text, s.starts_at, s.ends_at, 'slot'::text
  from public.ad_slots s
  where s.mode = 'direct'
    and (s.desktop_image_url is not null or s.mobile_image_url is not null)
    and (s.ends_at is null or s.ends_at > now())
  union all
  select b.requested_slot_key::text,
         b.requested_start_date::timestamptz,
         (b.requested_end_date + 1)::timestamptz,
         'booking'::text
  from public.ad_bookings b
  where b.status = 'approved'
    and b.requested_slot_key is not null
    and b.requested_start_date is not null
    and b.requested_end_date is not null
    and b.requested_end_date >= current_date
$$;

revoke all on function public.ad_slot_calendar() from public;
grant execute on function public.ad_slot_calendar() to anon, authenticated;
