// Rate limiter em memória (janela fixa). Em serverless (Vercel) o estado é por
// instância: reduz força bruta, mas não é um limite global estrito.

type Entry = { count: number; resetAt: number };

const store = new Map<string, Entry>();
const MAX_KEYS = 5000;

function prune(now: number) {
  if (store.size < MAX_KEYS) return;
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
  // Se ainda estiver cheio, descarta as entradas mais antigas.
  while (store.size >= MAX_KEYS) {
    const first = store.keys().next().value;
    if (first === undefined) break;
    store.delete(first);
  }
}

/** Retorna segundos até liberar se o limite foi atingido; 0 se liberado. */
export function checkRateLimit(key: string, max: number): number {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) return 0;
  return entry.count >= max ? Math.ceil((entry.resetAt - now) / 1000) : 0;
}

/** Registra uma tentativa (falha) na janela. */
export function recordFailure(key: string, windowMs: number) {
  const now = Date.now();
  prune(now);
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count++;
  }
}

export function resetRateLimit(key: string) {
  store.delete(key);
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
