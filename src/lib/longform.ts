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
  claims: Bilingual[];
  evidence: { quote: string; locator: string; explanation: Bilingual }[];
  assessment: Bilingual;
  limits: Bilingual;
  action: Bilingual;
};

// Curated from the complete, freely accessible publisher text on 2026-11-30.
// These launch cards live only on /longform and do not enter the daily pipeline.
export const LONGFORM_REVIEWED_AT = "2026-11-30";
export const LONGFORM_CARDS: LongformCard[] = [
  {
    id: "robot-autonomy", sourceId: "the-overview", author: "Maggie Wang", originalTitle: "Robot Autonomy: The Next Frontier",
    title: { zh: "机器人自主性：从感知到行动，系统怎样闭环？", en: "Robot autonomy: closing the loop from sensing to action" },
    url: "https://www.theoverview.org/p/robot-autonomy-the-next-frontier",
    kind: { zh: "技术讲解", en: "Technical explainer" },
    reason: { zh: "建立理解机器人与航天技术的系统框架，补足只关注 AI 模型的视角。", en: "Build a systems view of robotics and space technology beyond AI models alone." },
    summary: { zh: "Maggie Wang 以感知、状态估计、规划和控制解释自主机器人：传感器数据有噪声，位置需要估计，路径需要取舍，执行则依赖反馈修正。文章把工程机制与社会责任放在同一视野中。", en: "Maggie Wang explains autonomy through perception, state estimation, planning and control. Noisy sensors require estimation, routes involve trade-offs, and execution needs feedback. The essay connects engineering mechanisms with social responsibility." },
    claims: [
      { zh: "感知与状态估计承担不同任务：识别环境与判断自身位置不能混为一谈。", en: "Perception and state estimation solve different problems: understanding the environment and estimating the robot’s own state." },
      { zh: "规划方法取决于任务、资源与代价函数；控制还要应对执行中的扰动。", en: "Planning depends on tasks, resources and cost functions; control must also respond to disturbances during execution." },
      { zh: "作者把伦理和跨学科参与视为工程设计的一部分。", en: "The author treats ethics and interdisciplinary participation as part of engineering design." },
    ],
    evidence: [
      { quote: "the robot autonomy stack comprises", locator: "Understanding Robot Autonomy", explanation: { zh: "该节给出传统自主性流程，后续分别解释各个环节。", en: "This section introduces the traditional autonomy pipeline before explaining its components." } },
      { quote: "robotics alone will not solve humanity’s greatest problems", locator: "Robotics and Stewardship", explanation: { zh: "结尾明确限制技术解决社会问题的能力。", en: "The conclusion explicitly limits what technology can solve on its own." } },
    ],
    assessment: { zh: "适合精读入门框架：概念分工清楚，并链接课程与研究。案例说明可行方向，不能证明机器人已能在任意环境可靠运行。", en: "A useful introductory framework, with clear component roles and links to courses and research. Examples illustrate possibilities, rather than proving reliable operation in arbitrary environments." },
    limits: { zh: "这是技术综述，未系统比较性能、故障率或部署成本；社会影响部分是作者的价值判断。", en: "This overview does not systematically compare performance, failure rates or deployment costs. Its social conclusions include the author’s value judgments." },
    action: { zh: "看下一次机器人演示时，分别追问：怎样感知？如何定位？目标是什么？失败后如何纠正？用这四问记录尚未展示的能力。", en: "For your next robot demo, ask how it senses, localizes, chooses its objective and recovers from failure. Record which capabilities the demo leaves untested." },
  },
  {
    id: "positioning-competition", sourceId: "april-dunford", originalTitle: "Positioning and Competition",
    title: { zh: "产品定位：客户真正比较的是哪些替代方案？", en: "Positioning: what alternatives do customers actually consider?" },
    url: "https://aprildunford.substack.com/p/positioning-and-competition",
    kind: { zh: "实践方法", en: "Practical framework" },
    reason: { zh: "把需求访谈与品牌定位连接起来，先理解客户为什么愿意改变现状。", en: "Connect customer interviews with positioning by understanding why someone would change their current approach." },
    summary: { zh: "April Dunford 建议从客户实际使用和考虑的替代方案定义竞争。现状可能是表格、人工流程或继续不做决定；市场上存在的同类产品，也未必进入客户的候选名单。", en: "April Dunford defines competition through alternatives customers actually use or consider. The status quo may be spreadsheets, manual work or no decision. Similar products on the market may never reach a customer’s shortlist." },
    claims: [
      { zh: "定位首先要解释，产品相较于客户当前办法有什么值得切换的价值。", en: "Positioning should first explain the value of switching from the customer’s current approach." },
      { zh: "优先处理真实候选名单，避免被客户根本不考虑的公司稀释定位。", en: "Focus on real shortlists; companies customers never consider can dilute positioning." },
      { zh: "客户的现状与候选变化后，定位也需要更新。", en: "Revisit positioning when customer workarounds and shortlists change." },
    ],
    evidence: [
      { quote: "the first competitive alternative we need to beat is the status quo", locator: "Positioning Against Competitors vs. Competitive Alternatives", explanation: { zh: "作者将现有做法放在竞争分析的起点。", en: "The author puts the existing approach at the start of competitive analysis." } },
      { quote: "these “phantom competitors” should not be considered", locator: "Not Every Competitor is an Alternative", explanation: { zh: "这段限定的是定位时的比较对象，并未要求停止关注潜在威胁。", en: "This limits positioning comparisons, without requiring teams to stop monitoring potential threats." } },
    ],
    assessment: { zh: "对你的产品和品牌项目很实用：能把泛泛的竞品表转成访谈问题。原文以企业软件为主，其丢单比例引用不应直接套到你的项目。", en: "Useful for your product and brand projects: it turns a generic competitor list into interview questions. The essay focuses on enterprise software; its cited lost-deal figures should not be transferred directly to your project." },
    limits: { zh: "这是专家经验框架，并非因果实验。消费品、身份表达和审美消费还需要研究象征价值及场景。", en: "This is an expert practice framework, not a causal experiment. Consumer products and aesthetic purchases also require attention to symbolic value and context." },
    action: { zh: "访谈时问：如果这个产品不存在，你会怎么办？记录当前办法、真正比较过的方案和切换阻力，再写一句能解释切换价值的定位。", en: "Ask interviewees what they would do if your product did not exist. Record their workaround, actual shortlist and switching friction, then write a positioning statement explaining the value of switching." },
  },
  {
    id: "somebody-elses-game", sourceId: "commonplace-philosophy", originalTitle: "Playing Somebody Else’s Game",
    title: { zh: "谁在定义成功：平台指标怎样接管我们的目标？", en: "Who defines success? How platform metrics take over our goals" },
    url: "https://jaredhenderson.substack.com/p/playing-somebody-elses-game",
    kind: { zh: "哲学书评", en: "Philosophical book review" },
    reason: { zh: "适合与你的创作和学习实践对照：检查可见数字是否替代了真正重视的东西。", en: "A useful companion to your creative and learning work: check whether visible numbers are replacing what you value." },
    summary: { zh: "Jared Henderson 评介 C. Thi Nguyen 的《The Score》，讨论游戏中的清晰目标为何带来乐趣，而现实指标可能压缩复杂价值。他用创作平台说明，追求好作品可能逐渐被点击、点赞等指标取代。", en: "Reviewing C. Thi Nguyen’s The Score, Jared Henderson contrasts the pleasure of clear goals in games with metrics that compress complex values in everyday life. Creative platforms illustrate how making good work can become chasing clicks and likes." },
    claims: [
      { zh: "游戏让参与者暂时采用清晰目标，并从努力过程中获得乐趣。", en: "Games let players temporarily adopt clear goals and enjoy the process of striving." },
      { zh: "“价值俘获”指丰富的价值进入简化的衡量体系后，逐渐被后者接管。", en: "Value capture occurs when a simplified measurement system takes over from richer values." },
      { zh: "作者认为，指标提供的清晰感可能隐藏了被排除的价值。", en: "The author argues that the clarity offered by metrics can conceal values left out of measurement." },
    ],
    evidence: [
      { quote: "The simplified version takes over.", locator: "value capture 三步定义 / three-step definition", explanation: { zh: "这是书评对 Nguyen 核心概念的概括，应保留二手阐释的身份。", en: "This is the review’s presentation of Nguyen’s concept and should be treated as secondary interpretation." } },
      { quote: "You have ownership of your values.", locator: "When you start to write on Substack", explanation: { zh: "这一段将作者自行界定的创作价值与平台衡量方式相联系。", en: "This passage connects self-chosen creative values with the platform’s measurement system." } },
    ],
    assessment: { zh: "很适合做反思工具：先写下你想创造的价值，再检查数据奖励了什么。文中的推理和案例能提出问题，但不证明指标必然使每个人失去意义。", en: "A useful reflection tool: articulate the value you want to create, then inspect what the data rewards. Its reasoning and examples raise questions, but do not show that metrics inevitably undermine meaning for everyone." },
    limits: { zh: "这是对一本哲学书的赞赏性评论，未充分展开反方；卡片依据书评，不能替代原书或实证研究。", en: "This appreciative book review gives limited space to counterarguments. The card draws on the review, not a full reading of the book or an empirical study." },
    action: { zh: "为下一篇内容写下一个不依赖流量的质量标准，例如让读者准确理解一种机制。发布后同时看反馈和这个标准，记录两者何时发生冲突。", en: "Set one quality criterion for your next piece that does not depend on traffic, such as helping readers understand a mechanism. After publishing, compare feedback with that criterion and record conflicts." },
  },
];
