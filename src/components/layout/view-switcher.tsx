"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/utils/cn";
import { setView } from "@/modules/session/actions";
import { useBranch, type ViewCode } from "./branch-context";

const OPTIONS: { v: ViewCode; label: string; on: string }[] = [
  { v: "ANGRA", label: "Angra", on: "bg-blue-600 text-white" },
  { v: "PARATY", label: "Paraty", on: "bg-amber-500 text-white" },
  { v: "ALL", label: "Ambas", on: "bg-foreground text-background" },
];

export const VIEW_BAR: Record<ViewCode, string> = {
  ANGRA: "bg-blue-500",
  PARATY: "bg-amber-500",
  ALL: "bg-gradient-to-r from-blue-500 to-amber-500",
};

export function ViewSwitcher() {
  const { view, canSwitch } = useBranch();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!canSwitch) {
    return (
      <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Lock className="w-3 h-3" /> Somente Paraty
      </span>
    );
  }

  function change(v: ViewCode) {
    if (v === view) return;
    startTransition(async () => {
      const res = await setView(v);
      if (!res.success) {
        toast.error(res.error ?? "Não foi possível trocar a visão");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div
      role="tablist"
      aria-label="Visão"
      className={cn("inline-flex rounded-lg border border-border bg-muted/40 p-0.5", pending && "opacity-60")}
    >
      {OPTIONS.map(({ v, label, on }) => (
        <button
          key={v}
          role="tab"
          aria-selected={view === v}
          disabled={pending}
          onClick={() => change(v)}
          className={cn(
            "px-2.5 md:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors",
            view === v ? on : "text-muted-foreground hover:text-foreground"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
