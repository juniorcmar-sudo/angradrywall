"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/types";
import { branchFilter, getViewScope, requireSession } from "@/lib/session";
import { BRANCH_ID, allowedBranches, canAccessBranchId } from "@/lib/branches";

const zoneSchema = z.object({
  name: z.string().min(2, "Nome obrigatório"),
  price: z.coerce.number().min(0, "Preço deve ser positivo"),
  /** Filial da zona. Padrão: filial do login. */
  branchCode: z.enum(["ANGRA", "PARATY"]).optional(),
});

async function zoneAccessible(id: string) {
  const zone = await prisma.freightZone.findUnique({ where: { id } });
  if (!zone) return null;
  const session = await requireSession();
  return canAccessBranchId(session, zone.branchId) ? zone : null;
}

export async function createFreightZone(
  data: z.infer<typeof zoneSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = zoneSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const session = await requireSession();
  const code = parsed.data.branchCode ?? session.branchCode;
  if (!allowedBranches(session).includes(code)) {
    return { success: false, error: "Sem permissão para esta filial" };
  }

  try {
    const zone = await prisma.freightZone.create({
      data: { name: parsed.data.name, price: parsed.data.price, branchId: BRANCH_ID[code] },
    });
    revalidatePath("/fretes");
    return { success: true, data: { id: zone.id } };
  } catch {
    return { success: false, error: "Bairro já cadastrado nesta filial" };
  }
}

export async function updateFreightZone(
  id: string,
  data: z.infer<typeof zoneSchema>
): Promise<ActionResult<void>> {
  const parsed = zoneSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }
  if (!(await zoneAccessible(id))) return { success: false, error: "Zona não encontrada" };

  try {
    // A filial da zona não muda na edição.
    await prisma.freightZone.update({
      where: { id },
      data: { name: parsed.data.name, price: parsed.data.price },
    });
    revalidatePath("/fretes");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao atualizar" };
  }
}

export async function toggleFreightZone(id: string, active: boolean): Promise<ActionResult<void>> {
  if (!(await zoneAccessible(id))) return { success: false, error: "Zona não encontrada" };
  try {
    await prisma.freightZone.update({ where: { id }, data: { active } });
    revalidatePath("/fretes");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao atualizar" };
  }
}

export async function deleteFreightZone(id: string): Promise<ActionResult<void>> {
  if (!(await zoneAccessible(id))) return { success: false, error: "Zona não encontrada" };
  try {
    const inUse = await prisma.quote.count({
      where: { freightZoneId: id, status: { in: ["DRAFT", "SENT", "AWAITING_PAYMENT"] } },
    });
    if (inUse > 0) {
      return {
        success: false,
        error: `Zona em uso por ${inUse} orçamento(s) ativo(s). Cancele-os antes de excluir.`,
      };
    }
    await prisma.freightZone.delete({ where: { id } });
    revalidatePath("/fretes");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao excluir zona de frete" };
  }
}

/** Zonas da visão atual (na visão "Ambas", das duas filiais). */
export async function getFreightZones() {
  const scope = await getViewScope();
  return prisma.freightZone.findMany({
    where: branchFilter(scope),
    orderBy: [{ branchId: "asc" }, { name: "asc" }],
  });
}

/** Zonas de todas as filiais que a sessão pode usar (o orçamento escolhe a filial no cliente). */
export async function getAllowedFreightZones() {
  const session = await requireSession();
  return prisma.freightZone.findMany({
    where: { branchId: { in: allowedBranches(session).map((c) => BRANCH_ID[c]) } },
    orderBy: { name: "asc" },
  });
}
