// Tipos compartilhados entre a API de import e o componente cliente
// Mantido aqui para evitar importar código Node.js (prisma, etc.) no bundle do cliente

export type ParsedEntry = {
  description: string;
  amount: number;
  kind: "EXPENSE" | "PIX_CREDIT" | "INCOME";
  installmentNumber?: number;
  installmentsTotal?: number;
  personName?: string | null;
  cardHint?: string | null;
  deferredToNext?: boolean;
  splitMinePercent?: number;
  ownership?: "MINE" | "THIRD" | "SPLIT";
  notes?: string;
};

