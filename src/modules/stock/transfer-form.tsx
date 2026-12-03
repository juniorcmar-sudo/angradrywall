"use client";

import { useState } from "react";
import { Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BranchBadge } from "@/components/layout/branch-badge";
import { BRANCH_ID, BRANCH_LABEL, otherBranch, type BranchCode } from "@/lib/branches";
import { transferStock } from "./actions";

export interface TransferProduct {
  id: string;
  internalCode: string;
  name: string;
  branchStocks?: { branchId: string; stock: number }[];
}

const stockIn = (p: TransferProduct, b: BranchCode) =>
  p.branchStocks?.find((s) => s.branchId === BRANCH_ID[b])?.stock ?? 0;

export function TransferForm({
  products,
  allowedFrom,
  defaultFrom,
  defaultProductId,
  onSuccess,
}: {
  products: TransferProduct[];
  /** Filiais das quais esta sessão pode tirar estoque. */
  allowedFrom: BranchCode[];
  defaultFrom?: BranchCode;
  defaultProductId?: string;
  onSuccess?: () => void;
}) {
  const [productId, setProductId] = useState(defaultProductId ?? products[0]?.id ?? "");
  const [from, setFrom] = useState<BranchCode>(
    defaultFrom && allowedFrom.includes(defaultFrom) ? defaultFrom : allowedFrom[0]
  );
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const product = products.find((p) => p.id === productId);
  const to = otherBranch(from);
  const available = product ? stockIn(product, from) : 0;
  const tooMuch = quantity > available;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSaving(true);
    const res = await transferStock({ productId, fromBranch: from, quantity, notes });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(`${quantity} un transferidas de ${BRANCH_LABEL[from]} para ${BRANCH_LABEL[to]}`);
    onSuccess?.();
  }

  const select = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label>Produto *</Label>
        <select className={select} value={productId} onChange={(e) => setProductId(e.target.value)}>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              [{p.internalCode}] {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <div className="space-y-2">
          <Label>Sai de</Label>
          {allowedFrom.length > 1 ? (
            <select className={select} value={from} onChange={(e) => setFrom(e.target.value as BranchCode)}>
              {allowedFrom.map((b) => (
                <option key={b} value={b}>
                  {BRANCH_LABEL[b]} ({product ? stockIn(product, b) : 0} un)
                </option>
              ))}
            </select>
          ) : (
            <div className="h-9 flex items-center gap-2"><BranchBadge branch={from} /><span className="text-xs text-muted-foreground">{available} un</span></div>
          )}
        </div>
        <ArrowRight className="w-4 h-4 mb-2.5 text-muted-foreground" />
        <div className="space-y-2">
          <Label>Entra em</Label>
          <div className="h-9 flex items-center gap-2">
            <BranchBadge branch={to} />
            <span className="text-xs text-muted-foreground">{product ? stockIn(product, to) : 0} un</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="tr-qty">Quantidade *</Label>
        <Input
          id="tr-qty"
          type="number"
          min={1}
          value={quantity}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
        />
        {tooMuch && (
          <p className="text-xs text-destructive">
            {BRANCH_LABEL[from]} só tem {available} un deste produto.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="tr-notes">Observações</Label>
        <Textarea id="tr-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Motivo, quem levou…" />
      </div>

      <Button type="submit" className="w-full" disabled={saving || tooMuch || !product}>
        {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Confirmar transferência
      </Button>
    </form>
  );
}
