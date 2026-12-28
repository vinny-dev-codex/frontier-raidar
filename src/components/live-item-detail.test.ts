// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEMO_ITEMS } from "@/lib/demo-data";
import { loadLiveItem } from "@/lib/live-data";
import { LiveItemDetail } from "./live-item-detail";
import { setReadingLanguage } from "./reading-language";

vi.mock("@/lib/live-data", () => ({ loadLiveItem: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it.each([
  ["zh", "为什么值得读", "AI 摘要", "原文阅读理由", "第二条分析"],
  ["en", "Why Read This", "AI Summary", "The main reason to read", "Additional analysis"],
] as const)("opens with the summary and keeps analysis together in %s", async (locale, reasonHeading, summaryHeading, reason, more) => {
  const item = DEMO_ITEMS[0];
  vi.mocked(loadLiveItem).mockResolvedValue({
    ...item,
    analysis: { ...item.analysis!, whyZh: ["原文阅读理由", "第二条分析"] },
    english: {
      summary: "Summary",
      tags: [],
      claims: (item.claims ?? []).map(({ id }) => ({ id, title: id, assessment: "Assessment" })),
      analysis: { why: ["The main reason to read", "Additional analysis"], horizontal: [], crossDisciplinary: [], application: [], personal: [], memory: { keywords: [], analogy: "", recallQuestion: "" } },
      visuals: { timeline: [], tree: { label: "Topic" }, comparison: [] },
    },
  });
  setReadingLanguage(locale);
  render(createElement(LiveItemDetail, { id: item.id }));

  await screen.findByRole("heading", { name: summaryHeading });
  expect(screen.getAllByRole("heading", { level: 2 })[0].textContent).toBe(summaryHeading);
  expect(screen.queryByRole("heading", { name: reasonHeading })).toBeNull();
  expect(screen.getByText(reason).closest("ol")).toBeTruthy();
  expect(screen.getByText(more).closest("ol")).toBeTruthy();
});

it("shows Silicon Valley 101 evidence as Chinese source text without a translation toggle", async () => {
  const item = DEMO_ITEMS[0];
  const quote = "连接GPU的网络，正在成为整个AI系统的瓶颈。";
  vi.mocked(loadLiveItem).mockResolvedValue({
    ...item,
    sourceId: "silicon-valley-101",
    sourceName: "硅谷101",
    claims: [{ ...item.claims![0], evidence: [{ ...item.claims![0].evidence[0], quote, translationZh: quote }] }],
  });
  setReadingLanguage("zh");
  render(createElement(LiveItemDetail, { id: item.id }));
  const original = await screen.findByText(`“${quote}”`);
  expect(original.closest("[lang]")?.getAttribute("lang")).toBe("zh-CN");
  expect(screen.queryByRole("button", { name: "显示全部中文翻译" })).toBeNull();
  expect(screen.getByText("引文保留中文字幕原文。")).toBeTruthy();
});

it("keeps source quotations while hiding their locator metadata and the comparison evidence column", async () => {
  const item = DEMO_ITEMS[0];
  vi.mocked(loadLiveItem).mockResolvedValue({
    ...item,
    analysis: { ...item.analysis!, personalZh: ["练习提出可验证的问题。"] },
    visuals: { ...item.visuals!, comparison: [{ question: "如何判断？", viewA: "先观察", viewB: "先验证", evidenceIds: ["E1"] }] },
  });
  setReadingLanguage("zh");
  render(createElement(LiveItemDetail, { id: item.id }));
  await screen.findByRole("heading", { name: "启发" });
  expect(screen.queryByRole("heading", { name: "对我的意义" })).toBeNull();
  expect(document.querySelectorAll("blockquote.evidence-block").length).toBeGreaterThan(0);
  expect(document.querySelector(".source-code")).toBeNull();
  expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["问题", "观点 A", "观点 B"]);
  expect(screen.getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["如何判断？", "先观察", "先验证"]);
});

it("offers a retry after a network failure without claiming the card is missing", async () => {
  vi.mocked(loadLiveItem).mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(DEMO_ITEMS[0]);
  setReadingLanguage("zh");
  render(createElement(LiveItemDetail, { id: DEMO_ITEMS[0].id }));
  await screen.findByText("暂时无法读取这张卡片。");
  expect(screen.queryByRole("heading", { name: "内容不存在" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "重试" }));
  await screen.findByRole("heading", { name: "AI 摘要" });
});

it("switches detail titles between Chinese and English while preserving the original title", async () => {
  vi.mocked(loadLiveItem).mockResolvedValue({ ...DEMO_ITEMS[0], titleTranslations: { zh: "中文标题", en: "English title" } });
  setReadingLanguage("zh");
  render(createElement(LiveItemDetail, { id: DEMO_ITEMS[0].id }));
  await screen.findByRole("heading", { name: "中文标题", level: 1 });
  act(() => setReadingLanguage("en"));
  expect(screen.getByRole("heading", { name: "English title", level: 1 })).toBeTruthy();
});
