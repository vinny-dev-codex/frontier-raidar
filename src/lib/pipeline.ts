import { extractKnowledgeFromTranscript, ModelResponseError } from "./deepseek";
import { materializeEvidence } from "./evidence";
import { compactTranscriptSegments } from "./transcript-compaction";
import type { TranscriptKind, TranscriptSegment } from "./types";
import type { EditorialScreening } from "./workflow-policy";

export async function buildKnowledgeDraft(input: {
  title: string;
  sourceName: string;
  sourceKind: TranscriptKind;
  segments: TranscriptSegment[];
  editorialScreening?: EditorialScreening;
}) {
  if (input.segments.length === 0) throw new Error("A verified transcript is required.");
  const evidenceSegments = compactTranscriptSegments(input.segments);
  const result = await extractKnowledgeFromTranscript({ ...input, segments: evidenceSegments });
  const extraction = result.extraction;
  let claims;
  try {
    const extractedClaims = input.sourceKind === "OS" ? extraction.claims.slice(0, 5) : extraction.claims;
    claims = extractedClaims.map((claim) => ({
      id: claim.id,
      titleZh: claim.titleZh,
      informationType: claim.informationType,
      assessmentZh: claim.assessmentZh,
      evidence: materializeEvidence(input.sourceKind === "OS" ? claim.evidence.slice(0, 1) : claim.evidence, evidenceSegments, input.sourceKind, { articleExcerpts: input.sourceKind === "OS" }),
    }));
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown evidence validation error";
    throw new ModelResponseError(`Evidence validation failed after automatic reference repair: ${reason}`, result.usage);
  }
  return { ...extraction, claims, modelUsage: result.usage, model: result.model };
}

export function createSearchDocuments(draft: Awaited<ReturnType<typeof buildKnowledgeDraft>>) {
  return [
    { documentType: "summary", referenceId: "summary", content: draft.summaryZh },
    ...draft.claims.map((claim) => ({
      documentType: "claim",
      referenceId: claim.id,
      content: `${claim.titleZh}\n${claim.assessmentZh}`,
    })),
    ...draft.claims.map((claim) => ({
      documentType: "evidence_group",
      referenceId: claim.id,
      content: claim.evidence.map((evidence) => evidence.quote).join("\n"),
    })),
    { documentType: "tags", referenceId: "tags", content: draft.tags.join(" ") },
  ];
}
