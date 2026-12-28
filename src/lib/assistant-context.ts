type WebSource = { title: string; url: string };
export type ContextMessage = { role: "user" | "assistant"; text: string; cardId?: string | null; webCitations?: WebSource[]; providerItems?: unknown[]; citations?: { cardId: string; title?: string; url?: string; evidenceId?: string | null; anchorId?: string; locator?: string | null; verification?: string; occurrences?: { verification?: string }[] }[] };

function terms(text: string): Set<string> {
  const normalized = text.toLowerCase();
  const words = normalized.match(/[a-z0-9]{3,}|[\u3400-\u9fff]+/g) ?? [];
  return new Set(words.flatMap(word => /[\u3400-\u9fff]/.test(word)
    ? Array.from({ length: Math.max(0, word.length - 1) }, (_, index) => word.slice(index, index + 2))
    : [word]));
}

/** Select complete exchanges and cap the context sent to generation. */
export function selectAssistantHistory<T extends { role: string; text: string; sources?: WebSource[] }>(
  history: T[], question: string, followup: boolean,
): T[] {
  const query = terms(question);
  const exchanges: T[][] = [];
  for (const message of history) {
    if (message.role === "user" || !exchanges.length) exchanges.push([]);
    exchanges.at(-1)!.push(message);
  }
  const wantsPage = /网页|链接|网站|来源|\b(?:webpage|website|link|source)\b/i.test(question);
  const lastWeb = exchanges.findLastIndex(turn => turn.some(message => message.sources?.length));
  const ranked = exchanges.map((turn, index) => {
    const words = terms(turn.map(message => message.text).join(" "));
    const overlap = [...query].filter(word => words.has(word)).length;
    const recent = exchanges.length - index;
    const score = overlap + (followup && recent <= 2 ? 100 - recent : 0) + (wantsPage && index === lastWeb ? 50 : 0);
    return { turn, index, score };
  }).filter(item => item.score >= (followup ? 1 : 2)).sort((a, b) => b.score - a.score || b.index - a.index);
  let remaining = 6000;
  return ranked.slice(0, 5).flatMap(({ turn, index }) => {
    if (remaining < 500) return [];
    return turn.slice(-2).map(message => {
      const text = message.text.replace(/\[C\d+\]/g, "").trim().slice(0, Math.min(1800, remaining));
      remaining -= text.length;
      return { message: { ...message, text }, index };
    }).filter(item => item.message.text);
  }).sort((a, b) => a.index - b.index).map(item => item.message);
}

/** Keep the recent conversation and retrieve relevant older turns without inventing a summary. */
export function buildConversationContext(history: ContextMessage[]) {
  const clean = history.filter(message => message.text.trim());
  const recent = clean.slice(-32);
  const older = clean.slice(0, -32);
  const query = terms(recent.slice(-3).filter(message => message.role === "user").map(message => message.text).join(" "));
  const ranked = older.map((message, index) => {
    const words = terms(`${message.text} ${(message.webCitations ?? []).map(source => `${source.title} ${source.url}`).join(" ")}`);
    let score = 0;
    for (const word of query) if (words.has(word)) score++;
    const webFollowup = /网页|链接|网站|文章|来源|web(?:page|site)?|link|source|page/i.test(recent.at(-1)?.text ?? "");
    if (webFollowup && message.role === "assistant" && (message.webCitations?.length || message.providerItems?.length)) score += 1;
    return { index, score };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score || b.index - a.index);
  const selected = new Set<number>();
  for (let index = Math.max(0, older.length - 8); index < older.length; index++) selected.add(index);
  // Keep both sides of an exchange when an older message matches.
  for (const { index } of ranked) {
    if (selected.size >= 24) break;
    selected.add(index);
    const neighbor = older[index].role === "user" ? index + 1 : index - 1;
    if (selected.size < 24 && neighbor >= 0 && neighbor < older.length && older[neighbor].role !== older[index].role) selected.add(neighbor);
  }
  const candidates = [...selected].sort((a, b) => a - b).map(index => older[index]);
  const messages = [...candidates, ...recent].map(({ role, text, cardId, webCitations, citations }) => {
    const verifiedWeb = (citations ?? []).flatMap(c => c.url && c.title && (c.occurrences?.some(o => o.verification === "supported") || c.verification === "supported") ? [{ title: c.title, url: c.url }] : []);
    const sources = [...new Map([...(webCitations ?? []), ...verifiedWeb].map(source => [source.url, source])).values()].slice(0, 20).map(source => ({ title: source.title.slice(0, 300), url: source.url.slice(0, 2000) }));
    const citedCardIds = [...new Set((citations ?? []).filter(c => c.occurrences ? c.occurrences.some(o => o.verification === "supported") : c.verification === "supported").map(c => c.cardId).filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))].slice(0, 4);
    const citedEvidence = (citations ?? []).filter(c => c.evidenceId && citedCardIds.includes(c.cardId) && (c.occurrences ? c.occurrences.some(o => o.verification === "supported") : c.verification === "supported")).slice(0, 8).map(c => ({ cardId: c.cardId, evidenceId: c.evidenceId!, ...(c.anchorId ? { anchorId: c.anchorId } : {}), ...(c.locator ? { locator: c.locator } : {}) }));
    return { role, text: text.slice(0, 6000), ...(cardId ? { cardId } : {}), ...(sources.length ? { sources } : {}), ...(citedCardIds.length ? { citedCardIds } : {}), ...(citedEvidence.length ? { citedEvidence } : {}) };
  });
  return { earlierContext: [], messages };
}
