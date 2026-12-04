import { getQuoteById } from "@/modules/quotes/actions";
import { getSettings } from "@/modules/settings/actions";
import { ThermalReceipt } from "@/components/print/thermal-receipt";
import { PrintTrigger } from "@/components/print/print-trigger";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getBranchSettings } from "@/lib/branch-data";

export const dynamic = "force-dynamic";

export default async function CupomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession();
  const { id } = await params;
  const [quote, settings] = await Promise.all([
    getQuoteById(id),
    getSettings(),
  ]);

  if (!quote) notFound();
  const branchData = await getBranchSettings(quote.branchId);
  const receiptSettings = settings
    ? { ...settings, companyPhone: branchData.companyPhone, companyAddress: branchData.companyAddress }
    : settings;

  return (
    <>
      <PrintTrigger />
      <ThermalReceipt quote={quote} settings={receiptSettings} />
    </>
  );
}
