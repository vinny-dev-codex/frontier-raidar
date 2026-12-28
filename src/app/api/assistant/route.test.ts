import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ getPrivateEnv: () => ({ DEEPSEEK_API_KEY: "test", DEEPSEEK_BASE_URL: "https://example.test", DEEPSEEK_MODEL: "test" }) }));
vi.mock("@/lib/knowledge-items", () => ({
  loadLiveSummaries: vi.fn(async () => []),
  loadLiveItem: vi.fn(async (id: string) => ({ id, title: "测试卡片", sourceName: "来源", status: "ready", summaryZh: "摘要", english: { summary: "English summary", tags: [], claims: [], analysis: {} }, tags: [], terms: [], claims: [{ titleZh: "论点", evidence: [{ id: "evidence-1", quote: "原文", locator: "第 1 段" }] }] })),
}));
import { POST } from "./route";

afterEach(() => vi.unstubAllGlobals());
it("passes current card and conversation to the model and only returns verified references", async () => {
  const id = "a1234567-1234-1234-1234-123456789abc";
  const fetchMock = vi.fn(async (...args: [string, RequestInit]) => { void args; return Response.json({ output_text: JSON.stringify({ answer: "基于卡片的回答", citations: [{ cardId: id, evidenceId: "evidence-1" }, { cardId: id, evidenceId: "fake" }, { cardId: "fake", evidenceId: null }] }) }); });
  vi.stubGlobal("fetch", fetchMock);
  const response = await POST(new Request("http://localhost/api/assistant", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "这个论点是什么？" }, { role: "assistant", text: "先前回答" }, { role: "user", text: "证据呢？" }] }) }));
  expect(response.status).toBe(200);
  const result = await response.json();
  expect(result.citations).toEqual([{ cardId: id, title: "测试卡片", evidenceId: "evidence-1", locator: "第 1 段" }]);
  const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
  expect(sent.input.at(-1).content).toBe("证据呢？");
  expect(sent.input[1].content).toContain("原文");
  expect(sent.input[1].content).toContain("English summary");
});

it("reports rejected credentials without exposing provider details", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("private details", { status: 401 })));
  const response = await POST(new Request("http://localhost/api/assistant", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", text: "你好" }] }) }));
  expect(response.status).toBe(502);
  expect(await response.json()).toEqual({ error: "credentials" });
});

it("returns a plain answer if structured replies are invalid twice", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ output_text: "{invalid}" }))
    .mockResolvedValueOnce(Response.json({ output_text: "{invalid}" }))
    .mockResolvedValueOnce(Response.json({ output_text: "这是基于卡片的回答。" }));
  vi.stubGlobal("fetch", fetchMock);
  const response = await POST(new Request("http://localhost/api/assistant", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", text: "有什么类似的卡片？" }] }) }));
  expect(await response.json()).toEqual({ answer: "这是基于卡片的回答。", citations: [] });
  expect(fetchMock).toHaveBeenCalledTimes(3);
});
