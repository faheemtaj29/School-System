/** Theme vocabulary shared by the settings UI and the server-rendered style tag. */

export type Theme = {
  preset: string;
  primary: string;
  accent: string;
  sidebar: string;
  surface: string;
  radius: number;
  solid: boolean;
  layout?: "comfortable" | "compact" | "wide";
};

export type ThemePreset = {
  key: string;
  name: string;
  primary: string;
  accent: string;
  sidebar: string;
  surface: string;
};

export const THEME_PRESETS: ThemePreset[] = [
  { key: "jade", name: "Jade", primary: "#157a5c", accent: "#e8992e", sidebar: "#0e211a", surface: "#f5f7f6" },
  { key: "pearl", name: "Pearl Light", primary: "#1d4ed8", accent: "#b45309", sidebar: "#f8fafc", surface: "#f3f6fb" },
  { key: "mint", name: "Mint Light", primary: "#0f766e", accent: "#9a3412", sidebar: "#f0faf6", surface: "#f6f9f7" },
  { key: "indigo", name: "Indigo Night", primary: "#4c5fd5", accent: "#f0a500", sidebar: "#161a3d", surface: "#f5f6fa" },
  { key: "royal", name: "Royal Blue", primary: "#1d4ed8", accent: "#0ea5e9", sidebar: "#0f1c3f", surface: "#f4f6fa" },
  { key: "maroon", name: "Maroon Classic", primary: "#9b2c2c", accent: "#d69e2e", sidebar: "#2b1414", surface: "#f8f6f5" },
  { key: "teal", name: "Deep Teal", primary: "#0f766e", accent: "#f59e0b", sidebar: "#10231f", surface: "#f4f7f7" },
  { key: "plum", name: "Plum Study", primary: "#6d28d9", accent: "#ec4899", sidebar: "#1d1130", surface: "#f7f5fa" },
  { key: "graphite", name: "Graphite", primary: "#334155", accent: "#0ea5e9", sidebar: "#0f172a", surface: "#f5f6f8" },
  { key: "ocean", name: "Ocean Blue", primary: "#0369a1", accent: "#22d3ee", sidebar: "#10263a", surface: "#f3f8fb" },
  { key: "forest", name: "Forest Green", primary: "#166534", accent: "#84cc16", sidebar: "#14251b", surface: "#f4f8f3" },
  { key: "rose", name: "Rose", primary: "#be123c", accent: "#fb7185", sidebar: "#2d101a", surface: "#fbf5f7" },
  { key: "amber", name: "Amber", primary: "#b45309", accent: "#fbbf24", sidebar: "#2b1d0e", surface: "#fbf8f3" },
  { key: "cobalt", name: "Cobalt", primary: "#2557ad", accent: "#f9a826", sidebar: "#142343", surface: "#f4f7fc" },
  { key: "aubergine", name: "Aubergine", primary: "#6b3f82", accent: "#e9a86b", sidebar: "#25172e", surface: "#faf6fa" },
  { key: "terracotta", name: "Terracotta", primary: "#a44d3f", accent: "#d9a441", sidebar: "#35211f", surface: "#fbf7f3" },
];

export const DEFAULT_THEME: Theme = {
  preset: "jade",
  primary: THEME_PRESETS[0].primary,
  accent: THEME_PRESETS[0].accent,
  sidebar: THEME_PRESETS[0].sidebar,
  surface: THEME_PRESETS[0].surface,
  radius: 14,
  solid: true,
  layout: "comfortable",
};

function channels(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const value = Number.parseInt(full, 16);
  if (Number.isNaN(value)) return [21, 122, 92];
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex(rgb: [number, number, number]) {
  return (
    "#" +
    rgb
      .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Blends a colour towards white (amount > 0) or black (amount < 0). */
export function shift(hex: string, amount: number) {
  const [r, g, b] = channels(hex);
  const target = amount >= 0 ? 255 : 0;
  const ratio = Math.abs(amount);
  return toHex([
    r + (target - r) * ratio,
    g + (target - g) * ratio,
    b + (target - b) * ratio,
  ]);
}

/** WCAG relative luminance, 0 (black) – 1 (white). */
export function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Text colour that stays readable on top of the given background. */
export function readableOn(background: string, light = "#ffffff", dark = "#101828") {
  // White wins when its contrast with the background is at least as good as the dark text's.
  const l = luminance(background);
  return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance(dark) + 0.05) ? light : dark;
}

export function themeVars(input?: Partial<Theme> | null): Record<string, string> {
  const theme = { ...DEFAULT_THEME, ...(input || {}) };
  const primary = theme.primary || DEFAULT_THEME.primary;
  const accent = theme.accent || DEFAULT_THEME.accent;
  const sidebar = theme.sidebar || DEFAULT_THEME.sidebar;
  const surface = theme.surface || DEFAULT_THEME.surface;
  const primaryDark = shift(primary, -0.22);
  const primaryBright = shift(primary, 0.18);
  const accentDark = shift(accent, -0.16);
  const sidebarSoft = shift(sidebar, 0.12);
  const lightSidebar = readableOn(sidebar) !== "#ffffff";
  const ink = lightSidebar ? primaryDark : sidebar;
  const navAccent = lightSidebar && luminance(accent) > 0.3 ? shift(accent, -0.35) : accent;
  // A dark page surface needs light text, dark cards and softer borders.
  const darkSurface = luminance(surface) < 0.25;
  const surfaceVars: Record<string, string> = darkSurface
    ? {
        "--text": "#f2f4f7",
        "--text-2": "#d0d5dd",
        "--text-dim": "#98a2b3",
        "--card": shift(surface, 0.07),
        "--fill": shift(surface, 0.04),
        "--line": shift(surface, 0.14),
        "--line-strong": shift(surface, 0.24),
        "--jade-light": shift(primary, -0.55),
        "--saffron-light": shift(accent, -0.6),
        "color-scheme": "dark",
      }
    : {};

  return {
    "--on-primary": readableOn(primary),
    "--on-accent": readableOn(accent),
    "--on-sidebar": readableOn(sidebar),
    "--on-ink": readableOn(ink),
    "--nav-accent": navAccent,
    "--sidebar-glow": lightSidebar ? "8%" : "30%",
    "--jade": primary,
    "--jade-dark": primaryDark,
    "--jade-light": shift(primary, 0.86),
    "--saffron": accent,
    "--saffron-light": shift(accent, 0.85),
    "--ink": ink,
    "--ink-soft": shift(ink, 0.12),
    "--paper": surface,
    "--radius": `${theme.radius ?? DEFAULT_THEME.radius}px`,
    "--content-width": theme.layout === "wide" ? "1760px" : theme.layout === "compact" ? "1240px" : "1480px",
    "--layout-panel-padding": theme.layout === "compact" ? "18px" : theme.layout === "wide" ? "28px" : "24px",
    "--layout-row-padding": theme.layout === "compact" ? "8px" : theme.layout === "wide" ? "14px" : "12px",
    "--layout-gap": theme.layout === "compact" ? "16px" : theme.layout === "wide" ? "28px" : "22px",
    "--sidebar-bg": theme.solid
      ? sidebar
      : `linear-gradient(190deg, ${sidebar} 0%, ${sidebarSoft} 100%)`,
    "--accent-bg": theme.solid
      ? accent
      : `linear-gradient(135deg, ${accent}, ${accentDark})`,
    "--hero-bg": theme.solid
      ? primary
      : `radial-gradient(120% 160% at 100% 0%, ${primaryBright} 0%, ${primary} 45%, ${primaryDark} 100%)`,
    "--auth-bg": lightSidebar ? primaryDark : theme.solid
      ? sidebar
      : `radial-gradient(120% 140% at 100% 0%, ${primaryBright} 0%, ${sidebarSoft} 45%, ${sidebar} 100%)`,
    "--site-hero-bg": lightSidebar ? primaryDark : theme.solid
      ? sidebar
      : `linear-gradient(135deg, ${sidebar} 0%, ${primaryDark} 100%)`,
    "--stripe-bg": theme.solid ? primary : `linear-gradient(90deg, ${primary}, ${accent})`,
    "--bar-primary": theme.solid
      ? primary
      : `linear-gradient(180deg, ${primaryBright} 0%, ${primary} 55%, ${primaryDark} 100%)`,
    "--bar-accent": theme.solid
      ? accent
      : `linear-gradient(180deg, ${shift(accent, 0.3)} 0%, ${accent} 60%, ${accentDark} 100%)`,
    "--bar-indigo": theme.solid
      ? "var(--indigo)"
      : "linear-gradient(180deg, #7c8ef0 0%, var(--indigo) 60%, #3947a8 100%)",
    ...surfaceVars,
  };
}

export function themeCss(input?: Partial<Theme> | null) {
  const vars = themeVars(input);
  const body = Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
  return `:root{${body}}`;
}
