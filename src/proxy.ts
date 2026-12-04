import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// /prototipo: telas de protótipo com dados fictícios — remover antes do merge em main
const publicPaths = ["/login", "/api/login", "/prototipo"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get("erp_session")?.value;

  if (!sessionToken) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)"],
};
