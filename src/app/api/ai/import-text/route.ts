import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanDescription } from "@/lib/finance";
import type { ParsedEntry } from "@/lib/import-types";

export type { ParsedEntry };

export type ImportTextResponse =
  | { ok: true; entries: ParsedEntry[]; rawJson?: string; source?: "ai" | "fallback" }
  | { ok: false; error: string };

// ---------------------------------------------------------------- prompt

function buildPrompt(text: string, persons: string[], cards: string[]): string {
  return `Você é um parser de finanças pessoais brasileiro. Analise o texto abaixo e extraia CADA lançamento individual como JSON.

PESSOAS CADASTRADAS NO SISTEMA: ${persons.length ? persons.join(", ") : "(nenhuma)"}
CARTÕES CADASTRADOS NO SISTEMA: ${cards.length ? cards.join(", ") : "(nenhum)"}

REGRAS:
1. Cada item com "* " ou "•" ou "-" com valor em R$ é um lançamento separado.
2. Se o item aparece em "VALORES A RECEBER" sob uma pessoa (ex: 🟢 MÃE, JUNIOR, Raquel, etc.), é uma despesa com o campo "personName" sendo o nome da pessoa que deve (a quem vai cobrar). ownership = "THIRD".
3. Se o item aparece em "DESPESAS A PAGAR", é uma despesa. ownership = "MINE" (ou "SPLIT" se houver indicação de divisão).
4. Se contiver "pix no crédito" ou "pix no credito" ou "pix credito", kind = "PIX_CREDIT".
5. Se contiver "pensão" ou "receita" ou "salário", kind = "INCOME", ownership = "MINE".
6. Para parcelas como "(2 de 5)", installmentNumber=2 e installmentsTotal=5.
7. Se a seção diz "Somente no prox" ou "somente no próximo mês" ou similar, deferredToNext = true.
8. cardHint: o nome do cartão mais próximo acima do item no texto (PICPAY, NUBANK, RENNER, etc). Se não estiver sob nenhum cartão, cardHint = null.
9. amount é sempre o valor numérico do item em reais, float positivo (ex: 120.77).
10. splitMinePercent: 100 para MINE, 0 para THIRD, 50 para SPLIT.
11. personName deve ser exatamente o nome da pessoa (ex: "JUNIOR", "MÃE", "Raquel", "MICHELY").
12. Ignore linhas de total (ex: ⭐ TOTAL, RESUMO DO MÊS, SALDO).
13. Se estiver marcado como "(PAGO)", pode incluir nas notes "[JÁ PAGO]".
14. NUNCA inclua o nome da pessoa em parênteses no campo description (ex: coloque "Celular", e NUNCA "Celular (Mãe)"). O nome da pessoa vai EXCLUSIVAMENTE no campo "personName".
15. NUNCA inclua a numeração de parcelas no campo description (ex: coloque "Honda", e NUNCA "Honda (9 de 10)"). A numeração de parcelas vai EXCLUSIVAMENTE em installmentNumber e installmentsTotal.

Responda APENAS com um array JSON válido, sem markdown, sem código extra:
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
  let isDeferred = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Detecta seções
    if (/RECEBER/i.test(line)) {
      currentSection = "RECEBER";
      currentPerson = null;
      currentCard = null;
      continue;
    }
    if (/DESPESAS|PAGAR/i.test(line)) {
      currentSection = "PAGAR";
      currentPerson = null;
      currentCard = null;
      continue;
    }
    if (/somente no prox/i.test(line)) {
      isDeferred = true;
    }

    // Detecta pessoa: ex "🟢 JUNIOR:", "🟢 MÃE:", "🟢 Raquel:"
    const personMatch = line.match(/(?:🟢|👤|\b)([A-Za-zÀ-ÿ0-9_ -]+?)\s*:\s*(?:R\$)?/i);
    if (personMatch && currentSection === "RECEBER" && !line.startsWith("*") && !line.startsWith("-")) {
      const name = personMatch[1].replace(/🟢|👤/g, "").trim();
      if (name && !/TOTAL|VALORES/i.test(name)) {
        currentPerson = name;
      }
    }

    // Detecta cartão: ex "🔴 PICPAY", "🔴 NUBANK", "🔴 RENNER"
    const cardMatch = line.match(/(?:🔴|💳|\b)(PICPAY|NUBANK|RENNER|INTER|ITAU|BRADESCO|SANTANDER|C6|NEON)\b/i);
    if (cardMatch) {
      currentCard = cardMatch[1].toUpperCase();
    }

    // Detecta itens com valor: "* pix no crédito (2 de 2): R$ 37,50"
    const itemMatch =
      line.match(/^[*\-•]\s*(.+?):\s*(?:R\$\s*)?([\d.,]+)(.*)$/i) ||
      line.match(/^[*\-•]\s*(.+?)\s+R\$\s*([\d.,]+)(.*)$/i);

    if (itemMatch) {
      const rawDesc = itemMatch[1].trim();
      const rawAmount = itemMatch[2].replace(/\./g, "").replace(",", ".");
      const amount = Math.abs(parseFloat(rawAmount));
      const trailing = itemMatch[3] || "";

      if (amount > 0 && rawDesc && !/TOTAL|SALDO/i.test(rawDesc)) {
        // Detecta parcelas: "(2 de 2)", "(11 de 12)"
        const instMatch = rawDesc.match(/\((\d+)\s*de\s*(\d+)\)/i) || trailing.match(/\((\d+)\s*de\s*(\d+)\)/i);
        const installmentNumber = instMatch ? parseInt(instMatch[1], 10) : undefined;
        const installmentsTotal = instMatch ? parseInt(instMatch[2], 10) : 1;

        // Limpa a descrição removendo o indicador de parcela e nome da pessoa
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
          deferredToNext: isDeferred || /somente no prox/i.test(line),
          splitMinePercent: ownership === "MINE" ? 100 : 0,
          ownership,
          notes: /pago/i.test(line) ? "[JÁ PAGO]" : "",
        });
      }
    }
  }

  return entries;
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

    // Se não tiver chave de IA configurada, faz o parse local direto
    if (!key) {
      const localEntries = parseLocally(rawText);
      if (localEntries.length > 0) {
        return NextResponse.json<ImportTextResponse>({
          ok: true,
          entries: localEntries,
          source: "fallback",
        });
      }
      return NextResponse.json<ImportTextResponse>({
        ok: false,
        error: "GEMINI_API_KEY não configurada e nenhum lançamento pôde ser identificado pelo parser padrão.",
      }, { status: 500 });
    }

    // Busca pessoas e cartões para contextualizar o prompt
    const [persons, cards] = await Promise.all([
      prisma.person.findMany({ select: { name: true } }),
      prisma.card.findMany({ select: { name: true, id: true } }),
    ]);
    const personNames = persons.map((p) => p.name);
    const cardNames = cards.map((c) => c.name);

    const prompt = buildPrompt(rawText, personNames, cardNames);

    // Lista de modelos suportados em ordem de tentativa
    const configuredModel = process.env.GEMINI_MODEL;
    const candidateModels = [
      configuredModel,
      "gemini-2.5-flash",
      "gemini-1.5-flash",
      "gemini-1.5-pro",
    ].filter((m): m is string => Boolean(m && !m.includes("2.0-flash") && !m.includes("preview-05-20")));

    let rawJson = "";
    let lastError = "";

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25_000);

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

        if (res.ok) {
          const payload = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          rawJson = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
          if (rawJson) break; // Sucesso com esse modelo!
        } else {
          const detail = await res.text().catch(() => "");
          lastError = `Modelo ${model} HTTP ${res.status}: ${detail.slice(0, 160)}`;
          console.warn(`[AI Import] ${lastError}, tentando próximo modelo...`);
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      } finally {
        clearTimeout(timeout);
      }
    }

    // Se nenhum modelo da IA respondeu, aciona o parser local
    if (!rawJson) {
      console.warn("[AI Import] Todos os modelos falharam. Acionando fallback local...");
      const localEntries = parseLocally(rawText);
      if (localEntries.length > 0) {
        return NextResponse.json<ImportTextResponse>({
          ok: true,
          entries: localEntries,
          source: "fallback",
        });
      }
      return NextResponse.json<ImportTextResponse>({
        ok: false,
        error: `Não foi possível analisar com a IA (${lastError}). Tente novamente.`,
      }, { status: 500 });
    }

    // Limpa markdown caso o modelo coloque ```json ... ```
    const cleaned = rawJson.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

    let entries: ParsedEntry[];
    try {
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed)) throw new Error("Resposta não é array.");
      entries = parsed as ParsedEntry[];
    } catch {
      // Se a IA gerou JSON inválido, tenta o parser local antes de desistir
      const localEntries = parseLocally(rawText);
      if (localEntries.length > 0) {
        return NextResponse.json<ImportTextResponse>({
          ok: true,
          entries: localEntries,
          source: "fallback",
        });
      }
      return NextResponse.json<ImportTextResponse>(
        { ok: false, error: `IA retornou formato inválido. Tente novamente.` },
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

    return NextResponse.json<ImportTextResponse>({ ok: true, entries: safe, rawJson: cleaned, source: "ai" });
  } catch (error) {
    console.error("[import-text]", error);
    return NextResponse.json<ImportTextResponse>(
      { ok: false, error: "Erro interno ao processar o texto." },
      { status: 500 },
    );
  }
}
