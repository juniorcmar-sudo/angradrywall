"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addDays } from "date-fns";
import type { Prisma } from "@prisma/client";
import { branchFilter, getViewScope, requireSession } from "@/lib/session";
import { BRANCH_ID, BRANCH_LABEL, allowedBranches, canAccessBranchId, codeFromBranchId, type BranchCode } from "@/lib/branches";
import { InsufficientStockError, decrementStock } from "@/lib/stock";
import { quoteNumber } from "@/utils/quote-number";
import type { ActionResult, QuoteStatus } from "@/types";

const quoteItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1),
  unitPrice: z.coerce.number().min(0),
  finalPrice: z.coerce.number().min(0),
});

const creditInstallmentSchema = z.object({
  installments: z.coerce.number().int().min(1),
  value: z.coerce.number().min(0),
});

const quoteSchema = z.object({
  /** Filial do orçamento (define preços, numeração e estoque da venda). Padrão: filial do login. */
  branchCode: z.enum(["ANGRA", "PARATY"]).optional(),
  customerId: z.string().min(1, "Selecione um cliente"),
  paymentMethod: z.enum(["PIX", "CASH", "DEBIT", "CREDIT", "LINK_3X"]).optional().nullable(),
  installments: z.number().int().min(1).max(24).optional().nullable(),
  installmentValue: z.number().min(0).optional().nullable(),
  freightType: z.string().default("DELIVERY"),
  freightZoneId: z.string().optional(),
  freightValue: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  internalNotes: z.string().optional(),
  customerNotes: z.string().optional(),
  items: z.array(quoteItemSchema).min(1, "Adicione pelo menos um produto"),
  creditInstallments: z.array(creditInstallmentSchema).optional().default([]),
});

export async function createQuote(
  data: z.infer<typeof quoteSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = quoteSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { items, freightZoneId, creditInstallments, branchCode: _bc, ...quoteData } = parsed.data;
  void _bc;
  const quoteDataWithBranch = { ...quoteData, branchCode: parsed.data.branchCode };

  const subtotal = items.reduce(
    (sum, item) => sum + item.finalPrice * item.quantity,
    0
  );

  const finalTotal = subtotal + quoteData.freightValue - quoteData.discount;

  const session = await requireSession();
  const branchCode: BranchCode = quoteDataWithBranch.branchCode ?? session.branchCode;
  if (!allowedBranches(session).includes(branchCode)) {
    return { success: false, error: "Sem permissão para criar orçamento nesta filial" };
  }
  const branchId = BRANCH_ID[branchCode];
  if (freightZoneId) {
    const zone = await prisma.freightZone.findUnique({ where: { id: freightZoneId } });
    if (!zone || zone.branchId !== branchId) {
      return { success: false, error: "Zona de frete não pertence a esta filial" };
    }
  }

  try {
    const settings = await prisma.settings.findFirst();
    const expirationDays = settings?.quoteExpirationDays ?? 3;

    const quote = await prisma.quote.create({
      data: {
        ...quoteData,
        branchId,
        freightZoneId: freightZoneId || null,
        subtotal,
        finalTotal,
        validUntil: addDays(new Date(), expirationDays),
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            finalPrice: item.finalPrice * item.quantity,
          })),
        },
        creditInstallments: creditInstallments && creditInstallments.length > 0
          ? {
              create: creditInstallments.map((ci, i) => ({
                installments: ci.installments,
                value: ci.value,
                sortOrder: i,
              })),
            }
          : undefined,
      },
    });

    await prisma.timelineEvent.create({
      data: {
        entityType: "QUOTE",
        entityId: quote.id,
        action: "CRIADO",
        description: "Orçamento criado",
        branchId,
      },
    });

    revalidatePath("/orcamentos");
    return { success: true, data: { id: quote.id } };
  } catch {
    return { success: false, error: "Erro ao criar orçamento" };
  }
}

const NO_ACCESS = { success: false as const, error: "Orçamento não encontrado" };

/** Carrega o orçamento e confirma que a sessão pode acessar a filial dele. */
async function accessibleQuote<T extends { branchId: string }>(
  quote: T | null
): Promise<T | null> {
  if (!quote) return null;
  const session = await requireSession();
  return canAccessBranchId(session, quote.branchId) ? quote : null;
}

/** Resultado de pagamento: quando só a outra filial cobre, oferece mover a venda (com confirmação). */
export type PaymentResult =
  | ActionResult<void>
  | { success: false; error: string; moveOffer: { branchCode: BranchCode; branchName: string } };

export async function updateQuoteStatus(
  id: string,
  status: QuoteStatus,
  options?: { moveSaleToOtherBranch?: boolean }
): Promise<PaymentResult> {
  try {
    const quote = await accessibleQuote(await prisma.quote.findUnique({ where: { id } }));
    if (!quote) return NO_ACCESS;

    const lockedStatuses: QuoteStatus[] = ["AWAITING_PAYMENT", "PAID", "CANCELLED"];
    if (lockedStatuses.includes(quote.status as QuoteStatus) && quote.status !== "AWAITING_PAYMENT") {
      return { success: false, error: "Orçamento travado. Contate o administrador." };
    }

    if (status === "PAID" && !quote.paymentMethod) {
      return { success: false, error: "Defina a forma de pagamento antes de marcar como pago." };
    }

    let saleBranchId: string | null = null;
    const updates: Record<string, unknown> = { status };
    if (status === "SENT") updates.sentAt = new Date();
    if (status === "PAID") {
      updates.paidAt = new Date();
      saleBranchId = await convertQuoteToSale(id, options?.moveSaleToOtherBranch ?? false);
    }
    if (status === "CANCELLED") updates.cancelledAt = new Date();

    await prisma.quote.update({ where: { id }, data: updates });

    const STATUS_DESCRIPTIONS: Partial<Record<QuoteStatus, string>> = {
      SENT: "Orçamento enviado ao cliente",
      AWAITING_PAYMENT: "Aguardando pagamento",
      PAID: "Pagamento confirmado",
      CANCELLED: "Orçamento cancelado",
      DRAFT: "Orçamento reaberto como rascunho",
    };
    await prisma.timelineEvent.create({
      data: {
        entityType: "QUOTE",
        entityId: id,
        action: status,
        description:
          status === "PAID" && saleBranchId && saleBranchId !== quote.branchId
            ? `Pagamento confirmado — venda registrada em ${BRANCH_LABEL[codeFromBranchId(saleBranchId) ?? "ANGRA"]} (estoque da outra filial)`
            : STATUS_DESCRIPTIONS[status] ?? status,
        branchId: quote.branchId,
      },
    });

    revalidatePath("/orcamentos");
    revalidatePath(`/orcamentos/${id}`);
    revalidatePath("/dashboard");
    return { success: true, data: undefined };
  } catch (e) {
    if (e instanceof InsufficientStockError) {
      if (e.otherBranchCovers && e.otherBranchCode) {
        return {
          success: false,
          error: e.message,
          moveOffer: { branchCode: e.otherBranchCode, branchName: e.otherBranchCovers },
        };
      }
      return { success: false, error: e.message };
    }
    return { success: false, error: "Erro ao atualizar status" };
  }
}

type QuoteStockItem = { productId: string; quantity: number };

/**
 * Baixa o estoque dos itens de um orçamento, na filial informada, dentro de uma transação.
 * A baixa é atômica (nunca deixa o saldo negativo). Se QUALQUER item não tiver saldo,
 * lança InsufficientStockError e a transação inteira é desfeita: a venda não fecha
 * (sem pedido pendente automático e sem venda parcial).
 *
 * Usado por dois fluxos distintos:
 * - conversão em venda (pagamento confirmado) → EXIT_SALE
 * - baixa antecipada, sem pagamento → EXIT_UNPAID
 */
async function deductStockForQuote(
  tx: Prisma.TransactionClient,
  params: {
    items: QuoteStockItem[];
    branchId: string;
    movementType: "EXIT_SALE" | "EXIT_UNPAID";
    referenceId: string;
    notesLabel: string;
  }
) {
  const { items, branchId, movementType, referenceId, notesLabel } = params;
  const shortages: string[] = [];

  for (const item of items) {
    const ok = await decrementStock(tx, item.productId, branchId, item.quantity);
    if (!ok) {
      const p = await tx.product.findUnique({ where: { id: item.productId }, select: { name: true } });
      shortages.push(p?.name ?? item.productId);
      continue;
    }
    await tx.stockMovement.create({
      data: {
        productId: item.productId,
        type: movementType,
        quantity: item.quantity,
        notes: notesLabel,
        referenceId,
        branchId,
      },
    });
  }

  if (shortages.length) {
    const branch = await tx.branch.findUnique({ where: { id: branchId } });
    // A outra filial cobre tudo? Então a venda pode ser registrada lá (com confirmação do usuário).
    const other = await tx.branch.findFirst({ where: { id: { not: branchId }, active: true } });
    let otherCovers: string | undefined;
    let otherCode: BranchCode | undefined;
    if (other) {
      const rows = await tx.productStock.findMany({
        where: { branchId: other.id, productId: { in: items.map((i) => i.productId) } },
      });
      const covers = items.every(
        (i) => (rows.find((r) => r.productId === i.productId)?.stock ?? 0) >= i.quantity
      );
      if (covers) {
        otherCovers = other.name;
        otherCode = codeFromBranchId(other.id) ?? undefined;
      }
    }
    throw new InsufficientStockError(branch?.name ?? "a filial", shortages, otherCovers, otherCode);
  }
}

/**
 * Dá baixa no estoque de um orçamento antes do pagamento (mercadoria entregue,
 * cobrança pendente). Marca o orçamento com `stockReleasedAt` para que a
 * confirmação de pagamento não movimente o estoque de novo.
 */
export async function releaseQuoteStock(
  id: string,
  notes?: string
): Promise<ActionResult<void>> {
  try {
    const quote = await accessibleQuote(
      await prisma.quote.findUnique({
        where: { id },
        include: { items: true, branch: true },
      })
    );
    if (!quote) return NO_ACCESS;

    if (quote.stockReleasedAt) {
      return { success: false, error: "O estoque deste orçamento já foi baixado" };
    }
    if (!["SENT", "AWAITING_PAYMENT"].includes(quote.status)) {
      return {
        success: false,
        error: "Só é possível dar baixa em orçamentos enviados ou aguardando pagamento",
      };
    }

    const label = `Baixa sem pagamento — Orçamento ${quoteNumber(quote)}`;

    const claimed = await prisma.$transaction(async (tx) => {
      // Trava atômica: só o primeiro clique consegue marcar o orçamento.
      const claim = await tx.quote.updateMany({
        where: { id, stockReleasedAt: null },
        data: { stockReleasedAt: new Date(), stockReleaseNotes: notes?.trim() || null },
      });
      if (claim.count === 0) return false;

      await deductStockForQuote(tx, {
        items: quote.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        branchId: quote.branchId,
        movementType: "EXIT_UNPAID",
        referenceId: quote.id,
        notesLabel: label,
      });

      await tx.timelineEvent.create({
        data: {
          entityType: "QUOTE",
          entityId: quote.id,
          action: "STOCK_RELEASED",
          description: notes?.trim()
            ? `Estoque baixado sem pagamento — ${notes.trim()}`
            : "Estoque baixado sem pagamento",
          branchId: quote.branchId,
        },
      });

      return true;
    });

    if (!claimed) {
      return { success: false, error: "O estoque deste orçamento já foi baixado" };
    }

    revalidatePath("/orcamentos");
    revalidatePath(`/orcamentos/${id}`);
    revalidatePath("/contas-a-receber");
    revalidatePath("/estoque");
    revalidatePath("/produtos");
    revalidatePath("/dashboard");
    return { success: true, data: undefined };
  } catch (e) {
    if (e instanceof InsufficientStockError) return { success: false, error: e.message };
    return { success: false, error: "Erro ao dar baixa no estoque" };
  }
}

/**
 * Registra a venda do orçamento e baixa o estoque. Devolve a filial em que a venda ficou.
 * `moveToOtherBranch`: o usuário confirmou vender pelo estoque da OUTRA filial (a venda e a
 * baixa ficam lá; o orçamento mantém número, preços e filial). Se o estoque já foi baixado
 * antecipadamente, a venda fica sempre na filial do orçamento.
 */
async function convertQuoteToSale(quoteId: string, moveToOtherBranch = false): Promise<string | null> {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: { items: true },
  });
  if (!quote) return null;

  const existingSale = await prisma.sale.findUnique({ where: { quoteId } });
  if (existingSale) return existingSale.branchId;

  // Estoque já baixado antecipadamente → registra a venda sem tocar no estoque
  const stockAlreadyReleased = Boolean(quote.stockReleasedAt);

  let saleBranchId = quote.branchId;
  if (moveToOtherBranch && !stockAlreadyReleased) {
    const code = codeFromBranchId(quote.branchId);
    if (!code) throw new Error("Filial inválida");
    saleBranchId = BRANCH_ID[code === "ANGRA" ? "PARATY" : "ANGRA"];
  }

  await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.create({
      data: {
        quoteId,
        customerId: quote.customerId,
        branchId: saleBranchId,
        paymentMethod: quote.paymentMethod ?? "PIX",
        subtotal: quote.subtotal,
        freight: quote.freightValue,
        total: quote.finalTotal,
        paidAt: new Date(),
        items: {
          create: quote.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.finalPrice,
          })),
        },
      },
    });

    if (stockAlreadyReleased) return;

    await deductStockForQuote(tx, {
      items: quote.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      branchId: saleBranchId,
      movementType: "EXIT_SALE",
      referenceId: sale.id,
      notesLabel:
        saleBranchId === quote.branchId
          ? `Venda — Orçamento ${quoteNumber(quote)}`
          : `Venda — Orçamento ${quoteNumber(quote)} (feito em ${BRANCH_LABEL[codeFromBranchId(quote.branchId) ?? "ANGRA"]})`,
    });
  });
  return saleBranchId;
}

export async function deleteQuote(id: string): Promise<ActionResult<void>> {
  try {
    const quote = await accessibleQuote(await prisma.quote.findUnique({ where: { id } }));
    if (!quote) return NO_ACCESS;
    if (!["DRAFT", "CANCELLED"].includes(quote.status)) {
      return { success: false, error: "Apenas rascunhos ou cancelados podem ser excluídos" };
    }
    await prisma.pendingOrder.updateMany({ where: { quoteId: id }, data: { quoteId: null } });
    await prisma.quote.delete({ where: { id } });
    revalidatePath("/orcamentos");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao excluir orçamento" };
  }
}

export async function updateQuote(
  id: string,
  data: z.infer<typeof quoteSchema>
): Promise<ActionResult<void>> {
  const parsed = quoteSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const existing = await accessibleQuote(await prisma.quote.findUnique({ where: { id } }));
  if (!existing) return NO_ACCESS;
  if (!["DRAFT", "SENT"].includes(existing.status)) {
    return { success: false, error: "Apenas rascunhos ou enviados podem ser editados" };
  }

  // A filial do orçamento não muda na edição (número e preços ficam como estão).
  const { items, freightZoneId, creditInstallments, branchCode: _bc, ...quoteData } = parsed.data;
  void _bc;
  if (freightZoneId) {
    const zone = await prisma.freightZone.findUnique({ where: { id: freightZoneId } });
    if (!zone || zone.branchId !== existing.branchId) {
      return { success: false, error: "Zona de frete não pertence à filial do orçamento" };
    }
  }
  const subtotal = items.reduce((sum, item) => sum + item.finalPrice * item.quantity, 0);
  const finalTotal = subtotal + quoteData.freightValue - quoteData.discount;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.quoteItem.deleteMany({ where: { quoteId: id } });
      await tx.quoteCreditInstallment.deleteMany({ where: { quoteId: id } });
      await tx.quote.update({
        where: { id },
        data: {
          ...quoteData,
          freightZoneId: freightZoneId || null,
          subtotal,
          finalTotal,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              finalPrice: item.finalPrice * item.quantity,
            })),
          },
          creditInstallments: creditInstallments && creditInstallments.length > 0
            ? {
                create: creditInstallments.map((ci, i) => ({
                  installments: ci.installments,
                  value: ci.value,
                  sortOrder: i,
                })),
              }
            : undefined,
        },
      });
    });
    revalidatePath("/orcamentos");
    revalidatePath(`/orcamentos/${id}`);
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao atualizar orçamento" };
  }
}

export async function updateQuotePaymentMethod(
  id: string,
  paymentMethod: "PIX" | "CASH" | "DEBIT" | "CREDIT" | "LINK_3X",
  installments?: number | null,
  installmentValue?: number | null
): Promise<ActionResult<void>> {
  try {
    const quote = await accessibleQuote(
      await prisma.quote.findUnique({
        where: { id },
        include: { items: true },
      })
    );
    if (!quote) return NO_ACCESS;

    const settings = await prisma.settings.findFirst();
    const debitFeePercent = Number(settings?.debitFeePercent?.toString() ?? "1.99");
    const linkFeePercent = Number(settings?.installmentFeePercent?.toString() ?? "12.71");
    const freightValue = Number(quote.freightValue.toString());
    const discount = Number(quote.discount.toString());

    // Recalculate subtotal from base item prices (unitPrice)
    const baseSubtotal = quote.items.reduce(
      (sum, item) => sum + Number(item.unitPrice.toString()) * item.quantity,
      0
    );

    let newSubtotal: number;
    let newFinalTotal: number;

    if (paymentMethod === "DEBIT") {
      newSubtotal = baseSubtotal * (1 + debitFeePercent / 100);
      newFinalTotal = newSubtotal + freightValue - discount;
    } else if (paymentMethod === "LINK_3X") {
      newSubtotal = baseSubtotal * (1 + linkFeePercent / 100);
      newFinalTotal = newSubtotal + freightValue - discount;
    } else if (paymentMethod === "CREDIT" && installments && installments > 0 && installmentValue && installmentValue > 0) {
      // Credit with chosen installment plan: total = installmentValue * installments
      newSubtotal = installmentValue * installments;
      newFinalTotal = newSubtotal + freightValue - discount;
    } else {
      // PIX, CASH, CREDIT (no plan chosen yet) → base price
      newSubtotal = baseSubtotal;
      newFinalTotal = baseSubtotal + freightValue - discount;
    }

    // Compute installmentValue to store
    let computedInstallmentValue: number | null = null;
    if (paymentMethod === "LINK_3X" && installments && installments > 0) {
      computedInstallmentValue = newFinalTotal / installments;
    } else if (paymentMethod === "CREDIT" && installmentValue && installmentValue > 0) {
      computedInstallmentValue = installmentValue;
    }

    await prisma.quote.update({
      where: { id },
      data: {
        paymentMethod,
        installments: installments ?? null,
        installmentValue: computedInstallmentValue,
        subtotal: newSubtotal,
        finalTotal: newFinalTotal,
      },
    });
    revalidatePath(`/orcamentos/${id}`);
    revalidatePath("/orcamentos");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao atualizar forma de pagamento" };
  }
}

export async function duplicateQuote(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const original = await accessibleQuote(
      await prisma.quote.findUnique({
        where: { id },
        include: { items: true, creditInstallments: true },
      })
    );
    if (!original) return NO_ACCESS;

    const settings = await prisma.settings.findFirst();
    const expirationDays = settings?.quoteExpirationDays ?? 3;

    const copy = await prisma.quote.create({
      data: {
        customerId: original.customerId,
        branchId: original.branchId,
        status: "DRAFT",
        paymentMethod: original.paymentMethod,
        installments: original.installments,
        installmentValue: original.installmentValue,
        freightZoneId: original.freightZoneId,
        freightValue: original.freightValue,
        subtotal: original.subtotal,
        discount: original.discount,
        finalTotal: original.finalTotal,
        internalNotes: original.internalNotes,
        customerNotes: original.customerNotes,
        validUntil: addDays(new Date(), expirationDays),
        items: {
          create: original.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            finalPrice: item.finalPrice,
          })),
        },
        creditInstallments: original.creditInstallments.length > 0
          ? {
              create: original.creditInstallments.map((ci) => ({
                installments: ci.installments,
                value: ci.value,
                sortOrder: ci.sortOrder,
              })),
            }
          : undefined,
      },
    });

    await prisma.timelineEvent.create({
      data: {
        entityType: "QUOTE",
        entityId: copy.id,
        action: "CRIADO",
        description: `Duplicado do orçamento ${quoteNumber(original)}`,
        branchId: original.branchId,
      },
    });

    revalidatePath("/orcamentos");
    return { success: true, data: { id: copy.id } };
  } catch {
    return { success: false, error: "Erro ao duplicar orçamento" };
  }
}

export async function getQuotes(status?: string) {
  const scope = await getViewScope();
  return prisma.quote.findMany({
    where: { ...branchFilter(scope), ...(status ? { status: status as QuoteStatus } : {}) },
    include: {
      customer: true,
      freightZone: true,
      items: { include: { product: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Contas a receber: orçamentos cuja mercadoria já saiu do estoque
 * mas que ainda não foram pagos.
 */
export async function getReceivableQuotes() {
  const scope = await getViewScope();
  return prisma.quote.findMany({
    where: {
      ...branchFilter(scope),
      stockReleasedAt: { not: null },
      status: { notIn: ["PAID", "CANCELLED"] },
    },
    include: {
      customer: true,
      items: { include: { product: true } },
    },
    orderBy: { stockReleasedAt: "asc" },
  });
}

export async function getQuoteById(id: string) {
  const quote = await accessibleQuote(await prisma.quote.findUnique({
    where: { id },
    include: {
      customer: true,
      freightZone: true,
      branch: true,
      items: { include: { product: { include: { category: true, productStocks: true } } } },
      creditInstallments: { orderBy: { sortOrder: "asc" } },
    },
  }));
  if (!quote) return null;
  // `product.stock` passa a ser o saldo da filial do orçamento.
  return {
    ...quote,
    items: quote.items.map((item) => ({
      ...item,
      product: {
        ...item.product,
        stock: item.product.productStocks.find((s) => s.branchId === quote.branchId)?.stock ?? 0,
      },
    })),
  };
}

export async function getQuoteTimeline(quoteId: string) {
  const q = await accessibleQuote(await prisma.quote.findUnique({ where: { id: quoteId }, select: { branchId: true } }));
  if (!q) return [];
  return prisma.timelineEvent.findMany({
    where: { entityType: "QUOTE", entityId: quoteId },
    orderBy: { createdAt: "asc" },
  });
}
