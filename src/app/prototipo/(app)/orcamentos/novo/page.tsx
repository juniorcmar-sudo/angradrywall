"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRightLeft, CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProtoHeader } from "@/modules/prototipo/proto-shell";
import { PageBody, BranchBadge } from "@/modules/prototipo/branch-ui";
import { useProto } from "@/modules/prototipo/proto-context";
import {
  BRANCHES, BRANCH_LABEL, Branch, CUSTOMERS, ProtoQuote, brl, evaluateCart, formatQuoteNumber, otherBranch,
} from "@/modules/prototipo/data";

const sel = "h-9 rounded-md border border-input bg-background px-2 text-sm";
interface Line { key: number; productId: string; qty: number }

export default function Page() {
  const { view, products, quotes, addQuote } = useProto();
  const [customerId, setCustomerId] = useState(CUSTOMERS[0].id);
  const [chosen, setChosen] = useState<Branch | "">("");
  const [lines, setLines] = useState<Line[]>([{ key: 1, productId: products[0].id, qty: 1 }]);
  const [created, setCreated] = useState<ProtoQuote | null>(null);

  const customer = CUSTOMERS.find((c) => c.id === customerId)!;
  const origin: Branch | null = view === "ALL" ? (chosen || null) : view;

  const cart = lines.map((l) => ({ line: l, product: products.find((p) => p.id === l.productId)! }));
  const result = useMemo(
    () => (origin ? evaluateCart(cart.map((c) => ({ product: c.product, qty: c.line.qty })), origin) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, origin, products]
  );

  const priceBranch: Branch | null = result && (result.state === "ok" || result.state === "moved") ? result.branch : origin;
  const unit = (productId: string) => {
    const p = products.find((x) => x.id === productId)!;
    return priceBranch ? p.price[priceBranch][customer.type === "COMMON" ? "common" : "drywall"] : 0;
  };
  const total = lines.reduce((a, l) => a + l.qty * unit(l.productId), 0);
  const nextSeq = (b: Branch) => Math.max(0, ...quotes.filter((q) => q.branch === b).map((q) => q.seq)) + 1;
  const canCreate = result?.state === "ok" || result?.state === "moved";

  function create() {
    if (!result || !(result.state === "ok" || result.state === "moved")) return;
    setCreated(addQuote({
      branch: result.branch, customer: customer.name, type: customer.type,
      lines: lines.map((l) => ({ productId: l.productId, qty: l.qty, unitPrice: unit(l.productId) })),
    }));
  }

  if (created) {
    return (
      <>
        <ProtoHeader title="Novo orçamento" />
        <PageBody>
          <Card className="border-emerald-300"><CardContent className="p-6 space-y-3">
            <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="w-5 h-5" />
              Orçamento {formatQuoteNumber(created.branch, created.seq)} criado em <BranchBadge branch={created.branch} /></p>
            <p className="text-sm text-muted-foreground">Total {brl(created.total)}</p>
            <div className="flex gap-2">
              <Button asChild><Link href="/prototipo/orcamentos">Ver lista</Link></Button>
              <Button variant="outline" onClick={() => { setCreated(null); setLines([{ key: Date.now(), productId: products[0].id, qty: 1 }]); }}>Criar outro</Button>
            </div>
          </CardContent></Card>
        </PageBody>
      </>
    );
  }

  return (
    <>
      <ProtoHeader title="Novo orçamento" />
      <PageBody>
        <div className="grid lg:grid-cols-[1fr_340px] gap-4 items-start">
          <div className="space-y-4">
            <Card><CardContent className="p-4 flex flex-wrap gap-4 items-end">
              <label className="text-xs space-y-1">Cliente
                <select className={`${sel} block min-w-56`} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  {CUSTOMERS.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.type === "COMMON" ? "Comum" : "Gesseiro"}</option>)}
                </select>
              </label>
              {view === "ALL" && (
                <label className="text-xs space-y-1">Filial do orçamento <span className="text-destructive">*</span>
                  <select className={`${sel} block`} value={chosen} onChange={(e) => setChosen(e.target.value as Branch | "")}>
                    <option value="">Escolha…</option>
                    {BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_LABEL[b]}</option>)}
                  </select>
                </label>
              )}
              {view !== "ALL" && <div className="text-xs space-y-1">Filial de partida<div className="h-9 flex items-center"><BranchBadge branch={view} /></div></div>}
            </CardContent></Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Itens</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {cart.map(({ line, product }) => (
                  <div key={line.key} className="flex flex-wrap items-center gap-2 border-b pb-2 last:border-0">
                    <select className={`${sel} flex-1 min-w-48`} value={line.productId}
                      onChange={(e) => setLines((ls) => ls.map((x) => x.key === line.key ? { ...x, productId: e.target.value } : x))}>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <Input type="number" min={1} className="w-20 h-9" value={line.qty}
                      onChange={(e) => setLines((ls) => ls.map((x) => x.key === line.key ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x))} />
                    <span className="w-24 text-right text-sm">{brl(line.qty * unit(line.productId))}</span>
                    <button className="text-muted-foreground hover:text-destructive" aria-label="Remover"
                      onClick={() => setLines((ls) => ls.length > 1 ? ls.filter((x) => x.key !== line.key) : ls)}><Trash2 className="w-4 h-4" /></button>
                    <div className="basis-full flex gap-3 text-xs text-muted-foreground">
                      {BRANCHES.map((b) => (
                        <span key={b} className={product.stock[b] >= line.qty ? "text-emerald-700" : "text-red-600"}>
                          {BRANCH_LABEL[b]}: {product.stock[b]} un {product.stock[b] >= line.qty ? "✓" : "✗"}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                <Button variant="outline" size="sm"
                  onClick={() => setLines((ls) => [...ls, { key: Date.now(), productId: products[0].id, qty: 1 }])}>
                  <Plus className="w-4 h-4 mr-1" />Adicionar item
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card className="lg:sticky lg:top-24"><CardContent className="p-4 space-y-3">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-2xl font-bold">{brl(total)}</p>

            {!origin && <p className="text-sm text-muted-foreground">Escolha a filial do orçamento para validar o estoque.</p>}

            {result?.state === "ok" && (
              <p className="text-sm text-emerald-700 flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>Estoque ok em {BRANCH_LABEL[result.branch]}. Será o orçamento <b>{formatQuoteNumber(result.branch, nextSeq(result.branch))}</b>.</span></p>
            )}
            {result?.state === "moved" && (
              <div className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-md p-3 flex gap-2">
                <ArrowRightLeft className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>Sem estoque em {BRANCH_LABEL[result.from]}, mas {BRANCH_LABEL[result.branch]} tem tudo.
                  Este orçamento será registrado em <b>{BRANCH_LABEL[result.branch]}</b> como{" "}
                  <b>{formatQuoteNumber(result.branch, nextSeq(result.branch))}</b>, com os preços de {BRANCH_LABEL[result.branch]}.</span>
              </div>
            )}
            {result?.state === "blocked" && (
              <div className="text-sm bg-red-50 border border-red-200 text-red-800 rounded-md p-3 flex gap-2">
                {result.reason === "NO_STOCK" ? <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
                <span>
                  {result.reason === "NO_STOCK"
                    ? <>Sem estoque suficiente em nenhuma filial: <b>{result.items.join(", ")}</b>. O orçamento não fecha.</>
                    : <>Os itens estão divididos entre {BRANCH_LABEL.ANGRA} e {BRANCH_LABEL.PARATY}. Um orçamento só pode sair de uma filial e não fecha.
                       Cancele e faça um orçamento para cada filial.</>}
                </span>
              </div>
            )}
            {origin && result?.state === "blocked" && (
              <p className="text-xs text-muted-foreground">Dica: use a tela Estoque para transferir material entre {BRANCH_LABEL[origin]} e {BRANCH_LABEL[otherBranch(origin)]}.</p>
            )}

            <Button className="w-full" disabled={!canCreate} onClick={create}>Gerar orçamento</Button>
          </CardContent></Card>
        </div>
      </PageBody>
    </>
  );
}
