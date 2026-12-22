import type { NextConfig } from "next";

/**
 * Security headers on every response. A full Content-Security-Policy for scripts is not set: three.js,
 * MediaPipe (WebAssembly) and Next.js's inline bootstrap would need nonces; the directives below are the
 * ones that cannot break the app (no framing, no plugins, no foreign <base> or form targets).
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The camera is used only for optional hand gestures on HUMANX itself; nothing else is allowed.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=63072000" }] : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Optional separate build folder (e.g. when OneDrive locks files in .next on Windows). Default: .next.
  ...(process.env.HUMANX_DIST_DIR ? { distDir: process.env.HUMANX_DIST_DIR } : {}),
  poweredByHeader: false,
  transpilePackages: ["three"],
  // A stray package-lock.json exists in the parent folder; pin the root to this project.
  turbopack: { root: __dirname },
  // The Pathology Lab lives at /diseases; its name in the navigation is a natural URL to type.
  async redirects() {
    return [{ source: "/pathology", destination: "/diseases", permanent: false }];
  },
  async headers() {
    // Large static assets (the anatomy model, MediaPipe's WebAssembly and hand model) change rarely and are
    // not content-hashed: keep them a day, then refresh in the background, instead of revalidating each visit.
    const assetCache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/models/:path*", headers: assetCache },
      { source: "/mediapipe/:path*", headers: assetCache },
      { source: "/textures/:path*", headers: assetCache },
    ];
  },
};

export default nextConfig;
