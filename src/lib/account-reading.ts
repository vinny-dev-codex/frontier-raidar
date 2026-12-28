import { z } from "zod";

export const readingUpdate = z.object({
  itemId: z.uuid(),
  userId: z.uuid(),
  change: z.union([
    z.object({ saved: z.boolean() }).strict(),
    z.object({ read: z.boolean() }).strict(),
  ]),
}).strict();

export type ReadingChange = z.infer<typeof readingUpdate>["change"];
export type AccountReading = { saved: boolean; read: boolean };
