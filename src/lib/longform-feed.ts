import type { LongformCard } from "./longform";
import { loadPublicJson } from "./public-data-cache";

export async function loadGeneratedLongformFeed(): Promise<{ cards: LongformCard[]; available: boolean }> {
  return loadPublicJson("/api/longform", (data) => {
    const feed = data as { cards: LongformCard[]; available: boolean };
    if (!Array.isArray(feed?.cards) || typeof feed.available !== "boolean") throw new Error("Invalid article feed.");
    return feed;
  });
}

export function loadLongformCount(): Promise<number> {
  return loadPublicJson("/api/longform/count", (data) => {
    const count = (data as { count?: number })?.count;
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid article count.");
    return count;
  });
}

export function mergeLongformCards(generated: LongformCard[], launch: LongformCard[]) {
  const urls = new Set(generated.map((card) => card.url.replace(/\/$/, "")));
  const ids = new Set(generated.map((card) => card.id));
  return [...generated, ...launch.filter((card) => !ids.has(card.id) && !urls.has(card.url.replace(/\/$/, "")))];
}
