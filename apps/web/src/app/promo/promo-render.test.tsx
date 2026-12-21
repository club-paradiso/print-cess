import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/request-locale", () => ({ requestLocale: async () => "ko" }));

import PromoPage from "./page";

// Branch previews deliberately disable the browser kiosk. A real page must not
// advertise a destination that its deployment will return as 404.
describe("promo destinations in production builds", () => {
  afterEach(() => vi.unstubAllEnvs());
  it.each([true, false])("advertises the kiosk only when enabled: %s", async (enabled) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_BROWSER_KIOSK", String(enabled));
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "ux/promo-mobile-20261031");
    const html = renderToStaticMarkup(await PromoPage());
    expect(html.includes('href="/kiosk"')).toBe(enabled);
    expect(html).not.toContain('href="/start"');
    expect(html).toContain('href="#how"');
    expect(html.includes('href="/?view=kiosk"')).toBe(enabled);
    expect(html).toContain("QR 코드 찍기");
    expect(html).toContain('id="environment"');
    for (const href of ["/send", "/receive", "/scan"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });
});
