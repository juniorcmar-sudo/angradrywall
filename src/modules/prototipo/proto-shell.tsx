"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LayoutDashboard, Package, Warehouse, FileText, ShoppingCart, LogOut, Lock, FlaskConical } from "lucide-react";
import { cn } from "@/utils/cn";
import { useProto } from "./proto-context";
import { BRANCH_LABEL, View } from "./data";
import { BranchBadge, VIEW_BAR } from "./branch-ui";

const NAV = [
  { href: "/prototipo/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/prototipo/produtos", label: "Produtos", icon: Package },
  { href: "/prototipo/estoque", label: "Estoque", icon: Warehouse },
  { href: "/prototipo/orcamentos", label: "Orçamentos", icon: FileText },
  { href: "/prototipo/vendas", label: "Vendas", icon: ShoppingCart },
];

const VIEWS: { v: View; label: string; on: string }[] = [
  { v: "ANGRA", label: "Angra", on: "bg-blue-600 text-white" },
  { v: "PARATY", label: "Paraty", on: "bg-amber-500 text-white" },
  { v: "ALL", label: "Ambas", on: "bg-foreground text-background" },
];

function ViewSwitcher() {
  const { session, view, setView } = useProto();
  if (session === "PARATY") {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <BranchBadge branch="PARATY" />
        <span className="hidden sm:flex items-center gap-1"><Lock className="w-3 h-3" /> acesso só a Paraty</span>
      </div>
    );
  }
  return (
    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5" role="tablist" aria-label="Visão">
      {VIEWS.map(({ v, label, on }) => (
        <button
          key={v}
          role="tab"
          aria-selected={view === v}
          onClick={() => setView(v)}
          className={cn(
            "px-3 py-1.5 text-xs font-semibold rounded-md transition-colors",
            view === v ? on : "text-muted-foreground hover:text-foreground"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ProtoHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  const { view } = useProto();
  return (
    <header className="border-b border-border bg-background sticky top-0 z-30">
      <div className="flex items-center justify-between gap-3 px-4 md:px-6 py-3 min-h-[60px]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-1 h-8 rounded-full bg-primary flex-shrink-0" />
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold tracking-tight truncate">{title}</h1>
            {description && <p className="text-xs text-muted-foreground truncate hidden sm:block">{description}</p>}
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {children}
          <ViewSwitcher />
        </div>
      </div>
      <div className={cn("h-[3px]", VIEW_BAR[view])} />
    </header>
  );
}

export function ProtoShell({ children }: { children: React.ReactNode }) {
  const { ready, session, logout, reset } = useProto();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !session) router.replace("/prototipo");
  }, [ready, session, router]);

  if (!ready || !session) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="hidden md:flex w-60 flex-shrink-0 flex-col bg-sidebar-background border-r border-sidebar-border">
        <div className="p-4 border-b border-sidebar-border">
          <div className="bg-white rounded-xl px-3 py-2 flex justify-center shadow-sm">
            <Image src="/logo.png" alt="Angra Drywall" width={160} height={52} className="object-contain h-11 w-auto" priority />
          </div>
        </div>
        <nav className="flex-1 py-3 px-2 space-y-0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link key={href} href={href}
                className={cn("flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium",
                  active ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground")}>
                <Icon className="w-[18px] h-[18px]" /> {label}
              </Link>
            );
          })}
          <p className="px-3 pt-4 text-[11px] text-sidebar-foreground/40">
            Clientes, contas a receber, fretes, relatórios e configurações seguem a mesma lógica e não estão neste protótipo.
          </p>
        </nav>
        <div className="border-t border-sidebar-border p-3 space-y-2">
          <div className="flex items-center justify-between text-xs text-sidebar-foreground/60">
            <span>Entrou em</span><BranchBadge branch={session} />
          </div>
          <button onClick={() => { logout(); router.push("/prototipo"); }}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-sidebar-foreground/60 hover:bg-sidebar-accent">
            <LogOut className="w-[18px] h-[18px]" /> Sair
          </button>
          <button onClick={reset} className="w-full text-[11px] text-sidebar-foreground/40 hover:text-sidebar-foreground/70 underline">
            Restaurar dados fictícios
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs px-4 py-1.5 flex items-center gap-2">
          <FlaskConical className="w-3.5 h-3.5" />
          <b>PROTÓTIPO</b> — dados fictícios, nada é gravado no banco. Filial da sessão: {BRANCH_LABEL[session]}.
        </div>
        <nav className="md:hidden flex gap-1 overflow-x-auto border-b border-border px-2 py-1.5">
          {NAV.map(({ href, label }) => (
            <Link key={href} href={href}
              className={cn("px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap",
                pathname.startsWith(href) ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
