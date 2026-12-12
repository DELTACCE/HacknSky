// Supabase Edge Function template: looks up a Luma guest by email and returns only what the boarding pass needs.
// Secrets: LUMA_API_KEY (Luma Plus), LUMA_EVENT_ID, ALLOWED_ORIGIN. Verify the parameter names against https://docs.luma.com.
const cors = (o: string) => ({ "access-control-allow-origin": o, "content-type": "application/json", "cache-control": "no-store" });

Deno.serve(async (req) => {
  const origin = Deno.env.get("ALLOWED_ORIGIN") ?? "";
  if (req.method === "OPTIONS") return new Response(null, { headers: { ...cors(origin), "access-control-allow-methods": "GET" } });
  const email = new URL(req.url).searchParams.get("email")?.trim().toLowerCase() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) return new Response(JSON.stringify({ error: "bad_email" }), { status: 400, headers: cors(origin) });

  const url = new URL("https://public-api.luma.com/v1/event/get-guest");
  url.searchParams.set("event_id", Deno.env.get("LUMA_EVENT_ID") ?? "");
  url.searchParams.set("email", email);
  const r = await fetch(url, { headers: { "x-luma-api-key": Deno.env.get("LUMA_API_KEY") ?? "", accept: "application/json" } });
  if (r.status === 404) return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers: cors(origin) });
  if (!r.ok) return new Response(JSON.stringify({ error: "upstream" }), { status: 502, headers: cors(origin) });

  const g = (await r.json())?.guest ?? {};
  const answers: Record<string, string> = Object.fromEntries((g.registration_answers ?? []).map((a: any) => [String(a.label).toLowerCase(), String(a.answer ?? "")]));
  const approved = (g.approval_status ?? "") === "approved";
  return new Response(JSON.stringify({
    name: g.name ?? "", team: answers["team name"] ?? "", college: answers["college"] ?? "Christ College of Engineering", via: "Luma",
    no: g.api_id ? "HNS-" + String(g.api_id).slice(-4).toUpperCase() : "", status: approved ? "confirmed" : "pending",
  }), { headers: cors(origin) });
});
