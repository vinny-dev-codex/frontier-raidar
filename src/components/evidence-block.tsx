import type { Evidence, KnowledgeItem } from "@/lib/types";

function InlineTerms({ quote, terms }: { quote: string; terms: KnowledgeItem["terms"] }) {
  const usableTerms = terms.filter((term) => term.en.trim().length > 2 && term.zh.trim());
  if (!usableTerms.length) return quote;
  const alternatives = usableTerms
    .map((term) => term.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((left, right) => right.length - left.length);
  const matcher = new RegExp(`(${alternatives.join("|")})`, "gi");
  const parts = quote.split(matcher);
  return parts.map((part, index) => {
    const term = usableTerms.find((candidate) => candidate.en.toLocaleLowerCase() === part.toLocaleLowerCase());
    return term ? <span key={`${part}-${index}`}>{part}<span className="term-translation" lang="zh-CN">（{term.zh}）</span></span> : part;
  });
}

export function EvidenceBlock({ evidence, showTranslation, terms = [], showInlineTermTranslations = true, sourceLanguage = "en" }: { evidence: Evidence; showTranslation: boolean; terms?: KnowledgeItem["terms"]; showInlineTermTranslations?: boolean; sourceLanguage?: "en" | "zh" }) {
  const chineseSource = sourceLanguage === "zh";
  return (
    <blockquote className="evidence-block" id={evidence.anchorId ?? evidence.id}>
      {evidence.anchorId && <span id={evidence.id} />}
      <p lang={chineseSource ? "zh-CN" : "en"}><span className="evidence-quote">“{showInlineTermTranslations && !chineseSource ? <InlineTerms quote={evidence.quote} terms={terms} /> : evidence.quote}”</span></p>
      {showTranslation && !chineseSource ? <p className="evidence-translation" lang="zh-CN">{evidence.translationZh ?? "这段译文正在生成，请稍后刷新页面。"}</p> : null}
    </blockquote>
  );
}
