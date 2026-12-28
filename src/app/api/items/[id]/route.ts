import { loadLiveItem } from "@/lib/knowledge-items";
import { accountPreview, previewCards } from "@/lib/account-preview";

export const dynamic = "force-static";
export const revalidate = 300;
export function generateStaticParams() { return []; }

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (accountPreview) return Response.json({ item: previewCards().find(item => item.id === id) ?? null });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ item: null }, { headers: { "Cache-Control": "no-store" } });
  }
  const item = await loadLiveItem(id);
  return Response.json({ item }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=604800" } });
}
