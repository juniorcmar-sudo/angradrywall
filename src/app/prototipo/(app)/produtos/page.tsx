"use client";

import { Card, CardContent } from "@/components/ui/card";
import { ProtoHeader } from "@/modules/prototipo/proto-shell";
import { PageBody, BranchBadge } from "@/modules/prototipo/branch-ui";
import { useProto } from "@/modules/prototipo/proto-context";
import { BRANCHES, Branch, brl } from "@/modules/prototipo/data";

export default function Page() {
  const { view, products } = useProto();
  const cols: Branch[] = view === "ALL" ? BRANCHES : [view];
  return (
    <>
      <ProtoHeader title="Produtos" description="Catálogo único · preços por filial" />
      <PageBody>
        <Card><CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b">
                <th className="p-3" rowSpan={2}>Código</th><th rowSpan={2}>Produto</th>
                {cols.map((b) => <th key={b} colSpan={2} className="px-3 pb-1 text-center"><BranchBadge branch={b} /></th>)}
              </tr>
              <tr className="text-left text-xs text-muted-foreground border-b">
                {cols.flatMap((b) => [<th key={b + "c"} className="px-3 pb-2">Comum</th>, <th key={b + "d"} className="px-3 pb-2">Gesseiro</th>])}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="p-3 font-mono text-xs">{p.code}</td><td className="pr-3">{p.name}</td>
                  {cols.flatMap((b) => [
                    <td key={b + "c"} className="px-3">{brl(p.price[b].common)}</td>,
                    <td key={b + "d"} className="px-3">{brl(p.price[b].drywall)}</td>,
                  ])}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent></Card>
        <p className="text-xs text-muted-foreground">
          No cadastro real, cada produto terá os 4 preços (comum e gesseiro × Angra e Paraty). Orçamentos antigos guardam o preço da época.
        </p>
      </PageBody>
    </>
  );
}
