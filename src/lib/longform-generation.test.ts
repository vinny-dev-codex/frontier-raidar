import { afterEach, expect, it, vi } from "vitest";
import { normalizeLongformStructure, parseLongformJson, validateLongformOutput, type LongformOutput } from "./longform-generation";
import { fetchPublisherText, parseFreeLongformArticle } from "./longform-automation";
import { dailyLongformCount } from "./longform-storage";
import { mergeLongformCards } from "./longform-feed";
import { LONGFORM_CARDS, LONGFORM_SOURCES } from "./longform";
import { applyLongformCorrections } from "./longform-audit";

afterEach(() => vi.unstubAllGlobals());
const segments = [{ id: "paragraph-0001", paragraph: 1, text: "A meaningful example supports this specific claim in the source." }];
function draft(): LongformOutput {
  const pair = { zh: "要点", en: "Idea" };
  const analysis = { why: ["Why"], horizontal: ["Compare"], crossDisciplinary: ["Connection"], application: ["Try"], personal: ["Reflect"] };
  const visual = { tree: { label: "Tree", children: [{ label: "Branch" }] }, comparison: [{ question: "Question", viewA: "A", viewB: "B", evidenceIds: ["AI extension"] }] };
  return { selection: "publish", title: pair, kind: pair, reason: pair, summary: pair,
    sections: ["first", "second"].map((id) => ({ id, title: pair, paragraphs: [pair], sourceParagraphs: [1] })),
    evidence: [{ paragraph: 1 }], analysis: { zh: analysis, en: analysis }, visuals: { zh: visual, en: visual } };
}

it("rejects evidence or reading references to nonexistent source paragraphs", () => {
  expect(validateLongformOutput(draft(), segments).evidence[0].paragraph).toBe(1);
  const altered = draft(); altered.evidence[0].paragraph = 99;
  expect(() => validateLongformOutput(altered, segments)).toThrow("missing paragraph");
  const missing = draft(); missing.sections[0].sourceParagraphs = [99];
  expect(() => validateLongformOutput(missing, segments)).toThrow("missing paragraph");
});

it("rejects duplicate anchors without mechanically compressing developed reading notes", () => {
  const duplicate = draft(); duplicate.sections[1].id = duplicate.sections[0].id;
  expect(() => validateLongformOutput(duplicate, segments)).toThrow("Duplicate");
  const developed = draft(); developed.summary = { zh: "字".repeat(801), en: "Idea" };
  expect(validateLongformOutput(developed, segments).summary.zh).toHaveLength(801);
});

it("repairs only final JSON containers and a known visuals nesting mistake without rewriting fields", () => {
  const original = draft();
  const nested = { ...original, visuals: undefined, analysis: { ...original.analysis, visuals: original.visuals } };
  const incomplete = JSON.stringify(nested).slice(0, -1);
  const repaired = normalizeLongformStructure(parseLongformJson(incomplete));
  expect(validateLongformOutput(repaired, segments).visuals).toEqual(original.visuals);
  expect(() => parseLongformJson('{"message":"unfinished')).toThrow();
});

it("keeps at most two developed cross-disciplinary patterns in each language", () => {
  const original = draft();
  original.analysis.zh = { ...original.analysis.zh };
  original.analysis.en = { ...original.analysis.en };
  original.analysis.zh.crossDisciplinary = ["第一种具体机制", "第二种具体机制", "额外模式"];
  original.analysis.en.crossDisciplinary = ["First mechanism", "Second mechanism", "Extra pattern"];
  const output = validateLongformOutput(original, segments);
  expect(output.analysis.zh.crossDisciplinary).toEqual(["第一种具体机制", "第二种具体机制"]);
  expect(output.analysis.en.crossDisciplinary).toEqual(["First mechanism", "Second mechanism"]);
  expect(output.sections).toEqual(original.sections);
});

it("rejects paywalls, structured paid-access metadata and incomplete article bodies", () => {
  const prose = `<article><h1>Title</h1>${Array.from({ length: 6 }, () => `<p>${"Substantive source material. ".repeat(15)}</p>`).join("")}</article>`;
  expect(parseFreeLongformArticle(prose).segments).toHaveLength(6);
  expect(() => parseFreeLongformArticle(`${prose}<div class="paywall"></div>`)).toThrow("paid");
  expect(() => parseFreeLongformArticle(`${prose}<script type="application/ld+json">{"isAccessibleForFree":false}</script>`)).toThrow("paid");
  expect(() => parseFreeLongformArticle("<article><p>A short preview.</p></article>")).toThrow("Complete");
});

it("reads the original publication date without substituting review or modification dates", () => {
  const prose = `<article><h1>Title</h1>${Array.from({ length: 6 }, () => `<p>${"Substantive source material. ".repeat(15)}</p>`).join("")}</article>`;
  expect(parseFreeLongformArticle(`<meta property="article:published_time" content="2026-12-10T18:48:19Z">${prose}`).publishedAt).toBe("2026-12-10T18:48:19.000Z");
  expect(parseFreeLongformArticle(`<meta property="article:modified_time" content="2026-12-11">${prose}`).publishedAt).toBeUndefined();
  expect(parseFreeLongformArticle(`<meta property="article:published_time" content="invalid">${prose}`).publishedAt).toBeUndefined();
});

it("never follows a publisher redirect to another origin", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: "https://other.example/private" } }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(fetchPublisherText(`${LONGFORM_SOURCES[0].homepage}/p/test`, LONGFORM_SOURCES[0])).rejects.toThrow("outside");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("counts daily notes by Singapore date and excludes sample updates", () => {
  const base = LONGFORM_CARDS[0];
  const cards = [
    { ...base, generatedAt: "2026-11-30T15:59:59Z", generationMode: "daily" as const },
    { ...base, generatedAt: "2026-11-30T16:00:00Z", generationMode: "daily" as const },
    { ...base, generatedAt: "2026-11-30T15:59:59Z", generationMode: "sample" as const },
  ];
  expect(dailyLongformCount({ version: 1, cards, updatedAt: "" }, new Date("2026-11-30T15:59:59Z"))).toBe(1);
  expect(dailyLongformCount({ version: 1, cards, updatedAt: "" }, new Date("2026-11-30T16:00:00Z"))).toBe(1);
});

it("replaces launch examples with generated versions while retaining stable card ids", () => {
  const generated = { ...LONGFORM_CARDS[1], generatedBy: "DeepSeek" };
  const cards = mergeLongformCards([generated], LONGFORM_CARDS);
  expect(cards).toHaveLength(3);
  expect(cards[0]).toBe(generated);
  expect(cards.filter((card) => card.id === generated.id)).toHaveLength(1);
});

it("applies targeted audit corrections without changing source anchors or unrelated analysis", () => {
  const original = LONGFORM_CARDS[1];
  const fixed = applyLongformCorrections(original, { corrections: [{
    target: "analysis", locale: "zh", sectionId: null, group: "why", index: 0,
    replacement: "A corrected numerical interpretation.", reason: "Preserve the denominator.",
  }] });
  expect(fixed.reading.analysis.zh.why[0]).toBe("A corrected numerical interpretation.");
  expect(fixed.reading.analysis.zh.horizontal).toEqual(original.reading.analysis.zh.horizontal);
  expect(fixed.reading.sections).toEqual(original.reading.sections);
  expect(fixed.evidence).toEqual(original.evidence);
  expect(original.reading.analysis.zh.why[0]).not.toBe(fixed.reading.analysis.zh.why[0]);
});
