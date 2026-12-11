// Site settings: dates, registration, backend connection and tracks. Event content lives in data/event.json.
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

  // Students from other colleges apply on Luma. Set to "" to hide the link and show the embed only.
  externalUrl: "https://luma.com/23sooypm",
  // Luma event id behind the embeddable button and event page on /register/.
  luma: { eventId: "evt-hNnXZvRnJfnQ1Ol" },

  analyticsEndpoint: "",  // optional: receives anonymous events and real-phone performance numbers
  contactEmail: "delta@cce.edu.in",
  community: { label: "", url: "" },
  siteUrl: "https://www.hacknsky.in/",
};

// Tracks: ONE list, used by the 3D totems, the track card and the registration form.
// `k` is the full name stored with each registration. `short` is the label on the 3D totem.
export const TRACKS = [
  { k: "Artificial Intelligence & Data Science", short: "AI & DATA", tag: "Machine learning, analytics, intelligent applications", ask: "Turn raw data into a decision someone can act on.", ideas: ["Forecasting and anomaly detection", "Language and vision tools for local needs", "Data dashboards for public services"], col: "#5ec2ff",
    ico: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="m7.5 7.5 3.3 8.4M16.5 7.5l-3.3 8.4M8 6h8"/>' },
  { k: "Sustainability & Climate Tech", short: "CLIMATE", tag: "Energy, environment, resource efficiency", ask: "Help people use less and waste less, measurably.", ideas: ["Energy and water monitoring", "Waste sorting and recycling aids", "Biodiversity and forest tracking"], col: "#4bd17a",
    ico: '<path d="m12 3-6 8h3l-4 6h14l-4-6h3z"/><path d="M12 17v4"/>' },
  { k: "Healthcare & Wellbeing", short: "HEALTH", tag: "Care, accessibility, mental and physical wellbeing", ask: "Make care easier to reach, understand or deliver.", ideas: ["Triage and symptom guidance", "Tools for caregivers and patients", "Accessibility aids"], col: "#ff8a8a",
    ico: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>' },
  { k: "Smart Systems & Automation", short: "SYSTEMS", tag: "IoT, embedded systems, robotics, automation", ask: "Connect sensors, software and machines into something that runs by itself.", ideas: ["Sensor networks and alerts", "Workflow and process automation", "Low-cost embedded controllers"], col: "#27d1d8",
    ico: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>' },
  { k: "Open Innovation", short: "OPEN", tag: "Any idea that solves a real problem", ask: "Bring your own problem and show why it matters.", ideas: ["A problem you have seen first-hand", "A tool for students or institutions", "Anything judged on impact and execution"], col: "#c6f04e",
    ico: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.9.7 1.5 1.6 1.5 2.6h4c0-1 .6-1.9 1.5-2.6A6 6 0 0 0 12 3z"/>' },
];
