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
  test(`${phone}: public links keep the kiosk layout in receive mode`, async ({ browser }) => {
    const { context, page } = await phonePage(browser, phone);
    for (const path of ["/", "/?view=kiosk"]) {
      await page.goto(path);
      await expect(page).toHaveURL(path);
      await expect(page.locator(".kiosk-qr img")).toBeVisible();
      await expect(page.locator("main")).toHaveAttribute("data-qr-mode", "receive");
      await expect(page.locator(".kiosk-services")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
    await context.close();
  });

  test(`${phone}: old /print links go straight to the receiving QR`, async ({ browser }) => {
    const { context, page } = await phonePage(browser, phone);
    await page.goto("/print");
    await expect(page).toHaveURL("/");
    await expect(page.locator('main[data-qr-mode="receive"] .kiosk-qr img')).toBeVisible();
    await expect(page.locator(".print-tools, .print-entry__actions, video[src]")).toHaveCount(0);
    await expect(page.locator('a[href="/qr"]')).toBeVisible();
    await page.locator('a[href="/qr"]').click();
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
  await expect(page.locator(".kiosk-qr")).toHaveAttribute("data-session-url", /\/s\//u);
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
  await expect(page.locator(".kiosk-qr")).toHaveAttribute("data-session-url", /\/s\//u);
  await page.goto("/?view=kiosk");
  await expect(page.locator(".kiosk-qr img")).toBeVisible();
});

test("a retired bookmark keeps its query on the QR home through reload and back", async ({
  browser,
}) => {
  const { context, page } = await phonePage(browser, "iPhone");
  await page.goto("/print?tag=one&tag=two#tools");
  const target = /\/\?tag=one&tag=two#tools$/u;
  await expect(page).toHaveURL(target);
  await page.reload();
  await expect(page).toHaveURL(target);
  await page.locator('a[href="/send"]').click();
  await expect(page).toHaveURL(/\/send$/u);
  await page.goBack();
  await expect(page).toHaveURL(target);
  await context.close();
});

test("a phone shows a single-use invitation and receives the original file without printing", async ({
  browser,
}) => {
  const { context, page } = await phonePage(browser, "iPhone");
  const sender = await phonePage(browser, "Android");
  const printRequests: string[] = [];
  for (const device of [context, sender.context]) {
    device.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/kiosk/sessions") printRequests.push("print");
    });
    await device.addInitScript(() => {
      window.print = () => {
        document.body.dataset.printed = "yes";
      };
    });
  }
  try {
    await page.goto("/");
    const qr = page.locator(".kiosk-qr");
    await expect(qr).toHaveAttribute("data-session-url", /\/send\/to#i=[0-9A-Z]{12}$/u, {
      timeout: 45000,
    });
    const invitation = (await qr.getAttribute("data-session-url"))!;
    await sender.page.goto(invitation);
    await expect(sender.page.locator(".drop-pick")).toBeVisible({ timeout: 45000 });
    await expect(page.locator(".kiosk-qr img")).toHaveCount(0);
    const duplicate = await sender.context.newPage();
    await duplicate.goto(invitation);
    await expect(
      duplicate.getByRole("heading", { name: /unavailable|연결할 수 없어요/u }),
    ).toBeVisible();
    await duplicate.close();
    const bytes = Buffer.from("Print-cess QR transfer\n한글\n".repeat(140));
    await sender.page
      .getByTestId("drop-file-input")
      .setInputFiles({ name: "phone.txt", mimeType: "text/plain", buffer: bytes });
    await sender.page.getByRole("button", { name: /Send these files|이 파일 보내기/u }).click();
    await expect(page.getByText("phone.txt")).toBeVisible({ timeout: 60000 });
    await expect(page).toHaveURL(/\/receive$/u);
    await expect(sender.page.locator(".drop-qr")).toHaveCount(0);
    const pending = page.waitForEvent("download", { timeout: 60000 });
    await page.getByRole("button", { name: /Save to my phone|휴대전화에 저장하기/u }).click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe("phone.txt");
    const chunks: Buffer[] = [];
    for await (const part of await file.createReadStream()) chunks.push(part as Buffer);
    expect(Buffer.concat(chunks)).toEqual(bytes);
    expect(printRequests).toEqual([]);
    await expect(page.locator("body")).not.toHaveAttribute("data-printed", "yes");
  } finally {
    await context.close();
    await sender.context.close();
  }
});

test("idle phone invitations release the screen and only renew on request", async ({ browser }) => {
  const { context, page } = await phonePage(browser, "iPhone");
  try {
    let rooms = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && new URL(request.url()).pathname === "/api/bulk/rooms")
        rooms++;
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "wakeLock", {
        value: {
          request: async () => {
            document.body.dataset.awake = "yes";
            return {
              release: async () => {
                document.body.dataset.awake = "no";
              },
            };
          },
        },
      });
    });
    await page.goto("/");
    const qr = page.locator(".kiosk-qr img");
    await expect(qr).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-awake", "yes");
    await page.clock.setFixedTime(new Date((await page.evaluate(() => Date.now())) + 360_000));
    const renew = page.getByRole("button", { name: /새 QR 코드 만들기|Create a new QR code/u });
    await expect(renew).toBeVisible({ timeout: 15000 });
    await expect(qr).toHaveCount(0);
    await expect(page.locator("body")).toHaveAttribute("data-awake", "no");
    expect(rooms).toBe(1);
    await renew.click();
    await expect(qr).toBeVisible();
    expect(rooms).toBe(2);
  } finally {
    await context.close();
  }
});
