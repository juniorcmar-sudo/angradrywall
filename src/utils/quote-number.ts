import { BRANCH_QUOTE_PREFIX, codeFromBranchId } from "@/lib/branches";

/** Número exibido do orçamento: Angra "#121", Paraty "#P3" (prefixo vem da filial). */
export function formatQuoteNumber(branchSeq: number, prefix = ""): string {
  return `#${prefix}${branchSeq}`;
}

/** Atalho para qualquer objeto de orçamento que tenha `branchId` e `branchSeq`. */
export function quoteNumber(q: { branchId: string; branchSeq: number }): string {
  const code = codeFromBranchId(q.branchId);
  return formatQuoteNumber(q.branchSeq, code ? BRANCH_QUOTE_PREFIX[code] : "");
}

/** Versão com zeros para PDF/cupom: Angra "0001", Paraty "P0001". */
export function quoteNumberPadded(q: { branchId: string; branchSeq: number }): string {
  const code = codeFromBranchId(q.branchId);
  return `${code ? BRANCH_QUOTE_PREFIX[code] : ""}${String(q.branchSeq).padStart(4, "0")}`;
}

/** Busca por número digitado ("12", "#12", "p3", "#P3") nas telas de lista. */
export function matchesQuoteNumber(q: { branchId: string; branchSeq: number }, term: string): boolean {
  const t = term.trim().replace(/^#/, "").toLowerCase();
  if (!t) return false;
  return quoteNumber(q).slice(1).toLowerCase().includes(t);
}
