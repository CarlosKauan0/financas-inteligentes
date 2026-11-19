"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IconCards, IconPalette, IconShield, IconUsers } from "@/components/Icons";

export type ConfigTabId = "aparencia" | "conta" | "organizacao" | "sistema";

const TABS: {
  id: ConfigTabId;
  label: string;
  Icon: typeof IconPalette;
}[] = [
  { id: "aparencia", label: "Aparência", Icon: IconPalette },
  { id: "conta", label: "Perfil & Conta", Icon: IconUsers },
  { id: "organizacao", label: "Cartões & Pessoas", Icon: IconCards },
  { id: "sistema", label: "Bancos & Dados", Icon: IconShield },
];

export default function ConfigTabs({
  initialTab = "aparencia",
  appearance,
  account,
  organization,
  system,
}: {
  initialTab?: ConfigTabId;
  appearance: ReactNode;
  account: ReactNode;
  organization: ReactNode;
  system: ReactNode;
}) {
  const [active, setActive] = useState<ConfigTabId>(initialTab);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "") as ConfigTabId;
    if (TABS.some((t) => t.id === hash)) {
      setActive(hash);
    }
  }, []);

  function selectTab(id: ConfigTabId) {
    setActive(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Segmented Topic Selector */}
      <div
        className="flex gap-1.5 overflow-x-auto no-scrollbar border border-[rgb(var(--c-border)/0.1)] p-1.5"
        style={{
          borderRadius: "var(--radius-md)",
          backgroundColor: "rgb(var(--c-surface) / 0.72)",
        }}
        role="tablist"
        aria-label="Tópicos de configuração"
      >
        {TABS.map(({ id, label, Icon }) => {
          const isCurrent = active === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => selectTab(id)}
              className={`flex shrink-0 items-center gap-2 px-3.5 py-2 text-xs font-medium transition-all sm:flex-1 sm:justify-center ${
                isCurrent
                  ? "bg-[rgb(var(--c-accent))] font-semibold text-[rgb(var(--c-accent-fg))] shadow-sm"
                  : "text-[rgb(var(--c-ink-muted))] hover:bg-[rgb(var(--c-border)/0.06)] hover:text-[rgb(var(--c-ink))]"
              }`}
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Topic View */}
      <div className="space-y-5">
        {active === "aparencia" && appearance}
        {active === "conta" && account}
        {active === "organizacao" && organization}
        {active === "sistema" && system}
      </div>
    </div>
  );
}

