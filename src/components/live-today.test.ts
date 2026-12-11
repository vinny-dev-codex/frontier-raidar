// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEMO_ITEMS } from "@/lib/demo-data";
import { LONGFORM_CARDS, LONGFORM_SOURCES } from "@/lib/longform";
import { SOURCES } from "@/lib/sources";
import { loadLiveItems } from "@/lib/live-data";
import { loadLongformCount } from "@/lib/longform-feed";
import { LiveToday } from "./live-today";
import { setReadingLanguage } from "./reading-language";

vi.mock("@/lib/live-data", () => ({ loadLiveItems: vi.fn() }));
vi.mock("@/lib/longform-feed", () => ({ loadLongformCount: vi.fn() }));
vi.mock("./library-search", () => ({ LibrarySearch: () => null }));
vi.mock("./home-view-count", () => ({ HomeViewCount: () => null }));
afterEach(() => { cleanup(); localStorage.clear(); setReadingLanguage("zh"); });

it("totals podcasts and unique readable articles while keeping source totals combined", async () => {
  vi.mocked(loadLiveItems).mockResolvedValue([{ ...DEMO_ITEMS[0], status: "ready" }]);
  vi.mocked(loadLongformCount).mockResolvedValue(LONGFORM_CARDS.length + 1);
  render(createElement(LiveToday));
  const stats = screen.getByRole("region", { name: "今日状态" });
  await waitFor(() => expect([...stats.querySelectorAll("strong")].map(el => el.textContent)).toEqual([
    String(LONGFORM_CARDS.length + 2), String(LONGFORM_CARDS.length + 2), String(SOURCES.length + LONGFORM_SOURCES.length),
  ]));
});

it("does not present podcast-only numbers as totals when the article feed fails", async () => {
  vi.mocked(loadLiveItems).mockResolvedValue([{ ...DEMO_ITEMS[0], status: "ready" }]);
  vi.mocked(loadLongformCount).mockRejectedValue(new Error("Unavailable"));
  render(createElement(LiveToday));
  await waitFor(() => expect(screen.queryByText("正在读取知识库…")).toBeNull());
  expect([...screen.getByRole("region", { name: "今日状态" }).querySelectorAll("strong")].slice(0, 2).map(el => el.textContent)).toEqual(["—", "—"]);
});
