import { afterEach, expect, it, vi } from "vitest";
import { runDailyAutomation } from "./automation";
import { discoverSource } from "./discovery";
import { fetchYouTubeCaptionsTemporarily } from "./transcript";

vi.mock("./discovery", () => ({ discoverSource: vi.fn() }));
vi.mock("./transcript", () => ({ fetchYouTubeCaptionsTemporarily: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("skips a verified candidate that fails editorial screening, without producing a card or using a slot", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://database.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.stubEnv("OWNER_EMAIL", "");
  vi.stubEnv("DEEPSEEK_API_KEY", "test-key");
  vi.stubEnv("DEEPSEEK_BASE_URL", "https://model.example");
  vi.mocked(discoverSource).mockImplementation(async (source) => source.id === "hidden-brain" ? [{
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
  let modelCalls = 0;
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init?.method ?? "GET";
    if (url.hostname === "model.example") {
      modelCalls += 1;
      const body = JSON.parse(String(init?.body));
      expect(body.input[0].content).toContain("Learning, attention, and self-understanding");
      return Response.json({ output_text: JSON.stringify({ selection: "skip" }) });
    }
    if (url.pathname.endsWith("/database_quota_status")) return Response.json([{ warning: false }]);
    if (url.pathname.endsWith("/knowledge_items") && method === "GET") {
      return Response.json(url.searchParams.get("select") === "user_id" ? [{ user_id: "owner" }] : []);
    }
    if (url.pathname.endsWith("/processing_attempts")) {
      if (method === "HEAD") {
        expect(url.searchParams.get("item_id")).toBe("not.is.null");
        return new Response(null, { headers: { "Content-Range": "*/0" } });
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
      expect(JSON.parse(String(init?.body))).toMatchObject({ operation: "editorial_screening", status: "succeeded" });
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected request: ${method} ${url.pathname}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  await expect(runDailyAutomation()).resolves.toMatchObject({
    status: "no_editorial_match", items: [], editorialSkips: 1, completedToday: 0,
  });
  await expect(runDailyAutomation()).resolves.toMatchObject({ items: [], editorialSkips: 0, completedToday: 0 });
  expect(recordedSkip).toBe(true);
  expect(modelCalls).toBe(1);
});
