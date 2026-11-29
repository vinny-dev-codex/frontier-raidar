import Parser from "rss-parser";
import { officialArticleKey } from "./article";
import { getPrivateEnv } from "./env";
import type { SourceDefinition } from "./types";

export type DiscoveredEntry = {
  externalId: string;
  sourceId: string;
  title: string;
  canonicalUrl: string;
  publishedAt?: string;
  description?: string;
  durationSeconds?: number;
  platform: "Podcast RSS" | "Official Website" | "YouTube";
  transcriptUrls: string[];
};

type FeedItem = {
  guid?: string;
  title?: string;
  link?: string;
  pubDate?: string;
  isoDate?: string;
  contentSnippet?: string;
  itunes?: { duration?: string | number };
  "podcast:transcript"?: unknown;
};

const parser = new Parser<Record<string, never>, FeedItem>({
  timeout: 15_000,
  customFields: { item: [["podcast:transcript", "podcast:transcript", { keepArray: true }]] },
});

function podcastDurationToSeconds(value?: string | number) {
  if (value === undefined) return undefined;
  if (typeof value === "number") return value;
  if (/^\d+$/.test(value)) return Number(value);
  const parts = value.split(":").map(Number);
  if (parts.some(Number.isNaN)) return undefined;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

export function iso8601DurationToSeconds(value?: string) {
  if (!value) return undefined;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return undefined;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}
function collectTranscriptUrls(value: unknown): string[] {
  const urls = new Set<string>();
  const visit = (node: unknown) => {
    if (typeof node === "string" && /^https?:\/\//.test(node)) urls.add(node);
    else if (Array.isArray(node)) node.forEach(visit);
    else if (node && typeof node === "object") Object.values(node).forEach(visit);
  };
  visit(value);
  return [...urls];
}
export async function discoverRss(source: SourceDefinition, limit = 20) {
  if (!source.discovery.rss) return [];
  const feed = await parser.parseURL(source.discovery.rss);
  const officialOrigin = new URL(source.homepage).origin;
  const items = source.discovery.rssOfficialPages
    ? feed.items.toSorted((left, right) => (Date.parse(right.isoDate ?? right.pubDate ?? "") || 0) - (Date.parse(left.isoDate ?? left.pubDate ?? "") || 0))
    : feed.items;
  return items.flatMap<DiscoveredEntry>((item) => {
    if (!item.title || !item.link) return [];
    if (source.discovery.rssOfficialPages) {
      const url = URL.parse(item.link);
      if (!url || url.origin !== officialOrigin || url.username || url.password) return [];
      return [{
        externalId: officialArticleKey(url),
        sourceId: source.id,
        title: item.title.trim(),
        canonicalUrl: url.href,
        publishedAt: item.isoDate ?? item.pubDate,
        description: item.contentSnippet,
        platform: "Official Website",
        transcriptUrls: [],
      }];
    }
    return [{
      externalId: item.guid ?? item.link,
      sourceId: source.id,
      title: item.title.trim(),
      canonicalUrl: item.link,
      publishedAt: item.isoDate ?? item.pubDate,
      description: item.contentSnippet,
      durationSeconds: podcastDurationToSeconds(item.itunes?.duration),
      platform: "Podcast RSS" as const,
      transcriptUrls: collectTranscriptUrls(item["podcast:transcript"]),
    }];
  }).slice(0, limit);
}

export function rankDiscoveredEntries(entries: DiscoveredEntry[]) {
  const rank = (entry: DiscoveredEntry) => {
    if (entry.transcriptUrls.length > 0) return 0;
    if (entry.platform === "Official Website") return 1;
    if (entry.platform === "YouTube") return 2;
    return 3;
  };
  return entries.toSorted((left, right) => rank(left) - rank(right));
}

export async function discoverSource(source: SourceDefinition, limit = 20) {
  const failures: string[] = [];
  const discovered: DiscoveredEntry[] = [];
  const seen = new Set<string>();
  for (const method of source.collectionOrder) {
    try {
      const entries = method === "rss"
        ? await discoverRss(source, limit)
        : method === "youtube"
          ? await discoverYouTube(source, limit)
          : [];
      for (const entry of entries) {
        const key = `${entry.platform}:${entry.externalId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        discovered.push(entry);
      }
    } catch (error) {
      failures.push(`${method}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (discovered.length > 0) return rankDiscoveredEntries(discovered);
  if (failures.length > 0) throw new Error(`${source.name} discovery failed (${failures.join("; ")}).`);
  return [];
}

export async function discoverYouTube(source: SourceDefinition, limit = 20) {
  const env = getPrivateEnv();
  if (!env.YOUTUBE_API_KEY) throw new Error("YOUTUBE_API_KEY is not configured.");
  const call = async (path: string, query: Record<string, string>) => {
    const url = new URL(`${env.YOUTUBE_API_BASE_URL}/${path}`);
    url.search = new URLSearchParams({ ...query, key: env.YOUTUBE_API_KEY! }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`YouTube ${path} failed with ${response.status}.`);
    return response.json();
  };
  let playlist = source.discovery.youtubePlaylistId;
  if (!playlist) {
    const detail = await call("channels", { part: "contentDetails", id: source.discovery.youtubeChannelId }) as { items?: { contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] };
    playlist = detail.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  }
  if (!playlist) return [];
  const payload = await call("playlistItems", { part: "snippet,contentDetails", playlistId: playlist, maxResults: String(limit) }) as { items?: { contentDetails?: { videoId?: string; videoPublishedAt?: string }; snippet?: { title?: string; description?: string; publishedAt?: string; videoOwnerChannelId?: string } }[] };
  const items = (payload.items ?? []).filter((item) => !source.discovery.youtubePlaylistId || item.snippet?.videoOwnerChannelId === source.discovery.youtubeChannelId);
  const videoIds = items.flatMap((item) => item.contentDetails?.videoId ? [item.contentDetails.videoId] : []);
  const durations = new Map<string, number>();
  if (videoIds.length > 0) {
    const details = await call("videos", { part: "contentDetails", id: videoIds.join(",") }) as { items?: { id?: string; contentDetails?: { duration?: string } }[] };
    for (const video of details.items ?? []) {
      const seconds = iso8601DurationToSeconds(video.contentDetails?.duration);
      if (video.id && seconds !== undefined) durations.set(video.id, seconds);
    }
  }
  return items.flatMap((item) => {
    const videoId = item.contentDetails?.videoId;
    const title = item.snippet?.title?.trim();
    if (!videoId || !title) return [];
    return [{ externalId: videoId, sourceId: source.id, title, canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`, publishedAt: item.contentDetails?.videoPublishedAt ?? item.snippet?.publishedAt, description: item.snippet?.description, durationSeconds: durations.get(videoId), platform: "YouTube" as const, transcriptUrls: [] }];
  });
}

