import Parser from "rss-parser";
import { LONGFORM_SOURCES } from "../src/lib/longform";
import { fetchPublisherText } from "../src/lib/longform-automation";

async function main() {
  const parser = new Parser();
  const results: { id: string; ok: boolean; articles?: number; error?: string }[] = [];
  for (let offset = 0; offset < LONGFORM_SOURCES.length; offset += 4) {
    await Promise.all(LONGFORM_SOURCES.slice(offset, offset + 4).map(async (source) => {
      try {
        const { body } = await fetchPublisherText(`${source.homepage}/feed`, source);
        const feed = await parser.parseString(body);
        results.push({ id: source.id, ok: true, articles: feed.items.length });
      } catch (error) { results.push({ id: source.id, ok: false, error: error instanceof Error ? error.message : "Feed failed" }); }
    }));
  }
  console.log(JSON.stringify({ sources: results.length, accessible: results.filter((entry) => entry.ok).length, results }));
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
