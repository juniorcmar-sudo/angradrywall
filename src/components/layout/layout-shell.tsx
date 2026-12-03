"use client";

import { MobileNavProvider } from "./mobile-nav-context";
import { Sidebar, type BranchInfo } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import { BranchProvider, type BranchState } from "./branch-context";
import { ReactNode } from "react";

function ShellInner({ children, branch }: { children: ReactNode; branch?: BranchInfo }) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">

      {/* ── Desktop sidebar — normal flow, nunca aparece no mobile ── */}
      <div className="hidden md:flex md:flex-shrink-0">
        <Sidebar branch={branch} />
      </div>

      {/* ── Conteúdo principal ── */}
      <main className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* pb-16 reserva espaço para o bottom nav no mobile */}
        <div className="flex-1 overflow-y-auto pb-16 md:pb-0">{children}</div>
      </main>

      {/* ── Bottom nav — mobile only ── */}
      <BottomNav />

    </div>
  );
}

export function LayoutShell({
  children,
  branch,
  state,
}: {
  children: ReactNode;
  branch?: BranchInfo;
  state: BranchState;
}) {
  return (
    <BranchProvider value={state}>
      <MobileNavProvider>
        <ShellInner branch={branch}>{children}</ShellInner>
      </MobileNavProvider>
    </BranchProvider>
  );
}
