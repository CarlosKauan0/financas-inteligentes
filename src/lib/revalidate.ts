import { revalidatePath } from "next/cache";

/**
 * Revalidação central do app.
 *
 * Regra do projeto: SEMPRE use `revalidateApp()` após mutações e NUNCA
 * reintroduza `revalidatePath("/", "layout")` — revalidar o layout inteiro
 * derruba o estado do cliente (causa de tela preta/queda de sessão visual).
 */
const APP_PATHS = [
  "/",
  "/despesas",
  "/receber",
  "/cartoes",
  "/config",
  "/inbox",
  "/consultor",
  "/graficos",
];

export function revalidateApp(): void {
  for (const path of APP_PATHS) {
    try {
      revalidatePath(path);
    } catch {
      // revalidatePath pode lançar fora do contexto de request; ignora.
    }
  }
}
