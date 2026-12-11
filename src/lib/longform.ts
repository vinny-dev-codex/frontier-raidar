import { LONGFORM_READINGS, type LongformReading } from "./longform-readings";

export type Bilingual = { zh: string; en: string };
export type LongformCategory = "technology" | "business" | "literature" | "health" | "philosophy";

export const LONGFORM_CATEGORIES: { id: LongformCategory; label: Bilingual }[] = [
  { id: "technology", label: { zh: "科技", en: "Technology" } },
  { id: "business", label: { zh: "商业", en: "Business" } },
  { id: "literature", label: { zh: "文学", en: "Literature" } },
  { id: "health", label: { zh: "健康", en: "Health" } },
  { id: "philosophy", label: { zh: "哲学", en: "Philosophy" } },
];

export type LongformSource = {
  id: string;
  name: string;
  author: string;
  category: LongformCategory;
  homepage: string;
  focus: Bilingual;
};

// The final 24-source selection from the companion source-planning chat.
// Registration is separate from the existing video/podcast source registry.
export const LONGFORM_SOURCES: LongformSource[] = [
  { id: "one-useful-thing", name: "One Useful Thing", author: "Ethan Mollick", category: "technology", homepage: "https://www.oneusefulthing.org", focus: { zh: "AI 与学习、研究、创作及小团队工作流。", en: "AI for learning, research, creative work and small teams." } },
  { id: "understanding-ai", name: "Understanding AI", author: "Timothy B. Lee", category: "technology", homepage: "https://www.understandingai.org", focus: { zh: "模型原理、能力边界与真实应用。", en: "Model mechanisms, limitations and real applications." } },
  { id: "exponential-view", name: "Exponential View", author: "Azeem Azhar", category: "technology", homepage: "https://www.exponentialview.co", focus: { zh: "科技与能源、资本、组织和社会制度。", en: "Technology, energy, capital, organizations and institutions." } },
  { id: "the-overview", name: "The Overview", author: "Maggie Wang et al.", category: "technology", homepage: "https://www.theoverview.org", focus: { zh: "航天工程、机器人自主性与空间计算；优先技术专题。", en: "Aerospace, robot autonomy and space computing; prioritize technical essays." } },
  { id: "century-of-biology", name: "The Century of Biology", author: "Elliot Hershberg", category: "technology", homepage: "https://centuryofbio.com", focus: { zh: "基因编辑、DNA 合成、药物递送与生物工程。", en: "Gene editing, DNA synthesis, drug delivery and bioengineering." } },
  { id: "lennys-newsletter", name: "Lenny’s Newsletter", author: "Lenny Rachitsky", category: "business", homepage: "https://www.lennysnewsletter.com", focus: { zh: "用户需求、产品验证、定位与增长；避免与播客重复。", en: "Customer needs, product validation, positioning and growth; avoid podcast duplicates." } },
  { id: "beautiful-mess", name: "The Beautiful Mess", author: "John Cutler", category: "business", homepage: "https://cutlefish.substack.com", focus: { zh: "决策、激励和团队协作如何影响产品结果。", en: "How decisions, incentives and collaboration shape product outcomes." } },
  { id: "not-boring", name: "Not Boring", author: "Packy McCormick", category: "business", homepage: "https://www.notboring.co", focus: { zh: "复杂产业、技术商业化与垂直整合；留意投资关系。", en: "Complex industries, commercialization and vertical integration; consider investment interests." } },
  { id: "april-dunford", name: "Positioning with April Dunford", author: "April Dunford", category: "business", homepage: "https://aprildunford.substack.com", focus: { zh: "产品定位、竞争、客户价值与商业表达。", en: "Positioning, competition, customer value and business communication." } },
  { id: "sarah-tavel", name: "Sarah Tavel’s Newsletter", author: "Sarah Tavel", category: "business", homepage: "https://www.sarahtavel.com", focus: { zh: "用户行为、产品价值、网络效应与公司战略。", en: "User behavior, product value, network effects and company strategy." } },
  { id: "common-reader", name: "The Common Reader", author: "Henry Oliver", category: "literature", homepage: "https://www.commonreader.co.uk", focus: { zh: "经典文学、阅读路径与作品价值。", en: "Classic literature, reading paths and literary value." } },
  { id: "green-thought", name: "To a Green Thought", author: "Garth Greenwell", category: "literature", homepage: "https://garthgreenwell.substack.com", focus: { zh: "文学、电影、音乐之间的联系与语言形式的细读。", en: "Close reading of language and form across literature, film and music." } },
  { id: "castalia", name: "Castalia", author: "Sam Kahn", category: "literature", homepage: "https://samkahn.substack.com", focus: { zh: "文学批评、具体作品评论与思想史。", en: "Literary criticism, individual works and intellectual history." } },
  { id: "honest-broker", name: "The Honest Broker", author: "Ted Gioia", category: "literature", homepage: "https://www.honest-broker.com", focus: { zh: "书籍、音乐、艺术和文化史的跨领域审美评论。", en: "Aesthetic criticism connecting books, music, art and cultural history." } },
  { id: "ground-truths", name: "Ground Truths", author: "Eric Topol", category: "health", homepage: "https://erictopol.substack.com", focus: { zh: "医学研究、预防与健康老龄化；区分发现与临床证据。", en: "Medical research, prevention and healthy aging; distinguish discoveries from clinical evidence." } },
  { id: "dr-guess", name: "Dr Guess’s Blog", author: "Nicola Guess", category: "health", homepage: "https://drguess.substack.com", focus: { zh: "营养、血糖、代谢与健康产品的科学依据。", en: "Evidence on nutrition, blood glucose, metabolism and health products." } },
  { id: "howard-luks", name: "Built to Move, Born to Heal", author: "Howard Luks", category: "health", homepage: "https://howardluksmd.substack.com", focus: { zh: "运动、力量与身体功能；保留年龄和人群边界。", en: "Movement, strength and physical function, with age and population boundaries." } },
  { id: "health-nerd", name: "Health Nerd", author: "Gideon Meyerowitz-Katz", category: "health", homepage: "https://gidmk.substack.com", focus: { zh: "健康新闻、论文质量、夸大的效果与证据判断。", en: "Health news, study quality, exaggerated effects and evidence appraisal." } },
  { id: "brad-stulberg", name: "Brad Stulberg", author: "Brad Stulberg", category: "health", homepage: "https://www.bradstulberg.org", focus: { zh: "压力、恢复、习惯、训练与可持续表现。", en: "Stress, recovery, habits, training and sustainable performance." } },
  { id: "convivial-society", name: "The Convivial Society", author: "L. M. Sacasas", category: "philosophy", homepage: "https://theconvivialsociety.substack.com", focus: { zh: "技术如何塑造注意力、关系、责任和自主性。", en: "How technology shapes attention, relationships, responsibility and autonomy." } },
  { id: "hinternet", name: "The Hinternet", author: "Justin Smith-Ruiu", category: "philosophy", homepage: "https://www.the-hinternet.com", focus: { zh: "互联网、知识生产、科学史与现代制度；核对署名。", en: "The internet, knowledge production, history of science and institutions; check authorship." } },
  { id: "intrinsic-perspective", name: "The Intrinsic Perspective", author: "Erik Hoel", category: "philosophy", homepage: "https://www.theintrinsicperspective.com", focus: { zh: "意识、创造力、人类经验与 AI 的跨学科思考。", en: "Interdisciplinary perspectives on consciousness, creativity, human experience and AI." } },
  { id: "commonplace-philosophy", name: "Commonplace Philosophy", author: "Jared Henderson", category: "philosophy", homepage: "https://jaredhenderson.substack.com", focus: { zh: "经典思想、平台指标、游戏化、意义与当代生活。", en: "Classical thought, platform metrics, gamification, meaning and contemporary life." } },
  { id: "digressions", name: "Digressions and Impressions", author: "Eric Schliesser", category: "philosophy", homepage: "https://digressionsimpressions.substack.com", focus: { zh: "科学权威、政治经济、制度激励与公共理性。", en: "Scientific authority, political economy, institutional incentives and public reason." } },
];

export const LONGFORM_RULES: Bilingual[] = [
  { zh: "全文免费：排除付费预览、试用与礼赠解锁；免费注册也须取得完整正文。", en: "Free full text: exclude paid previews, trials and gift unlocks; free registration must still provide the entire article." },
  { zh: "主题相关：对应既定主题，优先解释机制、交代证据并具有具体意义。", en: "Relevant: connect to the agreed themes, prioritizing mechanisms, evidence and concrete significance." },
  { zh: "读后有所得：深化理解、改善判断，或给出有适用边界的实践建议。", en: "Worth reading: deepen understanding, improve judgment or offer practical suggestions with clear limits." },
  { zh: "允许少产出：合格文章不足就减少产出，不为数量降低标准。", en: "Allow fewer cards: publish less when suitable articles are scarce, without lowering standards." },
];

export type LongformCard = {
  id: string;
  sourceId: string;
  author?: string;
  originalTitle: string;
  title: Bilingual;
  url: string;
  kind: Bilingual;
  reason: Bilingual;
  summary: Bilingual;
  evidence: { quote: string; locator: string }[];
  reading: LongformReading;
  publishedAt?: string;
  reviewedAt?: string;
  generatedAt?: string;
  generatedBy?: string;
  generationMode?: "sample" | "daily";
};

// Curated from the complete, freely accessible publisher text on 2026-11-30.
// These launch cards live only on /longform and do not enter the daily pipeline.
export const LONGFORM_REVIEWED_AT = "2026-11-30";
// Original publisher timestamps checked on 2026-12-11. Older feed cards omitted publishedAt.
export const LONGFORM_PUBLICATION_DATES: Record<string, string> = {
  "https://www.commonreader.co.uk/p/can-there-be-a-smithian-literary": "2026-12-10T18:48:19.789Z",
  "https://www.bradstulberg.org/p/the-wearable-paradox": "2026-12-08T11:45:34.574Z",
  "https://www.understandingai.org/p/robotaxis-could-be-revolutionary": "2026-12-08T15:26:28.404Z",
  "https://www.lennysnewsletter.com/p/how-i-ai-how-two-basketball-coaches": "2026-12-07T16:01:47.573Z",
  "https://www.the-hinternet.com/p/when-the-archive-learned-to-talk": "2026-12-05T14:31:32.092Z",
  "https://erictopol.substack.com/p/math-and-computer-science-have-been": "2026-12-05T20:52:25.973Z",
  "https://digressionsimpressions.substack.com/p/on-privatization-from-the-point-of": "2026-12-02T13:09:42.194Z",
  "https://samkahn.substack.com/p/what-happened-to-culture": "2026-12-03T17:29:03.141Z",
  "https://www.theintrinsicperspective.com/p/here-on-the-threshold-of-an-ai-rights": "2026-12-02T15:11:15.062Z",
  "https://www.commonreader.co.uk/p/kyla-scanlon-would-cs-lewis-be-a": "2026-12-02T05:29:26.301Z",
  "https://www.oneusefulthing.org/p/the-organizational-ai-gap": "2026-11-30T22:03:20.402Z",
  "https://aprildunford.substack.com/p/positioning-and-competition": "2020-12-28T21:40:55.000Z",
  "https://www.theoverview.org/p/robot-autonomy-the-next-frontier": "2024-04-10T16:46:12.420Z",
  "https://jaredhenderson.substack.com/p/playing-somebody-elses-game": "2026-02-04T16:55:17.585Z",
};
export const LONGFORM_CARDS: LongformCard[] = [
  {
    reading: LONGFORM_READINGS["robot-autonomy"],
    id: "robot-autonomy", sourceId: "the-overview", author: "Maggie Wang", originalTitle: "Robot Autonomy: The Next Frontier",
    title: { zh: "机器人自主性：从感知到行动，系统怎样闭环？", en: "Robot autonomy: closing the loop from sensing to action" },
    url: "https://www.theoverview.org/p/robot-autonomy-the-next-frontier",
    kind: { zh: "技术讲解", en: "Technical explainer" },
    reason: { zh: "建立理解机器人与航天技术的系统框架，补足只关注 AI 模型的视角。", en: "Build a systems view of robotics and space technology beyond AI models alone." },
    summary: { zh: "概览自主机器人的技术分工，并连接工程与社会责任。", en: "An introduction to robot autonomy and engineering responsibility." },
    evidence: [
      { quote: "the robot autonomy stack comprises", locator: "Understanding Robot Autonomy" },
      { quote: "robotics alone will not solve humanity’s greatest problems", locator: "Robotics and Stewardship" },
    ],
  },
  {
    reading: LONGFORM_READINGS["positioning-competition"],
    id: "positioning-competition", sourceId: "april-dunford", originalTitle: "Positioning and Competition",
    title: { zh: "产品定位：客户真正比较的是哪些替代方案？", en: "Positioning: what alternatives do customers actually consider?" },
    url: "https://aprildunford.substack.com/p/positioning-and-competition",
    kind: { zh: "实践方法", en: "Practical framework" },
    reason: { zh: "把需求访谈与品牌定位连接起来，先理解客户为什么愿意改变现状。", en: "Connect customer interviews with positioning by understanding why someone would change their current approach." },
    summary: { zh: "从客户正在使用和考虑的替代办法出发，重新理解产品定位。", en: "Rethinking positioning through the alternatives customers use and consider." },
    evidence: [
      { quote: "the first competitive alternative we need to beat is the status quo", locator: "Positioning Against Competitors vs. Competitive Alternatives" },
      { quote: "these “phantom competitors” should not be considered", locator: "Not Every Competitor is an Alternative" },
    ],
  },
  {
    reading: LONGFORM_READINGS["somebody-elses-game"],
    id: "somebody-elses-game", sourceId: "commonplace-philosophy", originalTitle: "Playing Somebody Else’s Game",
    title: { zh: "谁在定义成功：平台指标怎样接管我们的目标？", en: "Who defines success? How platform metrics take over our goals" },
    url: "https://jaredhenderson.substack.com/p/playing-somebody-elses-game",
    kind: { zh: "哲学书评", en: "Philosophical book review" },
    reason: { zh: "适合与你的创作和学习实践对照：检查可见数字是否替代了真正重视的东西。", en: "A useful companion to your creative and learning work: check whether visible numbers are replacing what you value." },
    summary: { zh: "通过哲学书评，思考平台指标与个人价值之间的关系。", en: "A philosophical book review examining platform metrics and personal values." },
    evidence: [
      { quote: "The simplified version takes over.", locator: "value capture 三步定义 / three-step definition" },
      { quote: "You have ownership of your values.", locator: "When you start to write on Substack" },
    ],
  },
];
