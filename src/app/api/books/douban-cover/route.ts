import { load } from "cheerio";

function key(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\s]/gu, "");
}

async function douban(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal, redirect: "error", next: { revalidate: 86400 } });
  if (!response.ok) throw new Error("Douban lookup failed");
  return response;
}

type Suggestion = { title: string; author_name?: string; type?: string; pic?: string; url?: string };

function bookImage(url: string) {
  const match = url.match(/^https:\/\/(?:img\d+|img)\.doubanio\.com\/view\/subject\/[a-z]+\/public\/(s\d+\.jpg)$/i);
  return match ? "https://img1.doubanio.com/view/subject/m/public/" + match[1] : "";
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const title = params.get("title")?.trim() ?? "";
  const author = params.get("author")?.trim() ?? "";
  const isbn = params.get("isbn")?.replace(/[-\s]/g, "") ?? "";
  if (!key(title) || title.length > 160 || author.length > 160) return new Response(null, { status: 400 });
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(3500)]);
  const query = encodeURIComponent(title);
  const titleMatches = (value?: string) => Boolean(value && key(value) === key(title));
  const authorMatches = (value?: string) => !author || Boolean(value && key(value).includes(key(author)));

  async function image(url: string) {
    if (!url) throw new Error("No cover");
    const result = await douban(url, signal);
    const type = result.headers.get("content-type")?.split(";")[0] ?? "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) throw new Error("Invalid cover");
    return new Response(result.body, {
      headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400, stale-while-revalidate=86400" },
    });
  }

  async function fromBook() {
    const operand = /^(?:\d{9}[\dXx]|\d{13})$/.test(isbn) ? isbn : title;
    async function suggest(term: string) {
      const items: Suggestion[] = await (await douban("https://book.douban.com/j/subject_suggest?q=" + encodeURIComponent(term), signal)).json();
      return items.filter((item) => item.type === "b" && titleMatches(item.title) && bookImage(item.pic ?? ""));
    }
    let matches = await suggest(operand);
    if (!matches.length && operand !== title) matches = await suggest(title);
    const match = matches.find((item) => authorMatches(item.author_name));
    const candidate = match ?? (matches.length === 1 && (!matches[0].author_name || /[a-z]/i.test(author) !== /[a-z]/i.test(matches[0].author_name)) ? matches[0] : undefined);
    return image(bookImage(candidate?.pic ?? ""));
  }

  async function fromReading() {
    const [, items]: [unknown, Suggestion[]] = await (await douban("https://read.douban.com/j/opensearch_suggest?q=" + query, signal)).json();
    const matches = items.filter((item) => titleMatches(item.title) && /^https:\/\/read\.douban\.com\/ebook\/\d+\/$/.test(item.url ?? ""));
    return Promise.any(matches.slice(0, 3).map(async ({ url }) => {
      const $ = load(await (await douban(url!, signal)).text());
      const pageAuthor = $("title").text().split(" - ").at(-1)?.split("|")[0];
      if (!authorMatches(pageAuthor) && matches.length !== 1) throw new Error("Author mismatch");
      const cover = $('meta[property="og:image"]').attr("content")?.split("!")[0] ?? "";
      if (!/^https:\/\/pic\.arkread\.com\/cover\/ebook\/f\/\d+\.\d+\.jpg$/.test(cover)) throw new Error("No cover");
      return image(cover);
    }));
  }

  return Promise.any([fromBook(), fromReading()]).catch(() => new Response(null, { status: 404 }));
}
