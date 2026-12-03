import { Header } from "@/components/layout/header";
import { prisma } from "@/lib/prisma";
import { PendingOrdersTable } from "@/modules/pending-orders/pending-orders-table";
import { serialize } from "@/utils/serialize";
import { branchFilter, getViewScope } from "@/lib/session";

async function getPendingOrders() {
  const scope = await getViewScope();
  const orders = await prisma.pendingOrder.findMany({
    where: { status: { in: ["WAITING", "PARTIAL"] }, ...branchFilter(scope) },
    include: { customer: true, product: { include: { productStocks: true } } },
    orderBy: { createdAt: "asc" },
  });
  // `product.stock` = saldo da filial do pedido.
  return orders.map((o) => ({
    ...o,
    product: {
      ...o.product,
      stock: o.product.productStocks.find((s) => s.branchId === o.branchId)?.stock ?? 0,
    },
  }));
}

export default async function PedidosPendentesPage() {
  const orders = serialize(await getPendingOrders());

  return (
    <div>
      <Header
        title="Pedidos Pendentes"
        description="Produtos aguardando reposição de estoque"
      />
      <div className="p-3 md:p-6">
        <PendingOrdersTable orders={orders} />
      </div>
    </div>
  );
}
