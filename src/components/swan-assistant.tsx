"use client";

import { AssistantFeedback } from "./assistant-feedback";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useReadingLanguage } from "./reading-language";
import styles from "./swan-assistant.module.css";
import { buildConversationContext } from "@/lib/assistant-context";
import { splitAnswer } from "@/lib/assistant-visuals";
import { AssistantDiagram } from "./assistant-diagram";

const STEP_DELAYS = [55, 67, 133, 167, 133, 200];
const LAST_FRAME = STEP_DELAYS.length;
const VIEW_KEY = "frontier-swan-view";
type PanelSize = { width: number; height: number };

function readView(): { id?: string; scroll?: number; size?: PanelSize } {
  try { return JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "{}") ?? {}; }
  catch { return {}; }
}

function saveView(view: ReturnType<typeof readView>) {
  try { sessionStorage.setItem(VIEW_KEY, JSON.stringify(view)); }
  catch { /* Chat remains usable when session storage is unavailable. */ }
}

const HISTORY_KEY = "frontier-swan-conversations";
type Citation = { cardId: string; title: string; evidenceId: string | null; anchorId?: string; locator: string | null; label?: string; url?: string; excerpt?: string; verification?: "supported" | "uncertain" | "unsupported"; occurrences?: { start: number; verification?: "supported" | "uncertain" | "unsupported" }[] };
type WebCitation = { title: string; url: string; start?: number; end?: number };
type Message = { role: "user" | "assistant"; text: string; cardId?: string | null; citations?: Citation[]; webCitations?: WebCitation[]; missingCitation?: boolean; webUsed?: boolean; webStatus?: "used" | "failed" | "unused"; providerItems?: unknown[]; responseId?: string; webRequested?: boolean };
type Conversation = { id: string; title?: string; messages: Message[] };

function SourceList({ message, locale }: { message: Message; locale: string }) {
  const cards = [...new Map((message.citations ?? []).filter(citation => citation.occurrences ? citation.occurrences.some(item => item.verification === "supported") : citation.verification === "supported").map(citation => [citation.cardId, citation])).values()];
  const web = [...new Map((message.webCitations ?? []).filter(link => !cards.some(card => card.url === link.url)).map(citation => [citation.url, citation])).values()];
  const checked = (message.citations ?? []).filter(citation => citation.evidenceId);
  const missing = message.missingCitation;
  const unsupported = checked.some(citation => citation.occurrences ? citation.occurrences.some(item => item.verification === "unsupported") : citation.verification === "unsupported");
  const uncertain = checked.some(citation => citation.occurrences ? citation.occurrences.length === 0 || citation.occurrences.some(item => !item.verification || item.verification === "uncertain") : !citation.verification || citation.verification === "uncertain");
  return <>
    {cards.length > 0 && <div className={styles.citations} aria-label="参考资料">{cards.map(citation => <a key={citation.cardId} href={citation.url ?? `/item/${encodeURIComponent(citation.cardId)}`} target={citation.url ? "_blank" : undefined} rel={citation.url ? "noreferrer" : undefined}>{citation.title} ↗</a>)}</div>}
    {(missing || unsupported || uncertain || (message.citations ?? []).some(citation => !citation.evidenceId)) && <p className={styles.sourceLabel}>{missing ? (locale === "en" ? "Some factual claims lack a usable citation." : "部分事实缺少可用引用。") : (locale === "en" ? "Unverified or unsupported citations were omitted. The affected claims still need verification." : "未通过或无法完成核验的引用已省略，相关说法仍需核实。")}</p>}
    {web.length > 0 && <div className={styles.citations} aria-label="网页链接，未经证据核验">{web.map(citation => <a key={citation.url} href={citation.url} target="_blank" rel="noreferrer">{locale === "en" ? "Web link, not verified" : "网页链接（未经证据核验）"} · {citation.title} ↗</a>)}</div>}
  </>;
}

function readHistory(): Conversation[] {
  try {
    const entries = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as (Conversation | Message[])[];
    return entries.map((entry, index) => Array.isArray(entry)
      ? { id: `previous-${index}`, messages: entry }
      : entry);
  } catch {
    return [];
  }
}

export function MessageText({ message, locale }: { message: Message; locale: string }) {
  function renderText(value: string, start: number) {
  const chars = Array.from(value);
  const links = (message.webCitations ?? []).map((citation, index) => ({ ...citation, index })).filter(c => Number.isInteger(c.end) && c.end! > start && c.end! <= start + chars.length).sort((a, b) => a.end! - b.end!);
  const boundaries = [...new Set([...links.map(link => link.end! - start), chars.length])].sort((a, b) => a - b);
  return boundaries.map((end, segment) => {
    const text = chars.slice(segment ? boundaries[segment - 1] : 0, end).join("");
    let partStart = start + (segment ? boundaries[segment - 1] : 0);
    return <span key={segment}>{text.split(/(\[C\d+\])/g).map((part, index) => {
      const position = partStart;
      partStart += Array.from(part).length;
      const citation = message.citations?.find(item => `[${item.label}]` === part);
      const verification = citation?.occurrences ? citation.occurrences.find(item => item.start === position)?.verification : citation?.verification;
      if (message.role === "assistant" && /^\[C\d+\]$/.test(part) && verification !== "supported") {
        return <span key={index} className={styles.sourceLabel} title={locale === "en" ? "This claim needs verification" : "这句话缺少通过核验的依据"}>{locale === "en" ? "（evidence unverified）" : "（依据待核实）"}</span>;
      }
      return citation ? <a className={styles.inlineCitation} key={index} href={citation.url ?? `/item/${encodeURIComponent(citation.cardId)}${citation.anchorId || citation.evidenceId ? `#${encodeURIComponent(citation.anchorId ?? citation.evidenceId!)}` : ""}`} target={citation.url ? "_blank" : undefined} rel={citation.url ? "noreferrer" : undefined} title={citation.excerpt} aria-label={`${citation.title}${citation.locator ? ` · ${citation.locator}` : ""}`}>{part}</a> : part;
    })}</span>;
  });
  }
  function renderRichText(value: string, start: number) {
    let offset = start;
    return value.split(/(?<=\n)/).map((line, lineIndex) => {
      const heading = line.match(/^ {0,3}#{1,6}\s+/);
      const prefix = heading?.[0] ?? "";
      const text = line.slice(prefix.length);
      const base = offset + Array.from(prefix).length;
      offset += Array.from(line).length;
      let cursor = 0;
      const pieces: React.ReactNode[] = [];
      const emphasis = /(\*{1,3})([^*\n]+?)\1(?!\*)|\*{2,}/g;
      for (const match of text.matchAll(emphasis)) {
        const at = match.index;
        if (at > cursor) pieces.push(<span key={`t${cursor}`}>{renderText(text.slice(cursor, at), base + Array.from(text.slice(0, cursor)).length)}</span>);
        if (match[2]) pieces.push(<strong key={`b${at}`}>{renderText(match[2], base + Array.from(text.slice(0, at + match[1].length)).length)}</strong>);
        cursor = at + match[0].length;
      }
      if (cursor < text.length) pieces.push(<span key={`t${cursor}`}>{renderText(text.slice(cursor), base + Array.from(text.slice(0, cursor)).length)}</span>);
      return heading ? <span role="heading" aria-level={3} className={styles.answerHeading} key={lineIndex}>{pieces}</span> : <span key={lineIndex}>{pieces}</span>;
    });
  }
  if (message.role === "user") return <p>{renderText(message.text, 0)}</p>;
  return <>{splitAnswer(message.text).map((block, index) => {
    if (block.type === "diagram") {
      const labels = [...new Map([...block.text.matchAll(/\[C\d+\]/g)].map(match => [match[0], match])).values()];
      return <div key={index}>
        <AssistantDiagram block={block.text} locale={locale} />
        {labels.length > 0 && <p className={styles.sourceLabel}>
          {locale === "en" ? "Diagram sources " : "图中出处 "}
          {labels.map(match => <span key={match[0]}>{renderText(match[0], block.start + Array.from(block.text.slice(0, match.index)).length)} </span>)}
        </p>}
      </div>;
    }
    if (block.type === "pending") return <p key={index}>{locale === "en" ? "Preparing diagram…" : "正在准备图表…"}</p>;
    if (block.type === "table") {
      let offset = block.start;
      const lines = block.text.split(/(?<=\n)/);
      const rows = lines.map((line, row) => {
        const cells = line.trimEnd().split("|").slice(1, -1);
        let columnOffset = offset + 1;
        const elements = cells.map((cell, col) => { const at = columnOffset; columnOffset += Array.from(cell).length + 1; const Cell = row === 0 ? "th" : "td"; return <Cell key={col}>{renderRichText(cell, at)}</Cell>; });
        offset += Array.from(line).length;
        return row === 1 ? null : <tr key={row}>{elements}</tr>;
      });
      return <div className={styles.tableViewport} key={index}><table className={styles.answerTable}><tbody>{rows}</tbody></table></div>;
    }
    const result: React.ReactNode[] = [];
    let items: React.ReactNode[] = [];
    function flushList() {
      if (!items.length) return;
      result.push(<ol className={styles.answerList} key={result.length}>{items}</ol>);
      items = [];
    }
    for (const line of block.text.matchAll(/[^\n]+/g)) {
      const value = line[0].trimEnd();
      if (!value.trim()) continue;
      const preceding = block.text.slice(0, line.index);
      const offset = block.start + Array.from(preceding).length;
      const locator = value.match(/^\s*出处[：:]\s*(C\d+)\s*[（(][\d:： ～~–—-]+[）)]$/);
      if (locator && preceding.trimEnd().endsWith("[" + locator[1] + "]") &&
          message.citations?.some(citation => citation.label === locator[1] && citation.locator)) continue;
      const prefix = value.match(/^\s*(?:[-*+•]|\d+[.)、]) +/)?.[0];
      if (prefix) {
        items.push(<li key={offset}>{renderRichText(value.slice(prefix.length), offset + prefix.length)}</li>);
      } else {
        flushList();
        const legacyHeading = value.startsWith("升级是对下次的建议，原文未确认已执行。")
          ? "指标升级是否完成"
          : value.startsWith("原文只给出两位数百分比和较低的个位数，无法确认题中的精确数值。")
            ? "幻觉率能否精确到 20% 和 2%" : undefined;
        if (legacyHeading && !preceding.includes("### " + legacyHeading)) {
          result.push(<p key={result.length}><span role="heading" aria-level={3} className={styles.answerHeading}>{legacyHeading}</span></p>);
        }
        // Older answers can contain a section label with a closing marker only.
        const label = value.match(/^([^*：:\[\]]{2,36})\*{2,}[：:]\s*/);
        if (label) {
          result.push(<p key={result.length}><span role="heading" aria-level={3} className={styles.answerHeading}>{label[1]}</span></p>);
          const rest = value.slice(label[0].length);
          if (rest) result.push(<p key={result.length}>{renderRichText(rest, offset + Array.from(label[0]).length)}</p>);
        } else {
          const citedPoint = /\[C\d+\][。.!?！？]?\s*$/.test(value) && !/^\s*(?:#|[“"‘「>])/.test(value);
          result.push(<p className={citedPoint ? styles.answerPoint : undefined} key={result.length}>{renderRichText(value, offset)}</p>);
        }
      }
    }
    flushList();
    return <div className={styles.answerProse} key={index}>{result}</div>;
  })}</>;
}

export function SwanAssistant({ accountId, preview }: { accountId?: string; preview?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<Conversation[]>([]);
  const historyRef = useRef<Conversation[]>([]);
  const historyLoadedRef = useRef(false);
  const loadingHistory = useRef(false);
  const versions = useRef(new Map<string, number>());
  const pendingWrites = useRef(new Map<string, Conversation | null>());
  const writeQueue = useRef(Promise.resolve());
  const [pending, setPending] = useState(false);
  const [historyReady, setHistoryReady] = useState(!accountId);
  const [checking, setChecking] = useState(false);
  const [web, setWeb] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const locale = useReadingLanguage();
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [syncConflict, setSyncConflict] = useState(false);
  const [activeId, updateActiveId] = useState<string | null>(null);
  const activeViewId = useRef<string | null>(null);
  const [panelSize, setPanelSize] = useState<PanelSize>();
  const conversationRef = useRef<HTMLDivElement>(null);
  const scrollToQuestion = useRef<string | null>(null);
  const restoreScroll = useRef(0);
  const drag = useRef<{ x: number; y: number; width: number; height: number; axis: string } | null>(null);

  function setActiveId(id: string | null) {
    activeViewId.current = id;
    restoreScroll.current = 0;
    saveView({ size: panelSize, id: id ?? undefined });
    updateActiveId(id);
  }

  function resizePanel(width: number, height: number) {
    const maxWidth = Math.max(1, window.innerWidth - 32);
    const maxHeight = Math.max(1, window.innerHeight - 82);
    const size = {
      width: Math.min(maxWidth, Math.max(310, width)),
      height: Math.min(maxHeight, Math.max(260, height)),
    };
    setPanelSize(size);
    saveView({ ...readView(), size });
  }

  useLayoutEffect(() => {
    if (open && conversationRef.current) conversationRef.current.scrollTop = restoreScroll.current;
  }, [open, activeId]);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollbar, setScrollbar] = useState({ visible: false, top: 0, height: 0 });
  const active = history.find(conversation => conversation.id === activeId);
  useLayoutEffect(() => {
    if (!active || scrollToQuestion.current !== active.id) return;
    const viewport = conversationRef.current;
    const question = Array.from(viewport?.querySelectorAll<HTMLElement>("[data-assistant-question]") ?? []).at(-1);
    if (!viewport || !question) return;
    scrollToQuestion.current = null;
    viewport.scrollBy({
      top: question.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 12,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [active]);
  const [frame, setFrame] = useState(0);
  const [hovered, setHovered] = useState(false);
  const spriteRef = useRef<HTMLSpanElement>(null);
  const target = hovered ? LAST_FRAME : 0;

  useEffect(() => {
    if (!open || !panelRef.current) return;
    const panel = panelRef.current;
    const saved = new Map<HTMLElement, { value: string; priority: string }>();
    const selector = ".item-card > .item-card-topline, .item-card > .item-card-title-row > h2, .item-card > p, .item-card > .tag-list, .item-card > .status, .item-card > details > summary";
    let frame = 0;
    const restore = (element: HTMLElement) => {
      const original = saved.get(element);
      if (!original) return;
      if (original.value) element.style.setProperty("clip-path", original.value, original.priority);
      else element.style.removeProperty("clip-path");
      saved.delete(element);
    };
    const update = () => {
      frame = 0;
      const bounds = panel.getBoundingClientRect();
      const elements = document.querySelectorAll<HTMLElement>(selector);
      elements.forEach(element => {
        const box = element.getBoundingClientRect();
        const left = Math.max(0, bounds.left - box.left);
        const top = Math.max(0, bounds.top - box.top);
        const right = Math.min(box.width, bounds.right - box.left);
        const bottom = Math.min(box.height, bounds.bottom - box.top);
        if (right <= left || bottom <= top) { restore(element); return; }
        if (!saved.has(element)) saved.set(element, { value: element.style.getPropertyValue("clip-path"), priority: element.style.getPropertyPriority("clip-path") });
        element.style.clipPath = `polygon(evenodd, 0px 0px, ${box.width}px 0px, ${box.width}px ${box.height}px, 0px ${box.height}px, 0px 0px, ${left}px ${top}px, ${left}px ${bottom}px, ${right}px ${bottom}px, ${right}px ${top}px, ${left}px ${top}px)`;
      });
      saved.forEach((_, element) => { if (!element.isConnected) saved.delete(element); });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new MutationObserver(schedule);
    observer.observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
      saved.forEach((_, element) => restore(element));
    };
  }, [open]);


  const loadHistory = useCallback(async () => {
    if (historyLoadedRef.current || loadingHistory.current) return;
    loadingHistory.current = true;
    try {
      let saved: Conversation[];
      if (accountId) {
        const response = await fetch(`/api/account/conversations?account=${encodeURIComponent(accountId)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("history");
        const payload: { conversations: (Conversation & { version: number })[] } = await response.json();
        versions.current = new Map(payload.conversations.map(row => [row.id, row.version]));
        saved = payload.conversations;
      } else {
        saved = readHistory();
      }
      const view = readView();
      historyRef.current = saved;
      setHistory(saved);
      historyLoadedRef.current = true;
      setHistoryReady(true);
      setStorageError(false);
      if (saved.some(item => item.id === view.id)) {
        restoreScroll.current = view.scroll ?? 0;
        activeViewId.current = view.id ?? null;
        updateActiveId(view.id ?? null);
      }
      setPanelSize(view.size);
    } catch {
      setStorageError(true);
    } finally {
      loadingHistory.current = false;
    }
  }, [accountId]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  useEffect(() => {
    const openSelection = (event: Event) => {
      const detail = (event as CustomEvent<{ text: string; locale: string }>).detail;
      if (!detail?.text) return;
      void loadHistory();
      setOpen(true);
      setDraft(detail.locale === "en" ? `Help me understand this passage:\n“${detail.text}”` : `请帮我理解这段内容：\n“${detail.text}”`);
    };
    window.addEventListener("frontier-assistant-selection", openSelection);
    return () => window.removeEventListener("frontier-assistant-selection", openSelection);
  }, [loadHistory]);

  function updateScrollbar() {
    const list = listRef.current;
    if (!list) return;
    const track = list.clientHeight;
    const maxScroll = list.scrollHeight - track;
    const height = Math.min(80, track);
    setScrollbar({
      visible: maxScroll > 1,
      height,
      top: maxScroll > 0 ? (list.scrollTop / maxScroll) * (track - height) : 0,
    });
  }

  useEffect(() => {
    const list = listRef.current;
    if (!list || !historyOpen) return;
    const observer = new ResizeObserver(updateScrollbar);
    observer.observe(list);
    if (list.firstElementChild) observer.observe(list.firstElementChild);
    updateScrollbar();
    return () => observer.disconnect();
  }, [historyOpen, history]);

  useEffect(() => {
    const image = new Image();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    let alpha: Uint8ClampedArray | null = null;
    let width = 0;
    let height = 0;
    let pointerX = -1;
    let pointerY = -1;

    function updateHover() {
      const rect = spriteRef.current?.getBoundingClientRect();
      if (!rect || !alpha || pointerX < rect.left || pointerX >= rect.right || pointerY < rect.top || pointerY >= rect.bottom) {
        setHovered(false);
        return;
      }
      const x = Math.floor(((pointerX - rect.left) / rect.width) * width);
      const y = Math.floor(((pointerY - rect.top) / rect.height) * height);
      setHovered(alpha[(y * width + x) * 4 + 3] >= 64);
    }

    image.onload = () => {
      if (!context) return;
      width = image.naturalWidth / 7;
      height = image.naturalHeight;
      canvas.width = width;
      canvas.height = height;
      context.drawImage(image, 0, 0);
      alpha = context.getImageData(0, 0, width, height).data;
      updateHover();
    };
    image.src = "/paper-swan-frames.webp";
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      updateHover();
    };
    const leave = () => { pointerX = -1; pointerY = -1; setHovered(false); };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      image.onload = null;
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  useEffect(() => {
    if (frame === target) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(() => setFrame(target), 0);
      return () => window.clearTimeout(timer);
    }
    const nextFrame = frame + Math.sign(target - frame);
    const delay = STEP_DELAYS[Math.min(frame, nextFrame)];
    const timer = window.setTimeout(() => setFrame(nextFrame), delay);
    return () => window.clearTimeout(timer);
  }, [frame, target]);

  function queueWrite(id: string, conversation: Conversation | null) {
    if (!accountId) return;
    pendingWrites.current.set(id, conversation);
    writeQueue.current = writeQueue.current.then(async () => {
      const version = versions.current.get(id) ?? 0;
      if (conversation || version > 0) {
        const body = conversation ? {
          userId: accountId, operation: "save", version, id, title: conversation.title ?? null, messages: conversation.messages,
        } : { userId: accountId, operation: "delete", version, id };
        const response = await fetch("/api/account/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body, (key, value) =>
            key === "searchText" || key === "original" || key === "providerItems" ? undefined : value),
        });
        if (!response.ok) {
          if (response.status === 409) setSyncConflict(true);
          throw new Error("sync");
        }
        if (conversation) versions.current.set(id, (await response.json()).version);
        else versions.current.delete(id);
      }
      if (pendingWrites.current.get(id) === conversation) pendingWrites.current.delete(id);
      if (!pendingWrites.current.size) {
        setStorageError(false);
        setSyncConflict(false);
      }
    }).catch(() => setStorageError(true));
  }

  function saveHistory(next: Conversation[], changedId: string) {
    historyRef.current = next;
    setHistory(next);
    if (accountId) {
      queueWrite(changedId, next.find(item => item.id === changedId) ?? null);
      return;
    }
    try {
      // Keep the displayed answer, source links and excerpts. Provider payloads
      // include duplicate source text and can crowd out newer conversations.
      const serialized = JSON.stringify(next, (key, value) =>
        key === "searchText" || key === "original" || key === "providerItems" ? undefined : value,
      );
      localStorage.setItem(HISTORY_KEY, serialized);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  async function send(value: string, retry = false) {
    const text = value.trim();
    if (!text || pending || !historyReady) return;
    if (window.matchMedia("(max-width: 600px)").matches) { setError("对话功能目前仅在电脑版开放。"); return; }
    const path = window.location.pathname.match(/^\/item\/([^/]+)\/?$/);
    const pageCardId = path ? decodeURIComponent(path[1]) : window.location.pathname === "/item" ? new URLSearchParams(window.location.search).get("id") : null;
    const retriedMessage = retry ? [...(active?.messages ?? [])].reverse().find(message => message.role === "user") : undefined;
    const cardId = retriedMessage && "cardId" in retriedMessage ? retriedMessage.cardId ?? null : pageCardId;
    const conversation: Conversation = {
      id: active?.id ?? crypto.randomUUID(),
      title: active?.title,
      messages: retry && active ? (() => { const messages = [...active.messages]; if (messages.at(-1)?.role === "assistant") messages.pop(); return messages; })() : [...(active?.messages ?? []), { role: "user", text, cardId }],
    };
    scrollToQuestion.current = conversation.id;
    saveHistory(active ? history.map(item => item.id === active.id ? conversation : item) : [conversation, ...history], conversation.id);
    if (activeId !== conversation.id) setActiveId(conversation.id);
    setDraft("");
    setError("");
    setPending(true);
    setChecking(false);
    const controller = new AbortController();
    controllerRef.current = controller;
    let answer = "";
    const responseId = crypto.randomUUID();
    let citations: Citation[] = [];
    let missingCitation = false;
    let webCitations: WebCitation[] = [];
    let webUsed = false;
    let webStatus: Message["webStatus"];
    let providerItems: unknown[] | undefined;
    let finished = false;
    const updateAnswer = (persist = false) => {
      const updated = historyRef.current.map(item => item.id === conversation.id ? { ...item, messages: [...conversation.messages, { role: "assistant" as const, text: answer, cardId, responseId, webRequested: web, citations, missingCitation, webCitations, webUsed, webStatus, providerItems }] } : item);
      if (persist && updated.some(item => item.id === conversation.id)) saveHistory(updated, conversation.id);
      else { historyRef.current = updated; setHistory(updated); }
    };
    try {
      const { earlierContext, messages } = buildConversationContext(conversation.messages);
      const response = await fetch("/api/assistant/stream", { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId, web, locale, earlierContext, messages }) });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error === "configuration" ? "阅读助手尚未配置，请联系网站管理员。" : data.error === "credentials" ? "AI 服务密钥未通过验证，请检查本机配置。" : data.error === "busy" ? "助手正在忙，请稍后重试。" : "暂时无法回复，请稍后重试。");
      }
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let buffer = "";
      const consume = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as { type: string; text?: string; missingCitation?: boolean; citations?: Citation[]; webCitations?: WebCitation[]; webUsed?: boolean; webStatus?: Message["webStatus"]; providerItems?: unknown[]; responseId?: string; webRequested?: boolean };
        if (event.type === "delta") { answer += event.text ?? ""; updateAnswer(); }
        if (event.type === "replace") { answer = event.text ?? ""; updateAnswer(); }
        if (event.type === "checking") setChecking(true);
        if (event.type === "done") { finished = true; missingCitation = Boolean(event.missingCitation); citations = event.citations ?? []; webCitations = event.webCitations ?? []; webUsed = Boolean(event.webUsed); webStatus = event.webStatus; providerItems = event.providerItems; updateAnswer(true); }
        if (event.type === "error") throw new Error("回复中断，请重试。");
      };
      while (true) { const chunk = await reader.read(); if (chunk.done) break; buffer += decoder.decode(chunk.value, { stream: true }); const lines = buffer.split("\n"); buffer = lines.pop() ?? ""; lines.forEach(consume); }
      buffer += decoder.decode(); if (buffer.trim()) consume(buffer);
      if (!finished) throw new Error("回复中断，请重试。");
    } catch (reason) {
      if (answer) updateAnswer(true);
      setError(controller.signal.aborted ? "已停止生成。" : reason instanceof Error ? reason.message : "暂时无法回复，请稍后重试。");
    } finally { controllerRef.current = null; setPending(false); setChecking(false); }
  }
  function toggle() {
    if (!open) void loadHistory();
    else closeHistory();
    setOpen(!open);
  }

  function closeHistory() {
    setHistoryOpen(false);
    setMenuId(null);
    setRenameId(null);
  }

  function selectConversation(id: string | null) {
    setActiveId(id);
    setDraft("");
    setError("");
    closeHistory();
  }
  return (
    <>
    {open && <section ref={panelRef} className={styles.panel} style={panelSize ? {
      width: "min(" + panelSize.width + "px, calc(100vw - 32px))",
      height: "min(" + panelSize.height + "px, calc(100dvh - 82px))",
    } : undefined} data-assistant-open data-history-open={historyOpen} aria-label="阅读助手" onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      if (renameId) setRenameId(null);
      else if (menuId) setMenuId(null);
      else if (historyOpen) closeHistory();
      else toggle();
    }}>
      {["width", "height", "both"].map(axis => <button
        key={axis}
        type="button"
        className={styles.resizeHandle}
        data-axis={axis}
        aria-label={locale === "en" ? "Resize assistant " + axis : "调整助手" + (axis === "width" ? "宽度" : axis === "height" ? "高度" : "大小")}
        onPointerDown={event => {
          if (event.button !== 0 || !panelRef.current) return;
          const { width, height } = panelRef.current.getBoundingClientRect();
          drag.current = { x: event.clientX, y: event.clientY, width, height, axis };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          resizePanel(start.width + (axis === "height" ? 0 : start.x - event.clientX),
            start.height + (axis === "width" ? 0 : start.y - event.clientY));
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={event => {
          const delta = { ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24] }[event.key];
          if (!delta || !panelRef.current) return;
          event.preventDefault();
          const { width, height } = panelRef.current.getBoundingClientRect();
          resizePanel(width + (axis === "height" ? 0 : delta[0]), height + (axis === "width" ? 0 : delta[1]));
        }}
      />)}
      {!historyOpen && <button className={styles.historyToggle} type="button" onClick={() => setHistoryOpen(true)} aria-label="对话历史" aria-expanded={false}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h13m-5-5 5 5-5 5M20 5v14" /></svg></button>}
      <div className={styles.historyRail} inert={!historyOpen}>
        <aside className={styles.history} aria-label="对话历史">
          <button type="button" className={styles.newConversation} aria-label="新建对话" onClick={() => { selectConversation(null); inputRef.current?.focus(); }}>+</button>
          <div className={styles.historyScroll}>
          <div ref={listRef} className={styles.historyList} onScroll={updateScrollbar}><div>{history.map(conversation => {
            const { id } = conversation;
            const title = conversation.title ?? conversation.messages.find(message => message.role === "user")?.text;
            return <div key={id} onPointerLeave={event => {
              if (event.relatedTarget instanceof Node && menuRef.current?.contains(event.relatedTarget)) return;
              setMenuId(current => current === id ? null : current);
            }}>
              <div className={styles.historyRow} data-menu-open={menuId === id}>
                {renameId === id ? (
                  <form className={styles.rename} onSubmit={event => {
                    event.preventDefault();
                    const name = titleDraft.trim();
                    if (!name) return;
                    saveHistory(history.map(item => item.id === id ? { ...item, title: name } : item), id);
                    setRenameId(null);
                  }}>
                    <input aria-label="对话名称" autoFocus maxLength={180} value={titleDraft} onFocus={event => event.target.select()} onChange={event => setTitleDraft(event.target.value)} onBlur={() => setRenameId(null)} />
                  </form>
                ) : <>
                  <button className={styles.historyTitle} type="button" onClick={() => selectConversation(id)}>{title}</button>
                  <button className={styles.more} type="button" aria-label={`对话操作：${title}`} aria-expanded={menuId === id}
                    onClick={event => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      setMenuPosition({ left: rect.right, top: rect.top });
                      setMenuId(current => current === id ? null : id);
                    }}>
                    <span aria-hidden="true" />
                  </button>
                </>}
              </div>
              {menuId === id && createPortal(<div ref={menuRef} className={styles.historyActions} style={{ left: menuPosition.left, top: menuPosition.top }} onPointerLeave={() => setMenuId(null)} onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setMenuId(null);
              }}>
                <button type="button" onClick={() => {
                  if (!window.confirm(`删除「${title}」？`)) return;
                  saveHistory(history.filter(item => item.id !== id), id);
                  if (activeId === id) { setActiveId(null); setDraft(""); }
                  setMenuId(null);
                }}><span className={styles.trashIcon} aria-hidden="true" />Delete</button>
                <button type="button" onClick={() => {
                  setTitleDraft(title ?? "");
                  setRenameId(id);
                  setMenuId(null);
                }}><span className={styles.renameIcon} aria-hidden="true" />Rename</button>
              </div>, document.body)}
            </div>;
          })}</div></div>
          {scrollbar.visible && <div className={styles.historyTrack} aria-hidden="true">
            <div className={styles.historyThumb} style={{ height: scrollbar.height, top: scrollbar.top }} onPointerDown={event => {
              const list = listRef.current;
              if (!list) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              const startY = event.clientY;
              const startScroll = list.scrollTop;
              const thumb = event.currentTarget;
              const move = (moveEvent: PointerEvent) => {
                const travel = list.clientHeight - scrollbar.height;
                if (travel > 0) list.scrollTop = startScroll + (moveEvent.clientY - startY) * (list.scrollHeight - list.clientHeight) / travel;
              };
              const finish = () => {
                thumb.removeEventListener("pointermove", move);
                thumb.removeEventListener("pointerup", finish);
                thumb.removeEventListener("pointercancel", finish);
              };
              thumb.addEventListener("pointermove", move);
              thumb.addEventListener("pointerup", finish);
              thumb.addEventListener("pointercancel", finish);
            }} />
          </div>}
          </div>
        </aside>
      </div>
      <div className={styles.chat}>
        <div ref={conversationRef} data-assistant-conversation className={styles.conversation} aria-live="polite" onClick={closeHistory}
          onScroll={event => {
            if (!activeId || activeViewId.current !== activeId) return;
            restoreScroll.current = event.currentTarget.scrollTop;
            saveView({ ...readView(), id: activeId, scroll: restoreScroll.current });
          }}
          onClickCapture={event => {
            if (!activeId || activeViewId.current !== activeId || !(event.target instanceof Element) || !event.target.closest("a")) return;
            restoreScroll.current = event.currentTarget.scrollTop;
            saveView({ ...readView(), id: activeId, scroll: restoreScroll.current });
          }}>
          {!active?.messages.length && <p className={styles.feedback}>
            {preview ? (locale === "en" ? "Preview replies are simulated." : "原型使用示例回复。") : (locale === "en" ? "Messages are sent to the AI service to generate replies." : "消息会发送至 AI 服务以生成回复。")}
            {" "}{accountId ? (locale === "en" ? "History is saved to your account." : "对话历史保存在当前账号。") : (locale === "en" ? "Guest history stays in this browser." : "访客对话保存在当前浏览器。")}
          </p>}
          <div className={styles.thread}>{active?.messages.map((message, index) => (
            <div className={message.role === "user" ? styles.userMessage : styles.assistantMessage} data-assistant-question={message.role === "user" || undefined} key={index}><MessageText message={message} locale={locale} />{(message.webUsed || message.webStatus) && <p className={styles.sourceLabel}>{message.webStatus === "failed" ? (locale === "en" ? "Some web requests failed; check the sources." : "部分联网读取失败，请核对来源。") : message.webStatus === "unused" ? (locale === "en" ? "Web access was enabled but not used." : "已开启联网，但本轮未使用。") : (locale === "en" ? "Web access used" : "本轮已使用联网")}</p>}<SourceList message={message} locale={locale} />{message.role === "assistant" && message.text && !(pending && index === active.messages.length - 1) && <AssistantFeedback key={message.responseId ?? active.id + ":" + index} locale={locale} responseId={message.responseId} snapshot={{ question: active.messages.slice(0, index).reverse().find(item => item.role === "user")?.text ?? "", answer: message.text, cardId: message.cardId ?? active.messages.slice(0, index).reverse().find(item => item.role === "user")?.cardId ?? null, webRequested: message.webRequested, webStatus: message.webStatus ?? (message.webUsed ? "used" : undefined), citations: [...(message.citations ?? []), ...(message.webCitations ?? [])].slice(0, 100) }} />}</div>
          ))}</div>
          {pending && <p className={styles.feedback} role="status">{checking ? (locale === "en" ? "Checking citations…" : "正在检查引用…") : (locale === "en" ? "Thinking…" : "正在思考…")}</p>}
          {error && <p className={styles.feedback} role="alert">{error} {active && !pending && <button className={styles.retry} type="button" onClick={() => { const last = [...active.messages].reverse().find(message => message.role === "user"); if (last) void send(last.text, true); }}>{locale === "en" ? "Retry" : "重试"}</button>}</p>}
          {accountId && !historyReady && !storageError && <p className={styles.feedback} role="status">{locale === "en" ? "Loading conversation history…" : "正在读取账号对话…"}</p>}
          {storageError && <p className={styles.feedback} role="alert">
            {syncConflict ? (locale === "en" ? "This conversation changed in another session. Copy your unsynced text before reloading." : "对话已被另一个会话修改，请先复制未同步的内容，再刷新。")
              : accountId ? (locale === "en" ? "Could not sync the conversation." : "对话同步失败。") : (locale === "en" ? "This browser could not save the conversation." : "浏览器无法保存对话。")}
            {accountId && !syncConflict && <button className={styles.retry} type="button" onClick={() => {
              if (!historyReady) void loadHistory();
              else for (const [id, conversation] of pendingWrites.current) queueWrite(id, conversation);
            }}>{locale === "en" ? "Retry sync" : "重试同步"}</button>}
          </p>}
        </div>
        <form className={styles.composer} onSubmit={event => { event.preventDefault(); send(draft); }}>
          <div className={styles.webControls}><button className={styles.webToggle} type="button" aria-label={locale === "en" ? "Web search" : "联网搜索"} title={locale === "en" ? "Web search" : "联网搜索"} aria-pressed={web} onClick={() => setWeb(value => !value)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18M5.4 6.5h13.2M5.4 17.5h13.2" /></svg></button>{pending && <button type="button" onClick={() => controllerRef.current?.abort()}>{locale === "en" ? "Stop" : "停止"}</button>}</div>
          <div className={styles.inputLine}><textarea ref={inputRef} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send(draft);
            }
          }} rows={1} aria-label="输入消息" /></div>
          <button className={styles.sendButton} type="submit" disabled={!draft.trim() || pending || !historyReady} aria-label="发送"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7" /></svg></button>
        </form>
      </div>
    </section>}
    <button type="button" onClick={toggle} className={styles.trigger} aria-label={open ? "关闭阅读助手" : "打开阅读助手"} aria-expanded={open}>
      {hovered && <svg className={styles.ripples} viewBox="0 0 200 80" aria-hidden="true"><ellipse className={styles.rippleOne} cx="100" cy="40" rx="75" ry="23" /><ellipse className={styles.rippleTwo} cx="100" cy="40" rx="75" ry="23" /><ellipse className={styles.rippleThree} cx="100" cy="40" rx="75" ry="23" /></svg>}
      <span
      ref={spriteRef}
      className={`${styles.sprite} ${hovered ? styles.sinking : ""}`}
      aria-hidden="true"
      data-frame={frame + 1}
      style={{ backgroundPositionX: `${(frame / LAST_FRAME) * 100}%` }}
    /></button>
    </>
  );
}


