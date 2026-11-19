"use client";

import { useRef, useState } from "react";
import { useTheme } from "@/components/ThemeProvider";
import {
  CURATED_ACCENTS,
  getThemePreset,
  resolveWidgetTheme,
  THEME_PRESETS,
  WALLPAPER_PRESETS,
  type FontStyle,
  type RadiusStyle,
  type WidgetBgMode,
} from "@/lib/theme";
import {
  IconCheck,
  IconImage,
  IconPalette,
  IconReset,
  IconUpload,
} from "@/components/Icons";

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Formato de imagem não suportado."));
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas indisponível."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Try WebP first for superior compression, fallback to JPEG
        let dataUrl = canvas.toDataURL("image/webp", 0.78);
        if (!dataUrl.startsWith("data:image/webp") || dataUrl.length > 420_000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.74);
        }
        if (dataUrl.length > 450_000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.56);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ThemeStudio() {
  const { config, saving, saveStatus, updateConfig, applyPreset, resetTheme } = useTheme();
  const activePreset = getThemePreset(config.presetId);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const widgetFileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState(
    config.customWallpaper.startsWith("https://") ? config.customWallpaper : "",
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingWidget, setUploadingWidget] = useState(false);
  const resolvedWidget = resolveWidgetTheme(config);

  async function handleWidgetPhotoSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError("Selecione uma imagem JPG, PNG ou WebP para o widget.");
      return;
    }
    setUploadingWidget(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      updateConfig({
        widgetBgMode: "photo",
        widgetBgImage: compressed,
      });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Erro ao processar imagem do widget.");
    } finally {
      setUploadingWidget(false);
      if (widgetFileInputRef.current) widgetFileInputRef.current.value = "";
    }
  }

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError("Selecione um arquivo de imagem (JPG, PNG ou WebP).");
      return;
    }
    setUploading(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      updateConfig({
        wallpaperId: "custom",
        customWallpaper: compressed,
        surfaceOpacity: Math.min(config.surfaceOpacity, 76),
        glassBlur: true,
      });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Erro ao processar a imagem.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function applyWallpaperUrl() {
    setUploadError(null);
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      updateConfig({ wallpaperId: activePreset.defaultWallpaper, customWallpaper: "" });
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:") {
        setUploadError("Use uma URL segura iniciando com https://");
        return;
      }
      updateConfig({
        wallpaperId: "custom",
        customWallpaper: parsed.toString(),
        surfaceOpacity: Math.min(config.surfaceOpacity, 76),
        glassBlur: true,
      });
    } catch {
      setUploadError("URL de imagem inválida.");
    }
  }

  return (
    <section id="aparencia" className="panel panel-pad scroll-mt-20 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[rgb(var(--c-border)/0.08)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[rgb(var(--c-border)/0.12)] bg-[rgb(var(--c-accent)/0.12)] text-[rgb(var(--c-accent))]">
              <IconPalette size={15} />
            </span>
            <h2 className="editorial-heading text-lg font-semibold tracking-tight text-[rgb(var(--c-ink))] sm:text-xl">
              Estúdio Visual & Temas
            </h2>
          </div>
          <p className="mt-1 text-xs text-[rgb(var(--c-ink-muted))]">
            Escolha uma direção estética, personalize o papel de parede e ajuste transparência, tipografia e cantos em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {saving ? (
            <span className="chip font-mono text-[10px]">Sincronizando...</span>
          ) : saveStatus === "saved" ? (
            <span className="chip border-[rgb(var(--c-accent)/0.3)] bg-[rgb(var(--c-accent)/0.1)] font-mono text-[10px] text-[rgb(var(--c-accent))]">
              <IconCheck size={12} /> Salvo na conta
            </span>
          ) : null}
          <button type="button" onClick={resetTheme} className="btn-ghost btn-xs">
            <IconReset size={13} /> Restaurar padrão
          </button>
        </div>
      </div>

      {/* 1. Theme Presets Gallery */}
      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <span className="stat-label">01 · Predefinições de tema</span>
          <span className="font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
            {activePreset.name} ({activePreset.mode === "dark" ? "Escuro" : "Claro"})
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {THEME_PRESETS.map((preset) => {
            const selected = config.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`group relative overflow-hidden border p-3 text-left transition-all duration-200 ${selected
                    ? "border-[rgb(var(--c-accent))] ring-1 ring-[rgb(var(--c-accent)/0.35)]"
                    : "border-[rgb(var(--c-border)/0.1)] hover:border-[rgb(var(--c-border)/0.24)]"
                  }`}
                style={{
                  borderRadius: "var(--radius-md)",
                  backgroundColor: "rgb(var(--c-surface-inset) / 0.55)",
                }}
              >
                {/* Miniature UI Preview */}
                <div
                  className="relative mb-2.5 h-16 w-full overflow-hidden border p-2"
                  style={{
                    borderRadius: "var(--radius-sm)",
                    backgroundColor: preset.palette.previewBg,
                    borderColor:
                      preset.mode === "light" ? "rgba(15,15,15,0.12)" : "rgba(255,255,255,0.1)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="h-1.5 w-8 rounded-full opacity-75"
                      style={{ backgroundColor: preset.palette.previewInk }}
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.palette.previewAccent }}
                    />
                  </div>
                  <div
                    className="mt-2.5 flex items-end justify-between rounded p-1.5"
                    style={{
                      backgroundColor: preset.palette.previewSurface,
                      border:
                        preset.mode === "light"
                          ? "1px solid rgba(15,15,15,0.08)"
                          : "1px solid rgba(255,255,255,0.07)",
                    }}
                  >
                    <div className="space-y-1">
                      <span
                        className="block h-1 w-6 rounded-full opacity-35"
                        style={{ backgroundColor: preset.palette.previewInk }}
                      />
                      <span
                        className="block h-2 w-12 rounded-sm"
                        style={{ backgroundColor: preset.palette.previewAccent }}
                      />
                    </div>
                    <span
                      className="h-1.5 w-5 rounded-full opacity-25"
                      style={{ backgroundColor: preset.palette.previewInk }}
                    />
                  </div>
                </div>

                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[rgb(var(--c-ink))]">
                      {preset.name}
                    </p>
                    <p className="truncate text-[10px] text-[rgb(var(--c-ink-subtle))]">
                      {preset.tagline}
                    </p>
                  </div>
                  {selected && (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--c-accent))] text-[rgb(var(--c-accent-fg))]">
                      <IconCheck size={10} />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Wallpaper Studio */}
      <div className="border-t border-[rgb(var(--c-border)/0.08)] pt-5">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="stat-label">02 · Papel de parede & textura de fundo</span>
          <span className="font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
            {config.wallpaperId === "custom"
              ? "Imagem personalizada"
              : WALLPAPER_PRESETS.find((w) => w.id === config.wallpaperId)?.name}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {WALLPAPER_PRESETS.map((wp) => {
            const active = config.wallpaperId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => updateConfig({ wallpaperId: wp.id })}
                className={`group flex flex-col overflow-hidden border text-left transition ${active
                    ? "border-[rgb(var(--c-accent))] ring-1 ring-[rgb(var(--c-accent)/0.35)]"
                    : "border-[rgb(var(--c-border)/0.1)] hover:border-[rgb(var(--c-border)/0.24)]"
                  }`}
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <div
                  className="h-12 w-full"
                  style={{
                    background: wp.previewCss,
                    backgroundSize:
                      wp.id === "architect-grid"
                        ? "12px 12px, 12px 12px, auto"
                        : wp.id === "dot-matrix"
                          ? "8px 8px, auto"
                          : "cover",
                  }}
                />
                <div
                  className="flex items-center justify-between gap-1 px-2.5 py-2"
                  style={{ backgroundColor: "rgb(var(--c-surface-inset) / 0.7)" }}
                >
                  <span className="truncate text-[11px] font-medium text-[rgb(var(--c-ink))]">
                    {wp.name}
                  </span>
                  {active && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[rgb(var(--c-accent))]" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Wallpaper Upload & URL */}
        <div
          className="mt-3 border border-dashed border-[rgb(var(--c-border)/0.16)] p-3.5"
          style={{
            borderRadius: "var(--radius-md)",
            backgroundColor: "rgb(var(--c-surface-inset) / 0.4)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <IconImage size={15} className="text-[rgb(var(--c-accent))]" />
              <span className="text-xs font-semibold text-[rgb(var(--c-ink))]">
                Seu próprio papel de parede
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="btn-primary btn-xs"
              >
                <IconUpload size={13} /> {uploading ? "Otimizando..." : "Enviar foto do aparelho"}
              </button>
              {config.customWallpaper && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlDraft("");
                    updateConfig({
                      wallpaperId: activePreset.defaultWallpaper,
                      customWallpaper: "",
                    });
                  }}
                  className="btn-ghost btn-xs"
                >
                  Remover foto
                </button>
              )}
            </div>
          </div>

          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="Ou cole o link https:// de uma imagem (Unsplash, etc.)"
              className="input flex-1 py-2 text-xs"
            />
            <button type="button" onClick={applyWallpaperUrl} className="btn-ghost btn-xs shrink-0">
              Aplicar link
            </button>
          </div>
          {uploadError && (
            <p className="mt-2 text-[11px] text-[rgb(var(--c-coral))]">{uploadError}</p>
          )}
          <p className="mt-2 text-[10px] text-[rgb(var(--c-ink-subtle))]">
            Fotos enviadas são otimizadas automaticamente para abrir rápido no computador e no aplicativo Android.
          </p>
        </div>
      </div>

      {/* 3. Fine-tuning Surface, Accent, Typography & Geometry */}
      <div className="grid gap-5 border-t border-[rgb(var(--c-border)/0.08)] pt-5 md:grid-cols-2">
        {/* Accent + Free Color Pickers */}
        <div className="space-y-4">
          <div>
            <span className="stat-label mb-2.5 block">03 · Cor de destaque</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => updateConfig({ accentOverride: "" })}
                className={`chip cursor-pointer transition ${!config.accentOverride
                    ? "border-[rgb(var(--c-accent))] text-[rgb(var(--c-ink))]"
                    : ""
                  }`}
              >
                Padrão
              </button>
              {CURATED_ACCENTS.map((item) => {
                const active = config.accentOverride.toLowerCase() === item.hex.toLowerCase();
                return (
                  <button
                    key={item.hex}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => updateConfig({ accentOverride: item.hex })}
                    className={`h-7 w-7 rounded-full border transition hover:scale-110 ${active
                        ? "ring-2 ring-[rgb(var(--c-ink))] ring-offset-2 ring-offset-[rgb(var(--c-surface))]"
                        : "border-[rgb(var(--c-border)/0.2)]"
                      }`}
                    style={{ backgroundColor: item.hex }}
                  />
                );
              })}
              <label
                className="flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-[rgb(var(--c-border)/0.14)] px-2 text-[10px] text-[rgb(var(--c-ink-muted))]"
                title="Escolher qualquer cor de destaque"
              >
                <span>Livre</span>
                <input
                  type="color"
                  value={config.accentOverride || activePreset.palette.previewAccent}
                  onChange={(e) => updateConfig({ accentOverride: e.target.value })}
                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
            </div>
          </div>

          <div>
            <span className="stat-label mb-2 block">Fundo & Cartões (cor livre)</span>
            <div className="flex flex-wrap items-center gap-2">
              <label
                className="inline-flex cursor-pointer items-center gap-2 border border-[rgb(var(--c-border)/0.12)] px-2.5 py-1.5 text-[11px] text-[rgb(var(--c-ink-muted))] hover:border-[rgb(var(--c-border)/0.24)]"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <input
                  type="color"
                  value={config.bgOverride || activePreset.palette.previewBg}
                  onChange={(e) => updateConfig({ bgOverride: e.target.value })}
                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Cor do fundo</span>
              </label>
              <label
                className="inline-flex cursor-pointer items-center gap-2 border border-[rgb(var(--c-border)/0.12)] px-2.5 py-1.5 text-[11px] text-[rgb(var(--c-ink-muted))] hover:border-[rgb(var(--c-border)/0.24)]"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <input
                  type="color"
                  value={config.surfaceOverride || activePreset.palette.previewSurface}
                  onChange={(e) => updateConfig({ surfaceOverride: e.target.value })}
                  className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Cor dos cartões</span>
              </label>
              {(config.bgOverride || config.surfaceOverride) && (
                <button
                  type="button"
                  onClick={() => updateConfig({ bgOverride: "", surfaceOverride: "" })}
                  className="btn-ghost btn-xs"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Typography & Corner Geometry */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="stat-label block mb-2">Tipografia</span>
            <div className="grid gap-1.5">
              {(
                [
                  { id: "editorial", label: "Editorial Serif" },
                  { id: "grotesk", label: "Neo-Grotesk" },
                  { id: "mono", label: "Suíço Mono" },
                ] as { id: FontStyle; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateConfig({ fontStyle: opt.id })}
                  className={`border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${config.fontStyle === opt.id
                      ? "border-[rgb(var(--c-accent))] bg-[rgb(var(--c-accent)/0.12)] text-[rgb(var(--c-ink))]"
                      : "border-[rgb(var(--c-border)/0.1)] text-[rgb(var(--c-ink-muted))] hover:border-[rgb(var(--c-border)/0.22)]"
                    }`}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="stat-label block mb-2">Cantos</span>
            <div className="grid gap-1.5">
              {(
                [
                  { id: "editorial", label: "Editorial (16px)" },
                  { id: "soft", label: "Orgânico (22px)" },
                  { id: "sharp", label: "Suíço Reto (4px)" },
                ] as { id: RadiusStyle; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateConfig({ radius: opt.id })}
                  className={`border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${config.radius === opt.id
                      ? "border-[rgb(var(--c-accent))] bg-[rgb(var(--c-accent)/0.12)] text-[rgb(var(--c-ink))]"
                      : "border-[rgb(var(--c-border)/0.1)] text-[rgb(var(--c-ink-muted))] hover:border-[rgb(var(--c-border)/0.22)]"
                    }`}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Sliders & Atmospheric Effects */}
      <div className="grid gap-4 border-t border-[rgb(var(--c-border)/0.08)] pt-5 sm:grid-cols-3">
        <label className="block">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="stat-label">Opacidade dos cartões</span>
            <span className="font-mono text-[11px] text-[rgb(var(--c-ink))]">
              {config.surfaceOpacity}%
            </span>
          </div>
          <input
            type="range"
            min={45}
            max={100}
            value={config.surfaceOpacity}
            onChange={(e) => updateConfig({ surfaceOpacity: Number(e.target.value) })}
            className="atelier-range w-full"
          />
        </label>

        <label className="block">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="stat-label">Véu sobre a foto</span>
            <span className="font-mono text-[11px] text-[rgb(var(--c-ink))]">
              {config.wallpaperDim}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={90}
            value={config.wallpaperDim}
            onChange={(e) => updateConfig({ wallpaperDim: Number(e.target.value) })}
            className="atelier-range w-full"
          />
        </label>

        <label className="block">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="stat-label">Desfoque da foto</span>
            <span className="font-mono text-[11px] text-[rgb(var(--c-ink))]">
              {config.wallpaperBlur}px
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={20}
            value={config.wallpaperBlur}
            onChange={(e) => updateConfig({ wallpaperBlur: Number(e.target.value) })}
            className="atelier-range w-full"
          />
        </label>
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2.5 border border-[rgb(var(--c-border)/0.1)] px-3.5 py-2 text-xs text-[rgb(var(--c-ink-muted))] transition hover:border-[rgb(var(--c-border)/0.22)]" style={{ borderRadius: "var(--radius-sm)" }}>
          <input
            type="checkbox"
            checked={config.glassBlur}
            onChange={(e) => updateConfig({ glassBlur: e.target.checked })}
            className="h-3.5 w-3.5 accent-[rgb(var(--c-accent))]"
          />
          <span>Vidro fosco nos cartões (Glassmorphism)</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2.5 border border-[rgb(var(--c-border)/0.1)] px-3.5 py-2 text-xs text-[rgb(var(--c-ink-muted))] transition hover:border-[rgb(var(--c-border)/0.22)]" style={{ borderRadius: "var(--radius-sm)" }}>
          <input
            type="checkbox"
            checked={config.grain}
            onChange={(e) => updateConfig({ grain: e.target.checked })}
            className="h-3.5 w-3.5 accent-[rgb(var(--c-accent))]"
          />
          <span>Granulação de filme editorial (Film Grain)</span>
        </label>
      </div>

      {/* 5. Android Home Screen Widget Studio */}
      <div className="border-t border-[rgb(var(--c-border)/0.08)] pt-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="stat-label">04 · Fundo do Widget (tela inicial do Android)</span>
          <span className="font-mono text-[10px] text-[rgb(var(--c-ink-subtle))]">
            Sincroniza automaticamente com o APK
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: "sync", label: "Igual ao app" },
                  { id: "color", label: "Cor livre" },
                  { id: "photo", label: "Foto própria" },
                  { id: "transparent", label: "Transparente" },
                ] as { id: WidgetBgMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateConfig({ widgetBgMode: opt.id })}
                  className={`border px-2.5 py-2 text-center text-[11px] font-medium transition ${
                    config.widgetBgMode === opt.id
                      ? "border-[rgb(var(--c-accent))] bg-[rgb(var(--c-accent)/0.14)] text-[rgb(var(--c-ink))]"
                      : "border-[rgb(var(--c-border)/0.1)] text-[rgb(var(--c-ink-muted))] hover:border-[rgb(var(--c-border)/0.22)]"
                  }`}
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {config.widgetBgMode === "color" && (
              <div className="flex flex-wrap items-center gap-2.5">
                <label
                  className="inline-flex cursor-pointer items-center gap-2 border border-[rgb(var(--c-border)/0.12)] px-3 py-1.5 text-xs text-[rgb(var(--c-ink-muted))]"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <input
                    type="color"
                    value={config.widgetBgColor || resolvedWidget.bgHex}
                    onChange={(e) => updateConfig({ widgetBgColor: e.target.value })}
                    className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Escolher cor do fundo do widget</span>
                </label>
              </div>
            )}

            {config.widgetBgMode === "photo" && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={widgetFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleWidgetPhotoSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => widgetFileInputRef.current?.click()}
                  disabled={uploadingWidget}
                  className="btn-primary btn-xs"
                >
                  <IconUpload size={13} />{" "}
                  {uploadingWidget ? "Otimizando..." : "Escolher foto para o widget"}
                </button>
                {config.widgetBgImage && (
                  <button
                    type="button"
                    onClick={() => updateConfig({ widgetBgImage: "" })}
                    className="btn-ghost btn-xs"
                  >
                    Usar foto do app
                  </button>
                )}
              </div>
            )}

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="stat-label">Opacidade do widget</span>
                <span className="font-mono text-[11px] text-[rgb(var(--c-ink))]">
                  {resolvedWidget.opacity}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                value={config.widgetOpacity}
                onChange={(e) => updateConfig({ widgetOpacity: Number(e.target.value) })}
                className="atelier-range w-full"
              />
            </label>
          </div>

          {/* Live Android Widget Preview */}
          <div
            className="relative overflow-hidden border border-[rgb(var(--c-border)/0.12)] p-4"
            style={{
              borderRadius: "20px",
              backgroundImage:
                "repeating-conic-gradient(rgba(128,128,128,0.12) 0% 25%, transparent 0% 50%)",
              backgroundSize: "16px 16px",
            }}
          >
            <div
              className="relative overflow-hidden p-4 shadow-lg"
              style={{
                borderRadius: "18px",
                border: `1px solid ${resolvedWidget.mode === "light" ? "rgba(20,19,17,0.12)" : "rgba(255,255,255,0.14)"}`,
              }}
            >
              {/* Simulated Widget Background Layer */}
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundColor: resolvedWidget.bgHex,
                  opacity: resolvedWidget.opacity / 100,
                }}
              />
              {resolvedWidget.wallpaper && (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center"
                    style={{
                      backgroundImage: `url("${resolvedWidget.wallpaper.replace(/"/g, '\\"')}")`,
                      opacity: resolvedWidget.opacity / 100,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      backgroundColor: resolvedWidget.bgHex,
                      opacity: Math.min(0.85, resolvedWidget.wallpaperDim / 100),
                    }}
                  />
                </>
              )}

              {/* Foreground Preview Content */}
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono text-[9px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: resolvedWidget.accentHex }}
                  >
                    PRÉVIA DO WIDGET
                  </span>
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                    style={{
                      color: resolvedWidget.accentHex,
                      backgroundColor:
                        resolvedWidget.mode === "light"
                          ? "rgba(0,0,0,0.06)"
                          : "rgba(255,255,255,0.1)",
                    }}
                  >
                    ↻
                  </span>
                </div>
                <p className="mt-1 text-[10px]" style={{ color: resolvedWidget.inkMutedHex }}>
                  Saldo do bolso
                </p>
                <p
                  className="font-mono text-xl font-bold tracking-tight"
                  style={{ color: resolvedWidget.accentHex }}
                >
                  R$ 1.240,00
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <div
                    className="rounded-xl px-2.5 py-1.5"
                    style={{
                      backgroundColor:
                        resolvedWidget.mode === "light"
                          ? "rgba(0,0,0,0.05)"
                          : "rgba(255,255,255,0.08)",
                    }}
                  >
                    <p
                      className="text-[8px] font-bold uppercase"
                      style={{ color: resolvedWidget.sunHex }}
                    >
                      A receber
                    </p>
                    <p
                      className="font-mono text-[11px] font-bold"
                      style={{ color: resolvedWidget.inkHex }}
                    >
                      R$ 420,00
                    </p>
                  </div>
                  <div
                    className="rounded-xl px-2.5 py-1.5"
                    style={{
                      backgroundColor:
                        resolvedWidget.mode === "light"
                          ? "rgba(0,0,0,0.05)"
                          : "rgba(255,255,255,0.08)",
                    }}
                  >
                    <p
                      className="text-[8px] font-bold uppercase"
                      style={{ color: resolvedWidget.coralHex }}
                    >
                      Faturas
                    </p>
                    <p
                      className="font-mono text-[11px] font-bold"
                      style={{ color: resolvedWidget.inkHex }}
                    >
                      R$ 1.710,27
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

