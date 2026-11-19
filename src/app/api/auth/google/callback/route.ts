import { NextRequest, NextResponse } from "next/server";
import { exchangeGoogleCode } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import {
  createAppHandoffTicket,
  createSessionToken,
  safeEqual,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
} from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { ensureUserProfile } from "@/lib/migration";
import { ensureDefaultCategories } from "@/lib/categories";
import { getSetting, setSetting } from "@/lib/settings";
import { currentMonthKey } from "@/lib/months";
import { safeInternalPath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE_PATH = "/api/auth/google";

function clearOAuthCookies(response: NextResponse) {
  for (const name of [
    "fin_oauth_state",
    "fin_oauth_verifier",
    "fin_oauth_nonce",
    "fin_oauth_next",
    "fin_oauth_app",
  ]) {
    response.cookies.set(name, "", { path: COOKIE_PATH, maxAge: 0 });
  }
}

function appHandoffHtml(deepLink: string, fallbackUrl: string): string {
  const safeDeepLinkJson = JSON.stringify(deepLink);
  const escapedDeepLink = deepLink.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const escapedFallback = fallbackUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Voltando para o aplicativo...</title>
  <style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
      background:#070b11; color:#e2e8f0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; padding:24px; }
    .card { max-width:360px; width:100%; text-align:center; background:#0f172a;
      border:1px solid rgba(255,255,255,0.1); border-radius:20px; padding:28px; }
    h1 { font-size:18px; margin:12px 0 8px; }
    p { font-size:13px; color:#94a3b8; line-height:1.5; margin:0 0 20px; }
    .btn { display:block; width:100%; box-sizing:border-box; padding:12px 16px; border-radius:12px;
      background:#34d399; color:#04110c; font-weight:700; text-decoration:none; font-size:14px; }
    .sub { display:inline-block; margin-top:14px; font-size:12px; color:#64748b; text-decoration:none; }
  </style>
</head>
<body>
  <div class="card">
    <div style="font-size:36px">✅</div>
    <h1>Login concluído!</h1>
    <p>Voltando automaticamente para o aplicativo Finanças Inteligentes…</p>
    <a class="btn" href="${escapedDeepLink}">📱 Voltar para o aplicativo</a>
    <a class="sub" href="${escapedFallback}">Continuar pelo navegador</a>
  </div>
  <script>
    window.location.replace(${safeDeepLinkJson});
  </script>
</body>
</html>`;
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
  const fromApp = request.cookies.get("fin_oauth_app")?.value === "1";

  if (!cookieState || !verifier || !nonce || !safeEqual(state, cookieState)) {
    const response = NextResponse.redirect(new URL("/login?erro=google-falhou", origin));
    clearOAuthCookies(response);
    return response;
  }

  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      const response = NextResponse.redirect(new URL("/register?erro=google-primeiro-acesso", origin));
      clearOAuthCookies(response);
      return response;
    }

    const identity = await exchangeGoogleCode({ code, verifier, nonce, origin });
    const currentSessionUser = await getCurrentUser().catch(() => null);

    let user = await prisma.user.findUnique({ where: { googleId: identity.sub } });

    if (!user) {
      const byEmail = await prisma.user.findUnique({ where: { email: identity.email } });
      if (byEmail) {
        // Se a conta já tem e-mail verificado OU o usuário já está logado nela, preserva a senha
        // para que e-mail/senha e Google coexistam. Caso contrário (pré-cadastro não verificado),
        // revoga senha/sessões antigas contra Pre-Account Takeover.
        const preservePassword =
          byEmail.emailVerified || currentSessionUser?.id === byEmail.id;
        user = await prisma.user.update({
          where: { id: byEmail.id },
          data: {
            googleId: identity.sub,
            emailVerified: true,
            avatarUrl: byEmail.avatarUrl || identity.picture,
            ...(!preservePassword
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
      data: { userId: user.id, action: "LOGIN_GOOGLE", detail: fromApp ? "Login com Google (APK)" : "Login com Google" },
    });

    const token = await createSessionToken(user.id, user.sessionVersion);
    const cookieOpts = {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
    };

    if (fromApp) {
      const ticket = await createAppHandoffTicket(user.id, user.sessionVersion);
      const deepLink = `financasinteligentes://auth?ticket=${encodeURIComponent(ticket)}&next=${encodeURIComponent(next)}`;
      const fallbackUrl = new URL(next, origin).toString();
      const response = new NextResponse(appHandoffHtml(deepLink, fallbackUrl), {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
      response.cookies.set(SESSION_COOKIE, token, cookieOpts);
      clearOAuthCookies(response);
      return response;
    }

    const response = NextResponse.redirect(new URL(next, origin));
    response.cookies.set(SESSION_COOKIE, token, cookieOpts);
    clearOAuthCookies(response);
    return response;
  } catch (error) {
    console.error("[google-oauth]", error);
    const response = NextResponse.redirect(new URL("/login?erro=google-falhou", origin));
    clearOAuthCookies(response);
    return response;
  }
}
