"use client";

import type { ReactNode } from "react";
import { LONGFORM_CATEGORIES, LONGFORM_SOURCES } from "@/lib/longform";
import { useReadingLanguage } from "./reading-language";
import styles from "./source-collections.module.css";
import { EDITORIAL_TOPICS } from "@/lib/workflow-policy";

const topicDescriptions = [
  "学习、注意力与自我理解：记忆、拖延、情绪、睡眠与习惯如何影响日常生活。",
  "思考、证据判断与表达：比较不同解释、理解证据、改善判断，以及把复杂想法讲清楚。",
  "产品、品牌与创作实践：真实需求、用户访谈、原型、付费意愿、定位与视觉叙事。",
  "个人与小团队的 AI 应用：研究、学习、创作和产品工作流，以及实际效果、返工与失败案例。",
  "哲学、伦理选择与社会机制：自主性、身份、价值、信任、激励和制度如何影响具体决策。",
];

export function EditorialPreferences() {
  const english = useReadingLanguage() === "en";
  return <section aria-label={english ? "Editorial preferences" : "制作偏好"}>
    <h2 className={styles.preferencesHeading}>{english ? "Selection preferences" : "筛选偏好"}</h2>
    <ul className={styles.preferences}>{(english ? EDITORIAL_TOPICS : topicDescriptions).map(topic => <li key={topic}>{topic}</li>)}</ul>
  </section>;
}

export function SourceCollections({ children, videoCount }: { children?: ReactNode; videoCount: number }) {
  const locale = useReadingLanguage();
  const english = locale === "en";
  return <>
    <section aria-labelledby="video-sources-heading">
      <div className={styles.heading}>
        <h2 id="video-sources-heading">{english ? "Video knowledge card sources" : "视频知识卡片来源"}</h2>
        <span>{english ? `${videoCount} sources` : `${videoCount} 个来源`}</span>
      </div>
      {children}
    </section>
      <section className={styles.longform} id="longform-sources" aria-labelledby="longform-sources-heading">
        <div className={styles.heading}>
          <h2 id="longform-sources-heading">{english ? "Longform sources" : "长文深读来源"}</h2>
          <span>{english ? `${LONGFORM_SOURCES.length} sources` : `${LONGFORM_SOURCES.length} 个来源`}</span>
        </div>
        {LONGFORM_CATEGORIES.map((category) => <section className={styles.group} key={category.id} aria-labelledby={`source-field-${category.id}`}>
          <h3 id={`source-field-${category.id}`}>{category.label[locale]}</h3>
          <div className="source-list">
            {LONGFORM_SOURCES.filter((source) => source.category === category.id).map((source) => <article className="source-card" key={source.id}>
              <h4><a href={source.homepage} target="_blank" rel="noreferrer">{source.name}</a></h4>
              <p className={styles.author}>{source.author}</p>
              <p>{source.focus[locale]}</p>
            </article>)}
          </div>
        </section>)}
      </section>
  </>;
}
