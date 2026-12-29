import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test, type Browser } from "@playwright/test";

const PHONES = {
  iPhone: devices["iPhone 15"],
  Android: devices["Pixel 7"],
};

async function phonePage(browser: Browser, phone: keyof typeof PHONES) {
  // Keep the descriptor's viewport, touch and user agent, but run it in the
  // project's own browser.
  const descriptor: Partial<(typeof PHONES)[typeof phone]> = { ...PHONES[phone] };
  delete descriptor.defaultBrowserType;
  const context = await browser.newContext({ ...descriptor, locale: "en-US" });
  return { context, page: await context.newPage() };
}

for (const phone of Object.keys(PHONES) as (keyof typeof PHONES)[]) {
  test(`${phone}: public links show the desktop kiosk`, async ({ browser }) => {
    const { context, page } = await phonePage(browser, phone);
    for (const path of ["/", "/?view=kiosk"]) {
      await page.goto(path);
      await expect(page).toHaveURL(path);
      await expect(page.locator(".kiosk-qr img")).toBeVisible();
      await expect(page.locator(".kiosk-services")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
    await context.close();
  });

  test(`${phone}: /print still opens the phone tools directly`, async ({ browser }) => {
    const { context, page } = await phonePage(browser, phone);
    await page.goto("/print");
    await expect(page).toHaveURL(/\/print$/u);
    await expect(page.locator(".kiosk-qr, video[src]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Scan QR code" })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
    await context.close();
  });
}

test("a touch station stays on the kiosk after clearing its pin", async ({ browser }) => {
  const { context, page } = await phonePage(browser, "Android");
  await page.goto("/?kiosk=1");
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/u);
  await expect(page.locator(".kiosk-qr img")).toBeVisible();

  await page.goto("/?kiosk=0");
  await expect(page).toHaveURL(/\/\?kiosk=0$/u);
  expect((await context.cookies()).some((cookie) => cookie.name === "pc_kiosk")).toBe(false);
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/u);
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
  await context.close();
});

test("a phone with a desktop user agent keeps the kiosk after hydration", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    hasTouch: true,
    // Safari with a desktop user agent sends no mobile client hint, and
    // Chromium would send one for `isMobile`, so leave it off.
    isMobile: false,
    locale: "en-US",
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/u);
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
  await context.close();
});

test("an iPad mini in portrait (desktop user agent, touch) opens the kiosk", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 744, height: 1133 },
    screen: { width: 744, height: 1133 },
    hasTouch: true,
    // Safari with a desktop user agent sends no mobile client hint, and
    // Chromium would send one for `isMobile`, so leave it off.
    isMobile: false,
    locale: "en-US",
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/u);
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await context.close();
});

test("a desktop browser keeps the kiosk at the root address", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/u);
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
  await page.goto("/?view=kiosk");
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
});

test("mobile print entry keeps the query through reload and back", async ({ browser }) => {
  const { context, page } = await phonePage(browser, "iPhone");
  await page.goto("/print?tag=one&tag=two#tools");
  const target = /\/print\?tag=one&tag=two#tools$/u;
  await expect(page).toHaveURL(target);
  await page.reload();
  await expect(page).toHaveURL(target);
  await page.locator('a[href="/send"]').click();
  await expect(page).toHaveURL(/\/send$/u);
  await page.goBack();
  await expect(page).toHaveURL(target);
  await context.close();
});
