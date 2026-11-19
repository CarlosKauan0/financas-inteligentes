/**
 * Sessão multiusuário leve e compatível com Edge Middleware.
 *
 * Token = cookie HMAC assinado, sem banco no middleware:
 *   v2.<userId>.<sessionVersion>.<expires>.<signature>
 *
 * O middleware valida formato, expiração e assinatura (rápido, Edge-safe).
 * A validação definitiva (usuário existe / sessão revogada) acontece em
 * `src/lib/session.ts`, que consulta o banco no servidor.
 */

export const SESSION_COOKIE = "fin_session";
export const SESSION_TTL_DAYS = 30;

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

export type SessionPayload = {
  userId: string;
  sessionVersion: number;
  expires: number;
};

export async function createSessionToken(
  userId: string,
  sessionVersion = 0,
  ttlDays = SESSION_TTL_DAYS,
): Promise<string> {
  if (!userId || userId.includes(".")) throw new Error("userId inválido para sessão.");
  const expires = Date.now() + ttlDays * 24 * 60 * 60 * 1000;
  const payload = `v2.${userId}.${Math.max(0, Math.trunc(sessionVersion))}.${expires}`;
  return `${payload}.${await hmac(payload, getSessionSecret())}`;
}

export function safeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length, 64);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 5) return null;
  const [version, userId, versionRaw, expiresRaw, signature] = parts;
  if (version !== "v2" || !userId || !versionRaw || !expiresRaw || !signature) return null;
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(userId)) return null;

  const expiration = Number(expiresRaw);
  const sessionVersion = Number(versionRaw);
  if (!Number.isFinite(expiration) || expiration < Date.now()) return null;
  if (!Number.isFinite(sessionVersion) || sessionVersion < 0) return null;

  const expected = await hmac(`${version}.${userId}.${versionRaw}.${expiresRaw}`, getSessionSecret());
  if (!safeEqual(signature, expected)) return null;

  return { userId, sessionVersion, expires: expiration };
}

/**
 * Ticket HMAC de curta duração (2 min) para transferir a sessão do login Google
 * do navegador externo (Chrome) de volta para o WebView do APK Android via deep link.
 */
export async function createAppHandoffTicket(
  userId: string,
  sessionVersion = 0,
  ttlMs = 2 * 60 * 1000,
): Promise<string> {
  if (!userId || userId.includes(".")) throw new Error("userId inválido para ticket.");
  const expires = Date.now() + ttlMs;
  const payload = `app1.${userId}.${Math.max(0, Math.trunc(sessionVersion))}.${expires}`;
  return `${payload}.${await hmac(payload, getSessionSecret())}`;
}

export async function verifyAppHandoffTicket(
  ticket: string | undefined | null,
): Promise<SessionPayload | null> {
  if (!ticket) return null;
  const parts = ticket.split(".");
  if (parts.length !== 5) return null;
  const [version, userId, versionRaw, expiresRaw, signature] = parts;
  if (version !== "app1" || !userId || !versionRaw || !expiresRaw || !signature) return null;
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(userId)) return null;

  const expiration = Number(expiresRaw);
  const sessionVersion = Number(versionRaw);
  if (!Number.isFinite(expiration) || expiration < Date.now()) return null;
  if (!Number.isFinite(sessionVersion) || sessionVersion < 0) return null;

  const expected = await hmac(`${version}.${userId}.${versionRaw}.${expiresRaw}`, getSessionSecret());
  if (!safeEqual(signature, expected)) return null;

  return { userId, sessionVersion, expires: expiration };
}

export function isAuthDisabled(): boolean {
  return process.env.AUTH_DISABLED === "true" && process.env.NODE_ENV !== "production";
}

/** Throttle simples em memória (por instância). Complementa o rate limit de ações. */
const attempts = new Map<string, { count: number; first: number }>();

export function checkLoginThrottle(key: string, limit = 10, windowMs = 10 * 60 * 1000): boolean {
  if (attempts.size > 500) pruneLoginThrottle(windowMs);
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now - current.first > windowMs) {
    attempts.set(key, { count: 1, first: now });
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}

export function resetLoginThrottle(key: string): void {
  attempts.delete(key);
}

/** Limpa entradas antigas para evitar crescimento indefinido do Map. */
export function pruneLoginThrottle(windowMs = 10 * 60 * 1000): void {
  const now = Date.now();
  for (const [key, value] of attempts) {
    if (now - value.first > windowMs) attempts.delete(key);
  }
}
