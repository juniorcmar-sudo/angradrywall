/** Número exibido do orçamento: Angra "#121", Paraty "#P3" (prefixo vem da filial). */
export function formatQuoteNumber(branchSeq: number, prefix = ""): string {
  return `#${prefix}${branchSeq}`;
}
