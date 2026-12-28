export type AnswerBlock = { type: "text" | "diagram" | "table" | "pending"; text: string; start: number };

/** Offsets are Unicode code points, matching DeepSeek's citation annotations. */
export function splitAnswer(text: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = [];
  const pattern = /^```mermaid[ \t]*\r?\n|^\|[^\n]*\|\s*\r?\n\|[\s:|\-]+\|\s*(?:\r?\n|$)/gm;
  let cursor = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const start = match.index;
    if (start > cursor) blocks.push({ type: "text", text: text.slice(cursor, start), start: Array.from(text.slice(0, cursor)).length });
    let end: number;
    let type: AnswerBlock["type"];
    if (match[0].startsWith("```")) {
      const close = /^```[ \t]*(?:\r?\n|$)/gm;
      close.lastIndex = pattern.lastIndex;
      const found = close.exec(text);
      end = found ? found.index + found[0].length : text.length;
      type = found ? "diagram" : "pending";
    } else {
      const rest = text.slice(pattern.lastIndex).match(/^(?:\|[^\n]*\|[ \t]*(?:\r?\n|$))*/)?.[0] ?? "";
      end = pattern.lastIndex + rest.length;
      type = "table";
    }
    blocks.push({ type, text: text.slice(start, end), start: Array.from(text.slice(0, start)).length });
    cursor = end;
    pattern.lastIndex = end;
  }
  if (cursor < text.length) blocks.push({ type: "text", text: text.slice(cursor), start: Array.from(text.slice(0, cursor)).length });
  return blocks;
}

export function safeDiagramSource(block: string): string | null {
  const source = block.replace(/^```mermaid[ \t]*\r?\n/, "").replace(/\r?\n```[ \t]*\s*$/, "").trim();
  if (source.length > 5000 || source.split("\n").length > 80) return null;
  if (!/^(?:flowchart\s+(?:TD|TB|BT|LR|RL)|graph\s+(?:TD|TB|BT|LR|RL)|mindmap|timeline|gantt|quadrantChart|pie|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|journey)\b/i.test(source)) return null;
  if (/%%\{|\b(?:click|href|callback|linkStyle|classDef|style)\b|<|>|javascript:|https?:\/\//i.test(source.replace(/-->>|->>|--->|-->|->|==>|-\.->/g, ""))) return null;
  return source;
}

/** Lay out mindmap branches vertically, expanding from left to right. */
export function verticalMindmap(source: string): string {
  if (!/^mindmap\b/i.test(source)) return source;
  const lines = source.split(/\r?\n/).slice(1).filter(line => line.trim() && !line.trim().startsWith("%%"));
  const parents: { indent: number; id: string }[] = [];
  const result = ["flowchart LR"];
  for (const [index, line] of lines.entries()) {
    const indent = line.match(/^\s*/)?.[0].replace(/\t/g, "  ").length ?? 0;
    const raw = line.trim().replace(/^root\s*/i, "").trim();
    const label = raw.replace(/^[\s([{]+|[\s)\]}]+$/g, "").replace(/["<>]/g, "").trim();
    if (!label) continue;
    const id = `n${index}`;
    result.push(`  ${id}["${label}"]`);
    while (parents.length && parents.at(-1)!.indent >= indent) parents.pop();
    if (parents.length) result.push(`  ${parents.at(-1)!.id} --> ${id}`);
    parents.push({ indent, id });
  }
  return result.join("\n");
}

export type MindmapNode = { label: string; children: MindmapNode[] };

/** Parse indentation into a tree for the compact, vertical branch view. */
export function parseMindmap(source: string): MindmapNode | null {
  if (!/^mindmap\b/i.test(source)) return null;
  const roots: MindmapNode[] = [];
  const stack: { indent: number; node: MindmapNode }[] = [];
  for (const line of source.split(/\r?\n/).slice(1)) {
    if (!line.trim() || line.trim().startsWith("%%")) continue;
    const indent = (line.match(/^\s*/)?.[0] ?? "").replace(/\t/g, "  ").length;
    const label = line.trim().replace(/\[C\d+\]/g, "").replace(/^root\s*/i, "").replace(/^[\s([{]+|[\s)\]}]+$/g, "").replace(/["<>]/g, "").trim();
    if (!label) continue;
    const node: MindmapNode = { label, children: [] };
    while (stack.length && stack.at(-1)!.indent >= indent) stack.pop();
    if (stack.length) stack.at(-1)!.node.children.push(node);
    else roots.push(node);
    stack.push({ indent, node });
  }
  return roots.length === 1 ? roots[0] : null;
}
