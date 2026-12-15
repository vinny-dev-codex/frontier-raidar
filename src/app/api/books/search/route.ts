import { load } from "cheerio";

type Result = { title: string; author: string; year: string; url: string; cover?: string };
type Subject = { type: string; title: string; author_name: string; year: string; id: string };
type Work = { key: string; title: string; author_name?: string[]; first_publish_year?: number; cover_i?: number };

async function get(url: string) {
  const response = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(url.startsWith("https://openlibrary.org/") ? 6500 : 3000), redirect: "error" });
  if (!response.ok) throw Error("Catalog unavailable");
  return response;
}

function clean(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/\[.*?\]|【.*?】|[《》·\s]/g, "");
}

async function readingCover(query: string, results: Result[]) {
  const [, suggestions] = await (await get("https://read.douban.com/j/opensearch_suggest?q=" + query)).json();
  const entries = suggestions.filter((s: Result) => /^https:\/\/read\.douban\.com\/ebook\/\d+\/$/.test(s.url)
    && results.some(r => !r.cover && clean(r.title) === clean(s.title)));
  await Promise.allSettled(entries.slice(0, 3).map((entry: Result) => matchReadingCover(entry, results)));
}

async function matchReadingCover(entry: Result, results: Result[]) {
  const $ = load(await (await get(entry.url)).text());
  const title = $('meta[property="og:title"]').attr("content") ?? "";
  const author = $("title").text().split(" - ").at(-1)?.split("|")[0] ?? "";
  const cover = $('meta[property="og:image"]').attr("content")?.split("!")[0] ?? "";
  const id = cover.match(/^https:\/\/pic\.arkread\.com\/cover\/ebook\/f\/(\d+\.\d+)\.jpg$/)?.[1];
  if (!id || !clean(author)) return;
  for (const book of results) {
    if (!book.cover && clean(book.title) === clean(title) && clean(book.author) === clean(author)) {
      book.cover = "/api/books/cover?id=" + id;
    }
  }
}

async function subjects(q: string): Promise<Result[]> {
  const items: Subject[] = await (await get("https://book.douban.com/j/subject_suggest?q=" + q)).json();
  return items.filter(item => item.type === "b" && /^\d+$/.test(item.id)).slice(0, 15).map(item => ({
    title: item.title, author: item.author_name || "", year: item.year, url: "https://book.douban.com/subject/" + item.id + "/",
  }));
}

async function openLibrary(q: string): Promise<Result[]> {
  const { docs }: { docs: Work[] } = await (await get("https://openlibrary.org/search.json?fields=key,title,author_name,first_publish_year,cover_i&limit=15&q=" + q)).json();
  return docs.map(item => ({
    title: item.title, author: item.author_name?.join(", ") ?? "", year: String(item.first_publish_year ?? ""),
    url: "https://openlibrary.org" + item.key,
    cover: item.cover_i ? "/api/books/cover?id=ol" + item.cover_i : undefined,
  }));
}

const originals = [
  {
    title: "Atomic Habits", author: "James Clear", year: "2018", cover: "/atomic-habits.jpg",
    url: "https://www.penguinrandomhouse.com/books/543993/atomic-habits-by-james-clear/",
    aliases: ["原子习惯", "原子習慣", "掌控习惯", "9780735211292", "9780735211308"],
    authors: ["詹姆斯克利尔", "詹姆斯克利爾"],
  },
  {
    title: "5000天后的世界", author: "Kevin Kelly", year: "2023", cover: "/next-5000-days.jpg",
    url: "https://read.douban.com/ebook/430213585/",
    aliases: ["The Next 5,000 Days", "五千天后的世界", "5000天後的世界", "5000日後の世界", "The World 5,000 Days from Now", "9787521753059", "9784569850504"],
    authors: ["凯文凯利", "凱文凱利", "ケヴィン・ケリー"],
  },
];

function key(text: string) {
  return clean(text).replace(/[,・-]/g, "");
}

function rank(text: string, rows: Result[]) {
  const unique = new Map<string, Result>();
  for (const row of rows) {
    const book = originals.find(b => [b.title, ...b.aliases].some(t => key(t) === key(row.title))
      && [b.author, ...b.authors].some(a => key(a) === key(row.author)));
    const id = book?.url ?? key(row.title) + "/" + key(row.author);
    if (!unique.has(id)) unique.set(id, book ? { ...row, cover: book.cover, year: book.year } : row);
  }
  const results = Array.from(unique.values());
  const exact = results.filter(r => key(r.title) === key(text));
  return (exact.length ? exact : results).slice(0, 15);
}

export async function GET(request: Request) {
  const text = new URL(request.url).searchParams.get("q")?.trim();
  if (!text || text.length > 100) return Response.json([], { status: 400 });
  const known = originals.find(b => [b.title, ...b.aliases].some(t => key(t) === key(text)));
  if (known) {
    const { title, author, year, cover, url } = known;
    return Response.json([{ title, author, year, cover, url }]);
  }
  const q = encodeURIComponent(text);
  const chinese = /\p{Script=Han}/u.test(text);
  const primary = chinese ? subjects : openLibrary;
  const secondary = chinese ? openLibrary : subjects;
  const first = await primary(q).catch(() => null);
  const resultsFromCatalog = first?.length ? first : await secondary(q).catch(() => null);
  if (!resultsFromCatalog || (!first && !resultsFromCatalog.length)) {
    return Response.json([], { status: 503 });
  }
  const results = rank(text, resultsFromCatalog);
  if (results.some(r => !r.cover)) await readingCover(q, results).catch(() => undefined);
  return Response.json(results, { headers: { "Cache-Control": results.length ? "private, max-age=3600" : "no-store" } });
}
