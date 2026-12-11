import { createHash } from "node:crypto";
import * as cheerio from "cheerio";
import Parser from "rss-parser";
import { extractArticleSegments, officialArticleKey } from "./article";
import { resolveOwnerId } from "./automation";
import { generateLongformCard } from "./longform-generation";
import { LONGFORM_CARDS, LONGFORM_SOURCES, type LongformSource } from "./longform";
import { dailyLongformCount, readLongformFeed, writeLongformFeed, type LongformFeed } from "./longform-storage";
export { dailyLongformCount } from "./longform-storage";
import { singaporeDate, startOfSingaporeDay } from "./singapore-time";
import { createServiceSupabaseClient } from "./supabase";
import { dailyCardLimit } from "./workflow-policy";

const parser = new Parser();

export async function fetchPublisherText(url: string, source: LongformSource) {
  let current = new URL(url);
  const origin = new URL(source.homepage).origin;
  for (let redirects = 0; redirects < 4; redirects++) {
    if (current.protocol !== "https:" || current.origin !== origin || current.username || current.password) throw new Error("URL is outside the registered publisher.");
    const response = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "FrontierRadar/0.1 personal knowledge reader" } });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Publisher redirect has no destination.");
      current = new URL(location, current);
      continue;
    }
    if (!response.ok) throw new Error(`Publisher request failed (${response.status}).`);
    if (Number(response.headers.get("content-length")) > 2_000_000) throw new Error("Publisher response is too large.");
    const body = await response.text();
    if (body.length > 2_000_000) throw new Error("Publisher response is too large.");
    return { body, url: current.href };
  }
  throw new Error("Too many publisher redirects.");
}

export function parseFreeLongformArticle(html: string) {
  const $ = cheerio.load(html);
  const locked = $('meta[property="article:content_tier"]').attr("content")?.toLowerCase() === "locked"
    || $(".paywall, .paywall-title, .gh-post-upgrade-cta, [data-component-name='Paywall']").length > 0;
  let accessible = true;
  $('script[type="application/ld+json"]').each((_, element) => {
    const inspect = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      const object = value as Record<string, unknown>;
      if (object.isAccessibleForFree === false || object.isAccessibleForFree === "False" || object.isAccessibleForFree === "false") accessible = false;
      if (object["@graph"]) (Array.isArray(object["@graph"]) ? object["@graph"] : [object["@graph"]]).forEach(inspect);
      if (Array.isArray(value)) value.forEach(inspect);
    };
    try { inspect(JSON.parse($(element).text())); } catch {}
  });
  if (locked || !accessible) throw new Error("Article requires paid access or contains a paywall.");
  const segments = extractArticleSegments(html);
  const characters = segments.reduce((sum, segment) => sum + segment.text.length, 0);
  if (segments.length < 4 || characters < 1_200) throw new Error("Complete substantive article text was not obtained.");
  if (characters > 120_000) throw new Error("Article exceeds the current full-input limit; it was not truncated.");
  const published = $('meta[property="article:published_time"]').attr("content") ?? $("article time[datetime]").first().attr("datetime");
  return {
    title: ($('meta[property="og:title"]').attr("content") ?? $("h1").first().text()).trim(),
    publishedAt: published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : undefined,
    author: $('meta[name="author"]').attr("content"), segments,
  };
}

export async function originalCardsToday(now = new Date()) {
  const db = createServiceSupabaseClient();
  if (!db) throw new Error("Supabase writer is not configured.");
  const owner = await resolveOwnerId(db);
  const { count, error } = await db.from("processing_attempts").select("id", { count: "exact", head: true })
    .eq("user_id", owner).eq("status", "succeeded").not("item_id", "is", null).gte("updated_at", startOfSingaporeDay(now).toISOString());
  if (error) throw error;
  return count ?? 0;
}

async function publish(source: LongformSource, url: string, feed: LongformFeed, sample = false) {
  const key = officialArticleKey(new URL(url));
  const existingSample = LONGFORM_CARDS.find((card) => officialArticleKey(new URL(card.url)) === key && card.sourceId === source.id);
  if (sample && !existingSample) throw new Error("Sample mode only updates an existing launch card.");
  if (!sample && (feed.cards.some((card) => officialArticleKey(new URL(card.url)) === key) || existingSample)) return { status: "already_published" as const };
  const page = await fetchPublisherText(url, source);
  const article = parseFreeLongformArticle(page.body);
  if (!article.title) throw new Error("Article title is missing.");
  const id = existingSample?.id ?? `longform-${createHash("sha256").update(key).digest("hex").slice(0, 20)}`;
  const result = await generateLongformCard({ source, url: page.url, title: article.title, segments: article.segments, id });
  if (result.skipped) return { status: "editorial_skip" as const, reason: result.reason };
  result.card.author = article.author ?? source.author;
  result.card.publishedAt = article.publishedAt;
  result.card.reviewedAt = singaporeDate();
  result.card.generationMode = sample ? "sample" : "daily";
  const updated: LongformFeed = { version: 1, updatedAt: new Date().toISOString(), cards: [result.card, ...feed.cards.filter((card) => card.id !== id)] };
  await writeLongformFeed(updated);
  return { status: "published" as const, cardId: id, model: result.card.generatedBy, sourceParagraphs: article.segments.length, sections: result.card.reading.sections.length, usage: result.usage };
}

export async function runLongformAutomation(input?: { sourceId: string; url: string; sample?: boolean }) {
  const feed = await readLongformFeed();
  if (input?.sample) {
    const source = LONGFORM_SOURCES.find((entry) => entry.id === input.sourceId);
    if (!source) throw new Error("Unknown longform source.");
    return publish(source, input.url, feed, true);
  }
  const remaining = dailyCardLimit(process.env.DAILY_PROCESS_LIMIT) - await originalCardsToday() - dailyLongformCount(feed);
  if (remaining <= 0 || dailyLongformCount(feed) >= 1) return { status: "daily_limit" as const };
  if (input) {
    const source = LONGFORM_SOURCES.find((entry) => entry.id === input.sourceId);
    if (!source) throw new Error("Unknown longform source.");
    return publish(source, input.url, feed);
  }
  const failures: { sourceId: string; reason: string }[] = [];
  const candidates: { source: LongformSource; url: string; date: number }[] = [];
  // Keep all 24 feeds in the polling round, with four concurrent requests.
  for (let offset = 0; offset < LONGFORM_SOURCES.length; offset += 4) {
    await Promise.all(LONGFORM_SOURCES.slice(offset, offset + 4).map(async (source) => {
      try {
        const { body } = await fetchPublisherText(`${source.homepage}/feed`, source);
        const rss = await parser.parseString(body);
        for (const item of rss.items.slice(0, 5)) {
          const url = URL.parse(item.link ?? "");
          if (!url || url.origin !== new URL(source.homepage).origin || !url.pathname.startsWith("/p/")) continue;
          const key = officialArticleKey(url);
          if ([...feed.cards, ...LONGFORM_CARDS].some((card) => officialArticleKey(new URL(card.url)) === key)) continue;
          const date = Date.parse(item.isoDate ?? item.pubDate ?? "");
          if (!Number.isFinite(date) || date > Date.now() || Date.now() - date > 45 * 86_400_000) continue;
          candidates.push({ source, url: url.href, date });
        }
      } catch (error) { failures.push({ sourceId: source.id, reason: error instanceof Error ? error.message : "Feed failed." }); }
    }));
  }
  const sourceUsage = (id: string) => feed.cards.filter((card) => card.sourceId === id && card.generatedAt && Date.now() - Date.parse(card.generatedAt) < 7 * 86_400_000).length;
  candidates.sort((a, b) => sourceUsage(a.source.id) - sourceUsage(b.source.id) || b.date - a.date);
  for (const candidate of candidates.slice(0, 8)) {
    try {
      const result = await publish(candidate.source, candidate.url, feed);
      if (result.status === "published") return { ...result, feedsChecked: LONGFORM_SOURCES.length, failures };
    } catch (error) { failures.push({ sourceId: candidate.source.id, reason: error instanceof Error ? error.message : "Article failed." }); }
  }
  // A complete discovery outage is a failure, rather than a healthy empty run.
  if (failures.length >= LONGFORM_SOURCES.length && !candidates.length) throw new Error("All longform feeds failed; no content was generated.");
  return { status: "no_qualified_article" as const, feedsChecked: LONGFORM_SOURCES.length, failures };
}
