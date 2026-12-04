"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProtoHeader } from "@/modules/prototipo/proto-shell";
import { PageBody, BranchBadge } from "@/modules/prototipo/branch-ui";
import { useProto } from "@/modules/prototipo/proto-context";
import { BRANCHES, Branch, brl } from "@/modules/prototipo/data";

export default function Page() {
  const { view, quotes, products } = useProto();
  const shown: Branch[] = view === "ALL" ? BRANCHES : [view];

  const stats = (b: Branch) => {
    const qs = quotes.filter((q) => q.branch === b);
    const paid = quotes.filter((q) => q.status === "PAID" && (q.saleBranch ?? q.branch) === b);
    return {
      revenue: paid.reduce((a, q) => a + q.total, 0),
      ticket: paid.length ? paid.reduce((a, q) => a + q.total, 0) / paid.length : 0,
      open: qs.filter((q) => ["DRAFT", "SENT", "AWAITING_PAYMENT"].includes(q.status)).length,
      low: products.filter((p) => p.stock[b] <= p.min[b]).length,
    };
  };
  const total = shown.reduce(
    (a, b) => { const s = stats(b); return { revenue: a.revenue + s.revenue, open: a.open + s.open, low: a.low + s.low }; },
    { revenue: 0, open: 0, low: 0 }
  );

  return (
    <>
      <ProtoHeader title="Dashboard" description={view === "ALL" ? "Angra + Paraty" : undefined} />
      <PageBody>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            ["Faturamento (pago)", brl(total.revenue)],
            ["Orçamentos em aberto", String(total.open)],
            ["Produtos com estoque baixo", String(total.low)],
          ].map(([l, v]) => (
            <Card key={l}><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{l}</p>
              <p className="text-2xl font-bold mt-1">{v}</p>
            </CardContent></Card>
          ))}
        </div>

        {view === "ALL" && (
          <Card>
            <CardHeader><CardTitle className="text-base">Comparativo Angra × Paraty</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground border-b">
                  <th className="py-2">Filial</th><th>Faturamento</th><th>Ticket médio</th><th>Em aberto</th><th>Estoque baixo</th>
                </tr></thead>
                <tbody>
                  {BRANCHES.map((b) => { const s = stats(b); return (
                    <tr key={b} className="border-b last:border-0">
                      <td className="py-2.5"><BranchBadge branch={b} /></td>
                      <td>{brl(s.revenue)}</td><td>{brl(s.ticket)}</td><td>{s.open}</td><td>{s.low}</td>
                    </tr>
                  ); })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </PageBody>
    </>
  );
}
