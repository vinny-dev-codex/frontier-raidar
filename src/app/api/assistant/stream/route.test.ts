import { afterEach, expect, it, vi } from "vitest";
vi.mock("@/lib/env", () => ({ getPrivateEnv: () => ({ DEEPSEEK_API_KEY: "test", DEEPSEEK_BASE_URL: "https://example.test", DEEPSEEK_MODEL: "test" }) }));
vi.mock("@/lib/knowledge-items", () => ({ loadLiveSummaries: vi.fn(async () => []), loadLiveItem: vi.fn(async (id: string) => ({ id, title: "测试卡片", status: "ready", sourceName: "来源", summaryZh: "摘要", tags: [], people: [], companies: [], terms: [], claims: [{ titleZh: "论点", evidence: [{ id: "e1", quote: "确切原文", locator: "第1段" }] }] })) }));
vi.mock("@/lib/assistant-hybrid", () => ({ findAssistantCards: vi.fn(async () => []) }));
import { POST } from "./route";
import { loadLiveItem, loadLiveSummaries } from "@/lib/knowledge-items";
import { findAssistantCards } from "@/lib/assistant-hybrid";
const id = "a1234567-1234-4234-8234-123456789abc";
afterEach(() => vi.unstubAllGlobals());
it("answers an explicit formula-presence question within the retrieved scope", async () => {
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "这张卡片给出了完整公式和参数吗？" }] }) }));
  expect(await response.text()).toContain("未能确认完整公式和参数");
  expect(provider).not.toHaveBeenCalled();
});
it("returns a contiguous original passage for an explicit follow-up", async () => {
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [
    { role: "user", text: "总结这张卡片" },
    { role: "assistant", text: "论点 [C2]", citedCardIds: [id], citedEvidence: [{ cardId: id, evidenceId: "e1" }] },
    { role: "user", text: "依据是什么？请说明刚才论点对应哪段原文。" },
  ] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "delta").text).toContain("“确切原文”");
  expect(rows.find(row => row.type === "done").citations[0].occurrences[0].verification).toBe("supported");
  expect(provider).not.toHaveBeenCalled();
});
it("resolves repeated evidence codes by their source anchor or locator", async () => {
  vi.mocked(loadLiveItem).mockResolvedValueOnce({ id, title: "Test", status: "ready", claims: [{ titleZh: "Claim", evidence: [
    { id: "e1", anchorId: "first", locator: "00:01", quote: "Unrelated first passage" },
    { id: "e1", anchorId: "second", locator: "31:16", quote: "Taste and judgment are valuable" },
  ] }] } as never);
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [
    { role: "user", text: "Find a card about taste and judgment" },
    { role: "assistant", text: "Taste and judgment", citedCardIds: [id], citedEvidence: [{ cardId: id, evidenceId: "e1", locator: "31:16", anchorId: "second" }] },
    { role: "user", text: "Why is that relevant? Cite the original passage." },
  ] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "delta").text).toContain("Taste and judgment are valuable");
  expect(rows.find(row => row.type === "delta").text).not.toContain("Unrelated first passage");
  expect(rows.find(row => row.type === "done").citations[0].anchorId).toBe("second");
  expect(provider).not.toHaveBeenCalled();
});
it("keeps decimal versions and their distinct time range intact", async () => {
  vi.mocked(loadLiveItem).mockResolvedValueOnce({ id, title: "Test", status: "ready", claims: [{ titleZh: "Release cadence", evidence: [
    { id: "e1", locator: "24:02", quote: "We can launch 3.6, 3.7, 3.8 in a couple of weeks. We did argon, carbon, uh hydrogen, neon, all like within two to three weeks." },
  ] }] } as never);
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "原文中 3.6、3.7、3.8 和两到三周分别指什么？" }] }) }));
  const body = await response.text();
  expect(body).toContain("3.6、3.7、3.8");
  expect(body).toContain("argon, carbon, hydrogen, neon");
  expect(provider).not.toHaveBeenCalled();
});
it("retries an unreferenced diagram while retaining the requested diagram and verified facts", async () => {
  vi.mocked(loadLiveItem).mockResolvedValueOnce({ id, title: "测试卡片", status: "ready", sourceName: "来源", summaryZh: "摘要", tags: [], people: [], companies: [], terms: [], claims: [{ titleZh: "论点", evidence: [{ id: "e1", quote: "确切原文", locator: "第1段" }, { id: "e2", quote: "第二段原文", locator: "第2段" }] }] } as never);
  const events = [{ type: "response.output_text.delta", delta: "```mermaid\nflowchart TD\nA-->B\n```" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: "确切原文 [C2]\n第二段原文 [C3]\n\n```mermaid\nmindmap\n  root((测试卡片))\n    确切原文\n    第二段原文\n```" })).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }, { id: "R1", result: "supported" }], missingCitation: false }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "图表总结这张卡片" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  const text = rows.find(row => row.type === "delta").text;
  expect(text).toContain("确切原文 [C2]");
  expect(text).toContain("第二段原文 [C3]");
  expect(text).toContain("mindmap\n  root((测试卡片))");
  expect(rows.find(row => row.type === "done").citations).toHaveLength(2);
});
it("skips site retrieval for a current-card question and reports missing citations", async () => {
  vi.mocked(loadLiveSummaries).mockClear();
  vi.mocked(findAssistantCards).mockClear();
  const events = [{ type: "response.output_text.delta", delta: "该来源报告了一个具体结果。" }, { type: "response.completed", response: { output: [] } }]
    .map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({
    output_text: JSON.stringify({ checks: [], missingCitation: true }),
  })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({
    cardId: id, messages: [{ role: "user", text: "总结这张卡片" }],
  }) }));
  expect(await response.text()).toContain('"type":"replace"');
  expect(loadLiveSummaries).not.toHaveBeenCalled();
  expect(findAssistantCards).not.toHaveBeenCalled();
});

it("recognizes a named current knowledge card as the current card", async () => {
  vi.mocked(findAssistantCards).mockClear();
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "回到当前谷歌知识卡片，确切原文是什么？" }] }) }));
  await response.text();
  expect(findAssistantCards).not.toHaveBeenCalled();
});
it("keeps a short why-followup attached to the immediately preceding question", async () => {
  vi.mocked(findAssistantCards).mockClear();
  const events = [{ type: "response.output_text.delta", delta: "证据不足。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  const provider = vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [], missingCitation: false }) }));
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "分类的准确率是多少？" }, { role: "assistant", text: "没有给出准确率。" }, { role: "user", text: "为什么不能确定？" }] }) }));
  await response.text();
  expect(findAssistantCards).not.toHaveBeenCalled();
  expect(JSON.parse(String(provider.mock.calls[0][1].body)).input.some((item: { content: string }) => item.content.includes("分类的准确率是多少"))).toBe(true);
});
it("uses the previously cited other card for an anaphoric follow-up", async () => {
  const other = "b1234567-1234-4234-8234-123456789abc";
  vi.mocked(loadLiveItem).mockClear();
  vi.mocked(findAssistantCards).mockClear();
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "另一张卡片说了什么？" }, { role: "assistant", text: "另一个观点。", citedCardIds: [other] }, { role: "user", text: "为什么？" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(loadLiveItem).toHaveBeenCalledWith(other, 6000);
  expect(rows.find(row => row.type === "done").citations[0].cardId).toBe(other);
  expect(findAssistantCards).not.toHaveBeenCalled();
});
it("keeps a pronoun-led follow-up on the previously cited card", async () => {
  const other = "b1234567-1234-4234-8234-123456789abc";
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "另一张卡片说了什么？" }, { role: "assistant", text: "另一个观点。", citedCardIds: [other] }, { role: "user", text: "那他们真的已经完成了吗？" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "done").citations[0].cardId).toBe(other);
});

it("does not generate factual claims about an earlier webpage with web access off", async () => {
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({
    messages: [{ role: "assistant", text: "这里是网页链接", sources: [{ title: "Guide", url: "https://example.com" }] },
      { role: "user", text: "那个网页给出了哪些数字？" }],
  }) }));
  const body = await response.text();
  expect(body).toContain("联网已关闭");
  expect(body).toContain('"citations":[]');
  expect(provider).not.toHaveBeenCalled();
});
it("does not add unrelated prior questions to a new search", async () => {
  vi.mocked(findAssistantCards).mockClear();
  const events = [{ type: "response.output_text.delta", delta: "回答。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(events)));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", text: "讨论咖啡烘焙" }, { role: "assistant", text: "好的" }, { role: "user", text: "请解释任务切换如何影响注意力" }] }) }));
  await response.text();
  expect(vi.mocked(findAssistantCards).mock.calls[0][1]).toBe("请解释任务切换如何影响注意力");
});
it("searches other cards when a short follow-up asks about other knowledge cards", async () => {
  const other = "b1234567-1234-4234-8234-123456789abc";
  vi.mocked(findAssistantCards).mockResolvedValueOnce([{ id: other }]);
  const events = [{ type: "response.output_text.delta", delta: "相关内容。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  const fetchMock = vi.fn(async (...args: [string, RequestInit]) => { void args; return new Response(events); });
  vi.stubGlobal("fetch", fetchMock);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "其它知识卡片里有哪些确切原文" }] }) }));
  await response.text();
  expect(findAssistantCards).toHaveBeenCalled();
  expect(vi.mocked(findAssistantCards).mock.calls.at(-1)?.[1]).toContain("确切原文");
  expect(loadLiveItem).toHaveBeenCalledWith(other, 6000);
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).input[1].content).toContain("C2");
});
it("does not invent cross-card claims when no other card evidence is retrieved", async () => {
  vi.mocked(findAssistantCards).mockResolvedValueOnce([]);
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "其他知识卡片关于某话题有何观点？" }] }) }));
  const body = await response.text();
  expect(body).toContain("本次没有取得足以支持回答的原文摘录");
  expect(body).toContain("不能据此断定站内没有相关内容");
  expect(provider).not.toHaveBeenCalled();
});
it("does not reuse an old answer as evidence for a new cross-card search", async () => {
  const other = "b1234567-1234-4234-8234-123456789abc";
  vi.mocked(findAssistantCards).mockResolvedValueOnce([{ id: other }]);
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  const provider = vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) }));
  vi.stubGlobal("fetch", provider);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "其他知识卡片有什么确切原文？" }, { role: "assistant", text: "过时的错误观点" }, { role: "user", text: "其他知识卡片有什么确切原文？" }] }) }));
  await response.text();
  expect(JSON.stringify(JSON.parse(String(provider.mock.calls[0][1].body)).input)).not.toContain("过时的错误观点");
});
it("uses fetched webpage content as independently verified evidence", async () => {
  const events = [{ type: "response.output_text.delta", delta: "公开网页说明 [C1]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  const body = "这是用于验证网页内容的公开文字段落，包含足够长度以确保程序可以识别为网页正文，而不是网页标题或简单链接。";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ title: "公开网页", content: body })).mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ web: true, messages: [{ role: "user", text: "阅读 https://example.com/" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "done").citations[0]).toMatchObject({ url: "https://example.com/", excerpt: body, occurrences: [{ start: 7, verification: "supported" }] });
});
it("selects evidence before the answer and excludes unselected passages", async () => {
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) }));
  vi.stubGlobal("fetch", fetchMock);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "原文是什么" }] }) }));
  await response.text();
  const input = JSON.parse(fetchMock.mock.calls[0][1].body).input[1].content;
  expect(input).toContain("确切原文");
  expect(input).not.toContain("C999");
  expect(input).not.toContain('"summaryZh"');
});
it("streams an answer and checks its citations in one request", async () => {
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "依据是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "delta").text).toBe("确切原文 [C2]。");
  expect(rows.find(row => row.type === "done").citations[0].occurrences[0].verification).toBe("supported");
});
it("replaces the answer when citation verification is unavailable", async () => {
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。另有未经支持的断言。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(new Response(null, { status: 503 })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "依据是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "delta")).toBeUndefined();
  expect(rows.find(row => row.type === "replace").text).toContain("未能从所取摘录中核实答案");
  expect(rows.find(row => row.type === "done").citations).toEqual([]);
});
it("flags missing references when the verifier fails and an answer cites nothing", async () => {
  const events = [{ type: "response.output_text.delta", delta: "这是一个没有引用的事实陈述。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(new Response(null, { status: 503 })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "原文是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "replace").text).toContain("未能从所取摘录中核实答案");
});
it("retains separate verdicts for repeated citations", async () => {
  const events = [{ type: "response.output_text.delta", delta: "第一条说法 [C2]。另一条说法 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }, { id: "R1", result: "unsupported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "依据是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "replace").text).not.toContain("另一条说法");
  expect(rows.find(row => row.type === "done").citations[0].excerpt).toBe("确切原文");
});
it("does not retain an unsupported claim when a source is reused", async () => {
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]\n另一条错误说法 [C2]" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }, { id: "R1", result: "unsupported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "依据是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "replace").text).not.toContain("另一条错误说法");
});
it("does not certify an exhaustive document claim from a single excerpt", async () => {
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。\n**文中唯一的数字。** 原文提到了五 [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }, { id: "R1", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "原文是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "replace").text).not.toContain("文中唯一的数字");
});
it("does not certify an invented quotation even when the verifier accepts it", async () => {
  const events = [{ type: "response.output_text.delta", delta: "确切原文 [C2]。\n他说：\"This quotation was never in the source\" [C2]。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(events)).mockResolvedValueOnce(Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }, { id: "R1", result: "supported" }] }) })));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "原文是什么" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "replace").text).toContain("引文无法与原文逐字对应");
  expect(rows.find(row => row.type === "replace").text).not.toContain("This quotation was never");
  expect(rows.find(row => row.type === "done").citations[0].excerpt).toBe("确切原文");
});
it("streams text and returns only cited real evidence and verified web URL annotations", async () => {
  const events = [
    { type: "response.output_text.delta", delta: "这里是论据 [C2]。" },
    { type: "response.output_item.done", item: { type: "web_search_call", status: "completed" } },
    { type: "response.completed", response: { output: [{ type: "web_search_call", status: "completed" }, { type: "message", content: [{ type: "output_text", annotations: [{ type: "url_citation", url: "https://example.com/source", title: "来源" }, { type: "url_citation", url: "javascript:alert(1)" }] }] }] } },
  ].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  const fetchMock = vi.fn(async (...args: [string, RequestInit]) => { const body = JSON.parse(String(args[1].body)); if (!body.stream) return Response.json({ output_text: JSON.stringify({ checks: [{ id: "R0", result: "supported" }] }) }); expect(body.tools[0].type).toBe("deepseek_web_search"); expect(body.input[1].content).toContain("确切原文"); return new Response(events); });
  vi.stubGlobal("fetch", fetchMock);
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, web: true, messages: [{ role: "user", text: "依据是什么？" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.some(row => row.type === "delta" && row.text.includes("这里是论据"))).toBe(true);
  const done = rows.find(row => row.type === "done");
  expect(done.citations[0].excerpt).toBe("确切原文");
  expect(done.webCitations).toEqual([{ title: "来源", url: "https://example.com/source" }]);
  expect(done.webUsed).toBe(true);
});
it("does not claim completion for an interrupted stream", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response('data: {"type":"response.output_text.delta","delta":"partial"}\n\n')));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", text: "你好" }] }) }));
  expect(await response.text()).toContain('"error":"incomplete"');
});

it("retains webpage citation ranges within streamed text", async () => {
  const events = [
    { type: "response.output_text.delta", delta: "信息来源。" },
    { type: "response.completed", response: { output: [{ type: "message", content: [{ type: "output_text", text: "信息来源。", annotations: [{ type: "url_citation", url: "https://example.com/", title: "source", start_index: 0, end_index: 4 }] }] }] } },
  ].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(events)));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", text: "来源" }] }) }));
  const rows = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  expect(rows.find(row => row.type === "done").webCitations).toEqual([{ title: "source", url: "https://example.com/", start: 0, end: 4 }]);
});

it("reports failed web calls and exposes a successfully read page without annotations", async () => {
  const events = [
    { type: "response.output_text.delta", delta: "页面摘要" },
    { type: "response.completed", response: { output: [
      { type: "web_search_call", kind: "read_link", status: "completed", page: { url: "https://example.com/page", title: "Page" }, signature: "signed" },
      { type: "web_search_call", status: "failed", error: { code: "unavailable" } },
      { type: "message", role: "assistant", content: [{ type: "output_text", text: "页面摘要" }] },
    ] } },
  ].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(events)));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ web: true, messages: [{ role: "user", text: "阅读网页" }] }) }));
  const done = (await response.text()).trim().split("\n").map(line => JSON.parse(line)).find(row => row.type === "done");
  expect(done.webStatus).toBe("failed");
  expect(done.webCitations).toEqual([{ title: "Page", url: "https://example.com/page" }]);
  expect(done.providerItems[0].signature).toBe("signed");
});

it("loads the previously discussed card when comparing with the current card", async () => {
  vi.mocked(loadLiveItem).mockClear();
  const previous = "b1234567-1234-4234-8234-123456789abc";
  const events = [{ type: "response.output_text.delta", delta: "比较结果。" }, { type: "response.completed", response: { output: [] } }].map(item => `data: ${JSON.stringify(item)}\n\n`).join("");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(events)));
  const response = await POST(new Request("http://localhost/api/assistant/stream", { method: "POST", body: JSON.stringify({ cardId: id, messages: [{ role: "user", text: "这张卡片是什么", cardId: previous }, { role: "assistant", text: "这是此前的卡片。" }, { role: "user", text: "比较上一张和这张", cardId: id }] }) }));
  await response.text();
  expect(loadLiveItem).toHaveBeenCalledWith(previous, 6000);
  expect(loadLiveItem).toHaveBeenCalledWith(id, 6000);
});

