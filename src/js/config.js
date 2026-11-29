// The only file organisers need to edit for launch. No build step needed beyond `npm run build`.
export const CONFIG = {
  startsAt: "2027-01-22T15:00:00+05:30",
  endsAt: "2027-01-23T12:45:00+05:30",

  // ---- Registration (Christ College students register on this site) -----------------
  // The live open/closed state comes from the database (admin dashboard → Settings).
  // `registration` is only the fallback used when the database cannot be reached.
  registration: { status: "soon", opensLabel: "14 December 2026", deadline: "2027-01-02T23:59:59+05:30" },

  // Supabase project (Project Settings → API). The anon key is PUBLIC by design: access is
  // controlled by the database rules in backend/supabase/schema.sql. NEVER put the service_role key here.
  supabaseUrl: import.meta.env?.VITE_SUPABASE_URL || "https://pvpuvrimtpzbzobexhun.supabase.co",
  supabaseAnonKey: import.meta.env?.VITE_SUPABASE_ANON_KEY || "sb_publishable_AShSwfzZZAWKFGebF96aYw_VwU0P_Oh",

  // Other colleges apply on Unstop. Paste the event page URL here once it exists.
  externalUrl: "",

  analyticsEndpoint: "",  // optional: receives anonymous events and real-phone performance numbers
  contactEmail: "delta@cce.edu.in",
  community: { label: "", url: "" }, // e.g. { label: "Join the WhatsApp group", url: "https://chat.whatsapp.com/…" }
  siteUrl: "https://hacknsky.vercel.app/",
};

// Track names: ONE list, used by the 3D totems and the registration form.
// The organisers have not yet confirmed the final four theme names; edit here (labels only) when they do.
export const TRACKS = [
  { k: "Sky", tag: "Drones, mapping, aerial data", ask: "Map a forest canopy without ever touching it.", ideas: ["Canopy maps from drone photos", "Landing-spot finder for rescue drones", "Cloud and light forecasts for farmers"], col: "#5ec2ff",
    ico: '<path d="M3 17 21 4l-4 16-5-6z"/><path d="m12 14-1 5"/>' },
  { k: "Canopy", tag: "Climate, forests, biodiversity", ask: "Make a hornbill count itself, passively and cheaply.", ideas: ["Bird-call counter on a tiny chip", "Tree-health score from leaf photos", "Trail-camera species logger"], col: "#4bd17a",
    ico: '<path d="m12 3-6 8h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>' },
  { k: "River", tag: "Water, energy, flood resilience", ask: "Warn a village before the river rises, using only what is nearby.", ideas: ["Flood early-warning for villages", "Micro-hydro output predictor", "Live water-quality dashboard"], col: "#27d1d8",
    ico: '<path d="M2 8c3-3 5 3 8 0s5 3 8 0 3-1 4-1"/><path d="M2 14c3-3 5 3 8 0s5 3 8 0 3-1 4-1"/><path d="M2 20c3-3 5 3 8 0s5 3 8 0 3-1 4-1"/>' },
  { k: "Summit", tag: "Open track. Anything bold.", ask: "Build the thing you would be proud to demo on a cable car.", ideas: ["Anything bold, shipped as a demo", "A tool for the next hackathon", "Your own idea, judged on impact"], col: "#c6f04e",
    ico: '<path d="M2 20 9 6l4 7 3-4 6 11z"/>' },
];
