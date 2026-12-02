"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ProtoHeader } from "@/modules/prototipo/proto-shell";
import { PageBody, BranchBadge } from "@/modules/prototipo/branch-ui";
import { useProto } from "@/modules/prototipo/proto-context";
import { BRANCH_LABEL, brl, formatQuoteNumber } from "@/modules/prototipo/data";

export default function Page() {
  const { view, quotes } = useProto();
  const sales = quotes.filter((q) => q.status === "PAID" && (view === "ALL" || (q.saleBranch ?? q.branch) === view));
  const total = sales.reduce((a, q) => a + q.total, 0);
  return (
    <>
      <ProtoHeader title="Vendas" description={`${sales.length} vendas · ${brl(total)}`} />
      <PageBody>
        <Card><CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground border-b">
              <th className="p-3">Orçamento</th><th>Filial</th><th>Cliente</th><th>Tipo</th><th>Total</th><th>Data</th></tr></thead>
            <tbody>
              {sales.map((q) => (
                <tr key={q.id} className="border-b last:border-0">
                  <td className="p-3 font-semibold">{formatQuoteNumber(q.branch, q.seq)}</td>
                  <td>
                    <BranchBadge branch={q.saleBranch ?? q.branch} />
                    {q.saleBranch && q.saleBranch !== q.branch && (
                      <span className="block text-[11px] text-muted-foreground mt-0.5">orçamento de {BRANCH_LABEL[q.branch]}</span>
                    )}
                  </td><td>{q.customer}</td>
                  <td><Badge variant="gray">{q.type === "COMMON" ? "Comum" : "Gesseiro"}</Badge></td>
                  <td>{brl(q.total)}</td><td>{q.date.split("-").reverse().join("/")}</td>
                </tr>
              ))}
              {!sales.length && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Nenhuma venda nesta visão.</td></tr>}
            </tbody>
          </table>
        </CardContent></Card>
      </PageBody>
    </>
  );
}
