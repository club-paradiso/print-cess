import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import {
  createBoundaryBytes,
  createSidewaysSyntheticJpeg,
  createSyntheticJpeg,
  createSyntheticPdf,
  createSyntheticPng,
} from "@print-cess/test-fixtures";

/**
 * Playwright refuses in-memory upload buffers above 50 MiB, which is exactly
 * the product limit, so the one-byte-over fixture travels as a file on disk.
 */
function writeOversizedPdf(): { path: string; cleanup: () => void } {
  const directory = mkdtempSync(join(tmpdir(), "print-cess-e2e-"));
  const path = join(directory, "too-large.pdf");
  writeFileSync(path, createBoundaryBytes(1), { mode: 0o600 });
  return { path, cleanup: () => rmSync(directory, { recursive: true, force: true }) };
}

async function openSession(page: Page, kioskPath = "/kiosk"): Promise<string> {
  await page.goto(kioskPath);
  await expect(page.getByText("QR 코드를 카메라로 비추세요", { exact: true })).toBeVisible();
  const qr = page.locator(".kiosk-qr");
  await expect(qr).toHaveAttribute("data-session-url", /#t=/u, { timeout: 60_000 });
  return (await qr.getAttribute("data-session-url"))!;
}

async function openMobile(
  kiosk: Page,
  context: BrowserContext,
  kioskPath = "/kiosk",
): Promise<{ mobile: Page; sessionUrl: string }> {
  const sessionUrl = await openSession(kiosk, kioskPath);
  const mobile = await context.newPage();
  await mobile.goto(sessionUrl);
  await expect(mobile.getByRole("heading", { name: "Pick files to print" })).toBeVisible({
    timeout: 20_000,
  });
  return { mobile, sessionUrl };
}

test("mobile PNG flow encrypts, uploads, consumes once, and completes", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context, "/kiosk?printing=auto");
  await mobile.getByTestId("file-input").setInputFiles({
    name: "synthetic-ticket.png",
    mimeType: "image/png",
    buffer: Buffer.from(await createSyntheticPng(800, 1100)),
  });
  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible();
  const preview = mobile.getByRole("img", { name: "Preview of the file you picked" });
  await expect(preview).toBeVisible();
  await expect
    .poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await mobile.getByRole("button", { name: "Print 1 copy" }).click();
  await expect(page.getByRole("heading", { name: "인쇄가 시작됐어요" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText("파일 1개를 프린터로 보냈어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "인쇄 창 다시 열기" })).toHaveCount(0);
  const download = page.getByRole("link", { name: "파일 다운로드 (직원용)" });
  await expect(download).toHaveAttribute("download", "print-cess-document.png");
  await expect(download).toHaveAttribute("href", /^blob:/u);
  await expect(mobile.getByRole("heading", { name: "All done" })).toBeVisible({
    timeout: 60_000,
  });

  const clearSiteData = mobile.waitForRequest(
    (request) => request.url().endsWith("/api/session-end"),
    { timeout: 15_000 },
  );
  await mobile.getByRole("button", { name: "Close this page" }).click();
  await clearSiteData;

  if (!mobile.isClosed()) {
    await expect(mobile.getByRole("heading", { name: "Printing is finished" })).toBeVisible();
    await expect(mobile.getByRole("button", { name: "Need help?" })).toHaveCount(0);
    expect(mobile.url()).not.toMatch(/#/u);
  }
});

async function recordPickerCalls(kiosk: Page): Promise<() => Promise<string[]>> {
  await kiosk.addInitScript(() => {
    const calls: string[] = [];
    Object.defineProperty(window, "__printCessPickerCalls", { value: calls });
    for (const name of ["showSaveFilePicker", "showDirectoryPicker", "showOpenFilePicker"]) {
      Object.defineProperty(window, name, {
        configurable: true,
        value: () => {
          calls.push(name);
          return Promise.reject(new DOMException("blocked by test", "AbortError"));
        },
      });
    }
  });
  return () =>
    kiosk.evaluate(
      () => (window as unknown as { __printCessPickerCalls: string[] }).__printCessPickerCalls,
    );
}

test("one kiosk scan prints multiple selected photos in order", async ({ page, context }) => {
  const pickerCalls = await recordPickerCalls(page);
  const { mobile } = await openMobile(page, context, "/kiosk?printing=auto");
  await mobile.getByTestId("file-input").setInputFiles([
    {
      name: "01-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(await createSyntheticPng(800, 1100)),
    },
    {
      name: "02-photo.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(await createSyntheticJpeg(800, 1100)),
    },
  ]);

  await expect(mobile.getByRole("heading", { name: "Check these files" })).toBeVisible({
    timeout: 30_000,
  });
  const listed = mobile.locator("ol.mobile-selected > li");
  await expect(listed).toHaveCount(2);
  await expect(listed.nth(0)).toContainText("01-photo.png");
  await expect(listed.nth(0)).toContainText("Photo");
  await expect(listed.nth(1)).toContainText("02-photo.jpg");
  await expect(listed.nth(1)).toContainText("Photo");
  await expect(mobile.getByText("2 files selected", { exact: true })).toBeVisible();
  await mobile.getByRole("button", { name: "Print 2 files" }).click();

  await expect(page.getByRole("heading", { name: "인쇄가 시작됐어요" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText("파일 2개를 프린터로 보냈어요")).toBeVisible();
  await expect(page.getByRole("link", { name: "파일 1 다운로드 (직원용)" })).toHaveAttribute(
    "download",
    /^1-print-cess-document\.png$/u,
  );
  await expect(page.getByRole("link", { name: "파일 2 다운로드 (직원용)" })).toHaveAttribute(
    "download",
    /^2-print-cess-document\.jpg$/u,
  );
  await expect(mobile.getByRole("heading", { name: "All done" })).toBeVisible({ timeout: 60_000 });
  expect(await pickerCalls()).toEqual([]);
});

test("the finished screen fits a 1080p kiosk at 150% Windows scaling", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const { mobile } = await openMobile(page, context, "/kiosk?printing=auto");
  await mobile.getByTestId("file-input").setInputFiles([
    {
      name: "01-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(await createSyntheticPng(800, 1100)),
    },
    {
      name: "02-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(await createSyntheticPng(800, 1100)),
    },
  ]);
  await mobile.getByRole("button", { name: "Print 2 files" }).click({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "인쇄가 시작됐어요" })).toBeVisible({
    timeout: 60_000,
  });

  const countdown = page.getByText(/초 뒤 새 QR 코드가 나와요$/u);
  await expect(countdown).toBeVisible();
  const box = await countdown.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(720);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(720);
});

test("a kiosk browser that cannot open PDFs says so instead of claiming it printed", async ({
  page,
  context,
}) => {
  const pickerCalls = await recordPickerCalls(page);
  const { mobile } = await openMobile(page, context, "/kiosk?printing=auto");
  test.skip(
    await page.evaluate(() => navigator.pdfViewerEnabled),
    "needs a kiosk browser without a PDF viewer",
  );
  await mobile.getByTestId("file-input").setInputFiles([
    {
      name: "01-photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(await createSyntheticPng(800, 1100)),
    },
    {
      name: "02-document.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await createSyntheticPdf(2)),
    },
  ]);

  await expect(mobile.getByRole("heading", { name: "Check these files" })).toBeVisible({
    timeout: 30_000,
  });
  const listed = mobile.locator("ol.mobile-selected > li");
  await expect(listed.nth(1)).toContainText("02-document.pdf");
  await expect(listed.nth(1)).toContainText("2 pages");
  await mobile.getByRole("button", { name: "Print 2 files" }).click();

  await expect(page.getByRole("heading", { name: "지금은 인쇄할 수 없어요" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole("heading", { name: "인쇄가 시작됐어요" })).toHaveCount(0);
  await expect(mobile.getByRole("heading", { name: "The printer could not finish." })).toBeVisible({
    timeout: 60_000,
  });
  expect(await pickerCalls()).toEqual([]);
});

test("ending a visit tells the browser to drop this origin's data", async ({ request }) => {
  const response = await request.post("/api/session-end");

  expect(response.status()).toBe(204);
  expect(response.headers()["clear-site-data"]).toBe('"cache", "cookies", "storage"');
  expect(response.headers()["clear-site-data"]).not.toContain("executionContexts");
});

test("a captured QR cannot be claimed by a second phone", async ({ page, context }) => {
  const { sessionUrl } = await openMobile(page, context);
  const second = await context.newPage();
  await second.goto(sessionUrl);
  await expect(second.getByText(/already using this QR code/u)).toBeVisible();
});

test("missing or refreshed fragment fails closed", async ({ page, context }) => {
  await page.goto(`/s/${"A".repeat(22)}`);
  await expect(page.getByText(/This link is incomplete/u)).toBeVisible();

  const kiosk = await context.newPage();
  const { mobile } = await openMobile(kiosk, context);
  await mobile.reload();
  await expect(mobile.getByText(/This link is incomplete/u)).toBeVisible();
});

test("an expired QR receipt is reported explicitly", async ({ page, context, request }) => {
  const sessionUrl = await openSession(page);
  const sessionId = new URL(sessionUrl).pathname.split("/").at(-1)!;
  const cleanup = await request.post("/api/cleanup", {
    data: { sessionId, force: true },
    headers: { "x-admin-secret": "print-cess-e2e-admin-only" },
  });
  expect(cleanup.ok()).toBe(true);

  const mobile = await context.newPage();
  await mobile.goto(sessionUrl);
  await expect(mobile.getByText(/This QR code has expired/u)).toBeVisible();
});

test("a claim network interruption produces a recovery instruction", async ({ page, context }) => {
  const sessionUrl = await openSession(page);
  const mobile = await context.newPage();
  await mobile.route("**/api/sessions/*/claim", (route) => route.abort("internetdisconnected"));
  await mobile.goto(sessionUrl);
  await expect(mobile.getByText(/The connection stopped/u)).toBeVisible();
});

test("large files are rejected before encryption", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);
  const oversized = writeOversizedPdf();
  try {
    await mobile.getByTestId("file-input").setInputFiles(oversized.path);
    await expect(mobile.getByText(/PDFs under 50 MB/u)).toBeVisible();
  } finally {
    oversized.cleanup();
  }
});

test("a rejected pick clears the picker so the same file can be chosen again", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);
  const input = mobile.getByTestId("file-input");
  const oversized = writeOversizedPdf();
  try {
    await input.setInputFiles(oversized.path);
    await expect(mobile.getByText(/PDFs under 50 MB/u)).toBeVisible();
    await expect(input).toHaveValue("");
  } finally {
    oversized.cleanup();
  }
});

test("@viewport cancelling a file picker keeps the claimed session ready", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);
  await mobile.getByTestId("file-input").dispatchEvent("cancel");
  await expect(mobile.getByRole("heading", { name: "Pick files to print" })).toBeVisible();
  await expect(mobile.getByRole("button", { name: "Open my photos" })).toBeVisible();
  await expect(mobile.getByRole("button", { name: "Open my files" })).toBeVisible();
});

test("@viewport tapping Files opens a native picker and accepts an iCloud-style PDF", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);
  const choose = mobile.getByRole("button", { name: "Open my files" });
  const chooserEvent = mobile.waitForEvent("filechooser");
  await choose.click();
  const chooser = await chooserEvent;
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles({
    name: "icloud-export.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await createSyntheticPdf(1)),
  });
  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible({
    timeout: 30_000,
  });
  await mobile.getByRole("button", { name: "Pick a different file" }).click();
  await expect(mobile.getByTestId("file-input")).toHaveValue("");
  const secondEvent = mobile.waitForEvent("filechooser");
  await choose.click();
  const secondChooser = await secondEvent;
  await secondChooser.setFiles({
    name: "icloud-export.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await createSyntheticPdf(1)),
  });
  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible({
    timeout: 30_000,
  });
});

test("@viewport Files picker does not hide unsupported cloud documents and explains PDF export", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);
  const input = mobile.getByTestId("file-input");
  await expect(input).not.toHaveAttribute("accept");
  const chooserEvent = mobile.waitForEvent("filechooser");
  await mobile.getByRole("button", { name: "Open my files" }).click();
  const chooser = await chooserEvent;
  await chooser.setFiles({
    name: "icloud-pages-export.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from("not an actual document"),
  });
  await expect(mobile.getByText(/Save this document as a PDF on your phone/u)).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(mobile.getByRole("button", { name: "Open my files" })).toBeEnabled();
});

test("a cloud photo preview uses validated bytes even after the provider returns different data", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);
  const verifiedBytes = await mobile.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 24;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.fillStyle = "#0077cc";
    context.fillRect(0, 0, 24, 24);
    const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!image) throw new Error("PNG encoder unavailable");
    return Array.from(new Uint8Array(await image.arrayBuffer()));
  });

  await mobile.evaluate((bytes) => {
    const nativeRead = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      if (this.name === "cloud-photo.png") return Promise.resolve(Uint8Array.from(bytes).buffer);
      return nativeRead.call(this);
    };
  }, verifiedBytes);

  await mobile.getByTestId("file-input").setInputFiles({
    name: "cloud-photo.png",
    mimeType: "image/png",
    // The iCloud-backed handle exposes stale metadata, but the provider
    // yields the complete verified PNG when its bytes are finally requested.
    buffer: Buffer.from([0x00]),
  });
  const image = mobile.getByRole("img", { name: "Preview of the file you picked" });
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBe(24);

  // Blob URLs are intentionally blocked by this app's connect-src CSP.
  // Read the actual rendered pixels instead of fetching the preview URL.
  const previewPixel = await image.evaluate((element: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(element, 0, 0);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  });
  expect(previewPixel).toEqual([0, 119, 204, 255]);
});

test("a JPEG still reaches the kiosk when the bitmap decoder rejects it", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context, "/kiosk?printing=auto");
  await mobile.evaluate(() => {
    window.createImageBitmap = async () => {
      throw new DOMException("Bitmap decoder unavailable", "InvalidStateError");
    };
  });
  // The same fallback must still reject a JPEG header without an image.
  await mobile.getByTestId("photo-input").setInputFiles({
    name: "broken.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 7, 8, 0, 1, 0, 1]),
  });
  await expect(mobile.locator(".mobile-file-error")).toBeVisible();
  await mobile.getByTestId("photo-input").setInputFiles({
    name: "gallery.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(await createSidewaysSyntheticJpeg()),
  });
  await expect(mobile.getByRole("img", { name: "Preview of the file you picked" })).toBeVisible();
  await mobile.getByRole("button", { name: "Print 1 copy" }).click();
  await expect(page.getByRole("link", { name: "파일 다운로드 (직원용)" })).toHaveAttribute(
    "download",
    "print-cess-document.jpg",
    { timeout: 60_000 },
  );
  await expect(mobile.getByRole("heading", { name: "All done" })).toBeVisible({ timeout: 60_000 });
});

test("a gallery photo taken sideways reaches the preview", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);
  await mobile.getByTestId("photo-input").setInputFiles({
    name: "synthetic-sideways.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(await createSidewaysSyntheticJpeg()),
  });

  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible();
  await expect(mobile.getByRole("img", { name: "Preview of the file you picked" })).toBeVisible();
  await expect(mobile.getByText(/will not open/u)).toHaveCount(0);
});

test("a locked PDF is unlocked on the phone after the right password", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);
  const uploads: string[] = [];
  mobile.on("request", (request) => {
    if (request.method() !== "GET") uploads.push(request.postData() ?? "");
  });
  await mobile.getByTestId("file-input").setInputFiles({
    name: "synthetic-locked.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await createSyntheticPdf(2, "fixture-only-password")),
  });

  await expect(mobile.getByRole("heading", { name: "This PDF is locked" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(mobile.getByText(/synthetic-locked\.pdf/u)).toBeVisible();
  await expect(mobile.getByText("5 tries left")).toBeVisible();
  const field = mobile.getByTestId("pdf-password-input");
  await expect(field).toHaveAttribute("type", "password");
  await expect(field).toHaveAttribute("autocomplete", "off");

  await field.fill("not-the-password");
  await mobile.getByRole("button", { name: "Unlock" }).click();
  await expect(mobile.locator(".mobile-file-error")).toHaveText(/That password is not right/u, {
    timeout: 30_000,
  });
  await expect(mobile.getByText("4 tries left")).toBeVisible();
  await expect(field).toHaveValue("");

  await field.fill("fixture-only-password");
  await mobile.getByRole("button", { name: "Unlock" }).click();
  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(mobile.getByText(/Unlocked on this phone/u)).toBeVisible();
  await expect(mobile.locator("canvas")).toBeVisible({ timeout: 30_000 });
  const transitions: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/transition")) transitions.push(request.postData() ?? "");
  });
  await mobile.getByRole("button", { name: "Print 1 copy" }).click();
  // The kiosk re-validates the rebuilt PDF itself before it moves on to printing.
  await expect
    .poll(() => transitions.some((body) => body.includes('"printing"')), { timeout: 60_000 })
    .toBe(true);
  // The password is typed on the phone only: no request carried it anywhere.
  expect(uploads.some((body) => body.includes("fixture-only-password"))).toBe(false);
});

test("giving up on a locked PDF goes back to choosing a file", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);
  await mobile.getByTestId("file-input").setInputFiles({
    name: "synthetic-locked.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await createSyntheticPdf(1, "fixture-only-password")),
  });
  await expect(mobile.getByRole("heading", { name: "This PDF is locked" })).toBeVisible({
    timeout: 30_000,
  });
  await mobile.getByRole("button", { name: "Pick a different file" }).click();
  await expect(mobile.getByRole("heading", { name: "Pick files to print" })).toBeVisible();
  await expect(mobile.locator(".mobile-file-error")).toHaveCount(0);
});

test("a synthetic PDF is validated and previewed", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);
  await mobile.getByTestId("file-input").setInputFiles({
    name: "synthetic-confirmation.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await createSyntheticPdf(2)),
  });
  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(mobile.locator("canvas")).toBeVisible({ timeout: 30_000 });
});

test("the language picker and the guide are available without blocking anything", async ({
  page,
  context,
}) => {
  const { mobile } = await openMobile(page, context);

  await mobile.getByLabel("Choose your language").selectOption("ko");
  await expect(mobile.getByRole("heading", { name: "인쇄할 파일을 고르세요" })).toBeVisible();
  await expect(mobile.locator("html")).toHaveAttribute("lang", "ko");

  const sheet = mobile.getByRole("dialog");
  await mobile.getByRole("button", { name: "어떻게 쓰나요?" }).click();
  await expect(sheet.getByRole("heading", { name: "지금 무엇을 하면 되나요?" })).toBeVisible();
  await expect(sheet.getByText("1. QR 코드 찍기")).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "인쇄할 문서가 어디에 있나요?" })).toBeVisible();
  await expect(sheet.getByText("카카오톡에 있어요", { exact: true })).toBeVisible();
  await expect(sheet.getByText(/직원에게 도움을 요청하세요/u)).toBeVisible();
  await sheet.getByRole("button", { name: "알겠어요" }).click();
  await expect(sheet).toBeHidden();

  await expect(mobile.getByRole("button", { name: "사진에서 고르기" })).toBeVisible();
  await expect(mobile.getByRole("button", { name: "파일에서 고르기" })).toBeVisible();
  await expect(mobile.getByText("카카오톡")).toHaveCount(0);

  const accessibility = await new AxeBuilder({ page: mobile }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("the kiosk stops asking for a scan once a phone has connected", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);

  await expect(page.locator("[data-kiosk-state='connected']")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".kiosk-connected__badge")).toContainText("휴대전화가 연결됐어요");
  await expect(page.locator(".kiosk-connected__headline")).toContainText("휴대전화에서 계속하세요");
  await expect(page.locator(".kiosk-qr")).toHaveCount(0);
  await expect(page.getByTestId("kiosk-document-token")).toBeVisible();
  expect(await mobile.title()).toBeTruthy();
});

test("browser Back never restores QR credentials after claim", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);
  await mobile.goBack();
  expect(mobile.url()).not.toMatch(/[#&](?:t|fp)=/u);
});

test("@viewport cloud-backed PDF recovers from a transient iOS File API failure", async ({
  page,
  context,
}) => {
  const sessionUrl = await openSession(page);
  const mobile = await context.newPage();
  await mobile.addInitScript(() => {
    const nativeRead = File.prototype.arrayBuffer;
    let failOnce = true;
    File.prototype.arrayBuffer = function () {
      if (this.name === "icloud-document.pdf" && failOnce) {
        failOnce = false;
        return new Promise<ArrayBuffer>((_resolve, reject) => {
          setTimeout(
            () => reject(new DOMException("iCloud is downloading", "NotReadableError")),
            650,
          );
        });
      }
      return nativeRead.call(this);
    };
  });
  await mobile.goto(sessionUrl);
  await expect(mobile.getByRole("heading", { name: "Pick files to print" })).toBeVisible();

  await mobile.getByTestId("file-input").setInputFiles({
    name: "icloud-document.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await createSyntheticPdf(1)),
  });
  await expect(mobile.getByRole("button", { name: "Open my files" })).toBeDisabled();
  await expect(mobile.getByText("Getting your file ready")).toBeVisible();
  await expect(mobile.getByRole("heading", { name: "Is this the right page?" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(mobile.getByRole("button", { name: "Print 1 copy" })).toBeVisible();
});

test("@viewport primary controls fit and pass basic accessibility checks", async ({
  page,
  context,
}, testInfo) => {
  const { mobile } = await openMobile(page, context);
  if (testInfo.project.name !== "iphone") {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await mobile.keyboard.press("Tab");
      if ((await mobile.locator(".pc-screen-shell button:focus").count()) === 1) break;
    }
    await expect(mobile.locator(".pc-screen-shell button:focus")).toBeVisible();
  }
  await expect(mobile.locator("body")).not.toHaveCSS("overflow-x", "scroll");
  const accessibility = await new AxeBuilder({ page: mobile }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("@viewport Arabic reads right-to-left and fits the screen", async ({ page, context }) => {
  const { mobile } = await openMobile(page, context);
  await mobile.getByLabel("Choose your language").selectOption("ar");

  await expect(mobile.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(mobile.locator("html")).toHaveAttribute("lang", "ar");
  expect(
    await mobile.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  const accessibility = await new AxeBuilder({ page: mobile }).analyze();
  expect(accessibility.violations).toEqual([]);
});
