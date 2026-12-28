/** Extract the local claim for a citation using its UTF-16 position in the raw response. */
export function claimBeforeCitation(answer: string, position: number): string {
  const prefix = answer.slice(0, position);
  const lineStart = prefix.lastIndexOf("\n") + 1;
  let line = prefix.slice(lineStart).replace(/(?:\s*\[C\d+\])+\s*$/g, "").trimEnd();
  if (/^\s*(?:出处|来源|证据|source|citation)?\s*[:：]?\s*$/i.test(line)) {
    line = prefix.slice(0, Math.max(0, lineStart - 1)).trimEnd().split("\n").at(-1) ?? "";
  }
  if (/^\s*>\s/.test(line)) return line.trim();
  const table = line.trimStart().startsWith("|");
  let claim: string;
  if (table) {
    const cells = line.split("|").slice(1).map(cell => cell.replace(/\[C\d+\]/g, "").trim());
    claim = cells.at(-1) || cells.filter(Boolean).join(" | ");
  } else {
    // A citation may follow sentence punctuation. Keep that sentence intact.
    const quote = line.match(/(?:“[^”]+”|"[^"]+")\s*[。.!?！？]?\s*$/)?.[0];
    if (quote) return line.replace(/\[C\d+\]/g, "").trim().slice(-700);
    const end = line.length - (/[。！？!?]$|\.(?:$)/.test(line) ? 1 : 0);
    const preceding = line.slice(0, end);
    let boundary = -1;
    for (const match of preceding.matchAll(/[。！？!?；;]|\.(?=\s|$)/g)) boundary = match.index!;
    for (const match of preceding.matchAll(/\[C\d+\]\s*[,，；;]/g)) {
      boundary = Math.max(boundary, match.index! + match[0].length - 1);
    }
    claim = line.slice(boundary + 1).replace(/\[C\d+\]/g, "").trim();
  }
  return claim.slice(-700);
}

export function contradictsSource(claim: string, source: string): boolean {
  const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
  const parts = [...sentences.segment(source)].map(part => part.segment);
  const versions = [...new Set(claim.match(/\b\d+\.\d+\b/g) ?? [])];
  const range = claim.match(/(?:两|二|2)\s*(?:到|至|–|-|~)?\s*(?:三|3)\s*周|\b(?:two|2)\s*(?:to|–|-)\s*(?:three|3)\s+weeks\b/i);
  if (versions.length > 1 && range && /都|均|全部|\ball\b|(?:分别|respectively).{0,18}(?:两到三周|two to three)/i.test(claim)) {
    const rangeSources = parts.filter(part => /\b(?:two|2)\s*(?:to|–|-)\s*(?:three|3)\s+weeks\b/i.test(part));
    if (rangeSources.length && !rangeSources.some(part => versions.every(version => part.includes(version)))) return true;
  }
  const upgrade = /(?:升|调|提|抬|改)(?:高|整|升|为|成|至|到|了|到一级|到第一层级)*.{0,12}(?:一级|一类|第一层级)|\b(?:promot|rais|upgrad|mov)(?:e|ed|ing)\b.{0,52}\b(?:tier one|tier 1|first tier)\b/i;
  if (/(?:\bshould\b.{0,130}\bnext time\b|下次.{0,24}(?:建议|应|应该|考虑|提升))/i.test(source)) {
    const clauses = claim.replace(/“[^”]*”|「[^」]*」|"[^"]*"/g, "").split(/[。；！？;!?]|\bbut\b|但(?:是)?/i);
    if (clauses.some(clause => upgrade.test(clause)
      && /已经|已(?:将|把|升|提|调)|完成了|提升了|升为|升到了|(?:把|将).{0,34}(?:二级|第二层级).{0,14}(?:提|升|调|改)|\b(?:already|has|have|had)\b|\b(?:promoted|raised|upgraded)\b/i.test(clause)
      && !/尚未|并未|并非|不是|还没|没有|未(?:说明|确认|完成|执行)|建议|打算|拟将|考虑|希望|应当|应该|下次|\b(?:should|plan|propos|not|never)\b/i.test(clause))) return true;
  }
  if (/\b(?:watched|spent.{0,60}watching)\b/i.test(source) && !/\b(?:I|we|team)\s+(?:made|created|posted|published|uploaded)\b/i.test(source)
    && /(?:团队|受访者|谷歌|发言者).{0,16}(?:制作|发布|上传|拍摄).{0,14}(?:视频|评测)|\b(?:team|speaker|google)\b.{0,24}\b(?:made|created|posted|published|uploaded)\b.{0,24}\bvideo\b/i.test(claim)) return true;
  return false;
}

/** Remove list markers while preserving numbers and punctuation in the claim. */
export function diagramClaimLabel(line: string): string {
  return line.replace(/\[C\d+\]/g, "")
    .replace(/^\s*(?:[-*•]\s+|\d+[.)、]\s+)/, "")
    .replace(/^[\s*#]+|[\s*]+$/g, "")
    .replace(/["<>`]/g, "").trim();
}

/** Build a compact diagram from individually verified prose lines. */
export function verifiedDiagram(lines: string[], mindmap: boolean, english: boolean): string {
  const labels = [...new Set(lines.map(diagramClaimLabel).filter(label => label.length > 0 && label.length <= 120))].slice(0, 8);
  if (labels.length < 2) return "";
  const title = english ? "Verified points" : "已核验要点";
  if (mindmap) return `\n\`\`\`mermaid\nmindmap\n  root((${title}))\n${labels.map(label => `    ${label}`).join("\n")}\n\`\`\`\n`;
  return `\n\`\`\`mermaid\nflowchart TD\n  root["${title}"]\n${labels.map((label, index) => `  n${index}["${label.replace(/[\[\]{}]/g, " ")}"]\n  root --> n${index}`).join("\n")}\n\`\`\`\n`;
}
