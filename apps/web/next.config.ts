import type { NextConfig } from "next";

import { blobRelayRewrites } from "./src/server/blob-relay";

const securityHeaders = [
  { key: "Cache-Control", value: "no-store, max-age=0" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  transpilePackages: [
    "@print-cess/crypto",
    "@print-cess/i18n",
    "@print-cess/protocol",
    "@print-cess/ui",
  ],
  async redirects() {
    return ["/print", "/start"].map((source) => ({ source, destination: "/", permanent: false }));
  },
  async rewrites() {
    return { beforeFiles: blobRelayRewrites(), afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders.filter((h) => h.key !== "X-Frame-Options") },
      {
        source: "/((?!visable/[A-Za-z0-9_-]{22}$).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }],
      },
      {
        source: "/visable/:sessionId",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors https://visable-mu.vercel.app",
          },
        ],
      },
      {
        source: "/hancom-rhwp/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default config;
