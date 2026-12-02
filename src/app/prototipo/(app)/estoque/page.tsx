"use client";

import { useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProtoHeader } from "@/modules/prototipo/proto-shell";
import { PageBody, BranchBadge } from "@/modules/prototipo/branch-ui";
import { useProto } from "@/modules/prototipo/proto-context";
import { BRANCHES, BRANCH_LABEL, Branch, MOVEMENT_LABEL, otherBranch } from "@/modules/prototipo/data";

const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm";

export default function Page() {
  const { view, session, products, movements, transfer } = useProto();
  const cols: Branch[] = view === "ALL" ? BRANCHES : [view];
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState(products[0].id);
  const [from, setFrom] = useState<Branch>(view === "ALL" ? (session ?? "ANGRA") : view);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const to = otherBranch(from);
  const prod = products.find((p) => p.id === productId)!;
  const visibleMov = movements.filter((m) => view === "ALL" || m.branch === view).slice(0, 12);

  function submit() {
    const err = transfer(productId, from, qty, `Transferência ${BRANCH_LABEL[from]} → ${BRANCH_LABEL[to]}`);
    setMsg(err ? { ok: false, text: err } : { ok: true, text: `${qty} un de "${prod.name}" transferidas de ${BRANCH_LABEL[from]} para ${BRANCH_LABEL[to]}.` });
  }

  return (
    <>
      <ProtoHeader title="Estoque" description="Saldo separado por filial">
        <Button size="sm" onClick={() => setOpen((o) => !o)}><ArrowRightLeft className="w-4 h-4 mr-1.5" /> Transferir</Button>
      </ProtoHeader>
      <PageBody>
        {open && (
          <Card className="border-primary/40">
            <CardHeader className="pb-2"><CardTitle className="text-base">Transferência entre filiais</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs space-y-1">Produto
                  <select className={`${sel} block min-w-56`} value={productId} onChange={(e) => setProductId(e.target.value)}>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
                <label className="text-xs space-y-1">Sai de
                  <select className={`${sel} block`} value={from} onChange={(e) => setFrom(e.target.value as Branch)}>
                    {BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_LABEL[b]} ({prod.stock[b]} un)</option>)}
                  </select>
                </label>
                <div className="text-xs space-y-1">Entra em<div className="h-9 flex items-center"><BranchBadge branch={to} /></div></div>
                <label className="text-xs space-y-1">Quantidade
                  <Input type="number" min={1} className="w-24 h-9" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                </label>
                <Button onClick={submit}>Confirmar transferência</Button>
              </div>
              {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-destructive"}`}>{msg.text}</p>}
            </CardContent>
          </Card>
        )}

        <Card><CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground border-b">
              <th className="p-3">Produto</th>
              {cols.map((b) => <th key={b} className="px-3"><BranchBadge branch={b} /></th>)}
              {view === "ALL" && <th className="px-3">Total</th>}
            </tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="p-3">{p.name}<span className="block text-xs text-muted-foreground font-mono">{p.code}</span></td>
                  {cols.map((b) => (
                    <td key={b} className="px-3">
                      <span className="font-semibold">{p.stock[b]}</span>
                      <span className="text-xs text-muted-foreground"> / mín {p.min[b]}</span>
                      {p.stock[b] === 0 ? <Badge variant="destructive" className="ml-2">Zerado</Badge>
                        : p.stock[b] <= p.min[b] ? <Badge variant="warning" className="ml-2">Baixo</Badge> : null}
                    </td>
                  ))}
                  {view === "ALL" && <td className="px-3 font-semibold">{p.stock.ANGRA + p.stock.PARATY}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent></Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Últimas movimentações</CardTitle></CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground border-b">
                <th className="p-3">Data</th><th>Filial</th><th>Tipo</th><th>Produto</th><th>Qtd</th><th>Obs.</th>
              </tr></thead>
              <tbody>
                {visibleMov.map((m) => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap">{m.date.split("-").reverse().join("/")}</td>
                    <td><BranchBadge branch={m.branch} /></td>
                    <td>{MOVEMENT_LABEL[m.type]}</td>
                    <td>{products.find((p) => p.id === m.productId)?.name}</td>
                    <td className={m.type === "SALE" || m.type === "TRANSFER_OUT" || m.type === "LOSS" ? "text-red-600" : "text-emerald-600"}>
                      {m.type === "SALE" || m.type === "TRANSFER_OUT" || m.type === "LOSS" ? "−" : "+"}{m.qty}
                    </td>
                    <td className="text-muted-foreground">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </PageBody>
    </>
  );
}
