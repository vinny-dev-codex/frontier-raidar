// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";
import SourcesPage from "@/app/sources/page";
import { SOURCES } from "@/lib/sources";
import { SOURCE_CATEGORY_LABELS, SOURCE_DESCRIPTIONS } from "@/lib/source-descriptions";
import { setReadingLanguage } from "./reading-language";

vi.mock("next/navigation", () => ({ usePathname: () => "/sources" }));
afterEach(() => { cleanup(); localStorage.clear(); setReadingLanguage("zh"); });

it("orders the renamed navigation and removes the site-wide footer", () => {
  const { container } = render(createElement(AppShell, null, "Page content"));
  const navigation = screen.getByRole("navigation", { name: "主导航" });
  expect(within(navigation).getAllByRole("link").map(el => el.textContent)).toEqual(["播客", "文章", "读书", "来源"]);
  expect(container.querySelector("footer")).toBeNull();
});

it("shows a count and channel descriptions without production metadata or statistics", () => {
  const { container } = render(createElement(SourcesPage));
  const video = screen.getByRole("region", { name: "视频知识卡片来源" });
  expect(within(video).getByText(`${SOURCES.length} 个来源`)).toBeTruthy();
  expect(within(video).getAllByRole("article")).toHaveLength(SOURCES.length);
  expect(container.querySelector(".source-stats")).toBeNull();
  expect(video.querySelector("dl")).toBeNull();
  expect(screen.queryByText("分别查看视频知识卡片与长文深读的来源。")).toBeNull();
  for (const source of SOURCES) {
    expect(SOURCE_DESCRIPTIONS[source.id]?.zh).toBeTruthy();
    expect(within(video).getByText(SOURCE_DESCRIPTIONS[source.id].zh)).toBeTruthy();
  }
});

it("shows five editorial themes and translates priority labels and categories", () => {
  render(createElement(SourcesPage));
  expect(within(screen.getByRole("region", { name: "制作偏好" })).getAllByRole("listitem")).toHaveLength(5);
  act(() => setReadingLanguage("en"));
  expect(within(screen.getByRole("region", { name: "Editorial preferences" })).getAllByRole("listitem")).toHaveLength(5);
  const video = screen.getByRole("region", { name: "Video knowledge card sources" });
  expect(within(video).getByText("Priority 1")).toBeTruthy();
  expect(within(video).getByText("Psychology and decision-making")).toBeTruthy();
  for (const source of SOURCES) expect(SOURCE_CATEGORY_LABELS[source.category]).toBeTruthy();
});
