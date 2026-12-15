"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { deleteReadingFile, listReadingFiles, saveReadingFile, type SavedReadingFile } from "@/lib/reading-uploads";
import { openReadingFile, ReadingFileError, type BookMetadata } from "@/lib/reading-file-text";
import { generatedReadingSchema } from "@/lib/generated-reading-map";
import styles from "./books-view.module.css";

type Stage = { phase: "cover" | "reading" | "generating"; progress: number };
type Failure = "restore" | "type" | "invalid" | "size" | "text" | "save" | "delete" | "generate" | "configuration" | "busy";
type FileRow = { id: string; file: File };

async function findCover({ title, author, isbn }: BookMetadata) {
  const params = new URLSearchParams({ title: title.slice(0, 160), author: author.slice(0, 160), isbn: isbn ?? "" });
  try {
    const response = await fetch("/api/books/douban-cover?" + params, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return undefined;
    const cover = await response.blob();
    if (cover.size > 0 && cover.size <= 2_000_000) {
      const decoded = await createImageBitmap(cover);
      decoded.close();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(cover);
      });
    }
  } catch {
    // A missing cover uses the same placeholder as the search results.
  }
  return undefined;
}

export function useReadingUploads(onAdded: () => void) {
  const [queued, setQueued] = useState<FileRow[]>([]);
  const [books, setBooks] = useState<SavedReadingFile[]>([]);
  const [stages, setStages] = useState<Record<string, Stage>>({});
  const [failures, setFailures] = useState<Record<string, Failure>>({});
  const [message, setMessage] = useState<Failure>();
  const jobs = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;
    void listReadingFiles().then((saved) => {
      if (cancelled) return;
      setBooks((previous) => {
        const seen = new Set(previous.map(({ id }) => id));
        return [...saved.filter(({ id }) => !seen.has(id)).map((entry) => ({
          ...entry, title: entry.title || entry.file.name.replace(/\.(?:epub|pdf)$/i, ""), author: entry.author ?? "",
        })), ...previous];
      });
    }, () => {
      if (!cancelled) setMessage("restore");
    });
    return () => { cancelled = true; };
  }, []);

  function select(files: FileList | null) {
    const selected = Array.from(files ?? []);
    const ready = selected.filter((file) => /\.(epub|pdf)$/i.test(file.name) && file.size > 0);
    const pending = ready.map((file) => ({ id: crypto.randomUUID(), file }));
    setMessage(selected.length === ready.length ? undefined : "type");
    setQueued((previous) => [...previous, ...pending]);
  }

  async function prepare(row: FileRow, existing?: SavedReadingFile) {
    if (jobs.current.has(row.id)) return;
    jobs.current.add(row.id);
    setFailures((previous) => {
      const next = { ...previous };
      delete next[row.id];
      return next;
    });
    setStages((previous) => ({ ...previous, [row.id]: { phase: existing ? "reading" : "cover", progress: 0 } }));
    let entry = existing;
    let document: Awaited<ReturnType<typeof openReadingFile>> | undefined;
    let stageFailure: Failure = "save";
    try {
      document = await openReadingFile(row.file);
      const { title, author } = document.metadata;
      if (!entry) {
        const cover = await findCover(document.metadata);
        entry = { ...row, title, author, cover };
        await saveReadingFile(entry);
        const added = entry;
        setBooks((previous) => [...previous, added]);
        setQueued((previous) => previous.filter(({ id }) => id !== row.id));
        if (queued.length === 1) onAdded();
        // Show the new cover before the progress overlay appears.
        await new Promise((resolve) => window.setTimeout(resolve, 120));
      }

      // The bookshelf sees the book only after cover lookup and persistence.
      stageFailure = "generate";
      setStages((previous) => ({ ...previous, [row.id]: { phase: "reading", progress: 0.08 } }));
      const text = await document.extract((fraction) => {
        setStages((previous) => ({ ...previous, [row.id]: { phase: "reading", progress: 0.08 + 0.47 * fraction } }));
      });
      setStages((previous) => ({ ...previous, [row.id]: { phase: "generating", progress: 0.55 } }));
      const response = await fetch("/api/books/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.slice(0, 180), author: author.slice(0, 180), text }),
      });
      const payload = await response.json();
      if (!response.ok) {
        if (payload.error === "configuration" || payload.error === "busy") stageFailure = payload.error;
        throw new Error("Generation failed");
      }
      const diagram = generatedReadingSchema.parse(payload);
      const completed = { ...entry, diagram };
      stageFailure = "save";
      await saveReadingFile(completed);
      setBooks((previous) => previous.map((book) => book.id === row.id ? completed : book));
    } catch (error) {
      setFailures((previous) => ({ ...previous, [row.id]: error instanceof ReadingFileError ? error.code : stageFailure }));
    } finally {
      await document?.close?.().catch(() => undefined);
      jobs.current.delete(row.id);
      setStages((previous) => {
        const next = { ...previous };
        delete next[row.id];
        return next;
      });
    }
  }

  async function remove(row: FileRow, saved: boolean) {
    if (jobs.current.has(row.id)) return;
    jobs.current.add(row.id);
    setMessage(undefined);
    try {
      if (saved) await deleteReadingFile(row.id);
      setBooks((previous) => previous.filter(({ id }) => id !== row.id));
      setQueued((previous) => previous.filter(({ id }) => id !== row.id));
      setFailures((previous) => {
        const next = { ...previous };
        delete next[row.id];
        return next;
      });
    } catch {
      setMessage("delete");
    } finally {
      jobs.current.delete(row.id);
    }
  }

  return { select, prepare, remove, queued, books, stages, message, failures };
}

export function readingUploadMessage(failure: Failure, english: boolean) {
  const messages: Record<Failure, [string, string]> = {
    restore: ["暂时无法读取此浏览器保存的电子书。", "Could not read books saved in this browser."],
    type: ["请选择有效的 EPUB 或文字型 PDF 文件。", "Choose a nonempty EPUB or text-based PDF."],
    invalid: ["无法打开此文件。请选择未加密的 EPUB 或 PDF。", "Could not open this file. Choose an unencrypted EPUB or PDF."],
    size: ["这本书超过当前可处理的大小。", "This file exceeds the current processing size limit."],
    text: ["未读取到足够文字，请使用 EPUB 或文字型 PDF。", "Too little readable text. Use an EPUB or a text-based PDF."],
    save: ["保存失败，请重试。", "Could not save this file. Try again."],
    delete: ["删除失败，请重试。", "Could not delete this file. Try again."],
    generate: ["导图制作失败，可以点击封面重试。", "The diagram could not be made. Select the cover to retry."],
    configuration: ["本站尚未配置 AI 导图服务。", "AI diagram generation is not configured."],
    busy: ["AI 导图服务正忙，请稍后重试。", "AI diagram generation is busy. Try again shortly."],
  };
  return messages[failure][english ? 1 : 0];
}

export function ReadingUploads({ input, english, uploads }: {
  input: RefObject<HTMLInputElement | null>;
  english: boolean;
  uploads: ReturnType<typeof useReadingUploads>;
}) {
  const copy = (zh: string, en: string) => english ? en : zh;
  const rows = [...uploads.queued.map((row) => ({ ...row, saved: false })),
    ...uploads.books.map((book) => ({ ...book, saved: true }))];

  return (
    <>
      <input ref={input} type="file" multiple hidden accept=".epub,.pdf,application/epub+zip,application/pdf"
        aria-label={copy("选择 EPUB 或文字型 PDF", "Select EPUB or text-based PDF")}
        onChange={(event) => {
          uploads.select(event.currentTarget.files);
          event.currentTarget.value = "";
        }} />
      {rows.length > 0 && (
        <ul className={styles.uploads} aria-label={copy("电子书文件", "E-book files")}>
          {rows.map((row) => {
            const stage = uploads.stages[row.id];
            const failure = uploads.failures[row.id];
            return (
              <li key={row.id} className={styles.uploadRow}>
                <span className={styles.uploadName} title={row.file.name}>
                  {row.file.name}
                  {failure && <small role="status">{readingUploadMessage(failure, english)}</small>}
                </span>
                {row.saved ? <span className={styles.uploadState} role="status">{copy("已加入书库", "Added to library")}</span>
                  : stage ? <span className={styles.uploadState} role="status">{copy("正在匹配封面…", "Finding cover…")}</span>
                  : <button className={styles.icon} type="button" onClick={() => void uploads.prepare(row)}
                      aria-label={copy(`确认上传 ${row.file.name}`, `Confirm upload of ${row.file.name}`)} title={copy("确认上传", "Confirm upload")}>
                      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
                    </button>}
                <button className={styles.icon} type="button" disabled={Boolean(stage)} onClick={() => void uploads.remove(row, row.saved)}
                  aria-label={copy(`删除 ${row.file.name}`, `Delete ${row.file.name}`)} title={copy("删除", "Delete")}>
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16m-14 0 1 13h10l1-13M9 7V4h6v3m-5 4v5m4-5v5" /></svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {uploads.message && <p className={styles.status} role="alert">{readingUploadMessage(uploads.message, english)}</p>}
    </>
  );
}
