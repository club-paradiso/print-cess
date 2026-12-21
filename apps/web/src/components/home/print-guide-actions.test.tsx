import { renderToStaticMarkup } from "react-dom/server";
import { SUPPORTED_LOCALES, translate } from "@print-cess/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrintGuideActions } from "./print-guide-actions";

describe("consolidated print guide", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(SUPPORTED_LOCALES)("keeps the scanner and rescue instructions in %s", (locale) => {
    const html = renderToStaticMarkup(<PrintGuideActions locale={locale} />);
    expect(html).toContain(`lang="${locale}"`);
    // React escapes apostrophes (among other punctuation) in text.
    for (const key of ["homeScanQrCta", "homeLostCta", "homeLostStep1", "homeLostStep3"]) {
      expect(html).toContain(renderToStaticMarkup(<>{translate(locale, key)}</>));
    }
    if (locale !== "ko") {
      expect(html).toContain(renderToStaticMarkup(<>{translate(locale, "homePrintLead")}</>));
    }
  });

  it("only permits the configured public session origin when it is an origin", () => {
    vi.stubEnv("PUBLIC_BASE_URL", "https://print.example");
    const entry = PrintGuideActions({ locale: "en" }).props.children;
    expect(entry.props.sessionOrigin).toBe("https://print.example");
    vi.stubEnv("PUBLIC_BASE_URL", "https://print.example/not-an-origin");
    const invalid = PrintGuideActions({ locale: "en" }).props.children;
    expect(invalid.props.sessionOrigin).toBeUndefined();
  });
});
