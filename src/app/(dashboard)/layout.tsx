import { LayoutShell } from "@/components/layout/layout-shell";
import { requireSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Valida a sessão no banco (cookie existente não basta) e exige filial escolhida.
  const session = await requireSession();
  return (
    <LayoutShell branch={{ code: session.branchCode, name: session.branchName }}>
      {children}
    </LayoutShell>
  );
}
