"use client";

import { BranchIdBadge } from "@/components/layout/branch-badge";
import { BRANCH_LABEL, codeFromBranchId } from "@/lib/branches";
import { useBranch } from "@/components/layout/branch-context";

/**
 * Filial da venda. Aparece na visão "Ambas" e sempre que a venda saiu do estoque da OUTRA
 * filial (nesse caso mostra também de qual filial é o orçamento).
 */
export function SaleBranchTag({ sale }: { sale: { branchId: string; quote: { branchId: string } } }) {
  const { view } = useBranch();
  const moved = sale.branchId !== sale.quote.branchId;
  if (view !== "ALL" && !moved) return null;
  const quoteBranch = codeFromBranchId(sale.quote.branchId);
  return (
    <span className="inline-flex items-center gap-1.5">
      <BranchIdBadge branchId={sale.branchId} />
      {moved && quoteBranch && (
        <span className="text-[10px] text-muted-foreground">orçamento de {BRANCH_LABEL[quoteBranch]}</span>
      )}
    </span>
  );
}
