import { redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { QuoteBuilder } from "@/modules/quotes/quote-builder";
import { getCustomers } from "@/modules/customers/actions";
import { getProducts } from "@/modules/products/actions";
import { getAllowedFreightZones } from "@/modules/freight/actions";
import { getSettings } from "@/modules/settings/actions";
import { getBranchAddresses } from "@/lib/branch-data";
import { requireSession } from "@/lib/session";
import { allowedBranches } from "@/lib/branches";
import { getQuoteById } from "@/modules/quotes/actions";
import { quoteNumber } from "@/utils/quote-number";
import { serialize } from "@/utils/serialize";

export default async function EditarOrcamentoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const session = await requireSession();
  const branches = allowedBranches(session);
  const [quote, customers, products, freightZones, settings, branchAddresses] = serialize(
    await Promise.all([
      getQuoteById(id),
      getCustomers(),
      getProducts(undefined, undefined, false, true),
      getAllowedFreightZones(),
      getSettings(),
      getBranchAddresses(branches),
    ])
  );

  if (!quote) redirect("/orcamentos");
  if (!["DRAFT", "SENT"].includes(quote.status)) redirect(`/orcamentos/${id}`);

  return (
    <div>
      <Header title="Editar Orçamento" description={`Editando orçamento ${quoteNumber(quote)}`} />
      <div className="p-3 md:p-6">
        <QuoteBuilder
          customers={customers}
          products={products}
          freightZones={freightZones}
          branches={branches}
          defaultBranch={session.branchCode}
          branchAddresses={branchAddresses}
          initialQuote={quote}
          debitFeePercent={settings?.debitFeePercent ? Number(settings.debitFeePercent) : 1.99}
          linkFeePercent={settings?.installmentFeePercent ? Number(settings.installmentFeePercent) : 12.71}
        />
      </div>
    </div>
  );
}
