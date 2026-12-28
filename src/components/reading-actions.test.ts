// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountReadingProvider } from "./account-reading";
import { ReadingActions } from "./reading-actions";

const itemId = "d212d022-1a70-49b0-9a88-056296625dfa";
const user = { id: "a6bf486b-03e2-488a-8ffc-278fc09029d1" };
const key = "frontier-radar-reading-state-v1";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function renderActions() {
  render(createElement(AccountReadingProvider, null,
    createElement(ReadingActions, { itemId, compact: true }),
    createElement(ReadingActions, { itemId }),
  ));
}

describe("account reading state", () => {
  it("shares cloud favorites between both actions and keeps existing read state", async () => {
    let saved = false;
    const fetchMock = vi.fn(async (_url: string, options?: RequestInit) => {
      if (options?.method === "PATCH") {
        const payload = JSON.parse(String(options.body));
        expect(payload).toEqual({ itemId, userId: user.id, change: { saved: !saved } });
        saved = payload.change.saved;
        return Response.json({ saved, read: true });
      }
      return Response.json({ user, states: { [itemId]: { saved, read: true } } });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderActions();
    await screen.findByRole("button", { name: "已读" });
    fireEvent.click(screen.getByRole("button", { name: "收藏，稍后阅读" }));
    await screen.findByRole("button", { name: "取消收藏" });
    expect(screen.getByRole("button", { name: "已收藏" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "已读" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "取消收藏" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "收藏" }).getAttribute("aria-pressed")).toBe("false"));
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("ignores legacy device data and displays a failed cloud write", async () => {
    localStorage.setItem(key, JSON.stringify({ [itemId]: { saved: true } }));
    vi.stubGlobal("fetch", vi.fn(async (_url: string, options?: RequestInit) =>
      options?.method === "PATCH" ? Response.json({}, { status: 409 }) : Response.json({ user, states: {} })));
    renderActions();
    await screen.findByRole("button", { name: "标为已读" });
    fireEvent.click(screen.getByRole("button", { name: "收藏" }));
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "同步失败，请重试。");
    expect(screen.getByRole("button", { name: "收藏" }).getAttribute("aria-pressed")).toBe("false");
  });
});
