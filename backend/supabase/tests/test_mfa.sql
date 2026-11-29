\set ON_ERROR_STOP on
do $$ declare aid uuid; r jsonb; begin
  select user_id into aid from hns.admins where role='owner' limit 1;
  if aid is null then insert into auth.users(email) values ('boss2@x.in') returning id into aid; insert into hns.admins values (aid,'boss2@x.in','owner'); end if;
  update hns.settings set admin_require_mfa = true;
  set role authenticated;
  perform set_config('request.jwt.claim.sub', aid::text, false);
  perform set_config('request.jwt.claims', '{"aal":"aal1"}', false);
  r := public.hns_admin_teams(); if r->>'error' <> 'forbidden' then raise exception 'aal1 should be forbidden: %', r; end if;
  r := public.hns_admin_me(); if not (r->>'needs_mfa')::bool or (r->>'is_admin')::bool then raise exception 'me should need mfa: %', r; end if;
  perform set_config('request.jwt.claims', '{"aal":"aal2"}', false);
  r := public.hns_admin_teams(); if not (r->>'ok')::bool then raise exception 'aal2 should pass: %', r; end if;
  reset role; update hns.settings set admin_require_mfa = false;
  raise notice 'MFA TESTS PASSED';
end $$;
