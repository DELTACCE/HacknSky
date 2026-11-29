// "Add to calendar": builds a .ics file in the browser from CONFIG, so dates only live in one place.
import { CONFIG } from "./config.js";

const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export function icsText() {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HACKnSKY//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:hacknsky-2027@" + (new URL(CONFIG.siteUrl).hostname),
    "DTSTAMP:" + stamp(Date.now()), "DTSTART:" + stamp(CONFIG.startsAt), "DTEND:" + stamp(CONFIG.endsAt),
    "SUMMARY:" + esc("HACKnSKY · DATARA ’27"), "LOCATION:" + esc("RiverEdge Resort, Athirapilly (Day 1); Sky Storm, Chalakudy (Day 2)"),
    "DESCRIPTION:" + esc("Two-day destination hackathon. Overnight build at RiverEdge Resort, cable-car finale at Sky Storm. Details: " + CONFIG.siteUrl + "schedule/"),
    "URL:" + CONFIG.siteUrl, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}

export function downloadIcs() {
  const url = URL.createObjectURL(new Blob([icsText()], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
  a.href = url; a.download = "hacknsky-2027.ics"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
}
