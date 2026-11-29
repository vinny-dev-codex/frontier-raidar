import { publishOfficialSourceArticle } from "../src/lib/automation";

const [sourceId, url] = process.argv.slice(2);

async function main() {
  if (!sourceId || !url) throw new Error("Usage: npm run article:publish -- <source-id> <official-article-url>");
  console.log(JSON.stringify(await publishOfficialSourceArticle(sourceId, url)));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
