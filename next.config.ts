import type { NextConfig } from "next";

const siteOrigin =
  process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://www.exlathena.com";

/**
 * Careers module mounts at /careers/* on the host domain (CloudFront path behavior).
 * APIs stay at /api/* so the host (or a second CF behavior) can forward them.
 * See docs/INTEGRATION.md for embedded vs standalone and fallback options.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // unsafe-eval required for Next.js Fast Refresh (dev) and some client bundles
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com`,
      `style-src 'self' 'unsafe-inline'`,
      `img-src 'self' data: blob: https://www.exlathena.com https://exlathena.com`,
      `font-src 'self' data:`,
      `connect-src 'self' ${siteOrigin} https://www.exlathena.com https://challenges.cloudflare.com`,
      `frame-src 'self' https://challenges.cloudflare.com`,
      `worker-src 'self'`,
      `manifest-src 'self'`,
      `base-uri 'self'`,
      `form-action 'self'`,
      `object-src 'none'`,
      `frame-ancestors 'self'`,
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2"],
  images: {
    formats: ["image/webp", "image/avif"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.exlathena.com",
      },
      {
        protocol: "https",
        hostname: "exlathena.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/careers/sw.js",
        headers: [
          {
            key: "Service-Worker-Allowed",
            value: "/careers/",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
