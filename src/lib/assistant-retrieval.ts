import type { KnowledgeItemSummary } from "./types";

function tokens(text: string): Set<string> {
  const normalized = text.toLowerCase();
  const terms = normalized.match(/[a-z0-9]{3,}|[\u3400-\u9fff]+/g) ?? [];
  const result = new Set<string>();
  for (const term of terms) {
    if (/^[\u3400-\u9fff]+$/.test(term)) {
      for (let i = 0; i < term.length - 1; i++) result.add(term.slice(i, i + 2));
    } else result.add(term);
  }
  return result;
}

export function rankRelatedCards(items: KnowledgeItemSummary[], query: string, current?: KnowledgeItemSummary | null) {
  const queryTokens = tokens(query);
  const contextTokens = current ? tokens([current.title, current.titleTranslations?.zh, current.titleTranslations?.en, current.summaryZh, current.english?.summary, ...current.tags, ...(current.english?.tags ?? []), ...current.terms.flatMap(t => [t.zh, t.en])].join(" ")) : new Set<string>();
  return items.filter(item => item.status === "ready" && item.id !== current?.id).map(item => {
    const candidate = tokens([item.title, item.titleTranslations?.zh, item.titleTranslations?.en, item.summaryZh, item.english?.summary, ...item.tags, ...(item.english?.tags ?? []), ...item.people, ...item.companies, ...item.terms.flatMap(t => [t.zh, t.en])].join(" "));
    let score = 0;
    for (const token of queryTokens) if (candidate.has(token)) score += 2;
    for (const token of contextTokens) if (candidate.has(token)) score += 1;
    return { item, score };
  }).filter(result => result.score >= 2).sort((a, b) => b.score - a.score).slice(0, 3).map(result => result.item);
}
