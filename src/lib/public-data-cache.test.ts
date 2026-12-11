// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

const stored = new Map<string, Response>();
const parse = (value: unknown) => {
  if (!Array.isArray(value)) throw new Error("Invalid data");
  return value as string[];
};
beforeEach(() => {
  vi.resetModules();
  stored.clear();
  vi.stubGlobal("caches", { open: async () => ({
    match: async (url: string) => stored.get(url)?.clone(),
    put: async (url: string, response: Response) => { stored.set(url, response); },
  }) });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("shares simultaneous requests and reuses successful data across page navigation", async () => {
  vi.mocked(fetch).mockResolvedValue(Response.json(["one"]));
  const { loadPublicJson } = await import("./public-data-cache");
  expect(await Promise.all([loadPublicJson("/api/items", parse), loadPublicJson("/api/items", parse)])).toEqual([["one"], ["one"]]);
  expect(await loadPublicJson("/api/items", parse)).toEqual(["one"]);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("restores stored data after a fresh page load and keeps it available during an outage", async () => {
  stored.set("/api/items", Response.json({ value: ["saved"], savedAt: Date.now() - 600_000 }));
  vi.mocked(fetch).mockRejectedValue(new Error("Offline"));
  const { loadPublicJson } = await import("./public-data-cache");
  expect(await loadPublicJson("/api/items", parse)).toEqual(["saved"]);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(await loadPublicJson("/api/items", parse)).toEqual(["saved"]);
});

it("refreshes stale data in the background and notifies the mounted page", async () => {
  stored.set("/api/items", Response.json({ value: ["old"], savedAt: Date.now() - 600_000 }));
  vi.mocked(fetch).mockResolvedValue(Response.json(["new"]));
  const { loadPublicJson, subscribePublicData } = await import("./public-data-cache");
  const changed = vi.fn();
  const stop = subscribePublicData("/api/items", changed);
  expect(await loadPublicJson("/api/items", parse)).toEqual(["old"]);
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
  expect(await loadPublicJson("/api/items", parse)).toEqual(["new"]);
  stop();
});

it("retries a failed cold load and never stores an error response", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response("Unavailable", { status: 503 })).mockResolvedValueOnce(Response.json(["recovered"]));
  const { loadPublicJson } = await import("./public-data-cache");
  await expect(loadPublicJson("/api/items", parse)).rejects.toThrow("503");
  expect(stored.size).toBe(0);
  expect(await loadPublicJson("/api/items", parse)).toEqual(["recovered"]);
});

it("works when browser storage is blocked and rejects invalid responses", async () => {
  vi.stubGlobal("caches", { open: () => Promise.reject(new Error("Blocked")) });
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ error: "bad shape" })).mockResolvedValueOnce(Response.json(["valid"]));
  const { loadPublicJson } = await import("./public-data-cache");
  await expect(loadPublicJson("/api/items", parse)).rejects.toThrow("Invalid data");
  expect(await loadPublicJson("/api/items", parse)).toEqual(["valid"]);
});
