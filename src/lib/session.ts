import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import {
  createSessionToken,
  isAuthDisabled,
  SESSION_COOKIE,
  SESSION_TTL_DAYS,
  verifySessionToken,
} from "./auth";
import { claimLegacyData, ensureUserProfile } from "./migration";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  hasPassword: boolean;
  googleId: string | null;
  sessionVersion: number;
};

export const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  emailVerified: true,
  passwordHash: true,
  googleId: true,
  sessionVersion: true,
} as const;

function toSessionUser(row: {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  passwordHash: string | null;
  googleId: string | null;
  sessionVersion: number;
}): SessionUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatarUrl,
    emailVerified: row.emailVerified,
    hasPassword: Boolean(row.passwordHash),
    googleId: row.googleId,
    sessionVersion: row.sessionVersion,
  };
}

async function devUser(): Promise<SessionUser> {
  const user = await prisma.user.upsert({
    where: { email: "dev@local" },
    update: {},
    create: { email: "dev@local", name: "Dev", emailVerified: true },
  });
  await claimLegacyData(user.id);
  await ensureUserProfile(user.id, "Dev");
  return toSessionUser(user);
}

/** Usuário autenticado (ou null). Consulta o banco para validar revogação. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  if (isAuthDisabled()) return devUser();

  const cookieStore = await cookies();
  const payload = await verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: USER_SELECT,
  });
  if (!user) return null;
  if (user.sessionVersion !== payload.sessionVersion) return null;

  return toSessionUser(user);
});

/** Exige autenticação em páginas/ações; redireciona para o login. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Exige autenticação em rotas de API; retorna null (o chamador responde 401). */
export async function requireUserApi(): Promise<SessionUser | null> {
  return getCurrentUser();
}

export async function setSessionCookie(userId: string, sessionVersion: number): Promise<void> {
  const token = await createSessionToken(userId, sessionVersion);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
