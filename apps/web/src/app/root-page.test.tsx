import { afterEach, describe, expect, it, vi } from "vitest";

const { notFound, redirect } = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));

vi.mock("next/navigation", () => ({ notFound, redirect }));
vi.mock("@/components/kiosk/batch-kiosk-simulator", () => ({
  BatchKioskSimulator: () => null,
}));
vi.mock("@/components/kiosk/phone-fallback-redirect", () => ({
  PhoneFallbackRedirect: () => null,
}));

vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "accept-language": "ko-KR,ko;q=0.9" })),
}));

import type { ReactElement } from "react";

import { BatchKioskSimulator } from "@/components/kiosk/batch-kiosk-simulator";
import { PhoneFallbackRedirect } from "@/components/kiosk/phone-fallback-redirect";

import RootPage from "./page";

describe("root page", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    notFound.mockReset();
    redirect.mockReset();
  });

  it("shows the browser kiosk with links to the other features, and its URL switches", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_BROWSER_KIOSK", "true");

    const page = await RootPage({
      searchParams: Promise.resolve({ printing: "auto", sound: "off" }),
    });

    expect(redirect).not.toHaveBeenCalled();
    expect(page.type).toBe(PhoneFallbackRedirect);
    const kiosk = page.props.children as ReactElement;
    expect(kiosk.type).toBe(BatchKioskSimulator);
    expect(kiosk.props).toEqual({
      automaticPrinting: true,
      sound: false,
      services: true,
      initialLocale: "ko",
    });
  });

  it("checks the public view but lets a pinned station start immediately", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_BROWSER_KIOSK", "true");

    const station = await RootPage({ searchParams: Promise.resolve({ kiosk: "1" }) });
    expect(station.type).toBe(BatchKioskSimulator);
    const publicView = await RootPage({ searchParams: Promise.resolve({ view: "kiosk" }) });
    expect(publicView.type).toBe(PhoneFallbackRedirect);
  });

  it("sends visitors to the guide when the browser kiosk is switched off", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_BROWSER_KIOSK", "false");
    vi.stubEnv("ENABLE_DEMO_ROUTES", "false");

    await RootPage({ searchParams: Promise.resolve({}) });

    expect(redirect).toHaveBeenCalledWith("/print");
  });
});
