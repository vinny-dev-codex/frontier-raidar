"use client";

import { SOURCE_CATEGORY_LABELS, SOURCE_DESCRIPTIONS } from "@/lib/source-descriptions";
import { useReadingLanguage } from "./reading-language";

export function VideoSourceDescription({ id, category }: { id: string; category: string }) {
  const locale = useReadingLanguage();
  return <p>{SOURCE_DESCRIPTIONS[id]?.[locale] ?? category}</p>;
}

export function VideoSourceTopline({ category }: { category: string }) {
  const english = useReadingLanguage() === "en";
  return <div className="item-card-topline">
    <span>{english ? SOURCE_CATEGORY_LABELS[category] ?? category : category}</span>
  </div>;
}
