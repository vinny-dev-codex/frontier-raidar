import { unzipSync } from "fflate";
import { z } from "zod";
import { generatedReadingSchema, type GeneratedReadingMap } from "./generated-reading-map";

export const previewBookLimit = 80 * 1024 * 1024;
export const bookMetadata = z.object({
  id: z.uuid(), title: z.string().trim().min(1).max(300), author: z.string().trim().max(300),
});
export const diagramInput = z.object({ text: z.string().trim().min(100).max(100000) });
export type ShelfBook = z.infer<typeof bookMetadata> & {
  filename: string;
  file?: File;
  cover?: string;
  diagram?: GeneratedReadingMap;
};

export function previewBookMime(filename: string, bytes: Uint8Array) {
  if (/\.pdf$/i.test(filename) && Buffer.from(bytes.subarray(0, 1024)).includes("%PDF-")) {
    return "application/pdf";
  }
  if (/\.epub$/i.test(filename) && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      const files = unzipSync(bytes, { filter: file => file.name === "mimetype" && file.originalSize === 20 });
      if (files.mimetype && Buffer.from(files.mimetype).toString("ascii") === "application/epub+zip") {
        return "application/epub+zip";
      }
    } catch {}
  }
  return null;
}

export function makePreviewBookDiagram(text: string) {
  const passage = Array.from(text.replace(/\s+/g, " ").trim());
  const sections = [["开篇", "Opening"], ["中段", "Middle"], ["后段", "Closing"]];
  const topics = sections.map(([zh, en], i) => {
    const part = passage.slice(Math.floor(passage.length * i / 3), Math.floor(passage.length * (i + 1) / 3)).join("");
    const sample = part.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    return {
      zh, en,
      details: [{
        zh: Array.from(sample).slice(0, 8).join("").trim() || "片段",
        en: Array.from(sample).slice(0, 40).join("").trim() || "Excerpt",
        target: (i + 1) % 3, relationZh: "段落索引", relationEn: "Passage reference",
      }],
    };
  });
  return generatedReadingSchema.parse({
    category: "self", topics,
    relations: [0, 1].map(from => ({ from, to: from + 1, zh: "阅读顺序", en: "Reading order", kind: "direction" })),
  });
}
