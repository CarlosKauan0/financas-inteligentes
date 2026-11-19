import Link from "next/link";
import AppShell from "@/components/AppShell";
import ConfigTabs, { type ConfigTabId } from "@/components/ConfigTabs";
import { SubmitButton } from "@/components/forms";
import PluggyPanel from "@/components/PluggyPanel";
import ThemeStudio from "@/components/ThemeStudio";
import { Badge, SectionTitle } from "@/components/ui";
import { IconAlert, IconCheck } from "@/components/Icons";
import { brl } from "@/lib/finance";
import { formatDateBR, monthLabel } from "@/lib/months";
import { getSettingsData } from "@/lib/queries";
import {
  createCardAction,
  createPersonAction,
  deleteCardAction,
  seedCategoriesAction,
  setActiveMonthAction,
  togglePersonActiveAction,
  updateCardAction,
  updatePersonAction,
  updateProfileAction,
} from "@/lib/actions";
import {
  changePasswordAction,
  logoutAction,
  logoutAllAction,
  updateAccountAction,
} from "@/lib/auth-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ajustes" };

function inferInitialTab(ok?: string): ConfigTabId {
  if (!ok) return "aparencia";
  if (
    ok.includes("cartao") ||
    ok.includes("pessoa") ||
    ok.includes("categoria")
  ) {
    return "organizacao";
  }
  if (ok.includes("perfil") || ok.includes("conta") || ok.includes("senha")) {
    return "conta";
  }
  if (ok.includes("mes")) {
    return "sistema";
  }
  return "aparencia";
}

export default async function ConfigPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  const params = await searchParams;
  const data = await getSettingsData();
  const activeMonthSetting = data.settings.find((setting) => setting.key === "activeMonth");
  const lastRollover = data.settings.find((setting) => setting.key === "lastRollover");
  const activeMonthValue =
    activeMonthSetting && /^\d{4}-\d{2}$/.test(activeMonthSetting.value)
      ? activeMonthSetting.value
      : "";
  const pluggyConfigured = Boolean(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET);

  const accountSection = (
    <>
      <section className="panel panel-pad">
        <SectionTitle emoji="👤" title="Perfil financeiro" />
        <form action={updateProfileAction} className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="label">Seu nome</span>
            <input name="name" defaultValue={data.profile.name} className="input" />
          </label>
          <label>
            <span className="label">Chave Pix</span>
            <input
              name="pixKey"
              defaultValue={data.profile.pixKey ?? ""}
              placeholder="e-mail, telefone ou aleatória"
              className="input"
            />
          </label>
          <label>
            <span className="label">Renda mensal (R$)</span>
            <input
              name="monthlyIncome"
              type="text"
              inputMode="decimal"
              defaultValue={
                data.profile.monthlyIncome > 0
                  ? data.profile.monthlyIncome.toFixed(2).replace(".", ",")
                  : ""
              }
              placeholder="0,00"
              className="input font-mono"
            />
          </label>
          <label>
            <span className="label">Margem de segurança (%)</span>
            <input
              name="safetyMargin"
              type="number"
              step="1"
              min={0}
              max={90}
              defaultValue={data.profile.safetyMargin}
              className="input"
            />
          </label>
          <label className="sm:col-span-2">
            <span className="label">WhatsApp (opcional)</span>
            <input
              name="whatsapp"
              defaultValue={data.profile.whatsapp ?? ""}
              placeholder="+55 11 90000-0000"
              className="input"
            />
          </label>
          <div className="sm:col-span-2">
            <SubmitButton className="btn-primary w-full sm:w-auto" pendingLabel="Salvando...">
              Salvar perfil
            </SubmitButton>
          </div>
        </form>
      </section>

      <section className="panel panel-pad">
        <SectionTitle emoji="🔑" title="Acesso e segurança" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div
            className="border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.5)] p-3.5"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <p className="stat-label">E-mail</p>
            <p className="mt-1 truncate text-sm font-semibold text-[rgb(var(--c-ink))]">
              {data.account.email}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.account.googleId && <Badge tone="lilac">Google conectado</Badge>}
              {data.account.hasPassword ? (
                <Badge tone="mint">Senha ativa</Badge>
              ) : (
                <Badge tone="sun">Somente Google</Badge>
              )}
            </div>
          </div>

          <form action={updateAccountAction} className="flex flex-col gap-2">
            <label>
              <span className="label">Nome da conta</span>
              <input
                name="name"
                defaultValue={data.account.name}
                maxLength={80}
                required
                className="input"
              />
            </label>
            <SubmitButton className="btn-ghost btn-xs self-start" pendingLabel="Salvando...">
              Atualizar nome
            </SubmitButton>
          </form>
        </div>

        <details className="details-box mt-4">
          <summary
            className="border border-dashed border-[rgb(var(--c-border)/0.15)] px-3 py-2 text-center text-xs font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {data.account.hasPassword ? "Alterar senha" : "Definir uma senha"}
          </summary>
          <form
            action={changePasswordAction}
            className="mt-3 grid gap-2.5 border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.5)] p-3.5 sm:grid-cols-3"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            {data.account.hasPassword && (
              <label>
                <span className="label">Senha atual</span>
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="input"
                />
              </label>
            )}
            <label>
              <span className="label">Nova senha</span>
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="input"
              />
            </label>
            <label>
              <span className="label">Confirmar senha</span>
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="input"
              />
            </label>
            <div className="sm:col-span-3">
              <SubmitButton className="btn-primary btn-xs" pendingLabel="Salvando...">
                Salvar senha
              </SubmitButton>
            </div>
          </form>
        </details>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[rgb(var(--c-border)/0.08)] pt-4">
          <form action={logoutAction}>
            <SubmitButton className="btn-ghost btn-xs" pendingLabel="Saindo...">
              Sair da conta
            </SubmitButton>
          </form>
          <form action={logoutAllAction}>
            <SubmitButton
              className="btn-danger btn-xs"
              pendingLabel="Encerrando..."
              confirm="Encerrar a sessão em todos os dispositivos?"
            >
              Encerrar todas as sessões
            </SubmitButton>
          </form>
        </div>
      </section>
    </>
  );

  const organizationSection = (
    <>
      <section className="panel panel-pad">
        <SectionTitle
          emoji="💳"
          title="Cartões"
          subtitle={`${data.cards.length} cadastrado(s)`}
        />

        <div className="space-y-2.5">
          {data.cards.length === 0 && (
            <p className="py-4 text-center text-xs text-[rgb(var(--c-ink-subtle))]">
              Nenhum cartão cadastrado ainda.
            </p>
          )}

          {data.cards.map((card) => (
            <div
              key={card.id}
              className="border border-[rgb(var(--c-border)/0.09)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3.5"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center border border-[rgb(var(--c-border)/0.12)] bg-[rgb(var(--c-surface))] font-mono text-xs font-semibold text-[rgb(var(--c-ink))]"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    {card.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[rgb(var(--c-ink))]">
                        {card.name}
                      </span>
                      {card.externalId && <Badge tone="lilac">Open Finance</Badge>}
                    </div>
                    <p className="font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                      Limite {brl(card.limitAmount)} · Fecha dia {card.closingDay} · Vence dia{" "}
                      {card.dueDay}
                    </p>
                  </div>
                </div>

                <form action={deleteCardAction}>
                  <input type="hidden" name="id" value={card.id} />
                  <SubmitButton
                    className="btn-danger btn-xs"
                    pendingLabel="..."
                    confirm={`Excluir o cartão "${card.name}"?`}
                  >
                    Excluir
                  </SubmitButton>
                </form>
              </div>

              <details className="details-box mt-3 border-t border-[rgb(var(--c-border)/0.07)] pt-2.5">
                <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]">
                  <span>Editar {card.name}</span>
                  <span className="chevron text-[9px] transition">▼</span>
                </summary>
                <form action={updateCardAction} className="mt-3 grid gap-2.5 sm:grid-cols-4">
                  <input type="hidden" name="id" value={card.id} />
                  <label>
                    <span className="label">Nome</span>
                    <input name="name" defaultValue={card.name} className="input py-1.5 text-xs" />
                  </label>
                  <label>
                    <span className="label">Limite (R$)</span>
                    <input
                      name="limitAmount"
                      type="text"
                      inputMode="decimal"
                      defaultValue={card.limitAmount.toFixed(2).replace(".", ",")}
                      className="input py-1.5 font-mono text-xs"
                    />
                  </label>
                  <label>
                    <span className="label">Fecha dia</span>
                    <input
                      name="closingDay"
                      type="number"
                      min={1}
                      max={31}
                      defaultValue={card.closingDay}
                      className="input py-1.5 text-xs"
                    />
                  </label>
                  <label>
                    <span className="label">Vence dia</span>
                    <input
                      name="dueDay"
                      type="number"
                      min={1}
                      max={31}
                      defaultValue={card.dueDay}
                      className="input py-1.5 text-xs"
                    />
                  </label>
                  <div className="flex justify-end sm:col-span-4">
                    <SubmitButton className="btn-primary btn-xs" pendingLabel="Salvando...">
                      Salvar alterações
                    </SubmitButton>
                  </div>
                </form>
              </details>
            </div>
          ))}
        </div>

        <details className="details-box mt-3.5">
          <summary
            className="border border-dashed border-[rgb(var(--c-border)/0.15)] px-3 py-2 text-center text-xs font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            + Adicionar cartão
          </summary>
          <form
            action={createCardAction}
            className="mt-3 grid gap-2.5 border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3.5 sm:grid-cols-3"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <label>
              <span className="label">Nome</span>
              <input name="name" required placeholder="Ex.: Nubank, Inter" className="input" />
            </label>
            <label>
              <span className="label">Banco</span>
              <input name="issuer" placeholder="Ex.: Nu Pagamentos" className="input" />
            </label>
            <label>
              <span className="label">Limite (R$)</span>
              <input
                name="limitAmount"
                type="text"
                inputMode="decimal"
                defaultValue="1000,00"
                className="input font-mono"
              />
            </label>
            <label>
              <span className="label">Fecha dia</span>
              <input name="closingDay" type="number" min={1} max={31} defaultValue={25} className="input" />
            </label>
            <label>
              <span className="label">Vence dia</span>
              <input name="dueDay" type="number" min={1} max={31} defaultValue={5} className="input" />
            </label>
            <label>
              <span className="label">Ícone</span>
              <input name="emoji" defaultValue="💳" maxLength={4} className="input" />
            </label>
            <div className="sm:col-span-3">
              <SubmitButton className="btn-primary btn-xs" pendingLabel="Salvando...">
                Salvar cartão
              </SubmitButton>
            </div>
          </form>
        </details>
      </section>

      <section className="panel panel-pad">
        <SectionTitle
          emoji="👥"
          title="Pessoas e terceiros"
          subtitle={`${data.persons.filter((person) => person.active).length} ativos`}
        />
        <div className="space-y-2.5">
          {data.persons.map((person) => (
            <div
              key={person.id}
              className="border border-[rgb(var(--c-border)/0.09)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3.5"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold"
                    style={{
                      backgroundColor: `${person.color}1a`,
                      borderColor: `${person.color}55`,
                      color: person.color,
                    }}
                  >
                    {person.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-[rgb(var(--c-ink))]">
                        {person.name}
                      </span>
                      <Badge tone={person.kind === "RECURRING" ? "sun" : "default"}>
                        {person.kind === "RECURRING" ? "receita fixa" : "terceiro"}
                      </Badge>
                      {!person.active && <Badge>inativo</Badge>}
                    </div>
                    {person.whatsapp && (
                      <p className="font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                        {person.whatsapp}
                      </p>
                    )}
                  </div>
                </div>

                <form action={togglePersonActiveAction}>
                  <input type="hidden" name="id" value={person.id} />
                  <SubmitButton className="btn-ghost btn-xs" pendingLabel="...">
                    {person.active ? "Desativar" : "Reativar"}
                  </SubmitButton>
                </form>
              </div>

              <details className="details-box mt-3 border-t border-[rgb(var(--c-border)/0.07)] pt-2.5">
                <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]">
                  <span>Editar {person.name}</span>
                  <span className="chevron text-[9px] transition">▼</span>
                </summary>
                <form action={updatePersonAction} className="mt-3 grid gap-2.5 sm:grid-cols-4">
                  <input type="hidden" name="id" value={person.id} />
                  <label className="sm:col-span-2">
                    <span className="label">Nome</span>
                    <input
                      name="name"
                      defaultValue={person.name}
                      required
                      className="input py-1.5 text-xs"
                    />
                  </label>
                  <label>
                    <span className="label">Tipo</span>
                    <select name="kind" defaultValue={person.kind} className="select py-1.5 text-xs">
                      <option value="THIRD">Terceiro</option>
                      <option value="RECURRING">Receita fixa</option>
                    </select>
                  </label>
                  <label>
                    <span className="label">Cor</span>
                    <input
                      name="color"
                      type="color"
                      defaultValue={person.color}
                      className="input h-[36px] p-1"
                    />
                  </label>
                  <label className="sm:col-span-3">
                    <span className="label">WhatsApp (opcional)</span>
                    <input
                      name="whatsapp"
                      defaultValue={person.whatsapp ?? ""}
                      placeholder="+55..."
                      className="input py-1.5 text-xs"
                    />
                  </label>
                  <input type="hidden" name="emoji" value={person.emoji} />
                  <div className="flex items-end">
                    <SubmitButton className="btn-primary btn-xs w-full" pendingLabel="Salvando...">
                      Salvar
                    </SubmitButton>
                  </div>
                </form>
              </details>
            </div>
          ))}
        </div>

        <details className="details-box mt-3.5">
          <summary
            className="border border-dashed border-[rgb(var(--c-border)/0.15)] px-3 py-2 text-center text-xs font-medium text-[rgb(var(--c-ink-muted))] hover:text-[rgb(var(--c-ink))]"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            + Adicionar pessoa
          </summary>
          <form
            action={createPersonAction}
            className="mt-3 grid gap-2.5 border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3.5 sm:grid-cols-4"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <label className="sm:col-span-2">
              <span className="label">Nome</span>
              <input name="name" required placeholder="Ex.: Mãe, Pai" className="input" />
            </label>
            <label>
              <span className="label">Tipo</span>
              <select name="kind" className="select">
                <option value="THIRD">Terceiro</option>
                <option value="RECURRING">Receita fixa</option>
              </select>
            </label>
            <label>
              <span className="label">Cor</span>
              <input name="color" type="color" defaultValue="#c8f065" className="input h-[42px] p-1" />
            </label>
            <label className="sm:col-span-3">
              <span className="label">WhatsApp (opcional)</span>
              <input name="whatsapp" placeholder="+55..." className="input" />
            </label>
            <input type="hidden" name="emoji" value="●" />
            <div className="flex items-end">
              <SubmitButton className="btn-primary btn-xs w-full" pendingLabel="...">
                Adicionar
              </SubmitButton>
            </div>
          </form>
        </details>
      </section>

      <section className="panel panel-pad">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle
            emoji="🏷️"
            title="Categorias"
            subtitle={`${data.categories.length} ativa(s) para classificação automática`}
          />
          <form action={seedCategoriesAction}>
            <SubmitButton className="btn-ghost btn-xs" pendingLabel="Atualizando...">
              {data.categories.length === 0 ? "Criar categorias padrão" : "Restaurar padrão"}
            </SubmitButton>
          </form>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {data.categories.map((category) => (
            <span key={category.id} className="chip">
              {category.name}
            </span>
          ))}
        </div>
      </section>
    </>
  );

  const systemSection = (
    <>
      <section className="panel panel-pad">
        <SectionTitle
          emoji="🏦"
          title="Open Finance"
          subtitle="Conecte seus cartões para importar compras automaticamente."
        />
        <PluggyPanel
          configured={pluggyConfigured}
          connections={data.connections.map((connection) => ({
            id: connection.id,
            itemId: connection.itemId,
            connectorName: connection.connectorName,
            status: connection.status,
            lastSyncAt: connection.lastSyncAt ? connection.lastSyncAt.toISOString() : null,
          }))}
        />
      </section>

      <section className="panel panel-pad">
        <SectionTitle emoji="📅" title="Ciclo mensal" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div
            className="border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3.5"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <p className="stat-label">Mês ativo</p>
            <p className="mt-1 text-base font-semibold text-[rgb(var(--c-ink))]">
              {activeMonthValue ? monthLabel(activeMonthValue) : "—"}
            </p>
            {lastRollover && (
              <p className="mt-1 font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
                Última virada: {formatDateBR(new Date(lastRollover.value))}
              </p>
            )}
          </div>

          <form action={setActiveMonthAction} className="flex flex-wrap items-end gap-2">
            <label className="flex-1">
              <span className="label">Alterar mês ativo</span>
              <input type="month" name="month" defaultValue={activeMonthValue} className="input" />
            </label>
            <SubmitButton className="btn-ghost" pendingLabel="...">
              Aplicar
            </SubmitButton>
          </form>
        </div>
      </section>

      <section className="panel panel-pad">
        <SectionTitle emoji="🔐" title="Seus dados" />
        <div className="grid grid-cols-3 gap-2.5">
          <div
            className="border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <p className="stat-label">Transações</p>
            <p className="tnum mt-1 font-mono text-lg font-semibold text-[rgb(var(--c-ink))]">
              {data.counts.transactions}
            </p>
          </div>
          <div
            className="border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <p className="stat-label">Parcelas</p>
            <p className="tnum mt-1 font-mono text-lg font-semibold text-[rgb(var(--c-ink))]">
              {data.counts.installments}
            </p>
          </div>
          <div
            className="border border-[rgb(var(--c-border)/0.08)] bg-[rgb(var(--c-surface-inset)/0.45)] p-3"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <p className="stat-label">Ciclos</p>
            <p className="tnum mt-1 font-mono text-lg font-semibold text-[rgb(var(--c-ink))]">
              {data.cycles.length}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <a href="/api/export" className="btn-ghost btn-xs" download>
            Exportar CSV do mês
          </a>
          <Link href="/despesas" className="btn-ghost btn-xs">
            Ir para virada do mês →
          </Link>
        </div>
      </section>
    </>
  );

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header className="border-b border-[rgb(var(--c-border)/0.08)] pb-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[rgb(var(--c-accent))]">
            Preferências
          </p>
          <h1 className="editorial-display mt-1 text-3xl tracking-tight text-[rgb(var(--c-ink))] sm:text-[38px]">
            Ajustes
          </h1>
        </header>

        {params.ok && (
          <div
            className="flex items-center gap-2 border border-[rgb(var(--c-accent)/0.28)] bg-[rgb(var(--c-accent)/0.09)] px-4 py-2.5 text-xs text-[rgb(var(--c-accent))]"
            style={{ borderRadius: "var(--radius-md)" }}
          >
            <IconCheck size={14} />
            <span>
              {params.ok === "cartao-salvo"
                ? "Cartão atualizado."
                : params.ok === "cartao-criado"
                ? "Cartão criado."
                : params.ok === "cartao-excluido"
                ? "Cartão removido."
                : params.ok === "categorias-criadas"
                ? "Categorias restauradas."
                : "Alteração salva."}
            </span>
          </div>
        )}
        {params.erro && (
          <div
            className="flex items-center gap-2 border border-[rgb(var(--c-coral)/0.3)] bg-[rgb(var(--c-coral)/0.1)] px-4 py-2.5 text-xs text-[rgb(var(--c-coral))]"
            style={{ borderRadius: "var(--radius-md)" }}
          >
            <IconAlert size={14} />
            <span>{params.erro.replaceAll("-", " ")}</span>
          </div>
        )}

        <ConfigTabs
          initialTab={inferInitialTab(params.ok)}
          appearance={<ThemeStudio />}
          account={accountSection}
          organization={organizationSection}
          system={systemSection}
        />
      </div>
    </AppShell>
  );
}
