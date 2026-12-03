"use client";

import { createContext, useContext, ReactNode } from "react";

export type BranchCode = "ANGRA" | "PARATY";
export type ViewCode = BranchCode | "ALL";

export interface BranchState {
  /** Filial em que o usuário entrou. */
  branchCode: BranchCode;
  /** O que a tela está mostrando agora. */
  view: ViewCode;
  /** Pode alternar entre Angra / Paraty / Ambas (só quem entrou em Angra). */
  canSwitch: boolean;
}

const Ctx = createContext<BranchState | null>(null);

export function BranchProvider({ value, children }: { value: BranchState; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBranch(): BranchState {
  const v = useContext(Ctx);
  // Fora do provider (ex.: páginas sem layout do dashboard) assume Angra.
  return v ?? { branchCode: "ANGRA", view: "ANGRA", canSwitch: false };
}
