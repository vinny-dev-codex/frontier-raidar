import { createServiceSupabaseClient } from "./supabase";
import type { LongformCard } from "./longform";
import { singaporeDate } from "./singapore-time";

export const LONGFORM_BUCKET = "longform-published";
export const LONGFORM_FILE = "cards.json";
export type LongformFeed = { version: 1; updatedAt: string; cards: LongformCard[] };

export function dailyLongformCount(feed: LongformFeed, now = new Date()) {
  const day = singaporeDate(now);
  return feed.cards.filter((card) => card.generationMode === "daily" && card.generatedAt && singaporeDate(new Date(card.generatedAt)) === day).length;
}

export async function readLongformFeed(): Promise<LongformFeed> {
  const db = createServiceSupabaseClient();
  if (!db) throw new Error("Supabase writer is not configured.");
  const { data: buckets, error: bucketError } = await db.storage.listBuckets();
  if (bucketError) throw bucketError;
  if (!buckets.some((bucket) => bucket.id === LONGFORM_BUCKET)) return { version: 1, updatedAt: "", cards: [] };
  const { data, error } = await db.storage.from(LONGFORM_BUCKET).download(LONGFORM_FILE);
  if (error) throw error;
  const feed = JSON.parse(await data.text()) as LongformFeed;
  if (feed.version !== 1 || !Array.isArray(feed.cards)) throw new Error("Invalid longform feed.");
  return feed;
}

export async function writeLongformFeed(feed: LongformFeed) {
  const db = createServiceSupabaseClient();
  if (!db) throw new Error("Supabase writer is not configured.");
  const { data: buckets, error: bucketError } = await db.storage.listBuckets();
  if (bucketError) throw bucketError;
  if (!buckets.some((bucket) => bucket.id === LONGFORM_BUCKET)) {
    const { error } = await db.storage.createBucket(LONGFORM_BUCKET, { public: true, allowedMimeTypes: ["application/json"], fileSizeLimit: 10 * 1024 * 1024 });
    if (error) throw error;
  }
  const { error } = await db.storage.from(LONGFORM_BUCKET).upload(LONGFORM_FILE, JSON.stringify(feed), { upsert: true, contentType: "application/json", cacheControl: "0" });
  if (error) throw error;
}
