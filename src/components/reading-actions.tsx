"use client";

import { useState } from "react";
import Link from "next/link";
import { useAccountReading } from "./account-reading";

export function ReadingActions({ itemId, locale = "zh", compact = false }: { itemId: string; locale?: "zh" | "en"; compact?: boolean }) {
  const { snapshot, failed, pending, update, refresh } = useAccountReading();
  const [error, setError] = useState(false);
  const en = locale === "en";
  const saved = Boolean(snapshot?.states?.[itemId]?.saved);
  const read = Boolean(snapshot?.states?.[itemId]?.read);
  const disabled = pending.has(itemId) || (!snapshot && !failed && Boolean(update));
  const login = !snapshot?.user && !disabled && !failed;
  const loginHref = `/account?item=${encodeURIComponent(itemId)}`;

  async function toggle(field: "saved" | "read") {
    setError(false);
    if (failed) {
      refresh();
      setError(true);
      return;
    }
    if (!snapshot?.user) return;
    setError(!await update?.(itemId, field === "saved" ? { saved: !saved } : { read: !read }));
  }

  const failure = error && <span className="reading-sync-error" role="status">
    {en ? "Could not sync. Please try again." : "同步失败，请重试。"}
  </span>;
  if (compact) {
    const label = en ? (saved ? "Remove from saved" : "Save for later") : (saved ? "取消收藏" : "收藏，稍后阅读");
    const icon = <svg aria-hidden="true" fill={saved ? "currentColor" : "none"} height="22" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" width="22">
        <path d="m12 3 2.78 5.63 6.22.91-4.5 4.39 1.06 6.2L12 17.2l-5.56 2.93 1.06-6.2L3 9.54l6.22-.91L12 3Z" />
      </svg>;
    if (login) return <Link className="card-save-button" href={loginHref} prefetch={false} aria-label={label} title={label}>{icon}</Link>;
    const button = <button className="card-save-button" aria-label={label} title={label} aria-pressed={saved}
      disabled={disabled} type="button" onClick={() => void toggle("saved")}>
      {icon}
    </button>;
    return failure ? <span className="reading-save-feedback">{button}{failure}</span> : button;
  }
  return <div className="reading-actions" aria-label={en ? "Reading actions" : "阅读操作"}>
    {login ? <Link href={loginHref} prefetch={false}>{en ? "Save" : "收藏"}</Link> : <button type="button" aria-pressed={saved} disabled={disabled} onClick={() => void toggle("saved")}>
      {en ? (saved ? "Saved" : "Save") : (saved ? "已收藏" : "收藏")}
    </button>}
    {snapshot?.user && <button type="button" aria-pressed={read} disabled={disabled} onClick={() => void toggle("read")}>
      {en ? (read ? "Read" : "Mark as read") : (read ? "已读" : "标为已读")}
    </button>}
    {failure}
  </div>;
}
