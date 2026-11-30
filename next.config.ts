import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.SCHOOL_WINDOWS_PACKAGE === "1" ? { output: "standalone" as const } : {}),
  // Keep Turbopack package discovery inside this repository. Without this it can
  // select a parent lockfile and produce non-reproducible local production builds.
  turbopack: { root: process.cwd() },
  // PDF reading for the assistant's document learning runs as plain Node code.
  serverExternalPackages: ["unpdf"],
  // Allow a second local preview without sharing Next's dev lock or build output.
  ...(process.env.SCHOOL_DEV_DIST_DIR ? { distDir: process.env.SCHOOL_DEV_DIST_DIR } : {}),
};

export default nextConfig;
