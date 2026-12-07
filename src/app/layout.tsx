import type { Metadata, Viewport } from "next";
import { settingsService } from "@/backend/services/settings.service";
import { themeCss } from "@/lib/theme";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

/**
 * Tab title, print header and icon come from the school's own name and logo in Settings,
 * e.g. "Fee Vouchers · Seek School". A missing database falls back to a plain name.
 */
export async function generateMetadata(): Promise<Metadata> {
  let name = "School Management";
  let icon: string | undefined;
  try {
    const s = await settingsService.get();
    name = s.schoolName?.trim() || name;
    if (s.logoUpdatedAt) icon = `/api/settings/logo?v=${new Date(s.logoUpdatedAt).getTime()}`;
  } catch {
    /* keep the plain name */
  }
  return {
    title: { default: name, template: `%s · ${name}` },
    applicationName: name,
    manifest: "/manifest.webmanifest",
    description: `${name} — school management`,
    ...(icon ? { icons: { icon } } : {}),
  };
}

/** Next.js 16 requires themeColor in the viewport export, not in metadata. */
export async function generateViewport(): Promise<Viewport> {
  let themeColor = "#14532d";
  try {
    const s = await settingsService.get();
    if (s.theme?.primary) themeColor = s.theme.primary;
  } catch {
    // A missing database must never block rendering.
  }
  return { themeColor };
}

/** Theme comes from Settings; a missing database must never block rendering. */
async function themeStyle() {
  try {
    const settings = await settingsService.get();
    return themeCss(settings.theme);
  } catch {
    return themeCss(null);
  }
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const css = await themeStyle();
  return (
    <html lang="en">
      <head>
        <style id="school-theme" dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body><PwaRegister />{children}</body>
    </html>
  );
}
