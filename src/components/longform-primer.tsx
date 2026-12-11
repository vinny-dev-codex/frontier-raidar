import type { LongformPrimer as Primer } from "@/lib/longform-readings";
import styles from "./longform-view.module.css";
import { CardText } from "./card-text";

export function LongformPrimer({ primer, cardId, locale }: { primer: Primer; cardId: string; locale: "zh" | "en" }) {
  const english = locale === "en";
  return <section className={styles.primer} id={`${cardId}-background`} aria-labelledby={`${cardId}-background-heading`}>
    <h3 id={`${cardId}-background-heading`}>{english ? "Background" : "背景"}</h3>
    <p className={styles.subject}><CardText>{primer.subject[locale]}</CardText></p>
    {primer.scopeNote ? <p className={styles.scopeNote}>{primer.scopeNote[locale]}</p> : null}
    {primer.concepts.map((concept) => <p className={styles.concept} key={concept.term.en}>
      <strong>{concept.term[locale]}{english ? ": " : "："}</strong>
      <CardText>{[concept.professional, concept.plain, concept.example, concept.relevance].map((part) => part[locale]).join(" ")}</CardText>
    </p>)}
  </section>;
}
