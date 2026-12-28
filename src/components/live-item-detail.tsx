"use client";

import { useEffect, useState } from "react";
import { hasCompleteEnglish, useReadingLanguage, type Locale } from "./reading-language";
import { EvidenceBlock } from "./evidence-block";
import { ReadingActions } from "./reading-actions";
import { StatusBadge } from "./status-badge";
import { ComparisonTable, KnowledgeTree, Timeline } from "./visuals";
import { loadLiveItem } from "@/lib/live-data";
import { subscribePublicData } from "@/lib/public-data-cache";
import { getSource } from "@/lib/sources";
import type { KnowledgeItem } from "@/lib/types";
import { CardText } from "./card-text";
import { CollapseCard } from "./collapse-card";
import { knowledgeTitle } from "@/lib/knowledge-titles";

const copy = {
  zh: {
    loading: "正在读取知识卡片…", missingTitle: "内容不存在", missingBody: "这条内容不存在，或尚未完成处理。",
    source: "打开原始资源", waiting: "等待处理与证据校验", summary: "AI 摘要", claims: "关键论点与原文证据",
    evidenceNote: "引文保留英文原文；可一键显示全部中文翻译。出现已识别的专有名词时，会紧随英文补充中文释义。",
    chineseEvidenceNote: "引文保留中文字幕原文。",
    showTranslations: "显示全部中文翻译", hideTranslations: "收起全部中文翻译", assessment: "判断：", analysis: "拓展分析",
    why: "为什么", horizontal: "横向观点", cross: "跨学科模式", application: "现实应用", personal: "启发",
    visuals: "可视化结构", timeline: "时间线", tree: "知识树", comparison: "对比表",
  },
  en: {
    loading: "Loading knowledge card…", missingTitle: "Content unavailable", missingBody: "This item does not exist or has not finished processing.",
    source: "Open original source", waiting: "Awaiting processing and evidence verification", summary: "AI Summary", claims: "Key Claims and Source Evidence",
    evidenceNote: "Source quotations remain in their exact original English.",
    chineseEvidenceNote: "Source quotations remain in their original Chinese.",
    showTranslations: "", hideTranslations: "", assessment: "Assessment: ", analysis: "Extended Analysis",
    why: "Why It Matters", horizontal: "Related Perspectives", cross: "Cross-disciplinary Patterns", application: "Practical Applications", personal: "Insights",
    visuals: "Visual Structure", timeline: "Timeline", tree: "Knowledge Tree", comparison: "Comparison",
  },
} as const;

export function LiveItemDetail({ id }: { id: string }) {
  const [item, setItem] = useState<KnowledgeItem | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showTranslations, setShowTranslations] = useState(false);
  const preferredLocale = useReadingLanguage();

  useEffect(() => {
    let active = true;
    const refresh = () => loadLiveItem(id).then((loaded) => { if (active) { setItem(loaded); setFailed(false); } }).catch(() => { if (active) setFailed(true); });
    void refresh();
    const stop = subscribePublicData(`/api/items/${encodeURIComponent(id)}`, refresh);
    return () => { active = false; stop(); };
  }, [id, attempt]);

  useEffect(() => {
    if (!item) return;
    let highlighted: HTMLElement | null = null;
    function focusEvidence() {
      highlighted?.removeAttribute("data-evidence-highlight");
      highlighted = null;
      if (!window.location.hash) return;
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); }
      catch { return; }
      const target = document.getElementById(id);
      highlighted = target?.closest<HTMLElement>(".evidence-block") ?? null;
      highlighted?.setAttribute("data-evidence-highlight", "");
      (highlighted ?? target)?.scrollIntoView();
    }
    focusEvidence();
    window.addEventListener("hashchange", focusEvidence);
    return () => {
      window.removeEventListener("hashchange", focusEvidence);
      highlighted?.removeAttribute("data-evidence-highlight");
    };
  }, [item]);

  if (failed && item === undefined) return <section className="empty-state"><p>{preferredLocale === "en" ? "This card could not load." : "暂时无法读取这张卡片。"}</p><button type="button" className="text-button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>{preferredLocale === "en" ? "Try again" : "重试"}</button></section>;
  if (item === undefined) return <p className="muted">{copy[preferredLocale].loading}</p>;
  if (!item) return <section className="empty-state"><h1>{copy[preferredLocale].missingTitle}</h1><p>{copy[preferredLocale].missingBody}</p></section>;

  const englishAvailable = hasCompleteEnglish(item);
  const activeLocale: Locale = preferredLocale === "en" && englishAvailable ? "en" : "zh";
  const text = copy[activeLocale];
  const sourceLanguage = getSource(item.sourceId)?.captionLanguage ?? "en";
  const englishClaims = new Map(item.english?.claims.map((claim) => [claim.id, claim]));
  const analysisRows = activeLocale === "en" ? {
    why: item.english?.analysis.why,
    horizontal: item.english?.analysis.horizontal,
    cross: item.english?.analysis.crossDisciplinary,
    application: item.english?.analysis.application,
    personal: item.english?.analysis.personal,
  } : {
    why: item.analysis?.whyZh,
    horizontal: item.analysis?.horizontalZh,
    cross: item.analysis?.crossDisciplinaryZh,
    application: item.analysis?.applicationZh,
    personal: item.analysis?.personalZh,
  };
  const visuals = activeLocale === "en" ? item.english?.visuals : item.visuals;
  return <article className="detail-page" lang={activeLocale === "en" ? "en" : "zh-CN"}>
    <header className="detail-header">
      <p className="eyebrow">{item.sourceName} · {item.kind.toUpperCase()}</p>
      <h1>{knowledgeTitle(item, preferredLocale)}</h1>
      <div className="detail-meta"><StatusBadge status={item.status} locale={activeLocale} /><time dateTime={item.publishedAt}>{item.publishedAt}</time></div>
      <a className="source-resource-link" href={item.canonicalUrl} target="_blank" rel="noreferrer">↗ {text.source}{activeLocale === "en" ? ` (${item.sourceName})` : `（${item.sourceName}）`}</a>
      {item.status === "ready" && !item.isDemo && <ReadingActions itemId={item.id} locale={activeLocale} />}
    </header>
    {preferredLocale === "en" && !englishAvailable ? <p className="section-note" lang="en">English is not available for this card yet. Showing Chinese.</p> : null}
    {item.status !== "ready" ? <section className="empty-state"><h2>{text.waiting}</h2><p>{item.unavailableReasonZh}</p></section> : <>
      <section><h2>{text.summary}</h2><p><CardText>{activeLocale === "en" ? item.english?.summary : item.summaryZh}</CardText></p></section>
      <section><h2>{text.claims}</h2><p className="section-note">{sourceLanguage === "zh" ? text.chineseEvidenceNote : text.evidenceNote}</p>{activeLocale === "zh" && sourceLanguage !== "zh" ? <button className="translation-button" type="button" onClick={() => setShowTranslations((shown) => !shown)} aria-pressed={showTranslations}>{showTranslations ? text.hideTranslations : text.showTranslations}</button> : null}<div className="claim-list">{item.claims?.map((claim, index) => {
        const englishClaim = englishClaims.get(claim.id);
        return <article className="claim" key={claim.id}><h3>{index + 1}. {activeLocale === "en" ? englishClaim?.title : claim.titleZh}</h3><p className="claim-type">{claim.id} · {claim.informationType}</p>{claim.evidence.map((evidence) => <EvidenceBlock evidence={evidence} sourceLanguage={sourceLanguage} showTranslation={activeLocale === "zh" && showTranslations} showInlineTermTranslations={activeLocale === "zh"} terms={item.terms} key={evidence.id} />)}<p><strong>{text.assessment}</strong><CardText>{activeLocale === "en" ? englishClaim?.assessment : claim.assessmentZh}</CardText></p></article>;
      })}</div></section>
      <section><h2>{text.analysis}</h2><AnalysisGroup title={text.why} rows={analysisRows.why} /><AnalysisGroup title={text.horizontal} rows={analysisRows.horizontal} /><AnalysisGroup title={text.cross} rows={analysisRows.cross} /><AnalysisGroup title={text.application} rows={analysisRows.application} /><AnalysisGroup title={text.personal} rows={analysisRows.personal} /></section>
      <section><h2>{text.visuals}</h2>{visuals?.timeline ? <><h3>{text.timeline}</h3><Timeline events={visuals.timeline} locale={activeLocale} /></> : null}{visuals?.tree ? <><h3>{text.tree}</h3><KnowledgeTree root={visuals.tree} locale={activeLocale} /></> : null}{visuals?.comparison ? <><h3>{text.comparison}</h3><ComparisonTable rows={visuals.comparison} locale={activeLocale} /></> : null}</section>
    </>}
    <CollapseCard locale={activeLocale} href="/" />
  </article>;
}

function AnalysisGroup({ title, rows }: { title: string; rows?: string[] }) {
  if (!rows?.length) return null;
  return <div className="analysis-group"><h3>{title}</h3><ol>{rows.map((row) => <li key={row}><CardText>{row}</CardText></li>)}</ol></div>;
}
