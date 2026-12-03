import type { Prisma } from "@prisma/client";

/** Falta de estoque ao fechar uma venda / dar baixa: nada é gravado quando isso é lançado. */
export class InsufficientStockError extends Error {
  constructor(
    public branchName: string,
    public items: string[],
    /** Nome da outra filial, quando ela tem todos os itens. */
    public otherBranchCovers?: string,
    /** Código da outra filial, quando ela tem todos os itens. */
    public otherBranchCode?: "ANGRA" | "PARATY"
  ) {
    super(
      `A venda não fecha: sem estoque suficiente em ${branchName} (${items.join(", ")}).` +
        (otherBranchCovers
          ? ` ${otherBranchCovers} tem todos os itens: cancele o orçamento e refaça nessa filial.`
          : " Cancele o orçamento e refaça.")
    );
  }
}

type StockRow = { stock: number; minimumStock: number };

/** Soma saldo e mínimo de várias filiais (visão "Ambas") ou devolve a linha da filial única. */
export function sumStock(rows: StockRow[] | undefined): StockRow {
  return (rows ?? []).reduce(
    (acc, r) => ({ stock: acc.stock + r.stock, minimumStock: acc.minimumStock + r.minimumStock }),
    { stock: 0, minimumStock: 0 }
  );
}

/**
 * Faz `product.stock` / `product.minimumStock` refletirem a visão atual (a partir de
 * `productStocks` já filtrado por filial), para os componentes existentes continuarem
 * funcionando sem mudança. Mantém `branchStocks` com o detalhe por filial.
 */
export function withScopedStock<
  T extends { productStocks: { branchId: string; stock: number; minimumStock: number }[] },
>(products: T[]) {
  return products.map((p) => {
    const { stock, minimumStock } = sumStock(p.productStocks);
    return { ...p, stock, minimumStock, branchStocks: p.productStocks };
  });
}

/**
 * Baixa atômica: só decrementa se houver saldo (`stock >= qty`), então nunca fica negativo,
 * mesmo com duas vendas simultâneas. Retorna false quando não havia saldo.
 */
export async function decrementStock(
  tx: Prisma.TransactionClient,
  productId: string,
  branchId: string,
  qty: number
): Promise<boolean> {
  const r = await tx.productStock.updateMany({
    where: { productId, branchId, stock: { gte: qty } },
    data: { stock: { decrement: qty } },
  });
  return r.count > 0;
}

/** Entrada: cria a linha da filial se ainda não existir. */
export async function incrementStock(
  tx: Prisma.TransactionClient,
  productId: string,
  branchId: string,
  qty: number
) {
  await tx.productStock.upsert({
    where: { productId_branchId: { productId, branchId } },
    update: { stock: { increment: qty } },
    create: { productId, branchId, stock: qty },
  });
}
