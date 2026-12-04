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
import { BRANCH_LABEL, ProtoQuote, STATUS_LABEL, brl, evaluateCart, formatQuoteNumber, otherBranch } from "@/modules/prototipo/data";

export default function Page() {
  const { view, quotes, products, confirmPayment } = useProto();
  const [err, setErr] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<ProtoQuote | null>(null);

  // Se a venda vai sair de OUTRA filial, pede confirmação antes de qualquer troca.
  function tryPay(q: ProtoQuote) {
    setErr(null);
    const res = evaluateCart(
      q.lines.map((l) => ({ product: products.find((x) => x.id === l.productId)!, qty: l.qty })),
      q.branch
    );
    if (res.state === "moved") setPendingMove(q);
    else setErr(confirmPayment(q.id));
  }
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
                  <td>
                    <Badge variant={STATUS_LABEL[q.status].variant}>{STATUS_LABEL[q.status].label}</Badge>
                    {q.saleBranch && q.saleBranch !== q.branch && (
                      <span className="block text-[11px] text-muted-foreground mt-0.5">venda registrada em {BRANCH_LABEL[q.saleBranch]}</span>
                    )}
                  </td>
                  <td>{brl(q.total)}</td>
                  <td>{q.date.split("-").reverse().join("/")}</td>
                  <td className="pr-3 text-right">
                    {["DRAFT", "SENT", "AWAITING_PAYMENT"].includes(q.status) && (
                      <Button size="sm" variant="outline" onClick={() => tryPay(q)}>Confirmar pago</Button>
                    )}
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Nenhum orçamento nesta visão.</td></tr>}
            </tbody>
          </table>
        </CardContent></Card>
        <p className="text-xs text-muted-foreground">
          O orçamento sempre pode ser gerado. A trava é no &quot;Confirmar pago&quot;: a venda sai da filial que tem o estoque e, se nenhuma filial cobrir tudo, não fecha (cancelar e refazer).
        </p>
        {pendingMove && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="move-title">
            <div className="bg-background rounded-xl shadow-xl w-full max-w-md p-5 space-y-4">
              <h2 id="move-title" className="text-base font-semibold">Mudar a filial da venda?</h2>
              <p className="text-sm text-muted-foreground">
                O orçamento <b className="text-foreground">{formatQuoteNumber(pendingMove.branch, pendingMove.seq)}</b> é de{" "}
                <b className="text-foreground">{BRANCH_LABEL[pendingMove.branch]}</b>, mas {BRANCH_LABEL[pendingMove.branch]} não tem
                estoque suficiente. Quem tem tudo é <b className="text-foreground">{BRANCH_LABEL[otherBranch(pendingMove.branch)]}</b>.
              </p>
              <ul className="text-sm space-y-1 bg-muted/40 rounded-md p-3">
                <li>• A <b>venda</b> será registrada em {BRANCH_LABEL[otherBranch(pendingMove.branch)]}.</li>
                <li>• O <b>estoque</b> baixa em {BRANCH_LABEL[otherBranch(pendingMove.branch)]}.</li>
                <li>• O orçamento mantém número e preços de {BRANCH_LABEL[pendingMove.branch]}.</li>
              </ul>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPendingMove(null)}>Cancelar</Button>
                <Button onClick={() => { setErr(confirmPayment(pendingMove.id)); setPendingMove(null); }}>
                  Confirmar e registrar em {BRANCH_LABEL[otherBranch(pendingMove.branch)]}
                </Button>
              </div>
            </div>
          </div>
        )}
      </PageBody>
    </>
  );
}
