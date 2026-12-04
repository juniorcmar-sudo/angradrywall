// Constantes e regras puras de filial (sem dependências de servidor): podem ser
// importadas por componentes de cliente e de servidor.

export type BranchCode = "ANGRA" | "PARATY";
/** O que a tela está mostrando: uma filial ou as duas juntas. */
export type View = BranchCode | "ALL";

export const BRANCH_ID: Record<BranchCode, string> = {
  ANGRA: "branch-angra",
  PARATY: "branch-paraty",
};
export const BRANCH_CODES = Object.keys(BRANCH_ID) as BranchCode[];
export const BRANCH_LABEL: Record<BranchCode, string> = { ANGRA: "Angra", PARATY: "Paraty" };

export const otherBranch = (b: BranchCode): BranchCode => (b === "ANGRA" ? "PARATY" : "ANGRA");

export function codeFromBranchId(id: string): BranchCode | null {
  return BRANCH_CODES.find((c) => BRANCH_ID[c] === id) ?? null;
}

export function isView(v: unknown): v is View {
  return v === "ANGRA" || v === "PARATY" || v === "ALL";
}

/** Quais visões a sessão pode usar. Quem entrou em Paraty só enxerga Paraty. */
export function allowedViews(session: { branchCode: BranchCode }): View[] {
  return session.branchCode === "ANGRA" ? ["ANGRA", "PARATY", "ALL"] : ["PARATY"];
}

/** Quais filiais a sessão pode movimentar (estoque, etc.). */
export function allowedBranches(session: { branchCode: BranchCode }): BranchCode[] {
  return session.branchCode === "ANGRA" ? ["ANGRA", "PARATY"] : ["PARATY"];
}

export function scopeFor(view: View): { view: View; branchIds: string[] } {
  return {
    view,
    branchIds: view === "ALL" ? BRANCH_CODES.map((c) => BRANCH_ID[c]) : [BRANCH_ID[view]],
  };
}

/** Prefixo do número do orçamento por filial (espelha `branches.quote_prefix`). */
export const BRANCH_QUOTE_PREFIX: Record<BranchCode, string> = { ANGRA: "", PARATY: "P" };

/** A sessão pode ver/alterar dados desta filial? (Paraty só enxerga Paraty.) */
export function canAccessBranchId(session: { branchCode: BranchCode }, branchId: string): boolean {
  const code = codeFromBranchId(branchId);
  return code !== null && allowedBranches(session).includes(code);
}
