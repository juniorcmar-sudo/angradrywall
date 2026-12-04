import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BranchBadge } from "@/components/layout/branch-badge";
import { formatCurrency } from "@/utils/currency";
import type { BranchCode } from "@/lib/branches";

export interface BranchComparisonRow {
  code: string;
  monthly: number;
  salesCount: number;
  pendingQuotes: number;
  receivable: number;
  lowStock: number;
  goal: number | null;
}

/** Angra x Paraty lado a lado (só na visão "Ambas"). */
export function BranchComparison({ rows }: { rows: BranchComparisonRow[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {rows.map((r) => {
        const pct = r.goal && r.goal > 0 ? Math.min(100, Math.round((r.monthly / r.goal) * 100)) : null;
        return (
          <Card key={r.code}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BranchBadge branch={r.code as BranchCode} /> no mês
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-2xl font-bold">{formatCurrency(r.monthly)}</p>
              <p className="text-muted-foreground">
                {r.salesCount} venda{r.salesCount !== 1 ? "s" : ""} ·{" "}
                {r.pendingQuotes} orçamento{r.pendingQuotes !== 1 ? "s" : ""} em aberto
              </p>
              {pct !== null && (
                <div>
                  <div className="h-2 rounded bg-muted overflow-hidden">
                    <div
                      className={r.code === "ANGRA" ? "h-full bg-blue-500" : "h-full bg-amber-500"}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {pct}% da meta de {formatCurrency(r.goal!)}
                  </p>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                A receber: {formatCurrency(r.receivable)} · Estoque baixo: {r.lowStock}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
