import { expect, it } from "vitest";
import { applyLongformExplanation } from "./longform-explainer";
import { applyLongformCorrections } from "./longform-audit";
import { LONGFORM_CARDS } from "./longform";

const pair = { zh: "说明", en: "Explanation" };
const concept = { term: pair, professional: pair, plain: pair, example: pair, relevance: pair };
const guide = {
  primer: { subject: pair, scopeNote: pair, concepts: [concept, { ...concept, term: { zh: "另一个概念", en: "Another concept" } }] },
  sections: ["first", "second"].map((id) => ({ id, title: pair, paragraphs: [pair], sourceParagraphs: [1], explanation: [pair, pair] })),
};
const segments = [{ id: "paragraph-0001", paragraph: 1, text: "Verified source paragraph." }];

it("adds a primer and developed explanations while preserving identity, quota metadata and final analysis", () => {
  const original = { ...LONGFORM_CARDS[0], generationMode: "daily" as const, generatedAt: "2026-12-01T00:00:00Z" };
  const expanded = applyLongformExplanation(original, guide, segments);
  expect(expanded.id).toBe(original.id);
  expect(expanded.generatedAt).toBe(original.generatedAt);
  expect(expanded.generationMode).toBe("daily");
  expect(expanded.reading.analysis).toEqual(original.reading.analysis);
  expect(expanded.reading.visuals).toEqual(original.reading.visuals);
  expect(expanded.evidence).toEqual(original.evidence);
  expect(expanded.reading.sections[0].sourceLocators).toEqual(["§1"]);
  expect(expanded.reading.sections[0].explanation).toHaveLength(2);
  expect(original.reading.primer).toBeUndefined();
});

it("rejects invented source references, duplicate section ids and missing background explanations", () => {
  expect(() => applyLongformExplanation(LONGFORM_CARDS[0], { ...guide, sections: guide.sections.map((section) => ({ ...section, sourceParagraphs: [99] })) }, segments)).toThrow("missing source paragraph");
  expect(() => applyLongformExplanation(LONGFORM_CARDS[0], { ...guide, sections: [guide.sections[0], guide.sections[0]] }, segments)).toThrow("Duplicate");
  expect(() => applyLongformExplanation(LONGFORM_CARDS[0], { ...guide, primer: undefined }, segments)).toThrow();
});

it("can audit terminology and explanatory paragraphs without altering source notes or diagrams", () => {
  const original = applyLongformExplanation(LONGFORM_CARDS[0], guide, segments);
  const corrected = applyLongformCorrections(original, { corrections: [
    { target: "concept", locale: "zh", sectionId: null, group: "professional", index: 0, replacement: "经核对的专业解释", reason: "Context" },
    { target: "explanation", locale: "en", sectionId: "first", group: null, index: 1, replacement: "A clearly hypothetical example.", reason: "Attribution" },
  ] });
  expect(corrected.reading.primer!.concepts[0].professional.zh).toBe("经核对的专业解释");
  expect(corrected.reading.sections[0].explanation![1].en).toBe("A clearly hypothetical example.");
  expect(corrected.reading.sections[0].paragraphs).toEqual(original.reading.sections[0].paragraphs);
  expect(corrected.reading.visuals).toEqual(original.reading.visuals);
});
