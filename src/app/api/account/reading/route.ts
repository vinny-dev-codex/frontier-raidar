import { createAccountClient } from "@/lib/account-server";
import { readingUpdate, type AccountReading } from "@/lib/account-reading";
import { accountPreview, previewUser, loadPreviewReading, updatePreviewReading } from "@/lib/account-preview";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  if (accountPreview) {
    const user = await previewUser();
    return json({ user, states: user ? loadPreviewReading(user.id) : {} });
  }
  const db = await createAccountClient();
  if (!db) return json({ error: "unavailable" }, 503);
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (!user && authError && ![400, 401, 403].includes(authError.status ?? 400)) {
    return json({ error: "unavailable" }, 503);
  }
  if (!user) return json({ user: null, states: {} });

  const states: Record<string, AccountReading> = {};
  const pageSize = 500;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await db.from("reading_states").select("item_id,saved,read_at")
      .eq("user_id", user.id).order("item_id").range(start, start + pageSize - 1);
    if (error) return json({ user: { id: user.id, email: user.email }, states: null });
    for (const row of data) states[row.item_id] = { saved: row.saved, read: Boolean(row.read_at) };
    if (data.length < pageSize) break;
  }
  return json({ user: { id: user.id, email: user.email }, states });
}

export async function PATCH(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return json({ error: "input" }, 415);
  }
  const raw = await request.text();
  if (raw.length > 1000) return json({ error: "input" }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: "input" }, 400); }
  const input = readingUpdate.safeParse(body);
  if (!input.success) return json({ error: "input" }, 400);
  if (accountPreview) {
    const user = await previewUser();
    if (!user || user.id !== input.data.userId) return json({ error: "session" }, 401);
    const state = updatePreviewReading(user.id, input.data.itemId, input.data.change);
    return state ? json(state) : json({ error: "save" }, 409);
  }
  const db = await createAccountClient();
  if (!db) return json({ error: "unavailable" }, 503);
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.id !== input.data.userId) return json({ error: "session" }, 401);

  const { itemId, change } = input.data;
  const { data, error } = await db.from("reading_states").upsert({
    user_id: user.id,
    item_id: itemId,
    updated_at: new Date().toISOString(),
    ...("saved" in change ? { saved: change.saved } : { read_at: change.read ? new Date().toISOString() : null }),
  }, { onConflict: "user_id,item_id", defaultToNull: false }).select("saved,read_at").single();
  if (error) return json({ error: "save" }, 409);
  return json({ saved: data.saved, read: Boolean(data.read_at) });
}
