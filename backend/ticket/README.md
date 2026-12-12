# Boarding pass lookup (optional)

The /register/ page builds a boarding pass from what a participant types. To fill and stamp it from real registrations, deploy
one small server function and put its URL in `ticketApi` in `src/js/config.js`. Without it the site works exactly as it does now.

## What the site expects

`GET <ticketApi>?email=<registered email>` returns JSON:

```json
{ "name": "Asha K", "team": "Team Name", "college": "Christ College of Engineering", "via": "Luma", "no": "HNS-0042", "status": "confirmed" }
```

`status` is `confirmed` or `pending`. Respond with 404 when the email is not found. Return only these fields and rate-limit the endpoint.

## Luma (Christ College students)

Luma has a public API, but it needs a Luma Plus plan and a secret key, so it must never be called from the browser.
`lookup.ts` is a Supabase Edge Function template that calls `GET https://public-api.luma.com/v1/event/get-guest` with the
`x-luma-api-key` header. Check the query parameter names against the current docs at https://docs.luma.com before deploying, then:

```
supabase secrets set LUMA_API_KEY=... LUMA_EVENT_ID=... ALLOWED_ORIGIN=https://www.hacknsky.in
supabase functions deploy ticket-lookup --no-verify-jwt
```

## Unstop (other colleges)

No public participant API was found for Unstop. Export the confirmed teams from the Unstop organiser dashboard, load them into a
`confirmed_teams` table (email, name, team, college, no), and point the same function at that table for `via: "Unstop"`.
Confirmation then happens when the organisers upload the list, which matches how selection works.
