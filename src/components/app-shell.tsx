"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AsciiShark } from "./ascii-shark";
import { NavLinks } from "./nav-links";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="site-header">
        <div>
          <Link className="brand" href="/">
            Frontier Radar
          </Link>
          <AsciiShark />
        </div>
        <NavLinks />
      </header>
      <main className="page-container">{children}</main>
    </div>
  );
}
