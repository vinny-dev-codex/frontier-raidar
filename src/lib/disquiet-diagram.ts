import type { ReadingDiagram } from "./reading-diagrams";
import { COMPACT_NETWORK_LAYOUT, NETWORK_CLASSES, compactEdgeLabels, relationLines, topicLines, type ReadingTopic, type Relation } from "./reading-network";

export const DISQUIET_DIAGRAM: ReadingDiagram = {
  category: "fiction",
  views: [["意象网络", "Motif network"], ["张力与对照", "Tensions"]],
  sources: [],
  branches: {
    d_self: { label: ["自我", "Self"], details: [["群体式自我", "A self of many"], ["过去之我", "Past selves"], ["书中人物", "Self as a character"], ["不自我了解", "Refusing self-knowledge"]] },
    d_daily: { label: ["日常", "Everyday life"], details: [["V先生即生活", "Mr. V as life"], ["单调的护佑", "Monotony as shelter"], ["艺术在另一间房", "Art in another room"], ["更糟的单调", "A worse monotony"]] },
    d_dream: { label: ["梦与想象", "Dream and imagination"], details: [["内心的第八大洲", "The inward eighth continent"], ["想象即御座", "Imagination as a throne"], ["自由的囚笼", "The cage of freedom"]] },
    d_write: { label: ["写作", "Writing"], details: [["写作如退烧", "Writing as cooling a fever"], ["以写作除魔", "Writing as exorcism"], ["文学模仿生活", "Literature imitates life"], ["托名索阿雷斯", "Writing as Soares"]] },
    d_other: { label: ["他人", "Others"], details: [["不求理解", "Refusing understanding"], ["他人也有灵魂", "Others have souls"], ["任何事物是共在", "Everything is coexistence"]] },
    d_time: { label: ["时间", "Time"], details: [["消逝与怀恋", "Loss and longing"], ["写下与保留", "Writing to preserve"]] },
    d_language: { label: ["语言", "Language"], details: [["语言即祖国", "Language as homeland"], ["词语的肉身", "The body of words"], ["双重说谎", "Double lying"]] },
  },
};

const THEMES: Relation[] = [
  ["d_daily", "d_dream", ["催生远游", "prompts escape"]],
  ["d_dream", "d_write", ["落成文字", "becomes prose"]],
  ["d_daily", "d_other", ["共处与疏离", "proximity and estrangement"], "association"],
  ["d_other", "d_self", ["映照自我", "reflects the self"], "association"],
  ["d_self", "d_write", ["化为角色", "becomes character"]],
  ["d_self", "d_time", ["旧我渐远", "past selves recede"], "association"],
  ["d_write", "d_time", ["试图保留", "tries to preserve"]],
  ["d_language", "d_write", ["赋形也伪装", "gives form and disguises"]],
];

const TENSIONS: Relation[] = [
  ["d_daily", "d_dream", ["束缚／自由", "constraint / freedom"], "association"],
  ["d_dream", "d_write", ["想象／表达", "imagination / expression"], "association"],
  ["d_other", "d_self", ["共在／孤独", "coexistence / solitude"], "association"],
  ["d_self", "d_write", ["经验／虚构", "experience / fiction"], "association"],
  ["d_write", "d_time", ["保留／消逝", "preservation / loss"], "association"],
  ["d_language", "d_write", ["坦白／伪装", "disclosure / disguise"], "association"],
];

export const MOTIFS: Relation[] = [
  ["d_self_0", "d_other", ["他者也在自我之中", "others also inhabit the self"], "association"],
  ["d_self_1", "d_time", ["回忆拉开距离", "memory creates distance"], "association"],
  ["d_self_2", "d_write", ["自我成为叙述材料", "self becomes narrative material"], "association"],
  ["d_daily_0", "d_other", ["由同事折射现实", "colleagues reflect everyday reality"], "association"],
  ["d_daily_1", "d_dream", ["为内心活动留空间", "makes room for inner life"], "association"],
  ["d_daily_2", "d_write", ["书写与日常并置", "juxtaposes writing and routine"], "association"],
  ["d_dream_0", "d_daily", ["在日常之外远游", "travels beyond routine"], "association"],
  ["d_dream_2", "d_self", ["自由也可成为围困", "freedom can also confine"], "association"],
  ["d_write_2", "d_daily", ["从生活取材", "draws on life"], "association"],
  ["d_write_3", "d_self", ["虚构另一重自我", "imagines another self"], "association"],
  ["d_other_0", "d_self", ["守住内心距离", "maintains inner distance"], "association"],
  ["d_other_2", "d_daily", ["从日常看见共在", "sees coexistence in everyday life"], "association"],
  ["d_time_1", "d_write", ["用文字抵抗消逝", "uses words against loss"], "association"],
  ["d_language_0", "d_self", ["在语言中安置自我", "locates the self in language"], "association"],
  ["d_language_2", "d_write", ["表达也制造伪装", "expression creates disguises"], "association"],
];

export function disquietTopics(lang: 0 | 1): ReadingTopic[] {
  return Object.entries(DISQUIET_DIAGRAM.branches).map(([id, branch]) => ({
    id,
    title: branch.label[lang],
    rounded: ["d_self", "d_dream", "d_time"].includes(id) ? "stadium" : undefined,
    details: branch.details.map((label, i) => ({ id: `${id}_${i}`, label: label[lang] })),
  }));
}

export function createDisquietDiagram(view: number, lang: 0 | 1, compact = false, open = new Set<string>()) {
  const topics = disquietTopics(lang);
  const lines = [
    ...(compact || open.size ? COMPACT_NETWORK_LAYOUT : []),
    compact || view === 0 ? "flowchart TB" : "flowchart LR",
    "accTitle: " + ["惶然录", "The Book of Disquiet"][lang],
  ];
  const visible = new Set(topics.map(({ id }) => id));
  lines.push(...topics.flatMap((topic) => topicLines(topic, open.has(topic.id), lang)));
  const source = [...lines, ...relationLines(view === 0 ? THEMES : TENSIONS, lang, visible), ...NETWORK_CLASSES].join("\n");
  return compact ? compactEdgeLabels(source, lang) : source;
}
