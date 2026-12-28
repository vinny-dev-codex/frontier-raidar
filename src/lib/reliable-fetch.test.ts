import { afterEach, expect, it, vi } from "vitest";
import { reliableFetch } from "./reliable-fetch";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("retries transient read failures and returns the successful response", async () => {
  vi.useFakeTimers();
  const request = vi.fn().mockRejectedValueOnce(new TypeError("fetch failed"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response("ok"));
  vi.stubGlobal("fetch", request);
  const result = reliableFetch("https://example.test");
  await vi.runAllTimersAsync();
  expect(await (await result).text()).toBe("ok");
  expect(request).toHaveBeenCalledTimes(3);
});

it("never replays writes after an ambiguous network failure", async () => {
  const request = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
  vi.stubGlobal("fetch", request);
  await expect(reliableFetch("https://example.test", { method: "POST" })).rejects.toThrow("fetch failed");
  expect(request).toHaveBeenCalledTimes(1);
});

it("does not retry a permanent HTTP error", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", request);
  expect((await reliableFetch("https://example.test")).status).toBe(401);
  expect(request).toHaveBeenCalledTimes(1);
});
