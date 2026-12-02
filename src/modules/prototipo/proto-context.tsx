"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import {
  Branch, View, ProtoProduct, ProtoQuote, ProtoMovement, QuoteLine, CustomerType,
  PRODUCTS, QUOTES, MOVEMENTS, otherBranch,
} from "./data";

interface State {
  session: Branch | null;
  view: View;
  products: ProtoProduct[];
  quotes: ProtoQuote[];
  movements: ProtoMovement[];
}

interface Ctx extends State {
  ready: boolean;
  login: (b: Branch) => void;
  logout: () => void;
  setView: (v: View) => void;
  transfer: (productId: string, from: Branch, qty: number, note: string) => string | null;
  addQuote: (q: { branch: Branch; customer: string; type: CustomerType; lines: QuoteLine[] }) => ProtoQuote;
  confirmPayment: (quoteId: string) => string | null;
  reset: () => void;
}

const initial: State = { session: null, view: "ANGRA", products: PRODUCTS, quotes: QUOTES, movements: MOVEMENTS };
const KEY = "proto-filiais-v1";
const ProtoCtx = createContext<Ctx | null>(null);
const today = () => new Date().toISOString().slice(0, 10);

export function ProtoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Hidrata do sessionStorage após o mount (evita divergência de SSR).
    queueMicrotask(() => {
      try {
        const raw = sessionStorage.getItem(KEY);
        if (raw) setState(JSON.parse(raw));
      } catch {}
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  }, [state, ready]);

  const login = useCallback((b: Branch) => setState((s) => ({ ...s, session: b, view: b })), []);
  const logout = useCallback(() => setState((s) => ({ ...s, session: null })), []);
  const setView = useCallback((v: View) => setState((s) => ({ ...s, view: v })), []);
  const reset = useCallback(() => setState((s) => ({ ...initial, session: s.session, view: s.view })), []);

  const transfer = useCallback((productId: string, from: Branch, qty: number, note: string) => {
    const prod = state.products.find((x) => x.id === productId);
    if (!prod) return "Produto inválido";
    if (!(qty > 0)) return "Informe uma quantidade maior que zero";
    if (prod.stock[from] < qty) return `Saldo insuficiente em ${from === "ANGRA" ? "Angra" : "Paraty"} (${prod.stock[from]} un)`;
    const to = otherBranch(from);
    setState((s) => ({
      ...s,
      products: s.products.map((x) =>
        x.id === productId ? { ...x, stock: { ...x.stock, [from]: x.stock[from] - qty, [to]: x.stock[to] + qty } } : x
      ),
      movements: [
        { id: `m${Date.now()}a`, date: today(), productId, type: "TRANSFER_OUT", branch: from, qty, note },
        { id: `m${Date.now()}b`, date: today(), productId, type: "TRANSFER_IN", branch: to, qty, note },
        ...s.movements,
      ],
    }));
    return null;
  }, [state.products]);

  const addQuote = useCallback((q: { branch: Branch; customer: string; type: CustomerType; lines: QuoteLine[] }) => {
    const seq = Math.max(0, ...state.quotes.filter((x) => x.branch === q.branch).map((x) => x.seq)) + 1;
    const quote: ProtoQuote = {
      id: `q${Date.now()}`, branch: q.branch, seq, customer: q.customer, type: q.type,
      status: "DRAFT", date: today(), lines: q.lines,
      total: q.lines.reduce((a, l) => a + l.qty * l.unitPrice, 0),
    };
    setState((s) => ({ ...s, quotes: [quote, ...s.quotes] }));
    return quote;
  }, [state.quotes]);

  const confirmPayment = useCallback((quoteId: string) => {
    const quote = state.quotes.find((x) => x.id === quoteId);
    if (!quote) return "Orçamento não encontrado";
    for (const l of quote.lines) {
      const prod = state.products.find((x) => x.id === l.productId);
      if (!prod || prod.stock[quote.branch] < l.qty)
        return `Sem estoque suficiente em ${quote.branch === "ANGRA" ? "Angra" : "Paraty"} — o orçamento não fecha. Cancele e refaça.`;
    }
    setState((s) => ({
      ...s,
      quotes: s.quotes.map((x) => (x.id === quoteId ? { ...x, status: "PAID" } : x)),
      products: s.products.map((prod) => {
        const l = quote.lines.find((y) => y.productId === prod.id);
        return l ? { ...prod, stock: { ...prod.stock, [quote.branch]: prod.stock[quote.branch] - l.qty } } : prod;
      }),
      movements: [
        ...quote.lines.map((l, i) => ({
          id: `m${Date.now()}s${i}`, date: today(), productId: l.productId, type: "SALE" as const,
          branch: quote.branch, qty: l.qty, note: `Orçamento #${quote.branch === "PARATY" ? "P" : ""}${quote.seq}`,
        })),
        ...s.movements,
      ],
    }));
    return null;
  }, [state.quotes, state.products]);

  const value = useMemo<Ctx>(
    () => ({ ...state, ready, login, logout, setView, transfer, addQuote, confirmPayment, reset }),
    [state, ready, login, logout, setView, transfer, addQuote, confirmPayment, reset]
  );
  return <ProtoCtx.Provider value={value}>{children}</ProtoCtx.Provider>;
}

export function useProto() {
  const c = useContext(ProtoCtx);
  if (!c) throw new Error("useProto fora do ProtoProvider");
  return c;
}
