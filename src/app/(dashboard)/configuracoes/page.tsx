import { Header } from "@/components/layout/header";
import { prisma } from "@/lib/prisma";
import { SettingsForm } from "@/modules/settings/settings-form";
import { BranchSettingsCard } from "@/modules/settings/branch-settings-card";
import { getBranchesSettings } from "@/modules/settings/actions";
import { serialize } from "@/utils/serialize";

export default async function ConfiguracoesPage() {
  const [settings, branches] = serialize(
    await Promise.all([prisma.settings.findFirst(), getBranchesSettings()])
  );

  return (
    <div>
      <Header title="Configurações" description="Configure o sistema" />
      <div className="p-3 md:p-6 max-w-3xl space-y-6">
        {branches.map((b) => (
          <BranchSettingsCard key={b.code} data={b} />
        ))}
        <SettingsForm settings={settings} />
      </div>
    </div>
  );
}
