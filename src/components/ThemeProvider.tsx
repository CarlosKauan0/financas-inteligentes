"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  applyThemeToDocument,
  DEFAULT_THEME_CONFIG,
  getThemePreset,
  sanitizeThemeConfig,
  THEME_STORAGE_KEY,
  type ThemeConfig,
} from "@/lib/theme";

interface ThemeContextValue {
  config: ThemeConfig;
  ready: boolean;
  saving: boolean;
  saveStatus: "idle" | "saved" | "error";
  updateConfig: (patch: Partial<ThemeConfig>) => void;
  applyPreset: (presetId: string) => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  config: DEFAULT_THEME_CONFIG,
  ready: false,
  saving: false,
  saveStatus: "idle",
  updateConfig: () => {},
  applyPreset: () => {},
  resetTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function readLocalTheme(): ThemeConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeThemeConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalTheme(config: ThemeConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function WallpaperCanvas({ config }: { config: ThemeConfig }) {
  const preset = getThemePreset(config.presetId);
  const isLight = preset.mode === "light";
  const hasCustom = config.wallpaperId === "custom" && Boolean(config.customWallpaper);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: "rgb(var(--c-bg))" }}
    >
      {/* Built-in Wallpaper Layers */}
      {config.wallpaperId === "atelier-mesh" && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            backgroundImage: isLight
              ? `radial-gradient(920px 540px at 88% -8%, rgb(var(--c-accent) / 0.14), transparent 62%),
                 radial-gradient(680px 460px at 4% 100%, rgb(var(--c-lilac) / 0.10), transparent 60%)`
              : `radial-gradient(960px 560px at 86% -12%, rgb(var(--c-accent) / 0.11), transparent 60%),
                 radial-gradient(760px 480px at -6% 96%, rgb(var(--c-lilac) / 0.08), transparent 58%),
                 linear-gradient(180deg, rgb(var(--c-bg-elevated) / 0.45) 0%, transparent 40%)`,
          }}
        />
      )}

      {config.wallpaperId === "architect-grid" && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isLight
              ? `linear-gradient(to right, rgb(var(--c-border) / 0.065) 1px, transparent 1px),
                 linear-gradient(to bottom, rgb(var(--c-border) / 0.065) 1px, transparent 1px),
                 radial-gradient(900px 520px at 80% 0%, rgb(var(--c-accent) / 0.08), transparent 65%)`
              : `linear-gradient(to right, rgb(var(--c-border) / 0.055) 1px, transparent 1px),
                 linear-gradient(to bottom, rgb(var(--c-border) / 0.055) 1px, transparent 1px),
                 radial-gradient(880px 520px at 82% -8%, rgb(var(--c-accent) / 0.10), transparent 65%)`,
            backgroundSize: "36px 36px, 36px 36px, 100% 100%",
            maskImage: "radial-gradient(ellipse 92% 85% at 50% 28%, black 42%, transparent 100%)",
          }}
        />
      )}

      {config.wallpaperId === "dot-matrix" && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(rgb(var(--c-ink) / ${isLight ? "0.14" : "0.15"}) 1px, transparent 1px)`,
            backgroundSize: "22px 22px",
            maskImage: "radial-gradient(ellipse 95% 90% at 50% 35%, black 35%, transparent 100%)",
          }}
        />
      )}

      {config.wallpaperId === "silk-waves" && (
        <>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: isLight
                ? `radial-gradient(120% 70% at 10% 0%, rgb(var(--c-accent) / 0.14), transparent 55%),
                   radial-gradient(100% 80% at 95% 90%, rgb(var(--c-lilac) / 0.14), transparent 58%)`
                : `radial-gradient(110% 70% at 8% -5%, rgb(var(--c-accent) / 0.13), transparent 52%),
                   radial-gradient(90% 80% at 92% 100%, rgb(var(--c-lilac) / 0.14), transparent 58%)`,
            }}
          />
          <svg
            className="absolute inset-0 h-full w-full opacity-[0.14]"
            preserveAspectRatio="none"
            viewBox="0 0 1440 900"
            fill="none"
          >
            <path
              d="M-120 680 C 260 520, 560 820, 960 610 C 1220 470, 1380 560, 1560 440"
              stroke="rgb(var(--c-accent))"
              strokeWidth="1.5"
            />
            <path
              d="M-120 740 C 300 580, 620 860, 1020 640 C 1280 495, 1410 600, 1560 495"
              stroke="rgb(var(--c-ink))"
              strokeWidth="1"
              strokeOpacity="0.45"
            />
            <path
              d="M-120 260 C 240 420, 640 120, 1040 310 C 1280 420, 1420 280, 1560 350"
              stroke="rgb(var(--c-lilac))"
              strokeWidth="1.2"
              strokeOpacity="0.55"
            />
          </svg>
        </>
      )}

      {config.wallpaperId === "topography" && (
        <svg
          className="absolute inset-0 h-full w-full"
          style={{ opacity: isLight ? 0.08 : 0.09 }}
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1200 800"
          fill="none"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <ellipse
              key={i}
              cx={920 - i * 26}
              cy={190 + i * 16}
              rx={160 + i * 95}
              ry={95 + i * 56}
              transform={`rotate(${-14 + i * 2} 920 190)`}
              stroke="rgb(var(--c-ink))"
              strokeWidth="1"
            />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse
              key={`b-${i}`}
              cx={180 + i * 24}
              cy={690 - i * 18}
              rx={140 + i * 82}
              ry={78 + i * 48}
              transform={`rotate(${18 - i * 2} 180 690)`}
              stroke="rgb(var(--c-accent))"
              strokeWidth="1"
            />
          ))}
        </svg>
      )}

      {config.wallpaperId === "obsidian-amber" && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isLight
              ? `radial-gradient(900px 580px at 84% 8%, rgba(217, 119, 6, 0.16), transparent 60%),
                 radial-gradient(760px 520px at 10% 92%, rgba(201, 74, 41, 0.13), transparent 62%)`
              : `radial-gradient(960px 600px at 84% 6%, rgba(234, 138, 62, 0.18), transparent 58%),
                 radial-gradient(780px 520px at 8% 95%, rgba(180, 83, 9, 0.14), transparent 60%)`,
          }}
        />
      )}

      {config.wallpaperId === "alpine-mist" && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isLight
              ? `linear-gradient(155deg, rgba(59, 91, 219, 0.08) 0%, rgba(148, 163, 184, 0.06) 46%, rgba(14, 165, 233, 0.08) 100%)`
              : `radial-gradient(1000px 620px at 18% -10%, rgba(96, 165, 250, 0.15), transparent 60%),
                 radial-gradient(820px 540px at 88% 100%, rgba(56, 189, 248, 0.11), transparent 62%)`,
          }}
        />
      )}

      {/* Custom Photo Wallpaper */}
      {hasCustom && (
        <>
          <div
            className="absolute -inset-6 bg-cover bg-center bg-no-repeat transition-all duration-500"
            style={{
              backgroundImage: `url("${config.customWallpaper.replace(/"/g, '\\"')}")`,
              filter: config.wallpaperBlur > 0 ? `blur(${config.wallpaperBlur}px)` : undefined,
              transform: config.wallpaperBlur > 0 ? "scale(1.04)" : undefined,
            }}
          />
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              backgroundColor: "rgb(var(--c-bg))",
              opacity: config.wallpaperDim / 100,
            }}
          />
        </>
      )}

      {/* Subtle Editorial Film Grain */}
      {config.grain && <div className="atelier-grain absolute inset-0" />}
    </div>
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ThemeConfig>(DEFAULT_THEME_CONFIG);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const local = readLocalTheme();
    if (local) {
      setConfig(local);
      applyThemeToDocument(local);
    } else {
      applyThemeToDocument(DEFAULT_THEME_CONFIG);
    }
    setReady(true);

    let cancelled = false;
    fetch("/api/theme", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.saved || !data?.config) return;
        const remote = sanitizeThemeConfig(data.config);
        setConfig(remote);
        applyThemeToDocument(remote);
        writeLocalTheme(remote);
      })
      .catch(() => {
        // Offline or unauthenticated (login/register): keep local theme
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persistRemote = useCallback((next: ThemeConfig) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);

    saveTimerRef.current = setTimeout(async () => {
      setSaving(true);
      try {
        const res = await fetch("/api/theme", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ config: next }),
        });
        if (res.ok) {
          setSaveStatus("saved");
          statusTimerRef.current = setTimeout(() => setSaveStatus("idle"), 2400);
          try {
            const win = window as Window & {
              FinancasNative?: { refreshWidget?: () => void };
            };
            win.FinancasNative?.refreshWidget?.();
          } catch {
            // Ignora fora do APK
          }
        } else if (res.status !== 401) {
          setSaveStatus("error");
        }
      } catch {
        setSaveStatus("error");
      } finally {
        setSaving(false);
      }
    }, 350);
  }, []);

  const commit = useCallback(
    (next: ThemeConfig) => {
      const safe = sanitizeThemeConfig(next);
      setConfig(safe);
      applyThemeToDocument(safe);
      writeLocalTheme(safe);
      persistRemote(safe);
    },
    [persistRemote],
  );

  const updateConfig = useCallback(
    (patch: Partial<ThemeConfig>) => {
      setConfig((prev) => {
        const next = sanitizeThemeConfig({ ...prev, ...patch });
        applyThemeToDocument(next);
        writeLocalTheme(next);
        persistRemote(next);
        return next;
      });
    },
    [persistRemote],
  );

  const applyPreset = useCallback(
    (presetId: string) => {
      const preset = getThemePreset(presetId);
      setConfig((prev) => {
        const keepCustomWallpaper = prev.wallpaperId === "custom" && Boolean(prev.customWallpaper);
        const next = sanitizeThemeConfig({
          ...prev,
          presetId: preset.id,
          radius: preset.defaultRadius,
          fontStyle: preset.defaultFont,
          wallpaperId: keepCustomWallpaper ? "custom" : preset.defaultWallpaper,
          accentOverride: "",
          bgOverride: "",
          surfaceOverride: "",
        });
        applyThemeToDocument(next);
        writeLocalTheme(next);
        persistRemote(next);
        return next;
      });
    },
    [persistRemote],
  );

  const resetTheme = useCallback(() => {
    commit(DEFAULT_THEME_CONFIG);
  }, [commit]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      config,
      ready,
      saving,
      saveStatus,
      updateConfig,
      applyPreset,
      resetTheme,
    }),
    [config, ready, saving, saveStatus, updateConfig, applyPreset, resetTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <WallpaperCanvas config={config} />
      {children}
    </ThemeContext.Provider>
  );
}

