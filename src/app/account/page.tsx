import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";
import { accountPreview } from "@/lib/account-preview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "账号", referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const query = await searchParams;
  const mode = typeof query.mode === "string" ? query.mode : "login";
  return <AccountForm key={mode} mode={mode} preview={accountPreview} returnToBooks={query.return === "books"} item={typeof query.item === "string" ? query.item : undefined}
    token={typeof query.token_hash === "string" ? query.token_hash : undefined}
    type={typeof query.type === "string" ? query.type : undefined}
    notice={typeof query.notice === "string" ? query.notice : undefined} />;
}
