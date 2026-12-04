"use server";

import { prisma } from "@/lib/prisma";
import { branchFilter, getViewScope } from "@/lib/session";
import { BRANCH_ID } from "@/lib/branches";
import { quoteNumber } from "@/utils/quote-number";
import { sumStock } from "@/lib/stock";

export type SearchResult = {
  type: "customer" | "product" | "quote" | "sale";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

export async function globalSearch(query: string): Promise<SearchResult[]> {
  const term = query.trim();
  if (term.length < 2) return [];

  const scope = await getViewScope();
  // Número do orçamento: "12" / "#12" (Angra) ou "P3" / "#P3" (Paraty).
  const numMatch = /^#?(p)?(\d+)$/i.exec(term);
  const quoteSeq = numMatch ? Number(numMatch[2]) : null;
  const quoteBranchId = numMatch ? (numMatch[1] ? BRANCH_ID.PARATY : BRANCH_ID.ANGRA) : null;

  const [customers, products, quotes] = await Promise.all([
    prisma.customer.findMany({
      where: {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { phone1: { contains: term } },
          { cpfCnpj: { contains: term } },
        ],
      },
      take: 5,
    }),
    prisma.product.findMany({
      where: {
        deleted: false,
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { internalCode: { contains: term, mode: "insensitive" } },
        ],
      },
      include: { productStocks: { where: { branchId: { in: scope.branchIds } } } },
      take: 5,
    }),
    prisma.quote.findMany({
      // AND (e não spread): a busca por número nunca pode escapar do filtro de filial da sessão.
      where: {
        AND: [
          branchFilter(scope),
          quoteSeq !== null
            ? { branchSeq: quoteSeq, branchId: quoteBranchId! }
            : { customer: { name: { contains: term, mode: "insensitive" } } },
        ],
      },
      include: { customer: true },
      take: 5,
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const results: SearchResult[] = [
    ...customers.map((c) => ({
      type: "customer" as const,
      id: c.id,
      title: c.name,
      subtitle: c.phone1 ?? "Cliente",
      href: `/clientes/${c.id}`,
    })),
    ...products.map((p) => ({
      type: "product" as const,
      id: p.id,
      title: p.name,
      subtitle: `[${p.internalCode}] Estoque: ${sumStock(p.productStocks).stock}`,
      href: `/produtos/${p.id}`,
    })),
    ...quotes.map((q) => ({
      type: "quote" as const,
      id: q.id,
      title: `Orçamento ${quoteNumber(q)}`,
      subtitle: q.customer.name,
      href: `/orcamentos/${q.id}`,
    })),
  ];

  return results;
}
