import type { LongformCard } from "./longform";

export async function loadGeneratedLongformFeed(): Promise<{ cards: LongformCard[]; available: boolean }> {
  const response = await fetch("/api/longform", { cache: "no-store" });
  if (!response.ok) throw new Error("Longform feed could not be loaded.");
  return response.json();
}

export function mergeLongformCards(generated: LongformCard[], launch: LongformCard[]) {
  const urls = new Set(generated.map((card) => card.url.replace(/\/$/, "")));
  const ids = new Set(generated.map((card) => card.id));
  return [...generated, ...launch.filter((card) => !ids.has(card.id) && !urls.has(card.url.replace(/\/$/, "")))];
}
