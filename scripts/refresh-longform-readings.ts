import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { LONGFORM_CARDS, LONGFORM_SOURCES, type LongformCard } from "../src/lib/longform";
import { mergeLongformCards } from "../src/lib/longform-feed";
import { fetchPublisherText, parseFreeLongformArticle } from "../src/lib/longform-automation";
import { expandLongformReading } from "../src/lib/longform-explainer";
import { parseLongformJson } from "../src/lib/longform-generation";
import { auditLongformCard } from "../src/lib/longform-audit";
import { readLongformFeed, writeLongformFeed } from "../src/lib/longform-storage";
import { withLongformProductionLock } from "../src/lib/longform-production-lock";

const root = "E:/AI/Temp/frontier-reading-20261211";
const publish = process.argv.includes("--publish");
const selected = process.argv.find((argument) => argument.startsWith("--id="))?.slice(5);

async function main() {
  await mkdir(path.join(root, "expanded"), { recursive: true });
  const feed = await readLongformFeed();
  await writeFile(path.join(root, `feed-backup-${Date.now()}.json`), JSON.stringify(feed));
  const cards = mergeLongformCards(feed.cards, LONGFORM_CARDS).filter((card) => !selected || card.id === selected);
  if (selected && !cards.length) throw new Error("Card not found.");
  const updates = new Map<string, LongformCard>();
  const failures: { id: string; error: string }[] = [];
  for (let offset = 0; offset < cards.length; offset += 2) {
    await Promise.all(cards.slice(offset, offset + 2).map(async (card) => {
      try {
        const filename = path.join(root, "expanded", `${card.id}.json`);
        let expanded: LongformCard;
        try {
          expanded = JSON.parse(await readFile(filename, "utf8"));
          if (expanded.url !== card.url || !expanded.reading.primer || !expanded.reading.sections.every((section) => section.explanation?.length)) throw new Error("Invalid checkpoint.");
        } catch {
          const source = LONGFORM_SOURCES.find((entry) => entry.id === card.sourceId);
          if (!source) throw new Error("Source is missing.");
          const article = parseFreeLongformArticle((await fetchPublisherText(card.url, source)).body);
          const draftFile = path.join(root, "expanded", `${card.id}.draft.json`);
          try {
            expanded = JSON.parse(await readFile(draftFile, "utf8"));
            if (expanded.url !== card.url || !expanded.reading.primer) throw new Error("Invalid draft.");
          } catch {
            expanded = await expandLongformReading(card, article.segments, parseLongformJson);
            await writeFile(draftFile, JSON.stringify(expanded));
          }
          expanded = await auditLongformCard(expanded, article.segments);
          await writeFile(filename, JSON.stringify(expanded, null, 2));
        }
        updates.set(card.id, expanded);
        const characters = expanded.reading.sections.flatMap((section) => [...section.paragraphs, ...section.explanation ?? []]).reduce((sum, paragraph) => sum + paragraph.zh.length, 0);
        console.log(JSON.stringify({ id: card.id, title: card.originalTitle, sections: expanded.reading.sections.length, concepts: expanded.reading.primer!.concepts.length, characters }));
      } catch (error) {
        const failure = { id: card.id, error: error instanceof Error ? error.message : "Refresh failed." };
        failures.push(failure); console.error(JSON.stringify(failure));
      }
    }));
  }
  if (publish && updates.size) {
    // Re-read before merging; revisions preserve all metadata, IDs, analysis and visuals.
    const latest = await readLongformFeed();
    const originals = mergeLongformCards(latest.cards, LONGFORM_CARDS);
    const next = originals.map((card) => {
      const update = updates.get(card.id);
      return update && update.url === card.url ? { ...card, reading: { ...card.reading, primer: update.reading.primer, sections: update.reading.sections } } : card;
    });
    await writeLongformFeed({ ...latest, cards: next, updatedAt: new Date().toISOString() });
  }
  console.log(JSON.stringify({ refreshed: updates.size, failed: failures, published: publish }));
  if (failures.length) process.exitCode = 1;
}

withLongformProductionLock(main).catch((error) => { console.error(error instanceof Error ? error.message : "Refresh failed."); process.exitCode = 1; });
