"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AsciiShark } from "./ascii-shark";
import { NavLinks } from "./nav-links";
import { SwanAssistant } from "./swan-assistant";
import { AccountEntry, AccountReadingProvider, useAccountReading } from "./account-reading";

function AccountAssistant({ preview }: { preview?: boolean }) {
  const { snapshot, failed } = useAccountReading();
  if (!snapshot && !failed) return null;
  const accountId = snapshot?.user?.id;
  return <SwanAssistant key={accountId ?? "guest"} accountId={accountId} preview={preview} />;
}

export function AppShell({ children, preview }: { children: ReactNode; preview?: boolean }) {
  return (
    <AccountReadingProvider>
      <div className="app-shell">
        <header className="site-header">
          <div className="site-identity">
            <Link className="brand" href="/">Frontier Radar</Link>
            <AsciiShark />
            <AccountEntry preview={preview} />
          </div>
          <NavLinks />
        </header>
        <main className="page-container">{children}</main>
        <AccountAssistant preview={preview} />
      </div>
    </AccountReadingProvider>
  );
}
