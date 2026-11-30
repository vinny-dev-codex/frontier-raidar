import type { Metadata } from "next";
import { LongformView } from "@/components/longform-view";

export const metadata: Metadata = { title: "深读" };

export default function LongformPage() {
  return <LongformView />;
}
