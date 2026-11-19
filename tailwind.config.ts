import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "rgb(var(--c-bg) / <alpha-value>)",
          900: "rgb(var(--c-surface) / <alpha-value>)",
          850: "rgb(var(--c-surface-hover) / <alpha-value>)",
          800: "rgb(var(--c-bg-elevated) / <alpha-value>)",
          700: "rgb(var(--c-surface-inset) / <alpha-value>)",
        },
        line: "rgb(var(--c-border) / 0.14)",
        mint: "rgb(var(--c-accent) / <alpha-value>)",
        coral: "rgb(var(--c-coral) / <alpha-value>)",
        sun: "rgb(var(--c-sun) / <alpha-value>)",
        lilac: "rgb(var(--c-lilac) / <alpha-value>)",
        accent: {
          DEFAULT: "rgb(var(--c-accent) / <alpha-value>)",
          fg: "rgb(var(--c-accent-fg) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
        serif: ["var(--font-serif)", "Georgia", "Times New Roman", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgb(var(--c-accent) / 0.24), 0 18px 48px -26px rgb(var(--c-accent) / 0.38)",
        editorial: "0 1px 0 rgb(var(--c-border) / 0.06) inset, 0 24px 48px -32px rgba(0, 0, 0, 0.55)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.42s cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
