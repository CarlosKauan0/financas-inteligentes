import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------- tipos

export type ParsedEntry = {
  description: string;
  amount: number;
  kind: "EXPENSE" | "PIX_CREDIT" | "INCOME";
  installmentNumber?: number;
  installmentsTotal?: number;
  personName?: string | null; // nome da pessoa que deve (recebíveis) ou nenhum
  cardHint?: string | null; // hint do cartão (PICPAY, NUBANK, RENNER…)
  deferredToNext?: boolean; // "somente no próximo mês"
  splitMinePercent?: number; // 50 se split, 100 se minha
  ownership?: "MINE" | "THIRD" | "SPLIT";
  notes?: string;
};

export type ImportTextResponse =
  | { ok: true; entries: ParsedEntry[]; rawJson: string }
  | { ok: false; error: string };

// ---------------------------------------------------------------- prompt

function buildPrompt(text: string, persons: string[], cards: string[]): string {
  return `Você é um parser de finanças pessoais brasileiro. Analise o texto abaixo e extraia CADA lançamento individual como JSON.

PESSOAS CADASTRADAS NO SISTEMA: ${persons.length ? persons.join(", ") : "(nenhuma)"}
CARTÕES CADASTRADOS NO SISTEMA: ${cards.length ? cards.join(", ") : "(nenhum)"}

REGRAS:
1. Cada item com "* " ou "•" é um lançamento separado.
2. Se o item aparece em "VALORES A RECEBER" sob uma pessoa (ex: 🟢 MÃE), é uma despesa EXPENSE (ou PIX_CREDIT se contiver "pix no crédito"), mas o campo "personName" deve ser o nome exato da pessoa que deve (a quem você vai cobrar). ownership = "THIRD".
3. Se o item aparece em "DESPESAS A PAGAR", é uma EXPENSE (ou PIX_CREDIT) sem personName. ownership = "MINE" se for "sua parte", "SPLIT" se houver split.
4. Se contiver "pix no crédito" ou "pix no credito", kind = "PIX_CREDIT".
5. Se contiver "pensão" ou "receita", kind = "INCOME". ownership = "MINE".
6. Para parcelas como "(2 de 5)", installmentNumber=2 e installmentsTotal=5. Se for "(5 de 5)" a parcela é a última.
7. Se a seção diz "Somente no prox" ou "somente no próximo mês", deferredToNext = true.
8. cardHint: o nome do cartão mais próximo acima do item no texto (PICPAY, NUBANK, RENNER, etc). null se for avulso.
9. amount é sempre o valor numérico do item (R$ X,XX), sem o "R$".
10. splitMinePercent: 100 para MINE, 0 para THIRD, 50 para SPLIT.
11. personName deve ser exatamente como aparece no texto (MÃE, JUNIOR, etc).
12. Não inclua linhas de total (⭐ TOTAL, RESUMO, etc).
13. Não inclua entradas "PAGO" (já pagas), apenas sinalize nas notes.

Responda APENAS com um array JSON válido, sem markdown, sem explicações:
[
  {
    "description": "...",
    "amount": 0.00,
    "kind": "EXPENSE",
    "installmentNumber": null,
    "installmentsTotal": 1,
    "personName": null,
    "cardHint": null,
    "deferredToNext": false,
    "splitMinePercent": 100,
    "ownership": "MINE",
    "notes": ""
  }
]

TEXTO A ANALISAR:
${text}`;
}

// ---------------------------------------------------------------- handler

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as { text?: string };
    const rawText = (body.text ?? "").trim();
    if (!rawText) {
      return NextResponse.json<ImportTextResponse>({ ok: false, error: "Texto vazio." }, { status: 400 });
    }
    if (rawText.length > 8000) {
      return NextResponse.json<ImportTextResponse>({ ok: false, error: "Texto muito longo (máx 8000 caracteres)." }, { status: 400 });
    }

    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      return NextResponse.json<ImportTextResponse>({ ok: false, error: "GEMINI_API_KEY não configurada." }, { status: 500 });
    }

    // Busca pessoas e cartões para incluir no prompt
    const [persons, cards] = await Promise.all([
      prisma.person.findMany({ select: { name: true } }),
      prisma.card.findMany({ select: { name: true, id: true } }),
    ]);
    const personNames = persons.map((p) => p.name);
    const cardNames = cards.map((c) => c.name);

    const prompt = buildPrompt(rawText, personNames, cardNames);

    const rawModel = process.env.GEMINI_MODEL || "gemini-2.5-flash-preview-05-20";
    const model = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : "gemini-2.0-flash";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    let rawJson = "";
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 4096 },
          }),
          signal: controller.signal,
          cache: "no-store",
        },
      );
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        return NextResponse.json<ImportTextResponse>({ ok: false, error: `Gemini HTTP ${res.status}: ${detail.slice(0, 200)}` }, { status: 500 });
      }
      const payload = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      rawJson = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    } finally {
      clearTimeout(timeout);
    }

    // Limpa markdown caso o modelo coloque ```json
    const cleaned = rawJson.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

    let entries: ParsedEntry[];
    try {
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) throw new Error("Resposta não é array.");
      entries = parsed as ParsedEntry[];
    } catch {
      return NextResponse.json<ImportTextResponse>(
        { ok: false, error: `IA retornou JSON inválido: ${cleaned.slice(0, 300)}` },
        { status: 500 },
      );
    }

    // Sanitiza cada entrada
    const safe: ParsedEntry[] = entries
      .filter((e) => e && typeof e.description === "string" && typeof e.amount === "number" && e.amount > 0)
      .map((e) => ({
        description: String(e.description).slice(0, 180),
        amount: Math.abs(Number(e.amount) || 0),
        kind: (["EXPENSE", "PIX_CREDIT", "INCOME"].includes(e.kind) ? e.kind : "EXPENSE") as ParsedEntry["kind"],
        installmentNumber: e.installmentNumber ? Number(e.installmentNumber) : undefined,
        installmentsTotal: e.installmentsTotal ? Math.min(48, Math.max(1, Number(e.installmentsTotal))) : 1,
        personName: e.personName ? String(e.personName).slice(0, 60) : null,
        cardHint: e.cardHint ? String(e.cardHint).slice(0, 60) : null,
        deferredToNext: Boolean(e.deferredToNext),
        splitMinePercent: typeof e.splitMinePercent === "number" ? Math.min(100, Math.max(0, e.splitMinePercent)) : 100,
        ownership: (["MINE", "THIRD", "SPLIT"].includes(e.ownership ?? "") ? e.ownership : "MINE") as ParsedEntry["ownership"],
        notes: e.notes ? String(e.notes).slice(0, 200) : "",
      }));

    return NextResponse.json<ImportTextResponse>({ ok: true, entries: safe, rawJson: cleaned });
  } catch (error) {
    console.error("[import-text]", error);
    return NextResponse.json<ImportTextResponse>(
      { ok: false, error: "Erro interno ao processar o texto." },
      { status: 500 },
    );
  }
}

