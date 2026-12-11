import { describe, expect, it } from "vitest";
import { SOURCES } from "./sources";

describe("source registry", () => {
  it("contains the 31 unique enabled sources in strict priority order", () => {
    expect(SOURCES).toHaveLength(31);
    expect(new Set(SOURCES.map((source) => source.id)).size).toBe(31);
    expect(SOURCES.every((source) => source.enabled)).toBe(true);
    expect(SOURCES.map((source) => source.priority)).toEqual(Array.from({ length: 31 }, (_, index) => index + 1));
  });

  it("pins every source to one unique official YouTube channel", () => {
    const channelIds = SOURCES.map((source) => source.discovery.youtubeChannelId);
    expect(channelIds.every((id) => /^UC[\w-]{20,}$/.test(id))).toBe(true);
    expect(new Set(channelIds).size).toBe(31);
  });

  it("keeps Huberman Lab high and excludes the retired sources", () => {
    const huberman = SOURCES.find((source) => source.id === "huberman-lab");
    const wayde = SOURCES.find((source) => source.id === "wayde-ai");
    expect(huberman?.priority).toBe(2);
    expect(huberman?.publicationPolicy).toBe("standard");
    expect(wayde?.publicationPolicy).toBe("standard");
    expect(SOURCES.some((source) => ["no-priors", "acquired", "product-talk"].includes(source.id))).toBe(false);
  });

  it("promotes the requested creators and places the lowered sources last", () => {
    for (const id of ["dan-koe", "brain-inspired", "lex-fridman", "erin-meryl-mcgurk"]) {
      expect(SOURCES.find((source) => source.id === id)?.priority).toBeLessThanOrEqual(17);
    }
    const alex = SOURCES.find((source) => source.id === "alex-hormozi");
    expect(alex?.priority).toBeLessThanOrEqual(10);
    expect(alex?.discovery.youtubeChannelId).toBe("UCUyDOdBWhC1MCxEjC46d-zw");
    expect(SOURCES.slice(-6, -2).map((source) => source.id)).toEqual([
      "freakonomics-radio", "radiolab", "stanford-hai", "google-deepmind",
    ]);
    expect(SOURCES.slice(-2).map((source) => source.id)).toEqual([
      "speaking-of-psychology", "reuters-institute",
    ]);
  });

  it("promotes Silicon Valley 101 to tenth while retaining its verified Chinese source settings", () => {
    expect(SOURCES[9]).toMatchObject({
      id: "silicon-valley-101", name: "硅谷101", priority: 10,
      discovery: { youtubeChannelId: "UCKV2yWPB3wn0RTZh3cTD8YA" },
      collectionOrder: ["youtube"], captionLanguage: "zh", publicationPolicy: "standard",
    });
  });
});
