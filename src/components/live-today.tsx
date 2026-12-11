"use client";

import { useEffect, useState } from "react";
import { LibrarySearch } from "./library-search";
import { loadLiveItems } from "@/lib/live-data";
import { SOURCES } from "@/lib/sources";
import { LONGFORM_CARDS, LONGFORM_SOURCES } from "@/lib/longform";
import { loadGeneratedLongformFeed, mergeLongformCards } from "@/lib/longform-feed";
import type { KnowledgeItem } from "@/lib/types";
import { useReadingLanguage } from "./reading-language";
import { HomeViewCount } from "./home-view-count";

export function LiveToday() {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [articleCount, setArticleCount] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const locale = useReadingLanguage();
  const english = locale === "en";

  useEffect(() => {
    loadGeneratedLongformFeed().then((feed) => {
      setArticleCount(mergeLongformCards(feed.cards, LONGFORM_CARDS).length);
    }).catch(() => setArticleCount(null));
    loadLiveItems().then((loaded) => {
      setItems(loaded);
      setState("ready");
    }).catch(() => setState("error"));
  }, []);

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
    {state === "error" ? <aside className="setup-message error">{english ? "The library could not load. Please refresh and try again." : "无法读取 Supabase 数据，请刷新后重试。"}</aside> : null}
    {state === "ready" ? <LibrarySearch items={readyItems} /> : null}
  </div>;
}
