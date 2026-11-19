"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const LAST_CHECK_KEY = "financas_pluggy_autosync_ts";
const COOLDOWN_MS = 10 * 60 * 1000; // 10 min no navegador (servidor também aplica 15 min)

export function AutoPluggySync() {
  const router = useRouter();

  useEffect(() => {
    try {
      const lastRaw = window.sessionStorage.getItem(LAST_CHECK_KEY);
      if (lastRaw && Date.now() - Number(lastRaw) < COOLDOWN_MS) return;
      window.sessionStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
    } catch {
      // Segue sem sessionStorage se indisponível
    }

    let cancelled = false;
    fetch("/api/pluggy/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ auto: true }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { created?: number } | null) => {
        if (!cancelled && data && (data.created ?? 0) > 0) {
          router.refresh();
        }
      })
      .catch(() => {
        // Silencioso em background
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}

