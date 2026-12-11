import { loadLiveSummaries } from "@/lib/knowledge-items";

export const dynamic = "force-static";
export const revalidate = 300;

export async function GET() {
  const items = await loadLiveSummaries();
  return Response.json({ count: items.length, items }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=604800" } });
}
