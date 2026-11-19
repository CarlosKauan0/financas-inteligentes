/**
 * Hash de senhas com scrypt (Node crypto, sem dependências externas).
 * Formato: scrypt$<salt-hex>$<hash-hex>
 */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password.normalize("NFKC"), salt, KEY_LENGTH)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [algorithm, salt, hash] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !hash) return false;
  try {
    const derived = (await scrypt(password.normalize("NFKC"), salt, KEY_LENGTH)) as Buffer;
    const expected = Buffer.from(hash, "hex");
    if (expected.length !== derived.length) return false;
    return timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

export type PasswordCheck = { ok: true } | { ok: false; reason: string };

export function validatePassword(password: string): PasswordCheck {
  if (password.length < 8) return { ok: false, reason: "A senha precisa ter pelo menos 8 caracteres." };
  if (password.length > 200) return { ok: false, reason: "A senha é muito longa." };
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, reason: "Use pelo menos uma letra e um número." };
  }
  const blocked = new Set(["12345678", "password", "senha123", "financas", "qwerty123"]);
  if (blocked.has(password.toLowerCase())) return { ok: false, reason: "Escolha uma senha mais forte." };
  return { ok: true };
}
