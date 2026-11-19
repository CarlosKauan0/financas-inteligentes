"use server";

import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import {
  checkLoginThrottle,
  isAuthDisabled,
  resetLoginThrottle,
  safeEqual,
} from "./auth";
import {
  clearSessionCookie,
  getCurrentUser,
  requireUser,
  setSessionCookie,
  USER_SELECT,
} from "./session";
import { hashPassword, validatePassword, verifyPassword } from "./password";
import { claimLegacyData, ensureUserProfile } from "./migration";
import { ensureDefaultCategories } from "./categories";
import { getSetting, setSetting } from "./settings";
import { currentMonthKey } from "./months";
import { normalizeEmail, safeInternalPath } from "./security";
import { revalidateApp } from "./revalidate";

// Hash dummy usado para igualar o tempo de resposta quando o e-mail não existe ou não tem senha.
const DUMMY_PASSWORD_HASH =
  "scrypt$00000000000000000000000000000000$000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

function text(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

function raw(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}

function clientIp(headerStore: Awaited<ReturnType<typeof headers>>): string {
  return (
    headerStore.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip")?.trim() ||
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

function withParam(path: string, key: string, value: string, next?: string): string {
  const params = new URLSearchParams({ [key]: value });
  if (next && next !== "/") params.set("next", next);
  return `${path}?${params.toString()}`;
}

function checkRedirect(err: unknown) {
  if (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  ) {
    throw err;
  }
}

// ---------------------------------------------------------------- cadastro

export async function registerAction(formData: FormData) {
  const nextUrl = safeInternalPath(formData.get("next"), "/");
  if (isAuthDisabled()) redirect(nextUrl);

  const headerStore = await headers();
  const ip = clientIp(headerStore);
  if (!checkLoginThrottle(`register:${ip}`, 8, 60 * 60 * 1000)) {
    redirect(withParam("/register", "erro", "muitas-tentativas", nextUrl));
  }

  const name = text(formData.get("name")).slice(0, 80) || "Você";
  const email = normalizeEmail(text(formData.get("email")));
  const password = raw(formData.get("password"));
  const confirm = raw(formData.get("confirmPassword"));

  if (!email) redirect(withParam("/register", "erro", "email-invalido", nextUrl));
  if (password !== confirm) redirect(withParam("/register", "erro", "senhas-diferentes", nextUrl));

  const strength = validatePassword(password);
  if (!strength.ok) redirect(withParam("/register", "erro", "senha-fraca", nextUrl));

  const userCount = await prisma.user.count();
  if (userCount === 0) {
    // Proteção contra sequestro do primeiro acesso em produção:
    // exige o código de configuração (SETUP_TOKEN ou a antiga APP_PASSWORD).
    const expected = process.env.SETUP_TOKEN || process.env.APP_PASSWORD;
    if (!expected && process.env.NODE_ENV === "production") {
      redirect(withParam("/register", "erro", "setup-nao-configurado", nextUrl));
    }
    if (expected && !safeEqual(text(formData.get("setupCode")), expected)) {
      redirect(withParam("/register", "erro", "codigo-setup", nextUrl));
    }
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) redirect(withParam("/register", "erro", "email-em-uso", nextUrl));

  const passwordHash = await hashPassword(password);
  let user;
  try {
    user = await prisma.user.create({
      data: { email, name, passwordHash, emailVerified: userCount === 0 },
      select: { id: true, sessionVersion: true },
    });
  } catch (err) {
    checkRedirect(err);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      redirect(withParam("/register", "erro", "email-em-uso", nextUrl));
    }
    console.error("Erro ao criar conta:", err);
    redirect(withParam("/register", "erro", "erro-ao-criar", nextUrl));
  }

  const claimed = await claimLegacyData(user.id);
  await ensureUserProfile(user.id, name);
  await ensureDefaultCategories();

  const activeMonth = await getSetting(user.id, "activeMonth");
  if (!activeMonth) await setSetting(user.id, "activeMonth", currentMonthKey());

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "REGISTER",
      detail: claimed ? "Conta criada e dados legados vinculados" : "Conta criada",
    },
  });

  await setSessionCookie(user.id, user.sessionVersion);
  redirect(nextUrl);
}

// ---------------------------------------------------------------- login

export async function loginAction(formData: FormData) {
  const nextUrl = safeInternalPath(formData.get("next"), "/");
  if (isAuthDisabled()) redirect(nextUrl);

  const headerStore = await headers();
  const ip = clientIp(headerStore);
  const email = normalizeEmail(text(formData.get("email")));
  const password = raw(formData.get("password"));

  if (!email || !password) {
    redirect(withParam("/login", "erro", "credenciais", nextUrl));
  }

  const ipKey = `login-ip:${ip}`;
  const emailKey = `login-email:${email}`;
  if (
    !checkLoginThrottle(ipKey, 15, 10 * 60 * 1000) ||
    !checkLoginThrottle(emailKey, 8, 10 * 60 * 1000)
  ) {
    redirect(withParam("/login", "erro", "muitas-tentativas", nextUrl));
  }

  const user = await prisma.user.findUnique({ where: { email }, select: USER_SELECT });
  // Sempre executa scrypt (mesmo quando usuário não existe ou é só-Google) para
  // evitar enumeração de contas por mensagem ou timing.
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !user.passwordHash || !valid) {
    redirect(withParam("/login", "erro", "credenciais", nextUrl));
  }

  resetLoginThrottle(emailKey);
  await prisma.auditLog.create({
    data: { userId: user.id, action: "LOGIN", detail: "Login por e-mail e senha" },
  });
  await setSessionCookie(user.id, user.sessionVersion);
  redirect(nextUrl);
}

// ---------------------------------------------------------------- sessão

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login?ok=saiu");
}

export async function logoutAllAction() {
  const user = await getCurrentUser();
  if (user) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { sessionVersion: { increment: 1 } },
      }),
      prisma.auditLog.create({
        data: { userId: user.id, action: "LOGOUT_ALL", detail: "Todas as sessões encerradas" },
      }),
    ]);
  }
  await clearSessionCookie();
  redirect("/login?ok=sessoes-encerradas");
}

// ---------------------------------------------------------------- conta

export async function updateAccountAction(formData: FormData) {
  const user = await requireUser();
  const name = text(formData.get("name")).slice(0, 80);
  if (!name) redirect("/config?erro=nome-obrigatorio");

  try {
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { name } }),
      prisma.userProfile.updateMany({ where: { userId: user.id }, data: { name } }),
    ]);
  } catch (err) {
    checkRedirect(err);
    console.error("Erro ao atualizar conta:", err);
    redirect("/config?erro=erro-ao-salvar");
  }

  revalidateApp();
  redirect("/config?ok=conta");
}

export async function changePasswordAction(formData: FormData) {
  const user = await requireUser();
  const current = raw(formData.get("currentPassword"));
  const nextPassword = raw(formData.get("newPassword"));
  const confirm = raw(formData.get("confirmPassword"));

  if (nextPassword !== confirm) redirect("/config?erro=senhas-diferentes");
  const strength = validatePassword(nextPassword);
  if (!strength.ok) redirect("/config?erro=senha-fraca");

  try {
    const row = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (row?.passwordHash) {
      const valid = await verifyPassword(current, row.passwordHash);
      if (!valid) redirect("/config?erro=senha-atual");
    }

    const nextHash = await hashPassword(nextPassword);
    const updated = await prisma.$transaction(async (db) => {
      const result = await db.user.update({
        where: { id: user.id },
        data: {
          passwordHash: nextHash,
          sessionVersion: { increment: 1 },
        },
        select: { sessionVersion: true },
      });
      await db.auditLog.create({
        data: { userId: user.id, action: "PASSWORD_CHANGE", detail: "Senha alterada; outras sessões revogadas" },
      });
      return result;
    });

    // Mantém este dispositivo conectado; os demais são desconectados.
    await setSessionCookie(user.id, updated.sessionVersion);
  } catch (err) {
    checkRedirect(err);
    console.error("Erro ao alterar senha:", err);
    redirect("/config?erro=erro-ao-salvar");
  }

  revalidateApp();
  redirect("/config?ok=senha");
}
