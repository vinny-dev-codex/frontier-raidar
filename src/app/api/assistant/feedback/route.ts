import { z } from "zod";
import { createServiceSupabaseClient } from "@/lib/supabase";

const schema = z.object({
  responseId: z.uuid(),
  category: z.enum(["answer", "citation", "retrieval", "web", "diagram", "experience", "other"]),
  note: z.string().trim().max(2000),
  snapshot: z.object({
    question: z.string().max(100000),
    answer: z.string().min(1).max(100000),
    cardId: z.string().max(100).nullable(),
    webRequested: z.boolean().optional(),
    webStatus: z.enum(["used", "failed", "unused"]).optional(),
    citations: z.array(z.object({
      title: z.string().max(3000),
      cardId: z.string().max(100).optional(),
      evidenceId: z.string().max(200).nullable().optional(),
      url: z.string().max(3000).optional(),
    })).max(100),
  }),
});

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return Response.json({ error: "origin" }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "input" }, { status: 415 });
  }
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "input" }, { status: 400 });
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 400000) {
        await reader.cancel();
        return Response.json({ error: "size" }, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    body = JSON.parse(body);
  } catch {
    return Response.json({ error: "input" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "input" }, { status: 400 });
  const db = createServiceSupabaseClient();
  if (!db) return Response.json({ error: "unavailable" }, { status: 503 });
  const { responseId, category, note, snapshot } = parsed.data;
  const { error } = await db.from("assistant_feedback").upsert({
    response_id: responseId, category, note,
    snapshot: { ...snapshot, provenance: "client_report" },
  }, { onConflict: "response_id", ignoreDuplicates: true });
  return error ? Response.json({ error: "save" }, { status: 503 }) : Response.json({ ok: true });
}
