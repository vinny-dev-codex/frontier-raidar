import { getPublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();
  if (!NEXT_PUBLIC_SUPABASE_URL) return Response.json({ cards: [], updatedAt: "", available: false });
  try {
    const response = await fetch(`${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/longform-published/cards.json`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (response.status === 404 || response.status === 400) return Response.json({ cards: [], updatedAt: "", available: false });
    if (!response.ok) throw new Error("Longform feed is unavailable.");
    const feed = await response.json();
    if (feed.version !== 1 || !Array.isArray(feed.cards)) throw new Error("Invalid longform feed.");
    return Response.json({ cards: feed.cards, updatedAt: feed.updatedAt, available: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Longform feed is temporarily unavailable." }, { status: 503 });
  }
}
