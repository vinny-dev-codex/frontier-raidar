import { afterEach, describe, expect, it, vi } from "vitest";
import Parser from "rss-parser";
import { discoverRss, discoverYouTube, iso8601DurationToSeconds, rankDiscoveredEntries } from "./discovery";
import { getSource, SOURCES } from "./sources";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("YouTube discovery", () => {
  it("uses the verified channel ID and never searches by source name", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-key");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        items: [{ contentDetails: { relatedPlaylists: { uploads: "UU-verified" } } }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        items: [{ contentDetails: { videoId: "video-1", videoPublishedAt: "2026-09-27T00:00:00Z" }, snippet: { title: "Verified upload" } }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        items: [{ id: "video-1", contentDetails: { duration: "PT1H2M3S" } }],
      }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const source = SOURCES[0];

    const entries = await discoverYouTube(source, 1);

    const firstUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(firstUrl.pathname.endsWith("/channels")).toBe(true);
    expect(firstUrl.searchParams.get("id")).toBe(source.discovery.youtubeChannelId);
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/search"))).toBe(false);
    expect(entries[0]?.externalId).toBe("video-1");
    expect(entries[0]?.durationSeconds).toBe(3723);
  });

  it("parses ISO 8601 video durations", () => {
    expect(iso8601DurationToSeconds("PT12M5S")).toBe(725);
    expect(iso8601DurationToSeconds("PT2H")).toBe(7200);
  });

  it("discovers only publisher-owned entries from a configured show playlist", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "test-key");
    const source = getSource("speaking-of-psychology")!;
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = new URL(input);
      if (url.pathname.endsWith("/playlistItems")) {
        expect(url.searchParams.get("playlistId")).toBe(source.discovery.youtubePlaylistId);
        return Response.json({ items: [
          { contentDetails: { videoId: "official" }, snippet: { title: "On learning", videoOwnerChannelId: source.discovery.youtubeChannelId } },
          { contentDetails: { videoId: "third-party" }, snippet: { title: "Other video", videoOwnerChannelId: "other" } },
        ] });
      }
      expect(url.pathname.endsWith("/videos")).toBe(true);
      expect(url.searchParams.get("id")).toBe("official");
      return Response.json({ items: [] });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(discoverYouTube(source, 2)).resolves.toMatchObject([{ externalId: "official" }]);
  });
});

it("uses RSS to discover recent official articles and ignores links on other domains", async () => {
  const source = getSource("reuters-institute")!;
  vi.spyOn(Parser.prototype, "parseURL").mockResolvedValue({ items: [
    { title: "Older report", link: new URL("older/", source.homepage).href, isoDate: "2026-01-01" },
    { title: "External article", link: "https://example.org/external", isoDate: "2026-11-15" },
    { title: "Newer report", link: new URL("newer/?utm_source=rss", source.homepage).href, isoDate: "2026-11-10" },
  ] });
  await expect(discoverRss(source, 1)).resolves.toMatchObject([{
    title: "Newer report", platform: "Official Website", externalId: new URL("newer", source.homepage).href,
  }]);
});

describe("source entry ranking", () => {
  it("prefers explicit transcripts, then existing YouTube captions, then plain RSS pages", () => {
    const base = {
      sourceId: "test",
      title: "Example",
      canonicalUrl: "https://example.com/item",
    };
    const ranked = rankDiscoveredEntries([
      { ...base, externalId: "rss-plain", platform: "Podcast RSS", transcriptUrls: [] },
      { ...base, externalId: "youtube", platform: "YouTube", transcriptUrls: [] },
      { ...base, externalId: "rss-transcript", platform: "Podcast RSS", transcriptUrls: ["https://example.com/transcript"] },
    ]);

    expect(ranked.map((entry) => entry.externalId)).toEqual(["rss-transcript", "youtube", "rss-plain"]);
  });
});
