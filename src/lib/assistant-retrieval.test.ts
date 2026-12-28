import { afterEach, describe, expect, it, vi } from "vitest";
import { rankRelatedCards } from "./assistant-retrieval";
import type { KnowledgeItemSummary } from "./types";

function card(id: string, title: string, summaryZh: string): KnowledgeItemSummary {
  return { id, title, summaryZh, status: "ready", sourceId: "s", sourceName: "source", kind: "article", publishedAt: "2026-01-01", canonicalUrl: "https://example.com", tags: [], people: [], companies: [], terms: [], platformVersions: [] };
}

describe("assistant card retrieval", () => {
  afterEach(() => vi.restoreAllMocks());
  it("finds relevant Chinese cards and excludes unrelated cards and the current card", () => {
    const current = card("current", "注意力与任务切换", "频繁任务切换影响注意力");
    const related = card("related", "任务切换与专注", "减少任务切换可以帮助专注");
    const unrelated = card("unrelated", "咖啡豆的种植", "高海拔咖啡的风味");
    expect(rankRelatedCards([current, unrelated, related], "任务切换有什么影响", current).map(item => item.id)).toEqual(["related"]);
    expect(rankRelatedCards([unrelated], "任务切换")).toEqual([]);
  });
  it("finds English translations and tags when the original metadata is Chinese", () => {
    const related = { ...card("related", "学习方法", "研究学习过程"), english: { summary: "Cognitive load affects attention and working memory", tags: ["learning"] } };
    const unrelated = card("other", "咖啡", "种植");
    expect(rankRelatedCards([unrelated, related], "working memory cognitive load").map(item => item.id)).toEqual(["related"]);
  });
});
