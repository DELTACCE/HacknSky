# Supabase setup (about 10 minutes)

Students never create accounts. They create or join a team with a **team code**. Only organisers have logins (Supabase Auth) and use the console at `/admin/`.

## 1. Create the project
1. supabase.com → New project. Pick the **Mumbai (ap-south-1)** region and a strong database password.
2. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up" (so only people you add can ever have an account).
3. **Project Settings → API**: copy the **Project URL** and the **anon / publishable key**.

## 2. Create the database
Dashboard → **SQL Editor** → New query → paste all of [`schema.sql`](schema.sql) → **Run**. It is safe to re-run.

## 3. Add organisers
1. **Authentication → Users → Add user** (email, strong password, tick *Auto Confirm User*), or enable **Google** and sign in once at `/admin/` with the organiser’s Google account.
2. SQL Editor (or `psql "$DATABASE_URL" -v email='you@example.com' -f bootstrap-admin.sql`):
   ```sql
   insert into hns.admins (user_id, email, role)
   select id, email, 'owner' from auth.users where email = 'you@example.com'
   on conflict (user_id) do update set role = excluded.role;
   ```
   Roles: `owner` (everything), `organiser` (change status/notes, remove a partner), `viewer` (read only).
3. Sign in at `/admin/`, open **Security** and turn on two-step verification. When every organiser has it, tick **Require two-step verification** in **Settings**.

## 4. Connect the website
This repo is already pointed at the shared ART//CODE project. To use a different one, set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in `.env` (or change the fallbacks in `src/js/config.js`), then rebuild. `ADMIN_EMAILS` in `.env` lists who may be promoted with `bootstrap-admin.sql`.
In Vercel nothing else is needed. If you later use a custom Supabase domain, update the `connect-src` in `vercel.json` / `public/_headers`.

## What is exposed to the internet, and why it is safe
| Thing | Access |
|---|---|
| Tables (`hns.*`) | **None** for the public keys. They live in a private schema with RLS on and no policies. |
| `hns_create_team`, `hns_join_team`, `hns_team_status`, `hns_settings` | Public (anon). Each validates every field server-side, is rate-limited per IP, and returns generic errors. |
| `hns_admin_*` | Only a signed-in user listed in `hns.admins`; optionally only with a 2-step (aal2) session. Writes are audit-logged. |
| anon key in the site | Public by design. The **service_role key must never** be in the repo or the site. |

Limits: one student per team (unique email and roll number), unique team names, 150 teams max (`max_teams` in Settings), partner joins allowed for 48 h after the deadline (`join_grace_hours`).

## Operating notes
* **Pause / extend registration** instantly in **Settings** (owner). Changing dates there needs no redeploy.
* **Free-tier projects pause after ~1 week with no activity.** Upgrade before launch or keep it active, and export a CSV after the deadline.
* **Emails are not sent yet** (students see a screen with their code; organisers email shortlisted teams from the CSV). When ready, add a Database Webhook to an Edge Function that calls an email API (Resend, Brevo…). Nothing else needs to change.
* **Lost team code?** Search the team in the console and tell the lead the code from the detail panel.
* **Right to delete:** owner → open team → *Delete team*. Or `delete from hns.teams where id = '…'`.
* Optional extras: Cloudflare Turnstile on the forms (add a token check inside the two functions), daily backups (Pro plan) or a scheduled CSV export.

## Tests
`tests/run.sh` loads `schema.sql` into a **local throwaway Postgres** with stub Supabase roles and runs assertions: public roles cannot touch tables, validation, duplicates, team full, rate limiting, status privacy, admin roles, MFA enforcement.
The browser end-to-end suite lives in `tests/e2e/` (`npm run test:e2e`).
