import { GET as readFeed } from "../route";
import { LONGFORM_CARDS } from "@/lib/longform";
import { mergeLongformCards } from "@/lib/longform-feed";

export const dynamic = "force-static";
export const revalidate = 300;

export async function GET() {
  const response = await readFeed();
  if (!response.ok) throw new Error("Article count unavailable.");
  const feed = await response.json();
  return Response.json({ count: mergeLongformCards(feed.cards, LONGFORM_CARDS).length }, {
    headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=604800" },
  });
}
