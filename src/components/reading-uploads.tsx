"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { ShelfBook } from "@/lib/preview-books";
import { accountBookLimit, accountBookMime } from "@/lib/account-books";
import { openReadingFile, ReadingFileError } from "@/lib/reading-file-text";
import { generatedReadingSchema } from "@/lib/generated-reading-map";
import styles from "./books-view.module.css";

type Stage = { phase: "cover" | "uploading" | "reading" | "generating"; progress: number };
type Failure = "restore" | "type" | "invalid" | "size" | "text" | "save" | "delete" | "generate" | "configuration" | "busy";
type FileRow = { id: string; filename: string; file?: File };

export function useReadingUploads(onAdded: () => void, { preview = false, accountId }: { preview?: boolean; accountId?: string } = {}) {
  const [queued, setQueued] = useState<FileRow[]>([]);
  const [books, setBooks] = useState<ShelfBook[]>([]);
  const [stages, setStages] = useState<Record<string, Stage>>({});
  const [failures, setFailures] = useState<Record<string, Failure>>({});
  const [message, setMessage] = useState<Failure>();
  const jobs = useRef(new Set<string>());
  const controller = useRef<AbortController | null>(null);
  const endpoint = accountId ? `/api/account/books?account=${encodeURIComponent(accountId)}` : undefined;
  const fileUrl = (id: string) => endpoint ? `${endpoint}&id=${encodeURIComponent(id)}` : undefined;

  useEffect(() => {
    if (!endpoint) return;
    let cancelled = false;
    const abort = new AbortController();
    controller.current = abort;
    const load = async (): Promise<ShelfBook[]> => {
      const response = await fetch(endpoint, { cache: "no-store", signal: abort.signal });
      if (!response.ok) throw new Error("Could not read account books");
      return (await response.json()).books;
    };
    void load().then((saved) => {
      if (cancelled) return;
      setBooks((previous) => {
        const seen = new Set(previous.map(({ id }) => id));
        return [...saved.filter(({ id }) => !seen.has(id)), ...previous];
      });
    }, () => {
      if (!cancelled) setMessage("restore");
    });
    return () => { cancelled = true; abort.abort(); };
  }, [endpoint]);

  function select(files: FileList | null) {
    const selected = Array.from(files ?? []);
    const ready = selected.filter((file) => /\.(epub|pdf)$/i.test(file.name) && file.size > 0);
    const pending = ready.map((file) => ({ id: crypto.randomUUID(), filename: file.name, file }));
    setMessage(selected.length === ready.length ? undefined : "type");
    setQueued((previous) => [...previous, ...pending]);
  }

  async function prepare(row: FileRow, existing?: ShelfBook) {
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
    const signal = controller.current?.signal;
    try {
      let file = row.file;
      if (!file) {
        const url = fileUrl(row.id);
        if (!url) throw new Error("Missing book file");
        const response = await fetch(url, { cache: "no-store", signal });
        if (!response.ok) throw new Error("Could not read original");
        file = new File([await response.blob()], row.filename);
      }
      if (!preview && file.size > accountBookLimit) throw new ReadingFileError("size");
      document = await openReadingFile(file);
      if (signal?.aborted) return;
      const { title, author } = document.metadata;
      if (!entry) {
        if (endpoint && preview) {
          setStages((previous) => ({ ...previous, [row.id]: { phase: "uploading", progress: 0 } }));
          const body = new FormData();
          body.set("id", row.id);
          body.set("title", title.slice(0, 300) || row.filename.slice(0, 300));
          body.set("author", author.slice(0, 300));
          body.set("file", file);
          const response = await fetch(endpoint, { method: "POST", body, signal });
          if (!response.ok) {
            if (response.status === 413) stageFailure = "size";
            throw new Error("Could not upload book");
          }
          entry = await response.json() as ShelfBook;
        } else if (endpoint) {
          setStages(previous => ({ ...previous, [row.id]: { phase: "uploading", progress: 0 } }));
          const url = fileUrl(row.id)!;
          const body = JSON.stringify({ id: row.id, title: title.trim().slice(0, 300) || row.filename, author: author.slice(0, 300), filename: row.filename, size: file.size });
          const headers = { "Content-Type": "application/json" };
          const request = await fetch(url, { method: "POST", headers, body, signal });
          if (!request.ok) throw new Error("Could not prepare upload");
          const { uploadUrl } = await request.json();
          if (uploadUrl) {
            const response = await fetch(uploadUrl, {
              method: "PUT", headers: { "Content-Type": accountBookMime(file.name), "Cache-Control": "max-age=0" },
              body: file, signal,
            });
            if (response.status === 413) throw new ReadingFileError("size");
          }
          const finish = await fetch(url, { method: "PUT", headers, body, signal });
          if (!finish.ok) throw new Error("Could not register uploaded book");
          entry = await finish.json() as ShelfBook;
        } else { throw new Error("Missing account"); }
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
      if (signal?.aborted) return;
      setStages((previous) => ({ ...previous, [row.id]: { phase: "generating", progress: 0.55 } }));
      const previewUrl = preview ? fileUrl(row.id) : undefined;
      const response = await fetch(previewUrl ?? "/api/books/generate", {
        method: previewUrl ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.slice(0, 180), author: author.slice(0, 180), text }),
        signal,
      });
      const payload = await response.json();
      if (!response.ok) {
        if (payload.error === "configuration" || payload.error === "busy") stageFailure = payload.error;
        throw new Error("Generation failed");
      }
      const diagram = generatedReadingSchema.parse(payload);
      const completed = { ...entry, diagram };
      stageFailure = "save";
      if (endpoint && !preview) {
        const sync = await fetch(fileUrl(row.id)!, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(diagram), signal,
        });
        if (!sync.ok) throw new Error("Could not save diagram");
      }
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
      if (saved) {
        const url = fileUrl(row.id);
        if (url) {
          const response = await fetch(url, { method: "DELETE", signal: controller.current?.signal });
          if (!response.ok && response.status !== 404) throw new Error("Could not remove book");
        }
      }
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

  return { select, prepare, remove, queued, books, stages, message, failures, fileUrl, preview };
}

export function readingUploadMessage(failure: Failure, english: boolean) {
  const messages: Record<Failure, [string, string]> = {
    restore: ["暂时无法读取书库。", "Could not load the library."],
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
                <span className={styles.uploadName} title={row.filename}>
                  {row.filename}
                  {failure && <small role="status">{readingUploadMessage(failure, english)}</small>}
                </span>
                {row.saved ? <span className={styles.uploadState} role="status">{copy("已加入书库", "Added to library")}</span>
                  : stage ? <span className={styles.uploadState} role="status">{stage.phase === "uploading" ? copy("正在上传原文件…", "Uploading original…") : copy("正在读取书籍…", "Reading book…")}</span>
                  : <button className={styles.icon} type="button" onClick={() => void uploads.prepare(row)}
                      aria-label={copy(`确认上传 ${row.filename}`, `Confirm upload of ${row.filename}`)} title={copy("确认上传", "Confirm upload")}>
                      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6" /></svg>
                    </button>}
                {row.saved && <a href={uploads.fileUrl(row.id)} download className={styles.uploadState}
                  aria-label={copy(`下载 ${row.filename}`, `Download ${row.filename}`)}>{copy("下载", "Download")}</a>}
                <button className={styles.icon} type="button" disabled={Boolean(stage)} onClick={() => {
                  if (!row.saved || window.confirm(copy(`从账号书库删除「${row.filename}」和导图？`, `Delete “${row.filename}” and its diagram?`))) void uploads.remove(row, row.saved);
                }}
                  aria-label={copy(`删除 ${row.filename}`, `Delete ${row.filename}`)} title={copy("删除", "Delete")}>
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
