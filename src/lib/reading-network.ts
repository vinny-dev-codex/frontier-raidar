export type Relation = [from: string, to: string, label: [string, string], kind?: "association" | "forecast" | "feedback"];
export type TopicDetail = { id: string; label: string };
export type TopicReference = { target: string; title: string; forecast: boolean };
export type ReadingTopic = { id: string; title: string; details: TopicDetail[]; subtitle?: string; rounded?: boolean | "stadium" };

function escapeLabel(value: string) {
  return value.replace(/[&<>"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  })[character]!).replace(/[\r\n]/g, " ");
}

function nodeLabel(value: string, lang: 0 | 1) {
  const rows = lang === 1 && value.length > 28 ? value.match(/.{1,27}(?:\s|$)|\S+/g) : undefined;
  return rows ? rows.map((row) => escapeLabel(row.trim())).join("<br/>") : escapeLabel(value);
}

export function topicReferences(details: TopicDetail[], topics: ReadingTopic[], relations: Relation[], lang: 0 | 1) {
  const topicTitles = new Map(topics.map(({ id, title }) => [id, title]));
  return details.map(({ id }) => {
    const links: TopicReference[] = relations
      .filter(([from, to]) => from === id && topicTitles.has(to))
      .map(([, target, label, kind]) => ({ target, title: label[lang], forecast: kind === "forecast" }));
    return links;
  });
}

export function topicLines(topic: ReadingTopic, expanded: boolean, lang: 0 | 1) {
  const { id, title, details, subtitle, rounded } = topic;
  const label = [title, subtitle].filter(Boolean).map((part) => nodeLabel(part!, lang)).join("<br/>") + (expanded ? "　−" : "　+");
  const [start, end] = rounded === "stadium" ? ["([", "])"] : rounded ? ["(", ")"] : ["[", "]"];
  const lines = [`${id}${start}"${label}"${end}:::anchor`];
  if (!expanded) return lines;
  for (const detail of details) lines.push(`${id} --- ${detail.id}["${nodeLabel(detail.label, lang)}"]:::detail`);
  return lines;
}

// Orient feedback edges in the same layout direction as the main flow.
export function feedbackLink(from: string, to: string, label: string) {
  return `${to} reverse_${from}_${to}@---|"${escapeLabel(label)}"| ${from}`;
}

export function relationLines(relations: Relation[], lang: 0 | 1, visible: Set<string>) {
  return relations
    .filter(([from, to]) => visible.has(from) && visible.has(to))
    .map(([from, to, label, kind]) => {
      if (kind === "feedback") return feedbackLink(from, to, label[lang]);
      const text = kind === "forecast" ? (lang ? "Forecast · " : "预测 · ") + label[lang] : label[lang];
      return `${from} ---|"${escapeLabel(text)}"| ${to}`;
    });
}

export const NETWORK_CLASSES = [
  "classDef anchor fill:#404049,stroke:#404049,color:#fff,stroke-width:1px",
  "classDef detail fill:#f8f8f9,stroke:#b9b9c3,color:#40404a,stroke-width:1px,font-size:14px",
];

export const COMPACT_NETWORK_LAYOUT = [
  "---",
  "config:",
  "  flowchart:",
  "    nodeSpacing: 14",
  "    rankSpacing: 22",
  "    padding: 7",
  "---",
];

export function compactEdgeLabels(source: string, lang: 0 | 1) {
  return source.replace(/\|"([^"\n]+)"\|/g, (_, label: string) => {
    const rows = lang ? label.match(/.{1,15}(?:\s|$)|\S+/g) : label.match(/.{1,5}/gu);
    return `|"${rows?.map((row) => row.trim()).join("<br/>") ?? label}"|`;
  });
}
