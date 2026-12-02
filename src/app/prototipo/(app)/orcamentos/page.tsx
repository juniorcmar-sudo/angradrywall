"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ProtoHeader } from "@/modules/prototipo/proto-shell";
import { PageBody, BranchBadge } from "@/modules/prototipo/branch-ui";
import { useProto } from "@/modules/prototipo/proto-context";
import { STATUS_LABEL, brl, formatQuoteNumber } from "@/modules/prototipo/data";

export default function Page() {
  const { view, quotes, confirmPayment } = useProto();
  const [err, setErr] = useState<string | null>(null);
  const list = quotes.filter((q) => view === "ALL" || q.branch === view);

  return (
    <>
      <ProtoHeader title="Orçamentos">
        <Button size="sm" asChild><Link href="/prototipo/orcamentos/novo"><Plus className="w-4 h-4 mr-1.5" />Novo orçamento</Link></Button>
      </ProtoHeader>
      <PageBody>
        {err && <p className="text-sm text-destructive bg-red-50 border border-red-200 rounded-md p-3">{err}</p>}
        <Card><CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground border-b">
              <th className="p-3">Nº</th><th>Filial</th><th>Cliente</th><th>Status</th><th>Total</th><th>Data</th><th /></tr></thead>
            <tbody>
              {list.map((q) => (
                <tr key={q.id} className="border-b last:border-0">
                  <td className="p-3 font-semibold">{formatQuoteNumber(q.branch, q.seq)}</td>
                  <td><BranchBadge branch={q.branch} /></td>
                  <td>{q.customer}</td>
                  <td><Badge variant={STATUS_LABEL[q.status].variant}>{STATUS_LABEL[q.status].label}</Badge></td>
                  <td>{brl(q.total)}</td>
                  <td>{q.date.split("-").reverse().join("/")}</td>
                  <td className="pr-3 text-right">
                    {["DRAFT", "SENT", "AWAITING_PAYMENT"].includes(q.status) && (
                      <Button size="sm" variant="outline" onClick={() => setErr(confirmPayment(q.id))}>Confirmar pago</Button>
                    )}
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Nenhum orçamento nesta visão.</td></tr>}
            </tbody>
          </table>
        </CardContent></Card>
        <p className="text-xs text-muted-foreground">
          Teste: crie um orçamento novo, volte aqui e clique em &quot;Confirmar pago&quot; — o estoque da filial do orçamento baixa na tela Estoque.
        </p>
      </PageBody>
    </>
  );
}
