import type { KnowledgeItemSummary } from "./types";

export function knowledgeTitle(item: Pick<KnowledgeItemSummary, "title" | "titleTranslations">, locale: "zh" | "en") {
  return item.titleTranslations?.[locale]?.trim() || item.title;
}
