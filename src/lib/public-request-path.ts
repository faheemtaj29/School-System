const publicFiles = new Set([
  "/favicon.ico",
  "/file.svg",
  "/globe.svg",
  "/manifest.webmanifest",
  "/next.svg",
  "/sw.js",
  "/vercel.svg",
  "/window.svg",
  "/api/settings/logo",
]);

const publicPrefixes = ["/_next", "/api/auth", "/api/site", "/api/public"];

export function isPublicRequestPath(pathname: string) {
  return publicFiles.has(pathname) || publicPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
