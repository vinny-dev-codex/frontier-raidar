// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LongformView } from "./longform-view";
import { setReadingLanguage } from "./reading-language";
import { LONGFORM_CARDS } from "@/lib/longform";
import { loadGeneratedLongformFeed } from "@/lib/longform-feed";

vi.mock("@/lib/longform-feed", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/longform-feed")>(),
  loadGeneratedLongformFeed: vi.fn().mockResolvedValue({ cards: [], available: false }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  setReadingLanguage("zh");
  vi.mocked(loadGeneratedLongformFeed).mockResolvedValue({ cards: [], available: false });
});

it("keeps thematic reading, separate analysis and visual comparisons inside the card across language changes", async () => {
  await act(async () => { render(createElement(LongformView)); });
  const title = screen.getByRole("heading", { name: LONGFORM_CARDS[0].title.zh });
  const card = title.closest("article")!;
  fireEvent.click(within(card).getByText("展开主题阅读与拓展分析"));
  const reading = within(card);
  expect(reading.getByRole("heading", { name: "看见环境，也要知道自己在哪里" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "为什么 · 纵向分析" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "横向观点" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "知识树" })).toBeTruthy();
  expect(reading.getAllByRole("row")).toHaveLength(3);
  expect(reading.getAllByRole("columnheader")).toHaveLength(3);
  expect(reading.getByRole("heading", { name: "启发" })).toBeTruthy();
  expect(reading.queryByText(/原文定位：|为什么值得读|以下为 AI 的独立解读/)).toBeNull();
  expect(title.getAttribute("lang")).toBe("zh-CN");
  const outlineLink = reading.getByRole("link", { name: "看见环境，也要知道自己在哪里" });
  expect(document.getElementById(outlineLink.getAttribute("href")!.slice(1))).toBeTruthy();

  act(() => setReadingLanguage("en"));
  expect(reading.getByRole("heading", { name: "Robot Autonomy: The Next Frontier" }).getAttribute("lang")).toBe("en");
  expect(reading.queryByRole("heading", { name: LONGFORM_CARDS[0].title.zh })).toBeNull();
  expect(reading.getByRole("heading", { name: "Understanding the surroundings and the robot’s own state" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "Related Perspectives" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "Knowledge Tree" })).toBeTruthy();
  expect(reading.getAllByRole("row")).toHaveLength(3);
  expect(card.querySelector("details")!.open).toBe(true);
  expect(reading.queryByRole("link", { name: "Read the original" })).toBeNull();
  expect(reading.getByRole("heading", { name: "Insights" })).toBeTruthy();
  expect(reading.queryByRole("columnheader", { name: "Evidence" })).toBeNull();
  expect(reading.queryByText(/Source locations:/)).toBeNull();
  expect(reading.queryByText("Check source excerpts")).toBeNull();
  expect(reading.queryByText("the robot autonomy stack comprises")).toBeNull();
  act(() => setReadingLanguage("zh"));
  expect(reading.getByRole("heading", { name: LONGFORM_CARDS[0].title.zh })).toBeTruthy();
  expect(card.querySelector("details")!.open).toBe(true);
});

it("finds text inside thematic sections and restores the collection after an empty filter", async () => {
  await act(async () => { render(createElement(LongformView)); });
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "传感器输入" } });
  expect(within(screen.getByRole("region", { name: "精选长文" })).getAllByRole("article")).toHaveLength(1);
  expect(screen.queryByRole("heading", { name: LONGFORM_CARDS[1].title.zh })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "商业" }));
  expect(within(screen.getByRole("region", { name: "精选长文" })).queryAllByRole("article")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
  expect(within(screen.getByRole("region", { name: "精选长文" })).getAllByRole("article")).toHaveLength(3);
  expect(screen.queryByRole("heading", { name: "来源清单" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "固定筛选规则" })).toBeNull();
  expect((search as HTMLInputElement).value).toBe("");
});

it("filters persisted longform favorites and removes an unsaved card immediately", async () => {
  localStorage.setItem("frontier-radar-reading-state-v1", JSON.stringify({
    "longform-robot-autonomy": { saved: true, read: false },
    "unrelated-today-card": { saved: true, read: false },
  }));
  await act(async () => { render(createElement(LongformView)); });
  fireEvent.click(screen.getByRole("checkbox", { name: "只看收藏" }));
  const results = within(screen.getByRole("region", { name: "精选长文" }));
  expect(results.getAllByRole("article")).toHaveLength(1);
  expect(results.getByRole("heading", { name: LONGFORM_CARDS[0].title.zh })).toBeTruthy();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "不匹配的文章" } });
  expect(results.queryAllByRole("article")).toHaveLength(0);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  fireEvent.click(results.getByRole("button", { name: "取消收藏" }));
  expect(results.queryAllByRole("article")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
  expect(results.getAllByRole("article")).toHaveLength(3);
  expect((screen.getByRole("checkbox", { name: "只看收藏" }) as HTMLInputElement).checked).toBe(false);
});

it("shows the article publication date ahead of review dates and removes the selected introductory content", async () => {
  const generatedCard = structuredClone(LONGFORM_CARDS[0]);
  generatedCard.reading.analysis.zh.personal = ["这也提示我：不必急着把每位思想家方法化，保留其偶然与实用，可能更接近其真正贡献。"];
  vi.mocked(loadGeneratedLongformFeed).mockResolvedValue({ available: true, cards: [{
    ...generatedCard, publishedAt: "2024-04-11T08:00:00Z", reviewedAt: "2026-12-11", generatedBy: "deepseek-flash",
  }] });
  await act(async () => { render(createElement(LongformView)); });
  const results = within(screen.getByRole("region", { name: "精选长文" }));
  const time = results.getAllByRole("article")[0].querySelector(".item-card-topline time")!;
  expect(time.textContent).toBe("2024-04-11");
  expect(time.getAttribute("datetime")).toBe("2024-04-11T08:00:00Z");
  expect(results.getByText("2020-12-28")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "深读" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "精选长文" })).toBeNull();
  expect(screen.queryByText("LONG READS")).toBeNull();
  expect(screen.queryByText(/AI 用自己的话整理主要意思/)).toBeNull();
  expect(screen.queryByText(/生成模型：|正文核对于/)).toBeNull();
  expect(screen.queryByRole("link", { name: "阅读原文" })).toBeNull();
  const card = results.getAllByRole("article")[0];
  fireEvent.click(within(card).getByText("展开主题阅读与拓展分析"));
  const insights = within(card).getByRole("heading", { name: "启发" }).parentElement!;
  expect(insights.textContent).not.toContain("我");
  expect(insights.textContent).toContain("不必急着把每位思想家方法化");
});
