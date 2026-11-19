import Link from "next/link";
import AppShell from "@/components/AppShell";
import { SubmitButton } from "@/components/forms";
import PluggyPanel from "@/components/PluggyPanel";
import { Badge, SectionTitle } from "@/components/ui";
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
  updatePersonAction,
  updateCardAction,
  updateProfileAction,
} from "@/lib/actions";
import {
  changePasswordAction,
  logoutAction,
  logoutAllAction,
  updateAccountAction,
} from "@/lib/auth-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Configurações" };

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
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);

  return (
    <AppShell>
      <div className="animate-fade-up space-y-6">
        <header>
          <p className="text-[11px] font-medium uppercase tracking-[0.15em] text-slate-500">
            ⚙️ Configurações
          </p>
          <h1 className="mt-0.5 text-xl font-black tracking-tight text-slate-50 sm:text-2xl">
            Ajustes do app
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Perfil, pessoas, cartões, integrações e segurança em um só lugar.
          </p>
        </header>

        {params.ok && (
          <div className="rounded-2xl border border-mint/20 bg-mint/[0.07] px-4 py-2.5 text-[11px] text-mint flex items-center gap-2">
            <span>✅</span>
            <span>
              {params.ok === "cartao-salvo"
                ? "Cartão atualizado com sucesso!"
                : params.ok === "cartao-criado"
                ? "Cartão criado com sucesso!"
                : params.ok === "cartao-excluido"
                ? "Cartão removido com sucesso!"
                : params.ok === "categorias-criadas"
                ? "12 Categorias padrão criadas com sucesso!"
                : `Ajuste salvo com sucesso (${params.ok}).`}
            </span>
          </div>
        )}
        {params.erro && (
          <div className="rounded-2xl border border-coral/25 bg-coral/10 px-4 py-2.5 text-[11px] text-coral flex items-center gap-2">
            <span>⚠️</span>
            <span>{params.erro.replaceAll("-", " ")}</span>
          </div>
        )}

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🔑"
            title="Conta e acesso"
            subtitle="Credenciais de login, sessões e segurança da sua conta."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="text-[10px] uppercase tracking-wide text-slate-500">E-mail</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-100">
                {data.account.email}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {data.account.googleId && <Badge tone="lilac">Google conectado</Badge>}
                {data.account.hasPassword ? (
                  <Badge tone="mint">Senha definida</Badge>
                ) : (
                  <Badge tone="sun">Somente Google</Badge>
                )}
                {data.account.emailVerified ? <Badge>E-mail verificado</Badge> : null}
              </div>
            </div>
            <form action={updateAccountAction} className="flex flex-col gap-2">
              <label>
                <span className="label">Nome de exibição</span>
                <input
                  name="name"
                  defaultValue={data.account.name}
                  maxLength={80}
                  required
                  className="input"
                />
              </label>
              <SubmitButton className="btn-primary btn-xs self-start" pendingLabel="Salvando...">
                Salvar nome da conta
              </SubmitButton>
            </form>
          </div>

          <details className="details-box mt-3">
            <summary className="rounded-xl border border-dashed border-white/10 px-3 py-2 text-center text-[11px] font-semibold text-slate-400">
              {data.account.hasPassword ? "Alterar senha" : "Definir uma senha"}
            </summary>
            <form action={changePasswordAction} className="mt-2 grid gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 sm:grid-cols-3">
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
                <span className="label">Confirmar nova senha</span>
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
                <p className="mt-1 text-[10px] text-slate-500">
                  Mínimo de 8 caracteres, com letras e números. As outras sessões serão encerradas.
                </p>
              </div>
            </form>
          </details>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="👤"
            title="Perfil e chave Pix"
            subtitle="Usados no cálculo da renda, reserva de segurança e cobranças."
          />
          <form action={updateProfileAction} className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="label">Seu nome</span>
              <input name="name" defaultValue={data.profile.name} className="input" />
            </label>
            <label>
              <span className="label">Chave Pix</span>
              <input name="pixKey" defaultValue={data.profile.pixKey ?? ""} placeholder="email, telefone ou aleatória" className="input" />
            </label>
            <label>
              <span className="label">Renda mensal (R$)</span>
              <input
                name="monthlyIncome"
                type="text"
                inputMode="decimal"
                defaultValue={data.profile.monthlyIncome > 0 ? data.profile.monthlyIncome.toFixed(2).replace(".", ",") : ""}
                placeholder="0,00"
                className="input font-mono"
              />
            </label>
            <label>
              <span className="label">Margem de segurança (%)</span>
              <input name="safetyMargin" type="number" step="1" min={0} max={90} defaultValue={data.profile.safetyMargin} className="input" />
            </label>
            <label className="sm:col-span-2">
              <span className="label">WhatsApp (opcional)</span>
              <input name="whatsapp" defaultValue={data.profile.whatsapp ?? ""} placeholder="+55 11 90000-0000" className="input" />
            </label>
            <div className="sm:col-span-2">
              <SubmitButton className="btn-primary w-full sm:w-auto" pendingLabel="Salvando...">
                Salvar perfil
              </SubmitButton>
            </div>
          </form>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="📅"
            title="Ciclo mensal"
            subtitle="Mês ativo, último rollover e virada automática."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 text-[11px]">
              <p className="text-slate-500">Mês ativo</p>
              <p className="mt-0.5 text-sm font-bold text-slate-100">
                {activeMonthValue ? monthLabel(activeMonthValue) : "—"}
              </p>
              <p className="mt-1 text-[10px] text-slate-600">
                Último rollover:{" "}
                {lastRollover ? formatDateBR(new Date(lastRollover.value)) : "nunca executado"}
              </p>
            </div>
            <form action={setActiveMonthAction} className="flex flex-wrap items-end gap-2">
              <label className="flex-1">
                <span className="label">Definir mês ativo manualmente</span>
                <input type="month" name="month" defaultValue={activeMonthValue} className="input" />
              </label>
              <SubmitButton className="btn-ghost" pendingLabel="...">
                Aplicar
              </SubmitButton>
            </form>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
            Para avançar o ciclo com replicação de recorrências e arquivamento de parcelas concluídas,
            use o botão de rollover em{" "}
            <Link href="/despesas" className="text-mint">
              Despesas
            </Link>
            .
          </p>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="👥"
            title="Pessoas e terceiros"
            subtitle={`${data.persons.filter((person) => person.active).length} ativos de ${data.persons.length}.`}
          />
          <div className="space-y-2">
            {data.persons.map((person) => (
              <div
                key={person.id}
                className="rounded-xl border border-white/5 bg-white/[0.02] p-3 transition hover:border-white/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs"
                      style={{
                        backgroundColor: `${person.color}1a`,
                        borderColor: `${person.color}55`,
                        color: person.color,
                      }}
                    >
                      {person.emoji}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-bold text-slate-100">{person.name}</span>
                        <Badge tone={person.kind === "RECURRING" ? "sun" : "default"}>
                          {person.kind === "RECURRING" ? "receita fixa" : "terceiro"}
                        </Badge>
                        {!person.active && <Badge>inativo</Badge>}
                      </div>
                      {person.whatsapp && (
                        <p className="text-[10px] text-slate-500">WhatsApp: {person.whatsapp}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <form action={togglePersonActiveAction}>
                      <input type="hidden" name="id" value={person.id} />
                      <SubmitButton className="btn-ghost btn-xs" pendingLabel="...">
                        {person.active ? "Desativar" : "Reativar"}
                      </SubmitButton>
                    </form>
                  </div>
                </div>

                <details className="details-box mt-2.5 border-t border-white/5 pt-2">
                  <summary className="inline-flex cursor-pointer list-none select-none items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200">
                    <span>✏️ Editar dados de {person.name}</span>
                    <span className="chevron text-[9px] transition">▼</span>
                  </summary>
                  <form
                    action={updatePersonAction}
                    className="mt-2.5 grid gap-2 rounded-xl border border-white/10 bg-ink-950/90 p-3 sm:grid-cols-4"
                  >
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
                      <span className="label">Emoji</span>
                      <input
                        name="emoji"
                        defaultValue={person.emoji}
                        maxLength={4}
                        className="input py-1.5 text-xs"
                      />
                    </label>
                    <label>
                      <span className="label">Tipo</span>
                      <select
                        name="kind"
                        defaultValue={person.kind}
                        className="select py-1.5 text-xs"
                      >
                        <option value="THIRD">Terceiro</option>
                        <option value="RECURRING">Receita fixa</option>
                      </select>
                    </label>
                    <label className="sm:col-span-2">
                      <span className="label">WhatsApp (opcional)</span>
                      <input
                        name="whatsapp"
                        defaultValue={person.whatsapp ?? ""}
                        placeholder="+55..."
                        className="input py-1.5 text-xs"
                      />
                    </label>
                    <label>
                      <span className="label">Cor</span>
                      <input
                        name="color"
                        type="color"
                        defaultValue={person.color}
                        className="input h-[38px] p-1"
                      />
                    </label>
                    <div className="flex items-end">
                      <SubmitButton
                        className="btn-primary btn-xs w-full"
                        pendingLabel="Salvando..."
                      >
                        Salvar
                      </SubmitButton>
                    </div>
                  </form>
                </details>
              </div>
            ))}
          </div>

          <details className="details-box mt-3">
            <summary className="rounded-xl border border-dashed border-white/10 px-3 py-2 text-center text-[11px] font-semibold text-slate-400">
              + Adicionar pessoa
            </summary>
            <form action={createPersonAction} className="mt-2 grid gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 sm:grid-cols-4">
              <label className="sm:col-span-2">
                <span className="label">Nome</span>
                <input name="name" required placeholder="Ex.: Michely" className="input" />
              </label>
              <label>
                <span className="label">Emoji</span>
                <input name="emoji" defaultValue="🟢" maxLength={4} className="input" />
              </label>
              <label>
                <span className="label">Tipo</span>
                <select name="kind" className="select">
                  <option value="THIRD">Terceiro</option>
                  <option value="RECURRING">Receita fixa</option>
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="label">WhatsApp (opcional)</span>
                <input name="whatsapp" placeholder="+55..." className="input" />
              </label>
              <label>
                <span className="label">Cor</span>
                <input name="color" type="color" defaultValue="#34d399" className="input h-[42px] p-1" />
              </label>
              <div className="flex items-end">
                <SubmitButton className="btn-primary btn-xs w-full" pendingLabel="...">
                  Adicionar
                </SubmitButton>
              </div>
            </form>
          </details>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="💳"
            title="Cartões"
            subtitle={`${data.cards.length} cartão(ões) cadastrado(s). Configure limite, dia de fechamento e vencimento.`}
          />

          <div className="space-y-2">
            {data.cards.length === 0 && (
              <p className="rounded-xl bg-white/[0.02] px-3 py-4 text-center text-[11px] text-slate-500">
                Nenhum cartão cadastrado ainda. Use o formulário abaixo ou sincronize com o Pluggy.
              </p>
            )}

            {data.cards.map((card) => (
              <div
                key={card.id}
                className="rounded-xl border border-white/5 bg-white/[0.02] p-3 transition hover:border-white/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg">
                      {card.emoji}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold text-slate-100">{card.name}</span>
                        <span className="rounded-full bg-mint/15 px-2 py-0.5 text-[9px] font-bold text-mint">
                          Ativo ✅
                        </span>
                        {card.externalId && <Badge tone="lilac">Pluggy</Badge>}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Limite <strong className="text-slate-200">{brl(card.limitAmount)}</strong> · Fecha dia{" "}
                        <strong className="text-slate-200">{card.closingDay}</strong> · Vence dia{" "}
                        <strong className="text-slate-200">{card.dueDay}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <form action={deleteCardAction}>
                      <input type="hidden" name="id" value={card.id} />
                      <SubmitButton
                        className="btn-ghost btn-xs text-coral hover:bg-coral/10 hover:text-coral"
                        pendingLabel="..."
                        confirm={`Excluir o cartão "${card.name}"? As compras vinculadas ficarão como avulsas.`}
                      >
                        🗑️
                      </SubmitButton>
                    </form>
                  </div>
                </div>

                <details className="details-box mt-2.5 border-t border-white/5 pt-2">
                  <summary className="inline-flex cursor-pointer list-none select-none items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200">
                    <span>✏️ Editar {card.name}</span>
                    <span className="chevron text-[9px] transition">▼</span>
                  </summary>
                  <form
                    action={updateCardAction}
                    className="mt-2.5 grid gap-2 rounded-xl border border-white/10 bg-ink-950/80 p-3 sm:grid-cols-4"
                  >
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
                        className="input py-1.5 text-xs font-mono"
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
                    <div className="sm:col-span-4 flex justify-end">
                      <SubmitButton className="btn-primary btn-xs" pendingLabel="Salvando...">
                        💾 Salvar alterações
                      </SubmitButton>
                    </div>
                  </form>
                </details>
              </div>
            ))}
          </div>

          <details className="details-box mt-3">
            <summary className="rounded-xl border border-dashed border-white/10 px-3 py-2 text-center text-[11px] font-semibold text-slate-400">
              + Adicionar novo cartão
            </summary>
            <form action={createCardAction} className="mt-2 grid gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 sm:grid-cols-3">
              <label>
                <span className="label">Nome</span>
                <input name="name" required placeholder="Ex.: Nubank, PicPay, Inter" className="input" />
              </label>
              <label>
                <span className="label">Emissor / Banco</span>
                <input name="issuer" placeholder="Ex.: Nu Pagamentos" className="input" />
              </label>
              <label>
                <span className="label">Limite (R$)</span>
                <input name="limitAmount" type="text" inputMode="decimal" defaultValue="1000,00" placeholder="1000,00" className="input font-mono" />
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
                <span className="label">Emoji</span>
                <input name="emoji" defaultValue="🟣" maxLength={4} className="input" />
              </label>
              <div className="sm:col-span-3">
                <SubmitButton className="btn-primary w-full sm:w-auto" pendingLabel="Adicionando...">
                  Salvar novo cartão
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
              subtitle={`${data.categories.length} categoria(s) cadastrada(s) para organização automática.`}
            />
            <form action={seedCategoriesAction}>
              <SubmitButton className="btn-primary btn-xs" pendingLabel="Criando...">
                ✨ {data.categories.length === 0 ? "Criar 12 categorias padrão" : "Restaurar 12 categorias"}
              </SubmitButton>
            </form>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {data.categories.length === 0 ? (
              <p className="rounded-xl bg-white/[0.02] px-3 py-3 text-[11px] text-slate-500">
                Nenhuma categoria criada ainda. Clique no botão acima para criar Alimentação, Pet, Saúde, etc.
              </p>
            ) : (
              data.categories.map((category) => (
                <span key={category.id} className="chip">
                  {category.emoji} {category.name}
                </span>
              ))
            )}
          </div>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🏦"
            title="Open Finance (Pluggy)"
            subtitle="Conexão automática com Nubank, PicPay, Renner e outros via Pluggy."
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
          <SectionTitle
            emoji="🤖"
            title="Inteligência artificial"
            subtitle="Categorização, leitura de comprovantes e consultoria preditiva."
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${aiConfigured ? "border-mint/20 bg-mint/10 text-mint" : "border-sun/20 bg-sun/10 text-sun"}`}>
              {aiConfigured ? "Chave de IA configurada" : "Sem chave de IA"}
            </span>
            <span className="text-[10px] text-slate-500">
              {aiConfigured
                ? `${process.env.GEMINI_API_KEY ? "Gemini" : "OpenAI"} disponível como fallback inteligente.`
                : "O app funciona 100% sem IA: heurísticas locais assumem o consultor."}
            </span>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
            Configure <code className="text-slate-400">GEMINI_API_KEY</code> (gratuito no Google AI
            Studio) ou <code className="text-slate-400">OPENAI_API_KEY</code> no{" "}
            <code className="text-slate-400">.env</code>. Nenhuma chave é exposta ao navegador.
          </p>
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="🔐"
            title="Segurança e dados"
            subtitle="Sessão por cookie assinado, exportação CSV e contagem de registros."
          />
          <div className="grid gap-2 text-[11px] sm:grid-cols-3">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="text-slate-500">Transações</p>
              <p className="text-lg font-bold text-slate-100">{data.counts.transactions}</p>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="text-slate-500">Parcelas materializadas</p>
              <p className="text-lg font-bold text-slate-100">{data.counts.installments}</p>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
              <p className="text-slate-500">Ciclos registrados</p>
              <p className="text-lg font-bold text-slate-100">{data.cycles.length}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`/api/export`} className="btn-ghost btn-xs" download>
              ⬇️ Exportar CSV do mês ativo
            </a>
            <form action={logoutAction}>
              <SubmitButton className="btn-ghost btn-xs" pendingLabel="Saindo...">
                Sair
              </SubmitButton>
            </form>
            <form action={logoutAllAction}>
              <SubmitButton
                className="btn-danger btn-xs"
                pendingLabel="Encerrando..."
                confirm="Encerrar a sessão em todos os dispositivos?"
              >
                Sair de todos os dispositivos
              </SubmitButton>
            </form>
          </div>
          {data.lastLog && (
            <p className="mt-2 text-[9px] text-slate-600">
              Última ação: {data.lastLog.action} · {formatDateBR(data.lastLog.createdAt)}
            </p>
          )}
        </section>

        <section className="panel panel-pad">
          <SectionTitle
            emoji="📱"
            title="Instale no celular (APK + PWA)"
            subtitle="Site e app compartilham o mesmo banco em tempo real."
          />
          <ul className="space-y-1 text-[11px] leading-relaxed text-slate-400">
            <li>• <strong className="text-slate-200">PWA:</strong> abra o site no Chrome e use “Adicionar à tela inicial”.</li>
            <li>• <strong className="text-slate-200">APK:</strong> o projeto inclui Capacitor e workflow de build em <code>scripts/</code> e <code>.github/workflows/android.yml</code>.</li>
            <li>• <strong className="text-slate-200">Hospedagem grátis:</strong> Vercel Hobby + Supabase free tier (ou Neon). Veja o README.</li>
          </ul>
        </section>

        <p className="pb-4 text-center text-[10px] text-slate-600">
          Finanças Inteligentes · dados privados por padrão · feito para uso pessoal
        </p>
      </div>
    </AppShell>
  );
}
