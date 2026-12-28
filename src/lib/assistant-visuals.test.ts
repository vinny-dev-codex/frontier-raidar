import { describe, expect, it } from "vitest";
import { parseMindmap, safeDiagramSource, splitAnswer, verticalMindmap } from "./assistant-visuals";

describe("assistant visual answers", () => {
  it("parses vertical branches and their children", () => {
    expect(parseMindmap("mindmap\n  root((学习))\n    目标\n      阅读\n    时间")).toEqual({
      label: "学习", children: [{ label: "目标", children: [{ label: "阅读", children: [] }] }, { label: "时间", children: [] }],
    });
    expect(parseMindmap("mindmap\n A\n B")).toBeNull();
    expect(parseMindmap("mindmap\n  root((学习))\n    目标 [C2]")?.children[0]?.label).toBe("目标");
  });
  it("preserves parent-child structure in a vertical mindmap", () => {
    const result = verticalMindmap("mindmap\n  root((学习))\n    目标\n      阅读\n    时间");
    expect(result).toContain('flowchart LR');
    expect(result).toContain('n0 --> n1');
    expect(result).toContain('n1 --> n2');
    expect(result).toContain('n0 --> n3');
  });
  it("retains Unicode offsets around a completed diagram", () => {
    const text = "结论😀\n```mermaid\nflowchart TD\n A-->B\n```\n来源。";
    const blocks = splitAnswer(text);
    expect(blocks.map(block => block.type)).toEqual(["text", "diagram", "text"]);
    for (const block of blocks) expect(Array.from(text).slice(block.start, block.start + Array.from(block.text).length).join("")).toBe(block.text);
  });
  it("waits for a diagram fence to close", () => {
    expect(splitAnswer("说明\n```mermaid\nflowchart TD\n A-->").at(-1)?.type).toBe("pending");
  });
  it("recognizes a comparison table without removing surrounding text", () => {
    const blocks = splitAnswer("对比\n| 项目 | A |\n| --- | --- |\n| 特点 | 内容 |\n结论");
    expect(blocks.map(block => block.type)).toEqual(["text", "table", "text"]);
    expect(blocks.map(block => block.text).join("")).toContain("结论");
  });
  it("allows simple diagrams and rejects links, directives and excessive input", () => {
    expect(safeDiagramSource("```mermaid\nflowchart TD\n A-->B\n```")).toContain("flowchart");
    expect(safeDiagramSource("```mermaid\nmindmap\n root((主题))\n  分支\n```")).toContain("mindmap");
    expect(safeDiagramSource("```mermaid\nflowchart TD\n click A href https://example.com\n```")).toBeNull();
    expect(safeDiagramSource("```mermaid\nflowchart TD\n%%{init: {}}%%\n```")).toBeNull();
  });
  it("accepts timelines, gantt and quadrant charts without enabling unsafe directives", () => {
    for (const chart of ["timeline\n  2026 : 发布", "gantt\n  dateFormat YYYY-MM-DD\n  section 发布\n  测试 :2026-01-01, 2d", "quadrantChart\n  x-axis 低 --> 高\n  第一象限: [0.5, 0.8]", "sequenceDiagram\n  A->>B: 请求"]) {
      expect(safeDiagramSource(`\`\`\`mermaid\n${chart}\n\`\`\``)).not.toBeNull();
    }
    expect(safeDiagramSource("```mermaid\ngantt\n click A https://example.com\n```")).toBeNull();
  });
});
