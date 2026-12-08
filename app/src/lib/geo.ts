// Geo gate for any flow that could open a perp position (CLAUDE.md §1.4.3, §13).
// List copied from Phoenix Terms of Use §2.2 (Last Updated Nov 23 2026) — docs/spikes/S3.md §4.
// Header: Vercel `x-vercel-ip-country` = ISO 3166-1 country code (docs/spikes/t3_facts.txt #2).
// Ukraine: Phoenix restricts only Crimea and occupied Donetsk/Luhansk/Kherson/Zaporizhzhia. IP geolocation can't
// reliably separate those, so ALL of UA is blocked for position-opening links until the human decides (SPEC D9).
export const BLOCKED: Record<string, string> = {
  US: "United States", CA: "Canada", GB: "United Kingdom",
  CU: "Cuba", IR: "Iran", KP: "North Korea", SY: "Syria", RU: "Russia", BY: "Belarus",
  UA: "Ukraine (Crimea and occupied regions are restricted; all of UA blocked pending review)",
};

export interface GeoResult { country: string | null; blocked: boolean; reason: string | null; source: "vercel-header" | "none" }

export function checkCountry(country: string | null): GeoResult {
  const c = country?.trim().toUpperCase() || null;
  if (!c) return { country: null, blocked: false, reason: null, source: "none" };
  const name = BLOCKED[c];
  return { country: c, blocked: !!name, reason: name ? `Phoenix perps are not available in ${name}.` : null, source: "vercel-header" };
}

// Jupiter prediction: buy orders from these IPs are rejected (developers.jup.ag/docs/prediction/index.md, FACTS P7).
// Canopy only links out; the link is hidden for these countries.
export const JUP_LINK_BLOCKED: Record<string, string> = { US: "United States", KR: "South Korea", AU: "Australia" };
