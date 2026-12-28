"use client";

import { useEffect, useId, useState } from "react";
import { parseMindmap, safeDiagramSource, verticalMindmap, type MindmapNode } from "@/lib/assistant-visuals";
import styles from "./swan-assistant.module.css";

let diagramQueue: Promise<void> = Promise.resolve();

function Mindmap({ root, locale }: { root: MindmapNode; locale: string }) {
  function branches(nodes: MindmapNode[]) {
    return <ul>{nodes.map((node, index) => <li key={index}>
      {node.children.length ? <strong>{node.label}</strong> : node.label}
      {node.children.length > 0 && branches(node.children)}
    </li>)}</ul>;
  }
  return <div className={styles.mindmap} role="group" aria-label={locale === "en" ? "Mind map" : "思维导图"}>
    <strong>{root.label}</strong>
    {root.children.length > 0 && branches(root.children)}
  </div>;
}

function simpleTimeline(source: string) {
  if (!/^timeline\s*\n/i.test(source)) return null;
  const rows = source.split("\n").slice(1).filter(line => line.trim() && !/^\s*(?:title\s+|%%)/i.test(line));
  const events = rows.map(row => row.match(/^\s*([^:]+?)\s*:\s*([^:]+?)\s*$/));
  if (!events.length || events.some(event => !event)) return null;
  return events.map(event => ({ stage: event![1], detail: event![2] }));
}

export function AssistantDiagram({ block, locale }: { block: string; locale: string }) {
  const source = safeDiagramSource(block);
  const mindmap = source ? parseMindmap(source) : null;
  const timeline = source ? simpleTimeline(source) : null;
  const isNativeDiagram = Boolean(mindmap || timeline);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [result, setResult] = useState<{ source: string; svg?: string }>();
  useEffect(() => {
    if (!source || isNativeDiagram) return;
    let cancelled = false;
    diagramQueue = diagramQueue.then(async () => {
      if (cancelled) return;
      const { default: mermaid } = await import("mermaid");
      if (cancelled) return;
      const previous = mermaid.mermaidAPI.getConfig();
      try {
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true, maxTextSize: 5000, theme: "base", themeVariables: { background: "transparent", primaryColor: "#eee9e2", primaryTextColor: "#252321", primaryBorderColor: "#a8876f", lineColor: "#8c6b56", secondaryColor: "#e1d9cf", secondaryTextColor: "#252321", tertiaryColor: "#f3eee8", mainBkg: "#eee9e2", nodeTextColor: "#252321", textColor: "#252321", edgeLabelBackground: "#eee9e2", fontFamily: 'Arial, "Noto Sans SC", sans-serif', fontSize: "14px" }, flowchart: { htmlLabels: false, curve: "basis", useMaxWidth: false, nodeSpacing: 14, rankSpacing: 18, padding: 8 } });
        const { svg } = await mermaid.render(`assistant${id}`, verticalMindmap(source));
        if (!cancelled) setResult({ source, svg });
      } finally { mermaid.initialize(previous); }
    }).catch(() => { if (!cancelled) setResult({ source }); });
    return () => { cancelled = true; };
  }, [source, id, isNativeDiagram]);
  if (mindmap) return <figure className={styles.diagram}><div className={styles.diagramViewport}><Mindmap root={mindmap} locale={locale} /></div></figure>;
  if (timeline) return (
    <figure className={styles.diagram} aria-label={locale === "en" ? "Timeline" : "时间线"}>
      <ol className={styles.timeline}>
        {timeline.map(({ stage, detail }, index) => <li key={index}><strong>{stage}</strong><div>{detail}</div></li>)}
      </ol>
    </figure>
  );
  const failed = !source || (result?.source === source && !result.svg);
  const loading = source && result?.source !== source;
  const viewBox = result?.svg?.match(/viewBox="[\d.\-]+ [\d.\-]+ ([\d.]+) ([\d.]+)"/);
  const ratio = viewBox && Number(viewBox[2]) > 0 ? `${viewBox[1]} / ${viewBox[2]}` : "4 / 3";
  const diagramWidth = viewBox ? Math.ceil(Number(viewBox[1])) : 0;
  return <figure className={styles.diagram}>
    {loading && <p role="status">{locale === "en" ? "Drawing…" : "正在绘图…"}</p>}
    {failed && <p role="status">{locale === "en" ? "This diagram could not be displayed. Please ask for a simpler diagram." : "这张图暂时无法绘制，请让助手重新生成简化图表。"}</p>}
    {!failed && !loading && result?.svg && <div className={styles.diagramViewport}>
      <iframe title={locale === "en" ? "Generated diagram" : "生成的图表"} sandbox="" style={{ aspectRatio: ratio, width: diagramWidth || "100%", maxWidth: diagramWidth ? "max(100%, " + Math.round(diagramWidth * 0.84) + "px)" : "100%" }} className={styles.diagramFrame} srcDoc={`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>body{margin:0;background:transparent}svg{display:block;width:100%!important;max-width:none!important;height:auto;margin:0}</style>${result.svg}`} />
    </div>}
  </figure>;
}

