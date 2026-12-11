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
    primer: { subject: pair, concepts: [{ term: { zh: "术语入口", en: "Concept entry" }, professional: { zh: "专业定义内容。", en: "A technical definition." }, plain: { zh: "通俗说明内容。", en: "An everyday explanation." }, example: { zh: "假设性的例子。", en: "A hypothetical example." }, relevance: { zh: "与文章的联系。", en: "Its connection to the article." } }] },
    sections: LONGFORM_CARDS[0].reading.sections.map((section) => ({ ...section, explanation: [{ zh: "展开讲清楚中间逻辑", en: "Developing the intermediate reasoning" }] })),
  } }] }),
}));
afterEach(() => { cleanup(); localStorage.clear(); setReadingLanguage("zh"); });

it("presents each background concept as one paragraph and keeps expanded explanations without repeated labels", async () => {
  await act(async () => { render(createElement(LongformView)); });
  const card = screen.getByRole("heading", { name: LONGFORM_CARDS[0].title.zh }).closest("article")!;
  fireEvent.click(within(card).getByText("展开主题阅读与拓展分析"));
  const details = card.querySelector("details")!;
  expect(details.open).toBe(true);
  expect(details.querySelector("summary")!.nextElementSibling!.firstElementChild!.id).toContain("background");
  expect(within(details).getByRole("heading", { name: "背景" })).toBeTruthy();
  const concept = within(details).getByText("术语入口：").closest("p")!;
  expect(concept.textContent).toBe("术语入口：专业定义内容。 通俗说明内容。 假设性的例子。 与文章的联系。");
  expect(details.querySelector("dl")).toBeNull();
  expect(within(details).queryByText("专业解释")).toBeNull();
  expect(within(details).queryByText("读懂这一层逻辑")).toBeNull();
  expect(within(details).getAllByText("展开讲清楚中间逻辑").length).toBeGreaterThan(1);
  expect(within(details).getByRole("heading", { name: "知识树" })).toBeTruthy();
  act(() => setReadingLanguage("en"));
  expect(within(details).getByRole("heading", { name: "Background" })).toBeTruthy();
  expect(within(details).getByText("Concept entry:")).toBeTruthy();
  expect(within(details).queryByText("Understanding the reasoning")).toBeNull();
  expect(details.open).toBe(true);
  card.scrollIntoView = vi.fn();
  const collapse = within(details).getByRole("button", { name: "Collapse knowledge card" });
  expect(collapse.textContent).toBe("Collapse");
  fireEvent.click(collapse);
  expect(details.open).toBe(false);
  expect(document.activeElement).toBe(details.querySelector("summary"));
});
