"use client";

import { useEffect, useState } from "react";
import { LocalLongformSave } from "./local-longform-save";
import { ComparisonTable, KnowledgeTree } from "./visuals";
import { useReadingLanguage } from "./reading-language";
import { LONGFORM_CARDS, LONGFORM_CATEGORIES, LONGFORM_PUBLICATION_DATES, LONGFORM_SOURCES, type LongformCard, type LongformCategory } from "@/lib/longform";
import styles from "./longform-view.module.css";
import { loadGeneratedLongformFeed, mergeLongformCards } from "@/lib/longform-feed";
import { longformInsight } from "@/lib/longform-insights";
import { LongformPrimer } from "./longform-primer";
import { CardText } from "./card-text";
import { CollapseCard } from "./collapse-card";
import { subscribePublicData } from "@/lib/public-data-cache";

export function LongformView() {
  const locale = useReadingLanguage();
  const english = locale === "en";
  const [category, setCategory] = useState<LongformCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [generated, setGenerated] = useState<LongformCard[]>([]);
  const [feedStatus, setFeedStatus] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  useEffect(() => {
    const refresh = () => {
      try {
        const stored = JSON.parse(localStorage.getItem("frontier-radar-reading-state-v1") ?? "{}") as Record<string, { saved?: boolean }>;
        setFavorites(new Set(Object.entries(stored).filter(([, value]) => value.saved).map(([id]) => id)));
      } catch {
        setFavorites(new Set());
      }
    };
    refresh();
    window.addEventListener("frontier-reading-state", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("frontier-reading-state", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  useEffect(() => {
    let active = true;
    const refresh = () => loadGeneratedLongformFeed().then((feed) => {
      if (!active) return;
      setGenerated(feed.cards);
      setFeedStatus(feed.available ? "ready" : "unavailable");
    }).catch(() => { if (active) setFeedStatus("error"); });
    void refresh();
    const stop = subscribePublicData("/api/longform", refresh);
    return () => { active = false; stop(); };
  }, []);
  const collection = mergeLongformCards(generated, LONGFORM_CARDS);
  const needle = query.trim().toLocaleLowerCase();
  const cards = collection.filter((card) => {
    const source = LONGFORM_SOURCES.find((entry) => entry.id === card.sourceId)!;
    return (category === "all" || source.category === category)
      && (!favoritesOnly || favorites.has(`longform-${card.id}`))
      && (!needle || [source.name, source.author, card.originalTitle, card.title.zh, card.title.en, card.summary.zh, card.summary.en,
        ...card.reading.sections.flatMap((section) => [section.title.zh, section.title.en, ...section.paragraphs.flatMap((paragraph) => [paragraph.zh, paragraph.en])]),
        ...card.reading.sections.flatMap((section) => (section.explanation ?? []).flatMap((paragraph) => [paragraph.zh, paragraph.en])),
        ...(card.reading.primer?.concepts.flatMap((concept) => [concept.term.zh, concept.term.en, concept.professional.zh, concept.professional.en, concept.plain.zh, concept.plain.en]) ?? []),
      ].some((text) => text.replace(/\*\*/g, "").toLocaleLowerCase().includes(needle)));
  });

  return (
    <div className={styles.page} lang={english ? "en" : "zh-CN"}>
      <div className={`search-panel home-controls ${styles.controls}`}>
        <div className={styles.filters} role="group" aria-label={english ? "Filter by field" : "按领域筛选"}>
          <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>{english ? "All" : "全部"}</button>
          {LONGFORM_CATEGORIES.map((entry) => <button key={entry.id} type="button" aria-pressed={category === entry.id} onClick={() => setCategory(entry.id)}>{entry.label[locale]}</button>)}
        </div>
        <label>
          {english ? "Find an article or author" : "查找文章或作者"}
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={english ? "Title, author, publication or keyword" : "标题、作者、刊物或关键词"} />
        </label>
        <label className="checkbox-label">
          <input type="checkbox" checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.target.checked)} />
          {english ? "Saved only" : "只看收藏"}
        </label>
      </div>

      <section id="longform-cards" className={styles.cardSection} aria-label={english ? "Selected reads" : "精选长文"}>
        {feedStatus === "error" ? <p className={styles.note} role="status">{english ? "New cards could not be loaded. Showing the saved launch collection." : "暂时无法读取最新卡片，当前显示初始收藏。"}</p> : null}
        <div className="item-list">
          {cards.map((card) => <ArticleCard card={card} key={card.id} locale={locale} />)}
        </div>
        {cards.length === 0 ? <div className={styles.empty}><p>{english ? "No selected articles match this filter." : "当前筛选下还没有精选卡片。"}</p><button type="button" className="text-button" onClick={() => { setCategory("all"); setQuery(""); setFavoritesOnly(false); }}>{english ? "Clear filters" : "清除筛选"}</button></div> : null}
      </section>

    </div>
  );
}

function ArticleCard({ card, locale }: { card: LongformCard; locale: "zh" | "en" }) {
  const english = locale === "en";
  const publishedAt = card.publishedAt ?? LONGFORM_PUBLICATION_DATES[card.url.replace(/\/$/, "")];
  const source = LONGFORM_SOURCES.find((entry) => entry.id === card.sourceId)!;
  const category = LONGFORM_CATEGORIES.find((entry) => entry.id === source.category)!;
  const analysis = card.reading.analysis[locale];
  const visuals = card.reading.visuals[locale];
  const groups = [
    { title: english ? "Why · Deeper analysis" : "为什么 · 纵向分析", rows: analysis.why },
    { title: english ? "Related Perspectives" : "横向观点", rows: analysis.horizontal },
    { title: english ? "Cross-disciplinary Patterns" : "跨学科模式", rows: analysis.crossDisciplinary },
    { title: english ? "Practical Applications" : "现实应用", rows: analysis.application },
    { title: english ? "Insights" : "启发", rows: analysis.personal.map(longformInsight) },
  ];
  return (
    <article className="item-card" id={`read-${card.id}`}>
      <div className="item-card-topline">
        <span>{source.name} · {card.author ?? source.author}</span>
        {publishedAt ? <time dateTime={publishedAt}>{publishedAt.slice(0, 10)}</time> : null}
      </div>
      <div className="item-card-title-row">
        <h2 lang={english ? "en" : "zh-CN"}>{english ? card.originalTitle : card.title.zh}</h2>
        <LocalLongformSave itemId={`longform-${card.id}`} locale={locale} compact />
      </div>
      <p><CardText>{card.summary[locale]}</CardText></p>
      <div className="tag-list" aria-label={english ? "Topics" : "主题标签"}><span>{category.label[locale]}</span><span>{card.kind[locale]}</span></div>
      <details className={styles.analysis}>
        <summary>{english ? "Open thematic reading and extended analysis" : "展开主题阅读与拓展分析"}</summary>
        <div className={`detail-page ${styles.analysisBody}`}>
          {card.reading.primer ? <LongformPrimer primer={card.reading.primer} cardId={card.id} locale={locale} /> : null}
          <nav className={styles.readingContents} aria-label={english ? `${card.originalTitle} reading contents` : `${card.originalTitle}阅读目录`}>
            {card.reading.primer ? <a href={`#${card.id}-background`}>{english ? "Background" : "背景"}</a> : null}
            {card.reading.sections.map((section) => <a key={section.id} href={`#${card.id}-${section.id}`}>{section.title[locale]}</a>)}
            <a href={`#${card.id}-extension`}>{english ? "Extended analysis & visuals" : "拓展分析与图表"}</a>
          </nav>
          <div className={styles.readingBody}>
            {card.reading.sections.map((section) => <section className="reading-section" key={section.id} id={`${card.id}-${section.id}`}>
              <h3 className="detail-section-heading">{section.title[locale]}</h3>
              {section.paragraphs.map((paragraph) => <p key={paragraph.en}><CardText>{paragraph[locale]}</CardText></p>)}
              {section.explanation?.length ? <div className={styles.teaching}>
                {section.explanation.map((paragraph) => <p key={paragraph.en}><CardText>{paragraph[locale]}</CardText></p>)}
              </div> : null}
            </section>)}
          </div>
          <section className={styles.extension} id={`${card.id}-extension`} aria-labelledby={`${card.id}-extension-heading`}>
            <h3 className="detail-section-heading" id={`${card.id}-extension-heading`}>{english ? "Extended Analysis" : "拓展分析"}</h3>
            {groups.map((group) => <div className="analysis-group" key={group.title}><h4>{group.title}</h4><ol>{group.rows.map((row) => <li key={row}><CardText>{row}</CardText></li>)}</ol></div>)}
          </section>
          <section>
            <h3 className="detail-section-heading">{english ? "Visual Structure" : "可视化结构"}</h3>
            <h4 className="detail-subsection-heading">{english ? "Knowledge Tree" : "知识树"}</h4>
            <KnowledgeTree root={visuals.tree} locale={locale} />
            <h4 className="detail-subsection-heading">{english ? "Comparison" : "对比表"}</h4>
            <ComparisonTable rows={visuals.comparison} locale={locale} />
          </section>
          <CollapseCard locale={locale} />
        </div>
      </details>
    </article>
  );
}
