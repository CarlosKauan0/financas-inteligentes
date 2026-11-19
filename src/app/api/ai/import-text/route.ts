import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanDescription } from "@/lib/finance";
import type { ParsedEntry } from "@/lib/import-types";
import { requireUserApi } from "@/lib/session";
import { isSameOrigin } from "@/lib/security";

export type { ParsedEntry };

export type ImportTextResponse =
  | { ok: true; entries: ParsedEntry[]; rawJson?: string; source?: "ai" | "fallback" }
  | { ok: false; error: string };

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// ---------------------------------------------------------------- prompt

function buildPrompt(text: string, persons: string[], cards: string[]): string {
  return `Você é um parser de finanças pessoais brasileiro. Analise o texto abaixo e extraia CADA lançamento individual como JSON.

PESSOAS CADASTRADAS NO SISTEMA: ${persons.length ? persons.join(", ") : "(nenhuma)"}
CARTÕES CADASTRADOS NO SISTEMA: ${cards.length ? cards.join(", ") : "(nenhum)"}

REGRAS:
1. Cada item com "* ", "•", "-" ou valor em R$ é um lançamento separado.
2. Se o item aparece em "VALORES A RECEBER" sob uma pessoa, é uma despesa com "personName" sendo o nome de quem deve. ownership = "THIRD".
3. Se o item aparece em "DESPESAS A PAGAR", é despesa. ownership = "MINE" (ou "SPLIT" se houver divisão).
4. "pix no crédito" ou "pix crédito" => kind = "PIX_CREDIT".
5. "pensão", "receita" ou "salário" => kind = "INCOME", ownership = "MINE".
6. Parcelas como "(2 de 5)" => installmentNumber=2 e installmentsTotal=5.
7. Seção "Somente no próximo mês" => deferredToNext = true.
8. cardHint: nome do cartão mais próximo acima do item. Se não houver, null.
9. amount é o valor numérico positivo em reais (ex.: 120.77).
10. splitMinePercent: 100 para MINE, 0 para THIRD, 50 para SPLIT.
11. Ignore linhas de total (TOTAL, RESUMO DO MÊS, SALDO).
12. Se estiver marcado "(PAGO)", inclua notes "[JÁ PAGO]".
13. NUNCA inclua o nome da pessoa entre parênteses na description; use personName.
14. NUNCA inclua numeração de parcelas na description; use installmentNumber/installmentsTotal.

Responda APENAS com um array JSON válido, sem markdown:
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

// ---------------------------------------------------------------- parser local (fallback)

function parseLocally(text: string): ParsedEntry[] {
  const lines = text.split("\n");
  const entries: ParsedEntry[] = [];

  let currentSection: "RECEBER" | "PAGAR" = "PAGAR";
  let currentPerson: string | null = null;
  let currentCard: string | null = null;
  let deferredSection = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/a\s*receber|valores\s*a\s*receber|receber/i.test(line) && line.length < 60) {
      currentSection = "RECEBER";
      currentPerson = null;
      currentCard = null;
      deferredSection = false;
      continue;
    }
    if (/despesas|a\s*pagar|pagamentos/i.test(line) && line.length < 60) {
      currentSection = "PAGAR";
      currentPerson = null;
      currentCard = null;
      deferredSection = false;
      continue;
    }
    if (/somente\s+no\s+pr[óo]ximo|pr[óo]ximo\s+m[êe]s/i.test(line)) {
      deferredSection = true;
    }

    // Pessoa: "• JUNIOR:" / "MÃE:" em seção de recebíveis
    const personMatch = line.match(/^[^\wÀ-ÿ]*([A-Za-zÀ-ÿ0-9_ -]{2,40})\s*:\s*(?:R\$)?/);
    if (personMatch && currentSection === "RECEBER" && !/^[*\-•]/.test(line)) {
      const name = personMatch[1]!.replace(/[•*]/g, "").trim();
      if (name && !/total|valores|resumo/i.test(name)) currentPerson = name;
    }

    const cardMatch = line.match(/\b(PICPAY|NUBANK|RENNER|INTER|ITA[ÚU]|BRADESCO|SANTANDER|C6|NEON|MERCADO\s*PAGO|CAIXA)\b/i);
    if (cardMatch) currentCard = cardMatch[1]!.toUpperCase();

    const itemMatch =
      line.match(/^[*\-•]\s*(.+?):\s*(?:R\$\s*)?([\d.,]+)(.*)$/i) ||
      line.match(/^[*\-•]\s*(.+?)\s+R\$\s*([\d.,]+)(.*)$/i);

    if (!itemMatch) continue;

    const rawDesc = itemMatch[1]!.trim();
    const rawAmount = itemMatch[2]!.replace(/\./g, "").replace(",", ".");
    const amount = Math.abs(parseFloat(rawAmount));
    const trailing = itemMatch[3] || "";

    if (!(amount > 0) || !rawDesc || /total|saldo|resumo/i.test(rawDesc)) continue;

    const installMatch = rawDesc.match(/\((\d+)\s*de\s*(\d+)\)/i) || trailing.match(/\((\d+)\s*de\s*(\d+)\)/i);
    const installmentNumber = installMatch ? parseInt(installMatch[1]!, 10) : undefined;
    const installmentsTotal = installMatch ? parseInt(installMatch[2]!, 10) : 1;

    const cleanDesc = cleanDescription(rawDesc, currentPerson);
    const isPix = /pix/i.test(cleanDesc);
    const isIncome = /pens[ãa]o|sal[áa]rio|receita/i.test(cleanDesc);
    const kind = isIncome ? "INCOME" : isPix ? "PIX_CREDIT" : "EXPENSE";
    const ownership = currentSection === "RECEBER" && currentPerson ? "THIRD" : "MINE";

    entries.push({
      description: cleanDesc || "Lançamento",
      amount,
      kind,
      installmentNumber,
      installmentsTotal: isIncome ? 1 : installmentsTotal,
      personName: currentSection === "RECEBER" ? currentPerson : null,
      cardHint: currentSection === "PAGAR" ? currentCard : null,
      deferredToNext: deferredSection || /somente\s+no\s+pr[óo]ximo/i.test(line),
      splitMinePercent: ownership === "MINE" ? 100 : 0,
      ownership,
      notes: /pago/i.test(line) ? "[JÁ PAGO]" : "",
    });
  }

  return entries;
}

// ---------------------------------------------------------------- handler

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await requireUserApi();
  if (!user) return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  if (!isSameOrigin(request)) return NextResponse.json({ ok: false, error: "Origem inválida." }, { status: 403 });

  try {
    const body = (await request.json().catch(() => ({}))) as { text?: string };
    const rawText = (body.text ?? "").trim();
    if (!rawText) {
      return NextResponse.json<ImportTextResponse>({ ok: false, error: "Texto vazio." }, { status: 400 });
    }
    if (rawText.length > 8000) {
      return NextResponse.json<ImportTextResponse>(
        { ok: false, error: "Texto muito longo (máx. 8000 caracteres)." },
        { status: 400 },
      );
    }

    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      const localEntries = parseLocally(rawText);
      if (localEntries.length > 0) {
        return NextResponse.json<ImportTextResponse>({ ok: true, entries: localEntries, source: "fallback" });
      }
      return NextResponse.json<ImportTextResponse>(
        { ok: false, error: "IA não configurada e nenhum lançamento identificado pelo parser local." },
        { status: 422 },
      );
    }

    const [persons, cards] = await Promise.all([
      prisma.person.findMany({ where: { userId: user.id, active: true }, select: { name: true } }),
      prisma.card.findMany({ where: { userId: user.id, active: true }, select: { name: true } }),
    ]);

    const prompt = buildPrompt(rawText, persons.map((p) => p.name), cards.map((c) => c.name));
    const configuredModel = process.env.GEMINI_MODEL;
    const candidateModels = [configuredModel, "gemini-2.5-flash", "gemini-1.5-flash", "gemini-1.5-pro"].filter(
      (model): model is string => Boolean(model && !model.includes("2.0-flash") && !model.includes("preview-05-20")),
    );

    let rawJson = "";
    let lastError = "";

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25_000);
      try {
        const response = await fetch(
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
        if (response.ok) {
          const payload = (await response.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          rawJson = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
          if (rawJson) break;
        } else {
          lastError = `Modelo ${model} HTTP ${response.status}`;
        }
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      } finally {
        clearTimeout(timeout);
      }
    }

    if (!rawJson) {
      const localEntries = parseLocally(rawText);
      if (localEntries.length > 0) {
        return NextResponse.json<ImportTextResponse>({ ok: true, entries: localEntries, source: "fallback" });
      }
      return NextResponse.json<ImportTextResponse>(
        { ok: false, error: `Não foi possível analisar com a IA (${lastError || "sem resposta"}).` },
        { status: 502 },
      );
    }

    const cleaned = rawJson.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const localEntries = parseLocally(rawText);
      if (localEntries.length > 0) {
        return NextResponse.json<ImportTextResponse>({ ok: true, entries: localEntries, source: "fallback" });
      }
      return NextResponse.json<ImportTextResponse>(
        { ok: false, error: "A IA retornou formato inválido." },
        { status: 502 },
      );
    }
    if (!Array.isArray(parsed)) {
      return NextResponse.json<ImportTextResponse>({ ok: false, error: "A IA retornou formato inválido." }, { status: 502 });
    }

    const safe: ParsedEntry[] = (parsed as ParsedEntry[])
      .filter((entry) => entry && typeof entry.description === "string" && typeof entry.amount === "number" && entry.amount > 0)
      .slice(0, 200)
      .map((entry) => ({
        description: String(entry.description).slice(0, 180),
        amount: Math.abs(Number(entry.amount) || 0),
        kind: (["EXPENSE", "PIX_CREDIT", "INCOME"].includes(entry.kind) ? entry.kind : "EXPENSE") as ParsedEntry["kind"],
        installmentNumber: entry.installmentNumber ? Number(entry.installmentNumber) : undefined,
        installmentsTotal: entry.installmentsTotal ? Math.min(48, Math.max(1, Number(entry.installmentsTotal))) : 1,
        personName: entry.personName ? String(entry.personName).slice(0, 60) : null,
        cardHint: entry.cardHint ? String(entry.cardHint).slice(0, 60) : null,
        deferredToNext: Boolean(entry.deferredToNext),
        splitMinePercent:
          typeof entry.splitMinePercent === "number" ? Math.min(100, Math.max(0, entry.splitMinePercent)) : 100,
        ownership: (["MINE", "THIRD", "SPLIT"].includes(entry.ownership ?? "") ? entry.ownership : "MINE") as ParsedEntry["ownership"],
        notes: entry.notes ? String(entry.notes).slice(0, 200) : "",
      }));

    return NextResponse.json<ImportTextResponse>({ ok: true, entries: safe, rawJson: cleaned, source: "ai" });
  } catch (error) {
    console.error("[import-text]", error);
    return NextResponse.json<ImportTextResponse>({ ok: false, error: "Erro interno ao processar o texto." }, { status: 500 });
  }
}
