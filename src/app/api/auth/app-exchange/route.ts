import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
  verifyAppHandoffTicket,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { safeInternalPath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/auth/app-exchange?ticket=...&next=...
 * Chamado dentro do WebView do APK Android após o retorno do deep link
 * `financasinteligentes://auth?...` vindo do Chrome no login com Google.
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const ticket = request.nextUrl.searchParams.get("ticket");
  const next = safeInternalPath(request.nextUrl.searchParams.get("next"), "/");

  const payload = await verifyAppHandoffTicket(ticket);
  if (!payload) {
    return NextResponse.redirect(new URL("/login?erro=google-falhou", origin));
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== payload.sessionVersion) {
    return NextResponse.redirect(new URL("/login?erro=sessao-expirada", origin));
  }

  const token = await createSessionToken(user.id, user.sessionVersion);
  const response = NextResponse.redirect(new URL(next, origin));
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
  return response;
}

