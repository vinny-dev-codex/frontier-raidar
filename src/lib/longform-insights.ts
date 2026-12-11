// Local editorial revisions for older notes. Exact matches leave other passages untouched.
const revisions: Record<string, string> = {
  "我读经典时常默认“伟大目标”驱动人物，斯密的视角提醒我留意平凡职业与社会比较如何同样催生巨大努力。": "阅读经典时，容易默认“伟大目标”驱动人物。斯密的视角提示读者留意：平凡职业与社会比较也能催生巨大努力。",
  "这也提示我：不必急着把每位思想家方法化，保留其偶然与实用，可能更接近其真正贡献。": "不必急着把每位思想家方法化，保留其偶然与实用，可能更接近其真正贡献。",
  "Reading classics, I often assume grand goals drive characters; Smith's lens reminds me that ordinary professions and social comparison also generate great exertion.": "When reading classics, it is easy to assume grand goals drive characters. Smith's lens highlights how ordinary professions and social comparison also generate great exertion.",
  "It also reminds me not to methodize every thinker too quickly—preserving contingency and pragmatism may get closer to their real contribution.": "Avoid turning every thinker into a method too quickly; preserving contingency and pragmatism may get closer to their real contribution.",
  "我更倾向把文章读作“按阶段使用工具”的框架：先用设备建立底线习惯，再逐步交还给体感和目标。": "可以把文章读作“按阶段使用工具”的框架：先用设备建立底线习惯，再逐步交还给体感和目标。",
  "对偏执倾向的自我提醒是：指标是提问的起点，不是结论；当追踪开始挤占睡眠和社交时，它已在损害它声称优化的东西。": "对于偏执倾向，值得记住：指标是提问的起点，不是结论；当追踪开始挤占睡眠和社交时，它已在损害它声称优化的东西。",
  "I read the piece as a stage-based tool framework: use devices to build baseline habits, then hand control back to feel and goals.": "The piece can be read as a stage-based tool framework: use devices to build baseline habits, then hand control back to feel and goals.",
  "My reminder for obsessive leanings: a metric starts a question, it is not a verdict—once tracking crowds out sleep and friendship, it harms what it claims to optimize.": "For obsessive leanings, a metric starts a question rather than delivering a verdict. Once tracking crowds out sleep and friendship, it harms what it claims to optimize.",
  "面对流畅答案时养成的习惯，是先问数据来源与遗漏，再问它回答的是不是我想解决的问题。": "面对流畅答案时，可以养成这样的习惯：先问数据来源与遗漏，再问它是否回答了真正需要解决的问题。",
  "对个人学习而言，这提醒我们训练“区分发现与推测”的习惯：看到跨领域类推时，先问它依据的是数据还是类比，再决定信任程度。": "对个人学习而言，可以训练“区分发现与推测”的习惯：看到跨领域类推时，先问它依据的是数据还是类比，再决定信任程度。",
  "我读完这段对话最受触动的是：与其追问世界为何如此，不如先检查自己在其中做了什么。": "这段对话带来的启发是：与其追问世界为何如此，不如先检查自己在其中做了什么。",
  "这提醒我在阅读经典时不必急于判定对错，而应看它能否改变我观察处境的角度。": "阅读经典时不必急于判定对错，可以先看它能否提供观察处境的新角度。",
  "What struck me most is the shift from asking why the world is this way to checking what I am doing within it.": "The conversation suggests a shift from asking why the world is this way to checking one's own actions within it.",
  "It is a reminder to read classics not to judge them quickly but to see whether they change the angle from which I view my situation.": "When reading classics, consider whether they offer a new angle on the reader's situation before rushing to judge them.",
  "学习者可把这四象限当作自检表：我的 AI 用法只是提速，还是在改变协作方式？": "学习者可把这四象限当作自检表：当前的 AI 用法只是提速，还是在改变协作方式？",
  "Learners can use the four quadrants as a checklist: is my AI use just speed, or is it changing how we collaborate?": "Learners can use the four quadrants as a checklist: does their AI use only increase speed, or does it change collaboration?",
  "作为读者，我学到的是先界定「在和什么比」，再谈「我们更好」；否则最好的差异化也可能对着错误的比较靶子说了空话。": "先界定「在和什么比」，再谈产品的优势；否则最好的差异化也可能对着错误的比较靶子说了空话。",
  "What I take away: define what you are being compared against before claiming to be better, or even strong differentiation addresses the wrong target.": "Define what the product is being compared against before claiming it is better, or even strong differentiation addresses the wrong target.",
};

export function longformInsight(text: string) {
  return revisions[text] ?? text;
}
