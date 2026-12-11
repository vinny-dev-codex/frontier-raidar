import type { Bilingual } from "./longform";
import type { EnglishLocalization } from "./types";

type Locale = "zh" | "en";
export type LongformPrimer = {
  subject: Bilingual;
  concepts: {
    term: Bilingual;
    professional: Bilingual;
    plain: Bilingual;
    example: Bilingual;
    relevance: Bilingual;
  }[];
  scopeNote?: Bilingual;
};

export type LongformReading = {
  primer?: LongformPrimer;
  sections: {
    id: string;
    title: Bilingual;
    paragraphs: Bilingual[];
    sourceLocators: string[];
    explanation?: Bilingual[];
  }[];
  analysis: Record<Locale, Pick<EnglishLocalization["analysis"], "why" | "horizontal" | "crossDisciplinary" | "application" | "personal">>;
  visuals: Record<Locale, Pick<EnglishLocalization["visuals"], "tree" | "comparison">>;
};

// Section titles follow each article's subject, rather than a fixed template.
// The short source overviews and the independently authored extensions stay separate.
export const LONGFORM_READINGS: Record<string, LongformReading> = {
  "robot-autonomy": {
    sections: [
      {
        id: "understanding-the-world", title: { zh: "看见环境，也要知道自己在哪里", en: "Understanding the surroundings and the robot’s own state" },
        paragraphs: [{ zh: "Wang 区分环境感知与自身状态估计：传感器输入需要解释，位置和运动则需要在噪声中估计。", en: "Wang distinguishes interpreting the surroundings from estimating the robot’s position and motion using noisy measurements." }],
        sourceLocators: ["Perception", "State Estimation"],
      },
      {
        id: "planning-and-feedback", title: { zh: "选择路径之后，还要持续纠偏", en: "Choosing a path and correcting execution" },
        paragraphs: [{ zh: "规划围绕任务和资源选择行动；控制通过反馈应对执行偏差。文章分别介绍这些环节及其联系。", en: "Planning selects actions within task and resource constraints. Feedback control responds to deviations during execution." }],
        sourceLocators: ["Planning", "Controls"],
      },
      {
        id: "engineering-and-responsibility", title: { zh: "工程能力与社会责任一起考虑", en: "Considering engineering capability alongside responsibility" },
        paragraphs: [{ zh: "作者强调机器人技术的跨学科性质，并主张让伦理讨论进入设计过程。这部分包含她的价值判断。", en: "The author emphasizes interdisciplinary work and argues for including ethics in design; this includes her own value judgments." }],
        sourceLocators: ["Robotics and Stewardship"],
      },
    ],
    analysis: {
      zh: {
        why: ["纵向追问可以落到信息怎样流动：一次错误是输入不足、理解出错、目标设错，还是执行失控？分别记录后，才知道下一轮该改善哪个环节。"],
        horizontal: ["比较两种机器人产品时，先固定任务与现场条件，再比较人工接管次数、恢复时间和维护要求。这里提出的是评估方法，不代表文章提供了这些测试结果。"],
        crossDisciplinary: ["个人 AI 工作流也可以检查输入、判断、执行与复核。这个类比有助于安排人工检查点；物理机器人还有碰撞与硬件约束，不能把两者视为相同系统。"],
        application: ["设计一次小型验收：先写出成功条件和停止条件，再加入一个可控干扰，观察系统是否能发现失败、请求帮助并留下记录。不要只保存成功演示。"],
        personal: ["对你的小团队工具构想，可以先明确哪些步骤允许自动执行、哪些步骤必须交给人。是否扩大自动化范围，应由实际错误记录支持。"],
      },
      en: {
        why: ["Trace how information moves: was a failure caused by missing input, mistaken interpretation, a wrong objective or poor execution? Separate these causes before choosing what to improve."],
        horizontal: ["Compare robot products under the same task and site conditions, then examine interventions, recovery time and maintenance. This is a proposed evaluation method, not a set of results reported in the article."],
        crossDisciplinary: ["An AI workflow can also be examined through input, judgment, execution and review. The analogy helps place human checkpoints; physical robots introduce collision and hardware constraints that make the systems different."],
        application: ["Define success and stop conditions before a small acceptance trial. Introduce a controlled disturbance and observe whether the system detects failure, asks for help and records what happened. Keep failed trials too."],
        personal: ["For your small-team tools, specify which actions may run automatically and which require a person. Use observed errors to decide whether to expand automation."],
      },
    },
    visuals: {
      zh: {
        tree: { label: "一次自动化试用怎样验收 · AI 拓展", children: [
          { label: "开始前", children: [{ label: "任务与成功条件" }, { label: "允许的现场条件" }] },
          { label: "执行中", children: [{ label: "错误如何被发现" }, { label: "人工何时接管" }] },
          { label: "结束后", children: [{ label: "恢复与维护成本" }, { label: "是否有失败记录" }] },
        ] },
        comparison: [
          { question: "试用方式", viewA: "只重放最顺利的一次", viewB: "保留多次试用与失败过程", evidenceIds: ["AI 评估建议"] },
          { question: "成功标准", viewA: "任务完成即可", viewB: "同时检查接管、恢复和维护", evidenceIds: ["AI 评估建议"] },
        ],
      },
      en: {
        tree: { label: "Evaluating an automation trial · AI extension", children: [
          { label: "Before", children: [{ label: "Task and success conditions" }, { label: "Permitted operating conditions" }] },
          { label: "During", children: [{ label: "Failure detection" }, { label: "Human handover" }] },
          { label: "After", children: [{ label: "Recovery and maintenance costs" }, { label: "Failed-trial records" }] },
        ] },
        comparison: [
          { question: "Trial design", viewA: "Replay only the smoothest run", viewB: "Keep repeated trials and failures", evidenceIds: ["AI evaluation proposal"] },
          { question: "Success criteria", viewA: "Task completion alone", viewB: "Also inspect handovers, recovery and maintenance", evidenceIds: ["AI evaluation proposal"] },
        ],
      },
    },
  },
  "positioning-competition": {
    sections: [
      {
        id: "current-approach", title: { zh: "先理解客户正在怎么解决问题", en: "Start with the customer’s current approach" },
        paragraphs: [{ zh: "Dunford 建议从客户当前使用的办法理解竞争。产品需要说明，改变现状能带来什么价值。", en: "Dunford starts competitive analysis with the customer’s existing approach and the value of changing it." }],
        sourceLocators: ["Positioning Against Competitors vs. Competitive Alternatives"],
      },
      {
        id: "real-shortlist", title: { zh: "区分真实候选与市场上的同类", en: "Separate actual shortlists from similar products" },
        paragraphs: [{ zh: "市场上存在的同类公司未必进入客户的候选名单。作者主张根据真实比较对象来定位，而非穷举所有竞品。", en: "Similar companies may never enter a customer’s shortlist. The author focuses positioning on alternatives genuinely considered." }],
        sourceLocators: ["Not Every Competitor is an Alternative"],
      },
    ],
    analysis: {
      zh: {
        why: ["进一步追问切换阻力：即使新产品有价值，迁移资料、学习操作和承担失败责任也可能阻碍采用。应把预期收益与转换过程分别询问，避免把不购买直接解释为没有需求。"],
        horizontal: ["可以并排检查功能、替代办法和购买过程。功能表说明产品能做什么；观察与访谈帮助判断用户现在怎样完成任务；实际试用才能进一步检验切换意愿。"],
        crossDisciplinary: ["这也适用于学习工具：一款课程产品的替代办法可能是朋友纠错、自学或延后学习。这个例子是针对你的中文教学构想提出的分析假设，需要向目标用户验证。"],
        application: ["访谈时先请对方复述最近一次真实任务：遇到了什么、用了什么、在哪一步卡住。随后再展示方案，观察对方愿意替换哪一步，并记录不愿改变的理由。"],
        personal: ["为你的下一项产品构想保留三栏记录：已观察到的行为、用户自己的解释、你的推测。定位文案优先采用前两栏的材料，第三栏继续当作待验证问题。"],
      },
      en: {
        why: ["Investigate switching friction: moving data, learning a tool and accepting responsibility for failure may impede adoption even when a product has value. Ask separately about benefits and transition costs before interpreting a refusal as lack of need."],
        horizontal: ["Inspect features, workarounds and the purchasing process side by side. Feature lists describe capability; observation and interviews reveal current behavior; trials can then investigate willingness to switch."],
        crossDisciplinary: ["A learning product might compete with correction from friends, self-study or postponing study. This is a hypothesis for your Chinese-teaching concept and requires validation with the intended users."],
        application: ["Ask someone to reconstruct their latest real task: what happened, what they used and where they struggled. Show the proposal afterwards, identify the step they would replace and record why they would keep other steps."],
        personal: ["Keep three columns for your next concept: observed behavior, the user’s explanation and your inference. Base positioning primarily on the first two, keeping the third as questions to test."],
      },
    },
    visuals: {
      zh: {
        tree: { label: "一次需求访谈的记录结构 · AI 拓展", children: [
          { label: "真实任务", children: [{ label: "最近一次发生的情境" }, { label: "已经付出的时间与精力" }] },
          { label: "候选办法", children: [{ label: "当前做法" }, { label: "实际尝试过的方案" }] },
          { label: "切换验证", children: [{ label: "愿意替换的步骤" }, { label: "暂时不愿改变的理由" }] },
        ] },
        comparison: [
          { question: "访谈起点", viewA: "你喜欢这个点子吗？", viewB: "请讲讲最近一次真实任务", evidenceIds: ["AI 访谈建议"] },
          { question: "记录方式", viewA: "把所有回答归纳成需求", viewB: "分开记录行为、解释与推测", evidenceIds: ["AI 访谈建议"] },
        ],
      },
      en: {
        tree: { label: "An interview record · AI extension", children: [
          { label: "Real task", children: [{ label: "Most recent situation" }, { label: "Time and effort already spent" }] },
          { label: "Alternatives", children: [{ label: "Current approach" }, { label: "Options actually tried" }] },
          { label: "Switching test", children: [{ label: "Steps worth replacing" }, { label: "Reasons to keep the status quo" }] },
        ] },
        comparison: [
          { question: "Interview opening", viewA: "Do you like this idea?", viewB: "Describe your most recent real task", evidenceIds: ["AI interview proposal"] },
          { question: "Recording", viewA: "Treat every answer as a need", viewB: "Separate behavior, explanation and inference", evidenceIds: ["AI interview proposal"] },
        ],
      },
    },
  },
  "somebody-elses-game": {
    sections: [
      {
        id: "chosen-goals", title: { zh: "游戏让目标暂时变得清楚", en: "Games temporarily clarify what to pursue" },
        paragraphs: [{ zh: "Henderson 借 Nguyen 的游戏哲学说明，清晰的目标与规则能让参与者享受努力的过程。", en: "Drawing on Nguyen’s philosophy of games, Henderson connects clear goals and rules with the enjoyment of striving." }],
        sourceLocators: ["Games grant us a precious experience of clarity."],
      },
      {
        id: "captured-values", title: { zh: "当衡量方式开始定义价值", en: "When measurement begins to define value" },
        paragraphs: [{ zh: "书评讨论“价值俘获”：简化的指标逐渐接管原有价值。其平台案例提醒读者检查，创作目标是否被参与度数字改写。", en: "The review discusses value capture, where simplified metrics take over from richer values, using creative platforms as an illustration." }],
        sourceLocators: ["This is an example of", "You have ownership of your values."],
      },
      {
        id: "reading-a-review", title: { zh: "区分书评阐释与经验结论", en: "Distinguishing interpretation from empirical conclusions" },
        paragraphs: [{ zh: "这里读到的是 Henderson 对一本哲学书的理解；它提供反思视角，并未证明所有指标都会造成同样后果。", en: "This is Henderson’s interpretation of a philosophical book, not proof that all metrics produce the same consequences." }],
        sourceLocators: ["This should give you a sense of"],
      },
    ],
    analysis: {
      zh: {
        why: ["纵向追问可以从奖励走向行为：一个数字上升时，你具体增加了哪些动作，又减少了哪些动作？如果没有行为记录，很容易只凭对平台的好恶来判断指标。"],
        horizontal: ["可以区分诊断指标和考核指标。同一个阅读完成率，用于发现文章哪里难懂，与用于奖励所有作者，可能带来不同选择。这是需要观察的假设，并非书评中的实验结果。"],
        crossDisciplinary: ["学习时长、产品留存和创作流量都能作为反馈，但各自遗漏不同内容。把遗漏写出来，有助于决定何时需要访谈、作品细读或实际任务表现作为补充。"],
        application: ["为下一篇内容预先写一个质量标准，再选一个辅助数字。发布后记录它们是否一致；出现冲突时先查看具体例子，避免为了维持数字而临时修改标准。"],
        personal: ["你的阅读网站也需要防止把卡片数量当成学习成果。可以隔一段时间选一张旧卡，尝试解释其机制或在新情境中使用，检查真正留下了什么。"],
      },
      en: {
        why: ["Trace rewards into behavior: when a number rises, which actions increase and which disappear? Without behavioral records, judgments about metrics can become expressions of liking or disliking a platform."],
        horizontal: ["Distinguish diagnostic metrics from performance targets. Reading-completion rates may influence decisions differently when used to locate confusing passages versus reward every author. This is a hypothesis to observe, not an experiment from the review."],
        crossDisciplinary: ["Study time, product retention and creative traffic all provide feedback while leaving different things unmeasured. Naming those omissions helps identify when interviews, close reading or task performance should supplement the numbers."],
        application: ["Set a quality criterion and one supporting metric before publishing your next piece. Record whether they agree. When they conflict, examine concrete examples before changing your criterion to protect the number."],
        personal: ["Your reading site should also avoid treating card counts as learning outcomes. Periodically choose an older card and try explaining its mechanism or applying it to a new situation to inspect what stayed with you."],
      },
    },
    visuals: {
      zh: {
        tree: { label: "个人指标审查 · AI 拓展", children: [
          { label: "原本重视什么", children: [{ label: "用自己的话写标准" }] },
          { label: "数字衡量什么", children: [{ label: "能够观察的部分" }, { label: "被遗漏的部分" }] },
          { label: "两者冲突时", children: [{ label: "查看具体作品或任务" }, { label: "决定保留还是调整指标" }] },
        ] },
        comparison: [
          { question: "创作复盘", viewA: "只看流量是否增长", viewB: "同时检查预先写下的质量标准", evidenceIds: ["AI 反思练习"] },
          { question: "阅读复盘", viewA: "记录完成了多少卡片", viewB: "尝试解释并迁移一个机制", evidenceIds: ["AI 反思练习"] },
        ],
      },
      en: {
        tree: { label: "A personal metrics review · AI extension", children: [
          { label: "What you value", children: [{ label: "Write the criterion in your own words" }] },
          { label: "What the number measures", children: [{ label: "Observable aspects" }, { label: "What remains outside it" }] },
          { label: "When they conflict", children: [{ label: "Inspect concrete work or tasks" }, { label: "Keep or revise the metric" }] },
        ] },
        comparison: [
          { question: "Creative review", viewA: "Check traffic growth alone", viewB: "Also inspect the criterion written beforehand", evidenceIds: ["AI reflection exercise"] },
          { question: "Reading review", viewA: "Count completed cards", viewB: "Explain and transfer one mechanism", evidenceIds: ["AI reflection exercise"] },
        ],
      },
    },
  },
};
