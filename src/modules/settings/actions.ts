"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/types";
import { requireSession } from "@/lib/session";
import { BRANCH_ID, allowedBranches, type BranchCode } from "@/lib/branches";
import { getBranchSettings } from "@/lib/branch-data";

const settingsSchema = z.object({
  companyName: z.string().min(2),
  companyCnpj: z.string().optional(),
  companyEmail: z.string().optional(),
  companyLogo: z.string().optional(),
  signatureText: z.string().optional(),
  quoteExpirationDays: z.coerce.number().int().min(1).max(30),
  debitFeePercent: z.coerce.number().min(0),
  installmentFeePercent: z.coerce.number().min(0),
});

// Endereço, telefone e meta mensal são POR FILIAL (tabela branches).
const branchSettingsSchema = z.object({
  address: z.string().optional(),
  phone: z.string().optional(),
  // z.coerce.number() converte null -> 0 (ver armadilhas conhecidas no CLAUDE.md);
  // aqui null precisa continuar null para "sem meta definida".
  monthlyGoal: z.number().min(0).optional().nullable(),
});

export async function getSettings() {
  return prisma.settings.findFirst();
}

export async function saveSettings(
  data: z.infer<typeof settingsSchema>
): Promise<ActionResult<void>> {
  const parsed = settingsSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const existing = await prisma.settings.findFirst();
    if (existing) {
      await prisma.settings.update({ where: { id: existing.id }, data: parsed.data });
    } else {
      await prisma.settings.create({ data: parsed.data });
    }
    revalidatePath("/configuracoes");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao salvar configurações" };
  }
}

/** Dados por filial (endereço/telefone/meta) das filiais que a sessão pode editar. */
export async function getBranchesSettings() {
  const session = await requireSession();
  const codes = allowedBranches(session);
  return Promise.all(
    codes.map(async (code) => {
      const r = await getBranchSettings(BRANCH_ID[code]);
      return {
        code,
        name: r.branch?.name ?? code,
        address: r.companyAddress ?? "",
        phone: r.companyPhone ?? "",
        monthlyGoal: r.monthlyGoal ? Number(r.monthlyGoal.toString()) : null,
      };
    })
  );
}

export async function saveBranchSettings(
  code: BranchCode,
  data: z.infer<typeof branchSettingsSchema>
): Promise<ActionResult<void>> {
  const session = await requireSession();
  if (!allowedBranches(session).includes(code)) {
    return { success: false, error: "Sem permissão para esta filial" };
  }
  const parsed = branchSettingsSchema.safeParse(data);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message };
  try {
    await prisma.branch.update({
      where: { id: BRANCH_ID[code] },
      data: {
        address: parsed.data.address?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        monthlyGoal: parsed.data.monthlyGoal ?? null,
      },
    });
    revalidatePath("/configuracoes");
    revalidatePath("/dashboard");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao salvar dados da filial" };
  }
}
