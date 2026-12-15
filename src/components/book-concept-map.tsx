"use client";

import { useId, useState } from "react";
import styles from "./book-concept-map.module.css";

type Pair = [string, string];
type Topic = { title: Pair; relation: Pair; details: Pair[] };
const topic = (title: Pair, relation: Pair, details: Pair[]): Topic => ({title, relation, details});
const atomic = [
  topic(["提示", "Cue"], ["让它显而易见", "Make it obvious"], [
    ["习惯记分卡 · 发现自动行为", "Habit scorecard · notice routines"],
    ["执行意图 · 明确时间地点", "Implementation intention · when and where"],
    ["习惯叠加 · 接在旧动作之后", "Habit stacking · after an existing routine"]]),
  topic(["渴望", "Craving"], ["让它有吸引力", "Make it attractive"], [
    ["诱惑捆绑 · 想做与该做配对", "Temptation bundling · pair want with need"],
    ["群体规范 · 加入认同的群体", "Social norms · join a supportive group"],
    ["重新解读 · 关注行为的收益", "Reframing · notice the benefits"]]),
  topic(["行动", "Response"], ["让它简便易行", "Make it easy"], [
    ["环境设计 · 减少行动阻力", "Environment design · reduce friction"],
    ["两分钟法则 · 缩小开始动作", "Two-minute rule · shrink the start"],
    ["重复练习 · 熟练先于完美", "Repetition · practice before perfection"]]),
  topic(["奖励", "Reward"], ["让它令人满足", "Make it satisfying"], [
    ["即时反馈 · 弥补延迟收益", "Immediate feedback · bridge delayed gains"],
    ["习惯追踪 · 看见连续积累", "Habit tracking · make progress visible"],
    ["恢复节奏 · 不连续错过两次", "Recovery · never miss twice"]]),
  topic(["身份认同", "Identity"], ["行动提供证据", "Actions provide evidence"], [
    ["身份 → 过程 → 结果", "Identity → process → outcome"],
    ["每次重复 · 为理想身份投票", "Each repetition · a vote for your identity"],
    ["证据累积 · 更新自我信念", "Accumulated evidence · update self-belief"]]),
  topic(["系统与复利", "Systems and compounding"], ["长期重复放大结果", "Repetition compounds results"], [
    ["目标确定方向 · 系统决定过程", "Goals set direction · systems shape practice"],
    ["潜能积蓄 · 回报可能延迟", "Latent potential · results can be delayed"],
    ["定期复盘 · 防止熟练变僵化", "Review · keep mastery adaptable"]]),
];
const future = [
  topic(["镜像世界", "Mirrorworld"], ["第一章 · 协作方式", "Chapter 1 · collaboration"], [
    ["现实空间 ↔ 数字模型", "Physical places ↔ digital models"],
    ["增强现实 · 信息进入现场", "Augmented reality · information in context"],
    ["共享空间 · 大规模远程协作", "Shared spaces · remote collaboration"]]),
  topic(["数字经济", "Digital economy"], ["第二章 · 平台演进", "Chapter 2 · platforms"], [
    ["AI化 · 新一轮产业革命", "AI adoption · another industrial shift"],
    ["后GAFA · 下一代平台", "After GAFA · next-generation platforms"],
    ["平台更替 · 重组力量与财富", "Platform change · redistribute power"]]),
  topic(["产业重塑", "Industry transformation"], ["第三章 · 应用领域", "Chapter 3 · applications"], [
    ["食品与交通 · 生产和流动", "Food and transport · production and movement"],
    ["财富与能源 · 资源配置", "Wealth and energy · resource allocation"],
    ["教育 · 学习方式改变", "Education · changing how people learn"]]),
  topic(["亚洲与城市", "Asia and cities"], ["第四章 · 科技地理", "Chapter 4 · geography"], [
    ["中国与印度 · 亚洲的兴起", "China and India · Asia's rise"],
    ["城市网络 · 科技扩散的场所", "City networks · sites of adoption"],
    ["地缘政治 · 技术与社会相互影响", "Geopolitics · technology meets society"]]),
  topic(["创新困境", "Innovation dilemmas"], ["第五章 · 企业选择", "Chapter 5 · organizations"], [
    ["既有成功 · 新机会的阻力", "Established success · friction for new ideas"],
    ["探索与试错 · 应对不确定性", "Experimentation · face uncertainty"],
    ["长期投入 · 评估新技术", "Long-term investment · assess technology"]]),
  topic(["技术与选择", "Technology and choice"], ["第六章及终章 · 价值判断", "Chapter 6 and closing · values"], [
    ["技术演进 · 观察长期趋势", "Technology evolution · observe long trends"],
    ["新增可能性 · 人类如何选择", "New possibilities · human choices"],
    ["阅读追问 · 谁获益、谁承担成本？", "Reading question · who benefits or pays?"]]),
];

export function BookConceptMap({ title, author, lang, close }: { title: Pair; author: string; lang: 0 | 1; close: () => void }) {
  const isAtomic = author === "James Clear";
  const topics = isAtomic ? atomic : future;
  const [expanded, setExpanded] = useState<Set<number>>(new Set([0, 1]));
  const marker = useId().replace(/:/g, "");
  const toggle = (index: number) => setExpanded(previous => {
    const next = new Set(previous);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });
  const lower = [0,1,2].some(i => expanded.has(i)) ? 490 : 335;
  const height = lower + ([3,4,5].some(i => expanded.has(i)) ? 265 : 100);
  const points = topics.map((_, i) => ({x: 185 + i % 3 * 365, y: i < 3 ? 205 : lower}));
  const edges: [number,number,Pair][] = isAtomic ? [
    [0,1,["引发", "triggers"]], [1,2,["驱动", "motivates"]],
    [3,4,["反馈强化认同", "reinforces"]],
    [4,5,["指引实践", "guides practice"]],
  ] : [
    [0,1,["形成新平台", "creates platforms"]], [1,2,["改变产业组织", "reshapes industries"]],
    [3,4,["改变企业环境", "reshapes context"]], [4,5,["需要价值判断", "requires judgement"]],
  ];
  const edge = (key: string, path: string, label: string, x: number, y: number, cross = false) =>
    <g key={key} className={cross ? styles.cross : undefined}>
      <path d={path} markerEnd={`url(#${marker})`} />
      <text x={x} y={y} textAnchor="middle">{label}</text>
    </g>;
  return <section className={styles.network}>
    <header className={styles.toolbar}>
      <button onClick={close}>← {lang ? "Books" : "书架"}</button>
      <span>{title[lang]} · {author}</span>
      <button onClick={()=>setExpanded(expanded.size === 6 ? new Set() : new Set([0,1,2,3,4,5]))}>{expanded.size === 6 ? (lang ? "Collapse all" : "全部折叠") : (lang ? "Expand all" : "全部展开")}</button>
    </header>
    <div className={styles.viewport}>
      <svg className={styles.canvas} viewBox={`0 0 1100 ${height}`} role="group" aria-label={title[lang]}>
        <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#717179" stroke="none"/></marker></defs>
        {[0,1,2].map(i => edge("root"+i, `M550 88 Q550 128 ${points[i].x} 147 L${points[i].x} 178`, (isAtomic ? (lang ? ["begins with", "involves", "leads to"] : ["从此开始", "包含", "落实为"]) : (lang ? ["imagines", "analyzes", "extends into"] : ["描绘", "分析", "延伸至"]))[i], points[i].x, 136))}
        {edges.map(([a,b,label])=>edge(a+"-"+b,`M${points[a].x+116} ${points[a].y} H${points[b].x-116}`,label[lang],(points[a].x+points[b].x)/2,points[a].y-13))}
        {edge("vertical", isAtomic ? `M69 ${lower} H20 V205 H69` : `M69 205 H20 V${lower} H69`, lang ? (isAtomic ? "reinforces the cue" : "adoption has a geography") : (isAtomic ? "强化提示关联" : "技术落地的地理背景"), 95, lower-47, true)}
        {isAtomic && edge("response-reward", `M915 235 V${lower-40} H185 V${lower-29}`, lang ? "produces a reward" : "带来奖励", 550, lower-49)}
        {edge("vertical2", `M1031 205 H1080 V${lower} H1031`, lang ? (isAtomic ? "practice becomes a system" : "opens new possibilities") : (isAtomic ? "重复沉淀为系统" : "扩展新的可能性"), 987, lower-47, true)}
        <foreignObject x="320" y="18" width="460" height="76"><div className={styles.focus}>{isAtomic ? (lang ? "How do small habits create lasting change?" : "微小习惯如何带来持久改变？") : (lang ? "How might technology reshape the next 5,000 days?" : "未来5000天，技术如何重塑社会？")}</div></foreignObject>
        {topics.map((item,i) => {
          const {x,y}=points[i], open=expanded.has(i);
          return <g key={item.title[1]}>
            <foreignObject x={x-115} y={y-28} width="230" height="58">
              <button className={styles.concept} aria-expanded={open} onClick={()=>toggle(i)}><span>{item.title[lang]}</span><small>{open ? "−" : "+"}</small></button>
            </foreignObject>
            {open && <>
              <path d={`M${x} ${y+30} V${y+64} H${x-110} V${y+198}`} />
              <text x={x+8} y={y+53} className={styles.caption}>{item.relation[lang]}</text>
              {item.details.map((detail,j)=><g key={detail[1]}>
                <path d={`M${x-110} ${y+87+j*53} H${x-86}`} markerEnd={`url(#${marker})`} />
                <foreignObject x={x-80} y={y+67+j*53} width="228" height="43"><div className={styles.detail}>{detail[lang]}</div></foreignObject>
              </g>)}
            </>}
          </g>;
        })}
      </svg>
    </div>
    <footer className={styles.footer}><span>{lang ? "Solid · main structure    Dashed · reading connections" : "实线 · 内容主干　虚线 · 导读关联"}</span><a href={isAtomic ? "https://jamesclear.com/three-steps-habit-change" : "https://read.douban.com/ebook/430213585/"} target="_blank" rel="noreferrer">{lang ? "Source ↗" : "内容来源 ↗"}</a></footer>
  </section>;
}
