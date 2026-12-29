import { expect, test } from "@playwright/test";

test("@viewport the retired promo and its videos are unavailable", async ({ page }) => {
  const response = await page.goto("/promo#how");
  expect(response?.status()).toBe(404);
  await expect(page.locator("video")).toHaveCount(0);
  const film = await page.request.get("/promo/airport-720.mp4");
  expect(film.status()).toBe(404);
});

test("legacy bookmarks redirect to home and link directly to each service without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/print");
  await expect(page).toHaveURL("/");
  await expect(page.locator(".print-tools")).toHaveCount(0);
  for (const path of ["/send", "/receive", "/scan"]) {
    await expect(page.locator(`a[href="${path}"]`)).toBeVisible();
  }
  await expect(page.locator('a[href*="promo"], a[href*="kiosk"], video[src]')).toHaveCount(0);
  await context.close();
});

test("@viewport legal documents open as readable pages with no sideways scroll", async ({
  page,
}) => {
  await page.goto("/qr");
  await page.getByRole("button", { name: "Scan QR code" }).click();
  await page.getByRole("button", { name: "I can't find the screen" }).click();
  const footer = page.locator("footer");
  for (const [name, path] of [
    ["개인정보 처리방침", "/legal/privacy"],
    ["이용약관", "/legal/terms"],
    ["보안 정책", "/legal/security"],
    ["라이선스·오픈소스 고지", "/legal/licenses"],
  ] as const) {
    const link = footer.getByRole("link", { name, exact: true });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(link).toHaveAttribute("href", path);
  }

  await footer.getByRole("link", { name: "개인정보 처리방침", exact: true }).click();
  await expect(page).toHaveURL(/\/legal\/privacy$/u);
  await expect(page.getByRole("heading", { level: 1, name: "개인정보 처리방침" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "한눈에 보기" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  for (const path of ["/legal/terms", "/legal/security", "/legal/licenses", "/legal"]) {
    await page.goto(path);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      path,
    ).toBeLessThanOrEqual(0);
  }
});
