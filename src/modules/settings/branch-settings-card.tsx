"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BranchBadge } from "@/components/layout/branch-badge";
import type { BranchCode } from "@/lib/branches";
import { saveBranchSettings } from "./actions";

export interface BranchSettingsData {
  code: BranchCode;
  name: string;
  address: string;
  phone: string;
  monthlyGoal: number | null;
}

/** Endereço, telefone e meta mensal de UMA filial (aparecem no PDF, cupom e dashboard dela). */
export function BranchSettingsCard({ data }: { data: BranchSettingsData }) {
  const [address, setAddress] = useState(data.address);
  const [phone, setPhone] = useState(data.phone);
  const [goal, setGoal] = useState<string>(data.monthlyGoal === null ? "" : String(data.monthlyGoal));
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await saveBranchSettings(data.code, {
      address,
      phone,
      monthlyGoal: goal === "" ? null : Number(goal),
    });
    setSaving(false);
    if (!res.success) toast.error(res.error);
    else toast.success(`Dados de ${data.name} salvos!`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          Filial <BranchBadge branch={data.code} />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label>Endereço</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, bairro, cidade" />
            <p className="text-xs text-muted-foreground">Aparece em “Retirada” nos orçamentos e no PDF desta filial.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Telefone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(22) 99999-9999" />
          </div>
          <div className="space-y-2">
            <Label>Meta mensal (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={goal}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Ex: 50000"
            />
            <p className="text-xs text-muted-foreground">Progresso do mês no Dashboard. Em branco = oculto.</p>
          </div>
          </div>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Salvar {data.name}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
