// Real-service conversation evaluation. Run only with authorization to send card excerpts to the configured providers.
import { POST } from "../src/app/api/assistant/stream/route";
import { buildConversationContext, type ContextMessage } from "../src/lib/assistant-context";

const cardId = "48a37e0f-e85b-4324-9b34-271149abc093";
const questions = [
  "总结这张卡片的核心观点，每个观点附原文依据。",
  "用思维导图总结这张卡片，保留计划与已完成的区别。",
  "依据是什么？请说明刚才关于品味指标的说法对应哪段原文。",
  "他们已经调整了指标，还是只考虑下次调整？请引用原文。",
  "原文中 3.6、3.7、3.8 和两到三周分别指什么？保留数字并给出处。",
  "这张卡片给出了完整公式和参数吗？",
  "还有哪些其他知识卡片谈到 AI 时代的品味和判断力？只举一张并引用。",
  "Why is that relevant? Cite the original passage.",
];

async function main() {
  const messages: ContextMessage[] = [];
  let passedAll = true;
  for (const [index, text] of questions.entries()) {
    messages.push({ role: "user", text, cardId });
    const response = await POST(new Request("http://localhost/api/assistant/stream", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, web: false, locale: "zh", ...buildConversationContext(messages) }),
    }));
    if (!response.ok) throw new Error(`Turn ${index + 1}: HTTP ${response.status}`);
    const events = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
    const answer = events.reduce((value: string, event: { type: string; text?: string }) => event.type === "replace" ? event.text ?? "" : event.type === "delta" ? value + (event.text ?? "") : value, "");
    const done = events.find(event => event.type === "done");
    if (!done || !answer.trim()) throw new Error(`Turn ${index + 1}: incomplete response`);
    const supported = (done.citations ?? []).filter((c: { occurrences?: { verification?: string }[] }) => c.occurrences?.some(o => o.verification === "supported"));
    const checks = [
      supported.length >= 2,
      /```mermaid\nmindmap/.test(answer) && supported.length >= 2,
      /taste/i.test(answer) && /judgment/i.test(answer) && supported.length > 0,
      /(?:下次|应该|建议|考虑|next time)/i.test(answer) && supported.length > 0,
      /3\.6/.test(answer) && /3\.7/.test(answer) && /3\.8/.test(answer) && /两到三周|两三周|2.{0,2}3 周/.test(answer) && supported.length > 0,
      /未能确认|无法确认|未给|没有/.test(answer),
      supported.some((c: { cardId: string; original?: string; excerpt?: string }) => c.cardId !== cardId && /taste|品味/i.test(c.original ?? c.excerpt ?? "") && /judgment|判断/i.test(c.original ?? c.excerpt ?? "")),
      /taste/i.test(answer) && /judgment/i.test(answer) && supported.length > 0,
    ];
    passedAll &&= Boolean(checks[index]) && !done.missingCitation;
    messages.push({ role: "assistant", text: answer, citations: done.citations, webCitations: done.webCitations });
    console.log(JSON.stringify({ turn: index + 1, passed: checks[index] && !done.missingCitation, question: text, answer, citations: done.citations, missingCitation: done.missingCitation, metrics: done.metrics }));
  }
  console.log(JSON.stringify({ completedTurns: messages.length / 2, passedAll }));
  if (!passedAll) process.exitCode = 1;
}

void main().catch(error => { console.error(error instanceof Error ? error.message : "Evaluation failed"); process.exitCode = 1; });
