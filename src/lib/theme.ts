export type ThemeMode = "dark" | "light";
export type RadiusStyle = "editorial" | "soft" | "sharp";
export type FontStyle = "editorial" | "grotesk" | "mono";
export type WallpaperId =
  | "atelier-mesh"
  | "solid"
  | "architect-grid"
  | "dot-matrix"
  | "silk-waves"
  | "topography"
  | "obsidian-amber"
  | "alpine-mist"
  | "custom";

export interface ThemePalette {
  bg: string; // RGB triplet e.g. "10 10 11"
  bgElevated: string;
  surface: string;
  surfaceHover: string;
  surfaceInset: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentFg: string;
  coral: string;
  sun: string;
  lilac: string;
  // Preview hexes for UI swatches
  previewBg: string;
  previewSurface: string;
  previewInk: string;
  previewAccent: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  tagline: string;
  mode: ThemeMode;
  defaultRadius: RadiusStyle;
  defaultFont: FontStyle;
  defaultWallpaper: WallpaperId;
  palette: ThemePalette;
}

export type WidgetBgMode = "sync" | "color" | "photo" | "transparent";

export interface ThemeConfig {
  presetId: string;
  wallpaperId: WallpaperId;
  customWallpaper: string; // data:image/... or https://...
  wallpaperDim: number; // 0 to 90 (%)
  wallpaperBlur: number; // 0 to 20 (px)
  surfaceOpacity: number; // 45 to 100 (%)
  glassBlur: boolean;
  grain: boolean;
  radius: RadiusStyle;
  fontStyle: FontStyle;
  accentOverride: string; // "" or "#RRGGBB"
  bgOverride: string; // "" or "#RRGGBB"
  surfaceOverride: string; // "" or "#RRGGBB"
  widgetBgMode: WidgetBgMode;
  widgetBgColor: string; // "" or "#RRGGBB"
  widgetBgImage: string; // data:image/... or https://...
  widgetOpacity: number; // 15 to 100 (%)
}

export const THEME_STORAGE_KEY = "financas_theme_v1";

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "noir-atelier",
    name: "Noir Atelier",
    tagline: "Carbono editorial · Lima suave",
    mode: "dark",
    defaultRadius: "editorial",
    defaultFont: "editorial",
    defaultWallpaper: "atelier-mesh",
    palette: {
      bg: "10 10 12",
      bgElevated: "16 16 20",
      surface: "20 20 24",
      surfaceHover: "28 28 34",
      surfaceInset: "12 12 15",
      ink: "244 242 238",
      inkMuted: "164 162 158",
      inkSubtle: "110 109 106",
      border: "255 255 255",
      borderStrong: "255 255 255",
      accent: "200 240 101",
      accentFg: "12 15 8",
      coral: "242 109 109",
      sun: "235 179 84",
      lilac: "168 156 247",
      previewBg: "#0a0a0c",
      previewSurface: "#141418",
      previewInk: "#f4f2ee",
      previewAccent: "#c8f065",
    },
  },
  {
    id: "alabaster-editorial",
    name: "Alabaster Paper",
    tagline: "Papel suíço · Terracota",
    mode: "light",
    defaultRadius: "editorial",
    defaultFont: "editorial",
    defaultWallpaper: "dot-matrix",
    palette: {
      bg: "244 241 234",
      bgElevated: "250 248 244",
      surface: "255 255 255",
      surfaceHover: "249 246 240",
      surfaceInset: "238 234 225",
      ink: "20 19 17",
      inkMuted: "94 90 83",
      inkSubtle: "136 130 121",
      border: "20 19 17",
      borderStrong: "20 19 17",
      accent: "201 74 41",
      accentFg: "255 252 248",
      coral: "198 48 48",
      sun: "180 105 14",
      lilac: "109 74 196",
      previewBg: "#f4f1ea",
      previewSurface: "#ffffff",
      previewInk: "#141311",
      previewAccent: "#c94a29",
    },
  },
  {
    id: "midnight-cobalt",
    name: "Cobalt Studio",
    tagline: "Azul arquitetônico · Precisão",
    mode: "dark",
    defaultRadius: "soft",
    defaultFont: "grotesk",
    defaultWallpaper: "architect-grid",
    palette: {
      bg: "6 10 20",
      bgElevated: "11 17 32",
      surface: "14 22 40",
      surfaceHover: "20 31 54",
      surfaceInset: "8 13 25",
      ink: "238 242 250",
      inkMuted: "148 163 190",
      inkSubtle: "95 112 142",
      border: "220 232 255",
      borderStrong: "220 232 255",
      accent: "96 165 250",
      accentFg: "5 12 28",
      coral: "248 113 113",
      sun: "251 191 36",
      lilac: "167 139 250",
      previewBg: "#060a14",
      previewSurface: "#0e1628",
      previewInk: "#eef2fa",
      previewAccent: "#60a5fa",
    },
  },
  {
    id: "kyoto-moss",
    name: "Kyoto Moss",
    tagline: "Pinho escuro · Ouro champanhe",
    mode: "dark",
    defaultRadius: "editorial",
    defaultFont: "editorial",
    defaultWallpaper: "topography",
    palette: {
      bg: "11 15 13",
      bgElevated: "17 23 19",
      surface: "21 28 24",
      surfaceHover: "28 38 32",
      surfaceInset: "13 18 15",
      ink: "239 236 227",
      inkMuted: "157 166 156",
      inkSubtle: "103 114 103",
      border: "235 240 230",
      borderStrong: "235 240 230",
      accent: "212 180 117",
      accentFg: "18 15 9",
      coral: "232 116 97",
      sun: "226 176 92",
      lilac: "177 156 217",
      previewBg: "#0b0f0d",
      previewSurface: "#151c18",
      previewInk: "#efece3",
      previewAccent: "#d4b475",
    },
  },
  {
    id: "porcelain-minimal",
    name: "Porcelain Studio",
    tagline: "Minimalismo claro · Ultramar",
    mode: "light",
    defaultRadius: "soft",
    defaultFont: "grotesk",
    defaultWallpaper: "alpine-mist",
    palette: {
      bg: "241 244 249",
      bgElevated: "248 250 252",
      surface: "255 255 255",
      surfaceHover: "244 247 252",
      surfaceInset: "232 238 246",
      ink: "15 23 42",
      inkMuted: "71 85 105",
      inkSubtle: "118 133 155",
      border: "15 23 42",
      borderStrong: "15 23 42",
      accent: "59 91 219",
      accentFg: "255 255 255",
      coral: "220 38 38",
      sun: "202 112 10",
      lilac: "112 72 232",
      previewBg: "#f1f4f9",
      previewSurface: "#ffffff",
      previewInk: "#0f172a",
      previewAccent: "#3b5bdb",
    },
  },
  {
    id: "swiss-brutal",
    name: "Swiss Mono",
    tagline: "Alto contraste · Grade suíça",
    mode: "dark",
    defaultRadius: "sharp",
    defaultFont: "mono",
    defaultWallpaper: "architect-grid",
    palette: {
      bg: "5 5 5",
      bgElevated: "12 12 12",
      surface: "15 15 15",
      surfaceHover: "24 24 24",
      surfaceInset: "8 8 8",
      ink: "255 255 255",
      inkMuted: "163 163 163",
      inkSubtle: "110 110 110",
      border: "255 255 255",
      borderStrong: "255 255 255",
      accent: "255 79 48",
      accentFg: "255 255 255",
      coral: "255 69 58",
      sun: "255 204 0",
      lilac: "191 155 255",
      previewBg: "#050505",
      previewSurface: "#0f0f0f",
      previewInk: "#ffffff",
      previewAccent: "#ff4f30",
    },
  },
];

export const WALLPAPER_PRESETS: {
  id: WallpaperId;
  name: string;
  description: string;
  previewCss: string;
}[] = [
  {
    id: "atelier-mesh",
    name: "Véu Editorial",
    description: "Luz arquitetônica sutil adaptada ao tema",
    previewCss:
      "radial-gradient(circle at 80% 15%, rgba(200,240,101,0.28), transparent 55%), radial-gradient(circle at 15% 85%, rgba(168,156,247,0.18), transparent 55%), #121216",
  },
  {
    id: "solid",
    name: "Matte Puro",
    description: "Fundo sólido minimalista sem distrações",
    previewCss: "linear-gradient(135deg, #16161a 0%, #0d0d10 100%)",
  },
  {
    id: "architect-grid",
    name: "Grade Suíça",
    description: "Malha técnica fina com vinheta editorial",
    previewCss:
      "linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px), #0c1018",
  },
  {
    id: "dot-matrix",
    name: "Pontilhado",
    description: "Matriz de pontos estilo Dieter Rams",
    previewCss:
      "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), #141418",
  },
  {
    id: "silk-waves",
    name: "Seda Fluida",
    description: "Ondas suaves em camadas translúcidas",
    previewCss:
      "linear-gradient(125deg, #0e1420 0%, #1c2438 40%, #131d2b 70%, #0b0f17 100%)",
  },
  {
    id: "topography",
    name: "Topografia",
    description: "Curvas de nível vetoriais de alta precisão",
    previewCss:
      "repeating-radial-gradient(circle at 30% 30%, rgba(212,180,117,0.16) 0 1px, transparent 1px 11px), #0e1411",
  },
  {
    id: "obsidian-amber",
    name: "Crepúsculo",
    description: "Atmosfera quente de galeria contemporânea",
    previewCss:
      "radial-gradient(circle at 75% 20%, rgba(232,126,70,0.42), transparent 55%), radial-gradient(circle at 20% 80%, rgba(180,83,9,0.26), transparent 60%), #120d0b",
  },
  {
    id: "alpine-mist",
    name: "Névoa Nórdica",
    description: "Degradê aéreo frio de baixa saturação",
    previewCss:
      "linear-gradient(145deg, #1b2838 0%, #2b3f57 48%, #16202c 100%)",
  },
];

export const CURATED_ACCENTS = [
  { label: "Lima Atelier", hex: "#c8f065" },
  { label: "Terracota", hex: "#c94a29" },
  { label: "Cobalto", hex: "#60a5fa" },
  { label: "Champanhe", hex: "#d4b475" },
  { label: "Esmeralda", hex: "#2dd4bf" },
  { label: "Ultramar", hex: "#4f46e5" },
  { label: "Sinal", hex: "#ff4f30" },
  { label: "Lavanda", hex: "#a78bfa" },
];

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  presetId: "noir-atelier",
  wallpaperId: "atelier-mesh",
  customWallpaper: "",
  wallpaperDim: 45,
  wallpaperBlur: 0,
  surfaceOpacity: 82,
  glassBlur: true,
  grain: true,
  radius: "editorial",
  fontStyle: "editorial",
  accentOverride: "",
  bgOverride: "",
  surfaceOverride: "",
  widgetBgMode: "sync",
  widgetBgColor: "",
  widgetBgImage: "",
  widgetOpacity: 92,
};

export function getThemePreset(id: string): ThemePreset {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}

export function hexToRgbTriplet(hex: string): string | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export function contrastingForeground(hex: string): string {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "12 12 14";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.56 ? "14 14 16" : "252 252 250";
}

export function sanitizeWallpaperUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length > 480_000) return "";
  if (
    trimmed.startsWith("data:image/jpeg;base64,") ||
    trimmed.startsWith("data:image/webp;base64,") ||
    trimmed.startsWith("data:image/png;base64,")
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") return parsed.toString();
  } catch {
    return "";
  }
  return "";
}

const VALID_WALLPAPERS = new Set<WallpaperId>([
  "atelier-mesh",
  "solid",
  "architect-grid",
  "dot-matrix",
  "silk-waves",
  "topography",
  "obsidian-amber",
  "alpine-mist",
  "custom",
]);

export function sanitizeThemeConfig(input: unknown): ThemeConfig {
  if (!input || typeof input !== "object") return { ...DEFAULT_THEME_CONFIG };
  const raw = input as Partial<ThemeConfig>;
  const preset = getThemePreset(typeof raw.presetId === "string" ? raw.presetId : DEFAULT_THEME_CONFIG.presetId);

  const wallpaperId: WallpaperId =
    typeof raw.wallpaperId === "string" && VALID_WALLPAPERS.has(raw.wallpaperId as WallpaperId)
      ? (raw.wallpaperId as WallpaperId)
      : preset.defaultWallpaper;

  const customWallpaper = sanitizeWallpaperUrl(raw.customWallpaper);
  const radius: RadiusStyle =
    raw.radius === "editorial" || raw.radius === "soft" || raw.radius === "sharp"
      ? raw.radius
      : preset.defaultRadius;
  const fontStyle: FontStyle =
    raw.fontStyle === "editorial" || raw.fontStyle === "grotesk" || raw.fontStyle === "mono"
      ? raw.fontStyle
      : preset.defaultFont;

  const accentOverride =
    typeof raw.accentOverride === "string" && hexToRgbTriplet(raw.accentOverride)
      ? raw.accentOverride.trim().toLowerCase()
      : "";
  const bgOverride =
    typeof raw.bgOverride === "string" && hexToRgbTriplet(raw.bgOverride)
      ? raw.bgOverride.trim().toLowerCase()
      : "";
  const surfaceOverride =
    typeof raw.surfaceOverride === "string" && hexToRgbTriplet(raw.surfaceOverride)
      ? raw.surfaceOverride.trim().toLowerCase()
      : "";
  const widgetBgMode: WidgetBgMode =
    raw.widgetBgMode === "sync" ||
    raw.widgetBgMode === "color" ||
    raw.widgetBgMode === "photo" ||
    raw.widgetBgMode === "transparent"
      ? raw.widgetBgMode
      : "sync";
  const widgetBgColor =
    typeof raw.widgetBgColor === "string" && hexToRgbTriplet(raw.widgetBgColor)
      ? raw.widgetBgColor.trim().toLowerCase()
      : "";
  const widgetBgImage = sanitizeWallpaperUrl(raw.widgetBgImage);

  const clamp = (n: unknown, min: number, max: number, fallback: number) => {
    const parsed = typeof n === "number" ? n : Number(n);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };

  return {
    presetId: preset.id,
    wallpaperId: wallpaperId === "custom" && !customWallpaper ? preset.defaultWallpaper : wallpaperId,
    customWallpaper,
    wallpaperDim: clamp(raw.wallpaperDim, 0, 90, DEFAULT_THEME_CONFIG.wallpaperDim),
    wallpaperBlur: clamp(raw.wallpaperBlur, 0, 20, DEFAULT_THEME_CONFIG.wallpaperBlur),
    surfaceOpacity: clamp(raw.surfaceOpacity, 45, 100, DEFAULT_THEME_CONFIG.surfaceOpacity),
    glassBlur: typeof raw.glassBlur === "boolean" ? raw.glassBlur : DEFAULT_THEME_CONFIG.glassBlur,
    grain: typeof raw.grain === "boolean" ? raw.grain : DEFAULT_THEME_CONFIG.grain,
    radius,
    fontStyle,
    accentOverride,
    bgOverride,
    surfaceOverride,
    widgetBgMode,
    widgetBgColor,
    widgetBgImage,
    widgetOpacity: clamp(raw.widgetOpacity, 15, 100, DEFAULT_THEME_CONFIG.widgetOpacity),
  };
}

function rgbTripletToHex(triplet: string): string {
  const parts = triplet
    .trim()
    .split(/\s+/)
    .map((n) => Math.min(255, Math.max(0, Number(n) || 0)));
  if (parts.length !== 3) return "#0a0a0c";
  return (
    "#" +
    parts
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export interface ResolvedWidgetTheme {
  mode: ThemeMode;
  bgMode: WidgetBgMode;
  bgHex: string;
  surfaceHex: string;
  inkHex: string;
  inkMutedHex: string;
  accentHex: string;
  coralHex: string;
  sunHex: string;
  opacity: number;
  wallpaperDim: number;
  wallpaper: string;
}

export function resolveWidgetTheme(input: unknown): ResolvedWidgetTheme {
  const safe = sanitizeThemeConfig(input);
  const preset = getThemePreset(safe.presetId);
  const p = preset.palette;

  const baseBgHex = safe.bgOverride || rgbTripletToHex(p.bg);
  const bgHex =
    safe.widgetBgMode === "color" && safe.widgetBgColor ? safe.widgetBgColor : baseBgHex;

  const wallpaper =
    safe.widgetBgMode === "photo"
      ? safe.widgetBgImage || safe.customWallpaper
      : safe.widgetBgMode === "sync" && safe.wallpaperId === "custom"
        ? safe.customWallpaper
        : "";

  // Determine light/dark text contrast based on resolved background when using custom solid color
  let effectiveMode: ThemeMode = preset.mode;
  if (safe.widgetBgMode === "color" && safe.widgetBgColor) {
    effectiveMode = contrastingForeground(safe.widgetBgColor) === "14 14 16" ? "light" : "dark";
  } else if (safe.widgetBgMode === "photo" && wallpaper) {
    effectiveMode = "dark";
  } else if (safe.widgetBgMode === "transparent") {
    effectiveMode = preset.mode;
  }

  return {
    mode: effectiveMode,
    bgMode: safe.widgetBgMode,
    bgHex: bgHex.toUpperCase(),
    surfaceHex: (safe.surfaceOverride || rgbTripletToHex(p.surface)).toUpperCase(),
    inkHex:
      effectiveMode === preset.mode
        ? rgbTripletToHex(p.ink)
        : effectiveMode === "light"
          ? "#141311"
          : "#F4F2EE",
    inkMutedHex:
      effectiveMode === preset.mode
        ? rgbTripletToHex(p.inkMuted)
        : effectiveMode === "light"
          ? "#5E5A53"
          : "#A4A29E",
    accentHex: (safe.accentOverride || rgbTripletToHex(p.accent)).toUpperCase(),
    coralHex: rgbTripletToHex(p.coral),
    sunHex: rgbTripletToHex(p.sun),
    opacity: safe.widgetBgMode === "transparent" ? Math.min(safe.widgetOpacity, 45) : safe.widgetOpacity,
    wallpaperDim: safe.wallpaperDim,
    wallpaper,
  };
}

export function applyThemeToDocument(config: ThemeConfig): void {
  if (typeof document === "undefined") return;
  const safe = sanitizeThemeConfig(config);
  const preset = getThemePreset(safe.presetId);
  const root = document.documentElement;

  root.dataset.theme = preset.id;
  root.dataset.themeMode = preset.mode;
  root.dataset.radius = safe.radius;
  root.dataset.fontStyle = safe.fontStyle;
  root.dataset.wallpaper = safe.wallpaperId;
  root.dataset.glass = safe.glassBlur ? "on" : "off";
  root.dataset.grain = safe.grain ? "on" : "off";
  root.classList.toggle("dark", preset.mode === "dark");
  root.style.colorScheme = preset.mode;

  const p = preset.palette;
  const accentRgb = safe.accentOverride ? hexToRgbTriplet(safe.accentOverride) ?? p.accent : p.accent;
  const accentFgRgb = safe.accentOverride ? contrastingForeground(safe.accentOverride) : p.accentFg;
  const bgRgb = safe.bgOverride ? hexToRgbTriplet(safe.bgOverride) ?? p.bg : p.bg;
  const surfaceRgb = safe.surfaceOverride ? hexToRgbTriplet(safe.surfaceOverride) ?? p.surface : p.surface;

  const vars: Record<string, string> = {
    "--c-bg": bgRgb,
    "--c-bg-elevated": safe.bgOverride ? bgRgb : p.bgElevated,
    "--c-surface": surfaceRgb,
    "--c-surface-hover": safe.surfaceOverride ? surfaceRgb : p.surfaceHover,
    "--c-surface-inset": safe.bgOverride ? bgRgb : p.surfaceInset,
    "--c-ink": p.ink,
    "--c-ink-muted": p.inkMuted,
    "--c-ink-subtle": p.inkSubtle,
    "--c-border": p.border,
    "--c-border-strong": p.borderStrong,
    "--c-accent": accentRgb,
    "--c-accent-fg": accentFgRgb,
    "--c-coral": p.coral,
    "--c-sun": p.sun,
    "--c-lilac": p.lilac,
    "--surface-alpha": (safe.surfaceOpacity / 100).toFixed(2),
    "--wallpaper-dim": (safe.wallpaperDim / 100).toFixed(2),
    "--wallpaper-blur": `${safe.wallpaperBlur}px`,
  };

  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

