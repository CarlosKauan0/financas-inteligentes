import { createHash, createPublicKey, randomBytes, verify as verifySignature } from "node:crypto";
import { safeEqual } from "./auth";

/**
 * Login com Google (OAuth 2.0 Authorization Code + PKCE + Nonce), sem dependências.
 * O id_token é validado localmente contra o JWKS público do Google (com refresh em rotação).
 */

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
};

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleRedirectUri(origin: string): string {
  const explicit = process.env.GOOGLE_REDIRECT_URI;
  if (explicit) return explicit;
  return `${origin.replace(/\/$/, "")}/api/auth/google/callback`;
}

function base64Url(buffer: Buffer): string {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function createOAuthMaterial(): {
  state: string;
  verifier: string;
  challenge: string;
  nonce: string;
} {
  const state = base64Url(randomBytes(32));
  const verifier = base64Url(randomBytes(48));
  const challenge = base64Url(createHash("sha256").update(verifier).digest());
  const nonce = base64Url(randomBytes(24));
  return { state, verifier, challenge, nonce };
}

export function googleAuthUrl(input: {
  origin: string;
  state: string;
  challenge: string;
  nonce: string;
}): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    redirect_uri: googleRedirectUri(input.origin),
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    nonce: input.nonce,
    code_challenge: input.challenge,
    code_challenge_method: "S256",
    access_type: "online",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

let jwksCache: { keys: JsonWebKey[]; expiresAt: number } | null = null;

async function getGoogleKeys(forceRefresh = false): Promise<JsonWebKey[]> {
  if (!forceRefresh && jwksCache && jwksCache.expiresAt > Date.now()) return jwksCache.keys;
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível validar a identidade do Google.");
  const payload = (await response.json()) as { keys?: JsonWebKey[] };
  const keys = payload.keys ?? [];
  jwksCache = { keys, expiresAt: Date.now() + 60 * 60 * 1000 };
  return keys;
}

function decodeJson(segment: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as Record<string, unknown>;
}

async function verifyIdToken(idToken: string, expectedNonce: string): Promise<Record<string, unknown>> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Token do Google inválido.");
  const [headerRaw, payloadRaw, signatureRaw] = parts as [string, string, string];
  const header = decodeJson(headerRaw);
  const payload = decodeJson(payloadRaw);

  if (header.alg !== "RS256") {
    throw new Error("Algoritmo de assinatura do Google não suportado.");
  }

  const kid = typeof header.kid === "string" ? header.kid : "";
  if (!kid) throw new Error("Chave pública do Google ausente no cabeçalho.");

  let keys = await getGoogleKeys(false);
  let jwk = keys.find((key) => (key as JsonWebKey & { kid?: string }).kid === kid);
  if (!jwk) {
    // Rotação de chaves do Google: tenta uma atualização forçada do JWKS.
    keys = await getGoogleKeys(true);
    jwk = keys.find((key) => (key as JsonWebKey & { kid?: string }).kid === kid);
  }
  if (!jwk) throw new Error("Chave pública do Google não encontrada.");

  const publicKey = createPublicKey({ key: jwk as import("crypto").JsonWebKey, format: "jwk" });
  const valid = verifySignature(
    "RSA-SHA256",
    Buffer.from(`${headerRaw}.${payloadRaw}`),
    publicKey,
    Buffer.from(signatureRaw, "base64url"),
  );
  if (!valid) throw new Error("Assinatura do Google inválida.");

  const issuer = String(payload.iss || "");
  if (issuer !== "accounts.google.com" && issuer !== "https://accounts.google.com") {
    throw new Error("Emissor do Google inválido.");
  }
  if (String(payload.aud || "") !== process.env.GOOGLE_CLIENT_ID) {
    throw new Error("Token emitido para outro aplicativo.");
  }
  const tokenNonce = typeof payload.nonce === "string" ? payload.nonce : "";
  if (!expectedNonce || !tokenNonce || !safeEqual(tokenNonce, expectedNonce)) {
    throw new Error("Nonce do Google inválido.");
  }
  const exp = Number(payload.exp || 0);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now() - 60_000) {
    throw new Error("Token do Google expirado.");
  }
  if (payload.nbf !== undefined) {
    const nbf = Number(payload.nbf);
    if (!Number.isFinite(nbf) || nbf * 1000 > Date.now() + 60_000) {
      throw new Error("Token do Google ainda não é válido.");
    }
  }
  return payload;
}

export async function exchangeGoogleCode(input: {
  code: string;
  verifier: string;
  nonce: string;
  origin: string;
}): Promise<GoogleIdentity> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
    redirect_uri: googleRedirectUri(input.origin),
    grant_type: "authorization_code",
    code_verifier: input.verifier,
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Falha ao trocar código do Google (HTTP ${response.status}). ${detail.slice(0, 160)}`);
  }
  const payload = (await response.json()) as { id_token?: string };
  if (!payload.id_token) throw new Error("Google não retornou id_token.");

  const claims = await verifyIdToken(payload.id_token, input.nonce);
  const email = String(claims.email || "").trim().toLowerCase();
  const emailVerified = claims.email_verified === true || claims.email_verified === "true";
  if (!email || !emailVerified) throw new Error("E-mail do Google não verificado.");

  return {
    sub: String(claims.sub || ""),
    email,
    emailVerified,
    name: claims.name ? String(claims.name).slice(0, 120) : null,
    picture: claims.picture ? String(claims.picture).slice(0, 500) : null,
  };
}
