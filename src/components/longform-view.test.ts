// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LongformView } from "./longform-view";
import { setReadingLanguage } from "./reading-language";

vi.mock("@/lib/longform-feed", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/longform-feed")>(),
  loadGeneratedLongformFeed: vi.fn().mockResolvedValue({ cards: [], available: false }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  setReadingLanguage("zh");
});

it("keeps thematic reading, separate analysis and visual comparisons inside the card across language changes", () => {
  render(createElement(LongformView));
  const title = screen.getByRole("heading", { name: "机器人自主性：从感知到行动，系统怎样闭环？" });
  const card = title.closest("article")!;
  fireEvent.click(within(card).getByText("展开主题阅读与拓展分析"));
  const reading = within(card);
  expect(reading.getByRole("heading", { name: "看见环境，也要知道自己在哪里" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "为什么 · 纵向分析" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "横向观点" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "知识树" })).toBeTruthy();
  expect(reading.getAllByRole("row")).toHaveLength(3);
  const outlineLink = reading.getByRole("link", { name: "看见环境，也要知道自己在哪里" });
  expect(document.getElementById(outlineLink.getAttribute("href")!.slice(1))).toBeTruthy();

  act(() => setReadingLanguage("en"));
  expect(reading.getByRole("heading", { name: "Understanding the surroundings and the robot’s own state" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "Related Perspectives" })).toBeTruthy();
  expect(reading.getByRole("heading", { name: "Knowledge Tree" })).toBeTruthy();
  expect(reading.getAllByRole("row")).toHaveLength(3);
  expect(card.querySelector("details")!.open).toBe(true);
  expect(reading.getByRole("link", { name: "Read the original" }).getAttribute("href")).toBe("https://www.theoverview.org/p/robot-autonomy-the-next-frontier");
});

it("finds text inside thematic sections and restores the collection after an empty filter", () => {
  render(createElement(LongformView));
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "传感器输入" } });
  expect(screen.getByText("1 / 3 张卡片")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "产品定位：客户真正比较的是哪些替代方案？" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "商业" }));
  expect(screen.getByText("0 / 3 张卡片")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
  expect(screen.getByText("3 / 3 张卡片")).toBeTruthy();
  expect(screen.getByText("24 / 24 个来源")).toBeTruthy();
  expect((search as HTMLInputElement).value).toBe("");
});
