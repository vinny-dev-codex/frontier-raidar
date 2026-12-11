import { expect, it, vi } from "vitest";
import { GET } from "./route";
import { GET as readFeed } from "../route";
import { LONGFORM_CARDS } from "@/lib/longform";

vi.mock("../route", () => ({ GET: vi.fn() }));

it("counts generated and launch articles once without sending article bodies to the homepage", async () => {
  vi.mocked(readFeed).mockResolvedValue(Response.json({ cards: [LONGFORM_CARDS[0], { ...LONGFORM_CARDS[0], id: "new", url: "https://example.com/new" }] }));
  const response = await GET();
  expect(await response.json()).toEqual({ count: LONGFORM_CARDS.length + 1 });
  expect(response.headers.get("Cache-Control")).toContain("s-maxage=300");
});
