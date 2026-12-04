import { Header } from "@/components/layout/header";
import { prisma } from "@/lib/prisma";
import { DashboardCards } from "@/modules/dashboard/dashboard-cards";
import { DashboardCharts } from "@/modules/dashboard/dashboard-charts";
import { DashboardAlerts } from "@/modules/dashboard/dashboard-alerts";
import { serialize } from "@/utils/serialize";
import { branchFilter, getViewScope } from "@/lib/session";
import { BRANCH_CODES, BRANCH_ID } from "@/lib/branches";
import { getBranchSettings } from "@/lib/branch-data";
import { BranchComparison } from "@/modules/dashboard/branch-comparison";
import { startOfDay, startOfWeek, startOfMonth, subMonths, endOfMonth } from "date-fns";

async function getDashboardData() {
  const scope = await getViewScope();
  const now = new Date();
  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const monthStart = startOfMonth(now);
  const prevMonthStart = startOfMonth(subMonths(now, 1));
  const prevMonthEnd = endOfMonth(subMonths(now, 1));
  const bf = branchFilter(scope);

  const [
    dailySales,
    weeklySales,
    monthlySales,
    prevMonthSales,
    pendingQuotes,
    completedSales,
    pendingOrders,
    recentQuotes,
    topProducts,
    monthlySalesChart,
    receivableAgg,
    expiredQuotes,
    settings,
  ] = await Promise.all([
    prisma.sale.aggregate({
      where: { ...bf, createdAt: { gte: todayStart } },
      _sum: { total: true },
    }),
    prisma.sale.aggregate({
      where: { ...bf, createdAt: { gte: weekStart } },
      _sum: { total: true },
    }),
    prisma.sale.aggregate({
      where: { ...bf, createdAt: { gte: monthStart } },
      _sum: { total: true },
    }),
    prisma.sale.aggregate({
      where: { ...bf, createdAt: { gte: prevMonthStart, lte: prevMonthEnd } },
      _sum: { total: true },
    }),
    prisma.quote.count({
      where: { ...bf, status: { in: ["DRAFT", "SENT", "AWAITING_PAYMENT"] } },
    }),
    prisma.sale.count({
      where: { ...bf, createdAt: { gte: monthStart } },
    }),
    prisma.pendingOrder.count({ where: { ...bf, status: { in: ["WAITING", "PARTIAL"] } } }),
    prisma.quote.findMany({
      where: bf,
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { customer: true },
    }),
    prisma.saleItem.groupBy({
      by: ["productId"],
      where: { sale: bf },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.sale.findMany({
      where: { ...bf, createdAt: { gte: new Date(now.getFullYear(), now.getMonth() - 5, 1) } },
      select: { total: true, createdAt: true, paymentMethod: true },
    }),
    prisma.quote.aggregate({
      where: { ...bf, stockReleasedAt: { not: null }, status: { notIn: ["PAID", "CANCELLED"] } },
      _sum: { finalTotal: true },
      _count: true,
    }),
    prisma.quote.findMany({
      where: { ...bf, status: "SENT", validUntil: { lt: now } },
      orderBy: { validUntil: "asc" },
      take: 10,
      select: { id: true, number: true, branchId: true, branchSeq: true, validUntil: true, customer: { select: { name: true } } },
    }) as Promise<
      { id: string; number: number; branchId: string; branchSeq: number; validUntil: Date; customer: { name: string } }[]
    >,
    Promise.all(scope.branchIds.map((id) => getBranchSettings(id))),
  ]);

  // Fetch low stock with raw query for comparison
  const lowStockRaw = await prisma.$queryRaw<
    { id: string; name: string; stock: number; minimum_stock: number }[]
  >`SELECT p.id, p.name, SUM(ps.stock)::int AS stock, SUM(ps.minimum_stock)::int AS minimum_stock
    FROM products p
    JOIN product_stocks ps ON ps.product_id = p.id
    WHERE p.active = true AND ps.active = true AND ps.branch_id = ANY(${scope.branchIds})
    GROUP BY p.id, p.name
    HAVING SUM(ps.minimum_stock) > 0 AND SUM(ps.stock) <= SUM(ps.minimum_stock)
    ORDER BY SUM(ps.stock) ASC LIMIT 10`;

  const monthlyTotal = Number(monthlySales._sum.total ?? 0);
  const prevMonthTotal = Number(prevMonthSales._sum.total ?? 0);
  const monthlyGrowthPercent =
    prevMonthTotal > 0
      ? Math.round(((monthlyTotal - prevMonthTotal) / prevMonthTotal) * 100)
      : null;
  const averageTicket = completedSales > 0 ? monthlyTotal / completedSales : 0;
  // Meta: da filial da visão; em "Ambas", a soma das metas definidas.
  const goals = settings.map((s) => (s.monthlyGoal ? Number(s.monthlyGoal.toString()) : null));
  const monthlyGoal = goals.some((g) => g !== null) ? goals.reduce<number>((a, g) => a + (g ?? 0), 0) : null;

  // Comparativo Angra x Paraty (só aparece na visão "Ambas").
  let comparison: {
    code: string;
    monthly: number;
    salesCount: number;
    pendingQuotes: number;
    receivable: number;
    lowStock: number;
    goal: number | null;
  }[] | null = null;
  if (scope.view === "ALL") {
    const [salesBy, pendingBy, recvBy, lowBy, branchSettings] = await Promise.all([
      prisma.sale.groupBy({ by: ["branchId"], where: { createdAt: { gte: monthStart } }, _sum: { total: true }, _count: true }),
      prisma.quote.groupBy({ by: ["branchId"], where: { status: { in: ["DRAFT", "SENT", "AWAITING_PAYMENT"] } }, _count: true }),
      prisma.quote.groupBy({
        by: ["branchId"],
        where: { stockReleasedAt: { not: null }, status: { notIn: ["PAID", "CANCELLED"] } },
        _sum: { finalTotal: true },
      }),
      prisma.$queryRaw<{ branch_id: string; n: number }[]>`SELECT ps.branch_id, COUNT(*)::int AS n
        FROM product_stocks ps JOIN products p ON p.id = ps.product_id
        WHERE p.active = true AND ps.active = true AND ps.minimum_stock > 0 AND ps.stock <= ps.minimum_stock
        GROUP BY ps.branch_id`,
      Promise.all(BRANCH_CODES.map((c) => getBranchSettings(BRANCH_ID[c]))),
    ]);
    comparison = BRANCH_CODES.map((c, i) => {
      const id = BRANCH_ID[c];
      const goal = branchSettings[i].monthlyGoal;
      return {
        code: c,
        monthly: Number(salesBy.find((x) => x.branchId === id)?._sum.total ?? 0),
        salesCount: salesBy.find((x) => x.branchId === id)?._count ?? 0,
        pendingQuotes: pendingBy.find((x) => x.branchId === id)?._count ?? 0,
        receivable: Number(recvBy.find((x) => x.branchId === id)?._sum.finalTotal ?? 0),
        lowStock: lowBy.find((x) => x.branch_id === id)?.n ?? 0,
        goal: goal ? Number(goal.toString()) : null,
      };
    });
  }

  return {
    daily: Number(dailySales._sum.total ?? 0),
    weekly: Number(weeklySales._sum.total ?? 0),
    monthly: monthlyTotal,
    monthlyGrowthPercent,
    averageTicket,
    monthlyGoal,
    pendingQuotes,
    completedSales,
    lowStockCount: lowStockRaw.length,
    lowStockProducts: lowStockRaw,
    pendingOrders,
    recentQuotes,
    topProducts,
    monthlySalesChart,
    receivableTotal: Number(receivableAgg._sum.finalTotal ?? 0),
    receivableCount: receivableAgg._count,
    expiredQuotes,
    comparison,
  };
}

export default async function DashboardPage() {
  const data = serialize(await getDashboardData());

  return (
    <div>
      <Header
        title="Dashboard"
        description="Visão geral da operação comercial"
      />
      <div className="p-3 md:p-6 space-y-6">
        {data.comparison && <BranchComparison rows={data.comparison} />}
        <DashboardCards data={data} />
        <DashboardCharts monthlySalesData={data.monthlySalesChart} />
        <DashboardAlerts
          lowStockProducts={data.lowStockProducts}
          recentQuotes={data.recentQuotes}
          expiredQuotes={data.expiredQuotes}
        />
      </div>
    </div>
  );
}
