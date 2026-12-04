"use client";

import { BranchIdBadge } from "@/components/layout/branch-badge";
import { useBranch } from "@/components/layout/branch-context";

/** Etiqueta da filial, mostrada só na visão "Ambas" (numa visão única seria ruído). */
export function ScopedBranchBadge({ branchId, className }: { branchId: string; className?: string }) {
  const { view } = useBranch();
  if (view !== "ALL") return null;
  return <BranchIdBadge branchId={branchId} className={className} />;
}
