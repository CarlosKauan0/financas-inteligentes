import { NextResponse, type NextRequest } from "next/server";
import { isAuthDisabled, SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

const PUBLIC_PATHS = [
  "/login",
  "/register",
  "/offline",
  "/api/health",
  "/api/auth",
  "/api/webhooks",
  "/api/cron",
  "/api/admin/seed-categories",
  "/manifest.webmanifest",
  "/sw.js",
  "/icon.svg",
  "/apple-icon.png",
  "/favicon.ico",
];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isAuthDisabled()) return NextResponse.next();

  // Rotas públicas passam direto. O redirecionamento de usuários já autenticados
  // em /login e /register ocorre nos Server Components via getCurrentUser()
  // (que valida sessionVersion no banco), evitando loop infinito após revogação.
  if (PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (await verifySessionToken(token)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icons/|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|webmanifest)$).*)",
  ],
};
