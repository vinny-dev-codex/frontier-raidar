import { expect, it } from "vitest";
import { makePreviewBookDiagram } from "./preview-books";

it("creates valid preview labels for supplementary Unicode characters", () => {
  const diagram = makePreviewBookDiagram("𠀀".repeat(150));
  expect(diagram.topics).toHaveLength(3);
  for (const topic of diagram.topics) {
    expect(topic.details[0].zh.length).toBeLessThanOrEqual(18);
    expect(topic.details[0].en.length).toBeLessThanOrEqual(90);
  }
});
