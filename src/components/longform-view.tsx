"use client";

import { useEffect, useState } from "react";
import { ReadingActions } from "./reading-actions";
import { ComparisonTable, KnowledgeTree } from "./visuals";
import { useReadingLanguage } from "./reading-language";
import { LONGFORM_CARDS, LONGFORM_CATEGORIES, LONGFORM_REVIEWED_AT, LONGFORM_RULES, LONGFORM_SOURCES, type LongformCard, type LongformCategory } from "@/lib/longform";
import styles from "./longform-view.module.css";
import { LongformPrimer } from "./longform-primer";
import { loadGeneratedLongformFeed, mergeLongformCards } from "@/lib/longform-feed";

export function LongformView() {
  const locale = useReadingLanguage();
  const english = locale === "en";
  const [category, setCategory] = useState<LongformCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [generated, setGenerated] = useState<LongformCard[]>([]);
  const [feedStatus, setFeedStatus] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  useEffect(() => {
    let active = true;
    loadGeneratedLongformFeed().then((feed) => {
      if (!active) return;
      setGenerated(feed.cards);
      setFeedStatus(feed.available ? "ready" : "unavailable");
    }).catch(() => { if (active) setFeedStatus("error"); });
    return () => { active = false; };
  }, []);
  const collection = mergeLongformCards(generated, LONGFORM_CARDS);
  const needle = query.trim().toLocaleLowerCase();
  const sources = LONGFORM_SOURCES.filter((source) =>
    (category === "all" || source.category === category)
    && (!needle || [source.name, source.author, source.focus.zh, source.focus.en].some((text) => text.toLocaleLowerCase().includes(needle))));
  const cards = collection.filter((card) => {
    const source = LONGFORM_SOURCES.find((entry) => entry.id === card.sourceId)!;
    return (category === "all" || source.category === category)
      && (!needle || [source.name, source.author, card.originalTitle, card.title.zh, card.title.en, card.summary.zh, card.summary.en,
        ...card.reading.sections.flatMap((section) => [section.title.zh, section.title.en, ...section.paragraphs.flatMap((paragraph) => [paragraph.zh, paragraph.en])]),
        ...card.reading.sections.flatMap((section) => (section.explanation ?? []).flatMap((paragraph) => [paragraph.zh, paragraph.en])),
        ...(card.reading.primer?.concepts.flatMap((concept) => [concept.term.zh, concept.term.en, concept.professional.zh, concept.professional.en, concept.plain.zh, concept.plain.en]) ?? []),
      ].some((text) => text.toLocaleLowerCase().includes(needle)));
  });

  return (
    <div className={styles.page} lang={english ? "en" : "zh-CN"}>
      <section className="page-heading">
        <p className="eyebrow">LONG READS</p>
        <h1>{english ? "Read deeper." : "深读"}</h1>
        <p>{english ? "Essays worth your attention. Understand the argument, examine its limits, and take something useful away." : "读懂一个机制，审视一种判断，带走一个值得尝试的想法。"}</p>
        <div className={styles.jumpLinks}>
          <a href="#longform-cards">{english ? `Selected reads · ${collection.length}` : `精选长文 · ${collection.length}`}</a>
          <a href="#longform-sources">{english ? "Source collection · 24" : "来源清单 · 24"}</a>
          <a href="#longform-rules">{english ? "Selection principles" : "筛选规则"}</a>
        </div>
      </section>

      <div className={styles.controls}>
        <div className={styles.filters} role="group" aria-label={english ? "Filter by field" : "按领域筛选"}>
          <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>{english ? "All" : "全部"}</button>
          {LONGFORM_CATEGORIES.map((entry) => <button key={entry.id} type="button" aria-pressed={category === entry.id} onClick={() => setCategory(entry.id)}>{entry.label[locale]}</button>)}
        </div>
        <label className={styles.search}>
          {english ? "Find an article or author" : "查找文章或作者"}
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={english ? "Title, author, publication or keyword" : "标题、作者、刊物或关键词"} />
        </label>
      </div>

      <section id="longform-cards" className={styles.section} aria-labelledby="longform-cards-heading">
        <div className={styles.sectionHeading}>
          <h2 id="longform-cards-heading">{english ? "Selected reads" : "精选长文"}</h2>
          <span aria-live="polite">{english ? `${cards.length} of ${collection.length} cards` : `${cards.length} / ${collection.length} 张卡片`}</span>
        </div>
        <p className={styles.note}>{english ? "AI paraphrases selected ideas in its own words and organizes them by topic and reasoning. Extended analysis, knowledge trees and comparisons follow." : "AI 用自己的话整理主要意思，按主题和推理关系编排；末尾保留横纵分析、知识树与对比表。"}</p>
        {feedStatus === "error" ? <p className={styles.note} role="status">{english ? "New cards could not be loaded. Showing the saved launch collection." : "暂时无法读取最新卡片，当前显示初始收藏。"}</p> : null}
        <div className={styles.cards}>
          {cards.map((card) => <ArticleCard card={card} key={card.id} locale={locale} />)}
        </div>
        {cards.length === 0 ? <div className={styles.empty}><p>{english ? "No selected articles match this filter. You can still explore the sources below." : "当前筛选下还没有精选卡片，可以继续浏览下方来源。"}</p><button type="button" className="text-button" onClick={() => { setCategory("all"); setQuery(""); }}>{english ? "Clear filters" : "清除筛选"}</button></div> : null}
      </section>

      <section id="longform-sources" className={styles.section} aria-labelledby="longform-sources-heading">
        <div className={styles.sectionHeading}>
          <h2 id="longform-sources-heading">{english ? "Source collection" : "来源清单"}</h2>
          <span aria-live="polite">{english ? `${sources.length} of ${LONGFORM_SOURCES.length} sources` : `${sources.length} / ${LONGFORM_SOURCES.length} 个来源`}</span>
        </div>
        <p className={styles.note}>{english ? "Technology 5, business 5, literature 4, health 5, philosophy 5. Only complete free articles qualify. DeepSeek prepares eligible notes in the daily 14:00 Singapore-time workflow, with up to two cards across both workflows." : "科技 5、商业 5、文学 4、健康 5、哲学 5。只处理免费完整文章。每日新加坡时间 14:00 由 DeepSeek 制作合格学习笔记，与原流程共享每天最多 2 张的额度。"}</p>
        {LONGFORM_CATEGORIES.map((entry) => {
          const group = sources.filter((source) => source.category === entry.id);
          if (!group.length) return null;
          return <section className={styles.sourceGroup} key={entry.id} aria-labelledby={`field-${entry.id}`}>
            <h3 id={`field-${entry.id}`}>{entry.label[locale]} <span>{group.length}</span></h3>
            <div className={styles.sourceGrid}>
              {group.map((source) => <article className={styles.source} key={source.id}>
                <h4><a href={source.homepage} target="_blank" rel="noreferrer">{source.name}</a></h4>
                <p className={styles.author}>{source.author}</p>
                <p>{source.focus[locale]}</p>
                <a className={styles.feed} href={`${source.homepage}/feed`} target="_blank" rel="noreferrer">{english ? "RSS feed" : "RSS 订阅入口"}</a>
              </article>)}
            </div>
          </section>;
        })}
        {sources.length === 0 ? <p className={styles.empty}>{english ? "No sources match this search." : "没有匹配的来源。"}</p> : null}
      </section>

      <section id="longform-rules" className={styles.section} aria-labelledby="longform-rules-heading">
        <h2 id="longform-rules-heading">{english ? "Selection principles" : "固定筛选规则"}</h2>
        <ol className={styles.rules}>{LONGFORM_RULES.map((rule) => <li key={rule.en}>{rule[locale]}</li>)}</ol>
      </section>
    </div>
  );
}

function ArticleCard({ card, locale }: { card: LongformCard; locale: "zh" | "en" }) {
  const english = locale === "en";
  const source = LONGFORM_SOURCES.find((entry) => entry.id === card.sourceId)!;
  const category = LONGFORM_CATEGORIES.find((entry) => entry.id === source.category)!;
  const analysis = card.reading.analysis[locale];
  const visuals = card.reading.visuals[locale];
  const groups = [
    { title: english ? "Why · Deeper analysis" : "为什么 · 纵向分析", rows: analysis.why },
    { title: english ? "Related Perspectives" : "横向观点", rows: analysis.horizontal },
    { title: english ? "Cross-disciplinary Patterns" : "跨学科模式", rows: analysis.crossDisciplinary },
    { title: english ? "Practical Applications" : "现实应用", rows: analysis.application },
    { title: english ? "What It Means for Me" : "对我的意义", rows: analysis.personal },
  ];
  return (
    <article className={styles.card} id={`read-${card.id}`}>
      <div className={styles.cardMeta}><span>{source.name} · {card.author ?? source.author}</span><span>{category.label[locale]} / {card.kind[locale]}</span></div>
      <div className="item-card-title-row">
        <h3 className={styles.cardTitle}>{card.title[locale]}</h3>
        <ReadingActions itemId={`longform-${card.id}`} locale={locale} compact />
      </div>
      <p className={styles.originalTitle} lang="en">{card.originalTitle}</p>
      <p className={styles.reason}><strong>{english ? "Why read it · " : "为什么值得读 · "}</strong>{card.reason[locale]}</p>
      <p>{card.summary[locale]}</p>
      <div className={styles.cardLinks}>
        <a href={card.url} target="_blank" rel="noreferrer">{english ? "Read the original" : "阅读原文"}</a>
        <span>{card.generatedBy ? `${english ? "Generated by " : "生成模型："}${card.generatedBy} · ` : ""}{english ? "Text checked " : "正文核对于 "}<time dateTime={card.reviewedAt ?? LONGFORM_REVIEWED_AT}>{card.reviewedAt ?? LONGFORM_REVIEWED_AT}</time></span>
      </div>
      <details className={styles.analysis}>
        <summary>{english ? "Open thematic reading and extended analysis" : "展开主题阅读与拓展分析"}</summary>
        <div className={styles.analysisBody}>
          {card.reading.primer ? <LongformPrimer primer={card.reading.primer} cardId={card.id} locale={locale} /> : null}
          <nav className={styles.readingContents} aria-label={english ? `${card.originalTitle} reading contents` : `${card.title.zh}阅读目录`}>
            {card.reading.primer ? <a href={`#${card.id}-background`}>{english ? "Background" : "先了解背景"}</a> : null}
            {card.reading.sections.map((section) => <a key={section.id} href={`#${card.id}-${section.id}`}>{section.title[locale]}</a>)}
            <a href={`#${card.id}-extension`}>{english ? "Extended analysis & visuals" : "拓展分析与图表"}</a>
          </nav>
          <div className={styles.readingBody}>
            {card.reading.sections.map((section) => <section key={section.id} id={`${card.id}-${section.id}`}>
              <h4>{section.title[locale]}</h4>
              {section.paragraphs.map((paragraph) => <p key={paragraph.en}>{paragraph[locale]}</p>)}
              {section.explanation?.length ? <div className={styles.teaching}>
                <h4>{english ? "Understanding the reasoning" : "读懂这一层逻辑"}</h4>
                {section.explanation.map((paragraph) => <p key={paragraph.en}>{paragraph[locale]}</p>)}
              </div> : null}
              <p className={styles.sectionSources}>{english ? "Source locations: " : "原文定位："}{section.sourceLocators.map((locator, index) => <span key={locator}>{index > 0 ? " · " : ""}{locator.startsWith("§") ? locator : <a href={`${card.url}#:~:text=${encodeURIComponent(locator)}`} target="_blank" rel="noreferrer">{locator}</a>}</span>)}</p>
            </section>)}
          </div>
          <details className={styles.sourceEvidence}>
            <summary>{english ? "Check source excerpts" : "核对原文短引文"}</summary>
            {card.evidence.map((entry) => <figure className={styles.evidence} key={entry.quote}>
            <blockquote lang="en">{entry.quote}</blockquote>
            <figcaption><a href={`${card.url}#:~:text=${encodeURIComponent(entry.quote)}`} target="_blank" rel="noreferrer">{entry.locator}</a></figcaption>
            </figure>)}
          </details>
          <section className={styles.extension} id={`${card.id}-extension`} aria-labelledby={`${card.id}-extension-heading`}>
            <h4 id={`${card.id}-extension-heading`}>{english ? "Extended Analysis" : "拓展分析"}</h4>
            <p className={styles.note}>{english ? "The following are AI interpretations, proposed exercises and qualitative comparisons, rather than findings reported by the author." : "以下为 AI 的独立解读、练习建议和定性比较，与上方原文概述分开；不作为作者报告的研究结果。"}</p>
            {groups.map((group) => <div className={styles.analysisGroup} key={group.title}><h5>{group.title}</h5><ol>{group.rows.map((row) => <li key={row}>{row}</li>)}</ol></div>)}
            <h4>{english ? "Visual Structure" : "可视化结构"}</h4>
            <h5>{english ? "Knowledge Tree" : "知识树"}</h5>
            <KnowledgeTree root={visuals.tree} locale={locale} />
            <h5>{english ? "Comparison" : "对比表"}</h5>
            <ComparisonTable rows={visuals.comparison} locale={locale} />
          </section>
        </div>
      </details>
    </article>
  );
}
