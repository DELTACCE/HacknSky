\set ON_ERROR_STOP on
create or replace function t_assert(cond boolean, msg text) returns void language plpgsql as $$ begin if not coalesce(cond,false) then raise exception 'ASSERT FAILED: %', msg; end if; end $$;
create or replace function m(n text, e text, r text) returns jsonb language sql as $$
 select jsonb_build_object('full_name',n,'email',e,'phone','98765 43210','department','CSE (Data Science)','year','3','roll_no',r,'github','https://github.com/'||split_part(e,'@',1),'linkedin','') $$;
do $$
declare r jsonb; code text; ok jsonb; admin_id uuid; viewer_id uuid; i int;
  abs text := repeat('We build a flood early-warning system for villages using cheap sensors. ', 4);
begin
  perform set_config('request.headers', '{"cf-connecting-ip":"1.2.3.4"}', false);
  set role anon;
  -- direct table access must be impossible
  begin perform 1 from hns.teams; raise exception 'LEAK: anon read hns.teams'; exception when insufficient_privilege then null; end;
  begin perform hns_admin_teams(); raise exception 'LEAK: anon ran admin fn'; exception when insufficient_privilege then null; end;
  reset role;
  -- before opening
  update hns.settings set opens_at = now() + interval '1 day';
  set role anon;
  r := public.hns_create_team(jsonb_build_object('team_name','Alpha','project_title','Flood','track','River','abstract',abs,'consent',true,'member',m('Asha Nair','asha@x.in','CCE001')));
  perform t_assert(r->>'error' = 'not_open', 'not_open before opens_at: '||r::text);
  r := public.hns_settings(); perform t_assert(r->>'state'='soon','state soon');
  reset role; update hns.settings set opens_at = now() - interval '1 day'; set role anon;
  r := public.hns_settings(); perform t_assert(r->>'state'='open','state open');
  -- happy path
  r := public.hns_create_team(jsonb_build_object('team_name','Alpha','project_title','Flood','track','River','abstract',abs,'consent',true,'member',m('Asha Nair','asha@x.in','CCE001')));
  perform t_assert((r->>'ok')::bool, 'create ok: '||r::text); code := r->>'code';
  perform t_assert(code ~ '^HNS-[A-HJKMNP-Z2-9]{6}$', 'code format '||code);
  -- validation
  r := public.hns_create_team(jsonb_build_object('team_name','Beta','project_title','Flood','track','River','abstract','too short','consent',true,'member',m('B B','b@x.in','CCE002')));
  perform t_assert(r->>'field'='abstract', 'short abstract rejected: '||r::text);
  r := public.hns_create_team(jsonb_build_object('team_name','Beta','project_title','Flood','track','River','abstract',abs,'consent',false,'member',m('B B','b@x.in','CCE002')));
  perform t_assert(r->>'field'='consent', 'consent required: '||r::text);
  r := public.hns_create_team(jsonb_build_object('team_name','Beta','project_title','Flood','track','River','abstract',abs,'consent',true,'member',jsonb_set(m('B B','b@x.in','CCE002'),'{phone}','"12345"')));
  perform t_assert(r->>'field'='phone', 'bad phone: '||r::text);
  r := public.hns_create_team(jsonb_build_object('team_name','Beta','project_title','Flood','track','River','abstract',abs,'consent',true,'member',jsonb_set(m('B B','b@x.in','CCE002'),'{github}','"https://evil.com/x"')));
  perform t_assert(r->>'field'='github', 'bad github: '||r::text);
  r := public.hns_create_team(jsonb_build_object('team_name','Beta','project_title','Flood','track','River','abstract',abs,'consent',true,'member',jsonb_set(m('B B','b@x.in','CCE002'),'{linkedin}','"https://linkedin.com/in/bb-12"')));
  perform t_assert((r->>'ok')::bool, 'valid linkedin accepted: '||r::text);
  -- duplicates
  r := public.hns_create_team(jsonb_build_object('team_name','alpha','project_title','Flood','track','River','abstract',abs,'consent',true,'member',m('C C','c@x.in','CCE003')));
  perform t_assert(r->>'error'='team_name_taken', 'dup team name: '||r::text);
  r := public.hns_create_team(jsonb_build_object('team_name','Gamma','project_title','Flood','track','River','abstract',abs,'consent',true,'member',m('A A','ASHA@x.in','CCE009')));
  perform t_assert(r->>'error'='duplicate_member', 'dup email (case-insens): '||r::text);
  r := public.hns_create_team(jsonb_build_object('team_name','Gamma','project_title','Flood','track','River','abstract',abs,'consent',true,'member',m('A A','new@x.in','cce001')));
  perform t_assert(r->>'error'='duplicate_member', 'dup roll no: '||r::text);
  -- join
  r := public.hns_join_team(jsonb_build_object('code','HNS-ZZZZZZ','consent',true,'member',m('Ravi K','ravi@x.in','CCE004')));
  perform t_assert(r->>'error'='invalid_code', 'bad code: '||r::text);
  r := public.hns_join_team(jsonb_build_object('code',code,'consent',true,'member',m('Asha Again','asha@x.in','CCE777')));
  perform t_assert(r->>'error'='duplicate_member', 'cannot join own team with same email: '||r::text);
  r := public.hns_join_team(jsonb_build_object('code',lower(code),'consent',true,'member',m('Ravi K','ravi@x.in','CCE004')));
  perform t_assert((r->>'ok')::bool and r->>'lead'='Asha', 'join ok: '||r::text);
  r := public.hns_join_team(jsonb_build_object('code',code,'consent',true,'member',m('Third P','third@x.in','CCE005')));
  perform t_assert(r->>'error'='team_full', 'third member blocked: '||r::text);
  -- status lookup
  r := public.hns_team_status(code,'RAVI@x.in'); perform t_assert((r->>'ok')::bool and r->>'status'='submitted' and (r->>'seats_filled')::int=2, 'status ok: '||r::text);
  r := public.hns_team_status(code,'stranger@x.in'); perform t_assert(r->>'error'='not_found','status wrong email: '||r::text);
  -- rate limit: status allows 40 / 10min; we've used 2
  for i in 1..45 loop r := public.hns_team_status('HNS-AAAAAA','x@y.z'); end loop;
  perform t_assert(r->>'error'='rate_limited', 'rate limit trips: '||r::text);
  -- ...and the counter persisted (did not roll back)
  perform set_config('request.headers', '{"cf-connecting-ip":"9.9.9.9"}', false);
  r := public.hns_team_status('HNS-AAAAAA','x@y.z'); perform t_assert(r->>'error'='not_found','other IP unaffected');
  -- closed after deadline, but join grace works
  reset role; update hns.settings set closes_at = now() - interval '1 hour'; set role anon;
  r := public.hns_create_team(jsonb_build_object('team_name','Late','project_title','Flood','track','River','abstract',abs,'consent',true,'member',m('L L','l@x.in','CCE010')));
  perform t_assert(r->>'error'='closed','create closed after deadline: '||r::text);
  -- admin
  reset role;
  insert into auth.users(email) values ('boss@x.in') returning id into admin_id;
  insert into hns.admins values (admin_id,'boss@x.in','owner');
  insert into auth.users(email) values ('view@x.in') returning id into viewer_id;
  insert into hns.admins select id,email,'viewer' from auth.users where email='view@x.in';
  set role authenticated;
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, false);  -- random logged-in non-admin
  r := public.hns_admin_teams(); perform t_assert(r->>'error'='forbidden','non-admin forbidden: '||left(r::text,80));
  r := public.hns_admin_me(); perform t_assert(not (r->>'is_admin')::bool,'me not admin');
  perform set_config('request.jwt.claim.sub', admin_id::text, false);
  r := public.hns_admin_teams(); perform t_assert((r->>'ok')::bool and jsonb_array_length(r->'teams')=2 and jsonb_array_length(r->'teams'->0->'members') in (1,2), 'admin list: '||left(r::text,200));
  declare tid uuid; begin
    select (t->>'id')::uuid into tid from jsonb_array_elements(r->'teams') t where t->>'team_name'='Alpha';
    r := public.hns_admin_set_status(tid,'shortlisted','strong idea'); perform t_assert((r->>'ok')::bool,'set status: '||r::text);
    r := public.hns_admin_set_status(tid,'hacked',null); perform t_assert(r->>'error'='invalid_status','bad status rejected');
    r := public.hns_admin_remove_partner(tid); perform t_assert((r->>'ok')::bool,'remove partner');
    r := public.hns_team_status(code,'asha@x.in'); perform t_assert(r->>'status'='incomplete' and (r->>'seats_filled')::int=1,'reopened');
    r := public.hns_admin_set_settings('{"registration_open":false,"announcement":"Paused"}'); perform t_assert((r->>'ok')::bool,'settings');
    r := public.hns_admin_set_settings('{"opens_at":"garbage"}'); perform t_assert(r->>'error'='invalid_settings','bad settings rejected: '||r::text);
    r := public.hns_admin_audit(10); perform t_assert(jsonb_array_length(r->'rows')>=3,'audit rows');
    perform set_config('request.jwt.claim.sub', viewer_id::text, false);
    r := public.hns_admin_set_status(tid,'selected',null); perform t_assert(r->>'error'='read_only','viewer cannot write: '||r::text);
    r := public.hns_admin_delete_team(tid); perform t_assert(r->>'error'='owner_only','viewer cannot delete');
    r := public.hns_admin_teams(); perform t_assert((r->>'ok')::bool,'viewer can read');
    perform set_config('request.jwt.claim.sub', admin_id::text, false);
    r := public.hns_admin_delete_team(tid); perform t_assert((r->>'ok')::bool,'owner delete');
  end;
  reset role;
  perform t_assert((select count(*) from hns.teams)=1, 'one team left');
  raise notice 'ALL SQL TESTS PASSED';
end $$;
