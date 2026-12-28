import { createAccountClient } from "@/lib/account-server";
import { accountPreview, previewDatabase, previewUser } from "@/lib/account-preview";
import { conversationMutation } from "@/lib/account-conversations";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function identity() {
  if (accountPreview) return { user: await previewUser(), db: null };
  const db = await createAccountClient();
  const user = db ? (await db.auth.getUser()).data.user : null;
  return { user, db };
}

export async function GET(request: Request) {
  const { db, user } = await identity();
  if (!user || user.id !== new URL(request.url).searchParams.get("account")) return json({ error: "session" }, 401);

  if (accountPreview) {
    const rows = previewDatabase(local => local.prepare("SELECT id,title,messages,version FROM conversations WHERE user_id=? ORDER BY updated_at DESC,id")
      .all(user.id).map(row => ({ ...row, messages: JSON.parse(String(row.messages)) })));
    return json({ conversations: rows });
  }
  if (!db) return json({ error: "unavailable" }, 503);
  const conversations = [];
  const pageSize = 50;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await db.from("assistant_conversations").select("id,title,messages,version")
      .eq("user_id", user.id).order("updated_at", { ascending: false }).order("id").range(start, start + pageSize - 1);
    if (error) return json({ error: "load" }, 503);
    conversations.push(...data);
    if (data.length < pageSize) return json({ conversations });
  }
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "input" }, 415);
  const text = await request.text();
  if (Buffer.byteLength(text) > 1000000) return json({ error: "size" }, 413);
  let body: unknown;
  try { body = JSON.parse(text); } catch { return json({ error: "input" }, 400); }
  const parsed = conversationMutation.safeParse(body);
  if (!parsed.success) return json({ error: "input" }, 400);
  const input = parsed.data;
  const { db, user } = await identity();
  if (!user || user.id !== input.userId) return json({ error: "session" }, 401);
  const updatedAt = new Date().toISOString();

  if (accountPreview) {
    const changed = previewDatabase(local => {
      if (input.operation === "delete") return local.prepare("DELETE FROM conversations WHERE user_id=? AND id=? AND version=?")
        .run(user.id, input.id, input.version).changes;
      const messages = JSON.stringify(input.messages);
      if (input.version === 0) return local.prepare("INSERT OR IGNORE INTO conversations VALUES (?, ?, ?, ?, ?, 1)")
        .run(user.id, input.id, input.title, messages, updatedAt).changes;
      return local.prepare("UPDATE conversations SET title=?,messages=?,updated_at=?,version=version+1 WHERE user_id=? AND id=? AND version=?")
        .run(input.title, messages, updatedAt, user.id, input.id, input.version).changes;
    });
    return changed ? json({ version: input.version + 1 }) : json({ error: "conflict" }, 409);
  }
  if (!db) return json({ error: "unavailable" }, 503);
  const table = db.from("assistant_conversations");
  const values = input.operation === "save"
    ? { title: input.title, messages: input.messages, updated_at: updatedAt, version: input.version + 1 }
    : null;
  const mutation = !values
    ? table.delete().eq("user_id", user.id).eq("id", input.id).eq("version", input.version)
    : input.version === 0
      ? table.insert({ ...values, user_id: user.id, id: input.id })
      : table.update(values).eq("user_id", user.id).eq("id", input.id).eq("version", input.version);
  const { data, error } = await mutation.select("id").maybeSingle();
  if (error) return json({ error: "save" }, error.code === "23505" ? 409 : 503);
  return data ? json({ version: input.version + 1 }) : json({ error: "conflict" }, 409);
}
