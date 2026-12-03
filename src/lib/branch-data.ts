import { prisma } from "@/lib/prisma";
import { BRANCH_ID, type BranchCode } from "@/lib/branches";
import { requireSession, type AppSession } from "@/lib/session";
import { canAccessBranchId } from "@/lib/branches";

/** Dados da empresa já "resolvidos" para uma filial: Settings (compartilhado) + endereço/telefone/meta da filial. */
export async function getBranchSettings(branchId: string) {
  const [settings, branch] = await Promise.all([
    prisma.settings.findFirst(),
    prisma.branch.findUnique({ where: { id: branchId } }),
  ]);
  const isAngra = branchId === BRANCH_ID.ANGRA;
  return {
    settings,
    branch,
    companyAddress: branch?.address ?? (isAngra ? settings?.companyAddress ?? null : null),
    companyPhone: branch?.phone ?? (isAngra ? settings?.companyPhone ?? null : null),
    monthlyGoal: branch?.monthlyGoal ?? (isAngra ? settings?.monthlyGoal ?? null : null),
  };
}

/** Endereços das filiais permitidas, para telas que escolhem a filial no cliente. */
export async function getBranchAddresses(codes: BranchCode[]) {
  const out: Partial<Record<BranchCode, string | null>> = {};
  await Promise.all(
    codes.map(async (c) => {
      out[c] = (await getBranchSettings(BRANCH_ID[c])).companyAddress;
    })
  );
  return out;
}

/** Garante que a sessão atual pode mexer nesta filial; devolve a sessão. */
export async function assertBranchAccess(branchId: string): Promise<AppSession> {
  const session = await requireSession();
  if (!canAccessBranchId(session, branchId)) throw new BranchAccessError();
  return session;
}

export class BranchAccessError extends Error {
  constructor() {
    super("Sem permissão para esta filial");
  }
}
