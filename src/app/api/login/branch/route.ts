import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BRANCH_CODES, BRANCH_ID, SESSION_COOKIE, VIEW_COOKIE, type BranchCode } from "@/lib/session";

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

/** Segundo passo do login: escolhe a filial e ativa a sessão pendente. */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Sessão expirada" }, { status: 401 });

  let branch: unknown;
  try {
    ({ branch } = await req.json());
  } catch {
    return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
  }
  if (typeof branch !== "string" || !BRANCH_CODES.includes(branch as BranchCode)) {
    return NextResponse.json({ error: "Filial inválida" }, { status: 400 });
  }
  const code = branch as BranchCode;

  const session = await prisma.session.findUnique({ where: { token } });
  // Só sessões pendentes (sem filial) e ainda válidas podem escolher a filial.
  if (!session || session.expiresAt <= new Date() || session.branchId) {
    return NextResponse.json({ error: "Sessão expirada" }, { status: 401 });
  }

  const target = await prisma.branch.findUnique({ where: { id: BRANCH_ID[code] } });
  if (!target || !target.active) {
    return NextResponse.json({ error: "Filial indisponível" }, { status: 400 });
  }

  const expiresAt = new Date(Date.now() + SESSION_MS);
  await prisma.session.update({
    where: { id: session.id },
    data: { branchId: target.id, expiresAt },
  });

  const opts = {
    httpOnly: true,
    sameSite: "strict" as const,
    path: "/",
    expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  };
  const res = NextResponse.json({ ok: true, branch: code });
  res.cookies.set(SESSION_COOKIE, token, opts);
  res.cookies.set(VIEW_COOKIE, code, opts); // começa vendo só a própria filial
  return res;
}
