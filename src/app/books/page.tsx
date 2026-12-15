import type { Metadata } from "next";
import { BooksView } from "@/components/books-view";

export const metadata: Metadata = { title: "读书" };

export default function BooksPage() {
  return <BooksView />;
}
