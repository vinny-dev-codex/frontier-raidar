import type { LongformPrimer as Primer } from "@/lib/longform-readings";
import styles from "./longform-view.module.css";

export function LongformPrimer({ primer, cardId, locale }: { primer: Primer; cardId: string; locale: "zh" | "en" }) {
  const english = locale === "en";
  return <section className={styles.primer} id={`${cardId}-background`} aria-labelledby={`${cardId}-background-heading`}>
    <h3 id={`${cardId}-background-heading`}>{english ? "Start with the background" : "先了解背景"}</h3>
    <p className={styles.subject}>{primer.subject[locale]}</p>
    {primer.scopeNote ? <p className={styles.scopeNote}>{primer.scopeNote[locale]}</p> : null}
    {primer.concepts.map((concept) => <div className={styles.concept} key={concept.term.en}>
      <h4>{concept.term[locale]}</h4>
      <dl>
        <div><dt>{english ? "Technical meaning" : "专业解释"}</dt><dd>{concept.professional[locale]}</dd></div>
        <div><dt>{english ? "In everyday language" : "通俗理解"}</dt><dd>{concept.plain[locale]}</dd></div>
        <div><dt>{english ? "An illustrative example" : "举个例子"}</dt><dd>{concept.example[locale]}</dd></div>
        <div><dt>{english ? "Why it matters here" : "与本文的关系"}</dt><dd>{concept.relevance[locale]}</dd></div>
      </dl>
    </div>)}
  </section>;
}
