import { z } from "zod";
export const bookMetadata = z.object({
  id: z.uuid(), title: z.string().trim().min(1).max(300), author: z.string().trim().max(300),
});

export const accountBookLimit = 50_000_000;
export const accountBookBucket = "account-books";
export const accountBookUpload = bookMetadata.extend({
  filename: z.string().min(1).max(255).regex(/\.(pdf|epub)$/i),
  size: z.number().int().min(1).max(accountBookLimit),
});
export function accountBookMime(filename: string) {
  return /\.pdf$/i.test(filename) ? "application/pdf" : "application/epub+zip";
}
