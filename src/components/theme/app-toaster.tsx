"use client";

import { Toaster } from "sonner";
import { useTheme } from "./use-theme";

export function AppToaster() {
  const [theme] = useTheme();
  return <Toaster position="top-right" richColors theme={theme} />;
}
