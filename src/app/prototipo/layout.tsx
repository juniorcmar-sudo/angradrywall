import { ProtoProvider } from "@/modules/prototipo/proto-context";

export const metadata = { title: "Protótipo — Filiais", robots: { index: false, follow: false } };

export default function PrototipoLayout({ children }: { children: React.ReactNode }) {
  return <ProtoProvider>{children}</ProtoProvider>;
}
