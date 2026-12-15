"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createReadingDiagram, createProtocolsDiagram, PROTOCOLS_DIAGRAM, HABITS_DIAGRAM, FUTURE_DIAGRAM, readingTopics, protocolTopics, HABIT_LINKS, METHOD_LINKS, FUTURE_LINKS, PROTOCOL_LINKS } from "@/lib/reading-diagrams";
import { createDisquietDiagram, DISQUIET_DIAGRAM, disquietTopics, MOTIFS } from "@/lib/disquiet-diagram";
import { topicReferences } from "@/lib/reading-network";
import { createGeneratedDiagram, generatedTopicReferences, generatedTopics, type GeneratedReadingMap } from "@/lib/generated-reading-map";
import styles from "./mermaid-reading-map.module.css";

let library: Promise<typeof import("mermaid")["default"]> | undefined;
function mermaidLibrary() {
  library ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      suppressErrorRendering: true,
      theme: "base",
      fontFamily: 'Arial, "Noto Sans SC", sans-serif',
      themeVariables: {
        fontFamily: 'Arial, "Noto Sans SC", sans-serif',
        fontSize: "16px",
        primaryColor: "#f5f5f6",
        primaryTextColor: "#292930",
        primaryBorderColor: "#8b8b94",
        lineColor: "#85858f",
        secondaryColor: "#efeff2",
        tertiaryColor: "#f9f9fa",
        clusterBkg: "#ededf0",
        clusterBorder: "#c5c5ce",
        edgeLabelBackground: "#f4f4f5",
        titleColor: "#36363f",
        textColor: "#36363f",
      },
      flowchart: { htmlLabels: false, curve: "basis", useMaxWidth: false, nodeSpacing: 36, rankSpacing: 34, padding: 12 },
      timeline: { useMaxWidth: false, disableMulticolor: true },
    });
    return mermaid;
  });
  return library;
}

type Camera = { x: number; y: number; scale: number };
function diagramNodeId(node: Element | null | undefined) {
  return node?.getAttribute("data-id") ?? node?.id.match(/flowchart-([A-Za-z0-9_]+)-\d+$/)?.[1];
}

function diagramPoint(svg: SVGSVGElement, element: Element) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return;
  const bounds = element.getBoundingClientRect();
  const point = new DOMPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2)
    .matrixTransform(matrix.inverse());
  return { x: point.x - svg.viewBox.baseVal.x, y: point.y - svg.viewBox.baseVal.y };
}

export function MermaidReadingMap({
  title,
  author,
  lang,
  close,
  generated,
}: {
  title: string[];
  author: string;
  lang: 0 | 1;
  close: () => void;
  generated?: GeneratedReadingMap;
}) {
  const atomic = author === "James Clear";
  const protocols = author === "Andrew D. Huberman";
  const literary = author === "Fernando Pessoa";
  const data = literary ? DISQUIET_DIAGRAM : atomic ? HABITS_DIAGRAM : FUTURE_DIAGRAM;
  const [view, setView] = useState(0);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [compact, setCompact] = useState(false);
  const [result, setResult] = useState<{ source: string; image?: string }>();
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const stage = useRef<HTMLDivElement>(null);
  const drawing = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; camera: Camera } | undefined>(undefined);
  const renderId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const lastFocus = useRef<{ id: string; point?: { x: number; y: number } } | undefined>(undefined);
  const manualCamera = useRef(false);
  const counter = useRef(0);

  const topics = useMemo(() => generated ? generatedTopics(generated, lang) : protocols ? protocolTopics(lang) : literary ? disquietTopics(lang) : readingTopics(atomic, view, lang),
    [generated, protocols, literary, atomic, view, lang]);
  const relations = useMemo(() => generated ? generatedTopicReferences(generated) : protocols ? PROTOCOL_LINKS : literary ? MOTIFS
    : atomic ? (view === 1 ? [...HABIT_LINKS, ...METHOD_LINKS] : HABIT_LINKS) : FUTURE_LINKS,
    [generated, protocols, literary, atomic, view]);

  const source = useMemo(() => {
    if (generated) return createGeneratedDiagram(generated, lang, open, compact);
    if (protocols) return createProtocolsDiagram(lang, open, compact);
    if (literary) return createDisquietDiagram(view, lang, compact, open);
    return createReadingDiagram(atomic, view, lang, open, compact);
  }, [generated, protocols, literary, atomic, view, lang, compact, open]);

  const busy = result?.source !== source;
  const error = !busy && !result?.image;
  const copy = (zh: string, en: string) => (lang ? en : zh);

  const fit = useCallback(() => {
    const svg = drawing.current?.querySelector("svg");
    const element = stage.current;
    if (!element || !svg) return;
    const { width, height } = element.getBoundingClientRect();
    const box = svg.viewBox.baseVal;
    if (!box.width || !box.height || !width || !height) return;
    const padding = width < 650 ? 20 : 48;
    const scale = Math.min((width - padding) / box.width, (height - padding) / box.height, 1.3);
    manualCamera.current = false;
    setCamera({
      x: (width - box.width * scale) / 2,
      y: (height - box.height * scale) / 2,
      scale,
    });
  }, []);

  function activate(target: EventTarget | null) {
    const action = diagramAction(target);
    if (!action) {
      drawing.current?.querySelector("." + styles.referenceTarget)?.classList.remove(styles.referenceTarget);
      return;
    }
    const parent = action.closest<SVGGElement>("g.node");
    const svg = parent?.ownerSVGElement;
    const reference = action.dataset.topicReference;
    if (reference && svg && parent) {
      const destination = [...svg.querySelectorAll<SVGGElement>("g.node")].find((node) => diagramNodeId(node) === reference);
      const previous = svg.querySelector("." + styles.referenceTarget);
      previous?.classList.remove(styles.referenceTarget);
      if (destination && previous !== destination) destination.classList.add(styles.referenceTarget);
      return;
    }
    const id = diagramNodeId(parent);
    if (!id) return;
    lastFocus.current = { id, point: svg && parent ? diagramPoint(svg, parent) : undefined };
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function diagramAction(target: EventTarget | null) {
    if (busy) return undefined;
    const element = target as Element | null;
    return element?.closest?.<SVGGElement>("[data-topic-reference], g.node.anchor");
  }

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    setCompact(element.clientWidth < 650);
    const observer = new ResizeObserver(() => {
      setCompact(element.clientWidth < 650);
      if (!manualCamera.current) fit();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [fit]);

  useEffect(() => {
    let cancelled = false;
    const id = "reading" + renderId + ++counter.current;
    async function render() {
      try {
        const mermaid = await mermaidLibrary();
        const { svg } = await mermaid.render(id, source);
        if (!cancelled) setResult({ source, image: svg });
      } catch {
        if (!cancelled) setResult({ source });
      }
    }
    void render();
    return () => { cancelled = true; };
  }, [source, renderId]);

  useLayoutEffect(() => {
    const svg = drawing.current?.querySelector("svg");
    if (!svg || busy) return;
    const box = svg.viewBox.baseVal;
    svg.style.maxWidth = "none";
    svg.style.width = box.width + "px";
    svg.style.height = box.height + "px";
    const topicsById = new Map(topics.map((topic) => [topic.id, topic]));
    const linkedDetails = new Map(topics.flatMap((topic) => {
      const references = topicReferences(topic.details, topics, relations, lang);
      return topic.details.flatMap((detail, index) => (
        references[index][0] ? [[detail.id, { detail, reference: references[index][0] }] as const] : []
      ));
    }));
    for (const node of svg.querySelectorAll<SVGGElement>("g.node")) {
      const id = diagramNodeId(node) ?? "";
      const topic = topicsById.get(id);
      const linked = linkedDetails.get(id);
      if (linked) {
        const { detail, reference } = linked;
        const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
        title.textContent = [detail.label, reference.title, topicsById.get(reference.target)?.title].filter(Boolean).join(" · ");
        node.prepend(title);
        node.setAttribute("data-topic-reference", reference.target);
        node.setAttribute("tabindex", "0");
        node.setAttribute("role", "button");
        node.setAttribute("aria-label", title.textContent);
        node.classList.add(styles.interactive);
      }
      if (!topic) continue;
      node.setAttribute("tabindex", "0");
      node.setAttribute("role", "button");
      node.setAttribute("aria-label", topic.title);
      node.setAttribute("aria-expanded", String(open.has(topic.id)));
      node.classList.add(styles.interactive);
      const previous = lastFocus.current;
      if (previous?.id === topic.id) {
        node.focus({ preventScroll: true });
        const next = diagramPoint(svg, node);
        const before = previous.point;
        if (manualCamera.current && before && next) {
          setCamera((prev) => ({ ...prev, x: prev.x + (before.x - next.x) * prev.scale, y: prev.y + (before.y - next.y) * prev.scale }));
        }
      }
    }
    lastFocus.current = undefined;
    if (!manualCamera.current) fit();
  }, [result, busy, topics, relations, lang, open, fit]);
  function zoom(factor: number) {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    manualCamera.current = true;
    setCamera((prev) => {
      const scale = Math.max(0.12, Math.min(4, prev.scale * factor));
      const ratio = scale / prev.scale;
      return {
        scale,
        x: rect.width / 2 - (rect.width / 2 - prev.x) * ratio,
        y: rect.height / 2 - (rect.height / 2 - prev.y) * ratio,
      };
    });
  }

  const expandable = topics.map(({ id }) => id);
  const expanded = expandable.every((id) => open.has(id));
  const views = generated ? [["概念网络", "Concept network"]] : protocols ? PROTOCOLS_DIAGRAM.views : data.views;

  return (
    <section className={styles.map}>
      <header className={styles.header}>
        <button aria-label={copy("返回书架", "Back to books")} onClick={close}>
          <span aria-hidden="true">←</span>
        </button>
        <div className={styles.title}>
          <h2>{title[lang]}</h2>
          <span>{author}</span>
        </div>
      </header>
      <div className={styles.controls}>
        <div className={styles.tabs} role="group" aria-label={copy("图形视角", "Diagram view")}>
          {views.map((v, i) => (
            <button
              key={v[1]}
              aria-pressed={view === i}
              onClick={() => {
                if (i === view) return;
                manualCamera.current = false;
                setView(i);
                setOpen(new Set());
              }}
            >
              {v[lang]}
            </button>
          ))}
        </div>
        <div className={styles.tools}>
          {expandable.length > 0 && (
            <button onClick={() => setOpen(expanded ? new Set() : new Set(expandable))}>
              {expanded ? copy("全部折叠", "Collapse all") : copy("全部展开", "Expand all")}
            </button>
          )}
          <button aria-label={copy("缩小", "Zoom out")} onClick={() => zoom(0.8)}>
            −
          </button>
          <button aria-label={copy("适应画布", "Fit diagram")} onClick={fit}>
            ⤢
          </button>
          <button aria-label={copy("放大", "Zoom in")} onClick={() => zoom(1.25)}>
            +
          </button>
        </div>
      </div>
      <div
        ref={stage}
        className={styles.stage}
        aria-busy={busy}
        onPointerDown={(event) => {
          if (event.button !== 0 || diagramAction(event.target)) return;
          drag.current = { x: event.clientX, y: event.clientY, camera };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current) {
            manualCamera.current = true;
            const d = drag.current;
            setCamera({ ...d.camera, x: d.camera.x + event.clientX - d.x, y: d.camera.y + event.clientY - d.y });
          }
        }}
        onPointerUp={() => {
          drag.current = undefined;
        }}
        onPointerCancel={() => {
          drag.current = undefined;
        }}
        onClick={(event) => activate(event.target)}
        onKeyDown={(event) => {
          if (diagramAction(event.target) && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            activate(event.target);
          }
        }}
      >
        {error ? (
          <p role="alert">{copy("图形加载失败，请重新打开。", "Could not render this diagram. Reopen it to retry.")}</p>
        ) : (
          <div
            ref={drawing}
            className={styles.drawing}
            style={{ transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.scale})` }}
            dangerouslySetInnerHTML={{ __html: result?.image ?? "" }}
          />
        )}
        {busy && (
          <span className={styles.loading} role="status">
            {copy("绘图中…", "Rendering…")}
          </span>
        )}
      </div>
    </section>
  );
}

