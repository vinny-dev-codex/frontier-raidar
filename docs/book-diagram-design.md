# 书籍图形设计规则

七类书的默认结构见 src/lib/book-diagram-policy.ts。分类决定阅读问题与主图语法，混合题材按主要论证选择主类，其他视角作为补充图。分类不能代替逐本判断。

| 类型 | 首选表达 | 必须保留 |
| --- | --- | --- |
| 文学小说 | 人物关系 flowchart，叙事时序 timeline，主题 mindmap | 故事时间与叙述时间、冲突、视角、意象；剧透范围 |
| 历史与传记 | timeline，时期重叠 gantt，因果 flowchart | 可核实日期、转折点、人物选择与环境约束 |
| 哲学与宗教 | 论证 flowchart，概念谱系 mindmap | 问题、定义、前提、推论、反对意见、不同立场 |
| 社会科学 | 机制 flowchart，主体交互 sequenceDiagram | 主体、激励、制度、反馈、证据性质、边界条件 |
| 自然科学与科普 | 机制 flowchart，尺度 mindmap，过程 sequenceDiagram | 对象、层级、作用机制、实验与观测、适用范围 |
| 商业与管理 | 决策 flowchart，行动 gantt | 选择、资源、约束、指标、反馈、案例适用条件 |
| 自我提升与心理励志 | 行为循环 flowchart，实践路径 flowchart | 身份、方法作用点、阻碍、实践、复盘与调整 |

## 内容组织与呈现

1. 先提出能被本书回答的阅读问题，再选择图形。目录只是一种证据，不能自动变成主干。
2. 总览只显示关键概念与关键联系。节点尽量使用短词组。长解释、例子和来源放到下一层。
3. 一条箭头表达一种关系。先后、因果、依赖、对照、预测必须区别。虚线的含义在当前图中唯一且明确。
4. 单图阅读负担过重时拆为概念总览与具体机制，避免把几十个节点缩到无法阅读。
5. 主干使用Mermaid flowchart自动布局，标题与来源由网页承载。历史书采用真实timeline，不能用一条普通流程线假装时间轴。
6. Mermaid提供布局与SVG。展开折叠由React状态重建可见图定义。交互节点支持键盘、缩放、拖移和适配视口。
7. 网站既有字体、灰白背景、深浅灰层级优先。形状、线型、标题传达语义，不机械照搬外部配色或emoji。
8. 每张图在浏览器验证实际渲染、展开、折叠、文本裁切、键盘操作与来源链接。语法检查不能代替视觉检查。

## 本轮两本书

- Atomic Habits归入自我提升与心理励志。主图围绕身份—系统—四步习惯循环—累积—复盘，另有四大法则的实践视图。方法必须连接到提示、渴望、行动、奖励对应环节。
- 5000天后的世界归入社会科学，辅以科技科普视角。主图分清技术支撑、镜像世界、经济与组织变化及选择；补充平台演进图显示网页、社交与空间平台的比较。未来阶段是作者预测，不能赋予未经证实的年份。
- 本轮没有两本书的全文文件，以作者公开摘录、作者官网和出版社提供的目录为依据，不生成伪造页码。
- 修正旧图的第五、六章定位。中信版第五章为“倾听科技洞见未来”，第六章为“创新与成功的困境”。

## 资料阅读与取舍

- [galiacheng/mindmap-skills](https://github.com/galiacheng/mindmap-skills)，读取skills/mindmap/SKILL.md。采纳结构化来源遵循原结构、非结构化材料重新归纳、短标签和渐进展开。用户已指定Mermaid，不采用Markmap渲染。
- [0x-man/mindmap-skill](https://github.com/0x-man/mindmap-skill)，读取README与references/mindmap-best-practices.md。采纳层级、源头定位、可按内容选择布局和防止节点文字过密。不采纳缺乏原始研究支持的记忆提升百分比与“灰度必然损失效用”的断言。
- [f-labs-io/agent-html-skills](https://github.com/f-labs-io/agent-html-skills)，读取README与plugins/html-skills/skills/html-mind-map/SKILL.md。采纳可操作画布与围绕任务的工具栏。其Claude回传监听器不属于本站需求。
- [SpillwaveSolutions/design-doc-mermaid](https://github.com/SpillwaveSolutions/design-doc-mermaid)，读取SKILL.md。采纳按语义路由图形、先概览后细节、验证可读性。不复制软件架构模板和外部品牌配色。
- [aievolutionpl/agent-design-taste](https://github.com/aievolutionpl/agent-design-taste)，读取SKILL.md。采纳先理解读者任务、适配已有设计系统、浏览器检查与削减装饰。保留网站的视觉基线。
- [pm-skills Mermaid style guide](https://github.com/product-on-purpose/pm-skills/blob/main/site/src/content/docs/reference/mermaid-style-guide.md)，采纳图形选择表、主题变量与局部语义类的分层。原项目六阶段色板不适用于书籍内容。
- [qinyan Mermaid style guide](https://github.com/LeonChaoX/qinyan-academic-skills/blob/main/skills/03-学术演示与可视化/markdown-mermaid-writing/references/mermaid_style_guide.md)，读取原始文本。采纳简单图保持扁平、复杂图分层、语义ID和无障碍说明。其GitHub自动主题规则不限制本站统一主题。
- [DeepDiagram](https://github.com/LingyiChen-AI/DeepDiagram)，原链接twwch/DeepDiagram已重定向。读取README。采纳Mermaid画布适配、缩放拖移和SVG导出思路，不引入整套后端。
- [Mermaid flowchart](https://mermaid.js.org/syntax/flowchart.html)、[timeline](https://mermaid.js.org/syntax/timeline.html)、[API usage](https://mermaid.js.org/config/usage.html)、[theming](https://mermaid.js.org/config/theming.html)。核对当前接口、线型、主题变量与语法。使用本地安装的Mermaid，不依赖外部CDN。
