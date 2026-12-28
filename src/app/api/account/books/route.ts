import { z } from "zod";
import { cloudBooks } from "@/lib/cloud-books";
import { accountPreview, previewDatabase, previewUser } from "@/lib/account-preview";
import { diagramInput, makePreviewBookDiagram, previewBookLimit, previewBookMime } from "@/lib/preview-books";
import { bookMetadata } from "@/lib/account-books";

const privateHeaders = { "Cache-Control": "private, no-store" };
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}

async function owner(request: Request) {
  if (!accountPreview) return null;
  const user = await previewUser();
  return user?.id === new URL(request.url).searchParams.get("account") ? user : null;
}

function bookId(request: Request) {
  return z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
}

export async function GET(request: Request) {
  if (!accountPreview) return cloudBooks(request);
  const user = await owner(request);
  if (!user) return json({ error: "session" }, 401);

  const id = bookId(request);
  if (new URL(request.url).searchParams.has("id")) {
    if (!id.success) return json({ error: "input" }, 400);
    const row = previewDatabase(db => db.prepare("SELECT filename, mime, bytes FROM books WHERE user_id=? AND id=?")
      .get(user.id, id.data));
    if (!row) return json({ error: "not-found" }, 404);
    const filename = encodeURIComponent(String(row.filename)).replace(/[!'()*]/g, char => "%" + char.charCodeAt(0).toString(16));
    return new Response(new Uint8Array(row.bytes as Uint8Array), {
      headers: { ...privateHeaders, "Content-Type": String(row.mime), "Content-Disposition": `attachment; filename*=UTF-8''${filename}`, "X-Content-Type-Options": "nosniff" },
    });
  }

  const books = previewDatabase(db => db.prepare("SELECT id, title, author, filename, diagram FROM books WHERE user_id=? ORDER BY created_at DESC,id")
    .all(user.id).map(row => ({ ...row, diagram: row.diagram ? JSON.parse(String(row.diagram)) : undefined })));
  return json({ books });
}

export async function POST(request: Request) {
  if (!accountPreview) return cloudBooks(request);
  const user = await owner(request);
  if (!user) return json({ error: "session" }, 401);
  if (Number(request.headers.get("content-length")) > previewBookLimit + 65536) return json({ error: "size" }, 413);
  const data = await request.formData().catch(() => null);
  if (!data) return json({ error: "input" }, 400);
  const book = bookMetadata.safeParse({ id: data.get("id"), title: data.get("title"), author: data.get("author") });
  const file = data.get("file");
  if (!book.success || !(file instanceof File) || !file.size || file.name.length > 255) return json({ error: "input" }, 400);
  if (file.size > previewBookLimit) return json({ error: "size" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = previewBookMime(file.name, bytes);
  if (!mime) return json({ error: "invalid" }, 400);

  const { id, title, author } = book.data;
  const result = previewDatabase(db => db.prepare(`INSERT INTO books(user_id,id,title,author,filename,mime,bytes,created_at)
    VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,id) DO NOTHING`)
    .run(user.id, id, title, author, file.name, mime, bytes, Date.now()));
  return result.changes ? json({ id, title, author, filename: file.name }, 201) : json({ error: "conflict" }, 409);
}

export async function PATCH(request: Request) {
  if (!accountPreview) return cloudBooks(request);
  const user = await owner(request);
  if (!user) return json({ error: "session" }, 401);
  const id = bookId(request);
  if (!id.success) return json({ error: "input" }, 400);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "input" }, 415);
  if (Number(request.headers.get("content-length")) > 500000) return json({ error: "size" }, 413);
  const input = diagramInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return json({ error: "input" }, 400);
  const diagram = makePreviewBookDiagram(input.data.text);
  const result = previewDatabase(db => db.prepare("UPDATE books SET diagram=? WHERE user_id=? AND id=?")
    .run(JSON.stringify(diagram), user.id, id.data));
  return result.changes ? json(diagram) : json({ error: "not-found" }, 404);
}

export async function DELETE(request: Request) {
  if (!accountPreview) return cloudBooks(request);
  const user = await owner(request);
  if (!user) return json({ error: "session" }, 401);
  const id = bookId(request);
  if (!id.success) return json({ error: "input" }, 400);
  const result = previewDatabase(db => db.prepare("DELETE FROM books WHERE user_id=? AND id=?").run(user.id, id.data));
  return result.changes ? json({ removed: true }) : json({ error: "not-found" }, 404);
}

export async function PUT(request: Request) {
  return accountPreview ? json({ error: "input" }, 405) : cloudBooks(request);
}
