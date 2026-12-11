// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CardText } from "./card-text";

afterEach(cleanup);

it("renders only explicit emphasis and preserves surrounding prose", () => {
  const { container } = render(createElement(CardText, null, "预测准确不等于**改善临床结果**，二者需要不同证据。"));
  expect(container.querySelector("strong")?.textContent).toBe("改善临床结果");
  expect(container.textContent).toBe("预测准确不等于改善临床结果，二者需要不同证据。");
});

it("keeps HTML and incomplete markers as literal text", () => {
  const { container } = render(createElement(CardText, null, '<img src=x onerror=alert(1)> **unfinished'));
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("strong")).toBeNull();
  expect(container.textContent).toContain("**unfinished");
});
