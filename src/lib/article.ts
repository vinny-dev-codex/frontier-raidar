import * as cheerio from "cheerio";
import type { TranscriptSegment } from "./types";

export function extractArticleSegments(html: string): TranscriptSegment[] {
  const $ = cheerio.load(html);
  $("script,style,noscript,nav,footer,aside,form").remove();
  const root = $("article").first().length ? $("article").first() : $("main").first();
  if (!root.length) return [];

  return root
    .find("p")
    .toArray()
    .map((element) => $(element).text().replace(/\s+/g, " ").trim())
    .filter((text) => text.length >= 30)
    .map((text, index) => ({
      id: `paragraph-${String(index + 1).padStart(4, "0")}`,
      paragraph: index + 1,
      text,
    }));
}

export function officialArticleKey(url: URL) {
  return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
}

export async function loadOfficialArticle(url: string, officialHomepage: string, options?: { signal?: AbortSignal; redirect?: RequestRedirect }) {
  const articleUrl = new URL(url);
  const officialUrl = new URL(officialHomepage);
  if (articleUrl.origin !== officialUrl.origin || articleUrl.username || articleUrl.password) {
    throw new Error("Article URL is not on the configured official publisher domain.");
  }
  const response = await fetch(articleUrl, {
    headers: { "User-Agent": "FrontierRadar/0.1 (+personal knowledge reader)" },
    signal: options?.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    redirect: options?.redirect,
  });
  if (!response.ok) throw new Error(`Official article fetch failed with ${response.status}.`);
  const finalUrl = new URL(response.url);
  if (finalUrl.origin !== officialUrl.origin) {
    throw new Error("Official article fetch failed: publisher redirected outside the configured domain.");
  }
  const html = await response.text();
  const $ = cheerio.load(html);
  if ($('meta[property="article:content_tier"]').attr("content")?.toLowerCase() === "locked"
    || $("article .gh-post-upgrade-cta").length > 0) {
    return { segments: [] };
  }
  const declaredCanonical = URL.parse($('link[rel="canonical"]').attr("href") ?? "", finalUrl);
  const canonicalUrl = declaredCanonical?.origin === officialUrl.origin ? declaredCanonical : finalUrl;
  const published = $('meta[property="article:published_time"]').attr("content") ?? $("article time[datetime]").first().attr("datetime");
  return {
    title: ($('meta[property="og:title"]').attr("content") ?? $("h1").first().text()).trim(),
    canonicalUrl: canonicalUrl.href,
    publishedAt: published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : undefined,
    segments: extractArticleSegments(html),
  };
}
