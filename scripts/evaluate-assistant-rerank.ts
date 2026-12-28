import { loadLiveSummaries } from "../src/lib/knowledge-items";
import { getPrivateEnv } from "../src/lib/env";

// Public card topics provide a small, manually labeled calibration set.
const cases = [
  { query: "谷歌如何把品味转成可评估指标", relevant: /谷歌究竟是如何持续保持 AI 领先/ },
  { query: "How does Google turn taste into measurable metrics?", relevant: /谷歌究竟是如何持续保持 AI 领先/ },
  { query: "家得宝如何利用供应商融资", relevant: /^家得宝$/ },
  { query: "Why did Home Depot use supplier financing?", relevant: /^家得宝$/ },
  { query: "机会解决方案树如何开展用户访谈", relevant: /机会解决方案树/ },
  { query: "BBC 新闻触达率和信任度如何变化", relevant: /过去十年 BBC 新闻的触达与信任/ },
  { query: "What did the placebo episode say about open-label placebos?", relevant: /为什么安慰剂即使你知道是假的也有效/ },
  { query: "量子纠错中的表面码阈值是多少", relevant: /a^/ },
];

async function main() {
  const env = getPrivateEnv();
  if (!env.DASHSCOPE_API_KEY) throw new Error("DASHSCOPE_API_KEY is required");
  const cards = (await loadLiveSummaries(15000)).filter(card => card.status === "ready");
  const matches = (card: typeof cards[number], pattern: RegExp) => [card.title, card.titleTranslations?.zh, card.titleTranslations?.en].some(title => title && pattern.test(title));
  const positives = cases.flatMap(test => cards.filter(card => matches(card, test.relevant)));
  for (const test of cases.slice(0, -1)) {
    if (!cards.some(card => matches(card, test.relevant))) throw new Error(`Missing labeled positive: ${test.query}`);
  }
  const selected = [...new Map([...positives, ...cards.slice(0, 8)].map(card => [card.id, card])).values()];
  const totals = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map(threshold => ({ threshold, tp: 0, fp: 0, fn: 0 }));
  for (const test of cases) {
    const response = await fetch(new URL("/api/v1/services/rerank/text-rerank/text-rerank", env.DASHSCOPE_BASE_URL), {
      method: "POST", signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${env.DASHSCOPE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "qwen3-rerank", input: { query: test.query, documents: selected.map(card => [card.title, card.summaryZh, card.english?.summary, ...card.tags].filter(Boolean).join(" ").slice(0, 1800)) }, parameters: { top_n: selected.length, return_documents: false } }),
    });
    if (!response.ok) throw new Error(`Rerank failed: ${response.status}`);
    const payload = await response.json() as { output: { results: { index: number; relevance_score: number }[] } };
    const expected = selected.filter(card => matches(card, test.relevant)).length;
    for (const row of totals) {
      const hits = payload.output.results.filter(item => item.relevance_score >= row.threshold);
      const tp = hits.filter(item => selected[item.index] && matches(selected[item.index], test.relevant)).length;
      row.tp += tp; row.fp += hits.length - tp; row.fn += expected - tp;
    }
    console.log(test.query, payload.output.results.slice(0, 3).map(item => ({ title: selected[item.index]?.title, score: item.relevance_score })));
  }
  console.table(totals.map(row => ({ ...row, precision: +(row.tp / Math.max(1, row.tp + row.fp)).toFixed(3), recall: +(row.tp / Math.max(1, row.tp + row.fn)).toFixed(3) })));
  console.log("Small curated pool only. Titles matching the patterns are positives; review labels before changing production thresholds.");
}

void main().catch(error => { console.error(error instanceof Error ? error.message : "Evaluation failed"); process.exitCode = 1; });
