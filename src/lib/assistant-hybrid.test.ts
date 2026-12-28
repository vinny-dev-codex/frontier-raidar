import { afterEach, expect, it, vi } from "vitest";
const rpc = vi.fn();
vi.mock("./qwen", () => ({ createSearchEmbedding: vi.fn(async () => ({ embedding: Array(768).fill(0.1) })) }));
vi.mock("./supabase", () => ({ createServiceSupabaseClient: () => ({ rpc }) }));
import { findAssistantCards } from "./assistant-hybrid";
import { createSearchEmbedding } from "./qwen";
import * as envModule from "./env";
import type { KnowledgeItemSummary } from "./types";
afterEach(() => { vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("reranks candidates and excludes weak matches", async () => {
  vi.spyOn(envModule, "getPrivateEnv").mockReturnValue({ DASHSCOPE_API_KEY: "test", DASHSCOPE_BASE_URL: "https://example.test/v1" } as ReturnType<typeof envModule.getPrivateEnv>);
  rpc.mockReturnValue({ abortSignal: vi.fn(async () => ({ data: [{ item_id: "unrelated" }, { item_id: "relevant" }], error: null })) });
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ output: { results: [{ index: 1, relevance_score: 0.8 }, { index: 0, relevance_score: 0.1 }] } })));
  const base: KnowledgeItemSummary = { id: "", title: "", sourceId: "test", sourceName: "test", kind: "article", status: "ready", publishedAt: "2026-01-01", canonicalUrl: "https://example.test", tags: [], people: [], companies: [], terms: [], platformVersions: [] };
  const cards = [{ ...base, id: "unrelated", title: "云计算" }, { ...base, id: "relevant", title: "团队的异议" }];
  expect((await findAssistantCards(cards, "如何鼓励表达异议")).map(item => item.id)).toEqual(["relevant"]);
});
it("uses database ranked ids beyond the supplied summary page", async () => {
  rpc.mockReturnValue({ abortSignal: vi.fn(async () => ({ data: [{ item_id: "outside-summary-page" }], error: null })) });
  expect(await findAssistantCards([], "attention")).toEqual([{ id: "outside-summary-page" }]);
  expect(rpc).toHaveBeenCalledWith("assistant_hybrid_search", expect.objectContaining({ query_text: "attention", match_count: 12 }));
});
it("uses database keyword search when embedding fails", async () => {
  vi.mocked(createSearchEmbedding).mockRejectedValueOnce(new Error("network"));
  rpc.mockReturnValue({ abortSignal: vi.fn(async () => ({ data: [{ item_id: "lexical" }], error: null })) });
  expect(await findAssistantCards([], "attention")).toEqual([{ id: "lexical" }]);
  expect(rpc).toHaveBeenCalledWith("assistant_hybrid_search", expect.objectContaining({ query_embedding: null }));
});
