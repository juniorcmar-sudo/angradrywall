"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/types";
import { getViewScope, requireSession } from "@/lib/session";
import { BRANCH_ID, BRANCH_CODES, allowedBranches, type BranchCode } from "@/lib/branches";
import { withScopedStock } from "@/lib/stock";

const productSchema = z.object({
  internalCode: z.string().optional(),
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  brand: z.string().optional(),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  minimumStock: z.coerce.number().min(0).default(0),
  /** Preços por filial. Cada filial tem preço comum e gesseiro próprios. */
  prices: z
    .object({
      ANGRA: z.object({ common: z.number().min(0, "Preço deve ser positivo"), drywall: z.number().min(0, "Preço deve ser positivo") }).optional(),
      PARATY: z.object({ common: z.number().min(0, "Preço deve ser positivo"), drywall: z.number().min(0, "Preço deve ser positivo") }).optional(),
    })
    .refine((p) => p.ANGRA || p.PARATY, "Informe os preços"),
  tagIds: z.array(z.string()).optional(),
});

async function generateInternalCode(categoryId?: string | null): Promise<string> {
  let prefix = "PRD";
  if (categoryId) {
    const cat = await prisma.category.findUnique({ where: { id: categoryId } });
    if (cat) {
      const letters = cat.name.toUpperCase().replace(/[^A-Z]/g, "");
      prefix = letters.slice(0, 3).padEnd(3, "X");
    }
  }
  const existing = await prisma.product.findMany({
    where: { internalCode: { startsWith: `${prefix}-` } },
    select: { internalCode: true },
  });
  const nums = existing
    .map((p) => parseInt(p.internalCode.split("-")[1] ?? "0", 10))
    .filter((n) => !isNaN(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return `${prefix}-${String(next).padStart(3, "0")}`;
}

type PriceMap = z.infer<typeof productSchema>["prices"];

/** Preço de uma filial; sem preço informado, usa o da outra (produto novo criado por uma filial só). */
function priceFor(prices: PriceMap, code: BranchCode) {
  return prices[code] ?? prices[code === "ANGRA" ? "PARATY" : "ANGRA"]!;
}

/** Linhas por filial de um produto novo: estoque zerado e preços de cada filial. */
function branchRowsFor(p: { minimumStock: number; prices: PriceMap }) {
  return {
    productStocks: {
      create: BRANCH_CODES.map((c) => ({ branchId: BRANCH_ID[c], stock: 0, minimumStock: p.minimumStock })),
    },
    productPrices: {
      create: BRANCH_CODES.map((c) => ({
        branchId: BRANCH_ID[c],
        priceCommon: priceFor(p.prices, c).common,
        priceDrywall: priceFor(p.prices, c).drywall,
      })),
    },
  };
}

/** Colunas legadas de preço do produto (congeladas): espelham o preço de Angra. */
function legacyPrices(prices: PriceMap) {
  const a = priceFor(prices, "ANGRA");
  return { basePriceCommon: a.common, basePriceDrywall: a.drywall };
}

export async function createProduct(
  data: z.infer<typeof productSchema>
): Promise<ActionResult<{ id: string }>> {
  const parsed = productSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { tagIds, internalCode: rawCode, prices, ...rest } = parsed.data;
  const productData = { ...rest, prices };
  const session = await requireSession();
  // Só aceita preços de filiais que a sessão pode editar.
  for (const c of BRANCH_CODES) {
    if (prices[c] && !allowedBranches(session).includes(c)) {
      return { success: false, error: "Sem permissão para definir preços desta filial" };
    }
  }
  const internalCode = rawCode?.trim() || await generateInternalCode(productData.categoryId);

  try {
    const product = await prisma.product.create({
      data: {
        ...rest,
        ...legacyPrices(prices),
        ...branchRowsFor(productData),
        internalCode,
        categoryId: productData.categoryId || null,
        productTags: tagIds?.length
          ? { create: tagIds.map((tagId) => ({ tagId })) }
          : undefined,
      },
    });
    revalidatePath("/produtos");
    return { success: true, data: { id: product.id } };
  } catch (e: unknown) {
    if ((e as { code?: string }).code === "P2002") {
      // Race condition: regenerate and retry once
      try {
        const retryCode = await generateInternalCode(productData.categoryId);
        const product = await prisma.product.create({
          data: {
            ...rest,
            ...legacyPrices(prices),
            ...branchRowsFor(productData),
            internalCode: retryCode,
            categoryId: productData.categoryId || null,
            productTags: tagIds?.length
              ? { create: tagIds.map((tagId) => ({ tagId })) }
              : undefined,
          },
        });
        revalidatePath("/produtos");
        return { success: true, data: { id: product.id } };
      } catch {
        return { success: false, error: "Código interno já existe" };
      }
    }
    return { success: false, error: "Erro ao criar produto" };
  }
}

export async function updateProduct(
  id: string,
  data: z.infer<typeof productSchema>
): Promise<ActionResult<void>> {
  const parsed = productSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { tagIds, prices, ...productData } = parsed.data;
  const scope = await getViewScope();
  const session = await requireSession();
  const editable = BRANCH_CODES.filter((c) => prices[c] && allowedBranches(session).includes(c));
  if (BRANCH_CODES.some((c) => prices[c] && !allowedBranches(session).includes(c))) {
    return { success: false, error: "Sem permissão para definir preços desta filial" };
  }

  try {
    await prisma.$transaction([
      // Estoque mínimo vale para as filiais da visão atual.
      prisma.productStock.updateMany({
        where: { productId: id, branchId: { in: scope.branchIds } },
        data: { minimumStock: productData.minimumStock },
      }),
      // Preços por filial (só as filiais que a sessão pode editar).
      ...editable.map((c) =>
        prisma.productPrice.upsert({
          where: { productId_branchId: { productId: id, branchId: BRANCH_ID[c] } },
          update: { priceCommon: prices[c]!.common, priceDrywall: prices[c]!.drywall },
          create: {
            productId: id,
            branchId: BRANCH_ID[c],
            priceCommon: prices[c]!.common,
            priceDrywall: prices[c]!.drywall,
          },
        })
      ),
      prisma.productTag.deleteMany({ where: { productId: id } }),
      prisma.product.update({
        where: { id },
        data: {
          ...productData,
          // Colunas legadas só acompanham o preço de Angra quando ele foi editado.
          ...(prices.ANGRA && editable.includes("ANGRA") ? legacyPrices(prices) : {}),
          categoryId: productData.categoryId || null,
          productTags: tagIds?.length
            ? { create: tagIds.map((tagId) => ({ tagId })) }
            : undefined,
        },
      }),
    ]);
    revalidatePath("/produtos");
    return { success: true, data: undefined };
  } catch (e: unknown) {
    if ((e as { code?: string }).code === "P2002") {
      return { success: false, error: "Código interno já existe" };
    }
    return { success: false, error: "Erro ao atualizar produto" };
  }
}

export async function deleteProduct(id: string): Promise<ActionResult<void>> {
  try {
    await prisma.product.delete({ where: { id } });
    revalidatePath("/produtos");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao excluir produto" };
  }
}

export async function toggleProductActive(id: string, active: boolean): Promise<ActionResult<void>> {
  try {
    await prisma.product.update({ where: { id }, data: { active } });
    revalidatePath("/produtos");
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: "Erro ao atualizar produto" };
  }
}

export async function getProducts(
  search?: string,
  categoryId?: string,
  showInactive = false,
  /** Orçamento: traz estoque/preço de todas as filiais permitidas (a filial é escolhida na tela). */
  allAllowedBranches = false
) {
  const viewScope = await getViewScope();
  const allowedIds = allowedBranches(await requireSession()).map((c) => BRANCH_ID[c]);
  const scope = allAllowedBranches ? { ...viewScope, branchIds: allowedIds } : viewScope;
  const products = await prisma.product.findMany({
    where: {
      deleted: false,
      ...(showInactive ? {} : { active: true }),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { internalCode: { contains: search, mode: "insensitive" } },
              { brand: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(categoryId ? { categoryId } : {}),
    },
    include: {
      category: true,
      productTags: { include: { tag: true } },
      productStocks: { where: { branchId: { in: scope.branchIds } } },
      productPrices: { where: { branchId: { in: allowedIds } } },
    },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
  // `stock` / `minimumStock` passam a refletir a visão atual (uma filial ou a soma das duas).
  // `basePriceCommon/Drywall` = preço da filial da visão (em "Ambas": Angra); `branchPrices` traz todos.
  const primaryId = scope.branchIds[0];
  return withScopedStock(products).map((p) => {
    const pr = p.productPrices.find((x) => x.branchId === primaryId);
    return {
      ...p,
      basePriceCommon: pr?.priceCommon ?? p.basePriceCommon,
      basePriceDrywall: pr?.priceDrywall ?? p.basePriceDrywall,
      branchPrices: p.productPrices,
    };
  });
}

export async function getCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" } });
}

export async function getTags() {
  return prisma.tag.findMany({ orderBy: { name: "asc" } });
}
