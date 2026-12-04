"use client";

import { useEffect } from "react";

export function PrintTrigger() {
  useEffect(() => {
    // Cupom sempre impresso no tema claro.
    document.documentElement.classList.remove("dark");
    const timer = setTimeout(() => {
      window.print();
      window.onafterprint = () => window.close();
    }, 350);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
