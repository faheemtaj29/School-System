import { settingsService } from "@/backend/services/settings.service";

export const dynamic = "force-dynamic";

/** A short install name derived from the school's own name. */
function shortName(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s&-]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "School";
  const short = words.slice(0, 2).join(" ");
  return short.slice(0, 24);
}

/**
 * The installed PWA carries the buyer's school name and logo, not a factory demo name.
 * The internal update `product` identifier in school-update.json stays unchanged.
 */
export async function GET() {
  let name = "School Management System";
  let icon = "/favicon.ico";
  let themeColor = "#14532d";
  try {
    const settings = await settingsService.get();
    if (settings.schoolName?.trim()) name = settings.schoolName.trim();
    if (settings.theme?.primary) themeColor = settings.theme.primary;
    if (settings.logoUpdatedAt) {
      icon = `/api/settings/logo?v=${new Date(settings.logoUpdatedAt).getTime()}`;
    }
  } catch {
    // A missing database must never break the web manifest.
  }
  return new Response(JSON.stringify({
    name,
    short_name: shortName(name),
    description: `${name} — school management`,
    start_url: "/login",
    display: "standalone",
    background_color: "#f6f8f7",
    theme_color: themeColor,
    icons: [{ src: icon, sizes: "any", type: "image/png" }],
  }), {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
