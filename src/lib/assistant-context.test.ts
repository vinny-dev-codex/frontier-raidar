import { describe, expect, it } from "vitest";
import { buildConversationContext, type ContextMessage } from "./assistant-context";

describe("conversation context", () => {
  it("retrieves a relevant old exchange and its web source alongside recent turns", () => {
    const history: ContextMessage[] = [
      { role: "user", text: "讨论核能成本" },
      { role: "assistant", text: "核能成本需要考虑建造时间", webCitations: [{ title: "核能建设成本研究", url: "https://example.org/nuclear" }], providerItems: [{ type: "web_search_call", signature: "signed-page" }, { type: "message", role: "assistant" }] },
      ...Array.from({ length: 40 }, (_, i): ContextMessage => ({ role: i % 2 ? "assistant" : "user", text: `无关话题 ${i}` })),
      { role: "user", text: "之前关于核能成本的网页说了什么？" },
    ];
    const result = buildConversationContext(history);
    expect(result.messages.some(message => message.text === "讨论核能成本")).toBe(true);
    const answer = result.messages.find(message => message.text.includes("建造时间"));
    expect(answer?.sources?.[0].url).toBe("https://example.org/nuclear");
    expect(answer).not.toHaveProperty("providerItems");
    expect(result.messages.at(-1)?.text).toContain("之前关于核能成本");
  });

  it("keeps history text without replaying provider tool payloads", () => {
    const large = "x".repeat(200_000);
    const result = buildConversationContext([
      { role: "assistant", text: "earlier", providerItems: [{ type: "web_search_call", signature: large }] },
      { role: "assistant", text: "recent", providerItems: [{ type: "web_search_call", signature: large }] },
      { role: "user", text: "continue" },
    ]);
    expect(result.messages[0]).toEqual({ role: "assistant", text: "earlier" });
    expect(result.messages[1]).toEqual({ role: "assistant", text: "recent" });
  });
  it("recalls an older web exchange for an anaphoric webpage follow-up", () => {
    const result = buildConversationContext([{ role: "user", text: "打开研究" }, { role: "assistant", text: "该研究介绍了注意力", webCitations: [{ title: "Study", url: "https://example.org/study" }] }, ...Array.from({ length: 42 }, (_, i): ContextMessage => ({ role: i % 2 ? "assistant" : "user", text: `other ${i}` })), { role: "user", text: "那个网页的结论是什么？" }]);
    expect(result.messages.some(message => message.text === "该研究介绍了注意力")).toBe(true);
  });
  it("preserves card context for current conversation messages", () => {
    const result = buildConversationContext([{ role: "user", text: "这篇文章", cardId: "a1234567-1234-4234-8234-123456789abc" }]);
    expect(result.messages[0].cardId).toBe("a1234567-1234-4234-8234-123456789abc");
  });
  it("passes only supported knowledge-card sources to the next turn", () => {
    const id = "a1234567-1234-4234-8234-123456789abc";
    const other = "b1234567-1234-4234-8234-123456789abc";
    const result = buildConversationContext([{ role: "assistant", text: "回答", citations: [{ cardId: id, evidenceId: "e17", occurrences: [{ verification: "supported" }] }, { cardId: other, evidenceId: "e2", occurrences: [{ verification: "unsupported" }] }, { cardId: "https://example.org", verification: "supported" }] }, { role: "user", text: "为什么？" }]);
    expect(result.messages[0].citedCardIds).toEqual([id]);
    expect(result.messages[0].citedEvidence).toEqual([{ cardId: id, evidenceId: "e17" }]);
  });
});
