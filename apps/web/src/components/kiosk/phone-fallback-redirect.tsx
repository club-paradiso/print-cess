"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { COARSE_POINTER_QUERY, isNonDesktopScreen, PHONE_PRINT_PATH } from "@/lib/phone-at-kiosk";

function desktopScreen() {
  const coarse = window.matchMedia?.(COARSE_POINTER_QUERY).matches ?? false;
  return !isNonDesktopScreen(window.screen, coarse || window.navigator.maxTouchPoints > 1);
}

// Orientation does not affect the shorter screen side. Check once on hydration.
const subscribe = () => () => {};

const serverScreen = () => null;

/** Do not start a QR session before checking a desktop-mode phone or iPad. */
export function PhoneFallbackRedirect({ children }: { children: ReactNode }) {
  const desktop = useSyncExternalStore<boolean | null>(subscribe, desktopScreen, serverScreen);
  useEffect(() => {
    if (desktop !== false) return;
    const destination = new URL(window.location.href);
    destination.pathname = PHONE_PRINT_PATH;
    destination.searchParams.delete("view", "kiosk");
    window.location.replace(destination.href);
  }, [desktop]);
  return desktop ? children : null;
}
