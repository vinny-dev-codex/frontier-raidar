// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { MessageText } from "./swan-assistant";

afterEach(cleanup);
it("formats headings and bold while preserving citation positions", () => {
  const text = "## 标题\n😀 **重点 [C2]** 后续 [C2]";
  const first = Array.from(text.slice(0, text.indexOf("[C2]"))).length;
  const second = Array.from(text.slice(0, text.lastIndexOf("[C2]"))).length;
  const { container } = render(createElement(MessageText, { locale: "zh", message: { role: "assistant", text, citations: [{ cardId: "card", title: "资料", label: "C2", evidenceId: "e1", locator: null, occurrences: [{ start: first, verification: "supported" }, { start: second, verification: "unsupported" }] }] } }));
  expect(container.textContent).not.toContain("##");
  expect(container.textContent).not.toContain("**");
  expect(container.querySelector("strong")?.textContent).toContain("重点");
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByText("（依据待核实）")).toBeTruthy();
});
it("shows only the supported occurrence, using Unicode positions", () => {
  const text = "😀第一条 [C2]。第二条 [C2]。";
  const first = Array.from(text.slice(0, text.indexOf("[C2]"))).length;
  const second = Array.from(text.slice(0, text.lastIndexOf("[C2]"))).length;
  render(createElement(MessageText, { locale: "zh", message: { role: "assistant", text, citations: [{ cardId: "card", title: "资料", label: "C2", evidenceId: "e1", locator: null, occurrences: [{ start: first, verification: "supported" }, { start: second, verification: "unsupported" }] }] } }));
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByText("（依据待核实）")).toBeTruthy();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/item/card#e1");
});
it("hides occurrences with no verification result", () => {
  render(createElement(MessageText, { locale: "zh", message: { role: "assistant", text: "待核实 [C2]", citations: [{ cardId: "card", title: "资料", label: "C2", evidenceId: "e1", locator: null, occurrences: [{ start: 4 }] }] } }));
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByText("[C2]")).toBeNull();
  expect(screen.getByText("（依据待核实）")).toBeTruthy();
});
