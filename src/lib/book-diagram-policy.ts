export const BOOK_DIAGRAM_POLICIES = {
  fiction: { label: ["文学小说", "Fiction"], primary: "flowchart", structure: "人物关系、叙事顺序、冲突与主题意象", checks: "区分故事时间与叙述时间，标记剧透；片断体作品不强加情节线。" },
  history: { label: ["历史与传记", "History and biography"], primary: "timeline", structure: "时间线、转折事件、人物选择与时代背景", checks: "日期来自原文；区分先后与因果，必要时用gantt显示重叠时期。" },
  philosophy: { label: ["哲学与宗教", "Philosophy and religion"], primary: "flowchart", structure: "核心问题、前提、论证、反驳与思想谱系", checks: "箭头说明推论或反驳；区分作者观点、引述立场与信仰命题。" },
  social: { label: ["社会科学", "Social sciences"], primary: "flowchart", structure: "主体、制度、机制、结果、反馈与边界条件", checks: "区分因果、相关和预测；预测用虚线并注明其身份。" },
  science: { label: ["自然科学与科普", "Science"], primary: "flowchart", structure: "对象尺度、机制、证据、实验与适用范围", checks: "机制图与证据层分开；保留关键条件和不确定性。" },
  business: { label: ["商业与管理", "Business and management"], primary: "flowchart", structure: "决策问题、资源约束、行动路径、指标和反馈", checks: "用决策菱形表达真实分支；区分案例、原则与外推。" },
  self: { label: ["自我提升与心理励志", "Self-development"], primary: "flowchart", structure: "目标与身份、行为循环、行动方法、阻碍和复盘", checks: "把方法接回其作用环节；避免把同一套步骤泛化为普遍定律。" },
} as const;
export type BookDiagramCategory = keyof typeof BOOK_DIAGRAM_POLICIES;
