export type BookMetadata = { title: string; author: string; isbn?: string };
type ReadingDocument = {
  metadata: BookMetadata;
  extract: (progress: (fraction: number) => void) => Promise<string>;
  close?: () => Promise<void>;
};

const TEXT_LIMIT = 96_000;
const MAX_FILE_BYTES = 80 * 1024 * 1024;
const MAX_DOCUMENT_UNITS = 160;

export class ReadingFileError extends Error {
  constructor(readonly code: "invalid" | "size" | "text") {
    super(code);
  }
}

function text(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function sampleUnit(value: string, budget: number) {
  const normalized = text(value);
  if (normalized.length <= budget) return normalized;
  const third = Math.floor((budget - 8) / 3);
  const middle = Math.floor((normalized.length - third) / 2);
  return [normalized.slice(0, third), normalized.slice(middle, middle + third), normalized.slice(-third)].join(" … ");
}

async function sampleBook<T>(units: T[], read: (unit: T) => Promise<string>, progress: (fraction: number) => void) {
  const count = Math.min(units.length, MAX_DOCUMENT_UNITS);
  const limit = Math.floor(TEXT_LIMIT / Math.max(1, count)) - 1;
  const samples: string[] = [];
  for (let index = 0; index < count; index++) {
    const unit = units[Math.round(index * (units.length - 1) / Math.max(1, count - 1))];
    samples.push(sampleUnit(await read(unit), limit));
    progress((index + 1) / count);
  }
  const result = samples.filter(Boolean).join("\n");
  if (result.length < 100) throw new ReadingFileError("text");
  return result;
}

async function pdf(file: File, fallback: string): Promise<ReadingDocument> {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    const { info, metadata } = await document.getMetadata();
    const properties = info as { Title?: string; Author?: string };
    return {
      metadata: {
        title: metadata?.get("dc:title") || properties.Title?.trim() || fallback,
        author: metadata?.get("dc:creator") || properties.Author?.trim() || "",
      },
      extract: (progress) => sampleBook(Array.from({ length: document.numPages }, (_, i) => i + 1), async (number) => {
        const page = await document.getPage(number);
        try {
          const content = await page.getTextContent();
          return content.items.map((item) => "str" in item ? item.str : "").join(" ");
        } finally {
          page.cleanup();
        }
      }, progress),
      close: () => task.destroy(),
    };
  } catch (error) {
    await task.destroy().catch(() => undefined);
    throw error;
  }
}

async function epub(file: File, fallback: string): Promise<ReadingDocument> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parser = new DOMParser();
  function xml(entries: Record<string, Uint8Array>, path: string) {
    const entry = entries[path];
    if (!entry) throw new ReadingFileError("invalid");
    return parser.parseFromString(strFromU8(entry), "application/xml");
  }
  const container = unzipSync(bytes, { filter: ({ name, originalSize }) => name === "META-INF/container.xml" && originalSize < 256_000 });
  const root = xml(container, "META-INF/container.xml").getElementsByTagNameNS("*", "rootfile")[0]?.getAttribute("full-path");
  if (!root) throw new ReadingFileError("invalid");
  const manifest = unzipSync(bytes, { filter: ({ name, originalSize }) => name === root && originalSize < 2_000_000 });
  const opf = xml(manifest, root);
  const value = (name: string) => opf.getElementsByTagNameNS("*", name)[0]?.textContent?.trim() ?? "";
  const isbn = [...opf.getElementsByTagNameNS("*", "identifier")].map((entry) => (entry.textContent ?? "").match(/(?:97[89][-\s]?)?(?:\d[-\s]?){9}[\dXx]/)?.[0]).find(Boolean);
  const base = new URL(root, "https://epub.invalid/");
  const items = new Map([...opf.getElementsByTagNameNS("*", "item")].map((item) => [item.getAttribute("id"), item.getAttribute("href")]));
  const chapters = [...opf.getElementsByTagNameNS("*", "itemref")].flatMap((item) => {
    const href = items.get(item.getAttribute("idref"));
    if (!href) return [];
    const chapter = new URL(href, base);
    return chapter.origin === base.origin ? [decodeURIComponent(chapter.pathname.slice(1))] : [];
  });
  return {
    metadata: { title: value("title") || fallback, author: value("creator"), isbn },
    extract: async (progress) => {
      const wanted = new Set(chapters);
      let total = 0;
      const contents = unzipSync(bytes, { filter: ({ name, originalSize }) => {
        if (!wanted.has(name) || originalSize > 8_000_000) return false;
        total += originalSize;
        if (total > 40_000_000) throw new ReadingFileError("size");
        return true;
      }});
      return sampleBook(chapters, async (chapter) => {
        if (!contents[chapter]) return "";
        const page = xml(contents, chapter);
        const body = page.getElementsByTagNameNS("*", "body")[0];
        if (!body) return "";
        body.querySelectorAll("script, style, nav, svg").forEach((element) => element.remove());
        body.querySelectorAll("p, li, br, div, section, h1, h2, h3").forEach((element) => element.after(" "));
        return body.textContent ?? "";
      }, progress);
    },
  };
}

export async function openReadingFile(file: File): Promise<ReadingDocument> {
  if (file.size > MAX_FILE_BYTES) throw new ReadingFileError("size");
  const fallback = file.name.replace(/\.(?:epub|pdf)$/i, "").trim() || file.name;
  try {
    if (/\.pdf$/i.test(file.name)) return await pdf(file, fallback);
    if (/\.epub$/i.test(file.name)) return await epub(file, fallback);
  } catch {
    throw new ReadingFileError("invalid");
  }
  throw new ReadingFileError("invalid");
}
