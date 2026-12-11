"use client";

import Link from "next/link";

export function CollapseCard({ locale, href }: { locale: "zh" | "en"; href?: string }) {
  const label = locale === "en" ? "Collapse knowledge card" : "收回知识卡片";
  const content = <><span>{locale === "en" ? "Collapse" : "收回"}</span><span className="collapse-triangle" aria-hidden="true" /></>;
  if (href) return <Link href={href} className="collapse-card-button" aria-label={label} title={label}>{content}</Link>;
  return <button type="button" className="collapse-card-button" aria-label={label} title={label} onClick={(event) => {
    const details = event.currentTarget.closest("details");
    if (!details) return;
    details.open = false;
    details.querySelector("summary")?.focus({ preventScroll: true });
    details.closest("article")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }}>{content}</button>;
}
