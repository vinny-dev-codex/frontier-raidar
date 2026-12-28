import type { DatabaseSync } from "node:sqlite";
import { cookies } from "next/headers";
import { DEMO_ITEMS } from "./demo-data";
import type { AccountReading, ReadingChange } from "./account-reading";

const accounts = [
  { id: "c4d8c699-8e1e-43ab-b7fa-15d88e767043", email: "reader-a@example.test" },
  { id: "c4d8c699-8e1e-43ab-b7fa-15d88e767044", email: "reader-b@example.test" },
];
export const accountPreview = process.env.NODE_ENV === "development" && Boolean(process.env.FRONTIER_PREVIEW_DB);
const cookie = "frontier-preview-reader";

export function previewCards() {
  return DEMO_ITEMS.slice(0, 3).map((item, index) => ({
    ...item,
    id: `9ccff70a-34df-474b-bc42-81033f55100${index}`,
    sourceName: "原型示例 · Preview sample",
    isDemo: false,
  }));
}

export async function previewUser() {
  const id = (await cookies()).get(cookie)?.value;
  return accounts.find(user => user.id === id) ?? null;
}

export function previewDatabase<T>(operation: (db: DatabaseSync) => T) {
  const path = process.env.FRONTIER_PREVIEW_DB;
  if (!accountPreview || !path) throw new Error("Preview database unavailable");
  const sqlite = process.getBuiltinModule("node:sqlite");
  if (!sqlite) throw new Error("Node.js SQLite unavailable");
  const db = new sqlite.DatabaseSync(path);
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS reading (
      user_id TEXT NOT NULL, item_id TEXT NOT NULL, saved INTEGER DEFAULT 0, read INTEGER DEFAULT 0,
      PRIMARY KEY (user_id, item_id));
      CREATE TABLE IF NOT EXISTS conversations (
        user_id TEXT NOT NULL, id TEXT NOT NULL, title TEXT, messages TEXT NOT NULL,
        updated_at TEXT NOT NULL, version INTEGER NOT NULL, PRIMARY KEY (user_id, id));
      CREATE TABLE IF NOT EXISTS books (
        user_id TEXT NOT NULL, id TEXT NOT NULL, title TEXT NOT NULL, author TEXT NOT NULL,
        filename TEXT NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, diagram TEXT,
        created_at INTEGER NOT NULL, PRIMARY KEY (user_id, id));`);
    return operation(db);
  } finally { db.close(); }
}

export function loadPreviewReading(userId: string) {
  return previewDatabase(db => Object.fromEntries(db.prepare("SELECT item_id, saved, read FROM reading WHERE user_id = ?")
    .all(userId).map(row => [row.item_id, { saved: Boolean(row.saved), read: Boolean(row.read) }])));
}

export function updatePreviewReading(userId: string, itemId: string, change: ReadingChange): AccountReading | null {
  if (!previewCards().some(item => item.id === itemId)) return null;
  return previewDatabase(db => {
    const field = "saved" in change ? "saved" : "read";
    const state = "saved" in change ? change.saved : change.read;
    const row = db.prepare(`INSERT INTO reading(user_id, item_id, ${field}) VALUES (?, ?, ?)
      ON CONFLICT(user_id, item_id) DO UPDATE SET ${field}=excluded.${field} RETURNING saved, read`)
      .get(userId, itemId, Number(state));
    return { saved: Boolean(row?.saved), read: Boolean(row?.read) };
  });
}

export async function signInPreview(reader: unknown, item: unknown, returnToBooks = false) {
  const jar = await cookies();
  if (reader === "logout") {
    jar.delete(cookie);
    return { destination: returnToBooks ? "/books" : "/" };
  }
  const user = accounts[reader === "a" ? 0 : reader === "b" ? 1 : -1];
  if (!user) return { notice: "unavailable" };
  jar.set(cookie, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  if (typeof item === "string" && updatePreviewReading(user.id, item, { saved: true })) {
    return { destination: `/item/${item}` };
  }
  return { destination: returnToBooks ? "/books" : "/" };
}
