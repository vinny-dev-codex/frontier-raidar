"use client";

import { useEffect, useState } from "react";
import { LibrarySearch } from "./library-search";
import { loadLiveItems } from "@/lib/live-data";
import { SOURCES } from "@/lib/sources";
import { LONGFORM_SOURCES } from "@/lib/longform";
import { loadLongformCount } from "@/lib/longform-feed";
import type { KnowledgeItemSummary } from "@/lib/types";
import { subscribePublicData } from "@/lib/public-data-cache";
import { useReadingLanguage } from "./reading-language";
import { HomeViewCount } from "./home-view-count";

export function LiveToday() {
  const [items, setItems] = useState<KnowledgeItemSummary[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [articleCount, setArticleCount] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const locale = useReadingLanguage();
  const english = locale === "en";

  useEffect(() => {
    let active = true;
    const articles = () => loadLongformCount().then((count) => {
      if (!active) return;
      setArticleCount(count);
    }).catch(() => { if (active) setArticleCount(null); });
    const podcasts = () => loadLiveItems().then((loaded) => {
      if (!active) return;
      setItems(loaded);
      setState("ready");
    }).catch(() => { if (active) setState("error"); });
    void articles();
    void podcasts();
    const stopArticles = subscribePublicData("/api/longform/count", articles);
    const stopPodcasts = subscribePublicData("/api/items", podcasts);
    return () => { active = false; stopArticles(); stopPodcasts(); };
  }, [attempt]);

  const readyItems = items.filter((item) => item.status === "ready");
  const totalsReady = state === "ready" && articleCount !== null;
  return <div lang={english ? "en" : "zh-CN"}>
    <section className="stats-grid today-stats" aria-label={english ? "Today’s stats" : "今日状态"}>
      <div><strong>{totalsReady ? items.length + articleCount : "—"}</strong><span>{english ? "Discovered and processed" : "已发现与处理"}</span></div>
      <div><strong>{totalsReady ? readyItems.length + articleCount : "—"}</strong><span>{english ? "Ready to read" : "可阅读"}</span></div>
      <div><strong>{SOURCES.length + LONGFORM_SOURCES.length}</strong><span>{english ? "Sources" : "来源"}</span></div>
      <HomeViewCount locale={locale} />
    </section>
    {state === "loading" ? <p className="muted">{english ? "Loading the library…" : "正在读取知识库…"}</p> : null}
    {state === "error" ? <aside className="setup-message error"><p>{english ? "The library could not load." : "暂时无法读取知识库。"}</p><button type="button" className="text-button" onClick={() => { setState("loading"); setAttempt(value => value + 1); }}>{english ? "Try again" : "重试"}</button></aside> : null}
    {state === "ready" ? <LibrarySearch items={readyItems} /> : null}
  </div>;
}
