/**
 * Testes de segurança do núcleo de autenticação e utilitários.
 * Executar: npm test
 */
import test from "node:test";
import assert from "node:assert/strict";

process.env.AUTH_SECRET = "test-secret-with-at-least-32-characters-long";

const auth = await import("../src/lib/auth");
const password = await import("../src/lib/password");
const security = await import("../src/lib/security");
const finance = await import("../src/lib/finance");
const months = await import("../src/lib/months");
const pluggy = await import("../src/lib/pluggy");

test("sessão: token válido preserva usuário e versão", async () => {
  const token = await auth.createSessionToken("user_abc123", 4);
  const payload = await auth.verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload?.userId, "user_abc123");
  assert.equal(payload?.sessionVersion, 4);
  assert.ok((payload?.expires ?? 0) > Date.now());
});

test("sessão: token adulterado é rejeitado", async () => {
  const token = await auth.createSessionToken("user_abc123", 0);
  const [v, id, ver, exp] = token.split(".");
  const forged = `${v}.${id}.${Number(ver) + 1}.${exp}.${token.split(".")[4]}`;
  assert.equal(await auth.verifySessionToken(forged), null);
  assert.equal(await auth.verifySessionToken(`${token}x`), null);
  assert.equal(await auth.verifySessionToken("v1.user.0.9999999999999.abc"), null);
  assert.equal(await auth.verifySessionToken(undefined), null);
});

test("sessão: token expirado é rejeitado", async () => {
  const token = await auth.createSessionToken("user_abc123", 0, -1);
  assert.equal(await auth.verifySessionToken(token), null);
});

test("sessão: segredo diferente invalida o token", async () => {
  const token = await auth.createSessionToken("user_abc123", 0);
  const original = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "another-secret-with-at-least-32-characters";
  const payload = await auth.verifySessionToken(token);
  process.env.AUTH_SECRET = original;
  assert.equal(payload, null);
});

test("senha: hash scrypt verifica corretamente", async () => {
  const stored = await password.hashPassword("SenhaForte123");
  assert.match(stored, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(await password.verifyPassword("SenhaForte123", stored), true);
  assert.equal(await password.verifyPassword("SenhaErrada123", stored), false);
  assert.equal(await password.verifyPassword("SenhaForte123", null), false);
  assert.equal(await password.verifyPassword("SenhaForte123", "md5$abc$def"), false);
});

test("senha: hashes diferentes para a mesma senha (salt aleatório)", async () => {
  const a = await password.hashPassword("SenhaForte123");
  const b = await password.hashPassword("SenhaForte123");
  assert.notEqual(a, b);
});

test("senha: política mínima", () => {
  assert.equal(password.validatePassword("curta1").ok, false);
  assert.equal(password.validatePassword("somenteletras").ok, false);
  assert.equal(password.validatePassword("12345678").ok, false);
  assert.equal(password.validatePassword("password").ok, false);
  assert.equal(password.validatePassword("SenhaBoa123").ok, true);
});

test("redirect seguro: apenas caminhos internos", () => {
  assert.equal(security.safeInternalPath("/config?ok=1"), "/config?ok=1");
  assert.equal(security.safeInternalPath("https://evil.example"), "/");
  assert.equal(security.safeInternalPath("//evil.example"), "/");
  assert.equal(security.safeInternalPath("/\\evil.example"), "/");
  assert.equal(security.safeInternalPath("/foo\r\nSet-Cookie: x"), "/");
  assert.equal(security.safeInternalPath(null, "/inbox"), "/inbox");
});

test("e-mail: normalização e validação", () => {
  assert.equal(security.normalizeEmail("  USER@Example.COM "), "user@example.com");
  assert.equal(security.normalizeEmail("invalido"), null);
  assert.equal(security.normalizeEmail("a@b"), null);
  assert.equal(security.normalizeEmail(""), null);
});

test("CSV: previne injeção de fórmula", () => {
  assert.equal(security.csvCell("=1+1"), "\"'=1+1\"");
  assert.equal(security.csvCell("+55 11"), "\"'+55 11\"");
  assert.equal(security.csvCell('aspas "x"'), '"aspas ""x"""');
});

test("origem: aceita ausência e rejeita origem externa", () => {
  const same = new Request("https://app.example/api", {
    headers: { origin: "https://app.example" },
  });
  const cross = new Request("https://app.example/api", {
    headers: { origin: "https://evil.example" },
  });
  const none = new Request("https://app.example/api");
  const crossFetchSite = new Request("https://app.example/api", {
    headers: { "sec-fetch-site": "cross-site" },
  });
  const crossReferer = new Request("https://app.example/api", {
    headers: { referer: "https://evil.example/form" },
  });
  assert.equal(security.isSameOrigin(same), true);
  assert.equal(security.isSameOrigin(cross), false);
  assert.equal(security.isSameOrigin(none), true);
  assert.equal(security.isSameOrigin(crossFetchSite), false);
  assert.equal(security.isSameOrigin(crossReferer), false);
});

test("safeEqual: compara strings de mesmo e diferente comprimento sem vazamento", () => {
  assert.equal(auth.safeEqual("segredo-forte-123", "segredo-forte-123"), true);
  assert.equal(auth.safeEqual("segredo-forte-123", "segredo-forte-124"), false);
  assert.equal(auth.safeEqual("curto", "segredo-muito-mais-longo"), false);
  assert.equal(auth.safeEqual("", ""), true);
});

test("finance: round2 é simétrico para valores positivos e negativos", () => {
  assert.equal(finance.round2(1.005), 1.01);
  assert.equal(finance.round2(-1.005), -1.01);
  assert.equal(finance.round2(-0), 0);
});

test("months: fuso America/Sao_Paulo e dia de fechamento de fatura", () => {
  // 2026-11-01T01:30:00Z corresponde a 31/10/2026 22:30 BRT -> mês 2026-10
  assert.equal(months.toMonthKey("2026-11-01T01:30:00.000Z"), "2026-10");
  // Compra no dia 28 de cartão que fecha dia 25 -> fatura do mês seguinte
  assert.equal(months.billingMonthForDate("2026-10-28", 25), "2026-11");
  // Compra no dia 24 de cartão que fecha dia 25 -> fatura do mês atual
  assert.equal(months.billingMonthForDate("2026-10-24", 25), "2026-10");
});

test("pluggy: reconhece cartões de crédito com type CREDIT + subtype CREDIT_CARD", () => {
  assert.equal(pluggy.isCreditCardAccount({ type: "CREDIT", subtype: "CREDIT_CARD" }), true);
  assert.equal(pluggy.isCreditCardAccount({ type: "CREDIT_CARD" }), true);
  assert.equal(pluggy.isCreditCardAccount({ type: "BANK", subtype: "CHECKING_ACCOUNT" }), false);
  assert.equal(pluggy.isCreditCardAccount({ type: "BANK", subtype: "SAVINGS_ACCOUNT" }), false);
});

test("app-handoff: ticket de retorno APK é válido, rejeita adulteração e expiração", async () => {
  const ticket = await auth.createAppHandoffTicket("user_abc123", 2);
  const payload = await auth.verifyAppHandoffTicket(ticket);
  assert.ok(payload);
  assert.equal(payload?.userId, "user_abc123");
  assert.equal(payload?.sessionVersion, 2);
  assert.equal(await auth.verifyAppHandoffTicket(`${ticket}x`), null);
  const expired = await auth.createAppHandoffTicket("user_abc123", 2, -1000);
  assert.equal(await auth.verifyAppHandoffTicket(expired), null);
});

test("dedup: identifica Posto Novo R$ 20 como possível duplicata de Gasolina R$ 20 sem falso positivo", async () => {
  const dedup = await import("../src/lib/dedup.ts");
  const confirmed = [
    {
      id: "inst_1",
      transactionId: "tx_manual_1",
      description: "Gasolina",
      amount: 20,
      cardId: "card_nubank",
      cardName: "NuBank",
      referenceMonth: "2026-12",
      ownerLabel: "Você",
      categoryName: "Transporte",
      source: "MANUAL",
    },
  ];
  const hit = dedup.findSuspectedDuplicate(
    {
      id: "tx_of_1",
      description: "Posto Novo",
      amount: 20,
      cardId: "card_nubank",
      cardName: "NuBank",
      firstReferenceMonth: "2026-12",
    },
    confirmed,
  );
  assert.ok(hit);
  assert.equal(hit?.confidence, "high");
  assert.equal(hit?.existingDescription, "Gasolina");

  const miss = dedup.findSuspectedDuplicate(
    {
      id: "tx_of_2",
      description: "Supermercado Pinheiro",
      amount: 21.56,
      cardId: "card_nubank",
      cardName: "NuBank",
      firstReferenceMonth: "2026-12",
    },
    confirmed,
  );
  assert.equal(miss, null);
});

test("pluggy: extrai parcelas e limpa sufixo PARC do título", () => {
  const picpay = pluggy.parsePluggyInstallment("JSC COMERCIO DPARC01/05");
  assert.equal(picpay.cleanTitle, "JSC COMERCIO");
  assert.equal(picpay.installmentNumber, 1);
  assert.equal(picpay.totalInstallments, 5);

  const amazon = pluggy.parsePluggyInstallment("AMAZONMKTPLC*TPARC05/05");
  assert.equal(amazon.cleanTitle, "AMAZONMKTPLC");
  assert.equal(amazon.installmentNumber, 5);
  assert.equal(amazon.totalInstallments, 5);

  const nubank = pluggy.parsePluggyInstallment("Fort Motos 9/10");
  assert.equal(nubank.cleanTitle, "Fort Motos");
  assert.equal(nubank.installmentNumber, 9);
  assert.equal(nubank.totalInstallments, 10);

  const single = pluggy.parsePluggyInstallment("Posto Novo");
  assert.equal(single.cleanTitle, "Posto Novo");
  assert.equal(single.installmentNumber, 1);
  assert.equal(single.totalInstallments, 1);
});
