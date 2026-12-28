"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import styles from "./swan-assistant.module.css";

const categories = [
  ["answer", "回答错误或遗漏", "Incorrect or incomplete answer"],
  ["citation", "引用问题", "Citation issue"],
  ["retrieval", "跨卡检索", "Cross-card search"],
  ["web", "联网问题", "Web access"],
  ["diagram", "图表问题", "Diagram issue"],
  ["experience", "操作不顺", "Usability issue"],
  ["other", "其他", "Other"],
];

export function AssistantFeedback({ responseId, snapshot, locale }: {
  responseId?: string;
  snapshot: object;
  locale: string;
}) {
  const en = locale === "en";
  const formId = useId();
  const label = en ? "Report a problem" : "反馈问题";
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("answer");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "saved" | "error">("idle");
  const [legacyId, setLegacyId] = useState<string>();
  const feedbackRef = useRef<HTMLDivElement>(null);
  const reposition = useRef(false);

  useLayoutEffect(() => {
    if (!reposition.current) return;
    reposition.current = false;
    const target = feedbackRef.current;
    const viewport = target?.closest<HTMLElement>("[data-assistant-conversation]");
    if (!target || !viewport) return;
    const bounds = target.getBoundingClientRect();
    const visible = viewport.getBoundingClientRect();
    const delta = bounds.height > viewport.clientHeight - 16 || bounds.top < visible.top + 8
      ? bounds.top - visible.top - 8
      : Math.max(0, bounds.bottom - visible.bottom + 8);
    if (delta) viewport.scrollBy({ top: delta, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [open]);

  return <div ref={feedbackRef} className={styles.answerFeedback}>
    <button type="button" className={styles.feedbackIcon} aria-label={label} title={label}
      aria-expanded={open} onClick={() => {
        if (state === "saved") return;
        reposition.current = true;
        setOpen(!open);
      }}>
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 4.5h-3l-3.6-1.2a7 7 0 0 0-2.2-.3H8a2 2 0 0 0-2 2v.4a2 2 0 0 0-1.3 2.5 2 2 0 0 0-.6 2.7A2 2 0 0 0 6 14h5l-1 4a2.3 2.3 0 0 0 2.3 3h.4l1.2-4.5 3.1-4H20z" />
      </svg>
    </button>
    {state === "saved" && <span role="status">{en ? "Feedback saved" : "反馈已提交"}</span>}
    {open && state !== "saved" && <form onSubmit={async event => {
      event.preventDefault();
      if (state === "sending") return;
      const id = responseId ?? legacyId ?? crypto.randomUUID();
      setLegacyId(id);
      setState("sending");
      try {
        const response = await fetch("/api/assistant/feedback", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ responseId: id, category, note, snapshot }),
        });
        if (!response.ok) throw new Error("save");
        setState("saved");
        reposition.current = true;
        setOpen(false);
      } catch { setState("error"); }
    }}>
      <div className={styles.feedbackHeading}>
        <span id={`feedback-category-${formId}`}>{en ? "Problem type" : "问题类型"}</span>
        <button className={styles.feedbackIcon} type="submit" disabled={state === "sending"}
          aria-label={en ? "Submit feedback" : "提交反馈"} title={en ? "Submit feedback" : "提交反馈"}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V4m-6 6 6-6 6 6" /></svg>
        </button>
      </div>
      <details className={styles.feedbackCategories}>
        <summary>{categories.find(([key]) => key === category)?.[en ? 2 : 1]}</summary>
        <div role="group" aria-labelledby={`feedback-category-${formId}`}>
          {categories.map(([key, zh, english]) => <button key={key} type="button" aria-pressed={category === key}
            onClick={event => {
              setCategory(key);
              const details = event.currentTarget.closest("details");
              if (details) {
                details.open = false;
                details.querySelector("summary")?.focus();
              }
            }}>{en ? english : zh}</button>)}
        </div>
      </details>
      <label>{en ? "Details (optional)" : "补充说明（选填）"}
        <textarea value={note} maxLength={2000} onChange={event => setNote(event.target.value)} />
      </label>
      <p className={styles.feedbackThanks}>{en ? "Thank you for your valuable feedback. I take it seriously." : "感谢你的宝贵意见，我很重视它。"}</p>
      {state === "error" && <p role="alert">{en ? "Could not save feedback. Please retry." : "反馈未保存，请重试。"}</p>}
    </form>}
  </div>;
}
