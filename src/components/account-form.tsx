"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { submitAccount } from "@/app/account/actions";
import { signalAccountChange, useAccountReading } from "./account-reading";
import { useReadingLanguage } from "./reading-language";

const notices: Record<string, [string, string]> = {
  unavailable: ["账号服务暂时不可用，请稍后重试。", "Account service is unavailable. Try again shortly."],
  expired: ["链接已失效，请重新获取邮件。", "This link has expired. Request a new email."],
  email: ["请输入有效邮箱。", "Enter a valid email address."],
  password: ["请输入至少 8 个字符、最多 72 字节的密码。", "Use at least 8 characters and at most 72 bytes."],
  rate: ["请求过于频繁，请稍后重试。", "Too many requests. Try again shortly."],
  "verify-sent": ["请查看邮箱，按邮件提示完成验证。已注册可直接登录。", "Check your inbox to verify your address. If already registered, sign in."],
  "reset-sent": ["如果该邮箱已注册，你会收到重置邮件。", "If the address is registered, you will receive a reset email."],
  "reset-failed": ["未能更新密码，请检查密码或重新获取链接。", "Could not update your password. Check it or request a new link."],
  "signup-failed": ["注册未完成，请检查邮箱与密码后重试。", "Sign-up failed. Check your email and password and try again."],
  "login-failed": ["登录未成功，请检查邮箱、密码和邮箱验证状态。", "Sign-in failed. Check your email, password, and email verification."],
  "save-failed": ["已登录。这次收藏未保存，请回到卡片重试。", "Signed in. Return to the card to retry saving it."],
  updated: ["密码已更新。", "Password updated."],
};

export function AccountForm({ mode, item, token, type, notice, preview, returnToBooks }: {
  mode: string; item?: string; token?: string; type?: string; notice?: string; preview?: boolean; returnToBooks?: boolean;
}) {
  const english = useReadingLanguage() === "en";
  const { snapshot, failed } = useAccountReading();
  const [result, action, pending] = useActionState(submitAccount, {});
  useEffect(() => {
    if (result.destination) {
      signalAccountChange();
      window.location.replace(result.destination);
    }
  }, [result.destination]);

  const t = (zh: string, en: string) => english ? en : zh;
  if (preview) return <section className="account-panel" lang={english ? "en" : "zh-CN"}>
    <h1>{t("账号原型", "Account preview")}</h1>
    <p>{snapshot?.user?.email ?? t("选择一个演示账号。", "Choose a demo account.")}</p>
    {item && <p>{t("登录后会收藏这张示例卡片。", "Signing in will save this sample card.")}</p>}
    <form action={action}>
      {item && <input type="hidden" name="item" value={item} />}
      {returnToBooks && <input type="hidden" name="return" value="books" />}
      <button name="mode" value="a" disabled={pending}>reader-a@example.test</button>
      <button name="mode" value="b" disabled={pending}>reader-b@example.test</button>
      {snapshot?.user && <button name="mode" value="logout" disabled={pending}>{t("退出当前账号", "Sign out")}</button>}
    </form>
    <div className="account-links"><Link href={returnToBooks ? "/books" : "/"}>{returnToBooks ? t("返回书库", "Back to books") : t("返回知识卡片", "Back to cards")}</Link></div>
  </section>;
  if (mode === "login" && !item && !snapshot && !failed) {
    return <section className="account-panel" role="status">{t("正在读取账号状态…", "Checking account…")}</section>;
  }
  const screen = ["signup", "forgot", "confirm", "reset"].includes(mode) ? mode : snapshot?.user && !item ? "logout" : "login";
  const showEmail = ["login", "signup", "forgot"].includes(screen);
  const showPassword = ["login", "signup", "reset"].includes(screen);
  const labels: Record<string, string> = {
    login: t("登录", "Sign in"),
    signup: t("注册", "Create account"),
    forgot: t("发送重置邮件", "Send reset email"),
    confirm: type === "recovery" ? t("继续重置密码", "Continue to reset password") : t("验证邮箱", "Verify email"),
    reset: t("更新密码", "Update password"),
    logout: t("退出当前设备", "Sign out of this device"),
  };
  const message = notices[result.notice ?? notice ?? ""];
  const itemQuery = (item ? `&item=${encodeURIComponent(item)}` : "") + (returnToBooks ? "&return=books" : "");
  return <section className="account-panel" lang={english ? "en" : "zh-CN"}>
    <h1>{screen === "logout" ? t("我的账号", "My account") : labels[screen]}</h1>
    {screen === "logout" && <p className="account-email">{snapshot?.user?.email}</p>}
    {item && (screen === "login" || screen === "signup") && <p>{t("登录后会收藏这张知识卡片。", "This knowledge card will be saved after you sign in.")}</p>}
    <form action={action}>
      <input type="hidden" name="mode" value={screen} />
      {returnToBooks && <input type="hidden" name="return" value="books" />}
      {item && <input type="hidden" name="item" value={item} />}
      {screen === "confirm" && <><input type="hidden" name="token" value={token ?? ""} /><input type="hidden" name="type" value={type ?? ""} /></>}
      {showEmail && <label>{t("邮箱", "Email")}<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>}
      {showPassword && <label>{t("密码", "Password")}<input name="password" type="password" autoComplete={screen === "login" ? "current-password" : "new-password"} minLength={screen === "login" ? undefined : 8} maxLength={72} required /></label>}
      {message && <p role="status">{message[english ? 1 : 0]}</p>}
      <button type="submit" disabled={pending || Boolean(result.destination)}>{pending ? t("处理中…", "Working…") : labels[screen]}</button>
    </form>
    <div className="account-links">
      {screen === "login" ? <>
        <Link href={`/account?mode=signup${itemQuery}`}>{t("注册", "Create account")}</Link>
        <Link href={`/account?mode=forgot${itemQuery}`}>{t("忘记密码", "Forgot password")}</Link>
      </> : screen === "logout" ? <Link href="/">{t("浏览知识卡片", "Browse knowledge cards")}</Link>
        : <Link href={`/account?mode=login${itemQuery}`}>{t("返回登录", "Back to sign in")}</Link>}
    </div>
  </section>;
}
