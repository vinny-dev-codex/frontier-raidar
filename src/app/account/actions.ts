"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { createAccountClient } from "@/lib/account-server";
import { accountPreview, signInPreview } from "@/lib/account-preview";

export type AccountResult = { notice?: string; destination?: string };
const intentCookie = "frontier-save-intent";
const recoveryCookie = "frontier-password-recovery";
const booksIntentCookie = "frontier-books-intent";
const privateCookie = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
const emailField = z.email().max(254);
const passwordField = z.string().min(8).max(72).refine((value) => new TextEncoder().encode(value).length <= 72);

async function finishLogin(db: NonNullable<Awaited<ReturnType<typeof createAccountClient>>>, userId: string, itemId: unknown, returnToBooks = false): Promise<AccountResult> {
  const jar = await cookies();
  jar.delete(intentCookie);
  jar.delete(booksIntentCookie);
  const item = z.uuid().safeParse(itemId);
  if (!item.success) return { destination: returnToBooks ? "/books" : "/account" };
  const { error } = await db.from("reading_states").upsert({
    user_id: userId, item_id: item.data, saved: true, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,item_id", defaultToNull: false });
  return { destination: error ? "/account?notice=save-failed" : `/item/${item.data}` };
}

export async function submitAccount(_: AccountResult, form: FormData): Promise<AccountResult> {
  const mode = form.get("mode");
  const returnToBooks = form.get("return") === "books";
  if (accountPreview) return signInPreview(mode, form.get("item"), returnToBooks);
  const db = await createAccountClient();
  if (!db) return { notice: "unavailable" };

  if (mode === "logout") {
    const { error } = await db.auth.signOut({ scope: "local" });
    (await cookies()).delete(recoveryCookie);
    return error ? { notice: "unavailable" } : { destination: "/" };
  }

  if (mode === "confirm") {
    const type = form.get("type");
    const token = z.string().min(1).max(512).safeParse(form.get("token"));
    if (!token.success || (type !== "email" && type !== "recovery")) return { notice: "expired" };
    const { data, error } = await db.auth.verifyOtp({ type, token_hash: token.data });
    if (error || !data.user) return { notice: "expired" };
    if (type === "recovery") {
      (await cookies()).set(recoveryCookie, data.user.id, { ...privateCookie, maxAge: 900 });
      return { destination: "/account?mode=reset" };
    }
    const jar = await cookies();
    return finishLogin(db, data.user.id, jar.get(intentCookie)?.value, jar.has(booksIntentCookie));
  }

  if (mode === "reset") {
    const jar = await cookies();
    const { data: { user } } = await db.auth.getUser();
    if (!user || jar.get(recoveryCookie)?.value !== user.id) return { notice: "expired" };
    const password = passwordField.safeParse(form.get("password"));
    if (!password.success) return { notice: "password" };
    const { error } = await db.auth.updateUser({ password: password.data });
    if (!error) jar.delete(recoveryCookie);
    return error ? { notice: "reset-failed" } : { destination: "/account?notice=updated" };
  }

  const email = emailField.safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { notice: "email" };
  if (mode === "forgot") {
    const { error } = await db.auth.resetPasswordForEmail(email.data);
    return { notice: error?.status === 429 ? "rate" : error && error.status !== 400 ? "unavailable" : "reset-sent" };
  }

  const item = z.uuid().safeParse(form.get("item"));
  if (mode === "signup") {
    const password = passwordField.safeParse(form.get("password"));
    if (!password.success) return { notice: "password" };
    const { data, error } = await db.auth.signUp({ email: email.data, password: password.data });
    if (error) return { notice: error.status === 429 ? "rate" : error.code === "user_already_exists" ? "verify-sent" : "signup-failed" };
    if (data.session && data.user) return finishLogin(db, data.user.id, item.data, returnToBooks);
    const jar = await cookies();
    if (item.success) jar.set(intentCookie, item.data, { ...privateCookie, maxAge: 1800 });
    else jar.delete(intentCookie);
    if (returnToBooks) jar.set(booksIntentCookie, "1", { ...privateCookie, maxAge: 1800 });
    else jar.delete(booksIntentCookie);
    return { notice: "verify-sent" };
  }

  if (mode === "login") {
    const password = z.string().min(1).max(72).safeParse(form.get("password"));
    if (!password.success) return { notice: "password" };
    const { data, error } = await db.auth.signInWithPassword({ email: email.data, password: password.data });
    if (error || !data.user) return { notice: error?.status === 429 ? "rate" : "login-failed" };
    return finishLogin(db, data.user.id, item.data, returnToBooks);
  }

  return { notice: "unavailable" };
}
