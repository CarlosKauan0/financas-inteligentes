import { NextRequest, NextResponse } from "next/server";
import { createOAuthMaterial, googleAuthUrl, googleConfigured } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { safeInternalPath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_PATH = "/api/auth/google";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const next = safeInternalPath(request.nextUrl.searchParams.get("next"), "/");
  const fromApp = request.nextUrl.searchParams.get("app") === "1";

  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/login?erro=google-nao-configurado", origin));
  }

  // O primeiro acesso exige o cadastro com código de configuração (anti-sequestro).
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    return NextResponse.redirect(new URL("/register?erro=google-primeiro-acesso", origin));
  }

  const { state, verifier, challenge, nonce } = createOAuthMaterial();
  const response = NextResponse.redirect(googleAuthUrl({ origin, state, challenge, nonce }));
  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: COOKIE_PATH,
    maxAge: 10 * 60,
  };
  response.cookies.set("fin_oauth_state", state, cookieOptions);
  response.cookies.set("fin_oauth_verifier", verifier, cookieOptions);
  response.cookies.set("fin_oauth_nonce", nonce, cookieOptions);
  response.cookies.set("fin_oauth_next", next, cookieOptions);
  response.cookies.set("fin_oauth_app", fromApp ? "1" : "0", cookieOptions);
  return response;
}
