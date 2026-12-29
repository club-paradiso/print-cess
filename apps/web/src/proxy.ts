import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { CDN_SCRIPT_SOURCES } from "./lib/cdn-assets";
const KIOSK_PIN_COOKIE = "pc_kiosk";
const KIOSK_PIN_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const OCR_ASSET_ORIGINS = ["https://cdn.jsdelivr.net", "https://tessdata.projectnaptha.com"];

export function blobConnectOrigins(environment: NodeJS.ProcessEnv = process.env): string[] {
  if (environment.PRINT_CESS_BLOB_PROVIDER !== "railway-s3") {
    return [
      "https://vercel.com",
      "https://*.blob.vercel-storage.com",
      "https://blob.vercel-storage.com",
    ];
  }
  const endpoint = environment.S3_ENDPOINT;
  if (!endpoint) return [];
  let origin: string;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:") return [];
    origin = url.origin;
  } catch {
    return [];
  }
  const bucket = environment.S3_BUCKET;
  if (!bucket || environment.S3_FORCE_PATH_STYLE === "true") return [origin];
  const url = new URL(origin);
  return [origin, `${url.protocol}//${bucket}.${url.host}`];
}

export function buildContentSecurityPolicy(
  nonce: string,
  isDevelopment: boolean,
  environment: NodeJS.ProcessEnv = process.env,
  isScannerRoute = false,
  isVisableRoute = false,
): string {
  const connectSources = ["'self'", ...blobConnectOrigins(environment), ...OCR_ASSET_ORIGINS].join(
    " ",
  );
  const allowScannerRuntime = isDevelopment || isScannerRoute;
  const scriptEvaluation = ` 'wasm-unsafe-eval'${allowScannerRuntime ? " 'unsafe-eval'" : ""}`;
  const ancestors = isVisableRoute
    ? "https://visable-mu.vercel.app"
    : isScannerRoute
      ? "'self'"
      : "'none'";
  return [
    "default-src 'self'",
    "base-uri 'none'",
    `frame-ancestors ${ancestors}`,
    "form-action 'self'",
    "object-src 'none'",
    "font-src 'self'",
    "frame-src 'self' blob:",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    `connect-src ${connectSources}`,
    `script-src 'self' ${CDN_SCRIPT_SOURCES.join(" ")} 'nonce-${nonce}' 'strict-dynamic'${scriptEvaluation}`,
    "script-src-attr 'none'",
    `style-src 'self' ${allowScannerRuntime ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    `worker-src 'self' blob: ${CDN_SCRIPT_SOURCES.join(" ")}`,
    ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicy = buildContentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
    process.env,
    request.nextUrl.pathname === "/scan",
    /^\/visable\/[A-Za-z0-9_-]{22}$/.test(request.nextUrl.pathname),
  );
  const requestHeaders = new Headers(request.headers);

  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  // Preserve explicit station preferences for existing kiosk launchers.
  const kiosk = request.nextUrl.pathname === "/" ? request.nextUrl.searchParams.get("kiosk") : null;
  if (kiosk === "1") {
    response.cookies.set(KIOSK_PIN_COOKIE, "1", {
      maxAge: KIOSK_PIN_MAX_AGE_SECONDS,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
  } else if (kiosk === "0") {
    response.cookies.delete(KIOSK_PIN_COOKIE);
  }

  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|relay/|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
