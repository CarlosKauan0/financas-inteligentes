"use client";

import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          updateViaCache: "none",
        });

        // Atualiza o service worker em segundo plano e recarrega uma única vez
        // quando uma nova versão assume o controle (evita tela preta por cache antigo).
        registration.update().catch(() => undefined);
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state !== "installed") return;
            if (!navigator.serviceWorker.controller) return;
            const key = "fin_sw_reloaded_at";
            const lastReload = Number(sessionStorage.getItem(key) || "0");
            // Evita loop de reload imediato, mas permite recarregar em futuras atualizações da mesma sessão.
            if (Date.now() - lastReload < 30_000) return;
            sessionStorage.setItem(key, String(Date.now()));
            window.location.reload();
          });
        });
      } catch {
        // Instalação do PWA é opcional; falha silenciosa.
      }
    };

    if (document.readyState === "complete") {
      void register();
    } else {
      window.addEventListener("load", register);
    }

    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
