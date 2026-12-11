// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SourceCollections } from "./source-collections";
import { LONGFORM_SOURCES } from "@/lib/longform";
import { setReadingLanguage } from "./reading-language";

afterEach(() => { cleanup(); localStorage.clear(); setReadingLanguage("zh"); });

it("places the complete longform collection below video sources on the same page", () => {
  render(createElement(SourceCollections, { videoCount: 31 }, createElement("article", null, "已有视频来源")));
  expect(screen.getByText("已有视频来源")).toBeTruthy();
  const video = screen.getByRole("region", { name: "视频知识卡片来源" });
  const longform = screen.getByRole("region", { name: "长文深读来源" });
  expect(video.nextElementSibling).toBe(longform);
  expect(screen.queryByRole("button")).toBeNull();
  expect(within(longform).getAllByRole("article")).toHaveLength(LONGFORM_SOURCES.length);
  expect(within(longform).queryByRole("link", { name: "RSS 订阅入口" })).toBeNull();
  expect(within(video).getByText("已有视频来源")).toBeTruthy();
  expect(screen.queryByText("固定筛选规则")).toBeNull();
  expect(screen.queryByText(/每日新加坡时间/)).toBeNull();
});

it("translates both section headings and the longform descriptions", () => {
  render(createElement(SourceCollections, { videoCount: 31 }, "Existing sources"));
  act(() => setReadingLanguage("en"));
  expect(screen.getByRole("heading", { name: "Video knowledge card sources" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Longform sources" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "RSS feed" })).toBeNull();
  expect(screen.getAllByRole("article")).toHaveLength(LONGFORM_SOURCES.length);
});
