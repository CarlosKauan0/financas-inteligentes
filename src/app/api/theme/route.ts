import { NextResponse } from "next/server";
import { requireUserApi } from "@/lib/session";
import { getSetting, setSetting } from "@/lib/settings";
import { DEFAULT_THEME_CONFIG, sanitizeThemeConfig } from "@/lib/theme";

const THEME_KEY = "ui_theme_v1";

export async function GET() {
  const user = await requireUserApi();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const raw = await getSetting(user.id, THEME_KEY);
  if (!raw) {
    return NextResponse.json({ config: DEFAULT_THEME_CONFIG, saved: false });
  }
  try {
    const parsed = JSON.parse(raw);
    return NextResponse.json({ config: sanitizeThemeConfig(parsed), saved: true });
  } catch {
    return NextResponse.json({ config: DEFAULT_THEME_CONFIG, saved: false });
  }
}

export async function POST(request: Request) {
  const user = await requireUserApi();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const clean = sanitizeThemeConfig(body?.config ?? body);
    const serialized = JSON.stringify(clean);
    if (serialized.length > 520_000) {
      return NextResponse.json(
        { error: "Imagem de papel de parede muito grande. Tente uma imagem menor." },
        { status: 413 },
      );
    }
    await setSetting(user.id, THEME_KEY, serialized);
    return NextResponse.json({ ok: true, config: clean });
  } catch {
    return NextResponse.json({ error: "Payload de tema inválido." }, { status: 400 });
  }
}
