import { afterEach, describe, expect, it, vi } from "vitest";

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/components/kiosk/home-kiosk", () => ({
  HomeKiosk: () => null,
}));
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "accept-language": "ko-KR,ko;q=0.9" })),
}));

import { HomeKiosk } from "@/components/kiosk/home-kiosk";
import RootPage from "./page";

describe("root page", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    redirect.mockReset();
  });

  it("shows the browser kiosk with links to the other features, and its URL switches", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_BROWSER_KIOSK", "true");

    const kiosk = await RootPage({
      searchParams: Promise.resolve({ printing: "auto", sound: "off" }),
    });

    expect(redirect).not.toHaveBeenCalled();
    expect(kiosk.type).toBe(HomeKiosk);
    expect(kiosk.props).toEqual({
      automaticPrinting: true,
      sound: false,
      forcePrint: true,
      phoneHint: false,
      initialLocale: "ko",
    });
  });

  it("sends visitors to the guide when the browser kiosk is switched off", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_BROWSER_KIOSK", "false");
    vi.stubEnv("ENABLE_DEMO_ROUTES", "false");

    await RootPage({ searchParams: Promise.resolve({}) });

    expect(redirect).toHaveBeenCalledWith("/print");
  });
});
