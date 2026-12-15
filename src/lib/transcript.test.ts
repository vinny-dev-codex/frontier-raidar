import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchYouTubeCaptionsTemporarily, nextTranscriptRetry, parsePlainText, parseVtt, parseYouTubeCaptionXml, selectTranscriptSource } from "./transcript";

afterEach(() => vi.unstubAllGlobals());

describe("transcript policy", () => {
  it("selects official transcript before CC and RSS", () => {
    const selected = selectTranscriptSource([
      { kind: "RSS", label: "RSS", platform: "Podcast", url: "https://example.com/rss.vtt", hasTimestamps: true, verified: true },
      { kind: "OS", label: "Official", platform: "Website", url: "https://example.com/official", hasTimestamps: false, verified: true },
    ]);
    expect(selected?.kind).toBe("OS");
  });

  it("ignores unverified transcript candidates", () => {
    expect(selectTranscriptSource([
      { kind: "OS", label: "Claimed", platform: "Unknown", url: "https://example.com", hasTimestamps: false, verified: false },
    ])).toBeUndefined();
  });

  it("uses 24h, 72h, 7d, then weekly retries", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(nextTranscriptRetry(start, 0).toISOString()).toBe("2026-01-02T00:00:00.000Z");
    expect(nextTranscriptRetry(start, 1).toISOString()).toBe("2026-01-04T00:00:00.000Z");
    expect(nextTranscriptRetry(start, 2).toISOString()).toBe("2026-01-08T00:00:00.000Z");
    expect(nextTranscriptRetry(start, 8).toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });
});

describe("transcript parsing", () => {
  it("parses VTT without keeping markup", () => {
    const result = parseVtt("WEBVTT\n\n00:00:01.000 --> 00:00:03.500\n<v Guest>Hello world.</v>");
    expect(result[0]).toMatchObject({ text: "Hello world.", startMs: 1000, endMs: 3500 });
  });

  it("turns plain text paragraphs into addressable segments", () => {
    expect(parsePlainText("First paragraph.\n\nSecond paragraph.")).toHaveLength(2);
  });

  it("parses YouTube timed-text XML", () => {
    expect(parseYouTubeCaptionXml('<timedtext><body><p t="1000" d="2500">Hello &amp; world.</p></body></timedtext>')[0])
      .toMatchObject({ text: "Hello & world.", startMs: 1000, endMs: 3500 });
  });

  it("uses existing YouTube captions without audio transcription", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ captions: { playerCaptionsTracklistRenderer: { captionTracks: [
        { languageCode: "en", baseUrl: "https://www.youtube.com/api/timedtext?v=video-id001" },
      ] } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response('<timedtext><body><p t="0" d="1000">Existing caption.</p></body></timedtext>', { status: 200 })));
    const result = await fetchYouTubeCaptionsTemporarily("video-id001");
    expect(result?.transcriptSource.kind).toBe("CC");
    expect(result?.segments[0]?.text).toBe("Existing caption.");
  });

  it("falls back to caption tracks embedded in the public watch page", async () => {
    const embedded = JSON.stringify({ captions: { playerCaptionsTracklistRenderer: { captionTracks: [
      { languageCode: "en", baseUrl: "https://www.youtube.com/api/timedtext?v=video-id001" },
    ] } } });
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }))
      .mockResolvedValueOnce(new Response(`<script>var ytInitialPlayerResponse = ${embedded};</script>`, { status: 200 }))
      .mockResolvedValueOnce(new Response('<timedtext><body><p t="0" d="1000">Watch-page caption.</p></body></timedtext>', { status: 200 })));
    const result = await fetchYouTubeCaptionsTemporarily("video-id001");
    expect(result?.segments[0]?.text).toBe("Watch-page caption.");
  });

  it("selects uploaded Chinese captions over Chinese or English automatic captions", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ captions: { playerCaptionsTracklistRenderer: { captionTracks: [
        { languageCode: "en", baseUrl: "https://www.youtube.com/api/timedtext?lang=en" },
        { languageCode: "zh", kind: "asr", baseUrl: "https://www.youtube.com/api/timedtext?lang=zh&kind=asr" },
        { languageCode: "zh-Hans", baseUrl: "https://www.youtube.com/api/timedtext?lang=zh-Hans" },
      ] } } }))
      .mockResolvedValueOnce(new Response('<timedtext><body><p t="1000" d="2500">连接GPU的网络正在成为系统的瓶颈。</p></body></timedtext>'));
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchYouTubeCaptionsTemporarily("TYo20zW3MCo", "zh");
    expect(result).toMatchObject({ languageCode: "zh-Hans", automatic: false, transcriptSource: { kind: "CC" } });
    expect(result?.segments[0]).toMatchObject({ text: "连接GPU的网络正在成为系统的瓶颈。", startMs: 1000, endMs: 3500 });
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("lang")).toBe("zh-Hans");
  });

  it("waits for Chinese captions rather than substituting an English track", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ captions: { playerCaptionsTracklistRenderer: { captionTracks: [
      { languageCode: "en", kind: "asr", baseUrl: "https://www.youtube.com/api/timedtext?lang=en" },
    ] } } }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchYouTubeCaptionsTemporarily("TYo20zW3MCo", "zh")).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retains the English preference for existing sources", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ captions: { playerCaptionsTracklistRenderer: { captionTracks: [
        { languageCode: "zh", baseUrl: "https://www.youtube.com/api/timedtext?lang=zh" },
        { languageCode: "en", kind: "asr", baseUrl: "https://www.youtube.com/api/timedtext?lang=en" },
      ] } } }))
      .mockResolvedValueOnce(new Response('<timedtext><body><p t="0" d="1000">Original English source.</p></body></timedtext>'));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchYouTubeCaptionsTemporarily("video-id001")).toMatchObject({ languageCode: "en", automatic: true });
  });
});
