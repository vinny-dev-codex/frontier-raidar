import { beforeEach, expect, it, vi } from "vitest";
import { createPublicSupabaseClient } from "./supabase";
import { loadLiveItem, loadLiveSummaries } from "./knowledge-items";

vi.mock("./supabase", () => ({ createPublicSupabaseClient: vi.fn() }));
const row = {
  id: "12345678-1234-1234-1234-123456789abc", title: "Card", source_id: "test", kind: "podcast", status: "ready",
  sources: { name: "A source" }, knowledge_item_localizations: [{ locale: "en", summary: "English summary", tags: ["Topic"], titles: { zh: "卡片标题", en: "Card" } }],
};
const select = vi.fn(), eq = vi.fn(), signal = vi.fn();
beforeEach(() => { vi.clearAllMocks(); });

it("requests only list fields while preserving searchable metadata and English summaries", async () => {
  vi.mocked(createPublicSupabaseClient).mockReturnValue({ from: () => ({ select: select.mockReturnValue({ order: () => ({ abortSignal: signal.mockResolvedValue({ data: [row], error: null }) }) }) }) } as never);
  const items = await loadLiveSummaries();
  expect(select.mock.calls[0][0]).not.toMatch(/claims\(|evidence\(|analyses\(|visuals\(|locale,content/);
  expect(items[0]).toMatchObject({ id: row.id, sourceName: "A source", english: { summary: "English summary", tags: ["Topic"] } });
  expect(items[0].titleTranslations).toEqual({ zh: "卡片标题", en: "Card" });
  expect(items[0]).not.toHaveProperty("claims", expect.anything());
});

it("retrieves one full card by ID instead of loading the whole collection", async () => {
  vi.mocked(createPublicSupabaseClient).mockReturnValue({ from: () => ({ select: select.mockReturnValue({ eq: eq.mockReturnValue({ abortSignal: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }) }) }) } as never);
  expect((await loadLiveItem(row.id))?.id).toBe(row.id);
  expect(eq).toHaveBeenCalledWith("id", row.id);
  expect(select.mock.calls[0][0]).toContain("evidence(");
});

it("propagates upstream failures so a failed revalidation cannot replace the successful server cache", async () => {
  vi.mocked(createPublicSupabaseClient).mockReturnValue({ from: () => ({ select: () => ({ order: () => ({ abortSignal: async () => ({ data: null, error: new Error("Unavailable") }) }) }) }) } as never);
  await expect(loadLiveSummaries()).rejects.toThrow("Unavailable");
});
