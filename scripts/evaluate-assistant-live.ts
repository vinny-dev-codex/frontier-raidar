// Run against the local Frontier Radar dev server.
export {};

const endpoint = process.env.ASSISTANT_EVAL_URL ?? "http://127.0.0.1:3000/api/assistant/stream";
const google = "48a37e0f-e85b-4324-9b34-271149abc093";
const homeDepot = "36076be8-00c6-4327-8444-593e06292d57";
type Turn = { role: "user" | "assistant"; text: string; sources?: { title: string; url: string }[] };
type Case = { name: string; question: string; cardId?: string; web?: boolean; history?: Turn[]; expectedText: RegExp; expectedSource?: string; skipRelated?: boolean; requireOtherSource?: boolean };
const cases: Case[] = [
  { name: "当前卡片中文", cardId: google, question: "这张卡片如何把品味转成可优化的指标？用两句话回答并引用。", expectedText: /主观|客观/, expectedSource: google, skipRelated: true },
  { name: "当前卡片英文", cardId: homeDepot, question: "How did supplier financing help Home Depot in the early days according to this card? Cite evidence.", expectedText: /supplier|vendor/i, expectedSource: homeDepot, skipRelated: true },
  { name: "跨卡片追问", cardId: google, question: "还有哪些其他知识卡片谈到 AI 时代的品味和判断力？只举一张并引用。", expectedText: /品味|判断力/, requireOtherSource: true },
  { name: "无相关证据", cardId: google, question: "这张卡片给出了品味指标的完整公式和参数吗？请回答有无。", expectedText: /没有|未给|未提|不足|找不到|未能确认|无法确认/, skipRelated: true },
  { name: "读取网页", web: true, question: "阅读 https://supabase.com/docs/guides/ai/hybrid-search ，一句话说明 RRF 怎么融合排名，并给依据。", expectedText: /排名|名次/, expectedSource: "https://supabase.com/docs/guides/ai/hybrid-search", skipRelated: true },
  { name: "断网后追问", history: [
    { role: "user", text: "阅读 Supabase 的混合搜索文档" },
    { role: "assistant", text: "它介绍 RRF 如何融合两路排名。", sources: [{ title: "Supabase hybrid search", url: "https://supabase.com/docs/guides/ai/hybrid-search" }] },
  ], question: "那个网页有说明固定的 k 参数吗？", expectedText: /联网已关闭.*核实/, skipRelated: true },
];

async function evaluate(test: Case) {
  const request = {
    method: "POST", signal: AbortSignal.timeout(120_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cardId: test.cardId, web: test.web ?? false, messages: [...(test.history ?? []), { role: "user", text: test.question }] }),
  };
  // Useful when the development server's loopback port is inaccessible.
  const response = process.env.ASSISTANT_EVAL_IN_PROCESS === "1"
    ? await (await import("../src/app/api/assistant/stream/route")).POST(new Request(endpoint, request))
    : await fetch(endpoint, request);
  if (!response.ok) throw new Error(`HTTP ${response.status} ${await response.text()}`);
  const events = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  const answer = events.reduce((text: string, row: { type: string; text?: string }) => row.type === "replace" ? row.text ?? "" : row.type === "delta" ? text + (row.text ?? "") : text, "");
  const done = events.find(row => row.type === "done");
  if (!done) throw new Error("No completed answer");
  const citations = done.citations as { cardId: string; occurrences?: { verification?: string }[] }[];
  const supported = citations.filter(source => source.occurrences?.some(item => item.verification === "supported"));
  const sourceIds = [...new Set(supported.map(source => source.cardId))];
  const passed = test.expectedText.test(answer)
    && (!test.expectedSource || sourceIds.includes(test.expectedSource))
    && (!test.requireOtherSource || sourceIds.some(id => id !== test.cardId && !id.startsWith("http")))
    && (!test.skipRelated || done.metrics?.relatedCards === 0)
    && !done.missingCitation
    && (test.web || !done.webUsed);
  console.log(JSON.stringify({ case: test.name, passed, sourceIds, supported: supported.length, missingCitation: done.missingCitation, metrics: done.metrics, answer: answer.slice(0, 650) }));
  return passed;
}

async function main() {
  const selected = process.env.ASSISTANT_EVAL_CASE_NAME ? cases.filter(test => test.name === process.env.ASSISTANT_EVAL_CASE_NAME) : cases;
  if (!selected.length) throw new Error("Unknown evaluation case");
  for (const test of selected) {
    try { if (!await evaluate(test)) process.exitCode = 1; }
    catch (error) {
      const cause = error instanceof Error ? error.cause as { code?: string } | undefined : undefined;
      console.log(JSON.stringify({ case: test.name, error: error instanceof Error ? error.message : "unknown", code: cause?.code }));
      process.exitCode = 1;
    }
  }
}

void main();
