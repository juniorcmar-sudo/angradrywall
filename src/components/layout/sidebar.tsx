"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Package,
  Warehouse,
  FileText,
  ShoppingCart,
  Wallet,
  Clock,
  Truck,
  Settings,
  BarChart3,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useMobileNav } from "./mobile-nav-context";

const navItems = [
  { href: "/dashboard",         label: "Dashboard",         icon: LayoutDashboard },
  { href: "/clientes",          label: "Clientes",          icon: Users },
  { href: "/produtos",          label: "Produtos",          icon: Package },
  { href: "/estoque",           label: "Estoque",           icon: Warehouse },
  { href: "/orcamentos",        label: "Orçamentos",        icon: FileText },
  { href: "/vendas",            label: "Vendas",            icon: ShoppingCart },
  { href: "/contas-a-receber",  label: "Contas a Receber",  icon: Wallet },
  { href: "/pedidos-pendentes", label: "Pedidos Pendentes", icon: Clock },
  { href: "/fretes",            label: "Fretes",            icon: Truck },
  { href: "/relatorios",        label: "Relatórios",        icon: BarChart3 },
  { href: "/configuracoes",     label: "Configurações",     icon: Settings },
];

export interface BranchInfo {
  code: "ANGRA" | "PARATY";
  name: string;
}

export function Sidebar({ branch }: { branch?: BranchInfo }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const { close: closeMobile } = useMobileNav();

  async function handleSignOut() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside
      className={cn(
        "flex flex-col h-screen bg-sidebar-background border-r border-sidebar-border transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Logo */}
      <div className={cn(
        "flex items-center justify-center border-b border-sidebar-border min-h-[72px]",
        collapsed ? "px-2 py-3" : "px-4 py-3"
      )}>
        {collapsed ? (
          <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center overflow-hidden shadow-sm">
            <Image src="/logo.png" alt="AD" width={32} height={32} className="object-contain" />
          </div>
        ) : (
          <div className="bg-white rounded-xl px-3 py-2 w-full flex items-center justify-center shadow-sm">
            <Image
              src="/logo.png"
              alt="Angra Drywall"
              width={160}
              height={52}
              className="object-contain h-11 w-auto"
              priority
            />
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 scrollbar-thin">
        <ul className="space-y-0.5 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  onClick={closeMobile}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group relative",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                      : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-white/60 rounded-r-full" />
                  )}
                  <Icon className={cn(
                    "flex-shrink-0 w-[18px] h-[18px]",
                    isActive ? "opacity-100" : "opacity-50 group-hover:opacity-80"
                  )} />
                  {!collapsed && (
                    <span className="truncate tracking-tight">{item.label}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Bottom */}
      <div className="border-t border-sidebar-border p-2 space-y-0.5">
        {branch && (
          <div
            title={collapsed ? `Filial: ${branch.name}` : undefined}
            className={cn(
              "flex items-center gap-2 px-3 py-2 mb-1 rounded-lg text-xs font-semibold",
              branch.code === "ANGRA" ? "bg-blue-500/15 text-blue-200" : "bg-amber-500/15 text-amber-200"
            )}
          >
            <span className={cn("w-2 h-2 rounded-full flex-shrink-0", branch.code === "ANGRA" ? "bg-blue-400" : "bg-amber-400")} />
            {!collapsed && <span className="truncate">Filial: {branch.name}</span>}
          </div>
        )}
        <button
          onClick={handleSignOut}
          title={collapsed ? "Sair" : undefined}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all"
        >
          <LogOut className="flex-shrink-0 w-[18px] h-[18px]" />
          {!collapsed && <span>Sair</span>}
        </button>

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expandir menu" : "Recolher menu"}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-sidebar-foreground/30 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all"
        >
          {collapsed
            ? <ChevronRight className="flex-shrink-0 w-[18px] h-[18px]" />
            : <ChevronLeft className="flex-shrink-0 w-[18px] h-[18px]" />
          }
          {!collapsed && <span>Recolher</span>}
        </button>
      </div>
    </aside>
  );
}
