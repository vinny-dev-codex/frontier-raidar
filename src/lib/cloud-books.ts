import { z } from "zod";
import { createAccountClient } from "@/lib/account-server";
import { accountBookBucket, accountBookMime, accountBookUpload } from "@/lib/account-books";
import { generatedReadingSchema, validateGeneratedReadingMap } from "@/lib/generated-reading-map";

type Db = NonNullable<Awaited<ReturnType<typeof createAccountClient>>>;
type Actor = { db: Db; id: string };
const fields = "id,title,author,filename,diagram";
export const accountJson = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function cloudBooks(request: Request) {
  const query = new URL(request.url).searchParams;
  const db = await createAccountClient();
  if (!db) return accountJson({ error: "unavailable" }, 503);
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError?.status && authError.status >= 500) return accountJson({ error: "unavailable" }, 503);
  if (!user || user.id !== query.get("account")) return accountJson({ error: "session" }, 401);

  const actor = { db, id: user.id };
  const storage = db.storage.from(accountBookBucket);
  if (request.method === "GET" && !query.has("id")) return list(actor);

  const id = z.uuid().safeParse(query.get("id"));
  if (!id.success) return accountJson({ error: "input" }, 400);
  const path = `${user.id}/${id.data}`;

  if (request.method === "POST" || request.method === "PUT" || request.method === "PATCH") {
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return accountJson({ error: "input" }, 415);
    if (Number(request.headers.get("content-length")) > 65536) return accountJson({ error: "size" }, 413);
    const body: unknown = await request.json().catch(() => null);
    if (request.method === "PATCH") {
      const parsed = generatedReadingSchema.safeParse(body);
      if (!parsed.success || !validateGeneratedReadingMap(parsed.data)) return accountJson({ error: "input" }, 400);
      const { data, error } = await books(actor).update({ diagram: parsed.data })
        .eq("user_id", user.id).eq("id", id.data).select("diagram").maybeSingle();
      return error ? accountJson({ error: "save" }, 503)
        : data ? accountJson(data.diagram) : accountJson({ error: "not-found" }, 404);
    }

    const parsed = accountBookUpload.safeParse(body);
    if (!parsed.success || parsed.data.id !== id.data) return accountJson({ error: "input" }, 400);
    const { size, ...book } = parsed.data;
    const original = await storage.info(path);
    if (!original.data && request.method === "POST") {
      const { data, error } = await storage.createSignedUploadUrl(path);
      return error ? accountJson({ error: "upload" }, 503) : accountJson({ uploadUrl: data.signedUrl });
    }
    if (!original.data || Number(original.data.size ?? original.data.metadata?.size) !== size
      || (original.data.contentType ?? original.data.metadata?.mimetype) !== accountBookMime(book.filename)) {
      return accountJson({ error: "upload" }, 409);
    }
    if (request.method === "POST") return accountJson({ uploaded: true });

    const { error } = await books(actor).upsert({ ...book, user_id: user.id }, {
      onConflict: "user_id,id", ignoreDuplicates: true,
    });
    if (error) return accountJson({ error: "save" }, 503);
    const saved = await books(actor).select(fields).eq("user_id", user.id).eq("id", id.data).single();
    return saved.error ? accountJson({ error: "save" }, 503) : accountJson(saved.data, 201);
  }

  const { data: book, error } = await books(actor).select("filename").eq("user_id", user.id).eq("id", id.data).maybeSingle();
  if (error) return accountJson({ error: "unavailable" }, 503);
  if (!book) return accountJson({ error: "not-found" }, 404);

  if (request.method === "GET") {
    const { data, error } = await storage.createSignedUrl(path, 60, { download: book.filename });
    return error ? accountJson({ error: "download" }, 503)
      : new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  }

  const removed = await storage.remove([path]);
  if (removed.error) return accountJson({ error: "delete" }, 503);
  const result = await books(actor).delete().eq("user_id", user.id).eq("id", id.data);
  return result.error ? accountJson({ error: "delete" }, 503) : accountJson({ removed: true });
}

function books(actor: Actor) {
  return actor.db.from("account_books");
}

async function list(actor: Actor) {
  const rows = [];
  const pageSize = 100;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await books(actor).select(fields).eq("user_id", actor.id)
      .order("created_at", { ascending: false }).order("id").range(start, start + pageSize - 1);
    if (error) return accountJson({ error: "load" }, 503);
    rows.push(...data);
    if (data.length < pageSize) return accountJson({ books: rows });
  }
}
