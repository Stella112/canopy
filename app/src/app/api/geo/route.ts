import { headers } from "next/headers";
import { checkCountry } from "@/lib/geo";

// Server-side country check from the hosting provider's header. No header (local dev) → country null.
export async function GET() {
  const h = await headers();
  return Response.json(checkCountry(h.get("x-vercel-ip-country")));
}
