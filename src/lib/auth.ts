/**
 * Autenticação leve (single-user) compatível com Edge Middleware.
 * Sessão = cookie HMAC assinado, sem banco e sem dependências externas.
 */

export const SESSION_COOKIE = "fin_session";
const SESSION_TTL_DAYS = 30;

export function getSessionSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET não configurada ou muito curta (mínimo 32 caracteres exigidos em produção).",
      );
    }
    return secret || "dev-only-secret-change-me-please-32chars";
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return toBase64Url(new Uint8Array(signature));
}

export async function createSessionToken(ttlDays = SESSION_TTL_DAYS): Promise<string> {
  const expires = Date.now() + ttlDays * 24 * 60 * 60 * 1000;
  const payload = `v1.${expires}`;
  return `${payload}.${await hmac(payload, getSessionSecret())}`;
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i += 1) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [version, expires, signature] = parts;
  if (version !== "v1" || !expires || !signature) return false;
  const expiration = Number(expires);
  if (!Number.isFinite(expiration) || expiration < Date.now()) return false;
  const expected = await hmac(`${version}.${expires}`, getSessionSecret());
  return safeEqual(signature, expected);
}

export function isAuthDisabled(): boolean {
  return process.env.AUTH_DISABLED === "true" && process.env.NODE_ENV !== "production";
}

/** Throttle simples em memória para tentativas de login. */
const attempts = new Map<string, { count: number; first: number }>();

export function checkLoginThrottle(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const current = attempts.get(ip);
  if (!current || now - current.first > windowMs) {
    attempts.set(ip, { count: 1, first: now });
    return true;
  }
  current.count += 1;
  return current.count <= 10;
}

export function isPasswordValid(input: string): boolean {
  const expected = process.env.APP_PASSWORD;
  if (!expected) {
    if (process.env.NODE_ENV === "production") {
      console.error("ERRO CRÍTICO: APP_PASSWORD não está configurada no ambiente de produção.");
      return false;
    }
    return safeEqual(input, "financas2026");
  }
  return safeEqual(input, expected);
}
