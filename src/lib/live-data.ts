import type { KnowledgeItem, KnowledgeItemSummary } from "./types";
import { loadPublicJson } from "./public-data-cache";

export function loadLiveItems(): Promise<KnowledgeItemSummary[]> {
  return loadPublicJson("/api/items", (data) => {
    const feed = data as { items?: KnowledgeItemSummary[] };
    if (!Array.isArray(feed?.items)) throw new Error("Invalid library response.");
    return feed.items;
  });
}

export function loadLiveItem(id: string): Promise<KnowledgeItem | null> {
  return loadPublicJson(`/api/items/${encodeURIComponent(id)}`, (data) => {
    const feed = data as { item?: KnowledgeItem | null };
    if (!feed || !("item" in feed) || (feed.item !== null && feed.item?.id !== id)) throw new Error("Invalid card response.");
    return feed.item ?? null;
  });
}
