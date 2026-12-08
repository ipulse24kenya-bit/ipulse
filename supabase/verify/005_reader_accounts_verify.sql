-- Rolled-back RLS verification for 005_reader_accounts. Safe to run: everything is undone at the end.
-- Each check raises an exception on failure; success ends with a NOTICE 'ALL CHECKS PASSED'.
begin;

do $$
declare
  uid uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  pub_article uuid;
  p record;
  n int;
  failed boolean;
begin
  -- Throwaway users (trigger creates their profiles)
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (uid, 'rls-reader@example.test', '{"full_name":"RLS Reader"}', 'authenticated', 'authenticated'),
         (other, 'rls-other@example.test', '{"full_name":"Other"}', 'authenticated', 'authenticated');

  select * into p from public.profiles where id = uid;
  if p.role <> 'reader' or not p.is_active or p.full_name <> 'RLS Reader' or not p.newsletter_opt_in then
    raise exception 'FAIL: new-user profile not an active reader with full_name: %', row_to_json(p);
  end if;

  select id into pub_article from public.articles where status = 'published' limit 1;
  if pub_article is null then raise exception 'FAIL: need at least one published article to test'; end if;

  -- Act as the reader
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- saved_articles: own insert/select/delete
  insert into public.saved_articles (user_id, article_id) values (uid, pub_article);
  select count(*) into n from public.saved_articles where user_id = uid;
  if n <> 1 then raise exception 'FAIL: reader cannot read own saved row'; end if;
  delete from public.saved_articles where user_id = uid and article_id = pub_article;
  select count(*) into n from public.saved_articles where user_id = uid;
  if n <> 0 then raise exception 'FAIL: reader cannot delete own saved row'; end if;

  -- saved_articles: cannot write for someone else
  failed := false;
  begin
    insert into public.saved_articles (user_id, article_id) values (other, pub_article);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'FAIL: reader saved an article for another user'; end if;

  -- profiles: may update own newsletter flag / name
  update public.profiles set newsletter_opt_in = false, full_name = 'Renamed' where id = uid;
  select count(*) into n from public.profiles where id = uid and newsletter_opt_in = false and full_name = 'Renamed';
  if n <> 1 then raise exception 'FAIL: reader cannot update own newsletter_opt_in/full_name'; end if;

  -- profiles: may NOT change own role or is_active
  failed := false;
  begin
    update public.profiles set role = 'super_admin' where id = uid;
  exception when others then failed := true;
  end;
  select count(*) into n from public.profiles where id = uid and role = 'reader';
  if n <> 1 then raise exception 'FAIL: reader escalated own role'; end if;

  failed := false;
  begin
    update public.profiles set is_active = false where id = uid;
  exception when others then failed := true;
  end;
  select count(*) into n from public.profiles where id = uid and is_active;
  if n <> 1 then raise exception 'FAIL: reader changed own is_active'; end if;

  -- profiles: cannot touch another user's row
  update public.profiles set full_name = 'Hacked' where id = other;
  select count(*) into n from public.profiles where full_name = 'Hacked';
  if n <> 0 then raise exception 'FAIL: reader updated another profile'; end if;

  -- ad_bookings: no read access
  select count(*) into n from public.ad_bookings;
  if n <> 0 then raise exception 'FAIL: reader can read % ad_bookings', n; end if;

  -- articles: no drafts, no writes
  select count(*) into n from public.articles where status <> 'published';
  if n <> 0 then raise exception 'FAIL: reader can see % unpublished articles', n; end if;

  failed := false;
  begin
    insert into public.articles (title, slug, status) values ('RLS probe', 'rls-probe-' || uid, 'draft');
  exception when others then failed := true;
  end;
  if not failed then raise exception 'FAIL: reader inserted an article'; end if;

  update public.articles set title = title where id = pub_article;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: reader updated an article'; end if;

  -- has_admin_role is false for readers
  if public.has_admin_role(array['super_admin','editor','ad_manager']) then
    raise exception 'FAIL: has_admin_role true for a reader';
  end if;

  reset role;
  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
