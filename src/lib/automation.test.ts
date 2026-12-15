import { afterEach, expect, it, vi } from "vitest";
import { runDailyAutomation } from "./automation";
import { discoverSource } from "./discovery";
import { startOfSingaporeDay } from "./singapore-time";
import { fetchYouTubeCaptionsTemporarily } from "./transcript";
import { dailyLongformCount } from "./longform-storage";

vi.mock("./discovery", () => ({ discoverSource: vi.fn() }));
vi.mock("./transcript", () => ({ fetchYouTubeCaptionsTemporarily: vi.fn() }));
vi.mock("./longform-storage", () => ({ readLongformFeed: vi.fn().mockResolvedValue({ cards: [] }), dailyLongformCount: vi.fn().mockReturnValue(0) }));

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.mocked(dailyLongformCount).mockReturnValue(0);
});

it("reserves the shared daily allowance for an already published longform card", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://database.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.stubEnv("OWNER_EMAIL", "");
  vi.stubEnv("DAILY_PROCESS_LIMIT", "2");
  vi.mocked(dailyLongformCount).mockReturnValue(1);
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname.endsWith("/database_quota_status")) return Response.json([{ warning: false }]);
    if (url.pathname.endsWith("/knowledge_items")) return Response.json([{ user_id: "owner" }]);
    if (url.pathname.endsWith("/processing_attempts") && init?.method === "HEAD") return new Response(null, { headers: { "Content-Range": "*/1" } });
    throw new Error(`Unexpected quota request: ${url.pathname}`);
  }));
  await expect(runDailyAutomation()).resolves.toMatchObject({ status: "daily_limit_reached", dailyLimit: 1, completedToday: 1 });
  expect(discoverSource).not.toHaveBeenCalled();
});

it.each([
  { now: "2026-11-30T06:00:00Z", completedToday: 0, explores: false, sourceId: "hidden-brain", language: undefined },
  { now: "2026-12-01T06:00:00Z", completedToday: 0, explores: true, sourceId: "hidden-brain", language: undefined },
  { now: "2026-12-04T06:00:00Z", completedToday: 1, explores: false, sourceId: "hidden-brain", language: undefined },
  { now: "2026-11-30T06:00:00Z", completedToday: 0, explores: false, sourceId: "silicon-valley-101", language: "zh" },
])("screens $sourceId at $now with $completedToday published cards", async ({ now, completedToday, explores, sourceId, language }) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(now));
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://database.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.stubEnv("OWNER_EMAIL", "");
  vi.stubEnv("DEEPSEEK_API_KEY", "test-key");
  vi.stubEnv("DEEPSEEK_BASE_URL", "https://model.example");
  vi.stubEnv("DAILY_PROCESS_LIMIT", "2");
  vi.mocked(discoverSource).mockImplementation(async (source) => source.id === sourceId ? [{
    externalId: "candidate",
    sourceId: source.id,
    title: "An unrelated announcement",
    canonicalUrl: "https://www.youtube.com/watch?v=candidate",
    platform: "YouTube",
    transcriptUrls: [],
  }] : []);
  vi.mocked(fetchYouTubeCaptionsTemporarily).mockResolvedValue({
    transcriptSource: { kind: "PLT", label: "Captions", platform: "YouTube", url: "https://www.youtube.com/watch?v=candidate", hasTimestamps: false, verified: true },
    segments: [{ id: "segment", text: "Content unrelated to the editorial topics. ".repeat(90) }],
    languageCode: "en",
    automatic: false,
  });
  let recordedSkip = false;
  const reviewed: string[] = [];
  const usageOperations: string[] = [];
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init?.method ?? "GET";
    if (url.hostname === "model.example") {
      const body = JSON.parse(String(init?.body));
      expect(body.input[0].content).toContain("Learning, attention, and self-understanding");
      reviewed.push(body.input[0].content.includes("weekly exploration slot") ? "exploration" : "core");
      return Response.json({ output_text: JSON.stringify({ selection: "skip" }) });
    }
    if (url.pathname.endsWith("/database_quota_status")) return Response.json([{ warning: false }]);
    if (url.pathname.endsWith("/knowledge_items") && method === "GET") {
      return Response.json(url.searchParams.get("select") === "user_id" ? [{ user_id: "owner" }] : []);
    }
    if (url.pathname.endsWith("/processing_attempts")) {
      if (method === "HEAD") {
        expect(url.searchParams.get("item_id")).toBe("not.is.null");
        expect(url.searchParams.get("updated_at")).toBe(`gte.${startOfSingaporeDay(new Date(now)).toISOString()}`);
        return new Response(null, { headers: { "Content-Range": `*/${completedToday}` } });
      }
      if (method === "GET") return Response.json(recordedSkip ? [{ status: "succeeded", item_id: null }] : []);
      if (method === "POST") return Response.json({ id: "attempt" });
      if (method === "PATCH") {
        expect(JSON.parse(String(init?.body))).toMatchObject({ status: "succeeded", item_id: null });
        recordedSkip = true;
        return new Response(null, { status: 204 });
      }
    }
    if (url.pathname.endsWith("/model_usage_events") && method === "POST") {
      const event = JSON.parse(String(init?.body));
      expect(event.status).toBe("succeeded");
      usageOperations.push(event.operation);
      if (event.operation === "topic_exploration") expect(event.attempt_id).toBeNull();
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected request: ${method} ${url.pathname}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  await expect(runDailyAutomation()).resolves.toMatchObject({
    status: "no_editorial_match", items: [], editorialSkips: explores ? 2 : 1, completedToday,
  });
  expect(reviewed).toEqual(explores ? ["exploration", "core"] : ["core"]);
  expect(usageOperations).toEqual(explores ? ["topic_exploration", "editorial_screening"] : ["editorial_screening"]);
  expect(fetchYouTubeCaptionsTemporarily).toHaveBeenCalledTimes(1);
  expect(fetchYouTubeCaptionsTemporarily).toHaveBeenCalledWith("candidate", language);
  expect(recordedSkip).toBe(true);
});
