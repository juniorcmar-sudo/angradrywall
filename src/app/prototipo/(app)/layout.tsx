import { ProtoShell } from "@/modules/prototipo/proto-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <ProtoShell>{children}</ProtoShell>;
}
