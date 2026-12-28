import type { Metadata } from "next";
import { BooksView } from "@/components/books-view";
import { accountPreview } from "@/lib/account-preview";

export const metadata: Metadata = { title: "读书" };

export default function BooksPage() {
  return <BooksView preview={accountPreview} />;
}
