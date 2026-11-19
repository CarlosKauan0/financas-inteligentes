import { prisma } from "./prisma";
import { currentMonthKey, isValidMonthKey } from "./months";

/**
 * Configurações são por usuário. Como `Setting.key` é a PK simples (para não
 * quebrar a migração dos dados antigos), prefixamos a chave com o userId.
 */
export function settingKey(userId: string, key: string): string {
  return `${userId}:${key}`;
}

export async function getSetting(userId: string, key: string): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key: settingKey(userId, key) } });
  return row?.value ?? null;
}

export async function setSetting(userId: string, key: string, value: string): Promise<void> {
  const composite = settingKey(userId, key);
  await prisma.setting.upsert({
    where: { key: composite },
    update: { value, userId },
    create: { key: composite, value, userId },
  });
}

export async function deleteSetting(userId: string, key: string): Promise<void> {
  await prisma.setting.deleteMany({ where: { key: settingKey(userId, key) } });
}

export async function getActiveMonthFor(userId: string): Promise<string> {
  const value = await getSetting(userId, "activeMonth");
  return value && isValidMonthKey(value) ? value : currentMonthKey();
}

export function invoiceOverrideKey(cardId: string, month: string): string {
  return `invoice_override_${cardId}_${month}`;
}
