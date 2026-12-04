import { Badge } from "@/components/ui/badge";
import { cn } from "@/utils/cn";
import { BRANCH_LABEL, codeFromBranchId, type BranchCode } from "@/lib/branches";

const STYLE: Record<BranchCode, string> = {
  ANGRA: "border-transparent bg-blue-100 text-blue-800",
  PARATY: "border-transparent bg-amber-100 text-amber-800",
};

/** Etiqueta de filial: azul = Angra, dourado = Paraty. */
export function BranchBadge({ branch, className }: { branch: BranchCode; className?: string }) {
  return (
    <Badge className={cn(STYLE[branch], className)}>
      <span className={cn("w-1.5 h-1.5 rounded-full mr-1.5", branch === "ANGRA" ? "bg-blue-500" : "bg-amber-500")} />
      {BRANCH_LABEL[branch]}
    </Badge>
  );
}

/** Mesma etiqueta, a partir do `branchId` gravado no banco. */
export function BranchIdBadge({ branchId, className }: { branchId: string; className?: string }) {
  const code = codeFromBranchId(branchId);
  return code ? <BranchBadge branch={code} className={className} /> : null;
}
