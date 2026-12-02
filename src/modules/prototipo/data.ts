// PROTÓTIPO — dados fictícios, nada aqui toca o banco.

export type Branch = "ANGRA" | "PARATY";
export type View = Branch | "ALL";
export type CustomerType = "COMMON" | "DRYWALL_WORKER";
export type QuoteStatus = "DRAFT" | "SENT" | "AWAITING_PAYMENT" | "PAID" | "CANCELLED";

export const BRANCHES: Branch[] = ["ANGRA", "PARATY"];
export const BRANCH_LABEL: Record<Branch, string> = { ANGRA: "Angra", PARATY: "Paraty" };
export const otherBranch = (b: Branch): Branch => (b === "ANGRA" ? "PARATY" : "ANGRA");

/** Angra: "118" · Paraty: "P3". */
export const formatQuoteNumber = (b: Branch, seq: number) =>
  `#${b === "PARATY" ? "P" : ""}${seq}`;

export interface ProtoProduct {
  id: string;
  code: string;
  name: string;
  stock: Record<Branch, number>;
  min: Record<Branch, number>;
  price: Record<Branch, { common: number; drywall: number }>;
}

export interface ProtoCustomer {
  id: string;
  name: string;
  type: CustomerType;
}

export interface QuoteLine {
  productId: string;
  qty: number;
  unitPrice: number;
}

export interface ProtoQuote {
  id: string;
  branch: Branch;
  seq: number;
  customer: string;
  type: CustomerType;
  status: QuoteStatus;
  total: number;
  date: string;
  lines: QuoteLine[];
  /** Filial onde a venda foi registrada (pode diferir da filial do orçamento). */
  saleBranch?: Branch;
}

export type MovementType = "ENTRY" | "SALE" | "TRANSFER_OUT" | "TRANSFER_IN" | "LOSS";

export interface ProtoMovement {
  id: string;
  date: string;
  productId: string;
  type: MovementType;
  branch: Branch;
  qty: number;
  note: string;
}

export const CUSTOMERS: ProtoCustomer[] = [
  { id: "c1", name: "Marcos Pereira", type: "DRYWALL_WORKER" },
  { id: "c2", name: "Construtora Mar Azul", type: "COMMON" },
  { id: "c3", name: "Helena Duarte", type: "COMMON" },
  { id: "c4", name: "João Gesseiro", type: "DRYWALL_WORKER" },
];

const p = (
  id: string, code: string, name: string,
  sA: number, sP: number, mA: number, mP: number,
  a: [number, number], pa: [number, number]
): ProtoProduct => ({
  id, code, name,
  stock: { ANGRA: sA, PARATY: sP },
  min: { ANGRA: mA, PARATY: mP },
  price: {
    ANGRA: { common: a[0], drywall: a[1] },
    PARATY: { common: pa[0], drywall: pa[1] },
  },
});

export const PRODUCTS: ProtoProduct[] = [
  p("p1", "PLC-001", "Placa Drywall ST 1,20 x 1,80", 120, 40, 30, 10, [42.9, 36.5], [46.9, 39.9]),
  p("p2", "PLC-002", "Placa Drywall RU (verde)", 5, 0, 10, 5, [58.0, 50.0], [63.0, 54.0]),
  p("p3", "PRF-001", "Perfil Montante 48 mm", 200, 0, 50, 20, [21.5, 18.9], [23.9, 20.9]),
  p("p4", "PRF-002", "Perfil Guia 48 mm", 150, 60, 40, 20, [19.9, 17.5], [21.9, 19.2]),
  p("p5", "PAR-001", "Parafuso GN25 (cx 1000)", 0, 80, 10, 10, [39.0, 34.0], [42.0, 37.0]),
  p("p6", "ACB-001", "Massa Corrida 25 kg", 35, 12, 10, 5, [54.9, 48.0], [59.9, 52.0]),
  p("p7", "ACB-002", "Fita Telada 90 m", 8, 25, 15, 10, [9.9, 8.5], [11.5, 9.9]),
  p("p8", "ACB-003", "Cantoneira Perfurada", 0, 0, 20, 10, [6.5, 5.5], [7.5, 6.3]),
];

const L = (productId: string, qty: number, unitPrice: number): QuoteLine => ({ productId, qty, unitPrice });

export const QUOTES: ProtoQuote[] = [
  { id: "q1", branch: "ANGRA", seq: 121, customer: "Marcos Pereira", type: "DRYWALL_WORKER", status: "AWAITING_PAYMENT", total: 1825, date: "2026-12-01", lines: [L("p1", 20, 36.5), L("p4", 5, 17.5)] },
  { id: "q2", branch: "PARATY", seq: 3, customer: "Construtora Mar Azul", type: "COMMON", status: "SENT", total: 2346, date: "2026-12-01", lines: [L("p1", 30, 46.9), L("p6", 2, 59.9)] },
  { id: "q3", branch: "ANGRA", seq: 120, customer: "Helena Duarte", type: "COMMON", status: "PAID", total: 429, date: "2026-11-30", lines: [L("p1", 10, 42.9)] },
  { id: "q4", branch: "PARATY", seq: 2, customer: "João Gesseiro", type: "DRYWALL_WORKER", status: "PAID", total: 1196, date: "2026-11-29", lines: [L("p1", 20, 39.9), L("p7", 40, 9.9)] },
  { id: "q5", branch: "ANGRA", seq: 119, customer: "Construtora Mar Azul", type: "COMMON", status: "DRAFT", total: 860, date: "2026-11-29", lines: [L("p3", 40, 21.5)] },
  { id: "q6", branch: "PARATY", seq: 1, customer: "Helena Duarte", type: "COMMON", status: "CANCELLED", total: 140, date: "2026-11-28", lines: [L("p7", 10, 11.5)] },
];

export const MOVEMENTS: ProtoMovement[] = [
  { id: "m1", date: "2026-12-01", productId: "p4", type: "TRANSFER_OUT", branch: "ANGRA", qty: 60, note: "Reposição Paraty" },
  { id: "m2", date: "2026-12-01", productId: "p4", type: "TRANSFER_IN", branch: "PARATY", qty: 60, note: "Reposição Paraty" },
  { id: "m3", date: "2026-11-30", productId: "p1", type: "SALE", branch: "ANGRA", qty: 10, note: "Orçamento #120" },
  { id: "m4", date: "2026-11-29", productId: "p1", type: "SALE", branch: "PARATY", qty: 20, note: "Orçamento #P2" },
  { id: "m5", date: "2026-11-27", productId: "p6", type: "ENTRY", branch: "ANGRA", qty: 40, note: "Compra fornecedor" },
];

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  ENTRY: "Entrada",
  SALE: "Venda",
  TRANSFER_OUT: "Transferência (saída)",
  TRANSFER_IN: "Transferência (entrada)",
  LOSS: "Perda",
};

export const STATUS_LABEL: Record<QuoteStatus, { label: string; variant: "gray" | "info" | "warning" | "success" | "destructive" }> = {
  DRAFT: { label: "Rascunho", variant: "gray" },
  SENT: { label: "Enviado", variant: "info" },
  AWAITING_PAYMENT: { label: "Aguard. Pagamento", variant: "warning" },
  PAID: { label: "Pago", variant: "success" },
  CANCELLED: { label: "Cancelado", variant: "destructive" },
};

export const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ── Regra de fechamento da VENDA (confirmar pagamento) ───────────────────────
// O orçamento é sempre gerado. Na hora de confirmar o pagamento, o estoque
// define onde a venda é registrada (sem venda cruzada / sem carrinho misto):
//  • filial do orçamento cobre tudo      → venda nela
//  • só a outra filial cobre tudo        → venda registrada na outra filial
//  • nenhuma cobre tudo (falta ou misto) → venda NÃO fecha; cancelar e refazer

export type Evaluation =
  | { state: "empty" }
  | { state: "ok"; branch: Branch }
  | { state: "moved"; branch: Branch; from: Branch }
  | { state: "blocked"; reason: "NO_STOCK" | "MIXED"; items: string[] };

export function evaluateCart(
  lines: { product: ProtoProduct; qty: number }[],
  origin: Branch
): Evaluation {
  const items = lines.filter((l) => l.qty > 0);
  if (!items.length) return { state: "empty" };
  const covers = (b: Branch) => items.every((i) => i.product.stock[b] >= i.qty);
  if (covers(origin)) return { state: "ok", branch: origin };
  const o = otherBranch(origin);
  if (covers(o)) return { state: "moved", branch: o, from: origin };
  const missing = items
    .filter((i) => i.product.stock.ANGRA < i.qty && i.product.stock.PARATY < i.qty)
    .map((i) => i.product.name);
  return missing.length
    ? { state: "blocked", reason: "NO_STOCK", items: missing }
    : { state: "blocked", reason: "MIXED", items: items.map((i) => i.product.name) };
}
