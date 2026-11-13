import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow a second local preview without sharing Next's dev lock or build output.
  ...(process.env.SCHOOL_DEV_DIST_DIR ? { distDir: process.env.SCHOOL_DEV_DIST_DIR } : {}),
};

export default nextConfig;
