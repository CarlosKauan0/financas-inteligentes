import { prisma } from "@/lib/prisma";
import { getActiveMonth } from "@/lib/queries";
import { isValidMonthKey } from "@/lib/months";

export const dynamic = "force-dynamic";

function cell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const monthParam = url.searchParams.get("mes");
  const month = isValidMonthKey(monthParam) ? monthParam : await getActiveMonth();

  const installments = await prisma.installment.findMany({
    where: { referenceMonth: month },
    include: {
      transaction: { include: { card: true, person: true, category: true } },
    },
    orderBy: { id: "asc" },
  });

  const header = [
    "mes",
    "cartao",
    "descricao",
    "tipo",
    "parcela",
    "total_parcelas",
    "valor_fatura",
    "minha_parte",
    "terceiro",
    "pessoa",
    "titularidade",
    "pago",
    "categoria",
    "recorrente",
  ];

  const rows = installments.map((item) =>
    [
      item.referenceMonth,
      item.transaction.card?.name ?? "avulso",
      item.transaction.description,
      item.transaction.kind,
      item.number,
      item.total,
      item.amount.toFixed(2).replace(".", ","),
      item.mineAmount.toFixed(2).replace(".", ","),
      item.thirdAmount.toFixed(2).replace(".", ","),
      item.transaction.person?.name ?? "",
      item.transaction.ownership,
      item.paid ? "sim" : "nao",
      item.transaction.category?.name ?? "",
      item.transaction.recurring ? "sim" : "nao",
    ]
      .map(cell)
      .join(";"),
  );

  const csv = `\uFEFF${[header.map(cell).join(";"), ...rows].join("\r\n")}`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="financas-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
