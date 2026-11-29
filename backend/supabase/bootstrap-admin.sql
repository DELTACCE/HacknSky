-- Promote an organiser after their first sign-in (password or Google).
-- The auth user must exist first: sign in once at /admin/, then run this.
--
-- Usage:
--   psql "$DATABASE_URL" -v email='alvivinod16@gmail.com' -f backend/supabase/bootstrap-admin.sql
--
-- Roles: owner (everything), organiser (change status/notes, remove a partner), viewer (read only).
insert into hns.admins (user_id, email, role)
select u.id, u.email, 'owner'
from auth.users u
where lower(u.email) = lower(:'email')
on conflict (user_id) do update set role = excluded.role, email = excluded.email;

select coalesce(
  (select 'ok: ' || email || ' is ' || role from hns.admins where lower(email) = lower(:'email')),
  'no auth user for ' || :'email' || ' yet — sign in once at /admin/, then re-run this file'
) as result;
