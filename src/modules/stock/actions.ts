"use server";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult, StockMovementType } from "@/types";
import { getViewScope, requireSession } from "@/lib/session";
import {
  BRANCH_ID,
  BRANCH_LABEL,
  allowedBranches,
  otherBranch,
  type BranchCode,
} from "@/lib/branches";
import { decrementStock, incrementStock, withScopedStock } from "@/lib/stock";

const branchEnum = z.enum(["ANGRA", "PARATY"]);

const movementSchema = z.object({
  productId: z.string().min(1),
  // Na visão de uma filial só, a filial vem da visão; na visão "Ambas" é obrigatório informar.
  branchCode: branchEnum.optional(),
  type: z.enum([
    "ENTRY_MANUAL",
    "ENTRY_SUPPLIER",
    "ENTRY_PURCHASE",
    "ENTRY_RESTOCK",
    "EXIT_SALE",
    "EXIT_LOSS",
    "EXIT_DAMAGE",
    "EXIT_BREAK",
    "ADJUSTMENT",
  ]),
  quantity: z.coerce.number().int().min(0, "Quantidade não pode ser negativa"),
  notes: z.string().optional(),
});

function revalidateStock() {
  revalidatePath("/estoque");
  revalidatePath("/produtos");
  revalidatePath("/dashboard");
}

export async function registerStockMovement(
  data: z.infer<typeof movementSchema>
): Promise<ActionResult<void>> {
  const parsed = movementSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const session = await requireSession();
  const scope = await getViewScope();
  const { productId, type, quantity, notes } = parsed.data;

  const code: BranchCode | undefined =
    parsed.data.branchCode ?? (scope.view !== "ALL" ? scope.view : undefined);
  if (!code) return { success: false, error: "Escolha a filial da movimentação" };
  if (!allowedBranches(session).includes(code)) {
    return { success: false, error: "Sem permissão para movimentar o estoque dessa filial" };
  }
  const branchId = BRANCH_ID[code];

  try {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) return { success: false, error: "Produto não encontrado" };

    if (type === "ADJUSTMENT") {
      await prisma.$transaction([
        prisma.stockMovement.create({
          data: { productId, type: "ADJUSTMENT", quantity, notes, branchId },
        }),
        prisma.productStock.upsert({
          where: { productId_branchId: { productId, branchId } },
          update: { stock: quantity },
          create: { productId, branchId, stock: quantity },
        }),
      ]);
      revalidateStock();
      return { success: true, data: undefined };
    }

    if (quantity === 0) {
      return { success: false, error: "Quantidade deve ser maior que 0" };
    }
    const isExit = type.startsWith("EXIT");

    const result = await prisma.$transaction(async (tx) => {
      if (isExit) {
        const ok = await decrementStock(tx, productId, branchId, quantity);
        if (!ok) return "Estoque insuficiente";
      } else {
        await incrementStock(tx, productId, branchId, quantity);
      }
      await tx.stockMovement.create({
        data: { productId, type: type as StockMovementType, quantity, notes, branchId },
      });
      return null;
    });
    if (result) return { success: false, error: result };

    revalidateStock();
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao registrar movimentação" };
  }
}

const transferSchema = z.object({
  productId: z.string().min(1, "Selecione um produto"),
  fromBranch: branchEnum,
  quantity: z.coerce.number().int().min(1, "Quantidade mínima: 1"),
  notes: z.string().optional(),
});

/**
 * Transferência entre filiais: baixa na origem e entrada no destino, na mesma transação,
 * com um `transferId` ligando as duas movimentações. A sessão só pode tirar estoque de
 * filiais que ela enxerga (quem entrou em Paraty só transfere Paraty → Angra).
 */
export async function transferStock(
  data: z.infer<typeof transferSchema>
): Promise<ActionResult<void>> {
  const parsed = transferSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }
  const session = await requireSession();
  const { productId, fromBranch, quantity, notes } = parsed.data;

  if (!allowedBranches(session).includes(fromBranch)) {
    return { success: false, error: "Sem permissão para tirar estoque dessa filial" };
  }
  const toBranch = otherBranch(fromBranch);
  const fromId = BRANCH_ID[fromBranch];
  const toId = BRANCH_ID[toBranch];
  const label = `Transferência ${BRANCH_LABEL[fromBranch]} → ${BRANCH_LABEL[toBranch]}`;
  const note = notes?.trim() ? `${label} — ${notes.trim()}` : label;

  try {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) return { success: false, error: "Produto não encontrado" };

    const transferId = randomUUID();
    const result = await prisma.$transaction(async (tx) => {
      const ok = await decrementStock(tx, productId, fromId, quantity);
      if (!ok) {
        const row = await tx.productStock.findUnique({
          where: { productId_branchId: { productId, branchId: fromId } },
        });
        return `Saldo insuficiente em ${BRANCH_LABEL[fromBranch]} (${row?.stock ?? 0} un)`;
      }
      await incrementStock(tx, productId, toId, quantity);
      await tx.stockMovement.createMany({
        data: [
          { productId, type: "TRANSFER_OUT", quantity, notes: note, branchId: fromId, transferId },
          { productId, type: "TRANSFER_IN", quantity, notes: note, branchId: toId, transferId },
        ],
      });
      return null;
    });
    if (result) return { success: false, error: result };

    revalidateStock();
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao transferir estoque" };
  }
}

export async function getStockOverview() {
  const scope = await getViewScope();

  const [rawProducts, movements] = await Promise.all([
    prisma.product.findMany({
      where: { active: true, deleted: false },
      include: {
        category: true,
        productStocks: { where: { branchId: { in: scope.branchIds }, active: true } },
      },
    }),
    prisma.stockMovement.findMany({
      where: { branchId: { in: scope.branchIds } },
      take: 50,
      orderBy: { createdAt: "desc" },
      include: { product: true, branch: { select: { code: true } } },
    }),
  ]);

  // Produto desativado na filial (ProductStock.active = false) some da lista dela.
  const products = withScopedStock(rawProducts.filter((p) => p.productStocks.length > 0)).sort(
    (a, b) => a.stock - b.stock
  );
  const lowStock = products.filter((p) => p.minimumStock > 0 && p.stock <= p.minimumStock);

  return { products, movements, lowStock };
}
