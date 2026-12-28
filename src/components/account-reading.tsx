"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AccountReading, ReadingChange } from "@/lib/account-reading";
import { useReadingLanguage } from "./reading-language";

type Snapshot = {
  user: { id: string; email?: string } | null;
  states: Record<string, AccountReading> | null;
};
type AccountContext = {
  snapshot?: Snapshot;
  failed: boolean;
  pending: ReadonlySet<string>;
  refresh: () => void;
  update?: (itemId: string, change: ReadingChange) => Promise<boolean>;
};
const PATH = "/api/account/reading";
const SESSION_CHANGED = "frontier-account-changed";
const Context = createContext<AccountContext>({ failed: false, pending: new Set(), refresh: () => {} });

export function signalAccountChange() {
  try { localStorage.setItem(SESSION_CHANGED, String(Date.now())); } catch {}
}

export function AccountReadingProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const writes = useRef(new Set<string>());
  const revision = useRef(0);
  const refreshAfterWrites = useRef(false);
  const invalidate = useCallback(() => { ++revision.current; }, []);

  const refresh = useCallback(async () => {
    if (writes.current.size > 0) {
      refreshAfterWrites.current = true;
      return;
    }
    const request = ++revision.current;
    try {
      const response = await fetch(PATH, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data: Snapshot = await response.json();
      if (request !== revision.current) return;
      setSnapshot(data);
      setFailed(!data.states);
    } catch {
      if (request !== revision.current) return;
      setSnapshot(undefined);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    function sessionChanged(event: StorageEvent) {
      if (event.key !== SESSION_CHANGED) return;
      invalidate();
      setSnapshot(undefined);
      void refresh();
    }

    const initial = window.setTimeout(() => void refresh(), 0);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", sessionChanged);
    return () => {
      window.clearTimeout(initial);
      invalidate();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", sessionChanged);
    };
  }, [invalidate, refresh]);

  async function update(itemId: string, change: ReadingChange) {
    const userId = snapshot?.user?.id;
    if (!userId || writes.current.has(itemId)) return false;
    ++revision.current;
    writes.current.add(itemId);
    setPending(new Set(writes.current));
    let sessionChanged = false;
    try {
      const response = await fetch(PATH, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, userId, change }),
      });
      sessionChanged = response.status === 401;
      if (!response.ok) return false;
      const updated: AccountReading = await response.json();
      setSnapshot((current) => current?.user?.id === userId && current.states
        ? { ...current, states: { ...current.states, [itemId]: updated } } : current);
      return true;
    } catch {
      return false;
    } finally {
      writes.current.delete(itemId);
      setPending(new Set(writes.current));
      if (sessionChanged) {
        setSnapshot(undefined);
        refreshAfterWrites.current = true;
      }
      if (writes.current.size === 0 && refreshAfterWrites.current) {
        refreshAfterWrites.current = false;
        void refresh();
      }
    }
  }

  return <Context.Provider value={{ snapshot, failed, pending, refresh, update }}>{children}</Context.Provider>;
}

export function useAccountReading() {
  return useContext(Context);
}

export function AccountEntry({ preview }: { preview?: boolean } = {}) {
  const { snapshot } = useAccountReading();
  const english = useReadingLanguage() === "en";
  const pathname = usePathname();
  return <Link className="account-entry" href={preview && pathname === "/books" ? "/account?return=books" : "/account"} prefetch={false} aria-label={snapshot?.user ? undefined : (english ? "Sign in" : "登录")} title={snapshot?.user ? undefined : (english ? "Sign in" : "登录")} style={snapshot?.user ? undefined : { border: "none", background: "transparent", padding: "4px", display: "inline-flex", alignItems: "center" }}>
    {snapshot?.user ? (english ? "Account" : "账号") : <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>}
  </Link>;
}
