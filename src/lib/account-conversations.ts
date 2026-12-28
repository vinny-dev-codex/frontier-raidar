import { z } from "zod";

const accuracy = z.enum(["supported", "uncertain", "unsupported"]);
const short = z.string().max(3000);
const link = short.refine(url => /^(https?:\/\/|\/item\/)/i.test(url));
const citation = z.object({
  cardId: short, title: short, evidenceId: short.nullable(), anchorId: short.optional(),
  locator: short.nullable(), label: short.optional(), url: link.optional(), excerpt: z.string().max(20000).optional(),
  verification: accuracy.optional(), occurrences: z.array(z.object({ start: z.number().int().nonnegative(), verification: accuracy.optional() })).max(200).optional(),
});
const message = z.object({ responseId: z.uuid().optional(), webRequested: z.boolean().optional(),
  role: z.enum(["user", "assistant"]), text: z.string().max(100000), cardId: short.nullable().optional(),
  citations: z.array(citation).max(100).optional(),
  webCitations: z.array(z.object({ title: short, url: link, start: z.number().int().optional(), end: z.number().int().optional() })).max(100).optional(),
  missingCitation: z.boolean().optional(), webUsed: z.boolean().optional(), webStatus: z.enum(["used", "failed", "unused"]).optional(),
});
const identity = { userId: z.uuid(), id: z.uuid(), version: z.number().int().min(0).max(2147483646) };
export const conversationMutation = z.discriminatedUnion("operation", [
  z.object({ ...identity, operation: z.literal("save"), title: z.string().trim().max(180).nullable(), messages: z.array(message).min(1).max(500) }),
  z.object({ ...identity, operation: z.literal("delete") }),
]);
export type ConversationMutation = z.infer<typeof conversationMutation>;
