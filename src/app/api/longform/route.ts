import { getPublicEnv } from "@/lib/env";

export const dynamic = "force-static";
export const revalidate = 300;

export async function GET() {
  const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
  if (!NEXT_PUBLIC_SUPABASE_URL) return Response.json({ cards: [], updatedAt: "", available: false });
  // Throw on upstream failure so ISR retains the last successful response.
  const response = await fetch(`${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/longform-published/cards.json`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(6_000) });
  if (response.status === 404 || response.status === 400) return Response.json({ cards: [], updatedAt: "", available: false });
  if (!response.ok) throw new Error("Longform feed is unavailable.");
  const feed = await response.json();
  if (feed.version !== 1 || !Array.isArray(feed.cards)) throw new Error("Invalid longform feed.");
  return Response.json({ cards: feed.cards, updatedAt: feed.updatedAt, available: true }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=604800" } });
}
