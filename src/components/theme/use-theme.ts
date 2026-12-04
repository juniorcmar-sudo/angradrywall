"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
const KEY = "erp_theme";
const EVENT = "erp-theme-change";

function read(): Theme {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Tema atual (a classe `dark` em <html> é a fonte da verdade). */
export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const set = (t: Theme) => {
    document.documentElement.classList.toggle("dark", t === "dark");
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* sem armazenamento: vale só nesta aba */
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [theme, set];
}
