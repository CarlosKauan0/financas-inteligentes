import { NextRequest, NextResponse } from "next/server";
import { exchangeGoogleCode } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { safeEqual, SESSION_COOKIE, createSessionToken, SESSION_TTL_DAYS } from "@/lib/auth";
import { ensureUserProfile } from "@/lib/migration";
import { ensureDefaultCategories } from "@/lib/categories";
import { getSetting, setSetting } from "@/lib/settings";
import { currentMonthKey } from "@/lib/months";
import { safeInternalPath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_PATH = "/api/auth/google";

function clearOAuthCookies(response: NextResponse) {
  for (const name of ["fin_oauth_state", "fin_oauth_verifier", "fin_oauth_nonce", "fin_oauth_next"]) {
    response.cookies.set(name, "", { path: COOKIE_PATH, maxAge: 0 });
  }
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError || !code || !state) {
    const response = NextResponse.redirect(new URL("/login?erro=google-falhou", origin));
    clearOAuthCookies(response);
    return response;
  }

  const cookieState = request.cookies.get("fin_oauth_state")?.value || "";
  const verifier = request.cookies.get("fin_oauth_verifier")?.value || "";
  const nonce = request.cookies.get("fin_oauth_nonce")?.value || "";
  const next = safeInternalPath(request.cookies.get("fin_oauth_next")?.value, "/");

  if (!cookieState || !verifier || !nonce || !safeEqual(state, cookieState)) {
    const response = NextResponse.redirect(new URL("/login?erro=google-falhou", origin));
    clearOAuthCookies(response);
    return response;
  }

  try {
    // Revalida o bloqueio de primeiro acesso contra corrida/reset entre /start e /callback.
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      const response = NextResponse.redirect(new URL("/register?erro=google-primeiro-acesso", origin));
      clearOAuthCookies(response);
      return response;
    }

    const identity = await exchangeGoogleCode({ code, verifier, nonce, origin });

    let user = await prisma.user.findUnique({ where: { googleId: identity.sub } });

    if (!user) {
      const byEmail = await prisma.user.findUnique({ where: { email: identity.email } });
      if (byEmail) {
        // Proteção contra Pre-Account Takeover:
        // Se a conta pré-existente foi criada por e-mail/senha SEM verificação de e-mail,
        // limpa a senha anterior e revoga todas as sessões antigas antes de vincular o Google.
        user = await prisma.user.update({
          where: { id: byEmail.id },
          data: {
            googleId: identity.sub,
            emailVerified: true,
            avatarUrl: byEmail.avatarUrl || identity.picture,
            ...(!byEmail.emailVerified
              ? {
                  passwordHash: null,
                  sessionVersion: { increment: 1 },
                }
              : {}),
          },
        });
      } else {
        user = await prisma.user.create({
          data: {
            email: identity.email,
            name: identity.name || identity.email.split("@")[0] || "Você",
            googleId: identity.sub,
            avatarUrl: identity.picture,
            emailVerified: true,
          },
        });
        await ensureUserProfile(user.id, user.name);
        await ensureDefaultCategories();
        const activeMonth = await getSetting(user.id, "activeMonth");
        if (!activeMonth) await setSetting(user.id, "activeMonth", currentMonthKey());
      }
    }

    await ensureUserProfile(user.id, user.name);
    await prisma.auditLog.create({
      data: { userId: user.id, action: "LOGIN_GOOGLE", detail: "Login com Google" },
    });

    const response = NextResponse.redirect(new URL(next, origin));
    const token = await createSessionToken(user.id, user.sessionVersion);
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
    });
    clearOAuthCookies(response);
    return response;
  } catch (error) {
    console.error("[google-oauth]", error);
    const response = NextResponse.redirect(new URL("/login?erro=google-falhou", origin));
    clearOAuthCookies(response);
    return response;
  }
}
