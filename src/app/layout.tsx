import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import { ThemeProvider } from "@/components/ThemeProvider";
import { THEME_PRESETS, THEME_STORAGE_KEY } from "@/lib/theme";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Finanças Inteligentes",
    template: "%s · Finanças Inteligentes",
  },
  description:
    "Gestão financeira pessoal com cartões compartilhados, controle de parcelas, valores a receber e simulador preditivo de compras.",
  applicationName: "Finanças Inteligentes",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Finanças",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0c",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

const BOOTSTRAP_PRESETS = Object.fromEntries(
  THEME_PRESETS.map((p) => [
    p.id,
    {
      mode: p.mode,
      bg: p.palette.bg,
      bgElevated: p.palette.bgElevated,
      surface: p.palette.surface,
      surfaceHover: p.palette.surfaceHover,
      surfaceInset: p.palette.surfaceInset,
      ink: p.palette.ink,
      inkMuted: p.palette.inkMuted,
      inkSubtle: p.palette.inkSubtle,
      border: p.palette.border,
      borderStrong: p.palette.borderStrong,
      accent: p.palette.accent,
      accentFg: p.palette.accentFg,
      coral: p.palette.coral,
      sun: p.palette.sun,
      lilac: p.palette.lilac,
    },
  ]),
);

const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(!raw)return;var cfg=JSON.parse(raw);var map=${JSON.stringify(
  BOOTSTRAP_PRESETS,
)};var p=map[cfg.presetId]||map["noir-atelier"];var r=document.documentElement;var hex=function(h){if(!h)return null;var c=h.replace("#","");return /^[0-9a-fA-F]{6}$/.test(c)?parseInt(c.slice(0,2),16)+" "+parseInt(c.slice(2,4),16)+" "+parseInt(c.slice(4,6),16):null;};r.dataset.theme=cfg.presetId||"noir-atelier";r.dataset.themeMode=p.mode;r.dataset.radius=cfg.radius||"editorial";r.dataset.fontStyle=cfg.fontStyle||"editorial";r.dataset.glass=cfg.glassBlur===false?"off":"on";r.dataset.grain=cfg.grain===false?"off":"on";r.classList.toggle("dark",p.mode==="dark");r.style.colorScheme=p.mode;var s=r.style;var bg=hex(cfg.bgOverride)||p.bg;var sf=hex(cfg.surfaceOverride)||p.surface;var ac=hex(cfg.accentOverride)||p.accent;s.setProperty("--c-bg",bg);s.setProperty("--c-bg-elevated",cfg.bgOverride?bg:p.bgElevated);s.setProperty("--c-surface",sf);s.setProperty("--c-surface-hover",cfg.surfaceOverride?sf:p.surfaceHover);s.setProperty("--c-surface-inset",cfg.bgOverride?bg:p.surfaceInset);s.setProperty("--c-ink",p.ink);s.setProperty("--c-ink-muted",p.inkMuted);s.setProperty("--c-ink-subtle",p.inkSubtle);s.setProperty("--c-border",p.border);s.setProperty("--c-border-strong",p.borderStrong);s.setProperty("--c-accent",ac);s.setProperty("--c-accent-fg",p.accentFg);s.setProperty("--c-coral",p.coral);s.setProperty("--c-sun",p.sun);s.setProperty("--c-lilac",p.lilac);if(cfg.surfaceOpacity){s.setProperty("--surface-alpha",(cfg.surfaceOpacity/100).toFixed(2));}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${plusJakarta.variable} ${instrumentSerif.variable} ${ibmPlexMono.variable} dark`}
      data-theme="noir-atelier"
      data-theme-mode="dark"
      data-radius="editorial"
      data-font-style="editorial"
      data-glass="on"
      data-grain="on"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans">
        <ThemeProvider>
          <div className="relative z-10 min-h-screen">{children}</div>
          <PwaRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
