"use client";

import { SOURCE_CATEGORY_LABELS, SOURCE_DESCRIPTIONS } from "@/lib/source-descriptions";
import { useReadingLanguage } from "./reading-language";

export function VideoSourceDescription({ id, category }: { id: string; category: string }) {
  const locale = useReadingLanguage();
  return <p>{SOURCE_DESCRIPTIONS[id]?.[locale] ?? category}</p>;
}

export function VideoSourceTopline({ priority, phase, category }: { priority: number; phase: number; category: string }) {
  const english = useReadingLanguage() === "en";
  return <div className="item-card-topline">
    <span className={`source-health phase-${phase}`}>{english ? "Priority" : "优先级"} {priority}</span>
    <span>{english ? SOURCE_CATEGORY_LABELS[category] ?? category : category}</span>
  </div>;
}
