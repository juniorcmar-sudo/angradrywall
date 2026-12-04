import { notFound } from "next/navigation";
import { Header } from "@/components/layout/header";
import { prisma } from "@/lib/prisma";
import { serialize } from "@/utils/serialize";
import { SaleDetail } from "@/modules/sales/sale-detail";
import { requireSession } from "@/lib/session";
import { canAccessBranchId } from "@/lib/branches";
import { quoteNumber } from "@/utils/quote-number";

interface Props {
  params: Promise<{ id: string }>;
}

async function getSaleById(id: string) {
  return prisma.sale.findUnique({
    where: { id },
    include: {
      customer: true,
      quote: true,
      items: {
        include: {
          product: { include: { category: true } },
        },
      },
    },
  });
}

export default async function SalePage({ params }: Props) {
  const { id } = await params;
  const session = await requireSession();
  const sale = serialize(await getSaleById(id));

  // Paraty não abre vendas de Angra pelo endereço.
  if (!sale || !canAccessBranchId(session, sale.branchId)) notFound();

  return (
    <div>
      <Header
        title={`Venda — Orçamento ${quoteNumber(sale.quote)}`}
        description={sale.customer.name}
      />
      <div className="p-3 md:p-6">
        <SaleDetail sale={sale} />
      </div>
    </div>
  );
}
