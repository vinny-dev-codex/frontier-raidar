import { afterEach, expect, it, vi } from "vitest";
import { translateEvidenceBatchToChinese } from "./translation";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("preserves Chinese source evidence without a translation key or model call", async () => {
  vi.stubEnv("DEEPSEEK_API_KEY", "");
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const quote = "连接GPU的网络，正在成为整个AI系统的瓶颈。";
  const result = await translateEvidenceBatchToChinese([{ id: "e1", quote }], "zh");
  expect(result.translations.get("e1")).toBe(quote);
  expect(result.usage.totalTokens).toBe(0);
  expect(result.model).toBe("original-zh");
  expect(fetchMock).not.toHaveBeenCalled();
});
