import { Header } from "@/components/layout/header";
import { QuoteBuilder } from "@/modules/quotes/quote-builder";
import { getCustomers } from "@/modules/customers/actions";
import { getProducts } from "@/modules/products/actions";
import { getAllowedFreightZones } from "@/modules/freight/actions";
import { getSettings } from "@/modules/settings/actions";
import { getBranchAddresses } from "@/lib/branch-data";
import { getViewScope, requireSession } from "@/lib/session";
import { allowedBranches } from "@/lib/branches";
import { serialize } from "@/utils/serialize";

export default async function NovoOrcamentoPage() {
  const session = await requireSession();
  const scope = await getViewScope();
  // Visão de uma filial: cria nela. Visão "Ambas": a pessoa escolhe (começa na do login).
  const branches = scope.view === "ALL" ? allowedBranches(session) : [scope.view];
  const defaultBranch = scope.view === "ALL" ? session.branchCode : scope.view;

  const [customers, products, freightZones, settings, branchAddresses] = serialize(
    await Promise.all([
      getCustomers(),
      getProducts(undefined, undefined, false, true),
      getAllowedFreightZones(),
      getSettings(),
      getBranchAddresses(branches),
    ])
  );

  return (
    <div>
      <Header title="Novo Orçamento" description="Crie um orçamento rapidamente" />
      <div className="p-3 md:p-6">
        <QuoteBuilder
          customers={customers}
          products={products}
          freightZones={freightZones}
          branches={branches}
          defaultBranch={defaultBranch}
          branchAddresses={branchAddresses}
          debitFeePercent={settings?.debitFeePercent ? Number(settings.debitFeePercent) : 1.99}
          linkFeePercent={settings?.installmentFeePercent ? Number(settings.installmentFeePercent) : 12.71}
        />
      </div>
    </div>
  );
}
