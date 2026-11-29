// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEMO_ITEMS } from "@/lib/demo-data";
import { loadLiveItems } from "@/lib/live-data";
import { LiveItemDetail } from "./live-item-detail";
import { setReadingLanguage } from "./reading-language";

vi.mock("@/lib/live-data", () => ({ loadLiveItems: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it.each([
  ["zh", "为什么值得读", "AI 摘要", "原文阅读理由", "第二条分析"],
  ["en", "Why Read This", "AI Summary", "The main reason to read", "Additional analysis"],
] as const)("opens with the summary and keeps analysis together in %s", async (locale, reasonHeading, summaryHeading, reason, more) => {
  const item = DEMO_ITEMS[0];
  vi.mocked(loadLiveItems).mockResolvedValue([{
    ...item,
    analysis: { ...item.analysis!, whyZh: ["原文阅读理由", "第二条分析"] },
    english: {
      summary: "Summary",
      tags: [],
      claims: (item.claims ?? []).map(({ id }) => ({ id, title: id, assessment: "Assessment" })),
      analysis: { why: ["The main reason to read", "Additional analysis"], horizontal: [], crossDisciplinary: [], application: [], personal: [], memory: { keywords: [], analogy: "", recallQuestion: "" } },
      visuals: { timeline: [], tree: { label: "Topic" }, comparison: [] },
    },
  }]);
  setReadingLanguage(locale);
  render(createElement(LiveItemDetail, { id: item.id }));

  await screen.findByRole("heading", { name: summaryHeading });
  expect(screen.getAllByRole("heading", { level: 2 })[0].textContent).toBe(summaryHeading);
  expect(screen.queryByRole("heading", { name: reasonHeading })).toBeNull();
  expect(screen.getByText(reason).closest("ol")).toBeTruthy();
  expect(screen.getByText(more).closest("ol")).toBeTruthy();
});
