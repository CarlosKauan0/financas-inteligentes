import { prisma } from "@/lib/prisma";
import { getActiveMonthFor } from "@/lib/settings";
import { isValidMonthKey } from "@/lib/months";
import { requireUserApi } from "@/lib/session";
import { csvCell } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUserApi();
  if (!user) return Response.json({ error: "Não autenticado" }, { status: 401 });

  const url = new URL(request.url);
  const monthParam = url.searchParams.get("mes");
  const month = isValidMonthKey(monthParam) ? monthParam : await getActiveMonthFor(user.id);

  const installments = await prisma.installment.findMany({
    where: { referenceMonth: month, transaction: { userId: user.id } },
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
      .map(csvCell)
      .join(";"),
  );

  const csv = `\uFEFF${[header.map(csvCell).join(";"), ...rows].join("\r\n")}`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="financas-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
