"use client";

import Image from "next/image";
import Link from "next/link";
import { MermaidReadingMap } from "./mermaid-reading-map";
import { ReadingUploads, readingUploadMessage, useReadingUploads } from "./reading-uploads";
import { useRef, useState, type FormEvent } from "react";
import { ThinkingOrb } from "thinking-orbs";
import type { ShelfBook } from "@/lib/preview-books";
import { useAccountReading } from "./account-reading";
import type { GeneratedReadingMap } from "@/lib/generated-reading-map";
import { useReadingLanguage } from "./reading-language";
import styles from "./books-view.module.css";

type Pair = [string, string];
type Book = {
  cover: string;
  title: Pair;
  author: string;
  branches: [Pair, Pair, Pair][];
};

const books: Book[] = [
  {
    cover: "/disquiet-cover.jpeg", title: ["惶然录", "The Book of Disquiet"],
    author: "Fernando Pessoa", branches: [],
  },
  {
    cover: "/protocols-cover.jpg", title: ["Protocols", "Protocols"],
    author: "Andrew D. Huberman", branches: [],
  },
  {
    cover: "/atomic-habits.jpg", title: ["原子习惯", "Atomic Habits"], author: "James Clear",
    branches: [
      [["提示", "Cue"], ["把书放在枕边", "Leave a book on the pillow"], ["刷牙后翻开书", "Open it after brushing"]],
      [["渴望", "Craving"], ["喜好与任务配对", "Pair pleasure with effort"], ["加入阅读小组", "Join a reading group"]],
      [["行动", "Response"], ["减少准备步骤", "Remove setup steps"], ["从两分钟开始", "Start with two minutes"]],
      [["奖励", "Reward"], ["读完立即打卡", "Track each session"], ["避免连续中断", "Never miss twice"]],
      [["身份认同", "Identity"], ["读完一本 → 成为读者", "Finish a book → be a reader"], ["每次行动都是一票", "Each action casts a vote"]],
      [["复利效应", "Compounding"], ["微小改进逐日累积", "Small gains add up"], ["突破停滞期", "Break through plateaus"]],
    ],
  },
  {
    cover: "/next-5000-days.jpg", title: ["5000天后的世界", "The Next 5,000 Days"], author: "Kevin Kelly",
    branches: [
      [["镜像世界", "Mirrorworld"], ["网页 → 社交 → 空间", "Web → social → spatial"], ["数字孪生连接现实", "Digital twins of places"]],
      [["远程协作", "Collaboration"], ["共享三维模型", "Shared 3D models"], ["增强现实现场指导", "AR guidance on site"]],
      [["人工智能", "Intelligence"], ["专用智能分工", "Specialized AI tools"], ["人与机器互补", "Human–AI teamwork"]],
      [["平台经济", "Platforms"], ["数据共享与定价", "Data sharing and pricing"], ["谁控制访问权？", "Who controls access?"]],
      [["科技地理", "Geography"], ["亚洲城市网络", "Asian city networks"], ["发明地与普及地", "Invention vs. adoption"]],
      [["创新与选择", "Innovation"], ["试错推动技术演进", "Learning through failure"], ["谁获得更多选择？", "Who gains new choices?"]],
    ],
  },
];

type Result = { title: string; author: string; year: string; url: string; cover?: string };
type OpenBook = { id: string; title: Pair; author: string; diagram?: GeneratedReadingMap };

function Thumbnail({ result }: { result: Result }) {
  const [failed, setFailed] = useState(false);
  return result.cover && !failed
    ? <Image className={styles.thumb} src={result.cover} alt="" width={44} height={66} unoptimized onError={() => setFailed(true)} />
    : <span className={styles.placeholder} aria-hidden />;
}

function CoverProgress({ label, progress }: { label: string; progress?: number }) {
  return (
    <span className={styles.coverProgress} role="progressbar" aria-label={label} aria-valuenow={progress}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className={styles.progressTrack} cx="18" cy="18" r="13" />
        <circle className={progress === undefined ? styles.progressWaiting : styles.progressValue} cx="18" cy="18" r="13"
          pathLength="100" strokeDasharray={`${progress ?? 30} 100`} />
      </svg>
    </span>
  );
}

const TEST_COVERS = ["Salt Wind EPUB Test Reader", "Salt Wind PDF Test Reader"];

function TestCoverProgress({ label }: { label: string }) {
  return (
    <span className={`${styles.coverProgress} ${styles.orbProgress}`} role="progressbar" aria-label={label}>
      <ThinkingOrb state="breathing" size={64} theme="dark" speed={0.4} aria-hidden="true" />
    </span>
  );
}

function TestCover({ title, english }: { title: string; english: boolean }) {
  const [loading, setLoading] = useState(false);
  return (
    <button className={styles.cover} type="button" aria-label={title}
      title={english ? "Toggle test loading animation" : "切换测试加载动画"}
      aria-pressed={loading} onClick={() => setLoading((current) => !current)}>
      <span className={`${styles.placeholder} ${styles.uploadCoverPlaceholder}`}><span>{title}</span></span>
      {loading && <TestCoverProgress label={english ? `Test loading · ${title}` : `测试加载 · ${title}`} />}
    </button>
  );
}

function UploadedCover({ book, uploads, english, onOpen }: {
  book: ShelfBook; uploads: ReturnType<typeof useReadingUploads>; english: boolean; onOpen: () => void;
}) {
  const stage = uploads.stages[book.id];
  const processing = stage && stage.phase !== "cover" ? stage : undefined;
  const failure = uploads.failures[book.id];
  const status = stage?.phase === "generating" ? (english ? "Creating diagram" : "正在制作导图")
    : stage ? (english ? "Reading book" : "正在读取正文")
    : failure ? readingUploadMessage(failure, english)
    : !book.diagram ? (english ? "Create diagram" : "继续制作导图") : "";
  return (
    <button className={styles.cover} type="button" disabled={Boolean(stage)}
      aria-haspopup={book.diagram ? "dialog" : undefined} title={status ? book.title + " · " + status : book.title}
      aria-label={status ? book.title + " · " + status : book.title}
      onClick={book.diagram ? onOpen : () => void uploads.prepare(book, book)}>
      {book.cover ? <Image src={book.cover} alt="" width={110} height={165} unoptimized />
        : <span className={`${styles.placeholder} ${styles.uploadCoverPlaceholder}`}><span>{book.title}</span></span>}
      {processing ? <CoverProgress label={status}
        progress={processing.phase === "reading" ? Math.round(processing.progress * 100) : undefined} />
        : !stage && !book.diagram && (
        <span className={styles.retryCover} aria-hidden="true">↻</span>
      )}
    </button>
  );
}

export function BooksView({ preview }: { preview?: boolean } = {}) {
  const { snapshot } = useAccountReading();
  const accountId = preview ? snapshot?.user?.id : undefined;
  return <Bookshelf key={accountId ?? "guest"} preview={preview} accountId={accountId} />;
}

function Bookshelf({ preview, accountId }: { preview?: boolean; accountId?: string }) {
  const english = useReadingLanguage() === "en";
  const lang = english ? 1 : 0;
  const copy = (zh: string, en: string) => english ? en : zh;
  const dialog = useRef<HTMLDialogElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const mapDialog = useRef<HTMLDialogElement>(null);
  const active = useRef<AbortController | null>(null);
  const [book, setBook] = useState<OpenBook>();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>();
  const [pending, setPending] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const uploads = useReadingUploads(() => dialog.current?.close(), { preview, accountId });

  function openBook(selection: OpenBook) {
    setBook(selection);
    mapDialog.current?.showModal();
  }

  const personalCovers = uploads.books.map(entry => (
    <UploadedCover key={entry.id} book={entry} uploads={uploads} english={english}
      onOpen={() => openBook({ id: entry.id, title: [entry.title, entry.title], author: entry.author, diagram: entry.diagram })} />
  ));

  async function findBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setResults([]);
    setPending(true);
    setUnavailable(false);
    try {
      const response = await fetch("/api/books/search?v=3&q=" + encodeURIComponent(term), { signal: controller.signal });
      if (!response.ok) throw Error("Search unavailable");
      const rows: Result[] = await response.json();
      if (!controller.signal.aborted) setResults(rows);
    } catch {
      if (!controller.signal.aborted) setUnavailable(true);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <div lang={english ? "en" : "zh-CN"}>
      <div className={styles.shelf}>
        <div className={styles.covers}>
          {books.map(entry => (
            <button key={entry.cover} className={styles.cover} aria-haspopup="dialog"
              title={entry.title[lang]} onClick={() => openBook({ ...entry, id: entry.cover })}>
              <Image src={entry.cover} alt={entry.title[lang]} width={110} height={165} unoptimized loading="eager" />
            </button>
          ))}
          {!preview && personalCovers}
          {!preview && process.env.NODE_ENV === "development" && TEST_COVERS.map((title) => (
            <TestCover key={title} title={title} english={english} />
          ))}
        </div>
        {!preview && <button className={styles.icon} aria-label={copy("添加书籍", "Add book")} onClick={() => dialog.current?.showModal()}>
          <svg width="20" height="20" viewBox="0 0 30 30" aria-hidden="true"><path d="M15 3v24M3 15h24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        </button>}
      </div>
      {preview && <section className={styles.personalShelf} aria-labelledby="personal-books-title">
        <div className={styles.personalHeading}>
          <h2 id="personal-books-title">{copy("我的书库", "My library")}</h2>
          {accountId ? <button className={styles.libraryButton} onClick={() => dialog.current?.showModal()}>
            {copy("管理书库", "Manage library")}
          </button> : <Link className={styles.libraryButton} href="/account?return=books">{copy("登录书库", "Sign in to library")}</Link>}
        </div>
        {accountId ? <>
          {uploads.message && <p className={styles.status} role="alert">{readingUploadMessage(uploads.message, english)}</p>}
          {personalCovers.length ? <div className={styles.covers}>{personalCovers}</div>
            : <p className={styles.libraryNote}>{copy("上传文字型 PDF 或 EPUB，生成正文片段导图。", "Upload a text PDF or EPUB to create a passage map.")}</p>}
        </> : <p className={styles.libraryNote}>{copy("登录演示账号后，可以上传和找回自己的书籍与导图。", "Sign in to a demo account to upload and retrieve your books and maps.")}</p>}
      </section>}
      <dialog className={styles.mapDialog} ref={mapDialog} aria-label={book?.title[lang]} onClose={() => setBook(undefined)}>
        {book && <MermaidReadingMap key={book.id} title={book.title} author={book.author} lang={lang} generated={book.diagram} close={() => mapDialog.current?.close()} />}
      </dialog>
      <dialog ref={dialog} className={styles.dialog} aria-label={preview ? copy("管理书库", "Manage library") : copy("添加书籍", "Add book")}>
        {preview ? <div className={styles.personalHeading}>
          <button className={styles.libraryButton} type="button" onClick={() => uploadInput.current?.click()}>{copy("上传 PDF 或 EPUB", "Upload PDF or EPUB")}</button>
          <button className={styles.libraryButton} type="button" onClick={() => dialog.current?.close()}>{copy("关闭", "Close")}</button>
        </div> : <form className={styles.search} onSubmit={findBook}>
          <div className={styles.input}>
            <input autoFocus value={query} maxLength={100} onChange={event => {
              active.current?.abort();
              setQuery(event.target.value);
              setResults(undefined);
              setPending(false);
            }} placeholder={copy("书名、作者", "Title, author")} aria-label={copy("书名、作者", "Title, author")} required />
            <button className={styles.icon} aria-label={copy("检索", "Search")}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            </button>
          </div>
          <button className={styles.icon} type="button" aria-label={copy("上传电子书", "Upload e-book")}
            title={copy("上传 EPUB 或文字型 PDF", "Upload EPUB or text-based PDF")} onClick={() => uploadInput.current?.click()}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20V4M6 10l6-6 6 6" /></svg>
          </button>
          <button className={styles.icon} type="button" aria-label={copy("关闭", "Close")} onClick={() => dialog.current?.close()}>×</button>
        </form>}
        <ReadingUploads input={uploadInput} english={english} uploads={uploads} />
        {results && <div aria-live="polite">
          {results.length > 0 && <div className={styles.columns}><span>{copy("检索到的书", "Books")}</span><span>{copy("下载入口", "Sources")}</span></div>}
          {results.map(row => {
            const term = encodeURIComponent(row.title);
            return <div className={styles.row} key={row.url}>
              <a href={row.url} target="_blank" rel="noreferrer" className={styles.info}>
                <Thumbnail result={row} />
                <span><strong>{row.title}</strong><small>{[row.author, row.year].filter(Boolean).join(" · ")}</small></span>
              </a>
              <div className={styles.links}>
                <a href={"https://z-library.sk/s/" + term} target="_blank" rel="noreferrer">Z-Library</a>
                <a href={"https://annas-archive.gl/search?q=" + term} target="_blank" rel="noreferrer">Anna’s Archive</a>
              </div>
            </div>;
          })}
          {pending ? <p className={styles.status}>{copy("检索中…", "Searching…")}</p> : !results.length && <p className={styles.status}>{unavailable ? copy("检索超时，请重试", "Search unavailable. Try again.") : copy("未找到书目", "No results")}</p>}
        </div>}
      </dialog>
    </div>
  );
}
