import { z } from "zod";
import { BOOK_DIAGRAM_POLICIES } from "./book-diagram-policy";
import { COMPACT_NETWORK_LAYOUT, NETWORK_CLASSES, compactEdgeLabels, relationLines, topicLines, type ReadingTopic, type Relation } from "./reading-network";

const label = (length: number) => z.string().trim().min(1).max(length);
const topicId = z.number().int().nonnegative().max(7);
const category = z.enum(Object.keys(BOOK_DIAGRAM_POLICIES) as [keyof typeof BOOK_DIAGRAM_POLICIES, ...Array<keyof typeof BOOK_DIAGRAM_POLICIES>]);

export const generatedReadingSchema = z.object({
  category,
  topics: z.array(z.object({
    zh: label(16),
    en: label(60),
    details: z.array(z.object({
      zh: label(18),
      en: label(90),
      target: topicId.nullable(),
      relationZh: label(25).nullable(),
      relationEn: label(110).nullable(),
    })).min(1).max(4),
  })).min(3).max(8),
  relations: z.array(z.object({
    from: topicId,
    to: topicId,
    zh: label(14),
    en: label(80),
    kind: z.enum(["direction", "association", "forecast", "feedback"]),
  })).min(2).max(11),
});

export type GeneratedReadingMap = z.infer<typeof generatedReadingSchema>;

function id(index: number) {
  return "g" + index;
}

export function validateGeneratedReadingMap(map: GeneratedReadingMap) {
  const count = map.topics.length;
  const pairs = new Set<string>();
  const connected = new Set([0]);
  for (const { from, to } of map.relations) {
    const key = [from, to].sort().join("-");
    if (from >= count || to >= count || from === to || pairs.has(key)) return false;
    pairs.add(key);
  }
  for (let pass = 0; pass < count; pass++) {
    for (const { from, to } of map.relations) {
      if (connected.has(from) || connected.has(to)) { connected.add(from); connected.add(to); }
    }
  }
  if (connected.size !== count) return false;
  let keywords = 0;
  let linked = 0;
  for (const [index, topic] of map.topics.entries()) {
    for (const item of topic.details) {
      keywords++;
      if (item.target === null) continue;
      if (item.target >= count || item.target === index || !item.relationZh || !item.relationEn) return false;
      linked++;
    }
  }
  return (count + linked) / (count + keywords) > 0.5;
}

export function generatedTopics(map: GeneratedReadingMap, lang: 0 | 1): ReadingTopic[] {
  return map.topics.map((topic, i) => ({
    id: id(i), title: lang ? topic.en : topic.zh,
    details: topic.details.map((detail, j) => ({ id: `${id(i)}_${j}`, label: lang ? detail.en : detail.zh })),
    rounded: map.category === "fiction" || map.category === "self",
  }));
}

export function generatedTopicReferences(map: GeneratedReadingMap): Relation[] {
  return map.topics.flatMap((topic, i) => topic.details.flatMap((detail, j): Relation[] => (
    detail.target !== null && detail.relationZh && detail.relationEn
      ? [[`${id(i)}_${j}`, id(detail.target), [detail.relationZh, detail.relationEn], "association"]]
      : []
  )));
}

export function createGeneratedDiagram(map: GeneratedReadingMap, lang: 0 | 1, open: Set<string>, compact: boolean) {
  const topics = generatedTopics(map, lang);
  const relations = map.relations.map(({ from, to, zh, en, kind }): Relation => [
    id(from), id(to), [zh, en], kind === "direction" ? undefined : kind,
  ]);
  const horizontal = ["history", "fiction", "self", "business"].includes(map.category);
  const source = [
    ...(compact || open.size ? COMPACT_NETWORK_LAYOUT : []),
    !compact && horizontal ? "flowchart LR" : "flowchart TB",
    ...topics.flatMap((topic) => topicLines(topic, open.has(topic.id), lang)),
    ...relationLines(relations, lang, new Set(topics.map(({ id }) => id))),
    ...NETWORK_CLASSES,
  ].join("\n");
  return compact ? compactEdgeLabels(source, lang) : source;
}
