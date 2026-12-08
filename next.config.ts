import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.SCHOOL_WINDOWS_PACKAGE === "1" ? { output: "standalone" as const } : {}),
  // Keep Turbopack package discovery inside this repository. Without this it can
  // select a parent lockfile and produce non-reproducible local production builds.
  turbopack: {
    root: process.cwd(),
    // unzipper (used by the spreadsheet library) names an optional cloud-storage package the school app never uses.
    // The development bundler insists on resolving it, so point it at an empty stand-in.
    resolveAlias: { "@aws-sdk/client-s3": "./src/lib/emptyModule.cjs" },
  },
  // The same optional package is ignored by the production (webpack) build.
  webpack(config) {
    config.resolve = config.resolve || {};
    config.resolve.alias = { ...(config.resolve.alias || {}), "@aws-sdk/client-s3": false };
    return config;
  },
  // PDF reading for the assistant's document learning runs as plain Node code.
  serverExternalPackages: ["unpdf"],
  // Baseline browser hardening. A strict CSP is intentionally not set here because the
  // app renders school-themed inline CSS and printable documents; add one only after
  // auditing those inline scripts/styles.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    }, {
      // Recording is initiated by the teacher on this page and still needs
      // browser consent. Keep other pages and embedded origins restricted.
      source: "/distance-learning",
      headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" }],
    }];
  },
  // Allow a second local preview without sharing Next's dev lock or build output.
  ...(process.env.SCHOOL_DEV_DIST_DIR ? { distDir: process.env.SCHOOL_DEV_DIST_DIR } : {}),
};

export default nextConfig;
