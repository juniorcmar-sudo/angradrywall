"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils/cn";
import { Branch, BRANCH_LABEL, View } from "./data";

export const BRANCH_STYLE: Record<Branch, string> = {
  ANGRA: "border-transparent bg-blue-100 text-blue-800",
  PARATY: "border-transparent bg-amber-100 text-amber-800",
};

export function BranchBadge({ branch, className }: { branch: Branch; className?: string }) {
  return (
    <Badge className={cn(BRANCH_STYLE[branch], className)}>
      <span className={cn("w-1.5 h-1.5 rounded-full mr-1.5", branch === "ANGRA" ? "bg-blue-500" : "bg-amber-500")} />
      {BRANCH_LABEL[branch]}
    </Badge>
  );
}

export const VIEW_BAR: Record<View, string> = {
  ANGRA: "bg-blue-500",
  PARATY: "bg-amber-500",
  ALL: "bg-gradient-to-r from-blue-500 to-amber-500",
};

export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="p-4 md:p-6 space-y-4">{children}</div>;
}
