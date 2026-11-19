"use client";

import { useEffect, useState } from "react";

type NativeWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
  FinancasNative?: {
    openGoogleLogin?: (url: string) => void;
  };
};

export function GoogleLoginButton({ next }: { next: string }) {
  const [isNativeApp, setIsNativeApp] = useState(false);

  useEffect(() => {
    const win = window as NativeWindow;
    const hasBridge = Boolean(win.FinancasNative?.openGoogleLogin);
    const isCap = Boolean(win.Capacitor?.isNativePlatform?.());
    const isAndroidWv = /Android/.test(navigator.userAgent) && /; wv\)/.test(navigator.userAgent);
    if (hasBridge || isCap || isAndroidWv) {
      setIsNativeApp(true);
    }
  }, []);

  const params = new URLSearchParams({ next });
  if (isNativeApp) params.set("app", "1");
  const relativeHref = `/api/auth/google/start?${params.toString()}`;

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    const win = window as NativeWindow;
    if (win.FinancasNative?.openGoogleLogin) {
      event.preventDefault();
      const fullUrl = new URL(relativeHref, window.location.origin).toString();
      win.FinancasNative.openGoogleLogin(fullUrl);
    }
  }

  return (
    <a
      href={relativeHref}
      onClick={handleClick}
      className="btn-ghost mt-3 flex w-full items-center justify-center gap-2"
    >
      <span className="text-base font-bold">G</span> Entrar com Google
    </a>
  );
}
