// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LongformView } from "./longform-view";
import { LONGFORM_CARDS } from "@/lib/longform";
import { setReadingLanguage } from "./reading-language";

const pair = { zh: "背景说明", en: "Background explanation" };
vi.mock("@/lib/longform-feed", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/longform-feed")>(),
  loadGeneratedLongformFeed: async () => ({ available: true, cards: [{ ...LONGFORM_CARDS[0], reading: {
    ...LONGFORM_CARDS[0].reading,
    primer: { subject: pair, concepts: [{ term: { zh: "术语入口", en: "Concept entry" }, professional: pair, plain: pair, example: pair, relevance: pair }] },
    sections: LONGFORM_CARDS[0].reading.sections.map((section) => ({ ...section, explanation: [{ zh: "展开讲清楚中间逻辑", en: "Developing the intermediate reasoning" }] })),
  } }] }),
}));
afterEach(() => { cleanup(); localStorage.clear(); setReadingLanguage("zh"); });

it("puts professional and everyday background first inside expanded reading, before themes and final visuals", async () => {
  await act(async () => { render(createElement(LongformView)); });
  const card = screen.getByText("Robot Autonomy: The Next Frontier").closest("article")!;
  fireEvent.click(within(card).getByText("展开主题阅读与拓展分析"));
  const details = card.querySelector("details")!;
  expect(details.open).toBe(true);
  expect(details.querySelector("summary")!.nextElementSibling!.firstElementChild!.id).toContain("background");
  expect(within(details).getByText("专业解释")).toBeTruthy();
  expect(within(details).getByText("通俗理解")).toBeTruthy();
  expect(within(details).getAllByText("展开讲清楚中间逻辑").length).toBeGreaterThan(1);
  expect(within(details).getByRole("heading", { name: "知识树" })).toBeTruthy();
  act(() => setReadingLanguage("en"));
  expect(within(details).getByRole("heading", { name: "Start with the background" })).toBeTruthy();
  expect(within(details).getByText("Technical meaning")).toBeTruthy();
  expect(details.open).toBe(true);
});
