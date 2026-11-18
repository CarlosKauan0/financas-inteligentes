import { brl, type Insight, type MonthSummary, type ProjectionPoint } from "./finance";

type AiResult = { text: string; provider: "gemini" | "openai" };

export function aiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

async function callGemini(prompt: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  // Lista de modelos suportados com fallback automático
  const configured = process.env.GEMINI_MODEL;
  const models = [
    configured,
    "gemini-2.5-flash",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
  ].filter((m): m is string => Boolean(m && !m.includes("2.0-flash") && !m.includes("preview-05-20")));

  for (const model of models) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
          }),
          signal: controller.signal,
          cache: "no-store",
        },
      );
      if (response.ok) {
        const payload = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("");
        if (text) return text;
      }
      // Se for 404 (modelo não existe), tenta o próximo candidato
      if (response.status === 404) {
        console.warn(`[AI] Modelo ${model} retornou 404, tentando próximo...`);
        continue;
      }
    } catch (err) {
      console.warn(`[AI] Erro ao chamar modelo ${model}:`, err);
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

async function callOpenAI(prompt: string): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const rawModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const model = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : "gpt-4o-mini";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content:
              "Você é um consultor financeiro pessoal brasileiro, direto, prático e empático. Nunca invente dados; use apenas os números fornecidos.",
          },
          { role: "user", content: prompt },
        ],
      }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return payload.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function askAI(prompt: string): Promise<AiResult | null> {
  if (process.env.GEMINI_API_KEY) {
    const text = await callGemini(prompt);
    if (text) return { text, provider: "gemini" };
  }
  if (process.env.OPENAI_API_KEY) {
    const text = await callOpenAI(prompt);
    if (text) return { text, provider: "openai" };
  }
  return null;
}

export function buildInsightsPrompt(
  summary: MonthSummary,
  projection: ProjectionPoint[],
  insights: Insight[],
  safetyMargin: number,
): string {
  const nextMonths = projection
    .slice(0, 6)
    .map(
      (point) =>
        `${point.label}: fatura ${brl(point.faturaTotal)}, minha parte ${brl(
          point.minhaParte,
        )}, terceiros ${brl(point.terceiros)}, livre ${brl(point.freeCash)}, ${point.endingCount} parcelas terminando`,
    )
    .join("\n");

  return `Analise a saúde financeira do mês de ${summary.monthName} e entregue no máximo 5 recomendações práticas em português do Brasil.

DADOS DO MÊS:
- Renda: ${brl(summary.incomeBaseline)}
- Faturas brutas: ${brl(summary.faturaTotal)}
- Minha parte nos cartões: ${brl(summary.minhaParteCartoes)}
- Gastos avulsos: ${brl(summary.avulsosTotal)} (minha parte ${brl(summary.minhaParteAvulsos)})
- A receber de terceiros: ${brl(summary.aReceberTotal)} (pago ${brl(summary.aReceberPago)}, pendente ${brl(summary.aReceberPendente)})
- Saldo projetado se todos pagarem: ${brl(summary.saldoProjetado)}
- Exposição a terceiros: ${summary.thirdRiskPercent.toFixed(1)}% da renda
- Margem de segurança configurada: ${safetyMargin.toFixed(0)}%

PROJEÇÃO:
${nextMonths}

ALERTAS JÁ CALCULADOS:
${insights.map((insight) => `- ${insight.title}: ${insight.body}`).join("\n")}

Regras:
- Seja específico com valores em reais.
- Destaque risco de terceiros e vazamentos pequenos recorrentes.
- Sugira no máximo 3 ações concretas para este mês e 1 para o próximo.
- Texto curto, sem tabelas, sem markdown pesado.`;
}

export function fallbackInsightsText(
  summary: MonthSummary,
  insights: Insight[],
  safetyMargin: number,
): string {
  const lines: string[] = [];
  lines.push(`Resumo de ${summary.monthName}`);
  lines.push(
    `Renda ${brl(summary.incomeBaseline)} · sua parte ${brl(
      summary.minhaParteTotal,
    )} · saldo projetado ${brl(summary.saldoProjetado)}.`,
  );
  lines.push(
    `Terceiros: ${brl(summary.aReceberTotal)} a receber (${brl(
      summary.aReceberPendente,
    )} pendente) — ${summary.thirdRiskPercent.toFixed(0)}% da renda.`,
  );
  lines.push("");
  lines.push("Prioridades:");
  for (const insight of insights.slice(0, 5)) {
    lines.push(`${insight.emoji} ${insight.title}: ${insight.body}`);
  }
  lines.push("");
  lines.push(
    `Reserva de segurança alvo (${safetyMargin.toFixed(
      0,
    )}%): ${brl((summary.incomeBaseline * safetyMargin) / 100)}.`,
  );
  lines.push(
    "Dica: mantenha a parte de terceiros abaixo de 20% da renda e cobre os pendentes antes de assumir novas parcelas.",
  );
  return lines.join("\n");
}
