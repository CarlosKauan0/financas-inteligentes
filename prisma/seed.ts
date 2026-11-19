/**
 * Seed de demonstração — dados reais de exemplo do briefing.
 * Rode: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { buildPlan } from "../src/lib/finance";

const prisma = new PrismaClient();

const pad = (n: number) => String(n).padStart(2, "0");

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function addMonths(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

// Fatura de referência: compras de novembro vencem na fatura de dezembro
const CURRENT = process.env.SEED_MONTH || addMonths(monthKey(new Date()), 1);

async function main() {
  console.log("🧹 Limpando dados antigos...");
  await prisma.pluggyConnection.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.installment.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.monthlyCycle.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.category.deleteMany();
  await prisma.person.deleteMany();
  await prisma.card.deleteMany();
  await prisma.userProfile.deleteMany();

  console.log("👤 Usuário de demonstração...");
  const user = await prisma.user.upsert({
    where: { email: "dev@local" },
    update: { name: "Carlos" },
    create: { email: "dev@local", name: "Carlos", emailVerified: true },
  });

  console.log("👤 Perfil...");
  await prisma.userProfile.create({
    data: {
      userId: user.id,
      name: "Carlos",
      pixKey: "carlos@exemplo.com",
      monthlyIncome: 3200,
      safetyMargin: 20,
      whatsapp: "",
    },
  });

  console.log("🟢 Pessoas...");
  const [mae, junior, raquel, pai, michely] = await Promise.all([
    prisma.person.create({ data: { userId: user.id, name: "Mãe", emoji: "🟢", color: "#34d399", kind: "THIRD" } }),
    prisma.person.create({ data: { userId: user.id, name: "Junior", emoji: "🟢", color: "#38bdf8", kind: "THIRD" } }),
    prisma.person.create({ data: { userId: user.id, name: "Raquel", emoji: "🟢", color: "#f472b6", kind: "THIRD" } }),
    prisma.person.create({ data: { userId: user.id, name: "Pai", emoji: "🟢", color: "#fbbf24", kind: "RECURRING" } }),
    prisma.person.create({ data: { userId: user.id, name: "Michely", emoji: "🟢", color: "#a78bfa", kind: "THIRD" } }),
  ]);

  console.log("💳 Cartões...");
  const [picpay, nubank, renner] = await Promise.all([
    prisma.card.create({
      data: {
        userId: user.id,
        name: "PicPay",
        issuer: "PicPay",
        emoji: "🔴",
        color: "#f87171",
        limitAmount: 1800,
        closingDay: 22,
        dueDay: 1,
      },
    }),
    prisma.card.create({
      data: {
        userId: user.id,
        name: "Nubank",
        issuer: "Nu Pagamentos",
        emoji: "🔴",
        color: "#a855f7",
        limitAmount: 5000,
        closingDay: 28,
        dueDay: 8,
      },
    }),
    prisma.card.create({
      data: {
        userId: user.id,
        name: "Renner",
        issuer: "Realize",
        emoji: "🔴",
        color: "#fb7185",
        limitAmount: 1200,
        closingDay: 18,
        dueDay: 1,
      },
    }),
  ]);

  console.log("🏷️ Categorias...");
  const categoryData: Record<string, { name: string; emoji: string; color: string }> = {
    renda: { name: "Renda", emoji: "💵", color: "#34d399" },
    mercado: { name: "Alimentação", emoji: "🍔", color: "#fbbf24" },
    assinaturas: { name: "Assinaturas", emoji: "📺", color: "#a78bfa" },
    saude: { name: "Saúde", emoji: "💊", color: "#fb7185" },
    transporte: { name: "Transporte", emoji: "🚗", color: "#38bdf8" },
    compras: { name: "Compras", emoji: "🛍️", color: "#f472b6" },
    pet: { name: "Pet", emoji: "🐾", color: "#f59e0b" },
    academia: { name: "Academia", emoji: "🏋️", color: "#34d399" },
    presentes: { name: "Presentes", emoji: "🎁", color: "#c084fc" },
    outros: { name: "Outros", emoji: "📦", color: "#94a3b8" },
  };
  const categories: Record<string, string> = {};
  for (const [key, value] of Object.entries(categoryData)) {
    const created = await prisma.category.create({ data: value });
    categories[key] = created.id;
  }

  type SeedTx = {
    description: string;
    kind?: string;
    amount: number;
    cardId?: string | null;
    personId?: string | null;
    categoryId?: string | null;
    ownership?: string;
    splitMinePercent?: number;
    installments?: number;
    firstMonth?: string;
    recurring?: boolean;
    deferredToNext?: boolean;
    status?: string;
    source?: string;
    notes?: string;
  };

  async function addTransaction(input: SeedTx) {
    const {
      description,
      kind = "EXPENSE",
      amount,
      cardId = null,
      personId = null,
      categoryId = null,
      ownership = "MINE",
      splitMinePercent = 50,
      installments = 1,
      firstMonth = CURRENT,
      recurring = false,
      deferredToNext = false,
      status = "CONFIRMED",
      source = "MANUAL",
      notes,
    } = input;

    const total = kind === "INCOME" ? 1 : installments;
    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        description,
        kind,
        amount,
        purchaseDate: new Date(),
        firstReferenceMonth: firstMonth,
        installmentsTotal: total,
        ownership,
        splitMinePercent,
        cardId,
        personId,
        categoryId,
        source,
        status,
        recurring,
        deferredToNext,
        notes: notes ?? null,
      },
    });

    if (status === "PENDING_TRIAGE") return transaction;

    const plan = buildPlan({
      amount,
      installmentsTotal: total,
      ownership,
      splitMinePercent,
      firstReferenceMonth: firstMonth,
    });

    await prisma.installment.createMany({
      data: plan.map((item) => ({ transactionId: transaction.id, ...item })),
    });

    return transaction;
  }

  console.log("💵 Receitas (salário + pensão histórica)...");
  // Salário de meses anteriores (não recorrente, só histórico).
  for (let i = 5; i >= 1; i -= 1) {
    const month = addMonths(CURRENT, -i);
    await addTransaction({
      description: "Salário",
      kind: "INCOME",
      amount: 3200,
      categoryId: categories.renda,
      firstMonth: month,
    });
    await addTransaction({
      description: "Pai - Pensão",
      kind: "INCOME",
      amount: 325,
      personId: pai.id,
      ownership: "THIRD",
      categoryId: categories.renda,
      firstMonth: month,
    });
  }
  await addTransaction({
    description: "Salário",
    kind: "INCOME",
    amount: 3200,
    categoryId: categories.renda,
    recurring: true,
  });
  const pensao = await addTransaction({
    description: "Pai - Pensão",
    kind: "INCOME",
    amount: 325,
    personId: pai.id,
    ownership: "THIRD",
    categoryId: categories.renda,
    recurring: true,
    notes: "Receita recorrente fixa recebida do Pai.",
  });

  console.log("🛒 Gastos do usuário...");
  await addTransaction({
    description: "Ração",
    amount: 160,
    installments: 5,
    firstMonth: addMonths(CURRENT, -4),
    cardId: picpay.id,
    categoryId: categories.pet,
    notes: "Ração parcelada no PicPay.",
  });
  await addTransaction({
    description: "Compra Shopee",
    amount: 75,
    installments: 6,
    firstMonth: addMonths(CURRENT, -5),
    cardId: picpay.id,
    categoryId: categories.compras,
  });
  await addTransaction({
    description: "Academia",
    amount: 1200,
    installments: 10,
    firstMonth: addMonths(CURRENT, -6),
    cardId: nubank.id,
    categoryId: categories.academia,
    notes: "Mensalidade da academia (7 de 10).",
  });
  await addTransaction({
    description: "Bola",
    amount: 45,
    installments: 3,
    firstMonth: addMonths(CURRENT, -2),
    cardId: nubank.id,
    categoryId: categories.compras,
  });
  await addTransaction({
    description: "Kit camisetas",
    amount: 200,
    installments: 4,
    firstMonth: addMonths(CURRENT, -1),
    cardId: renner.id,
    categoryId: categories.compras,
  });
  await addTransaction({
    description: "Calzone",
    amount: 42.9,
    cardId: nubank.id,
    categoryId: categories.mercado,
  });
  await addTransaction({
    description: "Estacionamento",
    amount: 12,
    cardId: picpay.id,
    categoryId: categories.transporte,
  });
  await addTransaction({
    description: "Real Debrid",
    amount: 19.9,
    cardId: nubank.id,
    categoryId: categories.assinaturas,
    recurring: true,
    notes: "Assinatura recorrente — auto-tag sugerido.",
  });
  await addTransaction({
    description: "Lourem - ingresso",
    amount: 17,
    categoryId: categories.outros,
    notes: "Dívida avulsa fora do cartão.",
  });

  console.log("👥 Gastos de terceiros e divisões...");
  const celular = await addTransaction({
    description: "Celular",
    amount: 1650,
    installments: 12,
    firstMonth: addMonths(CURRENT, -10),
    cardId: nubank.id,
    personId: junior.id,
    ownership: "THIRD",
    categoryId: categories.compras,
    notes: "Celular do Junior — 11 de 12 neste mês.",
  });
  const mercado = await addTransaction({
    description: "Mercado",
    amount: 240,
    installments: 3,
    firstMonth: addMonths(CURRENT, -1),
    cardId: picpay.id,
    personId: mae.id,
    ownership: "THIRD",
    categoryId: categories.mercado,
  });
  await addTransaction({
    description: "Curso de inglês",
    amount: 1080,
    installments: 6,
    firstMonth: addMonths(CURRENT, -1),
    cardId: nubank.id,
    personId: mae.id,
    ownership: "THIRD",
    categoryId: categories.outros,
  });
  await addTransaction({
    description: "Pix no crédito",
    kind: "PIX_CREDIT",
    amount: 241.54,
    installments: 2,
    cardId: picpay.id,
    personId: junior.id,
    ownership: "THIRD",
    categoryId: categories.outros,
    notes: "Pix parcelado no crédito com taxas embutidas — 120,77/mês.",
  });
  await addTransaction({
    description: "Fralda",
    amount: 36.99,
    cardId: nubank.id,
    personId: michely.id,
    ownership: "THIRD",
    categoryId: categories.saude,
  });
  await addTransaction({
    description: "Presente",
    amount: 120,
    installments: 2,
    cardId: nubank.id,
    personId: michely.id,
    ownership: "SPLIT",
    splitMinePercent: 50,
    categoryId: categories.presentes,
    notes: "Presente dividido 50/50 com a Michely.",
  });
  await addTransaction({
    description: "Remédio",
    amount: 45,
    personId: raquel.id,
    ownership: "THIRD",
    categoryId: categories.saude,
    notes: "Despesa avulsa — Raquel reembolsa.",
  });
  await addTransaction({
    description: "Sandália",
    amount: 150,
    installments: 3,
    cardId: renner.id,
    personId: raquel.id,
    ownership: "THIRD",
    categoryId: categories.compras,
  });

  console.log("⏳ Retido para o próximo mês...");
  await addTransaction({
    description: "Tênis (retido)",
    amount: 37.5,
    cardId: picpay.id,
    categoryId: categories.compras,
    firstMonth: addMonths(CURRENT, 1),
    deferredToNext: true,
    notes: "Somente no próximo mês.",
  });

  console.log("📥 Fila de triagem...");
  await addTransaction({
    description: "iFood",
    amount: 58.7,
    cardId: picpay.id,
    categoryId: categories.mercado,
    status: "PENDING_TRIAGE",
    source: "OPEN_FINANCE",
    notes: "Capturado automaticamente — aguardando triagem.",
  });
  await addTransaction({
    description: "Pix no crédito — Mãe",
    kind: "PIX_CREDIT",
    amount: 90,
    cardId: picpay.id,
    categoryId: categories.outros,
    status: "PENDING_TRIAGE",
    source: "OPEN_FINANCE",
  });
  await addTransaction({
    description: "Farmácia",
    amount: 24.9,
    cardId: nubank.id,
    categoryId: categories.saude,
    status: "PENDING_TRIAGE",
    source: "OPEN_FINANCE",
  });

  console.log("✅ Baixas de meses anteriores...");
  await prisma.installment.updateMany({
    where: { referenceMonth: { lt: CURRENT }, thirdAmount: { gt: 0 } },
    data: { paid: true },
  });
  // Pensão histórica já recebida
  await prisma.installment.updateMany({
    where: {
      referenceMonth: { lt: CURRENT },
      transaction: { kind: "INCOME", ownership: "THIRD" },
    },
    data: { paid: true },
  });
  // Mercado da Mãe já pago neste mês (demonstra o status "PAGO")
  await prisma.installment.updateMany({
    where: {
      referenceMonth: CURRENT,
      transactionId: mercado.id,
    },
    data: { paid: true },
  });

  console.log("📅 Ciclos mensais...");
  await prisma.monthlyCycle.createMany({
    data: [
      { userId: user.id, month: addMonths(CURRENT, -1), status: "CLOSED", closedAt: new Date() },
      { userId: user.id, month: CURRENT, status: "OPEN" },
    ],
  });
  await prisma.setting.createMany({
    data: [
      { key: `${user.id}:activeMonth`, value: CURRENT, userId: user.id },
      { key: `${user.id}:seedVersion`, value: "1.0.0", userId: user.id },
    ],
  });
  await prisma.auditLog.create({
    data: { userId: user.id, action: "SEED", detail: `Dados de demonstração criados para ${CURRENT}` },
  });

  // Resumo rápido no console
  const installments = await prisma.installment.findMany({
    where: { referenceMonth: CURRENT },
    include: { transaction: { select: { kind: true } } },
  });
  const fatura = installments
    .filter((i) => i.transaction.kind !== "INCOME")
    .reduce((acc, i) => acc + i.amount, 0);
  const minhaParte = installments
    .filter((i) => i.transaction.kind !== "INCOME")
    .reduce((acc, i) => acc + i.mineAmount, 0);
  const aReceber = installments.reduce((acc, i) => acc + i.thirdAmount, 0);

  console.log("");
  console.log("🎉 Seed concluído!");
  console.log(`   Mês ativo:        ${CURRENT}`);
  console.log(`   Faturas brutas:   R$ ${fatura.toFixed(2)}`);
  console.log(`   Sua parte:        R$ ${minhaParte.toFixed(2)}`);
  console.log(`   A receber:        R$ ${aReceber.toFixed(2)}`);
  console.log(`   Transações:       ${await prisma.transaction.count()}`);
  console.log(`   Parcelas:         ${await prisma.installment.count()}`);
  console.log("");
  console.log(`   Pensão (Pai):     ${pensao.description}`);
  console.log(`   Celular (Junior): ${celular.description} 11/12`);
  void raquel;
}

main()
  .catch((error) => {
    console.error("❌ Erro no seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
