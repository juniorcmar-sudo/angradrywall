import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import {
  checkRateLimit,
  getClientIp,
  recordFailure,
  resetRateLimit,
} from "@/lib/rate-limit";

const COOKIE = "erp_session";
const ADMIN_EMAIL = "admin@angradrywall.com";

const WINDOW_MS = 15 * 60 * 1000;
const PENDING_MS = 15 * 60 * 1000; // tempo para escolher a filial após a senha
const MAX_FAILS_PER_IP = 5;
const MAX_FAILS_GLOBAL = 30; // proteção contra ataque distribuído
const GLOBAL_KEY = "login:global";

function tooMany(retryAfter: number) {
  return NextResponse.json(
    { error: "Muitas tentativas. Tente novamente em alguns minutos.", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

export async function POST(req: NextRequest) {
  const ipKey = `login:ip:${getClientIp(req)}`;
  const blocked =
    checkRateLimit(ipKey, MAX_FAILS_PER_IP) ||
    checkRateLimit(GLOBAL_KEY, MAX_FAILS_GLOBAL);
  if (blocked) return tooMany(blocked);

  try {
    const { password } = await req.json();
    if (typeof password !== "string" || !password || password.length > 200) {
      recordFailure(ipKey, WINDOW_MS);
      return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });
    const valid = user ? await bcrypt.compare(password, user.password) : false;
    if (!user || !valid) {
      recordFailure(ipKey, WINDOW_MS);
      recordFailure(GLOBAL_KEY, WINDOW_MS);
      return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });
    }

    resetRateLimit(ipKey);

    // Sessão PENDENTE: só a senha foi validada. Ainda não tem filial e só vale
    // por alguns minutos; /api/login/branch conclui o login escolhendo a filial.
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + PENDING_MS);

    await prisma.session.create({
      data: {
        id: crypto.randomBytes(16).toString("hex"),
        userId: user.id,
        token,
        expiresAt,
      },
    });
    // Limpeza oportunista de sessões vencidas.
    prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});

    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE, token, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      expires: expiresAt,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[login] error:", message);
    return NextResponse.json({ error: "Erro interno", detail: message }, { status: 500 });
  }
}
