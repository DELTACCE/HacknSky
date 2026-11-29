-- =============================================================================
-- HACKnSKY registration backend  ·  Supabase (Postgres 15+)
--
-- HOW TO RUN: Supabase dashboard → SQL Editor → New query → paste this whole
-- file → Run. It is safe to re-run (idempotent).
--
-- SECURITY MODEL
--   * All data lives in the private schema `hns`. The `anon` and `authenticated`
--     roles have NO privileges on it, so the Data API can never read or write
--     the tables directly, even if someone forgets to enable RLS.
--   * The website talks only to the `public.hns_*` functions below. They are
--     SECURITY DEFINER with an empty search_path, validate every field again
--     on the server, and rate-limit by IP.
--   * Admin functions check the caller against `hns.admins` (a Supabase Auth
--     user who has been explicitly added). Anonymous callers get "forbidden".
--   * The service-role key is never used by the website. Do not put it in the
--     repo or the site.
-- =============================================================================

create schema if not exists hns;
revoke all on schema hns from public, anon, authenticated;

-- ---------------------------------------------------------------- settings --
create table if not exists hns.settings (
  id                int primary key check (id = 1),
  registration_open boolean     not null default true,   -- master switch (admin dashboard)
  opens_at          timestamptz not null default timestamptz '2026-12-14 00:00:00+05:30',
  closes_at         timestamptz not null default timestamptz '2027-01-02 23:59:59+05:30',
  join_grace_hours  int         not null default 48 check (join_grace_hours between 0 and 336),
  max_teams         int         not null default 150 check (max_teams between 1 and 5000),
  admin_require_mfa boolean     not null default false,  -- when true, admin functions demand a 2-step (aal2) session
  announcement      text        check (announcement is null or length(announcement) <= 280),
  updated_at        timestamptz not null default now()
);
insert into hns.settings (id) values (1) on conflict do nothing;

-- ------------------------------------------------------------------- teams --
create table if not exists hns.teams (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  team_name     text not null,
  project_title text not null,
  track         text not null,
  abstract      text not null,
  status        text not null default 'incomplete' check (status in (
                  'incomplete','submitted','under_review','shortlisted','selected',
                  'not_selected','deposit_pending','deposit_verified','confirmed','withdrawn')),
  admin_note    text check (admin_note is null or length(admin_note) <= 1000),
  consent_at    timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  completed_at  timestamptz,
  updated_at    timestamptz not null default now()
);
create unique index if not exists teams_name_uq on hns.teams (lower(team_name));

create table if not exists hns.members (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references hns.teams(id) on delete cascade,
  seat       smallint not null check (seat in (1, 2)),
  full_name  text not null,
  email      text not null,
  phone      text not null,
  department text not null,
  year       text not null,
  roll_no    text not null,
  github     text not null,
  linkedin   text,
  created_at timestamptz not null default now(),
  constraint members_team_seat_uq unique (team_id, seat)
);
-- A student can be on exactly one team: enforced by the database, not the UI.
create unique index if not exists members_email_uq on hns.members (lower(email));
create unique index if not exists members_roll_uq  on hns.members (upper(roll_no));

-- ------------------------------------------------- admins, audit, rate limit --
create table if not exists hns.admins (
  user_id    uuid primary key,                       -- = auth.users.id
  email      text not null,
  role       text not null default 'organiser' check (role in ('owner','organiser','viewer')),
  created_at timestamptz not null default now()
);
create table if not exists hns.audit (
  id          bigserial primary key,
  at          timestamptz not null default now(),
  admin_id    uuid,
  admin_email text,
  action      text not null,
  team_id     uuid,
  detail      jsonb
);
create table if not exists hns.rate (
  key    text        not null,
  bucket timestamptz not null,
  n      int         not null default 1,
  primary key (key, bucket)
);

-- for databases created from an earlier version of this file
alter table hns.settings add column if not exists admin_require_mfa boolean not null default false;

alter table hns.settings enable row level security;
alter table hns.teams    enable row level security;
alter table hns.members  enable row level security;
alter table hns.admins   enable row level security;
alter table hns.audit    enable row level security;
alter table hns.rate     enable row level security;
revoke all on all tables    in schema hns from public, anon, authenticated;
revoke all on all sequences in schema hns from public, anon, authenticated;

-- ------------------------------------------------------- internal helpers ----
create or replace function hns.reg_state() returns text
language sql stable security definer set search_path = '' as $$
  select case when now() < opens_at then 'soon'
              when not registration_open or now() > closes_at then 'closed'
              else 'open' end
  from hns.settings where id = 1
$$;

create or replace function hns.hit(p_action text, p_limit int, p_window interval default interval '10 minutes')
returns boolean language plpgsql security definer set search_path = '' as $$
declare hdr text; hj json; ip text; k text; total int;
begin
  hdr := nullif(current_setting('request.headers', true), '');
  hj  := case when hdr is null then null else hdr::json end;
  ip  := coalesce(
           nullif(btrim(hj ->> 'cf-connecting-ip'), ''),
           nullif(btrim(hj ->> 'x-real-ip'), ''),
           nullif(btrim(split_part(coalesce(hj ->> 'x-forwarded-for', ''), ',', 1)), ''),
           'unknown');
  k := p_action || ':' || md5(ip);
  insert into hns.rate (key, bucket, n) values (k, date_trunc('minute', now()), 1)
    on conflict (key, bucket) do update set n = hns.rate.n + 1;
  select coalesce(sum(n), 0) into total from hns.rate where key = k and bucket > now() - p_window;
  if random() < 0.02 then delete from hns.rate where bucket < now() - interval '1 day'; end if;
  return total <= p_limit;
end $$;

-- validated text field: trims, collapses whitespace (unless multiline), length-checks
create or replace function hns.txt(j jsonb, k text, lo int, hi int, fld text, req boolean default true, multiline boolean default false)
returns text language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  v := case when jsonb_typeof(j -> k) = 'string' then j ->> k else null end;
  v := coalesce(v, '');
  if multiline then v := btrim(replace(v, E'\r\n', E'\n')); else v := regexp_replace(btrim(v), '\s+', ' ', 'g'); end if;
  if v ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]' then raise exception 'invalid' using errcode = 'HN001', hint = fld; end if;
  if v = '' and not req then return null; end if;
  if length(v) < lo or length(v) > hi then raise exception 'invalid' using errcode = 'HN001', hint = fld; end if;
  return v;
end $$;

create or replace function hns.parse_member(m jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare em text; ph text; yr text; gh text; li text; rn text;
begin
  if m is null or jsonb_typeof(m) <> 'object' then raise exception 'invalid' using errcode = 'HN001', hint = 'member'; end if;
  em := lower(hns.txt(m, 'email', 5, 254, 'email'));
  if em !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'invalid' using errcode = 'HN001', hint = 'email'; end if;
  ph := regexp_replace(hns.txt(m, 'phone', 10, 20, 'phone'), '[\s-]', '', 'g');
  if ph !~ '^(\+?91)?[6-9][0-9]{9}$' then raise exception 'invalid' using errcode = 'HN001', hint = 'phone'; end if;
  ph := '+91' || right(ph, 10);
  yr := hns.txt(m, 'year', 1, 1, 'year');
  if yr !~ '^[1-5]$' then raise exception 'invalid' using errcode = 'HN001', hint = 'year'; end if;
  rn := upper(hns.txt(m, 'roll_no', 3, 24, 'roll_no'));
  if rn !~ '^[A-Z0-9][A-Z0-9/_.-]*$' then raise exception 'invalid' using errcode = 'HN001', hint = 'roll_no'; end if;
  gh := hns.txt(m, 'github', 10, 120, 'github');
  if gh !~* '^https://(www\.)?github\.com/[a-z0-9][a-z0-9-]{0,38}/?$' then raise exception 'invalid' using errcode = 'HN001', hint = 'github'; end if;
  li := hns.txt(m, 'linkedin', 10, 200, 'linkedin', false);
  if li is not null and li !~* '^https://([a-z]{2,3}\.)?linkedin\.com/(in|pub)/[a-z0-9_%-]{2,100}/?$' then raise exception 'invalid' using errcode = 'HN001', hint = 'linkedin'; end if;
  return jsonb_build_object(
    'full_name',  hns.txt(m, 'full_name', 2, 80, 'full_name'),
    'email',      em, 'phone', ph, 'year', yr, 'roll_no', rn, 'github', gh, 'linkedin', li,
    'department', hns.txt(m, 'department', 2, 80, 'department'));
end $$;

create or replace function hns.new_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; c text; i int;
begin
  loop
    b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    c := 'HNS-';
    for i in 0..5 loop c := c || substr(alphabet, (get_byte(b, i) % 31) + 1, 1); end loop;
    exit when not exists (select 1 from hns.teams where code = c);
  end loop;
  return c;
end $$;

create or replace function hns.admin_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role
  from hns.admins a, hns.settings s
  where a.user_id = auth.uid() and s.id = 1
    and (not s.admin_require_mfa or coalesce(auth.jwt() ->> 'aal', '') = 'aal2')
$$;

create or replace function hns.log(p_action text, p_team uuid, p_detail jsonb default null) returns void
language sql security definer set search_path = '' as $$
  insert into hns.audit (admin_id, admin_email, action, team_id, detail)
  values (auth.uid(), (select email from hns.admins where user_id = auth.uid()), p_action, p_team, p_detail)
$$;

-- =============================================================================
-- PUBLIC API (called by the website with the anon key)
-- =============================================================================

create or replace function public.hns_settings() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('state', hns.reg_state(), 'opens_at', opens_at, 'closes_at', closes_at, 'announcement', announcement)
  from hns.settings where id = 1
$$;

create or replace function public.hns_create_team(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_name text; v_title text; v_track text; v_abs text; v_m jsonb; v_code text; v_tid uuid; f text; c text;
begin
  if not hns.hit('create', 40) then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if hns.reg_state() = 'soon'   then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if hns.reg_state() = 'closed' then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if (select count(*) from hns.teams) >= (select max_teams from hns.settings where id = 1) then
    return jsonb_build_object('ok', false, 'error', 'full');
  end if;
  begin
    if p is null or jsonb_typeof(p) <> 'object' then raise exception 'invalid' using errcode = 'HN001', hint = 'form'; end if;
    if p -> 'consent' is distinct from 'true'::jsonb then raise exception 'invalid' using errcode = 'HN001', hint = 'consent'; end if;
    v_name  := hns.txt(p, 'team_name', 2, 40, 'team_name');
    v_title := hns.txt(p, 'project_title', 3, 100, 'project_title');
    v_track := hns.txt(p, 'track', 2, 40, 'track');
    v_abs   := hns.txt(p, 'abstract', 200, 2500, 'abstract', true, true);
    v_m     := hns.parse_member(p -> 'member');
    if exists (select 1 from hns.teams where lower(team_name) = lower(v_name)) then
      return jsonb_build_object('ok', false, 'error', 'team_name_taken');
    end if;
    v_code := hns.new_code();
    insert into hns.teams (code, team_name, project_title, track, abstract)
      values (v_code, v_name, v_title, v_track, v_abs) returning id into v_tid;
    insert into hns.members (team_id, seat, full_name, email, phone, department, year, roll_no, github, linkedin)
      values (v_tid, 1, v_m ->> 'full_name', v_m ->> 'email', v_m ->> 'phone', v_m ->> 'department',
              v_m ->> 'year', v_m ->> 'roll_no', v_m ->> 'github', v_m ->> 'linkedin');
    return jsonb_build_object('ok', true, 'code', v_code, 'team_name', v_name);
  exception
    when sqlstate 'HN001' then
      get stacked diagnostics f = pg_exception_hint;
      return jsonb_build_object('ok', false, 'error', 'invalid', 'field', f);
    when unique_violation then
      get stacked diagnostics c = constraint_name;
      return jsonb_build_object('ok', false, 'error',
        case c when 'teams_name_uq' then 'team_name_taken' when 'teams_code_key' then 'retry' else 'duplicate_member' end);
  end;
end $$;

create or replace function public.hns_join_team(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_m jsonb; t hns.teams; lead_name text; st text; s hns.settings; f text; c text;
begin
  if not hns.hit('join', 40) then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into s from hns.settings where id = 1;
  st := hns.reg_state();
  if st = 'soon' then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  -- partners may still join an existing team for a grace period after the main window closes
  if not s.registration_open or now() > s.closes_at + make_interval(hours => s.join_grace_hours) then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;
  begin
    if p is null or jsonb_typeof(p) <> 'object' then raise exception 'invalid' using errcode = 'HN001', hint = 'form'; end if;
    if p -> 'consent' is distinct from 'true'::jsonb then raise exception 'invalid' using errcode = 'HN001', hint = 'consent'; end if;
    v_code := upper(regexp_replace(hns.txt(p, 'code', 6, 12, 'code'), '\s', '', 'g'));
    if length(v_code) = 6 then v_code := 'HNS-' || v_code; end if;
    if v_code !~ '^HNS-[A-Z0-9]{6}$' then raise exception 'invalid' using errcode = 'HN001', hint = 'code'; end if;
    v_m := hns.parse_member(p -> 'member');
    select * into t from hns.teams where code = v_code for update;
    if not found then return jsonb_build_object('ok', false, 'error', 'invalid_code'); end if;
    if t.status <> 'incomplete' or (select count(*) from hns.members where team_id = t.id) >= 2 then
      return jsonb_build_object('ok', false, 'error', 'team_full');
    end if;
    insert into hns.members (team_id, seat, full_name, email, phone, department, year, roll_no, github, linkedin)
      values (t.id, 2, v_m ->> 'full_name', v_m ->> 'email', v_m ->> 'phone', v_m ->> 'department',
              v_m ->> 'year', v_m ->> 'roll_no', v_m ->> 'github', v_m ->> 'linkedin');
    update hns.teams set status = 'submitted', completed_at = now(), updated_at = now() where id = t.id;
    select split_part(full_name, ' ', 1) into lead_name from hns.members where team_id = t.id and seat = 1;
    return jsonb_build_object('ok', true, 'team_name', t.team_name, 'lead', lead_name, 'code', t.code);
  exception
    when sqlstate 'HN001' then
      get stacked diagnostics f = pg_exception_hint;
      return jsonb_build_object('ok', false, 'error', 'invalid', 'field', f);
    when unique_violation then
      get stacked diagnostics c = constraint_name;
      return jsonb_build_object('ok', false, 'error', case c when 'members_team_seat_uq' then 'team_full' else 'duplicate_member' end);
  end;
end $$;

-- Status lookup. Needs the team code AND an email that belongs to the team; a wrong
-- guess for either returns the same "not_found" so nothing can be enumerated.
create or replace function public.hns_team_status(p_code text, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t hns.teams; v_code text; v_email text;
begin
  if not hns.hit('status', 40) then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_code  := upper(regexp_replace(coalesce(left(p_code, 20), ''), '\s', '', 'g'));
  if length(v_code) = 6 then v_code := 'HNS-' || v_code; end if;
  v_email := lower(btrim(coalesce(left(p_email, 254), '')));
  select tm.* into t from hns.teams tm
    where tm.code = v_code and exists (select 1 from hns.members m where m.team_id = tm.id and lower(m.email) = v_email);
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'team_name', t.team_name, 'project_title', t.project_title, 'track', t.track,
    'status', t.status, 'seats_filled', (select count(*) from hns.members where team_id = t.id), 'created_at', t.created_at);
end $$;

-- =============================================================================
-- ADMIN API (authenticated Supabase Auth user who is listed in hns.admins)
-- =============================================================================

create or replace function public.hns_admin_me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('is_admin', hns.admin_role() is not null, 'needs_mfa', hns.admin_role() is null,
                               'role', hns.admin_role(), 'email', a.email)
     from hns.admins a where a.user_id = auth.uid()),
    jsonb_build_object('is_admin', false, 'needs_mfa', false))
$$;

create or replace function public.hns_admin_teams() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if hns.admin_role() is null then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  return jsonb_build_object('ok', true,
    'settings', (select to_jsonb(s) from hns.settings s where id = 1),
    'teams', coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('members',
               (select coalesce(jsonb_agg(to_jsonb(m) - 'team_id' order by m.seat), '[]'::jsonb) from hns.members m where m.team_id = t.id))
             order by t.created_at desc) from hns.teams t), '[]'::jsonb));
end $$;

create or replace function public.hns_admin_set_status(p_team uuid, p_status text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := hns.admin_role(); old text;
begin
  if r is null then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if r = 'viewer' then return jsonb_build_object('ok', false, 'error', 'read_only'); end if;
  select status into old from hns.teams where id = p_team;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if p_status is not null and p_status not in ('incomplete','submitted','under_review','shortlisted','selected','not_selected','deposit_pending','deposit_verified','confirmed','withdrawn') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status');
  end if;
  if p_note is not null and length(p_note) > 1000 then return jsonb_build_object('ok', false, 'error', 'note_too_long'); end if;
  update hns.teams set status = coalesce(p_status, status), admin_note = case when p_note is null then admin_note else nullif(btrim(p_note), '') end, updated_at = now() where id = p_team;
  perform hns.log('set_status', p_team, jsonb_build_object('from', old, 'to', p_status, 'note_changed', p_note is not null));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.hns_admin_remove_partner(p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := hns.admin_role();
begin
  if r is null then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if r = 'viewer' then return jsonb_build_object('ok', false, 'error', 'read_only'); end if;
  delete from hns.members where team_id = p_team and seat = 2;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  update hns.teams set status = 'incomplete', completed_at = null, updated_at = now() where id = p_team;
  perform hns.log('remove_partner', p_team);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.hns_admin_delete_team(p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := hns.admin_role(); nm text;
begin
  if r is null then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if r <> 'owner' then return jsonb_build_object('ok', false, 'error', 'owner_only'); end if;
  select team_name into nm from hns.teams where id = p_team;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  delete from hns.teams where id = p_team;
  perform hns.log('delete_team', p_team, jsonb_build_object('team_name', nm));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.hns_admin_set_settings(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := hns.admin_role();
begin
  if r is null then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if r <> 'owner' then return jsonb_build_object('ok', false, 'error', 'owner_only'); end if;
  begin
    update hns.settings set
      registration_open = coalesce((p ->> 'registration_open')::boolean, registration_open),
      opens_at          = coalesce((p ->> 'opens_at')::timestamptz, opens_at),
      closes_at         = coalesce((p ->> 'closes_at')::timestamptz, closes_at),
      join_grace_hours  = coalesce((p ->> 'join_grace_hours')::int, join_grace_hours),
      max_teams         = coalesce((p ->> 'max_teams')::int, max_teams),
      admin_require_mfa = coalesce((p ->> 'admin_require_mfa')::boolean, admin_require_mfa),
      announcement      = case when p ? 'announcement' then nullif(btrim(p ->> 'announcement'), '') else announcement end,
      updated_at        = now()
    where id = 1;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'invalid_settings');
  end;
  perform hns.log('set_settings', null, p);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.hns_admin_audit(p_limit int default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if hns.admin_role() is null then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((select jsonb_agg(to_jsonb(a) order by a.id desc)
    from (select * from hns.audit order by id desc limit least(greatest(coalesce(p_limit, 100), 1), 500)) a), '[]'::jsonb));
end $$;

-- ------------------------------------------------------------------ grants --
revoke execute on all functions in schema hns from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'hns_settings()', 'hns_create_team(jsonb)', 'hns_join_team(jsonb)', 'hns_team_status(text,text)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  foreach f in array array[
    'hns_admin_me()', 'hns_admin_teams()', 'hns_admin_set_status(uuid,text,text)', 'hns_admin_remove_partner(uuid)',
    'hns_admin_delete_team(uuid)', 'hns_admin_set_settings(jsonb)', 'hns_admin_audit(int)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- =============================================================================
-- ADD YOURSELF AS AN ADMIN (run once per organiser, after they have an account):
--   1. Dashboard → Authentication → Users → Add user (email + strong password, tick "Auto Confirm").
--   2. Then run:
--        insert into hns.admins (user_id, email, role)
--        select id, email, 'owner' from auth.users where email = 'you@example.com'
--        on conflict (user_id) do update set role = excluded.role;
--      Roles: owner (everything) · organiser (change status/notes) · viewer (read only).
--   3. Dashboard → Authentication → Sign In / Providers → turn OFF "Allow new users to sign up".
--      (Students never need an account; only organisers do.)
-- =============================================================================
