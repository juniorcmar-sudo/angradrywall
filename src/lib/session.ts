import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE = "erp_session";
export const VIEW_COOKIE = "erp_view";

import {
  BRANCH_CODES,
  BRANCH_ID,
  allowedViews,
  isView,
  scopeFor,
  type BranchCode,
  type View,
} from "@/lib/branches";

// Reexporta para quem já importava daqui.
export { BRANCH_CODES, BRANCH_ID, allowedViews, isView, scopeFor };
export type { BranchCode, View };

export interface AppSession {
  id: string;
  userId: string;
  /** Filial em que o usuário entrou no login. */
  branchId: string;
  branchCode: BranchCode;
  branchName: string;
}

/**
 * Sessão válida = cookie existe, está no banco, não expirou e já tem filial
 * escolhida. Sessões antigas (sem filial) ou "pendentes" (só senha) não valem.
 * `cache` evita repetir a consulta dentro da mesma requisição.
 */
export const getSession = cache(async (): Promise<AppSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const s = await prisma.session.findUnique({
    where: { token },
    include: { branch: true },
  });
  if (!s || s.expiresAt <= new Date() || !s.branch || !s.branch.active) return null;
  if (!BRANCH_CODES.includes(s.branch.code as BranchCode)) return null;

  return {
    id: s.id,
    userId: s.userId,
    branchId: s.branch.id,
    branchCode: s.branch.code as BranchCode,
    branchName: s.branch.name,
  };
});

/** Para páginas e layouts: sem sessão válida, vai para o login. */
export async function requireSession(): Promise<AppSession> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export interface ViewScope {
  view: View;
  /** ids das filiais visíveis, para usar em `where: { branchId: { in: branchIds } }`. */
  branchIds: string[];
  /** true quando a sessão pode alternar entre Angra, Paraty e Ambas. */
  canSwitch: boolean;
}

/**
 * Visão efetiva da requisição: cookie `erp_view` limitado ao que a sessão permite.
 * Padrão = a filial do login. Use SEMPRE isto (nunca o cookie direto) para filtrar dados.
 */
export async function getViewScope(): Promise<ViewScope> {
  const session = await requireSession();
  const allowed = allowedViews(session);
  const raw = (await cookies()).get(VIEW_COOKIE)?.value;
  const view: View = isView(raw) && allowed.includes(raw) ? raw : session.branchCode;
  return { ...scopeFor(view), canSwitch: allowed.length > 1 };
}

/** Filtro Prisma pronto: `prisma.quote.findMany({ where: { ...branchFilter(scope) } })`. */
export function branchFilter(scope: Pick<ViewScope, "branchIds">) {
  return { branchId: { in: scope.branchIds } };
}
