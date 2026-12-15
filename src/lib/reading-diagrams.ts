import type { BookDiagramCategory } from "./book-diagram-policy";
import { COMPACT_NETWORK_LAYOUT, NETWORK_CLASSES, compactEdgeLabels, feedbackLink, relationLines, topicLines, type ReadingTopic, type Relation } from "./reading-network";
type Pair = [string,string];
type Branch = { label:Pair; details:Pair[] };
export type ReadingDiagram = {
  category:BookDiagramCategory;
  views:Pair[];
  sources:{label:Pair;url:string}[];
  branches:Record<string,Branch>;
};
const branch=(label:Pair,details:Pair[]):Branch=>({label,details});
export const HABITS_DIAGRAM:ReadingDiagram={
  category:"self",views:[["全书框架","Book framework"],["实践方法","Methods"]],
  sources:[
    {label:["作者摘录 · 四步循环与四大法则","Author excerpt · habit loop"],url:"https://jamesclear.com/three-steps-habit-change"},
    {label:["作者摘录 · 身份认同","Author excerpt · identity"],url:"https://jamesclear.com/identity-based-habits"},
    {label:["作者摘录 · 目标与系统","Author excerpt · goals and systems"],url:"https://jamesclear.com/goals-systems"}
  ],
  branches:{
    habit:branch(["习惯循环","Habit loop"],[["反馈强化","Feedback reinforces behavior"]]),
    identity:branch(["身份认同","Identity"],[["身份优先","Identity first"],["行动举证","Actions as evidence"],["保持身份弹性","Keep identity flexible"]]),
    system:branch(["日常系统","Daily systems"],[["系统优先","Systems over goals"],["环境设计","Environment design"]]),
    cue:branch(["提示","Cue"],[["习惯记分卡","Habit scorecard"],["执行意图","Implementation intention"],["习惯叠加","Habit stacking"]]),
    craving:branch(["渴望","Craving"],[["诱惑捆绑","Temptation bundling"],["群体规范","Group norms"],["重述收益","Reframe benefits"]]),
    response:branch(["行动","Response"],[["减少阻力","Reduce friction"],["两分钟法则","Two-minute rule"],["重复练习","Repeat first"]]),
    reward:branch(["奖励","Reward"],[["即时满足","Immediate satisfaction"],["习惯追踪","Habit tracking"],["恢复节奏","Never miss twice"]]),
    compound:branch(["习惯复利","Compounding"],[["微小累积","Small gains"],["回报滞后","Delayed results"]]),
    review:branch(["复盘","Review"],[["适度难度","Manageable difficulty"],["定期复盘","Regular review"],["开放身份","Keep identity adaptable"]]),
  }
};
export const FUTURE_DIAGRAM:ReadingDiagram={
  category:"social",views:[["技术与社会","Technology and society"],["平台演进","Platform evolution"]],
  sources:[
    {label:["中信出版社提供的目录与简介","Publisher contents and synopsis"],url:"https://read.douban.com/ebook/430213585/"},
    {label:["凯文·凯利 · 本书介绍","Kevin Kelly · about this book"],url:"https://kk.org/books/the-next-5000-days"},
  ],
  branches:{
    ai:branch(["人工智能","Artificial intelligence"],[["多种专用智能","Many specialized intelligences"],["进入产业流程","Into industry workflows"],["人机互补","Human–AI complementarity"]]),
    ar:branch(["增强现实","Augmented reality"],[["信息叠加现实","Information in physical context"],["空间交互界面","Spatial interface"]]),
    mirror:branch(["镜像世界","Mirrorworld"],[["现实与数字映射","Physical–digital mapping"],["共享空间模型","Shared spatial models"],["空间平台","Spatial platform"]]),
    work:branch(["协作方式","Collaboration"],[["大规模协作","Mass collaboration"],["工作游戏融合","Work and play blend"]]),
    economy:branch(["数字经济","Digital economy"],[["AI产业升级","AI and industry"],["平台力量重组","Platform power shifts"],["网络规模效应","Network effects"]]),
    industry:branch(["产业重塑","Industry transformation"],[["交通与能源","Transport and energy"],["教育新形态","New education"]]),
    geography:branch(["亚洲与城市","Asia and cities"],[["亚洲崛起","Asia's rise"],["科技地理","Tech geography"]]),
    innovation:branch(["洞见与创新","Insight and innovation"],[["倾听科技","Listening to technology"],["长期探索","Long-term exploration"],["成功的困境","The dilemma of success"]]),
    choice:branch(["拓宽选择","Expanding choice"],[["技术拓宽选择","Technology expands choices"],["谁获新选择","Who gains access?"]]),
  }
};

export const HABIT_LINKS: Relation[] = [
  ["identity_1","response",["由行动验证","demonstrated by action"],"association"],
  ["identity_2","review",["在复盘中修正","revised through review"],"association"],
  ["system_0","compound",["让进步累积","lets progress accumulate"]],
  ["system_1","cue",["布置提示","places cues"]],
  ["habit_0","reward",["由奖励强化","reinforced by reward"],"association"],
  ["cue_1","response",["预先约定行动","plans the response"]],
  ["cue_2","system",["嵌入既有日程","fits into routine"],"association"],
  ["craving_0","reward",["把愉悦与行动配对","pairs action with pleasure"]],
  ["craving_1","identity",["塑造归属感","shapes belonging"]],
  ["response_1","cue",["降低启动门槛","makes a cue easier to act on"],"association"],
  ["response_2","compound",["积累小成果","builds small gains"]],
  ["reward_1","review",["留下复盘记录","records progress for review"]],
  ["reward_2","system",["恢复日常节奏","restores the routine"]],
  ["compound_0","response",["来自重复行动","comes from repeated action"],"association"],
  ["review_2","identity",["松动身份标签","loosens identity labels"]],
];

export const METHOD_LINKS: Relation[] = [
  ["cue_2","response",["把行动接到旧习惯后","attaches action to an existing habit"]],
  ["craving_2","cue",["重解读提示所承诺的收益","reframes the cue’s benefits"],"association"],
  ["response_0","cue",["让提示更容易转为行动","makes cues easier to act on"],"association"],
  ["response_2","reward",["重复建立行动与奖励的联结","repetition links action and reward"]],
  ["reward_1","cue",["记录也可提醒下一次行动","a log can prompt the next action"]],
  ["cue_inverse","craving",["减少触发渴望的机会","reduces craving triggers"]],
  ["response_inverse","cue",["阻断提示到行动的路径","breaks the path from cue to action"],"association"],
];

export const FUTURE_LINKS: Relation[] = [
  ["ai_0","industry",["应用于不同专业领域","applied across domains"],"forecast"],
  ["ai_1","economy",["推动产业升级","drives industry shifts"],"forecast"],
  ["ai_2","work",["重分协作任务","redistributes tasks"],"forecast"],
  ["ar_0","mirror",["把数字信息带入现场","brings data into physical space"]],
  ["ar_1","work",["支持现场协作","supports on-site collaboration"],"forecast"],
  ["mirror_1","work",["共享协作场景","provides shared workspaces"],"forecast"],
  ["mirror_2","economy",["形成平台机会","creates platform opportunities"],"forecast"],
  ["work_0","mirror",["利用共享模型","uses shared models"],"forecast"],
  ["economy_0","industry",["改变行业流程","changes industry workflows"],"forecast"],
  ["economy_1","choice",["影响参与机会","affects access"],"forecast"],
  ["economy_2","work",["扩大连接规模","extends the scale of collaboration"],"forecast"],
  ["industry_1","work",["改变学习与协作场景","changes learning and collaboration"],"forecast"],
  ["geography_1","economy",["影响技术扩散","shapes diffusion"],"association"],
  ["innovation_0","choice",["辨识新选项","identifies new options"]],
  ["choice_1","economy",["取决于访问与控制权","depends on access and control"],"association"],
];

const METHOD_TOPICS = {
  cue: [["显而易见", "Make it obvious"], ["隐藏提示", "Hide the cue"]],
  craving: [["有吸引力", "Make it attractive"], ["降低吸引力", "Reduce appeal"]],
  response: [["简便易行", "Make it easy"], ["增加阻力", "Add friction"]],
  reward: [["令人满足", "Make it satisfying"], ["减弱奖励", "Remove the payoff"]],
};

export function readingTopics(atomic: boolean, view: number, lang: 0 | 1): ReadingTopic[] {
  if (!atomic && view === 1) return [];
  const branches = atomic ? HABITS_DIAGRAM.branches : FUTURE_DIAGRAM.branches;
  const ids = atomic && view === 1 ? Object.keys(METHOD_TOPICS) : Object.keys(branches);
  return ids.map((id) => {
    const branch = branches[id];
    const method = atomic && view === 1 ? METHOD_TOPICS[id as keyof typeof METHOD_TOPICS] : undefined;
    const details = branch.details.map((detail, index) => ({ id: `${id}_${index}`, label: detail[lang] }));
    if (method) details.push({ id: id + "_inverse", label: method[1][lang] });
    return { id, title: branch.label[lang], details, subtitle: method?.[0][lang], rounded: id === "mirror" };
  });
}

export function createReadingDiagram(atomic:boolean,view:number,lang:0|1,open:Set<string>,compact=false){
  const text=(zh:string,en:string)=>lang?en:zh;
  const lines:string[]=[];
  const quote=(s:string)=>'"'+s.replace(/"/g,"&quot;")+'"';
  if(!atomic&&view===1){
    return `timeline
      title ${text("连接对象的演进","What platforms connect")}
      ${text("网页平台","Web platform")} : ${text("连接页面与信息","Pages and information")} : ${text("搜索与链接","Search and links")}
      ${text("社交平台","Social platform")} : ${text("连接人与关系","People and relationships")} : ${text("社交网络与规模效应","Social networks")}
      ${text("空间平台（作者预测）","Spatial platform (forecast)")} : ${text("连接物理世界与数字模型","Physical world and digital models")} : ${text("增强现实与镜像世界","AR and mirrorworld")}
    `;
  }
  if (compact || open.size) lines.push(...COMPACT_NETWORK_LAYOUT);
  lines.push(!compact && atomic && view === 1 ? "flowchart LR" : "flowchart TB");
  lines.push(`accTitle: ${atomic?"Atomic Habits":"The Next 5000 Days"}`);
  lines.push(`accDescr: ${text(atomic?"身份、系统与习惯循环的联系；带加号的节点可展开具体方法。":"技术支撑、平台与社会影响的联系；作者预测已用文字标注。",atomic?"Identity, systems, the habit loop and practice. Plus nodes expand.":"Technology, platforms and society. Forecasts are labelled.")}`);
  const topics = readingTopics(atomic, view, lang);
  lines.push(...topics.flatMap((topic) => topicLines(topic, open.has(topic.id), lang)));
  if(atomic){
    if(view===0){
      lines.push(`identity ---|${quote(text("指引","guides"))}| system ---|${quote(text("塑造","shapes"))}| habit ---|${quote(text("重复积累","repetition"))}| compound`);
      lines.push(feedbackLink("habit", "identity", text("习惯强化身份", "habits reinforce identity")));
      lines.push(feedbackLink("compound", "review", text("检查积累", "reviews progress")));
      lines.push(feedbackLink("review", "system", text("调整系统", "adjusts the system")));
    }
    lines.push(`cue ---|${quote(text("引发","triggers"))}| craving ---|${quote(text("驱动","motivates"))}| response ---|${quote(text("带来","produces"))}| reward`);
    lines.push(feedbackLink("reward", "cue", text("强化提示联想", "reinforces the cue")));
    if(view===0){
      lines.push(feedbackLink("habit", "cue", text("从提示启动", "starts with a cue")));
    }
  }else{
    lines.push(`ai ---|${quote(text("智能能力","intelligence"))}| mirror`,`ar ---|${quote(text("空间交互","spatial interaction"))}| mirror`);
    lines.push(`mirror ---|${quote(text("预测","forecast"))}| work`,`mirror ---|${quote(text("预测","forecast"))}| economy`,`economy ---|${quote(text("预测","forecast"))}| industry`);
    lines.push(`industry ---|${quote(text("预测新机会","forecast opportunities"))}| choice`);
    lines.push(`geography ---|${quote(text("地理背景","geographic context"))}| economy`);
    lines.push(`innovation ---|${quote(text("探索与判断","explore and judge"))}| choice`);
    lines.push(`work ---|${quote(text("重组行业协作","reorganizes industry collaboration"))}| industry`);
  }
  lines.push("classDef default fill:#f5f5f6,stroke:#8b8b94,color:#292930,stroke-width:1px");
  lines.push(...NETWORK_CLASSES);
  const source = lines.join("\n");
  return compact ? compactEdgeLabels(source, lang) : source;
}

import protocolsData from "@/data/protocols-deepseek-diagram.json";
export type ProtocolsBranch = { id:string; label:Pair; mermaid:[string,string]; evidence:{unitId:string;anchor:string}[] };
export const PROTOCOLS_DIAGRAM:{
  category:BookDiagramCategory;
  views:Pair[];
  overview:[string,string];
  branches:ProtocolsBranch[];
} = {
  category:"self",
  views:[["昼夜节律与行为调节","Rhythms and behavior"]],
  overview:protocolsData.overview as [string,string],
  branches:protocolsData.branches as ProtocolsBranch[],
};

export const PROTOCOL_LINKS: Relation[] = [
  ["p_light","p_sleep",["校准昼夜节律","entrains circadian timing"]],
  ["p_light","p_focus",["影响警觉","affects alertness"]],
  ["p_sleep","p_focus",["支持记忆巩固","supports memory consolidation"]],
  ["p_stress","p_sleep",["影响入睡与恢复","affects sleep and recovery"],"association"],
  ["p_exercise","p_stress",["改变压力反应","changes the stress response"],"feedback"],
  ["p_nutrition","p_exercise",["提供能量与蛋白质","supplies energy and protein"]],
  ["p_focus","p_growth",["支持有意识的练习","supports deliberate practice"]],
  ["p_sleep_morning_light","p_light",["是昼夜时间信号","acts as a timing cue"],"association"],
  ["p_sleep_scn","p_light",["接收光信号","receives light signals"],"association"],
  ["p_sleep_rem","p_stress",["关联情绪调节与恢复","relates to emotion and recovery"],"association"],
  ["p_exercise_plasticity","p_focus",["支持学习","supports learning"]],
  ["p_exercise_cardio","p_stress",["训练生理唤醒反应","trains arousal response"]],
  ["p_exercise_resistance","p_nutrition",["依赖恢复营养","depends on nutrition for recovery"],"association"],
  ["p_stress_threshold","p_exercise",["可经身体训练调节","can adapt with physical training"],"association"],
  ["p_stress_nsdr","p_sleep",["同属恢复议题","shares a role in recovery"],"association"],
  ["p_nutrition_protein","p_exercise",["提供肌肉修复原料","supplies building blocks for recovery"]],
  ["p_light_morning","p_sleep",["发送起始信号","signals the start of the day"]],
  ["p_light_night","p_sleep",["减少夜间光干扰","reduces nighttime light disruption"]],
  ["p_focus_alert_calm","p_stress",["依赖唤醒调节","depends on arousal regulation"],"association"],
  ["p_focus_errors","p_growth",["为练习提供反馈","provides practice feedback"]],
  ["p_focus_phone","p_growth",["减少任务切换","reduces task switching"]],
  ["p_growth_present","p_focus",["把注意拉回当下","returns attention to the present"]],
  ["p_growth_switch","p_focus",["消耗注意资源","costs attention"]],
];

export function protocolTopics(lang: 0 | 1): ReadingTopic[] {
  return PROTOCOLS_DIAGRAM.branches.map(({ id, label, mermaid }) => ({
    id,
    title: label[lang],
    rounded: true,
    details: Array.from(mermaid[lang].matchAll(/(?:-->|---)\s+(\w+)\s*[[(]"([^"\n]+)"/g),
      ([, id, label]) => ({ id, label })),
  }));
}

export function createProtocolsDiagram(lang:0|1,open:Set<string>,compact=false){
  const topics = protocolTopics(lang);
  const lines = ["flowchart TB", "accTitle: Protocols"];
  if (compact || open.size) lines.unshift(...COMPACT_NETWORK_LAYOUT);
  const topicIds = new Set(topics.map(({ id }) => id));
  for (const topic of topics) lines.push(...topicLines(topic, open.has(topic.id), lang));
  const source = [...lines, ...relationLines(PROTOCOL_LINKS, lang, topicIds), ...NETWORK_CLASSES].join("\n");
  return compact ? compactEdgeLabels(source, lang) : source;
}
