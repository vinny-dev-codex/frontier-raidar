import {readFile,writeFile,readdir} from "node:fs/promises";
async function main(){
  const p="src/data/protocols-map.json";
  const g=JSON.parse(await readFile(p,"utf8"));
  g.question=["行为如何通过生理机制影响健康与表现？","How do behaviors shape health and performance?"];
  g.structure=["按本次提供的英文PDF阅读。正文依次为导言、睡眠、运动、压力控制、营养、光、专注与动机及学习、个人成长七章；后附参考文献和索引。图中页码均为本文件的PDF页序。","Based on the supplied English PDF. Introduction followed by seven chapters on sleep, exercise, stress control, nutrition, light, focus/motivation/learning, and personal growth, then references and index. Locators use PDF page order."];
  const all:{unit:string;anchor:string;qualification:string}[]=[];
  for(const f of (await readdir("E:/AI/Codex/ReadingPrototype/protocols/analysis")).filter(f=>f.endsWith(".json"))){
    const n=JSON.parse(await readFile("E:/AI/Codex/ReadingPrototype/protocols/analysis/"+f,"utf8"));
    all.push(...n.concepts.filter((c:{verified:boolean})=>c.verified));
  }
  const configs=[
    ["33","醒后见光与时钟","Morning light and timing","作者把醒后户外见光列为睡眠章节首项，用光照为昼夜节律提供时间线索。","The author starts with outdoor light after waking as a time cue for circadian rhythms."],
    ["70","睡眠结构与阶段","Sleep architecture","本章区分NREM与REM及其夜间循环，解释总时长之外，睡眠结构为何同样重要。","The chapter distinguishes NREM and REM cycles to discuss sleep architecture alongside total duration."],
    ["82","体温与入睡","Temperature and sleep onset","作者把核心体温变化与入睡联系起来，再由此讨论环境和体表散热。","The author connects core-temperature changes with sleep onset, then discusses the environment and heat loss."],
    ["97","NSDR与清醒休息","NSDR and waking rest","作者将NSDR描述为保持清醒的引导式深度放松，并讨论注意移动、呼吸和压力调节。","The author describes NSDR as guided relaxation while awake, linking attention, breathing and stress regulation."],
    ["115","咖啡因与证据边界","Caffeine and evidence","作者提出调整咖啡因摄入时机的设想，同时明确其中一项延迟晨间咖啡因建议缺乏临床试验支持。","The author proposes changing caffeine timing while explicitly noting a lack of clinical trials for delaying morning caffeine."],
    ["128","光照与内容刺激","Light and stimulation","作者将睡前屏幕的影响拆成光照与互动内容的唤醒作用，提醒阅读时辨别两种路径。","The author separates screen light from the arousal of interactive content, offering two mechanisms to follow."],
  ];
  const sleep=g.topics.find((t:{id:string})=>t.id==="sleep");
  sleep.relation=["节律、睡眠结构与恢复","Timing, sleep architecture and recovery"];
  sleep.details=configs.map(([unitId,zh,en,summaryZh,summaryEn])=>{
    const c=all.find(c=>String(c.unit)===unitId);
    if(!c)throw Error("Missing verified sleep evidence "+unitId);
    return {label:[zh,en],summary:[summaryZh,summaryEn],unitId,anchor:c.anchor,nuance:[c.qualification,"Read in the context of the author's proposal and the limitations discussed in this passage."],locator:["PDF 第 "+unitId+" 页","PDF page "+unitId]};
  });
  g.edges=g.edges.filter((e:{label:string[]})=>!["个人经验与临床建议","补充剂只能辅助"].includes(e.label[0]));
  const relations:Record<string,string[]> = {
    sleep:["昼夜节律 · 睡眠结构","Circadian timing · sleep architecture"],
    exercise:["刺激 → 恢复 → 适应","Stimulus → recovery → adaptation"],
    stress:["觉醒强度 · 恢复能力","Arousal · capacity to recover"],
    nutrition:["能量收支 · 营养质量","Energy balance · nutritional quality"],
    light:["类型 × 强度 × 时长 × 时机","Type × intensity × duration × timing"],
    focus:["注意 → 练习 → 休息巩固","Attention → practice → consolidation"],
    growth:["自我观察 · 情绪 · 人际","Self-observation · emotions · relationships"],
  };
  for(const t of g.topics)if(relations[t.id])t.relation=relations[t.id];
  for(const e of g.edges){e.explanation[0]=e.explanation[0].replace(/见单元/g,"见PDF页");e.explanation[1]=e.explanation[1].replace(/units? (?=\d)/gi,"PDF pages ");}
  const cold=g.edges.find((e:{label:string[]})=>e.label[0]==="冷暴露同样用于专注");
  if(cold){cold.from="stress";cold.to="focus";cold.label=["冷暴露跨章出现","Cold exposure across chapters"];}
  g.coverage.anchors=g.topics.reduce((sum:number,t:{details:unknown[]})=>sum+t.details.length,0);
  await writeFile(p,JSON.stringify(g,null,2));
  const dpath="src/data/disquiet-map.json",d=JSON.parse(await readFile(dpath,"utf8"));
  d.question=["片断如何呈现一个流动而矛盾的自我？","How do fragments portray a shifting, contradictory self?"];
  d.structure=["本次提供的是上海文艺出版社韩少功译本。先由原序引入索阿雷斯，再以155篇片断展开，最后是译后记。小标题部分由译者拟定；图中主题是导读归纳，篇名定位遵循本文件。","The supplied edition is Han Shaogong's translation for Shanghai Literature & Art Publishing House: fictional preface, 155 fragments, then translator's afterword. Some headings were supplied by the translator. The thematic clusters are a reading synthesis, with locators following this file."];
  await writeFile(dpath,JSON.stringify(d,null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
