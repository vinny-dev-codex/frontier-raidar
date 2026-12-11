// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ItemCard } from "./item-card";
import { DEMO_ITEMS } from "@/lib/demo-data";
afterEach(cleanup);

it.each([ ["zh", "中文视频标题"], ["en", "English video title"] ] as const)("shows the card title in %s", (locale, title) => {
  const item = { ...DEMO_ITEMS[0], titleTranslations: { zh: "中文视频标题", en: "English video title" } };
  render(createElement(ItemCard, { item, locale }));
  expect(screen.getByRole("link", { name: title }).getAttribute("href")).toBe(`/item/${item.id}`);
});
